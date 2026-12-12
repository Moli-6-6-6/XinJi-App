import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { NotificationProvider } from './contexts/NotificationContext';
import App from './App';
import AppToaster from './components/AppToaster';
import './i18n';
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
        <NotificationProvider>
          <App />
        </NotificationProvider>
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

const isChatBubble = (target: EventTarget | null): boolean => {
  if (!(target instanceof Node)) return false;
  const element = target instanceof Element ? target : target.parentElement;
  return Boolean(element?.closest('.chat-bubble'));
};

// 1. 禁止从源头开始选中文字（安卓浏览器靠这个才不弹工具条），聊天气泡除外
document.addEventListener('selectstart', (e) => {
  if (!isEditable(e.target) && !isChatBubble(e.target)) e.preventDefault();
}, true);

// 2. 屏蔽长按/右键的原生菜单，聊天气泡交给组件内的自定义菜单处理
document.addEventListener('contextmenu', (e) => {
  if (!isEditable(e.target) && !isChatBubble(e.target)) e.preventDefault();
}, true);

// 3. 屏蔽图片拖拽带出的菜单
document.addEventListener('dragstart', (e) => {
  if (!isEditable(e.target)) e.preventDefault();
}, true);

// 4. 清空非输入框、非聊天气泡的意外选区，避免浏览器工具条导致页面崩坏
document.addEventListener('selectionchange', () => {
  if (isEditable(document.activeElement)) return;
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed) return;
  if (isChatBubble(selection.anchorNode) || isChatBubble(selection.focusNode)) return;
  selection.removeAllRanges();
});
