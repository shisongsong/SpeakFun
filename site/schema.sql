CREATE TABLE IF NOT EXISTS daily_stats (
  day TEXT NOT NULL,
  metric TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, metric)
);

CREATE TABLE IF NOT EXISTS installs (
  install_id TEXT PRIMARY KEY,
  first_seen TEXT NOT NULL,
  day TEXT NOT NULL,
  version TEXT,
  build TEXT,
  platform TEXT,
  os_version TEXT
);

CREATE INDEX IF NOT EXISTS idx_installs_day ON installs(day);
