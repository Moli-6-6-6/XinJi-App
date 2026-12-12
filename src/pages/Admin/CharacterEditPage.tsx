import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Keyboard } from '@capacitor/keyboard';
import { ChevronLeft, X } from 'lucide-react';
import { toast } from 'sonner';
import { characterApi } from '@/api';
import type { Character } from '@shared/api.interface';
import { Switch } from '@/components/ui/switch';
import { useAuth } from '@/contexts/AuthContext';
import { PORTRAIT_COMPRESS_OPTIONS, uploadImage } from '@/lib/upload';
import { GENDER, GENRE, IDENTITY, ORIENTATION, PERSONALITY_APPEARANCE, WORLDVIEW } from '@/constants/tags';

const WORK_TAG_GROUPS = [
  { key: 'world', title: '世界观', tags: WORLDVIEW },
  { key: 'orientation', title: '性向/关系', tags: ORIENTATION },
  { key: 'traits', title: '人设特质', tags: PERSONALITY_APPEARANCE },
  { key: 'genre', title: '剧情套路', tags: GENRE },
];

const VOICE_TONE_GROUPS = [
  {
    label: '日常/反差类',
    tones: ['克制', '温和', '傲娇', '毒舌', '腹黑', '戏谑', '慵懒', '漫不经心', '炸毛'],
  },
  {
    label: '压迫/霸总类',
    tones: ['强势', '冷嘲', '禁欲', '命令式', '疏离', '爹系', '偏执'],
  },
  {
    label: '极致情感类',
    tones: ['宠溺', '蛊惑', '黏人', '哄劝', '危险', '疯批', '病娇'],
  },
];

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
  const [workTags, setWorkTags] = useState<string[]>([]);
  const [workTagModalOpen, setWorkTagModalOpen] = useState(false);
  const [draftWorkTags, setDraftWorkTags] = useState<string[]>([]);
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

  // 说话方式（结构化，下拉选择）
  const [voiceTone, setVoiceTone] = useState('克制');
  const [voiceCatch, setVoiceCatch] = useState('嗯、说');
  const [voiceDirty, setVoiceDirty] = useState(1);
  const [voiceExplicit, setVoiceExplicit] = useState(1);
  const [voiceInit, setVoiceInit] = useState<'low' | 'mid' | 'high'>('mid');
  const [sections, setSections] = useState({ appearance: '', personality: '', background: '' });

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
      setWorkTags(
        Array.from(
          new Set(
            String(c.workTags || '')
              .split(/[,，、]/)
              .map((tag) => tag.trim())
              .filter(Boolean),
          ),
        ).slice(0, 10),
      );
      setShowSummary(c.showSummary !== false);
      // 「对外展示」只有一个开关，管的是「角色设定」整块：
      // 之前只回填 showPersonality，导致外貌/背景各自存的 1 仍然对外展示。
      const showSection = c.showPersonality !== false;
      setShowPersonality(showSection);
      setPersonality(c.personality || '');
      setShowAppearance(showSection);
      setAppearance(c.appearance || '');
      setShowBackground(showSection);
      setBackground(c.background || '');

      // 结构化的三段：老数据可能把【性格】【外貌】【背景】都塞在 personality 里，这里拆开
      const legacy = String(c.personality || '');
      const pick = (label: string, nextLabel?: string): string => {
        const i = legacy.indexOf(label);
        if (i < 0) return '';
        const rest = legacy.slice(i + label.length);
        const end = nextLabel ? rest.indexOf(nextLabel) : -1;
        return (end >= 0 ? rest.slice(0, end) : rest).trim();
      };
      setSections({
        personality: legacy.includes('【性格】') ? pick('【性格】', '【外貌】') : legacy,
        appearance: String(c.appearance || '') || pick('【外貌】', '【背景】'),
        background: String(c.background || '') || pick('【背景】'),
      });
      // 说话方式：优先用已保存的 voice
      try {
        const v: any = typeof (c as any).voice === 'string' ? JSON.parse((c as any).voice) : (c as any).voice;
        if (v) {
          if (v.tone) setVoiceTone(String(v.tone));
          if (Array.isArray(v.catchphrases) && v.catchphrases.length) setVoiceCatch(v.catchphrases.join('、'));
          if (typeof v.dirtyBase === 'number') setVoiceDirty(v.dirtyBase);
          if (typeof v.explicitBase === 'number') setVoiceExplicit(v.explicitBase);
          if (v.initiative === 'low' || v.initiative === 'mid' || v.initiative === 'high') setVoiceInit(v.initiative);
        }
      } catch {
        /* 忽略脏数据 */
      }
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

  // 「对外展示」是「角色设定」整块的开关：
  // 性格 / 外貌 / 背景故事必须一起开、一起关，否则关掉后另外两段仍会展示给用户。
  const handleShowSectionChange = (value: boolean) => {
    setShowPersonality(value);
    setShowAppearance(value);
    setShowBackground(value);
  };

  const openWorkTagModal = () => {
    setDraftWorkTags(workTags);
    setWorkTagModalOpen(true);
  };

  const toggleDraftWorkTag = (tag: string) => {
    if (draftWorkTags.includes(tag)) {
      setDraftWorkTags((prev) => prev.filter((item) => item !== tag));
      return;
    }
    if (draftWorkTags.length >= 10) {
      toast.error('最多只能选择10个作品标签');
      return;
    }
    setDraftWorkTags((prev) => [...prev, tag]);
  };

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
    const normalizedWorkTags = workTags.slice(0, 10).join(',');

    setSaving(true);
    const patch: Partial<Character> = {
      name: name.trim(),
      gender,
      tags: Array.from(new Set([...themes, ...orientation, ...identities, ...traits, ...world])),
      visibility,
      summary: summary.trim(),
      cardTags: normalizedCardTags,
      workTags: normalizedWorkTags,
      showSummary,
      showPersonality,
      personality: sections.personality.trim(),
      showAppearance,
      appearance: sections.appearance.trim(),
      showBackground,
      background: sections.background.trim(),
      opening: opening.trim(),
      portraitUrl: portraitUrl.trim() || undefined,
    };

    try {
      let savedId = String(id || '');
      if (isEdit) {
        await characterApi.update(String(id), patch);
        toast.success('保存成功');
      } else {
        const created: any = await characterApi.create({
          name: name.trim(),
          gender,
          tags: patch.tags,
          summary: summary.trim(),
          cardTags: normalizedCardTags || undefined,
          workTags: normalizedWorkTags,
          personality: sections.personality.trim() || undefined,
          appearance: sections.appearance.trim() || undefined,
          background: sections.background.trim() || undefined,
          opening: opening.trim() || undefined,
          portraitUrl: portraitUrl.trim() || undefined,
          visibility,
          showSummary,
          showPersonality,
          showAppearance,
          showBackground,
        });
        savedId = String(created?.id || '');
        toast.success('角色创建成功');
      }

      // 说话方式：结构化字段单独保存
      if (savedId) {
        await fetch(`/api/admin/characters/${encodeURIComponent(savedId)}/voice`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({
            tone: voiceTone,
            catchphrases: voiceCatch
              .split(/[、,，\s]+/)
              .map((x) => x.trim())
              .filter(Boolean)
              .slice(0, 5),
            dirtyBase: voiceDirty,
            explicitBase: voiceExplicit,
            initiative: voiceInit,
          }),
        }).catch(() => {});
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
  // 用 CSS 原生 field-sizing: content 让文本域随内容自然长高（Edge/Chrome 123+ 支持），
  // 不再用 JS 反复改 height：既能完整展示内容，又不会出现每敲一个字就重排、跳动的问题。
  // 不支持的浏览器会保留 min-height 并由 textarea 自己滚动。
  const textareaBaseCls =
    'block w-full resize-none bg-transparent p-0 text-[16px] leading-7 text-gray-900 placeholder:text-gray-300 focus:outline-none [field-sizing:content]';
  const textareaCls = `${textareaBaseCls} min-h-[140px]`;
  const textareaShortCls = `${textareaBaseCls} min-h-[120px]`;
  const switchCls = 'bg-gray-200 data-[state=checked]:bg-gray-900';
  const toggleLabelCls = 'text-[12px] text-gray-400';

  const [kbHeight, setKbHeight] = useState(0);

  // 键盘弹出时给容器底部留出高度：
  // 不留的话 WebView 为了露出被挡住的输入框，会把整页往上滚，顶部栏就被顶飞了。
  useEffect(() => {
    let showHandle: { remove: () => void } | null = null;
    let hideHandle: { remove: () => void } | null = null;
    void (async () => {
      try {
        showHandle = await Keyboard.addListener('keyboardWillShow', (info) => {
          setKbHeight(Number(info.keyboardHeight || 0));
        });
        hideHandle = await Keyboard.addListener('keyboardWillHide', () => {
          setKbHeight(0);
        });
      } catch {
        // 普通浏览器没有原生键盘插件，交给浏览器自己处理
      }
    })();
    return () => {
      try {
        showHandle?.remove();
      } catch {
        /* ignore */
      }
      try {
        hideHandle?.remove();
      } catch {
        /* ignore */
      }
    };
  }, []);

  // 阻止输入事件冒泡到外层滚动容器，滚动只交给输入框自己 / 浏览器原生处理
  const stopEditEvent = (e: React.SyntheticEvent) => e.stopPropagation();

  return (
    // 滚动容器保持 h-full：它就是应用视口高度（#root 为 100%，已扣掉安全区）。
    // 不要换成 100dvh —— 手机上会多出一个安全区的高度，变成"外层还能再滚一点"的双层滚动。
    <div
      className="h-full min-h-0 overflow-y-auto overscroll-contain bg-[#f2f3f5]"
      style={kbHeight > 0 ? { paddingBottom: kbHeight } : undefined}
    >
      {/* 顶部栏 */}
      <header className="sticky top-0 z-20 flex h-14 items-center bg-[#f2f3f5] px-4">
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

      <div className="mx-auto w-full max-w-2xl px-4 pb-36 pt-2">
        <div className="space-y-6">
          {/* 角色名 */}
          <section>
            <h2 className="mb-3 pl-1 text-[17px] font-semibold text-gray-900">角色名</h2>
            <div className="rounded-[22px] bg-white px-5 py-4">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                onFocus={stopEditEvent}
                onInput={stopEditEvent}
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
                onFocus={stopEditEvent}
                onInput={stopEditEvent}
                placeholder="如：温柔奶狗，恶劣，医生"
                maxLength={40}
                className={inputCls}
              />
            </div>
            <button
              type="button"
              onClick={openWorkTagModal}
              className="mt-3 w-full rounded-[22px] bg-white px-5 py-4 text-left active:scale-[0.99]"
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="text-[15px] font-medium text-gray-900">
                  作品标签<span className="ml-2 text-[12px] font-normal text-gray-400">{workTags.length}/10</span>
                </span>
                <span className="text-[13px] text-amber-600">添加标签</span>
              </div>
              {workTags.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {workTags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-amber-300 px-3 py-1 text-[13px] text-amber-700"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              ) : (
                <span className="text-[14px] text-gray-300">点击选择世界观、性向/关系、人设特质、剧情套路标签</span>
              )}
            </button>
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
                onFocus={stopEditEvent}
                onInput={stopEditEvent}
                placeholder="描述角色与用户的相遇场景及背景。将对外展示，请用「你」来称呼用户"
                className={textareaCls}
              />
            </div>
            <p className="mt-2 pl-1 text-[12px] text-gray-400">
              写到「先婚后爱」「霸总」「沙雕」这类词，用户就能在发现页搜到或被筛到
            </p>
          </section>

          {/* 说话方式（下拉选择，决定角色怎么说话） */}
          <section>
            <h2 className="mb-3 pl-1 text-[17px] font-semibold text-gray-900">
              说话方式<span className="ml-2 text-[13px] font-normal text-gray-400">决定他说话的语气和尺度</span>
            </h2>
            <div className="space-y-4 rounded-[22px] bg-white px-5 py-4">
              <div>
                <label className="mb-1 block text-[13px] font-medium text-gray-700">语气</label>
                <select
                  value={voiceTone}
                  onChange={(e) => setVoiceTone(e.target.value)}
                  className="w-full rounded-xl bg-[#f5f6f7] px-3 py-2.5 text-[15px] text-gray-900 focus:outline-none"
                >
                  {VOICE_TONE_GROUPS.map((group) => (
                    <optgroup key={group.label} label={group.label}>
                      {group.tones.map((tone) => (
                        <option key={tone} value={tone}>{tone}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <p className="mt-1 text-[12px] text-gray-400">按分类选择他的核心语气，保存后会在聊天中持续生效</p>
              </div>

              <div>
                <label className="mb-1 block text-[13px] font-medium text-gray-700">口头禅</label>
                <input
                  value={voiceCatch}
                  onChange={(e) => setVoiceCatch(e.target.value)}
                  onFocus={stopEditEvent}
                  onInput={stopEditEvent}
                  placeholder="嗯、说、行"
                  className="w-full rounded-xl bg-[#f5f6f7] px-3 py-2.5 text-[15px] text-gray-900 placeholder:text-gray-300 focus:outline-none"
                />
                <p className="mt-1 text-[12px] text-gray-400">他常挂嘴边的词，用顿号分开，最多 5 个</p>
              </div>

              <div>
                <label className="mb-1 block text-[13px] font-medium text-gray-700">粗口程度</label>
                <select
                  value={voiceDirty}
                  onChange={(e) => setVoiceDirty(Number(e.target.value))}
                  className="w-full rounded-xl bg-[#f5f6f7] px-3 py-2.5 text-[15px] text-gray-900 focus:outline-none"
                >
                  <option value={0}>0 · 不说脏话</option>
                  <option value={1}>1 · 偶尔一句</option>
                  <option value={2}>2 · 情动或生气时说</option>
                  <option value={3}>3 · 张口就骂</option>
                </select>
                <p className="mt-1 text-[12px] text-gray-400">0 不说脏话 ｜ 1 偶尔 ｜ 2 情动时说 ｜ 3 张口就骂</p>
              </div>

              <div>
                <label className="mb-1 block text-[13px] font-medium text-gray-700">露骨程度</label>
                <select
                  value={voiceExplicit}
                  onChange={(e) => setVoiceExplicit(Number(e.target.value))}
                  className="w-full rounded-xl bg-[#f5f6f7] px-3 py-2.5 text-[15px] text-gray-900 focus:outline-none"
                >
                  <option value={0}>0 · 只写氛围</option>
                  <option value={1}>1 · 点到为止</option>
                  <option value={2}>2 · 直呼部位</option>
                  <option value={3}>3 · 细节全写</option>
                </select>
                <p className="mt-1 text-[12px] text-gray-400">0 只写氛围 ｜ 1 点到为止 ｜ 2 直呼部位 ｜ 3 细节全写</p>
              </div>

              <div>
                <label className="mb-1 block text-[13px] font-medium text-gray-700">主动性</label>
                <select
                  value={voiceInit}
                  onChange={(e) => setVoiceInit(e.target.value as 'low' | 'mid' | 'high')}
                  className="w-full rounded-xl bg-[#f5f6f7] px-3 py-2.5 text-[15px] text-gray-900 focus:outline-none"
                >
                  <option value="low">低 · 等你开口</option>
                  <option value="mid">中 · 偶尔找话题</option>
                  <option value="high">高 · 主动追问、吃醋、发难</option>
                </select>
                <p className="mt-1 text-[12px] text-gray-400">低：等你开口 ｜ 中：偶尔找话题 ｜ 高：主动追问、吃醋、发难</p>
              </div>
            </div>
          </section>

          {/* 角色设定：外貌 / 性格 / 背景故事（选填） */}
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="pl-1 text-[17px] font-semibold text-gray-900">
                角色设定<span className="ml-2 text-[13px] font-normal text-gray-400">性格 · 外貌 · 身世</span>
              </h2>
              <div className="flex items-center gap-2">
                <span className={toggleLabelCls}>对外展示</span>
                <Switch
                  checked={showPersonality}
                  onCheckedChange={handleShowSectionChange}
                  className={switchCls}
                />
              </div>
            </div>
            <p className="mb-3 pl-1 text-[12px] text-gray-400">
              关闭后，性格 / 外貌 / 背景故事都不会展示给用户
            </p>

            <div className="space-y-4 rounded-[22px] bg-white px-5 py-4">
              <div>
                <label className="mb-1 block text-[13px] font-medium text-gray-700">【外貌】</label>
                <textarea
                  value={sections.appearance}
                  onChange={(e) => setSections((s) => ({ ...s, appearance: e.target.value }))}
                  onFocus={stopEditEvent}
                  onInput={stopEditEvent}
                  placeholder="例：冷白皮，骨相凌厉，金丝细边眼镜，薄唇"
                  className={textareaShortCls}
                />
                <p className="mt-1 text-[12px] text-gray-400">可以不填。写他的长相、穿着、体态</p>
              </div>

              <div>
                <label className="mb-1 block text-[13px] font-medium text-gray-700">【性格】</label>
                <textarea
                  value={sections.personality}
                  onChange={(e) => setSections((s) => ({ ...s, personality: e.target.value }))}
                  onFocus={stopEditEvent}
                  onInput={stopEditEvent}
                  placeholder="例：外表克制冷傲，内里偏执、控制欲强，喜欢看猎物求饶"
                  className={textareaShortCls}
                />
                <p className="mt-1 text-[12px] text-gray-400">可以不填。写他的脾气、习惯、对用户的态度</p>
              </div>

              <div>
                <label className="mb-1 block text-[13px] font-medium text-gray-700">【背景故事】</label>
                <textarea
                  value={sections.background}
                  onChange={(e) => setSections((s) => ({ ...s, background: e.target.value }))}
                  onFocus={stopEditEvent}
                  onInput={stopEditEvent}
                  placeholder="例：秦家这一代最年轻的掌权人，把你养在身边，看着你长大"
                  className={textareaShortCls}
                />
                <p className="mt-1 text-[12px] text-gray-400">可以不填。写他的身世、和你的关系、发生过什么</p>
              </div>
            </div>
          </section>

          {/* 开场白 */}
          <section>
            <h2 className="mb-3 pl-1 text-[17px] font-semibold text-gray-900">开场白</h2>
            <div className="rounded-[22px] bg-white px-5 py-4">
              <textarea
                value={opening}
                onChange={(e) => setOpening(e.target.value)}
                onFocus={stopEditEvent}
                onInput={stopEditEvent}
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

      {/* 作品标签选择弹窗 */}
      {workTagModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50"
          onClick={() => setWorkTagModalOpen(false)}
        >
          <div
            className="flex max-h-[78vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white p-4"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            onTouchMove={(e) => e.stopPropagation()}
            onTouchEnd={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-gray-900">
                作品标签<span className="ml-2 text-xs font-normal text-gray-400">已选 {draftWorkTags.length}/10</span>
              </h3>
              <button
                type="button"
                onClick={() => setWorkTagModalOpen(false)}
                className="p-1 text-gray-400"
                aria-label="关闭"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1 [scrollbar-gutter:stable] [touch-action:pan-y]"
              style={{ WebkitOverflowScrolling: 'touch' }}
            >
              {WORK_TAG_GROUPS.map((group) => (
                <div key={group.key}>
                  <p className="mb-1 text-xs text-gray-500">{group.title}</p>
                  <div className="mb-4 flex flex-wrap gap-1.5">
                    {group.tags.map((tag) => {
                      const active = draftWorkTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleDraftWorkTag(tag)}
                          className={`rounded-full px-2.5 py-1 text-xs transition-colors ${
                            active ? 'bg-amber-100 text-amber-900' : 'bg-gray-100 text-gray-500'
                          }`}
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-2 flex flex-shrink-0 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setWorkTagModalOpen(false)}
                className="flex-1 rounded-full bg-gray-100 py-2.5 text-sm text-gray-600"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  setWorkTags(draftWorkTags);
                  setWorkTagModalOpen(false);
                }}
                className="flex-1 rounded-full bg-amber-500 py-2.5 text-sm font-medium text-white active:scale-[0.99]"
              >
                确定
              </button>
            </div>
          </div>
        </div>
      )}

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
