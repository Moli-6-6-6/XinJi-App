-- 浏览历史：用户看过哪些角色（收藏与浏览页面用）
-- 用法：npx wrangler d1 execute xinji-db --remote --file=./migrations/016_browse_history.sql

CREATE TABLE IF NOT EXISTS character_browse_history (
  user_id TEXT NOT NULL,
  character_id TEXT NOT NULL,
  viewed_at TEXT NOT NULL,
  PRIMARY KEY (user_id, character_id)
);
CREATE INDEX IF NOT EXISTS idx_browse_user ON character_browse_history(user_id, viewed_at);

-- 把以前的浏览计数补成浏览历史（时间只能精确到天）
INSERT OR IGNORE INTO character_browse_history (user_id, character_id, viewed_at)
SELECT user_id, character_id, day || 'T12:00:00.000Z' FROM character_view_daily;
