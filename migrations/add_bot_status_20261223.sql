-- Bot 访问记录补充 HTTP 状态码（2026-12-23）
-- status：这次请求最终返回的状态码（200 / 302 / 401 / 404 / 429 …）；迁移前的历史记录为 NULL
ALTER TABLE bot_visits ADD COLUMN status INTEGER;