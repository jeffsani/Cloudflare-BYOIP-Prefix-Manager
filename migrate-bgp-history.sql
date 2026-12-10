-- BGP historical tracker. `prefix_bgp_history` stores Radar realtime snapshots
-- captured by the poller (write-on-change plus an hourly heartbeat) so the
-- Looking Glass History tab can chart visibility/transit over time and the
-- propagation alerts have a baseline. `prop_alert_state` holds the debounce and
-- edge-trigger state for the propagation_* alerts; `last_withdraw_intent_at`
-- records when the tool or control plane withdrew the prefix (stale-route check).
-- Apply once to existing databases; new databases use schema.sql instead.
-- The CREATE statements are safe to re-run; the ALTERs error with
-- "duplicate column" if already applied. The Worker also self-heals this schema
-- lazily (see ensureBgpHistorySchema in src/bgp-history.ts).

CREATE TABLE IF NOT EXISTS prefix_bgp_history (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  account_id            TEXT NOT NULL,
  cidr                  TEXT NOT NULL,
  observed_at           TEXT NOT NULL DEFAULT (datetime('now')),
  announced             INTEGER NOT NULL DEFAULT 0,
  origin_asn            INTEGER,
  visibility            REAL NOT NULL DEFAULT 0,
  visible_peers         INTEGER NOT NULL DEFAULT 0,
  total_peers           INTEGER NOT NULL DEFAULT 0,
  route_count           INTEGER NOT NULL DEFAULT 0,
  collectors_seeing     INTEGER NOT NULL DEFAULT 0,
  transit_counts        TEXT NOT NULL DEFAULT '{}',
  dominant_transit_asn  INTEGER,
  dominant_share        REAL NOT NULL DEFAULT 0,
  kind                  TEXT NOT NULL DEFAULT 'change'
);

CREATE INDEX IF NOT EXISTS idx_prefix_bgp_history_acct_cidr ON prefix_bgp_history(account_id, cidr, observed_at);

ALTER TABLE prefix_radar_state ADD COLUMN prop_alert_state TEXT NOT NULL DEFAULT '{}';
ALTER TABLE prefix_radar_state ADD COLUMN last_withdraw_intent_at TEXT;
