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
  plugins: {
    StatusBar: {
      overlaysWebView: true, // 开启全屏沉浸式
      style: 'DARK', // 默认深色文字（适配默认浅色主题）
      backgroundColor: '#000000',
    },
  },
};

export default config;
