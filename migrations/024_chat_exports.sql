-- 导出聊天记录后，服务端删除记录；此表用来阻止旧消息在下次同步时被前端重新上传
CREATE TABLE IF NOT EXISTS chat_exports (
  user_id TEXT NOT NULL,
  chat_id TEXT NOT NULL,
  exported_at TEXT NOT NULL,
  PRIMARY KEY (user_id, chat_id)
);
