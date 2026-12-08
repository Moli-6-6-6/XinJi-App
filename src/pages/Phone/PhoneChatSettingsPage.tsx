import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@client/src/contexts/AuthContext';

const BG_PRESETS = [
  { key: 'default', label: '默认', color: '#ededed' },
  { key: 'warm', label: '暖白', color: '#f7efe6' },
  { key: 'green', label: '豆绿', color: '#e8f1e6' },
  { key: 'pink', label: '浅粉', color: '#fbe9ee' },
  { key: 'blue', label: '雾蓝', color: '#e6eef7' },
  { key: 'night', label: '夜间', color: '#1f2430' },
];

const CUSTOM_BG_KEY = 'chat_bg_custom';
const MAX_BG_BYTES = 100 * 1024;

/** Canvas 压缩：最大宽度 1080，逐级降质量，尽量控制在 100KB 内 */
function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('图片解析失败'));
      img.onload = () => {
        try {
          let width = Math.min(1080, img.width || 1080);
          let quality = 0.72;
          let data = '';
          for (let attempt = 0; attempt < 6; attempt++) {
            const scale = width / (img.width || width);
            const height = Math.max(1, Math.round((img.height || width) * scale));
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(width);
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            if (!ctx) throw new Error('不支持图片处理');
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            data = canvas.toDataURL('image/jpeg', quality);
            // base64 长度约等于字节数 * 4/3
            if (data.length <= (MAX_BG_BYTES * 4) / 3) break;
            if (quality > 0.4) quality -= 0.12;
            else width = Math.max(480, Math.round(width * 0.75));
          }
          resolve(data);
        } catch (err) {
          reject(err instanceof Error ? err : new Error('压缩失败'));
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

// 使用说明文案
const USAGE_TEXT = [
  '扣费规则说明：',
  '1. 用户每次发送一条消息，获得角色回复后，将进行一次扣费，每次扣 1 币。',
  '2. 角色主动发出的手机消息不会扣费。',
].join('\n');

interface Msg {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

const pad2 = (n: number) => String(n).padStart(2, '0');

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const hm = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  if (d.toDateString() === now.toDateString()) return hm;
  return `${d.getMonth() + 1}月${d.getDate()}日 ${hm}`;
}

function readable(content: string): string {
  return String(content || '')
    .replace(/^\[\[transfer\]\]([^|]*)\|?(.*)$/, (_s, amt, note) => `[转账 ${amt} 元${note ? `，备注：${note}` : ''}]`)
    .replace(/^\[\[file\]\]([^|]*)\|?(.*)$/, (_s, name) => `[文件：${name}]`)
    .replace(/^\[\[notice\]\](.*)$/, (_s, text) => text);
}

export default function PhoneChatSettingsPage() {
  const { characterId } = useParams<{ characterId: string }>();
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();

  const [bgOpen, setBgOpen] = useState(false);
  const [bgKey, setBgKey] = useState('default');
  const [searchOpen, setSearchOpen] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [messages, setMessages] = useState<Msg[]>([]);
  const [exportOpen, setExportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [usageOpen, setUsageOpen] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [customBg, setCustomBg] = useState('');
  const [compressing, setCompressing] = useState(false);
  const bgFileRef = useRef<HTMLInputElement | null>(null);
  const userRef = useRef(user);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    if (!characterId) return;
    if (!userRef.current) {
      navigate('/login', { replace: true });
      return;
    }
    try {
      const saved = localStorage.getItem(`phone_bg_${characterId}`);
      if (saved) setBgKey(saved);
      setCustomBg(localStorage.getItem(CUSTOM_BG_KEY) || '');
    } catch {
      /* ignore */
    }
  }, [characterId, navigate]);

  const handlePickBg = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.error('请选择图片文件');
      return;
    }
    setCompressing(true);
    try {
      const data = await compressImage(file);
      try {
        localStorage.setItem(CUSTOM_BG_KEY, data);
      } catch {
        toast.error('图片太大，保存失败，换一张小一点的吧');
        return;
      }
      setCustomBg(data);
      toast.success('自定义背景已保存');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '设置失败');
    } finally {
      setCompressing(false);
    }
  };

  const clearCustomBg = () => {
    try {
      localStorage.removeItem(CUSTOM_BG_KEY);
    } catch {
      /* ignore */
    }
    setCustomBg('');
    toast.success('已恢复默认背景');
  };

  useEffect(() => {
    if (!characterId) return;
    if (!searchOpen) return;
    void (async () => {
      try {
        const res = await fetch(`/api/chats/${encodeURIComponent(characterId)}?channel=phone`, {
          credentials: 'same-origin',
        });
        if (!res.ok) return;
        const data = await res.json().catch(() => ({}));
        setMessages(Array.isArray(data.messages) ? data.messages : []);
      } catch {
        /* ignore */
      }
    })();
  }, [characterId, searchOpen]);

  const changeBg = (key: string) => {
    setBgKey(key);
    try {
      localStorage.setItem(`phone_bg_${characterId}`, key);
      // 选了预设背景就清掉自定义，避免两者叠在一起
      localStorage.removeItem(CUSTOM_BG_KEY);
    } catch {
      /* ignore */
    }
    setCustomBg('');
    setBgOpen(false);
    toast.success('聊天背景已更新');
  };

  const handleClear = async () => {
    try {
      await fetch(`/api/chats/${encodeURIComponent(String(characterId))}?channel=phone`, {
        method: 'DELETE',
        credentials: 'same-origin',
      });
      setClearOpen(false);
      toast.success('聊天记录已清空');
    } catch {
      toast.error('清空失败');
    }
  };

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const res = await fetch(
        `/api/chats/${encodeURIComponent(String(characterId))}/export?channel=phone`,
        { method: 'POST', credentials: 'same-origin' },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || '导出失败');
      const blob = new Blob([String(data.text || '')], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `聊天记录-${new Date().toISOString().slice(0, 10)}.txt`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setExportOpen(false);
      void refreshUser();
      toast.success(`已导出并清空记录（扣除 ${data.cost || 500} 币）`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '导出失败');
    } finally {
      setExporting(false);
    }
  };

  const filtered = keyword.trim()
    ? messages.filter((m) => readable(m.content).includes(keyword.trim()))
    : [];

  const rows = [
    { label: '设置聊天背景', onClick: () => setBgOpen(true) },
    { label: '查找聊天记录', onClick: () => setSearchOpen(true) },
    { label: '清空聊天记录', danger: true, onClick: () => setClearOpen(true) },
    { label: '导出聊天记录', onClick: () => setExportOpen(true) },
    { label: '使用说明', onClick: () => setUsageOpen(true) },
  ];

  return (
    <div className="fixed inset-0 flex flex-col bg-[#f5f5f5]">
      <header
        className="flex items-center gap-2 border-b border-black/5 bg-[#f5f5f5] px-3 pb-2"
        style={{ paddingTop: 'calc(var(--safe-top, 0px) + 12px)' }}
      >
        <button type="button" onClick={() => navigate(-1)} aria-label="返回" className="p-1">
          <ArrowLeft className="h-6 w-6 text-gray-800" />
        </button>
        <h1 className="text-base font-semibold text-gray-900">聊天设置</h1>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mt-3 bg-white">
          {rows.map((row) => (
            <button
              key={row.label}
              type="button"
              onClick={row.onClick}
              className={`flex w-full items-center justify-between border-b border-gray-100 px-4 py-4 text-left text-[15px] active:bg-gray-50 ${
                row.danger ? 'text-red-500' : 'text-gray-800'
              }`}
            >
              {row.label}
              <span className="text-gray-300">›</span>
            </button>
          ))}
        </div>
      </div>

      {/* 背景 */}
      {bgOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-6"
          onClick={() => setBgOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-900">设置聊天背景</h3>
              <button type="button" onClick={() => setBgOpen(false)} aria-label="关闭">
                <X className="h-5 w-5 text-gray-400" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {BG_PRESETS.map((bg) => (
                <button
                  key={bg.key}
                  type="button"
                  onClick={() => changeBg(bg.key)}
                  className={`flex flex-col items-center gap-1.5 rounded-xl border p-2 ${
                    bgKey === bg.key && !customBg ? 'border-[#07c160]' : 'border-gray-200'
                  }`}
                >
                  <span
                    className="h-12 w-full rounded-lg border border-black/5"
                    style={{ backgroundColor: bg.color }}
                  />
                  <span className="text-[11px] text-gray-600">{bg.label}</span>
                </button>
              ))}

              {/* 自定义背景 */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => bgFileRef.current?.click()}
                  disabled={compressing}
                  className={`flex w-full flex-col items-center gap-1.5 rounded-xl border p-2 ${
                    customBg ? 'border-[#07c160]' : 'border-gray-200'
                  }`}
                >
                  {customBg ? (
                    <img
                      src={customBg}
                      alt="自定义背景"
                      className="h-12 w-full rounded-lg object-cover"
                    />
                  ) : (
                    <span className="flex h-12 w-full items-center justify-center rounded-lg border border-dashed border-gray-300 text-[11px] text-gray-400">
                      {compressing ? '处理中…' : '+ 自定义'}
                    </span>
                  )}
                  <span className="text-[11px] text-gray-600">自定义</span>
                </button>
                {customBg && (
                  <button
                    type="button"
                    aria-label="清除自定义背景"
                    onClick={(e) => {
                      e.stopPropagation();
                      clearCustomBg();
                    }}
                    className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/60 text-[11px] leading-none text-white"
                  >
                    ×
                  </button>
                )}
              </div>
            </div>

            <input
              ref={bgFileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) void handlePickBg(f);
              }}
            />
            <p className="mt-3 text-[11px] leading-5 text-gray-400">
              自定义图片只保存在本机，不会上传服务器。
            </p>
          </div>
        </div>
      )}

      {/* 查找 */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 flex flex-col bg-white">
          <header
            className="flex items-center gap-2 border-b border-gray-100 px-3 pb-2"
            style={{ paddingTop: 'calc(var(--safe-top, 0px) + 12px)' }}
          >
            <button type="button" onClick={() => setSearchOpen(false)} aria-label="返回">
              <ArrowLeft className="h-6 w-6 text-gray-700" />
            </button>
            <input
              autoFocus
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="搜索聊天记录"
              className="min-w-0 flex-1 rounded-full bg-gray-100 px-3 py-2 text-sm outline-none"
            />
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {!keyword.trim() ? (
              <p className="mt-10 text-center text-xs text-gray-400">输入关键词开始查找</p>
            ) : filtered.length === 0 ? (
              <p className="mt-10 text-center text-xs text-gray-400">没有找到相关记录</p>
            ) : (
              filtered.map((m) => (
                <div key={m.id} className="border-b border-gray-50 px-4 py-3">
                  <p className="mb-1 text-[11px] text-gray-400">
                    {m.role === 'user' ? '我' : '对方'} · {formatTime(m.createdAt)}
                  </p>
                  <p className="text-sm text-gray-800">{readable(m.content)}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 清空 */}
      {clearOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-6">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5">
            <h3 className="mb-2 text-center text-base font-bold text-gray-900">清空聊天记录？</h3>
            <p className="text-center text-xs leading-5 text-gray-500">
              清空后无法恢复，且不会影响角色对话页的记录。
            </p>
            <div className="mt-4 flex gap-3">
              <button
                type="button"
                onClick={() => setClearOpen(false)}
                className="h-11 flex-1 rounded-full bg-gray-100 text-sm font-medium text-gray-600"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => void handleClear()}
                className="h-11 flex-1 rounded-full bg-red-500 text-sm font-medium text-white"
              >
                清空
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 导出 */}
      {exportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-6">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5">
            <h3 className="mb-3 text-center text-base font-bold text-gray-900">导出聊天记录</h3>
            <div className="space-y-2 rounded-xl bg-gray-50 p-3 text-xs leading-5 text-gray-600">
              <p>· 每次导出消耗 <span className="font-semibold text-red-500">500 共鸣币</span></p>
              <p>· 导出后会得到一个 txt 文件，保存在你的设备上</p>
              <p>· 为保护隐私，导出成功后服务器会<span className="font-semibold text-red-500">彻底删除</span>这段聊天记录</p>
              <p>· 删除后无法恢复，请确认后再导出</p>
            </div>
            <div className="mt-4 flex gap-3">
              <button
                type="button"
                onClick={() => setExportOpen(false)}
                className="h-11 flex-1 rounded-full bg-gray-100 text-sm font-medium text-gray-600"
              >
                取消
              </button>
              <button
                type="button"
                disabled={exporting}
                onClick={() => void handleExport()}
                className="h-11 flex-1 rounded-full bg-black text-sm font-medium text-white disabled:opacity-60"
              >
                {exporting ? '导出中…' : '确认导出'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 使用说明 */}
      {usageOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-6">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5">
            <h3 className="mb-3 text-center text-base font-bold text-gray-900">使用说明</h3>
            <p className="whitespace-pre-wrap text-sm leading-6 text-gray-600">{USAGE_TEXT}</p>
            <button
              type="button"
              onClick={() => setUsageOpen(false)}
              className="mt-4 w-full rounded-full bg-black py-3 text-sm font-medium text-white"
            >
              我知道了
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
