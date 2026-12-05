-- 官方通知：把「置顶」从类型改成独立开关，类型改为 公告 / 通知 / 活动
-- 用法：npx wrangler d1 execute xinji-db --remote --file=./migrations/015_notice_pin.sql

ALTER TABLE notifications ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0;

-- 原来 kind='pinned' 的（内置用户须知）改成公告，并标记置顶
UPDATE notifications SET kind = 'announcement', pinned = 1 WHERE kind = 'pinned';
