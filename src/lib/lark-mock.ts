// Lark apaas client-toolkit 本地 mock —— 替换飞书依赖
// 只实现项目里实际用到的函数

/** 简单 logger 替代 */
export const logger = {
  info: (...args: unknown[]) => console.log('[info]', ...args),
  warn: (...args: unknown[]) => console.warn('[warn]', ...args),
  error: (...args: unknown[]) => console.error('[error]', ...args),
  debug: (...args: unknown[]) => console.log('[debug]', ...args),
};

/** 从 localStorage 读取 dataloom（原飞书多维表格） */
export function getDataloom(_table?: string) {
  return {
    list: async () => {
      try {
        const raw = localStorage.getItem('dataloom_' + (_table ?? 'default'));
        return raw ? JSON.parse(raw) : [];
      } catch {
        return [];
      }
    },
    upsert: async (id: string, record: Record<string, unknown>) => {
      try {
        const raw = localStorage.getItem('dataloom_' + (_table ?? 'default'));
        const list = raw ? JSON.parse(raw) : [];
        const idx = list.findIndex((r: Record<string, unknown>) => r.id === id);
        if (idx >= 0) list[idx] = { ...list[idx], ...record };
        else list.push({ id, ...record });
        localStorage.setItem('dataloom_' + (_table ?? 'default'), JSON.stringify(list));
      } catch { /* ignore */ }
    },
    delete: async (id: string) => {
      try {
        const raw = localStorage.getItem('dataloom_' + (_table ?? 'default'));
        const list = raw ? JSON.parse(raw) : [];
        const next = list.filter((r: Record<string, unknown>) => r.id !== id);
        localStorage.setItem('dataloom_' + (_table ?? 'default'), JSON.stringify(next));
      } catch { /* ignore */ }
    },
    storage: {
      from: (_bucketId: string) => ({
        uploadFile: async (file: File) => ({
          data: { publicUrl: URL.createObjectURL(file), download_url: URL.createObjectURL(file) },
          error: null,
        }),
      }),
    },
  };
}

/** 本地存储桶（mock） */
export function getDefaultBucketId(): string {
  return 'default-bucket';
}

/** 全局确认对话框（使用 window.confirm） */
export async function showConfirm(message: string): Promise<boolean> {
  return Promise.resolve(Boolean(window.confirm(message)));
}

/** 解析分享 URL —— 直接拼成当前域名 */
export function resolveAppUrl(path: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173';
  const cleanPath = path.startsWith('/') ? path : '/' + path;
  return `${origin}${cleanPath}`;
}

/** 本地文件存储（mock） */
export const storage = {
  async upload(file: File): Promise<string> {
    return URL.createObjectURL(file);
  },
};
