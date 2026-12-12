import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useNotifications } from '@client/src/contexts/NotificationContext';

const AnnouncementDetailPage: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { notifications, fetchNotifications, markAsRead } = useNotifications();
  const [loading, setLoading] = useState(true);
  const item = notifications.find((notice) => notice.id === id) || null;

  useEffect(() => {
    let active = true;
    setLoading(true);
    void fetchNotifications()
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchNotifications]);

  useEffect(() => {
    if (!item || item.read || item.id === 'n_user_notice') return;
    void markAsRead(item.id).catch(() => {});
  }, [item?.id, item?.read, markAsRead]);

  return (
    <div className="h-full overflow-y-auto bg-white">
      <header className="sticky top-0 z-20 flex h-12 items-center justify-between border-b border-gray-100 bg-white px-3">
        <button
          onClick={() => navigate(-1)}
          aria-label="返回"
          className="flex h-9 w-9 items-center justify-center rounded-full text-gray-800 transition active:bg-gray-100"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-base font-semibold text-gray-900">通知详情</h1>
        <div className="h-9 w-9" />
      </header>

      {!loading && item ? (
        <article className="px-5 pt-6">
          <h2 className="text-lg font-bold leading-snug text-black">{item.title}</h2>
          <p className="mt-2 text-[11px] text-gray-400">发布于：{new Date(item.createdAt).toLocaleString('zh-CN')}</p>
          <p className="mt-5 whitespace-pre-wrap text-sm leading-7 text-gray-900">
            {item.content}
          </p>
        </article>
      ) : !loading ? (
        <div className="flex flex-col items-center justify-center pt-32">
          <p className="text-sm text-gray-400">通告不存在</p>
        </div>
      ) : null}
    </div>
  );
};

export default AnnouncementDetailPage;
