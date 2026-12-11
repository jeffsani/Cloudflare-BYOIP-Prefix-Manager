# BYOIP Prefix Manager

A Cloudflare Workers dashboard for viewing, managing, and monitoring BYOIP (Bring Your Own IP) prefixes across multiple Cloudflare accounts. Built with Hono, server-rendered HTML, and vanilla JavaScript.

**Live:** deploy your own instance (see [Setup](#setup)) — protected by Cloudflare Access with your chosen IdP

![Prefix Manager Dashboard](src/prefix-mgr.png)

## Features

### Prefix Management
- **Add Prefix** — Onboard new BYOIP prefixes with CIDR input, ASN selection (Cloudflare 13335 or custom), LOA upload/auto-generation, pre-submission IRR/ROA validation (via RIPEstat + IRR Explorer + Cloudflare Radar), and ownership validation guidance with automated IRR route/route6 object creation and aut-num updates at ARIN and RIPE (auto-detected via RDAP)
- **Prefix Table** — View all BYOIP prefixes with CIDR, ASN, advertisement status, IRR/RPKI validation state, lock status, and description
- **Expandable Rows** — Click any prefix to drill into its BGP sub-prefixes and service bindings in a tree view
- **Entitlement-Aware Service Bindings** — The Add Service Binding dialog reads the account's subscriptions to detect which services (Magic Transit / Spectrum / CDN) are entitled. The first (parent) binding defaults to Magic Transit when available, since Magic Transit as the parent binding is required to later add Layered Service Bindings (more-specific CDN/Spectrum bindings under the same prefix). Token validation lists the detected entitled services.
- **Filters** — Filter the table by advertisement status (advertised/withdrawn), lock state, ASN, and tags
- **Tag-Based Filtering** — Add `#tags` to prefix descriptions (e.g. `My prefix #production #us-east`) to organize prefixes. Tags appear as clickable badges in the description column and auto-populate a Tag filter dropdown. Click any tag badge to instantly filter by that tag
- **Advertisement Toggle** — Advertise or withdraw individual BGP sub-prefixes with a toggle switch and confirmation dialog; all changes are logged to an activity feed

![Add Prefix](src/add-prefix.png)

![Add Child BGP Prefix](src/add-child-bgp-prefix.png)

![Add Service Binding](src/add-service-binding.png)

![Delegate Prefix](src/delegate-prefix.png)

### Address Maps
- **Entitlement-Aware Entry Point** — An **Address Maps** button appears next to **Add Prefix** only when the account has a CDN or Spectrum binding on one of its onboarded prefixes (CDN/Spectrum maps are the useful cases; Spectrum maps are mainly for SNI applications).
- **List & Inspect** — Open the modal to enumerate every address map via the API, showing each map's name, scope (Account or Zone), domains (for zone-scoped maps, resolved to names via Zone: Read), and the IPs bound to the map. In the aggregate (all-accounts) view, maps across every configured account are listed and labeled by account.
- **Step-by-Step Create Wizard** — A guided flow prompts logically for input: pick the target account (aggregate view only) → **Name** (required in the UI; stored as the map's `description`, which the Cloudflare API treats as optional) → **Scope** (Account level, or Zone level with a required searchable domain multi-select) → **IP Addresses** → **Review**.
- **IP Selection from Bindings** — The IP step enumerates individual IPs from the CDN/Spectrum bindings on your onboarded prefixes. Prefix bindings are broken out into individual `/32`s or `/128`s, and IPs already bound to another address map are excluded. The selector is a paginated, filterable checkbox list (large bindings are capped and flagged — manage those via the API).
- **Withdraw Guardrail** — When advertising/withdrawing a BGP prefix (single, parent, or bulk), the confirmation dialog warns if any of the prefix's IPs are currently on an address map, since withdrawing stops serving those mapped addresses until the prefix is re-advertised.
- **Manage Existing Maps** — A per-map Manage view to add **and remove** IPs, and add/remove domains on zone-scoped maps. You can also name maps created without a name and toggle enable/disable. Deleting a map automatically disables it first (Cloudflare requires an address map to be disabled before deletion); its IPs and domains are removed with the map. Only advertised IPs can be added — withdrawing a prefix later leaves a non-functional mapping, which the IP picker calls out.

### Looking Glass
- **BGP Route Visualization** — Click the search icon on any prefix or sub-prefix to open the looking glass modal
- **AS-Path Graph** — SVG-rendered graph showing BGP routing paths from origin to collectors, with RPKI validation coloring and ASN metadata (org name, country flag)
- **Route Table** — Tabular view of raw BGP routes including collector, AS path, next hop, and peer ASN
- **History tab** — BGP visibility over time for the prefix, with a step chart of all visible paths, an overlay of paths via a chosen transit ASN, and vertical markers for withdrawals / announcements / alerts. See [BGP history tracker](#bgp-history-tracker).

![Looking Glass — AS-Path Graph](src/looking-glass.png)

### Activity Log

![Activity Log](src/activity-log.png)

### Notifications
- **Channels** — Email (Resend or Cloudflare Email), PagerDuty, and **webhook** (https only): sends the token as `Authorization: Bearer` (default) or in `cf-webhook-auth`, signs the request (HMAC-SHA256, Standard Webhooks HMAC or Ed25519, with secret rotation), or sends a Cloudflare Access service token. Optional mTLS client certificate. See [Webhook channels](#webhook-channels)
- **Notifications Queue** — Delivery status (queued / sent / retrying / failed / dead-letter) is shown in the collapsible **Notifications Queue** panel on the dashboard, with a manual retry for dead-lettered/failed items

![Notifications Queue](src/notifications-queue.png)

### Multi-Account & Multi-Token
- **Per-User Accounts** — Each user (identified via Cloudflare Access JWT with Google IdP) can configure multiple Cloudflare accounts, each with its own label and account ID
- **Aggregate Account View** — Enable aggregation in Settings to open prefixes and stats, activity, and notification history across all configured accounts. Each panel has an independent account filter, while its existing search and status filters continue to apply across the combined data.
- **Account-Aware Actions** — Rows retain their source account, Add Prefix prompts for a target account in the combined view, and bulk advertisement changes are safely partitioned by account.
- **Multi-Token Load Balancing** — Add multiple API tokens per account to distribute API requests via round-robin and avoid the Cloudflare API rate limit (1200 requests per endpoint per 5-minute window per token). Write operations (advertisement toggle) always use the first token for consistency.
- **Token Testing** — Test any token's permissions before saving, with inline badge feedback for token status, IP Prefixes Read/Write, BGP On Demand Read/Write, Addressing Services Read, Account Read (entitlements), Address Maps Read/Edit, and Zone Read. Write permissions are probed non-destructively (an invalid request is classified as authorized vs. unauthorized); checks with no resource to test against show as "unknown"

### UI
- **Dark/Light Theme** — Toggle between dark and light mode (persisted in localStorage)
- **Responsive** — Works on desktop and mobile; stats row collapses to 2-column grid on small screens
- **User Display** — Logged-in user email displayed in the header toolbar

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Runtime | Cloudflare Workers (`fetch` + `scheduled` + `queue` handlers) |
| Framework | [Hono](https://hono.dev/) v4.6+ with [chanfana](https://chanfana.pages.dev/) OpenAPI |
| Frontend | Server-rendered HTML + vanilla JS |
| CSS | Tailwind CSS (CDN) + CSS custom properties |
| Database | Cloudflare D1 (SQLite) — source of truth |
| Cache | Workers KV — read-through cache for slow lookups |
| Coordination | Durable Objects (SQLite-backed): rate limiter, poller, bulk toggle |
| Async delivery | Cloudflare Queues + dead-letter queue |
| Scheduling | Cron Triggers + Durable Object Alarms |
| Placement | Smart Placement |
| Observability | Workers Logs (persisted invocation logs) |
| Auth | Cloudflare Access (Zero Trust) with Google IdP |
| Secrets | Wrangler secrets (`CF_ACCESS_AUD`, `RESEND_API_KEY`) |
| Build | Wrangler v4 |
| Language | TypeScript 5.9+ |

See [Platform Components](#platform-components) for how each Cloudflare primitive is used, [Costs](#costs) for pricing, and [Rollback](#rollback) for how to disable the newer components.

## Platform Components

How this app uses each Cloudflare Workers platform primitive:

- **Workers runtime** — a single Worker serves the dashboard and OpenAPI, and exports three handlers: `fetch` (the Hono app), `scheduled` (the cron entry point), and `queue` (the notification consumer). See <ins>`src/index.ts`</ins>.
- **D1 (`DB`)** — the relational source of truth: user accounts and API tokens, RIR credentials, the activity/audit/notification/webhook logs, and the Radar prefix-state snapshots. Schema in `schema.sql`.
- **Workers KV (`CACHE`)** — a read-through cache (`src/cache.ts`) for slow, read-heavy lookups that change infrequently: RDAP/Whois (24h), RPKI ROAs (1h), IRR (1h), RIPEstat visibility (15m), looking-glass routes (5m), and per-account zones (10m)/services (1h)/entitlements (10m). It is **fail-open** — a disabled flag, an unbound namespace, or any KV error falls straight through to a live fetch. KV is eventually consistent, so it is a cache only; D1 remains authoritative. The Radar poller deliberately bypasses the cache and always reads live.
- **Durable Objects** — three SQLite-backed objects provide strongly-consistent, single-writer coordination that KV/D1 cannot:
  - **`RateLimiterDO`** (one per account) keeps a rolling 5-minute count of Cloudflare API calls across all isolates so concurrent requests stay within the account's budget. The budget is the editable `api_rate_limit_5min` value passed on every check, so a granted rate-limit increase takes effect immediately. It is consulted transparently via an `AsyncLocalStorage` gate around the CF API helpers in `src/api.ts`.
  - **`PollerDO`** (one per user+account) runs the Radar advertisement poll on its own **DO Alarm** schedule (~60s), giving each account an isolated, non-overlapping loop instead of one global cron fan-out. The cron now just heartbeats `/ensure` so new accounts get an alarm and stalled loops restart.
  - **`BulkToggleDO`** (one per account) serializes bulk advertise/withdraw jobs for the same account so they don't race each other or the API budget. The HTTP response is unchanged (same per-prefix result array).
- **Cloudflare Queues + DLQ (`NOTIFY_QUEUE`)** — notifications are enqueued on prefix events and delivered by the `queue` consumer with retries; exhausted messages land in the dead-letter queue and are surfaced (with manual retry) in the Notifications Queue panel.
- **Cron Triggers** — fire every minute to drive the poller (directly, or by ensuring the PollerDOs) and, at the top of each hour, to purge expired local logs per each account's retention window.
- **Smart Placement** (`[placement] mode = "smart"`) — lets Cloudflare place the Worker close to the services it talks to most, reducing round-trip latency to the Cloudflare API and registries.
- **Workers Logs / Observability** (`[observability]`) — persisted, sampled invocation logs for debugging the cron, queue consumer, and API calls.
- **Cloudflare Access (Zero Trust)** — every dashboard request's Access JWT is cryptographically verified (signature, issuer, audience, expiry) in `accessAuthMiddleware`; the user's email becomes their identity. Machine-facing paths (Query API, inbound webhooks, Logpush) bypass Access and use their own auth.
- **Secrets** — `CF_ACCESS_AUD` (Access audience tag, required in production) and `RESEND_API_KEY` (email delivery) are stored with `wrangler secret put`, never in `wrangler.toml`.

All of the newer behaviors are **feature-flagged** (`USE_KV_CACHE`, `USE_RATE_LIMIT_GATE`, `USE_DO_POLLER`, `USE_DO_BULK`) so they can be disabled without a code change — see [Rollback](#rollback).

## Costs

KV and SQLite-backed Durable Objects are available on both the Workers Free and Paid plans; the **Workers Paid plan has a $5/month account minimum** that already covers Workers, KV, and Durable Objects usage. For a single account's workload this app's incremental KV + DO usage is effectively **$0 beyond that minimum** — it stays well inside the included allotments.

Figures below are current as of 2026-10 and may change; always confirm against the live pricing pages.

- **Workers KV** ([pricing](https://developers.cloudflare.com/kv/platform/pricing/)) — Paid plan includes **10M reads, 1M writes, 1 GB storage** per month; overage is **$0.50/M reads, $5.00/M writes, $0.50/GB-month**. Cache keys here are small and TTL'd, and reads vastly outnumber writes, so usage realistically stays within the included tier. Egress is free; expiring a key is not billed as a delete.
- **Durable Objects compute** ([pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)) — Paid plan includes **1M requests + 400,000 GB-s** per month; overage is **$0.15/M requests, $12.50/M GB-s**. The dominant usage is the `PollerDO` alarm firing ~once/minute per account (~43k alarm invocations/account/month — each alarm is one request; duration is brief at the 128 MB allocation). `RateLimiterDO`/`BulkToggleDO` add minor request/duration. A handful of accounts stays comfortably within the included amounts.
- **Durable Objects SQLite storage** ([pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)) — includes **5 GB-month, 25B row reads, 50M row writes** per month; overage is **$0.20/GB-month, $0.001/M rows read, $1.00/M rows written**. Each `setAlarm()` counts as one row written (~43k/account/month) and each object's SQLite DB is ~12 KB empty — negligible.

Note: raising an account's `api_rate_limit_5min` only changes how many Cloudflare API calls the gate allows; it does **not** increase Durable Object cost.

## Rollback

Every newer component is additive and reversible. In order of least to most effort:

1. **Flip a feature flag** (fastest). Each behavior is ON unless its `[vars]` flag is set to a falsey value (`"0"`/`"false"`/`"off"`/`"no"`). The legacy code path is kept intact, so disabling a flag fully restores prior behavior with no code change:
   - `USE_KV_CACHE="0"` → all lookups go live (KV untouched; entries self-expire).
   - `USE_RATE_LIMIT_GATE="0"` → CF API calls skip the RateLimiterDO.
   - `USE_DO_POLLER="0"` → the cron polls every account inline again instead of via PollerDO alarms.
   - `USE_DO_BULK="0"` → bulk toggles run inline in the request instead of via BulkToggleDO.
   Update the var (dashboard or `wrangler deploy`) to apply.
2. **Revert the deployment** — `wrangler deployments list` then `wrangler rollback [version-id]` reverts the whole Worker to a previous version near-instantly, no rebuild.
3. **Fully remove the Durable Objects** (only if you want them gone permanently) — add a `[[migrations]]` block with `deleted_classes = ["RateLimiterDO", "PollerDO", "BulkToggleDO"]` and deploy. This is a deliberate, separate step and is **not** needed for an emergency rollback.

Durable Object storage holds only derived/ephemeral state (rate-limit counters, poll alarms, bulk-job progress), so losing it is harmless — D1 remains the source of truth. The DO classes stay exported even when their flags are off, so a rollback deploy never trips the "class referenced by a migration is missing" error.

## Setup

### Prerequisites

- **Node.js 18+** — required to run Wrangler and install dependencies
- **Wrangler CLI v4+** — install globally with `npm install -g wrangler`, then authenticate with `wrangler login`
- **A Cloudflare account** — with a zone (domain) you control and BYOIP prefixes to manage
- **Workers Paid plan** — required for Queues (the free tier does not support them). D1, Workers KV, Durable Objects (SQLite), and Cron Triggers are all included; the Paid plan's $5/month account minimum covers them (see [Costs](#costs))

### 1. Clone and install

```bash
git clone https://github.com/YOUR_ORG/prefix-mgr.git
cd prefix-mgr
npm install
```

### 2. Create the D1 database

Create a new D1 database in your Cloudflare account and note the `database_id` from the output:

```bash
npx wrangler d1 create prefix-mgr-db
```

The output will look like:

```
✅ Successfully created DB 'prefix-mgr-db'

[[d1_databases]]
binding = "DB"
database_name = "prefix-mgr-db"
database_id = "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
```

Copy the `database_id` value — you will need it in the next step.

### 2b. Create the KV cache namespace

Create the Workers KV namespace used for the read-through lookup cache and note the `id`:

```bash
npx wrangler kv namespace create CACHE
```

Copy the `id` value — you will paste it into `wrangler.toml` in the next step. (KV is a cache only and fail-open, so the app still runs if you skip this; lookups just always go live.)

### 3. Configure `wrangler.toml`

```bash
cp wrangler.toml.example wrangler.toml
```

Open `wrangler.toml` and make the following changes:

1. **Set the D1 database ID** — paste the `database_id` from step 2:
   ```toml
   [[d1_databases]]
   binding = "DB"
   database_name = "prefix-mgr-db"
   database_id = "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"  # ← your actual ID
   ```

   **Set the KV namespace ID** — paste the `id` from step 2b:
   ```toml
   [[kv_namespaces]]
   binding = "CACHE"
   id = "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"  # ← your actual ID
   ```

   The `[[durable_objects.bindings]]` and `[[migrations]]` blocks for `RateLimiterDO`, `PollerDO`, and `BulkToggleDO` are already in the example and need no changes — they are created automatically on first `wrangler deploy`. The `USE_*` feature flags in `[vars]` default to on; see [Rollback](#rollback) to disable any of them.

2. **Set your route** — replace with your actual domain and zone:
   ```toml
   [[routes]]
   pattern = "prefix-mgr.yourdomain.com/*"
   zone_name = "yourdomain.com"
   ```

3. **Set your Cloudflare Access team name** — this is the subdomain of your Access organization (e.g. `mycompany` for `mycompany.cloudflareaccess.com`):
   ```toml
   [vars]
   ENVIRONMENT = "production"
   CF_ACCESS_TEAM_DOMAIN = "mycompany"
   ```

4. **(Optional) Add notification support** — if you want email/webhook/PagerDuty notifications for prefix events, add these blocks to `wrangler.toml`:
   ```toml
   [vars]
   ALERT_FROM_EMAIL = "alerts@yourdomain.com"   # must be a verified Resend sender

   # Queue producer (sends notifications)
   [[queues.producers]]
   binding = "NOTIFY_QUEUE"
   queue = "prefix-mgr-notifications"

   # Queue consumer (delivers notifications)
   [[queues.consumers]]
   queue = "prefix-mgr-notifications"
   max_batch_size = 10
   max_retries = 3
   dead_letter_queue = "prefix-mgr-notifications-dlq"

   # Cron trigger for Radar-based external advertisement monitoring
   [triggers]
   crons = ["* * * * *"]
   ```

### 4. Initialize the database schema

Apply the full schema to both your local dev database and the remote production database:

```bash
# Initialize local D1 (for wrangler dev)
npm run db:init

# Initialize remote/production D1
npm run db:init:remote
```

This creates all required tables (`user_accounts`, `account_tokens`, `activity_log`, `notification_channels`, `notification_log`, `prefix_radar_state`, `api_keys`, `webhook_endpoints`, `audit_log_events`, etc.). The schema uses `CREATE TABLE IF NOT EXISTS`, so it is safe to re-run.

### 5. Set up Cloudflare Access (authentication)

The dashboard is protected by Cloudflare Access. You need to create an Access Application in the [Cloudflare Zero Trust dashboard](https://one.dash.cloudflare.com/):

1. Go to **Zero Trust → Access → Applications → Add an application**
2. Choose **Self-hosted** and configure:
   - **Application domain:** `prefix-mgr.yourdomain.com`
   - **Path:** leave blank (protects the entire domain)
3. Add an **Allow** policy with your desired identity rules (e.g. emails ending in `@yourcompany.com`)
4. Choose your **Identity provider** (Google, Okta, Azure AD, etc.) — the user's email from the IdP JWT becomes their identity in the tool
5. After saving, copy the **Application Audience (AUD) Tag** from the application's overview page

Then store the AUD tag as a Wrangler secret (it is used to cryptographically verify Access JWTs):

```bash
npx wrangler secret put CF_ACCESS_AUD
# Paste the AUD tag value when prompted
```

> **Important:** Both `CF_ACCESS_TEAM_DOMAIN` (set in `wrangler.toml` `[vars]`) and `CF_ACCESS_AUD` (set as a secret) are **required** in production. The Worker fails closed with HTTP 500 if either is missing.

#### Excluding machine paths from Access

If you plan to use inbound webhooks, Logpush, or the Query API, you must create a **second** Access application to bypass Access on machine-facing paths. See [Excluding machine paths from Access](#excluding-machine-paths-from-access) for detailed instructions.

### 6. (Optional) Set up notification secrets

If you enabled notifications in step 3 and want email delivery, each email channel picks a
provider: **Resend** (via the Resend API) or **Cloudflare Email** (via the `send_email`
binding declared in `wrangler.toml`). For Resend:

1. Create the notification queues:
   ```bash
   npx wrangler queues create prefix-mgr-notifications
   npx wrangler queues create prefix-mgr-notifications-dlq
   ```

2. Store your Resend API key as a secret:
   ```bash
   npx wrangler secret put RESEND_API_KEY
   # Paste your Resend API key when prompted
   ```

3. Make sure `ALERT_FROM_EMAIL` in `wrangler.toml` `[vars]` is set to a verified sender address in your Resend account.

Webhook and PagerDuty notification channels do not require any server-side secrets — they are configured per-account in the Settings panel after deployment. Webhook mTLS client certificates are optional `[[mtls_certificates]]` bindings (see [Webhook channels](#webhook-channels)).

### 7. Local development

```bash
npm run dev
```

This starts a local dev server at `http://localhost:8787` with `ENVIRONMENT=development`, which bypasses Cloudflare Access authentication and uses `dev@localhost` as the user identity. You can immediately open the dashboard, add Cloudflare accounts, and test features.

### 8. Deploy to production

```bash
npm run deploy
```

After deployment, your dashboard will be live at the route you configured (e.g. `https://prefix-mgr.yourdomain.com`). Verify by visiting the URL — you should be redirected to your Cloudflare Access login.

### 9. First-time configuration in the dashboard

Once deployed and logged in:

1. **Add a Cloudflare account** — click the gear icon (Settings), then add an account with:
   - **Label:** a friendly name (e.g. "Production")
   - **Account ID:** your Cloudflare account ID (found in the Cloudflare dashboard under Account Home)
   - **API Token:** a Cloudflare API token with the required permissions (see [API Token Permissions](#api-token-permissions))
2. **Test the token** — click the "Test" button next to the token to verify it has the correct permissions
3. **Set as default** — if you have multiple accounts, set one as default
4. **View prefixes** — your BYOIP prefixes should now load in the main dashboard

### Upgrading

When pulling new versions, re-run the schema against your remote database. The schema is additive (`CREATE TABLE IF NOT EXISTS` / `CREATE INDEX IF NOT EXISTS`), so it is safe to re-apply:

```bash
npm run db:init:remote
npm run deploy
```

For specific migrations, apply the dedicated migration files required by the release:

```bash
npx wrangler d1 execute prefix-mgr-db --remote --file=migrate-query-api.sql
npx wrangler d1 execute prefix-mgr-db --remote --file=migrate-account-aggregation.sql
npx wrangler d1 execute prefix-mgr-db --remote --file=migrate-radar-debounce.sql
npx wrangler d1 execute prefix-mgr-db --remote --file=migrate-prefix-advertise-cap.sql
npx wrangler d1 execute prefix-mgr-db --remote --file=migrate-service-binding-watch.sql
npx wrangler d1 execute prefix-mgr-db --remote --file=migrate-bgp-history.sql
```

The bgp-history migration adds the `prefix_bgp_history` table and the `prop_alert_state` /
`last_withdraw_intent_at` columns on `prefix_radar_state` (see [BGP history tracker](#bgp-history-tracker)).
If it is missed, the Worker creates/alters these itself on first use (once per isolate).

Webhook channels are https only since the webhook security update: existing `http://` channels fail delivery with `Webhook URL must use https; edit the channel to fix it` until their URL is changed, and redirects are no longer followed. Existing channels keep sending their token as `Authorization: Bearer`. No migration is needed.

The service-binding-watch migration adds the tables behind the `binding_active` / `binding_stalled`
notifications (see [Service binding provisioning alerts](#service-binding-provisioning-alerts)).
If it is missed, the Worker creates these tables itself on the first poll (`CREATE TABLE IF NOT
EXISTS`, once per isolate); running the migration is still recommended. If the tables can't be
created, the poller logs `binding watch disabled: …` in Workers Observability.

The prefix-advertise-cap migration adds the per-account concurrent-advertisement limit, alert
threshold percentage, and edge-trigger state used for the Advertised Cap card and cap notifications.

The account-aggregation migration adds the per-user dashboard preference and structured account ownership for new activity-log entries. Historical activity remains available in the all-accounts view but cannot be reliably assigned to an individual account.

## BYO-ASN Prefix Onboarding

This guide explains how to onboard an IP prefix to Cloudflare using your own Autonomous System Number (ASN).

### Requirements

Before starting, confirm that:

- Your ASN is a **public ASN** registered with ARIN, RIPE, APNIC, or AFRINIC.
- You can update the ASN's **aut-num object** at its authoritative Regional Internet Registry (RIR).
- An exact **IRR route or route6 object** exists for the prefix with your ASN as its origin.
- A valid **RPKI Route Origin Authorization (ROA)** permits your ASN to originate the prefix.

### Step 1: Create the prefix

Create the prefix through the Cloudflare API, specifying your ASN:

```http
POST /client/v4/accounts/{account_id}/addressing/prefixes
Authorization: Bearer <api_token>
Content-Type: application/json

{
  "cidr": "<your-prefix>",
  "asn": <your-asn>,
  "delegate_loa_creation": true
}
```

The response contains the prefix ID and an `ownership_validation_token`. Save both values. The token is generated by Cloudflare and should not be replaced or modified.

> **In the dashboard:** Use the **Add Prefix** modal — enter the CIDR and ASN, optionally upload an LOA, and the tool calls this API automatically.

### Step 2: Publish the validation token

Publish the same token in **both** of the following objects.

Add it to the exact **route or route6 object** for the prefix:

```
route/route6: <your-prefix>
origin:       AS<your-asn>
descr:        cf-validation: <ownership_validation_token>
```

Add it to your ASN's **aut-num object**:

```
aut-num: AS<your-asn>
descr:   cf-validation: <ownership_validation_token>
```

The route/route6 object proves control of the prefix. The aut-num object proves control of the ASN.

> **In the dashboard:** If RIR API keys are saved (ARIN or RIPE), the tool creates/updates these objects automatically via the RIR Reg-RWS / DB APIs. Otherwise it shows a manual copy-paste guide.
>
> When adding a prefix you choose the ASN's validation status, which controls the record(s) the token is written to:
> - **This ASN is already validated with Cloudflare** — only the route/route6 object + ROA are required; the aut-num is left untouched. Use this for additional prefixes on an ASN whose aut-num was already validated.
> - **New ASN — aut-num validation also required** — the token is written to both the route/route6 object and the aut-num object. This is required the first time a prefix is onboarded for the ASN. A **Create the aut-num object if it doesn't exist** option (enabled by default) checks the registrar for the aut-num first and creates it only if it is missing, then adds the token.
>
> aut-num ownership normally only needs to be proven once per account and ASN, so later prefixes can use the already-validated option and skip touching the aut-num.

### Step 3: Request validation

Wait until the RIR changes are publicly visible, then request validation:

```http
POST /client/v4/accounts/{account_id}/addressing/prefixes/{prefix_id}/validate
Authorization: Bearer <api_token>
```

Validation is asynchronous and may take up to ten minutes. Check the prefix until `approved` is true:

```http
GET /client/v4/accounts/{account_id}/addressing/prefixes/{prefix_id}
Authorization: Bearer <api_token>
```

A successful onboarding reports all of these states as valid:

| State | Meaning |
|-------|---------|
| `irr_validation_state` | IRR route object exists with correct origin ASN |
| `rpki_validation_state` | ROA authorizes the ASN to originate the prefix |
| `ownership_validation_state` | Validation token found in the route object |
| `asn_ownership_validation_state` | Validation token found in the aut-num object |

### Step 4: Bind the prefix to a service

After approval, bind the full prefix to the Cloudflare service that will use it. The first binding must exactly match the onboarded prefix.

List the services available to your account:

```http
GET /client/v4/accounts/{account_id}/addressing/services
Authorization: Bearer <api_token>
```

Create the binding using the service ID returned for your product:

```http
POST /client/v4/accounts/{account_id}/addressing/prefixes/{prefix_id}/bindings
Authorization: Bearer <api_token>
Content-Type: application/json

{
  "cidr": "<your-prefix>",
  "service_id": "<service-id>"
}
```

Some Cloudflare products use a product-specific activation workflow instead of this endpoint. Follow the instructions for your product or contact your Cloudflare account team. Wait for Cloudflare to confirm activation before using the prefix for production traffic.

### Troubleshooting

| State | What to check |
|-------|---------------|
| IRR validation failed | Confirm an exact route or route6 object exists and its origin is your ASN |
| RPKI validation failed | Confirm the ROA covers the prefix and authorizes your ASN |
| Prefix ownership failed | Confirm the exact Cloudflare token appears in the prefix's route object |
| ASN ownership failed | Confirm the same token appears in your ASN's authoritative aut-num object |

RIR and RPKI updates can take time to propagate. After correcting an external record, request validation again.

> **Note:** ASN ownership normally needs to be proven only once per account and ASN. Each additional prefix still requires its own prefix and RPKI validation.

## Notifications & Reliable Delivery

Prefix Manager can send notifications for prefix/BGP/binding lifecycle events (creation, deletion,
advertise/withdraw, delegations, validation, etc.) and for **advertisement state changes detected
externally** via Cloudflare Radar. Delivery is reliable and asynchronous — every notification is
routed through a **Cloudflare Queue** with automatic retries and a dead-letter queue (DLQ).

### Requirements
- **Workers Paid plan** (Cloudflare Queues is not available on the free tier).

### 1. Create the queues (one-time)

```bash
npx wrangler queues create prefix-mgr-notifications
npx wrangler queues create prefix-mgr-notifications-dlq
```

The producer/consumer/DLQ bindings and the `* * * * *` cron trigger are already declared in
`wrangler.toml`.

### 2. Configure email delivery

Email channels support two providers, chosen per channel (**Send via** in the channel form):

- **Resend** (default) — uses the [Resend](https://resend.com) API:
  ```bash
  npx wrangler secret put RESEND_API_KEY
  # ALERT_FROM_EMAIL is set in wrangler.toml ([vars]) — change it to a verified sender.
  ```
- **Cloudflare Email** — uses the `send_email` binding (`SEND_EMAIL`, already declared in
  `wrangler.toml`). `ALERT_FROM_EMAIL` must be an approved sender on an Email Sending domain
  for your account, and each channel recipient must be a verified destination address.

Webhook and PagerDuty channels need no server-side secrets.

### 3. Configure per account

In **Settings → (expand an account)** you can:
- Set the **API rate limit (req / 5 min)** — used to pace the Radar poller within your account's limit.
- Set the **Prefix advertisement limit** (default 100) — the concurrent-advertisement cap for the account, and the **alert threshold %** (default 80) at which an approaching-cap notification fires. See [Advertised-prefix cap tracking](#advertised-prefix-cap-tracking).
- Add **notification channels** (email / webhook / PagerDuty) and test them.
- Choose, per event, which channels fire (**event subscriptions**) — including the `prefix_cap_threshold` and `prefix_cap_reached` events.

### Webhook channels

The body is a JSON `prefix_manager_event` (`type`, `event_type`, `event_label`, `account_id`, `title`, `details`, `timestamp`).

- **Transport:** https only. http URLs are rejected on save, and existing http channels fail delivery with `Webhook URL must use https; edit the channel to fix it`. Redirects are not followed: a 3xx counts as a failure that shows the `Location`, so credentials never follow a redirect. Each attempt times out after 10 s. (The no-redirect rule and the timeout apply to PagerDuty and Resend calls too.)
- **Delivery ID:** every request carries `prefix-mgr-id: msg_…`. The ID is unique per channel delivery and stays the same across queue retries, so receivers can drop duplicates.
- `auth_header` decides how the secret (`token`) is used:
  - `authorization` (default; also used by channels saved without `auth_header`): sent as `Authorization: Bearer <token>`.
  - `cf-webhook-auth`: sent in the `cf-webhook-auth` header, like native Cloudflare webhooks.
  - `signature`: never sent. `prefix-mgr-signature: t=<unix>,id=<delivery id>,v1=<hex>,v2=<hex>`, where `v1 = HMAC-SHA256(token, "<t>.<raw body>")` and `v2 = HMAC-SHA256(token, "<id>.<t>.<raw body>")`. Prefer v2.
  - `standard`: [Standard Webhooks](https://www.standardwebhooks.com) HMAC. Headers are `webhook-id`, `webhook-timestamp` and `webhook-signature: v1,<base64 HMAC-SHA256(key, "<id>.<t>.<raw body>")>`, where `token` is `whsec_<base64 key>`. Verify with the official Standard Webhooks libraries.
  - `standard-ed25519`: Standard Webhooks `v1a` asymmetric signatures (`webhook-signature: v1a,<base64 Ed25519 signature>`). The Worker generates the keypair and stores the private key (`whsk_…`), which is never returned by the API. The receiver only gets `public_key` (`whpk_<base64 raw 32-byte key>`).
  - `access-service-token`: `CF-Access-Client-Id: <access_client_id>` and `CF-Access-Client-Secret: <token>`, for receivers behind Cloudflare Access.
- Signing modes (`signature`, `standard`, `standard-ed25519`) generate a secret when `token` is empty and return it once (`secret` / `public_key` in the create/update response). Switching from a header mode to a signing mode always generates a new secret, because the old one has been sent in clear.
- **Verifying:** recompute over the exact raw body, compare in constant time, accept a match on any listed signature, and reject timestamps older than about 5 minutes. Store `prefix-mgr-id` / `webhook-id` to drop replays and retries.
- **Rotation:** `PUT /api/notifications/channels/:id` with `rotate: true` (or a new `token`) and `keep_previous_hours` (0–168, default 0). The replaced secret is kept as `previous_token` until `previous_until`. During that time every request carries one signature per secret (`v1`/`v2` pairs, or space-separated `webhook-signature` entries). The API never returns `previous_token`, only `previous_until`. In the UI: edit the channel → **Rotate secret / key** (default 24 h).
- **mTLS:** `mtls` names an `MTLS_*` [mTLS certificate binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/mtls/) whose client certificate is presented. Upload the certificate and add the binding to `wrangler.toml` (see `wrangler.toml.example`):
  ```bash
  npx wrangler mtls-certificate upload --cert cert.pem --key key.pem --name soc-client
  ```
  ```toml
  [[mtls_certificates]]
  binding = "MTLS_SOC"
  certificate_id = "<id printed by the upload>"
  ```
  After a deploy, the binding shows up under **Enable mTLS** in the webhook channel form (`GET /api/notifications/channels` returns `mtls_certificates`). If a channel's binding is removed, its deliveries fail with a clear error until the binding is restored or mTLS is turned off. Not usable towards receivers that are proxied zones on Cloudflare (HTTP 520).

### How external detection works

A cron job (every minute) polls a rate-limited slice of each account's advertised CIDRs against
Cloudflare Radar (`/radar/bgp/routes/realtime`) to observe the **global BGP state**. Transitions
(advertised ⇄ withdrawn, origin ASN change) raise `external_*` events. Changes made through the tool
are suppressed for a short window to avoid duplicate alerts. The monitored-CIDR list is cached and
refreshed roughly every 15 minutes to conserve API budget.

> **Rate limits:** all Cloudflare Client API calls (including Radar) share a **global 1,200 req / 5 min
> per-user limit**. The per-account rate-limit field lets the poller size its work to stay within your
> (possibly raised) limit while leaving headroom for interactive use.

## BGP history tracker

The Looking Glass **History** tab shows how a prefix propagated over time, in the style of RIPE
BGPlay. It has two data sources:

| Source | How | Strengths | Limits |
|--------|-----|-----------|--------|
| **RIS replay (BGPlay)** (default) | On demand, `GET /api/bgp-history/replay` fetches RIPEstat BGPlay (RIS initial state plus every announce/withdraw) and replays it per peer | Second-level precision; any past window (RIPEstat indexes data from Jan 2024); nothing stored | Max 7-day window per request; large windows can be slow; RIPE RIS peers only |
| **Radar samples (stored)** | The poller already calls Radar `/bgp/routes/realtime` for each monitored CIDR. It now also stores a richer snapshot from that same response in `prefix_bgp_history`. `GET /api/bgp-history/samples` reads them | No extra API budget; covers your own prefixes continuously; feeds alerting | Resolution = poll cadence (coarser when many CIDRs are sliced across ticks); no data from before rollout |

Radar and RIS have different peer sets, so absolute counts are not comparable across sources.

**Chart.** For each time bucket the replay shows the total visible paths and the number of paths via
each of the top transit ASNs. Transits are ranked by how much their path count grew during the window,
so a transit that suddenly carries most paths (for example, stale routes held by one carrier after a
withdrawal) is selected by default. Markers come from local records: tool advertise/withdraw
(single and bulk), Radar `external_*` events, propagation alerts, and Cloudflare webhook events.
Dotted grey markers are bursts inferred from the BGP updates themselves, plus the moment the last RIS
peer withdrew; they are approximate. Replays are cached in KV: 24h for fully past windows, 5 min for
windows ending now.

**Storage.** Samples are written when something changes (announced state, origin, dominant transit,
transit set with ≥20% share, or visibility ±5pp), plus an hourly heartbeat. That is roughly 24–100
rows per CIDR per day. They are purged with the account's activity retention (default 180 days)
and deleted with the account.

### Propagation alerts

Three subscribable events, evaluated by the poller from the same Radar response. Each must hold for
3 consecutive polls, fires once, and re-arms only after it clears. All three are suppressed within
10 minutes of a tool-driven advertise/withdraw.

- `propagation_low_visibility`: the prefix is announced but fewer than 50% of Radar peers see it.
- `propagation_unexpected_transit`: one transit ASN carries ≥60% of visible paths, but its share never
  exceeded 20% in the prior 7 days of stored samples. Needs ≥24h of history before it can fire.
- `propagation_stale_routes`: the prefix was withdrawn (via this tool, or a control-plane
  `advertised` flip from true to false), yet exact-prefix routes are still visible 15+ minutes later.
  The alert names the carrying ASN.

Thresholds are constants in `src/bgp-history.ts`.

## Advertised-prefix cap tracking

Cloudflare's concurrent prefix advertisement gating entitlement limits how many prefixes an account
may advertise at once; **advertisements over the limit fail**. Prefix Manager tracks this per account:

- **Configurable limit & threshold** — each account has a **Prefix advertisement limit** (default 100)
  and an **alert threshold %** (default 80), both set in **Settings → (expand an account)**.
- **Dashboard card** — the stats row includes an **Advertised Cap** card showing the count of BGP
  sub-prefixes in an advertised state against the limit, colored green / yellow (≥ threshold) /
  red (≥ limit). In the aggregate ("All accounts") view the per-account limits are summed.
- **Notifications** — two subscribable events fire through your configured channels:
  `prefix_cap_threshold` (approaching the cap) and `prefix_cap_reached` (at the hard limit). Alerts are
  **edge-triggered** — they fire once when the advertised count crosses up into a new severity and reset
  when it drops back down, so you aren't spammed while hovering at the cap. The count is re-evaluated
  after advertise/bulk-advertise actions and by the Radar poller when an external advertise is detected.

## Service binding provisioning alerts

New service bindings start in a `provisioning` state and typically take 4–6 hours to become `active`.
Prefix Manager watches **every** binding on each account (including ones created in the dashboard or
via the API) and raises two subscribable events — tick them per channel under **Settings → (expand an
account) → Event subscriptions**:

- `binding_active` — a binding moved from provisioning to **active** (details include how long it took).
- `binding_stalled` — a binding is **still provisioning after 24 hours**. Sent once; the binding keeps
  being watched and `binding_active` still fires when it completes.

The per-account poller sweeps bindings (one prefix list + one binding list per prefix, within the
account's API budget) every **15 minutes**, or every **5 minutes** while any binding is provisioning.
Bindings already active when first seen are recorded silently, so existing bindings never alert.
Bindings created through this tool are tracked from the moment of creation; for bindings created
elsewhere the provisioning clock starts at the first sweep that sees them (the API exposes no creation
time), so durations and the 24h stall alert for those are approximate. Constants live in
`src/binding-watch.ts`.

## Prefix State Query API (for external tooling)

The Worker maintains a consolidated per-CIDR state snapshot in D1 (`prefix_radar_state`)
refreshed by the Radar poller and inbound webhooks. Because it serves this from D1 rather
than proxying the Cloudflare API, **other tooling can poll it for large prefix sets on a
1‑minute interval without hitting the Cloudflare API rate limit**.

### Authentication

Each Query API request must carry a **per-account API key** as a Bearer token. Keys are
created in **Settings → (expand an account) → API Access & Integrations** and are shown
**once** at creation (only a SHA‑256 hash is stored). These routes bypass Cloudflare Access.

```bash
curl -H "Authorization: Bearer pmk_xxxxx" \
  https://prefix-mgr.example.com/api/public/v1/prefixes
```

### Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/public/v1/health` | Liveness + `server_time` (anchor for `since`) |
| `GET` | `/api/public/v1/prefixes` | List consolidated state for the key's account |
| `GET` | `/api/public/v1/prefixes/lookup?cidr=<cidr>` | Single-CIDR state |

`GET /api/public/v1/prefixes` query params: `advertised=true|false`, `cidr=<substr>`,
`since=<ISO timestamp>` (returns only rows updated at/after the timestamp — ideal for
incremental polling), `limit` (≤1000), `offset`. Each row returns:

```json
{
  "cidr": "192.0.2.0/24",
  "announced": true,
  "origin_asn": 13335,
  "visible_routes": 120,
  "cf_advertised": true,
  "source": "radar",
  "last_change_at": "2026-08-20T10:00:00Z",
  "last_webhook_at": null,
  "last_webhook_event": null,
  "updated_at": "2026-08-20T10:01:00Z"
}
```

The Radar-observed `announced` flag is authoritative; `cf_advertised` is the Cloudflare
control-plane intended state and `last_webhook_*` reflect inbound webhook provenance.

## Inbound Cloudflare Webhooks

The Worker can receive **generic webhook notifications from Cloudflare** (e.g. Network Flow
auto-advertisements). It validates them, updates the prefix state store, and fans the event
out through the existing notification channels/queue.

### Setup

1. In **Settings → (expand an account) → API Access & Integrations**, click **Create Secret**.
   Copy the generated secret (shown once).
2. In the Cloudflare dashboard, create a **generic webhook** notification destination:
   - **URL:** `https://prefix-mgr.example.com/webhooks/cloudflare`
   - **Secret:** paste the secret from step 1 (Cloudflare sends it in the `cf-webhook-auth`
     header; the Worker matches it by hash to resolve the account).
3. Attach the destination to the notification policies you want (e.g. Network Flow
   auto-advertisement).

Inbound payloads are parsed heuristically (CIDRs + advertise/withdraw intent extracted from
`alert_type`/`text`/`data`), stored raw in `webhook_events` for auditing, and raise
`webhook_advertise` / `webhook_withdraw` / `webhook_event` notification events. Cloudflare's
"test" ping is acknowledged with `200` and makes no state changes.

> **Important:** The `/webhooks/*` path must be excluded from your Cloudflare Access
> application, otherwise Cloudflare's delivery/validation requests are redirected (302) to
> the Access login page before they reach the Worker. See
> [Excluding machine paths from Access](#excluding-machine-paths-from-access).

### Logging & Troubleshooting

All webhook processing errors are logged via `console.error` to the **Workers runtime logs**.
View them with `wrangler tail` or in the Cloudflare dashboard under
**Workers & Pages → (your worker) → Logs → Real-time Logs**.

| Log message | Cause |
|-------------|-------|
| `webhook_events insert failed: <err>` | D1 insert of the raw webhook payload failed |
| `webhook processing failed for <cidr>: <err>` | `applyWebhookState` or `notifyWebhook` threw for a specific CIDR |

**Silent cases (no log emitted):**

- **Non-JSON body** — If the request body is not valid JSON (e.g. Cloudflare's "test" ping
  or a misconfigured sender), the handler returns `200 { ok: true, note: "no JSON body" }`
  without logging. Check the HTTP response to diagnose.
- **No CIDRs extracted** — If the parser finds no CIDRs in the payload, a `200` is returned
  with `cidrs: 0`. The raw payload is still persisted to `webhook_events` for auditing.

> The `parseCfWebhook` parser is tolerant by design — it never throws. If it cannot extract
> meaningful data, it returns empty CIDRs and `action: "unknown"`.

## Audit Log Streaming (Logpush)

The Worker can ingest an account's **Audit Logs v2** via a Cloudflare **Logpush** job that
streams to `/webhooks/logpush`, so the Activity panel loads instantly instead of polling the
Audit Logs API. This requires an **Enterprise** plan and an API token with **Logs Write**.

### Setup

1. In **Settings → (expand an account) → API Access & Integrations**, click
   **Enable audit log streaming**. The Worker mints a dedicated secret and attempts to
   create the `audit_logs_v2` Logpush job automatically.
2. On success, a job id is shown and logs begin streaming shortly. If auto-setup fails, the
   ready-to-paste HTTP destination URL is displayed for manual creation in the dashboard.

> **Important:** Before enabling, exclude `/webhooks/*` from Cloudflare Access (see
> [Excluding machine paths from Access](#excluding-machine-paths-from-access)). When Logpush
> creates a job it validates the destination by POSTing a test payload; if Access is in the
> way you'll see `error validating destination: ... status:302`. This is **not** a missing
> API permission — it's the Access edge redirect.

### Logging

Logpush processing errors are logged via `console.error` to the Workers runtime logs
(viewable with `wrangler tail`).

| Log message | Cause |
|-------------|-------|
| `logpush gunzip failed, falling back to raw text: <err>` | Gzip decompression of the Logpush payload failed; the raw bytes are decoded as plain text instead |
| `audit_log_events insert failed: <err>` | D1 insert of a parsed audit log event failed |

**Silent case:** Individual NDJSON lines that fail `JSON.parse` are silently skipped — no
log is emitted. The response reports `received` (total lines) vs `stored` (successfully
inserted), so a mismatch indicates skipped lines.

## API Token Permissions

Each user creates their own Cloudflare API tokens in the Settings panel. Tokens need these permissions:

| Permission | Access | Scope | Required For |
|-----------|--------|-------|-------------|
| **IP Prefixes** | Read | Account | Viewing prefixes, service bindings |
| **IP Prefixes** | Edit | Account | Onboarding/deleting prefixes, service bindings, delegations |
| **IP Prefixes: BGP On Demand** | Read | Account | Viewing BGP sub-prefixes |
| **IP Prefixes: BGP On Demand** | Edit | Account | Toggling advertisement state |
| **Account** | Read | Account | Reading account entitlements (BYOIP allowed + prefix limit) |
| **Billing** | Read | Account | Reading account subscriptions to detect service entitlements (Magic Transit / Spectrum / CDN) |
| **Address Maps** | Read/Edit | Account | Listing, creating, and managing BYOIP address maps |
| **Zone** | Read | Account | Resolving/selecting domain names for zone-scoped address maps |

The **Test** button probes each of these: it verifies the token is active (via `/user/tokens/verify`), checks the read permissions directly, and probes the write permissions (IP Prefixes: Write, BGP On Demand: Write, Address Maps: Edit) non-destructively by issuing a deliberately invalid request and inspecting whether it is rejected for authorization vs. validation — so a missing write permission is flagged without creating or changing anything. Write probes that have no resource to test against (e.g. no BGP sub-prefix exists yet) are reported as **unknown** rather than pass/fail.

### Rate Limit & Multi-Token Strategy

The Cloudflare API enforces a rate limit of **1200 requests per endpoint per 5-minute window per API token**. When managing accounts with many prefixes, a single token can be exhausted quickly — especially when expanding rows (which triggers parallel BGP + binding fetches).

To mitigate this, add multiple API tokens per account in the Settings panel (all with the same permissions). The worker distributes read requests across them via round-robin. Write operations (advertisement toggle) always use the first token for consistency.

## Cloudflare Access

The worker is protected by a Cloudflare Access application. In production, the `Cf-Access-Jwt-Assertion` header is decoded to extract the user's email from the JWT payload. All data (accounts, tokens, activity) is scoped to the authenticated user's email.

In development (`ENVIRONMENT != "production"`), auth is bypassed with `dev@localhost`.

### Excluding machine paths from Access

Cloudflare Access runs **at the edge, before the Worker executes**. The machine-facing
routes (`/webhooks/*` and `/api/public/*`) carry their own authentication (the
`cf-webhook-auth` secret and per-account API keys, enforced in `machine-auth.ts`), so the
in-Worker Access bypass in `auth.ts` is *not enough* — Access will 302-redirect any
unauthenticated request to these paths (e.g. Cloudflare's Logpush destination-validation
POST, inbound notification webhooks) to the IdP login page before the Worker ever runs.

To fix this, create a **separate self-hosted Access application** scoped to the machine
subpaths, with a single **Bypass** policy (Include: **Everyone**). Access evaluates the
most-specific application first, so this overrides the main app for those paths only:

- `prefix-mgr.example.com/webhooks/*`
- `prefix-mgr.example.com/api/public/*`
- (optionally `/health`, `/api/docs`, `/api/openapi.json`)

Symptom if this is missing: enabling Logpush fails with
`error validating destination: error writing object: error uploading to https: status:302`.

## Project Structure

```
prefix-mgr/
├── package.json
├── tsconfig.json
├── wrangler.toml.example
├── schema.sql                  — Full database schema
├── test/                       — Vitest unit tests (npm test)
├── migrate-query-api.sql       — Migration for existing deployments (Query API tables)
├── migrate-account-aggregation.sql — Migration for aggregate preferences and account-scoped activity
├── migrate-radar-debounce.sql  — Migration adding poller debounce columns to prefix_radar_state
├── migrate-service-binding-watch.sql — Migration adding service binding provisioning-watch tables
├── migrate-bgp-history.sql     — Migration adding Radar BGP history samples + propagation-alert state
└── src/
    ├── index.ts                — Hono app, chanfana OpenAPI setup, route registration
    ├── helpers.ts              — Shared helpers (getToken, logActivity, resolveAccount)
    ├── ui.ts                   — Server-rendered HTML dashboard
    ├── auth.ts                 — CF Access JWT middleware
    ├── machine-auth.ts         — API-key + webhook-secret middleware for machine routes
    ├── webhooks.ts             — Inbound Cloudflare webhook handler + payload parser
    ├── types.ts                — TypeScript interfaces
    ├── api.ts                  — Cloudflare API helpers
    ├── binding-watch.ts        — Service binding provisioning → active watch (binding_active / binding_stalled)
    ├── bgp-history.ts          — BGPlay replay, Radar history samples, propagation alerts, history annotations
    ├── notify.ts / queue.ts    — Channel delivery (email, PagerDuty, webhook incl. mTLS); queue producer/consumer
    ├── webhook-signing.ts      — Outbound webhook signatures (prefix-mgr, Standard Webhooks HMAC/Ed25519), secret generation, rotation
    ├── schemas/                — Zod schemas for request/response validation & OpenAPI generation
    │   ├── common.ts           — Shared schemas (error responses, account_id query)
    │   ├── accounts.ts         — Account & token schemas
    │   ├── prefixes.ts         — Prefix, BGP, binding, delegation schemas
    │   ├── rir.ts              — RIR credential & operation schemas
    │   ├── lookups.ts          — Looking glass, RDAP, RPKI, visibility schemas
    │   └── activity.ts         — Activity log schema
    └── endpoints/              — chanfana OpenAPIRoute classes (one file per domain)
        ├── settings.ts         — Account settings endpoints
        ├── prefixes.ts         — Prefix management endpoints
        ├── bgp.ts              — BGP sub-prefix endpoints
        ├── bindings.ts         — Service binding endpoints
        ├── delegations.ts      — Delegation endpoints
        ├── services.ts         — Services endpoint
        ├── rir.ts              — RIR credentials & operations endpoints
        ├── public.ts           — Read-only prefix-state Query API (machine clients)
        ├── integrations.ts     — API key & webhook secret management (CF Access)
        ├── lookups.ts          — Looking glass, RDAP, RPKI, visibility, activity endpoints
        └── bgp-history.ts      — BGP history replay (BGPlay) and stored Radar samples endpoints
```

## Database Schema

### `user_accounts`
Stores Cloudflare account configurations per user. One row per user + account_id combination.

### `user_preferences`
Stores per-user dashboard behavior, including whether multi-account data panels default to the aggregate view.

### `account_tokens`
Stores API tokens per account. Multiple tokens per account enable round-robin load balancing. Legacy tokens from `user_accounts.api_token` are auto-migrated on first access.

### `activity_log`
Tracks dashboard, webhook, and Radar actions with user and account ownership, action details, and timestamp. Legacy rows created before the account-aggregation migration have no account ID and are shown only in the all-accounts activity view.

### `notification_channels` / `notification_subscriptions`
Per user + account delivery channels (email/webhook/PagerDuty) and per-event channel subscriptions.

### `notification_log`
One row per notification delivery attempt; tracks status (queued/sent/retrying/failed/dead_letter), attempts, and errors for the Notifications Queue panel.

### `prefix_radar_state` / `prefix_monitor_cache`
Consolidated per-CIDR state and a cache of the CIDR set to poll per account. `prefix_radar_state` holds the Radar-observed global BGP state (authoritative `announced` flag) augmented with the control-plane `cf_advertised` flag and inbound-webhook provenance (`source`, `last_webhook_at`, `last_webhook_event`).

The poller debounces its `announced` signal to avoid flapping on transient Radar realtime jitter. For each CIDR it queries Cloudflare Radar's real-time BGP routes, filters the returned routes/origins to the **exact** queried prefix (so an aggregate and its more-specifics don't contaminate each other), and treats the prefix as announced only when peer visibility clears a minimum threshold (`MIN_VISIBILITY`). A change from the committed state must then persist for `CONFIRM_POLLS` consecutive polls — tracked in the `pending_announced` / `pending_count` / `pending_since` columns — before it is committed and an `external_advertise` / `external_withdraw` event is emitted. This means a genuine change is reported after up to `CONFIRM_POLLS` polls (and, when many CIDRs are sliced across ticks, proportionally longer); both thresholds are constants in `src/poller.ts`.

### `prefix_bgp_history`
Radar realtime snapshots per monitored CIDR (visibility, peer and route counts, collectors, top-20 transit ASN path counts, dominant transit). Written on change plus an hourly heartbeat, and purged with the account's activity retention. `prefix_radar_state.prop_alert_state` and `last_withdraw_intent_at` hold the propagation-alert debounce state and the stale-route clock.

### `service_binding_state` / `binding_sweep_state`
Last observed provisioning state of every service binding per user + account (`first_seen_at`, `became_active_at`, `stalled_notified`), and when each account's bindings were last swept. Drives the `binding_active` / `binding_stalled` notifications.

### `api_keys` / `webhook_endpoints` / `webhook_events`
Per-account API keys for the Query API (SHA‑256 hashed), inbound webhook secrets (SHA‑256 hashed, matched against the `cf-webhook-auth` header), and an audit log of raw inbound webhook payloads.

> Existing deployments should apply the migrations required by their upgrade, including
> `migrate-query-api.sql`, `migrate-account-aggregation.sql`, and `migrate-radar-debounce.sql`.
> Reapplying a migration that contains `ALTER TABLE` can report an expected "duplicate column" error.

## API Documentation

The API is fully documented with an auto-generated **OpenAPI 3.1** specification, powered by [chanfana](https://chanfana.pages.dev/) with [Zod](https://zod.dev/) schemas for request/response validation.

![API Reference (Scalar)](src/api-ui.png)

### Interactive Docs (Scalar API Reference)

Browse and test all API endpoints interactively. The docs are rendered with the [Scalar API Reference](https://github.com/scalar/scalar), which includes ready-to-run code snippets in 21+ languages:

- **Scalar API Reference:** [`/api/docs`](https://prefix-mgr.example.com/api/docs)
- **OpenAPI JSON:** [`/api/openapi.json`](https://prefix-mgr.example.com/api/openapi.json)

The OpenAPI spec can be imported into tools like Postman, Insomnia, or used for client code generation.

### Exporting the Schema

Download the OpenAPI spec for offline use or CI/CD integration:

```bash
# Download the schema
curl -o openapi.json https://prefix-mgr.example.com/api/openapi.json

# Or during local development
curl -o openapi.json http://localhost:8787/api/openapi.json
```

### API Endpoint Summary

The API is organized into the following groups (see the Scalar API Reference for full request/response schemas):

| Group | Endpoints | Description |
|-------|-----------|-------------|
| **Account Settings** | 5 | Manage Cloudflare accounts, test API tokens |
| **Prefixes** | 7 | BYOIP prefix CRUD, validation, bulk toggle, stats |
| **BGP Prefixes** | 4 | BGP sub-prefix management and advertisement toggle |
| **Service Bindings** | 3 | Bind/unbind Cloudflare services to prefixes |
| **Delegations** | 4 | Delegate prefix CIDRs to other accounts |
| **Services** | 1 | List available Cloudflare services |
| **Address Maps** | 11 | List/create/manage BYOIP address maps, IPs, and zone domains |
| **RIR Credentials** | 5 | Manage ARIN/RIPE credentials for automated IRR |
| **RIR Operations** | 3 | Create/update route objects and aut-num at ARIN/RIPE |
| **Lookups** | 6 | BGP looking glass, RDAP, RPKI, RIPEstat visibility, BGP history replay + stored samples |
| **Activity** | 1 | Activity log (last 50 entries) |

Additional plain routes (not in OpenAPI spec):

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/` | Dashboard HTML |
| `GET` | `/health` | Health check |
| `GET` | `/api/me` | Current user email |
| `POST` | `/api/loa-upload` | Upload LOA document (multipart/form-data) |
| `GET/POST/DELETE` | `/api/integrations/api-keys` | Manage Query API keys (CF Access) |
| `GET/POST/DELETE` | `/api/integrations/webhooks` | Manage inbound webhook secrets (CF Access) |
| `GET` | `/api/public/v1/prefixes` | Query API — consolidated prefix state (API-key auth) |
| `GET` | `/api/public/v1/prefixes/lookup` | Query API — single-CIDR state (API-key auth) |
| `GET` | `/api/public/v1/health` | Query API — liveness + server time (API-key auth) |
| `POST` | `/webhooks/cloudflare` | Inbound Cloudflare notification webhook (`cf-webhook-auth`) |
