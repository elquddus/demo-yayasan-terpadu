import type { SchoolUnit, UserRole } from './school.ts';

export type NotulenKategori =
  | 'Rapat Pimpinan Yayasan'
  | 'Rapat Unit RA'
  | 'Rapat Unit TPA'
  | 'Rapat Gabungan Semua Pegawai';

export const NOTULEN_KATEGORI_LIST: NotulenKategori[] = [
  'Rapat Pimpinan Yayasan',
  'Rapat Unit RA',
  'Rapat Unit TPA',
  'Rapat Gabungan Semua Pegawai',
];

export interface NotulenAttendee {
  id: string;
  name: string;
  roleLabel: string;
  unit: SchoolUnit | 'Yayasan';
}

export interface NotulenActionItem {
  id: string;
  tugas: string;
  pic: string;
  tenggat?: string;
}

export interface NotulenRapatRecord {
  id: string;
  sequenceNumber: number;
  year: number;
  month: number;
  nomorNotulen: string;
  judulRapat: string;
  kategoriRapat: NotulenKategori;
  tanggalRapat: string; // YYYY-MM-DD
  jamMulai: string; // HH:mm
  jamSelesai: string; // HH:mm
  tempatRapat: string;
  pimpinanRapat: string;
  namaNotulis: string;
  pesertaHadir: NotulenAttendee[];
  pesertaTamu: string;
  pembahasan: string;
  keputusan: string;
  tindakLanjut: NotulenActionItem[];
  createdById: string;
  createdByName: string;
  createdByRole: string;
  createdAt: string;
  updatedAt: string;
}

export interface NotulenPayloadInput {
  judulRapat: string;
  kategoriRapat: NotulenKategori;
  tanggalRapat: string;
  jamMulai: string;
  jamSelesai: string;
  tempatRapat: string;
  pimpinanRapat: string;
  namaNotulis: string;
  pesertaHadir: NotulenAttendee[];
  pesertaTamu: string;
  pembahasan: string;
  keputusan: string;
  tindakLanjut: NotulenActionItem[];
}

export const NOTULEN_MANAGE_ROLES: UserRole[] = [
  'admin',
  'pembina',
  'kepala_tpa',
  'bendahara',
  'bendahara_ra',
  'bendahara_tpa',
];

export const NOTULEN_READ_ROLES: UserRole[] = [
  ...NOTULEN_MANAGE_ROLES,
  'guru',
  'staf',
];

export function canManageNotulenRole(role?: UserRole | null): boolean {
  if (!role) return false;
  return NOTULEN_MANAGE_ROLES.includes(role);
}

export function canViewNotulenRole(role?: UserRole | null): boolean {
  if (!role) return false;
  return NOTULEN_READ_ROLES.includes(role);
}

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

export function formatNotulenNumber(
  sequenceNumber: number,
  month: number,
  year: number
): string {
  const seqStr = String(Math.max(1, Math.floor(sequenceNumber))).padStart(3, '0');
  const roman = ROMAN_MONTHS[Math.min(12, Math.max(1, month)) - 1] || 'I';
  return `${seqStr}/NOT-CN/${roman}/${year}`;
}
