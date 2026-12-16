-- 心迹共鸣：Cloudflare D1 建表脚本
-- 用法：npx wrangler d1 execute xinji-db --remote --file=./schema.sql

-- 用户
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  short_id TEXT UNIQUE NOT NULL,
  nickname TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',
  coins INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  last_seen_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_users_seen ON users(last_seen_at);

-- 邀请码（只有管理员在后台生成的才有效）
CREATE TABLE IF NOT EXISTS invite_codes (
  code TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'unused',
  created_at TEXT NOT NULL,
  used_by TEXT,
  used_at TEXT
);

-- 登录会话
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

-- 每人每天是否活跃（用于算日活 / 周活）
CREATE TABLE IF NOT EXISTS user_daily (
  user_id TEXT NOT NULL,
  day TEXT NOT NULL,
  PRIMARY KEY (user_id, day)
);
CREATE INDEX IF NOT EXISTS idx_user_daily_day ON user_daily(day);

-- 每日对话用量（用于额度限制与成本统计）
CREATE TABLE IF NOT EXISTS usage_daily (
  user_id TEXT NOT NULL,
  day TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  basic_count INTEGER NOT NULL DEFAULT 0,
  super_count INTEGER NOT NULL DEFAULT 0,
  coins INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day)
);
CREATE INDEX IF NOT EXISTS idx_usage_day ON usage_daily(day);

-- 角色
CREATE TABLE IF NOT EXISTS characters (
  id TEXT PRIMARY KEY,
  author_id TEXT NOT NULL,
  author_name TEXT,
  name TEXT NOT NULL,
  title TEXT,
  summary TEXT,
  personality TEXT,
  appearance TEXT,
  background TEXT,
  opening TEXT,
  tags TEXT,
  portrait_url TEXT,
  image_url TEXT,
  gradient_from TEXT,
  gradient_to TEXT,
  visibility TEXT NOT NULL DEFAULT 'public',
  status TEXT NOT NULL DEFAULT 'active',
  views INTEGER NOT NULL DEFAULT 0,
  likes INTEGER NOT NULL DEFAULT 0,
  followers_count INTEGER NOT NULL DEFAULT 0,
  show_summary INTEGER NOT NULL DEFAULT 1,
  show_personality INTEGER NOT NULL DEFAULT 1,
  show_appearance INTEGER NOT NULL DEFAULT 1,
  show_background INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_characters_author ON characters(author_id);
CREATE INDEX IF NOT EXISTS idx_characters_visible ON characters(visibility, status);

-- 官方动态
CREATE TABLE IF NOT EXISTS feed_posts (
  id TEXT PRIMARY KEY,
  author_id TEXT NOT NULL,
  author_name TEXT,
  content TEXT NOT NULL,
  images TEXT,
  pinned INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_feed_posts_time ON feed_posts(created_at);
CREATE INDEX IF NOT EXISTS idx_feed_posts_pinned ON feed_posts(pinned, created_at);

CREATE TABLE IF NOT EXISTS feed_comments (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  nickname TEXT,
  content TEXT NOT NULL,
  reply_to_id TEXT,
  reply_to_nickname TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_feed_comments_post ON feed_comments(post_id);
CREATE INDEX IF NOT EXISTS idx_feed_comments_reply ON feed_comments(reply_to_id);

-- 聊天记录
CREATE TABLE IF NOT EXISTS chats (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  character_id TEXT NOT NULL,
  character_name TEXT,
  portrait_url TEXT,
  gradient_from TEXT,
  gradient_to TEXT,
  last_message TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_chats_user_char ON chats(user_id, character_id);

CREATE TABLE IF NOT EXISTS chat_messages (
  id TEXT PRIMARY KEY,
  chat_id TEXT NOT NULL,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT,
  archived_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_chat_messages ON chat_messages(chat_id, created_at);

-- 充值订单
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  nickname TEXT,
  amount_fen INTEGER NOT NULL,
  coins INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  channel TEXT NOT NULL DEFAULT 'qr',
  remark TEXT,
  submitted_at TEXT,
  created_at TEXT NOT NULL,
  paid_at TEXT,
  updated_at TEXT NOT NULL,
  revoke_reason TEXT,
  revoked_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status, created_at);

-- 站点设置（收款码等）
CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT,
  updated_at TEXT NOT NULL
);

-- 资产流水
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

-- 收藏与点赞
CREATE TABLE IF NOT EXISTS character_likes (
  user_id TEXT NOT NULL,
  character_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, character_id)
);

CREATE TABLE IF NOT EXISTS favorites (
  user_id TEXT NOT NULL,
  character_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, character_id)
);
CREATE INDEX IF NOT EXISTS idx_favorites_user ON favorites(user_id, created_at);

-- 浏览历史（收藏与浏览页面用）
CREATE TABLE IF NOT EXISTS character_browse_history (
  user_id TEXT NOT NULL,
  character_id TEXT NOT NULL,
  viewed_at TEXT NOT NULL,
  PRIMARY KEY (user_id, character_id)
);
CREATE INDEX IF NOT EXISTS idx_browse_user ON character_browse_history(user_id, viewed_at);

-- 浏览计数（每人每角色每天只算一次）
CREATE TABLE IF NOT EXISTS character_view_daily (
  user_id TEXT NOT NULL,
  character_id TEXT NOT NULL,
  day TEXT NOT NULL,
  PRIMARY KEY (user_id, character_id, day)
);

-- 官方通知（站内信）：置顶须知 + 通知 + 活动，发币/禁言/封禁会自动写入
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT,                            -- NULL 表示发给所有人
  kind TEXT NOT NULL DEFAULT 'notice',     -- announcement | notice | activity
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  pinned INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_notifications_time ON notifications(created_at);

CREATE TABLE IF NOT EXISTS notification_reads (
  user_id TEXT NOT NULL,
  notification_id TEXT NOT NULL,
  read_at TEXT NOT NULL,
  PRIMARY KEY (user_id, notification_id)
);

-- 用户留言（登录页「忘记密码 → 联系管理员」等）
CREATE TABLE IF NOT EXISTS user_messages (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  nickname TEXT NOT NULL,
  contact TEXT,
  content TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'password',
  status TEXT NOT NULL DEFAULT 'pending',
  admin_note TEXT,
  handled_by TEXT,
  handled_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_user_messages_status ON user_messages(status, created_at);
CREATE INDEX IF NOT EXISTS idx_user_messages_nickname ON user_messages(nickname, created_at);

-- 访客记录（分享链接引流统计）：同一 IP 当天只记一次
CREATE TABLE IF NOT EXISTS visits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ip_hash TEXT NOT NULL,
  date TEXT NOT NULL,
  from_src TEXT,
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_visits_ip_date ON visits(ip_hash, date);

-- 福利中心：签到 / 抽奖
CREATE TABLE IF NOT EXISTS system_configs (
  config_key TEXT PRIMARY KEY,
  config_value TEXT NOT NULL
);
INSERT OR REPLACE INTO system_configs (config_key, config_value)
VALUES ('lottery_rates', '{"6":28, "10":26, "20":14, "35":10, "40":6, "50":6, "100":5, "150":5}');

CREATE TABLE IF NOT EXISTS check_ins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  check_in_date DATE NOT NULL,
  reward_coins INTEGER NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, check_in_date)
);
CREATE INDEX IF NOT EXISTS idx_check_ins_user ON check_ins(user_id, check_in_date);

CREATE TABLE IF NOT EXISTS user_stats (
  user_id TEXT PRIMARY KEY,
  continuous_days INTEGER DEFAULT 0,
  last_check_in_date DATE,
  welfare_coins INTEGER DEFAULT 0,
  coins_expire_at DATE,
  lottery_chances INTEGER DEFAULT 0,
  daily_ad_views INTEGER NOT NULL DEFAULT 0,
  last_ad_view_date DATE,
  last_ad_view_at TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS lottery_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  prize_coins INTEGER NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_lottery_records_user ON lottery_records(user_id, id);

-- 模型配置（后台 API 设置）
CREATE TABLE IF NOT EXISTS model_providers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  mode TEXT NOT NULL DEFAULT 'super',
  base_url TEXT NOT NULL,
  api_key TEXT NOT NULL,
  model TEXT NOT NULL,
  temperature REAL,
  max_tokens INTEGER,
  is_active INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
