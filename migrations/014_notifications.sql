-- 官方通知（站内信）：置顶须知 + 通知 + 活动，发币/禁言/封禁会自动写入
-- 用法：npx wrangler d1 execute xinji-db --remote --file=./migrations/014_notifications.sql

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT,                            -- NULL 表示发给所有人
  kind TEXT NOT NULL DEFAULT 'notice',     -- pinned | notice | activity
  title TEXT NOT NULL,
  content TEXT NOT NULL,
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

INSERT OR IGNORE INTO notifications (id, user_id, kind, title, content, created_at)
VALUES (
  'n_user_notice',
  NULL,
  'pinned',
  '用户须知',
  '【欢迎来到心迹共鸣】

本平台专为成年人打造的情感陪伴产品，包含成人向互动内容。

严禁未成年人访问与使用，请勿在公开社交网络随意发布或传播本平台内容。

【AI 声明】

平台所有对话角色均由 AI 生成。请理性对待，切勿过度沉迷，注意区分虚拟与现实，保持健康良好的三观。

评论区内请友善交流，严禁引战、带节奏或发布负面言论。

【版权声明】

用户自主上传的图片/立绘必须拥有合法版权，严禁盗用。

因用户侵权行为产生的纠纷由上传者自行承担，与本平台无关。

【运营说明】

平台运营与 AI 算力成本高昂，您的充值消费将全部用于平台的日常维护与服务器运转，感谢您的支持与理解

目前平台处于开发初期，很多功能尚未完善，请大家多多谅解，有问题可以反馈给我们',
  '2026-11-26T00:00:00.000Z'
);
