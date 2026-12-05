import { useEffect, useState } from 'react';
import { Megaphone } from 'lucide-react';
import type { BannerConfig } from '@shared/api.interface';
import { fetchBannerConfig } from '@client/src/lib/banner';

export type BannerPage = 'discover' | 'community';

interface MarqueeViewProps {
  items: string[];
  duration: number;
  className?: string;
}

/**
 * 纯展示的滚动横幅：两段完全相同的内容首尾相接，
 * 整体位移 -50% 即可无缝循环，duration 就是一整轮滚动的秒数。
 */
export function MarqueeBannerView({ items, duration, className = '' }: MarqueeViewProps) {
  const text = items
    .map((s) => s.trim())
    .filter(Boolean)
    .join('　✦　');
  if (!text) return null;

  // 文案太短时重复几遍，保证一轮能铺满整行，不会出现一大段空白
  const repeat = Math.max(1, Math.ceil(48 / text.length));
  const unit = Array.from({ length: repeat }, () => text).join('　✦　');
  const dur = Number.isFinite(duration) ? Math.min(120, Math.max(3, duration)) : 12;

  return (
    <div
      className={`flex items-center gap-2 overflow-hidden rounded-xl border px-2.5 py-1.5 ${className}`}
      style={{
        background: 'linear-gradient(90deg, hsl(42, 95%, 94%) 0%, hsl(38, 92%, 89%) 100%)',
        borderColor: 'hsl(42, 75%, 82%)',
      }}
      aria-label={`官方公告：${items.join('；')}`}
    >
      <Megaphone className="h-3.5 w-3.5 shrink-0" style={{ color: 'hsl(32, 85%, 40%)' }} />
      <div className="min-w-0 flex-1 overflow-hidden">
        <div
          className="xj-marquee-track text-[12px] font-medium"
          style={{ animationDuration: `${dur}s`, color: 'hsl(28, 65%, 26%)' }}
        >
          <span className="xj-marquee-chunk">{unit}</span>
          <span className="xj-marquee-chunk" aria-hidden="true">
            {unit}
          </span>
        </div>
      </div>
    </div>
  );
}

/** 页面内的横幅：自动读取后台配置，未启用 / 不在当前页展示时渲染为空 */
export default function MarqueeBanner({ page, className = '' }: { page: BannerPage; className?: string }) {
  const [config, setConfig] = useState<BannerConfig | null>(null);

  useEffect(() => {
    let alive = true;
    fetchBannerConfig().then((cfg) => {
      if (alive) setConfig(cfg);
    });
    return () => {
      alive = false;
    };
  }, []);

  if (!config || !config.enabled || config.items.length === 0) return null;
  if (!config.pages?.[page]) return null;

  return <MarqueeBannerView items={config.items} duration={config.duration} className={className} />;
}
