export interface StoredAccount {
  id: string;
  shortId: string;
  nickname: string;
  password: string;
  role: 'user' | 'admin';
  coins: number;
  createdAt: string;
}

const ACCOUNTS_KEY = 'mock_users';
const LEGACY_USER_KEY = 'mock_user';
const ADMIN_SHORT_ID = '8840123';
const ADMIN_NICKNAME = '心迹共鸣';

export function readAccounts(): StoredAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as StoredAccount[]) : [];
  } catch {
    return [];
  }
}

function saveAccounts(list: StoredAccount[]): void {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

function readLegacyAccount(): { nickname?: string; password?: string } | null {
  try {
    const raw = localStorage.getItem(LEGACY_USER_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object'
      ? (parsed as { nickname?: string; password?: string })
      : null;
  } catch {
    return null;
  }
}

function buildAccount(nickname: string, password: string, existing: StoredAccount[]): StoredAccount {
  const usedShortIds = new Set(existing.map((item) => item.shortId));
  usedShortIds.add(ADMIN_SHORT_ID);
  const usedIds = new Set(existing.map((item) => item.id));

  let shortId = '';
  do {
    shortId = String(Math.floor(100000 + Math.random() * 900000));
  } while (usedShortIds.has(shortId));

  let id = '';
  do {
    id = `u_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  } while (usedIds.has(id));

  return {
    id,
    shortId,
    nickname,
    password,
    role: 'user',
    coins: 0,
    createdAt: new Date().toISOString(),
  };
}

export function accountExists(nickname: string): boolean {
  const name = nickname.trim();
  if (!name) return false;
  if (name === ADMIN_NICKNAME) return true;
  if (readAccounts().some((item) => item.nickname === name)) return true;
  const legacy = readLegacyAccount();
  return !!legacy && legacy.nickname === name;
}

export function registerAccount(nickname: string, password: string): StoredAccount | null {
  const name = nickname.trim();
  if (!name || accountExists(name)) return null;
  const list = readAccounts();
  const account = buildAccount(name, password, list);
  saveAccounts([...list, account]);
  return account;
}

export function findAccount(nickname: string, password: string): StoredAccount | null {
  const name = nickname.trim();
  const list = readAccounts();
  const hit = list.find((item) => item.nickname === name && item.password === password);
  if (hit) return hit;

  // 兼容旧版本只存在 mock_user 里的账号（比如之前注册的“一只妤”）
  const legacy = readLegacyAccount();
  if (legacy && legacy.nickname === name && legacy.password === password) {
    const account = buildAccount(name, password, list);
    saveAccounts([...list, account]);
    return account;
  }
  return null;
}
