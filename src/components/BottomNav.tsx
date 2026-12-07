import { useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate, NavLink } from 'react-router-dom';
import { Compass, MessageCircle, History, User } from 'lucide-react';
import { useAuth } from '@client/src/contexts/AuthContext';

const BottomNav = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [inboxUnread, setInboxUnread] = useState(0);
  // 官方通知未读数：与帖子互动分开统计，展示在「我的」入口上
  const [noticeUnread, setNoticeUnread] = useState(0);
  // 社区新帖：上次看过之后新发布的帖子数
  const [newPostCount, setNewPostCount] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const updateUnread = (data: any) => {
      const times = [...(data.likes || []), ...(data.comments || [])]
        .map((x: any) => String(x.createdAt || ''))
        .filter(Boolean);
      let seen = '';
      try {
        seen = localStorage.getItem('feed_inbox_seen') || '';
      } catch {
        /* 忽略 */
      }
      if (!cancelled) {
        setInboxUnread(seen ? times.filter((t) => t > seen).length : times.length);
      }
    };

    // 官方通知未读：打开通知页时会被标记已读，这里只负责计数
    const loadNoticeUnread = async () => {
      try {
        const res = await fetch('/api/notifications', { credentials: 'same-origin' });
        if (!res.ok) {
          if (!cancelled) setNoticeUnread(0);
          return;
        }
        const data = await res.json().catch(() => ({}));
        const list: any[] = Array.isArray(data.items) ? data.items : [];
        const n = list.filter((i) => !i?.read && i?.id !== 'n_user_notice').length;
        if (!cancelled) setNoticeUnread(n);
      } catch {
        /* 忽略 */
      }
    };

    const loadUnread = async () => {
      if (!user) {
        setInboxUnread(0);
        setNoticeUnread(0);
        setNewPostCount(0);
        return;
      }
      try {
        const res = await fetch('/api/feed/inbox', { credentials: 'same-origin' });
        if (!res.ok) {
          if (!cancelled) setInboxUnread(0);
        } else {
          const data = await res.json().catch(() => ({}));
          updateUnread(data);
        }
      } catch {
        /* 忽略 */
      }
      // 社区新帖：对比本机记录的「上次看到的最新帖时间」
      try {
        const res = await fetch('/api/feed', { credentials: 'same-origin' });
        if (res.ok) {
          const data = await res.json().catch(() => ({}));
          const items: any[] = Array.isArray(data.items) ? data.items : [];
          let seen = '';
          try {
            seen = localStorage.getItem('community_last_seen') || '';
          } catch {
            /* 忽略 */
          }
          const fresh = items.filter((p: any) => {
            const t = String(p?.createdAt || '');
            return t && (!seen || t > seen);
          });
          if (!cancelled) setNewPostCount(fresh.length);
        }
      } catch {
        /* 忽略 */
      }
      await loadNoticeUnread();
    };

    const onInboxUpdated = (event: Event) => updateUnread((event as CustomEvent).detail || {});
    const onInboxSeen = () => setInboxUnread(0);
    const onNoticeSeen = () => setNoticeUnread(0);
    const onCommunitySeen = () => setNewPostCount(0);

    window.addEventListener('feed-inbox-updated', onInboxUpdated);
    window.addEventListener('feed-inbox-seen', onInboxSeen);
    window.addEventListener('notices-seen', onNoticeSeen);
    window.addEventListener('community-seen', onCommunitySeen);

    void loadUnread();

    // 每 45 秒自动刷新；页面重新可见、切换页面时也刷新
    const timer = window.setInterval(() => {
      void loadUnread();
    }, 45_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void loadUnread();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('feed-inbox-updated', onInboxUpdated);
      window.removeEventListener('feed-inbox-seen', onInboxSeen);
      window.removeEventListener('notices-seen', onNoticeSeen);
      window.removeEventListener('community-seen', onCommunitySeen);
    };
  }, [user, location.pathname]);

  const hideOnPages = [
    '/chat/', '/phone/', '/login', '/register', '/create', '/recharge', '/admin',
    '/character/', '/profile/edit', '/profile/favorites', '/profile/invitation',
    '/profile/feedback', '/profile/announcements', '/post/create',
  ];
  const shouldHide = hideOnPages.some(p => location.pathname.startsWith(p));

  if (shouldHide) {
    return <Outlet />;
  }

  return (
    <div className="flex flex-col h-full bg-background dark:bg-gray-900">
      <main className="flex-1 overflow-y-auto">
        <Outlet />
      </main>

      <nav
        className="relative flex items-center justify-around h-14 bg-background dark:bg-[#0B0B0C] border-t border-border dark:border-white/5 px-2 pb-[env(safe-area-inset-bottom)]"
      >
        <NavLink to="/" end className="flex flex-col items-center justify-center flex-1 h-full no-underline">
          {({ isActive }) => {
            const active = isActive || location.pathname === '/discover';
            return (
              <>
                <Compass className={`w-5 h-5 ${active ? 'text-rose-800 dark:text-rose-400' : 'text-gray-500 dark:text-gray-400'}`} />
                <span className={`text-[10px] mt-0.5 ${active ? 'text-rose-800 dark:text-rose-400' : 'text-gray-500 dark:text-gray-400'}`}>首页</span>
              </>
            );
          }}
        </NavLink>

        <NavLink to="/community" className="flex flex-col items-center justify-center flex-1 h-full no-underline">
          {({ isActive }) => (
            <div className="relative flex flex-col items-center">
              <MessageCircle className={`w-5 h-5 ${isActive ? 'text-rose-800 dark:text-rose-400' : 'text-gray-500 dark:text-gray-400'}`} />
              <span className={`text-[10px] mt-0.5 ${isActive ? 'text-rose-800 dark:text-rose-400' : 'text-gray-500 dark:text-gray-400'}`}>社区</span>
              {inboxUnread + newPostCount > 0 && (
                <span
                  className="absolute -right-3 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[9px] font-bold text-white"
                  style={{ backgroundColor: '#ef4444' }}
                >
                  {inboxUnread + newPostCount > 99 ? '99+' : inboxUnread + newPostCount}
                </span>
              )}
            </div>
          )}
        </NavLink>

        <NavLink to="/chat-history" className="flex flex-col items-center justify-center flex-1 h-full no-underline">
          {({ isActive }) => (
            <>
              <History className={`w-5 h-5 ${isActive ? 'text-rose-800 dark:text-rose-400' : 'text-gray-500 dark:text-gray-400'}`} />
              <span className={`text-[10px] mt-0.5 ${isActive ? 'text-rose-800 dark:text-rose-400' : 'text-gray-500 dark:text-gray-400'}`}>历史</span>
            </>
          )}
        </NavLink>

        <NavLink to="/profile" className="flex flex-col items-center justify-center flex-1 h-full no-underline">
          {({ isActive }) => (
            <div className="relative flex flex-col items-center">
              <User className={`w-5 h-5 ${isActive ? 'text-rose-800 dark:text-rose-400' : 'text-gray-500 dark:text-gray-400'}`} />
              <span className={`text-[10px] mt-0.5 ${isActive ? 'text-rose-800 dark:text-rose-400' : 'text-gray-500 dark:text-gray-400'}`}>我的</span>
              {noticeUnread > 0 && (
                <span
                  className="absolute -right-3 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[9px] font-bold text-white"
                  style={{ backgroundColor: '#ef4444' }}
                >
                  {noticeUnread > 99 ? '99+' : noticeUnread}
                </span>
              )}
            </div>
          )}
        </NavLink>
      </nav>
    </div>
  );
};

export default BottomNav;
