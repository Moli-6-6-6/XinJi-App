-- 资料字段 + 浏览计数 + 密码重置支持
-- 用法：npx wrangler d1 execute xinji-db --remote --file=./migrations/010_profile.sql

ALTER TABLE users ADD COLUMN avatar_url TEXT;
ALTER TABLE users ADD COLUMN signature TEXT;

CREATE TABLE IF NOT EXISTS character_view_daily (
  user_id TEXT NOT NULL,
  character_id TEXT NOT NULL,
  day TEXT NOT NULL,
  PRIMARY KEY (user_id, character_id, day)
);
