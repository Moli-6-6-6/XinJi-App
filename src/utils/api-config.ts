/**
 * 本地 API 配置存储
 * 普通模式（basic）与超级模式（super）各自维护一套配置和「当前使用中」的配置
 */

export type ApiMode = 'basic' | 'super' | 'phone';

export interface ApiConfig {
  id: string;
  name: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  temperature: string;
  maxTokens: string;
  /** 所属模式：basic=普通模式，super=超级模式 */
  mode: ApiMode;
}

const STORAGE_KEY = 'api_configs';
const LEGACY_CURRENT_KEY = 'active_api_id';

const MODE_KEY: Record<ApiMode, string> = {
  basic: 'active_api_id_basic',
  super: 'active_api_id_super',
  phone: 'active_api_id_phone',
};

function normalizeMode(value: unknown): ApiMode {
  if (value === 'super') return 'super';
  if (value === 'phone') return 'phone';
  return 'basic';
}

function readAll(): ApiConfig[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as ApiConfig[]).map((c) => ({
      ...c,
      mode: normalizeMode((c as { mode?: unknown } | null)?.mode),
    }));
  } catch {
    return [];
  }
}

export function loadApiConfigs(): ApiConfig[] {
  return readAll();
}

export function loadApiConfigsByMode(mode: ApiMode): ApiConfig[] {
  return readAll().filter((c) => c.mode === mode);
}

/**
 * 清理历史版本遗留在 localStorage 里的 API 配置（含明文 apiKey）。
 * 这些配置已迁移到服务端 model_providers 表，本地不应再保留任何密钥。
 */
export function clearLegacyApiConfigs(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(LEGACY_CURRENT_KEY);
    (Object.keys(MODE_KEY) as ApiMode[]).forEach((m) => localStorage.removeItem(MODE_KEY[m]));
  } catch {
    // ignore
  }
}

export function getCurrentApiId(mode: ApiMode = 'basic'): string | null {
  try {
    const scoped = localStorage.getItem(MODE_KEY[mode]);
    if (scoped) return scoped;
    // 兼容旧版本：以前只有一个全局 active_api_id，归给普通模式
    if (mode === 'basic') return localStorage.getItem(LEGACY_CURRENT_KEY);
    return null;
  } catch {
    return null;
  }
}

export function setCurrentApiId(id: string | null, mode: ApiMode = 'basic'): void {
  try {
    if (id) localStorage.setItem(MODE_KEY[mode], id);
    else localStorage.removeItem(MODE_KEY[mode]);
  } catch {
    // ignore
  }
}

export function getCurrentApiConfig(mode: ApiMode = 'basic'): ApiConfig | null {
  const list = loadApiConfigsByMode(mode);
  if (list.length === 0) return null;
  const id = getCurrentApiId(mode);
  return list.find((c) => c.id === id) || list[0];
}
