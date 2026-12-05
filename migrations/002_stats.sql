-- 已经建过库的情况下，用这个补字段（新库直接用 schema.sql 即可）
-- 用法：npx wrangler d1 execute xinji-db --remote --file=./migrations/002_stats.sql

ALTER TABLE users ADD COLUMN last_seen_at INTEGER NOT NULL DEFAULT 0;

ALTER TABLE usage_daily ADD COLUMN basic_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE usage_daily ADD COLUMN super_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE usage_daily ADD COLUMN coins INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS user_daily (
  user_id TEXT NOT NULL,
  day TEXT NOT NULL,
  PRIMARY KEY (user_id, day)
);

CREATE INDEX IF NOT EXISTS idx_users_seen ON users(last_seen_at);
CREATE INDEX IF NOT EXISTS idx_user_daily_day ON user_daily(day);
CREATE INDEX IF NOT EXISTS idx_usage_day ON usage_daily(day);
