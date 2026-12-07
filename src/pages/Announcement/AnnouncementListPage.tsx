import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Bell } from 'lucide-react';
import { useAuth } from '@client/src/contexts/AuthContext';

interface NoticeItem {
  id: string;
  kind: 'announcement' | 'notice' | 'activity';
  title: string;
  content: string;
  pinned: boolean;
  read: boolean;
  createdAt: string;
}

const KIND_LABEL: Record<string, string> = {
  announcement: '公告',
  notice: '通知',
  activity: '活动',
};

function formatRelativeTime(value: string): string {
  const t = new Date(value).getTime();
  if (Number.isNaN(t)) return '';
  const diff = Date.now() - t;
  if (diff < 60_000) return '刚刚';
  if (diff < 3600_000) return `${Math.floor(diff / 60_000)} 分钟前`;
  if (diff < 86400_000) return `${Math.floor(diff / 3600_000)} 小时前`;
  if (diff < 7 * 86400_000) return `${Math.floor(diff / 86400_000)} 天前`;
  const d = new Date(t);
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

const AnnouncementListPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [items, setItems] = useState<NoticeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/notifications', { credentials: 'same-origin' });
      if (res.status === 401) {
        navigate('/login', { replace: true });
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '加载失败');
      const list: NoticeItem[] = Array.isArray(data.items) ? data.items : [];
      setItems(list);

      // 打开通知页时，把除「用户须知」以外的未读消息标记为已读；
      // 用户须知要等内容页读完 5 秒后才算已读。
      const unreadIds = list
        .filter((item) => !item.read && item.id !== 'n_user_notice')
        .map((item) => item.id);
      if (unreadIds.length > 0) {
        void fetch('/api/notifications/read', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          // keepalive：即使用户马上返回，请求也能发完，避免"已读又变未读"
          keepalive: true,
          body: JSON.stringify({ ids: unreadIds }),
        })
          .then(() => {
            window.dispatchEvent(new CustomEvent('notices-seen'));
          })
          .catch(() => {});
      }
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    if (!user) {
      navigate('/login', { replace: true });
      return;
    }
    void load();
  }, [load, navigate, user]);

  const toggle = (id: string) => {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="h-full overflow-y-auto bg-gray-50 dark:bg-gray-900">
      <header className="sticky top-0 z-20 flex h-12 items-center justify-between border-b border-gray-100 bg-white/95 px-3 backdrop-blur dark:border-gray-800 dark:bg-gray-900/95">
        <button
          onClick={() => navigate(-1)}
          aria-label="返回"
          className="flex h-9 w-9 items-center justify-center rounded-full text-gray-800 transition active:bg-gray-100 dark:text-gray-100 dark:active:bg-white/10"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-base font-semibold text-black dark:text-white">官方通知</h1>
        <div className="h-9 w-9" />
      </header>

      {loading ? (
        <p className="py-16 text-center text-sm text-gray-400">加载中…</p>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800">
            <Bell className="h-7 w-7 text-gray-400" />
          </div>
          <p className="text-sm text-gray-400">暂无通知</p>
        </div>
      ) : (
        <ul className="space-y-3 px-4 py-4">
          {items.map((item) => {
            const isOpen = Boolean(expanded[item.id]);
            return (
              <li key={item.id} className="rounded-2xl bg-white shadow-sm dark:bg-gray-800">
                <button
                  type="button"
                  onClick={() => toggle(item.id)}
                  className="w-full px-4 py-3.5 text-left"
                >
                  <div className="flex items-center gap-2">
                    {item.pinned && (
                      <span className="shrink-0 rounded-[4px] bg-black px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white dark:bg-white dark:text-black">
                        置顶
                      </span>
                    )}
                    <h2 className="min-w-0 flex-1 truncate text-[15px] font-semibold text-gray-900 dark:text-white">
                      【{KIND_LABEL[item.kind] || '通知'}】{item.title}
                    </h2>
                    <span className="shrink-0 text-[11px] text-gray-400">
                      {formatRelativeTime(item.createdAt)}
                    </span>
                  </div>

                  <p
                    className={
                      isOpen
                        ? 'mt-2 whitespace-pre-wrap break-words text-[13px] leading-6 text-gray-600 dark:text-gray-300'
                        : 'mt-1.5 truncate text-[12px] leading-5 text-gray-400'
                    }
                  >
                    {item.content}
                  </p>

                  {isOpen && (
                    <p className="mt-2 text-right text-[11px] text-gray-400">收起</p>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default AnnouncementListPage;
