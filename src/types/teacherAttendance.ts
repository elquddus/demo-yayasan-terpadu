import type { SchoolUnit, UserRole } from './school.ts';

export type TeacherCheckInStatus = 'Hadir' | 'Izin' | 'Sakit';

export type TeacherRecapDailyStatus = TeacherCheckInStatus | 'Belum Absen' | 'Alpha';

export type TeacherLocationStatus =
  | 'Di Area Sekolah'
  | 'Luar Area'
  | 'Lokasi Tidak Aktif';

export type EmployeeCategory = 'guru' | 'staf';
export type EmployeeCategoryFilter = 'ALL' | EmployeeCategory;

export interface TeacherAttendanceRecord {
  id: string;
  /** Stable identifier linking to Teacher.id or fallback accountId */
  teacherId: string;
  accountId: string;
  teacherName: string;
  roleLabel: string;
  employeeCategory: EmployeeCategory;
  unit: SchoolUnit;
  /** Authoritative WIB (Asia/Jakarta) date: YYYY-MM-DD */
  date: string;
  /** Authoritative WIB arrival/submission time: HH:mm */
  checkInTime: string;
  status: TeacherCheckInStatus;
  /** Short note required/optional for Izin or Sakit */
  note: string;
  locationStatus: TeacherLocationStatus;
  latitude?: number | null;
  longitude?: number | null;
  accuracyMeters?: number | null;
  distanceMeters?: number | null;
  createdAt: string;
}

export interface SchoolGeofenceConfig {
  latitude: number;
  longitude: number;
  radiusMeters: number;
  label: string;
  updatedAt?: string;
  updatedBy?: string;
}

export const DEFAULT_SCHOOL_GEOFENCE: SchoolGeofenceConfig = {
  // Lokasi simulasi demo Yayasan Cendekia Nusantara
  latitude: -6.20000,
  longitude: 106.81666,
  radiusMeters: 250,
  label: 'Area Kampus Yayasan Cendekia Nusantara (Simulasi Demo)',
};

export interface TeacherMonthlySummaryRow {
  teacherId: string;
  teacherName: string;
  nip: string;
  roleLabel: string;
  employeeCategory: EmployeeCategory;
  unit: SchoolUnit;
  photoUrl?: string;
  /** Attendance record on the selected date filter (if any) */
  selectedDateRecord: TeacherAttendanceRecord | null;
  selectedDateStatus: TeacherRecapDailyStatus;
  hadirCount: number;
  izinCount: number;
  sakitCount: number;
  alphaCount: number;
  totalWorkingDays: number;
  onSiteCount: number;
  offSiteCount: number;
}

export interface TeacherAttendanceSyncStatus {
  supabaseConfigured: boolean;
  supabaseSynced: boolean;
  dataSource: 'supabase' | 'local';
  activeTable: 'absensi_guru' | 'workspace_domains' | 'local';
  lastSyncedAt: string;
  pendingLocalCount: number;
  message: string;
}

export interface TeacherAttendanceMeResponse {
  ok: true;
  todayIso: string;
  month: string;
  unit: SchoolUnit;
  teacherName: string;
  roleLabel: string;
  todayRecord: TeacherAttendanceRecord | null;
  monthlyRecords: TeacherAttendanceRecord[];
  geofence: SchoolGeofenceConfig;
  syncStatus?: TeacherAttendanceSyncStatus;
}

export interface TeacherAttendanceRecapResponse {
  ok: true;
  todayIso: string;
  selectedDate: string;
  selectedMonth: string;
  unit: 'ALL' | SchoolUnit;
  category: EmployeeCategoryFilter;
  workingDaysInMonth: number;
  geofence: SchoolGeofenceConfig;
  summaryRows: TeacherMonthlySummaryRow[];
  monthlyRecords: TeacherAttendanceRecord[];
  syncStatus?: TeacherAttendanceSyncStatus;
}

export const TEACHER_ATTENDANCE_STAFF_ROLES: UserRole[] = [
  'guru',
  'staf',
  'pembina',
  'admin',
  'kepala_tpa',
  'bendahara',
  'bendahara_ra',
  'bendahara_tpa',
];

export const TEACHER_ATTENDANCE_LEADERSHIP_ROLES: UserRole[] = [
  'pembina',
  'admin',
  'kepala_tpa',
];

export function isTeacherAttendanceLeadershipRole(
  role?: UserRole | null
): boolean {
  if (!role) return false;
  return TEACHER_ATTENDANCE_LEADERSHIP_ROLES.includes(role);
}
