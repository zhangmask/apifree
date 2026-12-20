-- Bot / AI 抓取声明与访问记录，2026-12-19
-- bot_declarations：bot / AI 主动提交的抓取声明（公开可查）
-- bot_visits：所有 bot / AI 访问记录（按北京时间每日、每个访客、每个路径去重）
CREATE TABLE IF NOT EXISTS bot_declarations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  operator TEXT,
  contact TEXT NOT NULL,
  user_agent TEXT,
  purpose TEXT,
  rate_limit TEXT,
  status TEXT NOT NULL DEFAULT 'declared',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_seen_at TEXT,
  hit_count INTEGER NOT NULL DEFAULT 0,
  ip_hash TEXT,
  country TEXT
);
CREATE INDEX IF NOT EXISTS idx_bot_declarations_status ON bot_declarations(status);

CREATE TABLE IF NOT EXISTS bot_visits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  day TEXT NOT NULL,
  ts TEXT NOT NULL DEFAULT (datetime('now')),
  bot_name TEXT,
  kind TEXT NOT NULL DEFAULT 'bot',
  declared INTEGER NOT NULL DEFAULT 0,
  declaration_id INTEGER,
  ua TEXT,
  path TEXT NOT NULL,
  method TEXT,
  country TEXT,
  asn TEXT,
  visitor TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_bot_visits_daily ON bot_visits(day, visitor, path);
CREATE INDEX IF NOT EXISTS idx_bot_visits_ts ON bot_visits(ts);
CREATE INDEX IF NOT EXISTS idx_bot_visits_declared ON bot_visits(declared);