import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

interface AnnouncementDetail {
  id: number;
  title: string;
  content: string;
  isPinned: boolean;
  time: string;
}

const STORAGE_KEY = 'announcements';

const AnnouncementDetailPage: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [item, setItem] = useState<AnnouncementDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let found: AnnouncementDetail | null = null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const list = JSON.parse(raw) as AnnouncementDetail[];
        if (Array.isArray(list)) {
          found = list.find((a) => String(a.id) === id) ?? null;
        }
      }
    } catch {
      found = null;
    }
    setItem(found);
    setLoading(false);
  }, [id]);

  return (
    <div className="h-full overflow-y-auto bg-white">
      <header className="sticky top-0 z-20 flex h-12 items-center justify-between border-b border-gray-100 bg-white px-3">
        <button
          onClick={() => navigate(-1)}
          aria-label="返回"
          className="flex h-9 w-9 items-center justify-center rounded-full text-gray-800 transition active:bg-gray-100"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-base font-semibold text-gray-900">通知详情</h1>
        <div className="h-9 w-9" />
      </header>

      {!loading && item ? (
        <article className="px-5 pt-6">
          <h2 className="text-lg font-bold leading-snug text-black">{item.title}</h2>
          <p className="mt-2 text-[11px] text-gray-400">发布于：{item.time}</p>
          <p className="mt-5 whitespace-pre-wrap text-sm leading-7 text-gray-900">
            {item.content}
          </p>
        </article>
      ) : !loading ? (
        <div className="flex flex-col items-center justify-center pt-32">
          <p className="text-sm text-gray-400">通告不存在</p>
        </div>
      ) : null}
    </div>
  );
};

export default AnnouncementDetailPage;
