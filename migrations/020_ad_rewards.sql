-- 激励视频广告：每日次数与请求间隔
-- 用法：npx wrangler d1 execute xinji-db --remote --file=./migrations/020_ad_rewards.sql

ALTER TABLE user_stats ADD COLUMN daily_ad_views INTEGER NOT NULL DEFAULT 0;
ALTER TABLE user_stats ADD COLUMN last_ad_view_date DATE;
ALTER TABLE user_stats ADD COLUMN last_ad_view_at TIMESTAMP;
