export type PortalMode = 'wali' | 'guru' | 'staf' | 'yayasan';
export type SchoolUnit = 'RA' | 'TPA';
export type UnitFilterMode = 'ALL' | 'RA' | 'TPA';
export type YayasanRole =
  | 'pembina'
  | 'bendahara'
  | 'bendahara_ra'
  | 'bendahara_tpa'
  | 'admin'
  | 'kepala_tpa';
export type RAClassGroup = 'PG' | 'RA A1' | 'RA A2' | 'RA B1' | 'RA B2';
export type TPAHalaqahGroup =
  | 'Halaqah Pagi'
  | 'Halaqah Siang'
  | 'Halaqah Sore'
  | 'Halaqoh Ustzh. Siti (PAGI)'
  | 'Halaqoh Ustzh. Siti (SIANG)'
  | 'Halaqoh Ustzh. Siti (SORE)'
  | 'Halaqoh Ustzh. Rofiqoh (PAGI)'
  | 'Halaqoh Ustzh. Rofiqoh (SIANG)'
  | 'Halaqoh Ustzh. Rofiqoh (SORE)'
  | 'Halaqoh Ustzh. Maria (PAGI)'
  | 'Halaqoh Ustzh. Maria (SIANG)'
  | 'Halaqoh Ustzh. Maria (SORE)'
  | 'Halaqoh Ust. Syamsudin (PAGI)'
  | 'Halaqoh Ust. Syamsudin (SIANG)'
  | 'Halaqoh Ust. Syamsudin (SORE)'
  | 'Halaqoh Ust. Badru Tamam (PAGI)'
  | 'Halaqoh Ust. Badru Tamam (SIANG)'
  | 'Halaqoh Ust. Badru Tamam (SORE)'
  | 'Halaqoh Ust. Haidir (SIANG)'
  | 'Halaqoh Ust. Haidir (SORE)';
export type ClassGroup = RAClassGroup | TPAHalaqahGroup;
export type MengajiLevel = "Al Qur'an" | 'Iqro';

export type BillCategory =
  | 'SPP'
  | 'Syahriah TPA'
  | 'Tabungan Wajib'
  | 'Uang Kegiatan'
  | 'Uang Ekskul';

export type PaymentMethod =
  | 'Transfer Bank Mandiri'
  | 'Bayar Cash / Tunai di Kantor';

export type BillStatus =
  | 'Belum Lunas'
  | 'Menunggu Verifikasi Bendahara'
  | 'Bayar Tunai di Kantor (Menunggu Pelunasan)'
  | 'Lunas';

export type AttendanceStatus = 'Hadir' | 'Sakit' | 'Izin' | 'Alpa' | 'Libur' | 'Belum Absen';

export type SavingsType = 'Tabungan Wajib' | 'Tabungan Harian';

export type CashbookCategory =
  | 'SPP'
  | 'Syahriah TPA'
  | 'Tabungan Wajib'
  | 'Tabungan Harian'
  | 'Uang Kegiatan'
  | 'Uang Ekskul'
  | 'Operasional'
  | 'ATK'
  | 'Konsumsi';

export interface Student {
  id: string;
  unit?: SchoolUnit;
  nis: string;
  nisn: string;
  name: string;
  nickname: string;
  gender: 'L' | 'P';
  classGroup: ClassGroup;
  mengajiLevel?: MengajiLevel;
  mengajiDetail?: string;
  birthPlaceDate: string;
  parentName: string;
  parentPhone: string;
  parentPin?: string;
  pinConfigured?: boolean;
  pinMustChange?: boolean;
  address: string;
  isParentPortalChild?: boolean;
  mandatorySavingsBalance: number;
  dailySavingsBalance: number;
  ekskulEnrolled: string[];
  status: 'Aktif' | 'Nonaktif';
  academicYear?: string;
  archived?: boolean;
  archiveReason?: string;
  archivedAt?: string;
  photoUrl?: string;
}

export interface Teacher {
  id: string;
  unit?: SchoolUnit;
  nip: string;
  name: string;
  role: string;
  classGroup:
    | ClassGroup
    | 'Kepala RA'
    | 'Kepala TPA'
    | 'Bendahara RA'
    | 'Bendahara TPA'
    | 'Bendahara Yayasan'
    | 'Admin'
    | 'Pembina'
    | 'Staf & Karyawan';
  classGroups?: (
    | ClassGroup
    | 'Kepala RA'
    | 'Kepala TPA'
    | 'Bendahara RA'
    | 'Bendahara TPA'
    | 'Bendahara Yayasan'
    | 'Admin'
    | 'Pembina'
    | 'Staf & Karyawan'
  )[];
  phone: string;
  email?: string;
  pin?: string;
  pinConfigured?: boolean;
  pinMustChange?: boolean;
  education: string;
  status: 'Aktif' | 'Nonaktif';
  photoUrl?: string;
}

export interface BillItem {
  id: string;
  unit?: SchoolUnit;
  studentId: string;
  month: string;
  category: BillCategory;
  title: string;
  description: string;
  amount: number;
  dueDate: string;
  status: BillStatus;
  paidAt?: string;
  paymentMethod?: PaymentMethod;
  receiptNo?: string;
  submittedAt?: string;
  transferProofImage?: string;
  transferProofFileName?: string;
  transferSenderName?: string;
  paymentBatchId?: string;
  rejectionReason?: string;
}

export interface DigitalReceipt {
  receiptNo: string;
  unit?: SchoolUnit;
  studentId: string;
  studentName: string;
  classGroup: ClassGroup;
  parentName: string;
  paidAt: string;
  paymentMethod: PaymentMethod;
  items: {
    billId: string;
    category: BillCategory | SavingsType;
    title: string;
    amount: number;
  }[];
  totalAmount: number;
  verificationStatus?: string;
  verifiedBy?: string;
  transferProofUrl?: string;
  transferProofFileName?: string;
  transferSenderName?: string;
  note?: string;
}

export interface SavingsTransaction {
  id: string;
  unit?: SchoolUnit;
  studentId: string;
  date: string;
  time: string;
  savingsType: SavingsType;
  direction: 'Masuk' | 'Keluar';
  amount: number;
  balanceAfter: number;
  note: string;
  recordedBy: string;
  validationStatus:
    | 'Tervalidasi'
    | 'Menunggu Konfirmasi Wali Kelas'
    | 'Menunggu Validasi'
    | 'Ditolak';
  paymentMethod?: PaymentMethod;
  recipientRole?: 'Wali Kelas' | 'Bendahara';
  transferSenderName?: string;
  transferProofImage?: string;
  transferProofFileName?: string;
  balanceApplied?: boolean;
}

export interface DayAttendanceEntry {
  status: AttendanceStatus;
  arrivalTime?: string;
  pickupTime?: string;
  pickupBy?: string;
  note?: string;
  updatedAtMs?: number;
}

export interface AttendanceRecord {
  id: string;
  unit?: SchoolUnit;
  studentId: string;
  date: string;
  status: AttendanceStatus;
  arrivalTime?: string;
  pickupTime?: string;
  pickupBy?: string;
  note?: string;
  weeklyLog?: Record<string, DayAttendanceEntry>;
  monthlySummary: {
    hadir: number;
    sakit: number;
    izin: number;
    alpa: number;
  };
}

export interface LeaveNotice {
  id: string;
  unit?: SchoolUnit;
  studentId: string;
  studentName: string;
  classGroup: ClassGroup;
  parentName: string;
  date: string;
  type: 'Sakit' | 'Izin';
  reason: string;
  submittedAt: string;
  confirmedByTeacher: boolean;
  confirmedAt?: string;
}

export type TPASetoranType = 'Iqra' | "Al-Qur'an" | 'Tahfidz';
export type TPASetoranQuality = 'Lancar' | 'Cukup Lancar' | 'Perlu Murajaah';

export interface DailyJournal {
  id: string;
  unit?: SchoolUnit;
  studentId: string;
  date: string;
  teacherName: string;
  hafalan: string;
  iqraProgress: string;
  mood: 'Ceria & Aktif' | 'Tenang & Fokus' | 'Semangat Bermain' | 'Perlu Pendampingan';
  activityNote: string;
  setoranType?: TPASetoranType;
  setoranDetail?: string;
  setoranQuality?: TPASetoranQuality;
  bukuPenghubungNote?: string;
}

export interface CashbookEntry {
  id: string;
  unit?: SchoolUnit;
  date: string;
  time: string;
  category: CashbookCategory;
  type: 'Masuk' | 'Keluar';
  description: string;
  amount: number;
  referenceNo: string;
  recordedBy: string;
  verified: boolean;
}

export interface Announcement {
  id: string;
  unit?: UnitFilterMode;
  title: string;
  content: string;
  date: string;
  target:
    | 'Semua Wali & Guru'
    | 'Wali Murid'
    | 'Seluruh Guru'
    | 'Guru Kelas'
    | 'Staf & Karyawan';
  author: string;
  archived?: boolean;
  archivedAt?: string;
}

export type AcademicCalendarCategory =
  | 'Kegiatan Belajar'
  | 'Libur & Tanggal Merah'
  | 'Ujian & Rapor'
  | 'Kegiatan Islam & PHBI'
  | 'Outing & Ekskul'
  | 'Rapat & Parenting';

export type AcademicCalendarTarget =
  | 'Semua Warga Sekolah'
  | 'Wali Murid'
  | 'Guru & Staf'
  | ClassGroup;

export interface AcademicCalendarEvent {
  id: string;
  unit?: UnitFilterMode;
  title: string;
  description: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  category: AcademicCalendarCategory;
  academicYear: string; // e.g., '2026/2027'
  semester: 'Ganjil' | 'Genap';
  target: AcademicCalendarTarget;
  location?: string;
  isHoliday: boolean;
  createdBy: string;
  createdAt: string;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone: 'sky' | 'teal' | 'amber';
}

export type UserRole =
  | 'pembina'
  | 'bendahara'
  | 'bendahara_ra'
  | 'bendahara_tpa'
  | 'admin'
  | 'kepala_tpa'
  | 'guru'
  | 'staf'
  | 'wali';

export interface UserAccount {
  id: string;
  username: string;
  email: string;
  fullName: string;
  role: UserRole;
  unit?: UnitFilterMode;
  teacherId?: string;
  classGroup?: ClassGroup;
  studentIds?: string[];
  passwordSalt: string;
  passwordHash: string;
  active: boolean;
  createdAt: string;
  lastLoginAt?: string;
}

export interface AuthSession {
  accountId: string;
  username: string;
  email: string;
  fullName: string;
  role: UserRole;
  unit?: UnitFilterMode;
  teacherId?: string;
  classGroup?: ClassGroup;
  studentIds?: string[];
  authProvider: 'password' | 'firebase-email' | 'firebase-google' | 'wali-pin' | 'guru-pin';
  firebaseUid?: string;
  emailVerified?: boolean;
  loggedInAt: string;
  persistInBrowser?: boolean;
  mustChangePin?: boolean;
}

export type NotificationCategory =
  | 'absensi'
  | 'hafalan'
  | 'tabungan'
  | 'keuangan'
  | 'pengumuman'
  | 'izin'
  | 'datamaster'
  | 'sistem';

export interface SchoolNotification {
  id: string;
  unit?: UnitFilterMode;
  title: string;
  body: string;
  category: NotificationCategory;
  targetRoles: UserRole[];
  targetAccountIds?: string[];
  targetStudentIds?: string[];
  targetClassGroups?: ClassGroup[];
  actorName: string;
  readBy: string[];
  createdAtMs: number;
  createdAtIso: string;
}

export interface PushSubscriptionPayload {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export type DomainKey =
  | 'students'
  | 'teachers'
  | 'bills'
  | 'receipts'
  | 'savingsTx'
  | 'attendance'
  | 'leaveNotices'
  | 'journals'
  | 'cashbook'
  | 'announcements'
  | 'academicCalendar'
  | 'managementPhotos';

export type FirestoreDomainKey = DomainKey | 'accountsDirectory';

export interface PersistedState {
  students: Student[];
  teachers: Teacher[];
  managementPhotos: Partial<Record<YayasanRole | 'schoolLogo', string>>;
  bills: BillItem[];
  receipts: DigitalReceipt[];
  savingsTx: SavingsTransaction[];
  attendance: AttendanceRecord[];
  leaveNotices: LeaveNotice[];
  journals: DailyJournal[];
  cashbook: CashbookEntry[];
  announcements: Announcement[];
  academicCalendar: AcademicCalendarEvent[];
}

export type PublicAccountDirectoryItem = Omit<
  UserAccount,
  'passwordSalt' | 'passwordHash'
>;

export interface DomainVersionMeta {
  version: number;
  updatedAt: string;
  updatedBy: string;
}

