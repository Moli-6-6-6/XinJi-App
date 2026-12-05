import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Share2, Pencil, MoreHorizontal, Plus, FolderCog, ChevronRight, Copy, Eye } from 'lucide-react';
import { cn } from '@client/src/lib/utils';
import { toast } from 'sonner';
import { useAuth } from '@client/src/contexts/AuthContext';
import { characterApi } from '@client/src/api/index';

type TabKey = 'works' | 'posts';

interface ProfilePost {
  id: string;
  content: string;
  images: string[];
  likes?: number;
  commentCount?: number;
  createdAt: string;
}

const fmtPostDate = (iso: string) => {
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? '' : new Date(t).toLocaleDateString('zh-CN');
};

interface CharacterItem {
  id: string;
  name: string;
  portraitUrl: string;
  gradientFrom: string;
  gradientTo: string;
  summary: string;
  views: number;
}

interface StoredCharacter {
  id?: string | number;
  name?: string;
  authorId?: string | number;
  portraitUrl?: string;
  imageUrl?: string;
  avatarUrl?: string;
  gradientFrom?: string;
  gradientTo?: string;
  summary?: string;
  views?: number;
}

const loadMyCharacters = async (
  userId?: string,
  userShortId?: string,
  isAdmin?: boolean,
): Promise<CharacterItem[]> => {
  try {
    const res = await characterApi.list({ page: 1, pageSize: 500 });
    return (res.items as StoredCharacter[])
      .filter((character) => {
        const author = String(character.authorId || '');
        if (!author) return false;
        return (
          author === String(userId || '') ||
          author === String(userShortId || '') ||
          (!!isAdmin && author === '8840123')
        );
      })
      .map((character) => ({
        id: String(character.id ?? ''),
        name: character.name || '',
        portraitUrl: character.portraitUrl || character.imageUrl || character.avatarUrl || '',
        gradientFrom: character.gradientFrom || 'hsl(220, 60%, 55%)',
        gradientTo: character.gradientTo || 'hsl(260, 50%, 25%)',
        summary: character.summary || '',
        views: Number(character.views || 0),
      }));
  } catch {
    return [];
  }
};

// ---------- 写死的假数据 ----------
const MOCK_PROFILE = {
  nickname: 'Moli',
  shortId: '8840123',
  signature: '心之所向，皆是回响。',
  followers: 290,
  likes: 8908,
  characters: 10,
  avatarLetter: 'M',
};

// ---------- 顶部栏 ----------
const TopBar: React.FC<{ onBack: () => void }> = ({ onBack }) => (
  <header className="sticky top-0 z-20 flex h-12 items-center justify-between border-b border-gray-100 bg-white/95 px-3 backdrop-blur">
    <button
      onClick={onBack}
      aria-label="返回"
      className="flex h-9 w-9 items-center justify-center rounded-full text-gray-700 transition active:bg-gray-100"
    >
      <ArrowLeft className="h-5 w-5" />
    </button>
    <h1 className="text-base font-semibold text-gray-900">心迹共鸣</h1>
    <button
      onClick={() => toast('分享链接已复制')}
      aria-label="分享"
      className="flex h-9 w-9 items-center justify-center rounded-full text-gray-700 transition active:bg-gray-100"
    >
      <Share2 className="h-5 w-5" />
    </button>
  </header>
);

// ---------- 个人信息头部 ----------
const ProfileHero: React.FC<{
  onEdit: () => void;
  nickname: string;
  shortId: string;
  signature: string;
  avatarUrl?: string;
  avatarLetter: string;
  hideEdit?: boolean;
}> = ({ onEdit, nickname, shortId, signature, avatarUrl, avatarLetter, hideEdit }) => {
  const handleCopyId = async () => {
    const text = shortId;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        // ignore
      }
      document.body.removeChild(ta);
    }
    toast.success('ID 已复制到剪贴板');
  };

  return (
  <section className="flex flex-col items-center bg-white px-4 pb-5 pt-6">
    {/* 居中圆形粉色头像 */}
    {avatarUrl ? (
      <img
        src={avatarUrl}
        alt="头像"
        className="h-20 w-20 rounded-full object-cover shadow-lg shadow-pink-200"
      />
    ) : (
      <div className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-pink-300 to-pink-500 text-2xl font-bold text-white shadow-lg shadow-pink-200">
        {avatarLetter}
      </div>
    )}

    <h2 className="mt-3 text-lg font-bold text-gray-900">{nickname}</h2>
    <button
      type="button"
      onClick={handleCopyId}
      className="mt-0.5 inline-flex items-center gap-1 text-xs text-gray-400 transition hover:text-gray-600 active:opacity-70"
      aria-label="复制 ID"
    >
      <span>ID: {shortId}</span>
      <Copy className="h-3 w-3" />
    </button>
    {signature && (
      <p className="mt-2 max-w-[260px] text-center text-xs leading-relaxed text-gray-500">
        {signature}
      </p>
    )}

    {!hideEdit && (
    <button
      onClick={onEdit}
      className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-5 py-1.5 text-xs font-medium text-gray-700 transition active:bg-gray-50"
    >
      <Pencil className="h-3 w-3" />
      编辑资料
    </button>
    )}
  </section>
  );
};

// ---------- 数据统计 ----------
const StatsBar: React.FC<{ characterCount: number; likes: number; followers: number }> = ({
  characterCount,
  likes,
  followers,
}) => (
  <div className="mx-3 mt-3">
    <div className="flex items-center rounded-2xl bg-white py-4 shadow-sm shadow-gray-100">
      {[
        { label: '粉丝', value: followers },
        { label: '获赞', value: likes },
        { label: '角色', value: characterCount },
      ].map((s, i) => (
        <React.Fragment key={s.label}>
          {i > 0 && <div className="h-8 w-px bg-gray-100" />}
          <div className="flex flex-1 flex-col items-center">
            <span className="text-base font-bold text-gray-900">{s.value.toLocaleString()}</span>
            <span className="mt-0.5 text-[11px] text-gray-400">{s.label}</span>
          </div>
        </React.Fragment>
      ))}
    </div>
  </div>
);

// ---------- 角色卡片 ----------
const CharacterCard: React.FC<{ item: CharacterItem; onOpen?: () => void }> = ({ item, onOpen }) => {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [portraitLoadError, setPortraitLoadError] = useState(false);

  useEffect(() => {
    setPortraitLoadError(false);
  }, [item.portraitUrl]);

  return (
    <div className="relative w-full aspect-[9/16] rounded-2xl overflow-hidden shadow-sm shadow-gray-100">
      <div
        onClick={onOpen}
        className="absolute inset-0"
        style={{ background: `linear-gradient(135deg, ${item.gradientFrom}, ${item.gradientTo})` }}
      >
        {item.portraitUrl && !portraitLoadError ? (
          <img
            src={item.portraitUrl}
            alt={item.name}
            className="absolute inset-0 h-full w-full object-cover"
            loading="lazy"
            onError={() => setPortraitLoadError(true)}
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-4xl font-bold text-white/90">
            {item.name.charAt(0)}
          </div>
        )}
        <div
          className="absolute inset-0"
          style={{ background: 'linear-gradient(to bottom, rgba(0,0,0,0.05) 0%, rgba(0,0,0,0.35) 55%, rgba(0,0,0,0.82) 100%)' }}
        />
        <div className="absolute inset-x-0 bottom-0 p-3">
          <div className="text-white font-semibold text-sm truncate">{item.name}</div>
          <div className="text-white/75 text-xs truncate mt-0.5">{item.summary || ''}</div>
          <div className="flex items-center justify-end mt-2 text-white/70">
            <Eye className="w-3.5 h-3.5 mr-1" />
            <span className="text-xs tabular-nums">{Number(item.views || 0).toLocaleString()}</span>
          </div>
        </div>
      </div>

      {!onOpen && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            setMenuOpen((v) => !v);
          }}
          aria-label="更多操作"
          className="absolute right-1.5 top-1.5 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-sm transition active:scale-95"
        >
          <MoreHorizontal className="h-3.5 w-3.5" />
        </button>
      )}

      {menuOpen && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
          <div className="absolute right-1.5 top-9 z-20 w-24 overflow-hidden rounded-lg bg-white py-1 text-left shadow-lg">
            {['编辑', '分享', '删除'].map((op) => (
              <button
                key={op}
                onClick={() => {
                  setMenuOpen(false);
                  if (op === '编辑') {
                    navigate(`/create?id=${item.id}`);
                    return;
                  }
                  toast(`${op}「${item.name}」`);
                }}
                className={cn(
                  'block w-full px-3 py-1.5 text-[11px]',
                  op === '删除' ? 'text-red-500' : 'text-gray-700',
                )}
              >
                {op}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

// ---------- 主页面 ----------
const UserProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const { id: routeUserId } = useParams();
  const isOther =
    !!routeUserId &&
    routeUserId !== String(user?.id || '') &&
    routeUserId !== String(user?.shortId || '');
  const [other, setOther] = useState<{
    nickname: string;
    shortId: string;
    avatarUrl?: string;
    signature: string;
    likes: number;
    followers: number;
    items: CharacterItem[];
  } | null>(null);

  const [selfStats, setSelfStats] = useState<{ likes: number; followers: number } | null>(null);

  useEffect(() => {
    if (!isOther) {
      setOther(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/users/${encodeURIComponent(String(routeUserId))}/public`);
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error('load failed');
        if (cancelled) return;
        setOther({
          nickname: data?.user?.nickname || '用户',
          shortId: data?.user?.shortId || String(routeUserId),
          avatarUrl: data?.user?.avatarUrl || undefined,
          signature: data?.user?.signature || '',
          likes: Number(data?.likes || 0),
          followers: Number(data?.followers || 0),
          items: (Array.isArray(data?.items) ? data.items : []).map((c: any) => ({
            id: String(c.id ?? ''),
            name: c.name || '',
            portraitUrl: c.portraitUrl || c.imageUrl || '',
            gradientFrom: c.gradientFrom || 'hsl(220, 60%, 55%)',
            gradientTo: c.gradientTo || 'hsl(260, 50%, 25%)',
            summary: c.summary || '',
            views: Number(c.views || 0),
          })),
        });
      } catch {
        if (!cancelled) toast.error('作者主页加载失败');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isOther, routeUserId]);

  useEffect(() => {
    if (isOther) return;
    const selfId = user?.id || user?.shortId;
    if (!selfId) return;
    let cancelled = false;
    fetch(`/api/users/${encodeURIComponent(String(selfId))}/public`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        setSelfStats({
          likes: Number(data.likes || 0),
          followers: Number(data.followers || 0),
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isOther, user?.id, user?.shortId]);

  const [tab, setTab] = useState<TabKey>('works');
  const [characters, setCharacters] = useState<CharacterItem[]>([]);
  const [posts, setPosts] = useState<ProfilePost[]>([]);

  useEffect(() => {
    if (isOther) return;
    let cancelled = false;
    const refreshCharacters = () => {
      void loadMyCharacters(user?.id, user?.shortId, isAdmin).then((list) => {
        if (!cancelled) setCharacters(list);
      });
    };
    refreshCharacters();
    window.addEventListener('focus', refreshCharacters);
    document.addEventListener('visibilitychange', refreshCharacters);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', refreshCharacters);
      document.removeEventListener('visibilitychange', refreshCharacters);
    };
  }, [user?.id, user?.shortId, isAdmin, isOther]);

  // 帖子数据来自官方动态（feed_posts），按作者过滤
  useEffect(() => {
    const authorId = isOther ? routeUserId : user?.id || user?.shortId;
    if (!authorId) {
      setPosts([]);
      return;
    }
    let cancelled = false;
    fetch(`/api/feed?author=${encodeURIComponent(String(authorId))}`, { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        setPosts(Array.isArray(data.items) ? data.items : []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isOther, routeUserId, user?.id, user?.shortId]);

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      <TopBar onBack={() => navigate(-1)} />

      <ProfileHero
        hideEdit={isOther}
        onEdit={() => navigate('/profile/edit')}
        nickname={isOther ? other?.nickname ?? '加载中…' : user?.nickname ?? MOCK_PROFILE.nickname}
        shortId={
          isOther
            ? other?.shortId ?? String(routeUserId || '')
            : user?.shortId || user?.id || MOCK_PROFILE.shortId
        }
        signature={isOther ? other?.signature ?? '' : user?.signature ?? MOCK_PROFILE.signature}
        avatarUrl={isOther ? other?.avatarUrl : user?.avatarUrl}
        avatarLetter={(isOther ? other?.nickname ?? '用' : user?.nickname ?? MOCK_PROFILE.avatarLetter).charAt(0)}
      />

      <StatsBar
        characterCount={isOther ? other?.items.length ?? 0 : characters.length}
        likes={isOther ? other?.likes ?? 0 : selfStats?.likes ?? MOCK_PROFILE.likes}
        followers={isOther ? other?.followers ?? 0 : selfStats?.followers ?? MOCK_PROFILE.followers}
      />

      {/* Tab 切换 */}
      <div className="mt-4 flex border-b border-gray-100 bg-white">
        {[
          { key: 'works' as TabKey, label: '角色作品' },
          { key: 'posts' as TabKey, label: '发布的帖子' },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              'relative flex-1 py-3 text-sm transition',
              tab === t.key ? 'font-semibold text-gray-900' : 'text-gray-400',
            )}
          >
            {t.label}
            {tab === t.key && (
              <span className="absolute bottom-0 left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-full bg-rose-500" />
            )}
          </button>
        ))}
      </div>

      {tab === 'works' ? (
        <div className="px-3 pt-4">
          {/* 我的角色 / 管理分类 */}
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-gray-900">{isOther ? 'TA 的角色' : '我的角色'}</h3>
            {!isOther && (
            <button
              onClick={() => toast('管理分类')}
              className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] text-gray-500 shadow-sm"
            >
              <FolderCog className="h-3 w-3" />
              管理分类
            </button>
            )}
          </div>

          {/* 分类行 */}
          {!isOther && (
          <button className="mb-3 flex w-full items-center justify-between rounded-xl bg-white px-3 py-2.5 shadow-sm shadow-gray-100">
            <span className="text-xs font-medium text-gray-700">未分类</span>
            <span className="flex items-center gap-1 text-xs text-gray-400">
              {characters.length}
              <ChevronRight className="h-3.5 w-3.5 text-gray-300" />
            </span>
          </button>
          )}

          {/* 角色网格：2 列 */}
          {(isOther ? other?.items ?? [] : characters).length > 0 ? (
            <div className="grid grid-cols-2 gap-2.5">
              {(isOther ? other?.items ?? [] : characters).map((item) => (
                <CharacterCard
                  key={item.id}
                  item={item}
                  onOpen={isOther ? () => navigate(`/chat/${item.id}`) : undefined}
                />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-24 text-xs text-gray-400">
              {isOther ? 'TA 还没有公开角色' : '还没有创建角色'}
            </div>
          )}

          {!isOther && isAdmin && (
            <button
              onClick={() => navigate('/create')}
              className="mt-3 flex w-full items-center justify-center gap-1 rounded-xl border border-dashed border-gray-300 py-3 text-xs text-gray-400"
            >
              <Plus className="h-3.5 w-3.5" />
              新建角色
            </button>
          )}
        </div>
      ) : posts.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-xs text-gray-400">
          还没有发布过帖子
        </div>
      ) : (
        <div className="space-y-3 px-3 pt-4">
          {posts.map((p) => (
            <article key={p.id} className="rounded-2xl bg-white p-3 shadow-sm">
              {p.content && (
                <p className="whitespace-pre-wrap text-sm leading-6 text-gray-800">{p.content}</p>
              )}
              {p.images && p.images.length > 0 && (
                <div className="mt-2 grid grid-cols-3 gap-1">
                  {p.images.slice(0, 9).map((src, i) => (
                    <img
                      key={i}
                      src={src}
                      alt=""
                      loading="lazy"
                      className="aspect-square w-full rounded-lg object-cover"
                    />
                  ))}
                </div>
              )}
              <div className="mt-2 flex items-center gap-3 text-[11px] text-gray-400">
                <span>{fmtPostDate(p.createdAt)}</span>
                <span>赞 {p.likes ?? 0}</span>
                <span>评论 {p.commentCount ?? 0}</span>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

export default UserProfilePage;
