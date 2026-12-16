import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ChevronRight, X, Copy, Gift, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@client/src/contexts/AuthContext';

interface Tier {
  id: string;
  yuan: number;
  base: number;
  bonus: number;
}

const TIERS: Tier[] = [
  { id: 't1', yuan: 1, base: 100, bonus: 0 },
  { id: 't5', yuan: 5, base: 500, bonus: 0 },
  { id: 't10', yuan: 10, base: 1000, bonus: 200 },
  { id: 't30', yuan: 30, base: 3000, bonus: 450 },
  { id: 't68', yuan: 68, base: 6800, bonus: 1360 },
  { id: 't128', yuan: 128, base: 12800, bonus: 3200 },
];

interface OrderInfo {
  id: string;
  amountFen: number;
  payAmount: number;
  payChannel?: 'wechat' | 'alipay' | null;
  coins: number;
  status: 'pending' | 'paid' | 'expired' | 'manual_review' | 'rejected' | 'revoked';
  createdAt: string;
  expiresAt?: string | null;
  remark?: string;
}

interface MyOrder extends OrderInfo {
  paidAt?: string | null;
  submittedAt?: string | null;
}

const COINS_PER_YUAN = 100;

function formatDateTime(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

const RechargePage: React.FC = () => {
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();

  const [wxQr, setWxQr] = useState('');
  const [zfbQr, setZfbQr] = useState('');
  const [payTab, setPayTab] = useState<'wx' | 'zfb'>('wx');
  const [order, setOrder] = useState<OrderInfo | null>(null);
  const [creating, setCreating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [myOrders, setMyOrders] = useState<MyOrder[]>([]);
  const [ordersLoaded, setOrdersLoaded] = useState(false);
  const [paidDone, setPaidDone] = useState(false);
  const [clock, setClock] = useState(Date.now());

  const balance = Number(user?.coins || 0);
  const hasPaid = useMemo(() => myOrders.some((o) => o.status === 'paid'), [myOrders]);
  const showFirst = ordersLoaded && !hasPaid;

  useEffect(() => {
    fetch('/api/settings/public')
      .then((r) => r.json())
      .then((data) => {
        setWxQr(data.wxQr || '');
        setZfbQr(data.zfbQr || '');
      })
      .catch(() => {});
  }, []);

  const loadOrders = useCallback(async () => {
    try {
      const res = await fetch('/api/orders/mine', { credentials: 'same-origin' });
      if (!res.ok) return;
      const data = await res.json();
      setMyOrders(Array.isArray(data.items) ? data.items : []);
    } catch {
      /* ignore */
    } finally {
      setOrdersLoaded(true);
    }
  }, []);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  // 页面可见时每 2.5 秒查询一次，自动到账或人工确认后都会刷新余额。
  useEffect(() => {
    if (!order?.id || !['pending', 'manual_review'].includes(order.status) || paidDone) return;
    let stopped = false;
    const check = async () => {
      if (stopped || document.visibilityState !== 'visible') return;
      try {
        const res = await fetch(`/api/pay/status?orderId=${encodeURIComponent(order.id)}`, {
          credentials: 'same-origin',
        });
        if (!res.ok) return;
        const data = await res.json();
        const next = data.order as OrderInfo;
        if (!next || stopped) return;
        if (next.status === 'paid') {
          setPaidDone(true);
          setOrder(next);
          await refreshUser();
          await loadOrders();
          toast.success(`充值成功，已到账 ${next.coins} 共鸣币`);
        } else if (next.status !== order.status) {
          setOrder(next);
          if (next.status === 'manual_review') setSubmitted(true);
          if (next.status === 'expired') toast.info('订单已过期；如已付款，请提交人工审核');
          if (next.status === 'rejected') toast.error('订单已被驳回，如有疑问请联系管理员');
        }
      } catch {
        /* ignore */
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') void check();
    };
    const timer = window.setInterval(() => void check(), 2500);
    document.addEventListener('visibilitychange', onVisibilityChange);
    void check();
    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [order?.id, order?.status, paidDone, refreshUser, loadOrders]);

  useEffect(() => {
    if (!order?.expiresAt || order.status !== 'pending') return;
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [order?.id, order?.expiresAt, order?.status]);

  const handleCreate = async (tier: Tier) => {
    if (creating) return;
    setCreating(true);
    setPaidDone(false);
    setSubmitted(false);
    setClock(Date.now());
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ amountFen: tier.yuan * 100 }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '创建订单失败');
      setOrder(data.order as OrderInfo);
      if (data.wxQr) setWxQr(String(data.wxQr));
      if (data.zfbQr) setZfbQr(String(data.zfbQr));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '创建订单失败，请重试');
    } finally {
      setCreating(false);
    }
  };

  const handleSubmitted = async () => {
    if (!order?.id || submitting || submitted) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.id)}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '提交失败');
      setOrder({ ...order, status: 'manual_review' });
      setSubmitted(true);
      toast.success('已提交人工审核，请等待管理员确认');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '提交失败，请重试');
    } finally {
      setSubmitting(false);
    }
  };

  const copyOrderId = async () => {
    if (!order?.id) return;
    try {
      await navigator.clipboard.writeText(order.id);
      toast.success('订单号已复制');
    } catch {
      toast.error('复制失败');
    }
  };

  const currentQr = payTab === 'wx' ? wxQr : zfbQr;
  const paidAmount = useMemo(
    () => (order ? ((order.payAmount || order.amountFen) / 100).toFixed(2) : '0.00'),
    [order],
  );
  const remainingSeconds = order?.expiresAt
    ? Math.max(0, Math.ceil((new Date(order.expiresAt).getTime() - clock) / 1000))
    : 0;
  const countdownText = `${String(Math.floor(remainingSeconds / 60)).padStart(2, '0')}:${String(remainingSeconds % 60).padStart(2, '0')}`;

  return (
    <div className="h-full overflow-y-auto bg-white pb-10 dark:bg-gray-900">
      <header className="sticky top-0 z-20 flex h-12 items-center justify-between border-b border-gray-100 bg-white px-3 dark:border-gray-800 dark:bg-gray-900">
        <button
          onClick={() => navigate(-1)}
          aria-label="返回"
          className="flex h-9 w-9 items-center justify-center rounded-full text-gray-800 dark:text-gray-100"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-base font-semibold text-gray-900 dark:text-gray-100">充值中心</h1>
        <div className="h-9 w-9" />
      </header>

      <section className="px-4 pt-4">
        <div className="rounded-3xl bg-gray-100 p-5 dark:bg-gray-800">
          <p className="text-xs text-gray-500 dark:text-gray-400">我的共鸣币</p>
          <p className="mt-1 text-4xl font-bold text-amber-500">{balance.toLocaleString()}</p>
          <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
            <Gift className="h-3 w-3" />
            新用户注册赠送 100 币
          </p>
          <p className="mt-3 text-[11px] leading-relaxed text-gray-700 dark:text-gray-300">
            1 元 = {COINS_PER_YUAN} 共鸣币 · 短文模式 2 币/次 · 长文模式 3 币/次
          </p>
          <button
            onClick={() => navigate('/welfare')}
            className="mt-4 flex w-full items-center justify-between rounded-xl bg-amber-400/15 px-4 py-2.5 text-xs font-semibold text-amber-600 dark:bg-amber-500/15 dark:text-amber-300"
          >
            <span className="flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5" />
              每日签到 · 抽奖赢币
            </span>
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            onClick={() => navigate('/recharge/expense')}
            className="mt-2 flex w-full items-center justify-between rounded-xl bg-white/70 px-4 py-2.5 text-xs text-gray-700 dark:bg-white/10 dark:text-gray-300"
          >
            <span>收支明细</span>
            <ChevronRight className="h-4 w-4 text-gray-400" />
          </button>
        </div>
      </section>

      <section className="px-4 pt-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold text-gray-900 dark:text-gray-100">选择充值金额</h2>
          {showFirst && (
            <span className="rounded-full bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold text-rose-500">
              新人首充有赠送
            </span>
          )}
        </div>

        {showFirst && (
          <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-[11px] leading-5 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
            <span className="font-bold">新人首充有赠送</span>：10 元档送 200、30 元档送 450、68 元档送 1,360、128 元档送 3,200 共鸣币。仅首次充值享受，充值过一次后本活动不再显示。
          </p>
        )}

        <div className="grid grid-cols-2 gap-3">
          {TIERS.map((tier) => (
            <button
              key={tier.id}
              onClick={() => handleCreate(tier)}
              disabled={creating}
              className="relative rounded-2xl border border-gray-100 bg-white p-3.5 text-left active:scale-[0.98] disabled:opacity-60 dark:border-gray-700 dark:bg-gray-800"
            >
              <p className="text-2xl font-bold leading-none text-gray-900 dark:text-gray-100">
                {(tier.base + (showFirst ? tier.bonus : 0)).toLocaleString()}
              </p>
              <p className="mt-1.5 h-4 text-[11px] font-semibold leading-4 text-red-500">
                {showFirst && tier.bonus > 0 ? `首充赠送 ${tier.bonus.toLocaleString()} 币` : ''}
              </p>
              <div className="mt-3 flex items-end justify-between">
                <span className="text-sm font-bold text-red-500">¥{tier.yuan}</span>
                <span className="rounded-full bg-amber-400 px-2.5 py-1 text-[11px] font-semibold text-white">
                  立即充值
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      <section className="px-4 pt-7">
        <h2 className="mb-2 text-sm font-bold text-gray-900 dark:text-gray-100">充值记录</h2>
        {myOrders.length === 0 ? (
          <p className="py-8 text-center text-xs text-gray-400">还没有充值记录</p>
        ) : (
          <ul>
            {myOrders.map((o) => (
              <li key={o.id} className="flex items-center justify-between border-b border-gray-50 py-3 dark:border-white/5">
                <div className="min-w-0">
                  <p className="truncate text-sm text-gray-800 dark:text-gray-100">
                    实付 {((o.payAmount || o.amountFen) / 100).toFixed(2)} 元 · {o.coins.toLocaleString()} 币
                  </p>
                  <p className="mt-0.5 text-[11px] text-gray-400">{formatDateTime(o.createdAt)}</p>
                </div>
                <span
                  className={`shrink-0 text-xs font-medium ${
                    o.status === 'paid'
                      ? 'text-emerald-500'
                      : o.status === 'rejected' || o.status === 'revoked' || o.status === 'expired'
                        ? 'text-gray-400'
                        : 'text-amber-500'
                  }`}
                >
                  {o.status === 'paid'
                    ? '已到账'
                    : o.status === 'rejected'
                      ? '已驳回'
                      : o.status === 'revoked'
                        ? '已撤销'
                        : o.status === 'expired'
                          ? '已过期'
                          : o.status === 'manual_review'
                            ? '待人工审核'
                            : '待支付'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {order && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50" onClick={() => setOrder(null)}>
          <div
            className="w-full max-w-md rounded-t-3xl bg-white p-5 dark:bg-gray-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">
                {order.status === 'paid'
                  ? '充值成功'
                  : order.status === 'rejected'
                    ? '订单已驳回'
                    : order.status === 'revoked'
                      ? '订单已撤销'
                      : order.status === 'expired'
                        ? '订单已过期'
                        : order.status === 'manual_review'
                          ? '等待人工审核'
                          : '扫码支付'}
              </h3>
              <button onClick={() => setOrder(null)} className="p-1 text-gray-400" aria-label="关闭">
                <X className="h-5 w-5" />
              </button>
            </div>

            {order.status === 'paid' ? (
              <div className="py-6 text-center">
                <p className="text-3xl font-bold text-emerald-500">+{order.coins.toLocaleString()}</p>
                <p className="mt-2 text-xs text-gray-400">共鸣币已到账</p>
              </div>
            ) : order.status === 'rejected' ? (
              <p className="py-6 text-center text-xs text-gray-400">管理员驳回了这笔订单，如有疑问请联系客服</p>
            ) : order.status === 'revoked' ? (
              <p className="py-6 text-center text-xs text-gray-400">管理员撤销了这笔充值订单，如有疑问请联系客服</p>
            ) : order.status === 'expired' ? (
              <div className="py-4 text-center">
                <p className="text-sm text-gray-600 dark:text-gray-300">订单已过期，未付款请关闭后重新选择套餐</p>
                <p className="mt-2 text-xs leading-5 text-gray-400">如果已经支付 ¥{paidAmount}，请提交人工审核，不要重复付款</p>
                <button
                  onClick={handleSubmitted}
                  disabled={submitting || submitted}
                  className="mt-4 w-full rounded-full bg-rose-500 py-3 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {submitted ? '已提交，等待管理员确认' : submitting ? '提交中…' : '我已支付，提交人工审核'}
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-[11px] text-gray-400">应付金额</p>
                    <p className="text-2xl font-bold text-red-500">¥{paidAmount}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-gray-400">到账</p>
                    <p className="text-sm font-semibold text-amber-500">+{order.coins.toLocaleString()} 币</p>
                  </div>
                </div>

                <div className="mt-3 rounded-xl bg-red-50 px-3 py-2.5 text-center dark:bg-red-500/10">
                  <p className="text-xs font-bold leading-5 text-red-500">请务必支付精确金额 ¥{paidAmount}，多付/少付无法自动到账</p>
                  {order.status === 'pending' && (
                    <p className="mt-1 text-[11px] text-red-400">支付剩余时间 {countdownText}</p>
                  )}
                </div>

                <div className="mt-3 flex items-center justify-between rounded-xl bg-gray-50 px-3 py-2 dark:bg-gray-900">
                  <span className="text-[11px] text-gray-500">订单号</span>
                  <button onClick={copyOrderId} className="flex items-center gap-1 text-[11px] text-gray-700 dark:text-gray-300">
                    {order.id}
                    <Copy className="h-3 w-3" />
                  </button>
                </div>

                <div className="mt-3 flex gap-2">
                  <button
                    onClick={() => setPayTab('wx')}
                    className={`flex-1 rounded-full py-1.5 text-xs ${payTab === 'wx' ? 'bg-emerald-500 text-white' : 'bg-gray-100 text-gray-500 dark:bg-gray-700'}`}
                  >
                    微信
                  </button>
                  <button
                    onClick={() => setPayTab('zfb')}
                    className={`flex-1 rounded-full py-1.5 text-xs ${payTab === 'zfb' ? 'bg-sky-500 text-white' : 'bg-gray-100 text-gray-500 dark:bg-gray-700'}`}
                  >
                    支付宝
                  </button>
                </div>

                <div className="mt-3 flex justify-center">
                  {currentQr ? (
                    <img src={currentQr} alt="收款码" className="h-52 w-52 rounded-xl object-contain" />
                  ) : (
                    <div className="flex h-52 w-52 items-center justify-center rounded-xl bg-gray-50 text-center text-xs text-gray-400 dark:bg-gray-900">
                      管理员还没上传收款码
                    </div>
                  )}
                </div>

                <p className="mt-2 text-center text-[11px] leading-5 text-gray-400">
                  支付成功后系统自动识别并到账；长时间未到账时，可提交人工审核
                </p>

                <button
                  onClick={handleSubmitted}
                  disabled={submitting || submitted || order.status === 'manual_review'}
                  className="mt-3 w-full rounded-full bg-rose-500 py-3 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {submitted || order.status === 'manual_review' ? '已提交，等待管理员确认' : submitting ? '提交中…' : '我已支付，提交人工审核'}
                </button>
                <p className="mt-2 text-center text-[11px] text-gray-400">页面会自动检测到账，不用手动刷新</p>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default RechargePage;
