-- 新增访客记录表（分享链接引流统计）：同一 IP 当天只记一次
-- 用法：npx wrangler d1 execute xinji-db --remote --file=./migrations/017_visits.sql

CREATE TABLE IF NOT EXISTS visits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ip_hash TEXT NOT NULL,
  date TEXT NOT NULL,
  from_src TEXT,
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_visits_ip_date ON visits(ip_hash, date);
