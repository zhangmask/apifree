-- 访问统计加强（2026-12-23）：设备/浏览器/浏览类型 + 页面停留与滚动深度
-- device：mobile / tablet / desktop / other；os、browser：服务端从 User-Agent 解析的粗分类（不落原始 UA）
-- view_type：load = 真实打开页面；filter = 列表页内筛选重渲染（做会话/留存口径时区分）
ALTER TABLE analytics_pv ADD COLUMN device TEXT;
ALTER TABLE analytics_pv ADD COLUMN os TEXT;
ALTER TABLE analytics_pv ADD COLUMN browser TEXT;
ALTER TABLE analytics_pv ADD COLUMN view_type TEXT;

-- 页面停留段：页面隐藏 / 离开时由前端回传一条（停留毫秒 + 最大滚动百分比），不存 IP
CREATE TABLE IF NOT EXISTS analytics_engagement (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts TEXT NOT NULL DEFAULT (datetime('now')),
  path TEXT NOT NULL,
  dwell_ms INTEGER NOT NULL DEFAULT 0,
  scroll INTEGER NOT NULL DEFAULT 0,
  visitor TEXT NOT NULL,
  user_id INTEGER,
  locale TEXT,
  country TEXT,
  region TEXT,
  city TEXT,
  device TEXT,
  os TEXT,
  browser TEXT,
  is_bot INTEGER NOT NULL DEFAULT 0,
  content_id INTEGER
);
CREATE INDEX IF NOT EXISTS idx_analytics_engagement_ts ON analytics_engagement(ts);
CREATE INDEX IF NOT EXISTS idx_analytics_engagement_content ON analytics_engagement(content_id);