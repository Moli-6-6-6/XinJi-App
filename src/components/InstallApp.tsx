import React, { useState } from 'react';
import { Smartphone, ChevronRight, X } from 'lucide-react';
import { toast } from 'sonner';
import { usePwaInstall } from '@client/src/hooks/use-pwa-install';

/**
 * 「添加到桌面」入口：安卓/桌面 Chrome 走原生安装弹窗，iOS 走图文引导。
 * 放在「我的」页面的功能栏里。
 */
const InstallApp: React.FC = () => {
  const { canInstall, isIos, isStandalone, promptInstall } = usePwaInstall();
  const [showIosTip, setShowIosTip] = useState(false);

  const handleClick = async () => {
    if (isStandalone) {
      toast.info('已经在桌面上了');
      return;
    }
    if (canInstall) {
      const outcome = await promptInstall();
      if (outcome === 'accepted') toast.success('已添加到桌面');
      else if (outcome === 'dismissed') toast.info('已取消');
      else setShowIosTip(true);
      return;
    }
    // 没有原生安装事件：iOS 或浏览器不支持，给图文引导
    setShowIosTip(true);
  };

  return (
    <>
      <button
        onClick={handleClick}
        className="flex w-full items-center gap-3 rounded-2xl bg-white px-4 py-3.5 text-left shadow-sm active:scale-[0.99] dark:bg-gray-800"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rose-50 dark:bg-rose-500/10">
          <Smartphone className="h-4 w-4 text-rose-500" />
        </span>
        <span className="flex-1">
          <span className="block text-sm font-medium text-gray-900 dark:text-gray-100">添加到桌面</span>
          <span className="block text-[11px] text-gray-400">像 App 一样一键打开</span>
        </span>
        <ChevronRight className="h-4 w-4 text-gray-300" />
      </button>

      {showIosTip && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-6"
          onClick={() => setShowIosTip(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-white p-5 dark:bg-gray-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">添加到手机桌面</h3>
              <button onClick={() => setShowIosTip(false)} className="p-1 text-gray-400" aria-label="关闭">
                <X className="h-5 w-5" />
              </button>
            </div>

            {isIos ? (
              <ol className="space-y-2 text-xs leading-6 text-gray-600 dark:text-gray-300">
                <li>
                  1. 用 <b>Safari</b> 打开本站（不要用微信内打开）
                </li>
                <li>
                  2. 点底部中间的 <b>分享</b> 按钮
                </li>
                <li>
                  3. 往下滑，点 <b>「添加到主屏幕」</b>
                </li>
                <li>
                  4. 右上角点 <b>「添加」</b>
                </li>
              </ol>
            ) : (
              <ol className="space-y-2 text-xs leading-6 text-gray-600 dark:text-gray-300">
                <li>
                  1. 去应用商店下载Edge浏览器
                </li>
                <li>
                  2. 点击右下角菜单
                </li>
                <li>
                  3. 滑动菜单找到添加至手机
                </li>
              </ol>
            )}

            <p className="mt-3 text-[11px] text-gray-400">
              添加到桌面后,打开就没有浏览器地址栏，和App一样，IOS需要16.4以上才支持通知
            </p>
          </div>
        </div>
      )}
    </>
  );
};

export default InstallApp;
