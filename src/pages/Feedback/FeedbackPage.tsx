import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, MessageSquarePlus, Send, ChevronDown } from 'lucide-react';
import { cn } from '@client/src/lib/utils';
import { feedbackApi } from '@client/src/api';
import { useNotifications } from '@client/src/contexts/NotificationContext';
import {
  FEEDBACK_STATUS_LABELS,
  type Feedback,
  type FeedbackType,
} from '@shared/api.interface';

const FEEDBACK_TYPES: Array<{ value: FeedbackType; label: string }> = [
  { value: 'suggestion', label: '体验建议' },
  { value: 'bug', label: '功能异常' },
  { value: 'other', label: '内容举报' },
  { value: 'other', label: '其他' },
];

const FeedbackPage: React.FC = () => {
  const navigate = useNavigate();
  const { fetchNotifications } = useNotifications();
  const [type, setType] = useState(FEEDBACK_TYPES[0].label);
  const [content, setContent] = useState('');
  const [contact, setContact] = useState('');
  const [history, setHistory] = useState<Feedback[]>([]);
  const [submitting, setSubmitting] = useState(false);

  // 自定义 Toast
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg(null), 2000);
  };

  useEffect(() => {
    let cancelled = false;
    void feedbackApi.myList().then((data) => {
      if (!cancelled) setHistory(data.items);
    }).catch(() => {});
    return () => {
      cancelled = true;
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  const handleSubmit = async () => {
    if (!content.trim()) {
      showToast('请填写反馈内容');
      return;
    }
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await feedbackApi.submit({
        content: content.trim(),
        contact: contact.trim(),
        feedbackType: FEEDBACK_TYPES.find((item) => item.label === type)?.value || 'other',
      });
      setHistory((prev) => [res.feedback, ...prev]);
      setContent('');
      setContact('');
      showToast('反馈提交成功');
      void fetchNotifications().catch(() => {});
    } catch (err) {
      showToast(err instanceof Error ? err.message : '反馈提交失败');
    } finally {
      setSubmitting(false);
    }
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
                  <option key={t.label} value={t.label} className="dark:bg-gray-700 dark:text-gray-100">
                    {t.label}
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
            onClick={() => void handleSubmit()}
            disabled={submitting}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gray-900 dark:bg-gray-700 py-3 text-sm font-semibold text-white transition active:scale-[0.99] disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            {submitting ? '提交中…' : '提交反馈'}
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
                      item.status !== 'pending' ? 'text-green-500' : 'text-amber-500',
                    )}
                  >
                    {FEEDBACK_STATUS_LABELS[item.status]}
                  </span>
                  <span className="text-[11px] text-gray-400 dark:text-gray-500">
                    {new Date(item.createdAt).toLocaleDateString('zh-CN')}
                  </span>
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
