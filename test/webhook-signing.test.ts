import { describe, it, expect } from 'vitest';
import { createPublicKey, verify } from 'node:crypto';
import {
  standardSignature, ed25519Signature, generateSecret, isValidWhsec, prepareWebhookConfig,
} from '../src/webhook-signing';
import { maskChannelConfig } from '../src/notifications-db';
import type { NotificationChannel } from '../src/types';

const ED25519_SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex');
const publicKeyOf = (whpk: string) =>
  createPublicKey({ key: Buffer.concat([ED25519_SPKI_PREFIX, Buffer.from(whpk.slice(5), 'base64')]), format: 'der', type: 'spki' });

describe('Standard Webhooks', () => {
  it('matches the spec test vector', async () => {
    const sig = await standardSignature(['whsec' + '_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw'], 'msg_p5jXN8AQM9LWM0D4loKWxJek', 1614265330, '{"test": 2432232314}');
    expect(sig).toBe('v1,g0hM9SsE+OTPJTGt/tmIKtSyZlE3uFJELVlNIOLJ1OE=');
  });

  it('emits one signature per active secret', async () => {
    const a = (await generateSecret('standard')).token;
    const b = (await generateSecret('standard')).token;
    expect(isValidWhsec(a)).toBe(true);
    expect((await standardSignature([a, b], 'msg_1', 1, '{}')).split(' ')).toHaveLength(2);
  });

  it('validates whsec_ secrets', () => {
    expect(isValidWhsec('whsec' + '_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw')).toBe(true);
    expect(isValidWhsec('MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw')).toBe(false);
    expect(isValidWhsec('whsec_c2hvcnQ=')).toBe(false);
    expect(isValidWhsec('whsec_!!!')).toBe(false);
  });

  it('Ed25519 signatures verify with the published whpk_ key', async () => {
    const { token, public_key } = await generateSecret('standard-ed25519');
    expect(token.startsWith('whsk_')).toBe(true);
    const sig = await ed25519Signature([token], 'msg_1', 1700000000, '{"a":1}');
    const m = /^v1a,(.+)$/.exec(sig)!;
    expect(verify(null, Buffer.from('msg_1.1700000000.{"a":1}'), publicKeyOf(public_key!), Buffer.from(m[1], 'base64'))).toBe(true);
  });
});

describe('prepareWebhookConfig', () => {
  const url = 'https://example.com';
  const now = Date.parse('2026-12-10T00:00:00Z');

  it('generates a secret for signing modes when none is given', async () => {
    const r = await prepareWebhookConfig({ url, auth_header: 'standard' }, null);
    expect(isValidWhsec(r.config.token)).toBe(true);
    expect(r.secret).toBe(r.config.token);
    const e = await prepareWebhookConfig({ url, auth_header: 'standard-ed25519', token: 'client-supplied' }, null);
    expect(e.config.token).toMatch(/^whsk_/);
    expect(e.public_key).toMatch(/^whpk_/);
    expect(e.config.public_key).toBe(e.public_key);
  });

  it('leaves Bearer / header modes alone and keeps a missing auth_header (Bearer default)', async () => {
    const r = await prepareWebhookConfig({ url, token: 'tk' }, null);
    expect(r).toEqual({ config: { url, token: 'tk' }, secret: undefined, public_key: undefined });
    const kept = await prepareWebhookConfig({ url, token: '••••', auth_header: 'authorization' }, { url, token: 'legacy' });
    expect(kept.config.token).toBe('legacy');
  });

  it('keeps masked tokens and never accepts previous_* from the client', async () => {
    const stored = { url, token: 'abcdefgh', auth_header: 'signature' as const };
    const r = await prepareWebhookConfig({ url, token: '••••efgh', auth_header: 'signature', previous_token: 'x', previous_until: '2999-01-01T00:00:00Z' }, stored);
    expect(r.config).toEqual(stored);
    expect(r.secret).toBeUndefined();
  });

  it('rotation keeps the old secret for the grace period', async () => {
    const stored = { url, token: 'old', auth_header: 'signature' as const };
    const r = await prepareWebhookConfig({ url, token: '••••', auth_header: 'signature' }, stored, { rotate: true, keepPreviousHours: 24, now });
    expect(r.config.token).toMatch(/^[0-9a-f]{64}$/);
    expect(r.config.previous_token).toBe('old');
    expect(r.config.previous_until).toBe('2026-12-11T00:00:00.000Z');
    const again = await prepareWebhookConfig({ ...r.config, token: '••••' }, r.config);
    expect(again.config.previous_token).toBe('old');
    const noGrace = await prepareWebhookConfig({ url, token: 'typed-new', auth_header: 'signature' }, stored);
    expect(noGrace.config.previous_token).toBeUndefined();
  });

  it('Ed25519 rotation keeps the old private key and only returns the new public key', async () => {
    const first = await prepareWebhookConfig({ url, auth_header: 'standard-ed25519' }, null);
    const kept = await prepareWebhookConfig({ url, auth_header: 'standard-ed25519', token: '••••' }, first.config);
    expect(kept.config.token).toBe(first.config.token);
    expect(kept.public_key).toBeUndefined();
    const rot = await prepareWebhookConfig({ url, auth_header: 'standard-ed25519' }, first.config, { rotate: true, keepPreviousHours: 1, now });
    expect(rot.config.token).not.toBe(first.config.token);
    expect(rot.config.previous_token).toBe(first.config.token);
    expect(rot.public_key).toBe(rot.config.public_key);
  });

  it('switching into a signing mode never reuses a header token as the key and clears rotation', async () => {
    // Stored without auth_header = legacy Bearer channel whose token was sent in clear.
    const stored = { url, token: 'sent-in-clear', previous_token: 'p', previous_until: '2999-01-01T00:00:00Z' };
    const r = await prepareWebhookConfig({ url, token: '••••lear', auth_header: 'standard' }, stored, { keepPreviousHours: 24 });
    expect(isValidWhsec(r.config.token)).toBe(true);
    expect(r.config.previous_token).toBeUndefined();
    const s = await prepareWebhookConfig({ url, token: '••••lear', auth_header: 'signature' }, stored);
    expect(s.config.token).not.toBe('sent-in-clear');
  });
});

describe('maskChannelConfig', () => {
  it('never returns the previous secret and hides expired grace periods', () => {
    const ch = (config: NotificationChannel['config']): NotificationChannel =>
      ({ id: 1, user_email: 'u@example.com', account_id: 'a', type: 'webhook', name: 'w', config, enabled: true });
    const active = maskChannelConfig(ch({ url: 'https://x', token: 'whsk_secretkeyABCD', previous_token: 'whsk_old', previous_until: '2999-01-01T00:00:00Z', public_key: 'whpk_pub' }));
    expect(JSON.stringify(active)).not.toContain('whsk_');
    expect(active.config).toEqual({ url: 'https://x', token: '••••ABCD', previous_until: '2999-01-01T00:00:00Z', public_key: 'whpk_pub' });
    const expired = maskChannelConfig(ch({ url: 'https://x', previous_token: 'old', previous_until: '2000-01-01T00:00:00Z' }));
    expect(expired.config).toEqual({ url: 'https://x' });
  });
});
