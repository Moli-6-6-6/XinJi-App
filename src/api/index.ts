import type {
  Character,
  CharacterListResponse,
  CharacterStatus,
  UserInfo,
  UserStatus,
  Feedback,
  FeedbackStatus,
  FeedbackPayload,
  Announcement,
  AdminAction,
  Post,
  PostComment,
  CharacterCategory,
  InvitationStats,
  CreateCharacterRequest,
} from '@shared/api.interface';

// =============== Mock 数据源 ===============
const MOCK_CHARACTERS: Character[] = [
  {
    id: '1',
    name: '苏沐雪',
    title: '清冷师尊',
    summary: '冰山之下，藏着只为你融化的温柔',
    personality: '外冷内热，对弟子有极强的保护欲',
    appearance: '白衣胜雪，清冷出尘',
    background: '青云门掌门之女，修为高深',
    opening: '又在看什么？过来。',
    tags: ['仙侠', '师尊', '清冷'],
    views: 12800, likes: 3200, followersCount: 890,
    gradientFrom: 'hsl(220, 60%, 55%)',
    gradientTo: 'hsl(260, 50%, 25%)',
    isOfficial: true,
    status: 'active', visibility: 'public', authorId: '8840123', authorName: '官方',
  },
  {
    id: '2', name: '林墨', title: '病娇同桌',
    summary: '你是我一个人的，别想逃',
    personality: '表面温驯，实则占有欲极强',
    appearance: '清秀的男生，笑起来很甜',
    background: '从小和你一起长大的青梅竹马',
    opening: '今天……你又和别人说话了呢。',
    tags: ['现代', '病娇', '校园'],
    views: 9600, likes: 2100, followersCount: 540,
    gradientFrom: 'hsl(0, 0%, 50%)', gradientTo: 'hsl(0, 0%, 25%)',
    status: 'active', visibility: 'public', authorId: '8840123', authorName: '官方',
  },
  {
    id: '3', name: '夜阑', title: '血族亲王',
    summary: '永生的孤寂，只为等待你的降临',
    tags: ['奇幻', '血族', '暗黑'],
    views: 15200, likes: 4100, followersCount: 1200,
    gradientFrom: 'hsl(280, 50%, 40%)', gradientTo: 'hsl(320, 60%, 20%)',
    isOfficial: true, status: 'active', visibility: 'public', authorId: '8840123', authorName: '官方',
  },
  {
    id: '4', name: '楚明月', title: '江湖侠女',
    summary: '一剑霜寒十四州，愿为你洗手作羹汤',
    tags: ['武侠', '侠女', '古风'],
    views: 7800, likes: 1800, followersCount: 420,
    gradientFrom: 'hsl(160, 50%, 45%)', gradientTo: 'hsl(200, 60%, 20%)',
    status: 'active', visibility: 'public', authorId: '8840123', authorName: '官方',
  },
  {
    id: '5', name: '星野', title: 'AI 助理',
    summary: '你的一切，我都在学习和守护',
    tags: ['科幻', 'AI', '未来'],
    views: 11200, likes: 2800, followersCount: 760,
    gradientFrom: 'hsl(200, 70%, 55%)', gradientTo: 'hsl(240, 60%, 25%)',
    status: 'active', visibility: 'public', authorId: '8840123', authorName: '官方',
  },
  {
    id: '6', name: '白栀', title: '温柔护士',
    summary: '你的伤痛，我来治愈',
    tags: ['现代', '治愈', '温柔'],
    views: 8900, likes: 2300, followersCount: 610,
    gradientFrom: 'hsl(0, 0%, 70%)', gradientTo: 'hsl(0, 0%, 40%)',
    status: 'active', visibility: 'public', authorId: '8840123', authorName: '官方',
  },
];

const delay = <T>(data: T, ms = 200): Promise<T> =>
  new Promise((resolve) => setTimeout(() => resolve(data), ms));

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, val: T): void {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* ignore */ }
}

// =============== 通用请求 ===============
async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.message || `请求失败（${res.status}）`);
  }
  return data as T;
}

// =============== Character API（走服务端 D1）===============
export const characterApi = {
  async list(params: {
    page: number;
    pageSize: number;
    scope?: 'public' | 'mine' | 'all';
    keyword?: string;
    tags?: string[];
  }): Promise<CharacterListResponse> {
    const query = new URLSearchParams({ scope: params.scope || 'public' });
    if (params.keyword?.trim()) query.set('keyword', params.keyword.trim());
    if (params.tags?.length) query.set('tags', params.tags.join(','));
    const data = await apiFetch<{ items: Character[]; total: number }>(
      `/api/characters?${query.toString()}`,
    );
    return {
      items: data.items || [],
      total: data.total || 0,
      page: params.page || 1,
      pageSize: params.pageSize || 20,
    };
  },
  async detail(id: string): Promise<Character> {
    const data = await apiFetch<{ character: Character }>(
      `/api/characters/${encodeURIComponent(id)}`,
    );
    return data.character;
  },
  async follow(_id: string): Promise<{ followed: boolean; followersCount: number }> {
    return delay({ followed: true, followersCount: 1 });
  },
  async create(req: CreateCharacterRequest): Promise<Character> {
    const data = await apiFetch<{ character: Character }>('/api/characters', {
      method: 'POST',
      body: JSON.stringify(req),
    });
    return data.character;
  },
  async update(id: string, patch: Partial<Character>): Promise<Character> {
    const data = await apiFetch<{ character: Character }>(
      `/api/characters/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(patch) },
    );
    return data.character;
  },
  async remove(id: string): Promise<{ ok: true }> {
    await apiFetch(`/api/characters/${encodeURIComponent(id)}`, { method: 'DELETE' });
    return { ok: true };
  },
  async delete(id: string): Promise<{ ok: true }> {
    return characterApi.remove(id);
  },
  // 一次性把本地旧角色导入服务端（管理员）
  async importLocal(items: unknown[]): Promise<{ imported: number }> {
    return apiFetch('/api/characters/import', {
      method: 'POST',
      body: JSON.stringify({ items }),
    });
  },
  getAllLocal(): Character[] {
    return [];
  },
};

// =============== Feedback API ===============
export const feedbackApi = {
  async submit(payload: FeedbackPayload): Promise<{ success: true; feedback: Feedback }> {
    return apiFetch('/api/feedback', { method: 'POST', body: JSON.stringify(payload) });
  },
  async myList(_params?: unknown): Promise<{ items: Feedback[]; total: number }> {
    const data = await apiFetch<{ items: Feedback[] }>('/api/feedback/my');
    return { items: data.items, total: data.items.length };
  },
};

// =============== 模型配置 API（走服务端 D1）===============
export interface ModelProviderItem {
  id: string;
  name: string;
  mode: 'basic' | 'super' | 'phone';
  baseUrl: string;
  hasKey: boolean;
  apiKeyMasked: string;
  model: string;
  temperature: number | null;
  maxTokens: number | null;
  isActive: boolean;
}

export const modelProviderApi = {
  async list(): Promise<ModelProviderItem[]> {
    const data = await apiFetch<{ items: ModelProviderItem[] }>('/api/admin/model-providers');
    return data.items || [];
  },
  async create(payload: {
    name: string;
    mode: 'basic' | 'super' | 'phone';
    baseUrl: string;
    apiKey: string;
    model: string;
    temperature?: number | null;
    maxTokens?: number | null;
  }): Promise<{ ok: true; id: string }> {
    return apiFetch('/api/admin/model-providers', { method: 'POST', body: JSON.stringify(payload) });
  },
  async update(id: string, payload: {
    name?: string;
    baseUrl?: string;
    apiKey?: string;
    model?: string;
    temperature?: number | null;
    maxTokens?: number | null;
  }): Promise<{ ok: true }> {
    return apiFetch(`/api/admin/model-providers/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(payload) });
  },
  async remove(id: string): Promise<{ ok: true }> {
    return apiFetch(`/api/admin/model-providers/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  async activate(id: string): Promise<{ ok: true }> {
    return apiFetch(`/api/admin/model-providers/${encodeURIComponent(id)}/activate`, { method: 'POST' });
  },
  async test(id: string): Promise<{ ok: boolean; status: number; snippet: string }> {
    return apiFetch(`/api/admin/model-providers/${encodeURIComponent(id)}/test`, { method: 'POST' });
  },
  async importLegacy(items: Array<{ name: string; mode: string; baseUrl: string; apiKey: string; model: string }>): Promise<{ imported: number }> {
    return apiFetch('/api/admin/model-providers/import', { method: 'POST', body: JSON.stringify({ items }) });
  },
};

// =============== Admin API ===============
export const adminApi = {
  async users(_params: { page: number; pageSize: number; keyword?: string; status?: UserStatus }): Promise<{ items: UserInfo[]; total: number }> {
    const users: UserInfo[] = Array.from({ length: 8 }).map((_, i) => ({
      id: 'u_' + (i + 1),
      shortId: String(1000 + i),
      nickname: ['樱花飘落', '夜影', '清风徐来', '星辰', '小鱼', '糯米', '雪落', '沐阳'][i],
      avatarUrl: undefined,
      coins: [120, 0, 50, 0, 200, 80, 0, 30][i],
      status: (['active', 'active', 'muted', 'active', 'active', 'banned', 'active', 'active'][i]) as UserStatus,
      createdAt: new Date(Date.now() - i * 86400000).toISOString(),
    }));
    return delay({ items: users, total: users.length });
  },
  async characters(_params: { page: number; pageSize: number; keyword?: string }): Promise<{ items: Character[]; total: number }> {
    return delay({ items: MOCK_CHARACTERS, total: MOCK_CHARACTERS.length });
  },
  async feedbacks(params: { page: number; pageSize: number; status?: FeedbackStatus }): Promise<{ items: Feedback[]; total: number }> {
    const query = new URLSearchParams({ page: String(params.page), pageSize: String(params.pageSize) });
    if (params.status) query.set('status', params.status);
    return apiFetch(`/api/admin/feedbacks?${query.toString()}`);
  },
  async announcements(_params: { page: number; pageSize: number }): Promise<{ items: Announcement[]; total: number }> {
    return delay({ items: [], total: 0 });
  },
  async settings(): Promise<Array<{ id: string; settingKey: string; settingType: string; description: string }>> {
    return delay([]);
  },

  async updateUserStatus(_userId: string, _status: UserStatus): Promise<{ success: true }> { return delay({ success: true }); },
  async updateUserCoins(_userId: string, _amount: number): Promise<{ success: true }> { return delay({ success: true }); },
  async batchGrantCoins(_ids: string[], _amount: number): Promise<{ updated: number }> { return delay({ updated: _ids.length }); },
  async batchUpdateStatus(_ids: string[], _status: UserStatus): Promise<{ updated: number }> { return delay({ updated: _ids.length }); },

  async updateCharacterStatus(_id: string, _status: CharacterStatus): Promise<{ success: true }> { return delay({ success: true }); },
  async deleteCharacter(_id: string): Promise<{ success: true }> { return delay({ success: true }); },
  async batchActivateCharacters(_ids: string[]): Promise<{ updated: number }> { return delay({ updated: _ids.length }); },
  async batchDeactivateCharacters(_ids: string[]): Promise<{ updated: number }> { return delay({ updated: _ids.length }); },
  async batchDeleteCharacters(_ids: string[]): Promise<{ updated: number }> { return delay({ updated: _ids.length }); },

  async replyFeedback(id: string, status: FeedbackStatus, reply: string): Promise<{ success: true }> {
    return apiFetch(`/api/admin/feedbacks/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify({ status, reply }),
    });
  },
  async createAnnouncement(payload: { title: string; content: string }): Promise<Announcement> {
    return delay({ id: String(Date.now()), title: payload.title, content: payload.content, createdAt: new Date().toISOString() });
  },
  async deleteAnnouncement(_id: string): Promise<{ success: true }> { return delay({ success: true }); },

  async audit(): Promise<AdminAction[]> { return delay([]); },

  // CreatePage 需要
  async createCharacter(req: CreateCharacterRequest): Promise<Character> {
    return characterApi.create(req);
  },
  async updateCharacter(id: string, req: CreateCharacterRequest): Promise<Character> {
    return characterApi.update(id, req as unknown as Partial<Character>);
  },
};

// =============== Community API ===============
export const communityApi = {
  async list(_params: { page: number; pageSize: number }): Promise<{ items: Post[]; total: number }> {
    return delay({ items: [], total: 0 });
  },
  async postsByUser(_userId: string, _params: { page: number; pageSize: number }): Promise<{ items: Post[]; total: number }> {
    return delay({ items: [], total: 0 });
  },
  async create(_content: string): Promise<Post> {
    return delay({
      id: String(Date.now()), userId: '0', userNickname: '我', content: _content,
      likeCount: 0, commentCount: 0, createdAt: new Date().toISOString(),
    });
  },
  async comments(postIdOrParams: string | { postId: string; page: number; pageSize: number }, maybePage?: { page: number; pageSize: number }): Promise<{ items: PostComment[]; total: number; page: number; pageSize: number }> {
    const params = typeof postIdOrParams === 'string'
      ? { postId: postIdOrParams, ...maybePage! }
      : postIdOrParams;
    return delay({ items: [], total: 0, page: params.page ?? 1, pageSize: params.pageSize });
  },
  async createComment(_postId: string, contentOrObj: string | { content: string }): Promise<PostComment> {
    const content = typeof contentOrObj === 'string' ? contentOrObj : contentOrObj.content;
    return delay({
      id: String(Date.now()), postId: _postId, userId: '0', userNickname: '我', content, createdAt: new Date().toISOString(),
    });
  },
  async like(_postId: string): Promise<{ liked: boolean }> { return delay({ liked: true }); },
  async delete(_postId: string): Promise<{ success: true }> { return delay({ success: true }); },
  async deleteComment(idOrCommentId: string, _maybe?: unknown): Promise<{ success: true }> {
    return delay({ success: true });
  },
};

// =============== Category API ===============
const CATEGORY_KEY = 'char_categories';
const DEFAULT_CATEGORIES: CharacterCategory[] = [
  { id: 'c1', name: '仙侠', sortOrder: 0 },
  { id: 'c2', name: '现代', sortOrder: 1 },
  { id: 'c3', name: '奇幻', sortOrder: 2 },
];

function readCategories(): CharacterCategory[] {
  const list = readStorage<CharacterCategory[]>(CATEGORY_KEY, DEFAULT_CATEGORIES);
  return list.length ? list : DEFAULT_CATEGORIES;
}
function writeCategories(list: CharacterCategory[]): void { writeStorage(CATEGORY_KEY, list); }

export const categoryApi = {
  async list(): Promise<{ items: CharacterCategory[]; total: number }> {
    const items = readCategories();
    return delay({ items, total: items.length });
  },
  async create(name: string): Promise<CharacterCategory> {
    const list = readCategories();
    const cat: CharacterCategory = { id: 'c_' + Date.now(), name, sortOrder: list.length };
    list.push(cat);
    writeCategories(list);
    return delay(cat);
  },
  async update(id: string, name: string): Promise<CharacterCategory> {
    const list = readCategories();
    const idx = list.findIndex((c) => c.id === id);
    if (idx >= 0) list[idx] = { ...list[idx], name };
    writeCategories(list);
    return delay(list[idx] ?? { id, name, sortOrder: 0 });
  },
  async remove(id: string): Promise<{ success: true }> {
    writeCategories(readCategories().filter((c) => c.id !== id));
    return delay({ success: true });
  },
  async setCharacterCategory(_charId: string, categoryId: string | null): Promise<{ success: true; categoryId: string | null }> {
    return delay({ success: true, categoryId });
  },
};

// =============== User API ===============
export const userApi = {
  async me(): Promise<UserInfo | null> { return delay(null); },
  async updateMe(_patch: Partial<UserInfo>): Promise<UserInfo | null> { return delay(null); },
  async updateProfile(_patch: Partial<UserInfo>): Promise<UserInfo | null> { return delay(null); },
  async getMyCharacters(): Promise<{ items: Character[]; total: number }> {
    const res = await characterApi.list({ page: 1, pageSize: 100, scope: 'mine' });
    return { items: res.items, total: res.total };
  },
};

// =============== Announcement API (old) ===============
export const announcementApi = {
  async list(_params?: unknown): Promise<{ items: Announcement[]; total: number }> {
    return delay({ items: [], total: 0 });
  },
};

// =============== Invitation API ===============
export const invitationApi = {
  async stats(): Promise<InvitationStats> {
    return delay({
      totalCodes: 0,
      usedCodes: 0,
      totalInvited: 0,
      inviteCount: 0,
      totalCoins: 0,
    });
  },
  async myCode(): Promise<{ inviteCode: string }> {
    return delay({ inviteCode: '' });
  },
};

// =============== Helpers ===============
export function extractErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === 'string') return err;
  return '请求失败，请稍后重试';
}
