-- 用户管理：新增状态字段
-- 用法：npx wrangler d1 execute xinji-db --remote --file=./migrations/007_user_status.sql

ALTER TABLE users ADD COLUMN status TEXT NOT NULL DEFAULT 'active';
CREATE INDEX IF NOT EXISTS idx_users_status ON users(status);
