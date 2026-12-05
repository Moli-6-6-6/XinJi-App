/**
 * 本地收藏、点赞、评论统计（localStorage）
 */

export interface LocalComment {
  id: string;
  characterId: string;
  userId: string;
  userNickname: string;
  userAvatarUrl?: string;
  content: string;
  createdAt: string;
}

interface StatsEntry {
  likes: number;
  shares: number;
  comments: number;
  isLiked: boolean;
}

const STATS_KEY = 'char_stats';
const COMMENTS_KEY = 'char_comments';

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore
  }
}

export function getCharacterStats(characterId: string): StatsEntry {
  const all = readJson<Record<string, StatsEntry>>(STATS_KEY, {});
  return (
    all[characterId] ?? {
      likes: 0,
      shares: 0,
      comments: 0,
      isLiked: false,
    }
  );
}

export function updateCharacterStats(
  characterId: string,
  patch: Partial<StatsEntry>,
): StatsEntry {
  const all = readJson<Record<string, StatsEntry>>(STATS_KEY, {});
  const prev = all[characterId] ?? {
    likes: 0,
    shares: 0,
    comments: 0,
    isLiked: false,
  };
  const next: StatsEntry = { ...prev, ...patch };
  all[characterId] = next;
  writeJson(STATS_KEY, all);
  return next;
}

export function getLocalComments(characterId: string): LocalComment[] {
  const all = readJson<Record<string, LocalComment[]>>(COMMENTS_KEY, {});
  return all[characterId] ?? [];
}

export function addLocalComment(
  characterId: string,
  comment: LocalComment,
): LocalComment[] {
  const all = readJson<Record<string, LocalComment[]>>(COMMENTS_KEY, {});
  const list = all[characterId] ?? [];
  list.unshift(comment);
  all[characterId] = list;
  writeJson(COMMENTS_KEY, all);
  return list;
}

/** 读取本机全部角色评论（用于一次性迁移上服务器） */
export function getAllLocalComments(): Record<string, LocalComment[]> {
  return readJson<Record<string, LocalComment[]>>(COMMENTS_KEY, {});
}

/** 迁移成功后清空本机评论缓存 */
export function clearLocalComments(): void {
  try {
    localStorage.removeItem(COMMENTS_KEY);
  } catch {
    // ignore
  }
}
