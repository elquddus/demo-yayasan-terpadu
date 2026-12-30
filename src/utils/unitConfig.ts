import type {
  ClassGroup,
  RAClassGroup,
  SchoolUnit,
  Teacher,
  TPAHalaqahGroup,
  UnitFilterMode,
} from '../types/school.ts';

export const RA_CLASS_GROUPS: RAClassGroup[] = ['PG', 'RA A1', 'RA A2', 'RA B1', 'RA B2'];
export const TPA_HALAQAH_GROUPS: TPAHalaqahGroup[] = [
  'Halaqah Pagi',
  'Halaqah Siang',
  'Halaqah Sore',
];
export const ALL_CLASS_GROUPS: ClassGroup[] = [...RA_CLASS_GROUPS, ...TPA_HALAQAH_GROUPS];

export function isTPAClassGroup(classGroup?: string | null): boolean {
  if (!classGroup) return false;
  const low = classGroup.toLowerCase();
  return (
    (TPA_HALAQAH_GROUPS as readonly string[]).includes(classGroup) ||
    classGroup === 'Kepala TPA' ||
    classGroup === 'Bendahara TPA' ||
    low.includes('halaqah') ||
    low.includes('halaqoh') ||
    low.includes('tpa')
  );
}

export function isBendaharaRole(role?: string | null): boolean {
  return (
    role === 'bendahara' ||
    role === 'bendahara_ra' ||
    role === 'bendahara_tpa'
  );
}

export function inferUnitFromClassGroup(classGroup?: string | null): SchoolUnit {
  return isTPAClassGroup(classGroup) ? 'TPA' : 'RA';
}

export function resolveRecordUnit(
  record?: { unit?: SchoolUnit | UnitFilterMode; classGroup?: string | null; category?: string } | null
): SchoolUnit {
  if (!record) return 'RA';
  if (record.unit === 'TPA') return 'TPA';
  if (record.unit === 'RA') return 'RA';
  if (record.category === 'Syahriah TPA') return 'TPA';
  if (record.classGroup) return inferUnitFromClassGroup(record.classGroup);
  return 'RA';
}

export function resolveScopedUnit(
  record?: { unit?: UnitFilterMode; target?: string } | null
): UnitFilterMode {
  if (!record) return 'RA';
  if (record.unit === 'TPA' || record.unit === 'RA' || record.unit === 'ALL') {
    return record.unit;
  }
  if (record.target && isTPAClassGroup(record.target)) {
    return 'TPA';
  }
  return 'RA';
}

export function matchesUnitFilter(
  recordUnit: SchoolUnit | UnitFilterMode | undefined,
  filter: UnitFilterMode,
  fallbackUnit: SchoolUnit | UnitFilterMode = 'RA'
): boolean {
  if (filter === 'ALL') return true;
  const effective = recordUnit ?? fallbackUnit;
  if (effective === 'ALL') return true;
  return effective === filter;
}

export function getDefaultClassGroupForUnit(unit: SchoolUnit): ClassGroup {
  return unit === 'TPA' ? TPA_HALAQAH_GROUPS[0] : 'RA A1';
}

export function getClassGroupsForUnit(unit: UnitFilterMode): ClassGroup[] {
  if (unit === 'RA') return RA_CLASS_GROUPS;
  if (unit === 'TPA') return TPA_HALAQAH_GROUPS;
  return ALL_CLASS_GROUPS;
}

export function getTeacherClassGroups(
  teacher?: Pick<Teacher, 'classGroup' | 'classGroups'> | null
): Teacher['classGroup'][] {
  if (!teacher) return [];
  const raw = Array.isArray(teacher.classGroups) && teacher.classGroups.length > 0
    ? teacher.classGroups
    : [teacher.classGroup];
  return Array.from(new Set(raw.filter(Boolean))) as Teacher['classGroup'][];
}

export function getTeacherTeachingClasses(
  teacher?: Pick<Teacher, 'classGroup' | 'classGroups'> | null
): ClassGroup[] {
  const groups = getTeacherClassGroups(teacher);
  const nonTeaching = new Set<string>([
    'Kepala RA',
    'Kepala TPA',
    'Bendahara RA',
    'Bendahara TPA',
    'Bendahara Yayasan',
    'Admin',
    'Pembina',
  ]);
  return groups.filter((g) => !nonTeaching.has(g)) as ClassGroup[];
}

export interface UnitTerminology {
  unit: SchoolUnit;
  shortName: string;
  unitShort: string;
  unitShortName: string;
  fullName: string;
  institutionName: string;
  studentLabel: string;
  studentSingular: string;
  learnerSingular: string;
  studentPlural: string;
  learnerPlural: string;
  teacherLabel: string;
  teacherSingular: string;
  teacherPlural: string;
  groupLabel: string;
  groupPlural: string;
  journalLabel: string;
  penghubungLabel: string;
  tuitionLabel: string;
  headLabel: string;
  badgeClasses: string;
  accentGradient: string;
}

export function getUnitTerminology(unit: SchoolUnit): UnitTerminology {
  if (unit === 'TPA') {
    return {
      unit: 'TPA',
      shortName: 'Unit TPA',
      unitShort: 'Unit TPA',
      unitShortName: 'Unit TPA',
      fullName: "Unit TPA (Taman Pendidikan Al-Qur'an)",
      institutionName: 'TPA Cendekia Nusantara',
      studentLabel: 'Santri',
      studentSingular: 'Santri',
      learnerSingular: 'Santri',
      studentPlural: 'Santri TPA',
      learnerPlural: 'Santri TPA',
      teacherLabel: 'Ustadz / Ustadzah',
      teacherSingular: 'Ustadz / Ustadzah',
      teacherPlural: 'Ustadz & Ustadzah TPA',
      groupLabel: 'Halaqah Mengaji',
      groupPlural: 'Halaqah Mengaji',
      journalLabel: "Setoran Mengaji (Iqra & Al-Qur'an)",
      penghubungLabel: 'Buku Penghubung',
      tuitionLabel: 'Syahriah TPA',
      headLabel: 'Kepala TPA',
      badgeClasses: 'bg-sky-50 text-sky-800 border-sky-200',
      accentGradient: 'from-[#0369A1] via-[#0EA5E9] to-[#0F2A4A]',
    };
  }
  return {
    unit: 'RA',
    shortName: 'Unit RA',
    unitShort: 'Unit RA',
    unitShortName: 'Unit RA',
    fullName: 'Unit RA (Raudhatul Athfal)',
    institutionName: 'RA Cendekia Nusantara',
    studentLabel: 'Siswa',
    studentSingular: 'Siswa',
    learnerSingular: 'Siswa',
    studentPlural: 'Siswa RA',
    learnerPlural: 'Siswa RA',
    teacherLabel: 'Guru / Wali Kelas',
    teacherSingular: 'Guru / Wali Kelas',
    teacherPlural: 'Guru & Wali Kelas RA',
    groupLabel: 'Kelompok Kelas',
    groupPlural: 'Kelompok Kelas RA',
    journalLabel: 'Jurnal Harian',
    penghubungLabel: 'Tabungan',
    tuitionLabel: 'SPP',
    headLabel: 'Kepala RA',
    badgeClasses: 'bg-[#EEF4FA] text-[#0F2A4A] border-[#C7D8EB]',
    accentGradient: 'from-[#0F2A4A] via-[#1B4978] to-[#0EA5E9]',
  };
}

export function formatUnitLabel(unit?: UnitFilterMode): string {
  if (unit === 'TPA') return 'Unit TPA';
  if (unit === 'ALL') return 'Semua Unit';
  return 'Unit RA';
}
