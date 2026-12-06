import type { Env, NotificationChannel, NotificationPayload } from './types';

/**
 * POST a JSON payload to an arbitrary webhook URL. If a bearer token is
 * provided, it is sent as an `Authorization: Bearer <token>` header.
 */
export async function sendWebhook(
  url: string,
  payload: NotificationPayload,
  token?: string,
): Promise<{ ok: boolean; error?: string }> {
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const resp = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ type: 'prefix_manager_event', ...payload }),
    });
    if (!resp.ok) {
      const text = await resp.text();
      return { ok: false, error: `HTTP ${resp.status}: ${text.slice(0, 200)}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Trigger a PagerDuty incident via the Events API v2.
 */
export async function sendPagerDuty(
  integrationKey: string,
  payload: NotificationPayload,
): Promise<{ ok: boolean; error?: string }> {
  try {
    const resp = await fetch('https://events.pagerduty.com/v2/enqueue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        routing_key: integrationKey,
        event_action: 'trigger',
        dedup_key: `prefix-mgr-${payload.account_id}-${payload.event_type}-${payload.title}`,
        payload: {
          summary: `${payload.event_label}: ${payload.title}`,
          source: `prefix-mgr/${payload.account_id}`,
          severity: payload.event_type.startsWith('external_') ? 'warning' : 'info',
          custom_details: payload,
        },
      }),
    });
    if (!resp.ok) {
      const text = await resp.text();
      return { ok: false, error: `HTTP ${resp.status}: ${text.slice(0, 200)}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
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

  try {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from: env.ALERT_FROM_EMAIL, to: [to], subject, html }),
    });
    if (!resp.ok) {
      const text = await resp.text();
      return { ok: false, error: `HTTP ${resp.status}: ${text.slice(0, 200)}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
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
      if (!channel.config.url) return { ok: false, error: 'Webhook URL missing' };
      return sendWebhook(channel.config.url, payload, channel.config.token);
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
