import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Wallet } from 'lucide-react';
import { useAuth } from '@client/src/contexts/AuthContext';
import { useNotifications, type AdminPendingCounts } from '@client/src/contexts/NotificationContext';

const POLL_MS = 20000;
const BANNER_MS = 5000;

interface Banner {
  id: number;
  count: number;
  feedbackCount: number;
}

function playBeep(): void {
  try {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 880;
    gain.gain.value = 0.06;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    window.setTimeout(() => {
      try {
        osc.stop();
        void ctx.close();
      } catch {
        /* ignore */
      }
    }, 220);
  } catch {
    /* 没有音频权限就算了 */
  }
}

async function pushNotification(title: string, body: string, tag: string): Promise<void> {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    const opts: NotificationOptions = {
      body,
      icon: '/icons/icon-192.png',
      tag,
      data: { url: '/admin' },
    };
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.showNotification(title, opts);
    else new Notification(title, opts);
  } catch {
    /* ignore */
  }
}

function BannerCard({
  banner,
  onOpen,
  onDone,
}: {
  banner: Banner;
  onOpen: (banner: Banner) => void;
  onDone: (id: number) => void;
}) {
  useEffect(() => {
    const timer = window.setTimeout(() => onDone(banner.id), BANNER_MS);
    return () => window.clearTimeout(timer);
  }, [banner.id, onDone]);

  return (
    <button
      type="button"
      onClick={() => onOpen(banner)}
      className="xj-banner-enter pointer-events-auto relative flex w-full max-w-sm items-center gap-3 overflow-hidden rounded-2xl bg-white/95 px-3.5 py-3 text-left shadow-[0_12px_32px_-12px_rgba(15,23,42,0.35)] ring-1 ring-black/5 backdrop-blur-md active:scale-[0.99] dark:bg-gray-800/95 dark:ring-white/10"
    >
      <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
        <Wallet className="h-[18px] w-[18px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-semibold text-gray-900 dark:text-gray-100">
          {banner.count > 0 && `有 ${banner.count} 笔新充值待确认`}
          {banner.count > 0 && banner.feedbackCount > 0 && '、'}
          {banner.feedbackCount > 0 && `${banner.feedbackCount} 条新反馈待处理`}
        </span>
        <span className="mt-0.5 block text-[11px] text-gray-500 dark:text-gray-400">
          点一下去后台处理
        </span>
      </span>
      <ChevronRight className="h-4 w-4 flex-none text-gray-300 dark:text-gray-500" />
      <span className="absolute inset-x-0 bottom-0 h-[2.5px] bg-black/5 dark:bg-white/10">
        <span className="xj-banner-progress block h-full bg-amber-400" />
      </span>
    </button>
  );
}

const AdminAlert = () => {
  const { user } = useAuth();
  const { fetchAdminPendingCounts } = useNotifications();
  const navigate = useNavigate();
  const lastRef = useRef<AdminPendingCounts | null>(null);
  const bannerSeq = useRef(0);
  const [banners, setBanners] = useState<Banner[]>([]);

  const dismissBanner = useCallback((id: number) => {
    setBanners((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const openBanner = useCallback(
    (banner: Banner) => {
      dismissBanner(banner.id);
      navigate(banner.count === 0 && banner.feedbackCount > 0 ? '/admin/feedback' : '/admin/recharge');
    },
    [dismissBanner, navigate],
  );

  const pushBanner = useCallback((count: number, feedbackCount: number) => {
    bannerSeq.current += 1;
    setBanners([{ id: bannerSeq.current, count, feedbackCount }]);
  }, []);

  useEffect(() => {
    if (!user || user.role !== 'admin') {
      lastRef.current = null;
      setBanners([]);
      return;
    }

    const check = async () => {
      try {
        const next = await fetchAdminPendingCounts();
        const previous = lastRef.current;
        lastRef.current = next;
        if (!previous) return;

        const orders = Math.max(0, next.orders - previous.orders);
        const feedbacks = Math.max(0, next.feedbacks - previous.feedbacks);
        if (orders === 0 && feedbacks === 0) return;
        try {
          navigator.vibrate?.([220, 120, 220]);
        } catch {
          /* ignore */
        }
        playBeep();
        pushBanner(orders, feedbacks);
        const parts: string[] = [];
        if (orders > 0) parts.push(`${orders} 笔新充值待确认`);
        if (feedbacks > 0) parts.push(`${feedbacks} 条新反馈待处理`);
        await pushNotification('心迹共鸣 · 待处理事项', parts.join('、'), 'xj-admin-pending');
      } catch {
        /* ignore */
      }
    };

    void check();
    const timer = window.setInterval(check, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void check();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [user, pushBanner, fetchAdminPendingCounts]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="pointer-events-none fixed inset-x-0 z-[9999] flex flex-col items-center gap-2 px-3"
      style={{ top: 'calc(env(safe-area-inset-top, 0px) + 10px)' }}
    >
      {banners.map((banner) => (
        <BannerCard
          key={banner.id}
          banner={banner}
          onOpen={openBanner}
          onDone={dismissBanner}
        />
      ))}
    </div>,
    document.body,
  );
};

export default AdminAlert;
