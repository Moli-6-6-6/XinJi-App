-- 节日专属转账：聊天消息的过期时间（仅节日转账消息有值，存 ISO 字符串）
-- 用法：npx wrangler d1 execute xinji-db --remote --file=./migrations/029_holiday_transfer.sql
ALTER TABLE chat_messages ADD COLUMN expires_at TEXT;
