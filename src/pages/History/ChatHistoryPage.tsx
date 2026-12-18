import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { characterApi } from '@client/src/api/index';
import { useAuth } from '@client/src/contexts/AuthContext';

type UpdatedAt = string | number;

/** 列表里的消息预览：和微信一样，转账 / 音乐 / 链接只显示一个占位文案 */
const previewOf = (text: string): string => {
  const value = String(text || '');
  if (value.startsWith('💰 转账 ¥')) return '[转账]';
  if (value.startsWith('🎵 分享了一首歌：')) return '[音乐]';
  if (value.startsWith('🔗 分享了一个帖子：')) return '[链接]';
  return value;
};

interface StoredChat {
  id?: string | number;
  characterId?: string | number;
  characterName?: string;
  lastMessage?: string;
  updatedAt?: UpdatedAt;
  portraitUrl?: string;
  gradientFrom?: string;
  gradientTo?: string;
}

interface ChatItem {
  id: string;
  characterId: string;
  characterName: string;
  lastMessage: string;
  updatedAt: UpdatedAt;
  portraitUrl: string;
  gradientFrom: string;
  gradientTo: string;
}

interface StoredRole {
  id?: string | number;
  name?: string;
  portraitUrl?: string;
  imageUrl?: string;
  avatarUrl?: string;
  gradientFrom?: string;
  gradientTo?: string;
}

interface RoleItem {
  id: string;
  name: string;
  portraitUrl: string;
  gradientFrom?: string;
  gradientTo?: string;
}

const readHistory = (): ChatItem[] => {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem('chat_history') || '[]');
    if (!Array.isArray(parsed)) return [];

    return (parsed as StoredChat[])
      .map((chat, index) => ({
        id: String(chat.id ?? chat.characterId ?? index),
        characterId: String(chat.characterId ?? ''),
        characterName: chat.characterName || '',
        lastMessage: readablePreview(chat.lastMessage || ''),
        updatedAt: chat.updatedAt ?? 0,
        portraitUrl: chat.portraitUrl || '',
        gradientFrom: chat.gradientFrom || '',
        gradientTo: chat.gradientTo || '',
      }))
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  } catch {
    return [];
  }
};

/** 把消息里的标记转成中文预览，避免列表里出现 [[gift]]xxx 这种原始串 */
const readablePreview = (raw: string): string => {
  const text = String(raw || '');
  if (
    text.includes('【前情提要】') ||
    /^【(记忆摘要|对话摘要|聊天摘要)】/.test(text.trim())
  ) {
    return '';
  }
  return text
    .replace(/^\[\[transfer\]\]([^|]*)\|?(.*)$/, (_s, amt, note) => `[转账] ¥${amt}${note ? `（${note}）` : ''}`)
    .replace(/^\[\[gift\]\][^|]*\|?(\d+)$/, (_s, amt) => `[转账] ¥${amt}`)
    .replace(/^\[\[receive\]\](\d+)$/, (_s, amt) => `[收款] ¥${amt}`)
    .replace(/^\[\[link\]\](.*)$/, (_s, url) => `[链接] ${url}`)
    .replace(/^\[\[file\]\]([^|]*)\|?(.*)$/, (_s, name, size) => (size === '链接' ? `[链接] ${name}` : `[文件] ${name}`))
    .replace(/^\[\[notice\]\](.*)$/, (_s, text) => text)
    .replace(/\|\|/g, ' ');
};

const loadChats = async (channel: 'chat' | 'phone' = 'chat'): Promise<ChatItem[]> => {
  try {
    const res = await fetch(`/api/chats?channel=${channel}`, { credentials: 'same-origin' });
    if (!res.ok) return [];
    const data: any = await res.json();
    return (data.items || []).map((c: any) => ({
      id: String(c.id),
      characterId: String(c.characterId || ''),
      characterName: c.characterName || '',
      lastMessage: readablePreview(c.lastMessage || ''),
      updatedAt: c.updatedAt || '',
      portraitUrl: c.portraitUrl || '',
      gradientFrom: c.gradientFrom || '',
      gradientTo: c.gradientTo || '',
    }));
  } catch {
    return [];
  }
};

const loadRoles = async (): Promise<RoleItem[]> => {
  try {
    const res = await characterApi.list({ page: 1, pageSize: 500 });
    return (res.items as StoredRole[]).map((role) => ({
      id: String(role.id ?? ''),
      name: role.name || '',
      portraitUrl: role.portraitUrl || role.imageUrl || role.avatarUrl || '',
      gradientFrom: role.gradientFrom,
      gradientTo: role.gradientTo,
    }));
  } catch {
    return [];
  }
};

const formatTime = (updatedAt: UpdatedAt): string => {
  const date = new Date(updatedAt);
  if (Number.isNaN(date.getTime())) return '';

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dateStart = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const daysAgo = Math.floor((todayStart - dateStart) / 86400000);

  if (daysAgo <= 0) {
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  }
  if (daysAgo === 1) return '昨天';
  if (daysAgo < 7) return `${daysAgo}天前`;
  return `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

const ChatHistoryPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [keyword, setKeyword] = useState('');
  const [channel, setChannel] = useState<'chat' | 'phone'>('chat');
  const [chats, setChats] = useState<ChatItem[]>([]);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const touchRef = useRef<{ x: number; y: number; id: string } | null>(null);
  const suppressClickRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const refreshRoles = () => {
      void loadRoles().then((list) => {
        if (!cancelled) setRoles(list);
      });
    };
    const refreshHistory = () => {
      void loadChats(channel).then((list) => {
        if (!cancelled) setChats(list);
      });
      refreshRoles();
    };
    refreshHistory();
    window.addEventListener('focus', refreshHistory);
    document.addEventListener('visibilitychange', refreshHistory);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', refreshHistory);
      document.removeEventListener('visibilitychange', refreshHistory);
    };
  }, [channel]);

  const roleMap = useMemo(
    () => new Map(roles.map((role) => [role.id, role] as const)),
    [roles],
  );

  const list = useMemo(() => {
    const normalizedKeyword = keyword.trim();
    return chats
      .map((chat) => {
        const role = roleMap.get(chat.characterId);
        return {
          ...chat,
          characterName: role?.name || chat.characterName,
          portraitUrl: role?.portraitUrl || chat.portraitUrl || '',
          gradientFrom: chat.gradientFrom || role?.gradientFrom || 'hsl(220, 60%, 55%)',
          gradientTo: chat.gradientTo || role?.gradientTo || 'hsl(260, 50%, 25%)',
        };
      })
      .filter(
        (chat) => !normalizedKeyword || chat.characterName.includes(normalizedKeyword),
      );
  }, [chats, keyword, roleMap]);

  const handleDelete = async (chat: ChatItem): Promise<void> => {
    try {
      const res = await fetch(`/api/chats/${chat.characterId}?channel=${channel}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      });
      if (!res.ok) throw new Error('delete failed');
      try {
        localStorage.removeItem(`chat_history_${chat.characterId}`);
        const arr: unknown = JSON.parse(localStorage.getItem('chat_history') || '[]');
        if (Array.isArray(arr)) {
          localStorage.setItem(
            'chat_history',
            JSON.stringify(
              arr.filter((x: any) => String(x.characterId) !== chat.characterId),
            ),
          );
        }
      } catch {
        /* 本地缓存清理失败不影响列表刷新 */
      }
      setOpenId(null);
      setChats((prev) => prev.filter((c) => c.characterId !== chat.characterId));
    } catch {
      alert('删除失败，请稍后重试');
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-gray-900">
      {/* 搜索框 */}
      <header className="sticky top-0 z-20 bg-white dark:bg-gray-900 px-3 pb-2.5 pt-3">
        <div className="mb-2 grid grid-cols-2 gap-1 rounded-full bg-gray-100 p-1 dark:bg-gray-800">
          <button
            type="button"
            onClick={() => setChannel('chat')}
            className={`rounded-full py-1.5 text-sm font-medium transition ${
              channel === 'chat' ? 'bg-white text-gray-900 shadow-sm dark:bg-gray-700 dark:text-white' : 'text-gray-500'
            }`}
          >
            对话
          </button>
          <button
            type="button"
            onClick={() => setChannel('phone')}
            className={`rounded-full py-1.5 text-sm font-medium transition ${
              channel === 'phone' ? 'bg-white text-gray-900 shadow-sm dark:bg-gray-700 dark:text-white' : 'text-gray-500'
            }`}
          >
            手机
          </button>
          </div>
        <div className="flex h-9 items-center gap-2 rounded-full bg-gray-100 dark:bg-gray-800 px-3">
          <Search className="h-4 w-4 shrink-0 text-gray-400 dark:text-gray-500" />
          <input
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="搜索聊过的角色"
            className="min-w-0 flex-1 bg-transparent text-sm text-gray-800 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none"
          />
        </div>
      </header>

      {/* 聊天列表 */}
      <ul>
        {list.map((chat) => (
          <li
            key={chat.id}
            className="relative isolate overflow-hidden border-b border-gray-100 bg-white last:border-b-0 dark:border-white/5 dark:bg-gray-900"
          >
            {/* 左滑后从右侧露出的操作区 */}
            <div className="absolute inset-y-0 right-0 flex">
              <button
                onClick={() => setOpenId(null)}
                className="w-[72px] bg-gray-100 text-sm font-medium text-gray-600 dark:bg-gray-700 dark:text-gray-200"
              >
                取消
              </button>
              <button
                onClick={() => void handleDelete(chat)}
                className="w-[72px] bg-red-500 text-sm font-medium text-white active:bg-red-600"
              >
                删除
              </button>
            </div>

            <button
              onTouchStart={(e) => {
                const t = e.touches[0];
                touchRef.current = { x: t.clientX, y: t.clientY, id: chat.id };
              }}
              onTouchMove={(e) => {
                const start = touchRef.current;
                if (!start || start.id !== chat.id) return;
                const dx = e.touches[0].clientX - start.x;
                const dy = e.touches[0].clientY - start.y;
                if (Math.abs(dy) > Math.abs(dx)) return;
                if (dx < -40) {
                  suppressClickRef.current = true;
                  setOpenId(chat.id);
                } else if (dx > 30) {
                  suppressClickRef.current = true;
                  setOpenId(null);
                }
              }}
              onTouchEnd={() => {
                touchRef.current = null;
              }}
              onClick={() => {
                if (suppressClickRef.current) {
                  suppressClickRef.current = false;
                  return;
                }
                if (openId === chat.id) {
                  setOpenId(null);
                  return;
                }
                navigate(channel === 'phone' ? `/phone/${chat.characterId}` : `/chat/${chat.characterId}`);
              }}
              style={{
                touchAction: 'pan-y',
                transform: openId === chat.id ? 'translate3d(-144px, 0, 0)' : 'translate3d(0, 0, 0)',
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
                willChange: 'transform',
              }}
              className="relative z-10 flex w-full items-center gap-3 bg-white px-4 py-3.5 text-left transition-transform duration-200 active:bg-gray-50 dark:bg-gray-900 dark:active:bg-white/5"
            >
              {chat.portraitUrl ? (
                <img
                  src={chat.portraitUrl}
                  alt={chat.characterName}
                  className="h-12 w-12 shrink-0 rounded-full object-cover"
                />
              ) : (
                <div
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-base font-semibold text-white"
                  style={{
                    background: `linear-gradient(140deg, ${chat.gradientFrom}, ${chat.gradientTo})`,
                  }}
                >
                  {chat.characterName.charAt(0)}
                </div>
              )}

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-gray-900 dark:text-gray-100">{chat.characterName}</p>
                <p className="mt-1 truncate text-xs text-gray-400 dark:text-gray-500">{previewOf(chat.lastMessage)}</p>
              </div>

              <span className="shrink-0 self-start pt-1 text-[11px] text-gray-300 dark:text-gray-600">
                {formatTime(chat.updatedAt)}
              </span>
            </button>
          </li>
        ))}

        {list.length === 0 && (
          <li className="flex flex-col items-center justify-center pt-32">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800">
              <Search className="h-8 w-8 text-gray-900 dark:text-gray-100" strokeWidth={1.5} />
            </div>
            <p className="mt-4 text-sm text-gray-400 dark:text-gray-500">
              {chats.length === 0 ? '还没聊过' : '没搜到相关聊天'}
            </p>
          </li>
        )}
      </ul>
    </div>
  );
};

export default ChatHistoryPage;
