import {
  LETTER_CATEGORIES,
  LETTER_UNITS,
  LetterCategoryCode,
  LetterFileMimeType,
  LetterUnitCode,
} from '../types/surat';
import { estimateDataUrlBytes, loadFileAsDataUrl, loadImageElement } from './imageCompression';

export const MAX_LETTER_PDF_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_LETTER_IMAGE_WIDTH = 1200; // 1200px max width
export const LETTER_IMAGE_JPEG_QUALITY = 0.8; // 80% JPEG quality

const ROMAN_MONTHS = [
  'I',
  'II',
  'III',
  'IV',
  'V',
  'VI',
  'VII',
  'VIII',
  'IX',
  'X',
  'XI',
  'XII',
] as const;

export function toRomanMonth(month1To12: number): string {
  const idx = Math.min(12, Math.max(1, Math.floor(month1To12))) - 1;
  return ROMAN_MONTHS[idx] || 'I';
}

export function parseLetterDateParts(isoDate: string): { year: number; month: number; day: number } {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDate || '').trim());
  if (m) {
    const year = Number(m[1]);
    const month = Number(m[2]);
    const day = Number(m[3]);
    if (year >= 2000 && year <= 2100 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return { year, month, day };
    }
  }
  const now = new Date();
  return {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
  };
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatOfficialLetterNumber(
  sequenceNumber: number,
  unitCode: LetterUnitCode,
  categoryCode: LetterCategoryCode,
  letterDateIso: string
): string {
  const seqStr = String(Math.max(1, Math.floor(sequenceNumber))).padStart(3, '0');
  const { year, month } = parseLetterDateParts(letterDateIso);
  const roman = toRomanMonth(month);
  return `${seqStr}/${unitCode}/${categoryCode}/${roman}/${year}`;
}

export function getLetterUnitLabel(code: LetterUnitCode): string {
  return LETTER_UNITS.find((u) => u.code === code)?.name || code;
}

export function getLetterUnitShortLabel(code: LetterUnitCode): string {
  return LETTER_UNITS.find((u) => u.code === code)?.shortName || code;
}

export function getLetterCategoryLabel(code: LetterCategoryCode): string {
  return LETTER_CATEGORIES.find((c) => c.code === code)?.label || code;
}

export function getLetterCategoryShortLabel(code: LetterCategoryCode): string {
  return LETTER_CATEGORIES.find((c) => c.code === code)?.shortLabel || code;
}

export function formatLetterFileSize(bytes: number | undefined): string {
  if (!bytes || bytes <= 0) return '-';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb >= 100 ? Math.round(kb) : kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export interface PreparedLetterAttachment {
  dataUrl: string;
  fileName: string;
  mimeType: LetterFileMimeType;
  sizeBytes: number;
  originalSizeBytes: number;
  wasCompressed: boolean;
  dimensions?: { width: number; height: number };
}

/**
 * Validates and prepares an official letter archive file (JPG, JPEG, PNG, or PDF):
 * - Images (JPG/JPEG/PNG): compressed in-browser to max width 1200px at 80% JPEG quality
 *   so document text remains crisp while conserving Supabase Storage quota.
 * - PDF: strictly enforces the 2 MB maximum upload limit with a friendly Indonesian warning.
 */
export async function prepareOfficialLetterFile(file: File): Promise<PreparedLetterAttachment> {
  const lowerName = (file.name || '').toLowerCase();
  const rawType = (file.type || '').toLowerCase();

  const isPdf = rawType === 'application/pdf' || lowerName.endsWith('.pdf');
  const isJpeg =
    rawType === 'image/jpeg' ||
    rawType === 'image/jpg' ||
    lowerName.endsWith('.jpg') ||
    lowerName.endsWith('.jpeg');
  const isPng = rawType === 'image/png' || lowerName.endsWith('.png');

  if (!isPdf && !isJpeg && !isPng) {
    throw new Error(
      'Format file tidak didukung. Harap unggah file surat resmi berformat JPG, JPEG, PNG, atau PDF.'
    );
  }

  if (isPdf) {
    if (file.size > MAX_LETTER_PDF_BYTES) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
      throw new Error(
        `Ukuran file PDF terlalu besar (${sizeMb} MB). Batas maksimal unggahan PDF adalah 2 MB per file. Silakan kompres PDF terlebih dahulu.`
      );
    }
    const dataUrl = await loadFileAsDataUrl(file);
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'surat_resmi';
    const safeName = `${baseName.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 80)}.pdf`;
    return {
      dataUrl,
      fileName: safeName,
      mimeType: 'application/pdf',
      sizeBytes: file.size,
      originalSizeBytes: file.size,
      wasCompressed: false,
    };
  }

  // Image (JPG / JPEG / PNG): compress to max width 1200px, quality 80% JPEG
  const rawDataUrl = await loadFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);
  const naturalW = Math.max(1, img.naturalWidth || img.width || 1);
  const naturalH = Math.max(1, img.naturalHeight || img.height || 1);

  const scale = naturalW > MAX_LETTER_IMAGE_WIDTH ? MAX_LETTER_IMAGE_WIDTH / naturalW : 1;
  const targetW = Math.max(1, Math.round(naturalW * scale));
  const targetH = Math.max(1, Math.round(naturalH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser tidak mendukung kompresi gambar (Canvas tidak tersedia).');
  }

  // Crisp white paper background for transparent PNGs or scanned documents
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetW, targetH);

  let compressedDataUrl = canvas.toDataURL('image/jpeg', LETTER_IMAGE_JPEG_QUALITY);
  let compressedBytes = estimateDataUrlBytes(compressedDataUrl);

  // Safety guard: if an exceptionally dense tall scan still exceeds 2 MB, step quality slightly down
  let q = LETTER_IMAGE_JPEG_QUALITY;
  while (compressedBytes > MAX_LETTER_PDF_BYTES && q > 0.5) {
    q = Number((q - 0.08).toFixed(2));
    compressedDataUrl = canvas.toDataURL('image/jpeg', q);
    compressedBytes = estimateDataUrlBytes(compressedDataUrl);
  }

  if (compressedBytes > MAX_LETTER_PDF_BYTES) {
    throw new Error(
      'Ukuran gambar hasil kompresi masih melebihi 2 MB. Gunakan foto dengan resolusi lebih kecil.'
    );
  }

  const baseName = file.name.replace(/\.[^.]+$/, '') || 'surat_resmi';
  const safeName = `${baseName.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 80)}.jpg`;

  return {
    dataUrl: compressedDataUrl,
    fileName: safeName,
    mimeType: 'image/jpeg',
    sizeBytes: compressedBytes,
    originalSizeBytes: file.size,
    wasCompressed: true,
    dimensions: { width: targetW, height: targetH },
  };
}
