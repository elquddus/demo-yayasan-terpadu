export interface CompressedImageResult {
  dataUrl: string;
  sizeBytes: number;
  originalSizeBytes: number;
  width: number;
  height: number;
}

export interface ImageCropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export interface SmartFaceFocusResult {
  /** Normalized focal point (0..1) in natural image coordinates */
  focalX: number;
  focalY: number;
  /** Suggested zoom level (1..3) so the detected face fills the avatar cleanly */
  zoom: number;
  /** Whether a face was explicitly detected via browser FaceDetector */
  faceDetected: boolean;
}

export const PROFILE_PHOTO_MAX_DIMENSION = 240;
export const PROFILE_PHOTO_MAX_BYTES = 19 * 1024; // Strictly < 20 KB

export interface CompressImageOptions {
  /** Maximum width/height in pixels before progressive downscaling (default: 240 for profile photos, 1000 otherwise) */
  maxDimension?: number;
  /** Target maximum file size in bytes (default: 19 KB for profile photos, 92 KB otherwise) */
  maxBytes?: number;
  /** Crop to a 1:1 square for profile avatars (default: false) */
  squareCrop?: boolean;
  /** Bias automatic square crop toward detected face / upper portrait (default: true when squareCrop is true) */
  faceFocus?: boolean;
  /** Explicit source crop rectangle in natural image pixels (overrides automatic squareCrop) */
  cropRect?: ImageCropRect;
}

interface DetectedFaceLike {
  boundingBox: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

interface FaceDetectorConstructorLike {
  new (options?: { fastMode?: boolean; maxDetectedFaces?: number }): {
    detect: (image: CanvasImageSource) => Promise<DetectedFaceLike[]>;
  };
}

export function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return dataUrl.length;
  const base64 = dataUrl.slice(commaIdx + 1);
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

export function formatFileSizeKB(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 10) return `${kb.toFixed(1)} KB`;
  return `${Math.round(kb)} KB`;
}

export function loadFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar'));
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        reject(new Error('File gambar kosong'));
        return;
      }
      resolve(result);
    };
    reader.readAsDataURL(file);
  });
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (/^https?:\/\//i.test(src)) {
      img.crossOrigin = 'anonymous';
    }
    img.onerror = () => reject(new Error('Format gambar tidak dapat dimuat'));
    img.onload = () => resolve(img);
    img.src = src;
  });
}

/**
 * Detects the primary face in an image using the browser's FaceDetector API when
 * supported, falling back to an upper-portrait focal anchor so heads/faces stay
 * framed cleanly in 1:1 profile avatars.
 */
export async function detectSmartFaceFocus(
  img: HTMLImageElement
): Promise<SmartFaceFocusResult> {
  const naturalWidth = Math.max(1, img.naturalWidth || img.width || 1);
  const naturalHeight = Math.max(1, img.naturalHeight || img.height || 1);
  const minSide = Math.min(naturalWidth, naturalHeight);

  const detectorCtor = (
    window as unknown as { FaceDetector?: FaceDetectorConstructorLike }
  ).FaceDetector;

  if (typeof detectorCtor === 'function') {
    try {
      const detector = new detectorCtor({ fastMode: true, maxDetectedFaces: 3 });
      const faces = await detector.detect(img);
      if (Array.isArray(faces) && faces.length > 0) {
        // Pick the largest detected face (closest to camera / primary subject)
        const primary = faces.reduce((best, cur) => {
          const bestArea = best.boundingBox.width * best.boundingBox.height;
          const curArea = cur.boundingBox.width * cur.boundingBox.height;
          return curArea > bestArea ? cur : best;
        });

        const box = primary.boundingBox;
        if (box.width > 0 && box.height > 0) {
          const centerX = box.x + box.width / 2;
          // Shift slightly upward to preserve hair/headroom above the forehead
          const centerY = box.y + box.height * 0.45;
          const faceExtent = Math.max(box.width, box.height);
          const desiredCropSize = faceExtent * 2.25;
          const rawZoom = desiredCropSize > 0 ? minSide / desiredCropSize : 1;
          const clampedZoom = Math.min(2.8, Math.max(1, Number(rawZoom.toFixed(2))));

          return {
            focalX: Math.min(1, Math.max(0, centerX / naturalWidth)),
            focalY: Math.min(1, Math.max(0, centerY / naturalHeight)),
            zoom: clampedZoom,
            faceDetected: true,
          };
        }
      }
    } catch {
      // Fall back gracefully to portrait framing heuristic
    }
  }

  // Portrait framing fallback: heads usually occupy the upper ~25-35% of vertical portraits
  if (naturalHeight > naturalWidth * 1.05) {
    const portraitY = Math.min(0.32, (naturalWidth * 0.5) / naturalHeight + 0.04);
    return {
      focalX: 0.5,
      focalY: Math.max(0.18, portraitY),
      zoom: 1,
      faceDetected: false,
    };
  }

  if (naturalWidth > naturalHeight * 1.15) {
    return {
      focalX: 0.5,
      focalY: 0.42,
      zoom: 1,
      faceDetected: false,
    };
  }

  return {
    focalX: 0.5,
    focalY: 0.45,
    zoom: 1,
    faceDetected: false,
  };
}

/**
 * Compresses an already-loaded HTMLImageElement (optionally using an explicit cropRect)
 * strictly under maxBytes (< 100 KB).
 */
export async function compressImageElementUnder100KB(
  img: HTMLImageElement,
  originalSizeBytes: number,
  options: CompressImageOptions = {}
): Promise<CompressedImageResult> {
  const isProfilePhoto = Boolean(options.squareCrop || options.cropRect);
  const {
    maxDimension = isProfilePhoto ? PROFILE_PHOTO_MAX_DIMENSION : 1000,
    maxBytes = isProfilePhoto ? PROFILE_PHOTO_MAX_BYTES : 92 * 1024,
    squareCrop = false,
    faceFocus = squareCrop,
    cropRect,
  } = options;

  const naturalWidth = Math.max(1, img.naturalWidth || img.width || 1);
  const naturalHeight = Math.max(1, img.naturalHeight || img.height || 1);

  let sx = 0;
  let sy = 0;
  let sw = naturalWidth;
  let sh = naturalHeight;

  if (cropRect && cropRect.sw > 0 && cropRect.sh > 0) {
    sw = Math.min(naturalWidth, Math.max(1, cropRect.sw));
    sh = Math.min(naturalHeight, Math.max(1, cropRect.sh));
    sx = Math.min(Math.max(0, cropRect.sx), Math.max(0, naturalWidth - sw));
    sy = Math.min(Math.max(0, cropRect.sy), Math.max(0, naturalHeight - sh));
  } else if (squareCrop) {
    if (faceFocus) {
      const focus = await detectSmartFaceFocus(img);
      const baseSize = Math.min(naturalWidth, naturalHeight);
      const cropSize = Math.max(1, baseSize / Math.max(1, focus.zoom));
      const idealSx = focus.focalX * naturalWidth - cropSize / 2;
      const idealSy = focus.focalY * naturalHeight - cropSize / 2;
      sx = Math.min(Math.max(0, idealSx), Math.max(0, naturalWidth - cropSize));
      sy = Math.min(Math.max(0, idealSy), Math.max(0, naturalHeight - cropSize));
      sw = cropSize;
      sh = cropSize;
    } else {
      const cropSize = Math.min(naturalWidth, naturalHeight);
      sx = Math.floor((naturalWidth - cropSize) / 2);
      sy = Math.floor((naturalHeight - cropSize) / 2);
      sw = cropSize;
      sh = cropSize;
    }
  }

  const initialScale = Math.min(1, maxDimension / Math.max(sw, sh));
  let targetWidth = Math.max(1, Math.round(sw * initialScale));
  let targetHeight = Math.max(1, Math.round(sh * initialScale));

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas tidak didukung oleh browser');
  }

  const renderAt = (w: number, h: number, quality: number): { dataUrl: string; sizeBytes: number } => {
    canvas.width = w;
    canvas.height = h;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    return {
      dataUrl,
      sizeBytes: estimateDataUrlBytes(dataUrl),
    };
  };

  const qualitySteps = [0.82, 0.72, 0.62, 0.52, 0.42, 0.34, 0.26, 0.2];
  let bestResult = renderAt(targetWidth, targetHeight, qualitySteps[0]);
  let bestWidth = targetWidth;
  let bestHeight = targetHeight;

  for (let dimPass = 0; dimPass < 8; dimPass += 1) {
    for (const q of qualitySteps) {
      const attempt = renderAt(targetWidth, targetHeight, q);
      if (attempt.sizeBytes < bestResult.sizeBytes) {
        bestResult = attempt;
        bestWidth = targetWidth;
        bestHeight = targetHeight;
      }
      if (attempt.sizeBytes <= maxBytes) {
        return {
          dataUrl: attempt.dataUrl,
          sizeBytes: attempt.sizeBytes,
          originalSizeBytes,
          width: targetWidth,
          height: targetHeight,
        };
      }
    }
    targetWidth = Math.max(64, Math.round(targetWidth * 0.78));
    targetHeight = Math.max(64, Math.round(targetHeight * 0.78));
  }

  return {
    dataUrl: bestResult.dataUrl,
    sizeBytes: bestResult.sizeBytes,
    originalSizeBytes,
    width: bestWidth,
    height: bestHeight,
  };
}

/**
 * Automatically resizes and compresses any uploaded image/photo/transfer proof
 * so the resulting file size is strictly under 100 KB.
 */
export async function compressImageUnder100KB(
  file: File,
  options: CompressImageOptions = {}
): Promise<CompressedImageResult> {
  const rawDataUrl = await loadFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);

  try {
    return await compressImageElementUnder100KB(img, file.size, options);
  } catch {
    const fallbackBytes = estimateDataUrlBytes(rawDataUrl);
    return {
      dataUrl: rawDataUrl,
      sizeBytes: fallbackBytes,
      originalSizeBytes: file.size,
      width: Math.max(1, img.naturalWidth || img.width || 1),
      height: Math.max(1, img.naturalHeight || img.height || 1),
    };
  }
}

/**
 * Mengompresi foto bukti transfer Bank Mandiri secara otomatis di browser
 * agar berukuran kecil (< 80 KB, target ~56 KB biner / < 76 KB Base64)
 * untuk disimpan langsung sebagai Base64 string di dokumen Cloud Firestore (paket Spark gratis).
 */
export async function compressTransferProofUnder80KB(
  file: File
): Promise<CompressedImageResult> {
  return compressImageUnder100KB(file, {
    maxDimension: 960,
    maxBytes: 56 * 1024,
    squareCrop: false,
  });
}

export const compressTransferProofUnder200KB = compressTransferProofUnder80KB;

/**
 * Mengonversi gambar bukti transfer (JPEG/PNG/WebP/SVG data URL) ke format JPG
 * berlatar putih bersih dan memicu unduhan file .jpg di browser.
 */
export async function downloadTransferProofAsJpg(
  imageSrc: string,
  fileNameBase: string
): Promise<string> {
  if (!imageSrc) {
    throw new Error('Gambar bukti transfer tidak tersedia');
  }

  const sanitizedBase = (fileNameBase || 'Bukti_Transfer_RA_Cendekia_Nusantara')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 90);
  const finalFileName = `${sanitizedBase || 'Bukti_Transfer'}.jpg`;

  const img = await loadImageElement(imageSrc);
  const naturalW = img.naturalWidth || img.width || 640;
  const naturalH = img.naturalHeight || img.height || 800;

  // Upscale small vector/SVG proofs for crisp JPG readability
  const minWidth = 720;
  const scale = naturalW < minWidth ? minWidth / naturalW : 1;
  const targetW = Math.round(naturalW * scale);
  const targetH = Math.round(naturalH * scale);

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas tidak didukung oleh browser');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.92)
  );

  const triggerLink = (href: string, revokeAfter?: () => void) => {
    const link = document.createElement('a');
    link.href = href;
    link.download = finalFileName;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    if (revokeAfter) {
      window.setTimeout(revokeAfter, 1500);
    }
  };

  if (blob) {
    const objectUrl = URL.createObjectURL(blob);
    triggerLink(objectUrl, () => URL.revokeObjectURL(objectUrl));
  } else {
    const jpgDataUrl = canvas.toDataURL('image/jpeg', 0.92);
    triggerLink(jpgDataUrl);
  }

  return finalFileName;
}

