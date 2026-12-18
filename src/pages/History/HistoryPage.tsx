import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, MessageCircle, LogIn, Trash2, Search } from 'lucide-react';
import { toast } from 'sonner';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { useAuth } from '@client/src/contexts/AuthContext';
import { extractErrorMessage } from '@client/src/api/index';
import { Image } from '@client/src/components/ui/image';

interface ChatHistoryItem {
  characterId: string;
  characterName: string;
  lastMessage: string;
  updatedAt: string;
  gradientFrom?: string;
  gradientTo?: string;
  portraitUrl?: string;
}

const HISTORY_KEY = 'chat_history';
const SWIPE_THRESHOLD = 80;

const HistoryPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [conversations, setConversations] = useState<ChatHistoryItem[]>([]);
  const [keyword, setKeyword] = useState('');
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState<string | null>(null);
  const touchRef = useRef<{ startX: number; startY: number; active: boolean; id: string | null }>({
    startX: 0,
    startY: 0,
    active: false,
    id: null,
  });
  const offsetRef = useRef<Record<string, number>>({});

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    const load = (): void => {
      try {
        const raw = localStorage.getItem(HISTORY_KEY);
        const list: ChatHistoryItem[] = raw ? JSON.parse(raw) : [];
        setConversations(
          list.map((item) => ({
            ...item,
            lastMessage:
              String(item.lastMessage || '').includes('【前情提要】') ||
              /^【(记忆摘要|对话摘要|聊天摘要)】/.test(String(item.lastMessage || '').trim())
                ? ''
                : item.lastMessage,
          })),
        );
      } catch (err) {
        toast.error(extractErrorMessage(err));
      } finally {
        setLoading(false);
      }
    };
    load();
    window.addEventListener('storage', load);
    return () => window.removeEventListener('storage', load);
  }, [user]);

  const filtered = conversations.filter((c: ChatHistoryItem) =>
    keyword.trim() === '' ? true : c.characterName.toLowerCase().includes(keyword.trim().toLowerCase())
  );

  const formatTime = (dateStr: string): string => {
    const d = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (diffDays === 0) {
      return d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
    }
    if (diffDays === 1) {
      return '昨天';
    }
    if (diffDays < 7) {
      return `${diffDays}天前`;
    }
    return d.toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' });
  };

  const handleItemClick = (conv: ChatHistoryItem): void => {
    if (openId) {
      setOpenId(null);
      return;
    }
    const parsedRoles: unknown = JSON.parse(localStorage.getItem('roles') || '[]');
    const roles = (Array.isArray(parsedRoles) ? parsedRoles : []) as Array<{ id: string }>;
    const exists = roles.some((role) => String(role.id) === String(conv.characterId));
    if (!exists) {
      toast.info('该角色已下架或重置，请删除该记录');
      handleDelete(conv.characterId);
      return;
    }
    navigate(`/chat/${conv.characterId}`);
  };

  const handleDelete = (characterId: string): void => {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      const list: ChatHistoryItem[] = raw ? JSON.parse(raw) : [];
      const next = list.filter((c) => c.characterId !== characterId);
      localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      setConversations(next);
    } catch {
      // ignore
    }
    setOpenId(null);
    toast.success('已删除该会话记录');
  };

  const handleTouchStart = (e: React.TouchEvent, characterId: string): void => {
    if (openId && openId !== characterId) {
      setOpenId(null);
    }
    const t = e.touches[0];
    touchRef.current = {
      startX: t.clientX,
      startY: t.clientY,
      active: true,
      id: characterId,
    };
  };

  const handleTouchMove = (e: React.TouchEvent): void => {
    if (!touchRef.current.active || !touchRef.current.id) return;
    const t = e.touches[0];
    const dx = t.clientX - touchRef.current.startX;
    const dy = t.clientY - touchRef.current.startY;
    if (Math.abs(dy) > Math.abs(dx)) {
      touchRef.current.active = false;
      return;
    }
    const id = touchRef.current.id;
    const baseOffset = openId === id ? -SWIPE_THRESHOLD : 0;
    let next = baseOffset + dx;
    if (next < -SWIPE_THRESHOLD - 20) next = -SWIPE_THRESHOLD - 20;
    if (next > 0) next = 0;
    offsetRef.current[id] = next;
    const el = e.currentTarget.querySelector<HTMLElement>('[data-history-card]');
    if (!el) return;
    el.style.transform = `translateX(${next}px)`;
    el.style.transition = 'none';
  };

  const handleTouchEnd = (e: React.TouchEvent): void => {
    if (!touchRef.current.active || !touchRef.current.id) return;
    const id = touchRef.current.id;
    const currentOffset = offsetRef.current[id] ?? 0;
    const el = e.currentTarget.querySelector<HTMLElement>('[data-history-card]');
    if (!el) return;
    if (currentOffset < -SWIPE_THRESHOLD / 2) {
      el.style.transform = `translateX(${-SWIPE_THRESHOLD}px)`;
      el.style.transition = 'transform 0.2s ease';
      setOpenId(id);
      offsetRef.current[id] = -SWIPE_THRESHOLD;
    } else {
      el.style.transform = 'translateX(0)';
      el.style.transition = 'transform 0.2s ease';
      setOpenId(null);
      offsetRef.current[id] = 0;
    }
    touchRef.current.active = false;
    touchRef.current.id = null;
  };

  if (authLoading) {
    return (
      <div className="w-full h-full bg-background flex items-center justify-center text-muted-foreground text-sm">
        加载中...
      </div>
    );
  }

  return (
    <div className="w-full h-full bg-background overflow-y-auto flex flex-col">
      <header className="flex-shrink-0 px-4 pt-5 pb-3 sticky top-0 z-10 bg-background">
        <div className="flex items-center gap-2 h-11 px-4 bg-muted rounded-full">
          <Search className="w-4 h-4 text-muted-foreground flex-shrink-0" />
          <input
            type="search"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="搜索聊过的角色"
            className="flex-1 bg-transparent outline-none text-sm placeholder:text-muted-foreground"
          />
        </div>
      </header>

      {!user ? (
        <div className="flex-1 flex flex-col items-center justify-center px-6">
          <MessageCircle className="w-16 h-16 text-muted-foreground/30 mb-4" />
          <p className="text-muted-foreground text-sm mb-5">登录后查看你的会话历史</p>
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-white text-sm font-medium btn-primary-gradient active:scale-95 transition-transform"
          >
            <LogIn className="w-4 h-4" />
            去登录
          </button>
        </div>
      ) : loading ? (
        <div className="px-4 space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 py-2">
              <Skeleton className="w-12 h-12 rounded-full flex-shrink-0" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-3 w-2/3" />
              </div>
              <Skeleton className="h-3 w-10" />
            </div>
          ))}
        </div>
      ) : conversations.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center px-6">
          <MessageCircle className="w-16 h-16 text-muted-foreground/30 mb-4" />
          <p className="text-muted-foreground text-sm mb-1">暂无会话历史</p>
          <p className="text-muted-foreground/70 text-xs mb-5">去推荐页看看，开启你的第一次对话吧</p>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-white text-sm font-medium btn-primary-gradient active:scale-95 transition-transform"
          >
            去发现
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex-1 flex items-center justify-center px-6">
          <p className="text-muted-foreground text-sm">未找到相关聊天记录</p>
        </div>
      ) : (
        <main className="flex-1">
          {filtered.map((conv) => (
            <div
              key={conv.characterId}
              className="relative overflow-hidden"
              onTouchStart={(e) => handleTouchStart(e, conv.characterId)}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
            >
              <div className="absolute right-0 top-0 bottom-0 flex w-[80px] items-center justify-center bg-red-500">
                <button
                  type="button"
                  onClick={() => handleDelete(conv.characterId)}
                  className="flex flex-col items-center justify-center w-full h-full text-white"
                  aria-label={`删除与${conv.characterName}的对话`}
                >
                  <Trash2 className="w-5 h-5 mb-1" />
                  <span className="text-xs">删除</span>
                </button>
              </div>
              <button
                type="button"
                data-history-card
                onClick={() => handleItemClick(conv)}
                className="relative z-10 flex w-full items-center gap-3 bg-background px-3 py-3 text-left transition-colors hover:bg-muted/50 active:bg-muted"
                style={{
                  transform: openId === conv.characterId ? 'translateX(-80px)' : undefined,
                  transition: openId === conv.characterId ? 'transform 0.2s ease' : undefined,
                }}
              >
                <div
                  className="w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0 overflow-hidden"
                  style={{
                    background: conv.gradientFrom && conv.gradientTo
                      ? `linear-gradient(135deg, ${conv.gradientFrom}, ${conv.gradientTo})`
                      : 'linear-gradient(135deg, hsl(0, 0%, 45%), hsl(0, 0%, 28%))',
                  }}
                >
                  {(() => {
                    const parsedRoles: unknown = JSON.parse(localStorage.getItem('roles') || '[]');
                    const roles = (Array.isArray(parsedRoles) ? parsedRoles : []) as Array<{
                      id: string;
                      imageUrl?: string;
                    }>;
                    const latestRole = roles.find(
                      (role) => String(role.id) === String(conv.characterId),
                    );
                    const imageUrl = conv.portraitUrl || latestRole?.imageUrl;

                    return imageUrl ? (
                      <Image
                        src={imageUrl}
                        alt={conv.characterName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-white font-display font-bold text-sm">
                        {conv.characterName?.charAt(0) || '?'}
                      </span>
                    );
                  })()}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="text-foreground font-semibold text-sm truncate">
                      {conv.characterName}
                    </span>
                    <span className="text-muted-foreground text-xs flex-shrink-0 ml-2">
                      {formatTime(conv.updatedAt)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between mt-1">
                    <p className="text-muted-foreground text-sm truncate flex-1">
                      {conv.lastMessage || '开始你们的对话吧'}
                    </p>
                  </div>
                </div>
              </button>
            </div>
          ))}
        </main>
      )}
    </div>
  );
};

export default HistoryPage;
