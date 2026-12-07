import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Clock, Heart, LogIn } from 'lucide-react';
import { useAuth } from '@client/src/contexts/AuthContext';

type TabKey = 'favorites' | 'history';

interface BrowseCharacter {
  id: string;
  name?: string;
  title?: string;
  summary?: string;
  avatarUrl?: string;
  portraitUrl?: string;
  imageUrl?: string;
  gradientFrom?: string;
  gradientTo?: string;
  viewedAt?: string;
}

function formatRelativeTime(value?: string): string {
  if (!value) return '';
  const t = new Date(value).getTime();
  if (Number.isNaN(t)) return '';
  const diff = Date.now() - t;
  if (diff < 60_000) return '刚刚';
  if (diff < 3600_000) return `${Math.floor(diff / 60_000)} 分钟前`;
  if (diff < 86400_000) return `${Math.floor(diff / 3600_000)} 小时前`;
  if (diff < 7 * 86400_000) return `${Math.floor(diff / 86400_000)} 天前`;
  const d = new Date(t);
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

const HistoryPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [tab, setTab] = useState<TabKey>('favorites');
  const [favorites, setFavorites] = useState<BrowseCharacter[]>([]);
  const [history, setHistory] = useState<BrowseCharacter[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) {
      setFavorites([]);
      setHistory([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [favRes, hisRes] = await Promise.all([
        fetch('/api/favorites', { credentials: 'same-origin' }),
        fetch('/api/history', { credentials: 'same-origin' }),
      ]);
      const favData = favRes.ok ? await favRes.json().catch(() => ({})) : {};
      const hisData = hisRes.ok ? await hisRes.json().catch(() => ({})) : {};
      setFavorites(Array.isArray(favData.items) ? favData.items : []);
      setHistory(Array.isArray(hisData.items) ? hisData.items : []);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const items = tab === 'favorites' ? favorites : history;

  return (
    <div className="h-full overflow-y-auto bg-white dark:bg-gray-900">
      {/* 顶部导航 */}
      <header className="sticky top-0 z-20 flex h-12 items-center justify-between border-b border-gray-100 bg-white px-3 dark:border-gray-800 dark:bg-gray-900">
        <button
          onClick={() => navigate(-1)}
          aria-label="返回"
          className="flex h-9 w-9 items-center justify-center rounded-full text-gray-800 transition active:bg-gray-100 dark:text-gray-100 dark:active:bg-white/10"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-base font-semibold text-gray-900 dark:text-gray-100">收藏与浏览</h1>
        <div className="h-9 w-9" />
      </header>

      {/* Tab 切换 */}
      <div className="grid grid-cols-2 border-b border-gray-100 dark:border-gray-800">
        <button onClick={() => setTab('favorites')} className="relative flex flex-col items-center py-3">
          <span
            className={`text-sm transition ${
              tab === 'favorites'
                ? 'font-bold text-gray-900 dark:text-gray-100'
                : 'text-gray-400 dark:text-gray-500'
            }`}
          >
            收藏的角色{favorites.length > 0 ? ` ${favorites.length}` : ''}
          </span>
          {tab === 'favorites' && (
            <span className="absolute bottom-0 left-1/2 h-[2px] w-6 -translate-x-1/2 rounded-full bg-gray-900 dark:bg-gray-100" />
          )}
        </button>

        <button onClick={() => setTab('history')} className="relative flex flex-col items-center py-3">
          <span
            className={`text-sm transition ${
              tab === 'history'
                ? 'font-bold text-gray-900 dark:text-gray-100'
                : 'text-gray-400 dark:text-gray-500'
            }`}
          >
            浏览历史{history.length > 0 ? ` ${history.length}` : ''}
          </span>
          {tab === 'history' && (
            <span className="absolute bottom-0 left-1/2 h-[2px] w-6 -translate-x-1/2 rounded-full bg-gray-900 dark:bg-gray-100" />
          )}
        </button>
      </div>

      {authLoading || (loading && user) ? (
        <p className="py-16 text-center text-sm text-gray-400">加载中…</p>
      ) : !user ? (
        <div className="flex flex-col items-center justify-center pt-32">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800">
            <LogIn className="h-8 w-8 text-gray-900 dark:text-gray-100" strokeWidth={1.5} />
          </div>
          <p className="mt-4 text-sm text-gray-400">登录后查看收藏与浏览记录</p>
          <button
            onClick={() => navigate('/login')}
            className="mt-4 rounded-full bg-black px-6 py-2.5 text-sm font-medium text-white"
          >
            去登录
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center pt-32">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800">
            {tab === 'favorites' ? (
              <Heart className="h-8 w-8 text-gray-900 dark:text-gray-100" strokeWidth={1.5} />
            ) : (
              <Clock className="h-8 w-8 text-gray-900 dark:text-gray-100" strokeWidth={1.5} />
            )}
          </div>
          <p className="mt-4 text-sm text-gray-400">
            {tab === 'favorites' ? '还没有收藏的角色' : '暂无浏览历史'}
          </p>
          <button
            onClick={() => navigate('/')}
            className="mt-3 text-xs text-gray-500 underline underline-offset-4 active:text-gray-800"
          >
            去发现页逛逛
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 p-4">
          {items.map((character) => {
            const image = character.portraitUrl || character.imageUrl || character.avatarUrl;
            return (
              <button
                key={String(character.id)}
                onClick={() => navigate(`/chat/${character.id}`)}
                className="relative aspect-[3/4] w-full overflow-hidden rounded-2xl border border-gray-100 bg-white text-left shadow-sm transition active:scale-[0.98] dark:border-gray-800 dark:bg-gray-800"
                style={{
                  background: `linear-gradient(135deg, ${character.gradientFrom || '#e5e7eb'} 0%, ${character.gradientTo || '#9ca3af'} 100%)`,
                }}
              >
                {image && (
                  <img
                    src={image}
                    alt={character.name || '角色立绘'}
                    loading="lazy"
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
                {tab === 'history' && character.viewedAt && (
                  <span className="absolute right-2 top-2 rounded-full bg-black/45 px-2 py-0.5 text-[10px] text-white backdrop-blur-sm">
                    {formatRelativeTime(character.viewedAt)}
                  </span>
                )}
                <div className="absolute bottom-0 left-0 right-0 p-3">
                  <h2 className="truncate text-sm font-semibold text-white">
                    {character.name || '未命名角色'}
                  </h2>
                  <p className="mt-0.5 line-clamp-2 text-[11px] leading-4 text-white/75">
                    {character.summary || character.title || '暂无角色介绍'}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default HistoryPage;
