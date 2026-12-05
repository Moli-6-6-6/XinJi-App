-- 官方动态（只有管理员能发布，用户可评论）
-- 用法：npx wrangler d1 execute xinji-db --remote --file=./migrations/004_feed.sql

CREATE TABLE IF NOT EXISTS feed_posts (
  id TEXT PRIMARY KEY,
  author_id TEXT NOT NULL,
  author_name TEXT,
  content TEXT NOT NULL,
  images TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_feed_posts_time ON feed_posts(created_at);

CREATE TABLE IF NOT EXISTS feed_comments (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  nickname TEXT,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_feed_comments_post ON feed_comments(post_id);
