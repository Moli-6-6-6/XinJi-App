import { useEffect, useState } from 'react';

type Announcement = {
  id: number;
  title: string;
  content: string;
  isPinned: boolean;
  time: string;
};

const STORAGE_KEY = 'announcements';

const defaultAnnouncements: Announcement[] = [
  {
    id: 1,
    title: '欢迎来到心迹共鸣',
    content: '系统更新完毕，欢迎大家体验。',
    isPinned: true,
    time: new Date().toLocaleString('zh-CN', { hour12: false }),
  },
  {
    id: 2,
    title: '万圣节活动预告',
    content: '新角色即将上线，敬请期待。',
    isPinned: false,
    time: new Date().toLocaleString('zh-CN', { hour12: false }),
  },
];

export default function AnnouncementAdmin() {
  const [announcements, setAnnouncements] = useState<Announcement[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw) as Announcement[];
    } catch {
      /* ignore */
    }
    return defaultAnnouncements;
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState<Omit<Announcement, 'id' | 'time'>>({
    title: '',
    content: '',
    isPinned: false,
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(announcements));
    } catch {
      /* ignore */
    }
  }, [announcements]);

  const openCreate = () => {
    setEditingId(null);
    setDraft({ title: '', content: '', isPinned: false });
    setModalOpen(true);
  };

  const openEdit = (item: Announcement) => {
    setEditingId(item.id);
    setDraft({ title: item.title, content: item.content, isPinned: item.isPinned });
    setModalOpen(true);
  };

  const handleSave = () => {
    const now = new Date().toLocaleString('zh-CN', { hour12: false });
    setAnnouncements((current) => {
      if (editingId == null) {
        const nextId = current.length > 0 ? Math.max(...current.map((a) => a.id)) + 1 : 1;
        const created: Announcement = {
          id: nextId,
          title: draft.title.trim() || '未命名通告',
          content: draft.content.trim(),
          isPinned: draft.isPinned,
          time: now,
        };
        return [created, ...current];
      }
      return current.map((a) =>
        a.id === editingId
          ? {
              ...a,
              title: draft.title.trim() || '未命名通告',
              content: draft.content.trim(),
              isPinned: draft.isPinned,
            }
          : a,
      );
    });
    setModalOpen(false);
  };

  const handleDelete = (id: number) => {
    setAnnouncements((current) => current.filter((a) => a.id !== id));
  };

  const togglePin = (id: number) => {
    setAnnouncements((current) =>
      current.map((a) => (a.id === id ? { ...a, isPinned: !a.isPinned } : a)),
    );
  };

  const sorted = [...announcements].sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    return a.id - b.id;
  });

  return (
    <div className="space-y-4 p-4">
      <div className="flex items-center justify-between rounded-xl bg-white p-4 shadow-sm">
        <h2 className="text-lg font-bold text-gray-800">官方通告</h2>
        <button
          type="button"
          onClick={openCreate}
          className="rounded-full bg-red-600 px-4 py-1.5 text-sm text-white"
        >
          + 发布
        </button>
      </div>

      <div className="space-y-3">
        {sorted.map((announcement) => (
          <div
            key={announcement.id}
            className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm"
          >
            <h3 className="mb-2 font-bold text-gray-800">{announcement.title}</h3>
            {announcement.isPinned && (
              <span className="mb-2 inline-block rounded bg-red-100 px-2 py-0.5 text-xs text-red-600">
                置顶
              </span>
            )}
            <p className="mb-3 text-sm text-gray-600 whitespace-pre-wrap">{announcement.content}</p>
            <div className="flex items-center justify-between text-xs text-gray-400">
              <span>{announcement.time}</span>
              <div className="flex gap-4">
                <button
                  type="button"
                  className="text-amber-600"
                  onClick={() => togglePin(announcement.id)}
                >
                  {announcement.isPinned ? '取消置顶' : '置顶'}
                </button>
                <button
                  type="button"
                  className="text-blue-500"
                  onClick={() => openEdit(announcement)}
                >
                  编辑
                </button>
                <button
                  type="button"
                  className="text-red-500"
                  onClick={() => handleDelete(announcement.id)}
                >
                  删除
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="mb-4 text-base font-bold text-gray-800">
              {editingId == null ? '发布通告' : '编辑通告'}
            </h3>
            <div className="space-y-3">
              <input
                type="text"
                value={draft.title}
                onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                placeholder="标题"
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-amber-400 focus:outline-none"
              />
              <textarea
                value={draft.content}
                onChange={(e) => setDraft((d) => ({ ...d, content: e.target.value }))}
                placeholder="内容"
                rows={4}
                className="w-full resize-none rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-amber-400 focus:outline-none"
              />
              <label className="flex items-center justify-between">
                <span className="text-sm text-gray-700">是否置顶</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={draft.isPinned}
                  onClick={() => setDraft((d) => ({ ...d, isPinned: !d.isPinned }))}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    draft.isPinned ? 'bg-amber-500' : 'bg-gray-300'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                      draft.isPinned ? 'translate-x-5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg border border-gray-200 px-4 py-1.5 text-sm text-gray-700"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="rounded-lg bg-amber-500 px-4 py-1.5 text-sm font-semibold text-white"
              >
                保存
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
