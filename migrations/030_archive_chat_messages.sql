-- 记忆压缩改为「归档」而不是删除：旧消息仍然保留给用户查看，只是不再发给模型
-- 用法：npx wrangler d1 execute xinji-db --remote --file=./migrations/030_archive_chat_messages.sql
ALTER TABLE chat_messages ADD COLUMN archived_at TEXT;
