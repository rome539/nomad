-- One guard row per final kill (settle.ts). A death's rewards are written in
-- one batch that inserts its row here first: a batch that already ran fails on
-- the id and is known paid, so a restart that replays the receipt never pays
-- twice. Rows older than any receipt that could still name them are pruned.
CREATE TABLE IF NOT EXISTS settlements (
  id TEXT PRIMARY KEY,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS settlements_at ON settlements(at);
