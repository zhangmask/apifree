-- 清理历史残留：旧测试通知、采集器日志、自增序列
DELETE FROM notifications WHERE id = 7;
DELETE FROM agent_logs;
UPDATE sqlite_sequence SET seq = 0 WHERE name IN ('notifications', 'agent_logs', 'admin_audit_logs');
