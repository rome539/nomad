-- One bounded receipt per zone. A floor delivery stays here until the
-- world has saved its matching token with the items and can advance it.
CREATE TABLE IF NOT EXISTS gate_transfers (
  zone TEXT PRIMARY KEY,
  token TEXT NOT NULL,
  delivery TEXT
);
