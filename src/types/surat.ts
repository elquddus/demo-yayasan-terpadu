import type { UserRole } from './school.ts';

export type LetterUnitCode = 'YMJ' | 'RA-MJ' | 'TPA-MJ' | 'MT-MJ';

export type LetterCategoryCode = 'ED' | 'UND' | 'ST' | 'SK' | 'KET' | 'PMH' | 'UM';

export type LetterStatus = 'Draft' | 'Terkirim' | 'Diarsipkan';

export type LetterStorageType = 'supabase-storage' | 'supabase-db';

export type LetterFileMimeType = 'image/jpeg' | 'image/png' | 'application/pdf';

export interface OfficialLetter {
  id: string;
  sequenceNumber: number;
  year: number;
  month: number;
  letterNumber: string;
  unitCode: LetterUnitCode;
  categoryCode: LetterCategoryCode;
  letterDate: string; // YYYY-MM-DD
  subject: string;
  recipient: string;
  authorName: string;
  authorAccountId: string;
  authorRole: UserRole;
  status: LetterStatus;
  notes?: string;
  fileStorageType?: LetterStorageType;
  fileBucket?: string;
  filePath?: string;
  fileName?: string;
  fileMimeType?: LetterFileMimeType;
  fileSizeBytes?: number;
  fileUploadedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LetterUnitMeta {
  code: LetterUnitCode;
  name: string;
  shortName: string;
  badgeClass: string;
}

export interface LetterCategoryMeta {
  code: LetterCategoryCode;
  label: string;
  shortLabel: string;
}

export const LETTER_UNITS: LetterUnitMeta[] = [
  {
    code: 'YMJ',
    name: 'Yayasan Cendekia Nusantara (YCN)',
    shortName: 'Yayasan (YCN)',
    badgeClass: 'bg-[#EEF4FA] text-[#0F2A4A] border-[#C7D8EB]',
  },
  {
    code: 'RA-MJ',
    name: 'Unit RA Cendekia Nusantara',
    shortName: 'Unit RA',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  {
    code: 'TPA-MJ',
    name: 'Unit TPA Cendekia Nusantara',
    shortName: 'Unit TPA',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  {
    code: 'MT-MJ',
    name: "Majlis Ta'lim Cendekia Nusantara",
    shortName: "Majlis Ta'lim",
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
];

export const LETTER_CATEGORIES: LetterCategoryMeta[] = [
  { code: 'ED', label: 'Surat Pemberitahuan / Edaran (ED)', shortLabel: 'Edaran (ED)' },
  { code: 'UND', label: 'Surat Undangan (UND)', shortLabel: 'Undangan (UND)' },
  { code: 'ST', label: 'Surat Tugas (ST)', shortLabel: 'Surat Tugas (ST)' },
  { code: 'SK', label: 'Surat Keputusan (SK)', shortLabel: 'SK (SK)' },
  { code: 'KET', label: 'Surat Keterangan (KET)', shortLabel: 'Keterangan (KET)' },
  { code: 'PMH', label: 'Surat Permohonan / Kerjasama (PMH)', shortLabel: 'Permohonan (PMH)' },
  { code: 'UM', label: 'Surat Umum / Lainnya (UM)', shortLabel: 'Umum (UM)' },
];

export const LETTER_STATUSES: LetterStatus[] = ['Draft', 'Terkirim', 'Diarsipkan'];

export const OFFICIAL_LETTER_ALLOWED_ROLES: UserRole[] = ['pembina', 'admin', 'kepala_tpa'];

export function isOfficialLetterAuthorizedRole(role: UserRole | undefined | null): boolean {
  if (!role) return false;
  return role === 'pembina' || role === 'admin' || role === 'kepala_tpa';
}
