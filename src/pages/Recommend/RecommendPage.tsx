import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye } from 'lucide-react';
import { toast } from 'sonner';
import { characterApi, extractErrorMessage } from '@client/src/api/index';
import type { Character } from '@shared/api.interface';
import { Image } from '@client/src/components/ui/image';

const DEFAULT_FROM = 'hsl(0, 0%, 50%)';
const DEFAULT_TO = 'hsl(0, 0%, 25%)';

const calcHotScore = (char: Character): number => {
  return char.views + char.likes * 5 + char.followersCount * 10;
};

const RecommendPage: React.FC = () => {
  const [characters, setCharacters] = useState<Character[]>([]);
  const [loading, setLoading] = useState(true);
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
        const res = await characterApi.list({ page: 1, pageSize: 10 });
        if (!cancelled) {
          const sorted = [...res.items].sort(
            (a: Character, b: Character) => calcHotScore(b) - calcHotScore(a),
          );
          setCharacters(sorted);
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

  useEffect(() => {
    const onVisible = (): void => {
      if (document.visibilityState === 'visible') {
        characterApi.list({ page: 1, pageSize: 10 }).then((res) => {
          const sorted = [...res.items].sort(
            (a: Character, b: Character) => calcHotScore(b) - calcHotScore(a),
          );
          setCharacters(sorted);
        }).catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  const handlePullRefresh = () => {
    try {
      if (pullRefreshing) return;
      setPullRefreshing(true);
      setPullHeight(50);
      setTimeout(() => {
        try {
          if (characters.length <= 1) {
            setPullRefreshing(false);
            setPullHeight(0);
            return;
          }
          const currentFirstId = characters[0]?.id;
          const candidates = characters.filter((c) => c.id !== currentFirstId);
          const randomChar = candidates[Math.floor(Math.random() * candidates.length)];
          const rest = characters.filter((c) => c.id !== randomChar.id);
          const nextList = [randomChar, ...rest];
          setCharacters(nextList);
          if (scrollRef.current) {
            scrollRef.current.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
          }
        } catch {
          // ignore
        } finally {
          setPullRefreshing(false);
          setPullHeight(0);
        }
      }, 1000);
    } catch {
      setPullRefreshing(false);
      setPullHeight(0);
    }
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

  const handleCardClick = (id: string) => {
    navigate(`/chat/${id}`);
  };

  const gradientStyle = (char: Character): React.CSSProperties => {
    const from = char.gradientFrom || DEFAULT_FROM;
    const to = char.gradientTo || DEFAULT_TO;
    return { background: `linear-gradient(135deg, ${from} 0%, ${to} 100%)` };
  };

  if (loading) {
    return (
      <div className="w-full h-full bg-background flex items-center justify-center">
        <div className="text-muted-foreground text-sm">加载中...</div>
      </div>
    );
  }

  if (characters.length === 0) {
    return (
      <div className="w-full h-full bg-background flex items-center justify-center">
        <div className="text-muted-foreground text-sm">暂无角色</div>
      </div>
    );
  }

  return (
    <div
      className="w-full bg-background relative"
      style={{
        height: '100vh',
        overflow: 'hidden',
      }}
    >
      {/* 顶部居中推荐指示器 */}
      <div
        className="flex flex-col items-center pointer-events-none"
        style={{
          position: 'fixed',
          top: '20px',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 999,
        }}
      >
        <span className="font-display text-lg font-semibold text-white">
          推荐
        </span>
        <div
          className="mt-1 rounded-full"
          style={{ width: '24px', height: '2px', background: 'white' }}
        />
      </div>

      <div
        ref={scrollRef}
        className="w-full overflow-y-auto relative"
        style={{
          height: '100vh',
          scrollSnapType: 'y mandatory',
          scrollbarWidth: 'none',
        }}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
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
            <span>{pullRefreshing ? '正在刷新...' : pullHeight >= 60 ? '松开刷新' : '下拉刷新内容'}</span>
          </div>
        </div>
        {characters.map((char) => (
          <div
            key={char.id}
            className="w-full relative"
            style={{
              height: 'calc(100vh - 56px)',
              scrollSnapAlign: 'start',
              overflow: 'hidden',
              ...gradientStyle(char),
            }}
          >
            {char.portraitUrl && (
              <Image
                src={char.portraitUrl}
                alt=""
                className="absolute inset-0 w-full h-full object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = 'none';
                }}
              />
            )}
            {!char.portraitUrl && (
              <div
                className="absolute inset-0"
                style={{ background: 'linear-gradient(to bottom, rgba(0,0,0,0.2) 0%, rgba(0,0,0,0.5) 50%, rgba(0,0,0,0.8) 100%)' }}
              />
            )}
            {!char.portraitUrl && (
              <div className="absolute inset-0 flex flex-col items-center justify-center px-8">
                <div className="font-display text-4xl text-white font-bold text-center char-gradient-text">
                  {char.name}
                </div>
                {char.title && (
                  <div className="mt-3 text-base text-white/70 text-center">
                    {char.title}
                  </div>
                )}
              </div>
            )}
            {char.isOfficial && (
              <div className="absolute top-6 right-6 px-3 py-1 rounded-full text-xs font-semibold text-white backdrop-blur-md border border-white/30 z-10" style={{ background: 'linear-gradient(135deg, hsl(42 80% 60%) 0%, hsl(42 70% 45%) 100%)' }}>
                官方
              </div>
            )}

            {/* 底部：开始对话按钮 + 简介 + 浏览量 */}
            <div className="absolute inset-x-0 bottom-0 card-bottom-mask pt-16 pb-6 px-6">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleCardClick(char.id);
                }}
                className="w-full h-11 rounded-full font-semibold text-white text-sm mb-4 shadow-md transition-all active:scale-[0.98]"
                style={{
                  background: 'linear-gradient(135deg, hsl(42 80% 55%) 0%, hsl(42 70% 45%) 100%)',
                }}
              >
                开始对话
              </button>
              <div className="text-white font-semibold text-base truncate">
                {char.name}
              </div>
              <div className="text-white/70 text-sm truncate mt-1">
                {char.summary}
              </div>
              <div className="flex items-center justify-end mt-3 text-white/80">
                <Eye className="w-4 h-4 mr-1" />
                <span className="text-sm">{char.views}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default RecommendPage;
