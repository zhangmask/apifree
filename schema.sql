-- ===== D1 数据库 Schema =====

-- 活动表
CREATE TABLE IF NOT EXISTS activities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  -- 来源
  source TEXT NOT NULL CHECK(source IN ('x', 'xiaohongshu', 'community', 'official', 'ugc')),
  source_url TEXT NOT NULL,              -- 官方来源链接
  initial_source_url TEXT,               -- 信息初始来源（小红书/知乎/36氪等线索链接，可为空）
  -- 平台信息
  platform TEXT NOT NULL,
  category TEXT NOT NULL,
  -- 类目体系：五大主类 + 子类
  main_cat TEXT,                -- 'events' | 'products' | 'api' | 'news' | 'cases'
  sub_cat TEXT,                 -- events: hackathon/contest/algorithm/aigc/other; products: hot/featured; api: long/short; news: release/industry; cases: practice/tutorial
  -- 结构化投稿内容
  content_md TEXT,              -- 正文 Markdown
  cover_image TEXT,             -- 封面图 URL（首图或用户指定）
  extra_data TEXT,              -- 结构化 JSON（赛事时间线/奖金/主办方、API 参数等）
  is_llm_api INTEGER NOT NULL DEFAULT 0,  -- 是否大模型 API
  tags TEXT,                    -- 官方标签（逗号分隔，可检索）
  source_tier TEXT,
  channel_type TEXT,
  value_level TEXT,
  deadline TEXT,
  quota_amount TEXT,
  need_card INTEGER,
  valid_until TEXT,
  tier_code TEXT,
  quality_grade TEXT,
  verified_at TEXT,
  import_batch TEXT,
  collect_group TEXT,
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
  admin_level INTEGER NOT NULL DEFAULT 0,  -- 0=用户 1=管理员 2=超级管理员（仅超管可任免管理员）
  -- 统计
  follower_count INTEGER NOT NULL DEFAULT 0,
  submission_count INTEGER NOT NULL DEFAULT 0,
  -- 积分（用于领取 Key 互享池）
  credits INTEGER NOT NULL DEFAULT 100,   -- 新用户注册送 100
  last_checkin TEXT,                       -- 上次签到日期 YYYY-MM-DD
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
CREATE INDEX IF NOT EXISTS idx_activities_main_cat ON activities(main_cat);
CREATE INDEX IF NOT EXISTS idx_activities_sub_cat ON activities(sub_cat);
CREATE INDEX IF NOT EXISTS idx_activities_is_time_limited ON activities(is_time_limited);
CREATE INDEX IF NOT EXISTS idx_activities_upvotes ON activities(upvotes DESC);
CREATE INDEX IF NOT EXISTS idx_upvotes_user ON upvotes(user_id);
CREATE INDEX IF NOT EXISTS idx_upvotes_activity ON upvotes(activity_id);

-- ===== API Key 互享池 =====
CREATE TABLE IF NOT EXISTS key_pool (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  provider TEXT NOT NULL,           -- "openai" | "claude"
  base_url TEXT NOT NULL,           -- 如 https://api.openai.com
  api_key TEXT NOT NULL,            -- AES-GCM 密文，版本、随机 IV 和认证标签随密文保存
  model TEXT NOT NULL,              -- 如 gpt-4o / claude-3-haiku
  description TEXT,                 -- 简要概述
  owner_id INTEGER NOT NULL,
  owner_name TEXT,                  -- 冗余：用户名
  days INTEGER NOT NULL DEFAULT 7,  -- 存留天数 1-7
  expires_at TEXT NOT NULL,         -- 过期时间
  status TEXT NOT NULL DEFAULT 'active',  -- active | expired | disabled
  test_status TEXT NOT NULL DEFAULT 'untested', -- pass | fail | untested
  test_message TEXT,
  usage_count INTEGER NOT NULL DEFAULT 0,
  -- 积分领取机制
  required_credits INTEGER NOT NULL DEFAULT 0,   -- 领取所需积分（分享者自定）
  max_claimers INTEGER NOT NULL DEFAULT 5,       -- 最多领取人数（上限 5）
  claimed_count INTEGER NOT NULL DEFAULT 0,      -- 已领取人数
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (owner_id) REFERENCES users(id)
);

-- Key 领取记录
CREATE TABLE IF NOT EXISTS key_claims (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  key_id INTEGER NOT NULL,
  cost_credits INTEGER NOT NULL,          -- 领取时消耗的积分数（快照）
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, key_id),                -- 同一用户同一 key 只能领一次
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (key_id) REFERENCES key_pool(id)
);

CREATE INDEX IF NOT EXISTS idx_keypool_status ON key_pool(status);
CREATE INDEX IF NOT EXISTS idx_keypool_expires ON key_pool(expires_at);
CREATE INDEX IF NOT EXISTS idx_keypool_owner ON key_pool(owner_id);
CREATE INDEX IF NOT EXISTS idx_keyclaims_user ON key_claims(user_id);
CREATE INDEX IF NOT EXISTS idx_keyclaims_key ON key_claims(key_id);

-- ===== 管理员审核日志 =====
-- 记录所有管理员动作：审核投稿、直接添加内容
CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  admin_id INTEGER NOT NULL,
  admin_name TEXT,
  action TEXT NOT NULL,           -- 'approve' | 'reject' | 'add_long' | 'add_short'
  target_id INTEGER,              -- 对应 activities.id
  target_title TEXT,              -- 冗余：标题快照
  detail TEXT,                    -- JSON: { duration, category, source, ... }
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (admin_id) REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_audit_admin ON admin_audit_logs(admin_id);
CREATE INDEX IF NOT EXISTS idx_audit_created ON admin_audit_logs(created_at DESC);

-- ===== 站内通知 =====
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  type TEXT NOT NULL DEFAULT 'review',        -- review=审核结果
  title TEXT NOT NULL,
  body TEXT,
  link TEXT,
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read, created_at DESC);

-- ===== 前端点击统计 =====
-- 「Token 交换」「开发者接入」这类还没开放的入口：只记谁在哪儿点了，不存任何内容。
-- 登录用户记 user_id / 冗余的账号信息，游客只记页面 + UA。
CREATE TABLE IF NOT EXISTS click_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  target TEXT NOT NULL,              -- 'exchange' | 'developer'
  user_id INTEGER,                   -- 已登录才有
  user_name TEXT,                    -- 冗余：用户名
  user_email TEXT,                   -- 冗余：邮箱
  page TEXT,                         -- 从哪个页面点的
  locale TEXT,
  user_agent TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_click_target ON click_events(target, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_activities_collect_group ON activities(collect_group);

CREATE TABLE IF NOT EXISTS collect_groups (
  group_key TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  platform TEXT NOT NULL,
  channel TEXT,
  main_cat TEXT NOT NULL DEFAULT 'events',
  sub_cat TEXT,
  cadence TEXT NOT NULL DEFAULT 'weekly',
  tier TEXT,
  enabled INTEGER NOT NULL DEFAULT 1,
  targets_json TEXT NOT NULL DEFAULT '[]',
  note TEXT,
  last_checked_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Security
CREATE TABLE IF NOT EXISTS auth_sessions (
  digest TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  admin_level INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_auth_expiry ON auth_sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_auth_user ON auth_sessions(user_id);

CREATE TABLE IF NOT EXISTS security_counts (
  bucket INTEGER NOT NULL,
  event TEXT NOT NULL,
  subject TEXT NOT NULL,
  hits INTEGER NOT NULL,
  PRIMARY KEY(bucket,event,subject)
) WITHOUT ROWID;

-- Security events
CREATE TABLE IF NOT EXISTS security_events (
  bucket INTEGER NOT NULL,
  source TEXT NOT NULL,
  reason TEXT NOT NULL,
  action TEXT NOT NULL,
  country TEXT NOT NULL,
  risk INTEGER NOT NULL,
  last_seen INTEGER NOT NULL,
  hits INTEGER NOT NULL,
  peak INTEGER NOT NULL,
  until_ms INTEGER NOT NULL,
  PRIMARY KEY (bucket, source, reason, action)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS idx_security_restrictions ON security_events(source, until_ms) WHERE action='ban';
CREATE INDEX IF NOT EXISTS idx_security_counts_source ON security_counts(subject, bucket);

-- Resource controls
CREATE TABLE IF NOT EXISTS quota_usage (
  id INTEGER PRIMARY KEY CHECK(id=1),
  observed INTEGER NOT NULL,
  requests INTEGER NOT NULL,
  reads INTEGER NOT NULL,
  writes INTEGER NOT NULL,
  site_requests INTEGER NOT NULL,
  site_reads INTEGER NOT NULL,
  site_writes INTEGER NOT NULL,
  storage INTEGER NOT NULL,
  site_storage INTEGER NOT NULL
);

-- One bounded record per anonymous source/minute, including distinct detail IDs.
CREATE TABLE IF NOT EXISTS browse_windows (
  bucket INTEGER NOT NULL,
  source TEXT NOT NULL,
  hits INTEGER NOT NULL,
  details TEXT NOT NULL,
  total INTEGER NOT NULL,
  PRIMARY KEY(bucket,source)
) WITHOUT ROWID;
