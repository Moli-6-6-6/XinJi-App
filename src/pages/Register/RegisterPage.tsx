import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, EyeOff, Gift } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { DEFAULT_EMAIL_SUFFIX, buildEmail } from '@client/src/lib/email-suffix';
import EmailSuffixSelect from '@client/src/components/EmailSuffixSelect';

// 邀请码入口暂时隐藏（不是删除）：恢复时改成 true 即可；后端也允许无邀请码注册
const SHOW_INVITE_CODE = false;

export default function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [inviteCode, setInviteCode] = useState(() =>
    (searchParams.get('invite') || '').replace(/\D/g, '').slice(0, 6),
  );
  const [nickname, setNickname] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [emailLocal, setEmailLocal] = useState('');
  const [emailSuffix, setEmailSuffix] = useState(DEFAULT_EMAIL_SUFFIX);
  const [emailCode, setEmailCode] = useState('');
  const [codeSending, setCodeSending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  const fullEmail = buildEmail(emailLocal, emailSuffix);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => setCooldown((n) => (n > 0 ? n - 1 : 0)), 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const handleSendCode = async () => {
    if (codeSending || cooldown > 0) return;
    if (!fullEmail || !fullEmail.includes('@')) {
      toast.error('请输入邮箱账号');
      return;
    }
    setCodeSending(true);
    try {
      const res = await fetch('/api/auth/send-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: fullEmail, purpose: 'register' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '发送失败');
      toast.success('验证码已发送，请查收邮箱（含垃圾箱）');
      setCooldown(Number(data?.cooldown) || 60);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '发送失败');
    } finally {
      setCodeSending(false);
    }
  };

  const handleRegister = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const code = inviteCode.trim();
    if (SHOW_INVITE_CODE && !code) {
      toast.error('请输入邀请码');
      return;
    }
    if (!nickname.trim()) {
      toast.error('请输入昵称');
      return;
    }
    if (!fullEmail || !fullEmail.includes('@')) {
      toast.error('请输入邮箱账号');
      return;
    }
    if (!emailCode.trim()) {
      toast.error('请输入邮箱验证码');
      return;
    }
    if (password.length < 6) {
      toast.error('密码至少 6 位');
      return;
    }
    if (password !== confirmPassword) {
      toast.error('两次输入的密码不一致');
      return;
    }
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          nickname: nickname.trim(),
          password,
          email: fullEmail,
          emailCode: emailCode.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data?.message || '注册失败');
        return;
      }
      toast.success(
        `注册成功，赠送 100 共鸣币${data?.user?.shortId ? `，你的 ID 是 ${data.user.shortId}` : ''}`,
      );
      navigate('/login');
    } catch {
      toast.error('网络异常，请稍后重试');
    }
  };

  const handleCopyQQ = async () => {
    const qq = '3985594802';
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(qq);
        toast.success('QQ 已复制');
        return;
      }
      throw new Error('clipboard unavailable');
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = qq;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        toast.success('QQ 已复制');
      } catch {
        toast.error('复制失败，请手动复制');
      }
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#faf8f6]">
      <header className="flex h-14 items-center px-4">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="rounded-full p-2 text-gray-800 transition hover:bg-red-50 hover:text-red-700"
          aria-label="返回"
        >
          <ArrowLeft className="h-6 w-6" />
        </button>
      </header>

      <main className="mx-auto w-full max-w-sm px-6 pb-10 pt-8">
        <h1 className="text-3xl font-bold text-black">创建账号</h1>
        <p className="mt-3 text-sm text-gray-500">加入心迹共鸣，遇见你的专属角色</p>
        <div className="mb-8 mt-3 inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-medium text-amber-700">
          <Gift className="h-3.5 w-3.5" />
          注册即赠 100 共鸣币
        </div>

        <form className="space-y-4" onSubmit={handleRegister}>
          {SHOW_INVITE_CODE && (
            <input
              type="text"
              value={inviteCode}
              onChange={(event) => setInviteCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="输入专属邀请码"
              inputMode="numeric"
              maxLength={6}
              className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-red-400 focus:ring-4 focus:ring-red-100"
            />
          )}
          <input
            type="text"
            value={nickname}
            onChange={(event) => setNickname(event.target.value)}
            placeholder="请输入昵称"
            autoComplete="nickname"
            className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-red-400 focus:ring-4 focus:ring-red-100"
          />

          <div>
            <div className="flex items-start gap-2">
              <input
                type="text"
                value={emailLocal}
                onChange={(event) => setEmailLocal(event.target.value.trim())}
                placeholder="邮箱账号（@ 前）"
                autoComplete="email"
                className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-red-400 focus:ring-4 focus:ring-red-100"
              />
              <div className="w-[130px] shrink-0">
                <EmailSuffixSelect
                  value={emailSuffix}
                  onChange={setEmailSuffix}
                  className="h-[46px]"
                />
                <p className="mt-1 text-center text-[10px] leading-none text-gray-400">点击选择更多邮箱</p>
              </div>
            </div>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={emailCode}
              onChange={(event) => setEmailCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="邮箱验证码"
              inputMode="numeric"
              maxLength={6}
              className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-red-400 focus:ring-4 focus:ring-red-100"
            />
            <button
              type="button"
              onClick={() => void handleSendCode()}
              disabled={codeSending || cooldown > 0}
              className="w-[130px] shrink-0 rounded-xl bg-red-600 py-3 text-sm font-medium text-white transition active:scale-[0.98] disabled:opacity-50"
            >
              {cooldown > 0 ? `${cooldown}s 后重发` : codeSending ? '发送中…' : '获取验证码'}
            </button>
          </div>

          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="请输入密码"
              autoComplete="new-password"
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

          <div className="relative">
            <input
              type={showConfirmPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              placeholder="请再次输入密码"
              autoComplete="new-password"
              className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 pr-12 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-red-400 focus:ring-4 focus:ring-red-100"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((visible) => !visible)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 transition hover:text-red-600"
              aria-label={showConfirmPassword ? '隐藏密码' : '显示密码'}
            >
              {showConfirmPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>

          <button
            type="submit"
            className="mt-3 w-full rounded-full bg-black py-3.5 text-base font-medium text-white shadow-md transition hover:bg-gray-800 active:scale-[0.99]"
          >
            注册
          </button>
        </form>

        <div
          className={`mt-8 flex items-center text-sm ${
            SHOW_INVITE_CODE ? 'justify-between' : 'justify-start'
          }`}
        >
          <p className="text-gray-500">
            已有账号？
            <Link to="/login" className="ml-1 font-medium text-red-700 hover:text-red-800">
              去登录
            </Link>
          </p>
          {SHOW_INVITE_CODE && (
            <button
              type="button"
              onClick={() => setContactOpen(true)}
              className="font-medium text-red-700 hover:text-red-800"
            >
              获取邀请码
            </button>
          )}
        </div>
      </main>

      {contactOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-6"
          onClick={() => setContactOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-black">获取专属邀请码</h3>
            <p className="mt-2 text-sm leading-6 text-gray-600">
              本平台性质特殊，需要找管理员申请专属邀请码才能注册使用
            </p>
            <div className="mt-3 flex items-center justify-between rounded-xl bg-gray-50 px-3 py-2.5">
              <span className="text-sm text-gray-700">QQ：3985594802</span>
              <button
                type="button"
                onClick={() => void handleCopyQQ()}
                className="shrink-0 rounded-full bg-black px-3 py-1.5 text-xs font-medium text-white active:scale-95"
              >
                复制
              </button>
            </div>
            <button
              type="button"
              onClick={() => setContactOpen(false)}
              className="mt-4 w-full rounded-full bg-gray-100 py-2.5 text-sm text-gray-600 active:scale-[0.99]"
            >
              知道了
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
