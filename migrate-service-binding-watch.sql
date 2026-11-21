-- Service binding provisioning watch. `service_binding_state` records the last
-- observed provisioning state of every service binding per user + account so the
-- poller can emit `binding_active` (provisioning → active) and a one-time
-- `binding_stalled` (still provisioning after 24h). `binding_sweep_state`
-- throttles how often each account's bindings are swept.
-- Apply once to existing databases; new databases use schema.sql instead.
-- Safe to re-run (CREATE ... IF NOT EXISTS).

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

CREATE TABLE IF NOT EXISTS binding_sweep_state (
  user_email  TEXT NOT NULL,
  account_id  TEXT NOT NULL,
  swept_at    TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(user_email, account_id)
);
