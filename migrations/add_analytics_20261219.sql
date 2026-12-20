-- 第一方访问统计（PV / 点击），2026-12-19
-- 页面浏览：analytics_pv；点击：analytics_clicks
-- 只记匿名访问标识（浏览器本地随机 visitor + 国家/地区）、页面路径与点击目标；不存 IP。
CREATE TABLE IF NOT EXISTS analytics_pv (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts TEXT NOT NULL DEFAULT (datetime('now')),
  path TEXT NOT NULL,
  referer TEXT,
  country TEXT,
  region TEXT,
  city TEXT,
  colo TEXT,
  locale TEXT,
  visitor TEXT NOT NULL,
  user_id INTEGER,
  is_bot INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_analytics_pv_ts ON analytics_pv(ts);
CREATE INDEX IF NOT EXISTS idx_analytics_pv_visitor ON analytics_pv(visitor);
CREATE INDEX IF NOT EXISTS idx_analytics_pv_path ON analytics_pv(path);

CREATE TABLE IF NOT EXISTS analytics_clicks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts TEXT NOT NULL DEFAULT (datetime('now')),
  path TEXT NOT NULL,
  target TEXT NOT NULL,
  href TEXT,
  label TEXT,
  country TEXT,
  locale TEXT,
  visitor TEXT NOT NULL,
  user_id INTEGER
);
CREATE INDEX IF NOT EXISTS idx_analytics_clicks_ts ON analytics_clicks(ts);
CREATE INDEX IF NOT EXISTS idx_analytics_clicks_target ON analytics_clicks(target);