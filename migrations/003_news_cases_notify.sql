-- ===== 003: AI资讯/AI案例类目 + 结构化投稿 + 站内通知 =====

-- 投稿正文（Markdown）与结构化附加数据（时间线/标签/奖金等，JSON）
ALTER TABLE activities ADD COLUMN content_md TEXT;
ALTER TABLE activities ADD COLUMN extra_data TEXT;
-- 是否为大模型 API（API 福利类专用）
ALTER TABLE activities ADD COLUMN is_llm_api INTEGER NOT NULL DEFAULT 0;
-- 官方标签（逗号分隔，可检索）；自定义标签存 extra_data 不可检索
ALTER TABLE activities ADD COLUMN tags TEXT;

-- 站内通知表
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  type TEXT NOT NULL DEFAULT 'review',        -- review=审核结果
  title TEXT NOT NULL,
  body TEXT,
  link TEXT,
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read, created_at DESC);
