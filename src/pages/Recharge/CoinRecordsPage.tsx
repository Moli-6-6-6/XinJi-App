import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Coins } from 'lucide-react';
import {
  readConsumptionRecords,
  useBalance,
  type ConsumptionRecord,
} from '@client/src/hooks/use-recharge';

const CoinRecordsPage: React.FC = () => {
  const navigate = useNavigate();
  const [records, setRecords] = useState<ConsumptionRecord[]>([]);
  const balance = useBalance();

  const loadRecords = () => {
    setRecords(readConsumptionRecords());
  };

  useEffect(() => {
    loadRecords();
  }, [balance]);

  const formatTime = (iso: string): string => {
    const d = new Date(iso);
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const h = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${d.getFullYear()}-${m}-${day} ${h}:${min}`;
  };

  return (
    <div className="w-full h-full bg-background flex flex-col overflow-hidden">
      {/* Top bar */}
      <header className="flex items-center justify-between px-4 h-12 flex-shrink-0 bg-background">
        <button
          onClick={() => navigate(-1)}
          className="w-9 h-9 flex items-center justify-center text-muted-foreground"
          aria-label="返回"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="font-display text-[18px] text-primary font-bold">消耗记录</h1>
        <div className="w-9" />
      </header>

      <div className="flex-1 overflow-y-auto pb-8">
        {records.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="w-16 h-16 rounded-full bg-pink-light flex items-center justify-center mb-4">
              <Coins className="w-7 h-7 text-gold" />
            </div>
            <p className="text-muted-foreground text-sm">暂无消耗记录</p>
          </div>
        ) : (
          <div className="px-4 pt-2 space-y-1">
            {records.map((record: ConsumptionRecord) => (
              <div
                key={record.id}
                className="flex items-center justify-between py-3 border-b border-border/50 last:border-b-0"
              >
                <div className="flex-1 min-w-0">
                  <div className="text-sm text-foreground font-medium">
                    {record.roleName}
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    {formatTime(record.time)}
                  </div>
                </div>
                <div className="text-right flex-shrink-0 ml-3">
                  <div className="text-base font-bold tnum text-primary">
                    {record.amount}
                  </div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">
                    余额: {record.balanceAfter}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default CoinRecordsPage;
