import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { Keyboard } from '@capacitor/keyboard';
import { MessageCircle, Plus, Send, Trash2, X, ImagePlus, Megaphone, Pin, Heart, Bell } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@client/src/contexts/AuthContext';
import { uploadImage } from '@client/src/lib/upload';
import MarqueeBanner from '@client/src/components/MarqueeBanner';

interface FeedPost {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatarUrl?: string;
  content: string;
  images: string[];
  commentCount: number;
  likes?: number;
  liked?: boolean;
  pinned: boolean;
  category?: string;
  createdAt: string;
}

interface FeedComment {
  id: string;
  postId: string;
  userId: string;
  nickname: string;
  userAvatarUrl?: string;
  content: string;
  replyToId?: string;
  replyToNickname?: string;
  createdAt: string;
}

interface ReplyTarget {
  commentId: string;
  nickname: string;
}

interface InboxLike {
  postId: string;
  nickname: string;
  createdAt: string;
}

interface InboxComment {
  id: string;
  postId: string;
  nickname: string;
  content: string;
  replyToNickname?: string;
  createdAt: string;
}

function formatTime(iso: string): string {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '';
  const diff = Date.now() - t;
  if (diff < 60_000) return '刚刚';
  if (diff < 3600_000) return `${Math.floor(diff / 60_000)} 分钟前`;
  if (diff < 86400_000) return `${Math.floor(diff / 3600_000)} 小时前`;
  if (diff < 7 * 86400_000) return `${Math.floor(diff / 86400_000)} 天前`;
  const d = new Date(t);
  return `${d.getMonth() + 1}-${String(d.getDate()).padStart(2, '0')}`;
}

/** 置顶的排前面，其余按时间倒序 */
function sortPosts(list: FeedPost[]): FeedPost[] {
  return [...list].sort((a, b) => {
    const pin = Number(b.pinned) - Number(a.pinned);
    if (pin !== 0) return pin;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

const FEED_CATEGORIES = [
  { key: 'all', label: '全部' },
  { key: 'activity', label: '活动' },
  { key: 'news', label: '资讯' },
  { key: 'share', label: '分享' },
] as const;

function FeedAvatar({
  url,
  name,
  size = 36,
  fallback = '心',
}: {
  url?: string;
  name: string;
  size?: number;
  fallback?: string;
}) {
  if (url) {
    return (
      <img
        src={url}
        alt={name}
        width={size}
        height={size}
        loading="lazy"
        className="shrink-0 rounded-full object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-rose-500 to-rose-700 font-bold text-white"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}
    >
      {name?.charAt(0) || fallback}
    </div>
  );
}

const CommunityPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [composerOpen, setComposerOpen] = useState(false);
  // 键盘高度：发布面板贴着键盘走，避免被键盘盖住
  const [kbHeight, setKbHeight] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  useEffect(() => {
    let showHandle: { remove: () => void } | undefined;
    let hideHandle: { remove: () => void } | undefined;
    if (Capacitor.isNativePlatform()) {
      void (async () => {
        try {
          showHandle = await Keyboard.addListener('keyboardWillShow', (info) => {
            setKbHeight(Number(info.keyboardHeight || 0));
          });
          hideHandle = await Keyboard.addListener('keyboardWillHide', () => setKbHeight(0));
        } catch {
          // 插件不可用（旧版 App）时保持原样
        }
      })();
    }
    return () => {
      showHandle?.remove();
      hideHandle?.remove();
    };
  }, []);
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<string>('news');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [openComments, setOpenComments] = useState<string | null>(null);
  const [comments, setComments] = useState<Record<string, FeedComment[]>>({});
  const [commentInput, setCommentInput] = useState('');
  const [commentSending, setCommentSending] = useState(false);
  const [replyTarget, setReplyTarget] = useState<ReplyTarget | null>(null);
  const [inboxOpen, setInboxOpen] = useState(false);
  const [inbox, setInbox] = useState<{ likes: InboxLike[]; comments: InboxComment[] }>({
    likes: [],
    comments: [],
  });
  const [inboxSeen, setInboxSeen] = useState<string>(() => {
    try {
      return localStorage.getItem('feed_inbox_seen') || '';
    } catch {
      return '';
    }
  });
  const commentInputRef = useRef<HTMLInputElement | null>(null);

  const loadPosts = useCallback(async () => {
    try {
      const res = await fetch('/api/feed', { credentials: 'same-origin' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '加载失败');
      const list = sortPosts(Array.isArray(data.items) ? data.items : []);
      setPosts(list);
      // 记录「看到的最新帖时间」，底部导航的新帖气泡据此消失
      const latest = list.reduce((acc, p) => (String(p.createdAt || '') > acc ? String(p.createdAt) : acc), '');
      if (latest) {
        try {
          localStorage.setItem('community_last_seen', latest);
        } catch {
          /* 忽略 */
        }
        window.dispatchEvent(new CustomEvent('community-seen'));
      }
    } catch {
      toast.error('社区内容加载失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPosts();
  }, [loadPosts]);

  const loadInbox = useCallback(async () => {
    try {
      const res = await fetch('/api/feed/inbox', { credentials: 'same-origin' });
      if (!res.ok) return;
      const data = await res.json().catch(() => ({}));
      const nextInbox = { likes: data.likes || [], comments: data.comments || [] };
      setInbox(nextInbox);
      window.dispatchEvent(new CustomEvent('feed-inbox-updated', { detail: nextInbox }));
    } catch {
      /* 忽略 */
    }
  }, [user]);

  useEffect(() => {
    void loadInbox();
  }, [loadInbox]);

  const inboxUnread = (() => {
    const all = [...inbox.likes, ...inbox.comments]
      .map((x) => x.createdAt)
      .filter(Boolean)
      .sort();
    if (all.length === 0) return 0;
    if (!inboxSeen) return all.length;
    return all.filter((t) => t > inboxSeen).length;
  })();

  // 按分类筛选；未标注分类的老帖按「资讯」处理
  const visiblePosts =
    activeCategory === 'all'
      ? posts
      : posts.filter((p) => (p.category || 'news') === activeCategory);

  const openInbox = () => {
    setInboxOpen(true);
    // 用「当前所有消息里最新的时间」当已读标记，避免设备时钟比服务器慢时反复出现未读
    const latest = [...inbox.likes, ...inbox.comments]
      .map((x) => String(x.createdAt || ''))
      .filter(Boolean)
      .sort()
      .pop();
    const now = new Date().toISOString();
    const marker = latest && latest > now ? latest : now;
    try {
      localStorage.setItem('feed_inbox_seen', marker);
    } catch {
      /* 忽略 */
    }
    setInboxSeen(marker);
    window.dispatchEvent(new CustomEvent('feed-inbox-seen'));
  };

  const toggleLike = async (post: FeedPost) => {
    if (!user) {
      toast.info('登录后才能点赞');
      navigate('/login');
      return;
    }
    const wasLiked = !!post.liked;
    setPosts((prev) =>
      prev.map((p) =>
        p.id === post.id
          ? { ...p, liked: !wasLiked, likes: Math.max(0, (p.likes || 0) + (wasLiked ? -1 : 1)) }
          : p,
      ),
    );
    try {
      const res = await fetch(`/api/feed/${encodeURIComponent(post.id)}/like`, {
        method: 'POST',
        credentials: 'same-origin',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error('点赞失败');
      setPosts((prev) =>
        prev.map((p) =>
          p.id === post.id ? { ...p, liked: !!data.liked, likes: Number(data.likes || 0) } : p,
        ),
      );
    } catch {
      setPosts((prev) =>
        prev.map((p) => (p.id === post.id ? { ...p, liked: wasLiked, likes: post.likes || 0 } : p)),
      );
      toast.error('点赞失败，请重试');
    }
  };

  const handlePickImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    try {
      for (const file of files.slice(0, 9 - images.length)) {
        const url = await uploadImage(file, {}, 'dynamic');
        if (url) setImages((prev) => [...prev, url]);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '图片上传失败');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handlePublish = async () => {
    if (!content.trim() && images.length === 0) {
      toast.error('写点内容或加张图吧');
      return;
    }
    setPublishing(true);
    try {
      const res = await fetch('/api/feed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ content: content.trim(), images, category }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '发布失败');
      setPosts((prev) => sortPosts([data.post as FeedPost, ...prev]));
      setContent('');
      setImages([]);
      setCategory('news');
      setComposerOpen(false);
      toast.success('已发布');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '发布失败');
    } finally {
      setPublishing(false);
    }
  };

  const handleDeletePost = (id: string) => setDeleteTarget(id);

  const confirmDeletePost = async () => {
    const id = deleteTarget;
    if (!id) return;
    setDeleteTarget(null);
    try {
      const res = await fetch(`/api/feed/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      });
      if (!res.ok) throw new Error('删除失败');
      setPosts((prev) => prev.filter((p) => p.id !== id));
      toast.success('已删除');
    } catch {
      toast.error('删除失败');
    }
  };

  const handleTogglePin = async (post: FeedPost) => {
    const next = !post.pinned;
    try {
      const res = await fetch(`/api/feed/${encodeURIComponent(post.id)}/pin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ pinned: next }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '操作失败');
      setPosts((prev) => sortPosts(prev.map((p) => (p.id === post.id ? { ...p, pinned: next } : p))));
      toast.success(next ? '已置顶' : '已取消置顶');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '操作失败');
    }
  };

  const toggleComments = async (postId: string) => {
    if (openComments === postId) {
      setOpenComments(null);
      setReplyTarget(null);
      return;
    }
    setOpenComments(postId);
    setCommentInput('');
    setReplyTarget(null);
    if (!comments[postId]) {
      try {
        const res = await fetch(`/api/feed/${encodeURIComponent(postId)}/comments`, {
          credentials: 'same-origin',
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          setComments((prev) => ({ ...prev, [postId]: data.items || [] }));
        }
      } catch {
        /* ignore */
      }
    }
  };

  const startReply = (comment: FeedComment) => {
    setReplyTarget({ commentId: comment.id, nickname: comment.nickname });
    // 移动端键盘弹出后聚焦，等一下再 focus 更稳
    setTimeout(() => commentInputRef.current?.focus(), 30);
  };

  const handleSendComment = async (postId: string) => {
    const text = commentInput.trim();
    if (!text) return;
    if (!user) {
      toast.info('登录后才能评论');
      navigate('/login');
      return;
    }
    setCommentSending(true);
    const replyTo = replyTarget;
    try {
      const res = await fetch(`/api/feed/${encodeURIComponent(postId)}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          content: text,
          ...(replyTo ? { replyToId: replyTo.commentId } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '发送失败');
      setComments((prev) => ({ ...prev, [postId]: [...(prev[postId] || []), data.comment] }));
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, commentCount: p.commentCount + 1 } : p)),
      );
      setCommentInput('');
      setReplyTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '发送失败');
    } finally {
      setCommentSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-24 dark:bg-gray-900">
      <header className="sticky top-0 z-20 flex items-center justify-between bg-white px-4 py-3 dark:bg-gray-900">
        <div className="flex items-center gap-2">
          <Megaphone className="h-5 w-5 text-rose-500" />
          <h1 className="text-base font-bold text-gray-900 dark:text-gray-100">官方社区</h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={openInbox}
            className="relative flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 text-gray-600 active:scale-95 dark:bg-gray-800 dark:text-gray-300"
            aria-label="消息"
          >
            <Bell className="h-4 w-4" />
            {inboxUnread > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">
                {inboxUnread > 99 ? '99+' : inboxUnread}
              </span>
            )}
          </button>
          {isAdmin && (
            <button
              onClick={() => setComposerOpen(true)}
              className="flex items-center gap-1 rounded-full bg-rose-500 px-3 py-1.5 text-xs font-medium text-white active:scale-[0.98]"
            >
              <Plus className="h-3.5 w-3.5" />
              发布
            </button>
          )}
        </div>
      </header>

      <main className="space-y-3 p-3">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {FEED_CATEGORIES.map((c) => (
            <button
              key={c.key}
              onClick={() => setActiveCategory(c.key)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                activeCategory === c.key
                  ? 'bg-rose-500 text-white'
                  : 'bg-white text-gray-600 dark:bg-gray-800 dark:text-gray-300'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
        <MarqueeBanner page="community" />
        {loading ? (
          <p className="py-16 text-center text-sm text-gray-400">加载中…</p>
        ) : visiblePosts.length === 0 ? (
          <div className="rounded-2xl bg-white py-16 text-center dark:bg-gray-800">
            <Megaphone className="mx-auto h-8 w-8 text-gray-300" />
            <p className="mt-3 text-sm text-gray-400">
              {activeCategory === 'all' ? '官方还没有发布内容' : '这个分类下还没有内容'}
            </p>
            {isAdmin && <p className="mt-1 text-xs text-gray-400">点右上角「发布」发第一条</p>}
          </div>
        ) : (
          visiblePosts.map((post) => (
            <article key={post.id} className="overflow-hidden rounded-2xl bg-white shadow-sm dark:bg-gray-800">
              <div className="flex items-center gap-2.5 p-3 pb-2">
                <FeedAvatar url={post.authorAvatarUrl} name={post.authorName} size={36} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                      {post.authorName}
                    </span>
                    <span className="rounded bg-rose-50 px-1 py-0.5 text-[10px] font-medium text-rose-500 dark:bg-rose-500/10">
                      官方
                    </span>
                    {post.pinned && (
                      <span className="flex items-center gap-0.5 rounded bg-amber-50 px-1 py-0.5 text-[10px] font-medium text-amber-600 dark:bg-amber-500/10 dark:text-amber-400">
                        <Pin className="h-2.5 w-2.5" />
                        置顶
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-gray-400">{formatTime(post.createdAt)}</p>
                </div>
                {isAdmin && (
                  <div className="flex items-center">
                    <button
                      onClick={() => handleTogglePin(post)}
                      className={`p-1.5 transition active:scale-95 ${
                        post.pinned ? 'text-amber-500' : 'text-gray-300 active:text-amber-500'
                      }`}
                      aria-label={post.pinned ? '取消置顶' : '置顶'}
                      title={post.pinned ? '取消置顶' : '置顶'}
                    >
                      <Pin className={`h-4 w-4 ${post.pinned ? 'fill-current' : ''}`} />
                    </button>
                    <button
                      onClick={() => handleDeletePost(post.id)}
                      className="p-1.5 text-gray-300 active:text-rose-500"
                      aria-label="删除"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>

              {post.content && (
                <p className="whitespace-pre-wrap px-3 pb-2 text-sm leading-6 text-gray-800 dark:text-gray-200">
                  {post.content}
                </p>
              )}

              {post.images.length > 0 && (
                <div
                  className={`grid gap-1 px-1 pb-2 ${
                    post.images.length === 1 ? 'grid-cols-1' : post.images.length === 2 ? 'grid-cols-2' : 'grid-cols-3'
                  }`}
                >
                  {post.images.map((src, i) => (
                    <img
                      key={`${post.id}-${i}`}
                      src={src}
                      alt={`图片${i + 1}`}
                      loading="lazy"
                      onClick={() => setPreviewImage(src)}
                      className={`w-full cursor-zoom-in rounded-xl object-cover ${
                        post.images.length === 1 ? 'max-h-[70vh]' : 'aspect-square'
                      }`}
                    />
                  ))}
                </div>
              )}

              <div className="flex items-center justify-end gap-4 border-t border-gray-50 px-3 py-2 dark:border-gray-700/50">
                <button
                  onClick={() => void toggleLike(post)}
                  className={`flex items-center gap-1 text-xs active:scale-95 ${
                    post.liked ? 'text-rose-500' : 'text-gray-500'
                  }`}
                >
                  <Heart className={`h-4 w-4 ${post.liked ? 'fill-current' : ''}`} />
                  {post.likes ? post.likes : '赞'}
                </button>
                <button
                  onClick={() => toggleComments(post.id)}
                  className="flex items-center gap-1 text-xs text-gray-500 active:text-rose-500"
                >
                  <MessageCircle className="h-4 w-4" />
                  评论 {post.commentCount > 0 ? post.commentCount : ''}
                </button>
              </div>

              {openComments === post.id && (
                <div className="border-t border-gray-50 bg-gray-50/60 px-3 py-2 dark:border-gray-700/50 dark:bg-gray-900/40">
                  {(comments[post.id] || []).length === 0 ? (
                    <p className="py-2 text-center text-xs text-gray-400">还没有评论</p>
                  ) : (
                    <ul className="space-y-3 py-1">
                      {(comments[post.id] || []).map((c) => (
                        <li key={c.id} className="flex gap-2">
                          <FeedAvatar url={c.userAvatarUrl} name={c.nickname} size={28} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-xs font-medium text-gray-700 dark:text-gray-300">
                                {c.nickname}
                              </span>
                              <span className="shrink-0 text-[10px] text-gray-400">
                                {formatTime(c.createdAt)}
                              </span>
                              {user && (
                                <button
                                  onClick={() => startReply(c)}
                                  className={`ml-auto shrink-0 text-[10px] active:text-rose-500 ${
                                    replyTarget?.commentId === c.id
                                      ? 'font-medium text-rose-500'
                                      : 'text-gray-400'
                                  }`}
                                >
                                  回复
                                </button>
                              )}
                            </div>
                            <p className="whitespace-pre-wrap break-words text-xs leading-5 text-gray-600 dark:text-gray-400">
                              {c.replyToNickname && (
                                <span className="text-rose-500">回复 @{c.replyToNickname}：</span>
                              )}
                              {c.content}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}

                  {user ? (
                    <>
                      {replyTarget && (
                        <div className="mb-1.5 flex items-center gap-1 text-[11px] text-gray-500">
                          <span>
                            正在回复 <span className="text-rose-500">@{replyTarget.nickname}</span>
                          </span>
                          <button
                            onClick={() => setReplyTarget(null)}
                            className="rounded-full p-0.5 text-gray-400 active:bg-gray-200"
                            aria-label="取消回复"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                      <div className="mt-1 flex items-center gap-2">
                        <input
                          ref={commentInputRef}
                          value={commentInput}
                          onChange={(e) => setCommentInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') void handleSendComment(post.id);
                          }}
                          placeholder={replyTarget ? `回复 @${replyTarget.nickname}` : '说点什么…'}
                          maxLength={500}
                          className="h-9 flex-1 rounded-full bg-white px-3 text-xs text-gray-800 outline-none dark:bg-gray-800 dark:text-gray-100"
                        />
                        <button
                          onClick={() => handleSendComment(post.id)}
                          disabled={commentSending || !commentInput.trim()}
                          className="flex h-9 w-9 items-center justify-center rounded-full bg-rose-500 text-white disabled:opacity-40"
                          aria-label="发送"
                        >
                          <Send className="h-4 w-4" />
                        </button>
                      </div>
                    </>
                  ) : (
                    <button
                      onClick={() => navigate('/login')}
                      className="mt-1 w-full py-2 text-xs text-rose-500"
                    >
                      登录后参与评论
                    </button>
                  )}
                </div>
              )}
            </article>
          ))
        )}
      </main>

      {previewImage && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/90"
          onClick={() => setPreviewImage(null)}
        >
          <img
            src={previewImage}
            alt="预览"
            className="max-h-[90vh] max-w-full object-contain"
            onClick={(e) => e.stopPropagation()}
          />
          <button
            type="button"
            aria-label="关闭预览"
            onClick={() => setPreviewImage(null)}
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-2xl leading-none text-white"
          >
            ×
          </button>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 px-6">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 dark:bg-gray-800">
            <h3 className="text-center text-base font-bold text-gray-900 dark:text-gray-100">
              删除这条动态？
            </h3>
            <p className="mt-2 text-center text-xs leading-6 text-gray-500 dark:text-gray-400">
              评论也会一起删除，且无法恢复。
            </p>
            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="h-11 flex-1 rounded-full bg-gray-100 text-sm font-medium text-gray-600 active:scale-[0.98] dark:bg-gray-700 dark:text-gray-200"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => void confirmDeletePost()}
                className="h-11 flex-1 rounded-full bg-red-500 text-sm font-medium text-white active:scale-[0.98]"
              >
                删除
              </button>
            </div>
          </div>
        </div>
      )}

      {composerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40"
          style={{ paddingBottom: kbHeight }}
          onClick={() => setComposerOpen(false)}
        >
          <div
            className="w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-4 dark:bg-gray-800"
            style={{
              maxHeight: kbHeight > 0 ? `calc(100dvh - ${kbHeight}px - 16px)` : '90dvh',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-gray-900 dark:text-gray-100">发布社区内容</h2>
              <button onClick={() => setComposerOpen(false)} className="p-1 text-gray-400" aria-label="关闭">
                <X className="h-5 w-5" />
              </button>
            </div>

            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="新角色预告、宣传文案、更新说明…"
              rows={5}
              maxLength={5000}
              className="w-full resize-none rounded-xl bg-gray-50 p-3 text-sm text-gray-900 outline-none dark:bg-gray-900 dark:text-gray-100"
            />

            <div className="mt-3 flex items-center gap-2">
              <span className="text-[11px] text-gray-400">分类</span>
              {FEED_CATEGORIES.filter((c) => c.key !== 'all').map((c) => (
                <button
                  key={c.key}
                  onClick={() => setCategory(c.key)}
                  className={`rounded-full px-3 py-1 text-xs ${
                    category === c.key
                      ? 'bg-rose-500 text-white'
                      : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={handlePickImages}
            />

            <div className="mt-2 flex flex-wrap gap-2">
              {images.map((src, i) => (
                <div key={i} className="relative h-20 w-20 overflow-hidden rounded-lg">
                  <img src={src} alt="" className="h-full w-full object-cover" />
                  <button
                    onClick={() => setImages((prev) => prev.filter((_, idx) => idx !== i))}
                    className="absolute right-0.5 top-0.5 rounded-full bg-black/50 p-0.5 text-white"
                    aria-label="移除"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
              {images.length < 9 && (
                <button
                  onClick={() => fileRef.current?.click()}
                  disabled={uploading}
                  className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-gray-300 text-gray-400 disabled:opacity-50"
                >
                  <ImagePlus className="h-5 w-5" />
                  <span className="text-[10px]">{uploading ? '上传中' : '加图片'}</span>
                </button>
              )}
            </div>

            <button
              onClick={handlePublish}
              disabled={publishing}
              className="mt-4 w-full rounded-full bg-rose-500 py-3 text-sm font-semibold text-white active:scale-[0.99] disabled:opacity-60"
            >
              {publishing ? '发布中…' : '发布'}
            </button>
          </div>
        </div>
      )}

      {inboxOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40"
          onClick={() => setInboxOpen(false)}
        >
          <div
            className="max-h-[75vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-4 dark:bg-gray-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">消息</h3>
              <button onClick={() => setInboxOpen(false)} className="p-1 text-gray-400" aria-label="关闭">
                <X className="h-5 w-5" />
              </button>
            </div>
            {inbox.likes.length === 0 && inbox.comments.length === 0 ? (
              <p className="py-10 text-center text-xs text-gray-400">还没有新消息</p>
            ) : (
              <div className="space-y-4 pb-2">
                {inbox.comments.length > 0 && (
                  <div>
                    <p className="mb-2 text-[11px] font-semibold text-gray-500">
                      评论与回复（{inbox.comments.length}）
                    </p>
                    <ul className="space-y-2.5">
                      {inbox.comments.map((c) => (
                        <li key={c.id} className="rounded-xl bg-gray-50 p-2.5 dark:bg-gray-900/60">
                          <div className="flex items-center gap-1.5 text-[11px] text-gray-400">
                            <span className="font-medium text-gray-700 dark:text-gray-200">{c.nickname}</span>
                            <span>{formatTime(c.createdAt)}</span>
                          </div>
                          <p className="mt-1 break-words text-xs leading-5 text-gray-700 dark:text-gray-300">
                            {c.replyToNickname ? (
                              <span className="text-rose-500">回复 @{c.replyToNickname}：</span>
                            ) : null}
                            {c.content}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {inbox.likes.length > 0 && (
                  <div>
                    <p className="mb-2 text-[11px] font-semibold text-gray-500">点赞（{inbox.likes.length}）</p>
                    <ul className="space-y-2">
                      {inbox.likes.map((l, i) => (
                        <li
                          key={`${l.postId}-${i}`}
                          className="flex items-center gap-1.5 rounded-xl bg-gray-50 px-2.5 py-2 text-xs text-gray-700 dark:bg-gray-900/60 dark:text-gray-300"
                        >
                          <Heart className="h-3.5 w-3.5 shrink-0 text-rose-500" />
                          <span className="font-medium">{l.nickname}</span>
                          <span className="text-gray-400">赞了你的动态 · {formatTime(l.createdAt)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default CommunityPage;
