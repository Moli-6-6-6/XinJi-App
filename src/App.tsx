import { useEffect, type ReactNode } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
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
import FeedbackPage from './pages/Feedback/FeedbackPage';
import AnnouncementListPage from './pages/Announcement/AnnouncementListPage';
import AnnouncementDetailPage from './pages/Announcement/AnnouncementDetailPage';
import CharacterEditPage from './pages/Admin/CharacterEditPage';
import InvitationPage from './pages/Admin/InvitationPage';
import ChatPage from './pages/Chat/ChatPage';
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

const App = () => {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const invite = new URLSearchParams(location.search).get('invite');
    if (invite && location.pathname !== '/register') {
      navigate(`/register?invite=${encodeURIComponent(invite)}`, { replace: true });
    }
  }, [location, navigate]);

  return (
    <>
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
      <Route path="/create" element={<RequireAuth><CharacterEditPage /></RequireAuth>} />
      <Route path="/profile/edit" element={<EditProfilePage />} />
      <Route path="/recharge" element={<RechargePage />} />
      <Route path="/recharge/expense" element={<ExpenseRecordPage />} />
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
