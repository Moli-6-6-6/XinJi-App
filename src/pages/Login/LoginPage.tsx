import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { Copy, Eye, EyeOff, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@client/src/contexts/AuthContext';

const REMEMBER_KEY = 'xj_remember_account';

interface Remembered {
  nickname: string;
  password: string;
}

function readRemembered(): Remembered | null {
  try {
    const raw = localStorage.getItem(REMEMBER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(atob(raw));
    if (parsed && typeof parsed.nickname === 'string') {
      return { nickname: parsed.nickname, password: String(parsed.password || '') };
    }
  } catch {
    /* ignore */
  }
  return null;
}

function writeRemembered(value: Remembered | null): void {
  try {
    if (value) {
      localStorage.setItem(REMEMBER_KEY, btoa(JSON.stringify(value)));
    } else {
      localStorage.removeItem(REMEMBER_KEY);
    }
  } catch {
    /* ignore */
  }
}

// 只接受以 / 开头且不以 //、/\ 开头的站内路径，其余一律回发现页
function safeRedirect(raw: string | null): string {
  try {
    if (!raw) return '/discover';
    if (!raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return '/discover';
    return raw;
  } catch {
    return '/discover';
  }
}

export default function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { loginWithPassword } = useAuth();
  const [nickname, setNickname] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showForgot, setShowForgot] = useState(false);

  // 忘记密码 → 开发阶段先引导用户联系管理员
  const ADMIN_QQ = '3985594802';

  const copyAdminQQ = async () => {
    try {
      await navigator.clipboard.writeText(ADMIN_QQ);
      toast.success('QQ 号已复制');
    } catch {
      try {
        const el = document.createElement('textarea');
        el.value = ADMIN_QQ;
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
        toast.success('QQ 号已复制');
      } catch {
        toast.error('复制失败，请手动长按复制');
      }
    }
  };

  // 勾选过「记住账号」就直接把昵称和密码填上
  useEffect(() => {
    const saved = readRemembered();
    if (saved) {
      setNickname(saved.nickname);
      setPassword(saved.password);
      setRemember(true);
    }
  }, []);

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = nickname.trim();
    if (!name || !password) {
      toast.error('请输入昵称和密码');
      return;
    }
    if (submitting) return;
    setSubmitting(true);
    try {
      await loginWithPassword(name, password);
      if (remember) {
        writeRemembered({ nickname: name, password });
      } else {
        writeRemembered(null);
      }
      toast.success('登录成功');
      navigate(safeRedirect(searchParams.get('redirect')), { replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '登录失败');
    } finally {
      setSubmitting(false);
    }
  };

  const openForgot = () => setShowForgot(true);

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-[#faf8f6] px-6 py-10">
      <div className="flex w-full max-w-sm flex-col items-center">
        <img
          src="/icons/logo-192.png"
          alt="心迹共鸣 Logo"
          width={96}
          height={96}
          draggable={false}
          className="mb-6 h-24 w-24 select-none rounded-[22%] object-cover drop-shadow-[0_14px_28px_rgba(74,10,18,0.28)]"
        />
        <h1 className="mb-10 text-3xl font-bold tracking-wide text-black">心迹共鸣</h1>

        <form className="w-full space-y-5" onSubmit={handleLogin}>
          <input
            type="text"
            value={nickname}
            onChange={(event) => setNickname(event.target.value)}
            placeholder="请输入昵称"
            autoComplete="username"
            className="h-13 w-full rounded-xl border border-red-500 bg-white px-4 py-3 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-red-600 focus:ring-4 focus:ring-red-100"
          />

          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="请输入密码"
              autoComplete="current-password"
              className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 pr-12 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-red-400 focus:ring-4 focus:ring-red-100"
            />
            <button
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 transition hover:text-red-600"
              aria-label={showPassword ? '隐藏密码' : '显示密码'}
            >
              {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>

          <div className="flex items-center justify-between">
            <label className="flex w-fit cursor-pointer select-none items-center gap-2 text-sm text-gray-600">
              <input
                type="checkbox"
                checked={remember}
                onChange={(event) => {
                  const next = event.target.checked;
                  setRemember(next);
                  if (!next) writeRemembered(null);
                }}
                className="h-4 w-4 rounded border-red-400 accent-red-600"
              />
              记住账号
            </label>
            <button
              type="button"
              onClick={openForgot}
              className="text-sm text-gray-500 active:text-red-600"
            >
              忘记密码？
            </button>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-full bg-black py-3.5 text-base font-medium text-white shadow-md transition hover:bg-gray-800 active:scale-[0.99] disabled:opacity-60"
          >
            {submitting ? '登录中…' : '登录'}
          </button>
        </form>

        <p className="mt-8 text-sm text-gray-500">
          还没有账号？
          <Link to="/register" className="ml-1 font-medium text-red-700 hover:text-red-800">
            立即注册
          </Link>
        </p>
      </div>

      {showForgot && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-6"
          onClick={() => setShowForgot(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-white p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-gray-900">忘记密码</h3>
              <button
                type="button"
                onClick={() => setShowForgot(false)}
                className="p-1 text-gray-400"
                aria-label="关闭"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#faf8f6] px-4 py-5 text-center">
              <p className="text-sm font-semibold text-gray-900">开发阶段功能暂未完善</p>
              <p className="mt-2 text-sm leading-6 text-gray-600">忘记密码请联系管理员处理</p>
              <div className="mt-4 flex items-center justify-center gap-2">
                <span className="text-sm text-gray-600">联系QQ：</span>
                <span className="font-mono text-base font-bold tracking-wide text-red-700">
                  {ADMIN_QQ}
                </span>
                <button
                  type="button"
                  onClick={() => void copyAdminQQ()}
                  className="flex items-center gap-1 rounded-full border border-red-200 bg-white px-2.5 py-1 text-[11px] font-medium text-red-700 active:scale-[0.97]"
                >
                  <Copy className="h-3 w-3" />
                  复制
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowForgot(false)}
              className="mt-4 w-full rounded-full bg-black py-3 text-sm font-medium text-white active:scale-[0.99]"
            >
              我知道了
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
