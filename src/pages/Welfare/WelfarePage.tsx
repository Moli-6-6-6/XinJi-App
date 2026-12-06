import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, CalendarCheck, Coins, Gift, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@client/src/contexts/AuthContext';

interface RateItem {
  coins: number;
  rate: number;
}

interface CheckInRecord {
  date: string;
  reward: number;
}

interface LotteryRecord {
  prize: number;
  createdAt: string;
}

interface WelfareStatus {
  balance: number;
  todayChecked: boolean;
  continuousDays: number;
  lastCheckInDate: string | null;
  welfareCoins: number;
  coinsExpireAt: string | null;
  lotteryChances: number;
  nextReward: number;
  checkInRewards: number[];
  rates: RateItem[];
  recentCheckIns: CheckInRecord[];
  lotteryRecords: LotteryRecord[];
}

const CHECK_IN_REWARDS = [10, 20, 30, 40, 50, 60, 100];

function formatDateTime(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

const WelfarePage: React.FC = () => {
  const navigate = useNavigate();
  const { refreshUser } = useAuth();

  const [status, setStatus] = useState<WelfareStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [checkingIn, setCheckingIn] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [lastPrize, setLastPrize] = useState<number | null>(null);
  const [highlight, setHighlight] = useState(-1);

  // 九宫格转动：转两圈后停在 target 格
  const animateTo = (target: number, total: number) =>
    new Promise<void>((resolve) => {
      if (total <= 0) {
        resolve();
        return;
      }
      const steps = total * 2 + target + 1;
      let i = 0;
      const tick = () => {
        setHighlight(i % total);
        i += 1;
        if (i >= steps) {
          resolve();
          return;
        }
        const remain = steps - i;
        const delay = remain > 4 ? 70 : 70 + (5 - remain) * 45;
        window.setTimeout(tick, delay);
      };
      tick();
    });

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/welfare', { credentials: 'same-origin' });
      if (!res.ok) return;
      const data = await res.json();
      setStatus({
        ...data,
        checkInRewards: Array.isArray(data.checkInRewards) && data.checkInRewards.length
          ? data.checkInRewards
          : CHECK_IN_REWARDS,
        rates: Array.isArray(data.rates) ? data.rates : [],
        recentCheckIns: Array.isArray(data.recentCheckIns) ? data.recentCheckIns : [],
        lotteryRecords: Array.isArray(data.lotteryRecords) ? data.lotteryRecords : [],
      });
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCheckIn = async () => {
    if (!status || status.todayChecked || checkingIn) return;
    setCheckingIn(true);
    try {
      const res = await fetch('/api/welfare/check-in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '签到失败');
      setStatus((prev) =>
        prev
          ? {
              ...prev,
              balance: Number(data.balance ?? prev.balance),
              welfareCoins: Number(data.welfareCoins ?? prev.welfareCoins),
              lotteryChances: Number(data.lotteryChances ?? prev.lotteryChances),
              coinsExpireAt: data.coinsExpireAt || prev.coinsExpireAt,
              todayChecked: true,
              continuousDays: Number(data.continuousDays ?? 1),
            }
          : prev,
      );
      toast.success(`签到成功，获得 ${data.reward} 共鸣币 + 1 次抽奖机会`);
      await refreshUser();
      void load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '签到失败');
    } finally {
      setCheckingIn(false);
    }
  };

  const handleLottery = async () => {
    if (!status || status.lotteryChances <= 0 || spinning) return;
    setSpinning(true);
    setLastPrize(null);
    setHighlight(-1);
    const rates = status.rates;
    try {
      const res = await fetch('/api/welfare/lottery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '抽奖失败');
      const prize = Number(data.prize || 0);
      const target = Math.max(0, rates.findIndex((r) => r.coins === prize));
      await animateTo(target, rates.length);
      setHighlight(target);
      setLastPrize(prize);
      setStatus((prev) =>
        prev
          ? {
              ...prev,
              balance: Number(data.balance ?? prev.balance),
              lotteryChances: Number(data.lotteryChances ?? prev.lotteryChances),
              lotteryRecords: [
                { prize, createdAt: new Date().toISOString() },
                ...prev.lotteryRecords,
              ].slice(0, 20),
            }
          : prev,
      );
      toast.success(`恭喜获得 ${prize} 共鸣币`);
      await refreshUser();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '抽奖失败');
    } finally {
      setSpinning(false);
    }
  };

  const rewards = status?.checkInRewards || CHECK_IN_REWARDS;
  const cycle = rewards.length;
  const doneCount = status
    ? status.todayChecked
      ? ((status.continuousDays - 1 + cycle) % cycle) + 1
      : status.continuousDays % cycle
    : 0;
  const todayIndex = status && !status.todayChecked ? status.continuousDays % cycle : -1;
  const rateTotal = status?.rates.reduce((sum, r) => sum + r.rate, 0) || 0;
  // 8 个奖项 + 中间「抽奖」按钮 = 九宫格
  const rateList = status?.rates || [];
  const slots: Array<RateItem | null> = [
    ...rateList.slice(0, 4),
    null,
    ...rateList.slice(4, 8),
  ];

  return (
    <div className="min-h-screen bg-white pb-10 dark:bg-gray-900">
      <header className="sticky top-0 z-20 flex h-12 items-center justify-between border-b border-gray-100 bg-white px-3 dark:border-gray-800 dark:bg-gray-900">
        <button
          onClick={() => navigate(-1)}
          aria-label="返回"
          className="flex h-9 w-9 items-center justify-center rounded-full text-gray-800 dark:text-gray-100"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-base font-semibold text-gray-900 dark:text-gray-100">福利中心</h1>
        <div className="h-9 w-9" />
      </header>

      <section className="px-4 pt-4">
        <div className="rounded-3xl bg-gray-100 p-5 dark:bg-gray-800">
          <p className="text-xs text-gray-500 dark:text-gray-400">我的共鸣币</p>
          <p className="mt-1 text-4xl font-bold text-amber-500">
            {loading ? '—' : Number(status?.balance || 0).toLocaleString()}
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-white/70 px-2 py-2 dark:bg-white/10">
              <p className="text-sm font-semibold text-amber-600 dark:text-amber-400">
                {Number(status?.welfareCoins || 0).toLocaleString()}
              </p>
              <p className="mt-0.5 text-[10px] text-gray-500 dark:text-gray-400">签到福利币</p>
            </div>
            <div className="rounded-xl bg-white/70 px-2 py-2 dark:bg-white/10">
              <p className="text-sm font-semibold text-rose-500">{status?.continuousDays || 0} 天</p>
              <p className="mt-0.5 text-[10px] text-gray-500 dark:text-gray-400">连续签到</p>
            </div>
            <div className="rounded-xl bg-white/70 px-2 py-2 dark:bg-white/10">
              <p className="text-sm font-semibold text-sky-500">{status?.lotteryChances || 0} 次</p>
              <p className="mt-0.5 text-[10px] text-gray-500 dark:text-gray-400">抽奖机会</p>
            </div>
          </div>
          {status?.coinsExpireAt && (
            <p className="mt-3 text-[11px] text-gray-500 dark:text-gray-400">
              福利币有效期至 {status.coinsExpireAt}
            </p>
          )}
        </div>
      </section>

      <section className="px-4 pt-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-gray-900 dark:text-gray-100">
            <CalendarCheck className="h-4 w-4 text-amber-500" />
            每日签到
          </h2>
          <span className="text-[11px] text-gray-400">连续签到奖励递增</span>
        </div>

        <div className="rounded-2xl border border-gray-100 p-3 dark:border-gray-700">
          <div className="grid grid-cols-7 gap-1.5">
            {rewards.map((reward, idx) => {
              const done = idx < doneCount;
              const isToday = idx === todayIndex;
              return (
                <div
                  key={idx}
                  className={`rounded-xl py-2 text-center ${
                    done
                      ? 'bg-amber-400 text-white'
                      : isToday
                        ? 'bg-amber-50 text-amber-600 ring-1 ring-amber-300 dark:bg-amber-500/15 dark:text-amber-300'
                        : 'bg-gray-50 text-gray-400 dark:bg-gray-800'
                  }`}
                >
                  <p className="text-[10px] leading-3">第{idx + 1}天</p>
                  <p className="mt-1 text-[11px] font-semibold">+{reward}</p>
                </div>
              );
            })}
          </div>

          <button
            onClick={handleCheckIn}
            disabled={loading || checkingIn || Boolean(status?.todayChecked)}
            className="mt-3 w-full rounded-full bg-amber-400 py-3 text-sm font-semibold text-white disabled:opacity-60"
          >
            {status?.todayChecked
              ? '今日已签到'
              : checkingIn
                ? '签到中…'
                : `立即签到，领 ${status?.nextReward ?? rewards[0]} 币 + 1 次抽奖`}
          </button>
        </div>
      </section>

      <section className="px-4 pt-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-gray-900 dark:text-gray-100">
            <Gift className="h-4 w-4 text-rose-500" />
            幸运抽奖
          </h2>
          <span className="text-[11px] text-gray-400">剩余 {status?.lotteryChances || 0} 次</span>
        </div>

        <div className="rounded-2xl border border-gray-100 p-3 dark:border-gray-700">
          <div className="grid grid-cols-3 gap-2">
            {slots.map((item, slotIdx) => {
              if (!item) {
                return (
                  <button
                    key="spin"
                    onClick={handleLottery}
                    disabled={loading || spinning || !status || status.lotteryChances <= 0}
                    className="flex aspect-square flex-col items-center justify-center rounded-2xl bg-rose-500 text-white shadow-md shadow-rose-200 transition active:scale-[0.97] disabled:opacity-60 dark:shadow-none"
                  >
                    <Sparkles className={`h-5 w-5 ${spinning ? 'animate-spin' : ''}`} />
                    <span className="mt-1 text-xs font-bold">{spinning ? '抽奖中' : '抽奖'}</span>
                    <span className="text-[10px] opacity-80">剩 {status?.lotteryChances || 0} 次</span>
                  </button>
                );
              }
              const rateIndex = slotIdx < 4 ? slotIdx : slotIdx - 1;
              const active = highlight === rateIndex;
              const won = !spinning && lastPrize !== null && lastPrize === item.coins;
              return (
                <div
                  key={`${item.coins}-${slotIdx}`}
                  className={`flex aspect-square flex-col items-center justify-center rounded-2xl transition-all duration-100 ${
                    active
                      ? 'scale-[1.04] bg-amber-400 text-white shadow-md shadow-amber-200 dark:shadow-none'
                      : won
                        ? 'bg-emerald-50 text-emerald-600 ring-2 ring-emerald-400 dark:bg-emerald-500/15 dark:text-emerald-300'
                        : 'bg-gray-50 text-gray-600 dark:bg-gray-800 dark:text-gray-300'
                  }`}
                >
                  <p className="text-lg font-bold leading-none">+{item.coins}</p>
                  <p className="mt-1 text-[10px] opacity-80">共鸣币</p>
                  <p className="text-[10px] opacity-60">
                    {rateTotal > 0 ? `${((item.rate / rateTotal) * 100).toFixed(0)}%` : '—'}
                  </p>
                </div>
              );
            })}
          </div>

          <p className="mt-3 text-center text-[11px] leading-5 text-gray-500 dark:text-gray-400">
            {spinning ? (
              '正在抽奖，请稍候…'
            ) : lastPrize !== null ? (
              <span className="font-semibold text-amber-500">恭喜获得 +{lastPrize} 共鸣币</span>
            ) : (
              '签到获得抽奖机会 · 每次必中共鸣币'
            )}
          </p>
        </div>
      </section>

      <section className="px-4 pt-6">
        <h2 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-gray-900 dark:text-gray-100">
          <Coins className="h-4 w-4 text-amber-500" />
          抽奖记录
        </h2>
        {!status || status.lotteryRecords.length === 0 ? (
          <p className="py-8 text-center text-xs text-gray-400">还没有抽奖记录</p>
        ) : (
          <ul>
            {status.lotteryRecords.map((r, idx) => (
              <li
                key={`${r.createdAt}-${idx}`}
                className="flex items-center justify-between border-b border-gray-50 py-3 last:border-b-0 dark:border-white/5"
              >
                <div>
                  <p className="text-sm text-gray-800 dark:text-gray-100">抽中 {r.prize} 共鸣币</p>
                  <p className="mt-0.5 text-[11px] text-gray-400">{formatDateTime(r.createdAt)}</p>
                </div>
                <span className="text-sm font-semibold text-amber-500">+{r.prize}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};

export default WelfarePage;
