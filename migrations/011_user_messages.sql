-- 用户留言（登录页「忘记密码 → 联系管理员」等）
-- 用法：npx wrangler d1 execute xinji-db --remote --file=./migrations/011_user_messages.sql
-- 说明：服务端首次使用时会自动建表，这个文件用于手动/本地初始化。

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
