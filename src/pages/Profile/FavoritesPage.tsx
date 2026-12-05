import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Heart, Clock } from 'lucide-react';

type Tab = 'favorites' | 'history';

interface MyCharacter {
  id: string;
  name: string;
  title?: string;
  summary?: string;
  portraitUrl?: string;
  imageUrl?: string;
  gradientFrom?: string;
  gradientTo?: string;
}

const FavoritesPage: React.FC = () => {
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('favorites');
  const [favorites, setFavorites] = useState<MyCharacter[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/favorites', { credentials: 'same-origin' });
      if (!res.ok) return;
      const data = await res.json();
      setFavorites(Array.isArray(data.items) ? data.items : []);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const history: MyCharacter[] = [];
  const items = tab === 'favorites' ? favorites : history;

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-background">
      <header className="flex h-12 flex-shrink-0 items-center justify-between bg-background px-4">
        <button
          onClick={() => navigate(-1)}
          className="flex h-9 w-9 items-center justify-center text-muted-foreground"
          aria-label="返回"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="font-display text-[18px] font-bold text-primary">我的收藏</h1>
        <div className="w-9" />
      </header>

      <div className="flex flex-shrink-0 border-b border-border px-4">
        <button
          onClick={() => setTab('favorites')}
          className={`relative flex-1 pb-3 text-sm font-medium transition-colors ${
            tab === 'favorites' ? 'text-foreground' : 'text-muted-foreground'
          }`}
        >
          收藏的角色
          {tab === 'favorites' && (
            <span className="absolute bottom-0 left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-full bg-primary" />
          )}
        </button>
        <button
          onClick={() => setTab('history')}
          className={`relative flex-1 pb-3 text-sm font-medium transition-colors ${
            tab === 'history' ? 'text-foreground' : 'text-muted-foreground'
          }`}
        >
          浏览历史
          {tab === 'history' && (
            <span className="absolute bottom-0 left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-full bg-primary" />
          )}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {loading && tab === 'favorites' ? (
          <p className="py-16 text-center text-sm text-muted-foreground">加载中…</p>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-pink-light">
              {tab === 'favorites' ? (
                <Heart className="h-7 w-7 text-gold" />
              ) : (
                <Clock className="h-7 w-7 text-gold" />
              )}
            </div>
            <p className="text-sm text-muted-foreground">
              {tab === 'favorites' ? '还没有收藏的角色' : '暂无浏览记录'}
            </p>
            {tab === 'favorites' && (
              <button onClick={() => navigate('/')} className="mt-3 text-xs text-rose-500">
                去发现页逛逛
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 px-4 py-4">
            {items.map((char) => {
              const image = char.portraitUrl || char.imageUrl;
              return (
                <button
                  key={char.id}
                  onClick={() => navigate(`/chat/${char.id}`)}
                  className="relative aspect-[9/16] overflow-hidden rounded-2xl shadow-sm transition-all active:scale-[0.98]"
                  style={{
                    background: `linear-gradient(135deg, ${char.gradientFrom || 'hsl(0, 0%, 50%)'} 0%, ${char.gradientTo || 'hsl(0, 0%, 25%)'} 100%)`,
                  }}
                >
                  {image && (
                    <img src={image} alt={char.name} className="absolute inset-0 h-full w-full object-cover" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
                  <div className="absolute bottom-3 left-3 right-3 text-left">
                    <div className="font-display text-base font-bold text-white">{char.name}</div>
                    {char.title && <div className="mt-0.5 text-xs text-white/80">{char.title}</div>}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default FavoritesPage;
