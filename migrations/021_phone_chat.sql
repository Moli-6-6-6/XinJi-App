-- 手机聊天：会话表区分「对话」与「手机」两种频道
-- 用法：npx wrangler d1 execute xinji-db --remote --file=./migrations/021_phone_chat.sql

ALTER TABLE chats ADD COLUMN channel TEXT NOT NULL DEFAULT 'chat';
CREATE INDEX IF NOT EXISTS idx_chats_user_channel ON chats(user_id, channel, updated_at);
