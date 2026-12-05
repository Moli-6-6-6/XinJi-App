import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Copy, Gift, Users, Coins } from 'lucide-react';
import { toast } from 'sonner';
import { invitationApi, extractErrorMessage } from '@client/src/api/index';
import { resolveAppUrl } from '@client/src/lib/lark-mock';
import type { InvitationStats } from '@shared/api.interface';
import { useTheme } from '@client/src/contexts/ThemeContext';

const InvitationPage: React.FC = () => {
  const navigate = useNavigate();
  const { theme } = useTheme();
  const [inviteCode, setInviteCode] = useState('');
  const [stats, setStats] = useState<InvitationStats>({ inviteCount: 0, totalCoins: 0 });
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [codeRes, statsRes] = await Promise.all([
        invitationApi.myCode(),
        invitationApi.stats(),
      ]);
      setInviteCode(codeRes.inviteCode);
      setStats(statsRes);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const inviteLink = inviteCode ? resolveAppUrl(`/register?invite=${inviteCode}`) : '';

  const copyCode = async () => {
    if (!inviteCode) return;
    try {
      await navigator.clipboard.writeText(inviteCode);
      toast.success('邀请码已复制');
    } catch {
      toast.error('复制失败');
    }
  };

  const copyLink = async () => {
    if (!inviteLink) return;
    try {
      await navigator.clipboard.writeText(inviteLink);
      toast.success('邀请链接已复制');
    } catch {
      toast.error('复制失败');
    }
  };

  return (
    <div className="w-full h-full bg-background flex flex-col overflow-hidden">
      {/* Top bar */}
      <header className="flex items-center justify-between px-4 h-12 flex-shrink-0 bg-background">
        <button
          onClick={() => navigate(-1)}
          className="w-9 h-9 flex items-center justify-center text-muted-foreground"
          aria-label="返回"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="font-display text-[18px] text-primary font-bold">邀请中心</h1>
        <div className="w-9" />
      </header>

      <div className="flex-1 overflow-y-auto pb-8">
        {/* Invitation code card */}
        <div
          className="mx-4 mt-2 rounded-2xl p-5 shadow-sm rise"
          style={{
            background: theme === 'light'
              ? 'linear-gradient(160deg, hsl(0, 0%, 96%) 0%, hsl(30,30%,98%) 100%)'
              : 'linear-gradient(160deg, #1a1a1a 0%, #000000 100%)',
          }}
        >
          <div className="flex items-center gap-1.5 text-primary text-[14px] font-medium mb-3">
            <Gift className="w-4 h-4" style={{ color: 'hsl(42, 80%, 55%)' }} />
            我的邀请码
          </div>

          {/* Code */}
          <div className="flex items-center justify-between bg-card/80 backdrop-blur-sm rounded-xl px-4 py-3 mb-3">
            <span className="font-display text-[28px] font-bold text-primary tracking-widest tnum">
              {loading ? '········' : inviteCode}
            </span>
            <button
              onClick={copyCode}
              className="flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium text-white btn-primary-gradient active:scale-95 transition-transform"
              aria-label="复制邀请码"
            >
              <Copy className="w-3.5 h-3.5" />
              复制
            </button>
          </div>

          {/* Link */}
          <div className="flex items-center justify-between bg-card/60 backdrop-blur-sm rounded-xl px-3 py-2.5 mb-3">
            <span className="text-xs text-muted-foreground truncate flex-1 mr-2">
              {loading ? '加载中...' : inviteLink}
            </span>
            <button
              onClick={copyLink}
              className="flex-shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium text-gold-foreground bg-gold-light active:scale-95 transition-transform"
              aria-label="复制邀请链接"
            >
              复制链接
            </button>
          </div>

          <p className="text-xs text-muted-foreground text-center">
            邀请一位好友注册成功，你和好友各得 100 共鸣币
          </p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-3 px-4 mt-6">
          <div className="bg-card rounded-2xl p-5 shadow-sm text-center">
            <div className="flex items-center justify-center mb-2">
              <Users className="w-5 h-5 text-primary" />
            </div>
            <div className="font-display text-[28px] font-bold text-foreground tnum">
              {loading ? '-' : stats.inviteCount}
            </div>
            <div className="text-xs text-muted-foreground mt-1">已邀请人数</div>
          </div>

          <div className="bg-card rounded-2xl p-5 shadow-sm text-center">
            <div className="flex items-center justify-center mb-2">
              <Coins className="w-5 h-5" style={{ color: 'hsl(42, 80%, 55%)' }} />
            </div>
            <div className="font-display text-[28px] font-bold tnum" style={{ color: 'hsl(42, 80%, 55%)' }}>
              {loading ? '-' : stats.totalCoins}
            </div>
            <div className="text-xs text-muted-foreground mt-1">已获得共鸣币</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default InvitationPage;
