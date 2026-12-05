import type { CSSProperties } from 'react';
import { Toaster } from 'sonner';

/**
 * 全站轻提示：黑色小胶囊、自动消失、没有关闭按钮和彩色图标。
 * 统一放在这里，页面里只调 toast.success / toast.error 即可。
 */
export default function AppToaster() {
  return (
    <Toaster
      position="top-center"
      duration={2200}
      closeButton={false}
      gap={8}
      icons={{ success: null, error: null, info: null, warning: null, loading: null }}
      style={{ '--width': '282px' } as CSSProperties}
      toastOptions={{
        className: 'xj-toast',
        style: {
          background: '#141414',
          color: '#ffffff',
          border: '1px solid rgba(255,255,255,0.10)',
          borderRadius: '999px',
          padding: '10px 18px',
          fontSize: '13px',
          lineHeight: '18px',
          fontWeight: 500,
          textAlign: 'center',
          justifyContent: 'center',
          boxShadow: '0 12px 32px rgba(0,0,0,0.18)',
        },
      }}
    />
  );
}
