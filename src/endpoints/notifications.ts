import type {
  Env, NotificationChannel, NotificationSubscription, ChannelType, NotificationPayload,
} from '../types';
import { NOTIFICATION_EVENTS, WEBHOOK_AUTH_HEADERS } from '../types';
import { dispatchToChannel, mtlsBindings } from '../notify';
import {
  mapChannel, mapSubscription, mapLog, maskChannelConfig,
} from '../notifications-db';
import { isValidWhsec, prepareWebhookConfig } from '../webhook-signing';

const CHANNEL_TYPES: ChannelType[] = ['email', 'pagerduty', 'webhook'];

type ChannelConfig = NotificationChannel['config'];
/** Returned once after the broker generates a webhook signing secret (HMAC) or keypair (Ed25519). */
type Generated = { secret?: string; public_key?: string };

function validateConfig(env: Env, type: ChannelType, config: ChannelConfig): string | null {
  if (type === 'webhook') {
    if (!config.url) return 'Webhook URL required';
    let protocol: string;
    try { protocol = new URL(config.url).protocol; } catch { return 'Invalid webhook URL'; }
    if (protocol !== 'https:') return 'Webhook URL must use https';
    if (config.auth_header && !WEBHOOK_AUTH_HEADERS.includes(config.auth_header)) return 'Invalid webhook authentication mode';
    if (config.auth_header === 'signature' && !config.token) return 'A secret is required for HMAC signing';
    if (config.auth_header === 'standard' && !isValidWhsec(config.token)) {
      return 'Standard Webhooks secret must be whsec_ + base64 (at least 24 bytes); leave it empty to generate one';
    }
    if (config.auth_header === 'access-service-token' && (!config.access_client_id || !config.token)) {
      return 'Access service token client ID and client secret are required';
    }
    if (config.mtls && !mtlsBindings(env).includes(config.mtls)) return `mTLS certificate binding ${config.mtls} is not configured on this Worker`;
  }
  if (type === 'pagerduty' && !config.integration_key) return 'PagerDuty integration key required';
  if (type === 'email' && !config.email) return 'Email address required';
  return null;
}

// ─── Channels ───

export async function listChannels(env: Env, email: string, accountId: string): Promise<NotificationChannel[]> {
  const rows = await env.DB.prepare(
    'SELECT * FROM notification_channels WHERE user_email = ? AND account_id = ? ORDER BY created_at DESC'
  ).bind(email, accountId).all<Record<string, unknown>>();
  return (rows.results || []).map(mapChannel).map(maskChannelConfig);
}

export async function createChannel(
  env: Env, email: string, body: Record<string, any>,
): Promise<{ ok: boolean; id?: number; error?: string } & Generated> {
  const accountId = (body.account_id || '').trim();
  if (!accountId) return { ok: false, error: 'account_id is required' };
  const type = body.type as ChannelType;
  if (!CHANNEL_TYPES.includes(type)) return { ok: false, error: 'Invalid channel type' };
  const prepared: { config: ChannelConfig } & Generated =
    type === 'webhook' ? await prepareWebhookConfig(body.config || {}, null) : { config: body.config || {} };
  const { config } = prepared;
  const err = validateConfig(env, type, config);
  if (err) return { ok: false, error: err };
  if (type === 'email') config.provider = config.provider === 'cloudflare' ? 'cloudflare' : 'resend';
  const name = (body.name || '').trim() || type;

  const res = await env.DB.prepare(
    'INSERT INTO notification_channels (user_email, account_id, type, name, config, enabled) VALUES (?, ?, ?, ?, ?, 1)'
  ).bind(email, accountId, type, name, JSON.stringify(config)).run();
  return { ok: true, id: res.meta.last_row_id as number, secret: prepared.secret, public_key: prepared.public_key };
}

/**
 * Masked secret placeholders (••••) keep the stored secret. Webhook signing modes: `rotate` generates a new
 * secret / keypair; `keep_previous_hours` (0–168, default 0) keeps signing with the replaced secret for that long.
 */
export async function updateChannel(
  env: Env, email: string, id: number, body: Record<string, any>,
): Promise<{ ok: boolean; error?: string } & Generated> {
  const existing = await env.DB.prepare(
    'SELECT * FROM notification_channels WHERE id = ? AND user_email = ?'
  ).bind(id, email).first<Record<string, unknown>>();
  if (!existing) return { ok: false, error: 'Not found' };
  const ch = mapChannel(existing);

  const name = body.name !== undefined ? String(body.name).trim() : ch.name;
  const enabled = body.enabled !== undefined ? (body.enabled ? 1 : 0) : (ch.enabled ? 1 : 0);
  let config = ch.config;
  let generated: Generated = {};
  const rotate = body.rotate === true;
  const incoming: ChannelConfig | undefined = body.config ?? (rotate && ch.type === 'webhook' ? ch.config : undefined);
  if (incoming) {
    let next: ChannelConfig = { ...incoming };
    // Keep existing secrets when the client sends masked placeholders.
    if (next.integration_key && String(next.integration_key).startsWith('••')) next.integration_key = ch.config.integration_key;
    if (ch.type === 'webhook') {
      const hours = Number(body.keep_previous_hours);
      const p = await prepareWebhookConfig(next, ch.config, { rotate, keepPreviousHours: Number.isFinite(hours) ? hours : 0 });
      next = p.config;
      generated = { secret: p.secret, public_key: p.public_key };
    }
    const err = validateConfig(env, ch.type, next);
    if (err) return { ok: false, error: err };
    config = next;
  }
  await env.DB.prepare(
    'UPDATE notification_channels SET name = ?, enabled = ?, config = ? WHERE id = ? AND user_email = ?'
  ).bind(name, enabled, JSON.stringify(config), id, email).run();
  return { ok: true, ...generated };
}

/** Return the full (unmasked) secret for a channel, scoped to the owner. */
export async function revealChannelSecret(
  env: Env, email: string, id: number,
): Promise<{ ok: boolean; secret?: string; error?: string }> {
  const row = await env.DB.prepare(
    'SELECT * FROM notification_channels WHERE id = ? AND user_email = ?'
  ).bind(id, email).first<Record<string, unknown>>();
  if (!row) return { ok: false, error: 'Not found' };
  const channel = mapChannel(row);
  // Ed25519 private keys never leave the Worker; the receiver needs only the public key.
  const secret = channel.type === 'pagerduty' ? channel.config.integration_key
    : channel.config.auth_header === 'standard-ed25519' ? channel.config.public_key : channel.config.token;
  return { ok: true, secret: secret || '' };
}

export async function deleteChannel(env: Env, email: string, id: number): Promise<{ ok: boolean }> {
  await env.DB.prepare('DELETE FROM notification_channels WHERE id = ? AND user_email = ?').bind(id, email).run();
  return { ok: true };
}

export async function testChannel(env: Env, email: string, id: number): Promise<{ ok: boolean; error?: string }> {
  const row = await env.DB.prepare(
    'SELECT * FROM notification_channels WHERE id = ? AND user_email = ?'
  ).bind(id, email).first<Record<string, unknown>>();
  if (!row) return { ok: false, error: 'Not found' };
  const channel = mapChannel(row);
  const payload: NotificationPayload = {
    event_type: 'test',
    event_label: 'Test Notification',
    account_id: channel.account_id,
    title: 'Test notification from Prefix Manager',
    details: 'If you received this, the channel is configured correctly.',
    timestamp: new Date().toISOString(),
    delivery_id: `msg_test_${crypto.randomUUID().replace(/-/g, '')}`,
  };
  return dispatchToChannel(env, channel, payload);
}

// ─── Subscriptions ───

export async function getSubscriptions(
  env: Env, email: string, accountId: string,
): Promise<{ events: Record<string, string>; subscriptions: NotificationSubscription[] }> {
  const rows = await env.DB.prepare(
    'SELECT * FROM notification_subscriptions WHERE user_email = ? AND account_id = ?'
  ).bind(email, accountId).all<Record<string, unknown>>();
  return {
    events: NOTIFICATION_EVENTS,
    subscriptions: (rows.results || []).map(mapSubscription),
  };
}

export async function updateSubscription(
  env: Env, email: string, body: Record<string, any>,
): Promise<{ ok: boolean; error?: string }> {
  const accountId = (body.account_id || '').trim();
  const eventType = (body.event_type || '').trim();
  if (!accountId || !eventType) return { ok: false, error: 'account_id and event_type are required' };
  if (!NOTIFICATION_EVENTS[eventType]) return { ok: false, error: `Unknown event: ${eventType}` };
  const channelIds = Array.isArray(body.channel_ids) ? body.channel_ids.map(Number).filter((n: number) => !Number.isNaN(n)) : [];
  const enabled = body.enabled === undefined ? 1 : (body.enabled ? 1 : 0);

  await env.DB.prepare(
    `INSERT INTO notification_subscriptions (user_email, account_id, event_type, channel_ids, enabled, updated_at)
     VALUES (?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(user_email, account_id, event_type)
     DO UPDATE SET channel_ids = excluded.channel_ids, enabled = excluded.enabled, updated_at = datetime('now')`
  ).bind(email, accountId, eventType, JSON.stringify(channelIds), enabled).run();
  return { ok: true };
}

// ─── Log / queue status ───

export async function listLog(env: Env, email: string, accountId?: string) {
  const rows = accountId
    ? await env.DB.prepare(
        'SELECT * FROM notification_log WHERE user_email = ? AND account_id = ? ORDER BY created_at DESC LIMIT 100'
      ).bind(email, accountId).all<Record<string, unknown>>()
    : await env.DB.prepare(
        'SELECT * FROM notification_log WHERE user_email = ? ORDER BY created_at DESC LIMIT 100'
      ).bind(email).all<Record<string, unknown>>();
  return (rows.results || []).map(mapLog);
}

export async function retryLog(env: Env, email: string, id: number): Promise<{ ok: boolean; error?: string }> {
  const row = await env.DB.prepare(
    'SELECT * FROM notification_log WHERE id = ? AND user_email = ?'
  ).bind(id, email).first<Record<string, unknown>>();
  if (!row) return { ok: false, error: 'Not found' };

  await env.DB.prepare(
    "UPDATE notification_log SET status = 'queued', error = NULL, updated_at = datetime('now') WHERE id = ?"
  ).bind(id).run();
  try {
    await env.NOTIFY_QUEUE.send({ logId: id });
  } catch (err) {
    await env.DB.prepare(
      "UPDATE notification_log SET status = 'failed', error = ?, updated_at = datetime('now') WHERE id = ?"
    ).bind(`re-enqueue failed: ${err instanceof Error ? err.message : String(err)}`, id).run();
    return { ok: false, error: 'Failed to re-enqueue' };
  }
  return { ok: true };
}
