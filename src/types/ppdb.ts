import type { ClassGroup, SchoolUnit, UserRole } from './school.ts';

export type PpdbDbStatus = 'pending' | 'verified' | 'diterima' | 'ditolak';

export type PpdbStatus = 'Menunggu Verifikasi' | 'Terverifikasi' | 'Diterima' | 'Ditolak';

export function normalizePpdbStatus(raw: unknown): PpdbStatus | null {
  const clean = String(raw ?? '').trim().toLowerCase();
  if (!clean) return null;
  if (clean === 'pending' || clean === 'menunggu verifikasi' || clean === 'menunggu') {
    return 'Menunggu Verifikasi';
  }
  if (clean === 'verified' || clean === 'terverifikasi' || clean === 'verifikasi') {
    return 'Terverifikasi';
  }
  if (clean === 'diterima' || clean === 'accepted' || clean === 'approved') {
    return 'Diterima';
  }
  if (clean === 'ditolak' || clean === 'rejected') {
    return 'Ditolak';
  }
  return null;
}

export function mapDbStatusToPpdbStatus(raw: unknown): PpdbStatus {
  return normalizePpdbStatus(raw) || 'Menunggu Verifikasi';
}

export function mapPpdbStatusToDbStatus(raw: unknown): PpdbDbStatus {
  const normalized = normalizePpdbStatus(raw);
  if (normalized === 'Terverifikasi') return 'verified';
  if (normalized === 'Diterima') return 'diterima';
  if (normalized === 'Ditolak') return 'ditolak';
  return 'pending';
}

export type PpdbDocType = 'photo' | 'kk' | 'akta';

export interface PpdbDocumentMeta {
  storageType: 'supabase-storage' | 'supabase-db' | 'local-disk';
  bucket?: string;
  filePath?: string;
  fileName: string;
  mimeType: 'image/jpeg' | 'image/png';
  sizeBytes: number;
  uploadedAt: string;
}

export type PpdbRaGroupLevel = 'PG' | 'A' | 'B';

export const PPDB_RA_GROUP_OPTIONS: ReadonlyArray<{
  value: PpdbRaGroupLevel;
  label: string;
  description: string;
}> = [
  {
    value: 'PG',
    label: 'Kelompok PG (Playgroup)',
    description: 'Usia ± 3 – 4 tahun · Pengenalan bermain sambil belajar',
  },
  {
    value: 'A',
    label: 'Kelompok A',
    description: 'Usia ± 4 – 5 tahun · Persiapan dasar membaca, berhitung & adab',
  },
  {
    value: 'B',
    label: 'Kelompok B',
    description: 'Usia ± 5 – 6 tahun · Persiapan masuk jenjang SD / MI',
  },
];

export const DEFAULT_PPDB_WA_RA = '081234567890';
export const DEFAULT_PPDB_WA_TPA = '081234567890';
export const DEFAULT_PPDB_WA_TPA_SECONDARY = '081234567891';
export const DEFAULT_PPDB_POSTER_ASSET_URL = '/banner-ppdb-cendekia.jpg';
export const DEFAULT_PPDB_TPA_POSTER_ASSET_URL = '/banner-ppdb-cendekia.jpg';

export interface PpdbBannerConfig {
  enabled: boolean;
  imageUrl: string;
  hasCustomUpload: boolean;
  storageType?: 'default-asset' | 'supabase-storage' | 'supabase-db';
  fileName?: string;
  mimeType?: 'image/jpeg' | 'image/png' | 'image/webp';
  sizeBytes?: number;
  version?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export const DEFAULT_PPDB_BANNER_CONFIG: PpdbBannerConfig = {
  enabled: true,
  imageUrl: DEFAULT_PPDB_POSTER_ASSET_URL,
  hasCustomUpload: false,
  storageType: 'default-asset',
  fileName: 'Poster_PPDB_RA_Cendekia_Nusantara.jpg',
  mimeType: 'image/jpeg',
};

export const DEFAULT_PPDB_TPA_BANNER_CONFIG: PpdbBannerConfig = {
  enabled: true,
  imageUrl: DEFAULT_PPDB_TPA_POSTER_ASSET_URL,
  hasCustomUpload: false,
  storageType: 'default-asset',
  fileName: 'Brosur_PPDB_TPA_Cendekia_Nusantara.jpg',
  mimeType: 'image/jpeg',
};

export interface PpdbBannersBundle {
  ra: PpdbBannerConfig;
  tpa: PpdbBannerConfig;
}

export const DEFAULT_PPDB_BANNERS_BUNDLE: PpdbBannersBundle = {
  ra: DEFAULT_PPDB_BANNER_CONFIG,
  tpa: DEFAULT_PPDB_TPA_BANNER_CONFIG,
};

export function formatPpdbRaGroupLabel(level?: PpdbRaGroupLevel | string): string {
  if (level === 'PG') return 'Kelompok PG (Playgroup)';
  if (level === 'A') return 'Kelompok A';
  if (level === 'B') return 'Kelompok B';
  return '';
}

export interface PpdbRegistration {
  id: string;
  registrationNumber: string; // e.g., PPDB-2027-001
  sequenceNumber: number;
  registrationYear: number;
  unit: SchoolUnit; // 'RA' | 'TPA'
  raGroupLevel?: PpdbRaGroupLevel; // 'PG' | 'A' | 'B' (khusus Unit RA)
  academicYear: string; // e.g., '2027/2028'
  fullName: string;
  nickname: string;
  birthPlace: string;
  birthDate: string; // YYYY-MM-DD
  birthPlaceDate: string; // formatted e.g. 'Jakarta, 12 Mei 2022'
  gender: 'L' | 'P';
  address: string;
  parentName?: string; // Nama Orang Tua / Wali (ppdb_registrations.parent_name)
  fatherName: string;
  motherName: string;
  parentPhone: string; // normalized 08... (ppdb_registrations.whatsapp)
  avatarDataUrl?: string; // <20KB portrait avatar ready for active student profile
  documents: {
    photo?: PpdbDocumentMeta;
    kk?: PpdbDocumentMeta;
    akta?: PpdbDocumentMeta;
  };
  status: PpdbStatus;
  dbStatus?: PpdbDbStatus;
  notes?: string; // Catatan Tambahan (ppdb_registrations.notes)
  adminNotes?: string;
  approvedStudentId?: string;
  approvedStudentNis?: string;
  approvedClassGroup?: ClassGroup;
  approvedAt?: string;
  approvedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PpdbPublicStatusItem {
  registrationNumber: string;
  fullName: string;
  nickname: string;
  unit: SchoolUnit;
  raGroupLevel?: PpdbRaGroupLevel;
  academicYear: string;
  status: PpdbStatus;
  createdAt: string;
  adminNotes?: string;
  approvedStudentNis?: string;
  approvedClassGroup?: ClassGroup;
  approvedAt?: string;
}

export interface PpdbPublicConfig {
  schoolName: string;
  schoolAddress: string;
  defaultAcademicYear: string;
  academicYearOptions: string[];
  adminWhatsappPhone: string;
  adminWhatsappLabel: string;
  raWhatsappPhone: string;
  tpaWhatsappPhone: string;
  supabaseConfigured: boolean;
}

export const PPDB_AUTHORIZED_ROLES: UserRole[] = [
  'pembina',
  'admin',
  'kepala_tpa',
];

export function isPpdbAuthorizedRole(role?: UserRole | string | null): boolean {
  if (!role) return false;
  return (PPDB_AUTHORIZED_ROLES as string[]).includes(role);
}
