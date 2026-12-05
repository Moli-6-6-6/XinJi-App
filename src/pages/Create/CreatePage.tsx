import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { X } from 'lucide-react';
import { toast } from 'sonner';
import { Switch } from '@client/src/components/ui/switch';
import { Input } from '@client/src/components/ui/input';
import { Textarea } from '@client/src/components/ui/textarea';
import { useAuth } from '@client/src/contexts/AuthContext';
import { characterApi, extractErrorMessage } from '@client/src/api/index';
import { PORTRAIT_COMPRESS_OPTIONS, uploadImage } from '@client/src/lib/upload';
import type { CreateCharacterRequest, Visibility, Character } from '@shared/api.interface';
import { Image } from '@client/src/components/ui/image';

const CreatePage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { user, loading: authLoading } = useAuth();

  const characterId =
    searchParams.get('id') ||
    (location.state as { characterId?: string } | null)?.characterId ||
    '';
  const isEditMode = !!characterId;

  const [name, setName] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [visibility, setVisibility] = useState<Visibility>('public');
  const [summary, setSummary] = useState('');
  const [personality, setPersonality] = useState('');
  const [showSummary, setShowSummary] = useState(true);
  const [showPersonality, setShowPersonality] = useState(true);
  const [appearance, setAppearance] = useState('');
  const [showAppearance, setShowAppearance] = useState(true);
  const [background, setBackground] = useState('');
  const [showBackground, setShowBackground] = useState(true);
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
      setPortraitLoadError(false);
      toast.success('图片已上传');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '上传失败');
    } finally {
      setPortraitUploading(false);
      e.target.value = '';
    }
  };
  const [portraitLoadError, setPortraitLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);

  const tagInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate('/login');
      return;
    }
    if (user.role !== 'admin') {
      toast.error('仅管理员可以创建角色');
      navigate('/', { replace: true });
    }
  }, [authLoading, user, navigate]);

  useEffect(() => {
    if (!isEditMode || !characterId) return;
    let cancelled = false;
    const loadDetail = async () => {
      setDetailLoading(true);
      try {
        const charData = await characterApi.detail(characterId);
        const char: Partial<Character> | null = charData;
        if (cancelled || !char) return;

        const portrait =
          typeof char.portraitUrl === 'string' && char.portraitUrl
            ? char.portraitUrl
            : typeof char.imageUrl === 'string'
              ? char.imageUrl
              : '';

        setName(char.name || '');
        setTags(Array.isArray(char.tags) ? char.tags : []);
        setSummary(char.summary || '');
        setShowSummary(char.showSummary !== false);
        setPersonality(char.personality || '');
        setShowPersonality(char.showPersonality !== false);
        setAppearance(char.appearance || '');
        setShowAppearance(char.showAppearance !== false);
        setBackground(char.background || '');
        setShowBackground(char.showBackground !== false);
        setOpening(char.opening || '');
        setPortraitUrl(portrait);
        setVisibility((char.visibility as Visibility) || 'public');
      } catch (err) {
        toast.error(extractErrorMessage(err));
      } finally {
        if (!cancelled) setDetailLoading(false);
      }
    };
    void loadDetail();
    return () => {
      cancelled = true;
    };
  }, [characterId, isEditMode]);

  const handleAddTag = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const trimmed = tagInput.trim();
      if (trimmed && !tags.includes(trimmed)) {
        setTags([...tags, trimmed]);
        setTagInput('');
      }
    }
  };

  const handleRemoveTag = (tag: string) => {
    setTags(tags.filter((t) => t !== tag));
  };

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error('请输入角色名称');
      return;
    }
    if (!summary.trim()) {
      toast.error('请填写角色简介');
      return;
    }
    if (!user) return;

    setSaving(true);
    try {
      const portrait = portraitUrl.trim();
      const body: CreateCharacterRequest = {
        name: name.trim(),
        tags,
        summary: summary.trim(),
        personality: personality.trim() || undefined,
        appearance: appearance.trim() || undefined,
        background: background.trim() || undefined,
        opening: opening.trim() || undefined,
        portraitUrl: portrait || undefined,
        visibility,
        showSummary,
        showPersonality,
        showAppearance,
        showBackground,
      };

      if (isEditMode && characterId) {
        await characterApi.update(characterId, body as unknown as Partial<Character>);
      } else {
        await characterApi.create(body);
      }

      toast.success(isEditMode ? '保存成功' : '角色创建成功');
      navigate(-1);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || !user) {
    return <div className="w-full h-full bg-background flex items-center justify-center text-muted-foreground text-sm">加载中...</div>;
  }
  if (detailLoading) {
    return <div className="w-full h-full bg-background flex items-center justify-center text-muted-foreground text-sm">加载中...</div>;
  }

  return (
    <div className="w-full h-full bg-background flex flex-col overflow-hidden">
      {/* Top nav */}
      <header className="flex items-center justify-between h-12 px-4 flex-shrink-0 bg-background border-b border-border">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="text-muted-foreground text-sm font-medium hover:text-foreground transition-colors"
        >
          ← 取消
        </button>
        <h1 className="font-display text-[18px] text-primary font-semibold">
          {isEditMode ? '编辑角色' : '创建角色'}
        </h1>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="text-gold text-sm font-bold hover:opacity-80 transition-opacity disabled:opacity-50"
        >
          保存
        </button>
      </header>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto p-4 pb-24">
        {/* 基本信息 */}
        <section className="bg-card rounded-2xl p-4 mb-4 shadow-sm">
          <h2 className="text-primary font-bold text-base mb-4">基本信息</h2>

          <div className="mb-4">
            <label className="block text-sm text-foreground mb-2 font-medium">
              角色名称
            </label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="请输入角色名称"
              className="bg-muted border-0 rounded-xl h-11"
            />
          </div>

          <div className="mb-4">
            <label className="block text-sm text-foreground mb-2 font-medium">
              标签
            </label>
            <div className="bg-muted rounded-xl p-2 flex flex-wrap items-center gap-2 min-h-[44px]">
              {tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-gold-light text-gold-foreground text-xs font-medium"
                >
                  {tag}
                  <button
                    type="button"
                    onClick={() => handleRemoveTag(tag)}
                    className="w-3.5 h-3.5 rounded-full flex items-center justify-center hover:bg-gold/30 transition-colors"
                    aria-label={`删除标签 ${tag}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
              <input
                ref={tagInputRef}
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={handleAddTag}
                placeholder={tags.length === 0 ? '输入#和角色标签，例如：#开朗#乐观#抽象' : ''}
                className="flex-1 min-w-[80px] bg-transparent outline-none text-sm placeholder:text-muted-foreground"
              />
            </div>
          </div>

          <div className="mb-4">
            <label className="block text-sm text-foreground mb-2 font-medium">
              可见性
            </label>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setVisibility('public')}
                className={`flex-1 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  visibility === 'public'
                    ? 'bg-gold-light text-gold-foreground border border-gold'
                    : 'bg-muted text-muted-foreground border border-transparent'
                }`}
              >
                公开
              </button>
              <button
                type="button"
                onClick={() => setVisibility('draft')}
                className={`flex-1 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  visibility === 'draft'
                    ? 'bg-gold-light text-gold-foreground border border-gold'
                    : 'bg-muted text-muted-foreground border border-transparent'
                }`}
              >
                草稿
              </button>
            </div>
          </div>

          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm text-foreground font-medium">
                简介 <span className="text-destructive">*</span>
              </label>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">对外展示</span>
                <Switch
                  checked={showSummary}
                  onCheckedChange={setShowSummary}
                  className="data-[state=checked]:bg-gold"
                />
              </div>
            </div>
            <Textarea
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="一句话介绍你的角色"
              rows={3}
              className="bg-muted border-0 rounded-xl resize-none"
            />
          </div>

          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm text-foreground font-medium">
                性格人设
              </label>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">对外展示</span>
                <Switch
                  checked={showPersonality}
                  onCheckedChange={setShowPersonality}
                  className="data-[state=checked]:bg-gold"
                />
              </div>
            </div>
            <Textarea
              value={personality}
              onChange={(e) => setPersonality(e.target.value)}
              placeholder="描述角色的性格特点..."
              rows={3}
              className="bg-muted border-0 rounded-xl resize-none"
            />
          </div>

          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm text-foreground font-medium">
                外貌描写
              </label>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">对外展示</span>
                <Switch
                  checked={showAppearance}
                  onCheckedChange={setShowAppearance}
                  className="data-[state=checked]:bg-gold"
                />
              </div>
            </div>
            <Textarea
              value={appearance}
              onChange={(e) => setAppearance(e.target.value)}
              placeholder="描述角色的外貌特征..."
              rows={3}
              className="bg-muted border-0 rounded-xl resize-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm text-foreground font-medium">
                背景故事
              </label>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">对外展示</span>
                <Switch
                  checked={showBackground}
                  onCheckedChange={setShowBackground}
                  className="data-[state=checked]:bg-gold"
                />
              </div>
            </div>
            <Textarea
              value={background}
              onChange={(e) => setBackground(e.target.value)}
              placeholder="讲述角色的背景故事..."
              rows={3}
              className="bg-muted border-0 rounded-xl resize-none"
            />
          </div>
        </section>

        {/* 对话设定 */}
        <section className="bg-card rounded-2xl p-4 mb-4 shadow-sm">
          <h2 className="text-primary font-bold text-base mb-4">对话设定</h2>

          <div className="mb-4">
            <label className="block text-sm text-foreground mb-2 font-medium">
              开场白
            </label>
            <Textarea
              value={opening}
              onChange={(e) => setOpening(e.target.value)}
              placeholder="角色第一次开口会说什么..."
              rows={3}
              className="bg-muted border-0 rounded-xl resize-none"
            />
          </div>
        </section>

        <section className="bg-card rounded-2xl p-4 shadow-sm">
          <h2 className="text-primary font-bold text-base mb-4">立绘设置</h2>

          {/* 角色立绘 */}
          <div className="mb-4">
            <label className="block text-sm text-foreground mb-2 font-medium">
              角色立绘
            </label>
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
              className="w-full h-11 rounded-xl bg-rose-500 text-white text-sm font-medium mb-3 active:scale-[0.99] disabled:opacity-60"
            >
              {portraitUploading ? '上传中…' : '上传本地图片'}
            </button>
            <Input
              value={portraitUrl}
              onChange={(e) => {
                setPortraitUrl(e.target.value);
                setPortraitLoadError(false);
              }}
              placeholder="或粘贴图片 URL（https://...）"
              className="bg-muted border-0 rounded-xl h-11 mb-3"
            />
            {portraitUrl.trim() && !portraitLoadError ? (
              <div className="relative w-full aspect-[3/4] rounded-xl overflow-hidden bg-muted">
                <Image
                  src={portraitUrl.trim()}
                  alt="角色立绘预览"
                  className="w-full h-full object-cover"
                  onError={() => setPortraitLoadError(true)}
                />
              </div>
            ) : portraitLoadError ? (
              <div className="w-full aspect-[3/4] rounded-xl border border-border bg-muted/50 flex flex-col items-center justify-center gap-2 text-muted-foreground">
                <X className="w-8 h-8 opacity-50" />
                <span className="text-xs">图片加载失败，请检查 URL</span>
              </div>
            ) : (
              <div className="w-full aspect-[3/4] rounded-xl border-2 border-dashed border-border bg-muted/50 flex flex-col items-center justify-center gap-2 text-muted-foreground">
                <X className="w-8 h-8 opacity-30" />
                <span className="text-sm font-medium">立绘预览</span>
                <span className="text-xs opacity-70">输入 URL 后在此预览</span>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Bottom save button */}
      <div className="fixed bottom-0 left-0 right-0 p-4 pb-[calc(env(safe-area-inset-bottom,0)+16px)] bg-background/95 backdrop-blur-sm border-t border-border">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="w-full h-12 rounded-full text-white font-medium text-base btn-primary-gradient active:scale-[0.98] transition-transform disabled:opacity-60"
        >
          {saving ? '保存中...' : isEditMode ? '保存修改' : '保存角色'}
        </button>
      </div>
    </div>
  );
};

export default CreatePage;
