import { useCallback, useState } from 'react';
import type { RechargeRecord, RechargeStatus, ConsumptionRecord } from '@shared/api.interface';

const ORDERS_KEY = 'recharge_orders';
const BALANCE_KEY = 'user_balance';
const CONSUMPTION_KEY = 'consumption_records';
const USER_KEYS = ['user_info', 'auth_user'];
const DEFAULT_COINS = 8734;

export function readUserCoins(): number {
  for (const key of USER_KEYS) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      const n = Number(parsed?.coins);
      if (Number.isFinite(n) && n >= 0) return n;
    } catch { /* ignore */ }
  }
  return DEFAULT_COINS;
}

function writeUserCoins(next: number): void {
  USER_KEYS.forEach((key) => {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return;
      const parsed = JSON.parse(raw) ?? {};
      parsed.coins = next;
      localStorage.setItem(key, JSON.stringify(parsed));
    } catch { /* ignore */ }
  });
  try {
    window.dispatchEvent(new CustomEvent('balance-changed', { detail: next }));
  } catch { /* ignore */ }
}

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function write<T>(key: string, val: T): void {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* ignore */ }
}

export function readBalance(): number {
  return readUserCoins();
}

export function deductThinkingFee(_charName?: string, cost = 2): boolean {
  const bal = readBalance();
  if (bal < cost) return false;
  const next = bal - cost;
  write(BALANCE_KEY, next);
  writeUserCoins(next);
  const list = read<ConsumptionRecord[]>(CONSUMPTION_KEY, []);
  list.unshift({
    id: String(Date.now()),
    type: cost >= 6 ? 'thinking' : 'chat',
    amount: cost,
    characterName: _charName,
    balanceAfter: next,
    createdAt: new Date().toISOString(),
  });
  write(CONSUMPTION_KEY, list.slice(0, 50));
  return true;
}

export function readConsumptionRecords(): ConsumptionRecord[] {
  return read<ConsumptionRecord[]>(CONSUMPTION_KEY, []);
}

export function useBalance(_initial?: number): { balance: number; setBalance: (n: number) => void } {
  const [balance, setBalanceState] = useState<number>(() => readBalance());
  const setBalance = useCallback((n: number) => {
    write(BALANCE_KEY, n);
    writeUserCoins(n);
    setBalanceState(n);
  }, []);
  return { balance, setBalance };
}

export function useRechargeStore(_userId?: string) {
  const [orders, setOrders] = useState<RechargeRecord[]>(() =>
    read<RechargeRecord[]>(ORDERS_KEY, []),
  );
  const [balance, setBalanceState] = useState<number>(() => readBalance());
  const [loading, setLoading] = useState(false);

  const persistOrders = (list: RechargeRecord[]) => {
    write(ORDERS_KEY, list);
    setOrders(list);
  };

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setOrders(read<RechargeRecord[]>(ORDERS_KEY, []));
    setBalanceState(readBalance());
    setLoading(false);
  }, []);

  const loadMyOrders = useCallback(async () => {
    setOrders(read<RechargeRecord[]>(ORDERS_KEY, []));
  }, []);

  const createOrder = useCallback((payload: {
    amount?: number;
    coins?: number;
    userNickname?: string;
    userAccount?: string;
    tierName?: string;
    baseCoins?: number;
    bonusCoins?: number;
    paymentMethod?: string;
    totalCoins?: number;
  } = {}) => {
    const order: RechargeRecord = {
      id: 'r_' + Date.now(),
      amount: payload.amount ?? 0,
      coins: payload.coins ?? ((payload.baseCoins ?? 0) + (payload.bonusCoins ?? 0)),
      userNickname: payload.userNickname,
      userAccount: payload.userAccount,
      tierName: payload.tierName,
      paymentMethod: payload.paymentMethod,
      totalCoins: payload.totalCoins ?? ((payload.baseCoins ?? 0) + (payload.bonusCoins ?? 0)),
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    persistOrders([order, ...orders]);
    return order;
  }, [orders]);

  const confirmOrder = useCallback((id: string) => {
    const next = orders.map((o) =>
      o.id === id ? { ...o, status: 'confirmed' as RechargeStatus } : o,
    );
    persistOrders(next);
    const target = next.find((o) => o.id === id);
    if (target) {
      const newBalance = readBalance() + target.coins;
      write(BALANCE_KEY, newBalance);
      writeUserCoins(newBalance);
      setBalanceState(newBalance);
    }
  }, [orders]);

  const rejectOrder = useCallback((id: string) => {
    persistOrders(orders.map((o) =>
      o.id === id ? { ...o, status: 'rejected' as RechargeStatus } : o,
    ));
  }, [orders]);

  return {
    orders,
    myOrders: orders, // alias
    balance,
    loading,
    loadRecords,
    loadMyOrders,
    createOrder,
    confirmOrder,
    rejectOrder,
  };
}

export type { ConsumptionRecord };
