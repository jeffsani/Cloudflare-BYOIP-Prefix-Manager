import { z } from 'zod';

export const LookingGlassRequestSchema = z.object({
  prefix: z.string().min(1, 'prefix is required'),
  account_id: z.string().optional(),
});

export const LgRouteSchema = z.object({
  as_path: z.array(z.number()),
  collector: z.string(),
  communities: z.array(z.string()),
  next_hop: z.string(),
  prefix: z.string(),
  peer_asn: z.number(),
  peer_ip: z.string(),
  origin: z.string(),
  timestamp: z.string(),
});

export const LgAsnInfoSchema = z.object({
  asn: z.number(),
  as_name: z.string(),
  country_code: z.string(),
  org_id: z.string(),
  org_name: z.string(),
});

export const LgPrefixOriginSchema = z.object({
  origin: z.number(),
  prefix: z.string(),
  rpki_validation: z.string(),
  total_peers: z.number(),
  total_visible: z.number(),
  visibility: z.number(),
});

export const LgCollectorSchema = z.object({
  collector: z.string(),
  latest_realtime_ts: z.string(),
  latest_rib_ts: z.string(),
  latest_updates_ts: z.string(),
  peers_count: z.number(),
  peers_v4_count: z.number(),
  peers_v6_count: z.number(),
});

export const LgResultSchema = z.object({
  meta: z.object({
    asn_info: z.array(LgAsnInfoSchema),
    collectors: z.array(LgCollectorSchema),
    prefix_origins: z.array(LgPrefixOriginSchema),
    data_time: z.string(),
    query_time: z.string(),
  }),
  routes: z.array(LgRouteSchema),
});

export const RdapResultSchema = z.object({
  name: z.string(),
  org: z.string(),
  country: z.string(),
  rir: z.string(),
  allocated: z.string(),
  range: z.string(),
});

export const RpkiPrefixOriginSchema = z.object({
  origin: z.number(),
  peer_count: z.number(),
  prefix: z.string(),
  rpki_validation: z.string(),
});

export const RpkiLookupResultSchema = z.object({
  prefix_origins: z.array(RpkiPrefixOriginSchema),
  data_time: z.string(),
  total_peers: z.number(),
});

export const RipestatVisibilityRrcSchema = z.object({
  rrc: z.string(),
  peers_seeing: z.number(),
  total_peers: z.number(),
  location: z.string(),
});

export const BgpHistoryQuerySchema = z.object({
  prefix: z.string().min(1).describe('IP prefix (exact match), e.g. 192.0.2.0/24'),
  start: z.string().optional().describe('Window start (ISO 8601, UTC). Defaults to end minus 24h.'),
  end: z.string().optional().describe('Window end (ISO 8601, UTC). Defaults to now.'),
  account_id: z.string().optional().describe('Cloudflare account ID (for annotations / stored samples)'),
});

export const BgpReplayQuerySchema = BgpHistoryQuerySchema.extend({
  via_asn: z.coerce.number().int().positive().optional().describe('Always include this transit ASN in the via series'),
});

export const HistoryMarkerSchema = z.object({
  t: z.string(),
  kind: z.enum(['withdraw', 'advertise', 'origin_change', 'alert', 'drop', 'rise', 'zero', 'first_announce']),
  source: z.enum(['tool', 'bulk', 'radar', 'webhook', 'alert', 'derived']),
  label: z.string(),
});

export const TransitStatSchema = z.object({
  asn: z.number(),
  name: z.string(),
  start: z.number(),
  peak: z.number(),
  end: z.number(),
  peak_change: z.number(),
});

export const BgpReplayResultSchema = z.object({
  prefix: z.string(),
  start: z.string(),
  end: z.string(),
  bucket_seconds: z.number(),
  peers_total: z.number(),
  event_count: z.number(),
  timestamps: z.array(z.string()),
  visible: z.array(z.number()),
  visible_min: z.array(z.number()),
  visible_max: z.array(z.number()),
  via: z.record(z.string(), z.array(z.number())),
  top_transits: z.array(TransitStatSchema),
  default_via: z.number().nullable(),
  origins: z.array(z.object({ asn: z.number(), name: z.string() })),
  derived_markers: z.array(HistoryMarkerSchema),
  markers: z.array(HistoryMarkerSchema),
});

export const HistorySampleSchema = z.object({
  t: z.string(),
  announced: z.boolean(),
  origin_asn: z.number().nullable(),
  visibility: z.number(),
  visible_peers: z.number(),
  total_peers: z.number(),
  route_count: z.number(),
  collectors_seeing: z.number(),
  transit_counts: z.record(z.string(), z.number()),
  dominant_transit_asn: z.number().nullable(),
  dominant_share: z.number(),
  kind: z.string(),
});

export const BgpSamplesResultSchema = z.object({
  prefix: z.string(),
  start: z.string(),
  end: z.string(),
  samples: z.array(HistorySampleSchema),
  markers: z.array(HistoryMarkerSchema),
});

export const RipestatVisibilityResultSchema = z.object({
  rrcs: z.array(RipestatVisibilityRrcSchema),
  total_seeing: z.number(),
  total_peers: z.number(),
  visibility: z.number(),
  query_time: z.string(),
});
