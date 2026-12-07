import { useState } from 'react';
import { ArrowLeft, Check } from 'lucide-react';
import { toast } from 'sonner';

/** 转账消息在接口 content 里的文本格式：💰 转账 ¥100.00（备注） */
const TRANSFER_PATTERN = /^💰\s*转账\s*¥\s*([\d,.]+)(?:（([\s\S]*)）)?$/;

export interface TransferPayload {
  amount: number;
  note: string;
}

/** 从历史消息里解析出转账金额和备注；普通消息返回 null */
export function parseTransferContent(content: string): TransferPayload | null {
  const matched = TRANSFER_PATTERN.exec(String(content || '').trim());
  if (!matched) return null;
  const amount = Number(matched[1].replace(/,/g, ''));
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return { amount, note: String(matched[2] || '').trim() };
}

/** 生成与后端兼容的转账消息文本（历史消息也靠这个格式识别） */
export function buildTransferContent(amount: number, note = ''): string {
  const text = note.trim().slice(0, 50);
  return `💰 转账 ¥${amount.toFixed(2)}${text ? `（${text}）` : ''}`;
}

/** 金额千分位，保留两位小数 */
export function formatMoney(amount: number): string {
  const fixed = (Number.isFinite(amount) ? amount : 0).toFixed(2);
  const [integer, decimal] = fixed.split('.');
  return `${integer.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${decimal}`;
}

const pad2 = (value: number) => String(value).padStart(2, '0');

const formatDateTime = (iso: string): string => {
  const date = new Date(iso);
  if (!iso || Number.isNaN(date.getTime())) return '—';
  return [
    `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`,
    `${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`,
  ].join(' ');
};

/** 由消息 id 生成一个看起来像微信转账单号的字符串 */
const transferNoOf = (id: string): string => {
  const digits = String(id).replace(/\D/g, '');
  return `1000050001${digits.slice(-12).padStart(12, '0')}`;
};

export type TransferCardState = 'pending' | 'accepted' | 'received';

interface TransferBubbleProps {
  amount: number;
  /** pending=未收款（橙），accepted=对方已接收（浅橙，付款方视角），received=已收款（浅橙，收款方视角） */
  state?: TransferCardState;
  /** 气泡尾巴朝哪边：用户消息在右侧，角色消息在左侧 */
  side?: 'left' | 'right';
  onOpen?: () => void;
}

const TRANSFER_STATUS: Record<TransferCardState, string> = {
  pending: '你发起了一笔转账',
  accepted: '已被接收',
  received: '已收款',
};

/** 微信转账气泡里的白色描边图标：未收款是双向箭头，收款后变成对勾 */
function TransferGlyph({ settled }: { settled: boolean }) {
  return (
    <span
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[1.5px] border-white ${
        settled ? 'xj-transfer-pop' : ''
      }`}
    >
      {settled ? (
        <Check className="h-[22px] w-[22px] text-white" strokeWidth={2.4} />
      ) : (
        <svg
          viewBox="0 0 24 24"
          className="h-[22px] w-[22px] text-white"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M20 9H5" />
          <path d="M9 5 5 9l4 4" />
          <path d="M4 15h15" />
          <path d="M15 11l4 4-4 4" />
        </svg>
      )}
    </span>
  );
}

/**
 * 微信风格的转账气泡：
 * 未收款是微信标准橙 #FA9D3B；被接收/已收款后整块变成浅橙 #FCE1C3（白字）。
 * 两侧用同一个组件、同一个尺寸，尾巴按消息方向朝向头像。
 */
export function TransferBubble({
  amount,
  state = 'pending',
  side = 'right',
  onOpen,
}: TransferBubbleProps) {
  const settled = state !== 'pending';
  const ariaStatus =
    state === 'pending' ? '待对方确认收款' : state === 'accepted' ? '已被接收' : '已收款';
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`转账 ¥${formatMoney(amount)}，${ariaStatus}`}
      className={`xj-transfer-in xj-transfer-card w-[236px] max-w-[74vw] rounded-[8px] px-3 pb-2 pt-3 text-left transition-transform active:scale-[0.985] ${
        settled ? 'xj-transfer-card--accepted' : ''
      } ${side === 'left' ? 'xj-transfer-card--left' : ''}`}
    >
      <div className="flex items-center gap-2.5">
        <TransferGlyph key={state} settled={settled} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[21px] font-semibold leading-[26px] tracking-tight text-white">
            ¥{formatMoney(amount)}
          </span>
          <span className="mt-0.5 block truncate text-[11px] leading-4 text-white/90">
            {TRANSFER_STATUS[state]}
          </span>
        </span>
      </div>
      <span className="mt-2.5 flex border-t border-white/30 pt-1.5 text-[10px] leading-4 text-white/80">
        转账
      </span>
    </button>
  );
}

interface TransferComposerProps {
  name: string;
  avatar?: string;
  onClose: () => void;
  onSend: (amount: number, note: string) => void;
}

/** 转账输入页：全屏，尽量贴近微信「转账给 xxx」的流程 */
export function TransferComposer({ name, avatar, onClose, onSend }: TransferComposerProps) {
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [paying, setPaying] = useState(false);

  const value = Number(amount);
  const valid = Number.isFinite(value) && value > 0;

  const handleAmountChange = (raw: string) => {
    let next = raw.replace(/[^\d.]/g, '');
    const dot = next.indexOf('.');
    if (dot >= 0) {
      next = `${next.slice(0, dot + 1)}${next.slice(dot + 1).replace(/\./g, '').slice(0, 2)}`;
    }
    setAmount(next);
  };

  const submit = () => {
    if (paying) return;
    if (!valid) {
      toast.error('请输入转账金额');
      return;
    }
    if (value > 200000) {
      toast.error('单笔转账不能超过 ¥200,000.00');
      return;
    }
    // 留一点「处理中」的等待，转完再退回聊天，比点了立刻消失自然
    setPaying(true);
    window.setTimeout(() => onSend(Math.round(value * 100) / 100, note.trim()), 650);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#ededed]"
      role="dialog"
      aria-modal="true"
      aria-label="转账"
    >
      <header
        className="flex items-center gap-1 border-b border-black/5 bg-white px-3 pb-2"
        style={{ paddingTop: 'calc(var(--safe-top, 0px) + 10px)' }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="返回"
          className="p-1 text-gray-700"
          disabled={paying}
        >
          <ArrowLeft className="h-6 w-6" />
        </button>
        <h2 className="text-base font-semibold text-gray-900">转账</h2>
      </header>

      <div
        className="min-h-0 flex-1 overflow-y-auto px-4"
        style={{ paddingBottom: 'calc(var(--safe-bottom, 0px) + 16px)' }}
      >
        <div className="mt-4 rounded-2xl bg-white px-4 pb-3 pt-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gray-100">
              {avatar ? (
                <img src={avatar} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="text-sm text-gray-400">{name.slice(0, 1)}</span>
              )}
            </div>
            <div className="min-w-0">
              <p className="text-[11px] text-gray-400">转账给</p>
              <p className="truncate text-sm font-medium text-gray-900">{name}</p>
            </div>
          </div>

          <div className="mt-6 border-b border-gray-200 pb-2">
            <div className="flex items-end gap-2">
              <span className="pb-1.5 text-[24px] font-semibold leading-none text-gray-900">¥</span>
              <input
                autoFocus
                value={amount}
                onChange={(event) => handleAmountChange(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    submit();
                  }
                }}
                placeholder="0.00"
                inputMode="decimal"
                aria-label="转账金额"
                disabled={paying}
                className="min-w-0 flex-1 bg-transparent text-[34px] font-semibold leading-tight text-gray-900 caret-[#07c160] outline-none placeholder:text-gray-300"
              />
            </div>
          </div>

          <div className="flex items-center gap-3 pt-3">
            <span className="shrink-0 text-sm text-gray-900">转账说明</span>
            <input
              value={note}
              onChange={(event) => setNote(event.target.value.slice(0, 50))}
              placeholder="添加说明"
              aria-label="转账说明"
              disabled={paying}
              className="min-w-0 flex-1 text-right text-sm text-gray-900 outline-none placeholder:text-gray-300"
            />
            <span className="w-8 shrink-0 text-right text-[10px] text-gray-300">{note.length}/50</span>
          </div>
        </div>

        <button
          type="button"
          onClick={submit}
          disabled={paying}
          className="mt-4 h-12 w-full rounded-lg bg-[#07c160] text-[15px] font-medium text-white active:brightness-95 disabled:opacity-70"
        >
          {paying ? '转账中…' : valid ? `转账 ¥${formatMoney(value)}` : '转账'}
        </button>

        <p className="mt-3 px-1 text-center text-[11px] leading-5 text-gray-400">
          该转账不会用到你的真实财产
        </p>
      </div>
    </div>
  );
}

interface TransferDetailSheetProps {
  id: string;
  name: string;
  avatar?: string;
  amount: number;
  note?: string;
  received: boolean;
  createdAt: string;
  receivedAt?: string;
  onClose: () => void;
}

/** 转账详情：点气泡后弹出的底部卡片 */
export function TransferDetailSheet({
  id,
  name,
  avatar,
  amount,
  note,
  received,
  createdAt,
  receivedAt,
  onClose,
}: TransferDetailSheetProps) {
  return (
    <div
      className="xj-fade-in fixed inset-0 z-[60] flex items-end justify-center bg-black/45"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="转账详情"
    >
      <div
        className="xj-sheet-up max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-[20px] bg-white"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex justify-center pt-2.5">
          <span className="h-1 w-9 rounded-full bg-gray-200" />
        </div>

        <div
          className="px-5 pt-4"
          style={{ paddingBottom: 'calc(var(--safe-bottom, 0px) + 16px)' }}
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gray-100">
              {avatar ? (
                <img src={avatar} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="text-xs text-gray-400">{name.slice(0, 1)}</span>
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-gray-900">{name}</p>
              <p className="text-[11px] text-gray-400">微信转账</p>
            </div>
            <span
              className={`ml-auto shrink-0 rounded-full px-2 py-0.5 text-[10px] ${
                received ? 'bg-gray-100 text-gray-500' : 'bg-[#fff3e2] text-[#e8942c]'
              }`}
            >
              {received ? '已收款' : '待收款'}
            </span>
          </div>

          <div className="mt-5 text-center">
            <p className="text-[32px] font-semibold leading-none tracking-tight text-gray-900">
              ¥{formatMoney(amount)}
            </p>
            <p className="mt-2 text-xs text-gray-400">
              {received ? `${name}已收款，转账已完成` : '等待对方确认收款'}
            </p>
          </div>

          <div className="mt-5 rounded-xl bg-gray-50 px-4 py-1 text-[12px]">
            <div className="flex items-start justify-between gap-4 py-2.5">
              <span className="shrink-0 text-gray-400">转账说明</span>
              <span className="min-w-0 break-words text-right text-gray-700">{note || '无'}</span>
            </div>
            <div className="flex items-start justify-between gap-4 border-t border-gray-100 py-2.5">
              <span className="shrink-0 text-gray-400">转账时间</span>
              <span className="text-right text-gray-700">{formatDateTime(createdAt)}</span>
            </div>
            {received && receivedAt ? (
              <div className="flex items-start justify-between gap-4 border-t border-gray-100 py-2.5">
                <span className="shrink-0 text-gray-400">收款记录</span>
                <span className="text-right text-gray-700">
                  {name}已收款
                  <span className="mt-0.5 block text-[10px] text-gray-400">
                    {formatDateTime(receivedAt)}
                  </span>
                </span>
              </div>
            ) : null}
            <div className="flex items-start justify-between gap-4 border-t border-gray-100 py-2.5">
              <span className="shrink-0 text-gray-400">转账单号</span>
              <span className="break-all text-right font-mono text-[11px] leading-5 text-gray-500">
                {transferNoOf(id)}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="mt-4 h-11 w-full rounded-xl bg-[#07c160] text-sm font-medium text-white active:brightness-95"
          >
            完成
          </button>
          <p className="mt-3 text-center text-[10px] text-gray-300">微信转账</p>
        </div>
      </div>
    </div>
  );
}
