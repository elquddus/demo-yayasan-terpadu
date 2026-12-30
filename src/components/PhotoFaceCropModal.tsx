import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Focus,
  Loader2,
  Move,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  compressImageElementUnder100KB,
  detectSmartFaceFocus,
  estimateDataUrlBytes,
  ImageCropRect,
  loadFileAsDataUrl,
  loadImageElement,
  PROFILE_PHOTO_MAX_BYTES,
  PROFILE_PHOTO_MAX_DIMENSION,
  SmartFaceFocusResult,
} from '../utils/imageCompression';

export interface PhotoFaceCropModalProps {
  /** Newly selected image file to crop */
  file?: File | null;
  /** Existing image data URL to re-frame / zoom into face */
  imageSrc?: string | null;
  /** Display name shown in the modal subtitle */
  subjectName?: string;
  /** Max output dimension in px (default: 240) */
  maxDimension?: number;
  /** Max output size in bytes (default: 19 KB, strictly < 20 KB) */
  maxBytes?: number;
  onCancel: () => void;
  onConfirm: (dataUrl: string, sizeBytes: number) => void;
  onError?: (message: string) => void;
}

const STAGE_SIZE = 264;
const PREVIEW_SIZE = 56;
const MIN_ZOOM = 1;
const MAX_ZOOM = 3.5;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function computeCropGeometry(
  img: HTMLImageElement,
  zoom: number,
  offsetX: number,
  offsetY: number
): {
  baseScale: number;
  totalScale: number;
  dispW: number;
  dispH: number;
  maxOffsetX: number;
  maxOffsetY: number;
  clampedX: number;
  clampedY: number;
  cropRect: ImageCropRect;
} {
  const naturalW = Math.max(1, img.naturalWidth || img.width || 1);
  const naturalH = Math.max(1, img.naturalHeight || img.height || 1);
  const baseScale = STAGE_SIZE / Math.min(naturalW, naturalH);
  const totalScale = baseScale * clamp(zoom, MIN_ZOOM, MAX_ZOOM);
  const dispW = naturalW * totalScale;
  const dispH = naturalH * totalScale;
  const maxOffsetX = Math.max(0, (dispW - STAGE_SIZE) / 2);
  const maxOffsetY = Math.max(0, (dispH - STAGE_SIZE) / 2);
  const clampedX = clamp(offsetX, -maxOffsetX, maxOffsetX);
  const clampedY = clamp(offsetY, -maxOffsetY, maxOffsetY);

  const sx = (dispW / 2 - STAGE_SIZE / 2 - clampedX) / totalScale;
  const sy = (dispH / 2 - STAGE_SIZE / 2 - clampedY) / totalScale;
  const sw = STAGE_SIZE / totalScale;
  const sh = STAGE_SIZE / totalScale;

  return {
    baseScale,
    totalScale,
    dispW,
    dispH,
    maxOffsetX,
    maxOffsetY,
    clampedX,
    clampedY,
    cropRect: {
      sx: clamp(sx, 0, Math.max(0, naturalW - sw)),
      sy: clamp(sy, 0, Math.max(0, naturalH - sh)),
      sw: Math.min(naturalW, sw),
      sh: Math.min(naturalH, sh),
    },
  };
}

function focalPointToOffset(
  img: HTMLImageElement,
  focalX: number,
  focalY: number,
  zoom: number
): { x: number; y: number } {
  const naturalW = Math.max(1, img.naturalWidth || img.width || 1);
  const naturalH = Math.max(1, img.naturalHeight || img.height || 1);
  const baseScale = STAGE_SIZE / Math.min(naturalW, naturalH);
  const totalScale = baseScale * clamp(zoom, MIN_ZOOM, MAX_ZOOM);
  const dispW = naturalW * totalScale;
  const dispH = naturalH * totalScale;
  const maxOffsetX = Math.max(0, (dispW - STAGE_SIZE) / 2);
  const maxOffsetY = Math.max(0, (dispH - STAGE_SIZE) / 2);

  const rawX = (naturalW * 0.5 - naturalW * focalX) * totalScale;
  const rawY = (naturalH * 0.5 - naturalH * focalY) * totalScale;

  return {
    x: clamp(rawX, -maxOffsetX, maxOffsetX),
    y: clamp(rawY, -maxOffsetY, maxOffsetY),
  };
}

export const PhotoFaceCropModal: React.FC<PhotoFaceCropModalProps> = ({
  file,
  imageSrc,
  subjectName,
  maxDimension = PROFILE_PHOTO_MAX_DIMENSION,
  maxBytes = PROFILE_PHOTO_MAX_BYTES,
  onCancel,
  onConfirm,
  onError,
}) => {
  const stageCanvasRef = useRef<HTMLCanvasElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const loadedImageRef = useRef<HTMLImageElement | null>(null);
  const originalBytesRef = useRef<number>(0);
  const smartFocusRef = useRef<SmartFaceFocusResult | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [faceDetected, setFaceDetected] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragStartRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originOffsetX: number;
    originOffsetY: number;
  } | null>(null);
  const pinchStartRef = useRef<{
    distance: number;
    originZoom: number;
  } | null>(null);

  // Load image and compute smart face focus on open
  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      setIsLoading(true);
      try {
        let src = '';
        if (file) {
          originalBytesRef.current = file.size;
          src = await loadFileAsDataUrl(file);
        } else if (imageSrc) {
          originalBytesRef.current = estimateDataUrlBytes(imageSrc);
          src = imageSrc;
        } else {
          return;
        }

        const img = await loadImageElement(src);
        if (cancelled) return;

        loadedImageRef.current = img;
        const focus = await detectSmartFaceFocus(img);
        if (cancelled) return;

        smartFocusRef.current = focus;
        setFaceDetected(focus.faceDetected);
        setZoom(focus.zoom);
        setOffset(focalPointToOffset(img, focus.focalX, focus.focalY, focus.zoom));
      } catch {
        if (!cancelled) {
          onError?.('Gagal memuat foto. Silakan pilih file gambar JPG, PNG, atau WebP.');
          onCancel();
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void init();
    return () => {
      cancelled = true;
    };
  }, [file, imageSrc, onCancel, onError]);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSaving, onCancel]);

  // Render interactive stage canvas and live circular avatar preview
  const renderCanvases = useCallback(() => {
    const img = loadedImageRef.current;
    const stageCanvas = stageCanvasRef.current;
    if (!img || !stageCanvas) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const geom = computeCropGeometry(img, zoom, offset.x, offset.y);
    const { sx, sy, sw, sh } = geom.cropRect;

    // 1. Main interactive stage canvas
    const targetPx = Math.round(STAGE_SIZE * dpr);
    if (stageCanvas.width !== targetPx || stageCanvas.height !== targetPx) {
      stageCanvas.width = targetPx;
      stageCanvas.height = targetPx;
    }
    const ctx = stageCanvas.getContext('2d');
    if (ctx) {
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, STAGE_SIZE, STAGE_SIZE);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, STAGE_SIZE, STAGE_SIZE);

      // Circular spotlight mask outside the avatar crop circle
      const center = STAGE_SIZE / 2;
      const radius = STAGE_SIZE / 2 - 2;

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, STAGE_SIZE, STAGE_SIZE);
      ctx.arc(center, center, radius, 0, Math.PI * 2, true);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.56)';
      ctx.fill('evenodd');
      ctx.restore();

      // Subtle dashed oval face-alignment guide inside the circle
      ctx.save();
      ctx.strokeStyle = isDragging
        ? 'rgba(255, 255, 255, 0.72)'
        : 'rgba(255, 255, 255, 0.42)';
      ctx.lineWidth = 1.25;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.ellipse(center, center - 8, 52, 66, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Crisp outer circular border
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(center, center, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.restore();
    }

    // 2. Live mini circular avatar preview canvas
    const previewCanvas = previewCanvasRef.current;
    if (previewCanvas) {
      const previewPx = Math.round(PREVIEW_SIZE * dpr);
      if (previewCanvas.width !== previewPx || previewCanvas.height !== previewPx) {
        previewCanvas.width = previewPx;
        previewCanvas.height = previewPx;
      }
      const pctx = previewCanvas.getContext('2d');
      if (pctx) {
        pctx.save();
        pctx.scale(dpr, dpr);
        pctx.fillStyle = '#FFFFFF';
        pctx.fillRect(0, 0, PREVIEW_SIZE, PREVIEW_SIZE);
        pctx.imageSmoothingEnabled = true;
        pctx.imageSmoothingQuality = 'high';
        pctx.drawImage(img, sx, sy, sw, sh, 0, 0, PREVIEW_SIZE, PREVIEW_SIZE);
        pctx.restore();
      }
    }
  }, [zoom, offset.x, offset.y, isDragging]);

  useEffect(() => {
    if (!isLoading) {
      renderCanvases();
    }
  }, [isLoading, renderCanvases]);

  const applyZoom = useCallback((nextZoomRaw: number) => {
    const img = loadedImageRef.current;
    const nextZoom = clamp(Number(nextZoomRaw.toFixed(2)), MIN_ZOOM, MAX_ZOOM);
    if (!img) {
      setZoom(nextZoom);
      return;
    }

    setZoom((prevZoom) => {
      const ratio = nextZoom / Math.max(0.01, prevZoom);
      setOffset((prevOffset) => {
        const scaledX = prevOffset.x * ratio;
        const scaledY = prevOffset.y * ratio;
        const geom = computeCropGeometry(img, nextZoom, scaledX, scaledY);
        return { x: geom.clampedX, y: geom.clampedY };
      });
      return nextZoom;
    });
  }, []);

  const handleAutoFocus = () => {
    const img = loadedImageRef.current;
    const focus = smartFocusRef.current;
    if (!img || !focus) return;
    setZoom(focus.zoom);
    setOffset(focalPointToOffset(img, focus.focalX, focus.focalY, focus.zoom));
  };

  const handleReset = () => {
    const img = loadedImageRef.current;
    if (!img) return;
    setZoom(1);
    setOffset(focalPointToOffset(img, 0.5, 0.5, 1));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 1) {
      setIsDragging(true);
      dragStartRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        originOffsetX: offset.x,
        originOffsetY: offset.y,
      };
      pinchStartRef.current = null;
    } else if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStartRef.current = {
        distance: Math.max(1, dist),
        originZoom: zoom,
      };
      dragStartRef.current = null;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activePointersRef.current.has(e.pointerId)) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const img = loadedImageRef.current;
    if (!img) return;

    // Two-finger pinch zoom on touch devices
    if (activePointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const scaleFactor = dist / pinchStartRef.current.distance;
      applyZoom(pinchStartRef.current.originZoom * scaleFactor);
      return;
    }

    // Single-pointer pan
    if (dragStartRef.current && dragStartRef.current.pointerId === e.pointerId) {
      const dx = e.clientX - dragStartRef.current.startX;
      const dy = e.clientY - dragStartRef.current.startY;
      const geom = computeCropGeometry(
        img,
        zoom,
        dragStartRef.current.originOffsetX + dx,
        dragStartRef.current.originOffsetY + dy
      );
      setOffset({ x: geom.clampedX, y: geom.clampedY });
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (dragStartRef.current?.pointerId === e.pointerId) {
      dragStartRef.current = null;
    }
    if (activePointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    if (activePointersRef.current.size === 0) {
      setIsDragging(false);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.12 : -0.12;
    applyZoom(zoom + delta);
  };

  const handleSave = async () => {
    const img = loadedImageRef.current;
    if (!img || isSaving) return;

    setIsSaving(true);
    try {
      const geom = computeCropGeometry(img, zoom, offset.x, offset.y);
      const result = await compressImageElementUnder100KB(
        img,
        originalBytesRef.current,
        {
          maxDimension,
          maxBytes,
          cropRect: geom.cropRect,
        }
      );
      onConfirm(result.dataUrl, result.sizeBytes);
    } catch {
      onError?.('Gagal menyimpan foto profil. Silakan coba gambar lain.');
    } finally {
      setIsSaving(false);
    }
  };

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="photo-face-crop-title"
      className="fixed inset-0 z-[120] bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSaving) {
          onCancel();
        }
      }}
    >
      <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-sky-50 border border-sky-200 text-sky-600 flex items-center justify-center shrink-0">
              <Focus className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h3
                id="photo-face-crop-title"
                className="text-sm font-bold text-slate-900 truncate"
              >
                Atur Fokus Wajah
              </h3>
              <p className="text-[11px] text-slate-500 truncate">
                {subjectName
                  ? `Sesuaikan posisi wajah ${subjectName}`
                  : 'Geser & perbesar agar wajah tepat di tengah'}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={onCancel}
            aria-label="Tutup pengaturan foto"
            className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 space-y-4">
          {/* Interactive Crop Canvas */}
          <div className="flex flex-col items-center gap-2.5">
            <div className="relative w-[264px] h-[264px] rounded-2xl overflow-hidden bg-slate-900 border border-slate-200 shadow-inner select-none">
              {isLoading ? (
                <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-300">
                  <Loader2 className="w-6 h-6 animate-spin text-sky-400" />
                  <span className="text-xs font-medium">Memuat & mendeteksi wajah...</span>
                </div>
              ) : (
                <canvas
                  ref={stageCanvasRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUpOrCancel}
                  onPointerCancel={handlePointerUpOrCancel}
                  onWheel={handleWheel}
                  className={`w-[264px] h-[264px] block touch-none ${
                    isDragging ? 'cursor-grabbing' : 'cursor-grab'
                  }`}
                />
              )}
            </div>

            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
              <Move className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              <span>
                {faceDetected
                  ? 'Wajah terdeteksi otomatis · geser atau zoom bila perlu'
                  : 'Geser foto dan atur zoom agar wajah pas di dalam lingkaran'}
              </span>
            </div>
          </div>

          {/* Zoom Controls */}
          <div className="rounded-xl bg-slate-50 border border-slate-200/90 p-3 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700">Perbesar (Zoom)</span>
              <span className="font-mono-num font-semibold text-sky-700">
                {Math.round(zoom * 100)}%
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isLoading || zoom <= MIN_ZOOM}
                onClick={() => applyZoom(zoom - 0.15)}
                aria-label="Perkecil foto"
                className="w-8 h-8 rounded-lg bg-white border border-slate-200 hover:bg-sky-50 hover:border-sky-300 disabled:opacity-40 text-slate-700 flex items-center justify-center transition-colors shrink-0"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <input
                type="range"
                min={MIN_ZOOM}
                max={MAX_ZOOM}
                step={0.05}
                value={zoom}
                disabled={isLoading}
                onChange={(e) => applyZoom(Number(e.target.value))}
                aria-label="Atur tingkat zoom foto"
                className="flex-1 accent-sky-600 cursor-pointer"
              />
              <button
                type="button"
                disabled={isLoading || zoom >= MAX_ZOOM}
                onClick={() => applyZoom(zoom + 0.15)}
                aria-label="Perbesar foto"
                className="w-8 h-8 rounded-lg bg-white border border-slate-200 hover:bg-sky-50 hover:border-sky-300 disabled:opacity-40 text-slate-700 flex items-center justify-center transition-colors shrink-0"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>

            {/* Live Preview + Quick Focus Buttons */}
            <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-11 h-11 rounded-full overflow-hidden border-2 border-white ring-1 ring-slate-200 bg-white shadow-xs shrink-0">
                  <canvas
                    ref={previewCanvasRef}
                    className="w-full h-full block"
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-slate-800">
                    Pratinjau Profil
                  </div>
                  <div className="text-[10.5px] text-slate-500">
                    Otomatis resize &amp; kompres &lt; 20 KB
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={handleAutoFocus}
                  className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-sky-50 hover:border-sky-300 text-sky-700 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                >
                  <Focus className="w-3.5 h-3.5" />
                  <span>Fokus Wajah</span>
                </button>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={handleReset}
                  title="Reset posisi ke tengah"
                  aria-label="Reset posisi foto"
                  className="p-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-600 flex items-center justify-center transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-3 bg-slate-50/80 border-t border-slate-100 flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={isSaving}
            onClick={onCancel}
            className="min-h-[38px] px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={isLoading || isSaving}
            onClick={() => void handleSave()}
            className="min-h-[38px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Menyimpan...</span>
              </>
            ) : (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Simpan Foto</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') {
    return modalContent;
  }

  return createPortal(modalContent, document.body);
};
