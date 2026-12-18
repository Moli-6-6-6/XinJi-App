import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useAuth } from './AuthContext';

export interface NotificationItem {
  id: string;
  kind: 'announcement' | 'notice' | 'activity';
  title: string;
  content: string;
  pinned: boolean;
  read: boolean;
  createdAt: string;
}

export interface AdminPendingCounts {
  orders: number;
  feedbacks: number;
}

interface NotificationContextValue {
  unreadCount: number;
  notifications: NotificationItem[];
  adminPendingCounts: AdminPendingCounts;
  fetchNotifications: () => Promise<NotificationItem[]>;
  fetchAdminPendingCounts: () => Promise<AdminPendingCounts>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextValue | undefined>(undefined);
const USER_NOTICE_ID = 'n_user_notice';

async function putNotificationsRead(ids: string[]): Promise<void> {
  const res = await fetch('/api/notifications/read', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ ids }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok || Number(data?.updated || 0) < ids.length) {
    throw new Error(data?.message || '标记已读失败');
  }
}

export const NotificationProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [adminPendingCounts, setAdminPendingCounts] = useState<AdminPendingCounts>({ orders: 0, feedbacks: 0 });
  const notificationsRef = useRef<NotificationItem[]>([]);

  const commitNotifications = useCallback((items: NotificationItem[]) => {
    notificationsRef.current = items;
    setNotifications(items);
  }, []);

  const fetchNotifications = useCallback(async (): Promise<NotificationItem[]> => {
    if (!user?.id) {
      commitNotifications([]);
      return [];
    }
    const res = await fetch('/api/notifications', { credentials: 'same-origin' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.message || '加载通知失败');
    const items: NotificationItem[] = Array.isArray(data?.items) ? data.items : [];
    commitNotifications(items);
    return items;
  }, [user?.id, commitNotifications]);

  const fetchAdminPendingCounts = useCallback(async (): Promise<AdminPendingCounts> => {
    if (user?.role !== 'admin') {
      const empty = { orders: 0, feedbacks: 0 };
      setAdminPendingCounts(empty);
      return empty;
    }
    const res = await fetch('/api/admin/notifications', { credentials: 'same-origin' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.message || '加载后台待处理数量失败');
    const counts = {
      orders: Number(data?.awaitingReview ?? data?.pendingOrders ?? 0),
      feedbacks: Number(data?.pendingFeedbacks ?? 0),
    };
    setAdminPendingCounts(counts);
    return counts;
  }, [user?.role]);

  const markAsRead = useCallback(async (id: string): Promise<void> => {
    if (!id) return;
    await putNotificationsRead([id]);
    commitNotifications(
      notificationsRef.current.map((item) => (item.id === id ? { ...item, read: true } : item)),
    );
  }, [commitNotifications]);

  const markAllAsRead = useCallback(async (): Promise<void> => {
    // 用户须知仍须在弹窗中阅读 5 秒后单独确认，不能随列表批量已读
    const ids = notificationsRef.current
      .filter((item) => !item.read && item.id !== USER_NOTICE_ID)
      .map((item) => item.id);
    if (ids.length === 0) return;
    await putNotificationsRead(ids);
    const readIds = new Set(ids);
    commitNotifications(
      notificationsRef.current.map((item) => (readIds.has(item.id) ? { ...item, read: true } : item)),
    );
  }, [commitNotifications]);

  useEffect(() => {
    commitNotifications([]);
    setAdminPendingCounts({ orders: 0, feedbacks: 0 });
    if (user?.id) void fetchNotifications().catch(() => {});
    if (user?.role === 'admin') void fetchAdminPendingCounts().catch(() => {});
  }, [user?.id, user?.role, fetchNotifications, fetchAdminPendingCounts, commitNotifications]);

  const unreadCount = useMemo(
    () => notifications.filter((item) => !item.read).length,
    [notifications],
  );

  const value = useMemo(
    () => ({
      unreadCount,
      notifications,
      adminPendingCounts,
      fetchNotifications,
      fetchAdminPendingCounts,
      markAsRead,
      markAllAsRead,
    }),
    [
      unreadCount,
      notifications,
      adminPendingCounts,
      fetchNotifications,
      fetchAdminPendingCounts,
      markAsRead,
      markAllAsRead,
    ],
  );

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
};

export const useNotifications = (): NotificationContextValue => {
  const context = useContext(NotificationContext);
  if (!context) throw new Error('useNotifications 必须在 NotificationProvider 内使用');
  return context;
};
