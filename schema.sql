-- ===== D1 数据库 Schema =====

-- 活动表
CREATE TABLE IF NOT EXISTS activities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  -- 来源
  source TEXT NOT NULL CHECK(source IN ('x', 'xiaohongshu', 'community', 'official', 'ugc')),
  source_url TEXT NOT NULL,
  -- 平台信息
  platform TEXT NOT NULL,
  category TEXT NOT NULL,
  -- 福利内容
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  benefit_type TEXT NOT NULL,
  benefit_amount TEXT,
  -- 时效
  is_time_limited INTEGER NOT NULL DEFAULT 0,
  start_date TEXT,
  end_date TEXT,
  -- AI 评估
  confidence REAL NOT NULL DEFAULT 0,
  ai_summary TEXT,
  -- 状态
  status TEXT NOT NULL DEFAULT 'pending_review' CHECK(status IN ('pending_review', 'approved', 'rejected', 'expired')),
  -- UGC
  submitted_by INTEGER,
  upvotes INTEGER NOT NULL DEFAULT 0,
  -- 时间
  collected_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  -- 索引
  FOREIGN KEY (submitted_by) REFERENCES users(id)
);

-- 用户表
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE,
  username TEXT UNIQUE,
  password_hash TEXT,     -- PBKDF2 哈希
  avatar_url TEXT,
  -- 用户画像
  role TEXT,              -- "developer", "designer", "student", ...
  interests TEXT,         -- JSON: ["llm", "image", "video"]
  -- VIP
  is_vip INTEGER NOT NULL DEFAULT 0,
  vip_expires_at TEXT,
  -- 管理员
  is_admin INTEGER NOT NULL DEFAULT 0,
  -- 统计
  follower_count INTEGER NOT NULL DEFAULT 0,
  submission_count INTEGER NOT NULL DEFAULT 0,
  -- 时间
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 点赞表
CREATE TABLE IF NOT EXISTS upvotes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  activity_id INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, activity_id),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (activity_id) REFERENCES activities(id)
);

-- Agent 采集日志
CREATE TABLE IF NOT EXISTS agent_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  task_type TEXT NOT NULL,
  target_platform TEXT NOT NULL,
  target_url TEXT,
  status TEXT NOT NULL,
  result_summary TEXT,
  error_message TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 索引
CREATE INDEX IF NOT EXISTS idx_activities_status ON activities(status);
CREATE INDEX IF NOT EXISTS idx_activities_source ON activities(source);
CREATE INDEX IF NOT EXISTS idx_activities_category ON activities(category);
CREATE INDEX IF NOT EXISTS idx_activities_is_time_limited ON activities(is_time_limited);
CREATE INDEX IF NOT EXISTS idx_activities_upvotes ON activities(upvotes DESC);
CREATE INDEX IF NOT EXISTS idx_upvotes_user ON upvotes(user_id);
CREATE INDEX IF NOT EXISTS idx_upvotes_activity ON upvotes(activity_id);
