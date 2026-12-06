-- 福利中心：签到 / 抽奖
-- 用法：npx wrangler d1 execute xinji-db --remote --file=./migrations/019_welfare.sql

-- 1. 动态配置表（后台可直接改 config_value 调概率）
CREATE TABLE IF NOT EXISTS system_configs (
  config_key TEXT PRIMARY KEY,
  config_value TEXT NOT NULL
);
-- 抽奖概率（总和必须是 100）
INSERT OR REPLACE INTO system_configs (config_key, config_value)
VALUES ('lottery_rates', '{"6":28, "10":26, "20":14, "35":10, "40":6, "50":6, "100":5, "150":5}');

-- 2. 签到记录表
CREATE TABLE IF NOT EXISTS check_ins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  check_in_date DATE NOT NULL,
  reward_coins INTEGER NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, check_in_date)
);
CREATE INDEX IF NOT EXISTS idx_check_ins_user ON check_ins(user_id, check_in_date);

-- 3. 用户资产及状态表
CREATE TABLE IF NOT EXISTS user_stats (
  user_id TEXT PRIMARY KEY,
  continuous_days INTEGER DEFAULT 0,
  last_check_in_date DATE,
  welfare_coins INTEGER DEFAULT 0,
  coins_expire_at DATE,
  lottery_chances INTEGER DEFAULT 0,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. 抽奖记录表
CREATE TABLE IF NOT EXISTS lottery_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  prize_coins INTEGER NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_lottery_records_user ON lottery_records(user_id, id);
