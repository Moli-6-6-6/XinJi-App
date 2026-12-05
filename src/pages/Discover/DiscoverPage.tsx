import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Eye, Share2, Copy, X, SlidersHorizontal } from 'lucide-react';
import { toast } from 'sonner';
import { Skeleton } from '@client/src/components/ui/skeleton';
import MarqueeBanner from '@client/src/components/MarqueeBanner';
import { characterApi, extractErrorMessage } from '@client/src/api/index';
import type { Character } from '@shared/api.interface';
import { appUrl } from '@client/src/lib/app-url';
import { GENRE, ORIENTATION, PERSONALITY_APPEARANCE, WORLDVIEW } from '@/constants/tags';

const DEFAULT_FROM = 'hsl(0, 0%, 50%)';
const DEFAULT_TO = 'hsl(0, 0%, 25%)';

const calcHotScore = (char: Character): number => {
  return char.views + char.likes * 5 + char.followersCount * 10;
};

// Fisher-Yates 洗牌：下拉刷新时换一批展示
const shuffleArray = <T,>(input: T[]): T[] => {
  try {
    const arr = [...input];
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  } catch {
    return [...input];
  }
};

const DiscoverPage: React.FC = () => {
  const [characters, setCharacters] = useState<Character[]>([]);
  const viewsMap = useMemo(() => {
    const m: Record<string, number> = {};
    for (const c of characters) m[c.id] = Number(c.views || 0);
    return m;
  }, [characters]);
  const [loading, setLoading] = useState(true);
  const [imageErrors, setImageErrors] = useState<Record<string, boolean>>({});
  const [keyword, setKeyword] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [fOrientation, setFOrientation] = useState<string[]>([]);
  const [fThemes, setFThemes] = useState<string[]>([]);
  const [fTraits, setFTraits] = useState<string[]>([]);
  const [fWorld, setFWorld] = useState<string[]>([]);
  const [shareOpen, setShareOpen] = useState(false);
  const [pullHeight, setPullHeight] = useState(0);
  const [pullRefreshing, setPullRefreshing] = useState(false);
  const startYRef = useRef<number | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const res = await characterApi.list({ page: 1, pageSize: 60 });
        const items: Character[] = res.items;
        if (!cancelled) {
          // 每次打开都重新洗牌，避免首页永远固定是热度最高的那几个角色
          setCharacters(shuffleArray(items));
        }
      } catch (err) {
        if (!cancelled) {
          toast.error(extractErrorMessage(err));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  // 仅当 URL 带 from=share 时上报一次访客，同会话只报一次，失败静默不影响渲染
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('from') !== 'share') return;
      if (sessionStorage.getItem('visit_reported') === '1') return;
      sessionStorage.setItem('visit_reported', '1');
      fetch('/api/visit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: 'share' }),
      }).catch(() => {});
    } catch {
      // 静默失败，不影响页面渲染
    }
  }, []);

  useEffect(() => {
    const onVisible = (): void => {
      if (document.visibilityState !== 'visible') return;
      characterApi
        .list({ page: 1, pageSize: 60 })
        .then((res) => {
          const items: Character[] = Array.isArray(res.items) ? res.items : [];
          if (items.length === 0) return;
          // 只刷新数据、保留当前顺序，避免把用户下拉换出来的顺序顶回去
          setCharacters((prev) => {
            if (prev.length === 0) {
              return shuffleArray(items);
            }
            const map = new Map(items.map((c) => [c.id, c]));
            const kept = prev.map((c) => map.get(c.id) || c);
            const keptIds = new Set(kept.map((c) => c.id));
            const added = items.filter((c) => !keptIds.has(c.id));
            return [...kept, ...added];
          });
        })
        .catch(() => {});
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  // 下拉刷新：重新拉一次角色列表并随机打乱，保证每次下拉看到的都不一样
  const handlePullRefresh = () => {
    if (pullRefreshing) return;
    setPullRefreshing(true);
    setPullHeight(50);
    const startedAt = Date.now();
    const finish = () => {
      // 转够 600ms 再收，太快会像没反应
      const wait = Math.max(0, 600 - (Date.now() - startedAt));
      window.setTimeout(() => {
        setPullRefreshing(false);
        setPullHeight(0);
        try {
          if (scrollRef.current) {
            scrollRef.current.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
          }
        } catch {
          // ignore
        }
      }, wait);
    };

    characterApi
      .list({ page: 1, pageSize: 500 })
      .then((res) => {
        const items: Character[] = Array.isArray(res.items) ? res.items : [];
        if (items.length === 0) return;
        if (items.length === 1) {
          setCharacters(items);
          return;
        }
        const next = shuffleArray(items);
        // 避免和上一次第一张重复
        const prevFirstId = characters[0]?.id;
        if (next[0]?.id === prevFirstId) {
          const swapIdx = 1 + Math.floor(Math.random() * (next.length - 1));
          [next[0], next[swapIdx]] = [next[swapIdx], next[0]];
        }
        setCharacters(next);
        toast.success('已为你换一批');
      })
      .catch(() => {
        toast.error('刷新失败，再下拉一次试试');
      })
      .finally(finish);
  };

  const onTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    try {
      const el = scrollRef.current;
      if (!el || el.scrollTop > 5) {
        startYRef.current = null;
        return;
      }
      startYRef.current = e.touches[0].clientY;
    } catch {
      // ignore
    }
  };

  const onTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    try {
      if (startYRef.current === null || pullRefreshing) return;
      const diff = e.touches[0].clientY - startYRef.current;
      if (diff > 0) {
        const damped = Math.min(diff * 0.5, 80);
        setPullHeight(damped);
      }
    } catch {
      // ignore
    }
  };

  const onTouchEnd = () => {
    try {
      if (pullRefreshing) return;
      if (pullHeight >= 60) {
        handlePullRefresh();
      } else {
        setPullHeight(0);
      }
      startYRef.current = null;
    } catch {
      // ignore
    }
  };

  const onTouchCancel = () => {
    startYRef.current = null;
    if (!pullRefreshing) setPullHeight(0);
  };

  const handleCardClick = (id: string) => {
    navigate(`/chat/${id}`);
  };

  // 分享链接：站点根路径 + from=share 用于访客统计，不带 code
  const shareLink = appUrl('/?from=share');

  const handleCopyShareLink = async (): Promise<void> => {
    // 剪贴板 API 必须在点击事件里同步发起，避免 iOS Safari 拒绝
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(shareLink);
        toast.success('链接已复制');
        return;
      }
      throw new Error('clipboard unavailable');
    } catch {
      let ta: HTMLTextAreaElement | null = null;
      try {
        ta = document.createElement('textarea');
        ta.value = shareLink;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '0';
        ta.style.left = '0';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ta.setSelectionRange(0, shareLink.length);
        const ok = document.execCommand('copy');
        if (!ok) throw new Error('execCommand copy failed');
        toast.success('链接已复制');
      } catch {
        toast.error('复制失败，请长按链接手动复制');
      } finally {
        if (ta && ta.parentNode) ta.parentNode.removeChild(ta);
      }
    }
  };

  // 把所有可读文本拼成一段，供搜索与筛选做关键词命中
  const charHaystack = (char: Character): string =>
    [
      char.name,
      char.title || '',
      char.summary || '',
      char.personality || '',
      char.appearance || '',
      char.background || '',
      char.opening || '',
      String((char as any).cardTags || ''),
      (char.tags || []).join(' '),
    ]
      .join(' ')
      .toLowerCase();

  const matchedKeyword = (char: Character, kw: string): boolean => {
    if (!kw) return true;
    return charHaystack(char).includes(kw.toLowerCase());
  };

  const gradientStyle = (char: Character): React.CSSProperties => {
    const from = char.gradientFrom || DEFAULT_FROM;
    const to = char.gradientTo || DEFAULT_TO;
    return { background: `linear-gradient(135deg, ${from} 0%, ${to} 100%)` };
  };

  // 筛选改为读全文：选中的词命中任意一个就算符合
  const matchedFilters = (char: Character): boolean => {
    const hay = charHaystack(char);
    const hit = (list: string[]) =>
      list.length === 0 || list.some((t) => hay.includes(t.toLowerCase()));
    return hit(fOrientation) && hit(fWorld) && hit(fThemes) && hit(fTraits);
  };

  const filteredCharacters = characters.filter(
    (c) => matchedKeyword(c, keyword) && matchedFilters(c),
  );
  const hasFilter = Boolean(
    fOrientation.length > 0 || fThemes.length > 0 || fTraits.length > 0 || fWorld.length > 0,
  );

  return (
    <div
      ref={scrollRef}
      className="w-full h-full bg-background dark:bg-gray-900 overflow-y-auto flex flex-col relative"
      style={{ overscrollBehaviorY: 'contain', WebkitOverflowScrolling: 'touch' } as React.CSSProperties}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchCancel}
    >
      <div
        className="pull-refresh-indicator"
        style={{
          height: pullHeight,
          opacity: pullHeight > 0 ? 1 : 0,
        }}
      >
        <div className="pull-refresh-indicator-inner">
          <div className={`pull-refresh-spinner ${pullRefreshing ? 'spin' : ''}`} />
          <span className="dark:text-gray-400">{pullRefreshing ? '正在刷新...' : pullHeight >= 60 ? '松开刷新' : '下拉刷新内容'}</span>
        </div>
      </div>
      {/* Search bar */}
      <div className="px-4 pt-5 pb-3 flex-shrink-0 sticky top-0 z-30 bg-background dark:bg-gray-900">
        <div className="flex items-center gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2 h-11 px-4 bg-muted dark:bg-gray-800 rounded-full">
            <Search className="w-4 h-4 text-muted-foreground dark:text-gray-400 flex-shrink-0" />
            <input
              type="search"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="搜索角色"
              className="min-w-0 flex-1 bg-transparent outline-none text-sm dark:text-gray-100 placeholder:text-muted-foreground dark:placeholder:text-gray-500"
            />
          </div>
          <button
            type="button"
            onClick={() => setFilterOpen(true)}
            className={`relative flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-muted dark:bg-gray-800 active:scale-95 ${
              hasFilter ? 'text-amber-500' : 'text-muted-foreground dark:text-gray-400'
            }`}
            aria-label="筛选"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-muted dark:bg-gray-800 text-muted-foreground dark:text-gray-400 active:scale-95"
            aria-label="分享"
          >
            <Share2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 官方横幅弹幕 */}
      <MarqueeBanner page="discover" className="mx-4 mb-3 flex-shrink-0" />

      {/* Character grid */}
      <main className="flex-1 px-4 pb-24">
        {loading ? (
          <div className="grid grid-cols-2 gap-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="relative aspect-[9/16] rounded-2xl overflow-hidden"
              >
                <Skeleton className="w-full h-full" />
              </div>
            ))}
          </div>
        ) : filteredCharacters.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-muted-foreground dark:text-gray-400">
            <p className="text-sm">未找到相关角色</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 rise">
            {filteredCharacters.map((char) => {
              const portrait =
                (char.portraitUrl as string) || (char.avatarUrl as string) || '';
              const showImage = !!portrait && !imageErrors[char.id];
              return (
                <button
                  key={char.id}
                  type="button"
                  onClick={() => handleCardClick(char.id)}
                  className="relative w-full aspect-[9/16] min-h-[256px] rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow text-left active:scale-[0.98]"
                  style={gradientStyle(char)}
                  aria-label={`${char.name} - ${char.title || ''}`}
                >
                  {showImage ? (
                    <img
                      src={portrait}
                      alt={char.name}
                      className="absolute inset-0 w-full h-full object-cover"
                      loading="lazy"
                      decoding="async"
                      onError={() =>
                        setImageErrors((prev) => ({ ...prev, [char.id]: true }))
                      }
                    />
                  ) : (
                    <div
                      className="absolute inset-0"
                      style={{
                        background:
                          'linear-gradient(to bottom, rgba(0,0,0,0.1) 0%, rgba(0,0,0,0.4) 60%, rgba(0,0,0,0.8) 100%)',
                      }}
                    />
                  )}
                  {char.authorName === '官方' && (
                    <span className="absolute top-2 right-2 z-10 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                      官方
                    </span>
                  )}
                  {!showImage && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center px-3">
                      <div className="font-display text-2xl text-white font-semibold text-center char-gradient-text">
                        {char.name}
                      </div>
                      {char.title && (
                        <div className="mt-1 text-xs text-white/60 text-center">
                          {char.title}
                        </div>
                      )}
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 card-bottom-mask pt-12 pb-3 px-3">
                    <div className="text-white font-semibold text-sm truncate">
                      {char.name}
                    </div>
                    <div className="text-white/75 text-xs truncate mt-0.5">
                      {char.summary}
                    </div>
                    {String(char.cardTags || '').trim() && (
                      <div className="mt-1.5 flex items-center gap-1 overflow-hidden">
                        {String(char.cardTags || '')
                          .split(/[,，]/)
                          .map((t) => t.trim())
                          .filter(Boolean)
                          .slice(0, 3)
                          .map((t) => (
                            <span
                              key={t}
                              className="shrink-0 max-w-[56px] truncate rounded px-1.5 py-0.5 text-[10px] leading-none"
                              style={{
                                background: 'rgba(255, 215, 100, 0.16)',
                                color: '#FFD764',
                                border: '1px solid rgba(255, 215, 100, 0.28)',
                              }}
                            >
                              {t}
                            </span>
                          ))}
                      </div>
                    )}
                    <div className="flex items-center justify-end mt-1.5 text-white/70">
                      <Eye className="w-3.5 h-3.5 mr-1" />
                      <span className="text-xs tabular-nums">{Number(char.views || 0).toLocaleString()}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </main>

      {/* 筛选弹层 */}
      {filterOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50"
          onClick={() => setFilterOpen(false)}
        >
          <div
            className="flex max-h-[78vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white dark:bg-gray-800 p-4"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            onTouchMove={(e) => e.stopPropagation()}
            onTouchEnd={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-gray-900 dark:text-gray-100">筛选</h3>
              <button
                onClick={() => setFilterOpen(false)}
                className="p-1 text-gray-400 dark:text-gray-500"
                aria-label="关闭"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1 [scrollbar-gutter:stable] [touch-action:pan-y]"
              style={{ WebkitOverflowScrolling: 'touch' }}
            >
            <p className="mb-1 text-xs text-gray-500">类型（多选，最多3个）</p>
            <div className="mb-3 flex flex-wrap gap-1.5">
              {ORIENTATION.map((t) => {
                const active = fOrientation.includes(t);
                return (
                  <button
                    key={t}
                    onClick={() => {
                      if (active) {
                        setFOrientation((prev) => prev.filter((x) => x !== t));
                      } else if (fOrientation.length >= 3) {
                        toast.error('类型最多选3个');
                      } else {
                        setFOrientation((prev) => [...prev, t]);
                      }
                    }}
                    className={`rounded-full px-2.5 py-1 text-xs transition-colors ${
                      active ? 'bg-amber-100 text-amber-900' : 'bg-gray-100 text-gray-500'
                    }`}
                  >
                    {t}
                  </button>
                );
              })}
            </div>

            <p className="mb-1 text-xs text-gray-500">题材（多选，最多4个）</p>
            <div className="mb-3 flex flex-wrap gap-1.5">
              {GENRE.map((t) => {
                const active = fThemes.includes(t);
                return (
                  <button
                    key={t}
                    onClick={() => {
                      if (active) {
                        setFThemes((prev) => prev.filter((x) => x !== t));
                      } else if (fThemes.length >= 4) {
                        toast.error('题材最多选4个');
                      } else {
                        setFThemes((prev) => [...prev, t]);
                      }
                    }}
                    className={`rounded-full px-2.5 py-1 text-xs transition-colors ${
                      active ? 'bg-amber-100 text-amber-900' : 'bg-gray-100 text-gray-500'
                    }`}
                  >
                    {t}
                  </button>
                );
              })}
            </div>

            <p className="mb-1 text-xs text-gray-500">性格与外貌（多选，最多4个）</p>
            <div className="mb-3 flex flex-wrap gap-1.5">
              {PERSONALITY_APPEARANCE.map((t) => {
                const active = fTraits.includes(t);
                return (
                  <button
                    key={t}
                    onClick={() => {
                      if (active) {
                        setFTraits((prev) => prev.filter((x) => x !== t));
                      } else if (fTraits.length >= 4) {
                        toast.error('性格与外貌最多选4个');
                      } else {
                        setFTraits((prev) => [...prev, t]);
                      }
                    }}
                    className={`rounded-full px-2.5 py-1 text-xs transition-colors ${
                      active ? 'bg-amber-100 text-amber-900' : 'bg-gray-100 text-gray-500'
                    }`}
                  >
                    {t}
                  </button>
                );
              })}
            </div>

            <p className="mb-1 text-xs text-gray-500">世界观（多选，最多3个）</p>
            <div className="mb-3 flex flex-wrap gap-1.5">
              {WORLDVIEW.map((t) => {
                const active = fWorld.includes(t);
                return (
                  <button
                    key={t}
                    onClick={() => {
                      if (active) {
                        setFWorld((prev) => prev.filter((x) => x !== t));
                      } else if (fWorld.length >= 3) {
                        toast.error('世界观最多选3个');
                      } else {
                        setFWorld((prev) => [...prev, t]);
                      }
                    }}
                    className={`rounded-full px-2.5 py-1 text-xs transition-colors ${
                      active ? 'bg-amber-100 text-amber-900' : 'bg-gray-100 text-gray-500'
                    }`}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
            </div>

            <div className="mt-2 flex flex-shrink-0 gap-2 pt-1">
              <button
                onClick={() => {
                  setFOrientation([]);
                  setFThemes([]);
                  setFTraits([]);
                  setFWorld([]);
                }}
                className="flex-1 rounded-full bg-gray-100 py-2.5 text-sm text-gray-600 dark:bg-gray-700 dark:text-gray-300"
              >
                清除
              </button>
              <button
                onClick={() => setFilterOpen(false)}
                className="flex-1 rounded-full bg-amber-500 py-2.5 text-sm font-medium text-white active:scale-[0.99]"
              >
                查看结果
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 分享弹层 */}
      {shareOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 px-4 pb-6"
          onClick={() => setShareOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-white dark:bg-gray-800 p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-gray-900 dark:text-gray-100">分享给好友</h3>
              <button
                type="button"
                onClick={() => setShareOpen(false)}
                className="p-1 text-gray-400 dark:text-gray-500"
                aria-label="关闭"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <input
              type="text"
              readOnly
              value={shareLink}
              onFocus={(e) => e.currentTarget.select()}
              className="h-11 w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-[#faf8f6] dark:bg-gray-700 px-3 text-sm text-gray-900 dark:text-gray-100 outline-none"
            />
            <button
              type="button"
              onClick={() => void handleCopyShareLink()}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-full bg-black py-3 text-sm font-medium text-white active:scale-[0.99]"
            >
              <Copy className="h-4 w-4" />
              复制链接
            </button>
            <p className="mt-2 text-center text-xs text-gray-400 dark:text-gray-500">
              复制链接到浏览器打开
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default DiscoverPage;
