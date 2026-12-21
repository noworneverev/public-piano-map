-- Users (synced lazily from verified Firebase Google Auth tokens) & Piano Check-ins (Passport)

CREATE TABLE IF NOT EXISTS users (
  uid TEXT PRIMARY KEY,
  email TEXT,
  display_name TEXT NOT NULL,
  photo_url TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS piano_checkins (
  id TEXT PRIMARY KEY,
  piano_id TEXT NOT NULL,
  user_uid TEXT,
  actor_hash TEXT NOT NULL,
  display_name TEXT NOT NULL DEFAULT 'Anonymous',
  user_photo_url TEXT,
  piece_played TEXT,
  note TEXT,
  played_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_checkins_user ON piano_checkins(user_uid, played_at DESC);
CREATE INDEX IF NOT EXISTS idx_checkins_piano ON piano_checkins(piano_id, played_at DESC);
