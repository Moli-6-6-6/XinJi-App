# 交给 Trae 的修复指令（直接整段复制）

> 用法：把下面「===== 复制开始 =====」到「===== 复制结束 =====」之间的内容整段粘贴给 Trae，然后等它改完再按「验收」点一遍。

===== 复制开始 =====

项目：React 18 + Vite + TypeScript（当前目录 XinJi_New）。角色和聊天记录都存在浏览器 localStorage 里。现在修两个 bug，只改我点名的 4 个文件。

【硬性规则，必须遵守】
1. 只允许修改这 4 个文件：
   - src/pages/User/UserProfilePage.tsx
   - src/pages/History/ChatHistoryPage.tsx
   - src/App.tsx
   - src/pages/Create/CreatePage.tsx
   不要新建文件，不要改任何 Tailwind 样式/布局，不要新增依赖，不要顺手重构、不要改其他页面。
2. 数据源固定，不许换 key：
   - 角色 = `localStorage["mock_characters"]`（数组）
   - 会话 = `localStorage["chat_history"]`（数组，由 ChatPage 写入）
   禁止再用 `characterApi.list()`、禁止再用写死的 MOCK 数组兜底，否则又会显示假角色。
3. 改完只跑一次 `npm run build`，必须 0 报错。
4. 最后只回复：改了哪几个文件 + 每个文件改了什么（各一行）+ build 结果。不要贴大段解释。

────────────────────────────────
【任务 A】图一 /user/:id 页面「我的角色」不显示立绘，全是渐变+文字
文件：src/pages/User/UserProfilePage.tsx

A1. 删除常量 `MOCK_CHARACTERS`、`MOCK_CATEGORIES` 以及它们的所有引用（grid、分类行、数量统计都不要再引用）。
A2. 在 `MOCK_PROFILE` 下面新增（照抄）：

```tsx
interface StoredCharacter {
  id?: string | number;
  name?: string;
  portraitUrl?: string;
  imageUrl?: string;
  avatarUrl?: string;
  gradientFrom?: string;
  gradientTo?: string;
  authorId?: string;
}

// 只读真实数据：mock_characters 是 Discover / Chat / Admin 共用的角色数据源
function readMyCharacters(userId?: string, userShortId?: string): CharacterItem[] {
  let list: StoredCharacter[] = [];
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem('mock_characters') || '[]');
    if (Array.isArray(parsed)) list = parsed as StoredCharacter[];
  } catch {
    list = [];
  }
  const mine = list.filter((c) => {
    if (!c || c.id === undefined || c.id === null) return false;
    if (!c.authorId) return true; // 老数据没有 authorId，视为本人创建
    return (
      String(c.authorId) === String(userId || '') ||
      String(c.authorId) === String(userShortId || '')
    );
  });
  return mine.map((c, index) => ({
    id: String(c.id ?? index),
    name: (c.name || '').trim() || '未命名角色',
    portraitUrl: c.portraitUrl || c.imageUrl || c.avatarUrl || '',
    gradientFrom: c.gradientFrom || 'hsl(220, 60%, 55%)',
    gradientTo: c.gradientTo || 'hsl(260, 50%, 25%)',
  }));
}
```

A3. 主组件里加状态（user 已有，不要改获取方式）：

```tsx
const [characters, setCharacters] = useState<CharacterItem[]>(() =>
  readMyCharacters(user?.id, user?.shortId),
);

useEffect(() => {
  const refresh = (): void => {
    setCharacters(readMyCharacters(user?.id, user?.shortId));
  };
  window.addEventListener('focus', refresh);
  document.addEventListener('visibilitychange', refresh);
  return () => {
    window.removeEventListener('focus', refresh);
    document.removeEventListener('visibilitychange', refresh);
  };
}, [user?.id, user?.shortId]);
```

A4. `CharacterCard` 改成「有图显示立绘」：
- 加 `const [imageFailed, setImageFailed] = useState(false);`
- 加 `const showImage = Boolean(item.portraitUrl) && !imageFailed;`
- 容器保持原 className 和渐变 background 不变；
- `showImage` 时渲染：

```tsx
<img
  src={item.portraitUrl}
  alt={item.name}
  className="absolute inset-0 h-full w-full object-cover"
  loading="lazy"
  onError={() => setImageFailed(true)}
/>
```

- 否则才渲染首字 `<span className="relative z-10">{item.name.charAt(0)}</span>`；
- 右上角「更多」按钮的 className 补一个 `z-10`。

A5. 数量用真实数据：
- `StatsBar` 增加 prop `characterCount: number`，「角色」那一项的值改成 `characterCount`；
- 调用处写 `<StatsBar characterCount={characters.length} />`；
- 分类行改成 `const categories = [{ id: 'all', name: '未分类', count: characters.length }];` 并渲染它。

A6. 网格改成 `characters.map(...)`；`characters.length === 0` 时显示「还没有创建角色，点下方按钮去创建」；「新建角色」按钮加 `onClick={() => navigate('/create')}`。

────────────────────────────────
【任务 B】历史页不显示我聊过的角色（现在全是写死的 4 条假数据）
文件：src/pages/History/ChatHistoryPage.tsx

B1. 删除 `MOCK_CHATS` 及引用。
B2. 用下面的逻辑替换（可直接整体替换文件，class 保持原样）：

```tsx
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';

const HISTORY_KEY = 'chat_history';

interface ChatItem {
  characterId: string;
  characterName: string;
  lastMessage: string;
  updatedAt: string;
  portraitUrl?: string;
  gradientFrom?: string;
  gradientTo?: string;
}

interface RoleLite {
  id: string;
  name?: string;
  portraitUrl?: string;
  imageUrl?: string;
  avatarUrl?: string;
  gradientFrom?: string;
  gradientTo?: string;
}

function readHistory(): ChatItem[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    if (!Array.isArray(parsed)) return [];
    return (parsed as ChatItem[])
      .filter((c) => c && c.characterId)
      .map((c) => ({
        characterId: String(c.characterId),
        characterName: c.characterName || '',
        lastMessage: c.lastMessage || '',
        updatedAt: c.updatedAt || '',
        portraitUrl: c.portraitUrl || '',
        gradientFrom: c.gradientFrom,
        gradientTo: c.gradientTo,
      }))
      .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  } catch {
    return [];
  }
}

function readRoles(): RoleLite[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem('mock_characters') || '[]');
    return Array.isArray(parsed) ? (parsed as RoleLite[]) : [];
  } catch {
    return [];
  }
}

function formatTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const diffDays = Math.floor((Date.now() - d.getTime()) / 86400000);
  if (diffDays <= 0) return d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  if (diffDays === 1) return '昨天';
  if (diffDays < 7) return `${diffDays}天前`;
  return d.toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' });
}
```

B3. 组件内部：

```tsx
const navigate = useNavigate();
const [keyword, setKeyword] = useState('');
const [chats, setChats] = useState<ChatItem[]>(() => readHistory());

useEffect(() => {
  const refresh = (): void => setChats(readHistory());
  window.addEventListener('focus', refresh);
  document.addEventListener('visibilitychange', refresh);
  return () => {
    window.removeEventListener('focus', refresh);
    document.removeEventListener('visibilitychange', refresh);
  };
}, []);

const list = useMemo(() => {
  const roleMap = new Map(readRoles().map((r) => [String(r.id), r]));
  const kw = keyword.trim();
  return chats
    .map((chat) => {
      const role = roleMap.get(chat.characterId);
      return {
        ...chat,
        characterName: chat.characterName || role?.name || '未知角色',
        portraitUrl: chat.portraitUrl || role?.portraitUrl || role?.imageUrl || role?.avatarUrl || '',
        gradientFrom: chat.gradientFrom || role?.gradientFrom,
        gradientTo: chat.gradientTo || role?.gradientTo,
      };
    })
    .filter((chat) => !kw || chat.characterName.includes(kw));
}, [chats, keyword]);
```

B4. 列表项：
- 外层按钮加 `onClick={() => navigate(\`/chat/${chat.characterId}\`)}`（这是重点，现在点了没反应）；
- `chat.portraitUrl` 有值渲染 `<img className="h-12 w-12 shrink-0 rounded-full object-cover" />`（onError 时隐藏），否则保留原「渐变圆 + 首字」；
- 时间用 `formatTime(chat.updatedAt)`；
- key 用 `chat.characterId`；
- 空状态：`chats.length === 0` 显示「还没有聊过角色，去发现页开始第一次对话」，否则显示「没有找到相关聊天」；
- 搜索框、分隔线、暗色 class 全部保持不动。

────────────────────────────────
【任务 C】配套（不做的话新建的角色根本上不了「我的角色」）
C1. src/App.tsx：`import CreatePage from './pages/Create/CreatePage';`，在 `<Route path="/chat/:characterId" ... />` 下面加一行 `<Route path="/create" element={<CreatePage />} />`。
C2. src/pages/Create/CreatePage.tsx：`handleSave` 里三个 `await ...` 改成赋值给 `let saved: Character | null = null;`，然后调用 `persistCharacter(saved, body, user?.id);`，再 `toast.success(isEditMode ? '保存成功' : '角色创建成功'); navigate(-1);`
C3. 在文件顶部（组件外）加（照抄，注意最后那行 `as unknown as Character`，少了会报 TS2322）：

```tsx
const CHARACTER_KEY = 'mock_characters';

function persistCharacter(
  saved: Character | null,
  body: CreateCharacterRequest,
  authorId?: string,
): void {
  if (!saved || !saved.id) return;
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(CHARACTER_KEY) || '[]');
    const list = Array.isArray(parsed) ? (parsed as Character[]) : [];
    const record = {
      ...saved,
      ...body,
      id: String(saved.id),
      authorId: saved.authorId || authorId || '',
      imageUrl: body.portraitUrl,
      gradientFrom: saved.gradientFrom || 'hsl(350, 60%, 50%)',
      gradientTo: saved.gradientTo || 'hsl(350, 70%, 25%)',
    } as unknown as Character;
    const idx = list.findIndex((c) => String(c.id) === String(record.id));
    const next = idx >= 0
      ? list.map((c, i) => (i === idx ? { ...c, ...record } : c))
      : [record, ...list];
    localStorage.setItem(CHARACTER_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}
```

C4. import 补上 `Character` 类型：`import type { Character, CreateCharacterRequest, Visibility } from '@shared/api.interface';`

────────────────────────────────
【验收（你必须自己确认这 5 条，不要只说"已完成"）】
1. 我的 → 点头像进 /user/:id → 我的角色：有立绘的角色显示图片，右上「更多」按钮能点，卡片名字正确；无图角色才显示渐变+首字。
2. 去 /create 新建一个角色并填「角色立绘地址」→ 保存 → 回到我的角色，能看到这个新角色且显示立绘，统计里的「角色」数字 +1。
3. 底部「历史」页：显示我刚聊过的角色、最后一句、时间（今天显示 HH:mm，昨天显示"昨天"）；点条目能进入对应聊天页。
4. 历史页搜索框输入角色名能过滤；没有记录时显示空状态，不是假数据。
5. `npm run build` 0 报错。

===== 复制结束 =====

---

## 附：这两个 bug 的真实原因（你自己看，不用发给 Trae）

1. `src/pages/User/UserProfilePage.tsx` 的「我的角色」网格渲染的是写死的 `MOCK_CHARACTERS`（10 条，只有渐变色 + 姓氏首字），根本没有读 `localStorage["mock_characters"]`，所以不管你有没有立绘，永远只显示色块。
2. `src/pages/History/ChatHistoryPage.tsx` 同样渲染写死的 `MOCK_CHATS`（陆时寒/苏沐雪/林墨/夜阑），而且列表项没有 `onClick`，所以真实会话（ChatPage 写入的 `chat_history`）永远不会出现，点也点不动。
3. 顺带：`/create` 路由没注册、`characterApi.create` 不落盘，所以新建角色刷新就没了——任务 C 就是补这个，否则修完 A 也看不到新角色。

## 自测小技巧（可选）

在手机浏览器地址栏输入 `javascript:` 不行的话，用电脑 Chrome 打开同一地址 → F12 → Console：

```js
JSON.parse(localStorage.getItem('mock_characters') || '[]')   // 看角色有没有立绘字段
JSON.parse(localStorage.getItem('chat_history') || '[]')      // 看会话记录是否存在
```

如果 `mock_characters` 是空的，说明你之前"做的角色"没被保存过（原因见第 3 条），先用任务 C 新建一个角色再验收。

---

## 第二轮追加：发现页「官方」角标滑动时穿模（单独发给 Trae）

原因：搜索栏是 `sticky z-10`，角色卡片上的「官方」角标也是 `z-10`，层级相同，DOM 靠后的角标就盖到了搜索栏上面。

===== 复制开始 =====

只改 1 个文件：src/pages/Discover/DiscoverPage.tsx。不要改样式、不要改布局、不要动其他文件。

找到这一行（约第 238 行，搜索栏容器）：

    <div className="px-4 pt-5 pb-3 flex-shrink-0 sticky top-0 z-10 bg-background dark:bg-gray-900">

只把里面的 `z-10` 改成 `z-30`，其他 class 顺序和内容一个字都不要动，改成：

    <div className="px-4 pt-5 pb-3 flex-shrink-0 sticky top-0 z-30 bg-background dark:bg-gray-900">

改完跑一次 `npm run build`，0 报错即可。只回我：改了哪一行、build 结果。

===== 复制结束 =====

验收：在发现页慢慢往上滑，「官方」角标滑到搜索栏位置时应该被搜索栏正常盖住（看不见），不能浮在搜索框上面；搜索栏背景保持不透明，卡片从它下面滚过。

以后社区页等出现同样的角标穿模，同理：把该页 sticky 头部的 z-index 提到 30，角标保持 10。
