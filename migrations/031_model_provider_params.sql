-- 后台「API 设置」的温度 / 最大 Token 落库；留空走按模型名自动
ALTER TABLE model_providers ADD COLUMN temperature REAL;
ALTER TABLE model_providers ADD COLUMN max_tokens INTEGER;
