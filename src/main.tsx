import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import App from './App';
import AppToaster from './components/AppToaster';
import './index.css';

// 启动时根据本地存储恢复主题
if (localStorage.getItem('theme') === 'dark') {
  document.documentElement.classList.add('dark');
}

// 注册 Service Worker（用于"添加到桌面"和通知点击）
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* 注册失败不影响正常使用 */
    });
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
      <AppToaster />
    </BrowserRouter>
  </React.StrictMode>,
);

const isEditable = (target: EventTarget | null): boolean => {
  const el = target as HTMLElement | null;
  if (!el || !el.tagName) return false;
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable;
};

// 1. 禁止从源头开始选中文字（安卓浏览器靠这个才不弹工具条）
document.addEventListener('selectstart', (e) => {
  if (!isEditable(e.target)) e.preventDefault();
}, true);

// 2. 屏蔽长按/右键的原生菜单
document.addEventListener('contextmenu', (e) => {
  if (!isEditable(e.target)) e.preventDefault();
}, true);

// 3. 屏蔽图片拖拽带出的菜单
document.addEventListener('dragstart', (e) => {
  if (!isEditable(e.target)) e.preventDefault();
}, true);

// 4. 万一已经被系统选中，立刻清空选区，浏览器工具条会自动收起
document.addEventListener('selectionchange', () => {
  if (isEditable(document.activeElement)) return;
  const selection = window.getSelection();
  if (selection && !selection.isCollapsed) selection.removeAllRanges();
});
