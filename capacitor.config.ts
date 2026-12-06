import type { CapacitorConfig } from '@capacitor/cli';

// App 直接加载线上网页，前端发布后无需重新打包即可热更新。
const config: CapacitorConfig = {
  appId: 'com.xinjigongming.app',
  appName: '心迹共鸣',
  webDir: 'dist',
  server: {
    url: 'https://xinji-21e.pages.dev',
    // 首包失败时加载本地兜底页（自动重试），避免出现「网页无法打开」的死胡同
    errorPath: 'error.html',
  },
  plugins: {
    // Capacitor 9 的内置 SystemBars 默认会把整个窗口往下压一个状态栏高度，
    // 导致 WebView 铺不到状态栏下面（那条白/黑边就是它的 padding 露出来的窗口背景）。
    // 关掉后由页面自己用 --safe-top 做内容避让，背景才能真正铺满。
    SystemBars: {
      insetsHandling: 'disable',
    },
    // 键盘：不要系统改窗口尺寸（edge-to-edge 下会失效），由页面监听事件自己收紧容器
    Keyboard: {
      resize: 'none',
      style: 'dark',
    },
    StatusBar: {
      overlaysWebView: true,
      style: 'DARK',
      backgroundColor: '#000000',
    },
  },
};

export default config;
