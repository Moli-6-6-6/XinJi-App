/**
 * 图片上传：先在前端压缩，再交给 /api/upload 存到 Backblaze B2 私有桶。
 * 上传成功后返回可直接放进 <img src> 的地址（/api/img/...）。
 *
 * 注意：压缩必须分别限制「宽」和「高」，不能只限最长边。
 * 竖图（如 1535×2732 的角色立绘）如果只限最长边 1080，会被压成 607×1080，
 * 在聊天页全屏铺满时被放大近 2 倍，看起来就是糊的。
 */

export interface CompressOptions {
  /** 输出图片最大宽度（px） */
  maxWidth?: number;
  /** 输出图片最大高度（px） */
  maxHeight?: number;
  /** webp/jpeg 质量，0~1 */
  quality?: number;
  /** 目标体积上限（byte）。0 表示不限 */
  maxBytes?: number;
}

/** 普通图片（头像、动态、收款码等）默认参数 */
export const DEFAULT_COMPRESS_OPTIONS: Required<CompressOptions> = {
  maxWidth: 1080,
  maxHeight: 1920,
  quality: 0.85,
  maxBytes: 0,
};

/** 角色立绘：聊天页会全屏铺满，需要更高分辨率；单张硬上限 150KB */
export const PORTRAIT_COMPRESS_OPTIONS: Required<CompressOptions> = {
  maxWidth: 1440,
  maxHeight: 2560,
  quality: 0.9,
  maxBytes: 150 * 1024,
};

/**
 * 上传用途。只有「立绘 / 聊天背景」允许在图片已经够好时直传原图，
 * 头像 / 动态 / 收款码必须继续走压缩（裁剪、控制流量）。
 */
export type UploadImageType =
  | 'portrait' // 立绘 / 聊天背景
  | 'avatar' // 头像：必须是 512×512 方图
  | 'dynamic' // 动态：统一压到 1080×1920
  | 'qrcode' // 收款码：统一压到 1080×1920
  | 'general'; // 其他

/** 直传阈值：≤300KB 且长边 ≥1440，重编码只会更糊、更大，不如直接传 */
const DIRECT_UPLOAD_MAX_BYTES = 150 * 1024;
const DIRECT_UPLOAD_MIN_LONG_EDGE = 1440;

/** 允许直传原图的类型白名单。新增类型时想清楚，不要全局放开 */
const DIRECT_UPLOAD_TYPES: ReadonlySet<UploadImageType> = new Set<UploadImageType>(['portrait']);

/** 服务端 /api/upload 的单文件上限 */
const MAX_UPLOAD_BYTES = 6 * 1024 * 1024;

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob(resolve, type, quality);
  });
}

async function encodeCanvas(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  // 优先 webp（体积小）。个别浏览器不支持 webp 编码时会静默返回 png，
  // 这里检查真实类型，不行再退回 jpeg，避免传上去一张几 MB 的 png。
  const webp = await toBlob(canvas, 'image/webp', quality);
  if (webp && webp.type === 'image/webp') return webp;
  const jpeg = await toBlob(canvas, 'image/jpeg', quality);
  return jpeg ?? webp;
}

export async function compressImage(
  file: File,
  options: CompressOptions = {},
): Promise<Blob> {
  const baseWidth = options.maxWidth ?? DEFAULT_COMPRESS_OPTIONS.maxWidth;
  const baseHeight = options.maxHeight ?? DEFAULT_COMPRESS_OPTIONS.maxHeight;
  const baseQuality = options.quality ?? DEFAULT_COMPRESS_OPTIONS.quality;
  const maxBytes = options.maxBytes ?? 0;

  // 本来就小于目标体积，原样上传，不做任何重编码
  if (maxBytes > 0 && file.size <= maxBytes) return file;

  try {
    const bitmap = await createImageBitmap(file);
    try {
      // 顺序：先保尺寸降质量 → 仍超标再逐级缩尺寸。共 4×6 组，命中即停
      const scaleSteps = [1, 0.88, 0.76, 0.64];
      const qualitySteps = [baseQuality, 0.82, 0.75, 0.68, 0.6, 0.52];
      let smallest: Blob | null = null;

      for (const step of scaleSteps) {
        const maxWidth = Math.round(baseWidth * step);
        const maxHeight = Math.round(baseHeight * step);
        const scale = Math.min(1, maxWidth / bitmap.width, maxHeight / bitmap.height);
        const w = Math.max(1, Math.round(bitmap.width * scale));
        const h = Math.max(1, Math.round(bitmap.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return file;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(bitmap, 0, 0, w, h);

        for (const q of qualitySteps) {
          if (q > baseQuality) continue;
          const blob = await encodeCanvas(canvas, q);
          if (!blob) continue;
          if (!smallest || blob.size < smallest.size) smallest = blob;
          if (maxBytes <= 0 || blob.size <= maxBytes) return blob;
        }
      }

      if (smallest) {
        // 没设体积上限且压缩后更大，说明原图更优
        if (maxBytes <= 0 && smallest.size >= file.size && file.size <= MAX_UPLOAD_BYTES) {
          return file;
        }
        return smallest;
      }
      return file;
    } finally {
      if (typeof bitmap.close === 'function') bitmap.close();
    }
  } catch {
    return file;
  }
}

/**
 * 能不能直接传原文件、跳过 canvas 重编码。
 * 用 createImageBitmap 读真实像素尺寸（不是 CSS 尺寸），必须在压缩之前判断。
 * 解码失败 / 浏览器不支持时返回 false，回退到原压缩流程，绝不抛错让上传失败。
 */
async function canUploadOriginal(file: File, type: UploadImageType): Promise<boolean> {
  try {
    if (!DIRECT_UPLOAD_TYPES.has(type)) return false;
    if (file.size > DIRECT_UPLOAD_MAX_BYTES) return false;
    const bitmap = await createImageBitmap(file);
    try {
      return Math.max(bitmap.width, bitmap.height) >= DIRECT_UPLOAD_MIN_LONG_EDGE;
    } finally {
      if (typeof bitmap.close === 'function') bitmap.close();
    }
  } catch {
    return false;
  }
}

export async function uploadImage(
  file: File,
  options: CompressOptions = {},
  type: UploadImageType = 'general',
): Promise<string> {
  // 短路：原图已经够小够清晰就直接传原 File，不重编码、不转 base64
  const directUpload = await canUploadOriginal(file, type);
  const blob = directUpload ? file : await compressImage(file, options);
  const form = new FormData();
  if (directUpload) {
    form.append('file', file);
  } else {
    const ext = blob.type.includes('webp') ? 'webp' : blob.type.includes('png') ? 'png' : 'jpg';
    form.append('file', new File([blob], `image.${ext}`, { type: blob.type || 'image/jpeg' }));
  }

  const res = await fetch('/api/upload', { method: 'POST', body: form });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.message || '上传失败，请重试');
  return String(data.url || '');
}
