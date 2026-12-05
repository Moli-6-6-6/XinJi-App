-- 新增赞赏记录表（现金 / 共鸣币赞赏）
-- 用法：npx wrangler d1 execute xinji-db --remote --file=./migrations/018_tips.sql

CREATE TABLE IF NOT EXISTS tips (
  id TEXT PRIMARY KEY,
  character_id TEXT,
  character_name TEXT,
  user_id TEXT,
  type TEXT NOT NULL CHECK (type IN ('cash', 'coin')),
  amount REAL NOT NULL DEFAULT 0,
  create_time TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tips_time ON tips(create_time);
