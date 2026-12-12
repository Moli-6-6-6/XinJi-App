-- 用户反馈与管理员处理
-- 用法：npx wrangler d1 execute xinji-db --remote --file=./migrations/030_feedbacks.sql

CREATE TABLE IF NOT EXISTS feedbacks (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  feedback_type TEXT NOT NULL DEFAULT 'other',
  content TEXT NOT NULL,
  contact TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  reply TEXT,
  replied_by TEXT,
  created_at TEXT NOT NULL,
  replied_at TEXT,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_feedbacks_user ON feedbacks(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_feedbacks_status ON feedbacks(status, created_at);
