// =============== Character ===============
export interface Character {
  id: string;
  name: string;
  shortId?: string;
  title?: string;
  summary: string;
  tags: string[];
  cardTags?: string;
  workTags?: string;
  gender?: string;
  views: number;
  likes: number;
  followersCount: number;
  portraitUrl?: string;
  gradientFrom?: string;
  gradientTo?: string;
  isOfficial?: boolean;
  // 扩展字段（Chat/CharacterPage/Create/Admin 等页面用到）
  personality?: string;
  appearance?: string;
  background?: string;
  opening?: string;
  showPersonality?: boolean;
  showAppearance?: boolean;
  showBackground?: boolean;
  authorId?: string;
  authorName?: string;
  worksCount?: number;
  status?: CharacterStatus;
  visibility?: Visibility;
  categoryId?: string | null;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: unknown; // 兜底
}

export type CharacterStatus = 'active' | 'inactive' | 'pending' | 'banned' | 'offline';
export const CHARACTER_STATUS_LABELS: Record<CharacterStatus, string> = {
  active: '上架中',
  inactive: '已下架',
  pending: '待审核',
  banned: '已封禁',
  offline: '离线',
};

export type Visibility = 'public' | 'private' | 'unlisted' | 'draft';

export interface CharacterListResponse {
  items: Character[];
  total: number;
  page: number;
  pageSize: number;
}

// =============== Chat / Conversation ===============
export interface ChatMessage {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  /** 本轮真正发给模型的用户文本（含篇幅指令）；只用于重放请求前缀，不用于展示。 */
  apiContent?: string;
  createdAt: string;
}

export interface CharacterComment {
  id: string;
  characterId: string;
  userId: string;
  userNickname: string;
  userAvatarUrl?: string;
  content: string;
  createdAt: string;
  replyToId?: string;
  replyToNickname?: string;
}

export interface Conversation {
  id: string;
  characterId: string;
  userId: string;
  title?: string;
  lastMessage?: string;
  updatedAt: string;
}

// =============== User ===============
export interface UserInfo {
  id: string;
  shortId?: string;
  nickname: string;
  avatarUrl?: string;
  signature?: string;
  gender?: string;
  birthday?: string;
  coins: number;
  status: UserStatus;
  createdAt: string;
  lastSeenAt?: number;
  remark?: string;
}

export type UserStatus = 'active' | 'muted' | 'banned';
export const USER_STATUS_LABELS: Record<UserStatus, string> = {
  active: '正常',
  muted: '禁言',
  banned: '封禁',
};

export interface UserPublicProfile {
  id: string;
  shortId: string;
  nickname: string;
  avatarUrl?: string;
  signature?: string;
  role?: 'user' | 'admin';
  followersCount: number;
  followingCount: number;
  totalLikes: number;
  charactersCount: number;
  isFollowing: boolean;
  createdAt: string;
}

// =============== Recharge ===============
export interface RechargeRecord {
  id: string;
  userId?: string;
  userNickname?: string;
  userAccount?: string;
  tierName?: string;
  paymentMethod?: string;
  totalCoins?: number;
  amount: number;
  coins: number;
  status: RechargeStatus;
  createdAt: string;
  note?: string;
  [key: string]: unknown;
}

export type RechargeStatus = 'pending' | 'success' | 'failed' | 'confirmed' | 'rejected' | 'revoked';
export const RECHARGE_STATUS_LABELS: Record<RechargeStatus, string> = {
  pending: '处理中',
  success: '成功',
  failed: '失败',
  confirmed: '已确认',
  rejected: '已拒绝',
  revoked: '已撤销',
};

export interface ConsumptionRecord {
  id: string;
  type: 'thinking' | 'chat' | 'other';
  amount: number;
  characterName?: string;
  roleName?: string;
  time?: string;
  balanceAfter?: number;
  createdAt: string;
}

// =============== Feedback ===============
export type FeedbackType = 'bug' | 'feature' | 'other' | 'suggestion';
export const FEEDBACK_TYPES: FeedbackType[] = ['bug', 'feature', 'other', 'suggestion'];
export const FEEDBACK_TYPE_LABELS: Record<FeedbackType, string> = {
  bug: 'Bug 反馈',
  feature: '功能建议',
  other: '其他',
  suggestion: '建议',
};

export type FeedbackStatus = 'pending' | 'replied' | 'closed';
export const FEEDBACK_STATUS_LABELS: Record<FeedbackStatus, string> = {
  pending: '待处理',
  replied: '已回复',
  closed: '已关闭',
};

export interface Feedback {
  id: string;
  userId?: string;
  userNickname?: string;
  userAccount?: string;
  type?: FeedbackType;
  feedbackType?: FeedbackType;
  content: string;
  contact?: string;
  status: FeedbackStatus;
  reply?: string;
  repliedBy?: string;
  createdAt: string;
  repliedAt?: string;
  [key: string]: unknown;
}

export interface FeedbackPayload {
  content: string;
  contact?: string;
  feedbackType?: FeedbackType;
}

// =============== Announcement ===============
export interface Announcement {
  id: string;
  title: string;
  content: string;
  createdAt: string;
}

// =============== Admin ===============
export interface AdminAction {
  id: string;
  adminId: string;
  adminName: string;
  actionType: string;
  targetType: string;
  targetId: string;
  detail?: string;
  createdAt: string;
}

// =============== Community / Post ===============
export interface Post {
  id: string;
  userId: string;
  userNickname: string;
  userAvatarUrl?: string;
  content: string;
  images?: string[];
  likeCount: number;
  commentCount: number;
  createdAt: string;
}

export interface PostComment {
  id: string;
  postId: string;
  userId: string;
  userNickname: string;
  userAvatarUrl?: string;
  content: string;
  createdAt: string;
}

// =============== Category ===============
export interface CharacterCategory {
  id: string;
  name: string;
  sortOrder: number;
}

// =============== Invitation ===============
export interface InvitationStats {
  totalCodes?: number;
  usedCodes?: number;
  totalInvited?: number;
  inviteCount?: number;
  totalCoins?: number;
  myCode?: string;
}

// =============== 横幅弹幕 ===============
export interface BannerConfig {
  /** 是否启用 */
  enabled: boolean;
  /** 每条弹幕文案，前端会依次滚动展示 */
  items: string[];
  /** 一整轮滚动的秒数（越大滚得越慢） */
  duration: number;
  /** 展示位置 */
  pages: { discover: boolean; community: boolean };
}

export interface CreateCharacterRequest {
  name: string;
  title?: string;
  summary: string;
  tags?: string[];
  workTags?: string;
  personality?: string;
  appearance?: string;
  background?: string;
  opening?: string;
  visibility?: string; // 允许用户在 CreatePage 里输入任意值包括 'draft'
  portraitUrl?: string;
  showPersonality?: boolean;
  showAppearance?: boolean;
  showBackground?: boolean;
  [key: string]: unknown;
}
