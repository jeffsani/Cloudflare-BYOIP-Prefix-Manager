import type { Env, CfServiceBinding } from './types';
import type { AccountRow } from './poller';
import { listPrefixes, listServiceBindings } from './api';
import { enqueueNotification } from './queue';
import { logActivity } from './helpers';

const SWEEP_INTERVAL_MIN = 15;         // Full binding sweep cadence when nothing is provisioning.
const PENDING_SWEEP_INTERVAL_MIN = 5;  // Faster cadence while any binding is still provisioning.
const STALL_HOURS = 24;                // Notify once if a binding is still provisioning after this long.
const ACTIVE_STATE = 'active';

// Mirrors migrate-service-binding-watch.sql / schema.sql. Applied lazily by
// ensureBindingWatchSchema so a missed migration can't silently disable the watch.
export const BINDING_WATCH_SCHEMA_SQL: readonly string[] = [
  `CREATE TABLE IF NOT EXISTS service_binding_state (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    user_email        TEXT NOT NULL,
    account_id        TEXT NOT NULL,
    binding_id        TEXT NOT NULL,
    prefix_id         TEXT NOT NULL DEFAULT '',
    cidr              TEXT NOT NULL DEFAULT '',
    service_name      TEXT NOT NULL DEFAULT '',
    state             TEXT NOT NULL DEFAULT '',
    first_seen_at     TEXT NOT NULL DEFAULT (datetime('now')),
    became_active_at  TEXT,
    stalled_notified  INTEGER NOT NULL DEFAULT 0,
    last_seen_at      TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at        TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(user_email, account_id, binding_id)
  )`,
  'CREATE INDEX IF NOT EXISTS idx_service_binding_state_acct ON service_binding_state(user_email, account_id)',
  `CREATE TABLE IF NOT EXISTS binding_sweep_state (
    user_email  TEXT NOT NULL,
    account_id  TEXT NOT NULL,
    swept_at    TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(user_email, account_id)
  )`,
];

// Self-heal for databases that never got migrate-service-binding-watch.sql.
// Idempotent (IF NOT EXISTS) and guarded so it runs at most once per isolate.
let bindingWatchSchemaEnsured: Promise<void> | null = null;

export function ensureBindingWatchSchema(db: D1Database): Promise<void> {
  if (!bindingWatchSchemaEnsured) {
    bindingWatchSchemaEnsured = db
      .batch(BINDING_WATCH_SCHEMA_SQL.map((sql) => db.prepare(sql)))
      .then(() => undefined)
      .catch((e) => {
        // Reset so a later call can retry if this attempt failed for a transient reason.
        bindingWatchSchemaEnsured = null;
        throw e;
      });
  }
  return bindingWatchSchemaEnsured;
}

interface BindingStateRow {
  state: string;
  first_seen_at: string;
  stalled_notified: number;
}

export interface BindingDecision {
  emitActive: boolean;
  emitStalled: boolean;
}

/** Parse a SQLite `datetime('now')` string (UTC, space-separated) to epoch ms. */
function parseSqliteTime(s: string): number {
  return new Date(s.replace(' ', 'T') + 'Z').getTime();
}

function isActive(state: string | undefined): boolean {
  return (state || '').toLowerCase() === ACTIVE_STATE;
}

/**
 * Pure decision core. A never-seen binding is seeded silently (so bindings that
 * were already active at rollout never notify). A tracked binding that moves to
 * active emits `binding_active`; one still provisioning past STALL_HOURS emits a
 * one-time `binding_stalled` and keeps being watched.
 */
export function decideBindingTransition(
  prev: { state: string; firstSeenMs: number; stalledNotified: boolean } | null,
  observedState: string,
  nowMs: number,
): BindingDecision {
  if (!prev) return { emitActive: false, emitStalled: false };
  if (isActive(observedState)) return { emitActive: !isActive(prev.state), emitStalled: false };
  const stalled = !prev.stalledNotified && nowMs - prev.firstSeenMs >= STALL_HOURS * 3600_000;
  return { emitActive: false, emitStalled: stalled };
}

function formatDuration(ms: number): string {
  const totalMin = Math.max(0, Math.round(ms / 60000));
  const d = Math.floor(totalMin / 1440);
  const h = Math.floor((totalMin % 1440) / 60);
  const m = totalMin % 60;
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m}m`;
  return `${m}m`;
}

/** Whether this account's bindings are due for a sweep (5 min while pending, else 15). */
async function sweepDue(env: Env, acct: AccountRow): Promise<boolean> {
  const last = await env.DB.prepare(
    'SELECT swept_at FROM binding_sweep_state WHERE user_email = ? AND account_id = ?',
  ).bind(acct.user_email, acct.account_id).first<{ swept_at: string }>();
  if (!last) return true;

  const pending = await env.DB.prepare(
    `SELECT 1 FROM service_binding_state
      WHERE user_email = ? AND account_id = ? AND lower(state) != ? LIMIT 1`,
  ).bind(acct.user_email, acct.account_id, ACTIVE_STATE).first();
  const intervalMin = pending ? PENDING_SWEEP_INTERVAL_MIN : SWEEP_INTERVAL_MIN;
  return Date.now() - parseSqliteTime(last.swept_at) >= intervalMin * 60_000;
}

/**
 * Sweep every service binding on the account (one listPrefixes call plus one
 * listServiceBindings call per prefix), reconcile each against the stored state,
 * and drop rows for bindings that no longer exist. Must run inside the caller's
 * ApiGate so the calls count against the account's API budget.
 */
export async function pollServiceBindings(env: Env, acct: AccountRow): Promise<void> {
  if (!acct.api_token || !acct.account_id) return;
  try {
    await ensureBindingWatchSchema(env.DB);
  } catch (err) {
    const msg = `binding watch disabled: ${err instanceof Error ? err.message : String(err)}`;
    console.error(msg);
    throw new Error(msg);
  }
  if (!(await sweepDue(env, acct))) return;

  const prefixes = await listPrefixes(acct.account_id, acct.api_token);
  if (!prefixes.success) throw new Error(prefixes.errors?.[0]?.message || 'listPrefixes failed');

  const seen = new Set<string>();
  let complete = true;
  for (const p of prefixes.result || []) {
    const resp = await listServiceBindings(acct.account_id, p.id, acct.api_token);
    if (!resp.success) { complete = false; continue; }
    for (const b of resp.result || []) {
      seen.add(b.id);
      await reconcileBinding(env, acct, p.id, b);
    }
  }

  // Only prune on a complete sweep so a transient per-prefix failure doesn't
  // forget (and later re-seed silently) a binding that is still provisioning.
  if (complete) {
    const rows = await env.DB.prepare(
      'SELECT binding_id FROM service_binding_state WHERE user_email = ? AND account_id = ?',
    ).bind(acct.user_email, acct.account_id).all<{ binding_id: string }>();
    for (const r of rows.results || []) {
      if (!seen.has(r.binding_id)) await forgetBinding(env, acct.user_email, acct.account_id, r.binding_id);
    }
  }

  await env.DB.prepare(
    `INSERT INTO binding_sweep_state (user_email, account_id, swept_at) VALUES (?, ?, datetime('now'))
     ON CONFLICT(user_email, account_id) DO UPDATE SET swept_at = excluded.swept_at`,
  ).bind(acct.user_email, acct.account_id).run();
}

async function reconcileBinding(env: Env, acct: AccountRow, prefixId: string, b: CfServiceBinding): Promise<void> {
  const observedState = b.provisioning?.state || '';
  const prev = await env.DB.prepare(
    `SELECT state, first_seen_at, stalled_notified FROM service_binding_state
      WHERE user_email = ? AND account_id = ? AND binding_id = ?`,
  ).bind(acct.user_email, acct.account_id, b.id).first<BindingStateRow>();

  if (!prev) {
    await trackBinding(env, acct.user_email, acct.account_id, prefixId, b);
    return;
  }

  const firstSeenMs = parseSqliteTime(prev.first_seen_at);
  const nowMs = Date.now();
  const decision = decideBindingTransition(
    { state: prev.state, firstSeenMs, stalledNotified: !!prev.stalled_notified },
    observedState,
    nowMs,
  );

  await env.DB.prepare(
    `UPDATE service_binding_state
        SET state = ?, prefix_id = ?, cidr = ?, service_name = ?,
            became_active_at = ${decision.emitActive ? "datetime('now')" : 'became_active_at'},
            stalled_notified = ${decision.emitStalled ? 1 : 'stalled_notified'},
            last_seen_at = datetime('now'), updated_at = datetime('now')
      WHERE user_email = ? AND account_id = ? AND binding_id = ?`,
  ).bind(observedState, prefixId, b.cidr || '', b.service_name || '', acct.user_email, acct.account_id, b.id).run();

  const label = `Service binding ${b.cidr} → ${b.service_name || b.service_id} on prefix ${prefixId}`;
  if (decision.emitActive) {
    await emit(env, acct, 'binding_active', b.cidr,
      `${label} is now active (took ${formatDuration(nowMs - firstSeenMs)})`);
  }
  if (decision.emitStalled) {
    await emit(env, acct, 'binding_stalled', b.cidr,
      `${label} is still ${observedState || 'provisioning'} after ${formatDuration(nowMs - firstSeenMs)}`);
  }
}

async function emit(env: Env, acct: AccountRow, eventType: string, title: string, details: string): Promise<void> {
  await logActivity(env.DB, acct.user_email, acct.account_id, eventType, details);
  await enqueueNotification(env, {
    user_email: acct.user_email, account_id: acct.account_id, event_type: eventType, title, details,
  });
}

/**
 * Start (or refresh) tracking a binding. Called when this tool creates a binding
 * so `first_seen_at` is exact, and by the sweep for never-seen bindings. Keeps
 * the original `first_seen_at` on conflict. Never throws.
 */
export async function trackBinding(
  env: Env, email: string, accountId: string, prefixId: string, b: CfServiceBinding | undefined,
): Promise<void> {
  if (!b?.id) return;
  try {
    await ensureBindingWatchSchema(env.DB);
    await env.DB.prepare(
      `INSERT INTO service_binding_state
         (user_email, account_id, binding_id, prefix_id, cidr, service_name, state, became_active_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ${isActive(b.provisioning?.state) ? "datetime('now')" : 'NULL'})
       ON CONFLICT(user_email, account_id, binding_id) DO UPDATE SET
         prefix_id = excluded.prefix_id, cidr = excluded.cidr, service_name = excluded.service_name,
         last_seen_at = datetime('now'), updated_at = datetime('now')`,
    ).bind(email, accountId, b.id, prefixId, b.cidr || '', b.service_name || '', b.provisioning?.state || '').run();
  } catch (err) {
    console.error('trackBinding failed:', err);
  }
}

/** Stop tracking a binding (deleted). Never throws. */
export async function forgetBinding(env: Env, email: string, accountId: string, bindingId: string): Promise<void> {
  try {
    await env.DB.prepare(
      'DELETE FROM service_binding_state WHERE user_email = ? AND account_id = ? AND binding_id = ?',
    ).bind(email, accountId, bindingId).run();
  } catch (err) {
    console.error('forgetBinding failed:', err);
  }
}
