import { OpenAPIRoute, contentJson } from 'chanfana';
import { z } from 'zod';
import type { Context } from 'hono';
import type { Env } from '../types';
import { resolveAccount } from '../helpers';
import { fetchBgplay } from '../api';
import { replayBgplay, loadAnnotations, loadSamples } from '../bgp-history';
import { cachedJson, cacheKeys, cacheTtl } from '../cache';
import {
  BgpHistoryQuerySchema,
  BgpReplayQuerySchema,
  BgpReplayResultSchema,
  BgpSamplesResultSchema,
} from '../schemas/lookups';
import { ErrorResponseSchema } from '../schemas/common';

type AppContext = Context<{ Bindings: Env; Variables: { userEmail: string } }>;

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_REPLAY_MS = 7 * DAY_MS;    // Bounds BGPlay payload size / Worker memory.
const MAX_SAMPLES_MS = 365 * DAY_MS; // Stored samples are bounded by retention anyway.
const LIVE_ROUND_MS = 5 * 60 * 1000; // Windows ending "now" snap to 5 min so the cache can hit.

/**
 * Resolve [start, end] from optional ISO params: end defaults to now (and is
 * clamped to it), start defaults to end - 24h. Bounds are floored to the minute
 * (to 5 minutes for live windows) so equivalent requests share a cache key.
 */
function resolveWindow(start: string | undefined, end: string | undefined, maxMs: number):
  { startMs: number; endMs: number; live: boolean } | { error: string } {
  const now = Date.now();
  let endMs = end ? Date.parse(end) : now;
  if (Number.isNaN(endMs)) return { error: 'Invalid end timestamp' };
  endMs = Math.min(endMs, now);
  const live = now - endMs < LIVE_ROUND_MS;
  endMs = live ? Math.floor(now / LIVE_ROUND_MS) * LIVE_ROUND_MS : Math.floor(endMs / 60000) * 60000;
  let startMs = start ? Date.parse(start) : endMs - DAY_MS;
  if (Number.isNaN(startMs)) return { error: 'Invalid start timestamp' };
  startMs = Math.floor(startMs / 60000) * 60000;
  if (endMs <= startMs) return { error: 'end must be after start' };
  if (endMs - startMs > maxMs) return { error: `Window too large (max ${Math.round(maxMs / DAY_MS)} days)` };
  return { startMs, endMs, live };
}

// GET /api/bgp-history/replay
export class BgpHistoryReplay extends OpenAPIRoute {
  schema = {
    tags: ['Lookups'],
    summary: 'BGP history replay (RIPEstat BGPlay)',
    description:
      'Replay RIPE RIS per-peer BGP state for a prefix over a time window (max 7 days): total visible paths, ' +
      'paths via the top transit ASNs, derived burst markers, and local advertise/withdraw/alert annotations.',
    request: { query: BgpReplayQuerySchema },
    responses: {
      '200': { description: 'Replay series', ...contentJson(z.object({ result: BgpReplayResultSchema })) },
      '400': { description: 'Invalid window or prefix', ...contentJson(ErrorResponseSchema) },
      '502': { description: 'RIPEstat BGPlay error (retryable)', ...contentJson(ErrorResponseSchema) },
    },
  };

  async handle(c: AppContext) {
    const email = c.get('userEmail');
    const { query } = await this.getValidatedData<typeof this.schema>();
    const win = resolveWindow(query.start, query.end, MAX_REPLAY_MS);
    if ('error' in win) return c.json({ error: win.error }, 400);
    const { startMs, endMs, live } = win;

    let replay;
    try {
      replay = await cachedJson(
        c.env,
        cacheKeys.bgplay(query.prefix, startMs, endMs, query.via_asn),
        live ? cacheTtl.bgplayLive : cacheTtl.bgplayPast,
        async () => replayBgplay(
          await fetchBgplay(query.prefix, new Date(startMs).toISOString(), new Date(endMs).toISOString()),
          query.prefix,
          { startMs, endMs, viaAsn: query.via_asn, maxPoints: 1000 },
        ),
      );
    } catch (e) {
      console.error('BGPlay replay error:', e);
      return c.json({ error: 'RIPEstat BGPlay lookup failed. This is usually transient; try again shortly.' }, 502);
    }

    const acct = await resolveAccount(c.env.DB, email, query.account_id);
    const markers = acct
      ? await loadAnnotations(c.env.DB, email, acct.account_id, query.prefix, startMs, endMs).catch((e) => {
        console.error('BGP history annotations error:', e);
        return [];
      })
      : [];

    return c.json({ result: { ...replay, markers } });
  }
}

// GET /api/bgp-history/samples
export class BgpHistorySamples extends OpenAPIRoute {
  schema = {
    tags: ['Lookups'],
    summary: 'Stored Radar BGP samples',
    description:
      'Radar realtime snapshots recorded by the advertisement poller for a monitored prefix (written on change ' +
      'plus an hourly heartbeat), with local advertise/withdraw/alert annotations.',
    request: { query: BgpHistoryQuerySchema },
    responses: {
      '200': { description: 'Stored samples', ...contentJson(z.object({ result: BgpSamplesResultSchema })) },
      '400': { description: 'Invalid window or no account', ...contentJson(ErrorResponseSchema) },
    },
  };

  async handle(c: AppContext) {
    const email = c.get('userEmail');
    const { query } = await this.getValidatedData<typeof this.schema>();
    const acct = await resolveAccount(c.env.DB, email, query.account_id);
    if (!acct) return c.json({ error: 'No account configured' }, 400);
    const win = resolveWindow(query.start, query.end, MAX_SAMPLES_MS);
    if ('error' in win) return c.json({ error: win.error }, 400);
    // Stored samples are cheap to read, so include anything up to the real "now".
    const startMs = win.startMs;
    const endMs = win.live ? Date.now() : win.endMs;

    const [samples, markers] = await Promise.all([
      loadSamples(c.env.DB, acct.account_id, query.prefix, startMs, endMs),
      loadAnnotations(c.env.DB, email, acct.account_id, query.prefix, startMs, endMs),
    ]);
    return c.json({
      result: {
        prefix: query.prefix,
        start: new Date(startMs).toISOString(),
        end: new Date(endMs).toISOString(),
        samples,
        markers,
      },
    });
  }
}
