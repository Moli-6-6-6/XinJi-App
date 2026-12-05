import React from 'react';

interface AgreementModalProps {
  open: boolean;
  onAgree: () => void;
  onDisagree: () => void;
}

const AgreementModal: React.FC<AgreementModalProps> = ({ open, onAgree, onDisagree }) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center fade-in">
      <div className="absolute inset-0 bg-black/60" />
      <div
        className="relative w-[85%] max-w-[320px] bg-card rounded-2xl p-5 shadow-xl"
        style={{ borderRadius: '16px' }}
      >
        <h3 className="font-display text-lg font-bold text-primary text-center mb-4">
          用户协议与内容规范
        </h3>
        <div className="text-sm text-foreground leading-relaxed space-y-3 px-2">
          <p className="text-center font-medium">欢迎使用心迹共鸣。</p>
          <p>1. 本应用提供健康的 AI 角色情感陪伴服务，所有内容仅供娱乐。</p>
          <p>2. 请勿生成、传播任何违法、暴力、色情、涉未成年人不当内容。</p>
          <p>3. 请勿将本应用用于商业用途或恶意攻击。</p>
          <p>4. 我们会对所有公开内容进行安全审核，违规账号将被封禁。</p>
          <p>5. 请理性使用，不要过度依赖 AI 陪伴。</p>
          <p>6. 用户通过本应用上传的自定义立绘、图片、头像等内容，需确保已取得合法版权或授权。因用户上传内容引发的版权纠纷、侵权责任，由用户本人承担，与平台无关。</p>
          <p>7. 与角色的所有对话均为 AI 自动生成，内容仅供娱乐陪伴，不代表真实人物观点，请勿过度当真或据此做出现实决策。</p>
        </div>
        <div className="flex gap-3 mt-6">
          <button
            type="button"
            onClick={onDisagree}
            className="flex-1 h-11 rounded-full text-sm font-medium bg-muted text-muted-foreground hover:bg-muted/80 active:scale-[0.98] transition-all"
          >
            不同意并退出
          </button>
          <button
            type="button"
            onClick={onAgree}
            className="flex-1 h-11 rounded-full text-sm font-medium text-white btn-primary-gradient shadow-md active:scale-[0.98] transition-all"
          >
            同意并继续
          </button>
        </div>
      </div>
    </div>
  );
};

export default AgreementModal;
