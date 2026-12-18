import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  ArrowLeft,
  Shield,
  Users,
  Sparkles,
  Settings,
  QrCode,
  Wallet,
  ClipboardList,
  Eye,
  EyeOff,
  Search,
  Check,
  X,
  Trash2,
  MessageSquare,
  Megaphone,
  Plus,
  ChevronDown,
  ChevronUp,
  Upload,
  RotateCw,
  Coins,
  Ban,
  Pencil,
  Ticket,
  BarChart3,
  Activity,
  Bell,
  ScrollText,
  Copy,
} from 'lucide-react';
import { toast } from 'sonner';
import { getDataloom } from '@client/src/lib/lark-mock';
import { appUrl } from '@client/src/lib/app-url';
import { getDefaultBucketId } from '@client/src/lib/lark-mock';
import { logger } from '@client/src/lib/lark-mock';
import { showConfirm } from '@client/src/lib/lark-mock';
import { useAuth } from '@client/src/contexts/AuthContext';
import { useNotifications } from '@client/src/contexts/NotificationContext';
import { characterApi, adminApi, modelProviderApi, extractErrorMessage } from '@client/src/api/index';
import { useRechargeStore } from '@client/src/hooks/use-recharge';
import { useAdminUnread } from '@client/src/hooks/use-admin-unread';
import { requestNotificationPermission } from '@client/src/hooks/use-pwa-install';
import type {
  UserInfo,
  Character,
  RechargeRecord,
  AdminAction,
  UserStatus,
  CharacterStatus,
  Feedback,
  FeedbackStatus,
} from '@shared/api.interface';
import {
  USER_STATUS_LABELS,
  CHARACTER_STATUS_LABELS,
  RECHARGE_STATUS_LABELS,
  FEEDBACK_TYPE_LABELS,
  FEEDBACK_STATUS_LABELS,
} from '@shared/api.interface';
import { Input } from '@client/src/components/ui/input';
import { Checkbox } from '@client/src/components/ui/checkbox';
import { Textarea } from '@client/src/components/ui/textarea';
import { MarqueeBannerView } from '@client/src/components/MarqueeBanner';
import { clearBannerCache } from '@client/src/lib/banner';
import { Image } from '@client/src/components/ui/image';
import { loadApiConfigs, clearLegacyApiConfigs } from '@client/src/utils/api-config';
import type { ApiConfig, ApiMode } from '@client/src/utils/api-config';

type ViewKey =
  | 'home'
  | 'stats'
  | 'users'
  | 'characters'
  | 'api'
  | 'qr'
  | 'recharge'
  | 'feedback'
  | 'announcement'
  | 'banner'
  | 'audit'
  | 'invite'
  | 'boost';

interface ModuleCard {
  key: ViewKey;
  icon: React.ReactNode;
  title: string;
  desc: string;
  unreadKey?: 'recharge' | 'feedback' | 'users' | 'characters';
  badge?: number;
}

interface UsageBucket {
  total: number;
  basic: number;
  super: number;
  coins: number;
  revenue: number;
  cost: number;
  profit: number;
}

interface TipStat {
  id: string;
  characterId: string;
  characterName: string;
  type: 'cash' | 'coin';
  amount: number;
  createTime: string;
}

interface TipDayStat {
  count: number;
  cashAmount: number;
  coinAmount: number;
}

interface AdminStats {
  users: { total: number; newToday: number; online: number; dau: number; wau: number };
  today: UsageBucket;
  week: UsageBucket;
  series: Array<{ day: string; visitors?: number; tips?: TipDayStat } & UsageBucket>;
  invites: { total: number; unused: number };
  tips?: { count: number; cashAmount: number; coinAmount: number; list: TipStat[] };
  recharge?: { count: number; amount: number; coins: number };
  visitors: { today: number; last7: number; total: number };
  pricing: { coinsPerYuan: number; basicCoins: number; superCoins: number };
}

type NoticeKind = 'announcement' | 'notice' | 'activity';

interface AdminNotice {
  id: string;
  kind: NoticeKind;
  title: string;
  content: string;
  pinned: boolean;
  createdAt: string;
  userId?: string | null;
  targetNickname?: string | null;
  readCount?: number;
}

const NOTICE_KIND_LABELS: Record<NoticeKind, string> = {
  announcement: '公告',
  notice: '通知',
  activity: '活动',
};

/** 移动端软键盘弹起后，把聚焦的输入框滚到屏幕中间，避免被键盘遮挡 */
const scrollFieldIntoView = (e: React.FocusEvent<HTMLElement>) => {
  const target = e.target as HTMLElement;
  window.setTimeout(() => {
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, 300);
};

const AdminPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, refreshUser } = useAuth();
  const {
    adminPendingCounts,
    fetchAdminPendingCounts,
  } = useNotifications();
  const [currentView, setCurrentView] = useState<ViewKey>('home');

  // 根据路由路径自动切换视图
  useEffect(() => {
    if (location.pathname === '/admin/characters') {
      setCurrentView('characters');
    } else if (location.pathname === '/admin/recharge') {
      setCurrentView('recharge');
    } else if (location.pathname === '/admin/feedback') {
      setCurrentView('feedback');
    } else if (location.pathname === '/admin') {
      setCurrentView('home');
    }
  }, [location.pathname]);

  // ---- Users view ----
  const [userTab, setUserTab] = useState<'all' | 'active' | 'banned'>('all');
  const [userKeyword, setUserKeyword] = useState('');
  const [users, setUsers] = useState<UserInfo[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [coinDialogUserId, setCoinDialogUserId] = useState<string | null>(null);
  const [coinAmount, setCoinAmount] = useState('');
  const [coinRemark, setCoinRemark] = useState('');
  const [batchCoinDialogOpen, setBatchCoinDialogOpen] = useState(false);
  const [batchCoinAmount, setBatchCoinAmount] = useState('');
  const [batchCoinRemark, setBatchCoinRemark] = useState('');
  const [batchBanDialogOpen, setBatchBanDialogOpen] = useState(false);
  const [batchActing, setBatchActing] = useState(false);
  const [myBalanceDialogOpen, setMyBalanceDialogOpen] = useState(false);
  const [myBalanceInput, setMyBalanceInput] = useState('');

  // ---- Banner view ----
  const [bannerLoading, setBannerLoading] = useState(false);
  const [bannerSaving, setBannerSaving] = useState(false);
  const [bannerEnabled, setBannerEnabled] = useState(false);
  const [bannerText, setBannerText] = useState('');
  const [bannerDuration, setBannerDuration] = useState('12');
  const [bannerPages, setBannerPages] = useState({ discover: true, community: true });

  // ---- Characters view ----
  const [charKeyword, setCharKeyword] = useState('');
  const [characters, setCharacters] = useState<Character[]>([]);
  const [charsLoading, setCharsLoading] = useState(false);
  const [selectedCharIds, setSelectedCharIds] = useState<string[]>([]);

  // ---- API settings ----
  const [apiConfigs, setApiConfigs] = useState<ApiConfig[]>([]);
  const [activeApiIds, setActiveApiIds] = useState<Record<ApiMode, string | null>>({
    basic: null,
    super: null,
    phone: null,
  });
  const [apiFormMode, setApiFormMode] = useState<ApiMode>('basic');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [configName, setConfigName] = useState('');
  const [apiUrl, setApiUrl] = useState('https://api.example.com/v1');
  const [apiKey, setApiKey] = useState('');
  const [apiModel, setApiModel] = useState('');
  const [apiTemp, setApiTemp] = useState('');
  const [apiMaxToken, setApiMaxToken] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [testingConn, setTestingConn] = useState(false);
  const apiFormRef = useRef<HTMLDivElement | null>(null);

  const { orders, confirmOrder, rejectOrder } = useRechargeStore();
  const [rechargeTab, setRechargeTab] = useState<'pending' | 'confirmed' | 'rejected'>('pending');
  const [actingId, setActingId] = useState<string | null>(null);
  const { data: unread, clear: clearUnread, triggerVibrate } = useAdminUnread();

  // ---- Feedback view ----
  const [feedbackTab, setFeedbackTab] = useState<'all' | 'pending' | 'replied' | 'closed'>('all');
  const [feedbacks, setFeedbacks] = useState<Feedback[]>([]);
  const [feedbacksLoading, setFeedbacksLoading] = useState(false);
  const [expandedFeedbackId, setExpandedFeedbackId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replyActing, setReplyActing] = useState(false);

  // ---- Announcement view ----
  const [announcements, setAnnouncements] = useState<AdminNotice[]>([]);
  const [announcementsLoading, setAnnouncementsLoading] = useState(false);
  const [announceDialogOpen, setAnnounceDialogOpen] = useState(false);
  const [announceTitle, setAnnounceTitle] = useState('');
  const [announceContent, setAnnounceContent] = useState('');
  const [announceKind, setAnnounceKind] = useState<NoticeKind>('notice');
  const [announcePinned, setAnnouncePinned] = useState(false);
  const [announceActing, setAnnounceActing] = useState(false);

  // ---- QR settings ----
  const [wechatQrUrl, setWechatQrUrl] = useState('');
  const [alipayQrUrl, setAlipayQrUrl] = useState('');
  const [qrUploading, setQrUploading] = useState<'wechat' | 'alipay' | null>(null);
  const wechatFileRef = useRef<HTMLInputElement>(null);
  const alipayFileRef = useRef<HTMLInputElement>(null);

  // ---- Audit ----
  const [auditList, setAuditList] = useState<AdminAction[]>([]);

  // ---- Invite ----
  interface InviteCode {
    code: string;
    status: 'unused' | 'used';
    createdAt: string;
    usedAt?: string;
    usedBy?: string;
  }
  const [inviteCodes, setInviteCodes] = useState<InviteCode[]>([]);
  const [qrVisibleCode, setQrVisibleCode] = useState<string | null>(null);
  const [inviteGenerating, setInviteGenerating] = useState(false);

  // Auth check
  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    if (user.role !== 'admin') {
      toast.error('无管理员权限');
      navigate(-1);
    }
  }, [user, navigate]);

  const refreshApiConfigs = useCallback(async () => {
    try {
      const items = await modelProviderApi.list();
      if (items.length === 0) {
        const legacy = loadApiConfigs();
        if (legacy.length > 0) {
          await modelProviderApi.importLegacy(
            legacy.map((c) => ({ name: c.name, mode: c.mode, baseUrl: c.baseUrl, apiKey: c.apiKey, model: c.model })),
          );
          // 迁移成功后立刻清掉本地明文 Key
          clearLegacyApiConfigs();
        }
      } else {
        // 服务端已有配置，本地残留属于历史数据，直接清理，避免明文 Key 长期留在浏览器
        clearLegacyApiConfigs();
      }
      const list2 = await modelProviderApi.list();
      const cfgList: ApiConfig[] = list2.map((it) => ({
        id: it.id,
        name: it.name,
        mode: it.mode,
        baseUrl: it.baseUrl,
        apiKey: '',
        model: it.model,
        temperature: it.temperature === null ? '' : String(it.temperature),
        maxTokens: it.maxTokens === null ? '' : String(it.maxTokens),
      }));
      setApiConfigs(cfgList);
      const next: Record<ApiMode, string | null> = { basic: null, super: null, phone: null };
      (['basic', 'super', 'phone'] as ApiMode[]).forEach((m) => {
        const activeOne = list2.find((it) => it.mode === m && it.isActive);
        next[m] = activeOne ? activeOne.id : null;
      });
      setActiveApiIds(next);
    } catch (err) {
      toast.error(`加载模型配置失败：${extractErrorMessage(err)}`);
    }
  }, []);

  useEffect(() => {
    refreshApiConfigs();
  }, [refreshApiConfigs]);

  const handleSelectConfig = async (id: string) => {
    const cfg = apiConfigs.find((c: ApiConfig) => c.id === id);
    if (!cfg) return;
    try {
      await modelProviderApi.activate(id);
      await refreshApiConfigs();
      toast.success(`已切换「${cfg.name}」`);
    } catch (err) {
      toast.error(`切换失败：${extractErrorMessage(err)}`);
    }
  };

  const handleNewConfig = (mode: ApiMode = 'basic') => {
    setEditingId(null);
    setApiFormMode(mode);
    setConfigName('');
    setApiUrl('https://api.example.com/v1');
    setApiKey('');
    setApiModel('');
    setApiTemp('');
    setApiMaxToken('');
    window.setTimeout(() => {
      apiFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  const handleEditConfig = (id: string) => {
    const cfg = apiConfigs.find((c: ApiConfig) => c.id === id);
    if (!cfg) return;
    setEditingId(id);
    setApiFormMode(cfg.mode);
    setConfigName(cfg.name);
    setApiUrl(cfg.baseUrl);
    setApiKey('');
    setApiModel(cfg.model);
    setApiTemp(cfg.temperature);
    setApiMaxToken(cfg.maxTokens);
    window.setTimeout(() => {
      apiFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  const handleDeleteConfig = async (id: string) => {
    const cfg = apiConfigs.find((c: ApiConfig) => c.id === id);
    try {
      await modelProviderApi.remove(id);
      await refreshApiConfigs();
      if (editingId === id) {
        handleNewConfig(cfg?.mode ?? apiFormMode);
      }
      toast.success('已删除');
    } catch (err) {
      toast.error(`删除失败：${extractErrorMessage(err)}`);
    }
  };

  // ---- 充值订单（服务端）----
  const [adminOrders, setAdminOrders] = useState<any[]>([]);
  const [orderTab, setOrderTab] = useState<'pending' | 'unpaid' | 'paid'>('pending');
  const [orderKeyword, setOrderKeyword] = useState('');
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [orderActing, setOrderActing] = useState<string | null>(null);
  const [revokeOrderId, setRevokeOrderId] = useState<string | null>(null);
  const [revokeReason, setRevokeReason] = useState('');
  const [revokeActing, setRevokeActing] = useState(false);

  const loadAdminOrders = useCallback(async () => {
    setOrdersLoading(true);
    try {
      const qs = new URLSearchParams();
      qs.set('status', orderTab);
      if (orderKeyword.trim()) qs.set('keyword', orderKeyword.trim());
      const res = await fetch(`/api/admin/orders?${qs.toString()}`, { credentials: 'same-origin' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '加载失败');
      setAdminOrders(Array.isArray(data.items) ? data.items : []);
      await fetchAdminPendingCounts();
    } catch {
      toast.error('订单加载失败');
    } finally {
      setOrdersLoading(false);
    }
  }, [orderTab, orderKeyword, fetchAdminPendingCounts]);

  useEffect(() => {
    if (currentView !== 'recharge') return;
    void loadAdminOrders();
  }, [currentView, loadAdminOrders]);

  // 确认到账：15 秒超时；失败后回查真实状态并可重试一次，避免「服务端成功、客户端断连」误报
  const requestConfirmOrder = async (
    id: string,
  ): Promise<{ already: boolean; coins: number }> => {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 15000);
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(id)}/confirm`, {
        method: 'POST',
        credentials: 'same-origin',
        signal: ctrl.signal,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(String(data?.message || '操作失败'));
      return { already: !!data.already, coins: Number(data.coins || 0) };
    } finally {
      window.clearTimeout(timer);
    }
  };

  const fetchOrderStatus = async (id: string): Promise<string> => {
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(id)}`, {
        credentials: 'same-origin',
      });
      const data = await res.json().catch(() => ({}));
      return String(data?.order?.status || '');
    } catch {
      return '';
    }
  };

  const handleConfirmOrder = async (id: string) => {
    if (orderActing === id) return;
    setOrderActing(id);
    try {
      const r = await requestConfirmOrder(id);
      toast.success(r.already ? '该订单已确认过' : `已到账 ${r.coins} 币`);
    } catch {
      let status = await fetchOrderStatus(id);
      if (status !== 'paid') {
        try {
          const r2 = await requestConfirmOrder(id);
          toast.success(r2.already ? '该订单已确认过' : `已到账 ${r2.coins} 币`);
          status = 'paid';
        } catch {
          status = await fetchOrderStatus(id);
        }
      }
      if (status === 'paid') {
        toast.success('已确认到账（网络波动，实际已完成）');
      } else {
        toast.error('网络异常，操作未完成，请重试');
      }
    } finally {
      await loadAdminOrders();
      setOrderActing(null);
    }
  };

  const handleRejectOrder = async (id: string) => {
    setOrderActing(id);
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(id)}/reject`, {
        method: 'POST',
        credentials: 'same-origin',
      });
      if (!res.ok) throw new Error('操作失败');
      toast.success('已驳回');
      await loadAdminOrders();
    } catch {
      toast.error('操作失败');
    } finally {
      setOrderActing(null);
    }
  };

  const handleRevokeOrder = async () => {
    if (!revokeOrderId || revokeActing) return;
    const reason = revokeReason.trim();
    if (!reason) {
      toast.error('请输入撤销理由');
      return;
    }
    setRevokeActing(true);
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(revokeOrderId)}/revoke`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ reason }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '撤销失败');
      toast.success(`已撤销订单，回收 ${Number(data.recovered || 0)} 币`);
      setRevokeOrderId(null);
      setRevokeReason('');
      await loadAdminOrders();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setRevokeActing(false);
    }
  };

  const loadUsers = useCallback(async (silent = false) => {
    if (!silent) setUsersLoading(true);
    try {
      const res = await fetch('/api/admin/users', { credentials: 'same-origin' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '加载失败');
      setUsers(Array.isArray(data.items) ? (data.items as UserInfo[]) : []);
      if (!silent) setSelectedUserIds([]);
    } catch (err) {
      if (!silent) toast.error(extractErrorMessage(err));
    } finally {
      if (!silent) setUsersLoading(false);
    }
  }, []);

  const loadCharacters = useCallback(async () => {
    setCharsLoading(true);
    try {
      const res = await characterApi.list({ page: 1, pageSize: 200, scope: 'all' });
      setCharacters(res.items as Character[]);
      setSelectedCharIds([]);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setCharsLoading(false);
    }
  }, []);

  const handleImportLocalCharacters = async () => {
    let items: unknown[] = [];
    try {
      const raw = localStorage.getItem('mock_characters');
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) items = parsed;
    } catch {
      items = [];
    }
    if (items.length === 0) {
      toast.info('这个浏览器里没有可导入的旧角色');
      return;
    }
    try {
      const res = await characterApi.importLocal(items);
      toast.success(`已导入 ${res.imported} 个角色`);
      await loadCharacters();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const recharges = orders.filter((r) => r.status === rechargeTab);
  const rechargesLoading = false;
  const pendingCount = orders.filter((r: RechargeRecord) => r.status === 'pending').length;

  // 用户列表客户端过滤：状态 Tab + 关键词（昵称 / ID，忽略大小写）
  const filteredUsers = useMemo(() => {
    const kw = userKeyword.trim().toLowerCase();
    return users.filter((u) => {
      if (userTab !== 'all' && u.status !== userTab) return false;
      if (!kw) return true;
      return (
        u.nickname.toLowerCase().includes(kw) ||
        u.id.toLowerCase().includes(kw) ||
        (u.shortId || '').toLowerCase().includes(kw)
      );
    });
  }, [users, userTab, userKeyword]);

  const filteredFeedbacks = useMemo(
    () => feedbackTab === 'all'
      ? feedbacks
      : feedbacks.filter((feedback) => feedback.status === feedbackTab),
    [feedbacks, feedbackTab],
  );

  const loadFeedbacks = useCallback(async () => {
    setFeedbacksLoading(true);
    try {
      const status = feedbackTab === 'all' ? undefined : feedbackTab;
      const res = await adminApi.feedbacks({
        page: 1,
        pageSize: 50,
        status,
      });
      setFeedbacks(res.items);
      await fetchAdminPendingCounts();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setFeedbacksLoading(false);
    }
  }, [feedbackTab, fetchAdminPendingCounts]);

  const loadAnnouncements = useCallback(async () => {
    setAnnouncementsLoading(true);
    try {
      const res = await fetch('/api/admin/notices', { credentials: 'same-origin' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '加载失败');
      setAnnouncements(Array.isArray(data.items) ? data.items : []);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setAnnouncementsLoading(false);
    }
  }, []);

  const loadSettings = useCallback(() => {
    void fetch('/api/settings/public')
      .then((r) => r.json())
      .then((data) => {
        setWechatQrUrl(data.wxQr || '');
        setAlipayQrUrl(data.zfbQr || '');
      })
      .catch(() => {});
  }, []);

  const loadAudit = useCallback(async () => {
    try {
      const res = await adminApi.settings();
      setAuditList(
        res.map((s, i) => ({
          id: s.id,
          adminId: 'admin_01',
          adminName: '系统管理员',
          actionType: s.settingKey,
          targetType: s.settingType,
          targetId: s.id,
          detail: s.description,
          createdAt: new Date(Date.now() - i * 3600000).toISOString(),
        })),
      );
    } catch {
      setAuditList([]);
    }
  }, []);

  const loadInviteCodes = useCallback(async () => {
    try {
      const res = await fetch('/api/invites');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      setInviteCodes(Array.isArray(data.items) ? (data.items as InviteCode[]) : []);
    } catch {
      setInviteCodes([]);
      toast.error('邀请码服务异常，请稍后重试');
    }
  }, []);

  // ---- 数据看板 ----
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [rangeStart, setRangeStart] = useState<string>('');
  const [rangeEnd, setRangeEnd] = useState<string>('');
  const [quickKind, setQuickKind] = useState<'today' | '7d' | '30d' | '180d' | '365d' | ''>('');

  const loadStats = useCallback(async (opts?: { start?: string; end?: string }) => {
    setStatsLoading(true);
    try {
      const params = new URLSearchParams();
      if (opts?.start) params.set('start', opts.start);
      if (opts?.end) params.set('end', opts.end);
      const qs = params.toString();
      const res = await fetch(`/api/admin/stats${qs ? `?${qs}` : ''}`, { credentials: 'same-origin' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setStats(data as AdminStats);
    } catch {
      toast.error('统计数据加载失败，请稍后重试');
    } finally {
      setStatsLoading(false);
    }
  }, []);

  // 快捷区间：今日 / 近 7 天 / 近 30 天 / 近半年 / 近一年
  const applyQuickRange = (kind: 'today' | '7d' | '30d' | '180d' | '365d') => {
    const fmt = (d: Date) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };
    const end = fmt(new Date());
    let start = end;
    if (kind === '7d') start = fmt(new Date(Date.now() - 6 * 86400000));
    if (kind === '30d') start = fmt(new Date(Date.now() - 29 * 86400000));
    if (kind === '180d') start = fmt(new Date(Date.now() - 179 * 86400000));
    if (kind === '365d') start = fmt(new Date(Date.now() - 364 * 86400000));
    setRangeStart(start);
    setRangeEnd(end);
    setQuickKind(kind);
    loadStats({ start, end });
  };

  // 手动选起止日期
  const onRangeChange = (which: 'start' | 'end', val: string) => {
    const next = { start: rangeStart, end: rangeEnd };
    next[which] = val;
    setRangeStart(next.start);
    setRangeEnd(next.end);
    setQuickKind('');
    if (next.start && next.end && next.start <= next.end) {
      loadStats({ start: next.start, end: next.end });
    }
  };

  // 前端导出 CSV，不调后端
  const exportStatsCsv = () => {
    try {
      if (!stats || !stats.series.length) {
        toast.error('暂无数据可导出');
        return;
      }
      const fmtMoney = (n: number) =>
        Math.abs(n) > 0 && Math.abs(n) < 1 ? `¥${n.toFixed(3)}` : `¥${n.toFixed(2)}`;
      const header = ['日期', '访客数', '对话次数', '消耗币', '折算金额', '赞赏笔数', '现金赞赏', '币赞赏'];
      const lines = [header.join(',')];
      for (const d of stats.series) {
        const row = [
          d.day,
          String(d.visitors ?? 0),
          String(d.total),
          String(d.coins),
          fmtMoney(d.revenue),
          String(d.tips?.count ?? 0),
          fmtMoney(d.tips?.cashAmount ?? 0),
          String(d.tips?.coinAmount ?? 0),
        ];
        lines.push(row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','));
      }
      const start = rangeStart || stats.series[0]?.day || '';
      const end = rangeEnd || stats.series[stats.series.length - 1]?.day || '';
      const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `看板_${start}_${end}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('已导出明细');
    } catch {
      toast.error('导出失败，请稍后重试');
    }
  };

  const generateInviteCode = async () => {
    if (inviteGenerating) return;
    setInviteGenerating(true);
    try {
      const res = await fetch('/api/invites/generate', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error('生成失败');
      setInviteCodes(Array.isArray(data.items) ? (data.items as InviteCode[]) : []);
      toast.success('已生成新邀请码');
    } catch {
      toast.error('生成失败，请重试');
    } finally {
      setInviteGenerating(false);
    }
  };

  const copyInviteCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success('已复制邀请码');
    } catch {
      toast.error('复制失败');
    }
  };

  const copyInviteLink = async (code: string) => {
    try {
      const url = buildInviteLink(code);
      await navigator.clipboard.writeText(url);
      toast.success('已复制邀请链接');
    } catch {
      toast.error('复制失败');
    }
  };

  const toggleQrCode = (code: string) => {
    setQrVisibleCode((prev) => (prev === code ? null : code));
  };

  const buildInviteLink = (code: string): string => {
    return appUrl(`/register?invite=${code}`);
  };

  const loadBanner = useCallback(async () => {
    setBannerLoading(true);
    try {
      const res = await fetch('/api/admin/banner', { credentials: 'same-origin' });
      const data: any = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '加载失败');
      const cfg = data?.config || {};
      setBannerEnabled(cfg.enabled === true);
      setBannerText((cfg.items || []).join('\n'));
      setBannerDuration(String(cfg.duration ?? 12));
      setBannerPages({
        discover: cfg?.pages?.discover !== false,
        community: cfg?.pages?.community !== false,
      });
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setBannerLoading(false);
    }
  }, []);

  const persistBanner = async (enabled: boolean): Promise<boolean> => {
    const items = bannerText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 20);
    if (!bannerPages.discover && !bannerPages.community) {
      toast.error('请至少选择一个展示位置');
      return false;
    }
    if (enabled && items.length === 0) {
      toast.error('请至少填写一条弹幕');
      return false;
    }
    setBannerSaving(true);
    try {
      const res = await fetch('/api/admin/banner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          enabled,
          items,
          duration: Number(bannerDuration) || 12,
          pages: bannerPages,
        }),
      });
      const data: any = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '保存失败');
      clearBannerCache();
      toast.success(enabled ? '横幅已启用' : '横幅已关闭');
      return true;
    } catch (err) {
      toast.error(extractErrorMessage(err));
      return false;
    } finally {
      setBannerSaving(false);
    }
  };

  const handleSaveBanner = async () => {
    await persistBanner(bannerEnabled);
  };

  // 点「启用 / 关闭」立即写库生效，失败则回滚按钮状态
  const handleBannerSwitch = async (next: boolean) => {
    if (next === bannerEnabled) return;
    setBannerEnabled(next);
    const ok = await persistBanner(next);
    if (!ok) setBannerEnabled(!next);
  };

  useEffect(() => {
    if (user?.role !== 'admin') return;
    if (currentView === 'users') loadUsers();
    else if (currentView === 'characters') loadCharacters();
    else if (currentView === 'boost') { void loadBoost(); void loadFeedBoost(); }
    else if (currentView === 'feedback') loadFeedbacks();
    else if (currentView === 'announcement') loadAnnouncements();
    else if (currentView === 'banner') loadBanner();
    else if (currentView === 'qr') loadSettings();
    else if (currentView === 'audit') loadAudit();
    else if (currentView === 'invite') loadInviteCodes();
    else if (currentView === 'stats') loadStats();
  }, [
    currentView,
    user?.role,
    loadUsers,
    loadCharacters,
    loadFeedbacks,
    loadAnnouncements,
    loadBanner,
    loadSettings,
    loadAudit,
    loadInviteCodes,
    loadStats,
  ]);

  useEffect(() => {
    const onVisible = (): void => {
      if (document.visibilityState === 'visible' && user?.role === 'admin') {
        if (currentView === 'characters') void loadCharacters();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [currentView, user?.role, loadCharacters]);

  // 用户管理页每 30 秒静默刷新一次，让在线/离线状态及时变化（不清空勾选）
  useEffect(() => {
    if (user?.role !== 'admin' || currentView !== 'users') return;
    const refresh = () => {
      if (document.visibilityState === 'visible') void loadUsers(true);
    };
    const timer = window.setInterval(refresh, 30_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [currentView, user?.role, loadUsers]);

  useEffect(() => {
    if (user?.role !== 'admin') return;
    const total = unread.recharge + unread.feedback + unread.users + unread.characters;
    if (total > 0) triggerVibrate();
  }, [user?.role]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!user || user.role !== 'admin') return null;

  const [boostRows, setBoostRows] = useState<
    Array<{
      id: string;
      name: string;
      realViews: number;
      realLikes: number;
      realFollowers: number;
      realTips: number;
      boostViews: number | string;
      boostLikes: number | string;
      boostFollowers: number | string;
      boostTips: number | string;
    }>
  >([]);
  const [boostLoading, setBoostLoading] = useState(false);
  const [boostKeyword, setBoostKeyword] = useState('');
  const [boostSavingId, setBoostSavingId] = useState<string | null>(null);
  const [boostComments, setBoostComments] = useState<
    Record<string, Array<{ id: string; nickname: string; content: string; createdAt: string }>>
  >({});
  const [commentDraft, setCommentDraft] = useState<
    Record<string, { nickname: string; content: string }>
  >({});
  const [commentsOpen, setCommentsOpen] = useState<Record<string, boolean>>({});
  const [boostTab, setBoostTab] = useState<'character' | 'feed'>('character');
  const [timeEdit, setTimeEdit] = useState<{
    kind: 'character' | 'feed';
    rowId: string;
    commentId: string;
    value: string;
  } | null>(null);
  const [feedBoostRows, setFeedBoostRows] = useState<
    Array<{
      id: string;
      excerpt: string;
      authorName: string;
      pinned: boolean;
      realLikes: number;
      realComments: number;
      boostLikes: number | string;
      boostComments: number | string;
    }>
  >([]);
  const [feedBoostLoading, setFeedBoostLoading] = useState(false);
  const [feedBoostSavingId, setFeedBoostSavingId] = useState<string | null>(null);
  const [feedBoostComments, setFeedBoostComments] = useState<
    Record<string, Array<{ id: string; nickname: string; content: string; createdAt: string }>>
  >({});
  const [feedCommentDraft, setFeedCommentDraft] = useState<
    Record<string, { nickname: string; content: string }>
  >({});
  const [feedCommentsOpen, setFeedCommentsOpen] = useState<Record<string, boolean>>({});

  const modules: ModuleCard[] = [
    { key: 'stats', icon: <BarChart3 className="w-5 h-5" />, title: '数据看板', desc: '用户、活跃与消耗' },
    { key: 'users', icon: <Users className="w-5 h-5" />, title: '用户管理', desc: '查看与管理用户', unreadKey: 'users' },
    { key: 'characters', icon: <Sparkles className="w-5 h-5" />, title: '角色管理', desc: '上下架与编辑角色', unreadKey: 'characters' },
    { key: 'boost', icon: <Activity className="w-5 h-5" />, title: '展示数据', desc: '虚拟浏览 / 点赞 / 粉丝' },
    { key: 'feedback', icon: <MessageSquare className="w-5 h-5" />, title: '反馈处理', desc: '处理用户反馈', badge: adminPendingCounts.feedbacks },
    { key: 'announcement', icon: <Megaphone className="w-5 h-5" />, title: '官方通知', desc: '发布置顶 / 通知 / 活动' },
    { key: 'banner', icon: <ScrollText className="w-5 h-5" />, title: '横幅弹幕', desc: '首页 / 社区滚动条' },
    { key: 'api', icon: <Settings className="w-5 h-5" />, title: 'API 设置', desc: '配置模型与接口' },
    { key: 'qr', icon: <QrCode className="w-5 h-5" />, title: '收款码设置', desc: '微信/支付宝收款码' },
    { key: 'recharge', icon: <Wallet className="w-5 h-5" />, title: '充值审核', desc: '审核充值订单', badge: adminPendingCounts.orders },
    { key: 'invite', icon: <Ticket className="w-5 h-5" />, title: '专属邀请', desc: '生成与管理邀请码' },
  ];

  const handleUpdateStatus = async (userId: string, status: UserStatus) => {
    setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, status } : u)));
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '操作失败');
      toast.success('操作成功');
    } catch (err) {
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, status: u.status } : u)));
      toast.error(extractErrorMessage(err));
      await loadUsers();
    }
  };

  const handleCoinSubmit = async () => {
    if (!coinDialogUserId) return;
    const amt = Number(coinAmount);
    if (isNaN(amt) || amt === 0) {
      toast.error('请输入有效数量');
      return;
    }
    const remark = coinRemark.trim();
    // 本地乐观更新：余额累加 + 记录备注
    setUsers((prev) =>
      prev.map((u) =>
        u.id === coinDialogUserId
          ? { ...u, coins: u.coins + amt, remark: remark || u.remark }
          : u,
      ),
    );
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(coinDialogUserId)}/coins`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ delta: amt }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '操作失败');
      toast.success(amt > 0 ? `已发放 ${amt} 币` : `已扣除 ${Math.abs(amt)} 币`);
      setCoinDialogUserId(null);
      setCoinAmount('');
      setCoinRemark('');
      await loadUsers();
    } catch (err) {
      setUsers((prev) =>
        prev.map((u) =>
          u.id === coinDialogUserId ? { ...u, coins: u.coins - amt, remark: undefined } : u,
        ),
      );
      toast.error(extractErrorMessage(err));
    }
  };

  const handleToggleUserSelect = (id: string) => {
    setSelectedUserIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleSelectAll = () => {
    const ids = filteredUsers.map((u) => u.id);
    const allIn = ids.length > 0 && ids.every((id) => selectedUserIds.includes(id));
    setSelectedUserIds(allIn ? [] : ids);
  };

  const copyToClipboard = async (text: string, label: string) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      toast.success(`${label}已复制`);
    } catch {
      toast.error('复制失败，请手动选择复制');
    }
  };

  const handleBatchStatus = async (status: 'active' | 'banned' | 'muted') => {
    if (selectedUserIds.length === 0) {
      toast.info('请先勾选用户');
      return;
    }
    const label = status === 'muted' ? '禁言' : status === 'banned' ? '封禁' : '解封';
    if (!(await showConfirm(`确定要对选中的 ${selectedUserIds.length} 位用户执行「${label}」吗？`))) return;
    try {
      const res = await fetch('/api/admin/users/batch-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ ids: selectedUserIds, status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '操作失败');
      toast.success(`已${label} ${data.updated} 位用户`);
      setSelectedUserIds([]);
      await loadUsers();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleResetPasswordSelected = async () => {
    if (selectedUserIds.length !== 1) {
      toast.info('重置密码请只勾选 1 位用户');
      return;
    }
    const targetId = selectedUserIds[0];
    const target = users.find((u) => u.id === targetId);
    const pwd = window.prompt(`给「${target?.nickname || targetId}」设置临时密码（至少 6 位）`);
    if (!pwd) return;
    if (pwd.length < 6) {
      toast.error('临时密码至少 6 位');
      return;
    }
    try {
      const res = await fetch(
        `/api/admin/users/${encodeURIComponent(targetId)}/reset-password`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ password: pwd }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '重置失败');
      toast.success(`已重置，临时密码：${pwd}（请转告用户）`, { duration: 8000 });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '重置失败');
    }
  };

  const handleBatchGrantCoins = async () => {
    const amt = Number(batchCoinAmount);
    if (isNaN(amt) || amt === 0) {
      toast.error('请输入有效数量');
      return;
    }
    if (selectedUserIds.length === 0) {
      toast.error('请先选择用户');
      return;
    }
    setBatchActing(true);
    try {
      const res = await fetch('/api/admin/users/batch-coins', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ ids: selectedUserIds, delta: amt }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '操作失败');
      toast.success(`已向 ${data.updated} 位用户${amt > 0 ? '发放' : '扣除'} ${Math.abs(amt)} 币`);
      setBatchCoinDialogOpen(false);
      setBatchCoinAmount('');
      setSelectedUserIds([]);
      await loadUsers();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setBatchActing(false);
    }
  };

  const handleBatchBan = () => {
    if (selectedUserIds.length === 0) {
      toast.error('请先选择用户');
      return;
    }
    setBatchBanDialogOpen(true);
  };

  const confirmBatchBan = async () => {
    try {
      const res = await fetch('/api/admin/users/batch-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ ids: selectedUserIds, status: 'banned' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '操作失败');
      toast.success(`已封禁 ${data.updated} 位用户`);
      setSelectedUserIds([]);
      setBatchBanDialogOpen(false);
      await loadUsers();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleCharStatus = async (id: string, status: CharacterStatus) => {
    try {
      await adminApi.updateCharacterStatus(id, status);
      toast.success('操作成功');
      loadCharacters();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleCharDelete = async (id: string) => {
    if (!await showConfirm('确定要删除该角色吗？此操作不可撤销。')) return;
    try {
      await adminApi.deleteCharacter(id);
      toast.success('已删除');
      loadCharacters();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleToggleCharSelect = (id: string) => {
    setSelectedCharIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleSelectAllChars = () => {
    if (selectedCharIds.length === characters.length && characters.length > 0) {
      setSelectedCharIds([]);
    } else {
      setSelectedCharIds(characters.map((c) => c.id));
    }
  };

  const handleBatchActivateChars = async () => {
    if (selectedCharIds.length === 0) return;
    try {
      const res = await adminApi.batchActivateCharacters(selectedCharIds);
      toast.success(`已批量上架 ${res.updated} 个角色`);
      setSelectedCharIds([]);
      loadCharacters();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleBatchDeactivateChars = async () => {
    if (selectedCharIds.length === 0) return;
    try {
      const res = await adminApi.batchDeactivateCharacters(selectedCharIds);
      toast.success(`已批量下架 ${res.updated} 个角色`);
      setSelectedCharIds([]);
      loadCharacters();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleBatchDeleteChars = async () => {
    if (selectedCharIds.length === 0) return;
    try {
      const res = await adminApi.batchDeleteCharacters(selectedCharIds);
      toast.success(`已批量删除 ${res.updated} 个角色`);
      setSelectedCharIds([]);
      loadCharacters();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleConfirmRecharge = (id: string) => {
    setActingId(id);
    try {
      confirmOrder(id);
      toast.success('已确认到账');
    } finally {
      setActingId(null);
    }
  };

  const handleRejectRecharge = (id: string) => {
    setActingId(id);
    try {
      rejectOrder(id);
      toast.success('已拒绝');
    } finally {
      setActingId(null);
    }
  };

  const handleToggleFeedback = (f: Feedback) => {
    if (expandedFeedbackId === f.id) {
      setExpandedFeedbackId(null);
      return;
    }
    setExpandedFeedbackId(f.id);
    setReplyText(f.reply || '');
  };

  const handleReplyFeedback = async (id: string, status: 'replied' | 'closed') => {
    if (replyActing) return;
    if (!replyText.trim()) {
      toast.error('请输入回复内容');
      return;
    }
    setReplyActing(true);
    try {
      await adminApi.replyFeedback(id, status, replyText);
      toast.success(status === 'replied' ? '已回复' : '已关闭');
      setReplyText('');
      setExpandedFeedbackId(null);
      loadFeedbacks();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setReplyActing(false);
    }
  };

  const handleCreateAnnouncement = async () => {
    if (!announceTitle.trim() || !announceContent.trim()) {
      toast.error('标题和内容不能为空');
      return;
    }
    setAnnounceActing(true);
    try {
      const res = await fetch('/api/admin/notices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          kind: announceKind,
          pinned: announcePinned,
          title: announceTitle.trim(),
          content: announceContent.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '发布失败');
      toast.success('已发布');
      setAnnounceDialogOpen(false);
      setAnnounceTitle('');
      setAnnounceContent('');
      setAnnounceKind('notice');
      setAnnouncePinned(false);
      loadAnnouncements();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setAnnounceActing(false);
    }
  };

  const handleDeleteAnnouncement = async (id: string, title: string) => {
    const confirmed = await showConfirm(`确定要删除通知「${title}」吗？`);
    if (!confirmed) return;
    try {
      const res = await fetch(`/api/admin/notices/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '删除失败');
      toast.success('已删除');
      loadAnnouncements();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleTogglePinNotice = async (item: AdminNotice) => {
    const next = !item.pinned;
    try {
      const res = await fetch(`/api/admin/notices/${encodeURIComponent(item.id)}/pin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ pinned: next }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '操作失败');
      toast.success(next ? '已置顶' : '已取消置顶');
      loadAnnouncements();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleUploadQr = async (type: 'wechat' | 'alipay', file: File) => {
    setQrUploading(type);
    try {
      const { uploadImage } = await import('@client/src/lib/upload');
      const url = await uploadImage(file, {}, 'qrcode');
      const key = type === 'wechat' ? 'wx_qr' : 'zfb_qr';
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ key, value: url }),
      });
      if (!res.ok) throw new Error('保存失败');
      if (type === 'wechat') setWechatQrUrl(url);
      else setAlipayQrUrl(url);
      toast.success('上传成功');
    } catch (err) {
      logger.error('收款码保存失败', err);
      toast.error('保存失败，请重试');
    } finally {
      setQrUploading(null);
    }
  };

  const handleDeleteQr = async (type: 'wechat' | 'alipay') => {
    const key = type === 'wechat' ? 'wx_qr' : 'zfb_qr';
    try {
      await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ key, value: '' }),
      });
    } catch {
      /* ignore */
    }
    if (type === 'wechat') setWechatQrUrl('');
    else setAlipayQrUrl('');
    toast.success('已删除');
  };

  const handleTestConnection = async () => {
    if (!apiUrl.trim()) {
      toast.error('请填写接口地址');
      return;
    }
    if (!apiModel.trim()) {
      toast.error('请填写模型名');
      return;
    }
    if (editingId) {
      setTestingConn(true);
      try {
        const r = await modelProviderApi.test(editingId);
        if (r.ok) {
          toast.success('连接成功');
        } else {
          toast.error(`连接失败（HTTP ${r.status}）：${r.snippet.slice(0, 80)}`);
        }
      } catch (err) {
        toast.error(`连接失败：${extractErrorMessage(err)}`);
      } finally {
        setTestingConn(false);
      }
      return;
    }
    if (!apiKey.trim()) {
      toast.error('请填写 API Key');
      return;
    }
    setTestingConn(true);
    try {
      let url = apiUrl.trim();
      if (!url.endsWith('/chat/completions')) {
        url = url.replace(/\/?$/, '') + '/chat/completions';
      }
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: apiModel,
          messages: [{ role: 'user', content: '你好' }],
          max_tokens: 10,
        }),
      });
      if (!res.ok) {
        let errMsg = `请求失败（HTTP ${res.status}）`;
        try {
          const errData = await res.json();
          const detail = errData.error?.message || errData.message || JSON.stringify(errData);
          if (detail) errMsg += `：${detail}`;
        } catch {
          // ignore
        }
        throw new Error(errMsg);
      }
      toast.success('连接成功');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '未知错误';
      toast.error(`连接失败：${msg}`);
    } finally {
      setTestingConn(false);
    }
  };

  const handleSaveSettings = async () => {
    if (!configName.trim()) {
      toast.error('请填写配置名称');
      return;
    }
    if (!apiUrl.trim()) {
      toast.error('请填写接口地址');
      return;
    }
    if (!editingId && !apiKey.trim()) {
      toast.error('请填写 API Key');
      return;
    }
    if (!apiModel.trim()) {
      toast.error('请填写模型名');
      return;
    }
    const tempValue = apiTemp.trim() === '' ? null : Number(apiTemp);
    const maxTokenValue = apiMaxToken.trim() === '' ? null : Number(apiMaxToken);
    if (tempValue !== null && (!Number.isFinite(tempValue) || tempValue < 0 || tempValue > 1.2)) {
      toast.error('温度需在 0~1.2 之间，留空则自动');
      return;
    }
    if (maxTokenValue !== null && (!Number.isFinite(maxTokenValue) || maxTokenValue < 1 || maxTokenValue > 2048)) {
      toast.error('最大 Token 需在 1~2048 之间，留空则自动');
      return;
    }
    try {
      if (editingId) {
        await modelProviderApi.update(editingId, {
          name: configName.trim(),
          baseUrl: apiUrl.trim(),
          apiKey: apiKey.trim() || undefined,
          model: apiModel.trim(),
          temperature: tempValue,
          maxTokens: maxTokenValue === null ? null : Math.round(maxTokenValue),
        });
      } else {
        await modelProviderApi.create({
          name: configName.trim(),
          mode: apiFormMode,
          baseUrl: apiUrl.trim(),
          apiKey: apiKey.trim(),
          model: apiModel.trim(),
          temperature: tempValue,
          maxTokens: maxTokenValue === null ? null : Math.round(maxTokenValue),
        });
      }
      setEditingId(null);
      handleNewConfig(apiFormMode);
      await refreshApiConfigs();
      toast.success('保存成功');
    } catch (err) {
      toast.error(`保存失败：${extractErrorMessage(err)}`);
    }
  };

  const formatTime = (iso: string): string => {
    const d = new Date(iso);
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const h = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${d.getFullYear()}-${m}-${day} ${h}:${min}`;
  };

  const isUserOnline = (lastSeenAt?: number): boolean =>
    Boolean(lastSeenAt && Date.now() - lastSeenAt < 5 * 60 * 1000);

  const statusBadgeClass = (status: FeedbackStatus): string => {
    switch (status) {
      case 'pending':
        return 'bg-gold-light text-gold-foreground';
      case 'replied':
        return 'bg-success/10 text-success';
      case 'closed':
        return 'bg-muted text-muted-foreground';
      default:
        return 'bg-muted text-muted-foreground';
    }
  };

  // ================== RENDER ==================

  const renderHeader = (title: string, backTo: ViewKey = 'home') => (
    <header className="flex items-center justify-between px-4 h-12 flex-shrink-0 bg-background dark:bg-gray-900">
      <button
        onClick={() => setCurrentView(backTo)}
        className="w-9 h-9 flex items-center justify-center text-muted-foreground dark:text-gray-400"
        aria-label="返回"
      >
        <ArrowLeft className="w-5 h-5" />
      </button>
      <h1 className="font-display text-[18px] text-primary font-bold">{title}</h1>
      <div className="w-9" />
    </header>
  );

  const renderInvite = () => (
    <>
      {renderHeader('专属邀请')}
      <div className="flex-1 overflow-y-auto p-4">
        <button
          type="button"
          onClick={generateInviteCode}
          disabled={inviteGenerating}
          className="w-full h-12 rounded-full text-white font-semibold text-sm shadow-md active:scale-[0.98] transition-transform disabled:opacity-60"
          style={{
            background: 'linear-gradient(135deg, hsl(0, 0%, 45%) 0%, hsl(0, 0%, 28%) 100%)',
          }}
        >
          {inviteGenerating ? '生成中...' : '生成新邀请码'}
        </button>

        <div className="mt-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-sm text-foreground">邀请码记录</h3>
            <span className="text-xs text-muted-foreground">
              共 {inviteCodes.length} 个 · 未使用 {inviteCodes.filter((c) => c.status === 'unused').length} 个
            </span>
          </div>
          {inviteCodes.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground text-sm bg-card rounded-2xl">
              暂无邀请码，点上方按钮生成
            </div>
          ) : (
            inviteCodes.map((item) => (
              <div
                key={item.code}
                className="bg-card rounded-2xl p-4 shadow-sm"
              >
                <div className="flex items-center justify-between mb-3">
                  <div
                    className={`font-display text-2xl font-bold tracking-wider tnum ${
                      item.status === 'unused' ? 'text-primary' : 'text-muted-foreground line-through'
                    }`}
                  >
                    {item.code}
                  </div>
                  <span
                    className="px-2 py-0.5 rounded-full text-[11px] font-medium"
                    style={
                      item.status === 'unused'
                        ? { background: 'hsl(42, 70%, 85%)', color: 'hsl(42, 70%, 30%)' }
                        : { background: 'hsl(210, 16%, 90%)', color: 'hsl(215, 16%, 40%)' }
                    }
                  >
                    {item.status === 'unused' ? '未使用' : '已使用'}
                  </span>
                </div>
                <div className="text-xs text-muted-foreground mb-3">
                  生成时间：{formatTime(item.createdAt)}
                  {item.status === 'used' && (
                    <span className="block mt-1">
                      使用人：{item.usedBy || '未知用户'}
                      {item.usedAt ? ` · ${formatTime(item.usedAt)}` : ''}
                    </span>
                  )}
                </div>
                {item.status === 'unused' && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => copyInviteCode(item.code)}
                      className="flex-1 h-9 rounded-full text-xs font-medium bg-muted hover:bg-muted/80 text-foreground transition-colors"
                    >
                      复制数字
                    </button>
                    <button
                      type="button"
                      onClick={() => copyInviteLink(item.code)}
                      className="flex-1 h-9 rounded-full text-xs font-medium text-white transition-colors"
                      style={{ background: 'linear-gradient(135deg, hsl(0, 0%, 45%) 0%, hsl(0, 0%, 28%) 100%)' }}
                    >
                      复制链接
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleQrCode(item.code)}
                      className="flex-1 h-9 rounded-full text-xs font-medium border border-border text-foreground hover:bg-muted/50 transition-colors"
                    >
                      {qrVisibleCode === item.code ? '收起二维码' : '生成二维码'}
                    </button>
                  </div>
                )}
                {item.status === 'unused' && qrVisibleCode === item.code && (
                  <div className="mt-4 flex flex-col items-center">
                    <Image
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(buildInviteLink(item.code))}`}
                      alt={`邀请码 ${item.code} 二维码`}
                      width={150}
                      height={150}
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = 'none';
                        const parent = (e.target as HTMLImageElement).parentElement;
                        if (parent) {
                          const fallback = document.createElement('div');
                          fallback.className = 'text-xs text-muted-foreground mt-2';
                          fallback.textContent = '二维码加载失败';
                          parent.appendChild(fallback);
                        }
                      }}
                    />
                    <p className="text-[11px] text-muted-foreground mt-2 break-all text-center max-w-[200px]">
                      {buildInviteLink(item.code)}
                    </p>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </>
  );

  const renderStats = () => {
    const s = stats;
    // 小于 1 元时显示 3 位小数，避免 0.015 被四舍五入成 0.02
    const money = (n: number) => (Math.abs(n) > 0 && Math.abs(n) < 1 ? `¥${n.toFixed(3)}` : `¥${n.toFixed(2)}`);
    const fmtTipTime = (v: string) => {
      try {
        const d = new Date(v);
        if (Number.isNaN(d.getTime())) return v;
        return d.toLocaleString('zh-CN', {
          timeZone: 'Asia/Shanghai',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        });
      } catch {
        return v;
      }
    };
    const maxTotal = s ? Math.max(1, ...s.series.map((d) => d.total)) : 1;
    const profitRate = s && s.today.revenue > 0 ? Math.round((s.today.profit / s.today.revenue) * 100) : 0;

    const card = (label: string, value: string, sub?: string, accent?: boolean) => (
      <div className="bg-card rounded-2xl p-3.5 shadow-sm">
        <div className="text-[11px] text-muted-foreground dark:text-gray-400">{label}</div>
        <div className={`font-display font-bold tnum mt-1 ${accent ? 'text-[22px]' : 'text-xl'} text-foreground`}>
          {value}
        </div>
        {sub && <div className="text-[11px] text-muted-foreground mt-0.5">{sub}</div>}
      </div>
    );

    const rangeText = rangeStart && rangeEnd ? `${rangeStart} 至 ${rangeEnd}` : '';
    const rangeVisitors = s ? s.series.reduce((acc, d) => acc + (d.visitors || 0), 0) : 0;

    // 四列小卡片，窄屏也放得下
    const mini = (label: string, value: string, sub?: string) => (
      <div className="rounded-2xl bg-card p-2.5 shadow-sm">
        <div className="text-[10px] leading-4 text-muted-foreground dark:text-gray-400">{label}</div>
        <div className="font-display mt-0.5 text-lg font-bold tnum leading-6 text-foreground">{value}</div>
        {sub && <div className="text-[10px] leading-4 text-muted-foreground">{sub}</div>}
      </div>
    );

    // 分区大标题：黑色加粗，右侧带区间
    const sectionHead = (title: string, withRange = true) => (
      <div className="mt-5 mb-2 flex items-end justify-between gap-2">
        <h3 className="text-base font-bold text-black dark:text-white">{title}</h3>
        {withRange && rangeText && (
          <span className="text-[11px] tnum text-muted-foreground">{rangeText}</span>
        )}
      </div>
    );

    return (
      <>
        {renderHeader('数据看板')}
        <div className="flex-1 overflow-y-auto p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">
              {statsLoading ? '加载中…' : '按北京时间统计'}
            </span>
            <div className="flex items-center gap-3">
              <button
                onClick={exportStatsCsv}
                disabled={statsLoading}
                className="flex items-center gap-1 text-xs text-primary disabled:opacity-50"
              >
                导出明细
              </button>
              <button
                onClick={() =>
                  loadStats(rangeStart && rangeEnd ? { start: rangeStart, end: rangeEnd } : undefined)
                }
                disabled={statsLoading}
                className="flex items-center gap-1 text-xs text-primary disabled:opacity-50"
              >
                <RotateCw className={`w-3.5 h-3.5 ${statsLoading ? 'animate-spin' : ''}`} />
                刷新
              </button>
            </div>
          </div>

          {!s ? (
            <div className="mt-4 rounded-2xl bg-card py-16 text-center text-sm text-muted-foreground">
              {statsLoading ? '正在加载…' : '暂无数据，点右上角刷新'}
            </div>
          ) : (
            <>
              {sectionHead('用户数据')}
              <div className="grid grid-cols-4 gap-2">
                {mini('注册用户', String(s.users.total), `今日 +${s.users.newToday}`)}
                {mini('当前在线', String(s.users.online), '5 分钟内')}
                {mini('今日活跃', String(s.users.dau), '今日有动作')}
                {mini('访客人数', String(rangeVisitors), `累计 ${s.visitors.total}`)}
              </div>

              {sectionHead('赞赏数据')}
              <div className="grid grid-cols-3 gap-2">
                {mini('总赞赏笔数', String(s.tips?.count ?? 0))}
                {mini('总收款金额', money(s.tips?.cashAmount ?? 0))}
                {mini('共鸣币赞赏', String(s.tips?.coinAmount ?? 0))}
              </div>
              <div className="mt-2 rounded-2xl bg-card p-4 shadow-sm">
                {!s.tips?.list?.length ? (
                  <div className="py-6 text-center text-[11px] text-muted-foreground">当前区间暂无赞赏记录</div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex items-center text-[10px] text-muted-foreground">
                      <span className="w-20 shrink-0">时间</span>
                      <span className="flex-1">角色名称</span>
                      <span className="w-12 text-center">类型</span>
                      <span className="w-16 text-right">数额</span>
                    </div>
                    {s.tips.list.map((t) => (
                      <div key={t.id} className="flex items-center text-[11px] text-foreground">
                        <span className="w-20 shrink-0 tnum text-muted-foreground">{fmtTipTime(t.createTime)}</span>
                        <span className="flex-1 truncate">{t.characterName || t.characterId || '—'}</span>
                        <span className="w-12 text-center text-muted-foreground">
                          {t.type === 'coin' ? '共鸣币' : '现金'}
                        </span>
                        <span className="w-16 text-right tnum font-medium">
                          {t.type === 'coin' ? `${t.amount} 币` : money(t.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {sectionHead('充值数据')}
              <div className="grid grid-cols-3 gap-2">
                {mini('充值笔数', String(s.recharge?.count ?? 0), '已到账订单')}
                {mini('收款金额', money(s.recharge?.amount ?? 0), '实收人民币')}
                {mini('到账币', String(s.recharge?.coins ?? 0), '含首充赠送')}
              </div>

              {sectionHead('今日对话', false)}
              <div className="rounded-2xl bg-card p-4 shadow-sm">
                <div className="flex items-end justify-between">
                  <div>
                    <div className="text-[11px] text-muted-foreground">对话次数</div>
                    <div className="font-display text-2xl font-bold tnum">{s.today.total}</div>
                  </div>
                  <div className="text-right text-[11px] text-muted-foreground leading-5">
                    普通 {s.today.basic} 次 · 超级 {s.today.super} 次
                    <br />
                    消耗 {s.today.coins} 币
                  </div>
                </div>
                <div className="mt-2 text-[11px] text-muted-foreground leading-5">
                  1 元 = {s.pricing.coinsPerYuan} 币　·　售价：普通 {s.pricing.basicCoins} 币 / 超级 {s.pricing.superCoins} 币
                </div>
              </div>

              {sectionHead('消耗统计')}
              <div className="mb-2 flex flex-wrap items-center gap-2">
                {([
                  { k: 'today', label: '今日' },
                  { k: '7d', label: '近7天' },
                  { k: '30d', label: '近30天' },
                  { k: '180d', label: '近半年' },
                  { k: '365d', label: '近一年' },
                ] as const).map((q) => (
                  <button
                    key={q.k}
                    onClick={() => applyQuickRange(q.k)}
                    className={`rounded-full px-3 py-1 text-[11px] ${
                      quickKind === q.k ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {q.label}
                  </button>
                ))}
              </div>
              <div className="mb-2 flex items-center gap-2">
                <input
                  type="date"
                  value={rangeStart}
                  onChange={(e) => onRangeChange('start', e.target.value)}
                  className="h-7 rounded-lg border border-border bg-card px-2 text-[11px] text-foreground"
                />
                <span className="text-[11px] text-muted-foreground">至</span>
                <input
                  type="date"
                  value={rangeEnd}
                  onChange={(e) => onRangeChange('end', e.target.value)}
                  className="h-7 rounded-lg border border-border bg-card px-2 text-[11px] text-foreground"
                />
              </div>
              <div className="rounded-2xl bg-card p-4 shadow-sm space-y-2.5">
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>合计 {s.week.total} 次 · 消耗 {s.week.coins} 币</span>
                </div>
                {s.series.map((d) => (
                  <div key={d.day} className="flex items-center gap-2">
                    <span className="w-11 text-[11px] text-muted-foreground tnum shrink-0">{d.day.slice(5)}</span>
                    <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.round((d.total / maxTotal) * 100)}%`,
                          background: 'hsl(0, 0%, 45%)',
                        }}
                      />
                    </div>
                    <span className="w-9 text-right text-[11px] tnum shrink-0">{d.total}</span>
                  </div>
                ))}
              </div>

              <div className="mt-4 rounded-2xl bg-card p-4 text-[12px] text-muted-foreground leading-6 shadow-sm">
                邀请码：共 {s.invites.total} 个，未使用 {s.invites.unused} 个。
                API 实际用量与费用，请到 DeepSeek 开放平台「用量信息」查看。
              </div>
            </>
          )}
        </div>
      </>
    );
  };

  const renderHome = () => (
    <>
      <header className="relative flex items-center justify-between px-4 h-12 flex-shrink-0 bg-background dark:bg-gray-900">
        <button
          onClick={() => navigate(-1)}
          className="w-9 h-9 flex items-center justify-center text-muted-foreground dark:text-gray-400"
          aria-label="返回"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="font-display text-[18px] text-primary font-bold absolute left-1/2 -translate-x-1/2">后台管理</h1>
        <span
          className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium"
          style={{ background: 'hsl(42, 70%, 85%)', color: 'hsl(42, 70%, 30%)' }}
        >
          <Shield className="w-3.5 h-3.5" />
          管理员
        </span>
      </header>

      <div className="flex-1 overflow-y-auto p-4">
        <button
          onClick={async () => {
            const p = await requestNotificationPermission();
            if (p === 'granted') toast.success('已开启提醒：有新充值会震动 + 提示音');
            else if (p === 'denied') toast.error('通知被拒绝了，可到浏览器设置里手动允许');
            else if (p === 'unsupported') toast.info('这个浏览器不支持通知，页面内仍会震动提示');
            else toast.info('未开启系统通知，页面内仍会震动 + 提示音');
          }}
          className="mb-3 flex w-full items-center gap-3 rounded-2xl bg-white p-3.5 text-left active:scale-[0.98] dark:bg-gray-800"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rose-50 dark:bg-rose-500/10">
            <Bell className="h-4 w-4 text-rose-500" />
          </span>
          <span className="flex-1">
            <span className="block text-sm font-medium text-foreground">开启充值提醒</span>
            <span className="block text-[11px] text-muted-foreground">
              有新充值待确认时，手机震动 + 提示音
            </span>
          </span>
        </button>
        {user?.role === 'admin' && (
          <button
            onClick={() => {
              const cur = Number(user?.coins || 0);
              setMyBalanceInput(String(cur));
              setMyBalanceDialogOpen(true);
            }}
            className="w-full mb-3 p-4 rounded-2xl text-left active:scale-[0.98] transition-transform flex items-center gap-3"
            style={{
              background: 'linear-gradient(135deg, hsl(42, 80%, 55%) 0%, hsl(35, 85%, 50%) 100%)',
              boxShadow: '0 4px 16px hsla(42, 80%, 55%, 0.3)',
            }}
          >
            <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center text-white">
              <Settings className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <div className="font-bold text-white text-base">
                管理员特权：修改我的余额
              </div>
              <div className="text-white/80 text-xs mt-0.5">
                直接调整当前账户共鸣币余额（仅管理员可见）
              </div>
            </div>
            <ArrowLeft className="w-5 h-5 text-white/70 rotate-180" />
          </button>
        )}

        <div className="grid grid-cols-3 gap-2.5">
          {modules.map((m) => {
            const count = m.badge ?? (m.unreadKey ? unread[m.unreadKey] : 0);
            const showBadge = count > 0;
            const displayCount = count > 99 ? '99+' : String(count);
            return (
              <button
                key={m.key}
                onClick={() => {
                  if (m.unreadKey) clearUnread(m.unreadKey);
                  setCurrentView(m.key);
                }}
                className="bg-white dark:bg-gray-800 rounded-xl p-2.5 text-left hover-elevate active:scale-[0.98] transition-transform relative"
              >
                {showBadge && (
                  <span
                    className="absolute top-1.5 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full text-white text-[10px] font-bold flex items-center justify-center"
                    style={{ background: '#ef4444' }}
                  >
                    {displayCount}
                  </span>
                )}
                <div
                  className="w-9 h-9 rounded-full flex items-center justify-center mb-2"
                  style={{ background: 'hsl(42, 70%, 85%)', color: 'hsl(42, 70%, 35%)' }}
                >
                  {m.icon}
                </div>
                <div className="font-bold text-primary text-[13px] leading-tight">{m.title}</div>
                <div className="text-[10px] leading-tight text-muted-foreground dark:text-gray-400 mt-0.5 line-clamp-2 min-h-[25px]">{m.desc}</div>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );

  const renderUsers = () => {
    const tabs: { key: typeof userTab; label: string }[] = [
      { key: 'all', label: '全部' },
      { key: 'active', label: '正常' },
      { key: 'banned', label: '封禁' },
    ];
    const allSelected =
      filteredUsers.length > 0 &&
      filteredUsers.every((u) => selectedUserIds.includes(u.id));
    return (
      <>
        {renderHeader('用户管理')}
        <div className="flex-1 overflow-y-auto flex flex-col">
          {/* 顶部控制区：吸顶 + 不透明背景，避免滚动时遮挡标题 / 列表穿透 */}
          <div className="sticky top-0 z-10 bg-white dark:bg-gray-900">
            {/* Tabs */}
            <div className="flex gap-2 px-4 pb-2 overflow-x-auto">
              {tabs.map((t) => (
                <button
                  key={t.key}
                  onClick={() => setUserTab(t.key)}
                  className={`px-4 py-1 rounded-full text-sm whitespace-nowrap transition-colors ${
                    userTab === t.key
                      ? 'bg-amber-100 text-amber-900'
                      : 'bg-transparent text-muted-foreground dark:text-gray-400'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            {/* Search */}
            <div className="px-4 py-2">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground dark:text-gray-400" />
                <Input
                  value={userKeyword}
                  onChange={(e) => setUserKeyword(e.target.value)}
                  placeholder="搜索用户昵称/账号"
                  className="pl-9 bg-white h-10 dark:bg-gray-800 dark:text-gray-100 dark:placeholder:text-gray-500"
                />
              </div>
            </div>
            {/* 全选：整行可点 */}
            <div className="px-4 pb-2 flex items-center justify-between">
              <div
                onClick={handleSelectAll}
                className="flex items-center gap-2 text-sm text-foreground dark:text-gray-100 cursor-pointer select-none active:opacity-70"
              >
                <Checkbox checked={allSelected} onCheckedChange={handleSelectAll} />
                <span>全选</span>
              </div>
              <span className="text-muted-foreground dark:text-gray-400 text-xs">
                {selectedUserIds.length > 0 ? `已选 ${selectedUserIds.length} 项` : '未选择用户'}
              </span>
            </div>

            {/* 操作栏：作用于勾选的用户 */}
            <div className="px-4 pb-3 flex gap-1.5 overflow-x-auto">
              <button
                onClick={() => {
                  if (selectedUserIds.length === 0) {
                    toast.info('请先勾选用户');
                    return;
                  }
                  setBatchCoinDialogOpen(true);
                  setBatchCoinAmount('');
                  setBatchCoinRemark('');
                }}
                disabled={selectedUserIds.length === 0}
                className={`shrink-0 h-8 px-3 rounded-full text-[11px] font-medium flex items-center gap-1 ${
                  selectedUserIds.length === 0 ? 'opacity-40' : 'active:opacity-70'
                }`}
                style={{ background: 'hsl(42, 70%, 85%)', color: 'hsl(42, 70%, 30%)' }}
              >
                <Coins className="w-3.5 h-3.5" />
                发币
              </button>
              <button
                onClick={handleResetPasswordSelected}
                disabled={selectedUserIds.length === 0}
                className={`shrink-0 h-8 px-3 rounded-full text-[11px] font-medium bg-gray-100 text-gray-600 ${
                  selectedUserIds.length === 0 ? 'opacity-40' : 'active:opacity-70'
                }`}
              >
                重置密码
              </button>
              <button
                onClick={() => handleBatchStatus('muted')}
                disabled={selectedUserIds.length === 0}
                className={`shrink-0 h-8 px-3 rounded-full text-[11px] font-medium bg-muted dark:bg-gray-700 text-muted-foreground dark:text-gray-300 ${
                  selectedUserIds.length === 0 ? 'opacity-40' : 'active:opacity-70'
                }`}
              >
                禁言
              </button>
              <button
                onClick={() => handleBatchStatus('banned')}
                disabled={selectedUserIds.length === 0}
                className={`shrink-0 h-8 px-3 rounded-full text-[11px] font-medium text-white ${
                  selectedUserIds.length === 0 ? 'opacity-40' : 'active:opacity-70'
                }`}
                style={{ background: 'hsl(0, 0%, 40%)' }}
              >
                封禁
              </button>
              <button
                onClick={() => handleBatchStatus('active')}
                disabled={selectedUserIds.length === 0}
                className={`shrink-0 h-8 px-3 rounded-full text-[11px] font-medium bg-white dark:bg-gray-800 border border-border dark:border-gray-700 text-foreground dark:text-gray-200 ${
                  selectedUserIds.length === 0 ? 'opacity-40' : 'active:opacity-70'
                }`}
              >
                解封
              </button>
            </div>
          </div>

          {/* List */}
          <div className="px-4 pt-2 pb-4 space-y-2">
            {usersLoading ? (
              <div className="text-center text-muted-foreground dark:text-gray-400 text-sm py-8">加载中...</div>
            ) : filteredUsers.length === 0 ? (
              <div className="text-center text-muted-foreground dark:text-gray-400 text-sm py-8">
                {userKeyword ? '未找到匹配的用户' : '暂无用户'}
              </div>
            ) : (
              filteredUsers.map((u) => (
                <div
                  key={u.id}
                  className="bg-white dark:bg-gray-800 rounded-xl p-3 flex items-center gap-3"
                >
                  <Checkbox
                    checked={selectedUserIds.includes(u.id)}
                    onCheckedChange={() => handleToggleUserSelect(u.id)}
                  />
                  {u.avatarUrl ? (
                    <Image
                      src={u.avatarUrl}
                      alt={u.nickname}
                      width={40}
                      height={40}
                      className="w-10 h-10 rounded-full object-cover flex-shrink-0"
                    />
                  ) : (
                    <div
                      className="w-10 h-10 rounded-full flex-shrink-0 flex items-center justify-center text-white text-sm font-medium"
                      style={{ background: 'linear-gradient(135deg, hsl(0, 0%, 50%), hsl(0, 0%, 30%))' }}
                    >
                      {u.nickname?.[0] || '?'}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-medium text-foreground dark:text-gray-100 text-sm truncate">
                        {u.nickname}
                      </span>
                      <button
                        onClick={() => copyToClipboard(u.nickname || '', '昵称')}
                        className="w-6 h-6 shrink-0 rounded-full bg-muted dark:bg-gray-700 flex items-center justify-center text-muted-foreground dark:text-gray-300 active:opacity-60"
                        aria-label="复制昵称"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                          isUserOnline(u.lastSeenAt)
                            ? 'bg-green-50 text-green-600 dark:bg-green-500/15 dark:text-green-400'
                            : 'bg-muted text-muted-foreground dark:bg-gray-700 dark:text-gray-400'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            isUserOnline(u.lastSeenAt) ? 'bg-green-500' : 'bg-gray-300 dark:bg-gray-500'
                          }`}
                        />
                        {isUserOnline(u.lastSeenAt) ? '在线' : '离线'}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-1.5">
                      <span className="text-[11px] text-muted-foreground dark:text-gray-400 truncate">
                        ID: {u.id}
                      </span>
                      <button
                        onClick={() => copyToClipboard(u.id, '用户 ID')}
                        className="w-6 h-6 shrink-0 rounded-full bg-muted dark:bg-gray-700 flex items-center justify-center text-muted-foreground dark:text-gray-300 active:opacity-60"
                        aria-label="复制用户 ID"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground dark:text-gray-400">
                      <span className="truncate">
                        余额 {u.coins} · {formatTime(u.createdAt)}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] text-white flex-shrink-0 ${
                          u.status === 'active'
                            ? 'bg-success'
                            : u.status === 'banned'
                            ? 'bg-destructive'
                            : 'bg-warning'
                        }`}
                      >
                        {USER_STATUS_LABELS[u.status]}
                      </span>
                    </div>
                    {u.remark && (
                      <div className="text-[11px] text-amber-600 dark:text-amber-400 mt-0.5 truncate">
                        备注：{u.remark}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Single user coin dialog */}
        {coinDialogUserId && (
          <div className="fixed inset-0 z-50 flex items-center justify-center fade-in">
            <div
              className="absolute inset-0 bg-black/50"
              onClick={() => setCoinDialogUserId(null)}
            />
            <div className="relative bg-white dark:bg-gray-800 rounded-2xl p-5 w-[80%] max-w-sm slide-up">
              <h3 className="font-display text-lg text-primary font-bold mb-4">发放共鸣币</h3>
              <Input
                type="number"
                value={coinAmount}
                onChange={(e) => setCoinAmount(e.target.value)}
                placeholder="输入数量（正数增加，负数扣除）"
                className="h-10 dark:bg-gray-700 dark:text-gray-100 dark:placeholder:text-gray-500"
              />
              <textarea
                value={coinRemark}
                onChange={(e) => setCoinRemark(e.target.value)}
                placeholder="添加备注（例如：活动发放）"
                rows={2}
                className="mt-3 w-full resize-none rounded-xl border border-border dark:border-gray-700 bg-background dark:bg-gray-700 p-3 text-sm text-foreground dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none"
              />
              <div className="flex gap-3 mt-5">
                <button
                  onClick={() => setCoinDialogUserId(null)}
                  className="flex-1 h-10 rounded-full bg-muted dark:bg-gray-700 text-black text-sm font-medium"
                >
                  取消
                </button>
                <button
                  onClick={handleCoinSubmit}
                  className="flex-1 h-10 rounded-full btn-primary-gradient text-black text-sm font-medium"
                >
                  确认发放
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Batch coin dialog */}
        {batchCoinDialogOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center fade-in">
            <div
              className="absolute inset-0 bg-black/50"
              onClick={() => setBatchCoinDialogOpen(false)}
            />
            <div className="relative bg-white dark:bg-gray-800 rounded-2xl p-5 w-[80%] max-w-sm slide-up">
              <h3 className="font-display text-lg text-primary font-bold mb-2">批量发放共鸣币</h3>
              <p className="text-xs text-muted-foreground dark:text-gray-400 mb-4">
                已选择 {selectedUserIds.length} 位用户
              </p>
              <Input
                type="number"
                value={batchCoinAmount}
                onChange={(e) => setBatchCoinAmount(e.target.value)}
                placeholder="输入数量（正数增加，负数扣除）"
                className="h-10 dark:bg-gray-700 dark:text-gray-100 dark:placeholder:text-gray-500"
              />
              <textarea
                value={batchCoinRemark}
                onChange={(e) => setBatchCoinRemark(e.target.value)}
                placeholder="添加备注（例如：活动发放）"
                rows={2}
                className="mt-3 w-full resize-none rounded-xl border border-border dark:border-gray-700 bg-background dark:bg-gray-700 p-3 text-sm text-foreground dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none"
              />
              <div className="flex gap-3 mt-5">
                <button
                  onClick={() => setBatchCoinDialogOpen(false)}
                  className="flex-1 h-10 rounded-full bg-muted dark:bg-gray-700 text-black text-sm font-medium"
                  disabled={batchActing}
                >
                  取消
                </button>
                <button
                  onClick={handleBatchGrantCoins}
                  className="flex-1 h-10 rounded-full btn-primary-gradient text-black text-sm font-medium disabled:opacity-60"
                  disabled={batchActing}
                >
                  {batchActing ? '处理中...' : '确认发放'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Batch ban confirm dialog */}
        {batchBanDialogOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center fade-in">
            <div
              className="absolute inset-0 bg-black/50"
              onClick={() => setBatchBanDialogOpen(false)}
            />
            <div className="relative bg-white dark:bg-gray-800 rounded-2xl p-5 w-[80%] max-w-sm slide-up">
              <h3 className="font-display text-lg text-primary font-bold mb-2">批量封禁</h3>
              <p className="text-xs text-muted-foreground dark:text-gray-400 mb-5">
                确定要封禁选中的 {selectedUserIds.length} 位用户吗？此操作可逆。
              </p>
              <div className="flex gap-3 mt-5">
                <button
                  onClick={() => setBatchBanDialogOpen(false)}
                  className="flex-1 h-10 rounded-full bg-muted dark:bg-gray-700 text-black text-sm font-medium"
                >
                  取消
                </button>
                <button
                  onClick={confirmBatchBan}
                  className="flex-1 h-10 rounded-full text-white text-sm font-medium"
                  style={{ background: 'hsl(0, 0%, 40%)' }}
                >
                  确认封禁
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  };

  const loadBoost = useCallback(async () => {
    setBoostLoading(true);
    try {
      const res = await fetch('/api/admin/boosts', { credentials: 'same-origin' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error('加载失败');
      setBoostRows(Array.isArray(data.items) ? data.items : []);
      const cmtRes = await fetch('/api/admin/boost-comments', { credentials: 'same-origin' });
      const cmtData = await cmtRes.json().catch(() => ({}));
      const byChar: Record<string, Array<{ id: string; nickname: string; content: string; createdAt: string }>> = {};
      for (const c of (Array.isArray(cmtData.items) ? cmtData.items : [])) {
        const key = String(c.characterId || '');
        (byChar[key] = byChar[key] || []).push({ id: String(c.id || ''), nickname: c.nickname || '', content: c.content || '', createdAt: String(c.createdAt || '') });
      }
      setBoostComments(byChar);
    } catch {
      toast.error('展示数据加载失败');
    } finally {
      setBoostLoading(false);
    }
  }, []);

  const saveBoost = async (row: { id: string; boostViews: number | string; boostLikes: number | string; boostFollowers: number | string; boostTips: number | string }) => {
    if (boostSavingId) return;
    setBoostSavingId(row.id);
    try {
      const res = await fetch('/api/admin/boosts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          characterId: row.id,
          views: Math.max(0, Math.floor(Number(row.boostViews) || 0)),
          likes: Math.max(0, Math.floor(Number(row.boostLikes) || 0)),
          followers: Math.max(0, Math.floor(Number(row.boostFollowers) || 0)),
          tips: Math.max(0, Math.floor(Number(row.boostTips) || 0)),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '保存失败');
      toast.success('已保存，前台立即可见');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '保存失败');
    } finally {
      setBoostSavingId(null);
    }
  };

  const addBoostComment = async (characterId: string) => {
    const d = commentDraft[characterId];
    if (!d || !d.nickname.trim() || !d.content.trim()) {
      toast.error('昵称和内容不能为空');
      return;
    }
    try {
      const res = await fetch('/api/admin/boost-comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ characterId, nickname: d.nickname.trim(), content: d.content.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '添加失败');
      setCommentDraft((prev) => ({ ...prev, [characterId]: { nickname: '', content: '' } }));
      toast.success('虚拟评论已添加');
      await loadBoost();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '添加失败');
    }
  };

  const deleteBoostComment = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/boost-comments/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      });
      if (!res.ok) throw new Error('删除失败');
      toast.success('已删除');
      await loadBoost();
    } catch {
      toast.error('删除失败');
    }
  };

  const loadFeedBoost = async () => {
    setFeedBoostLoading(true);
    try {
      const res = await fetch('/api/admin/feed-boosts', { credentials: 'same-origin' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '加载失败');
      setFeedBoostRows(Array.isArray(data.items) ? data.items : []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '加载失败');
    } finally {
      setFeedBoostLoading(false);
    }
  };

  const saveFeedBoost = async (row: { id: string; boostLikes: number | string }) => {
    if (feedBoostSavingId) return;
    setFeedBoostSavingId(row.id);
    try {
      const res = await fetch('/api/admin/feed-boosts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          postId: row.id,
          likes: Math.max(0, Math.floor(Number(row.boostLikes) || 0)),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '保存失败');
      toast.success('已保存，前台立即可见');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '保存失败');
    } finally {
      setFeedBoostSavingId(null);
    }
  };

  const loadFeedBoostComments = async (postId: string) => {
    try {
      const res = await fetch(`/api/admin/feed-boost-comments?postId=${encodeURIComponent(postId)}`, { credentials: 'same-origin' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '加载失败');
      setFeedBoostComments((prev) => ({ ...prev, [postId]: Array.isArray(data.items) ? data.items : [] }));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '加载失败');
    }
  };

  const addFeedBoostComment = async (postId: string) => {
    const d = feedCommentDraft[postId];
    if (!d || !d.nickname.trim() || !d.content.trim()) {
      toast.error('昵称和内容不能为空');
      return;
    }
    try {
      const res = await fetch('/api/admin/feed-boost-comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ postId, nickname: d.nickname.trim(), content: d.content.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '添加失败');
      setFeedCommentDraft((prev) => ({ ...prev, [postId]: { nickname: '', content: '' } }));
      toast.success('虚拟评论已添加');
      await loadFeedBoostComments(postId);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '添加失败');
    }
  };

  const deleteFeedBoostComment = async (postId: string, id: string) => {
    try {
      const res = await fetch(`/api/admin/feed-boost-comments/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      });
      if (!res.ok) throw new Error('删除失败');
      toast.success('已删除');
      await loadFeedBoostComments(postId);
    } catch {
      toast.error('删除失败');
    }
  };

  // ISO 时间 -> datetime-local 需要的本地格式
  const toLocalInput = (iso: string): string => {
    try {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return '';
      const pad = (n: number) => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    } catch {
      return '';
    }
  };

  const saveCommentTime = async () => {
    if (!timeEdit) return;
    const d = new Date(timeEdit.value);
    if (isNaN(d.getTime())) {
      toast.error('时间格式不正确');
      return;
    }
    const target = timeEdit;
    const url =
      target.kind === 'feed'
        ? `/api/admin/feed-boost-comments/${encodeURIComponent(target.commentId)}`
        : `/api/admin/boost-comments/${encodeURIComponent(target.commentId)}`;
    try {
      const res = await fetch(url, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ createdAt: d.toISOString() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '保存失败');
      toast.success('时间已调整');
      setTimeEdit(null);
      if (target.kind === 'feed') {
        await loadFeedBoostComments(target.rowId);
      } else {
        await loadBoost();
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '保存失败');
    }
  };

  const renderBoost = () => {
    const kw = boostKeyword.trim();
    const list = kw ? boostRows.filter((r) => r.name.includes(kw)) : boostRows;
    const setField = (id: string, key: 'boostViews' | 'boostLikes' | 'boostFollowers' | 'boostTips', v: string) => {
      const clean = v.replace(/[^\d]/g, '');
      setBoostRows((prev) => prev.map((r) => (r.id === id ? { ...r, [key]: clean } : r)));
    };
    const setFeedField = (id: string, key: 'boostLikes' | 'boostComments', v: string) => {
      const clean = v.replace(/[^\d]/g, '');
      setFeedBoostRows((prev) => prev.map((r) => (r.id === id ? { ...r, [key]: clean } : r)));
    };
    return (
      <>
        {renderHeader('展示数据')}
        <div className="flex-1 overflow-y-auto">
          <div className="sticky top-0 z-10 flex gap-2 border-b border-border bg-white px-4 py-2">
            <button
              onClick={() => setBoostTab('character')}
              className={`rounded-full px-4 py-1.5 text-xs font-medium ${boostTab === 'character' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}
            >
              角色
            </button>
            <button
              onClick={() => setBoostTab('feed')}
              className={`rounded-full px-4 py-1.5 text-xs font-medium ${boostTab === 'feed' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}
            >
              官方
            </button>
          </div>
          {boostTab === 'character' && (
          <div className="p-4">
          <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-[11px] leading-5 text-amber-700">
            这里填的是「额外显示值」，会叠加在真实数据上，只改前台显示，不动角色真实字段，也不进数据看板。
          </p>
          <div className="relative mb-3">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={boostKeyword}
              onChange={(e) => setBoostKeyword(e.target.value)}
              placeholder="搜索角色名"
              className="h-10 bg-white pl-9"
            />
          </div>
          {boostLoading ? (
            <p className="py-10 text-center text-xs text-muted-foreground">加载中…</p>
          ) : list.length === 0 ? (
            <p className="py-10 text-center text-xs text-muted-foreground">没有角色</p>
          ) : (
            <div className="space-y-3">
              {list.map((r) => (
                <div key={r.id} className="rounded-2xl bg-white p-3 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-foreground">{r.name}</span>
                    <span className="text-[10px] text-muted-foreground">
                      真实：浏览 {r.realViews} · 赞 {r.realLikes} · 粉丝 {r.realFollowers}
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-4 gap-2">
                    {([
                      ['boostViews', '虚拟浏览'],
                      ['boostLikes', '虚拟点赞'],
                      ['boostFollowers', '虚拟粉丝'],
                      ['boostTips', '虚拟赞赏'],
                    ] as const).map(([k, label]) => (
                      <label key={k} className="block">
                        <span className="text-[10px] text-muted-foreground">{label}</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={String(r[k] ?? '')}
                          onChange={(e) => setField(r.id, k, e.target.value)}
                          className="mt-0.5 h-8 w-full rounded-lg border border-border bg-card px-2 text-xs text-foreground"
                        />
                      </label>
                    ))}
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="text-[10px] text-muted-foreground">
                      前台显示：{(r.realViews + Number(r.boostViews || 0)).toLocaleString()} 浏览 ·{' '}
                      {(r.realLikes + Number(r.boostLikes || 0)).toLocaleString()} 赞 ·{' '}
                      {(r.realFollowers + Number(r.boostFollowers || 0)).toLocaleString()} 粉丝 ·{' '}
                      {(r.realTips + Number(r.boostTips || 0)).toLocaleString()} 赞赏
                    </span>
                    <button
                      onClick={() => void saveBoost(r)}
                      disabled={boostSavingId === r.id}
                      className="rounded-full bg-primary px-3 py-1 text-[11px] font-medium text-primary-foreground disabled:opacity-50"
                    >
                      {boostSavingId === r.id ? '保存中…' : '保存'}
                    </button>
                  </div>
                  <div className="mt-3 border-t border-border pt-2">
                    <div className="mb-1 flex items-center justify-between">
                      <p className="text-[10px] font-medium text-muted-foreground">虚拟评论</p>
                      <button
                        onClick={() => setCommentsOpen((prev) => ({ ...prev, [r.id]: !prev[r.id] }))}
                        className="text-[10px] text-primary"
                      >
                        评论记录 ({(boostComments[r.id] || []).length}) {commentsOpen[r.id] ? '收起' : '展开'}
                      </button>
                    </div>
                    {commentsOpen[r.id] && (boostComments[r.id] || []).map((c) => (
                      <div key={c.id} className="mb-1 rounded-lg bg-muted/50 px-2 py-1.5">
                        <div className="flex items-center gap-2">
                          <span className="shrink-0 text-[11px] font-medium text-foreground">{c.nickname}</span>
                          <span className="min-w-0 flex-1 truncate text-[10px] text-muted-foreground">
                            {toLocalInput(c.createdAt).replace('T', ' ') || '时间未知'}
                          </span>
                          <button
                            onClick={() =>
                              setTimeEdit({
                                kind: 'character',
                                rowId: r.id,
                                commentId: c.id,
                                value: toLocalInput(c.createdAt),
                              })
                            }
                            className="shrink-0 text-[10px] text-primary"
                          >
                            改时间
                          </button>
                          <button
                            onClick={() => void deleteBoostComment(c.id)}
                            className="shrink-0 text-[10px] text-red-500"
                          >
                            删除
                          </button>
                        </div>
                        <p className="mt-0.5 break-words text-[11px] text-foreground/80">{c.content}</p>
                      </div>
                    ))}
                    <div className="mt-1 flex items-center gap-1.5">
                      <input
                        value={commentDraft[r.id]?.nickname || ''}
                        onChange={(e) =>
                          setCommentDraft((prev) => ({
                            ...prev,
                            [r.id]: { ...prev[r.id], nickname: e.target.value },
                          }))
                        }
                        placeholder="昵称"
                        className="h-8 w-24 rounded-lg border border-border bg-card px-2 text-xs text-foreground"
                      />
                      <input
                        value={commentDraft[r.id]?.content || ''}
                        onChange={(e) =>
                          setCommentDraft((prev) => ({
                            ...prev,
                            [r.id]: { ...prev[r.id], content: e.target.value },
                          }))
                        }
                        placeholder="评论内容"
                        className="h-8 flex-1 rounded-lg border border-border bg-card px-2 text-xs text-foreground"
                      />
                      <button
                        onClick={() => void addBoostComment(r.id)}
                        className="h-8 shrink-0 rounded-lg bg-primary px-2 text-[11px] font-medium text-primary-foreground"
                      >
                        添加
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          </div>
          )}
          {boostTab === 'feed' && (
            <div className="p-4">
              <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-[11px] leading-5 text-amber-700">
                官方社区的「额外显示值」会叠加在真实点赞/评论数上，只改前台显示，不动真实数据。
              </p>
              {feedBoostLoading ? (
                <p className="py-10 text-center text-xs text-muted-foreground">加载中…</p>
              ) : feedBoostRows.length === 0 ? (
                <p className="py-10 text-center text-xs text-muted-foreground">没有社区内容</p>
              ) : (
                <div className="space-y-3">
                  {feedBoostRows.map((r) => (
                    <div key={r.id} className="rounded-2xl bg-white p-3 shadow-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span className="min-w-0 truncate text-xs font-semibold text-foreground">
                          {r.pinned ? '[置顶] ' : ''}{r.excerpt || r.authorName}
                        </span>
                        <span className="shrink-0 text-[10px] text-muted-foreground">
                          真实：赞 {r.realLikes} · 评论 {r.realComments}
                        </span>
                      </div>
                      <div className="mt-2">
                        <label className="block">
                          <span className="text-[10px] text-muted-foreground">虚拟点赞</span>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={String(r.boostLikes ?? '')}
                            onChange={(e) => setFeedField(r.id, 'boostLikes', e.target.value)}
                            className="mt-0.5 h-8 w-full rounded-lg border border-border bg-card px-2 text-xs text-foreground"
                          />
                        </label>
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="text-[10px] text-muted-foreground">
                          前台显示：{(r.realLikes + Number(r.boostLikes || 0)).toLocaleString()} 赞 ·{' '}
                          {(r.realComments + Number(r.boostComments || 0)).toLocaleString()} 评论
                        </span>
                        <button
                          onClick={() => void saveFeedBoost(r)}
                          disabled={feedBoostSavingId === r.id}
                          className="rounded-full bg-primary px-3 py-1 text-[11px] font-medium text-primary-foreground disabled:opacity-50"
                        >
                          {feedBoostSavingId === r.id ? '保存中…' : '保存'}
                        </button>
                      </div>
                      <div className="mt-3 border-t border-border pt-2">
                        <div className="mb-1 flex items-center justify-between">
                          <p className="text-[10px] font-medium text-muted-foreground">虚拟评论</p>
                          <button
                            onClick={() => {
                              if (!feedCommentsOpen[r.id]) void loadFeedBoostComments(r.id);
                              setFeedCommentsOpen((prev) => ({ ...prev, [r.id]: !prev[r.id] }));
                            }}
                            className="text-[10px] text-primary"
                          >
                            评论记录 ({Number(r.boostComments) || 0}) {feedCommentsOpen[r.id] ? '收起' : '展开'}
                          </button>
                        </div>
                        {feedCommentsOpen[r.id] && (feedBoostComments[r.id] || []).map((c) => (
                          <div key={c.id} className="mb-1 rounded-lg bg-muted/50 px-2 py-1.5">
                            <div className="flex items-center gap-2">
                              <span className="shrink-0 text-[11px] font-medium text-foreground">{c.nickname}</span>
                              <span className="min-w-0 flex-1 truncate text-[10px] text-muted-foreground">
                                {toLocalInput(c.createdAt).replace('T', ' ') || '时间未知'}
                              </span>
                              <button
                                onClick={() =>
                                  setTimeEdit({
                                    kind: 'feed',
                                    rowId: r.id,
                                    commentId: c.id,
                                    value: toLocalInput(c.createdAt),
                                  })
                                }
                                className="shrink-0 text-[10px] text-primary"
                              >
                                改时间
                              </button>
                              <button
                                onClick={() => void deleteFeedBoostComment(r.id, c.id)}
                                className="shrink-0 text-[10px] text-red-500"
                              >
                                删除
                              </button>
                            </div>
                            <p className="mt-0.5 break-words text-[11px] text-foreground/80">{c.content}</p>
                          </div>
                        ))}
                        <div className="mt-1 flex items-center gap-1.5">
                          <input
                            value={feedCommentDraft[r.id]?.nickname || ''}
                            onChange={(e) =>
                              setFeedCommentDraft((prev) => ({
                                ...prev,
                                [r.id]: { ...prev[r.id], nickname: e.target.value },
                              }))
                            }
                            placeholder="昵称"
                            className="h-8 w-24 rounded-lg border border-border bg-card px-2 text-xs text-foreground"
                          />
                          <input
                            value={feedCommentDraft[r.id]?.content || ''}
                            onChange={(e) =>
                              setFeedCommentDraft((prev) => ({
                                ...prev,
                                [r.id]: { ...prev[r.id], content: e.target.value },
                              }))
                            }
                            placeholder="评论内容"
                            className="h-8 flex-1 rounded-lg border border-border bg-card px-2 text-xs text-foreground"
                          />
                          <button
                            onClick={() => void addFeedBoostComment(r.id)}
                            className="h-8 shrink-0 rounded-lg bg-primary px-2 text-[11px] font-medium text-primary-foreground"
                          >
                            添加
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* 虚拟评论时间调节 */}
        {timeEdit && (
          <div className="fixed inset-0 z-50 flex items-center justify-center fade-in">
            <div className="absolute inset-0 bg-black/50" onClick={() => setTimeEdit(null)} />
            <div className="relative w-[84%] max-w-sm rounded-2xl bg-white p-5 slide-up">
              <h3 className="mb-1 text-base font-bold text-foreground">调整评论时间</h3>
              <p className="mb-4 text-[11px] text-muted-foreground">
                只改前台显示的先后顺序，评论总数不变
              </p>
              <input
                type="datetime-local"
                value={timeEdit.value}
                onChange={(e) =>
                  setTimeEdit((prev) => (prev ? { ...prev, value: e.target.value } : prev))
                }
                className="h-10 w-full rounded-xl border border-border bg-card px-3 text-sm text-foreground"
              />
              <div className="mt-3 flex flex-wrap gap-1.5">
                {([
                  ['现在', 0],
                  ['1 小时前', 60],
                  ['昨天这个时候', 1440],
                  ['3 天前', 4320],
                ] as [string, number][]).map(([label, mins]) => (
                  <button
                    key={label}
                    onClick={() => {
                      try {
                        const d = new Date();
                        d.setMinutes(d.getMinutes() - mins);
                        setTimeEdit((prev) =>
                          prev ? { ...prev, value: toLocalInput(d.toISOString()) } : prev,
                        );
                      } catch {
                        /* ignore */
                      }
                    }}
                    className="rounded-full bg-muted px-2.5 py-1 text-[11px] text-muted-foreground active:opacity-70"
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="mt-5 flex gap-3">
                <button
                  onClick={() => setTimeEdit(null)}
                  className="h-10 flex-1 rounded-full bg-muted text-sm font-medium text-black"
                >
                  取消
                </button>
                <button
                  onClick={() => void saveCommentTime()}
                  className="h-10 flex-1 rounded-full btn-primary-gradient text-sm font-medium text-black"
                >
                  保存
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  };

  const renderCharacters = () => {
    const allCharsSelected = characters.length > 0 && selectedCharIds.length === characters.length;
    return (
      <>
        {renderHeader('角色管理')}
        <div className="flex-1 overflow-y-auto flex flex-col relative z-10">
          <div className="px-4 pt-3">
            <button
              onClick={handleImportLocalCharacters}
              className="w-full h-9 rounded-full text-xs font-medium bg-amber-50 text-amber-700 active:scale-[0.98] transition-transform"
            >
              从本浏览器导入旧角色（一次性）
            </button>
          </div>
          <div className="px-4 pt-3 pb-2">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={charKeyword}
                onChange={(e) => setCharKeyword(e.target.value)}
                placeholder="搜索角色名"
                className="pl-9 bg-white h-10"
              />
            </div>
          </div>
          {/* 全选栏 */}
          <div className="px-4 pb-2 flex items-center gap-2">
            <button
              onClick={handleSelectAllChars}
              className="flex items-center gap-2 cursor-pointer select-none"
            >
              <div
                className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors ${
                  allCharsSelected
                    ? 'border-transparent'
                    : 'border-muted-foreground/40'
                }`}
                style={
                  allCharsSelected
                    ? { background: 'hsl(42, 80%, 55%)' }
                    : undefined
                }
              >
                {allCharsSelected && (
                  <Check className="w-2.5 h-2.5 text-white" strokeWidth={3} />
                )}
              </div>
              <span className="text-[13px] text-foreground">全选</span>
            </button>
            {selectedCharIds.length > 0 && (
              <span className="text-[12px] text-muted-foreground">
                已选 {selectedCharIds.length} 项
              </span>
            )}
          </div>
          {/* 角色列表 */}
          <div className={`px-4 space-y-2 ${selectedCharIds.length > 0 ? 'pb-20' : 'pb-4'}`}>
            {charsLoading ? (
              <div className="text-center text-muted-foreground text-sm py-8">加载中...</div>
            ) : characters.length === 0 ? (
              <div className="text-center text-muted-foreground text-sm py-8">暂无角色</div>
            ) : (
              characters.map((c) => (
                <div key={c.id} className="bg-white rounded-xl p-3 flex items-center gap-3">
                  {/* 复选框 */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggleCharSelect(c.id);
                    }}
                    className="flex-shrink-0"
                    aria-label={selectedCharIds.includes(c.id) ? '取消选择' : '选择'}
                  >
                    <div
                      className={`w-4 h-4 rounded-full border-2 flex items-center justify-center transition-colors ${
                        selectedCharIds.includes(c.id)
                          ? 'border-transparent'
                          : 'border-muted-foreground/40'
                      }`}
                      style={
                        selectedCharIds.includes(c.id)
                          ? { background: 'hsl(42, 80%, 55%)' }
                          : undefined
                      }
                    >
                      {selectedCharIds.includes(c.id) && (
                        <Check className="w-2.5 h-2.5 text-white" strokeWidth={3} />
                      )}
                    </div>
                  </button>
                  <div
                    className="w-12 h-16 rounded-lg flex-shrink-0 flex items-center justify-center overflow-hidden relative"
                    style={{
                      background: c.portraitUrl
                        ? 'transparent'
                        : `linear-gradient(135deg, ${c.gradientFrom || 'hsl(0, 0%, 50%)'}, ${c.gradientTo || 'hsl(0, 0%, 25%)'})`,
                    }}
                  >
                    {c.portraitUrl ? (
                      <Image
                        src={c.portraitUrl}
                        alt={c.name}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          const img = e.target as HTMLImageElement;
                          img.style.display = 'none';
                          const parent = img.parentElement;
                          if (parent) {
                            parent.style.background = `linear-gradient(135deg, ${c.gradientFrom || 'hsl(0, 0%, 50%)'}, ${c.gradientTo || 'hsl(0, 0%, 25%)'})`;
                            const fallback = document.createElement('span');
                            fallback.className = 'font-display text-sm font-bold text-white';
                            fallback.textContent = c.name[0] || '';
                            parent.appendChild(fallback);
                          }
                        }}
                      />
                    ) : (
                      <span className="font-display text-sm font-bold text-white">{c.name[0]}</span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-foreground text-sm truncate">{c.name}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] text-white flex-shrink-0 ${
                          c.status === 'active' ? 'bg-success' : 'bg-muted-foreground'
                        }`}
                      >
                        {CHARACTER_STATUS_LABELS[c.status]}
                      </span>
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5 truncate">
                      作者：{c.isOfficial ? '官方' : c.authorName || '未署名'}
                    </div>
                  </div>
                  <div className="flex gap-1.5 flex-shrink-0 items-center">
                    <button
                      onClick={() => navigate(`/admin/character/edit/${c.id}`)}
                      className="p-1.5 rounded-full transition-colors hover:opacity-80"
                      style={{ color: 'hsl(42, 80%, 45%)', background: 'hsl(42, 70%, 92%)' }}
                      aria-label="编辑"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    {c.status === 'active' ? (
                      <button
                        onClick={() => handleCharStatus(c.id, 'offline')}
                        className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-muted text-muted-foreground"
                      >
                        下架
                      </button>
                    ) : (
                      <button
                        onClick={() => handleCharStatus(c.id, 'active')}
                        className="px-2.5 py-1 rounded-full text-[11px] font-medium"
                        style={{ background: 'hsl(42, 70%, 85%)', color: 'hsl(42, 70%, 30%)' }}
                      >
                        上架
                      </button>
                    )}
                    <button
                      onClick={() => handleCharDelete(c.id)}
                      className="p-1.5 rounded-full text-destructive bg-destructive/10"
                      aria-label="删除"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* 底部批量操作栏 */}
        {selectedCharIds.length > 0 && (
          <div
            className="fixed left-0 right-0 z-50 slide-up"
            style={{ bottom: 0 }}
          >
            <div
              className="mx-3 mb-3 rounded-2xl px-4 py-3 flex items-center justify-between backdrop-blur-md"
              style={{
                background: 'linear-gradient(135deg, hsla(350, 60%, 25%, 0.95), hsla(350, 50%, 35%, 0.9))',
                boxShadow: '0 -4px 20px rgba(0, 0, 0, 0.15)',
              }}
            >
              <span className="text-white text-sm font-medium">
                已选 {selectedCharIds.length} 个
              </span>
              <div className="flex gap-2">
                <button
                  onClick={handleBatchActivateChars}
                  className="px-3 py-1.5 rounded-full text-[12px] font-medium text-white"
                  style={{ background: 'hsl(42, 70%, 55%)' }}
                >
                  批量上架
                </button>
                <button
                  onClick={handleBatchDeactivateChars}
                  className="px-3 py-1.5 rounded-full text-[12px] font-medium text-white bg-white/15"
                >
                  批量下架
                </button>
                <button
                  onClick={handleBatchDeleteChars}
                  className="px-3 py-1.5 rounded-full text-[12px] font-medium text-white"
                  style={{ background: 'hsl(0, 0%, 55%)' }}
                >
                  批量删除
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  };

  const renderFeedback = () => {
    const tabs: { key: typeof feedbackTab; label: string }[] = [
      { key: 'all', label: '全部' },
      { key: 'pending', label: '待处理' },
      { key: 'replied', label: '已回复' },
      { key: 'closed', label: '已关闭' },
    ];
    return (
      <>
        {renderHeader('反馈处理')}
        <div className="flex-1 overflow-y-auto flex flex-col">
          <div className="flex gap-2 px-4 pb-2 overflow-x-auto">
            {tabs.map((t) => (
              <button
                key={t.key}
                onClick={() => setFeedbackTab(t.key)}
                className={`px-3 py-1.5 rounded-full text-xs whitespace-nowrap transition-colors ${
                  feedbackTab === t.key
                    ? 'bg-gray-100 font-bold text-gray-900'
                    : 'bg-white font-normal text-gray-500'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="px-4 pb-4 space-y-2">
            {feedbacksLoading ? (
              <div className="text-center text-muted-foreground text-sm py-8">加载中...</div>
            ) : filteredFeedbacks.length === 0 ? (
              <div className="text-center text-muted-foreground text-sm py-8">暂无反馈</div>
            ) : (
              filteredFeedbacks.map((f) => (
                <div key={f.id} className="bg-white p-4 rounded-lg shadow-sm mb-4">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="rounded-full px-2 py-0.5 text-xs font-medium"
                      style={{ background: 'hsl(42, 70%, 85%)', color: 'hsl(42, 70%, 30%)' }}
                    >
                      {FEEDBACK_TYPE_LABELS[f.feedbackType]}
                    </span>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusBadgeClass(f.status)}`}>
                      {FEEDBACK_STATUS_LABELS[f.status]}
                    </span>
                  </div>
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-gray-700">{f.content}</p>
                  <div className="mt-3 flex items-center justify-between gap-2 text-xs text-gray-500">
                    <span className="truncate">{f.userNickname}</span>
                    <span className="shrink-0">{formatTime(f.createdAt)}</span>
                  </div>
                  {f.reply && (
                    <div className="mt-3 rounded-lg bg-gray-50 p-3 dark:bg-gray-700/40">
                      <div className="text-[11px] text-gray-500">
                        管理员回复{f.repliedAt ? ` · ${formatTime(f.repliedAt)}` : ''}
                      </div>
                      <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-gray-700 dark:text-gray-200">
                        {f.reply}
                      </p>
                    </div>
                  )}
                  <div className="mt-3 flex justify-end">
                    <button
                      onClick={() => handleToggleFeedback(f)}
                      className="rounded-full border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 dark:border-white/15 dark:text-gray-200"
                    >
                      {expandedFeedbackId === f.id ? '收起' : f.status === 'pending' ? '回复' : '再次回复'}
                    </button>
                  </div>
                  {expandedFeedbackId === f.id && (
                    <div className="mt-3">
                      <Textarea
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        rows={3}
                        placeholder="输入要回复给用户的内容…"
                        className="w-full rounded-lg border border-gray-200 bg-white p-3 text-sm dark:border-white/15 dark:bg-gray-800"
                      />
                      <div className="mt-2 flex gap-2">
                        <button
                          disabled={replyActing}
                          onClick={() => void handleReplyFeedback(f.id, 'replied')}
                          className="flex-1 rounded-full bg-black px-3 py-2 text-xs font-medium text-white disabled:opacity-50"
                        >
                          {replyActing ? '提交中…' : '回复用户'}
                        </button>
                        <button
                          disabled={replyActing}
                          onClick={() => void handleReplyFeedback(f.id, 'closed')}
                          className="rounded-full border border-gray-200 px-3 py-2 text-xs font-medium text-gray-600 disabled:opacity-50 dark:border-white/15 dark:text-gray-300"
                        >
                          关闭反馈
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </>
    );
  };

  const renderAnnouncement = () => (
    <>
      {renderHeader('官方通知')}
      <div className="flex-1 overflow-y-auto flex flex-col">
        <div className="px-4 py-2 flex justify-end">
          <button
            onClick={() => {
              setAnnounceDialogOpen(true);
              setAnnounceTitle('');
              setAnnounceContent('');
              setAnnounceKind('notice');
              setAnnouncePinned(false);
            }}
            className="h-9 px-4 rounded-full text-xs font-medium text-white btn-primary-gradient flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            发布通知
          </button>
        </div>
        <div className="px-4 pb-4 space-y-2">
          {announcementsLoading ? (
            <div className="text-center text-muted-foreground text-sm py-8">加载中...</div>
          ) : announcements.length === 0 ? (
            <div className="text-center text-muted-foreground text-sm py-10">
              还没有发布过通知
              <p className="mt-1 text-[11px] text-muted-foreground/70">
                发布后会显示在用户的「我的 → 官方通知」里
              </p>
            </div>
          ) : (
            announcements.map((a) => (
              <div key={a.id} className="bg-white rounded-xl p-3.5 flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    {a.pinned && (
                      <span className="shrink-0 rounded-[4px] bg-black px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
                        置顶
                      </span>
                    )}
                    <span className="min-w-0 truncate font-medium text-foreground text-sm">
                      【{NOTICE_KIND_LABELS[a.kind] || '通知'}】{a.title}
                    </span>
                  </div>
                  <div className="text-[12px] text-muted-foreground mt-1 line-clamp-2">
                    {a.content}
                  </div>
                  <div className="text-[11px] text-muted-foreground mt-2">
                    {formatTime(a.createdAt)}
                    {a.userId ? ` · 仅发给 ${a.targetNickname || '指定用户'}` : ' · 所有人可见'}
                    {typeof a.readCount === 'number' ? ` · ${a.readCount} 人已读` : ''}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    onClick={() => handleTogglePinNotice(a)}
                    className={`rounded-full px-2 py-1 text-[11px] font-medium ${
                      a.pinned ? 'bg-black text-white' : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {a.pinned ? '取消置顶' : '置顶'}
                  </button>
                  {a.id !== 'n_user_notice' && (
                    <button
                      onClick={() => handleDeleteAnnouncement(a.id, a.title)}
                      className="p-1.5 rounded-full text-destructive bg-destructive/10"
                      aria-label="删除"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Create announcement dialog */}
      {announceDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center fade-in">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setAnnounceDialogOpen(false)}
          />
          <div className="relative bg-white rounded-2xl p-5 w-[88%] max-w-sm slide-up">
            <h3 className="font-display text-lg text-primary font-bold mb-4">发布官方通知</h3>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-foreground font-medium mb-1 block">类型</label>
                <div className="flex gap-2">
                  {(['announcement', 'notice', 'activity'] as const).map((kind) => (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => setAnnounceKind(kind)}
                      className={`flex-1 h-9 rounded-full text-xs font-medium transition ${
                        announceKind === kind
                          ? 'bg-black text-white'
                          : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      【{NOTICE_KIND_LABELS[kind]}】
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-gray-50 px-3 py-2">
                <span className="text-xs text-gray-600">置顶显示</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={announcePinned}
                  onClick={() => setAnnouncePinned((v) => !v)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    announcePinned ? 'bg-black' : 'bg-gray-300'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                      announcePinned ? 'translate-x-5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>
              <div>
                <label className="text-xs text-foreground font-medium mb-1 block">标题</label>
                <Input
                  value={announceTitle}
                  onChange={(e) => setAnnounceTitle(e.target.value)}
                  placeholder="例如：奖励发放、特惠充值福利"
                  maxLength={60}
                  className="h-10 bg-white"
                />
              </div>
              <div>
                <label className="text-xs text-foreground font-medium mb-1 block">内容</label>
                <Textarea
                  value={announceContent}
                  onChange={(e) => setAnnounceContent(e.target.value)}
                  placeholder="请输入通知内容"
                  className="min-h-[120px] bg-white text-sm"
                />
              </div>
            </div>
            <div className="flex gap-3 mt-5">
              <button
                onClick={() => setAnnounceDialogOpen(false)}
                className="flex-1 h-10 rounded-full bg-muted text-muted-foreground text-sm font-medium"
                disabled={announceActing}
              >
                取消
              </button>
              <button
                onClick={handleCreateAnnouncement}
                className="flex-1 h-10 rounded-full btn-primary-gradient text-white text-sm font-medium disabled:opacity-60"
                disabled={announceActing}
              >
                {announceActing ? '发布中...' : '发布'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );

  const renderApiSettings = () => {
    const renderApiGroup = (mode: ApiMode, title: string, desc: string) => {
      const list = apiConfigs.filter((c: ApiConfig) => c.mode === mode);
      const activeId = activeApiIds[mode];
      return (
        <div key={mode} className="rounded-2xl border border-border bg-card p-3">
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-baseline gap-2 min-w-0">
              <h3 className="text-sm font-semibold text-foreground">{title}</h3>
              <span className="text-[11px] text-muted-foreground truncate">{desc}</span>
            </div>
            <button
              onClick={() => handleNewConfig(mode)}
              className="flex-shrink-0 px-2.5 h-7 rounded-full text-xs font-medium bg-gold-light text-gold-foreground"
            >
              + 新建配置
            </button>
          </div>
          {list.length === 0 ? (
            <div className="text-center py-4 text-xs text-muted-foreground">
              还没有配置，点右上角「新建配置」
            </div>
          ) : (
            <div className="space-y-2 mt-2">
              {list.map((cfg: ApiConfig) => {
                const isCurrent = cfg.id === activeId;
                const isEditing = cfg.id === editingId;
                return (
                  <div
                    key={cfg.id}
                    className={`relative flex items-center gap-3 p-3 rounded-xl border transition-all ${
                      isCurrent
                        ? 'border-primary bg-primary/5'
                        : isEditing
                        ? 'border-gold-light bg-gold-light/30'
                        : 'border-border bg-card'
                    }`}
                  >
                    <button
                      onClick={() => handleEditConfig(cfg.id)}
                      className="flex-1 min-w-0 text-left"
                    >
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-foreground truncate">{cfg.name}</p>
                        {isCurrent && (
                          <span className="flex-shrink-0 px-1.5 py-0.5 text-[10px] font-medium rounded-full text-primary-foreground bg-primary">
                            当前使用中
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">{cfg.model}</p>
                    </button>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <button
                        onClick={() => handleSelectConfig(cfg.id)}
                        disabled={isCurrent}
                        className={`px-2.5 h-7 rounded-full text-xs font-medium ${
                          isCurrent
                            ? 'bg-primary/10 text-primary cursor-default'
                            : 'bg-gold-light text-gold-foreground hover:opacity-80'
                        }`}
                      >
                        使用
                      </button>
                      <button
                        onClick={() => handleDeleteConfig(cfg.id)}
                        className="w-7 h-7 rounded-full hover:bg-muted flex items-center justify-center text-destructive"
                        aria-label="删除"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      );
    };

    return (
    <>
      {renderHeader('API 设置')}
      <div className="min-h-[100dvh] overflow-y-auto p-4 pb-32 space-y-4">
        {renderApiGroup('basic', '短文模式', '单次150字以内')}
        {renderApiGroup('super', '长文模式', '单次200字以上')}
        {renderApiGroup('phone', '手机模式', '微信式短消息聊天')}

        {/* Form */}
        <div ref={apiFormRef} className="pt-2 border-t border-border">
          <h3 className="text-sm font-medium text-foreground mb-1">
            {editingId ? '编辑配置' : '新建配置'}（{apiFormMode === 'basic' ? '短文模式' : apiFormMode === 'phone' ? '手机模式' : '长文模式'}）
          </h3>
          <p className="text-[11px] text-muted-foreground mb-3">
            每条配置只在所属模式下生效；点配置名称可修改，点上方「+ 新建配置」可新增
          </p>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <label className="text-sm text-foreground font-medium">配置名称</label>
              <Input onFocus={scrollFieldIntoView} value={configName} onChange={(e) => setConfigName(e.target.value)} placeholder="如：Claude写文" className="h-10 bg-white" />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm text-foreground font-medium">接口地址</label>
              <Input onFocus={scrollFieldIntoView} value={apiUrl} onChange={(e) => setApiUrl(e.target.value)} placeholder="https://api.example.com/v1" className="h-10 bg-white" />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm text-foreground font-medium">API Key</label>
              <div className="relative">
                <Input
                  onFocus={scrollFieldIntoView}
                  type={showApiKey ? 'text' : 'password'}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="sk-xxxxxxxx"
                  className="h-10 bg-white pr-10"
                />
                <button
                  onClick={() => setShowApiKey((s) => !s)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center text-muted-foreground"
                  aria-label={showApiKey ? '隐藏' : '显示'}
                >
                  {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm text-foreground font-medium">模型名</label>
              <Input onFocus={scrollFieldIntoView} value={apiModel} onChange={(e) => setApiModel(e.target.value)} placeholder="gpt-4o-mini" className="h-10 bg-white" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-sm text-foreground font-medium">温度</label>
                <Input onFocus={scrollFieldIntoView} type="number" step="0.05" min="0" max="1.2" value={apiTemp} onChange={(e) => setApiTemp(e.target.value)} placeholder="留空自动" className="h-10 bg-white" />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm text-foreground font-medium">最大 Token</label>
                <Input onFocus={scrollFieldIntoView} type="number" value={apiMaxToken} onChange={(e) => setApiMaxToken(e.target.value)} placeholder="留空自动" className="h-10 bg-white" />
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground">
              留空则按模型自动：Flash 短文 0.8 / 长文 0.85，V4 Pro 0.9；长文 900、短文 500 token。填写后以这里为准。
            </p>
            <button
              onClick={handleTestConnection}
              disabled={testingConn}
              className="w-full h-10 rounded-full text-sm font-medium disabled:opacity-60"
              style={{ background: 'hsl(42, 70%, 85%)', color: 'hsl(42, 70%, 30%)' }}
            >
              {testingConn ? '测试中...' : '测试连接'}
            </button>
            <button
              type="button"
              onClick={handleSaveSettings}
              className="w-full h-11 rounded-full bg-black text-white text-sm font-medium active:scale-[0.98] transition-transform"
            >
              保存配置
            </button>
          </div>
        </div>
      </div>
    </>
    );
  };

  const renderQrSettings = () => (
    <>
      {renderHeader('收款码设置')}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        <div>
          <label className="text-sm text-foreground font-medium">微信收款码</label>
          <input
            ref={wechatFileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleUploadQr('wechat', file);
            }}
          />
          {wechatQrUrl ? (
            <div className="mt-2 bg-white rounded-2xl p-3 space-y-3">
              <div className="flex justify-center">
                <Image
                  src={wechatQrUrl}
                  alt="微信收款码"
                  width={200}
                  height={200}
                  className="w-48 h-48 object-contain rounded-xl"
                />
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => wechatFileRef.current?.click()}
                  disabled={qrUploading === 'wechat'}
                  className="flex-1 h-9 rounded-full text-xs font-medium flex items-center justify-center gap-1"
                  style={{ background: 'hsl(42, 70%, 85%)', color: 'hsl(42, 70%, 30%)' }}
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  {qrUploading === 'wechat' ? '上传中...' : '重新上传'}
                </button>
                <button
                  onClick={() => handleDeleteQr('wechat')}
                  className="px-3 h-9 rounded-full text-xs font-medium bg-destructive/10 text-destructive"
                >
                  删除
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => wechatFileRef.current?.click()}
              disabled={qrUploading === 'wechat'}
              className="mt-2 w-full aspect-square rounded-2xl border-2 border-dashed border-border flex items-center justify-center bg-white disabled:opacity-60"
              style={{ borderStyle: 'dashed' }}
            >
              <div className="text-center">
                <Upload className="w-10 h-10 mx-auto mb-2 text-muted-foreground" />
                <div className="text-sm text-muted-foreground">点击上传微信收款码</div>
                {qrUploading === 'wechat' && (
                  <div className="text-xs text-muted-foreground mt-1">上传中...</div>
                )}
              </div>
            </button>
          )}
        </div>
        <div>
          <label className="text-sm text-foreground font-medium">支付宝收款码</label>
          <input
            ref={alipayFileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleUploadQr('alipay', file);
            }}
          />
          {alipayQrUrl ? (
            <div className="mt-2 bg-white rounded-2xl p-3 space-y-3">
              <div className="flex justify-center">
                <Image
                  src={alipayQrUrl}
                  alt="支付宝收款码"
                  width={200}
                  height={200}
                  className="w-48 h-48 object-contain rounded-xl"
                />
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => alipayFileRef.current?.click()}
                  disabled={qrUploading === 'alipay'}
                  className="flex-1 h-9 rounded-full text-xs font-medium flex items-center justify-center gap-1"
                  style={{ background: 'hsl(42, 70%, 85%)', color: 'hsl(42, 70%, 30%)' }}
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  {qrUploading === 'alipay' ? '上传中...' : '重新上传'}
                </button>
                <button
                  onClick={() => handleDeleteQr('alipay')}
                  className="px-3 h-9 rounded-full text-xs font-medium bg-destructive/10 text-destructive"
                >
                  删除
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => alipayFileRef.current?.click()}
              disabled={qrUploading === 'alipay'}
              className="mt-2 w-full aspect-square rounded-2xl border-2 border-dashed border-border flex items-center justify-center bg-white disabled:opacity-60"
              style={{ borderStyle: 'dashed' }}
            >
              <div className="text-center">
                <Upload className="w-10 h-10 mx-auto mb-2 text-muted-foreground" />
                <div className="text-sm text-muted-foreground">点击上传支付宝收款码</div>
                {qrUploading === 'alipay' && (
                  <div className="text-xs text-muted-foreground mt-1">上传中...</div>
                )}
              </div>
            </button>
          )}
        </div>
      </div>
    </>
  );

  const formatOrderTime = (iso?: string | null): string => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  };

  const renderRecharge = () => {
    const tabs: { key: 'pending' | 'unpaid' | 'paid'; label: string }[] = [
      { key: 'pending', label: '待确认' },
      { key: 'unpaid', label: '未支付' },
      { key: 'paid', label: '已支付' },
    ];
    const statusLabel: Record<string, string> = {
      pending: '待确认',
      manual_review: '待人工审核',
      paid: '已到账',
      expired: '已过期',
      cancelled: '已取消',
      rejected: '已驳回',
      revoked: '已撤销',
    };
    const revokeTarget = adminOrders.find((o) => o.id === revokeOrderId);
    return (
      <>
        {renderHeader('充值审核')}
        <div className="flex-1 overflow-y-auto flex flex-col">
          <div className="flex gap-2 px-4 pb-2">
            {tabs.map((t) => (
              <button
                key={t.key}
                onClick={() => setOrderTab(t.key)}
                className={`px-4 py-1.5 rounded-full text-sm transition-colors ${
                  orderTab === t.key ? 'bg-primary text-white' : 'bg-white text-muted-foreground'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="px-4 pb-2">
            <Input
              value={orderKeyword}
              onChange={(e) => setOrderKeyword(e.target.value)}
              placeholder="按昵称 / 用户ID / 订单号搜索"
              className="bg-white h-9 text-sm"
            />
          </div>

          <div className="px-4 pb-4 space-y-2">
            {ordersLoading ? (
              <div className="text-center text-muted-foreground text-sm py-8">加载中...</div>
            ) : adminOrders.length === 0 ? (
              <div className="text-center text-muted-foreground text-sm py-8">暂无记录</div>
            ) : (
              adminOrders.map((o) => (
                <div key={o.id} className="bg-white rounded-xl p-3.5">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div
                        className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-medium shrink-0"
                        style={{ background: 'linear-gradient(135deg, hsl(0, 0%, 50%), hsl(0, 0%, 30%))' }}
                      >
                        {o.nickname?.[0] || '?'}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-foreground truncate">{o.nickname || '未知用户'}</div>
                        <div className="text-[11px] text-muted-foreground truncate">ID: {o.userId}</div>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 px-2 py-0.5 rounded-full text-[11px] ${
                        o.status === 'pending' || o.status === 'manual_review'
                          ? 'bg-amber-100 text-amber-700'
                          : o.status === 'paid'
                            ? 'bg-emerald-100 text-emerald-700'
                            : o.status === 'revoked'
                              ? 'bg-red-100 text-red-600'
                              : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      {statusLabel[o.status] || o.status}
                    </span>
                  </div>

                  <div className="text-xs text-muted-foreground space-y-0.5 mb-2.5">
                    <div>
                      实付 <span className="text-red-500 font-semibold">¥{((o.payAmount || o.amountFen) / 100).toFixed(2)}</span>
                      {' · '}应发 <span className="text-amber-600 font-semibold">{o.coins}</span> 币
                    </div>
                    <div>下单时间：{formatOrderTime(o.createdAt)}</div>
                    {o.submittedAt && <div>用户已付款：{formatOrderTime(o.submittedAt)}</div>}
                    {o.paidAt && <div>到账时间：{formatOrderTime(o.paidAt)}</div>}
                    <div className="text-[10px] text-gray-400">订单号：{o.id}</div>
                  </div>

                  {o.status === 'revoked' && (
                    <div className="mb-2.5 rounded-lg bg-gray-50 px-3 py-2 text-[11px] text-gray-600">
                      <div>撤销时间：{o.revokedAt ? formatOrderTime(o.revokedAt) : '-'}</div>
                      {o.revokeReason && (
                        <div className="mt-0.5 whitespace-pre-wrap">撤销理由：{o.revokeReason}</div>
                      )}
                    </div>
                  )}

                  {o.status === 'paid' && (
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          setRevokeOrderId(o.id);
                          setRevokeReason('');
                        }}
                        disabled={orderActing === o.id}
                        className="flex-1 h-8 rounded-full text-white text-xs font-medium disabled:opacity-50"
                        style={{ background: '#dc2626' }}
                      >
                        撤销已发币
                      </button>
                    </div>
                  )}

                  {(o.status === 'pending' || o.status === 'manual_review') && (
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleConfirmOrder(o.id)}
                        disabled={orderActing === o.id}
                        className="flex-1 h-8 rounded-full bg-emerald-500 text-white text-xs font-medium disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5 inline mr-1" />
                        确认到账
                      </button>
                      <button
                        onClick={() => handleRejectOrder(o.id)}
                        disabled={orderActing === o.id}
                        className="flex-1 h-8 rounded-full text-white text-xs font-medium disabled:opacity-50"
                        style={{ background: 'hsl(0, 0%, 45%)' }}
                      >
                        <X className="w-3.5 h-3.5 inline mr-1" />
                        驳回
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {revokeOrderId && (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
            <div
              className="absolute inset-0 bg-black/50"
              onClick={() => {
                if (!revokeActing) setRevokeOrderId(null);
              }}
            />
            <div className="relative w-full max-w-sm rounded-2xl bg-white p-5 dark:bg-gray-800">
              <h3 className="font-display text-lg font-bold text-primary dark:text-gray-100">
                撤销充值订单
              </h3>
              <p className="mt-1 text-xs text-muted-foreground dark:text-gray-400">
                {revokeTarget
                  ? `用户：${revokeTarget.nickname || revokeTarget.userId} · 应发 ${revokeTarget.coins} 币`
                  : '将回收该订单发放的共鸣币'}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground dark:text-gray-400">
                撤销后会回收已发放的币，并给用户发送消息通知。
              </p>
              <Textarea
                value={revokeReason}
                onChange={(e) => setRevokeReason(e.target.value)}
                placeholder="请输入撤销理由（会显示在用户的消息通知里）"
                rows={3}
                className="mt-3 w-full rounded-xl border border-border bg-background p-3 text-sm dark:border-gray-700 dark:bg-gray-700 dark:text-gray-100"
              />
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => setRevokeOrderId(null)}
                  disabled={revokeActing}
                  className="flex-1 h-10 rounded-full bg-muted text-sm font-medium text-foreground disabled:opacity-50 dark:bg-gray-700 dark:text-gray-200"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={() => void handleRevokeOrder()}
                  disabled={revokeActing}
                  className="flex-1 h-10 rounded-full text-sm font-medium text-white disabled:opacity-50"
                  style={{ background: '#dc2626' }}
                >
                  {revokeActing ? '处理中…' : '确认撤销'}
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  };

  const renderBanner = () => {
    const items = bannerText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const previewDuration = Number(bannerDuration) || 12;

    return (
      <>
        {renderHeader('横幅弹幕')}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            横幅显示在「首页」和「官方社区」页顶部，文字从右往左循环滚动。
          </p>

          <div className="rounded-2xl bg-white dark:bg-gray-800 p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-foreground">启用横幅</div>
              <div className="text-[11px] text-muted-foreground mt-0.5">
                {bannerEnabled ? '已启用，前台正在显示' : '已关闭，前台不显示'}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => handleBannerSwitch(true)}
                disabled={bannerSaving || bannerLoading}
                className={`h-8 px-4 rounded-full text-xs font-medium transition-colors disabled:opacity-50 ${
                  bannerEnabled
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground'
                }`}
              >
                启用
              </button>
              <button
                type="button"
                onClick={() => handleBannerSwitch(false)}
                disabled={bannerSaving || bannerLoading}
                className={`h-8 px-4 rounded-full text-xs font-medium transition-colors disabled:opacity-50 ${
                  !bannerEnabled
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground'
                }`}
              >
                关闭
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-gray-800 p-4">
            <div className="flex items-center justify-between mb-1">
              <div className="text-sm font-semibold text-foreground">弹幕内容</div>
              <span className="text-[11px] text-muted-foreground">{items.length}/20 条</span>
            </div>
            <p className="text-[11px] text-muted-foreground mb-2">
              一行一条，按顺序循环滚动，单条最多 120 字。
            </p>
            <Textarea
              value={bannerText}
              onChange={(e) => setBannerText(e.target.value.slice(0, 2000))}
              rows={5}
              placeholder={'例如：\n新角色「秦硕」已上线\n周末充值双倍共鸣币'}
              className="min-h-[120px] bg-white dark:bg-gray-900 dark:text-gray-100"
            />
          </div>

          <div className="rounded-2xl bg-white dark:bg-gray-800 p-4">
            <div className="text-sm font-semibold text-foreground">滚动时长</div>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              跑完一整轮需要几秒，数字越小滚得越快。
            </p>
            <div className="flex items-center gap-3 mt-3">
              <input
                type="range"
                min={3}
                max={60}
                step={1}
                value={Math.min(60, Math.max(3, previewDuration))}
                onChange={(e) => setBannerDuration(e.target.value)}
                className="flex-1 accent-amber-500"
                aria-label="滚动时长"
              />
              <Input
                value={bannerDuration}
                onChange={(e) => setBannerDuration(e.target.value.replace(/[^\d]/g, '').slice(0, 3))}
                inputMode="numeric"
                className="w-16 h-9 text-center bg-white dark:bg-gray-900"
              />
              <span className="text-xs text-muted-foreground">秒</span>
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-gray-800 p-4">
            <div className="text-sm font-semibold text-foreground mb-2">展示位置</div>
            <label className="flex items-center justify-between py-1.5">
              <span className="text-sm text-foreground">首页</span>
              <Checkbox
                checked={bannerPages.discover}
                onCheckedChange={(v) => setBannerPages((p) => ({ ...p, discover: v === true }))}
              />
            </label>
            <label className="flex items-center justify-between py-1.5">
              <span className="text-sm text-foreground">官方社区</span>
              <Checkbox
                checked={bannerPages.community}
                onCheckedChange={(v) => setBannerPages((p) => ({ ...p, community: v === true }))}
              />
            </label>
          </div>

          <div className="rounded-2xl bg-white dark:bg-gray-800 p-4">
            <div className="text-sm font-semibold text-foreground mb-2">效果预览</div>
            {items.length > 0 ? (
              <MarqueeBannerView items={items} duration={previewDuration} />
            ) : (
              <div className="text-[11px] text-muted-foreground py-2">先在上面填写弹幕内容</div>
            )}
          </div>

          <button
            type="button"
            onClick={handleSaveBanner}
            disabled={bannerSaving || bannerLoading}
            className="w-full h-11 rounded-full font-medium text-sm text-white disabled:opacity-50"
            style={{ background: 'hsl(0, 0%, 35%)' }}
          >
            {bannerSaving ? '保存中…' : '保存'}
          </button>
        </div>
      </>
    );
  };

  const renderAudit = () => (
    <>
      {renderHeader('操作审计')}
      <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-2">
        {auditList.length === 0 ? (
          <div className="text-center text-muted-foreground text-sm py-8">暂无操作记录</div>
        ) : (
          auditList.map((a) => (
            <div key={a.id} className="bg-white rounded-xl p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-foreground">{a.adminName}</span>
                <span className="text-[11px] text-muted-foreground">{formatTime(a.createdAt)}</span>
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                操作：{a.actionType} · 目标：{a.targetType || '-'}
              </div>
              {a.detail && (
                <div className="text-xs text-muted-foreground mt-0.5">详情：{a.detail}</div>
              )}
            </div>
          ))
        )}
      </div>
    </>
  );

  return (
    <div
      className={`w-full bg-background dark:bg-gray-900 flex flex-col ${
        currentView === 'api' ? 'min-h-[100dvh]' : 'h-full overflow-hidden'
      }`}
    >
      {currentView === 'home' && renderHome()}
      {currentView === 'stats' && renderStats()}
      {currentView === 'users' && renderUsers()}
      {currentView === 'characters' && renderCharacters()}
      {currentView === 'boost' && renderBoost()}
      {currentView === 'api' && renderApiSettings()}
      {currentView === 'qr' && renderQrSettings()}
      {currentView === 'recharge' && renderRecharge()}
      {currentView === 'feedback' && renderFeedback()}
      {currentView === 'announcement' && renderAnnouncement()}
      {currentView === 'banner' && renderBanner()}
      {currentView === 'invite' && renderInvite()}
      {currentView === 'audit' && renderAudit()}

      {myBalanceDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setMyBalanceDialogOpen(false)}
          />
          <div className="relative w-full max-w-sm bg-white dark:bg-gray-800 rounded-2xl p-5 shadow-xl">
            <h3 className="font-display text-lg font-bold text-foreground dark:text-gray-100 text-center mb-1">
              修改我的余额
            </h3>
            <p className="text-sm text-muted-foreground dark:text-gray-400 text-center mb-4">
              请输入您要修改的余额数值
            </p>
            <input
              type="number"
              value={myBalanceInput}
              onChange={(e) => setMyBalanceInput(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-border dark:border-gray-700 bg-background dark:bg-gray-700 text-foreground dark:text-gray-100 text-lg font-semibold text-center tnum focus:outline-none focus:ring-2 focus:ring-primary/30"
              autoFocus
            />
            <div className="flex gap-3 mt-5">
              <button
                type="button"
                onClick={() => setMyBalanceDialogOpen(false)}
                className="flex-1 py-2.5 rounded-xl border border-border dark:border-gray-600 text-foreground dark:text-gray-100 font-medium active:scale-[0.98] transition-transform"
              >
                取消
              </button>
              <button
                type="button"
                onClick={async () => {
                  const n = Number(myBalanceInput);
                  if (isNaN(n) || n < 0) {
                    toast.error('请输入有效数值');
                    return;
                  }
                  try {
                    const delta = n - Number(user?.coins || 0);
                    const res = await fetch(
                      `/api/admin/users/${encodeURIComponent(user?.id || '')}/coins`,
                      {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        credentials: 'same-origin',
                        body: JSON.stringify({ delta }),
                      },
                    );
                    const data = await res.json().catch(() => ({}));
                    if (!res.ok) throw new Error(data?.message || '修改失败');
                    await refreshUser();
                    toast.success(`余额已设为 ${data.coins}`);
                    setMyBalanceDialogOpen(false);
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : '修改失败');
                  }
                }}
                className="flex-1 py-2.5 rounded-xl text-white font-medium active:scale-[0.98] transition-transform"
                style={{ background: 'hsl(0, 0%, 35%)' }}
              >
                确认修改
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminPage;
