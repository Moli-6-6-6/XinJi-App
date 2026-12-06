import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Camera, KeyRound, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@client/src/contexts/AuthContext';
import { uploadImage } from '@client/src/lib/upload';
import AvatarCropModal from '@client/src/components/AvatarCropModal';
import { DEFAULT_EMAIL_SUFFIX, EMAIL_SUFFIXES, buildEmail } from '@client/src/lib/email-suffix';

const EditProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const { user, updateUser, refreshUser } = useAuth();

  useEffect(() => {
    if (!user) navigate('/login', { replace: true });
  }, [user, navigate]);

  const [nickname, setNickname] = useState(user?.nickname ?? '');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user?.avatarUrl ?? null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [oldPwd, setOldPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [changingPwd, setChangingPwd] = useState(false);

  // 绑定邮箱
  const [showBind, setShowBind] = useState(false);
  const [bindLocal, setBindLocal] = useState('');
  const [bindSuffix, setBindSuffix] = useState(DEFAULT_EMAIL_SUFFIX);
  const [bindCode, setBindCode] = useState('');
  const [bindSending, setBindSending] = useState(false);
  const [bindSubmitting, setBindSubmitting] = useState(false);
  const [bindCooldown, setBindCooldown] = useState(0);
  const bindEmail = buildEmail(bindLocal, bindSuffix);

  useEffect(() => {
    if (bindCooldown <= 0) return;
    const timer = window.setInterval(() => setBindCooldown((n) => (n > 0 ? n - 1 : 0)), 1000);
    return () => window.clearInterval(timer);
  }, [bindCooldown]);

  const maskedEmail = (() => {
    const value = String(user?.email || '');
    if (!value.includes('@')) return '';
    const [name, domain] = value.split('@');
    const head = name.slice(0, 1);
    return `${head}${'*'.repeat(Math.max(2, Math.min(4, name.length - 1)))}@${domain}`;
  })();

  // 选图后先进裁剪弹窗，自己决定位置和缩放
  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('请选择图片文件');
      e.target.value = '';
      return;
    }
    setCropFile(file);
    e.target.value = '';
  };

  // 裁剪确认后：拿到 512×512 的方块图，上传并预览
  const handleCropConfirm = async (blob: Blob) => {
    setCropFile(null);
    setUploading(true);
    try {
      const file = new File([blob], 'avatar.webp', { type: blob.type || 'image/webp' });
      const url = await uploadImage(file, {}, 'avatar');
      if (!url) throw new Error('上传失败，请重试');
      setAvatarUrl(url);
      toast.success('头像已上传，记得点保存');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '上传失败');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    if (!nickname.trim()) {
      toast.error('昵称不能为空');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          nickname: nickname.trim(),
          ...(avatarUrl ? { avatarUrl } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '保存失败');
      updateUser(data.user);
      await refreshUser();
      toast.success('保存成功');
      navigate('/profile');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async () => {
    if (!oldPwd || !newPwd) {
      toast.error('请填写原密码和新密码');
      return;
    }
    if (newPwd.length < 6) {
      toast.error('新密码至少 6 位');
      return;
    }
    if (newPwd !== confirmPwd) {
      toast.error('两次输入的新密码不一致');
      return;
    }
    setChangingPwd(true);
    try {
      const res = await fetch('/api/auth/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ oldPassword: oldPwd, newPassword: newPwd }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '修改失败');
      toast.success('密码已修改，其它设备已下线');
      setOldPwd('');
      setNewPwd('');
      setConfirmPwd('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '修改失败');
    } finally {
      setChangingPwd(false);
    }
  };

  const sendBindCode = async () => {
    if (!bindEmail.includes('@')) {
      toast.error('请输入邮箱账号');
      return;
    }
    if (bindSending || bindCooldown > 0) return;
    setBindSending(true);
    try {
      const res = await fetch('/api/auth/send-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ email: bindEmail, purpose: 'bind' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '发送失败');
      toast.success('验证码已发送，请查收邮箱（含垃圾箱）');
      setBindCooldown(60);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '发送失败');
    } finally {
      setBindSending(false);
    }
  };

  const submitBind = async () => {
    if (!bindCode.trim()) {
      toast.error('请输入验证码');
      return;
    }
    if (bindSubmitting) return;
    setBindSubmitting(true);
    try {
      const res = await fetch('/api/auth/bind-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ email: bindEmail, code: bindCode.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '绑定失败');
      await refreshUser();
      toast.success('邮箱绑定成功，以后可以用邮箱登录/找回密码');
      setShowBind(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '绑定失败');
    } finally {
      setBindSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-10">
      <header className="sticky top-0 z-20 flex h-12 items-center justify-between border-b border-gray-100 bg-white/95 px-3 backdrop-blur">
        <button
          onClick={() => navigate(-1)}
          aria-label="返回"
          className="flex h-9 w-9 items-center justify-center rounded-full text-gray-700 transition active:bg-gray-100"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-base font-semibold text-gray-900">编辑个人资料</h1>
        <div className="h-9 w-9" />
      </header>

      <section className="flex flex-col items-center bg-white pb-6 pt-7">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleAvatarChange}
        />
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-pink-300 to-pink-500 shadow-lg shadow-pink-200 transition active:scale-[0.98] disabled:opacity-70"
          aria-label="更换头像"
        >
          {avatarUrl ? (
            <img src={avatarUrl} alt="头像预览" className="h-full w-full object-cover" />
          ) : (
            <Camera className="h-7 w-7 text-white" />
          )}
        </button>
        <p className="mt-3 text-xs text-gray-400">{uploading ? '上传中…' : '点击更换头像'}</p>
      </section>

      <section className="mt-3 bg-white">
        <div className="flex items-center gap-3 border-b border-gray-50 px-4 py-3.5">
          <label className="w-16 shrink-0 text-sm text-gray-700">昵称</label>
          <input
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="请输入昵称"
            maxLength={20}
            className="min-w-0 flex-1 bg-transparent text-sm text-gray-900 placeholder:text-gray-300 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-3 border-b border-gray-50 px-4 py-3.5">
          <span className="w-16 shrink-0 text-sm text-gray-700">ID</span>
          <span className="flex-1 text-sm text-gray-400">{user?.shortId || user?.id || '-'}</span>
        </div>

        <div className="flex items-center gap-3 border-b border-gray-50 px-4 py-3.5">
          <span className="w-16 shrink-0 text-sm text-gray-700">邮箱</span>
          <span className="min-w-0 flex-1 truncate text-sm text-gray-500">
            {maskedEmail || <span className="text-gray-300">未绑定</span>}
          </span>
          <button
            type="button"
            onClick={() => {
              setBindLocal('');
              setBindCode('');
              setShowBind(true);
            }}
            className="shrink-0 rounded-full border border-red-200 px-3 py-1 text-xs font-medium text-red-600 active:scale-[0.97]"
          >
            {maskedEmail ? '更换' : '去绑定'}
          </button>
        </div>
      </section>

      <div className="px-4 pt-5">
        <button
          onClick={handleSave}
          disabled={saving}
          className="w-full rounded-2xl bg-red-500 py-3.5 text-sm font-semibold text-white shadow-md shadow-red-200 transition active:scale-[0.98] disabled:opacity-60"
        >
          {saving ? '保存中…' : '保存'}
        </button>
      </div>

      <section className="mt-6 bg-white">
        <div className="flex items-center gap-2 border-b border-gray-50 px-4 py-3">
          <KeyRound className="h-4 w-4 text-gray-400" />
          <h2 className="text-sm font-semibold text-gray-800">修改密码</h2>
        </div>
        <div className="space-y-3 px-4 py-4">
          <input
            type="password"
            value={oldPwd}
            onChange={(e) => setOldPwd(e.target.value)}
            placeholder="原密码"
            autoComplete="current-password"
            className="w-full rounded-xl bg-gray-50 px-3 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none"
          />
          <input
            type="password"
            value={newPwd}
            onChange={(e) => setNewPwd(e.target.value)}
            placeholder="新密码（至少 6 位）"
            autoComplete="new-password"
            className="w-full rounded-xl bg-gray-50 px-3 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none"
          />
          <input
            type="password"
            value={confirmPwd}
            onChange={(e) => setConfirmPwd(e.target.value)}
            placeholder="再输入一次新密码"
            autoComplete="new-password"
            className="w-full rounded-xl bg-gray-50 px-3 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none"
          />
          <button
            onClick={handleChangePassword}
            disabled={changingPwd}
            className="w-full rounded-xl bg-gray-900 py-2.5 text-sm font-medium text-white active:scale-[0.99] disabled:opacity-60"
          >
            {changingPwd ? '修改中…' : '修改密码'}
          </button>
          <p className="text-[11px] leading-5 text-gray-400">
            修改后其它设备会被强制下线，当前设备需要保持登录即可。
          </p>
        </div>
      </section>

      {showBind && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-6"
          onClick={() => setShowBind(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-white p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-base font-bold text-gray-900">
                <Mail className="h-4 w-4 text-red-500" />
                绑定邮箱
              </h3>
              <button
                type="button"
                onClick={() => setShowBind(false)}
                className="p-1 text-gray-400"
                aria-label="关闭"
              >
                ×
              </button>
            </div>

            <p className="mb-3 text-[11px] leading-5 text-gray-400">
              绑定后可以用邮箱登录、也能自助找回密码。不绑定不影响正常使用。
            </p>

            <div className="flex gap-2">
              <input
                type="text"
                value={bindLocal}
                onChange={(e) => setBindLocal(e.target.value.trim())}
                placeholder="邮箱账号（只填 @ 前面）"
                className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-red-400"
              />
              <select
                value={bindSuffix}
                onChange={(e) => setBindSuffix(e.target.value)}
                className="w-[120px] shrink-0 rounded-xl border border-gray-200 bg-white px-2 py-2.5 text-sm text-gray-900 outline-none focus:border-red-400"
              >
                {EMAIL_SUFFIXES.map((suffix) => (
                  <option key={suffix} value={suffix}>
                    {suffix}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-2 flex gap-2">
              <input
                type="text"
                value={bindCode}
                onChange={(e) => setBindCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="验证码"
                inputMode="numeric"
                maxLength={6}
                className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-red-400"
              />
              <button
                type="button"
                onClick={() => void sendBindCode()}
                disabled={bindSending || bindCooldown > 0}
                className="w-[120px] shrink-0 rounded-xl bg-red-600 py-2.5 text-xs font-medium text-white active:scale-[0.98] disabled:opacity-50"
              >
                {bindCooldown > 0 ? `${bindCooldown}s` : bindSending ? '发送中…' : '获取验证码'}
              </button>
            </div>

            <button
              type="button"
              onClick={() => void submitBind()}
              disabled={bindSubmitting}
              className="mt-4 w-full rounded-full bg-black py-3 text-sm font-medium text-white active:scale-[0.99] disabled:opacity-60"
            >
              {bindSubmitting ? '绑定中…' : '确认绑定'}
            </button>
          </div>
        </div>
      )}

      {cropFile && (
        <AvatarCropModal
          file={cropFile}
          onCancel={() => setCropFile(null)}
          onConfirm={handleCropConfirm}
        />
      )}
    </div>
  );
};

export default EditProfilePage;
