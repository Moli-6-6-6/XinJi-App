-- 手机聊天需要同一用户+同一角色存在两条会话（对话 / 手机），
-- 旧的唯一索引只按 (user_id, character_id) 约束，会把手机会话挡住
DROP INDEX IF EXISTS idx_chats_user_char;
CREATE UNIQUE INDEX IF NOT EXISTS idx_chats_user_char_channel ON chats(user_id, character_id, channel);
