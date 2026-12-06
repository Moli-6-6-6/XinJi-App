import { createContext, useContext, useState, ReactNode, useCallback, useEffect } from 'react';
import { toast } from 'sonner';

export interface AuthUser {
  id: string;
  shortId?: string;
  nickname: string;
  avatarUrl?: string;
  signature?: string;
  email?: string;
  hasEmail?: boolean;
  gender?: string; // 允许任意值，原 'male' | 'female' | 'other' | 'unknown'
  birthday?: string;
  coins: number;
  account?: string;
  role?: 'user' | 'admin';
}

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  loading: boolean;
  /** 仅设置本地状态（历史接口，登录请用 loginWithPassword） */
  login: (user: AuthUser) => void;
  loginWithPassword: (nickname: string, password: string) => Promise<AuthUser>;
  register: (payload: { code: string; nickname: string; password: string }) => Promise<AuthUser>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  updateUser: (patch: Partial<AuthUser>) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const USER_KEY = 'auth_user';
const USER_INFO_KEY = 'user_info';

// 本地只做界面缓存，真正的身份由服务端 /api/auth/me 决定
function readCache(): AuthUser | null {
  try {
    const raw = localStorage.getItem(USER_KEY) || localStorage.getItem(USER_INFO_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

function writeCache(u: AuthUser | null): void {
  try {
    if (u) {
      const json = JSON.stringify(u);
      localStorage.setItem(USER_KEY, json);
      localStorage.setItem(USER_INFO_KEY, json);
    } else {
      localStorage.removeItem(USER_KEY);
      localStorage.removeItem(USER_INFO_KEY);
    }
  } catch {
    // ignore
  }
}

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<AuthUser | null>(() => readCache());
  const [loading, setLoading] = useState(true);

  const applyUser = useCallback((u: AuthUser | null) => {
    setUser(u);
    writeCache(u);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { credentials: 'same-origin' });
      if (res.status === 403) {
        applyUser(null);
        try {
          const data = await res.json();
          toast.error(data?.message || '账号已被封禁');
        } catch {
          toast.error('账号已被封禁');
        }
        return;
      }
      if (!res.ok) {
        applyUser(null);
        return;
      }
      const data = await res.json();
      applyUser((data?.user as AuthUser) ?? null);
    } catch {
      // 网络异常时保留本地缓存，避免界面闪一下退出
    }
  }, [applyUser]);

  // 启动时向服务端确认一次身份
  useEffect(() => {
    refreshUser().finally(() => setLoading(false));
  }, [refreshUser]);

  // 每 5 分钟确认一次，既保持会话不过期，也让后台"在线"统计更准
  useEffect(() => {
    const timer = setInterval(() => {
      void refreshUser();
    }, 5 * 60 * 1000);
    return () => clearInterval(timer);
  }, [refreshUser]);

  useEffect(() => {
    const onBalanceChanged = (e: Event): void => {
      const next = Number((e as CustomEvent<number>).detail);
      if (!Number.isFinite(next)) return;
      setUser((prev) => (prev ? { ...prev, coins: next } : prev));
    };
    window.addEventListener('balance-changed', onBalanceChanged as EventListener);
    return () => window.removeEventListener('balance-changed', onBalanceChanged as EventListener);
  }, []);

  const loginWithPassword = async (nickname: string, password: string): Promise<AuthUser> => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nickname, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.message || '登录失败');
    const u = data.user as AuthUser;
    applyUser(u);
    return u;
  };

  const register = async (payload: {
    code: string;
    nickname: string;
    password: string;
  }): Promise<AuthUser> => {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.message || '注册失败');
    const u = data.user as AuthUser;
    applyUser(u);
    return u;
  };

  const login = (u: AuthUser): void => {
    applyUser(u);
  };

  const logout = (): void => {
    void fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    applyUser(null);
  };

  // 局部更新当前用户（头像/昵称/签名等），同步到全局状态与本地缓存
  const updateUser = useCallback((patch: Partial<AuthUser>) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next: AuthUser = { ...prev, ...patch };
      writeCache(next);
      return next;
    });
  }, []);

  const value: AuthContextValue = {
    user,
    isAuthenticated: !!user,
    loading,
    login,
    loginWithPassword,
    register,
    logout,
    refreshUser,
    updateUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth 必须在 AuthProvider 内使用');
  }
  return ctx;
}
