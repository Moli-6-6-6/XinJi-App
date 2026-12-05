import { useCallback, useMemo, useState } from 'react';

interface UnreadCounts {
  recharge: number;
  feedback: number;
  users: number;
  characters: number;
}

interface UseAdminUnreadReturn {
  data: UnreadCounts;
  increment: (key: keyof UnreadCounts) => void;
  clear: (key: keyof UnreadCounts) => void;
  set: (patch: Partial<UnreadCounts>) => void;
  triggerVibrate: () => void;
}

const STORAGE_KEY = 'admin_unread';

function load(): UnreadCounts {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { recharge: 0, feedback: 0, users: 0, characters: 0 };
    return JSON.parse(raw) as UnreadCounts;
  } catch {
    return { recharge: 0, feedback: 0, users: 0, characters: 0 };
  }
}

function save(data: UnreadCounts): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}

export function useAdminUnread(): UseAdminUnreadReturn {
  const [data, setData] = useState<UnreadCounts>(load);

  const persist = (next: UnreadCounts) => {
    setData(next);
    save(next);
  };

  const increment = useCallback((key: keyof UnreadCounts) => {
    setData((prev) => {
      const next = { ...prev, [key]: prev[key] + 1 };
      save(next);
      return next;
    });
  }, []);

  const clear = useCallback((key: keyof UnreadCounts) => {
    setData((prev) => {
      const next = { ...prev, [key]: 0 };
      save(next);
      return next;
    });
  }, []);

  const set = useCallback((patch: Partial<UnreadCounts>) => {
    setData((prev) => {
      const next = { ...prev, ...patch };
      save(next);
      return next;
    });
  }, []);

  const triggerVibrate = useCallback(() => {
    try {
      navigator.vibrate?.(10);
    } catch {
      // ignore
    }
  }, []);

  return useMemo(
    () => ({ data, increment, clear, set, triggerVibrate }),
    [data, increment, clear, set, triggerVibrate],
  );
}
