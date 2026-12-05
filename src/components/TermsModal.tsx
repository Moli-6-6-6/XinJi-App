import React, { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

const TERMS_TITLE = '《心迹共鸣》用户须知与免责声明';
const TERMS_TEXT = `这款产品是面向成年人的一款成人向陪伴产品，用户必须年满十八岁才能使用，禁止未成年人访问使用，请不要随意在网络上发布传播平台内容，平台内容偏成人向。

内容都是 Ai 生成，大家要注意不要过度依赖沉迷，养成健康良好的三观，分清现实和虚拟世界，大家要友好相处不要吵架带节奏，不能发布一些负面言论，有什么矛盾可以私信管理员沟通，如果不开心也可以找管理员倾诉。

世界很美好，不要因为一点小事让自己烦恼，你所有的心事都会在这里得到共鸣。

用户们自行上传的图片立绘必须有版权，禁止盗用别人图片，否则后果自负，因为版权产生的纠纷与平台无关。

平台不是为爱发电的免费平台，在运行的过程中也需要维护，充值消费用于平台维护运营。`;

interface TermsModalProps {
  open: boolean;
  onAgree: () => void;
  onDisagree: () => void;
}

const TermsModal: React.FC<TermsModalProps> = ({ open, onAgree, onDisagree }) => {
  const [countdown, setCountdown] = useState(10);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!open) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    setCountdown(10);

    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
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

    try {
      document.body.style.overflow = 'hidden';
    } catch {
      // noop
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      try {
        document.body.style.overflow = '';
      } catch {
        // noop
      }
    };
  }, [open]);

  if (!open) return null;

  const canAgree = countdown <= 0;

  const handleDisagree = () => {
    try {
      toast('必须同意用户须知才能使用');
    } catch {
      // noop
    }
    onDisagree();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/70" />
      <div
        className="relative w-[88%] max-w-[360px] bg-card rounded-2xl p-5 shadow-2xl flex flex-col max-h-[80vh]"
        style={{ borderRadius: '16px' }}
      >
        <h3 className="font-display text-lg font-bold text-primary text-center mb-3">
          {TERMS_TITLE}
        </h3>
        <div
          className="flex-1 overflow-y-auto text-sm text-foreground leading-relaxed space-y-3 px-1 whitespace-pre-wrap"
          style={{ maxHeight: '50vh' }}
        >
          {TERMS_TEXT}
        </div>
        <div className="flex gap-3 mt-5">
          <button
            type="button"
            onClick={handleDisagree}
            className="flex-1 h-11 rounded-full text-sm font-medium bg-muted text-muted-foreground hover:bg-muted/80 active:scale-[0.98] transition-all"
          >
            拒绝并退出
          </button>
          <button
            type="button"
            onClick={onAgree}
            disabled={!canAgree}
            className="flex-1 h-11 rounded-full text-sm font-medium text-white btn-primary-gradient shadow-md active:scale-[0.98] transition-all disabled:opacity-60 disabled:cursor-not-allowed disabled:active:scale-100"
          >
            {canAgree ? '我已阅读并同意' : `请仔细阅读 (剩余 ${countdown} 秒)`}
          </button>
        </div>
      </div>
    </div>
  );
};

export { TERMS_TITLE, TERMS_TEXT };
export default TermsModal;
