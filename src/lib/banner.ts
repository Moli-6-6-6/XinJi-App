import type { BannerConfig } from '@shared/api.interface';

/** 横幅接口不可用时的兜底配置（前端直接不展示） */
export const EMPTY_BANNER: BannerConfig = {
  enabled: false,
  items: [],
  duration: 12,
  pages: { discover: true, community: true },
};

const CACHE_TTL = 60_000;
let cache: { at: number; data: BannerConfig } | null = null;
let inflight: Promise<BannerConfig> | null = null;

function normalize(raw: any): BannerConfig {
  const items = Array.isArray(raw?.items)
    ? raw.items
        .map((s: unknown) => (typeof s === 'string' ? s.trim() : ''))
        .filter((s: string) => !!s)
        .slice(0, 20)
    : [];
  const duration = Number(raw?.duration);
  return {
    enabled: raw?.enabled === true,
    items,
    duration: Number.isFinite(duration) ? Math.min(120, Math.max(3, Math.round(duration))) : 12,
    pages: {
      discover: raw?.pages?.discover !== false,
      community: raw?.pages?.community !== false,
    },
  };
}

/** 读取横幅配置（模块级缓存 60 秒，发现页 / 官方动态共用一次请求） */
export async function fetchBannerConfig(force = false): Promise<BannerConfig> {
  if (!force && cache && Date.now() - cache.at < CACHE_TTL) return cache.data;
  if (!force && inflight) return inflight;

  inflight = (async () => {
    try {
      const res = await fetch('/api/banner', { credentials: 'same-origin' });
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      const cfg = normalize(data);
      cache = { at: Date.now(), data: cfg };
      return cfg;
    } catch {
      // 本地开发 / 接口异常时静默隐藏，不影响页面
      return EMPTY_BANNER;
    } finally {
      inflight = null;
    }
  })();

  return inflight;
}

/** 后台保存后调用，让前端下一次读取拿到新配置 */
export function clearBannerCache(): void {
  cache = null;
}
