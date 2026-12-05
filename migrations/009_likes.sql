-- 收藏与点赞（服务端）
-- 用法：npx wrangler d1 execute xinji-db --remote --file=./migrations/009_likes.sql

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
