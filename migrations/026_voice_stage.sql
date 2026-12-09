-- 角色声音档案（自动生成，可在后台修改）
ALTER TABLE characters ADD COLUMN voice TEXT;

-- 会话关系阶段与亲密次数（用于动态调整角色说话尺度）
ALTER TABLE chats ADD COLUMN stage INTEGER NOT NULL DEFAULT 0;
ALTER TABLE chats ADD COLUMN intimacy_count INTEGER NOT NULL DEFAULT 0;
