import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';

type Theme = 'light' | 'dark';

interface ThemeContextValue {
  theme: Theme;
  setTheme: (t: Theme) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const [theme, setThemeState] = useState<Theme>(() => {
    try {
      const saved = localStorage.getItem('theme') as Theme | null;
      return saved ?? 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('theme', theme);
      document.documentElement.classList.remove('light', 'dark');
      document.documentElement.classList.add(theme);
    } catch {
      // ignore
    }
  }, [theme]);

  // 同步原生状态栏样式：Style.Light = 浅色文字（深色背景），Style.Dark = 深色文字（浅色背景）
  useEffect(() => {
    // 同步状态栏 / 浏览器地址栏底色：PWA 读 theme-color，原生壳读 StatusBar 插件
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0a0a0a' : '#ffffff');

    if (!Capacitor.isNativePlatform()) return;

    const applyStatusBar = async () => {
      try {
        // 让 WebView 铺到状态栏下面（沉浸式）；Android 15+ 系统强制 edge-to-edge，这里只是兜底
        await StatusBar.setOverlaysWebView({ overlay: true });
        // Android WebView 不认 env(safe-area-inset-top)，取原生状态栏高度注入 CSS 变量，
        // 让内容避开状态栏，背景仍然铺到状态栏底下
        const info = await StatusBar.getInfo();
        document.documentElement.style.setProperty('--safe-top', `${info.height}px`);
        // 注意：Capacitor 的 Style 命名和直觉相反
        // Style.Dark  = 深色背景用的「浅色文字」
        // Style.Light = 浅色背景用的「深色文字」
        if (theme === 'dark') {
          await StatusBar.setStyle({ style: Style.Dark });
          await StatusBar.setBackgroundColor({ color: '#000000' });
        } else {
          await StatusBar.setStyle({ style: Style.Light });
          await StatusBar.setBackgroundColor({ color: '#ffffff' });
        }
      } catch {
        // 插件不可用时忽略
      }
    };

    void applyStatusBar();
  }, [theme]);

  const setTheme = (t: Theme) => setThemeState(t);
  const toggleTheme = () => setThemeState((prev) => (prev === 'light' ? 'dark' : 'light'));

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return { theme: 'light', setTheme: () => {}, toggleTheme: () => {} };
  }
  return ctx;
}
