import { describe, it, expect } from 'vitest';
import {
  replayBgplay, deriveMarkers, decideSampleKind, stepAlert, buildSnapshot, CONFIRM_POLLS,
} from '../src/bgp-history';
import type { BgplayResponse } from '../src/api';
import type { LgResult } from '../src/types';

const PFX = '192.0.2.0/24';
const T0 = Date.parse('2026-12-10T00:00:00Z');
const at = (min: number, sec = 0) => new Date(T0 + min * 60000 + sec * 1000).toISOString().slice(0, 19);

// 10 peers reach the origin (AS64500) via upstream AS13335. At 00:10 they all
// withdraw within a few seconds, except 6 that switch to a stale path via
// AS6453. Those stale paths disappear at 00:30.
function fixture(): BgplayResponse {
  const initial = Array.from({ length: 10 }, (_, i) => ({
    source_id: `00-10.0.0.${i}`, target_prefix: PFX, path: [65000 + i, 13335, 64500],
  }));
  const events: BgplayResponse['events'] = [];
  for (let i = 0; i < 10; i++) {
    events.push(i < 6
      ? { timestamp: at(10, i), type: 'A', attrs: { source_id: `00-10.0.0.${i}`, target_prefix: PFX, path: [65000 + i, 6453, 13335, 64500] } }
      : { timestamp: at(10, i), type: 'W', attrs: { source_id: `00-10.0.0.${i}`, target_prefix: PFX, path: [] } });
  }
  for (let i = 0; i < 6; i++) {
    events.push({ timestamp: at(30, i), type: 'W', attrs: { source_id: `00-10.0.0.${i}`, target_prefix: PFX, path: [] } });
  }
  // Unrelated more-specific must be ignored.
  events.push({ timestamp: at(5), type: 'A', attrs: { source_id: '00-9.9.9.9', target_prefix: '192.0.2.0/25', path: [1, 2] } });
  return {
    resource: PFX, query_starttime: at(0), query_endtime: at(60), initial_state: initial, events,
    nodes: [{ as_number: 6453, owner: 'TATA' }, { as_number: 13335, owner: 'CLOUDFLARE' }],
    sources: [], targets: [{ prefix: PFX }],
  };
}

describe('replayBgplay', () => {
  const r = replayBgplay(fixture(), PFX, { startMs: T0, endMs: T0 + 3600_000, maxPoints: 60 });
  const atMin = (m: number) => r.timestamps.findIndex((t) => Date.parse(t) === T0 + m * 60000);

  it('buckets the window and tracks visible paths per peer', () => {
    expect(r.bucket_seconds).toBe(60);
    expect(r.timestamps).toHaveLength(60);
    expect(r.peers_total).toBe(10);
    expect(r.visible[atMin(5)]).toBe(10);
    expect(r.visible[atMin(15)]).toBe(6);
    expect(r.visible[atMin(45)]).toBe(0);
  });

  it('ranks the transit that absorbed paths first and defaults to it', () => {
    expect(r.default_via).toBe(6453);
    expect(r.top_transits[0]).toMatchObject({ asn: 6453, name: 'TATA', start: 0, peak: 6, end: 0 });
    expect(r.via['6453'][atMin(15)]).toBe(6);
    expect(r.via['13335'][atMin(5)]).toBe(10);
    expect(r.origins).toEqual([{ asn: 64500, name: '' }]);
  });

  it('derives drop and last-withdraw markers', () => {
    const kinds = r.derived_markers.map((m) => `${m.kind}@${m.t.slice(11, 19)}`);
    expect(kinds).toContain('drop@00:10:06');
    expect(kinds).toContain('zero@00:30:05');
  });

  it('always includes a forced via ASN', () => {
    const forced = replayBgplay(fixture(), PFX, { startMs: T0, endMs: T0 + 3600_000, viaAsn: 3356 });
    expect(forced.default_via).toBe(3356);
    expect(forced.via['3356'].every((v) => v === 0)).toBe(true);
  });
});

describe('deriveMarkers', () => {
  it('ignores isolated flaps below the threshold', () => {
    const changes = [{ t: T0, before: 100, after: 99 }, { t: T0 + 600_000, before: 99, after: 100 }];
    expect(deriveMarkers(changes, 5)).toEqual([]);
  });
});

describe('decideSampleKind', () => {
  const now = Date.parse('2026-12-10T12:00:00Z');
  const snap = {
    cidr: PFX, announced: true, origin_asn: 64500, visibility: 0.9, visible_peers: 90, total_peers: 100,
    route_count: 20, collectors_seeing: 3, transit_counts: { 13335: 20, 6453: 2 }, dominant_transit_asn: 6453, dominant_share: 0.1,
  };
  const prev = {
    observed_at: '2026-12-10 11:55:00', announced: 1, origin_asn: 64500, visibility: 0.88, route_count: 20,
    transit_counts: JSON.stringify(snap.transit_counts), dominant_transit_asn: 6453,
  };

  it('writes the first sample and skips unchanged ones', () => {
    expect(decideSampleKind(null, snap, now)).toBe('change');
    expect(decideSampleKind(prev, snap, now)).toBeNull();
  });

  it('writes on meaningful change or an hourly heartbeat', () => {
    expect(decideSampleKind({ ...prev, visibility: 0.8 }, snap, now)).toBe('change');
    expect(decideSampleKind({ ...prev, origin_asn: 64501 }, snap, now)).toBe('change');
    expect(decideSampleKind({ ...prev, transit_counts: JSON.stringify({ 13335: 20, 6453: 10 }) }, snap, now)).toBe('change');
    expect(decideSampleKind({ ...prev, observed_at: '2026-12-10 10:59:00' }, snap, now)).toBe('heartbeat');
  });
});

describe('stepAlert', () => {
  it('fires once after CONFIRM_POLLS consecutive polls and re-arms after clearing', () => {
    let slot;
    const seq = [true, true, true, true, false, true, true, true];
    const fired = seq.map((c) => { const r = stepAlert(slot, c); slot = r.next; return r.fire; });
    expect(CONFIRM_POLLS).toBe(3);
    expect(fired).toEqual([false, false, true, false, false, false, false, true]);
  });
});

describe('buildSnapshot', () => {
  it('filters to the exact prefix and picks the divergent dominant transit', () => {
    const route = (path: number[], prefix = PFX, collector = 'rrc00') => ({
      as_path: path, collector, prefix, communities: [], next_hop: '', peer_asn: path[0], peer_ip: '', origin: '', timestamp: '',
    });
    const result: LgResult = {
      meta: {
        asn_info: [], collectors: [], data_time: '', query_time: '',
        prefix_origins: [
          { origin: 64500, prefix: PFX, rpki_validation: 'valid', total_peers: 100, total_visible: 40, visibility: 0.4 },
          { origin: 1, prefix: '192.0.0.0/16', rpki_validation: 'unknown', total_peers: 100, total_visible: 100, visibility: 1 },
        ],
      },
      routes: [
        route([1, 6453, 6453, 13335, 64500], PFX, 'rrc00'),
        route([2, 6453, 13335, 64500], PFX, 'rrc01'),
        route([3, 174, 13335, 64500], PFX, 'rrc01'),
        route([4, 5, 6], '192.0.0.0/16'),
      ],
    };
    const s = buildSnapshot(PFX, result);
    expect(s).toMatchObject({
      announced: true, origin_asn: 64500, visibility: 0.4, visible_peers: 40, total_peers: 100,
      route_count: 3, collectors_seeing: 2, dominant_transit_asn: 6453,
    });
    expect(s.transit_counts['13335']).toBe(3);
    expect(s.transit_counts['6453']).toBe(2);
    expect(s.dominant_share).toBeCloseTo(2 / 3);
  });
});
