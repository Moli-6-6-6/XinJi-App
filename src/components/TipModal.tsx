import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import { toast } from 'sonner';

interface TipModalProps {
  open: boolean;
  characterId: string;
  characterName: string;
  coins: number;
  onClose: () => void;
}

type PayTab = 'money' | 'coin';
type QrChannel = 'wechat' | 'alipay';

const TipModal: React.FC<TipModalProps> = ({
  open,
  characterId,
  characterName,
  coins,
  onClose,
}) => {
  const navigate = useNavigate();
  const [payTab, setPayTab] = useState<PayTab>('money');
  const [moneyInput, setMoneyInput] = useState('');
  const [coinInput, setCoinInput] = useState('');
  const [showQr, setShowQr] = useState(false);
  const [qrChannel, setQrChannel] = useState<QrChannel>('wechat');
  const [wechatFailed, setWechatFailed] = useState(false);
  const [alipayFailed, setAlipayFailed] = useState(false);
  const [tipping, setTipping] = useState(false);
  const [cashRemark, setCashRemark] = useState('');
  const [cashSending, setCashSending] = useState(false);
  const [tipCount, setTipCount] = useState<number | null>(null);
  const [wxQr, setWxQr] = useState('');
  const [zfbQr, setZfbQr] = useState('');

  useEffect(() => {
    if (!open) return;
    fetch(`/api/characters/${encodeURIComponent(characterId)}/tip-count`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && Number.isFinite(Number(data.count))) setTipCount(Number(data.count));
      })
      .catch(() => {});
    fetch('/api/settings/public')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setWxQr(data.wxQr || '');
          setZfbQr(data.zfbQr || '');
        }
      })
      .catch(() => {});
  }, [open, characterId]);

  if (!open) return null;

  const displayName = characterName?.trim() || '该角色';
  const coinBalance = Number(coins);

  const goLogin = () => {
    navigate(`/login?redirect=${encodeURIComponent(`/chat/${characterId}`)}`);
  };

  const moneyAmount = Number(moneyInput);
  const moneyValid = moneyInput.trim() !== '' && Number.isFinite(moneyAmount) && moneyAmount >= 1;

  const coinAmount = Number(coinInput);
  const coinValid =
    coinInput.trim() !== '' && Number.isFinite(coinAmount) && coinAmount >= 1;
  const coinEnough = coinValid && Number.isFinite(coinBalance) && coinAmount <= coinBalance;

  const handleMoneySubmit = () => {
    try {
      if (!Number.isFinite(coinBalance)) {
        goLogin();
        return;
      }
      if (!moneyValid) return;
      setShowQr(true);
    } catch {
      goLogin();
    }
  };

  const handleCoinSubmit = async () => {
    try {
      if (!Number.isFinite(coinBalance)) {
        goLogin();
        return;
      }
      if (!coinValid || !coinEnough) return;
      if (tipping) return;
      setTipping(true);
      const res = await fetch('/api/tips', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          characterId,
          characterName: characterName || '',
          amount: Math.floor(coinAmount),
        }),
      });
      const data: any = await res.json().catch(() => ({}));
      if (res.status === 401) {
        goLogin();
        return;
      }
      if (!res.ok) {
        toast.error(data?.message || '赞赏失败，请稍后再试');
        return;
      }
      const next = Number(data?.coins);
      if (Number.isFinite(next)) {
        window.dispatchEvent(new CustomEvent('balance-changed', { detail: next }));
      }
      toast.success(`已赞赏 ${Math.floor(coinAmount)} 共鸣币`);
      setCoinInput('');
      onClose();
    } catch {
      toast.error('网络异常，请稍后再试');
    } finally {
      setTipping(false);
    }
  };

  const handleCashConfirm = async () => {
    try {
      if (!Number.isFinite(coinBalance)) {
        goLogin();
        return;
      }
      if (!moneyValid || cashSending) return;
      setCashSending(true);
      const res = await fetch('/api/tips/cash', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          characterId,
          characterName: characterName || '',
          amount: Math.round(moneyAmount * 100) / 100,
          remark: cashRemark.trim(),
        }),
      });
      const data: any = await res.json().catch(() => ({}));
      if (res.status === 401) {
        goLogin();
        return;
      }
      if (!res.ok) {
        toast.error(data?.message || '提交失败，请稍后再试');
        return;
      }
      toast.success('已记录你的赞赏，谢谢支持');
      setCashRemark('');
      onClose();
    } catch {
      toast.error('网络异常，请稍后再试');
    } finally {
      setCashSending(false);
    }
  };

  const qrFailed = qrChannel === 'wechat' ? wechatFailed : alipayFailed;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center px-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/80" onClick={onClose} />
      <div className="relative flex max-h-[82vh] w-full max-w-sm flex-col rounded-2xl bg-white p-5 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 text-gray-400 hover:text-gray-600 transition-colors"
          aria-label="关闭"
        >
          <X className="w-5 h-5" />
        </button>

        <h3 className="mb-4 pr-6 text-base font-bold text-gray-900">
          赞赏 · {displayName}
        </h3>

        <div className="mb-4 grid grid-cols-2 rounded-full bg-gray-100 p-1">
          <button
            type="button"
            onClick={() => setPayTab('money')}
            className={`h-8 rounded-full text-xs font-medium transition-colors ${
              payTab === 'money' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'
            }`}
          >
            用钱赞赏
          </button>
          <button
            type="button"
            onClick={() => setPayTab('coin')}
            className={`h-8 rounded-full text-xs font-medium transition-colors ${
              payTab === 'coin' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'
            }`}
          >
            用共鸣币赞赏
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {payTab === 'money' ? (
            <div>
              <input
                type="number"
                inputMode="decimal"
                min={1}
                value={moneyInput}
                onChange={(e) => {
                  setMoneyInput(e.target.value);
                  setShowQr(false);
                }}
                placeholder="自定义金额（最低 1 元）"
                className="h-11 w-full rounded-xl border border-gray-200 px-3 text-sm text-gray-900 outline-none focus:border-gray-400"
              />

              {moneyInput.trim() !== '' && !moneyValid && (
                <p className="mt-2 text-[11px] text-red-500">最低赞赏 1 元</p>
              )}

              <button
                type="button"
                onClick={handleMoneySubmit}
                disabled={!moneyValid}
                className="mt-4 h-11 w-full rounded-full text-sm font-medium text-white shadow-md transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100"
                style={{ backgroundColor: moneyValid ? '#111111' : '#cccccc' }}
              >
                去支付
              </button>

              {tipCount !== null && (
                <p className="mt-2 text-center text-[11px] text-gray-400">
                  已有 {tipCount} 人赞赏过
                </p>
              )}

              {showQr && moneyValid && (
                <div className="mt-4 rounded-xl border border-gray-100 bg-gray-50 p-3">
                  <div className="mb-3 grid grid-cols-2 rounded-full bg-white p-1">
                    <button
                      type="button"
                      onClick={() => setQrChannel('wechat')}
                      className={`h-7 rounded-full text-[11px] font-medium transition-colors ${
                        qrChannel === 'wechat' ? 'bg-gray-900 text-white' : 'text-gray-500'
                      }`}
                    >
                      微信
                    </button>
                    <button
                      type="button"
                      onClick={() => setQrChannel('alipay')}
                      className={`h-7 rounded-full text-[11px] font-medium transition-colors ${
                        qrChannel === 'alipay' ? 'bg-gray-900 text-white' : 'text-gray-500'
                      }`}
                    >
                      支付宝
                    </button>
                  </div>

                  <p className="mb-2 text-center text-[11px] text-gray-500">
                    请使用对应 App 扫码支付 ¥{moneyAmount}
                  </p>

                  {(qrChannel === 'wechat' ? (wxQr && !wechatFailed) : (zfbQr && !alipayFailed)) ? (
                    <img
                      src={qrChannel === 'wechat' ? wxQr : zfbQr}
                      alt={qrChannel === 'wechat' ? '微信收款码' : '支付宝收款码'}
                      className="mx-auto h-44 w-44 rounded-lg object-contain bg-white"
                      onError={() => {
                        if (qrChannel === 'wechat') setWechatFailed(true);
                        else setAlipayFailed(true);
                      }}
                    />
                  ) : (
                    <div className="flex h-44 w-full items-center justify-center rounded-lg bg-gray-200 text-xs text-gray-500">
                      收款码未配置
                    </div>
                  )}

                  <div className="mt-3">
                    <input
                      type="text"
                      value={cashRemark}
                      onChange={(e) => setCashRemark(e.target.value.slice(0, 20))}
                      placeholder="付款备注（选填，方便核对）"
                      className="h-10 w-full rounded-lg border border-gray-200 px-3 text-xs text-gray-900 outline-none focus:border-gray-400"
                    />
                    <button
                      type="button"
                      onClick={handleCashConfirm}
                      disabled={cashSending}
                      className="mt-2 h-10 w-full rounded-full bg-emerald-600 text-xs font-medium text-white disabled:opacity-60"
                    >
                      {cashSending ? '提交中…' : '我已完成付款'}
                    </button>
                    <p className="mt-1 text-center text-[10px] text-gray-400">
                      付款后点这里，我会收到通知并记录
                    </p>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div>
              <p className="mb-3 text-xs text-gray-500">当前余额 {Number.isFinite(coinBalance) ? coinBalance : 0} 币</p>

              <input
                type="text"
                inputMode="numeric"
                value={coinInput}
                onChange={(e) => setCoinInput(e.target.value.replace(/\D/g, ''))}
                placeholder="最低 1 币"
                className="h-11 w-full rounded-xl border border-gray-200 px-3 text-sm text-gray-900 outline-none focus:border-gray-400"
              />

              {coinInput.trim() !== '' && !coinValid && (
                <p className="mt-2 text-[11px] text-red-500">最低赞赏 1 币</p>
              )}
              {coinValid && !coinEnough && (
                <p className="mt-2 text-[11px] text-red-500">共鸣币不足</p>
              )}

              <button
                type="button"
                onClick={handleCoinSubmit}
                disabled={!coinValid || !coinEnough || tipping}
                className="mt-4 h-11 w-full rounded-full text-sm font-medium text-white shadow-md transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100"
                style={{ backgroundColor: coinValid && coinEnough ? '#111111' : '#cccccc' }}
              >
                {tipping ? '提交中…' : '赞赏'}
              </button>

              {tipCount !== null && (
                <p className="mt-2 text-center text-[11px] text-gray-400">
                  已有 {tipCount} 人赞赏过
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default TipModal;
