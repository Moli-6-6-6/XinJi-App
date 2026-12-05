import type { CapacitorConfig } from '@capacitor/cli';

// App 直接加载线上网页，后续前端发布后无需重新打包即可热更新
// TODO: 把下面的 url 改成你线上前端的真实地址（例如 Cloudflare Pages / Vercel 域名）
const config: CapacitorConfig = {
  appId: 'com.xinjigongming.app',
  appName: '心迹共鸣',
  webDir: 'dist',
  server: {
    url: 'https://xinji-21e.pages.dev',
  },
};

export default config;
