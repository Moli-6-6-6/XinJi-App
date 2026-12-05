import React, { useEffect, useRef, useState } from 'react';

interface NoticeModalProps {
  open: boolean;
  title?: string;
  content?: string;
  seconds?: number;
  onAgree: () => void;
}

/**
 * 必须读完的须知弹窗：倒计时结束前「同意」按钮不可点，也没有关闭入口。
 */
const NoticeModal: React.FC<NoticeModalProps> = ({
  open,
  title = '用户须知',
  content = '',
  seconds = 5,
  onAgree,
}) => {
  const [countdown, setCountdown] = useState(seconds);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!open) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    setCountdown(seconds);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          if (timerRef.current) {
            clearInterval(timerRef.current);
            timerRef.current = null;
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    const prevOverflow = document.body.style.overflow;
    try {
      document.body.style.overflow = 'hidden';
    } catch {
      /* ignore */
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      try {
        document.body.style.overflow = prevOverflow;
      } catch {
        /* ignore */
      }
    };
  }, [open, seconds]);

  if (!open) return null;

  const canAgree = countdown <= 0;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center px-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/80" />
      <div className="relative flex max-h-[82vh] w-full max-w-sm flex-col rounded-2xl bg-white p-5 shadow-2xl">
        <h3 className="mb-1 text-center text-base font-bold text-gray-900">{title}</h3>
        <p className="mb-3 text-center text-[11px] text-gray-400">请仔细阅读，阅读完成后自动收录到「官方通知」</p>

        <div className="flex-1 overflow-y-auto whitespace-pre-wrap px-1 text-[13px] leading-6 text-gray-700">
          {content}
        </div>

        <button
          type="button"
          onClick={onAgree}
          disabled={!canAgree}
          className="mt-4 h-11 w-full rounded-full text-sm font-medium text-white shadow-md transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100"
          style={{ backgroundColor: canAgree ? '#111111' : '#cccccc' }}
        >
          {canAgree ? '我已阅读并同意' : `请阅读 ${seconds} 秒（${countdown}s）`}
        </button>
      </div>
    </div>
  );
};

export default NoticeModal;
