import React, { useState } from 'react';
import { ChevronRight, X } from 'lucide-react';

/** 添加到桌面的三步操作 */
const STEPS = ['应用商店下载 Edge 打开本站', '点右下角：菜单', '点击「添加至手机」并「安装」'];

/**
 * 「添加到桌面」入口：点击打开操作步骤弹窗。
 * 放在「我的」页面的功能栏里。
 */
const InstallApp: React.FC = () => {
  const [showGuide, setShowGuide] = useState(false);

  return (
    <>
      <button
        onClick={() => setShowGuide(true)}
        className="flex w-full items-center gap-3 rounded-2xl bg-white px-4 py-4 text-left shadow-sm active:scale-[0.99] dark:bg-gray-800"
      >
        <span className="flex-1">
          <span className="block text-[15px] font-semibold text-gray-900 dark:text-gray-100">
            添加到桌面
          </span>
          <span className="mt-0.5 block text-xs text-gray-400">像 App 一样一键打开</span>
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
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-gray-900 dark:text-gray-100">
                添加到手机桌面
              </h3>
              <button
                onClick={() => setShowGuide(false)}
                className="p-1 text-gray-400"
                aria-label="关闭"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-[55vh] overflow-y-auto">
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400">操作步骤</p>
              <ol className="mt-2 space-y-2">
                {STEPS.map((step, index) => (
                  <li
                    key={step}
                    className="flex gap-2.5 text-sm leading-6 text-gray-700 dark:text-gray-200"
                  >
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gray-900 text-[11px] font-medium text-white dark:bg-gray-100 dark:text-gray-900">
                      {index + 1}
                    </span>
                    <span className="flex-1">{step}</span>
                  </li>
                ))}
              </ol>

              <p className="mt-4 text-xs leading-6 text-gray-500 dark:text-gray-400">
                添加到桌面后，打开就没有浏览器地址栏，和 App 一样。此方法苹果和安卓通用。
              </p>
              <p className="mt-1 text-xs leading-6 text-gray-500 dark:text-gray-400">
                iOS 需要 16.4 以上才支持通知消息。
              </p>
            </div>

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