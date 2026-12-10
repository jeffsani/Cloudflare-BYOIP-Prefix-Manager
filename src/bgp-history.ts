import type { Env, LgResult } from './types';
import type { BgplayResponse } from './api';
import { safeParse } from './notifications-db';

// ─── Shared Radar observation semantics ─────────────────────────────

export const MIN_VISIBILITY = 0.25; // Min peer-visibility ratio to treat an exact-prefix origin as announced.

/** Normalize a CIDR for equality comparison (case-insensitive, trimmed). */
export function normalizeCidr(cidr: string): string {
  return cidr.trim().toLowerCase();
}

// ─── Tunables ───────────────────────────────────────────────────────

const MAX_TRANSITS_STORED = 20;        // Top-N transit ASNs kept per stored sample.
const SIGNIFICANT_SHARE = 0.2;         // Transit share that counts as "significant" for change detection.
const VISIBILITY_DELTA = 0.05;         // Visibility move (ratio) that forces a new sample.
const HEARTBEAT_MS = 60 * 60 * 1000;   // Write an unchanged sample at most hourly.

export const CONFIRM_POLLS = 3;                 // Consecutive polls a propagation condition must hold.
export const LOW_VIS_THRESHOLD = 0.5;           // Announced but seen by fewer than this share of peers.
export const UNEXPECTED_TRANSIT_SHARE = 0.6;    // A transit carrying at least this share of paths...
export const BASELINE_MAX_SHARE = 0.2;          // ...that never exceeded this share in the baseline window.
const MIN_ROUTES_FOR_TRANSIT = 10;              // Ignore transit shares computed from tiny route sets.
const BASELINE_REFRESH_MS = 60 * 60 * 1000;     // Recompute the transit baseline hourly.
const BASELINE_WARMUP_MS = 24 * 60 * 60 * 1000; // Need this much history before judging "unexpected".
export const STALE_AFTER_MS = 15 * 60 * 1000;   // Routes still visible this long after a withdraw are stale.

// ─── Lazy schema self-heal ──────────────────────────────────────────

// Mirrors migrate-bgp-history.sql / schema.sql so a missed migration can't
// silently break history recording or propagation alerts.
const BGP_HISTORY_SCHEMA_SQL: readonly string[] = [
  `CREATE TABLE IF NOT EXISTS prefix_bgp_history (
    id                    INTEGER PRIMARY KEY AUTOINCREMENT,
    account_id            TEXT NOT NULL,
    cidr                  TEXT NOT NULL,
    observed_at           TEXT NOT NULL DEFAULT (datetime('now')),
    announced             INTEGER NOT NULL DEFAULT 0,
    origin_asn            INTEGER,
    visibility            REAL NOT NULL DEFAULT 0,
    visible_peers         INTEGER NOT NULL DEFAULT 0,
    total_peers           INTEGER NOT NULL DEFAULT 0,
    route_count           INTEGER NOT NULL DEFAULT 0,
    collectors_seeing     INTEGER NOT NULL DEFAULT 0,
    transit_counts        TEXT NOT NULL DEFAULT '{}',
    dominant_transit_asn  INTEGER,
    dominant_share        REAL NOT NULL DEFAULT 0,
    kind                  TEXT NOT NULL DEFAULT 'change'
  )`,
  'CREATE INDEX IF NOT EXISTS idx_prefix_bgp_history_acct_cidr ON prefix_bgp_history(account_id, cidr, observed_at)',
];
const BGP_HISTORY_ALTERS: readonly string[] = [
  "ALTER TABLE prefix_radar_state ADD COLUMN prop_alert_state TEXT NOT NULL DEFAULT '{}'",
  'ALTER TABLE prefix_radar_state ADD COLUMN last_withdraw_intent_at TEXT',
];

let bgpHistorySchemaEnsured: Promise<void> | null = null;

export function ensureBgpHistorySchema(db: D1Database): Promise<void> {
  if (!bgpHistorySchemaEnsured) {
    bgpHistorySchemaEnsured = (async () => {
      await db.batch(BGP_HISTORY_SCHEMA_SQL.map((sql) => db.prepare(sql)));
      for (const sql of BGP_HISTORY_ALTERS) {
        try {
          await db.prepare(sql).run();
        } catch (e) {
          const message = e instanceof Error ? e.message : String(e);
          if (!/duplicate column name/i.test(message)) throw e;
        }
      }
    })().catch((e) => {
      // Reset so a later call can retry if this attempt failed for a transient reason.
      bgpHistorySchemaEnsured = null;
      throw e;
    });
  }
  return bgpHistorySchemaEnsured;
}

// ─── Time helpers ───────────────────────────────────────────────────

/** Parse an ISO string or SQLite `datetime()` output (UTC, no zone) to epoch ms. */
export function parseUtc(s: string): number {
  const v = String(s || '');
  return new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(v) ? v : v.replace(' ', 'T') + 'Z').getTime();
}

/** Format epoch ms as SQLite `datetime()` text for range comparisons. */
function toSqlite(ms: number): string {
  return new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
}

// ─── Radar snapshot (poller) ────────────────────────────────────────

export interface RadarSnapshot {
  cidr: string;
  announced: boolean;
  origin_asn: number | null;
  visibility: number;
  visible_peers: number;
  total_peers: number;
  route_count: number;
  collectors_seeing: number;
  transit_counts: Record<string, number>;
  dominant_transit_asn: number | null;
  dominant_share: number;
}

/**
 * Derive a rich snapshot from a Radar realtime result. Routes and origins are
 * filtered to the exact CIDR (the realtime endpoint can return covering or
 * more-specific prefixes). `announced` uses the same visibility-or-route rule
 * the poller has always used, so reconcile semantics are unchanged.
 *
 * Transit counts tally every ASN on each exact-prefix path except the origin
 * (deduplicated per path, so prepends count once). The dominant transit is the
 * busiest ASN that is NOT on every path: an upstream present on 100% of paths
 * says nothing about where propagation diverges.
 */
export function buildSnapshot(cidr: string, result: LgResult): RadarSnapshot {
  const want = normalizeCidr(cidr);
  const origins = (result.meta?.prefix_origins || []).filter((o) => normalizeCidr(o.prefix) === want);
  const routes = (result.routes || []).filter((r) => normalizeCidr(r.prefix) === want);

  let best = origins[0];
  for (const o of origins) if ((o.visibility ?? 0) > (best?.visibility ?? 0)) best = o;
  const visibility = best?.visibility ?? 0;
  const announced = visibility >= MIN_VISIBILITY || routes.length > 0;

  const origin_asn = origins.length
    ? origins[0].origin
    : (routes.length ? routes[0].as_path?.[routes[0].as_path.length - 1] ?? null : null);

  const counts = new Map<number, number>();
  const collectors = new Set<string>();
  for (const r of routes) {
    if (r.collector) collectors.add(r.collector);
    const path = r.as_path || [];
    const origin = path[path.length - 1];
    for (const asn of new Set(path.slice(0, -1))) {
      if (asn === origin) continue;
      counts.set(asn, (counts.get(asn) || 0) + 1);
    }
  }
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const transit_counts: Record<string, number> = {};
  for (const [asn, n] of ranked.slice(0, MAX_TRANSITS_STORED)) transit_counts[asn] = n;
  const dominant = ranked.find(([, n]) => n < routes.length);

  return {
    cidr,
    announced,
    origin_asn: origin_asn ?? null,
    visibility,
    visible_peers: best?.total_visible ?? 0,
    total_peers: best?.total_peers ?? 0,
    route_count: routes.length,
    collectors_seeing: collectors.size,
    transit_counts,
    dominant_transit_asn: dominant ? dominant[0] : null,
    dominant_share: dominant && routes.length ? dominant[1] / routes.length : 0,
  };
}

interface StoredSample {
  observed_at: string;
  announced: number;
  origin_asn: number | null;
  visibility: number;
  route_count: number;
  transit_counts: string;
  dominant_transit_asn: number | null;
}

function significantTransits(counts: Record<string, number>, routeCount: number): string {
  if (!routeCount) return '';
  return Object.entries(counts)
    .filter(([, n]) => n / routeCount >= SIGNIFICANT_SHARE)
    .map(([asn]) => asn)
    .sort()
    .join(',');
}

/** Decide whether (and how) to persist a snapshot given the last stored sample. Pure. */
export function decideSampleKind(
  prev: StoredSample | null,
  snap: RadarSnapshot,
  nowMs: number,
): 'change' | 'heartbeat' | null {
  if (!prev) return 'change';
  const prevCounts = safeParse<Record<string, number>>(prev.transit_counts, {});
  if (
    !!prev.announced !== snap.announced
    || (prev.origin_asn ?? null) !== snap.origin_asn
    || (prev.dominant_transit_asn ?? null) !== snap.dominant_transit_asn
    || Math.abs((prev.visibility ?? 0) - snap.visibility) >= VISIBILITY_DELTA
    || significantTransits(prevCounts, prev.route_count) !== significantTransits(snap.transit_counts, snap.route_count)
  ) return 'change';
  return nowMs - parseUtc(prev.observed_at) >= HEARTBEAT_MS ? 'heartbeat' : null;
}

/** Persist a Radar snapshot when it differs from the last sample (or hourly). */
export async function recordSample(env: Env, accountId: string, snap: RadarSnapshot): Promise<void> {
  await ensureBgpHistorySchema(env.DB);
  const prev = await env.DB.prepare(
    `SELECT observed_at, announced, origin_asn, visibility, route_count, transit_counts, dominant_transit_asn
       FROM prefix_bgp_history WHERE account_id = ? AND cidr = ?
      ORDER BY observed_at DESC LIMIT 1`,
  ).bind(accountId, snap.cidr).first<StoredSample>();

  const kind = decideSampleKind(prev, snap, Date.now());
  if (!kind) return;

  await env.DB.prepare(
    `INSERT INTO prefix_bgp_history
       (account_id, cidr, announced, origin_asn, visibility, visible_peers, total_peers, route_count,
        collectors_seeing, transit_counts, dominant_transit_asn, dominant_share, kind)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(
    accountId, snap.cidr, snap.announced ? 1 : 0, snap.origin_asn, snap.visibility,
    snap.visible_peers, snap.total_peers, snap.route_count, snap.collectors_seeing,
    JSON.stringify(snap.transit_counts), snap.dominant_transit_asn, snap.dominant_share, kind,
  ).run();
}

export interface HistorySample {
  t: string;
  announced: boolean;
  origin_asn: number | null;
  visibility: number;
  visible_peers: number;
  total_peers: number;
  route_count: number;
  collectors_seeing: number;
  transit_counts: Record<string, number>;
  dominant_transit_asn: number | null;
  dominant_share: number;
  kind: string;
}

export async function loadSamples(
  db: D1Database, accountId: string, cidr: string, startMs: number, endMs: number,
): Promise<HistorySample[]> {
  await ensureBgpHistorySchema(db);
  const rows = await db.prepare(
    `SELECT * FROM prefix_bgp_history
      WHERE account_id = ? AND cidr = ? AND observed_at >= ? AND observed_at <= ?
      ORDER BY observed_at ASC LIMIT 5000`,
  ).bind(accountId, cidr, toSqlite(startMs), toSqlite(endMs)).all<Record<string, unknown>>();
  return (rows.results || []).map((r) => ({
    t: new Date(parseUtc(r.observed_at as string)).toISOString(),
    announced: !!r.announced,
    origin_asn: (r.origin_asn as number) ?? null,
    visibility: (r.visibility as number) ?? 0,
    visible_peers: (r.visible_peers as number) ?? 0,
    total_peers: (r.total_peers as number) ?? 0,
    route_count: (r.route_count as number) ?? 0,
    collectors_seeing: (r.collectors_seeing as number) ?? 0,
    transit_counts: safeParse<Record<string, number>>(r.transit_counts, {}),
    dominant_transit_asn: (r.dominant_transit_asn as number) ?? null,
    dominant_share: (r.dominant_share as number) ?? 0,
    kind: (r.kind as string) || 'change',
  }));
}

// ─── BGPlay replay ──────────────────────────────────────────────────

export interface HistoryMarker {
  t: string;
  kind: 'withdraw' | 'advertise' | 'origin_change' | 'alert' | 'drop' | 'rise' | 'zero' | 'first_announce';
  source: 'tool' | 'bulk' | 'radar' | 'webhook' | 'alert' | 'derived';
  label: string;
}

export interface TransitStat {
  asn: number;
  name: string;
  start: number;
  peak: number;
  end: number;
  peak_change: number;
}

export interface ReplayResult {
  prefix: string;
  start: string;
  end: string;
  bucket_seconds: number;
  peers_total: number;
  event_count: number;
  timestamps: string[];
  visible: number[];
  visible_min: number[];
  visible_max: number[];
  via: Record<string, number[]>;
  top_transits: TransitStat[];
  default_via: number | null;
  origins: Array<{ asn: number; name: string }>;
  derived_markers: HistoryMarker[];
}

const TOP_TRANSITS = 8;
const BURST_WINDOW_MS = 120_000; // A drop/rise must accumulate within this window...
const BURST_GAP_MS = 30_000;     // ...and start with two same-direction changes this close together.

interface PreparedEvent { t: number; type: string; source: string; path: number[]; i: number; seq: number }

/** Unique non-origin ASNs on a path (prepends deduplicated). */
function transitsOf(path: number[]): number[] {
  const origin = path[path.length - 1];
  return [...new Set(path.slice(0, -1))].filter((a) => a !== origin);
}

/**
 * Replay a BGPlay response into a bucketed time series. Per-peer state is seeded
 * from `initial_state` and advanced by each announce (A, which replaces that
 * peer's path) or withdraw (W). Pass 1 ranks transit ASNs by how much their path
 * count grew from the window start (so a transit that suddenly absorbs most
 * paths, such as a stale-route carrier, ranks first). Pass 2 emits the series
 * for total visibility plus the top transits and derives burst markers. Pure.
 */
export function replayBgplay(
  data: BgplayResponse,
  prefix: string,
  opts: { startMs: number; endMs: number; viaAsn?: number; maxPoints?: number },
): ReplayResult {
  const want = normalizeCidr(prefix);
  const names = new Map<number, string>();
  for (const n of data.nodes || []) names.set(n.as_number, n.owner || '');

  const initial = (data.initial_state || []).filter((s) => normalizeCidr(s.target_prefix) === want);
  const events: PreparedEvent[] = (data.events || [])
    .filter((e) => e.attrs && normalizeCidr(e.attrs.target_prefix) === want)
    .map((e, i) => ({ t: parseUtc(e.timestamp), type: e.type, source: e.attrs.source_id, path: e.attrs.path || [], i, seq: e.seq ?? 0 }))
    .sort((a, b) => a.t - b.t || a.seq - b.seq || a.i - b.i);

  const sources = new Set<string>(initial.map((s) => s.source_id));
  for (const e of events) sources.add(e.source);

  // Pass 1: rank transits.
  const state = new Map<string, number[]>();
  const counts = new Map<number, number>();
  const stats = new Map<number, { start: number; peak: number }>();
  const origins = new Set<number>();
  const add = (path: number[], d: number) => {
    if (path.length) origins.add(path[path.length - 1]);
    for (const asn of transitsOf(path)) {
      const n = (counts.get(asn) || 0) + d;
      counts.set(asn, n);
      const s = stats.get(asn) || { start: 0, peak: 0 };
      if (n > s.peak) s.peak = n;
      stats.set(asn, s);
    }
  };
  for (const s of initial) { state.set(s.source_id, s.path); add(s.path, 1); }
  for (const [asn, n] of counts) stats.set(asn, { start: n, peak: n });
  for (const e of events) {
    const old = state.get(e.source);
    if (old) add(old, -1);
    if (e.type === 'A') { state.set(e.source, e.path); add(e.path, 1); } else state.delete(e.source);
  }
  const ranked: TransitStat[] = [...stats.entries()]
    .map(([asn, s]) => ({ asn, name: names.get(asn) || '', start: s.start, peak: s.peak, end: counts.get(asn) || 0, peak_change: s.peak - s.start }))
    .sort((a, b) => b.peak_change - a.peak_change || b.peak - a.peak);
  const top = ranked.slice(0, TOP_TRANSITS);
  if (opts.viaAsn && !top.some((t) => t.asn === opts.viaAsn)) {
    const forced = ranked.find((t) => t.asn === opts.viaAsn);
    top.push(forced || { asn: opts.viaAsn, name: names.get(opts.viaAsn) || '', start: 0, peak: 0, end: 0, peak_change: 0 });
  }
  const tracked = top.map((t) => t.asn);
  const defaultVia = opts.viaAsn ?? (top.find((t) => t.peak_change > 0)?.asn ?? top[0]?.asn ?? null);

  // Pass 2: bucketed series + derived markers.
  const span = Math.max(1000, opts.endMs - opts.startMs);
  const bucketMs = Math.max(1000, Math.ceil(span / Math.max(10, opts.maxPoints ?? 1000) / 1000) * 1000);
  const nBuckets = Math.ceil(span / bucketMs);
  const timestamps: string[] = [];
  const visible: number[] = [];
  const visibleMin: number[] = [];
  const visibleMax: number[] = [];
  const via: Record<string, number[]> = {};
  for (const asn of tracked) via[asn] = [];

  state.clear();
  const viaCounts = new Map<number, number>(tracked.map((a) => [a, 0]));
  const trackedSet = new Set(tracked);
  const bump = (path: number[], d: number) => {
    for (const asn of transitsOf(path)) if (trackedSet.has(asn)) viaCounts.set(asn, (viaCounts.get(asn) || 0) + d);
  };
  for (const s of initial) { state.set(s.source_id, s.path); bump(s.path, 1); }

  const changes: Array<{ t: number; before: number; after: number }> = [];
  let ei = 0;
  for (let b = 0; b < nBuckets; b++) {
    const bEnd = Math.min(opts.startMs + (b + 1) * bucketMs, opts.endMs + 1);
    let lo = state.size;
    let hi = state.size;
    while (ei < events.length && events[ei].t < bEnd) {
      const e = events[ei++];
      const before = state.size;
      const old = state.get(e.source);
      if (old) bump(old, -1);
      if (e.type === 'A') { state.set(e.source, e.path); bump(e.path, 1); } else state.delete(e.source);
      if (state.size !== before) changes.push({ t: e.t, before, after: state.size });
      if (state.size < lo) lo = state.size;
      if (state.size > hi) hi = state.size;
    }
    timestamps.push(new Date(opts.startMs + b * bucketMs).toISOString());
    visible.push(state.size);
    visibleMin.push(lo);
    visibleMax.push(hi);
    for (const asn of tracked) via[asn].push(viaCounts.get(asn) || 0);
  }

  return {
    prefix,
    start: new Date(opts.startMs).toISOString(),
    end: new Date(opts.endMs).toISOString(),
    bucket_seconds: bucketMs / 1000,
    peers_total: sources.size,
    event_count: events.length,
    timestamps,
    visible,
    visible_min: visibleMin,
    visible_max: visibleMax,
    via,
    top_transits: top,
    default_via: defaultVia,
    origins: [...origins].map((asn) => ({ asn, name: names.get(asn) || '' })),
    derived_markers: deriveMarkers(changes, Math.max(3, Math.round(sources.size * 0.05))),
  };
}

/**
 * Turn visibility-changing events into markers: transitions to/from zero, plus
 * bursts where the visible path count moves by at least `threshold` within
 * BURST_WINDOW_MS. A burst must open with two same-direction changes within
 * BURST_GAP_MS so an isolated earlier flap doesn't anchor the marker. Pure.
 */
export function deriveMarkers(
  changes: Array<{ t: number; before: number; after: number }>,
  threshold: number,
): HistoryMarker[] {
  const out: HistoryMarker[] = [];
  const iso = (t: number) => new Date(t).toISOString();
  for (const c of changes) {
    if (c.before > 0 && c.after === 0) out.push({ t: iso(c.t), kind: 'zero', source: 'derived', label: 'Last RIS peer withdrew' });
    if (c.before === 0 && c.after > 0) out.push({ t: iso(c.t), kind: 'first_announce', source: 'derived', label: 'First RIS peer announced' });
  }

  let i = 0;
  while (i < changes.length) {
    const c = changes[i];
    const dir = Math.sign(c.after - c.before);
    const next = changes[i + 1];
    const opensBurst = next && next.t - c.t <= BURST_GAP_MS && Math.sign(next.after - next.before) === dir;
    if (!opensBurst) { i++; continue; }
    let extreme = c.after;
    let j = i;
    while (j + 1 < changes.length && changes[j + 1].t - c.t <= BURST_WINDOW_MS) {
      j++;
      extreme = dir < 0 ? Math.min(extreme, changes[j].after) : Math.max(extreme, changes[j].after);
    }
    const delta = extreme - c.before;
    if (Math.abs(delta) >= threshold) {
      out.push(dir < 0
        ? { t: iso(c.t), kind: 'drop', source: 'derived', label: `Visibility drop (${delta} paths), likely withdrawal` }
        : { t: iso(c.t), kind: 'rise', source: 'derived', label: `Visibility rise (+${delta} paths), likely announcement` });
      i = j + 1;
    } else {
      i++;
    }
  }
  return out.sort((a, b) => a.t.localeCompare(b.t));
}

// ─── Annotations from local data ────────────────────────────────────

const ANNOTATED_ACTIONS: Record<string, { kind: HistoryMarker['kind']; source: HistoryMarker['source']; label: string }> = {
  advertise: { kind: 'advertise', source: 'tool', label: 'Advertised (this tool)' },
  withdraw: { kind: 'withdraw', source: 'tool', label: 'Withdrawn (this tool)' },
  bulk_advertise: { kind: 'advertise', source: 'bulk', label: 'Bulk advertise (account-wide)' },
  bulk_withdraw: { kind: 'withdraw', source: 'bulk', label: 'Bulk withdraw (account-wide)' },
  external_advertise: { kind: 'advertise', source: 'radar', label: 'External advertise detected (Radar)' },
  external_withdraw: { kind: 'withdraw', source: 'radar', label: 'External withdrawal detected (Radar)' },
  external_origin_change: { kind: 'origin_change', source: 'radar', label: 'Origin ASN change (Radar)' },
  propagation_low_visibility: { kind: 'alert', source: 'alert', label: 'Low visibility alert' },
  propagation_unexpected_transit: { kind: 'alert', source: 'alert', label: 'Unexpected transit alert' },
  propagation_stale_routes: { kind: 'alert', source: 'alert', label: 'Stale routes alert' },
};

function mentionsCidr(text: string, cidr: string): boolean {
  const escaped = cidr.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  return new RegExp(`(^|[^0-9a-f.:])${escaped}($|[^0-9])`, 'i').test(text);
}

/**
 * Markers for a CIDR from local records: tool/Radar/alert entries in
 * activity_log (user + account scoped; bulk toggles have no per-CIDR detail so
 * they are shown account-wide) and Cloudflare webhook events (account scoped).
 * Webhook rows in activity_log are skipped to avoid double markers.
 */
export async function loadAnnotations(
  db: D1Database, email: string, accountId: string, cidr: string, startMs: number, endMs: number,
): Promise<HistoryMarker[]> {
  const out: HistoryMarker[] = [];
  const from = toSqlite(startMs);
  const to = toSqlite(endMs);
  const actions = Object.keys(ANNOTATED_ACTIONS);

  const activity = await db.prepare(
    `SELECT action, details, created_at FROM activity_log
      WHERE user_email = ? AND account_id = ? AND created_at >= ? AND created_at <= ?
        AND action IN (${actions.map(() => '?').join(', ')})
      ORDER BY created_at ASC LIMIT 1000`,
  ).bind(email, accountId, from, to, ...actions).all<{ action: string; details: string; created_at: string }>();
  for (const r of activity.results || []) {
    const meta = ANNOTATED_ACTIONS[r.action];
    if (meta.source !== 'bulk' && !mentionsCidr(r.details || '', cidr)) continue;
    out.push({ t: new Date(parseUtc(r.created_at)).toISOString(), kind: meta.kind, source: meta.source, label: meta.label });
  }

  try {
    const hooks = await db.prepare(
      `SELECT action, alert_type, created_at FROM webhook_events
        WHERE account_id = ? AND created_at >= ? AND created_at <= ? AND cidrs LIKE ?
        ORDER BY created_at ASC LIMIT 500`,
    ).bind(accountId, from, to, `%"${cidr}"%`).all<{ action: string; alert_type: string; created_at: string }>();
    for (const r of hooks.results || []) {
      if (r.action !== 'advertise' && r.action !== 'withdraw') continue;
      out.push({
        t: new Date(parseUtc(r.created_at)).toISOString(),
        kind: r.action as 'advertise' | 'withdraw',
        source: 'webhook',
        label: `${r.action === 'advertise' ? 'Advertised' : 'Withdrawn'} (Cloudflare notification${r.alert_type ? `: ${r.alert_type}` : ''})`,
      });
    }
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    if (!/no such table/i.test(message)) throw e;
  }

  return out.sort((a, b) => a.t.localeCompare(b.t));
}

// ─── Withdraw intent (stale-route detection input) ──────────────────

/**
 * Record a tool-driven advertise/withdraw on the consolidated state row so the
 * stale-route alert knows when the prefix was meant to disappear. Best-effort:
 * never fails the caller's toggle.
 */
export async function recordAdvertiseIntent(db: D1Database, accountId: string, cidr: string, advertised: boolean): Promise<void> {
  try {
    await ensureBgpHistorySchema(db);
    await db.prepare(
      `UPDATE prefix_radar_state
          SET cf_advertised = ?,
              last_withdraw_intent_at = CASE WHEN ? = 1 THEN NULL ELSE datetime('now') END,
              updated_at = datetime('now')
        WHERE account_id = ? AND cidr = ?`,
    ).bind(advertised ? 1 : 0, advertised ? 1 : 0, accountId, cidr).run();
  } catch (err) {
    console.error(`recordAdvertiseIntent failed for ${cidr}:`, err);
  }
}

/**
 * Control-plane counterpart, called before `cf_advertised` is refreshed: a flip
 * from advertised (1) to withdrawn (0) starts the stale-route clock; becoming
 * advertised clears it. Unknown (null) leaves it alone. Only a flip counts, so
 * prefixes that were never advertised by Cloudflare (e.g. announced by the
 * customer elsewhere) don't raise stale-route alerts.
 */
export async function recordControlPlaneIntent(
  db: D1Database, accountId: string, cidr: string, advertised: boolean | null,
): Promise<void> {
  if (advertised === null) return;
  await db.prepare(
    `UPDATE prefix_radar_state
        SET last_withdraw_intent_at = CASE
              WHEN ? = 1 THEN NULL
              WHEN cf_advertised = 1 THEN datetime('now')
              ELSE last_withdraw_intent_at END
      WHERE account_id = ? AND cidr = ?`,
  ).bind(advertised ? 1 : 0, accountId, cidr).run();
}

// ─── Propagation alerts ─────────────────────────────────────────────

interface AlertSlot { n: number; active: boolean; asn?: number }
export interface PropAlertState {
  low_vis?: AlertSlot;
  transit?: AlertSlot;
  stale?: AlertSlot;
  baseline?: { computed_at: number; ready: boolean; shares: Record<string, number> };
}

/**
 * Debounce + edge trigger: a condition must hold for CONFIRM_POLLS consecutive
 * polls to fire once; it re-arms only after the condition clears. Pure.
 */
export function stepAlert(prev: AlertSlot | undefined, condition: boolean): { next: AlertSlot; fire: boolean } {
  if (!condition) return { next: { n: 0, active: false }, fire: false };
  const n = (prev?.n || 0) + 1;
  if (prev?.active) return { next: { ...prev, n }, fire: false };
  if (n >= CONFIRM_POLLS) return { next: { n, active: true }, fire: true };
  return { next: { n, active: false }, fire: false };
}

/** Max share each transit ASN reached over the prior 7 days (excluding the last hour). */
async function computeBaseline(db: D1Database, accountId: string, cidr: string): Promise<PropAlertState['baseline']> {
  const now = Date.now();
  const oldest = await db.prepare(
    'SELECT MIN(observed_at) AS t FROM prefix_bgp_history WHERE account_id = ? AND cidr = ?',
  ).bind(accountId, cidr).first<{ t: string | null }>();
  const ready = !!oldest?.t && now - parseUtc(oldest.t) >= BASELINE_WARMUP_MS;
  const shares: Record<string, number> = {};
  if (ready) {
    const rows = await db.prepare(
      `SELECT transit_counts, route_count FROM prefix_bgp_history
        WHERE account_id = ? AND cidr = ? AND observed_at >= ? AND observed_at <= ? AND route_count > 0`,
    ).bind(accountId, cidr, toSqlite(now - 7 * 24 * 3600_000), toSqlite(now - 3600_000))
      .all<{ transit_counts: string; route_count: number }>();
    for (const r of rows.results || []) {
      for (const [asn, n] of Object.entries(safeParse<Record<string, number>>(r.transit_counts, {}))) {
        shares[asn] = Math.max(shares[asn] || 0, n / r.route_count);
      }
    }
  }
  return { computed_at: now, ready, shares };
}

const pct = (x: number) => Math.round(x * 100);

/**
 * Evaluate the propagation alerts for one CIDR after a poll. Emission goes
 * through `emit` (the poller's maybeEmit, which applies tool-toggle suppression)
 * so this module has no dependency on the poller.
 */
export async function evaluatePropagation(
  env: Env,
  accountId: string,
  snap: RadarSnapshot,
  emit: (eventType: string, details: string) => Promise<boolean>,
): Promise<void> {
  await ensureBgpHistorySchema(env.DB);
  const row = await env.DB.prepare(
    `SELECT announced, cf_advertised, last_withdraw_intent_at, prop_alert_state
       FROM prefix_radar_state WHERE account_id = ? AND cidr = ?`,
  ).bind(accountId, snap.cidr).first<{
    announced: number; cf_advertised: number | null; last_withdraw_intent_at: string | null; prop_alert_state: string;
  }>();
  if (!row) return;

  const st = safeParse<PropAlertState>(row.prop_alert_state, {});
  const { cidr } = snap;
  const announced = !!row.announced;

  // 1. Low visibility while (committed) announced.
  const lowVis = stepAlert(st.low_vis, announced && snap.total_peers > 0 && snap.visibility < LOW_VIS_THRESHOLD);
  st.low_vis = lowVis.next;
  if (lowVis.fire) {
    await emit('propagation_low_visibility',
      `Prefix ${cidr} is announced but only ${pct(snap.visibility)}% of Radar peers see it (threshold ${pct(LOW_VIS_THRESHOLD)}%)`);
  }

  // 2. Unexpected transit: a transit carrying most paths that was minor in the 7-day baseline.
  const candidates = snap.route_count >= MIN_ROUTES_FOR_TRANSIT && announced
    ? Object.entries(snap.transit_counts).filter(([, n]) => n / snap.route_count >= UNEXPECTED_TRANSIT_SHARE)
    : [];
  let unexpected: { asn: number; share: number; baseline: number } | null = null;
  if (candidates.length) {
    if (!st.baseline || Date.now() - st.baseline.computed_at >= BASELINE_REFRESH_MS) {
      st.baseline = await computeBaseline(env.DB, accountId, cidr);
    }
    if (st.baseline?.ready) {
      for (const [asn, n] of candidates) {
        const base = st.baseline.shares[asn] || 0;
        if (base < BASELINE_MAX_SHARE && (!unexpected || n / snap.route_count > unexpected.share)) {
          unexpected = { asn: Number(asn), share: n / snap.route_count, baseline: base };
        }
      }
    }
  }
  const transit = stepAlert(st.transit, !!unexpected);
  st.transit = transit.next;
  if (transit.fire && unexpected) {
    st.transit.asn = unexpected.asn;
    await emit('propagation_unexpected_transit',
      `Unexpected transit for ${cidr}: AS${unexpected.asn} now carries ${pct(unexpected.share)}% of visible paths ` +
      `(7-day baseline max ${pct(unexpected.baseline)}%)`);
  }

  // 3. Stale routes: withdrawn by the tool/control plane but still visible.
  let clearIntent = false;
  let staleCond = false;
  if (row.last_withdraw_intent_at && row.cf_advertised !== 1) {
    if (snap.route_count === 0) clearIntent = true;
    else staleCond = Date.now() - parseUtc(row.last_withdraw_intent_at) >= STALE_AFTER_MS;
  }
  const stale = stepAlert(st.stale, staleCond);
  st.stale = stale.next;
  if (stale.fire && row.last_withdraw_intent_at) {
    const mins = Math.round((Date.now() - parseUtc(row.last_withdraw_intent_at)) / 60000);
    const via = snap.dominant_transit_asn ? `, mostly via AS${snap.dominant_transit_asn} (${pct(snap.dominant_share)}%)` : '';
    await emit('propagation_stale_routes',
      `Prefix ${cidr} was withdrawn ${mins} min ago but ${snap.route_count} route(s) are still visible${via}`);
  }

  await env.DB.prepare(
    `UPDATE prefix_radar_state
        SET prop_alert_state = ?,
            last_withdraw_intent_at = CASE WHEN ? = 1 THEN NULL ELSE last_withdraw_intent_at END
      WHERE account_id = ? AND cidr = ?`,
  ).bind(JSON.stringify(st), clearIntent ? 1 : 0, accountId, cidr).run();
}
