-- Bot 抓取门禁：记录是否登录 / 是否被拒，2026-12-19
-- user_id：携带登录态（Cookie rl_session 或 Authorization: Bearer）的 bot 访问会记下账号 id
-- blocked：未登录且不在放行名单里的 bot / AI 请求 → 1（返回 401，请求被拒）
ALTER TABLE bot_visits ADD COLUMN user_id INTEGER;
ALTER TABLE bot_visits ADD COLUMN blocked INTEGER NOT NULL DEFAULT 0;
DROP INDEX IF EXISTS idx_bot_visits_daily;
CREATE UNIQUE INDEX IF NOT EXISTS idx_bot_visits_daily2 ON bot_visits(day, visitor, path, blocked);