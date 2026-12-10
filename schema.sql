-- Accounts: one row per user + account combo (multi-account support)
-- Note: Cloudflare API rate limit is 1200 req / 5 min per user (shared across all tokens).
CREATE TABLE IF NOT EXISTS user_accounts (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  user_email          TEXT NOT NULL,
  account_label       TEXT NOT NULL DEFAULT '',
  account_id          TEXT NOT NULL DEFAULT '',
  api_token           TEXT NOT NULL DEFAULT '',
  is_default          INTEGER NOT NULL DEFAULT 0,
  -- Editable per-account Cloudflare API budget (requests / 5 min). Used to size the
  -- Radar-based advertisement poller so it stays within the account's rate limit.
  api_rate_limit_5min INTEGER NOT NULL DEFAULT 1200,
  -- Per-account activity/log retention in days. Local log tables (activity_log,
  -- audit_log_events, notification_log, webhook_events) are auto-purged past this
  -- window by the scheduled cron. Defaults to 180 days.
  activity_retention_days INTEGER NOT NULL DEFAULT 180,
  -- Concurrent prefix advertisement gating. `prefix_advertise_limit` caps the
  -- number of BGP sub-prefixes that may be advertised at once (advertisements
  -- over the limit fail at Cloudflare). `prefix_advertise_threshold_pct` is the
  -- percentage of the limit at which an "approaching cap" alert fires.
  -- `cap_alert_level` is the edge-trigger de-dup state (none|threshold|limit).
  prefix_advertise_limit         INTEGER NOT NULL DEFAULT 100,
  prefix_advertise_threshold_pct INTEGER NOT NULL DEFAULT 80,
  cap_alert_level                TEXT NOT NULL DEFAULT 'none',
  updated_at          TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(user_email, account_id)
);

-- Migration for existing databases (safe to run repeatedly; ignore "duplicate column" error):
-- ALTER TABLE user_accounts ADD COLUMN api_rate_limit_5min INTEGER NOT NULL DEFAULT 1200;
-- ALTER TABLE user_accounts ADD COLUMN activity_retention_days INTEGER NOT NULL DEFAULT 180;
-- ALTER TABLE user_accounts ADD COLUMN prefix_advertise_limit INTEGER NOT NULL DEFAULT 100;
-- ALTER TABLE user_accounts ADD COLUMN prefix_advertise_threshold_pct INTEGER NOT NULL DEFAULT 80;
-- ALTER TABLE user_accounts ADD COLUMN cap_alert_level TEXT NOT NULL DEFAULT 'none';

-- Per-user display preferences
CREATE TABLE IF NOT EXISTS user_preferences (
  user_email         TEXT PRIMARY KEY,
  aggregate_accounts INTEGER NOT NULL DEFAULT 0
);

-- Activity log for tracking actions (advertisement toggles, etc.)
CREATE TABLE IF NOT EXISTS activity_log (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_email  TEXT NOT NULL,
  account_id  TEXT,
  action      TEXT NOT NULL,
  details     TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_activity_log_user_account_created
  ON activity_log(user_email, account_id, created_at);

-- RIR credentials for automated IRR record management (ARIN, RIPE)
CREATE TABLE IF NOT EXISTS rir_credentials (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  user_email      TEXT NOT NULL,
  account_id      TEXT NOT NULL,
  rir             TEXT NOT NULL,
  api_key         TEXT NOT NULL DEFAULT '',
  maintainer      TEXT NOT NULL DEFAULT '',
  token_record    TEXT NOT NULL DEFAULT '',
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(user_email, account_id, rir)
);

-- Local descriptions for prefix delegations (CF API has no description field)
CREATE TABLE IF NOT EXISTS delegation_descriptions (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  delegation_id   TEXT NOT NULL,
  account_id      TEXT NOT NULL,
  description     TEXT NOT NULL DEFAULT '',
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(delegation_id, account_id)
);

-- ─── Notifications ──────────────────────────────────────────────────
-- Delivery channels are per user + Cloudflare account.
CREATE TABLE IF NOT EXISTS notification_channels (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  user_email   TEXT NOT NULL,
  account_id   TEXT NOT NULL,
  type         TEXT NOT NULL,               -- 'email' | 'pagerduty' | 'webhook'
  name         TEXT NOT NULL DEFAULT '',
  config       TEXT NOT NULL DEFAULT '{}',  -- JSON: {url,token} | {integration_key} | {email}
  enabled      INTEGER NOT NULL DEFAULT 1,
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_notification_channels_acct ON notification_channels(user_email, account_id);

-- Which channels fire for a given event type, per account. One row per (account, event).
CREATE TABLE IF NOT EXISTS notification_subscriptions (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  user_email   TEXT NOT NULL,
  account_id   TEXT NOT NULL,
  event_type   TEXT NOT NULL,
  channel_ids  TEXT NOT NULL DEFAULT '[]',  -- JSON array of notification_channels.id
  enabled      INTEGER NOT NULL DEFAULT 1,
  updated_at   TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(user_email, account_id, event_type)
);

-- One row per (notification, channel) delivery attempt; drives the queue-status panel.
CREATE TABLE IF NOT EXISTS notification_log (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  user_email    TEXT NOT NULL,
  account_id    TEXT NOT NULL,
  event_type    TEXT NOT NULL,
  title         TEXT NOT NULL DEFAULT '',
  details       TEXT NOT NULL DEFAULT '',
  channel_id    INTEGER,
  channel_type  TEXT NOT NULL DEFAULT '',
  payload       TEXT NOT NULL DEFAULT '{}', -- JSON snapshot dispatched to the channel
  status        TEXT NOT NULL DEFAULT 'queued', -- queued|sent|retrying|failed|dead_letter
  attempts      INTEGER NOT NULL DEFAULT 0,
  error         TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now')),
  delivered_at  TEXT
);

CREATE INDEX IF NOT EXISTS idx_notification_log_acct ON notification_log(user_email, account_id, created_at);

-- Snapshot of the global BGP state observed via Cloudflare Radar, per monitored CIDR.
-- Used to detect advertisement changes that happened outside this tool.
CREATE TABLE IF NOT EXISTS prefix_radar_state (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  account_id      TEXT NOT NULL,
  cidr            TEXT NOT NULL,
  announced       INTEGER NOT NULL DEFAULT 0,
  origin_asn      INTEGER,
  visible_routes  INTEGER NOT NULL DEFAULT 0,
  last_change_at  TEXT,
  -- Consolidated state augmentation. Radar `announced` stays authoritative; these
  -- columns record the control-plane intended state and inbound-webhook provenance.
  cf_advertised      INTEGER,             -- control-plane advertised flag (addressing API)
  source             TEXT NOT NULL DEFAULT 'radar', -- radar|webhook|control_plane
  last_webhook_at    TEXT,
  last_webhook_event TEXT,
  -- Debounce/hysteresis: a change from the committed `announced` value must be
  -- observed for CONFIRM_POLLS consecutive polls before it is committed and an
  -- external advertise/withdraw event is emitted. This absorbs transient Radar
  -- realtime visibility jitter that would otherwise flap the state every poll.
  pending_announced  INTEGER,             -- candidate announced value awaiting confirmation
  pending_count      INTEGER NOT NULL DEFAULT 0, -- consecutive polls the candidate has held
  pending_since      TEXT,                -- when the current candidate was first observed
  -- Propagation alerts (propagation_*): debounce + edge-trigger state as JSON,
  -- and when the tool/control plane last withdrew the prefix (stale-route check).
  prop_alert_state        TEXT NOT NULL DEFAULT '{}',
  last_withdraw_intent_at TEXT,
  updated_at      TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(account_id, cidr)
);

-- Radar realtime snapshots per monitored CIDR, captured by the poller from the
-- same API call it already makes (no extra budget). Written on change (announced,
-- origin, dominant/significant transits, visibility +-5pp) plus an hourly
-- heartbeat. Drives the Looking Glass History tab and propagation baselines.
-- Purged with the account's activity_retention_days.
CREATE TABLE IF NOT EXISTS prefix_bgp_history (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  account_id            TEXT NOT NULL,
  cidr                  TEXT NOT NULL,
  observed_at           TEXT NOT NULL DEFAULT (datetime('now')),
  announced             INTEGER NOT NULL DEFAULT 0,
  origin_asn            INTEGER,
  visibility            REAL NOT NULL DEFAULT 0,   -- 0..1 peer visibility ratio
  visible_peers         INTEGER NOT NULL DEFAULT 0,
  total_peers           INTEGER NOT NULL DEFAULT 0,
  route_count           INTEGER NOT NULL DEFAULT 0, -- exact-prefix routes seen
  collectors_seeing     INTEGER NOT NULL DEFAULT 0,
  transit_counts        TEXT NOT NULL DEFAULT '{}', -- JSON {asn: pathCount}, top 20
  dominant_transit_asn  INTEGER,
  dominant_share        REAL NOT NULL DEFAULT 0,
  kind                  TEXT NOT NULL DEFAULT 'change' -- change|heartbeat
);

CREATE INDEX IF NOT EXISTS idx_prefix_bgp_history_acct_cidr ON prefix_bgp_history(account_id, cidr, observed_at);

-- Cache of the CIDR set to monitor per account (refreshed infrequently to save API budget).
CREATE TABLE IF NOT EXISTS prefix_monitor_cache (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  user_email    TEXT NOT NULL,
  account_id    TEXT NOT NULL,
  cidrs         TEXT NOT NULL DEFAULT '[]', -- JSON array of announced CIDRs
  refreshed_at  TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(user_email, account_id)
);

-- Last observed provisioning state of every service binding, per user + account.
-- Drives the binding_active (provisioning → active) and binding_stalled
-- (still provisioning after 24h) notifications.
CREATE TABLE IF NOT EXISTS service_binding_state (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  user_email        TEXT NOT NULL,
  account_id        TEXT NOT NULL,
  binding_id        TEXT NOT NULL,
  prefix_id         TEXT NOT NULL DEFAULT '',
  cidr              TEXT NOT NULL DEFAULT '',
  service_name      TEXT NOT NULL DEFAULT '',
  state             TEXT NOT NULL DEFAULT '',
  first_seen_at     TEXT NOT NULL DEFAULT (datetime('now')),
  became_active_at  TEXT,
  stalled_notified  INTEGER NOT NULL DEFAULT 0,
  last_seen_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at        TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(user_email, account_id, binding_id)
);

CREATE INDEX IF NOT EXISTS idx_service_binding_state_acct ON service_binding_state(user_email, account_id);

-- When each account's service bindings were last swept (throttles the sweep).
CREATE TABLE IF NOT EXISTS binding_sweep_state (
  user_email  TEXT NOT NULL,
  account_id  TEXT NOT NULL,
  swept_at    TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(user_email, account_id)
);

-- ─── Machine-facing integrations ────────────────────────────────────
-- API keys for the Query API (read-only or admin scope). One key is scoped to a
-- single Cloudflare account; only the SHA-256 hash of the key is stored (plaintext shown once).
CREATE TABLE IF NOT EXISTS api_keys (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  account_id   TEXT NOT NULL,             -- CF account this key is scoped to
  owner_email  TEXT NOT NULL,             -- user_accounts.user_email owning the account (notif routing)
  name         TEXT NOT NULL DEFAULT '',
  key_hash     TEXT NOT NULL,             -- SHA-256(key)
  key_prefix   TEXT NOT NULL DEFAULT '',  -- first chars for display/identification
  scopes       TEXT NOT NULL DEFAULT '["read"]', -- JSON array, future permission scoping
  enabled      INTEGER NOT NULL DEFAULT 1,
  last_used_at TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(key_hash)
);

CREATE INDEX IF NOT EXISTS idx_api_keys_account ON api_keys(account_id);
CREATE INDEX IF NOT EXISTS idx_api_keys_hash ON api_keys(key_hash);

-- Inbound webhook endpoints. Cloudflare sends the configured secret in the
-- `cf-webhook-auth` header; we match by SHA-256 hash to resolve the account.
CREATE TABLE IF NOT EXISTS webhook_endpoints (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  account_id   TEXT NOT NULL,
  owner_email  TEXT NOT NULL,
  name         TEXT NOT NULL DEFAULT '',
  type         TEXT NOT NULL DEFAULT 'notification', -- 'notification' | 'logpush'
  secret_hash  TEXT NOT NULL,             -- SHA-256(cf-webhook-auth secret)
  enabled      INTEGER NOT NULL DEFAULT 1,
  last_seen_at TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(secret_hash)
);

CREATE INDEX IF NOT EXISTS idx_webhook_endpoints_hash ON webhook_endpoints(secret_hash);

-- Audit log of raw inbound webhook payloads (debugging / replay).
CREATE TABLE IF NOT EXISTS webhook_events (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  account_id  TEXT NOT NULL,
  alert_type  TEXT NOT NULL DEFAULT '',
  cidrs       TEXT NOT NULL DEFAULT '[]', -- JSON array parsed from payload
  action      TEXT NOT NULL DEFAULT '',   -- advertise|withdraw|unknown
  raw         TEXT NOT NULL DEFAULT '{}', -- full JSON payload
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_webhook_events_acct ON webhook_events(account_id, created_at);

-- Cloudflare Audit Logs v2 entries ingested via Logpush (HTTP destination →
-- /webhooks/logpush). Replaces synchronous polling of the Audit Logs API on the
-- Activity panel. Deduped by the Cloudflare-assigned audit_log_id.
CREATE TABLE IF NOT EXISTS audit_log_events (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  account_id        TEXT NOT NULL,
  audit_log_id      TEXT NOT NULL,             -- Cloudflare AuditLogID (unique)
  action_type       TEXT NOT NULL DEFAULT '',  -- create|update|delete|...
  action_description TEXT NOT NULL DEFAULT '',
  action_result     TEXT NOT NULL DEFAULT '',
  actor_email       TEXT NOT NULL DEFAULT '',
  actor_type        TEXT NOT NULL DEFAULT '',
  actor_ip          TEXT NOT NULL DEFAULT '',
  actor_context     TEXT NOT NULL DEFAULT '',
  resource_id       TEXT NOT NULL DEFAULT '',
  resource_product  TEXT NOT NULL DEFAULT '',
  resource_type     TEXT NOT NULL DEFAULT '',
  action_time       TEXT NOT NULL DEFAULT '',   -- RFC3339 timestamp of the change
  raw               TEXT NOT NULL DEFAULT '{}', -- full JSON log line
  created_at        TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(audit_log_id)
);

CREATE INDEX IF NOT EXISTS idx_audit_log_events_acct ON audit_log_events(account_id, action_time);
