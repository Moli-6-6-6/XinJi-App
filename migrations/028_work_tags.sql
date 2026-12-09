-- 角色作品标签（逗号分隔）
ALTER TABLE characters ADD COLUMN work_tags TEXT NOT NULL DEFAULT '';
