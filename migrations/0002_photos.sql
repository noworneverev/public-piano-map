-- Add direct photo upload storage (compressed WebP/JPEG served with immutable edge caching)
-- Runs 100% on free Cloudflare D1 (no R2 credit card required).

CREATE TABLE IF NOT EXISTS piano_photos (
  id TEXT PRIMARY KEY,
  piano_id TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  data BLOB NOT NULL,
  caption TEXT,
  uploader_name TEXT NOT NULL DEFAULT 'Anonymous',
  uploader_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_photos_piano_created ON piano_photos(piano_id, created_at DESC);
