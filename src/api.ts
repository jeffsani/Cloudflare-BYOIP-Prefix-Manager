import type {
  CfApiResponse,
  CfPrefix,
  CfBgpPrefix,
  CfServiceBinding,
  CfService,
  CfSubscription,
  AccountEntitlements,
  ByoipEntitlement,
  CfEntitlement,
  CfDelegation,
  CfAddressMap,
  CfAddressMapDetail,
  CfZone,
  CfLoaDocument,
  LgResult,
  RdapResult,
  RpkiLookupResult,
  RpkiPrefixOrigin,
  RipestatVisibilityResult,
  IrrRecord,
  IrrLookupResult,
  IrrExplorerPrefix,
  IrrExplorerResult,
  RirApiResult,
} from './types';
import { AsyncLocalStorage } from 'node:async_hooks';
import { isFlagOn, type Env } from './types';

const CF_API = 'https://api.cloudflare.com/client/v4';
const RADAR_API = 'https://api.cloudflare.com/client/v4';
const CF_API_HOST = 'api.cloudflare.com';

const MAX_RETRIES = 3;

function authHeaders(token: string): HeadersInit {
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

// Retry wrapper: backs off on HTTP 429 using the retry-after header
async function fetchWithRetry(input: RequestInfo, init?: RequestInit): Promise<Response> {
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const r = await fetch(input, init);
    if (r.status !== 429 || attempt === MAX_RETRIES) return r;

    const retryAfter = r.headers.get('retry-after');
    const waitSec = retryAfter ? Math.min(parseInt(retryAfter, 10) || 5, 30) : 5 * (attempt + 1);
    await new Promise((resolve) => setTimeout(resolve, waitSec * 1000));
  }
  // Unreachable, but satisfies TypeScript
  throw new Error('Retry loop exited unexpectedly');
}

// Transient statuses worth retrying for third-party (RIR / IRR / Whois) calls:
// rate limiting plus upstream/edge failures. 520-527, 529, 530 are Cloudflare
// edge errors (e.g. 525 = SSL handshake failed) that ARIN/RIPE sit behind and
// that commonly clear on a retry, so we must not treat them as hard failures.
const TRANSIENT_STATUSES = new Set([429, 500, 502, 503, 504, 520, 521, 522, 523, 524, 525, 526, 527, 529, 530]);

// True for a status that represents a transient upstream/edge failure rather
// than a definitive answer (e.g. 404 not-found is NOT transient).
export function isTransientStatus(status: number): boolean {
  return TRANSIENT_STATUSES.has(status);
}

// Retry wrapper for external RIR/IRR/Whois GETs. Retries transient HTTP statuses
// and network errors with linear backoff, returning the last Response (even when
// not ok) so callers can inspect the final status.
async function fetchExternalWithRetry(input: RequestInfo, init?: RequestInit, maxRetries = MAX_RETRIES): Promise<Response> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const r = await fetch(input, init);
      if (!TRANSIENT_STATUSES.has(r.status) || attempt === maxRetries) return r;
      const retryAfter = r.headers.get('retry-after');
      const waitSec = retryAfter ? Math.min(parseInt(retryAfter, 10) || 2, 15) : Math.min(2 * (attempt + 1), 10);
      await new Promise((resolve) => setTimeout(resolve, waitSec * 1000));
    } catch (e) {
      lastErr = e;
      if (attempt === maxRetries) throw e;
      await new Promise((resolve) => setTimeout(resolve, Math.min(2 * (attempt + 1), 10) * 1000));
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Retry loop exited unexpectedly');
}

// ─── Per-account API-budget gate (Durable Object) ───────────────────────────
//
// An ApiGate carries the account context needed to count Cloudflare API calls
// against that account's rolling 5-minute budget via the RateLimiterDO. It is
// propagated implicitly with AsyncLocalStorage (nodejs_compat) so the dozens of
// CF API helpers below need no signature changes: callers that want gating wrap
// their work in `withApiGate(...)`, everyone else is unaffected.
export interface ApiGate {
  env: Env;
  accountId: string;
  // The account's editable `api_rate_limit_5min`; defaults to 1200 when unknown.
  // Using this field means a granted rate-limit increase takes effect here too.
  budget?: number;
}

const gateStore = new AsyncLocalStorage<ApiGate>();

/** Run `fn` with an API gate in context; CF API calls it makes are rate-limited. */
export function withApiGate<T>(gate: ApiGate, fn: () => Promise<T>): Promise<T> {
  return gateStore.run(gate, fn);
}

function urlOf(input: RequestInfo): string {
  return typeof input === 'string' ? input : (input as Request).url;
}

// Consult the account's RateLimiterDO before a Cloudflare API request. Fail-open:
// any error (unbound namespace, DO failure) lets the request proceed unthrottled.
async function consumeApiBudget(gate: ApiGate): Promise<void> {
  try {
    const ns = gate.env.RATE_LIMITER;
    if (!ns) return;
    const budget = gate.budget && gate.budget > 0 ? gate.budget : 1200;
    const stub = ns.get(ns.idFromName(gate.accountId));
    const resp = await stub.fetch(`https://rate-limiter/take?budget=${budget}&n=1`);
    if (!resp.ok) return;
    const data = (await resp.json()) as { allowed: boolean; retryAfterMs?: number };
    if (!data.allowed && data.retryAfterMs) {
      await new Promise((r) => setTimeout(r, Math.min(data.retryAfterMs ?? 0, 5000)));
    }
  } catch {
    // Fail-open — never block a request because the limiter is unavailable.
  }
}

// Drop-in replacement for fetchWithRetry used by all CF API helpers. When an
// ApiGate is in context, the rate-limit flag is on, and the target is the
// Cloudflare API host, the call is first counted against the account budget.
// External (RIR/IRR/RDAP/RIPEstat) hosts are never gated.
async function cfFetch(input: RequestInfo, init?: RequestInit): Promise<Response> {
  const gate = gateStore.getStore();
  if (gate && isFlagOn(gate.env.USE_RATE_LIMIT_GATE) && gate.env.RATE_LIMITER) {
    if (urlOf(input).includes(CF_API_HOST)) await consumeApiBudget(gate);
  }
  return fetchWithRetry(input, init);
}

// --- Addressing Prefixes ---

export async function listPrefixes(
  accountId: string,
  token: string,
): Promise<CfApiResponse<CfPrefix[]>> {
  const r = await cfFetch(
    `${CF_API}/accounts/${accountId}/addressing/prefixes`,
    { headers: authHeaders(token) },
  );
  return r.json();
}

// --- Create Prefix ---

export async function createPrefix(
  accountId: string,
  cidr: string,
  asn: number,
  delegateLoaCreation: boolean,
  token: string,
  description?: string,
  loaDocumentId?: string,
): Promise<CfApiResponse<CfPrefix>> {
  const body: Record<string, unknown> = { cidr, asn, delegate_loa_creation: delegateLoaCreation };
  if (description) body.description = description;
  if (loaDocumentId) body.loa_document_id = loaDocumentId;

  const r = await cfFetch(
    `${CF_API}/accounts/${accountId}/addressing/prefixes`,
    {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify(body),
    },
  );
  return r.json();
}

// --- Delete Prefix ---

export async function deletePrefix(
  accountId: string,
  prefixId: string,
  token: string,
): Promise<CfApiResponse<{ id: string }>> {
  const r = await cfFetch(
    `${CF_API}/accounts/${accountId}/addressing/prefixes/${prefixId}`,
    {
      method: 'DELETE',
      headers: authHeaders(token),
    },
  );
  return r.json();
}

// --- Upload LOA Document ---

export async function uploadLoaDocument(
  accountId: string,
  fileData: ArrayBuffer,
  filename: string,
  token: string,
): Promise<CfApiResponse<CfLoaDocument>> {
  const formData = new FormData();
  const blob = new Blob([fileData], { type: 'application/pdf' });
  formData.append('loa_document', blob, filename);

  const r = await cfFetch(
    `${CF_API}/accounts/${accountId}/addressing/loa_documents`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    },
  );
  return r.json();
}

// --- IRR Lookup (RIPEstat prefix-routing-consistency) ---
// Uses RIPEstat's prefix-routing-consistency endpoint which checks IRR databases
// across all RIRs (including ARIN). The old whois endpoint returned ARIN WHOIS
// registration data instead of IRR route objects for ARIN-managed prefixes.

interface RipestatRoutingConsistencyResponse {
  status: string;
  data: {
    resource: string;
    routes: Array<{
      in_bgp: boolean;
      in_whois: boolean;
      prefix: string;
      origin: number;
      irr_sources: string[];
      asn_name: string;
    }>;
  };
}

export async function lookupIrrRecords(prefix: string): Promise<IrrLookupResult> {
  const r = await cfFetch(
    `https://stat.ripe.net/data/prefix-routing-consistency/data.json?resource=${encodeURIComponent(prefix)}&sourceapp=prefix-mgr`,
    {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'prefix-mgr/1.0 (Cloudflare Worker)',
      },
    },
  );
  if (!r.ok) throw new Error(`RIPEstat prefix-routing-consistency lookup failed: ${r.status}`);
  const data = (await r.json()) as RipestatRoutingConsistencyResponse;
  if (data.status !== 'ok' || !data.data?.routes) {
    return { records: [], data_source: 'ripestat' };
  }

  const records: IrrRecord[] = [];
  for (const route of data.data.routes) {
    // Only include entries that have IRR records (in_whois = true)
    if (route.in_whois && route.origin) {
      records.push({
        source: (route.irr_sources || []).join(', '),
        prefix: route.prefix,
        origin: `AS${route.origin}`,
      });
    }
  }

  return { records, data_source: 'ripestat' };
}

// --- IRR Explorer Lookup ---

export async function lookupIrrExplorer(prefix: string): Promise<IrrExplorerResult> {
  const r = await cfFetch(
    `https://irrexplorer.nlnog.net/api/prefixes/exact/${encodeURIComponent(prefix)}`,
    {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'prefix-mgr/1.0 (Cloudflare Worker)',
      },
    },
  );
  if (!r.ok) throw new Error(`IRR Explorer lookup failed: ${r.status}`);
  const data = (await r.json()) as Array<{
    prefix: string;
    bgpOrigins: number[];
    irrRoutes: Array<{ origin: number; source: string }>;
    rpkiRoutes: Array<{ origin: number; rpkiStatus: string }>;
  }>;

  const prefixes: IrrExplorerPrefix[] = (data || []).map((entry) => ({
    prefix: entry.prefix,
    bgp_origins: entry.bgpOrigins || [],
    irr_origins: (entry.irrRoutes || []).map((r) => r.origin),
    rpki_origins: (entry.rpkiRoutes || []).map((r) => r.origin),
    irr_sources: (entry.irrRoutes || []).map((r) => r.source),
    rpki_status: (entry.rpkiRoutes || []).length > 0
      ? entry.rpkiRoutes[0].rpkiStatus || 'unknown'
      : 'not_found',
  }));

  return { prefixes, data_source: 'irr_explorer' };
}

export async function listBgpPrefixes(
  accountId: string,
  prefixId: string,
  token: string,
): Promise<CfApiResponse<CfBgpPrefix[]>> {
  const r = await cfFetch(
    `${CF_API}/accounts/${accountId}/addressing/prefixes/${prefixId}/bgp/prefixes`,
    { headers: authHeaders(token) },
  );
  return r.json();
}

export async function createBgpPrefix(
  accountId: string,
  prefixId: string,
  cidr: string,
  token: string,
): Promise<CfApiResponse<CfBgpPrefix>> {
  const r = await cfFetch(
    `${CF_API}/accounts/${accountId}/addressing/prefixes/${prefixId}/bgp/prefixes`,
    {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify({ cidr }),
    },
  );
  return r.json();
}

// --- Delete BGP Child Prefix ---

export async function deleteBgpPrefix(
  accountId: string,
  prefixId: string,
  bgpPrefixId: string,
  token: string,
): Promise<CfApiResponse<null>> {
  const r = await cfFetch(
    `${CF_API}/accounts/${accountId}/addressing/prefixes/${prefixId}/bgp/prefixes/${bgpPrefixId}`,
    {
      method: 'DELETE',
      headers: authHeaders(token),
    },
  );
  return r.json();
}

export async function listServiceBindings(
  accountId: string,
  prefixId: string,
  token: string,
): Promise<CfApiResponse<CfServiceBinding[]>> {
  const r = await cfFetch(
    `${CF_API}/accounts/${accountId}/addressing/prefixes/${prefixId}/bindings`,
    { headers: authHeaders(token) },
  );
  return r.json();
}

export async function listServices(
  accountId: string,
  token: string,
): Promise<CfApiResponse<CfService[]>> {
  const r = await cfFetch(
    `${CF_API}/accounts/${accountId}/addressing/services`,
    { headers: authHeaders(token) },
  );
  return r.json();
}

// --- Account Subscriptions / Service Entitlements ---

export async function listSubscriptions(
  accountId: string,
  token: string,
): Promise<CfApiResponse<CfSubscription[]>> {
  const r = await cfFetch(
    `${CF_API}/accounts/${accountId}/subscriptions`,
    { headers: authHeaders(token) },
  );
  return r.json();
}

// Known subscription rate-plan identifiers → bindable service. Enterprise
// add-ons surface these product-style ids in `rate_plan.id`; we also scan
// `rate_plan.public_name` and `component_values[].name` defensively since the
// exact shape varies. Extend these lists as new identifiers are confirmed.
const ENTITLEMENT_RATE_PLANS: Record<keyof Omit<AccountEntitlements, 'matched' | 'available'>, string[]> = {
  magic_transit: ['ddos_protection_magic_transit_ent'],
  spectrum: ['ddos_protection_spectrum_ent'],
  cdn: ['core_base'],
};

/**
 * Resolve which bindable services the account is entitled to from its
 * subscriptions. Best-effort: any failure (e.g. missing Billing: Read) yields
 * `available: false` with all flags false so callers can treat the signal as
 * unknown rather than a hard "not entitled".
 */
export async function getAccountEntitlements(
  accountId: string,
  token: string,
): Promise<AccountEntitlements> {
  const result: AccountEntitlements = {
    magic_transit: false,
    spectrum: false,
    cdn: false,
    matched: [],
    available: false,
  };

  let resp: CfApiResponse<CfSubscription[]>;
  try {
    resp = await listSubscriptions(accountId, token);
  } catch {
    return result;
  }
  if (!resp.success || !Array.isArray(resp.result)) return result;

  result.available = true;

  // Collect every candidate identifier string across all subscriptions.
  const haystack: string[] = [];
  for (const sub of resp.result) {
    if (sub.rate_plan?.id) haystack.push(sub.rate_plan.id);
    if (sub.rate_plan?.public_name) haystack.push(sub.rate_plan.public_name);
    for (const comp of sub.component_values || []) {
      if (comp.name) haystack.push(comp.name);
    }
  }
  const lowered = haystack.map((h) => h.toLowerCase());

  (Object.keys(ENTITLEMENT_RATE_PLANS) as Array<keyof typeof ENTITLEMENT_RATE_PLANS>).forEach((key) => {
    for (const id of ENTITLEMENT_RATE_PLANS[key]) {
      if (lowered.includes(id.toLowerCase())) {
        result[key] = true;
        result.matched.push(id);
        break;
      }
    }
  });

  return result;
}

// --- BYOIP Entitlements ---

/**
 * Read the account's BYOIP entitlements from /accounts/{id}/entitlements:
 *   - `addressing.byoip_allowed`  (bool)      → whether BYOIP onboarding is permitted
 *   - `addressing.byoip_prefixes` (max_count) → max number of onboardable prefixes
 * Best-effort: any failure (e.g. missing Account Read) yields `available: false`
 * with null fields, so callers treat it as "unknown" and fail open rather than
 * hard-blocking onboarding.
 */
export async function getByoipEntitlement(
  accountId: string,
  token: string,
): Promise<ByoipEntitlement> {
  const result: ByoipEntitlement = { available: false, allowed: null, max: null };

  let resp: CfApiResponse<CfEntitlement[]>;
  try {
    const r = await cfFetch(
      `${CF_API}/accounts/${accountId}/entitlements`,
      { headers: authHeaders(token) },
    );
    resp = await r.json();
  } catch {
    return result;
  }
  if (!resp.success || !Array.isArray(resp.result)) return result;

  result.available = true;

  for (const ent of resp.result) {
    const key = ent.feature?.key || ent.id;
    const value = ent.allocation?.value;
    if (key === 'addressing.byoip_allowed') {
      result.allowed = value === true || value === 'true';
    } else if (key === 'addressing.byoip_prefixes') {
      const n = typeof value === 'number' ? value : Number(value);
      result.max = Number.isFinite(n) ? n : null;
    }
  }

  return result;
}

// --- Create Service Binding ---

export async function createServiceBinding(
  accountId: string,
  prefixId: string,
  cidr: string,
  serviceId: string,
  token: string,
): Promise<CfApiResponse<CfServiceBinding>> {
  const r = await cfFetch(
    `${CF_API}/accounts/${accountId}/addressing/prefixes/${prefixId}/bindings`,
    {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify({ cidr, service_id: serviceId }),
    },
  );
  return r.json();
}

// --- Delete Service Binding ---

export async function deleteServiceBinding(
  accountId: string,
  prefixId: string,
  bindingId: string,
  token: string,
): Promise<CfApiResponse<null>> {
  const r = await cfFetch(
    `${CF_API}/accounts/${accountId}/addressing/prefixes/${prefixId}/bindings/${bindingId}`,
    {
      method: 'DELETE',
      headers: authHeaders(token),
    },
  );
  return r.json();
}

// --- Prefix Delegations ---

export async function listDelegations(
  accountId: string,
  prefixId: string,
  token: string,
): Promise<CfApiResponse<CfDelegation[]>> {
  const r = await cfFetch(
    `${CF_API}/accounts/${accountId}/addressing/prefixes/${prefixId}/delegations`,
    { headers: authHeaders(token) },
  );
  return r.json();
}

export async function createDelegation(
  accountId: string,
  prefixId: string,
  cidr: string,
  delegatedAccountId: string,
  token: string,
): Promise<CfApiResponse<CfDelegation>> {
  const r = await cfFetch(
    `${CF_API}/accounts/${accountId}/addressing/prefixes/${prefixId}/delegations`,
    {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify({ cidr, delegated_account_id: delegatedAccountId }),
    },
  );
  return r.json();
}

export async function deleteDelegation(
  accountId: string,
  prefixId: string,
  delegationId: string,
  token: string,
): Promise<CfApiResponse<{ id: string }>> {
  const r = await cfFetch(
    `${CF_API}/accounts/${accountId}/addressing/prefixes/${prefixId}/delegations/${delegationId}`,
    {
      method: 'DELETE',
      headers: authHeaders(token),
    },
  );
  return r.json();
}

// --- Address Maps ---

export async function listAddressMaps(
  accountId: string,
  token: string,
): Promise<CfApiResponse<CfAddressMap[]>> {
  const r = await cfFetch(
    `${CF_API}/accounts/${accountId}/addressing/address_maps`,
    { headers: authHeaders(token) },
  );
  return r.json();
}

export async function getAddressMap(
  accountId: string,
  mapId: string,
  token: string,
): Promise<CfApiResponse<CfAddressMapDetail>> {
  const r = await cfFetch(
    `${CF_API}/accounts/${accountId}/addressing/address_maps/${mapId}`,
    { headers: authHeaders(token) },
  );
  return r.json();
}

export async function createAddressMap(
  accountId: string,
  body: {
    description?: string;
    enabled?: boolean;
    ips?: string[];
    memberships?: Array<{ identifier: string; kind: 'zone' | 'account' }>;
  },
  token: string,
): Promise<CfApiResponse<CfAddressMapDetail>> {
  const r = await cfFetch(
    `${CF_API}/accounts/${accountId}/addressing/address_maps`,
    {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify(body),
    },
  );
  return r.json();
}

export async function updateAddressMap(
  accountId: string,
  mapId: string,
  body: { description?: string; enabled?: boolean; default_sni?: string | null },
  token: string,
): Promise<CfApiResponse<CfAddressMapDetail>> {
  const r = await cfFetch(
    `${CF_API}/accounts/${accountId}/addressing/address_maps/${mapId}`,
    {
      method: 'PATCH',
      headers: authHeaders(token),
      body: JSON.stringify(body),
    },
  );
  return r.json();
}

export async function deleteAddressMap(
  accountId: string,
  mapId: string,
  token: string,
): Promise<CfApiResponse<{ id: string }>> {
  const r = await cfFetch(
    `${CF_API}/accounts/${accountId}/addressing/address_maps/${mapId}`,
    { method: 'DELETE', headers: authHeaders(token) },
  );
  return r.json();
}

export async function addAddressMapIp(
  accountId: string,
  mapId: string,
  ip: string,
  token: string,
): Promise<CfApiResponse<unknown>> {
  const r = await cfFetch(
    `${CF_API}/accounts/${accountId}/addressing/address_maps/${mapId}/ips/${encodeURIComponent(ip)}`,
    { method: 'PUT', headers: authHeaders(token), body: '{}' },
  );
  return r.json();
}

export async function removeAddressMapIp(
  accountId: string,
  mapId: string,
  ip: string,
  token: string,
): Promise<CfApiResponse<unknown>> {
  const r = await cfFetch(
    `${CF_API}/accounts/${accountId}/addressing/address_maps/${mapId}/ips/${encodeURIComponent(ip)}`,
    { method: 'DELETE', headers: authHeaders(token) },
  );
  return r.json();
}

export async function addAddressMapZone(
  accountId: string,
  mapId: string,
  zoneId: string,
  token: string,
): Promise<CfApiResponse<unknown>> {
  const r = await cfFetch(
    `${CF_API}/accounts/${accountId}/addressing/address_maps/${mapId}/zones/${zoneId}`,
    { method: 'PUT', headers: authHeaders(token), body: '{}' },
  );
  return r.json();
}

export async function removeAddressMapZone(
  accountId: string,
  mapId: string,
  zoneId: string,
  token: string,
): Promise<CfApiResponse<unknown>> {
  const r = await cfFetch(
    `${CF_API}/accounts/${accountId}/addressing/address_maps/${mapId}/zones/${zoneId}`,
    { method: 'DELETE', headers: authHeaders(token) },
  );
  return r.json();
}

export async function addAddressMapAccount(
  accountId: string,
  mapId: string,
  memberAccountId: string,
  token: string,
): Promise<CfApiResponse<unknown>> {
  const r = await cfFetch(
    `${CF_API}/accounts/${accountId}/addressing/address_maps/${mapId}/accounts/${memberAccountId}`,
    { method: 'PUT', headers: authHeaders(token), body: '{}' },
  );
  return r.json();
}

export async function removeAddressMapAccount(
  accountId: string,
  mapId: string,
  memberAccountId: string,
  token: string,
): Promise<CfApiResponse<unknown>> {
  const r = await cfFetch(
    `${CF_API}/accounts/${accountId}/addressing/address_maps/${mapId}/accounts/${memberAccountId}`,
    { method: 'DELETE', headers: authHeaders(token) },
  );
  return r.json();
}

// --- Zones (for the Address Map domain picker; needs Zone: Read) ---

// Paginate through a zones listing (50/page is the API max). Returns the last
// raw response (for success/errors) alongside the accumulated zones.
async function fetchAllZones(
  baseUrl: string,
  token: string,
): Promise<{ ok: boolean; zones: CfZone[]; raw: CfApiResponse<CfZone[]> | null }> {
  const all: CfZone[] = [];
  let page = 1;
  let totalPages = 1;
  let last: CfApiResponse<CfZone[]> | null = null;
  const sep = baseUrl.includes('?') ? '&' : '?';
  do {
    const r = await cfFetch(
      `${baseUrl}${sep}per_page=50&page=${page}`,
      { headers: authHeaders(token) },
    );
    const data = (await r.json()) as CfApiResponse<Array<CfZone & { account?: { id?: string } }>> & {
      result_info?: { total_pages?: number };
    };
    last = data as unknown as CfApiResponse<CfZone[]>;
    if (!data.success) return { ok: false, zones: all, raw: last };
    for (const z of data.result || []) all.push({ id: z.id, name: z.name });
    totalPages = data.result_info?.total_pages ?? 1;
    page += 1;
  } while (page <= totalPages && page <= 40);
  return { ok: true, zones: all, raw: last };
}

export async function listZones(
  accountId: string,
  token: string,
): Promise<CfApiResponse<CfZone[]>> {
  // Primary: filter by the configured account id.
  const filtered = await fetchAllZones(`${CF_API}/zones?account.id=${accountId}`, token);
  if (!filtered.ok) return filtered.raw as CfApiResponse<CfZone[]>;
  if (filtered.zones.length > 0) {
    return { ...(filtered.raw as CfApiResponse<CfZone[]>), result: filtered.zones };
  }

  // Fallback: the account.id filter returned nothing (e.g. the stored BYOIP
  // account id differs from the zones' owning account, or the token's Zone:Read
  // is scoped so the filter excludes them). An API token only ever sees zones it
  // is authorized for, so an unfiltered listing surfaces exactly those — far more
  // useful than an empty picker.
  const unfiltered = await fetchAllZones(`${CF_API}/zones`, token);
  if (!unfiltered.ok) return filtered.raw as CfApiResponse<CfZone[]>;
  return { ...(unfiltered.raw as CfApiResponse<CfZone[]>), result: unfiltered.zones };
}

// --- BGP Advertisement Toggle ---

export async function toggleBgpAdvertisement(
  accountId: string,
  prefixId: string,
  bgpPrefixId: string,
  advertised: boolean,
  token: string,
): Promise<CfApiResponse<CfBgpPrefix>> {
  const r = await cfFetch(
    `${CF_API}/accounts/${accountId}/addressing/prefixes/${prefixId}/bgp/prefixes/${bgpPrefixId}`,
    {
      method: 'PATCH',
      headers: authHeaders(token),
      body: JSON.stringify({ on_demand: { advertised } }),
    },
  );
  return r.json();
}

// --- Token Verification ---

export type TokenProbeStatus = 'ok' | 'fail' | 'unknown';
export interface TokenProbeResult {
  permission: string;
  status: TokenProbeStatus;
  detail?: string;
}

// Cloudflare authorization/authentication error codes. A valid token that lacks
// the permission for a resource returns HTTP 403 (commonly code 9109) or an
// authentication error code — distinct from a 400 validation error, which means
// the token WAS authorized but the request body/params were rejected.
const AUTHZ_ERROR_CODES = new Set([9109, 9106, 9103, 10000, 10001]);

/**
 * Classify the result of a deliberately invalid/no-op WRITE request to infer
 * whether the token holds the write permission, without causing a side effect:
 *   - HTTP 403 or an authz error code  → 'fail'    (permission missing)
 *   - HTTP 400 (validation error)       → 'ok'      (authorized; body rejected)
 *   - unexpected success                → 'ok'      (authorized)
 *   - 404 / 5xx / anything ambiguous    → 'unknown' (could not determine)
 * Never reports 'ok' off an authz signal, so a missing permission is never
 * misread as present.
 */
function classifyWriteProbe(status: number, body: { success?: boolean; errors?: Array<{ code?: number }> } | null): TokenProbeStatus {
  if (status === 403 || status === 401) return 'fail';
  const codes = (body?.errors || []).map((e) => e.code).filter((c): c is number => typeof c === 'number');
  if (codes.some((c) => AUTHZ_ERROR_CODES.has(c))) return 'fail';
  if (body?.success === true) return 'ok';
  if (status === 400) return 'ok';
  return 'unknown';
}

export async function verifyTokenPermissions(
  accountId: string,
  token: string,
): Promise<TokenProbeResult[]> {
  const results: TokenProbeResult[] = [];

  // Test 0: Token status — confirms the token is live (active/not expired) via
  // the user-scoped verify endpoint. This does NOT enumerate permissions (that
  // is not exposed by the API); the probes below test each capability directly.
  try {
    const r = await cfFetch(`${CF_API}/user/tokens/verify`, { headers: authHeaders(token) });
    const data = (await r.json().catch(() => null)) as CfApiResponse<{ status?: string; expires_on?: string }> | null;
    const tokenStatus = data?.result?.status;
    const ok = !!data?.success && tokenStatus === 'active';
    let detail: string | undefined;
    if (tokenStatus && tokenStatus !== 'active') detail = `Token ${tokenStatus}`;
    else if (!ok) detail = data?.errors?.[0]?.message || `HTTP ${r.status}`;
    else if (data?.result?.expires_on) detail = `Active, expires ${data.result.expires_on}`;
    else detail = 'Active';
    results.push({ permission: 'Token status', status: ok ? 'ok' : 'fail', detail });
  } catch (e) {
    results.push({ permission: 'Token status', status: 'fail', detail: String(e) });
  }

  // Test 1: IP Prefixes Read
  let firstPrefixId: string | null = null;
  try {
    const r = await cfFetch(
      `${CF_API}/accounts/${accountId}/addressing/prefixes`,
      { headers: authHeaders(token) },
    );
    const data = (await r.json()) as CfApiResponse<Array<{ id: string }>>;
    results.push({
      permission: 'IP Prefixes: Read',
      status: data.success ? 'ok' : 'fail',
      detail: data.success ? undefined : data.errors?.[0]?.message,
    });
    if (data.success && data.result && data.result.length > 0) {
      firstPrefixId = data.result[0].id;
    }
  } catch (e) {
    results.push({ permission: 'IP Prefixes: Read', status: 'fail', detail: String(e) });
  }

  // Test 2: BGP On Demand Read (requires a prefix to test against)
  let firstBgpPrefixId: string | null = null;
  if (firstPrefixId) {
    try {
      const r = await cfFetch(
        `${CF_API}/accounts/${accountId}/addressing/prefixes/${firstPrefixId}/bgp/prefixes`,
        { headers: authHeaders(token) },
      );
      const data = (await r.json()) as CfApiResponse<Array<{ id: string }>>;
      results.push({
        permission: 'BGP On Demand: Read',
        status: data.success ? 'ok' : 'fail',
        detail: data.success ? undefined : data.errors?.[0]?.message,
      });
      if (data.success && Array.isArray(data.result) && data.result.length > 0) {
        firstBgpPrefixId = data.result[0].id;
      }
    } catch (e) {
      results.push({ permission: 'BGP On Demand: Read', status: 'fail', detail: String(e) });
    }
  } else {
    results.push({
      permission: 'BGP On Demand: Read',
      status: 'fail',
      detail: 'No prefixes found to test against',
    });
  }

  // Test 3: Services Read (tests addressing scope)
  try {
    const r = await cfFetch(
      `${CF_API}/accounts/${accountId}/addressing/services`,
      { headers: authHeaders(token) },
    );
    const data = (await r.json()) as CfApiResponse<unknown>;
    results.push({
      permission: 'Addressing Services: Read',
      status: data.success ? 'ok' : 'fail',
      detail: data.success ? undefined : data.errors?.[0]?.message,
    });
  } catch (e) {
    results.push({ permission: 'Addressing Services: Read', status: 'fail', detail: String(e) });
  }

  // Test 4: Audit Logs v2 read. NOTE: the v2 endpoint (/logs/audit) requires the
  // "Account Settings: Read" token permission — NOT the legacy "Audit Logs: Read".
  try {
    const now = new Date();
    const since = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const r = await cfFetch(
      `${CF_API}/accounts/${accountId}/logs/audit?since=${encodeURIComponent(since.toISOString())}` +
        `&before=${encodeURIComponent(now.toISOString())}&limit=1`,
      { headers: authHeaders(token) },
    );
    const data = (await r.json().catch(() => null)) as CfApiResponse<unknown> | null;
    const ok = !!data?.success;
    results.push({
      permission: 'Audit Logs (Account Settings: Read)',
      status: ok ? 'ok' : 'fail',
      detail: ok ? undefined : (data?.errors?.[0]?.message || `HTTP ${r.status}`),
    });
  } catch (e) {
    results.push({ permission: 'Audit Logs (Account Settings: Read)', status: 'fail', detail: String(e) });
  }

  // Test 5: Logs Read/Edit — required to create & manage the audit-log Logpush
  // job that streams Audit Logs v2 into this tool. Listing jobs needs Logs Read;
  // creating one needs Logs Edit (Enterprise plan).
  try {
    const r = await cfFetch(
      `${CF_API}/accounts/${accountId}/logpush/jobs`,
      { headers: authHeaders(token) },
    );
    const data = (await r.json().catch(() => null)) as CfApiResponse<unknown> | null;
    const ok = !!data?.success;
    results.push({
      permission: 'Logs: Read/Edit (Logpush audit streaming)',
      status: ok ? 'ok' : 'fail',
      detail: ok ? undefined : (data?.errors?.[0]?.message || `HTTP ${r.status}`),
    });
  } catch (e) {
    results.push({ permission: 'Logs: Read/Edit (Logpush audit streaming)', status: 'fail', detail: String(e) });
  }

  // Test 6: Billing Read — required to read account subscriptions/plan via the
  // /accounts/{id}/subscriptions endpoint. Without it that call fails with a 9106
  // authentication error even though the token is otherwise valid.
  try {
    const r = await cfFetch(
      `${CF_API}/accounts/${accountId}/subscriptions`,
      { headers: authHeaders(token) },
    );
    const data = (await r.json().catch(() => null)) as CfApiResponse<unknown> | null;
    const ok = !!data?.success;
    results.push({
      permission: 'Billing: Read (account subscriptions)',
      status: ok ? 'ok' : 'fail',
      detail: ok ? undefined : (data?.errors?.[0]?.message || `HTTP ${r.status}`),
    });
  } catch (e) {
    results.push({ permission: 'Billing: Read (account subscriptions)', status: 'fail', detail: String(e) });
  }

  // Test 7: Address Maps Read — required to list and manage address maps.
  try {
    const r = await cfFetch(
      `${CF_API}/accounts/${accountId}/addressing/address_maps`,
      { headers: authHeaders(token) },
    );
    const data = (await r.json().catch(() => null)) as CfApiResponse<unknown> | null;
    const ok = !!data?.success;
    results.push({
      permission: 'Address Maps: Read',
      status: ok ? 'ok' : 'fail',
      detail: ok ? undefined : (data?.errors?.[0]?.message || `HTTP ${r.status}`),
    });
  } catch (e) {
    results.push({ permission: 'Address Maps: Read', status: 'fail', detail: String(e) });
  }

  // Test 8: Zone Read — required to resolve/select domains for zone-scoped maps.
  // A successful call that returns zero zones for the account filter is a common
  // gotcha (mismatched account id / scoped token), so surface the visible count.
  try {
    const zones = await listZones(accountId, token);
    const ok = !!zones.success;
    const count = Array.isArray(zones.result) ? zones.result.length : 0;
    results.push({
      permission: 'Zone: Read (address map domains)',
      status: ok ? 'ok' : 'fail',
      detail: ok
        ? (count === 0 ? 'Readable, but 0 zones visible to this token' : `${count} zone(s) visible`)
        : (zones.errors?.[0]?.message || 'Zone read failed'),
    });
  } catch (e) {
    results.push({ permission: 'Zone: Read (address map domains)', status: 'fail', detail: String(e) });
  }

  // Test 9: Account Read — required to read account entitlements (BYOIP allowed
  // + prefix limit) via /accounts/{id}/entitlements.
  try {
    const r = await cfFetch(
      `${CF_API}/accounts/${accountId}/entitlements`,
      { headers: authHeaders(token) },
    );
    const data = (await r.json().catch(() => null)) as CfApiResponse<unknown> | null;
    const ok = !!data?.success;
    results.push({
      permission: 'Account: Read (BYOIP entitlements)',
      status: ok ? 'ok' : 'fail',
      detail: ok ? undefined : (data?.errors?.[0]?.message || `HTTP ${r.status}`),
    });
  } catch (e) {
    results.push({ permission: 'Account: Read (BYOIP entitlements)', status: 'fail', detail: String(e) });
  }

  // --- Write-permission probes (non-destructive error-signature probing) ---
  // Cloudflare exposes no API to enumerate a token's permissions, and provides
  // no dry-run for writes. We send a deliberately invalid/no-op write and infer
  // the permission from the response: an authz error (403 / code 9109, etc.)
  // means the permission is missing; a 400 validation error means it is present
  // (the request was authorized, then the body rejected). No resource is created
  // because every probe body is guaranteed to fail validation.

  // Test 10: IP Prefixes Write — governs create/delete prefix, bindings, and
  // delegations. Probe: create-prefix with an empty body (fails validation).
  try {
    const r = await cfFetch(
      `${CF_API}/accounts/${accountId}/addressing/prefixes`,
      { method: 'POST', headers: authHeaders(token), body: JSON.stringify({}) },
    );
    const data = (await r.json().catch(() => null)) as { success?: boolean; errors?: Array<{ code?: number; message?: string }> } | null;
    const status = classifyWriteProbe(r.status, data);
    results.push({
      permission: 'IP Prefixes: Write',
      status,
      detail: status === 'fail' ? (data?.errors?.[0]?.message || `HTTP ${r.status}`)
        : status === 'unknown' ? `Indeterminate (HTTP ${r.status})` : undefined,
    });
  } catch (e) {
    results.push({ permission: 'IP Prefixes: Write', status: 'unknown', detail: String(e) });
  }

  // Test 11: BGP On Demand Write — governs advertisement toggling. Needs an
  // existing BGP prefix to target (an invalid id would 404 before authz). The
  // body is intentionally empty so this can never change advertisement state:
  // a token lacking write returns 403/authz; one with write returns a 200 no-op
  // or 400, both of which mean "authorized".
  if (firstPrefixId && firstBgpPrefixId) {
    try {
      const r = await cfFetch(
        `${CF_API}/accounts/${accountId}/addressing/prefixes/${firstPrefixId}/bgp/prefixes/${firstBgpPrefixId}`,
        { method: 'PATCH', headers: authHeaders(token), body: JSON.stringify({}) },
      );
      const data = (await r.json().catch(() => null)) as { success?: boolean; errors?: Array<{ code?: number; message?: string }> } | null;
      const status = classifyWriteProbe(r.status, data);
      results.push({
        permission: 'BGP On Demand: Write',
        status,
        detail: status === 'fail' ? (data?.errors?.[0]?.message || `HTTP ${r.status}`)
          : status === 'unknown' ? `Indeterminate (HTTP ${r.status})` : undefined,
      });
    } catch (e) {
      results.push({ permission: 'BGP On Demand: Write', status: 'unknown', detail: String(e) });
    }
  } else {
    results.push({ permission: 'BGP On Demand: Write', status: 'unknown', detail: 'No BGP prefix to test against' });
  }

  // Test 12: Address Maps Edit — governs creating/managing address maps. Probe:
  // DELETE a syntactically-valid but non-existent map id. This never deletes a
  // real resource: a token lacking edit returns an authz error (403/9109) while
  // a token with edit returns 404/400 (not found) — i.e. it was authorized.
  try {
    const fakeMapId = '00000000000000000000000000000000';
    const r = await cfFetch(
      `${CF_API}/accounts/${accountId}/addressing/address_maps/${fakeMapId}`,
      { method: 'DELETE', headers: authHeaders(token) },
    );
    const data = (await r.json().catch(() => null)) as { success?: boolean; errors?: Array<{ code?: number; message?: string }> } | null;
    const codes = (data?.errors || []).map((e) => e.code).filter((c): c is number => typeof c === 'number');
    const isAuthzFail = r.status === 403 || r.status === 401 || codes.some((c) => AUTHZ_ERROR_CODES.has(c));
    // Authorized if the request got past authz: success, a 404/400 not-found, or
    // any non-authz 4xx. Only an authz signal counts as "missing".
    const status: TokenProbeStatus = isAuthzFail ? 'fail'
      : (data?.success === true || r.status === 404 || r.status === 400) ? 'ok'
      : 'unknown';
    results.push({
      permission: 'Address Maps: Edit',
      status,
      detail: status === 'fail' ? (data?.errors?.[0]?.message || `HTTP ${r.status}`)
        : status === 'unknown' ? `Indeterminate (HTTP ${r.status})` : undefined,
    });
  } catch (e) {
    results.push({ permission: 'Address Maps: Edit', status: 'unknown', detail: String(e) });
  }

  return results;
}

// --- Audit Logs (v2) ---

export interface AuditLogEntry {
  id: string;
  account?: { id?: string; name?: string };
  action?: { description?: string; result?: string; time?: string; type?: string };
  actor?: {
    context?: string;
    email?: string;
    id?: string;
    ip_address?: string;
    type?: string;
  };
  raw?: Record<string, unknown>;
  resource?: {
    id?: string;
    product?: string;
    scope?: string;
    type?: string;
    request?: unknown;
    response?: unknown;
  };
}

interface AuditLogListResponse {
  success: boolean;
  errors: Array<{ code: number; message: string }>;
  result: AuditLogEntry[];
  result_info?: { cursor?: string };
}

/**
 * List account audit logs (v2) between `since` and `before` (RFC3339), filtered to
 * addressing/prefix entries. Paginates via result_info.cursor up to a small page cap.
 */
export async function listAuditLogs(
  accountId: string,
  token: string,
  since: string,
  before: string,
  maxPages = 5,
): Promise<AuditLogEntry[]> {
  const out: AuditLogEntry[] = [];
  let cursor: string | undefined;

  for (let page = 0; page < maxPages; page++) {
    let url =
      `${CF_API}/accounts/${accountId}/logs/audit?since=${encodeURIComponent(since)}` +
      `&before=${encodeURIComponent(before)}&limit=100&direction=desc`;
    if (cursor) url += `&cursor=${encodeURIComponent(cursor)}`;

    const r = await cfFetch(url, { headers: authHeaders(token) });
    const data = (await r.json().catch(() => null)) as AuditLogListResponse | null;
    if (!data || !data.success) {
      const msg = data?.errors?.[0]?.message || `Audit log API error (HTTP ${r.status})`;
      throw new Error(msg);
    }

    for (const entry of data.result || []) {
      if (entry.resource?.product === 'addressing') out.push(entry);
    }

    cursor = data.result_info?.cursor;
    if (!cursor || !(data.result || []).length) break;
  }

  return out;
}

// --- Logpush (Audit Logs v2 streaming) ---

const AUDIT_LOGPUSH_DATASET = 'audit_logs_v2';

interface LogpushJobResult {
  id: number;
  dataset: string;
  enabled: boolean;
  name: string;
  destination_conf: string;
  last_complete: string | null;
  last_error: string | null;
  error_message: string | null;
}

/** List existing Logpush jobs for an account. */
export async function listLogpushJobs(
  accountId: string,
  token: string,
): Promise<CfApiResponse<LogpushJobResult[]>> {
  const r = await cfFetch(
    `${CF_API}/accounts/${accountId}/logpush/jobs`,
    { headers: authHeaders(token) },
  );
  return r.json();
}

/**
 * Create a Logpush job that streams the account's `audit_logs_v2` dataset to our
 * HTTP webhook. Auth is carried via a `header_cf-webhook-auth` URL parameter so
 * the destination reuses the existing webhook secret validation. Cloudflare
 * validates the destination on creation by POSTing a gzipped test payload.
 *
 * NOTE: Logpush for audit logs is an Enterprise feature and the token needs the
 * `Logs Write` permission; failures surface the Cloudflare error message.
 */
export async function createAuditLogpushJob(
  accountId: string,
  token: string,
  webhookUrl: string,
  webhookSecret: string,
  name = 'prefix-mgr-audit-logs',
): Promise<CfApiResponse<LogpushJobResult>> {
  const destination_conf =
    `${webhookUrl}?header_cf-webhook-auth=${encodeURIComponent(webhookSecret)}`;

  const r = await cfFetch(
    `${CF_API}/accounts/${accountId}/logpush/jobs`,
    {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify({
        name,
        dataset: AUDIT_LOGPUSH_DATASET,
        destination_conf,
        enabled: true,
        output_options: { timestamp_format: 'rfc3339' },
      }),
    },
  );
  return r.json();
}

/** Delete a Logpush job by ID. */
export async function deleteLogpushJob(
  accountId: string,
  token: string,
  jobId: number,
): Promise<CfApiResponse<unknown>> {
  const r = await cfFetch(
    `${CF_API}/accounts/${accountId}/logpush/jobs/${jobId}`,
    { method: 'DELETE', headers: authHeaders(token) },
  );
  return r.json();
}

/**
 * Build a map of prefix id -> CIDR covering both parent prefixes and their BGP
 * sub-prefixes, so audit-log resource IDs (which may be either) can be resolved.
 */
export async function buildPrefixCidrMap(
  accountId: string,
  token: string,
): Promise<Record<string, string>> {
  const map: Record<string, string> = {};
  const prefixResp = await listPrefixes(accountId, token);
  if (!prefixResp.success) return map;
  const prefixes = prefixResp.result || [];

  for (const p of prefixes) {
    if (p.id && p.cidr) map[p.id] = p.cidr;
  }

  const bgpResults = await Promise.all(
    prefixes.map(async (p) => {
      try {
        const bgpData = await listBgpPrefixes(accountId, p.id, token);
        return bgpData.success ? bgpData.result || [] : [];
      } catch {
        return [];
      }
    }),
  );
  for (const children of bgpResults) {
    for (const b of children) {
      if (b.id && b.cidr) map[b.id] = b.cidr;
    }
  }

  return map;
}

// --- Update Prefix Description ---

export async function updatePrefixDescription(
  accountId: string,
  prefixId: string,
  description: string,
  token: string,
): Promise<CfApiResponse<CfPrefix>> {
  const r = await cfFetch(
    `${CF_API}/accounts/${accountId}/addressing/prefixes/${prefixId}`,
    {
      method: 'PATCH',
      headers: authHeaders(token),
      body: JSON.stringify({ description }),
    },
  );
  return r.json();
}

// --- Prefix Validation ---

export async function validatePrefix(
  accountId: string,
  prefixId: string,
  token: string,
): Promise<CfApiResponse<CfPrefix>> {
  const r = await cfFetch(
    `${CF_API}/accounts/${accountId}/addressing/prefixes/${prefixId}/validate`,
    {
      method: 'POST',
      headers: authHeaders(token),
    },
  );
  return r.json();
}

// --- Looking Glass (Cloudflare Radar) ---

export async function lookupBgpRoutes(prefix: string, token: string): Promise<LgResult> {
  const r = await cfFetch(
    `${RADAR_API}/radar/bgp/routes/realtime?prefix=${encodeURIComponent(prefix)}`,
    { headers: authHeaders(token) },
  );
  const data = (await r.json()) as { success: boolean; result: LgResult };
  if (!data.success) {
    throw new Error('Radar API lookup failed');
  }
  return data.result;
}

// --- RPKI ROA Validation (RIPEstat) ---
// Uses RIPEstat's RPKI Validation endpoint which checks the actual ROA database
// (via Routinator), not BGP routing tables. This correctly finds ROAs even for
// prefixes that are not yet announced in BGP.

interface RipestatRpkiValidationResponse {
  status: string;
  data: {
    resource: string;
    prefix: string;
    validating_roas: Array<{
      origin: string;
      prefix: string;
      validity: string;
      max_length: number;
    }>;
    status: string; // 'valid', 'invalid_asn', 'invalid_length', 'unknown'
    validator: string;
  };
}

export async function lookupRpki(prefix: string, _token: string, asn?: number): Promise<RpkiLookupResult> {
  // Use the ASN if provided for targeted validation, otherwise just query the prefix
  const asnParam = asn ? `&resource=${asn}` : '&resource=0';
  const r = await cfFetch(
    `https://stat.ripe.net/data/rpki-validation/data.json?prefix=${encodeURIComponent(prefix)}${asnParam}&sourceapp=prefix-mgr`,
    {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'prefix-mgr/1.0 (Cloudflare Worker)',
      },
    },
  );
  if (!r.ok) throw new Error(`RIPEstat RPKI validation lookup failed: ${r.status}`);
  const data = (await r.json()) as RipestatRpkiValidationResponse;

  if (data.status !== 'ok' || !data.data) {
    return { prefix_origins: [], data_time: '', total_peers: 0 };
  }

  const roas = data.data.validating_roas || [];
  const prefix_origins: RpkiPrefixOrigin[] = roas.map((roa) => ({
    origin: parseInt(roa.origin, 10) || 0,
    prefix: roa.prefix,
    rpki_validation: roa.validity || data.data.status || 'unknown',
    peer_count: 0, // Not available from this endpoint
  }));

  return {
    prefix_origins,
    data_time: '',
    total_peers: 0,
  };
}

// --- RIPEstat Visibility Lookup ---

interface RipestatVisibilityResponse {
  status: string;
  status_code: number;
  data: {
    visibilities: Array<{
      probe: {
        city: string;
        country: string;
        name: string;
        ipv4_peer_count: number;
        ipv6_peer_count: number;
        ixp: string;
      };
      ipv4_full_table_peer_count: number;
      ipv6_full_table_peer_count: number;
      ipv4_full_table_peers_not_seeing: Array<{ asn: number; ip: string }>;
      ipv6_full_table_peers_not_seeing: Array<{ asn: number; ip: string }>;
    }>;
    query_time: string;
    resource: string;
    related_prefixes: string[];
  };
}

function parseRipestatVisibility(
  data: RipestatVisibilityResponse,
  prefix: string,
): { result: RipestatVisibilityResult; allNotSeeing: boolean } {
  const isIPv6 = prefix.includes(':');
  const rrcs: RipestatVisibilityResult['rrcs'] = [];
  let totalSeeing = 0;
  let totalPeers = 0;

  for (const vis of data.data.visibilities) {
    const peerCount = isIPv6
      ? vis.ipv6_full_table_peer_count
      : vis.ipv4_full_table_peer_count;
    const notSeeing = isIPv6
      ? (vis.ipv6_full_table_peers_not_seeing?.length || 0)
      : (vis.ipv4_full_table_peers_not_seeing?.length || 0);
    const seeing = Math.max(0, peerCount - notSeeing);

    if (peerCount > 0) {
      rrcs.push({
        rrc: vis.probe.name,
        peers_seeing: seeing,
        total_peers: peerCount,
        location: vis.probe.city
          ? `${vis.probe.city}, ${vis.probe.country}`
          : vis.probe.country || '',
      });
      totalSeeing += seeing;
      totalPeers += peerCount;
    }
  }

  return {
    result: {
      rrcs,
      total_seeing: totalSeeing,
      total_peers: totalPeers,
      visibility: totalPeers > 0 ? totalSeeing / totalPeers : 0,
      query_time: data.data.query_time || '',
    },
    allNotSeeing: totalPeers > 0 && totalSeeing === 0,
  };
}

async function fetchRipestatVisibility(resource: string): Promise<RipestatVisibilityResponse> {
  const r = await cfFetch(
    `https://stat.ripe.net/data/visibility/data.json?resource=${encodeURIComponent(resource)}&sourceapp=prefix-mgr`,
    {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'prefix-mgr/1.0 (Cloudflare Worker)',
      },
    },
  );
  if (!r.ok) throw new Error(`RIPEstat visibility lookup failed: ${r.status}`);
  const data = (await r.json()) as RipestatVisibilityResponse;
  if (data.status !== 'ok' || !data.data?.visibilities) {
    throw new Error('RIPEstat visibility data unavailable');
  }
  return data;
}

export async function lookupRipestatVisibility(prefix: string): Promise<RipestatVisibilityResult> {
  const data = await fetchRipestatVisibility(prefix);
  const { result, allNotSeeing } = parseRipestatVisibility(data, prefix);

  // If 0% visibility, the exact prefix may not be announced — RIPEstat requires
  // an exact prefix match. Check related_prefixes and retry with the first match.
  if (allNotSeeing && data.data.related_prefixes?.length > 0) {
    const related = data.data.related_prefixes[0];
    const retryData = await fetchRipestatVisibility(related);
    const retry = parseRipestatVisibility(retryData, related);
    // Tag the result so the UI knows we used a related prefix
    retry.result.query_time = (retry.result.query_time || '') +
      ' (using related prefix ' + related + ')';
    return retry.result;
  }

  return result;
}

// --- RIPEstat BGPlay (historical per-peer BGP replay) ---

export interface BgplayPathState {
  source_id: string;
  target_prefix: string;
  path: number[];
  community?: string[];
}

export interface BgplayResponse {
  resource: string;
  query_starttime: string;
  query_endtime: string;
  initial_state: BgplayPathState[];
  events: Array<{
    seq?: number;
    timestamp: string;
    type: 'A' | 'W' | string;
    attrs: BgplayPathState;
  }>;
  nodes: Array<{ as_number: number; owner: string }>;
  sources: Array<{ id: string; as_number: number; ip: string; rrc: string }>;
  targets: Array<{ prefix: string }>;
}

/**
 * Fetch the RIS initial state plus every announce/withdraw for `prefix` within
 * [start, end]. Times are ISO strings; RIPEstat interprets them as UTC.
 */
export async function fetchBgplay(prefix: string, startIso: string, endIso: string): Promise<BgplayResponse> {
  const fmt = (iso: string) => iso.replace(/\.\d+Z?$/, '').replace(/Z$/, '');
  // Heavy request (MBs for busy prefixes), so retry transient failures only once.
  const r = await fetchExternalWithRetry(
    `https://stat.ripe.net/data/bgplay/data.json?resource=${encodeURIComponent(prefix)}` +
      `&starttime=${encodeURIComponent(fmt(startIso))}&endtime=${encodeURIComponent(fmt(endIso))}&sourceapp=prefix-mgr`,
    {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'prefix-mgr/1.0 (Cloudflare Worker)',
      },
    },
    1,
  );
  if (!r.ok) throw new Error(`RIPEstat BGPlay lookup failed: ${r.status}`);
  const data = (await r.json()) as { status: string; messages?: unknown; data?: BgplayResponse };
  if (data.status !== 'ok' || !data.data) {
    throw new Error('RIPEstat BGPlay data unavailable');
  }
  return data.data;
}

// --- RDAP / Whois Lookup ---

interface RdapEntity {
  roles?: string[];
  vcardArray?: [string, Array<[string, Record<string, string>, string, string | string[]]>];
  port43?: string;
  links?: Array<{ href?: string }>;
  entities?: RdapEntity[];
}

interface RdapEvent {
  eventAction: string;
  eventDate: string;
}

interface RdapResponse {
  name?: string;
  handle?: string;
  startAddress?: string;
  endAddress?: string;
  port43?: string;
  entities?: RdapEntity[];
  events?: RdapEvent[];
  links?: Array<{ href?: string }>;
}

function extractRir(data: RdapResponse): string {
  // Check port43 (whois server)
  if (data.port43) {
    const p = data.port43.toLowerCase();
    if (p.includes('arin')) return 'ARIN';
    if (p.includes('ripe')) return 'RIPE NCC';
    if (p.includes('apnic')) return 'APNIC';
    if (p.includes('lacnic')) return 'LACNIC';
    if (p.includes('afrinic')) return 'AFRINIC';
  }
  // Check top-level links
  if (data.links) {
    for (const link of data.links) {
      const href = (link.href || '').toLowerCase();
      if (href.includes('arin')) return 'ARIN';
      if (href.includes('ripe')) return 'RIPE NCC';
      if (href.includes('apnic')) return 'APNIC';
      if (href.includes('lacnic')) return 'LACNIC';
      if (href.includes('afrinic')) return 'AFRINIC';
    }
  }
  // Check nested entity links and port43
  if (data.entities) {
    for (const ent of data.entities) {
      if (ent.port43) {
        const p = ent.port43.toLowerCase();
        if (p.includes('arin')) return 'ARIN';
        if (p.includes('ripe')) return 'RIPE NCC';
        if (p.includes('apnic')) return 'APNIC';
        if (p.includes('lacnic')) return 'LACNIC';
        if (p.includes('afrinic')) return 'AFRINIC';
      }
      if (ent.links) {
        for (const link of ent.links) {
          const href = (link.href || '').toLowerCase();
          if (href.includes('arin')) return 'ARIN';
          if (href.includes('ripe')) return 'RIPE NCC';
          if (href.includes('apnic')) return 'APNIC';
          if (href.includes('lacnic')) return 'LACNIC';
          if (href.includes('afrinic')) return 'AFRINIC';
        }
      }
    }
  }
  return 'Unknown';
}

function extractFromVcard(
  entity: RdapEntity,
): { org: string; country: string } {
  const result = { org: '', country: '' };
  if (!entity.vcardArray || entity.vcardArray.length < 2) return result;
  const props = entity.vcardArray[1];
  for (const prop of props) {
    if (prop[0] === 'fn') {
      result.org = Array.isArray(prop[3]) ? prop[3].join(' ') : String(prop[3]);
    }
    if (prop[0] === 'adr') {
      // Try structured array first (index 6 = country)
      const val = prop[3];
      if (Array.isArray(val) && val.length >= 7 && val[6]) {
        result.country = String(val[6]);
      }
      // Fallback: parse from label string (ARIN style: "...\nCountry")
      if (!result.country && prop[1] && typeof prop[1] === 'object') {
        const label = (prop[1] as Record<string, string>).label || '';
        if (label) {
          const lines = label.split('\n').map((l: string) => l.trim()).filter(Boolean);
          if (lines.length > 0) {
            result.country = lines[lines.length - 1];
          }
        }
      }
    }
  }
  return result;
}

function parseRdapResponse(data: RdapResponse): RdapResult {
  let org = '';
  let country = '';
  if (data.entities) {
    for (const ent of data.entities) {
      const info = extractFromVcard(ent);
      if (info.org && !org) org = info.org;
      if (info.country && !country) country = info.country;
    }
  }

  let allocated = '';
  if (data.events) {
    const reg = data.events.find((e) => e.eventAction === 'registration');
    if (reg) allocated = reg.eventDate.split('T')[0];
  }

  const range =
    data.startAddress && data.endAddress
      ? `${data.startAddress} - ${data.endAddress}`
      : '';

  return {
    name: data.name || data.handle || '',
    org,
    country,
    rir: extractRir(data),
    allocated,
    range,
  };
}

// Known RIR RDAP bootstrap endpoints to try if rdap.org fails
const RDAP_BOOTSTRAP_ENDPOINTS = [
  'https://rdap.arin.net/registry',
  'https://rdap.db.ripe.net',
];

export async function lookupRdap(prefix: string): Promise<RdapResult> {
  const ip = prefix.split('/')[0];
  const headers = {
    Accept: 'application/rdap+json',
    'User-Agent': 'prefix-mgr/1.0 (Cloudflare Worker)',
  };

  // Try rdap.org first (follows redirects to the correct RIR)
  try {
    const r = await fetch(`https://rdap.org/ip/${encodeURIComponent(ip)}`, { headers, redirect: 'follow' });
    if (r.ok) {
      const data = (await r.json()) as RdapResponse;
      const result = parseRdapResponse(data);
      if (result.rir !== 'Unknown') return result;
    }
  } catch {
    // Fall through to direct RIR queries
  }

  // Fallback: try known RIR RDAP endpoints directly
  for (const endpoint of RDAP_BOOTSTRAP_ENDPOINTS) {
    try {
      const r = await fetch(`${endpoint}/ip/${encodeURIComponent(ip)}`, { headers, redirect: 'follow' });
      if (r.ok) {
        const data = (await r.json()) as RdapResponse;
        const result = parseRdapResponse(data);
        if (result.rir !== 'Unknown') return result;
      }
    } catch {
      continue;
    }
  }

  throw new Error(`RDAP lookup failed for ${prefix}: could not determine RIR`);
}

// ── RIR API functions (ARIN + RIPE) ─────────────────────────────

const ARIN_IRR_API = 'https://reg.arin.net/rest/irr';
const ARIN_WHOIS_API = 'https://whois.arin.net/rest';
const RIPE_DB_API = 'https://rest.db.ripe.net';

/**
 * Look up admin-c and tech-c POC handles from ARIN Whois for a given Org ID.
 * GET https://whois.arin.net/rest/org/ORGID/pocs
 */
export async function lookupArinOrgPocs(orgId: string): Promise<{ adminC: string; techC: string } | null> {
  try {
    const r = await fetchExternalWithRetry(`${ARIN_WHOIS_API}/org/${encodeURIComponent(orgId)}/pocs`, {
      headers: { Accept: 'application/json' },
    });
    if (!r.ok) return null;

    const data = await r.json() as { pocs?: { pocLinkRef?: Array<{ '@handle': string; '@function': string; '@description': string }> | { '@handle': string; '@function': string; '@description': string } } };
    let refs = data?.pocs?.pocLinkRef;
    if (!refs) return null;
    if (!Array.isArray(refs)) refs = [refs];

    let adminC = '';
    let techC = '';
    for (const ref of refs) {
      if (ref['@function'] === 'AD' || ref['@description'] === 'Admin') {
        if (!adminC) adminC = ref['@handle'];
      }
      if (ref['@function'] === 'T' || ref['@description'] === 'Tech') {
        if (!techC) techC = ref['@handle'];
      }
    }
    return (adminC || techC) ? { adminC: adminC || techC, techC: techC || adminC } : null;
  } catch {
    return null;
  }
}

/**
 * Validate ARIN credentials: check Org ID resolves to POC handles, and optionally test API key
 * against the IRR API.
 */
export async function validateArinCredentials(
  orgId: string,
  apiKey?: string,
): Promise<{ valid: boolean; orgName?: string; adminC?: string; techC?: string; apiKeyValid?: boolean; error?: string }> {
  // Step 1: Validate Org ID via Whois
  try {
    const orgResp = await fetchExternalWithRetry(`${ARIN_WHOIS_API}/org/${encodeURIComponent(orgId)}`, {
      headers: { Accept: 'application/json' },
    });
    if (!orgResp.ok) {
      if (isTransientStatus(orgResp.status)) {
        return { valid: false, error: `ARIN Whois is temporarily unavailable (HTTP ${orgResp.status}) while looking up Org '${orgId}'. This is usually transient — please try again in a moment.` };
      }
      return { valid: false, error: `Org ID '${orgId}' not found at ARIN (HTTP ${orgResp.status}). Check the Org ID is correct (e.g., DC-403).` };
    }
    const orgData = await orgResp.json() as { org?: { orgName?: { $?: string }; handle?: { $?: string } } };
    const orgName = orgData?.org?.orgName?.['$'] || '';

    // Step 2: Look up POC handles
    const pocs = await lookupArinOrgPocs(orgId);
    if (!pocs) {
      return { valid: false, orgName, error: `Org '${orgId}' (${orgName}) found but no Admin/Tech POC handles. Ensure your org has Admin and Tech contacts registered at ARIN.` };
    }

    // Step 3: Optionally test API key against IRR
    let apiKeyValid: boolean | undefined;
    if (apiKey) {
      try {
        const testResp = await fetchExternalWithRetry(`${ARIN_IRR_API}/route/0.0.0.0/0/AS0`, {
          method: 'GET',
          headers: {
            Authorization: `ApiKey ${apiKey}`,
            Accept: 'application/rpsl',
          },
        });
        // 2xx or 404 = auth succeeded (object simply doesn't exist).
        // 401/403 = the key was rejected.
        // Anything else (400/429/5xx) is inconclusive — leave undefined rather
        // than falsely reporting the key as valid.
        if (testResp.ok || testResp.status === 404) apiKeyValid = true;
        else if (testResp.status === 401 || testResp.status === 403) apiKeyValid = false;
        else apiKeyValid = undefined;
      } catch {
        apiKeyValid = undefined;
      }
    }

    // A supplied-but-rejected key means the credentials are not usable, so the
    // overall result must not report success.
    if (apiKeyValid === false) {
      return {
        valid: false,
        orgName,
        adminC: pocs.adminC,
        techC: pocs.techC,
        apiKeyValid,
        error: `Org '${orgId}' (${orgName}) is valid but the ARIN API key was rejected.`,
      };
    }

    return { valid: true, orgName, adminC: pocs.adminC, techC: pocs.techC, apiKeyValid };
  } catch (e: unknown) {
    return { valid: false, error: `ARIN validation failed: ${(e as Error).message}` };
  }
}

/**
 * Validate RIPE credentials: confirm the maintainer exists AND that the API key
 * actually authenticates against it.
 *
 * The public GET of a mntner object requires no auth, so it can only tell us the
 * maintainer exists — it says nothing about whether the API key is correct. To
 * verify the key we issue a non-destructive dry-run PUT (`?dry-run=true`) of the
 * fetched object with `Authorization: Basic <apiKey>`. Dry-run runs full
 * validation (including authorisation) but never persists. RIPE checks auth
 * independently of object syntax, so we detect an auth failure from the error
 * message rather than the status code alone (a dry-run of the publicly-filtered
 * mntner can return non-auth validation errors even when the key is valid).
 */
export async function validateRipeCredentials(
  apiKey: string,
  maintainer: string,
): Promise<{ valid: boolean; apiKeyValid?: boolean; error?: string }> {
  try {
    // Step 1: Check the maintainer object exists (public, no auth needed).
    const r = await fetchExternalWithRetry(`${RIPE_DB_API}/ripe/mntner/${encodeURIComponent(maintainer)}.json`, {
      headers: { Accept: 'application/json' },
    });
    if (r.status === 404) return { valid: false, error: `Maintainer '${maintainer}' not found in RIPE database.` };
    if (!r.ok) return { valid: false, error: `RIPE returned HTTP ${r.status}.` };

    const mntnerObject = await r.json().catch(() => null);
    if (!mntnerObject) return { valid: false, error: 'Could not parse the RIPE maintainer object.' };

    // Step 2: Dry-run PUT the object back with the API key to verify auth.
    const putResp = await fetch(
      `${RIPE_DB_API}/ripe/mntner/${encodeURIComponent(maintainer)}?dry-run=true`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Basic ${apiKey}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(mntnerObject),
      },
    );

    if (putResp.ok) return { valid: true, apiKeyValid: true };

    const errData = await putResp.json().catch(() => null);
    const errMsg = extractRipeError(errData);
    // RIPE returns 401 for auth failures; some deployments surface the same
    // "Authorisation ... failed" message with a different status, so check both.
    const authFailed = putResp.status === 401 || /authorisation.*failed|no valid credentials/i.test(errMsg);
    if (authFailed) {
      return {
        valid: false,
        apiKeyValid: false,
        error: `Maintainer '${maintainer}' exists but the API key was rejected by RIPE.`,
      };
    }

    // Any other error means auth passed but the dry-run object was rejected for
    // unrelated reasons (e.g. the publicly-filtered mntner) — the key is valid.
    return { valid: true, apiKeyValid: true };
  } catch (e: unknown) {
    return { valid: false, error: `RIPE validation failed: ${(e as Error).message}` };
  }
}

type ArinFormat = 'rpsl' | 'xml';
interface ArinFetchResult { resp: Response; format: ArinFormat }

/**
 * Make an ARIN IRR API call with automatic 406 fallback.
 * CF Workers in production return 406 for `Accept: application/rpsl` on sites
 * behind Cloudflare. We try RPSL first then XML, and return which format succeeded
 * so callers can use the matching format for writes.
 */
async function arinGet(url: string, apiKey: string): Promise<ArinFetchResult> {
  // Attempt 1: RPSL
  let resp = await fetch(url, {
    method: 'GET',
    headers: { Authorization: `ApiKey ${apiKey}`, Accept: 'application/rpsl' },
  });
  if (resp.status !== 406) return { resp, format: 'rpsl' };

  // Attempt 2: XML
  resp = await fetch(url, {
    method: 'GET',
    headers: { Authorization: `ApiKey ${apiKey}`, Accept: 'application/xml' },
  });
  return { resp, format: 'xml' };
}

/**
 * Create an ARIN object via POST with NO body (per ARIN docs — the object's primary
 * key is specified entirely in the URL path, and ARIN auto-populates POC/org info
 * from the authenticated API key). Returns the created object and which format worked.
 */
async function arinCreate(url: string, apiKey: string): Promise<ArinFetchResult> {
  // Attempt 1: RPSL accept
  let resp = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `ApiKey ${apiKey}`, Accept: 'application/rpsl' },
  });
  if (resp.status !== 406) return { resp, format: 'rpsl' };

  // Attempt 2: XML accept
  resp = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `ApiKey ${apiKey}`, Accept: 'application/xml' },
  });
  return { resp, format: 'xml' };
}

/**
 * Write to ARIN (PUT to modify, or POST to create with a payload) with automatic
 * 406 format fallback. Tries the preferred format first, then the other.
 */
async function arinWriteBody(
  url: string, method: 'PUT' | 'POST', apiKey: string,
  rpslBody: string, xmlBody: string, preferFormat: ArinFormat,
): Promise<Response> {
  const formats: ArinFormat[] = preferFormat === 'xml' ? ['xml', 'rpsl'] : ['rpsl', 'xml'];
  let lastResp: Response | null = null;
  for (const fmt of formats) {
    const ct = fmt === 'rpsl' ? 'application/rpsl' : 'application/xml';
    const body = fmt === 'rpsl' ? rpslBody : xmlBody;
    const resp = await fetch(url, {
      method,
      headers: { Authorization: `ApiKey ${apiKey}`, Accept: ct, 'Content-Type': ct },
      body,
    });
    lastResp = resp;
    if (resp.status !== 406) return resp;
  }
  return lastResp as Response;
}

// ── XML helpers for ARIN IRR payloads ──

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * Build an ARIN aut-num XML payload for creation.
 * NOTE: the XML root element is `<autnum>` (lowercase n), per ARIN docs.
 * Unlike route objects, aut-num creation requires a full payload.
 */
function buildAutnumXml(
  asn: number, descriptionLines: string[],
  orgId: string, pocs: { adminC: string; techC: string },
): string {
  const descLines = descriptionLines
    .map((line, i) => `    <line number="${i}">${escapeXml(line)}</line>`)
    .join('\n');
  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<autnum xmlns="http://www.arin.net/regrws/core/v1">',
    '  <description>',
    descLines,
    '  </description>',
    `  <orgHandle>${escapeXml(orgId)}</orgHandle>`,
    '  <pocLinks>',
    `    <pocLinkRef description="Admin" function="AD" handle="${escapeXml(pocs.adminC)}"/>`,
    `    <pocLinkRef description="Tech" function="T" handle="${escapeXml(pocs.techC)}"/>`,
    '  </pocLinks>',
    '  <source>ARIN</source>',
    `  <asName>AS${asn}</asName>`,
    `  <asNumber>AS${asn}</asNumber>`,
    '</autnum>',
  ].join('\n');
}

/** Check if body contains the validation token (works for both RPSL and XML text). */
function bodyHasToken(body: string, token: string): boolean {
  return body.includes(`cf-validation: ${token}`) || body.includes(`cf-validation:${token}`);
}

/**
 * Add the cf-validation token to an ARIN object body returned by GET or POST(create).
 * Handles both RPSL and XML formats and returns { rpsl, xml, format } so the caller
 * can PUT the object back in whichever format ARIN accepts.
 *
 * For RPSL: inserts a `descr: cf-validation: <token>` line after the object line.
 * For XML: inserts a <line> into the <description> block (creating one if absent).
 */
function addTokenToBody(
  body: string, format: ArinFormat, validationToken: string,
  objectType: string,
): { rpsl: string; xml: string } {
  const tokenText = `cf-validation: ${validationToken}`;

  if (format === 'rpsl') {
    let modified = body.replace(/^descr:\s*cf-validation:.*\n?/gm, '');
    const tokenLine = `descr: ${tokenText}`;
    const lineMatch = modified.match(new RegExp(`^${objectType}:\\s+.*$`, 'm'));
    if (lineMatch) {
      const idx = modified.indexOf(lineMatch[0]) + lineMatch[0].length;
      modified = modified.slice(0, idx) + '\n' + tokenLine + modified.slice(idx);
    } else {
      modified = tokenLine + '\n' + modified;
    }
    return { rpsl: modified, xml: modified };
  }

  // XML format: modify (or create) the <description> block
  let modified = body;
  // Remove any existing cf-validation <line> entries
  modified = modified.replace(/\s*<line\s+number="\d+">\s*cf-validation:[\s\S]*?<\/line>/g, '');

  if (/<description\s*>/.test(modified) && modified.includes('</description>')) {
    // Existing non-empty description block — append a new numbered line
    const lineNumbers = [...modified.matchAll(/<line\s+number="(\d+)">/g)].map(m => parseInt(m[1], 10));
    const nextNum = lineNumbers.length > 0 ? Math.max(...lineNumbers) + 1 : 0;
    const newLine = `    <line number="${nextNum}">${escapeXml(tokenText)}</line>`;
    modified = modified.replace('</description>', `${newLine}\n  </description>`);
  } else {
    // No description block (or self-closing) — create one right after the root open tag
    const descBlock = `\n  <description>\n    <line number="0">${escapeXml(tokenText)}</line>\n  </description>`;
    // Remove any self-closing empty description first
    modified = modified.replace(/<description\s*\/>/g, '');
    // Insert after the first root element opening tag (e.g. <route ...> or <autNum ...>)
    modified = modified.replace(/(<(?:route|route6|autNum)\b[^>]*>)/, `$1${descBlock}`);
  }

  return { rpsl: body, xml: modified };
}

/**
 * Ensure a route/route6 object exists at ARIN IRR with the validation token.
 * Per ARIN docs:
 *   - Create = POST with NO body (object key is fully specified by the URL path;
 *     ARIN auto-populates POC/org info from the authenticated API key).
 *   - Modify = PUT with the RPSL/XML payload.
 * Flow: GET → if present, add token + PUT. If absent, POST(no body) to create,
 * then add token to the returned object + PUT.
 */
export async function ensureArinRouteObject(
  prefix: string,
  originAsn: number,
  validationToken: string,
  apiKey: string,
  _orgId: string,
): Promise<RirApiResult> {
  try {
    const [ip, mask] = prefix.split('/');
    const isV6 = ip.includes(':');
    const objectType = isV6 ? 'route6' : 'route';
    // ARIN IRR API always uses /route/ in the URL path for both IPv4 and IPv6
    const url = `${ARIN_IRR_API}/route/${ip}/${mask}/AS${originAsn}`;

    // Step 1: GET the existing object
    const { resp: getResp, format } = await arinGet(url, apiKey);

    if (getResp.ok) {
      const body = await getResp.text();

      if (bodyHasToken(body, validationToken)) {
        return { ok: true, action: 'already_present', details: 'Validation token already present in route object.' };
      }

      // Add the token and PUT back in the format that worked
      const { rpsl, xml } = addTokenToBody(body, format, validationToken, objectType);
      const putResp = await arinWriteBody(url, 'PUT', apiKey, rpsl, xml, format);
      if (putResp.ok) return { ok: true, action: 'updated', details: 'Updated existing route object with validation token.' };
      const putBody = await putResp.text();
      return { ok: false, error: `ARIN PUT ${objectType} returned ${putResp.status}`, details: putBody };
    }

    // 404/406 = object not found
    if (getResp.status !== 404 && getResp.status !== 406) {
      const respBody = await getResp.text();
      return { ok: false, error: `ARIN GET ${objectType} returned ${getResp.status}`, details: respBody };
    }

    // Step 2: Create the object — POST with NO body (ARIN auto-fills POC/org info)
    const { resp: createResp, format: createFormat } = await arinCreate(url, apiKey);
    if (!createResp.ok) {
      const createBody = await createResp.text();
      return { ok: false, error: `ARIN POST ${objectType} returned ${createResp.status}`, details: createBody };
    }

    // Step 3: Add the validation token to the created object and PUT it back
    const createdBody = await createResp.text();
    const { rpsl, xml } = addTokenToBody(createdBody, createFormat, validationToken, objectType);
    const putResp = await arinWriteBody(url, 'PUT', apiKey, rpsl, xml, createFormat);
    if (putResp.ok) return { ok: true, action: 'created', details: 'Created route object and added validation token.' };
    const putBody = await putResp.text();
    return { ok: true, action: 'created', details: `Created route object but failed to add validation token (PUT ${putResp.status}). Add it manually.` };
  } catch (e: unknown) {
    return { ok: false, error: `ARIN route operation failed: ${(e as Error).message}` };
  }
}

/** Detect an ARIN "object already exists / duplicate" signal in a response body. */
function arinBodyIndicatesExists(body: string): boolean {
  return /already\s+exists|duplicate|is\s+already\s+registered/i.test(body);
}

/**
 * Ensure an aut-num object exists at ARIN IRR with the validation token.
 *
 * Existence handling is deliberately conservative so an aut-num that already
 * exists is never mistaken for a missing one (which previously caused a confusing
 * "create" that ARIN rejected with a 400):
 *   - 200          → add/update the cf-validation descr line via PUT.
 *   - 404          → definitively missing; create only when createIfMissing.
 *   - 400/406/etc. → inconclusive; never blind-create. If createIfMissing we may
 *                    attempt a create, but an "already exists" response is reported
 *                    as "exists, verify manually" rather than a raw error.
 */
export async function ensureArinAutnum(
  asn: number,
  validationToken: string,
  apiKey: string,
  orgId: string,
  createIfMissing: boolean = true,
): Promise<RirApiResult> {
  try {
    const url = `${ARIN_IRR_API}/aut-num/AS${asn}`;

    // Step 1: GET the existing object
    const { resp: getResp, format } = await arinGet(url, apiKey);

    if (getResp.ok) {
      const body = await getResp.text();

      if (bodyHasToken(body, validationToken)) {
        return { ok: true, action: 'already_present', details: 'Token already present in aut-num object.' };
      }

      const { rpsl, xml } = addTokenToBody(body, format, validationToken, 'aut-num');
      const putResp = await arinWriteBody(url, 'PUT', apiKey, rpsl, xml, format);
      if (putResp.ok) return { ok: true, action: 'updated', details: 'Updated existing aut-num object with validation token.' };
      return { ok: false, error: `ARIN PUT aut-num returned ${putResp.status}`, details: await putResp.text() };
    }

    const getStatus = getResp.status;
    const definitelyMissing = getStatus === 404;
    // 400/406 (after the RPSL→XML fallback in arinGet) are inconclusive: the
    // object may well exist but be unreadable behind Cloudflare. Anything other
    // than 404/400/406 is a genuine error.
    const inconclusive = getStatus === 400 || getStatus === 406;
    if (!definitelyMissing && !inconclusive) {
      return { ok: false, error: `ARIN GET aut-num returned ${getStatus}`, details: await getResp.text() };
    }

    if (!createIfMissing) {
      if (definitelyMissing) {
        return {
          ok: false,
          action: 'skipped',
          error: `aut-num AS${asn} not found at ARIN. Enable "Create aut-num if missing" during onboarding or create it manually, then re-validate.`,
        };
      }
      return {
        ok: false,
        action: 'skipped',
        error: `Could not read the aut-num AS${asn} object from ARIN (HTTP ${getStatus}). It may already exist — verify in ARIN and re-validate, or enable "Create aut-num if missing".`,
      };
    }

    // Step 2: Create via POST WITH a payload.
    // Unlike route objects, aut-num creation requires a full RPSL/XML payload.
    // Look up the Org's Admin/Tech POC handles; fall back to the fuller
    // credential validation (which also resolves POCs) if the direct lookup
    // fails, so a transient/parse hiccup doesn't block auto-creation.
    let pocs = await lookupArinOrgPocs(orgId);
    if (!pocs) {
      const validation = await validateArinCredentials(orgId, apiKey);
      if (validation.adminC || validation.techC) {
        const adminC = validation.adminC || validation.techC || '';
        const techC = validation.techC || validation.adminC || '';
        pocs = { adminC, techC };
      } else {
        const detail = validation.error || 'No Admin/Tech POC handles found for this Org.';
        return { ok: false, error: `Could not look up POC handles for Org ${orgId}: ${detail}` };
      }
    }

    const tokenText = `cf-validation: ${validationToken}`;
    const rpslBody = [
      `aut-num: AS${asn}`,
      `as-name: AS${asn}`,
      `descr: ${tokenText}`,
      `admin-c: ${pocs.adminC}`,
      `tech-c: ${pocs.techC}`,
      `mnt-by: MNT-${orgId}`,
      `source: ARIN`,
    ].join('\n');
    const xmlBody = buildAutnumXml(asn, [tokenText], orgId, pocs);

    const postResp = await arinWriteBody(url, 'POST', apiKey, rpslBody, xmlBody, format);
    if (postResp.ok) return { ok: true, action: 'created', details: 'Created new aut-num object with validation token.' };
    const postBody = await postResp.text();
    // The GET was inconclusive and the create was rejected because the object
    // already exists — report that clearly instead of the raw 400 that made the
    // original failure so confusing.
    if (arinBodyIndicatesExists(postBody)) {
      return {
        ok: false,
        action: 'skipped',
        error: `aut-num AS${asn} already exists at ARIN but the validation token could not be added automatically. Add "${tokenText}" to its description manually and re-validate.`,
        details: postBody,
      };
    }
    return { ok: false, error: `ARIN POST aut-num returned ${postResp.status}`, details: postBody };
  } catch (e: unknown) {
    return { ok: false, error: `ARIN aut-num operation failed: ${(e as Error).message}` };
  }
}

/**
 * Create a route or route6 object at RIPE DB.
 * POST /ripe/route (or /ripe/route6)
 * Uses JSON payload with the WhoisResource format.
 */
export async function createRipeRouteObject(
  prefix: string,
  originAsn: number,
  validationToken: string,
  apiKey: string,
  maintainer: string,
): Promise<RirApiResult> {
  try {
    const isV6 = prefix.includes(':');
    const objectType = isV6 ? 'route6' : 'route';
    const url = `${RIPE_DB_API}/ripe/${objectType}`;

    const attributes = [
      { name: objectType, value: prefix },
      { name: 'descr', value: `cf-validation: ${validationToken}` },
      { name: 'origin', value: `AS${originAsn}` },
      { name: 'mnt-by', value: maintainer },
      { name: 'source', value: 'RIPE' },
    ];

    const body = {
      objects: {
        object: [
          {
            type: objectType,
            source: { id: 'ripe' },
            attributes: { attribute: attributes },
          },
        ],
      },
    };

    const r = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (r.ok) return { ok: true };

    const data = await r.json().catch(() => null);
    const errMsg = extractRipeError(data);
    return {
      ok: false,
      error: `RIPE returned ${r.status}`,
      details: errMsg || (await r.text().catch(() => '')),
    };
  } catch (e: unknown) {
    return { ok: false, error: `RIPE request failed: ${(e as Error).message}` };
  }
}

/**
 * Update an existing route/route6 object at RIPE DB to add the validation token.
 * GET then PUT the WhoisResource JSON.
 */
export async function updateRipeRouteObject(
  prefix: string,
  originAsn: number,
  validationToken: string,
  apiKey: string,
  maintainer: string,
): Promise<RirApiResult> {
  try {
    const isV6 = prefix.includes(':');
    const objectType = isV6 ? 'route6' : 'route';
    // Per RIPE docs the route/route6 primary key is the prefix + origin AS
    // concatenated with the CIDR slash left literal in the URL path (e.g.
    // /ripe/route/193.0.22.0/23AS3333) — encodeURIComponent would turn it
    // into %2F and break the lookup.
    const url = `${RIPE_DB_API}/ripe/${objectType}/${prefix}AS${originAsn}`;

    // Step 1: GET existing object
    const getResp = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
    });

    if (!getResp.ok) {
      if (getResp.status === 404) {
        return { ok: false, error: `${objectType} object not found at RIPE.` };
      }
      return { ok: false, error: `RIPE GET ${objectType} returned ${getResp.status}` };
    }

    const data = await getResp.json() as { objects?: { object?: Array<{ attributes?: { attribute?: Array<{ name: string; value: string }> } }> } };
    const obj = data?.objects?.object?.[0];
    if (!obj?.attributes?.attribute) {
      return { ok: false, error: 'Could not parse existing RIPE route object' };
    }

    // Step 2: Check if token already present
    const existing = obj.attributes.attribute;
    const hasToken = existing.some((a: { name: string; value: string }) => a.name === 'descr' && a.value.includes(`cf-validation: ${validationToken}`));
    if (hasToken) {
      return { ok: true, details: 'Validation token already present.' };
    }

    // Step 3: Remove old cf-validation descr lines and add the new one
    const filtered = existing.filter((a: { name: string; value: string }) => !(a.name === 'descr' && a.value.includes('cf-validation:')));
    // Insert after the first descr or after the object type line
    const insertIdx = filtered.findIndex((a: { name: string; value: string }) => a.name === 'descr');
    const tokenAttr = { name: 'descr', value: `cf-validation: ${validationToken}` };
    if (insertIdx >= 0) {
      filtered.splice(insertIdx + 1, 0, tokenAttr);
    } else {
      filtered.splice(1, 0, tokenAttr);
    }

    // Step 4: PUT updated object
    const putBody = {
      objects: {
        object: [
          {
            type: objectType,
            source: { id: 'ripe' },
            attributes: { attribute: filtered },
          },
        ],
      },
    };

    const putResp = await fetch(url, {
      method: 'PUT',
      headers: {
        Authorization: `Basic ${apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(putBody),
    });

    if (putResp.ok) return { ok: true };

    const errData = await putResp.json().catch(() => null);
    const errMsg = extractRipeError(errData);
    return { ok: false, error: `RIPE PUT ${objectType} returned ${putResp.status}`, details: errMsg || '' };
  } catch (e: unknown) {
    return { ok: false, error: `RIPE route update failed: ${(e as Error).message}` };
  }
}

/**
 * Fetch an existing aut-num object from RIPE and add a descr line with the validation token.
 * GET then PUT /ripe/aut-num/ASN
 */
export async function updateRipeAutnum(
  asn: number,
  validationToken: string,
  apiKey: string,
  maintainer: string,
): Promise<RirApiResult> {
  try {
    const url = `${RIPE_DB_API}/ripe/aut-num/AS${asn}`;

    // Step 1: GET existing aut-num
    const getResp = await fetch(`${url}.json`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });

    if (!getResp.ok) {
      if (getResp.status === 404) {
        return { ok: false, error: 'aut-num object not found in RIPE DB.' };
      }
      return { ok: false, error: `RIPE GET aut-num returned ${getResp.status}`, details: await getResp.text() };
    }

    const data = (await getResp.json()) as {
      objects?: {
        object?: Array<{
          type?: string;
          source?: { id: string };
          attributes?: { attribute: Array<{ name: string; value: string }> };
        }>;
      };
    };

    const obj = data?.objects?.object?.[0];
    if (!obj?.attributes?.attribute) {
      return { ok: false, error: 'Could not parse RIPE aut-num object.' };
    }

    // Step 2: Check if token already present
    const existingDescrs = obj.attributes.attribute.filter(
      (a) => a.name === 'descr' && a.value.includes(`cf-validation: ${validationToken}`),
    );
    if (existingDescrs.length > 0) {
      return { ok: true, details: 'Token already present in aut-num object.' };
    }

    // Step 3: Add descr line after existing descr lines (or after aut-num line)
    const attrs = [...obj.attributes.attribute];
    let insertIdx = attrs.findIndex((a) => a.name === 'aut-num');
    if (insertIdx === -1) insertIdx = 0;
    // Find the last descr line after aut-num to insert after it
    for (let i = insertIdx + 1; i < attrs.length; i++) {
      if (attrs[i].name === 'descr') insertIdx = i;
      else if (attrs[i].name !== 'descr') break;
    }
    attrs.splice(insertIdx + 1, 0, {
      name: 'descr',
      value: `cf-validation: ${validationToken}`,
    });

    // Step 4: PUT updated object
    const putBody = {
      objects: {
        object: [
          {
            type: obj.type || 'aut-num',
            source: obj.source || { id: 'ripe' },
            attributes: { attribute: attrs },
          },
        ],
      },
    };

    const putResp = await fetch(url, {
      method: 'PUT',
      headers: {
        Authorization: `Basic ${apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(putBody),
    });

    if (putResp.ok) return { ok: true };

    const errData = await putResp.json().catch(() => null);
    const errMsg = extractRipeError(errData);
    return {
      ok: false,
      error: `RIPE PUT aut-num returned ${putResp.status}`,
      details: errMsg || '',
    };
  } catch (e: unknown) {
    return { ok: false, error: `RIPE aut-num update failed: ${(e as Error).message}` };
  }
}

/**
 * Look up an admin-c/tech-c contact handle (nic-hdl) for a RIPE maintainer by
 * reading the mntner object's `admin-c` attribute. Used to populate the mandatory
 * admin-c/tech-c fields when creating a new aut-num object.
 */
export async function lookupRipeMntnerContact(maintainer: string): Promise<string | null> {
  try {
    const r = await fetchExternalWithRetry(`${RIPE_DB_API}/ripe/mntner/${encodeURIComponent(maintainer)}.json`, {
      headers: { Accept: 'application/json' },
    });
    if (!r.ok) return null;
    const data = (await r.json()) as {
      objects?: { object?: Array<{ attributes?: { attribute?: Array<{ name: string; value: string }> } }> };
    };
    const attrs = data?.objects?.object?.[0]?.attributes?.attribute;
    if (!attrs) return null;
    const adminC = attrs.find((a) => a.name === 'admin-c');
    return adminC?.value || null;
  } catch {
    return null;
  }
}

/**
 * Create a new aut-num object at RIPE DB with the validation token.
 * POST /ripe/aut-num — uses the WhoisResource JSON format.
 * admin-c/tech-c are mandatory; they are derived from the maintainer's admin-c.
 */
export async function createRipeAutnum(
  asn: number,
  validationToken: string,
  apiKey: string,
  maintainer: string,
): Promise<RirApiResult> {
  try {
    const contact = await lookupRipeMntnerContact(maintainer);
    if (!contact) {
      return {
        ok: false,
        error: `Could not derive an admin-c/tech-c contact from maintainer '${maintainer}'. Create the aut-num object manually at RIPE, or add an admin-c to the maintainer.`,
      };
    }

    const url = `${RIPE_DB_API}/ripe/aut-num`;
    const attributes = [
      { name: 'aut-num', value: `AS${asn}` },
      { name: 'as-name', value: `AS${asn}` },
      { name: 'descr', value: `cf-validation: ${validationToken}` },
      { name: 'admin-c', value: contact },
      { name: 'tech-c', value: contact },
      { name: 'mnt-by', value: maintainer },
      { name: 'source', value: 'RIPE' },
    ];

    const body = {
      objects: {
        object: [
          {
            type: 'aut-num',
            source: { id: 'ripe' },
            attributes: { attribute: attributes },
          },
        ],
      },
    };

    const r = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (r.ok) return { ok: true, action: 'created', details: 'Created new aut-num object with validation token.' };

    const data = await r.json().catch(() => null);
    const errMsg = extractRipeError(data);
    return {
      ok: false,
      error: `RIPE POST aut-num returned ${r.status}`,
      details: errMsg || (await r.text().catch(() => '')),
    };
  } catch (e: unknown) {
    return { ok: false, error: `RIPE aut-num create failed: ${(e as Error).message}` };
  }
}

/** Extract human-readable error from RIPE REST API JSON error response. */
function extractRipeError(data: unknown): string {
  if (!data || typeof data !== 'object') return '';
  const d = data as { errormessages?: { errormessage?: Array<{ text?: string; args?: Array<{ value?: string }> }> } };
  if (!d.errormessages?.errormessage) return '';
  return d.errormessages.errormessage
    .map((em) => {
      let msg = em.text || '';
      if (em.args) {
        em.args.forEach((arg, i) => {
          msg = msg.replace(`%s`, arg.value || '');
        });
      }
      return msg;
    })
    .filter(Boolean)
    .join('; ');
}

/** Normalize RIR name from RDAP extractRir() output to lowercase 'arin' | 'ripe' | other. */
export function normalizeRirName(rir: string): string {
  const lower = rir.toLowerCase();
  if (lower.includes('arin')) return 'arin';
  if (lower.includes('ripe')) return 'ripe';
  if (lower.includes('apnic')) return 'apnic';
  if (lower.includes('afrinic')) return 'afrinic';
  if (lower.includes('lacnic')) return 'lacnic';
  return lower;
}
