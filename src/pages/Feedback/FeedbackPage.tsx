import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, MessageSquarePlus, Send, ChevronDown } from 'lucide-react';
import { cn } from '@client/src/lib/utils';

interface FeedbackHistoryItem {
  id: string;
  content: string;
  status: string;
  date: string;
}

const FEEDBACK_TYPES = ['体验建议', '功能异常', '内容举报', '其他'];

// ---------- 写死的初始假数据 ----------
const MOCK_HISTORY: FeedbackHistoryItem[] = [
  { id: '1', content: '希望增加夜间模式', status: '已处理', date: '2026-11-17' },
  { id: '2', content: '角色回复速度偶尔比较慢', status: '处理中', date: '2026-11-12' },
];

function todayString(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

const FeedbackPage: React.FC = () => {
  const navigate = useNavigate();
  const [type, setType] = useState(FEEDBACK_TYPES[0]);
  const [content, setContent] = useState('');
  const [contact, setContact] = useState('');
  const [history, setHistory] = useState<FeedbackHistoryItem[]>(MOCK_HISTORY);

  // 自定义 Toast
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg(null), 2000);
  };

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  const handleSubmit = () => {
    if (!content.trim()) {
      showToast('请填写反馈内容');
      return;
    }

    const newItem: FeedbackHistoryItem = {
      id: String(Date.now()),
      content: content.trim(),
      status: '待处理',
      date: todayString(),
    };

    setHistory((prev) => [newItem, ...prev]);
    setContent('');
    setContact('');
    showToast('反馈提交成功');
  };

  return (
    <div className="h-full overflow-y-auto bg-gray-50 dark:bg-gray-900 pb-10">
      {/* 自定义 Toast */}
      <div
        className={cn(
          'pointer-events-none fixed left-1/2 top-20 z-50 -translate-x-1/2 rounded-full bg-black/75 px-4 py-2 text-xs font-medium text-white shadow-lg backdrop-blur transition-all duration-200',
          toastMsg ? 'translate-y-0 opacity-100' : '-translate-y-2 opacity-0',
        )}
      >
        {toastMsg ?? ''}
      </div>

      {/* 顶部导航 */}
      <header className="sticky top-0 z-20 flex h-12 items-center justify-between border-b border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 px-3">
        <button
          onClick={() => navigate(-1)}
          aria-label="返回"
          className="flex h-9 w-9 items-center justify-center rounded-full text-gray-800 dark:text-gray-100 transition active:bg-gray-100 dark:active:bg-white/10"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-base font-semibold text-gray-900 dark:text-gray-100">功能反馈</h1>
        <div className="h-9 w-9" />
      </header>

      {/* 表单卡片 */}
      <section className="px-4 pt-4">
        <div className="rounded-2xl bg-white dark:bg-gray-800 p-4 shadow-sm shadow-gray-100 dark:shadow-none">
          {/* 卡片头部 */}
          <div className="flex items-center gap-2">
            <MessageSquarePlus className="h-5 w-5 text-gray-900 dark:text-gray-100" strokeWidth={1.8} />
            <h2 className="text-sm font-bold text-gray-900 dark:text-gray-100">提交反馈</h2>
          </div>

          {/* 反馈类型 */}
          <div className="mt-4">
            <label className="text-xs text-gray-600 dark:text-gray-400">反馈类型</label>
            <div className="relative mt-1.5">
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full appearance-none rounded-xl border border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-700 px-3 py-2.5 text-sm text-gray-800 dark:text-gray-100 focus:outline-none"
              >
                {FEEDBACK_TYPES.map((t) => (
                  <option key={t} value={t} className="dark:bg-gray-700 dark:text-gray-100">
                    {t}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400 dark:text-gray-500" />
            </div>
          </div>

          {/* 详细描述 */}
          <div className="mt-4">
            <label className="text-xs text-gray-600 dark:text-gray-400">详细描述</label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={4}
              placeholder="请详细描述您的问题或建议..."
              className="mt-1.5 min-h-[96px] w-full resize-none rounded-xl border border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-700 p-3 text-sm text-gray-900 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none"
            />
          </div>

          {/* 联系方式 */}
          <div className="mt-4">
            <label className="text-xs text-gray-600 dark:text-gray-400">联系方式（主页ID）</label>
            <input
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="请在主页复制ID，方便我们联系您"
              className="mt-1.5 w-full rounded-xl border border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-700 px-3 py-2.5 text-sm text-gray-900 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none"
            />
          </div>

          {/* 提交按钮 */}
          <button
            onClick={handleSubmit}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gray-900 dark:bg-gray-700 py-3 text-sm font-semibold text-white transition active:scale-[0.99]"
          >
            <Send className="h-4 w-4" />
            提交反馈
          </button>
        </div>
      </section>

      {/* 反馈历史 */}
      <section className="px-4 pt-6">
        <h2 className="mb-2 text-sm font-bold text-gray-900 dark:text-gray-100">我的反馈历史</h2>

        <ul>
          {history.map((item, idx) => (
            <li key={item.id}>
              <div className="rounded-2xl bg-white dark:bg-gray-800 p-3.5 shadow-sm shadow-gray-100 dark:shadow-none">
                <p className="text-sm text-gray-800 dark:text-gray-100">{item.content}</p>
                <div className="mt-1.5 flex items-center gap-2">
                  <span
                    className={cn(
                      'text-[11px] font-medium',
                      item.status === '已处理' ? 'text-green-500' : 'text-amber-500',
                    )}
                  >
                    {item.status}
                  </span>
                  <span className="text-[11px] text-gray-400 dark:text-gray-500">{item.date}</span>
                </div>
              </div>
              {idx < history.length - 1 && <div className="h-2.5" />}
            </li>
          ))}
        </ul>

        {history.length === 0 && (
          <p className="py-10 text-center text-xs text-gray-400 dark:text-gray-500">暂无反馈记录</p>
        )}
      </section>
    </div>
  );
};

export default FeedbackPage;
