import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { X } from 'lucide-react';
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

  const [showPersonality, setShowPersonality] = useState(true);
  const [personality, setPersonality] = useState('');

  const [showAppearance, setShowAppearance] = useState(true);
  const [appearance, setAppearance] = useState('');

  const [showBackground, setShowBackground] = useState(true);
  const [background, setBackground] = useState('');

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
      return;
    }
    if (user.role !== 'admin') {
      toast.error('仅管理员可以编辑角色');
      navigate('/', { replace: true });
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
      setShowSummary(c.showSummary !== false);
      setShowPersonality(c.showPersonality !== false);
      setPersonality(c.personality || '');
      setShowAppearance(c.showAppearance !== false);
      setAppearance(c.appearance || '');
      setShowBackground(c.showBackground !== false);
      setBackground(c.background || '');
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

    setSaving(true);
    const patch: Partial<Character> = {
      name: name.trim(),
      gender,
      tags: Array.from(new Set([...themes, ...orientation, ...identities, ...traits, ...world])),
      visibility,
      summary: summary.trim(),
      showSummary,
      showPersonality,
      personality: personality.trim(),
      showAppearance,
      appearance: appearance.trim(),
      showBackground,
      background: background.trim(),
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
          personality: personality.trim() || undefined,
          appearance: appearance.trim() || undefined,
          background: background.trim() || undefined,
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
    'w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-amber-400';
  const textareaCls =
    'min-h-[150px] w-full overflow-hidden rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-gray-300';
  const switchCls = 'bg-gray-200 data-[state=checked]:bg-amber-400';
  const toggleLabelCls = 'text-xs text-gray-400';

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
  }, [summary, personality, appearance, background, opening]);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 顶部栏 */}
      <header className="sticky top-0 z-20 flex h-12 items-center justify-between border-b border-gray-100 bg-white px-3">
        <button
          onClick={() => navigate(-1)}
          className="px-2 text-sm text-gray-600 active:opacity-60"
        >
          取消
        </button>
        <h1 className="text-base font-semibold text-gray-900">{isEdit ? '编辑角色' : '创建角色'}</h1>
        <button
          onClick={handleSave}
          disabled={saving}
          className="px-2 text-sm font-medium text-amber-500 active:opacity-60 disabled:opacity-50"
        >
          {saving ? '保存中...' : '保存'}
        </button>
      </header>

      <div ref={contentRef} className="space-y-3 px-4 py-4">
        {/* 基本信息卡 */}
        <section className="rounded-2xl bg-white p-4">
          <h2 className="mb-3 text-sm font-bold text-gray-900">基本信息</h2>
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs text-gray-500">角色名称</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="请输入角色名称"
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-gray-500">性别</label>
              <div className="flex gap-2">
                {GENDER.map((label) => {
                  const value = label === '男' ? 'male' : label === '女' ? 'female' : 'both';
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setGender(value)}
                      className={`rounded-full px-4 py-1.5 text-sm transition-colors ${
                        gender === value ? 'bg-amber-100 text-amber-900' : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs text-gray-500">性向（多选，最多3个）</label>
              <div className="flex flex-wrap gap-2">
                {ORIENTATION.map((t) => {
                  const active = orientation.includes(t);
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        if (active) {
                          setOrientation((prev) => prev.filter((x) => x !== t));
                        } else if (orientation.length >= 3) {
                          toast.error('性向最多选3个');
                        } else {
                          setOrientation((prev) => [...prev, t]);
                        }
                      }}
                      className={`rounded-full px-3 py-1.5 text-xs transition-colors ${
                        active ? 'bg-amber-100 text-amber-900' : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      {t}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs text-gray-500">题材（多选，最多4个）</label>
              <div className="flex flex-wrap gap-2">
                {GENRE.map((t) => {
                  const active = themes.includes(t);
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        if (active) {
                          setThemes((prev) => prev.filter((x) => x !== t));
                        } else if (themes.length >= 4) {
                          toast.error('题材最多选4个');
                        } else {
                          setThemes((prev) => [...prev, t]);
                        }
                      }}
                      className={`rounded-full px-3 py-1.5 text-xs transition-colors ${
                        active ? 'bg-amber-100 text-amber-900' : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      {t}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs text-gray-500">角色身份（多选）</label>
              <div className="flex flex-wrap gap-2">
                {IDENTITY.map((t) => {
                  const active = identities.includes(t);
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setIdentities((prev) =>
                          active ? prev.filter((x) => x !== t) : [...prev, t],
                        );
                      }}
                      className={`rounded-full px-3 py-1.5 text-xs transition-colors ${
                        active ? 'bg-amber-100 text-amber-900' : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      {t}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs text-gray-500">性格与外貌（多选）</label>
              <div className="flex flex-wrap gap-2">
                {PERSONALITY_APPEARANCE.map((t) => {
                  const active = traits.includes(t);
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setTraits((prev) =>
                          active ? prev.filter((x) => x !== t) : [...prev, t],
                        );
                      }}
                      className={`rounded-full px-3 py-1.5 text-xs transition-colors ${
                        active ? 'bg-amber-100 text-amber-900' : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      {t}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs text-gray-500">世界观（多选，最多3个）</label>
              <div className="flex flex-wrap gap-2">
                {WORLDVIEW.map((t) => {
                  const active = world.includes(t);
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        if (active) {
                          setWorld((prev) => prev.filter((x) => x !== t));
                        } else if (world.length >= 3) {
                          toast.error('世界观最多选3个');
                        } else {
                          setWorld((prev) => [...prev, t]);
                        }
                      }}
                      className={`rounded-full px-3 py-1.5 text-xs transition-colors ${
                        active ? 'bg-amber-100 text-amber-900' : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      {t}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs text-gray-500">可见性</label>
              <div className="flex gap-2">
                {(['public', 'draft'] as const).map((v) => (
                  <button
                    key={v}
                    onClick={() => setVisibility(v)}
                    className={`rounded-full px-4 py-1.5 text-sm transition-colors ${
                      visibility === v
                        ? 'bg-amber-100 text-amber-900'
                        : 'bg-gray-100 text-gray-500'
                    }`}
                  >
                    {v === 'public' ? '公开' : '草稿'}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="block text-xs text-gray-500">简介</label>
                <div className="flex items-center gap-2">
                  <span className={toggleLabelCls}>对外展示</span>
                  <Switch
                    checked={showSummary}
                    onCheckedChange={setShowSummary}
                    className={switchCls}
                  />
                </div>
              </div>
              <textarea
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                onInput={handleAutoGrow}
                placeholder="请输入角色简介"
                className={textareaCls}
              />
            </div>
          </div>
        </section>

        {/* 性格人设 */}
        <section className="rounded-2xl bg-white p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-gray-900">性格人设</h2>
            <div className="flex items-center gap-2">
              <span className={toggleLabelCls}>对外展示</span>
              <Switch
                checked={showPersonality}
                onCheckedChange={setShowPersonality}
                className={switchCls}
              />
            </div>
          </div>
          <textarea
            value={personality}
            onChange={(e) => setPersonality(e.target.value)}
            onInput={handleAutoGrow}
            placeholder="描述角色的性格特征"
            className={`${textareaCls} mt-3`}
          />
        </section>

        {/* 外貌描写 */}
        <section className="rounded-2xl bg-white p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-gray-900">外貌描写</h2>
            <div className="flex items-center gap-2">
              <span className={toggleLabelCls}>对外展示</span>
              <Switch
                checked={showAppearance}
                onCheckedChange={setShowAppearance}
                className={switchCls}
              />
            </div>
          </div>
          <textarea
            value={appearance}
            onChange={(e) => setAppearance(e.target.value)}
            onInput={handleAutoGrow}
            placeholder="描述角色的外貌特征"
            className={`${textareaCls} mt-3`}
          />
        </section>

        {/* 背景故事 */}
        <section className="rounded-2xl bg-white p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-gray-900">背景故事</h2>
            <div className="flex items-center gap-2">
              <span className={toggleLabelCls}>对外展示</span>
              <Switch
                checked={showBackground}
                onCheckedChange={setShowBackground}
                className={switchCls}
              />
            </div>
          </div>
          <textarea
            value={background}
            onChange={(e) => setBackground(e.target.value)}
            onInput={handleAutoGrow}
            placeholder="描述角色的背景故事"
            className={`${textareaCls} mt-3`}
          />
        </section>

        {/* 对话设定卡 */}
        <section className="rounded-2xl bg-white p-4">
          <h2 className="mb-3 text-sm font-bold text-gray-900">对话设定</h2>
          <textarea
            value={opening}
            onChange={(e) => setOpening(e.target.value)}
            onInput={handleAutoGrow}
            placeholder="角色开场白"
            className={textareaCls}
          />
        </section>

        {/* 立绘设置卡：仅 admin 可见 */}
        {user?.role === 'admin' && (
          <section className="rounded-2xl bg-white p-4">
            <h2 className="mb-3 text-sm font-bold text-gray-900">立绘设置</h2>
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
              className="mb-2 w-full rounded-xl bg-amber-500 py-2.5 text-sm font-medium text-white active:scale-[0.99] disabled:opacity-60"
            >
              {portraitUploading ? '上传中…' : '上传本地图片'}
            </button>
            <input
              value={portraitUrl}
              onChange={(e) => setPortraitUrl(e.target.value)}
              placeholder="或粘贴图片URL"
              className={inputCls}
            />
            {/* 立绘预览 */}
            <div className="mx-auto mt-3 flex aspect-[9/16] w-full max-w-sm items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-gray-300 bg-gray-50">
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
                  <span className="mt-0.5 text-[11px]">输入 URL 后在此预览</span>
                </div>
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};

export default CharacterEditPage;
