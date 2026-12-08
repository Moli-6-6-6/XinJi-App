-- 手机模式链接分享：每日限额与去重
CREATE TABLE IF NOT EXISTS link_shares (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  day TEXT NOT NULL,
  url TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_link_shares_user_day ON link_shares(user_id, day);
