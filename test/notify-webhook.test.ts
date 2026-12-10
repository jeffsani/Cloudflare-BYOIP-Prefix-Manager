import { describe, it, expect, vi, afterEach } from 'vitest';
import { createHmac } from 'node:crypto';
import { sendWebhook, mtlsBindings, SIGNATURE_HEADER, ID_HEADER } from '../src/notify';
import type { Env, NotificationChannel, NotificationPayload } from '../src/types';

const payload: NotificationPayload = {
  event_type: 'test', event_label: 'Test Notification', account_id: 'a', title: 't', details: 'd',
  timestamp: '2026-12-10T00:00:00.000Z',
};
const channel = (config: NotificationChannel['config']): NotificationChannel =>
  ({ id: 1, user_email: 'u@example.com', account_id: 'a', type: 'webhook', name: 'w', config, enabled: true });
const env = (extra: Record<string, unknown> = {}) => ({ DB: {}, ...extra }) as unknown as Env;
const callInit = (f: ReturnType<typeof vi.fn>, i = 0) => (f.mock.calls[i] as unknown as [string, RequestInit])[1];
const headersOf = (f: ReturnType<typeof vi.fn>, i = 0) => callInit(f, i).headers as Record<string, string>;

afterEach(() => vi.unstubAllGlobals());

describe('sendWebhook', () => {
  it('defaults to Authorization: Bearer for channels without auth_header and keeps the body format', async () => {
    const f = vi.fn(async () => new Response('ok'));
    vi.stubGlobal('fetch', f);
    const r = await sendWebhook(env(), channel({ url: 'https://example.com/h', token: 'tk' }), { ...payload, delivery_id: 'msg_abc' });
    expect(r.ok).toBe(true);
    expect(headersOf(f)['Authorization']).toBe('Bearer tk');
    expect(headersOf(f)[ID_HEADER]).toBe('msg_abc');
    expect(callInit(f).body).toBe(JSON.stringify({ type: 'prefix_manager_event', ...payload }));
  });

  it('keeps the cf-webhook-auth mode', async () => {
    const f = vi.fn(async () => new Response('ok'));
    vi.stubGlobal('fetch', f);
    await sendWebhook(env(), channel({ url: 'https://example.com', token: 'tk', auth_header: 'cf-webhook-auth' }), payload);
    expect(headersOf(f)['cf-webhook-auth']).toBe('tk');
    expect(headersOf(f)['Authorization']).toBeUndefined();
  });

  it('signs the body with HMAC-SHA256 (v1, and v2 covering the id) and does not send the secret', async () => {
    const f = vi.fn(async () => new Response('ok'));
    vi.stubGlobal('fetch', f);
    await sendWebhook(env(), channel({ url: 'https://example.com/h', token: 's3cret', auth_header: 'signature' }), { ...payload, delivery_id: 'msg_abc' });
    const init = callInit(f);
    const h = headersOf(f);
    expect(JSON.stringify(h)).not.toContain('s3cret');
    const m = /^t=(\d+),id=msg_abc,v1=([0-9a-f]{64}),v2=([0-9a-f]{64})$/.exec(h[SIGNATURE_HEADER])!;
    expect(m).toBeTruthy();
    expect(m[2]).toBe(createHmac('sha256', 's3cret').update(`${m[1]}.${init.body}`).digest('hex'));
    expect(m[3]).toBe(createHmac('sha256', 's3cret').update(`msg_abc.${m[1]}.${init.body}`).digest('hex'));
  });

  it('signs with the previous secret only during its grace period', async () => {
    const f = vi.fn(async () => new Response('ok'));
    vi.stubGlobal('fetch', f);
    const base = { url: 'https://example.com', token: 'new', auth_header: 'signature' as const, previous_token: 'old' };
    await sendWebhook(env(), channel({ ...base, previous_until: new Date(Date.now() + 60_000).toISOString() }), payload);
    await sendWebhook(env(), channel({ ...base, previous_until: new Date(Date.now() - 60_000).toISOString() }), payload);
    expect(headersOf(f, 0)[SIGNATURE_HEADER].match(/v1=/g)).toHaveLength(2);
    expect(headersOf(f, 1)[SIGNATURE_HEADER].match(/v1=/g)).toHaveLength(1);
  });

  it('sends Standard Webhooks headers', async () => {
    const f = vi.fn(async () => new Response('ok'));
    vi.stubGlobal('fetch', f);
    const secret = 'whsec' + '_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw';
    await sendWebhook(env(), channel({ url: 'https://example.com', token: secret, auth_header: 'standard' }), { ...payload, delivery_id: 'msg_1' });
    const init = callInit(f);
    const h = headersOf(f);
    expect(h['webhook-id']).toBe('msg_1');
    const expected = createHmac('sha256', Buffer.from(secret.slice(6), 'base64')).update(`msg_1.${h['webhook-timestamp']}.${init.body}`).digest('base64');
    expect(h['webhook-signature']).toBe(`v1,${expected}`);
  });

  it('sends Cloudflare Access service token headers', async () => {
    const f = vi.fn(async () => new Response('ok'));
    vi.stubGlobal('fetch', f);
    await sendWebhook(env(), channel({ url: 'https://example.com', token: 'sec', access_client_id: 'cid.access', auth_header: 'access-service-token' }), payload);
    expect(headersOf(f)['CF-Access-Client-Id']).toBe('cid.access');
    expect(headersOf(f)['CF-Access-Client-Secret']).toBe('sec');
  });

  it('generates a delivery id when none is given', async () => {
    const f = vi.fn(async () => new Response('ok'));
    vi.stubGlobal('fetch', f);
    await sendWebhook(env(), channel({ url: 'https://example.com' }), payload);
    expect(headersOf(f)[ID_HEADER]).toMatch(/^msg_[0-9a-f]{32}$/);
  });

  it('refuses http URLs at delivery', async () => {
    const f = vi.fn();
    vi.stubGlobal('fetch', f);
    const r = await sendWebhook(env(), channel({ url: 'http://example.com', token: 'tk' }), payload);
    expect(r).toEqual({ ok: false, error: 'Webhook URL must use https; edit the channel to fix it' });
    expect(f).not.toHaveBeenCalled();
  });

  it('does not follow redirects and sets a timeout', async () => {
    const f = vi.fn(async () => new Response(null, { status: 302, headers: { location: 'http://evil.example/x' } }));
    vi.stubGlobal('fetch', f);
    const r = await sendWebhook(env(), channel({ url: 'https://example.com', token: 'tk' }), payload);
    expect(r).toEqual({ ok: false, error: 'HTTP 302: redirect not followed (Location: http://evil.example/x)' });
    expect(callInit(f).redirect).toBe('manual');
    expect(callInit(f).signal).toBeInstanceOf(AbortSignal);
  });

  it('reports a timeout clearly', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new DOMException('timed out', 'TimeoutError'); }));
    const r = await sendWebhook(env(), channel({ url: 'https://example.com' }), payload);
    expect(r).toEqual({ ok: false, error: 'Timed out after 10s' });
  });

  it('sends through the mTLS binding instead of the global fetch', async () => {
    const global = vi.fn(async () => new Response('ok'));
    vi.stubGlobal('fetch', global);
    const cert = { fetch: vi.fn(async () => new Response('ok')) };
    const r = await sendWebhook(env({ MTLS_SOC: cert }), channel({ url: 'https://example.com', mtls: 'MTLS_SOC' }), payload);
    expect(r.ok).toBe(true);
    expect(cert.fetch).toHaveBeenCalledOnce();
    expect(global).not.toHaveBeenCalled();
  });

  it('fails clearly when the mTLS binding is missing', async () => {
    vi.stubGlobal('fetch', vi.fn());
    const r = await sendWebhook(env(), channel({ url: 'https://example.com', mtls: 'MTLS_GONE' }), payload);
    expect(r).toEqual({ ok: false, error: 'mTLS certificate binding MTLS_GONE is not configured on this Worker' });
  });
});

describe('mtlsBindings', () => {
  it('lists only MTLS_* bindings that have fetch', () => {
    const fetcher = { fetch: () => undefined };
    expect(mtlsBindings(env({ MTLS_B: fetcher, MTLS_A: fetcher, MTLS_STR: 'x', DB2: fetcher, mtls_lower: fetcher }))).toEqual(['MTLS_A', 'MTLS_B']);
  });
});
