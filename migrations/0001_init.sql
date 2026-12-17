-- Public Piano Map — Cloudflare D1 (SQLite) Schema
-- Optimized for minimal row scans and full Wikipedia-style revision history.

CREATE TABLE IF NOT EXISTS pianos (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  name_en TEXT,
  aliases_json TEXT NOT NULL DEFAULT '[]',
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  country_code TEXT NOT NULL DEFAULT 'ZZ',
  country TEXT NOT NULL,
  city TEXT NOT NULL,
  district TEXT,
  address TEXT NOT NULL DEFAULT '',
  micro_location TEXT NOT NULL DEFAULT '',
  timezone TEXT NOT NULL DEFAULT 'UTC',
  piano_type TEXT NOT NULL DEFAULT 'upright',
  brand TEXT,
  model TEXT,
  finish TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  condition_rating INTEGER,
  condition_notes TEXT,
  issue_tags_json TEXT NOT NULL DEFAULT '[]',
  is_indoor INTEGER NOT NULL DEFAULT 1,
  access_type TEXT NOT NULL DEFAULT 'free',
  rules_json TEXT NOT NULL DEFAULT '{}',
  hours_json TEXT NOT NULL DEFAULT '{}',
  photo_url TEXT,
  source_url TEXT,
  verified_count INTEGER NOT NULL DEFAULT 0,
  last_verified_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1
);

CREATE INDEX IF NOT EXISTS idx_pianos_slug ON pianos(slug);
CREATE INDEX IF NOT EXISTS idx_pianos_updated_at ON pianos(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_pianos_status ON pianos(status);
CREATE INDEX IF NOT EXISTS idx_pianos_country ON pianos(country_code);
CREATE INDEX IF NOT EXISTS idx_pianos_coords ON pianos(lat, lng);

CREATE TABLE IF NOT EXISTS piano_revisions (
  id TEXT PRIMARY KEY,
  piano_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  action TEXT NOT NULL,
  editor_name TEXT NOT NULL DEFAULT 'Anonymous Pianist',
  editor_hash TEXT NOT NULL,
  summary TEXT,
  changed_fields_json TEXT NOT NULL DEFAULT '[]',
  before_data_json TEXT,
  after_data_json TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (piano_id) REFERENCES pianos(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_revisions_piano_ver ON piano_revisions(piano_id, version DESC);
CREATE INDEX IF NOT EXISTS idx_revisions_created ON piano_revisions(created_at DESC);

CREATE TABLE IF NOT EXISTS rate_limits (
  actor_key TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS meta_state (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

INSERT OR IGNORE INTO meta_state (key, value, updated_at)
VALUES ('dataset_version', '1', datetime('now'));
