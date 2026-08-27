-- ===== 迁移 001：积分体系 =====
-- 用于已有数据库升级（全新库直接用 schema.sql）
-- 注意：ALTER TABLE ADD COLUMN 不支持 IF NOT EXISTS，重复执行会报错
-- 若报 "duplicate column name" 说明已加过，忽略即可

-- 用户表加积分、签到
ALTER TABLE users ADD COLUMN credits INTEGER NOT NULL DEFAULT 100;
ALTER TABLE users ADD COLUMN last_checkin TEXT;

-- Key 池加积分领取字段
ALTER TABLE key_pool ADD COLUMN required_credits INTEGER NOT NULL DEFAULT 0;
ALTER TABLE key_pool ADD COLUMN max_claimers INTEGER NOT NULL DEFAULT 5;
ALTER TABLE key_pool ADD COLUMN claimed_count INTEGER NOT NULL DEFAULT 0;

-- Key 领取记录表
CREATE TABLE IF NOT EXISTS key_claims (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  key_id INTEGER NOT NULL,
  cost_credits INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, key_id),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (key_id) REFERENCES key_pool(id)
);
CREATE INDEX IF NOT EXISTS idx_keyclaims_user ON key_claims(user_id);
CREATE INDEX IF NOT EXISTS idx_keyclaims_key ON key_claims(key_id);

-- 管理员审核日志
CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  admin_id INTEGER NOT NULL,
  admin_name TEXT,
  action TEXT NOT NULL,
  target_id INTEGER,
  target_title TEXT,
  detail TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (admin_id) REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_audit_admin ON admin_audit_logs(admin_id);
CREATE INDEX IF NOT EXISTS idx_audit_created ON admin_audit_logs(created_at DESC);
