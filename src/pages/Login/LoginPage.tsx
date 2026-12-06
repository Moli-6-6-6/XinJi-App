import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { Eye, EyeOff, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@client/src/contexts/AuthContext';
import { DEFAULT_EMAIL_SUFFIX, EMAIL_SUFFIXES, buildEmail } from '@client/src/lib/email-suffix';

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
  // 忘记密码：邮箱 → 验证码 → 新密码
  const [fpEmailLocal, setFpEmailLocal] = useState('');
  const [fpSuffix, setFpSuffix] = useState(DEFAULT_EMAIL_SUFFIX);
  const [fpCode, setFpCode] = useState('');
  const [fpPassword, setFpPassword] = useState('');
  const [fpSending, setFpSending] = useState(false);
  const [fpSubmitting, setFpSubmitting] = useState(false);
  const [fpCooldown, setFpCooldown] = useState(0);
  const fpEmail = buildEmail(fpEmailLocal, fpSuffix);

  useEffect(() => {
    if (fpCooldown <= 0) return;
    const timer = window.setInterval(() => setFpCooldown((n) => (n > 0 ? n - 1 : 0)), 1000);
    return () => window.clearInterval(timer);
  }, [fpCooldown]);

  // 忘记密码：邮箱验证码重置（见下方弹窗）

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
      toast.error('请输入昵称/邮箱和密码');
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

  const sendResetCode = async () => {
    if (!fpEmail.includes('@')) {
      toast.error('请输入邮箱账号');
      return;
    }
    if (fpSending || fpCooldown > 0) return;
    setFpSending(true);
    try {
      const res = await fetch('/api/auth/send-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: fpEmail, purpose: 'reset' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '发送失败');
      toast.success('验证码已发送，请查收邮箱（含垃圾箱）');
      setFpCooldown(60);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '发送失败');
    } finally {
      setFpSending(false);
    }
  };

  const submitReset = async () => {
    if (!fpCode.trim()) {
      toast.error('请输入验证码');
      return;
    }
    if (fpPassword.length < 6) {
      toast.error('新密码至少 6 位');
      return;
    }
    if (fpSubmitting) return;
    setFpSubmitting(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: fpEmail, code: fpCode.trim(), password: fpPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '重置失败');
      toast.success('密码已重置，请用新密码登录');
      setNickname(fpEmail);
      setPassword('');
      setFpCode('');
      setFpPassword('');
      setShowForgot(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '重置失败');
    } finally {
      setFpSubmitting(false);
    }
  };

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
            placeholder="请输入昵称/邮箱"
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

            <div className="space-y-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={fpEmailLocal}
                  onChange={(event) => setFpEmailLocal(event.target.value.trim())}
                  placeholder="邮箱账号（只填 @ 前面的部分）"
                  className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-red-400"
                />
                <select
                  value={fpSuffix}
                  onChange={(event) => setFpSuffix(event.target.value)}
                  className="w-[120px] shrink-0 rounded-xl border border-gray-200 bg-white px-2 py-2.5 text-sm text-gray-900 outline-none focus:border-red-400"
                >
                  {EMAIL_SUFFIXES.map((suffix) => (
                    <option key={suffix} value={suffix}>
                      {suffix}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={fpCode}
                  onChange={(event) => setFpCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="邮箱验证码"
                  inputMode="numeric"
                  maxLength={6}
                  className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-red-400"
                />
                <button
                  type="button"
                  onClick={() => void sendResetCode()}
                  disabled={fpSending || fpCooldown > 0}
                  className="w-[120px] shrink-0 rounded-xl bg-red-600 py-2.5 text-xs font-medium text-white active:scale-[0.98] disabled:opacity-50"
                >
                  {fpCooldown > 0 ? `${fpCooldown}s 后重发` : fpSending ? '发送中…' : '获取验证码'}
                </button>
              </div>

              <input
                type="password"
                value={fpPassword}
                onChange={(event) => setFpPassword(event.target.value)}
                placeholder="新密码（至少 6 位）"
                autoComplete="new-password"
                className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-red-400"
              />

              <p className="text-[11px] leading-5 text-gray-400">
                没收到？看一下垃圾邮件；只有绑定过邮箱的账号才能自助重置。
              </p>
            </div>

            <button
              type="button"
              onClick={() => void submitReset()}
              disabled={fpSubmitting}
              className="mt-4 w-full rounded-full bg-black py-3 text-sm font-medium text-white active:scale-[0.99] disabled:opacity-60"
            >
              {fpSubmitting ? '提交中…' : '重置密码'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
