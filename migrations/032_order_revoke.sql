-- 充值订单撤销：记录撤销时间与人工撤销理由
ALTER TABLE orders ADD COLUMN revoke_reason TEXT;
ALTER TABLE orders ADD COLUMN revoked_at TEXT;
