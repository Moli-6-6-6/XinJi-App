import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Bell } from 'lucide-react';
import { toast } from 'sonner';
import { announcementApi, extractErrorMessage } from '@client/src/api/index';
import type { Announcement } from '@shared/api.interface';

const OFFICIAL_MESSAGES_KEY = 'official_messages';

interface LocalOfficialMessage {
  id: string;
  title: string;
  content: string;
  time: string;
  isPinned?: boolean;
}

const loadLocalMessages = (): LocalOfficialMessage[] => {
  try {
    const raw = localStorage.getItem(OFFICIAL_MESSAGES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed as LocalOfficialMessage[];
    return [];
  } catch {
    return [];
  }
};

const AnnouncementListPage: React.FC = () => {
  const navigate = useNavigate();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [localMessages, setLocalMessages] = useState<LocalOfficialMessage[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAnnouncements = useCallback(async () => {
    setLoading(true);
    try {
      const res = await announcementApi.list({ page: 1, pageSize: 50 });
      setAnnouncements(res.items);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadLocal = useCallback(() => {
    try {
      setLocalMessages(loadLocalMessages());
    } catch {
      setLocalMessages([]);
    }
  }, []);

  useEffect(() => {
    loadAnnouncements();
    loadLocal();
  }, [loadAnnouncements, loadLocal]);

  const formatTime = (t: string): string => {
    if (!t) return '';
    if (t === '刚刚') return t;
    try {
      const d = new Date(t);
      if (isNaN(d.getTime())) return t;
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${d.getFullYear()}-${m}-${day}`;
    } catch {
      return t;
    }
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
        <h1 className="font-display text-[18px] text-primary font-bold">官方信息箱</h1>
        <div className="w-9" />
      </header>

      <div className="flex-1 overflow-y-auto pb-8">
        {loading ? (
          <div className="text-center text-muted-foreground text-sm py-8">加载中...</div>
        ) : announcements.length === 0 && localMessages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="w-16 h-16 rounded-full bg-pink-light flex items-center justify-center mb-4">
              <Bell className="w-7 h-7 text-gold" />
            </div>
            <p className="text-muted-foreground text-sm">暂无公告</p>
          </div>
        ) : (
          <div className="px-4 pt-2 space-y-3">
            {localMessages.filter((m) => m.isPinned).map((item) => (
              <div key={item.id} className="bg-card rounded-2xl p-4 shadow-sm border border-foreground/20">
                <div className="flex items-start justify-between mb-2">
                  <h3 className="font-semibold text-foreground text-sm flex-1 pr-2 flex items-center gap-1.5">
                    <span className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-bold text-white rounded-sm" style={{ backgroundColor: '#000000' }}>
                      置顶·官方
                    </span>
                    <span>{item.title}</span>
                  </h3>
                </div>
                <div className="text-xs text-muted-foreground mb-3">
                  {formatTime(item.time)}
                </div>
                <div className="text-sm text-foreground/80 whitespace-pre-wrap leading-relaxed">
                  {item.content}
                </div>
              </div>
            ))}
            {announcements.map((item, idx) => (
              <div key={item.id} className="bg-card rounded-2xl p-4 shadow-sm">
                <div className="flex items-start justify-between mb-2">
                  <h3 className="font-semibold text-foreground text-sm flex-1 pr-2 flex items-center gap-1.5">
                    {idx === 0 && localMessages.filter((m) => m.isPinned).length === 0 && (
                      <span className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-bold text-white rounded-sm" style={{ backgroundColor: '#000000' }}>
                        官方
                      </span>
                    )}
                    <span>{item.title}</span>
                  </h3>
                </div>
                <div className="text-xs text-muted-foreground mb-3">
                  {formatTime(item.createdAt)}
                </div>
                <div className="text-sm text-foreground/80 whitespace-pre-wrap leading-relaxed">
                  {item.content}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default AnnouncementListPage;
