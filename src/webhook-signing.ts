/**
 * Outbound webhook signatures. Pure WebCrypto, no Workers bindings.
 *
 * - `signature` mode: `prefix-mgr-signature: t=<t>,id=<id>,v1=<hex HMAC(t.body)>,v2=<hex HMAC(id.t.body)>`
 * - `standard` (Standard Webhooks, https://www.standardwebhooks.com): `webhook-signature: v1,<b64 HMAC(id.t.body)>`,
 *   key = base64 part of the `whsec_` secret
 * - `standard-ed25519` (Standard Webhooks v1a): `webhook-signature: v1a,<b64 Ed25519(id.t.body)>`
 *
 * Each signer takes every active secret (current first, then the previous one during rotation) and emits one
 * signature per secret, so receivers holding either secret verify.
 */

import { DEFAULT_AUTH_HEADER, type NotificationChannel } from './types';

const enc = new TextEncoder();

export const WHSEC_PREFIX = 'whsec_';
export const WHSK_PREFIX = 'whsk_';
export const WHPK_PREFIX = 'whpk_';

export function b64encode(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

export function b64decode(s: string): Uint8Array {
  const bin = atob(s);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

const hex = (bytes: Uint8Array) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');

async function hmac(key: Uint8Array, msg: string): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(msg)));
}

/** `whsec_` + base64 that decodes to at least 24 bytes. */
export function isValidWhsec(s: string | undefined): boolean {
  if (!s?.startsWith(WHSEC_PREFIX)) return false;
  try { return b64decode(s.slice(WHSEC_PREFIX.length)).length >= 24; } catch { return false; }
}

export function isValidWhsk(s: string | undefined): boolean {
  if (!s?.startsWith(WHSK_PREFIX)) return false;
  try { return b64decode(s.slice(WHSK_PREFIX.length)).length > 32; } catch { return false; }
}

export async function legacySignature(secrets: string[], id: string, t: number, body: string): Promise<string> {
  const parts = [`t=${t}`, `id=${id}`];
  for (const s of secrets) {
    const key = enc.encode(s);
    parts.push(`v1=${hex(await hmac(key, `${t}.${body}`))}`, `v2=${hex(await hmac(key, `${id}.${t}.${body}`))}`);
  }
  return parts.join(',');
}

export async function standardSignature(secrets: string[], id: string, t: number, body: string): Promise<string> {
  const sigs: string[] = [];
  for (const s of secrets) sigs.push(`v1,${b64encode(await hmac(b64decode(s.slice(WHSEC_PREFIX.length)), `${id}.${t}.${body}`))}`);
  return sigs.join(' ');
}

export async function ed25519Signature(keys: string[], id: string, t: number, body: string): Promise<string> {
  const sigs: string[] = [];
  for (const s of keys) {
    const k = await crypto.subtle.importKey('pkcs8', b64decode(s.slice(WHSK_PREFIX.length)), { name: 'Ed25519' }, false, ['sign']);
    const sig = new Uint8Array(await crypto.subtle.sign('Ed25519', k, enc.encode(`${id}.${t}.${body}`)));
    sigs.push(`v1a,${b64encode(sig)}`);
  }
  return sigs.join(' ');
}

export type SigningMode = 'signature' | 'standard' | 'standard-ed25519';
export const SIGNING_MODES: SigningMode[] = ['signature', 'standard', 'standard-ed25519'];

type WebhookConfig = NotificationChannel['config'];

export const isSigningMode = (m: string | undefined): m is SigningMode => SIGNING_MODES.includes(m as SigningMode);

/**
 * Server-side completion of a submitted webhook config (create: `stored` = null).
 * - masked tokens (••••) keep the stored token; Ed25519 private keys never come from the client
 * - signing modes generate a secret / keypair when rotating, when none is set, or when switching mode while
 *   keeping the stored secret
 * - a changed signing secret keeps the old one as `previous_token` for `keepPreviousHours` (rotation grace period);
 *   an unchanged one keeps its current grace period; a mode change clears it
 * Returns the config to store plus the generated secret (HMAC) / public key (Ed25519) to show once.
 */
export async function prepareWebhookConfig(
  incoming: WebhookConfig, stored: WebhookConfig | null, opts: { rotate?: boolean; keepPreviousHours?: number; now?: number } = {},
): Promise<{ config: WebhookConfig; secret?: string; public_key?: string }> {
  const { previous_token: _p, previous_until: _u, public_key: _k, ...rest } = incoming;
  const config: WebhookConfig = rest;
  const mode = config.auth_header || DEFAULT_AUTH_HEADER;
  const modeChanged = !!stored && mode !== (stored.auth_header || DEFAULT_AUTH_HEADER);
  if (stored && config.token?.includes('•')) config.token = stored.token;
  let secret: string | undefined;
  let public_key: string | undefined;
  if (mode === 'standard-ed25519') {
    const keep = stored && !modeChanged && !opts.rotate && isValidWhsk(stored.token) && stored.public_key;
    if (keep) { config.token = stored.token; config.public_key = stored.public_key; } else {
      const g = await generateSecret(mode);
      config.token = g.token; config.public_key = public_key = g.public_key;
    }
  } else if (isSigningMode(mode) && (opts.rotate || !config.token || (modeChanged && config.token === stored?.token))) {
    // A secret kept across a mode switch may have been sent in clear (header modes), so it is never reused as a key.
    config.token = secret = (await generateSecret(mode)).token;
  }
  const changed = !!stored && config.token !== stored.token;
  const hours = Math.max(0, Math.min(168, opts.keepPreviousHours ?? 0));
  if (stored && !modeChanged && isSigningMode(mode)) {
    if (changed && hours > 0 && stored.token) {
      config.previous_token = stored.token;
      config.previous_until = new Date((opts.now ?? Date.now()) + hours * 3_600_000).toISOString();
    } else if (!changed && stored.previous_token) {
      config.previous_token = stored.previous_token;
      config.previous_until = stored.previous_until;
    }
  }
  return { config, secret, public_key };
}

/** A fresh secret for a signing mode; Ed25519 also returns the public key to give the receiver. */
export async function generateSecret(mode: SigningMode): Promise<{ token: string; public_key?: string }> {
  if (mode === 'standard-ed25519') {
    const kp = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']) as CryptoKeyPair;
    const pkcs8 = new Uint8Array(await crypto.subtle.exportKey('pkcs8', kp.privateKey) as ArrayBuffer);
    const raw = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey) as ArrayBuffer);
    return { token: WHSK_PREFIX + b64encode(pkcs8), public_key: WHPK_PREFIX + b64encode(raw) };
  }
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return { token: mode === 'standard' ? WHSEC_PREFIX + b64encode(bytes) : hex(bytes) };
}
