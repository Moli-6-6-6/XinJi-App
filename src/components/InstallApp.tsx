import React, { useState } from 'react';
import { Info, ChevronRight, X } from 'lucide-react';

const GUIDE_ITEMS = [
  '目前只支持安卓用户下载到手机使用。',
  '苹果用户暂没有对应的安装包提供。',
  '苹果用户可以使用 Safari 浏览器打开本网页，点击底部分享按钮选择“添加到主屏幕”。',
  '也可以下载 Edge 浏览器，将本网页安装到手机上。',
  '添加到桌面后，使用效果和原生 APP 的界面是一样的。',
];

/**
 * 「关于安装问题」入口：点击打开安装说明弹窗。
 * 放在「我的」页面的功能栏里。
 */
const InstallApp: React.FC = () => {
  const [showGuide, setShowGuide] = useState(false);

  return (
    <>
      <button
        onClick={() => setShowGuide(true)}
        className="flex w-full items-center gap-3 rounded-2xl bg-white px-4 py-3.5 text-left shadow-sm active:scale-[0.99] dark:bg-gray-800"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rose-50 dark:bg-rose-500/10">
          <Info className="h-4 w-4 text-rose-500" />
        </span>
        <span className="flex-1">
          <span className="block text-sm font-medium text-gray-900 dark:text-gray-100">关于安装问题</span>
          <span className="block text-[11px] text-gray-400">安卓下载与苹果安装指南</span>
        </span>
        <ChevronRight className="h-4 w-4 text-gray-300" />
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-6"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-xl dark:bg-gray-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-gray-900 dark:text-gray-100">安装说明</h3>
              <button
                onClick={() => setShowGuide(false)}
                className="p-1 text-gray-400"
                aria-label="关闭"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <ul className="max-h-[55vh] space-y-2.5 overflow-y-auto text-xs leading-6 text-gray-600 dark:text-gray-300">
              {GUIDE_ITEMS.map((item) => (
                <li key={item} className="flex gap-2">
                  <span className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-gray-400" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <button
              onClick={() => setShowGuide(false)}
              className="mt-5 h-11 w-full rounded-full bg-gray-900 text-sm font-medium text-white active:scale-[0.98] dark:bg-gray-100 dark:text-gray-900"
            >
              我知道了
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export default InstallApp;
