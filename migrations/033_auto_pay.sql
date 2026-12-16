-- 免签收款自动到账：实际应付金额（含随机尾数）、支付渠道、过期时间与通知原文
-- status 和 paid_at 已在 006_money.sql 中存在，本迁移不重复添加。
-- 用法：npx wrangler d1 execute xinji-db --remote --file=./migrations/033_auto_pay.sql

ALTER TABLE orders ADD COLUMN pay_amount INTEGER;
ALTER TABLE orders ADD COLUMN pay_channel TEXT;
ALTER TABLE orders ADD COLUMN expires_at TEXT;
ALTER TABLE orders ADD COLUMN notify_raw TEXT;

UPDATE orders SET pay_amount = amount_fen WHERE pay_amount IS NULL;

CREATE INDEX IF NOT EXISTS idx_orders_pay_match ON orders(status, pay_amount, expires_at);
