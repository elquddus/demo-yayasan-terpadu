/**
 * Offline / Local-Only Media Storage Helper for Demo Mode.
 * Compresses images in-browser (<95 KB) and returns data URLs directly for localStorage/IndexedDB
 * without uploading anything to external cloud buckets.
 */
import type { PersistedState, SchoolUnit } from '../types/school';
import {
  compressImageElementUnder100KB,
  estimateDataUrlBytes,
  loadImageElement,
} from '../utils/imageCompression';

export const SUPABASE_MEDIA_BUCKET = 'demo-local-media';
export const MAX_STORAGE_IMAGE_BYTES = 95 * 1024;

export type SupabaseMediaFolder =
  | 'profil/murid'
  | 'profil/pegawai'
  | 'profil/pengurus'
  | 'bukti-transfer';

export function isDataImageUrl(value?: string | null): value is string {
  return typeof value === 'string' && /^data:image\/[a-z0-9.+-]+;base64,/i.test(value.trim());
}

export function isRemoteHttpUrl(value?: string | null): value is string {
  return typeof value === 'string' && /^https?:\/\//i.test(value.trim());
}

export function isSupabaseStoragePublicUrl(value?: string | null): boolean {
  if (!isRemoteHttpUrl(value)) return false;
  return value.includes('/storage/v1/object/public/');
}

export async function ensureDataUrlUnder100KB(
  dataUrl: string,
  options?: { isProfilePhoto?: boolean; maxBytes?: number }
): Promise<{ dataUrl: string; sizeBytes: number }> {
  const maxBytes = options?.maxBytes ?? MAX_STORAGE_IMAGE_BYTES;
  const currentBytes = estimateDataUrlBytes(dataUrl);
  if (currentBytes > 0 && currentBytes <= maxBytes && /^data:image\/jpeg;base64,/i.test(dataUrl)) {
    return { dataUrl, sizeBytes: currentBytes };
  }
  try {
    const img = await loadImageElement(dataUrl);
    const compressed = await compressImageElementUnder100KB(img, currentBytes, {
      maxDimension: options?.isProfilePhoto ? 320 : 960,
      maxBytes: Math.min(maxBytes, MAX_STORAGE_IMAGE_BYTES),
      squareCrop: false,
    });
    return { dataUrl: compressed.dataUrl, sizeBytes: compressed.sizeBytes };
  } catch {
    return { dataUrl, sizeBytes: currentBytes };
  }
}

export interface UploadMediaResult {
  ok: boolean;
  publicUrl?: string;
  storagePath?: string;
  sizeBytes?: number;
  error?: string;
  bucketMissing?: boolean;
}

export async function uploadImageDataUrlToSupabaseStorage(params: {
  dataUrl: string;
  folder: SupabaseMediaFolder;
  entityId: string;
  fileNameHint?: string;
  isProfilePhoto?: boolean;
  maxBytes?: number;
}): Promise<UploadMediaResult> {
  const rawUrl = String(params.dataUrl || '').trim();
  if (!/^data:image\/[a-z0-9.+-]+;base64,/i.test(rawUrl)) {
    if (/^https?:\/\//i.test(rawUrl) || rawUrl.startsWith('/')) {
      return { ok: true, publicUrl: rawUrl };
    }
    return { ok: false, error: 'Data gambar tidak valid.' };
  }

  const ensured = await ensureDataUrlUnder100KB(rawUrl, {
    isProfilePhoto: params.isProfilePhoto,
    maxBytes: params.maxBytes ?? MAX_STORAGE_IMAGE_BYTES,
  });

  return {
    ok: true,
    publicUrl: ensured.dataUrl,
    storagePath: `local/${params.folder}/${params.entityId}.jpg`,
    sizeBytes: ensured.sizeBytes,
  };
}

export interface MediaMigrationReport {
  totalFound: number;
  migratedCount: number;
  failedCount: number;
  bucketMissing: boolean;
  errors: string[];
  updatedState: PersistedState;
  state: PersistedState;
  uploadedStudentPhotos: number;
  uploadedTeacherPhotos: number;
  uploadedManagementPhotos: number;
  uploadedTransferProofs: number;
  linkedReceiptProofs: number;
}

export async function migrateStateMediaToSupabaseStorage(
  state: PersistedState
): Promise<MediaMigrationReport> {
  return {
    totalFound: 0,
    migratedCount: 0,
    failedCount: 0,
    bucketMissing: false,
    errors: [],
    updatedState: state,
    state,
    uploadedStudentPhotos: 0,
    uploadedTeacherPhotos: 0,
    uploadedManagementPhotos: 0,
    uploadedTransferProofs: 0,
    linkedReceiptProofs: 0,
  };
}

export async function reserveNextReceiptNumberFromSupabase(
  unit: SchoolUnit = 'RA',
  existing: Iterable<string | { receiptNo?: string; receiptNumber?: string }> = []
): Promise<string> {
  return generateCollisionSafeReceiptNumber(unit, existing);
}

export function generateCollisionSafeReceiptNumber(
  unit: SchoolUnit = 'RA',
  existingNumbers: Iterable<string | { receiptNo?: string; receiptNumber?: string }> = []
): string {
  const existing = new Set<string>();
  for (const item of existingNumbers) {
    if (typeof item === 'string') existing.add(item);
    else if (item?.receiptNo) existing.add(item.receiptNo);
    else if (item?.receiptNumber) existing.add(item.receiptNumber);
  }
  const now = new Date();
  const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
  const unitCode = unit === 'TPA' ? 'TPA' : 'RA';
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const rand = Math.floor(1000 + Math.random() * 9000);
    const candidate = `KW-CN-${unitCode}/${ym}/${rand}`;
    if (!existing.has(candidate)) return candidate;
  }
  return `KW-CN-${unitCode}/${ym}/${Date.now().toString().slice(-5)}`;
}
