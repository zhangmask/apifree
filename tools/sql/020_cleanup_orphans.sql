-- 清理指向已删除条目的孤儿记录
DELETE FROM admin_audit_logs
 WHERE target_id IS NOT NULL
   AND target_id NOT IN (SELECT id FROM activities);

DELETE FROM notifications
 WHERE link LIKE '/content/%'
   AND CAST(REPLACE(link, '/content/', '') AS INTEGER)
       NOT IN (SELECT id FROM activities);
