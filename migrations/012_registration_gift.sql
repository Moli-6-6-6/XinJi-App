-- 给已经注册过的用户补一条「新用户注册赠送」收支流水
-- 注册时余额就是 50，所以历史流水的 balance_after 固定为 50
-- 用法：npx wrangler d1 execute xinji-db --remote --file=./migrations/012_registration_gift.sql

INSERT OR IGNORE INTO coin_logs (id, user_id, delta, balance_after, kind, note, created_at)
SELECT
  'gift_' || u.id,
  u.id,
  50,
  50,
  'gift',
  '新用户注册赠送',
  u.created_at
FROM users u
WHERE NOT EXISTS (
  SELECT 1 FROM coin_logs c WHERE c.user_id = u.id AND c.kind = 'gift'
);
