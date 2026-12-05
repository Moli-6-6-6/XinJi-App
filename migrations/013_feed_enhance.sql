-- 官方动态增强：置顶、评论回复、头像同步（头像不需要新字段，查询时从 users 关联）
-- 用法：npx wrangler d1 execute xinji-db --remote --file=./migrations/013_feed_enhance.sql

ALTER TABLE feed_posts ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0;
ALTER TABLE feed_comments ADD COLUMN reply_to_id TEXT;
ALTER TABLE feed_comments ADD COLUMN reply_to_nickname TEXT;

CREATE INDEX IF NOT EXISTS idx_feed_posts_pinned ON feed_posts(pinned, created_at);
CREATE INDEX IF NOT EXISTS idx_feed_comments_reply ON feed_comments(reply_to_id);
