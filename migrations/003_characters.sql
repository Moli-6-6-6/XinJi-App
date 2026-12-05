-- 角色数据上库（在 schema.sql 之后执行一次）
-- 用法：npx wrangler d1 execute xinji-db --remote --file=./migrations/003_characters.sql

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
