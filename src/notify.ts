import type { Env, NotificationChannel, NotificationPayload } from './types';
import { DEFAULT_AUTH_HEADER } from './types';
import { legacySignature, standardSignature, ed25519Signature } from './webhook-signing';

type Result = { ok: boolean; error?: string };

type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;

export const DELIVERY_TIMEOUT_MS = 10_000;

/** POST without following redirects (credentials must not follow a 3xx elsewhere), with a delivery timeout. */
async function postJson(url: string, body: unknown, extraHeaders: Record<string, string> = {}, fetcher: FetchFn = fetch): Promise<Result> {
  try {
    const resp = await fetcher(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...extraHeaders },
      body: typeof body === 'string' ? body : JSON.stringify(body),
      redirect: 'manual',
      signal: AbortSignal.timeout(DELIVERY_TIMEOUT_MS),
    });
    if (resp.status >= 300 && resp.status < 400) {
      return { ok: false, error: `HTTP ${resp.status}: redirect not followed (Location: ${resp.headers.get('location') || 'none'})` };
    }
    if (!resp.ok) return { ok: false, error: `HTTP ${resp.status}: ${(await resp.text()).slice(0, 200)}` };
    return { ok: true };
  } catch (err) {
    if (err instanceof Error && err.name === 'TimeoutError') return { ok: false, error: `Timed out after ${DELIVERY_TIMEOUT_MS / 1000}s` };
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

const MTLS_BINDING = /^MTLS_[A-Z0-9_]+$/;

function mtlsFetcher(env: Env, name: string): FetchFn | null {
  if (!MTLS_BINDING.test(name)) return null;
  const b = (env as unknown as Record<string, unknown>)[name] as { fetch?: unknown } | undefined;
  return b && typeof b.fetch === 'function' ? (b.fetch as FetchFn).bind(b) : null;
}

/** Names of the [[mtls_certificates]] bindings (MTLS_*) configured on this Worker. */
export function mtlsBindings(env: Env): string[] {
  return Object.keys(env).filter((k) => mtlsFetcher(env, k)).sort();
}

export const SIGNATURE_HEADER = 'prefix-mgr-signature';
export const ID_HEADER = 'prefix-mgr-id';

/** The current signing secret plus the previous one while its rotation grace period lasts. */
export function activeSecrets(config: NotificationChannel['config'], now = Date.now()): string[] {
  const { token, previous_token, previous_until } = config;
  const out = token ? [token] : [];
  if (previous_token && previous_until && Date.parse(previous_until) > now) out.push(previous_token);
  return out;
}

/**
 * Webhook delivery (https only, redirects not followed). Auth modes:
 * `authorization` (default, Bearer) / `cf-webhook-auth` (like native Cloudflare webhooks) send the token;
 * `signature` (prefix-mgr-signature), `standard` and `standard-ed25519` (Standard Webhooks) sign
 * id + timestamp + body with every active secret; `access-service-token` sends CF-Access-Client-Id/Secret.
 * Every request carries `prefix-mgr-id`, stable across retries of the same delivery.
 * With `mtls` set, the request presents the client certificate of that MTLS_* binding.
 */
export async function sendWebhook(env: Env, channel: NotificationChannel, p: NotificationPayload): Promise<Result> {
  const { url, token, mtls, access_client_id } = channel.config;
  const auth_header = channel.config.auth_header || DEFAULT_AUTH_HEADER;
  if (!url) return { ok: false, error: 'Webhook URL missing' };
  let protocol = '';
  try { protocol = new URL(url).protocol; } catch { /* invalid */ }
  if (protocol !== 'https:') return { ok: false, error: 'Webhook URL must use https; edit the channel to fix it' };
  let fetcher: FetchFn = fetch;
  if (mtls) {
    const f = mtlsFetcher(env, mtls);
    if (!f) return { ok: false, error: `mTLS certificate binding ${mtls} is not configured on this Worker` };
    fetcher = f;
  }
  const { delivery_id, ...rest } = p;
  const body = JSON.stringify({ type: 'prefix_manager_event', ...rest });
  const id = delivery_id || `msg_${crypto.randomUUID().replace(/-/g, '')}`;
  const t = Math.floor(Date.now() / 1000);
  const h: Record<string, string> = { [ID_HEADER]: id };
  const secrets = activeSecrets(channel.config);
  if (auth_header === 'standard' || auth_header === 'standard-ed25519') {
    if (!secrets.length) return { ok: false, error: 'Signing secret missing' };
    h['webhook-id'] = id;
    h['webhook-timestamp'] = String(t);
    h['webhook-signature'] = auth_header === 'standard'
      ? await standardSignature(secrets, id, t, body) : await ed25519Signature(secrets, id, t, body);
  } else if (auth_header === 'access-service-token') {
    if (!token || !access_client_id) return { ok: false, error: 'Access service token client ID / secret missing' };
    h['CF-Access-Client-Id'] = access_client_id;
    h['CF-Access-Client-Secret'] = token;
  } else if (token) {
    if (auth_header === 'cf-webhook-auth') h['cf-webhook-auth'] = token;
    else if (auth_header === 'signature') h[SIGNATURE_HEADER] = await legacySignature(secrets, id, t, body);
    else h['Authorization'] = `Bearer ${token}`;
  }
  return postJson(url, body, h, fetcher);
}

/**
 * Trigger a PagerDuty incident via the Events API v2.
 */
export async function sendPagerDuty(
  integrationKey: string,
  payload: NotificationPayload,
): Promise<Result> {
  const { delivery_id: _d, ...details } = payload;
  return postJson('https://events.pagerduty.com/v2/enqueue', {
    routing_key: integrationKey,
    event_action: 'trigger',
    dedup_key: `prefix-mgr-${payload.account_id}-${payload.event_type}-${payload.title}`,
    payload: {
      summary: `${payload.event_label}: ${payload.title}`,
      source: `prefix-mgr/${payload.account_id}`,
      severity: /^(external|propagation)_/.test(payload.event_type) ? 'warning' : 'info',
      custom_details: details,
    },
  });
}

/**
 * Send an email via the Resend API. Requires RESEND_API_KEY + ALERT_FROM_EMAIL.
 */
async function sendResendEmail(
  env: Env,
  to: string,
  subject: string,
  html: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!env.RESEND_API_KEY) return { ok: false, error: 'RESEND_API_KEY not configured' };
  if (!env.ALERT_FROM_EMAIL) return { ok: false, error: 'ALERT_FROM_EMAIL not configured' };

  return postJson('https://api.resend.com/emails', { from: env.ALERT_FROM_EMAIL, to: [to], subject, html },
    { 'Authorization': `Bearer ${env.RESEND_API_KEY}` });
}

/**
 * Send an email via Cloudflare Email Sending (the send_email binding). Requires
 * the SEND_EMAIL binding + ALERT_FROM_EMAIL as an approved sender.
 */
async function sendCfEmail(
  env: Env,
  to: string,
  subject: string,
  html: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!env.SEND_EMAIL) return { ok: false, error: 'SEND_EMAIL binding not configured (add a [[send_email]] binding named "SEND_EMAIL" to wrangler.toml)' };
  if (!env.ALERT_FROM_EMAIL) return { ok: false, error: 'ALERT_FROM_EMAIL not configured' };

  try {
    await env.SEND_EMAIL.send({
      from: { name: 'Prefix Manager', email: env.ALERT_FROM_EMAIL },
      to,
      subject,
      html,
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Send an email via the channel's configured provider ("cloudflare" for
 * Cloudflare Email Sending, otherwise Resend).
 */
export async function sendEmail(
  env: Env,
  to: string,
  payload: NotificationPayload,
  provider?: string,
): Promise<{ ok: boolean; error?: string }> {
  const subject = `Prefix Manager: ${payload.event_label}`;
  const html =
    `<h2>Prefix Manager Notification</h2>` +
    `<p><strong>${escapeHtml(payload.event_label)}</strong></p>` +
    `<table cellpadding="6" style="border-collapse:collapse;font-family:sans-serif;font-size:14px">` +
    `<tr><td><b>Event</b></td><td>${escapeHtml(payload.event_label)}</td></tr>` +
    `<tr><td><b>Account</b></td><td>${escapeHtml(payload.account_id)}</td></tr>` +
    `<tr><td><b>Summary</b></td><td>${escapeHtml(payload.title)}</td></tr>` +
    `<tr><td><b>Details</b></td><td>${escapeHtml(payload.details)}</td></tr>` +
    `<tr><td><b>Time</b></td><td>${escapeHtml(payload.timestamp)}</td></tr>` +
    `</table>`;

  if (provider === 'cloudflare') return sendCfEmail(env, to, subject, html);
  return sendResendEmail(env, to, subject, html);
}

/**
 * Dispatch a notification through a single channel based on its type.
 */
export async function dispatchToChannel(
  env: Env,
  channel: NotificationChannel,
  payload: NotificationPayload,
): Promise<{ ok: boolean; error?: string }> {
  switch (channel.type) {
    case 'webhook':
      return sendWebhook(env, channel, payload);
    case 'pagerduty':
      if (!channel.config.integration_key) return { ok: false, error: 'PagerDuty integration key missing' };
      return sendPagerDuty(channel.config.integration_key, payload);
    case 'email':
      if (!channel.config.email) return { ok: false, error: 'Email address missing' };
      return sendEmail(env, channel.config.email, payload, channel.config.provider);
    default:
      return { ok: false, error: `Unknown channel type: ${(channel as { type: string }).type}` };
  }
}

function escapeHtml(s: string): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
