-- ===== 002: 类目体系重构 + 管理员分级 + 清理临时数据 =====

-- 活动表：新类目体系（主类 + 子类）
ALTER TABLE activities ADD COLUMN main_cat TEXT;   -- 'events' | 'products' | 'api'
ALTER TABLE activities ADD COLUMN sub_cat TEXT;    -- 见 TAXONOMY

-- 用户表：管理员分级（0=普通用户 1=管理员 2=超级管理员）
ALTER TABLE users ADD COLUMN admin_level INTEGER NOT NULL DEFAULT 0;
-- 已有管理员升级为超级管理员（站长）
UPDATE users SET admin_level = 2 WHERE is_admin = 1;

-- 清空临时测试数据（保留用户/积分/Key 池）
DELETE FROM activities;
DELETE FROM upvotes;
