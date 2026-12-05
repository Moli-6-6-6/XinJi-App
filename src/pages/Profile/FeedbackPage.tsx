import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Send, ChevronDown, ChevronUp, MessageCirclePlus } from 'lucide-react';
import { toast } from 'sonner';
import { feedbackApi, extractErrorMessage } from '@client/src/api/index';
import {
  FEEDBACK_TYPES,
  FEEDBACK_TYPE_LABELS,
  FEEDBACK_STATUS_LABELS,
  type Feedback,
  type FeedbackType,
} from '@shared/api.interface';

const FeedbackPage: React.FC = () => {
  const navigate = useNavigate();
  const [feedbackType, setFeedbackType] = useState<FeedbackType>('suggestion');
  const [content, setContent] = useState('');
  const [contact, setContact] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showTypeSelect, setShowTypeSelect] = useState(false);
  const [myFeedbacks, setMyFeedbacks] = useState<Feedback[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const loadMyFeedbacks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await feedbackApi.myList({ page: 1, pageSize: 20 });
      setMyFeedbacks(res.items);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMyFeedbacks();
  }, [loadMyFeedbacks]);

  const handleSubmit = async () => {
    if (!content.trim()) {
      toast.error('请输入反馈内容');
      return;
    }
    setSubmitting(true);
    try {
      await feedbackApi.submit({
        feedbackType,
        content: content.trim(),
        contact: contact.trim() || undefined,
      });
      toast.success('感谢反馈，我们会尽快处理');
      setContent('');
      setContact('');
      await loadMyFeedbacks();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const formatTime = (iso: string): string => {
    const d = new Date(iso);
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${m}-${day}`;
  };

  const statusClass = (status: string): string => {
    switch (status) {
      case 'pending':
        return 'bg-gold-light text-gold-foreground';
      case 'replied':
        return 'bg-emerald-50 text-emerald-600';
      case 'closed':
        return 'bg-muted text-muted-foreground';
      default:
        return 'bg-muted text-muted-foreground';
    }
  };

  const toggleExpand = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  return (
    <div className="w-full h-full bg-background flex flex-col overflow-hidden">
      {/* Top bar */}
      <header className="flex items-center justify-between px-4 h-12 flex-shrink-0 bg-background">
        <button
          onClick={() => navigate(-1)}
          className="w-9 h-9 flex items-center justify-center text-muted-foreground"
          aria-label="返回"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="font-display text-[18px] text-primary font-bold">功能反馈</h1>
        <div className="w-9" />
      </header>

      <div className="flex-1 overflow-y-auto pb-8">
        {/* Form card */}
        <div className="mx-4 mt-2 bg-card rounded-2xl p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <MessageCirclePlus className="w-5 h-5 text-primary" />
            <span className="font-display text-base font-semibold text-foreground">提交反馈</span>
          </div>

          {/* Type select */}
          <div className="mb-4">
            <label className="text-sm text-muted-foreground mb-1.5 block">反馈类型</label>
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowTypeSelect((prev) => !prev)}
                className="w-full h-11 px-4 rounded-xl bg-muted/60 border border-transparent focus:border-primary outline-none text-sm text-left flex items-center justify-between transition-colors"
              >
                <span className="text-foreground">{FEEDBACK_TYPE_LABELS[feedbackType]}</span>
                {showTypeSelect ? (
                  <ChevronUp className="w-4 h-4 text-muted-foreground" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-muted-foreground" />
                )}
              </button>
              {showTypeSelect && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-card rounded-xl shadow-lg border border-border overflow-hidden z-10">
                  {FEEDBACK_TYPES.map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => {
                        setFeedbackType(type);
                        setShowTypeSelect(false);
                      }}
                      className={`w-full px-4 h-11 text-left text-sm hover:bg-muted/50 transition-colors ${
                        feedbackType === type ? 'text-primary font-medium' : 'text-foreground'
                      }`}
                    >
                      {FEEDBACK_TYPE_LABELS[type]}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Content */}
          <div className="mb-4">
            <label className="text-sm text-muted-foreground mb-1.5 block">详细描述</label>
            <textarea
              value={content}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setContent(e.target.value)}
              placeholder="请详细描述您的问题或建议..."
              rows={4}
              className="w-full px-4 py-3 rounded-xl bg-muted/60 border border-transparent focus:border-primary focus:bg-background outline-none text-sm transition-colors placeholder:text-muted-foreground/60 resize-none"
            />
          </div>

          {/* Contact */}
          <div className="mb-5">
            <label className="text-sm text-muted-foreground mb-1.5 block">联系方式（选填）</label>
            <input
              type="text"
              value={contact}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setContact(e.target.value)}
              placeholder="手机号或邮箱，方便我们联系您"
              className="w-full h-11 px-4 rounded-xl bg-muted/60 border border-transparent focus:border-primary focus:bg-background outline-none text-sm transition-colors placeholder:text-muted-foreground/60"
            />
          </div>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="w-full h-12 rounded-full text-white font-medium text-base btn-primary-gradient active:scale-[0.98] transition-transform disabled:opacity-60 flex items-center justify-center gap-2"
          >
            <Send className="w-4 h-4" />
            {submitting ? '提交中...' : '提交反馈'}
          </button>
        </div>

        {/* My feedback history */}
        <h2 className="font-display text-[16px] text-primary font-bold mx-4 mt-6 mb-3">
          我的反馈历史
        </h2>
        <div className="px-4 space-y-2">
          {loading ? (
            <div className="text-center text-muted-foreground text-sm py-8">加载中...</div>
          ) : myFeedbacks.length === 0 ? (
            <div className="text-center text-muted-foreground text-sm py-8">暂无反馈记录</div>
          ) : (
            myFeedbacks.map((fb) => (
              <div
                key={fb.id}
                className="bg-card rounded-xl overflow-hidden shadow-sm"
              >
                <button
                  type="button"
                  onClick={() => toggleExpand(fb.id)}
                  className="w-full p-3.5 text-left"
                >
                  <div className="flex items-start justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-pink-light text-primary">
                        {FEEDBACK_TYPE_LABELS[fb.feedbackType]}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${statusClass(fb.status)}`}>
                        {FEEDBACK_STATUS_LABELS[fb.status]}
                      </span>
                    </div>
                    {expandedId === fb.id ? (
                      <ChevronUp className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground mb-1.5">
                    {formatTime(fb.createdAt)}
                  </div>
                  <div className="text-sm text-foreground line-clamp-2">{fb.content}</div>
                </button>

                {expandedId === fb.id && (
                  <div className="px-3.5 pb-3.5 border-t border-border/50 pt-3">
                    <div className="text-sm text-foreground mb-3">{fb.content}</div>
                    {fb.reply && (
                      <div className="bg-muted/40 rounded-xl p-3">
                        <div className="text-xs text-gold font-medium mb-1">官方回复</div>
                        <div className="text-sm text-foreground">{fb.reply}</div>
                        {fb.repliedAt && (
                          <div className="text-xs text-muted-foreground mt-2">
                            {formatTime(fb.repliedAt)}
                          </div>
                        )}
                      </div>
                    )}
                    {fb.contact && (
                      <div className="text-xs text-muted-foreground mt-3">
                        联系方式：{fb.contact}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default FeedbackPage;
