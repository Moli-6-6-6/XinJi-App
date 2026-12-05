import { useEffect, useState } from 'react';
import { useAuth } from '@client/src/contexts/AuthContext';
import NoticeModal from '@client/src/components/NoticeModal';

interface PendingNotice {
  id: string;
  title: string;
  content: string;
}

/**
 * 登录/注册后检查「用户须知」有没有读过：
 * 没读过就弹出来，必须等 5 秒才能点同意；同意后写进官方通知（已读）。
 */
export default function UserNoticeGate() {
  const { user } = useAuth();
  const [notice, setNotice] = useState<PendingNotice | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!user?.id) {
      setNotice(null);
      setOpen(false);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/notifications/pending-notice', {
          credentials: 'same-origin',
        });
        if (!res.ok) return;
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (data?.notice?.id) {
          setNotice(data.notice as PendingNotice);
          setOpen(true);
        }
      } catch {
        /* 网络异常时不打扰用户 */
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const handleAgree = async () => {
    const current = notice;
    setOpen(false);
    setNotice(null);
    if (!current) return;
    try {
      await fetch('/api/notifications/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ ids: [current.id] }),
      });
    } catch {
      /* ignore */
    }
    window.dispatchEvent(new CustomEvent('xj-notifications-changed'));
  };

  return (
    <NoticeModal
      open={open && !!notice}
      title={notice?.title || '用户须知'}
      content={notice?.content || ''}
      seconds={5}
      onAgree={handleAgree}
    />
  );
}
