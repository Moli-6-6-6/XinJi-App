import { useEffect, useState, type ReactNode } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Skeleton } from './components/ui/skeleton';
import { useAuth } from './contexts/AuthContext';
import BottomNav from './components/BottomNav';
import DiscoverPage from './pages/Discover/DiscoverPage';
import CommunityPage from './pages/Community/CommunityPage';
import HistoryPage from './pages/Profile/HistoryPage';
import NotFound from './pages/NotFound/NotFound';
import ProfilePage from './pages/Profile/ProfilePage';
import LoginPage from './pages/Login/LoginPage';
import RegisterPage from './pages/Register/RegisterPage';
import AdminPage from './pages/Admin/AdminPage';
import UserProfilePage from './pages/User/UserProfilePage';
import EditProfilePage from './pages/Profile/EditProfilePage';
import ChatHistoryPage from './pages/History/ChatHistoryPage';
import RechargePage from './pages/Recharge/RechargePage';
import ExpenseRecordPage from './pages/Recharge/ExpenseRecordPage';
import WelfarePage from './pages/Welfare/WelfarePage';
import FeedbackPage from './pages/Feedback/FeedbackPage';
import AnnouncementListPage from './pages/Announcement/AnnouncementListPage';
import AnnouncementDetailPage from './pages/Announcement/AnnouncementDetailPage';
import CharacterEditPage from './pages/Admin/CharacterEditPage';
import InvitationPage from './pages/Admin/InvitationPage';
import ChatPage from './pages/Chat/ChatPage';
import PhoneChatPage from './pages/Phone/PhoneChatPage';
import PhoneChatSettingsPage from './pages/Phone/PhoneChatSettingsPage';
import CreatePostPage from './pages/Community/CreatePostPage';
import AdminAlert from './components/AdminAlert';
import UserNoticeGate from './components/UserNoticeGate';

/** 需要登录的路由：加载中渲染骨架屏，未登录带 redirect 跳登录页 */
const RequireAuth = ({ children }: { children: ReactNode }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="w-full h-full p-4 space-y-3 bg-background dark:bg-gray-900">
        <Skeleton className="h-11 w-full rounded-full" />
        <Skeleton className="h-64 w-full rounded-2xl" />
        <Skeleton className="h-11 w-full rounded-full" />
      </div>
    );
  }

  if (!user) {
    const redirect = `${location.pathname}${location.search || ''}`;
    return <Navigate to={`/login?redirect=${encodeURIComponent(redirect)}`} replace />;
  }

  return <>{children}</>;
};

const DEFAULT_DOWNLOAD_URL = 'https://xinjigongming.xjgm.workers.dev';

/** 语义化版本比较：a > b 返回 1，a < b 返回 -1，相等返回 0 */
const compareVersion = (a: string, b: string) => {
  const pa = a.split(/[.-]/).map((n) => parseInt(n, 10) || 0);
  const pb = b.split(/[.-]/).map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i += 1) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (x !== y) return x > y ? 1 : -1;
  }
  return 0;
};

/** 版本更新检测：仅在原生 App 内生效 */
const VersionCheck = () => {
  const [update, setUpdate] = useState<{ current: string; latest: string; downloadUrl: string; notes?: string } | null>(null);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let cancelled = false;

    const check = async () => {
      try {
        const [info, res] = await Promise.all([
          CapacitorApp.getInfo(),
          fetch('/version.json', { cache: 'no-store' }),
        ]);
        if (!res.ok) return;
        const data = await res.json();
        const latest = String(data?.version ?? '').trim();
        if (!latest) return;
        if (compareVersion(latest, info.version) > 0 && !cancelled) {
          setUpdate({
            current: info.version,
            latest,
            downloadUrl:
              typeof data?.download_url === 'string' && data.download_url
                ? data.download_url
                : DEFAULT_DOWNLOAD_URL,
            notes: typeof data?.notes === 'string' ? data.notes : '',
          });
        }
      } catch {
        // 拉取失败时静默忽略，不打扰用户
      }
    };

    void check();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!update) return null;

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 px-6">
      <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl dark:bg-gray-800">
        <h3 className="text-center text-base font-bold text-gray-900 dark:text-gray-100">发现新版本</h3>
        <p className="mt-3 text-center text-xs leading-6 text-gray-500 dark:text-gray-400">
          当前版本 {update.current}，最新版本 {update.latest}
          <br />
          请下载最新版本以获得更好的体验。
        </p>
        {update.notes ? (
          <p className="mt-2 rounded-xl bg-gray-50 px-3 py-2 text-left text-[11px] leading-5 text-gray-500 dark:bg-gray-700/60 dark:text-gray-300">
            {update.notes}
          </p>
        ) : null}
        <div className="mt-5 flex gap-3">
          <button
            onClick={() => setUpdate(null)}
            className="h-11 flex-1 rounded-full bg-gray-100 text-sm font-medium text-gray-600 active:scale-[0.98] dark:bg-gray-700 dark:text-gray-200"
          >
            暂不更新
          </button>
          <button
            onClick={() => window.open(update.downloadUrl, '_blank', 'noopener,noreferrer')}
            className="h-11 flex-1 rounded-full bg-gray-900 text-sm font-medium text-white active:scale-[0.98] dark:bg-gray-100 dark:text-gray-900"
          >
            去下载
          </button>
        </div>
      </div>
    </div>
  );
};

/** 老用户（还没绑定邮箱）登录后提示一次，可跳过 */
const EmailBindTip = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!user || user.hasEmail !== false) return;
    try {
      if (localStorage.getItem(`email_tip_dismissed_${user.id}`) === '1') return;
    } catch {
      /* ignore */
    }
    setOpen(true);
  }, [user]);

  if (!open || !user) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(`email_tip_dismissed_${user.id}`, '1');
    } catch {
      /* ignore */
    }
    setOpen(false);
  };

  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/50 px-6">
      <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl dark:bg-gray-800">
        <h3 className="text-center text-base font-bold text-gray-900 dark:text-gray-100">
          绑定邮箱，账号更安全
        </h3>
        <p className="mt-3 text-center text-xs leading-6 text-gray-500 dark:text-gray-400">
          绑定后可以用邮箱登录，忘记密码也能自己找回。
          <br />
          不绑定不影响正常使用，随时可以跳过。
        </p>
        <div className="mt-5 flex gap-3">
          <button
            onClick={dismiss}
            className="h-11 flex-1 rounded-full bg-gray-100 text-sm font-medium text-gray-600 active:scale-[0.98] dark:bg-gray-700 dark:text-gray-200"
          >
            以后再说
          </button>
          <button
            onClick={() => {
              dismiss();
              navigate('/profile/edit');
            }}
            className="h-11 flex-1 rounded-full bg-black text-sm font-medium text-white active:scale-[0.98] dark:bg-gray-100 dark:text-gray-900"
          >
            去绑定
          </button>
        </div>
      </div>
    </div>
  );
};

const App = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // 跟随主题动态切换原生状态栏：深色主题用浅色文字，浅色主题用深色文字
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const root = document.documentElement;
    let cancelled = false;

    const apply = async () => {
      const isDark = root.classList.contains('dark');
      try {
        await StatusBar.setOverlaysWebView({ overlay: true });
        // 把原生状态栏高度写进 CSS 变量：Android WebView 不认 env(safe-area-inset-top)，
        // 页面靠 --safe-top 做内容避让（聊天页、顶部卡片都依赖它）
        try {
          const info = await StatusBar.getInfo();
          root.style.setProperty('--safe-top', `${info.height}px`);
        } catch {
          // 拿不到高度就保持上次的值
        }
        // Style.Dark = 浅色文字（深色背景）；Style.Light = 深色文字（浅色背景）
        if (isDark) {
          await StatusBar.setStyle({ style: Style.Dark });
          await StatusBar.setBackgroundColor({ color: '#000000' });
        } else {
          await StatusBar.setStyle({ style: Style.Light });
          await StatusBar.setBackgroundColor({ color: '#ffffff' });
        }
      } catch {
        // 插件不可用时静默忽略
      }
    };

    void apply();
    const observer = new MutationObserver(() => {
      if (!cancelled) void apply();
    });
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });

    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, []);

  // 原生端每次启动给页面 URL 追加时间戳，强制 WebView 跳过旧网页缓存
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    try {
      const url = new URL(window.location.href);
      if (!url.searchParams.has('t')) {
        url.searchParams.set('t', String(Date.now()));
        window.location.replace(url.toString());
      }
    } catch {
      // URL 解析失败时忽略
    }
  }, []);

  useEffect(() => {
    const invite = new URLSearchParams(location.search).get('invite');
    if (invite && location.pathname !== '/register') {
      navigate(`/register?invite=${encodeURIComponent(invite)}`, { replace: true });
    }
  }, [location, navigate]);

  return (
    <>
      <VersionCheck />
      <EmailBindTip />
      <AdminAlert />
      <UserNoticeGate />
      <Routes>
      {/* 带底部导航的主布局 */}
      <Route element={<BottomNav />}>
        <Route path="/" element={<DiscoverPage />} />
        <Route path="/discover" element={<DiscoverPage />} />
        <Route path="/community" element={<CommunityPage />} />
        <Route path="/chat-history" element={<ChatHistoryPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/user/:id" element={<UserProfilePage />} />
      </Route>

      {/* 不带底部导航的路由 */}
      <Route path="/history" element={<HistoryPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/admin" element={<RequireAuth><AdminPage /></RequireAuth>} />
      <Route path="/admin/characters" element={<AdminPage />} />
      <Route path="/admin/recharge" element={<AdminPage />} />
      <Route path="/admin/invitation" element={<InvitationPage />} />
      <Route path="/admin/character/edit/:id" element={<CharacterEditPage />} />
      <Route path="/chat/:id" element={<ChatPage />} />
      <Route path="/chat/:characterId" element={<ChatPage />} />
      <Route path="/phone/:characterId" element={<PhoneChatPage />} />
      <Route path="/phone/:characterId/settings" element={<PhoneChatSettingsPage />} />
      <Route path="/create" element={<RequireAuth><CharacterEditPage /></RequireAuth>} />
      <Route path="/profile/edit" element={<EditProfilePage />} />
      <Route path="/recharge" element={<RechargePage />} />
      <Route path="/recharge/expense" element={<ExpenseRecordPage />} />
      <Route path="/welfare" element={<RequireAuth><WelfarePage /></RequireAuth>} />
      <Route path="/feedback" element={<FeedbackPage />} />
      <Route path="/announcements" element={<AnnouncementListPage />} />
      <Route path="/announcements/:id" element={<AnnouncementDetailPage />} />
      <Route path="/post/create" element={<CreatePostPage />} />

      <Route path="*" element={<NotFound />} />
    </Routes>
    </>
  );
};

export default App;
