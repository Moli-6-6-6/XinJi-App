import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { Keyboard } from '@capacitor/keyboard';
import { X } from 'lucide-react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { logger } from '@client/src/lib/lark-mock';

import { communityApi, extractErrorMessage } from '@client/src/api/index';
import { useAuth } from '@client/src/contexts/AuthContext';
import type { PostComment } from '@shared/api.interface';
import { Image } from '@client/src/components/ui/image';

function formatRelativeTime(dateStr: string): string {
  const now = Date.now();
  const date = new Date(dateStr).getTime();
  const diff = Math.floor((now - date) / 1000);
  if (diff < 60) return '刚刚';
  if (diff < 3600) return `${Math.floor(diff / 60)}分钟前`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}小时前`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)}天前`;
  const d = new Date(dateStr);
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

function Avatar({ url, nickname, size = 36 }: { url?: string; nickname: string; size?: number }) {
  if (url) {
    return (
      <Image
        src={url}
        alt={nickname}
        className="rounded-full object-cover flex-shrink-0"
        style={{ width: size, height: size }}
      />
    );
  }
  const initial = nickname?.charAt(0) ?? '?';
  return (
    <div
      className="rounded-full bg-primary/10 text-primary flex items-center justify-center font-semibold flex-shrink-0"
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {initial}
    </div>
  );
}

interface CommentDrawerProps {
  postId: string;
  currentUserId?: string;
  onClose: () => void;
}

const CommentDrawer: React.FC<CommentDrawerProps> = ({ postId, currentUserId, onClose }) => {
  const [content, setContent] = useState('');
  const [visible, setVisible] = useState(false);
  const [kbHeight, setKbHeight] = useState(0);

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
          // 旧版 App 没有插件时忽略
        }
      })();
    }
    return () => {
      showHandle?.remove();
      hideHandle?.remove();
    };
  }, []);
  const [deleteCommentId, setDeleteCommentId] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const { user } = useAuth();

  useEffect(() => {
    const t = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(t);
  }, []);

  const handleClose = () => {
    setVisible(false);
    setTimeout(onClose, 250);
  };

  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
  } = useInfiniteQuery({
    queryKey: ['community', 'comments', postId],
    queryFn: async ({ pageParam }) => {
      const res = await communityApi.comments(postId, {
        page: pageParam as number,
        pageSize: 20,
      });
      return res;
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage) => {
      const { page, pageSize, total } = lastPage;
      if (page * pageSize >= total) return undefined;
      return page + 1;
    },
    retry: false,
  });

  const deleteCommentMutation = useMutation({
    mutationFn: (commentId: string) => communityApi.deleteComment(postId, commentId),
    retry: false,
    onMutate: async (commentId) => {
      await queryClient.cancelQueries({ queryKey: ['community', 'comments', postId] });
      const previous = queryClient.getQueryData(['community', 'comments', postId]);
      queryClient.setQueriesData(
        { queryKey: ['community', 'comments', postId] },
        (oldData: any) => {
          if (!oldData?.pages) return oldData;
          return {
            ...oldData,
            pages: oldData.pages.map((page: any) => ({
              ...page,
              items: page.items.filter((c: PostComment) => c.id !== commentId),
              total: page.total - 1,
            })),
          };
        },
      );
      // Update post comment count in list
      queryClient.setQueriesData(
        { queryKey: ['community', 'posts'] },
        (oldData: any) => {
          if (!oldData?.pages) return oldData;
          return {
            ...oldData,
            pages: oldData.pages.map((page: any) => ({
              ...page,
              items: page.items.map((p: any) =>
                p.id === postId ? { ...p, commentCount: Math.max(0, p.commentCount - 1) } : p,
              ),
            })),
          };
        },
      );
      return { previous };
    },
    onSuccess: () => {
      toast.success('删除成功');
      setDeleteCommentId(null);
    },
    onError: (err) => {
      logger.error('删除评论失败', err);
      toast.error(extractErrorMessage(err));
    },
  });

  const createMutation = useMutation({
    mutationFn: (text: string) => communityApi.createComment(postId, { content: text }),
    retry: false,
    onSuccess: (newComment) => {
      setContent('');
      queryClient.setQueriesData(
        { queryKey: ['community', 'comments', postId] },
        (oldData: any) => {
          if (!oldData?.pages?.length) {
            return {
              pages: [{ items: [newComment], total: 1, page: 1, pageSize: 20 }],
              pageParams: [1],
            };
          }
          const newPages = [...oldData.pages];
          const lastIdx = newPages.length - 1;
          const lastPage = { ...newPages[lastIdx] };
          lastPage.items = [...lastPage.items, newComment];
          lastPage.total = lastPage.total + 1;
          newPages[lastIdx] = lastPage;
          return { ...oldData, pages: newPages };
        },
      );
      // Update post comment count in list
      queryClient.setQueriesData(
        { queryKey: ['community', 'posts'] },
        (oldData: any) => {
          if (!oldData?.pages) return oldData;
          return {
            ...oldData,
            pages: oldData.pages.map((page: any) => ({
              ...page,
              items: page.items.map((p: any) =>
                p.id === postId ? { ...p, commentCount: p.commentCount + 1 } : p,
              ),
            })),
          };
        },
      );
      // Scroll to bottom
      setTimeout(() => {
        if (listRef.current) {
          listRef.current.scrollTop = listRef.current.scrollHeight;
        }
      }, 50);
    },
    onError: (err) => {
      logger.error('评论失败', err);
      toast.error(extractErrorMessage(err));
    },
  });

  const handleSend = () => {
    const text = content.trim();
    if (!text) return;
    if (!user) {
      handleClose();
      return;
    }
    createMutation.mutate(text);
  };

  const allComments = data?.pages.flatMap((p) => p.items) ?? [];
  const totalCount = data?.pages[0]?.total ?? 0;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-end"
      style={{ paddingBottom: kbHeight }}
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
    >
      {/* Backdrop */}
      <div
        className={`absolute inset-0 bg-black/40 transition-opacity duration-200 ${
          visible ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Drawer */}
      <div
        className={`relative bg-card rounded-t-3xl flex flex-col transition-transform duration-300 ease-out ${
          visible ? 'translate-y-0' : 'translate-y-full'
        }`}
        style={{ height: kbHeight > 0 ? `calc(100dvh - ${kbHeight}px - 8px)` : '70vh' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Handle bar */}
        <div className="flex-shrink-0 flex justify-center pt-2.5 pb-1.5">
          <div className="w-10 h-1 rounded-full bg-muted-foreground/20" />
        </div>

        {/* Header */}
        <div className="flex-shrink-0 flex items-center justify-between px-4 py-2 border-b border-border">
          <h3 className="text-sm font-medium text-foreground">
            {totalCount > 0 ? `${totalCount} 条评论` : '暂无评论'}
          </h3>
          <button
            onClick={handleClose}
            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-muted active:bg-muted/80"
            aria-label="关闭评论"
          >
            <X className="w-5 h-5 text-muted-foreground" strokeWidth={2} />
          </button>
        </div>

        {/* Comment list */}
        <div
          ref={listRef}
          className="flex-1 overflow-y-auto px-4 py-3"
          onScroll={(e) => {
            const target = e.currentTarget;
            if (
              target.scrollTop < 50 &&
              hasNextPage &&
              !isFetchingNextPage
            ) {
              fetchNextPage();
            }
          }}
        >
          {isLoading ? (
            <div className="space-y-4 py-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="flex gap-3">
                  <div className="w-9 h-9 rounded-full bg-muted animate-pulse flex-shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 w-20 bg-muted rounded animate-pulse" />
                    <div className="h-3.5 w-full bg-muted rounded animate-pulse" />
                  </div>
                </div>
              ))}
            </div>
          ) : allComments.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16">
              <p className="text-muted-foreground text-sm">暂无评论，来说点什么吧</p>
            </div>
          ) : (
            <div className="space-y-4 py-1">
              {isFetchingNextPage && (
                <div className="flex justify-center py-2">
                  <div className="w-5 h-5 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
                </div>
              )}
              {allComments.map((comment) => (
                <CommentItem
                  key={comment.id}
                  comment={comment}
                  currentUserId={currentUserId ?? user?.id}
                  onDelete={(id) => setDeleteCommentId(id)}
                />
              ))}
            </div>
          )}
        </div>

        {/* Input */}
        <div className="flex-shrink-0 px-4 py-3 border-t border-border bg-card pb-[calc(env(safe-area-inset-bottom,0)+12px)]">
          <div className="flex items-center gap-2">
            <div className="flex-1 bg-muted rounded-2xl px-3.5 py-2.5">
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder="说点什么..."
                rows={1}
                className="flex-1 w-full bg-transparent outline-none text-sm resize-none placeholder:text-muted-foreground max-h-24"
                style={{ minHeight: '20px' }}
              />
            </div>
            <button
              type="button"
              onClick={handleSend}
              className="shrink-0 bg-[#111111] text-white px-4 py-2 rounded-lg"
            >
              发送
            </button>
          </div>
        </div>

      {/* Delete comment confirm dialog */}
      {deleteCommentId && (
        <div
          className="absolute inset-0 flex items-center justify-center px-6 z-20"
          onClick={() => !deleteCommentMutation.isPending && setDeleteCommentId(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-comment-title"
        >
          <div className="absolute inset-0 bg-black/40" />
          <div
            className="relative bg-card rounded-2xl w-full max-w-sm p-5 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="delete-comment-title" className="text-base font-semibold text-foreground mb-2 text-center">
              删除评论
            </h3>
            <p className="text-sm text-muted-foreground text-center mb-5">
              确定删除这条评论吗？
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setDeleteCommentId(null)}
                disabled={deleteCommentMutation.isPending}
                className="flex-1 h-10 rounded-full bg-muted text-foreground text-sm font-medium hover:bg-muted/80 disabled:opacity-50"
              >
                取消
              </button>
              <button
                onClick={() => deleteCommentMutation.mutate(deleteCommentId)}
                disabled={deleteCommentMutation.isPending}
                className="flex-1 h-10 rounded-full bg-destructive text-destructive-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50"
              >
                {deleteCommentMutation.isPending ? '删除中...' : '确认删除'}
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
};

interface CommentItemProps {
  comment: PostComment;
  currentUserId?: string;
  onDelete: (commentId: string) => void;
}

const CommentItem: React.FC<CommentItemProps> = ({ comment, currentUserId, onDelete }) => {
  const navigate = useNavigate();
  const isMine = currentUserId ? comment.userId === currentUserId : false;

  const handleUserClick = () => {
    navigate(`/user/${comment.userId}`);
  };

  return (
    <div className="flex gap-3">
      <button type="button" onClick={handleUserClick} className="flex-shrink-0 active:opacity-70 transition-opacity">
        <Avatar url={comment.userAvatarUrl} nickname={comment.userNickname} />
      </button>
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline justify-between gap-2 mb-1">
          <button
            type="button"
            onClick={handleUserClick}
            className="text-sm font-medium text-foreground truncate text-left hover:text-primary transition-colors"
          >
            {comment.userNickname}
          </button>
          <div className="flex items-center gap-2 flex-shrink-0">
            {isMine && (
              <button
                onClick={() => onDelete(comment.id)}
                className="text-xs text-muted-foreground hover:text-destructive transition-colors"
                aria-label="删除评论"
              >
                删除
              </button>
            )}
            <span className="text-xs text-muted-foreground flex-shrink-0">
              {formatRelativeTime(comment.createdAt)}
            </span>
          </div>
        </div>
        <p className="text-sm text-foreground/90 leading-relaxed break-words whitespace-pre-wrap">
          {comment.content}
        </p>
      </div>
    </div>
  );
};

export default CommentDrawer;
