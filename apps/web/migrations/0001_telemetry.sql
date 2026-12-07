-- 0001_telemetry.sql
-- Idempotent D1 SQLite schema for anonymous behavioral psychology telemetry.
-- Zero write amplification on primary keys (no AUTOINCREMENT, WITHOUT ROWID on TEXT PK).
-- Zero IP address, zero User-Agent, zero millisecond wall-clock timestamps.

CREATE TABLE IF NOT EXISTS telemetry_batches (
  id INTEGER PRIMARY KEY,
  utc_date TEXT NOT NULL,
  utc_hour INTEGER NOT NULL CHECK(utc_hour BETWEEN 0 AND 23),
  sid TEXT NOT NULL,
  exp_v TEXT NOT NULL,
  exp_arms_json TEXT NOT NULL,
  ctx_json TEXT NOT NULL,
  event_count INTEGER NOT NULL CHECK(event_count BETWEEN 1 AND 30),
  events_json TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_telemetry_batches_date_sid
  ON telemetry_batches (utc_date, sid);

CREATE TABLE IF NOT EXISTS session_summaries (
  sid TEXT PRIMARY KEY,
  first_utc_date TEXT NOT NULL,
  exp_v TEXT NOT NULL,
  exp_arms_json TEXT NOT NULL,
  vp TEXT NOT NULL,
  is_reset_sid INTEGER NOT NULL DEFAULT 0 CHECK(is_reset_sid IN (0, 1)),
  lab_override INTEGER NOT NULL DEFAULT 0 CHECK(lab_override IN (0, 1)),
  batches_n INTEGER NOT NULL DEFAULT 1,
  events_n INTEGER NOT NULL DEFAULT 0,
  packs_opened INTEGER NOT NULL DEFAULT 0,
  max_active_ms INTEGER NOT NULL DEFAULT 0,
  anomalous_flag INTEGER NOT NULL DEFAULT 0 CHECK(anomalous_flag IN (0, 1))
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS survey_responses (
  id INTEGER PRIMARY KEY,
  utc_date TEXT NOT NULL,
  sid TEXT NOT NULL,
  exp_v TEXT NOT NULL,
  exp_arms_json TEXT NOT NULL,
  lab_override INTEGER NOT NULL DEFAULT 0 CHECK(lab_override IN (0, 1)),
  packs_at_submit INTEGER NOT NULL CHECK(packs_at_submit >= 0),
  prompt_id TEXT NOT NULL,
  score INTEGER NOT NULL CHECK(score BETWEEN 1 AND 5),
  stop_reason_code TEXT
);

CREATE INDEX IF NOT EXISTS idx_survey_responses_date_prompt
  ON survey_responses (utc_date, prompt_id);
