-- 用户对话里指定的称呼（例如「叫我老婆」），优先于关系阶段
ALTER TABLE chats ADD COLUMN call_override TEXT;
