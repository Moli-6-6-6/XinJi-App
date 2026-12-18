import React, { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  Heart,
  Eye,
  Palette,
  Coins,
  CalendarCheck,
  MessageCirclePlus,
  Shield,
  ChevronRight,
  LogOut,
  Plus,
  Bell,
  Crown,
  Pencil,
  Lock,
  Sun,
  Moon,
  Check,
  X,
  Copy,
  MoreHorizontal,
  Languages,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@client/src/contexts/AuthContext';
import { useNotifications } from '@client/src/contexts/NotificationContext';
import { cn } from '@client/src/lib/utils';
import { characterApi } from '@client/src/api/index';
import InstallApp from '@client/src/components/InstallApp';

type CharTab = 'public' | 'draft';

interface MyCharacter {
  id: string;
  name: string;
  title?: string;
  portraitUrl?: string;
  imageUrl?: string;
  tags?: string[];
  summary?: string;
  gradientFrom: string;
  gradientTo: string;
  views: number;
  likes: number;
}

// ---------- 写死的假数据（默认管理员）----------
const MOCK_USER = {
  id: 'u_admin_1',
  shortId: '8840123',
  nickname: '心迹共鸣',
  role: 'admin' as const, // 改成 'user' 即可去掉【后台管理】项
  coins: 8734,
  avatarLetter: '心',
};



const MOCK_PUBLIC_CHARS: MyCharacter[] = [
  {
    id: 'c1',
    name: '苏沐雪',
    title: '清冷师尊',
    gradientFrom: 'hsl(220, 60%, 55%)',
    gradientTo: 'hsl(260, 50%, 25%)',
    views: 12800,
    likes: 3200,
  },
  {
    id: 'c2',
    name: '林墨',
    title: '病娇同桌',
    gradientFrom: 'hsl(0, 0%, 50%)',
    gradientTo: 'hsl(0, 0%, 25%)',
    views: 9600,
    likes: 2100,
  },
  {
    id: 'c3',
    name: '夜阑',
    title: '血族亲王',
    gradientFrom: 'hsl(280, 50%, 40%)',
    gradientTo: 'hsl(320, 60%, 20%)',
    views: 15200,
    likes: 4100,
  },
];

const MOCK_DRAFT_CHARS: MyCharacter[] = [
  {
    id: 'd1',
    name: '未命名角色',
    title: '草稿',
    gradientFrom: 'hsl(210, 10%, 60%)',
    gradientTo: 'hsl(210, 10%, 40%)',
    views: 0,
    likes: 0,
  },
];

// ---------- 顶部 ----------
const DEFAULT_AVATAR_URL = 'https://api.dicebear.com/7.x/adventurer/svg?seed=Felix';

const ProfileHeader: React.FC<{
  onEdit: () => void;
  onOpenProfile: () => void;
  nickname: string;
  shortId: string;
  role?: string;
  avatarUrl?: string;
}> = ({ onEdit, onOpenProfile, nickname, shortId, role, avatarUrl }) => {
  const avatarSrc = avatarUrl || DEFAULT_AVATAR_URL;

  const handleCopyId = async () => {
    const text = shortId;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        // ignore
      }
      document.body.removeChild(ta);
    }
    toast.success('ID 已复制到剪贴板');
  };

  return (
  <header className="bg-white px-4 pb-5 pt-6 dark:bg-gray-800">
    <div className="flex items-center gap-4">
      {/* 头像 + 昵称 + ID 整块可点击，进入个人主页 */}
      <div
        role="button"
        tabIndex={0}
        onClick={onOpenProfile}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') onOpenProfile();
        }}
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-4 transition active:opacity-70"
        aria-label="查看个人主页"
      >
        <div className="relative shrink-0">
          <img
            src={avatarSrc}
            alt="头像"
            className="h-16 w-16 rounded-full object-cover shadow-md shadow-rose-200 dark:shadow-none"
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-lg font-bold text-gray-900 dark:text-gray-100">{nickname}</h1>
            {role === 'admin' && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                <Crown className="h-2.5 w-2.5" />
                管理员
              </span>
            )}
          </div>
          <div className="mt-1 flex items-center gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleCopyId();
              }}
              className="inline-flex items-center gap-1 text-xs text-gray-400 transition hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300 active:opacity-70"
              aria-label="复制 ID"
            >
              <span>ID: {shortId}</span>
              <Copy className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation(); // 避免触发外层跳转
                onEdit();
              }}
              className="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-white px-2 py-0.5 text-[11px] text-gray-600 transition hover:border-rose-300 hover:text-rose-500 dark:border-gray-700 dark:bg-gray-700 dark:text-gray-300"
            >
              <Pencil className="h-2.5 w-2.5" />
              编辑个人资料
            </button>
          </div>
        </div>
      </div>

      {/* 右侧留空 */}
      <div className="shrink-0" />
    </div>
  </header>
  );
};

// ---------- 功能列表单项 ----------
interface MenuRowProps {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  rightText?: string;
  rightBadge?: string;
  badgeColor?: 'amber' | 'red';
  showArrow?: boolean;
  destructive?: boolean;
}

const MenuRow: React.FC<MenuRowProps> = ({
  icon,
  label,
  onClick,
  rightText,
  rightBadge,
  badgeColor = 'amber',
  showArrow = true,
  destructive,
}) => (
  <button
    onClick={onClick}
    className={cn(
      'flex w-full items-center gap-3 px-4 py-3.5 text-left transition active:bg-gray-50 dark:active:bg-white/5',
    )}
  >
    <span
      className={cn(
        'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
        destructive
          ? 'bg-red-50 text-red-500 dark:bg-red-500/15'
          : 'bg-gray-50 text-gray-600 dark:bg-white/10 dark:text-gray-300',
      )}
    >
      {icon}
    </span>
    <span className={cn('flex-1 text-sm', destructive ? 'text-red-500' : 'text-gray-800 dark:text-gray-100')}>
      {label}
    </span>
    {rightBadge && (
      <span
        className={cn(
          'shrink-0 rounded-full text-[10px] font-semibold',
          badgeColor === 'red'
            ? 'flex h-5 min-w-[20px] items-center justify-center px-1.5 font-bold text-white'
            : 'bg-amber-100 px-1.5 py-0.5 text-amber-700',
        )}
        style={badgeColor === 'red' ? { backgroundColor: '#ef4444' } : undefined}
      >
        {rightBadge}
      </span>
    )}
    {rightText && (
      <span className="text-xs text-gray-400">{rightText}</span>
    )}
    {showArrow && !destructive && (
      <ChevronRight className="h-4 w-4 text-gray-300" />
    )}
  </button>
);

// ---------- 功能列表 ----------
interface MenuSectionProps {
  isAdmin: boolean;
  balance: number;
  themeLabel: string;
  languageLabel: string;
  notificationUnread: number;
  adminPending: number;
  onNav: (path: string) => void;
  onOpenTheme: () => void;
  onOpenLanguage: () => void;
}

const formatBadgeCount = (n: number): string => (n > 99 ? '99+' : String(n));

const MenuSection: React.FC<MenuSectionProps> = ({
  isAdmin,
  balance,
  themeLabel,
  languageLabel,
  notificationUnread,
  adminPending,
  onNav,
  onOpenTheme,
  onOpenLanguage,
}) => {
  const { t } = useTranslation();
  return (
  <section className="mx-3 overflow-hidden rounded-2xl bg-white dark:bg-gray-800">
    <MenuRow
      icon={<CalendarCheck className="h-4 w-4" />}
      label="每日签到"
      onClick={() => onNav('/welfare')}
    />
    <div className="h-px bg-gray-50 dark:bg-white/5" />
    <MenuRow
      icon={<Coins className="h-4 w-4" />}
      label="充值中心"
      onClick={() => onNav('/recharge')}
      rightText={balance.toLocaleString()}
    />
    <div className="h-px bg-gray-50 dark:bg-white/5" />
    <MenuRow
      icon={<Heart className="h-4 w-4" />}
      label="收藏浏览"
      onClick={() => onNav('/history')}
    />
    <div className="h-px bg-gray-50 dark:bg-white/5" />
    <MenuRow
      icon={<Palette className="h-4 w-4" />}
      label="主题设置"
      onClick={onOpenTheme}
      rightText={themeLabel}
    />
    <div className="h-px bg-gray-50 dark:bg-white/5" />
    <MenuRow
      icon={<MessageCirclePlus className="h-4 w-4" />}
      label="功能反馈"
      onClick={() => onNav('/feedback')}
    />
    <div className="h-px bg-gray-50 dark:bg-white/5" />
    <MenuRow
      icon={<Bell className="h-4 w-4" />}
      label="消息通知"
      onClick={() => onNav('/announcements')}
      rightBadge={notificationUnread > 0 ? formatBadgeCount(notificationUnread) : undefined}
      badgeColor="red"
    />
    <div className="h-px bg-gray-50 dark:bg-white/5" />
    <MenuRow
      icon={<Languages className="h-4 w-4" />}
      label={t('language_switch')}
      onClick={onOpenLanguage}
      rightText={languageLabel}
    />
    {isAdmin && (
      <>
        <div className="h-px bg-gray-50 dark:bg-white/5" />
        <MenuRow
          icon={<Shield className="h-4 w-4" />}
          label="后台管理"
          onClick={() => onNav('/admin')}
          rightBadge={adminPending > 0 ? formatBadgeCount(adminPending) : undefined}
          badgeColor="red"
        />
      </>
    )}
  </section>
  );
};

// ---------- 退出登录 ----------
const LogoutButton: React.FC<{ onLogout: () => void }> = ({ onLogout }) => (
  <div className="px-3 pt-4">
    <button
      onClick={onLogout}
      className="flex w-full items-center justify-center gap-2 rounded-2xl bg-red-500 py-3.5 text-sm font-semibold text-white shadow-md shadow-red-200 transition active:scale-[0.98] dark:shadow-none"
    >
      <LogOut className="h-4 w-4" />
      退出登录
    </button>
  </div>
);

// ---------- 我创建的角色 ----------
const CharacterCard: React.FC<{
  char: MyCharacter;
  isDraft?: boolean;
  onOpen?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}> = ({ char, isDraft, onOpen, onEdit, onDelete }) => {
  const image = char.portraitUrl || char.imageUrl;
  return (
    <div
      onClick={onOpen}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter') onOpen?.(); }}
      className="relative aspect-[9/16] w-full cursor-pointer overflow-hidden rounded-2xl text-left shadow-sm transition-transform active:scale-[0.98]"
      style={{ background: `linear-gradient(135deg, ${char.gradientFrom}, ${char.gradientTo})` }}
    >
      {image ? (
        <img
          src={image}
          alt={char.name}
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-3xl font-bold text-white/90">
          {char.name.charAt(0)}
        </div>
      )}

      {/* 底部渐变遮罩：保证压在图片上的文字清晰 */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 top-1/3 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />

      {isDraft && (
        <span className="absolute left-2 top-2 z-10 inline-flex items-center gap-0.5 rounded-full bg-black/50 px-1.5 py-0.5 text-[10px] text-white">
          <Lock className="h-2.5 w-2.5" />草稿
        </span>
      )}

      {onEdit && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onEdit();
          }}
          aria-label="编辑角色"
          className="absolute right-2 top-2 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-sm transition active:scale-90"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
      )}

      {onDelete && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          aria-label="更多操作"
          className="absolute bottom-2 right-2 z-20 flex h-7 w-7 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-sm transition active:scale-90"
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>
      )}

      <div className={cn('absolute inset-x-0 bottom-0 z-10 p-2.5', onDelete && 'pr-9')}>
        <p className="truncate text-sm font-semibold leading-5 text-white">{char.name}</p>
        {char.summary && (
          <p className="mt-0.5 truncate text-[11px] leading-4 text-white/70">{char.summary}</p>
        )}
        {!isDraft && (
          <div className="mt-1.5 flex items-center gap-2.5 text-[11px] leading-4 text-white/80">
            <span className="flex items-center gap-1"><Eye className="h-3 w-3 shrink-0" />{char.views.toLocaleString()}</span>
            <span className="flex items-center gap-1"><Heart className="h-3 w-3 shrink-0" />{char.likes.toLocaleString()}</span>
          </div>
        )}
      </div>
    </div>
  );
};

const MyCharacters: React.FC<{ userId: string; userShortId?: string; isAdmin: boolean }> =
  ({ userId, userShortId, isAdmin }) => {
  const navigate = useNavigate();
  const [tab, setTab] = useState<CharTab>('public');
  const [all, setAll] = useState<Array<MyCharacter & {
    visibility?: string;
    authorId?: string;
  }>>([]);
  const [pendingDelete, setPendingDelete] = useState<{ id: string; name: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const confirmDelete = async (): Promise<void> => {
    if (!pendingDelete || deleting) return;
    const { id } = pendingDelete;
    setDeleting(true);
    try {
      await characterApi.remove(id);
      setAll((prev) => prev.filter((c) => String(c.id) !== String(id)));
      toast.success('角色已删除');
      setPendingDelete(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '删除失败，请稍后重试');
    } finally {
      setDeleting(false);
    }
  };

  useEffect(() => {
    type StoredCharacter = MyCharacter & { visibility?: string; authorId?: string };
    let cancelled = false;

    const loadCharacters = async (): Promise<void> => {
      let roles: StoredCharacter[] = [];

      try {
        const res = await characterApi.list({ page: 1, pageSize: 200, scope: 'mine' });
        roles = Array.isArray(res.items) ? (res.items as StoredCharacter[]) : [];
      } catch {
        roles = [];
      }

      if (cancelled) return;
      setAll(
        roles.map((c) => ({
          id: c.id,
          name: c.name,
          title: c.title,
          portraitUrl: c.portraitUrl,
          imageUrl: c.imageUrl,
          tags: c.tags,
          summary: c.summary,
          gradientFrom: c.gradientFrom || 'hsl(0,0%,50%)',
          gradientTo: c.gradientTo || 'hsl(0,0%,30%)',
          views: c.views || 0,
          likes: c.likes || 0,
          visibility: c.visibility || 'public',
          authorId: c.authorId,
        })),
      );
    };

    const handleRefresh = (): void => {
      void loadCharacters();
    };
    const handleVisibilityChange = (): void => {
      if (document.visibilityState === 'visible') handleRefresh();
    };

    handleRefresh();
    window.addEventListener('focus', handleRefresh);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      window.removeEventListener('focus', handleRefresh);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const mine = all.filter((c) => {
    const author = String(c.authorId || '');
    if (!author) return false;
    return (
      author === String(userId) ||
      author === String(userShortId || '') ||
      (isAdmin && author === '8840123')
    );
  });
  const pubList = mine.filter((c) => c.visibility === 'public');
  const draftList = mine.filter((c) => c.visibility === 'draft');
  const list = tab === 'public' ? pubList : draftList;

  return (
    <section className="mt-4 px-3 pb-8">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-base font-bold text-gray-900 dark:text-gray-100">我创建的角色</h2>
        <button
          onClick={() => navigate('/create')}
          className="flex shrink-0 items-center gap-1.5 rounded-full bg-rose-500 px-4 py-2 text-sm font-semibold text-white shadow-sm transition active:scale-95"
        >
          <Plus className="h-4 w-4" />
          创建角色
        </button>
      </div>

      {/* Tab 切换 */}
      <div className="mb-4 grid grid-cols-2 gap-4">
        <button
          onClick={() => setTab('public')}
          className={cn(
            'justify-self-center rounded-full px-4 py-1.5 text-xs transition',
            tab === 'public'
              ? 'bg-rose-500 text-white'
              : 'bg-gray-100 text-gray-500 dark:bg-white/10 dark:text-gray-400',
          )}
        >
          公开角色 ({pubList.length})
        </button>
        <button
          onClick={() => setTab('draft')}
          className={cn(
            'justify-self-center rounded-full px-4 py-1.5 text-xs transition',
            tab === 'draft'
              ? 'bg-rose-500 text-white'
              : 'bg-gray-100 text-gray-500 dark:bg-white/10 dark:text-gray-400',
          )}
        >
          草稿箱 ({draftList.length})
        </button>
      </div>

      {list.length === 0 ? (
        <p className="py-8 text-center text-xs text-gray-400">还没有角色</p>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {list.map((c) => (
            <CharacterCard
              key={c.id}
              char={c}
              isDraft={tab === 'draft'}
              onOpen={() => navigate(`/chat/${c.id}`)}
              onEdit={() => navigate(`/create?id=${c.id}`)}
              onDelete={() => setPendingDelete({ id: c.id, name: c.name })}
            />
          ))}
        </div>
      )}

      {pendingDelete && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 px-8"
          onClick={() => {
            if (!deleting) setPendingDelete(null);
          }}
        >
          <div
            className="w-full max-w-[300px] overflow-hidden rounded-2xl bg-white shadow-xl dark:bg-gray-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 pb-4 pt-5 text-center">
              <p className="text-[15px] font-semibold text-gray-900 dark:text-gray-100">删除角色</p>
              <p className="mt-2 text-[13px] leading-5 text-gray-500 dark:text-gray-400">
                确定要删除「{pendingDelete.name}」吗？删除后无法恢复。
              </p>
            </div>
            <div className="flex border-t border-gray-100 dark:border-white/10">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
                className="h-11 flex-1 text-[14px] text-gray-600 transition active:bg-gray-50 disabled:opacity-50 dark:text-gray-300 dark:active:bg-white/5"
              >
                取消
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void confirmDelete()}
                className="h-11 flex-1 border-l border-gray-100 text-[14px] font-semibold text-red-500 transition active:bg-gray-50 disabled:opacity-50 dark:border-white/10 dark:active:bg-white/5"
              >
                {deleting ? '删除中…' : '删除'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

// ---------- 主页面 ----------
const ProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [themeModalOpen, setThemeModalOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    localStorage.getItem('theme') === 'dark' ? 'dark' : 'light',
  );

  // 将主题同步到 <html> 的 class，实现全局暗黑模式
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  // 关键：从 AuthContext 读取角色判断是否为管理员
  const isAdmin = user?.role === 'admin';
  const { unreadCount, fetchNotifications, adminPendingCounts, fetchAdminPendingCounts } = useNotifications();

  useEffect(() => {
    if (!user) return;
    void fetchNotifications().catch(() => {});
    if (user.role === 'admin') void fetchAdminPendingCounts().catch(() => {});
  }, [user?.id, user?.role, fetchNotifications, fetchAdminPendingCounts]);

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-20 dark:bg-gray-900">
      <ProfileHeader
        onEdit={() => navigate('/profile/edit')}
        onOpenProfile={() => navigate(`/user/${user?.shortId || user?.id || '8840123'}`)}
        nickname={user?.nickname ?? '心迹共鸣'}
        shortId={user?.shortId || user?.id || '8840123'}
        role={user?.role}
        avatarUrl={user?.avatarUrl}
      />

      <div className="mt-2">
        <MenuSection
          isAdmin={isAdmin}
          balance={user?.coins ?? MOCK_USER.coins}
          themeLabel={theme === 'light' ? '纯白' : '纯黑'}
          languageLabel="简体中文"
          notificationUnread={unreadCount}
          adminPending={adminPendingCounts.orders + adminPendingCounts.feedbacks}
          onNav={navigate}
          onOpenTheme={() => setThemeModalOpen(true)}
          onOpenLanguage={() => toast.info('多语言功能正在开发中，敬请期待～')}
        />
      </div>

      <div className="mt-2 px-3">
        <InstallApp />
      </div>

      <LogoutButton
        onLogout={() => {
          logout();
          navigate('/login', { replace: true });
        }}
      />

      <MyCharacters userId={user.id} userShortId={user.shortId} isAdmin={isAdmin} />

      {/* 主题设置弹窗 */}
      {themeModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
          onClick={() => setThemeModalOpen(false)}
        >
          <div
            className="relative w-[85%] max-w-sm rounded-3xl bg-white p-6 shadow-xl dark:bg-gray-800"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 标题 */}
            <h3 className="text-center text-lg font-bold text-red-900 dark:text-red-300">主题设置</h3>

            {/* 关闭按钮 */}
            <button
              onClick={() => setThemeModalOpen(false)}
              aria-label="关闭"
              className="absolute right-4 top-4 text-gray-400 transition active:text-gray-600"
            >
              <X className="h-5 w-5" />
            </button>

            {/* 选项卡片 */}
            <div className="mt-6 flex flex-col gap-3">
              {/* 纯白 */}
              <button
                onClick={() => setTheme('light')}
                className={cn(
                  'flex w-full items-center gap-3 rounded-2xl border px-4 py-3.5 transition',
                  theme === 'light'
                    ? 'border-black bg-gray-100 dark:border-gray-100 dark:bg-white/10'
                    : 'border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-700',
                )}
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100">
                  <Sun className="h-4 w-4 text-amber-500" />
                </span>
                <span className="flex-1 text-left text-sm font-medium text-gray-900 dark:text-gray-100">纯白</span>
                {theme === 'light' && <Check className="h-5 w-5 shrink-0 text-black dark:text-white" />}
              </button>

              {/* 纯黑 */}
              <button
                onClick={() => setTheme('dark')}
                className={cn(
                  'flex w-full items-center gap-3 rounded-2xl border px-4 py-3.5 transition',
                  theme === 'dark'
                    ? 'border-black bg-gray-100 dark:border-gray-100 dark:bg-white/10'
                    : 'border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-700',
                )}
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-black">
                  <Moon className="h-4 w-4 text-amber-400" />
                </span>
                <span className="flex-1 text-left text-sm font-medium text-gray-900 dark:text-gray-100">纯黑</span>
                {theme === 'dark' && <Check className="h-5 w-5 shrink-0 text-black dark:text-white" />}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProfilePage;
