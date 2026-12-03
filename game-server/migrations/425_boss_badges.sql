-- BOSS BADGES (2026-12-03).
--
-- NIP-58: when a boss falls for good, every wanderer in the fight gets that
-- boss's badge, once (src/badges.ts). This table is who holds which, so a
-- second kill never awards it twice; event_id is the kind 8 award it went out on.
CREATE TABLE IF NOT EXISTS badge_awards (
  pubkey   TEXT NOT NULL,
  badge    TEXT NOT NULL,
  at       INTEGER NOT NULL,
  event_id TEXT,
  PRIMARY KEY (pubkey, badge)
);
