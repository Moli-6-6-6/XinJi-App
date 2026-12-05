-- 资产流水：充值、对话消费、管理员调整
-- 用法：npx wrangler d1 execute xinji-db --remote --file=./migrations/008_coin_logs.sql

CREATE TABLE IF NOT EXISTS coin_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  delta INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  kind TEXT NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_coin_logs_user ON coin_logs(user_id, created_at);
