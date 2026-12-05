import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { toast } from 'sonner';

const OUTPUT = 512;
const RATIO = 0.7; // 预览框占屏幕宽度比例

interface AvatarCropModalProps {
  file: File;
  onCancel: () => void;
  onConfirm: (blob: Blob) => void;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export default function AvatarCropModal({ file, onCancel, onConfirm }: AvatarCropModalProps) {
  const [viewSize] = useState(() =>
    Math.min(288, Math.max(200, Math.round((typeof window === 'undefined' ? 360 : window.innerWidth) * RATIO))),
  );

  const [src, setSrc] = useState('');
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const zoomRef = useRef(1);
  const offsetRef = useRef({ x: 0, y: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const dragState = useRef({ active: false, startX: 0, startY: 0, originX: 0, originY: 0 });
  const pinchState = useRef<{ distance: number; zoom: number } | null>(null);

  // 锁住背景滚动
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // 把选中的文件读成图片
  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSrc(url);
    const img = new Image();
    img.onload = () => setNatural({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => {
      toast.error('图片读取失败，换一张试试');
      onCancel();
    };
    img.src = url;
    return () => URL.revokeObjectURL(url);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  // 换图后回到初始状态
  useEffect(() => {
    zoomRef.current = 1;
    setZoom(1);
    offsetRef.current = { x: 0, y: 0 };
    setOffset({ x: 0, y: 0 });
  }, [natural]);

  const baseScale = natural ? viewSize / Math.min(natural.w, natural.h) : 1;
  const scale = baseScale * zoom;
  const dispW = natural ? natural.w * scale : viewSize;
  const dispH = natural ? natural.h * scale : viewSize;
  const left = (viewSize - dispW) / 2 + offset.x;
  const top = (viewSize - dispH) / 2 + offset.y;

  const clampOffset = useCallback(
    (next: { x: number; y: number }, z: number) => {
      if (!natural) return next;
      const s = (viewSize / Math.min(natural.w, natural.h)) * z;
      const maxX = Math.max(0, (natural.w * s - viewSize) / 2);
      const maxY = Math.max(0, (natural.h * s - viewSize) / 2);
      return { x: clamp(next.x, -maxX, maxX), y: clamp(next.y, -maxY, maxY) };
    },
    [natural, viewSize],
  );

  const applyZoom = useCallback(
    (nextZoom: number) => {
      const z = clamp(nextZoom, 1, 3);
      const prev = zoomRef.current;
      if (Math.abs(z - prev) < 0.0001) return;
      zoomRef.current = z;
      setZoom(z);
      setOffset((off) => {
        const next = clampOffset({ x: off.x * (z / prev), y: off.y * (z / prev) }, z);
        offsetRef.current = next;
        return next;
      });
    },
    [clampOffset],
  );

  const reset = () => {
    zoomRef.current = 1;
    setZoom(1);
    offsetRef.current = { x: 0, y: 0 };
    setOffset({ x: 0, y: 0 });
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    const target = event.currentTarget;
    try {
      target.setPointerCapture(event.pointerId);
    } catch {
      /* ignore */
    }
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointers.current.size === 1) {
      dragState.current = {
        active: true,
        startX: event.clientX,
        startY: event.clientY,
        originX: offsetRef.current.x,
        originY: offsetRef.current.y,
      };
    } else if (pointers.current.size === 2) {
      dragState.current.active = false;
      const [a, b] = [...pointers.current.values()];
      pinchState.current = {
        distance: Math.hypot(a.x - b.x, a.y - b.y),
        zoom: zoomRef.current,
      };
    }
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointers.current.size >= 2 && pinchState.current) {
      const [a, b] = [...pointers.current.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchState.current.distance > 0) {
        applyZoom(pinchState.current.zoom * (distance / pinchState.current.distance));
      }
      return;
    }

    if (!dragState.current.active) return;
    const dx = event.clientX - dragState.current.startX;
    const dy = event.clientY - dragState.current.startY;
    const next = clampOffset(
      { x: dragState.current.originX + dx, y: dragState.current.originY + dy },
      zoomRef.current,
    );
    offsetRef.current = next;
    setOffset(next);
  };

  const handlePointerEnd = (event: React.PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size === 0) {
      dragState.current.active = false;
      pinchState.current = null;
      return;
    }
    if (pointers.current.size === 1) {
      pinchState.current = null;
      const [p] = [...pointers.current.values()];
      dragState.current = {
        active: true,
        startX: p.x,
        startY: p.y,
        originX: offsetRef.current.x,
        originY: offsetRef.current.y,
      };
    }
  };

  // 滚轮缩放（要手动 preventDefault，所以用原生监听）
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      applyZoom(zoomRef.current * (event.deltaY < 0 ? 1.06 : 0.94));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [applyZoom]);

  const handleConfirm = async () => {
    const img = imgRef.current;
    if (!img || !natural || busy) return;
    setBusy(true);
    try {
      const s = (viewSize / Math.min(natural.w, natural.h)) * zoomRef.current;
      const sx = clamp(-left / s, 0, Math.max(0, natural.w - viewSize / s));
      const sy = clamp(-top / s, 0, Math.max(0, natural.h - viewSize / s));
      const sw = viewSize / s;

      const canvas = document.createElement('canvas');
      canvas.width = OUTPUT;
      canvas.height = OUTPUT;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('当前浏览器不支持裁剪');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, sx, sy, sw, sw, 0, 0, OUTPUT, OUTPUT);

      const toBlob = (type: string, quality?: number) =>
        new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
      // 优先 webp（体积小），个别浏览器不支持时退回 jpeg
      let blob = await toBlob('image/webp', 0.92);
      if (!blob) blob = await toBlob('image/jpeg', 0.92);
      if (!blob) throw new Error('裁剪失败，换一张图片试试');
      onConfirm(blob);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '裁剪失败');
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 px-4"
      role="dialog"
      aria-modal="true"
      aria-label="调整头像"
    >
      <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-gray-900">调整头像</h2>
          <button
            onClick={onCancel}
            className="p-1 text-gray-400 active:text-gray-600"
            aria-label="关闭"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex justify-center">
          <div
            ref={viewportRef}
            className="relative touch-none select-none overflow-hidden rounded-full bg-gray-900"
            style={{ width: viewSize, height: viewSize, cursor: 'grab' }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
          >
            {src && natural && (
              <img
                ref={imgRef}
                src={src}
                alt=""
                draggable={false}
                style={{
                  position: 'absolute',
                  left,
                  top,
                  width: dispW,
                  height: dispH,
                  maxWidth: 'none',
                  userSelect: 'none',
                }}
              />
            )}
            <div className="pointer-events-none absolute inset-0 rounded-full ring-2 ring-white/30" />
          </div>
        </div>

        <p className="mt-3 text-center text-xs text-gray-400">拖动调整位置 · 滚轮或双指缩放</p>

        <div className="mt-3 flex items-center gap-3">
          <button
            type="button"
            onClick={() => applyZoom(zoomRef.current - 0.1)}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gray-100 text-lg leading-none text-gray-600 active:bg-gray-200"
            aria-label="缩小"
          >
            −
          </button>
          <input
            type="range"
            min={1}
            max={3}
            step={0.01}
            value={zoom}
            onChange={(event) => applyZoom(Number(event.target.value))}
            className="h-1 flex-1 accent-rose-500"
            aria-label="缩放"
          />
          <button
            type="button"
            onClick={() => applyZoom(zoomRef.current + 0.1)}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gray-100 text-lg leading-none text-gray-600 active:bg-gray-200"
            aria-label="放大"
          >
            +
          </button>
        </div>

        <button
          type="button"
          onClick={reset}
          className="mt-2 flex items-center gap-1 text-xs text-gray-400 active:text-gray-600"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          重置
        </button>

        <div className="mt-5 flex gap-3">
          <button
            onClick={onCancel}
            className="flex-1 rounded-full bg-gray-100 py-2.5 text-sm font-medium text-gray-700 active:bg-gray-200"
          >
            取消
          </button>
          <button
            onClick={handleConfirm}
            disabled={busy || !natural}
            className="flex-1 rounded-full bg-rose-500 py-2.5 text-sm font-semibold text-white active:scale-[0.99] disabled:opacity-50"
          >
            {busy ? '处理中…' : '确定'}
          </button>
        </div>
      </div>
    </div>
  );
}
