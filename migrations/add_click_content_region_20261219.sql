-- 点击统计补「内容 id + IP 地区」：每个内容被点了多少次、来自哪些地区（2026-12-19）
-- 只存 Cloudflare 提供的国家/省/城市与匿名 visitor，不存原始 IP。
ALTER TABLE analytics_clicks ADD COLUMN region TEXT;
ALTER TABLE analytics_clicks ADD COLUMN city TEXT;
ALTER TABLE analytics_clicks ADD COLUMN colo TEXT;
ALTER TABLE analytics_clicks ADD COLUMN is_bot INTEGER NOT NULL DEFAULT 0;
ALTER TABLE analytics_clicks ADD COLUMN content_id INTEGER;
CREATE INDEX IF NOT EXISTS idx_analytics_clicks_content ON analytics_clicks(content_id);

-- 回填历史点击：详情页内的点击（path = /content/<id>）补上 content_id
UPDATE analytics_clicks
SET content_id = CAST(substr(path, 10) AS INTEGER)
WHERE content_id IS NULL AND path LIKE '/content/%' AND CAST(substr(path, 10) AS INTEGER) > 0;