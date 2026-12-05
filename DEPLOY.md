# 部署到 Cloudflare Pages

面向国内用户、试水阶段的免费方案：Pages（静态）+ Pages Functions（接口）+ D1（数据库）。

## 一、一次性准备（只做一次）

### 1. 登录 Cloudflare

```bash
npx wrangler login
```

浏览器会弹出授权页，点允许。

### 2. 建数据库

```bash
npx wrangler d1 create xinji-db
```

把输出里的 `database_id`（一串 UUID）复制到 `wrangler.toml` 里替换
`REPLACE_WITH_YOUR_D1_ID`。

### 3. 建表

```bash
npx wrangler d1 execute xinji-db --remote --file=./schema.sql
```

> 如果之前已经建过库（users、invite_codes 已存在），改跑这个补字段：
>
> ```bash
> npx wrangler d1 execute xinji-db --remote --file=./migrations/002_stats.sql
> ```

### 4. 配模型环境变量（Key 只存服务端）

```bash
npx wrangler pages secret put CHAT_BASE_URL   --project-name xinji   # 例：https://api.deepseek.com/v1
npx wrangler pages secret put CHAT_API_KEY    --project-name xinji   # 你的 Key
npx wrangler pages secret put CHAT_MODEL_BASIC --project-name xinji  # 例：deepseek-chat
npx wrangler pages secret put CHAT_MODEL_SUPER --project-name xinji  # 例：deepseek-reasoner
```

每天每人的对话条数在 `wrangler.toml` 的 `DAILY_LIMIT` 里改（默认 30）。

### 5. 首次部署

```bash
npm run build
npx wrangler pages deploy dist --project-name xinji
```

> 必须在**项目根目录**执行（有 `package.json` 和 `functions/` 的那一层），
> 否则 Functions 不会被上传。后台拖拽上传不支持 Functions。

部署成功后线上地址是 <https://xinji-21e.pages.dev>（`xinji` 这个名字被别人占了，
`xinji.pages.dev` 不是你的项目，打开会是 404，别记混）。

## 二、开通第一个管理员

1. 给数据库塞一个一次性邀请码：

   ```bash
   npx wrangler d1 execute xinji-db --remote --command "INSERT INTO invite_codes (code, status, created_at) VALUES ('888888','unused','2026-11-24T00:00:00Z');"
   ```

2. 打开线上站 → 注册 → 邀请码填 `888888`，昵称填 `心迹共鸣`。
3. 在 Cloudflare 后台的 D1 控制台执行：

   ```sql
   UPDATE users SET role = 'admin' WHERE nickname = '心迹共鸣';
   ```

4. 重新登录，就能进「官方后台」并生成新的邀请码了。

## 三、以后每次改完代码

```bash
npm run build
npx wrangler pages deploy dist --project-name xinji
```

## 四、本地调试

| 目的 | 命令 | 说明 |
|---|---|---|
| 只调界面 | `npm run dev` | 登录/注册/聊天会用不了（本地没有接口） |
| 联调接口 | `npm run build` 然后 `npx wrangler pages dev dist` | 本地跑 Functions + 本地 D1 |

本地 D1 首次使用要先建表：

```bash
npx wrangler d1 execute xinji-db --local --file=./schema.sql
```

## 五、上线验收

- [ ] 首页能打开，任意页面按 F5 不 404
- [ ] 用邀请码能注册，ID 弹窗出现
- [ ] 同一个邀请码第二次注册提示「已被使用」
- [ ] 退出后重新登录成功，刷新后仍是登录态
- [ ] 管理员能进后台、能生成新邀请码
- [ ] 聊天能收到回复；未登录时提示「请先登录」
- [ ] 后台「数据看板」能看到注册用户 / 在线 / 日活 / 周活 / 今日消耗与成本
- [ ] 打开浏览器源码搜不到任何 API Key 和管理员密码

## 五之二、数据看板

后台首页第一张卡「数据看板」，指标口径：

| 指标 | 含义 |
|---|---|
| 注册用户 | `users` 表总行数 |
| 今日新增 | 按北京时间当天 0 点之后注册的 |
| 当前在线 | **最近 5 分钟**内有请求的用户（近似值） |
| 今日活跃 / 7 日活跃 | 当天 / 近 7 天内有过请求的**去重人数** |
| 对话次数 | 今天 `/api/chat` 成功返回的次数，区分普通 / 超级 |
| 消费折算 | 消耗的币 ÷ 100（1 元 = 100 币），**不等于实收** |
| 接口成本 | 普通次数 × 0.015 + 超级次数 × 0.03 |
| 毛利 | 消费折算 − 接口成本 |

口径都写在 `functions/api/[[path]].ts` 顶部常量里（`COINS_PER_YUAN`、`COST_BASIC`、`COST_SUPER`），改价只改那里。

## 六、常见问题

| 现象 | 原因 | 解决 |
|---|---|---|
| `/api/*` 全部 404 | Functions 没上传 | 确认在项目根目录部署 |
| 登录提示 404 | 用了 `npm run dev` | 改用 `wrangler pages dev` 或直接测线上 |
| 登录报 1101 / 超时 | 免费版 CPU 限制 | 把 `functions/api/[[path]].ts` 里 `PBKDF2_ITER` 调成 5000 |
| 部署报 database_id 无效 | 没替换占位符 | 回到第一步填真实 ID |
| 国内打开很慢 | `pages.dev` 在国内不稳 | 绑自定义域名，或后续换香港服务器 |

## 七、还没做的（下一步）

- 角色数据仍在浏览器本地（`mock_characters`），别人看不到你后台建的角色
- 立绘仍是「粘贴图片 URL」，还没接 Backblaze B2 上传
- 金币、收藏、帖子、聊天记录仍在本地
