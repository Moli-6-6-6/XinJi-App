import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '@client/src/contexts/AuthContext';

interface CoinLog {
  id: string;
  delta: number;
  balanceAfter: number;
  kind: 'chat' | 'recharge' | 'adjust' | string;
  note: string;
  createdAt: string;
}

const KIND_STYLE: Record<string, { label: string; className: string }> = {
  recharge: { label: '充值', className: 'bg-emerald-100 text-emerald-700' },
  chat: { label: '消费', className: 'bg-rose-100 text-rose-600' },
  gift: { label: '赠送', className: 'bg-amber-100 text-amber-700' },
  checkin: { label: '签到', className: 'bg-emerald-100 text-emerald-700' },
  lottery: { label: '抽奖', className: 'bg-rose-100 text-rose-600' },
  ad: { label: '广告', className: 'bg-sky-100 text-sky-700' },
  adjust: { label: '调整', className: 'bg-sky-100 text-sky-700' },
};

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

const ExpenseRecordPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [logs, setLogs] = useState<CoinLog[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/coins/logs?limit=200', { credentials: 'same-origin' });
      if (!res.ok) return;
      const data = await res.json();
      setLogs(Array.isArray(data.items) ? data.items : []);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="h-full overflow-y-auto bg-white dark:bg-gray-900">
      <header className="sticky top-0 z-20 flex h-12 items-center justify-between border-b border-gray-100 bg-white px-3 dark:border-gray-800 dark:bg-gray-900">
        <button
          onClick={() => navigate(-1)}
          aria-label="返回"
          className="flex h-9 w-9 items-center justify-center rounded-full text-gray-800 active:bg-gray-100 dark:text-gray-100"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-base font-semibold text-gray-900 dark:text-gray-100">收支明细</h1>
        <div className="h-9 w-9" />
      </header>

      <div className="px-4 pt-3">
        <div className="flex items-center justify-between rounded-2xl bg-gray-50 px-4 py-3 dark:bg-gray-800">
          <span className="text-xs text-gray-500 dark:text-gray-400">当前余额</span>
          <span className="text-lg font-bold text-amber-500">{Number(user?.coins || 0).toLocaleString()}</span>
        </div>
      </div>

      <div className="px-4 pt-3 pb-10">
        {loading ? (
          <p className="py-16 text-center text-sm text-gray-400">加载中…</p>
        ) : logs.length === 0 ? (
          <p className="py-16 text-center text-sm text-gray-400">还没有收支记录</p>
        ) : (
          <ul>
            {logs.map((log, idx) => {
              const style = KIND_STYLE[log.kind] || { label: '其他', className: 'bg-gray-100 text-gray-500' };
              return (
                <li key={log.id}>
                  <div className="flex items-start justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${style.className}`}>
                          {style.label}
                        </span>
                        <span className="truncate text-sm text-gray-800 dark:text-gray-100">
                          {log.note || style.label}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-gray-400">{formatDateTime(log.createdAt)}</p>
                      <p className="text-[11px] text-gray-400">余额 {log.balanceAfter.toLocaleString()}</p>
                    </div>
                    <span
                      className={`shrink-0 text-sm font-semibold ${
                        log.delta >= 0 ? 'text-emerald-500' : 'text-rose-500'
                      }`}
                    >
                      {log.delta >= 0 ? '+' : ''}
                      {log.delta.toLocaleString()}
                    </span>
                  </div>
                  {idx < logs.length - 1 && <div className="h-px bg-gray-50 dark:bg-white/5" />}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};

export default ExpenseRecordPage;
