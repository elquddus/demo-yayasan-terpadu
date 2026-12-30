import { ClassGroup, SchoolUnit, Student, Teacher } from '../types/school';
import { resolveRecordUnit } from '../utils/unitConfig';

export const LEGACY_TPA_CONFIG_PATH = '';

export interface LegacyFirebaseConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  firestoreDatabaseId: string;
}

export interface StudentMigrationProfileUpdate {
  id: string;
  classGroup: ClassGroup;
  mengajiLevel?: Student['mengajiLevel'];
  mengajiDetail?: string;
  birthPlaceDate?: string;
  parentName?: string;
  parentPhone?: string;
  address?: string;
  parentPin?: string;
}

export interface UnitMigrationStats {
  source: 'firestore' | 'local';
  scannedAt: string;
  raStudents: number;
  raTeachers: number;
  tpaStudents: number;
  tpaTeachers: number;
  unlabeledStudents: number;
  unlabeledTeachers: number;
  unlabeledClasses: number;
  unlabeledTotal: number;
  tpaCandidateStudents: number;
  tpaCandidateTeachers: number;
  legacyGuruTpaCount: number;
  totalStudents: number;
  totalTeachers: number;
}

export interface UnitMigrationResult {
  ok: boolean;
  targetUnit: SchoolUnit;
  updatedStudents: number;
  updatedTeachers: number;
  updatedClasses: number;
  updatedSupporting: number;
  importedLegacyStudents: number;
  importedLegacyTeachers: number;
  syncedLegacyHalaqah: number;
  skippedDuplicates: number;
  totalUpdated: number;
  legacyDatabaseId?: string;
  message: string;
  error?: string;
}

export async function loadLegacyTpaConfig(): Promise<LegacyFirebaseConfig> {
  return {
    projectId: 'demo-local',
    appId: 'demo-local',
    apiKey: '',
    authDomain: '',
    firestoreDatabaseId: 'demo-local',
  };
}

export function computeLocalMigrationStats(
  students: Student[],
  teachers: Teacher[]
): UnitMigrationStats {
  const raStudents = students.filter((s) => resolveRecordUnit(s) === 'RA').length;
  const tpaStudents = students.filter((s) => resolveRecordUnit(s) === 'TPA').length;
  const raTeachers = teachers.filter((t) => resolveRecordUnit(t) === 'RA').length;
  const tpaTeachers = teachers.filter((t) => resolveRecordUnit(t) === 'TPA').length;
  return {
    source: 'local',
    scannedAt: new Date().toISOString(),
    raStudents,
    raTeachers,
    tpaStudents,
    tpaTeachers,
    unlabeledStudents: 0,
    unlabeledTeachers: 0,
    unlabeledClasses: 0,
    unlabeledTotal: 0,
    tpaCandidateStudents: 0,
    tpaCandidateTeachers: 0,
    legacyGuruTpaCount: 0,
    totalStudents: students.length,
    totalTeachers: teachers.length,
  };
}

export async function scanFirestoreUnitMigrationStats(
  students: Student[],
  teachers: Teacher[]
): Promise<UnitMigrationStats> {
  return computeLocalMigrationStats(students, teachers);
}

export async function migrateUnlabeledDocsToRA(): Promise<UnitMigrationResult> {
  return {
    ok: true,
    targetUnit: 'RA',
    updatedStudents: 0,
    updatedTeachers: 0,
    updatedClasses: 0,
    updatedSupporting: 0,
    importedLegacyStudents: 0,
    importedLegacyTeachers: 0,
    syncedLegacyHalaqah: 0,
    skippedDuplicates: 0,
    totalUpdated: 0,
    message: 'Mode Demo Lokal aktif — seluruh data siswa & guru sudah terklasifikasi per unit.',
  };
}

export async function migrateHalaqahDocsToTPA(): Promise<UnitMigrationResult> {
  return {
    ok: true,
    targetUnit: 'TPA',
    updatedStudents: 0,
    updatedTeachers: 0,
    updatedClasses: 0,
    updatedSupporting: 0,
    importedLegacyStudents: 0,
    importedLegacyTeachers: 0,
    syncedLegacyHalaqah: 0,
    skippedDuplicates: 0,
    totalUpdated: 0,
    message: 'Mode Demo Lokal aktif — seluruh data Unit TPA sudah tersedia di browser lokal.',
  };
}

export async function recoverLegacyTpaMengajiLevels(_students?: Student[]): Promise<{
  ok: boolean;
  updates: StudentMigrationProfileUpdate[];
  message: string;
}> {
  return {
    ok: true,
    updates: [],
    message: 'Mode Demo Lokal aktif — data capaian mengaji santri sudah lengkap.',
  };
}
