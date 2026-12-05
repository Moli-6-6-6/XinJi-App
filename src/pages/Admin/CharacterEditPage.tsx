import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ChevronLeft, X } from 'lucide-react';
import { toast } from 'sonner';
import { characterApi } from '@/api';
import type { Character } from '@shared/api.interface';
import { Switch } from '@/components/ui/switch';
import { useAuth } from '@/contexts/AuthContext';
import { PORTRAIT_COMPRESS_OPTIONS, uploadImage } from '@/lib/upload';
import { GENDER, GENRE, IDENTITY, ORIENTATION, PERSONALITY_APPEARANCE, WORLDVIEW } from '@/constants/tags';

const CharacterEditPage = () => {
  const params = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();

  const id = params.id || searchParams.get('id') || '';
  const isEdit = !!id;

  const [name, setName] = useState('');
  const [gender, setGender] = useState<'male' | 'female' | 'both'>('male');
  const [orientation, setOrientation] = useState<string[]>([]);
  const [themes, setThemes] = useState<string[]>([]);
  const [identities, setIdentities] = useState<string[]>([]);
  const [traits, setTraits] = useState<string[]>([]);
  const [world, setWorld] = useState<string[]>([]);
  const [visibility, setVisibility] = useState<'public' | 'draft'>('public');
  const [summary, setSummary] = useState('');
  const [showSummary, setShowSummary] = useState(true);
  const [cardTags, setCardTags] = useState('');
  // 各标签分组的展开状态，默认全部收起
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const toggleGroup = (key: string) => {
    setExpandedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };
  // 收起时展示前 8 个 + 已选中的词，避免看不到自己已选的选项
  const showList = (all: string[], selected: string[], key: string): string[] => {
    if (expandedGroups[key]) return all;
    const head = all.slice(0, 8);
    const extra = all.filter((t) => selected.includes(t) && !head.includes(t));
    return [...head, ...extra];
  };

  const [showPersonality, setShowPersonality] = useState(true);
  const [personality, setPersonality] = useState('');

  const [showAppearance, setShowAppearance] = useState(true);
  const [appearance, setAppearance] = useState('');

  const [showBackground, setShowBackground] = useState(true);
  const [background, setBackground] = useState('');

  // 角色设定：把原来的 性格人设 / 外貌描写 / 背景故事 合并成一段文本编辑
  const [settingText, setSettingText] = useState('');

  const [opening, setOpening] = useState('');
  const [portraitUrl, setPortraitUrl] = useState('');
  const [portraitUploading, setPortraitUploading] = useState(false);
  const portraitFileRef = useRef<HTMLInputElement | null>(null);

  const handlePortraitFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPortraitUploading(true);
    try {
      const url = await uploadImage(file, PORTRAIT_COMPRESS_OPTIONS, 'portrait');
      setPortraitUrl(url);
      toast.success('图片已上传');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '上传失败');
    } finally {
      setPortraitUploading(false);
      e.target.value = '';
    }
  };

  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) {
      navigate('/login', { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    const fill = (c: Character) => {
      if (cancelled) return;
      setName(c.name || '');
      setGender(c.gender === 'female' ? 'female' : c.gender === 'both' ? 'both' : 'male');
      const tagList = Array.isArray(c.tags) ? c.tags : [];
      setOrientation(ORIENTATION.filter((t) => tagList.includes(t)).slice(0, 3));
      setThemes(GENRE.filter((t) => tagList.includes(t)));
      setIdentities(IDENTITY.filter((t) => tagList.includes(t)));
      setTraits(PERSONALITY_APPEARANCE.filter((t) => tagList.includes(t)));
      setWorld(WORLDVIEW.filter((t) => tagList.includes(t)).slice(0, 3));
      setVisibility(c.visibility === 'draft' ? 'draft' : 'public');
      setSummary(c.summary || '');
      setCardTags(String((c as any).cardTags || ''));
      setShowSummary(c.showSummary !== false);
      setShowPersonality(c.showPersonality !== false);
      setPersonality(c.personality || '');
      setShowAppearance(c.showAppearance !== false);
      setAppearance(c.appearance || '');
      setShowBackground(c.showBackground !== false);
      setBackground(c.background || '');
      setSettingText(
        [
          c.personality ? `【性格】${c.personality}` : '',
          c.appearance ? `【外貌】${c.appearance}` : '',
          c.background ? `【背景】${c.background}` : '',
        ]
          .filter(Boolean)
          .join('\n\n'),
      );
      setOpening(c.opening || '');
      setPortraitUrl(c.portraitUrl || '');
    };
    // 从服务端读取角色数据
    characterApi
      .detail(id)
      .then((c) => {
        if (cancelled) return;
        fill(c);
      })
      .catch(() => {
        /* ignore */
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const handleSave = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    if (!name.trim()) {
      toast.error('请输入角色名称');
      return;
    }

    const normalizedCardTags = cardTags
      .split(/[,，、\s]+/)
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 3)
      .join(',');

    setSaving(true);
    const patch: Partial<Character> = {
      name: name.trim(),
      gender,
      tags: Array.from(new Set([...themes, ...orientation, ...identities, ...traits, ...world])),
      visibility,
      summary: summary.trim(),
      cardTags: normalizedCardTags,
      showSummary,
      showPersonality,
      personality: settingText.trim(),
      showAppearance,
      appearance: '',
      showBackground,
      background: '',
      opening: opening.trim(),
      portraitUrl: portraitUrl.trim() || undefined,
    };

    try {
      if (isEdit) {
        await characterApi.update(String(id), patch);
        toast.success('保存成功');
      } else {
        await characterApi.create({
          name: name.trim(),
          gender,
          tags: patch.tags,
          summary: summary.trim(),
          cardTags: normalizedCardTags || undefined,
          personality: settingText.trim() || undefined,
          appearance: undefined,
          background: undefined,
          opening: opening.trim() || undefined,
          portraitUrl: portraitUrl.trim() || undefined,
          visibility,
          showSummary,
          showPersonality,
          showAppearance,
          showBackground,
        });
        toast.success('角色创建成功');
      }

      if (location.pathname.startsWith('/admin/')) {
        navigate('/admin/characters');
      } else {
        navigate(-1);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '保存失败，请重试');
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    'w-full bg-transparent text-[16px] text-gray-900 placeholder:text-gray-300 focus:outline-none';
  const textareaCls =
    'min-h-[140px] w-full resize-none overflow-hidden bg-transparent p-0 text-[16px] leading-7 text-gray-900 placeholder:text-gray-300 focus:outline-none';
  const switchCls = 'bg-gray-200 data-[state=checked]:bg-gray-900';
  const toggleLabelCls = 'text-[12px] text-gray-400';

  const contentRef = useRef<HTMLDivElement | null>(null);

  const autoGrow = (el: HTMLTextAreaElement) => {
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  };

  const handleAutoGrow = (e: FormEvent<HTMLTextAreaElement>) => {
    autoGrow(e.currentTarget);
  };

  // 数据加载或内容变化后重新计算高度，保证完整展示内容
  useEffect(() => {
    contentRef.current?.querySelectorAll('textarea').forEach(autoGrow);
  }, [summary, settingText, personality, appearance, background, opening]);

  return (
    <div
      className="min-h-screen bg-[#f2f3f5]"
      style={{ marginTop: 'calc(var(--safe-top, 0px) * -1)' }}
    >
      {/* 顶部栏（滚动时贴住安全区，不钻到状态栏下面） */}
      <header
        className="sticky top-0 z-20 flex min-h-14 items-center bg-[#f2f3f5]/95 px-4 backdrop-blur"
        style={{ paddingTop: 'var(--safe-top, 0px)' }}
      >
        <button
          onClick={() => navigate(-1)}
          aria-label="返回"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-gray-900 shadow-sm active:scale-95"
        >
          <ChevronLeft className="h-5 w-5" strokeWidth={2.2} />
        </button>
        <h1 className="flex-1 pr-9 text-center text-[17px] font-semibold text-gray-900">
          {isEdit ? '编辑角色' : '创建角色'}
        </h1>
      </header>

      <div ref={contentRef} className="mx-auto w-full max-w-2xl px-4 pb-36 pt-2">
        <div className="space-y-6">
          {/* 角色名 */}
          <section>
            <h2 className="mb-3 pl-1 text-[17px] font-semibold text-gray-900">角色名</h2>
            <div className="rounded-[22px] bg-white px-5 py-4">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="请填写角色名称"
                className={inputCls}
              />
            </div>
          </section>

          {/* 卡片标签 */}
          <section>
            <h2 className="mb-3 pl-1 text-[17px] font-semibold text-gray-900">
              卡片标签<span className="ml-2 text-[13px] font-normal text-gray-400">最多 3 个，逗号分隔</span>
            </h2>
            <div className="rounded-[22px] bg-white px-5 py-4">
              <input
                value={cardTags}
                onChange={(e) => setCardTags(e.target.value)}
                placeholder="如：温柔奶狗，恶劣，医生"
                maxLength={40}
                className={inputCls}
              />
            </div>
            <p className="mt-2 pl-1 text-[12px] text-gray-400">
              只展示在发现页卡片上，建议每个 2~4 个字
            </p>
          </section>

          {/* 角色简介 */}
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="pl-1 text-[17px] font-semibold text-gray-900">
                角色简介<span className="ml-2 text-[13px] font-normal text-gray-400">选填</span>
              </h2>
              <div className="flex items-center gap-2">
                <span className={toggleLabelCls}>对外展示</span>
                <Switch
                  checked={showSummary}
                  onCheckedChange={setShowSummary}
                  className={switchCls}
                />
              </div>
            </div>
            <div className="rounded-[22px] bg-white px-5 py-4">
              <textarea
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                onInput={handleAutoGrow}
                placeholder="描述角色与用户的相遇场景及背景。将对外展示，请用「你」来称呼用户"
                className={textareaCls}
              />
            </div>
            <p className="mt-2 pl-1 text-[12px] text-gray-400">
              写到「先婚后爱」「霸总」「沙雕」这类词，用户就能在发现页搜到或被筛到
            </p>
          </section>

          {/* 角色设定（合并原来的性格人设 / 外貌描写 / 背景故事） */}
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="pl-1 text-[17px] font-semibold text-gray-900">
                角色设定<span className="ml-2 text-[13px] font-normal text-gray-400">性格 · 外貌 · 身世</span>
              </h2>
              <div className="flex items-center gap-2">
                <span className={toggleLabelCls}>对外展示</span>
                <Switch
                  checked={showPersonality}
                  onCheckedChange={setShowPersonality}
                  className={switchCls}
                />
              </div>
            </div>
            <div className="rounded-[22px] bg-white px-5 py-4">
              <textarea
                value={settingText}
                onChange={(e) => setSettingText(e.target.value)}
                onInput={handleAutoGrow}
                placeholder="性格、外貌、身世、说话风格、跟用户的关系……想被用户搜到的关键词也自然写进来"
                className={`${textareaCls} min-h-[260px]`}
              />
            </div>
          </section>

          {/* 开场白 */}
          <section>
            <h2 className="mb-3 pl-1 text-[17px] font-semibold text-gray-900">开场白</h2>
            <div className="rounded-[22px] bg-white px-5 py-4">
              <textarea
                value={opening}
                onChange={(e) => setOpening(e.target.value)}
                onInput={handleAutoGrow}
                placeholder="作为角色说的第一句话。可使用（）描述动作或场景"
                className={textareaCls}
              />
            </div>
          </section>

          {/* 立绘 */}
          {user && (
            <section>
              <h2 className="mb-3 pl-1 text-[17px] font-semibold text-gray-900">立绘</h2>
              <div className="rounded-[22px] bg-white px-5 py-4">
                <input
                  ref={portraitFileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handlePortraitFile}
                />
                <button
                  type="button"
                  onClick={() => portraitFileRef.current?.click()}
                  disabled={portraitUploading}
                  className="w-full rounded-full bg-gray-900 py-3 text-[14px] font-medium text-white active:scale-[0.99] disabled:opacity-60"
                >
                  {portraitUploading ? '上传中…' : '上传本地图片'}
                </button>
                <p className="mt-2 text-center text-[12px] text-gray-400">
                  请上传9:16尺寸的图片
                </p>
                <div className="mx-auto mt-3 flex aspect-[9/16] w-full max-w-sm items-center justify-center overflow-hidden rounded-2xl bg-gray-100">
                  {portraitUrl.trim() ? (
                    <img
                      src={portraitUrl.trim()}
                      alt="立绘预览"
                      className="h-full w-full object-cover"
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = 'none';
                      }}
                    />
                  ) : (
                    <div className="flex flex-col items-center text-gray-400">
                      <X className="h-8 w-8" strokeWidth={1.5} />
                      <span className="mt-2 text-sm">立绘预览</span>
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}
        </div>
      </div>

      {/* 底部操作栏 */}
      <div
        className="fixed inset-x-0 bottom-0 z-30 border-t border-black/5 bg-white/95 pt-3 backdrop-blur"
        style={{ paddingBottom: 'calc(12px + env(safe-area-inset-bottom))' }}
      >
        <div className="mx-auto flex w-full max-w-2xl items-center gap-3 px-4">
          <div className="flex shrink-0 rounded-full bg-gray-100 p-1">
            {(['public', 'draft'] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setVisibility(v)}
                className={`rounded-full px-4 py-2 text-[13px] font-medium transition-colors ${
                  visibility === v ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'
                }`}
              >
                {v === 'public' ? '公开' : '草稿'}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="h-12 flex-1 rounded-full bg-gray-900 text-[15px] font-semibold text-white transition active:scale-[0.99] disabled:opacity-50"
          >
            {saving ? '保存中…' : isEdit ? '保存' : '发布'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default CharacterEditPage;
