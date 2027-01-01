CREATE TABLE IF NOT EXISTS clips (
  id TEXT PRIMARY KEY,
  seed TEXT NOT NULL UNIQUE,
  content_hash TEXT NOT NULL,
  text TEXT NOT NULL,
  style TEXT NOT NULL,
  accent TEXT NOT NULL,
  speed REAL NOT NULL,
  weight INTEGER NOT NULL,
  bg TEXT NOT NULL,
  duration REAL NOT NULL,
  created_at TEXT NOT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  downloads INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_clips_seed ON clips(seed);
CREATE INDEX IF NOT EXISTS idx_clips_created ON clips(created_at DESC);
CREATE TABLE IF NOT EXISTS counters (
  key TEXT PRIMARY KEY,
  value INTEGER NOT NULL DEFAULT 0
);
INSERT OR IGNORE INTO counters (key, value) VALUES ('generations', 0);
INSERT OR IGNORE INTO counters (key, value) VALUES ('views', 0);
INSERT OR IGNORE INTO counters (key, value) VALUES ('downloads', 0);
