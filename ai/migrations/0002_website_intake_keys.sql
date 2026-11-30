-- Idempotency keys for copies received from the existing website form.
-- Apply only to the dedicated aharavanam-ai-dev database.
CREATE TABLE IF NOT EXISTS website_intake_keys (
  external_id TEXT PRIMARY KEY,
  lead_id TEXT NOT NULL,
  created_at TEXT NOT NULL
);
