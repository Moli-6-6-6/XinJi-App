import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Image as ImageIcon, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@client/src/contexts/AuthContext';
import { Image } from '@client/src/components/ui/image';

const POSTS_KEY = 'community_posts';

interface LocalPost {
  id: string;
  userId: string;
  userNickname: string;
  userAvatarUrl?: string;
  content: string;
  images: string[];
  likeCount: number;
  commentCount: number;
  shareCount: number;
  isLiked: boolean;
  isMine: boolean;
  isOfficial?: boolean;
  createdAt: string;
}

const fileToBase64 = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

// 压缩图片：最长边 1080px、JPEG 0.78，避免 base64 把 localStorage 撑爆
const compressImage = async (file: File): Promise<string> => {
  const dataUrl = await fileToBase64(file);
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return dataUrl;
  try {
    const img = document.createElement('img');
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('load error'));
      img.src = dataUrl;
    });
    const maxEdge = 1080;
    const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return dataUrl;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.78);
  } catch {
    return dataUrl;
  }
};

const CreatePostPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [content, setContent] = useState('');
  const [selectedImages, setSelectedImages] = useState<Array<{ file: File; previewUrl: string; base64?: string }>>([]);
  const [publishing, setPublishing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const MAX_IMAGES = 3;

  useEffect(() => {
    if (!loading && !user) {
      navigate('/login', { replace: true });
    }
  }, [user, loading, navigate]);

  const handleSelectImages = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const remaining = MAX_IMAGES - selectedImages.length;
    if (remaining <= 0) {
      toast.error('最多上传 3 张图片');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    const newFiles = Array.from(files).slice(0, remaining);
    if (files.length > remaining) {
      toast.error('最多上传 3 张图片');
    }
    const newImages = newFiles.map((file) => ({
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    setSelectedImages((prev) => [...prev, ...newImages]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleRemoveImage = (index: number) => {
    setSelectedImages((prev) => {
      const next = [...prev];
      const removed = next.splice(index, 1)[0];
      if (removed) URL.revokeObjectURL(removed.previewUrl);
      return next;
    });
  };

  const handlePublish = async () => {
    const text = content.trim();
    if (!text && selectedImages.length === 0) return;
    if (!user) return;

    setPublishing(true);
    try {
      const imageBase64s: string[] = [];
      for (const img of selectedImages) {
        const b64 = await compressImage(img.file);
        imageBase64s.push(b64);
      }

      const newPost: LocalPost = {
        id: String(Date.now()),
        userId: user.id,
        userNickname: user.nickname,
        userAvatarUrl: user.avatarUrl,
        content: text,
        images: imageBase64s,
        likeCount: 0,
        commentCount: 0,
        shareCount: 0,
        isLiked: false,
        isMine: true,
        isOfficial: user.role === 'admin',
        createdAt: new Date().toISOString(),
      };

      try {
        const raw = localStorage.getItem(POSTS_KEY);
        const list: LocalPost[] = raw ? JSON.parse(raw) : [];
        list.unshift(newPost);
        localStorage.setItem(POSTS_KEY, JSON.stringify(list));
      } catch (err) {
        toast.error('图片过大，请少选几张');
        return;
      }

      toast.success('发布成功');
      setContent('');
      setSelectedImages((prev) => {
        prev.forEach((img) => URL.revokeObjectURL(img.previewUrl));
        return [];
      });
      navigate('/community', { replace: true });
    } catch (err) {
      toast.error('发布失败，请重试');
    } finally {
      setPublishing(false);
    }
  };

  if (loading || !user) {
    return (
      <div className="w-full h-full bg-background flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  const canPublish = (content.trim().length > 0 || selectedImages.length > 0) && !publishing;
  const charCount = content.length;
  const maxLength = 2000;

  return (
    <div className="w-full h-full bg-background flex flex-col">
      <header className="flex-shrink-0 flex items-center gap-3 px-4 pt-5 pb-3 bg-background sticky top-0 z-10">
        <button
          onClick={() => navigate(-1)}
          className="w-9 h-9 -ml-2 flex items-center justify-center rounded-full hover:bg-muted active:bg-muted/80"
          aria-label="返回"
        >
          <ArrowLeft className="w-5 h-5 text-foreground" strokeWidth={2} />
        </button>
        <h1 className="font-display text-lg text-foreground font-semibold">
          发布帖子
        </h1>
      </header>

      <div className="flex-1 px-4 py-2 overflow-y-auto">
        <textarea
          value={content}
          onChange={(e) => {
            const val = e.target.value;
            if (val.length <= maxLength) {
              setContent(val);
            }
          }}
          placeholder="分享你的心情..."
          className="w-full min-h-[40vh] bg-transparent outline-none text-[16px] text-foreground leading-relaxed resize-none placeholder:text-muted-foreground"
          autoFocus
        />

        {selectedImages.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-2">
            {selectedImages.map((img, index) => (
              <div
                key={index}
                className="relative w-16 h-16 rounded-xl overflow-hidden bg-muted flex-shrink-0"
              >
                <Image
                  src={img.previewUrl}
                  alt={`图片 ${index + 1}`}
                  className="w-full h-full object-cover"
                />
                {publishing && (
                  <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                    <div className="w-5 h-5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  </div>
                )}
                <button
                  onClick={() => handleRemoveImage(index)}
                  disabled={publishing}
                  className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 disabled:opacity-50"
                  aria-label={`删除图片 ${index + 1}`}
                >
                  <X className="w-3 h-3" strokeWidth={2.5} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex-shrink-0 px-6 pt-3 pb-[calc(env(safe-area-inset-bottom,0)+20px)]">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-1">
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={publishing || selectedImages.length >= MAX_IMAGES}
              className="flex items-center gap-1 px-2 py-1.5 rounded-full hover:bg-muted active:bg-muted/80 text-muted-foreground hover:text-foreground transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              aria-label="添加图片"
            >
              <ImageIcon className="w-5 h-5" strokeWidth={2} />
              {selectedImages.length > 0 && (
                <span className="text-xs tnum font-medium">{selectedImages.length}/{MAX_IMAGES}</span>
              )}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={handleSelectImages}
            />
          </div>
          <span
            className={`text-xs tnum ${
              charCount > maxLength * 0.9 ? 'text-destructive' : 'text-muted-foreground'
            }`}
          >
            {charCount}/{maxLength}
          </span>
        </div>
        <button
          onClick={handlePublish}
          disabled={!canPublish}
          className={`w-full h-12 rounded-full text-base font-medium transition-all ${
            canPublish
              ? 'bg-gradient-to-r from-primary to-primary-deep text-primary-foreground shadow-md hover-elevate active-elevate'
              : 'bg-muted text-muted-foreground cursor-not-allowed'
          }`}
        >
          {publishing ? '发布中...' : '发布'}
        </button>
      </div>
    </div>
  );
};

export default CreatePostPage;
