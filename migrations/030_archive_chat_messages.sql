-- 历史归档兼容列；当前压缩复用它记录带租约的临时认领，摘要成功后按完整轮次原子删除本批消息。
-- 已执行过本迁移的部署无需重复执行，也无需新增字段。
-- 用法：npx wrangler d1 execute xinji-db --remote --file=./migrations/030_archive_chat_messages.sql
ALTER TABLE chat_messages ADD COLUMN archived_at TEXT;
