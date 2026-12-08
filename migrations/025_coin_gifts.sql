-- 角色向用户转账（共鸣币礼物）：待领取 / 已领取
CREATE TABLE IF NOT EXISTS coin_gifts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  character_id TEXT NOT NULL,
  character_name TEXT,
  amount INTEGER NOT NULL,
  trigger TEXT NOT NULL,              -- transfer / ask / buy
  guaranteed INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending', -- pending / claimed
  day TEXT NOT NULL,
  created_at TEXT NOT NULL,
  claimed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_coin_gifts_user_day ON coin_gifts(user_id, day);
CREATE INDEX IF NOT EXISTS idx_coin_gifts_user_char ON coin_gifts(user_id, character_id);
