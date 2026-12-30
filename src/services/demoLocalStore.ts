import {
  ACTIVE_SCHOOL_DAY_ISO,
  createDemoPersistedState,
  INITIAL_TEACHERS,
  SCHOOL_INFO,
  TODAY_ISO,
} from '../data/initialData';
import type { NotulenRapatRecord } from '../types/notulen';
import {
  DEFAULT_PPDB_BANNERS_BUNDLE,
  type PpdbBannersBundle,
  type PpdbRegistration,
} from '../types/ppdb';
import type { PersistedState, SchoolNotification, UserAccount } from '../types/school';
import { DEFAULT_SOCIAL_LINKS, type SocialMediaLinks } from '../types/social';
import type { OfficialLetter } from '../types/surat';
import {
  DEFAULT_SCHOOL_GEOFENCE,
  type SchoolGeofenceConfig,
  type TeacherAttendanceRecord,
} from '../types/teacherAttendance';
import {
  DEFAULT_SEED_ZISWAF_PROGRAMS,
  DEFAULT_ZISWAF_SETTINGS,
  deriveFundBucket,
  deriveLedgerChannel,
  type ZiswafCommitment,
  type ZiswafProgram,
  type ZiswafSettings,
  type ZiswafTransaction,
} from '../types/ziswaf';

export const DEMO_KEYS = {
  STATE: 'cendekia_demo_state_v1',
  META: 'cendekia_demo_meta_v1',
  ACCOUNTS: 'cendekia_demo_accounts_v1',
  SESSION: 'cendekia_demo_session_v1',
  INITIALIZED: 'cendekia_demo_initialized_v1',
  NOTIFICATIONS: 'cendekia_demo_notifications_v1',
  PPDB_REGISTRATIONS: 'cendekia_demo_ppdb_registrations_v1',
  PPDB_DOCS: 'cendekia_demo_ppdb_docs_v1',
  PPDB_BANNERS: 'cendekia_demo_ppdb_banners_v1',
  SURAT_LIST: 'cendekia_demo_surat_v1',
  SURAT_FILES: 'cendekia_demo_surat_files_v1',
  ZISWAF_STATE: 'cendekia_demo_ziswaf_v1',
  NOTULEN_LIST: 'cendekia_demo_notulen_v1',
  TEACHER_ATTENDANCE: 'cendekia_demo_teacher_attendance_v1',
  TEACHER_GEOFENCE: 'cendekia_demo_teacher_geofence_v1',
  SOCIAL_LINKS: 'cendekia_demo_social_links_v1',
} as const;

export function readLocalJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeLocalJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Gracefully ignore storage quota warnings in demo mode
  }
}

export function loadDemoWorkspaceState(): PersistedState {
  const stored = readLocalJson<Partial<PersistedState> | null>(DEMO_KEYS.STATE, null);
  const seed = createDemoPersistedState();
  if (!stored || !Array.isArray(stored.students)) {
    writeLocalJson(DEMO_KEYS.STATE, seed);
    return seed;
  }
  return {
    students: Array.isArray(stored.students) ? stored.students : seed.students,
    teachers: Array.isArray(stored.teachers) ? stored.teachers : seed.teachers,
    managementPhotos:
      stored.managementPhotos && typeof stored.managementPhotos === 'object'
        ? stored.managementPhotos
        : {},
    bills: Array.isArray(stored.bills) ? stored.bills : seed.bills,
    receipts: Array.isArray(stored.receipts) ? stored.receipts : seed.receipts,
    savingsTx: Array.isArray(stored.savingsTx) ? stored.savingsTx : seed.savingsTx,
    attendance: Array.isArray(stored.attendance) ? stored.attendance : seed.attendance,
    leaveNotices: Array.isArray(stored.leaveNotices) ? stored.leaveNotices : seed.leaveNotices,
    journals: Array.isArray(stored.journals) ? stored.journals : seed.journals,
    cashbook: Array.isArray(stored.cashbook) ? stored.cashbook : seed.cashbook,
    announcements: Array.isArray(stored.announcements) ? stored.announcements : seed.announcements,
    academicCalendar: Array.isArray(stored.academicCalendar)
      ? stored.academicCalendar
      : seed.academicCalendar,
  };
}

export function saveDemoWorkspaceState(next: PersistedState): void {
  writeLocalJson(DEMO_KEYS.STATE, next);
}

export function loadDemoNotifications(): SchoolNotification[] {
  const existing = readLocalJson<SchoolNotification[] | null>(DEMO_KEYS.NOTIFICATIONS, null);
  if (Array.isArray(existing)) return existing;
  const now = Date.now();
  const seeded: SchoolNotification[] = [
    {
      id: 'notif-demo-1',
      unit: 'ALL',
      title: 'Mode Demo Aktif · Yayasan Cendekia Nusantara',
      body: 'Seluruh data tersimpan lokal di browser Anda. Silakan coba tambah siswa, input absensi, setoran mengaji, dan verifikasi SPP.',
      category: 'sistem',
      targetRoles: ['admin', 'pembina', 'bendahara', 'guru', 'wali'],
      actorName: 'Sistem Demo Cendekia Nusantara',
      readBy: [],
      createdAtMs: now - 3600_000,
      createdAtIso: new Date(now - 3600_000).toISOString(),
    },
    {
      id: 'notif-demo-2',
      unit: 'RA',
      title: '1 Bukti Transfer SPP Menunggu Verifikasi',
      body: 'Rayyan Zaki Nugroho (RA A1) mengirimkan konfirmasi pembayaran SPP sebesar Rp 250.000.',
      category: 'keuangan',
      targetRoles: ['admin', 'bendahara', 'bendahara_ra', 'pembina'],
      actorName: 'Bpk. Hendra Nugroho',
      readBy: [],
      createdAtMs: now - 1800_000,
      createdAtIso: new Date(now - 1800_000).toISOString(),
    },
  ];
  writeLocalJson(DEMO_KEYS.NOTIFICATIONS, seeded);
  return seeded;
}

export function saveDemoNotifications(items: SchoolNotification[]): void {
  writeLocalJson(DEMO_KEYS.NOTIFICATIONS, items.slice(0, 120));
}

// ============================================================================
// PPDB LOCAL DEMO STORE
// ============================================================================
export function loadDemoPpdbRegistrations(): PpdbRegistration[] {
  const stored = readLocalJson<PpdbRegistration[] | null>(DEMO_KEYS.PPDB_REGISTRATIONS, null);
  if (Array.isArray(stored)) return stored;
  const seeded: PpdbRegistration[] = [
    {
      id: 'ppdb-demo-1',
      registrationNumber: 'PPDB-2027-001',
      sequenceNumber: 1,
      registrationYear: 2027,
      unit: 'RA',
      raGroupLevel: 'A',
      academicYear: '2027/2028',
      fullName: 'Zaidan Al-Hafidz Putra',
      nickname: 'Zaidan',
      birthPlace: 'Kota Harmoni',
      birthDate: '2022-05-12',
      birthPlaceDate: 'Kota Harmoni, 12 Mei 2022',
      gender: 'L',
      address: 'Jl. Pendidikan Nusantara No. 25, Kota Harmoni',
      parentName: 'Bpk. Ridwan Putra',
      fatherName: 'Ridwan Putra',
      motherName: 'Nadia Sari',
      parentPhone: '081234567898',
      documents: {},
      status: 'Menunggu Verifikasi',
      dbStatus: 'pending',
      notes: 'Contoh pendaftar PPDB Unit RA (Simulasi Demo).',
      createdAt: `${TODAY_ISO}T08:15:00.000Z`,
      updatedAt: `${TODAY_ISO}T08:15:00.000Z`,
    },
    {
      id: 'ppdb-demo-2',
      registrationNumber: 'PPDB-2027-002',
      sequenceNumber: 2,
      registrationYear: 2027,
      unit: 'TPA',
      academicYear: '2027/2028',
      fullName: 'Maryam Salsabila Az-Zahra',
      nickname: 'Maryam',
      birthPlace: 'Kota Harmoni',
      birthDate: '2019-09-03',
      birthPlaceDate: 'Kota Harmoni, 03 September 2019',
      gender: 'P',
      address: 'Jl. Cendekia Barat No. 09, Kota Harmoni',
      parentName: 'Ibu Fitri Handayani',
      fatherName: 'Darmawan',
      motherName: 'Fitri Handayani',
      parentPhone: '081234567899',
      documents: {},
      status: 'Terverifikasi',
      dbStatus: 'verified',
      notes: 'Berkas lengkap, siap dijadwalkan tes penempatan Iqro/Al-Qur’an.',
      adminNotes: 'Berkas telah dicek oleh panitia PPDB (Demo).',
      createdAt: `${TODAY_ISO}T09:30:00.000Z`,
      updatedAt: `${TODAY_ISO}T09:30:00.000Z`,
    },
  ];
  writeLocalJson(DEMO_KEYS.PPDB_REGISTRATIONS, seeded);
  return seeded;
}

export function saveDemoPpdbRegistrations(items: PpdbRegistration[]): void {
  writeLocalJson(DEMO_KEYS.PPDB_REGISTRATIONS, items);
}

export function loadDemoPpdbBanners(): PpdbBannersBundle {
  const stored = readLocalJson<PpdbBannersBundle | null>(DEMO_KEYS.PPDB_BANNERS, null);
  if (stored && stored.ra && stored.tpa) return stored;
  return { ...DEFAULT_PPDB_BANNERS_BUNDLE };
}

export function saveDemoPpdbBanners(bundle: PpdbBannersBundle): void {
  writeLocalJson(DEMO_KEYS.PPDB_BANNERS, bundle);
}

// ============================================================================
// SURAT RESMI LOCAL DEMO STORE
// ============================================================================
export function loadDemoLetters(): OfficialLetter[] {
  const stored = readLocalJson<OfficialLetter[] | null>(DEMO_KEYS.SURAT_LIST, null);
  if (Array.isArray(stored)) return stored;
  const year = new Date().getFullYear();
  const month = new Date().getMonth() + 1;
  const seeded: OfficialLetter[] = [
    {
      id: 'srt-demo-1',
      sequenceNumber: 1,
      year,
      month,
      letterNumber: `001/ED/YCN/XII/${year}`,
      unitCode: 'YMJ',
      categoryCode: 'ED',
      letterDate: TODAY_ISO,
      subject: 'Edaran Kegiatan Parenting Islami & Silaturahmi Wali Murid',
      recipient: 'Seluruh Wali Murid Unit RA & TPA Cendekia Nusantara',
      authorName: 'Bpk. H. Arifin Santoso',
      authorAccountId: 'acc-cn-admin',
      authorRole: 'admin',
      status: 'Terkirim',
      notes: 'Contoh arsip surat edaran yayasan (Mode Demo).',
      createdAt: `${TODAY_ISO}T07:30:00.000Z`,
      updatedAt: `${TODAY_ISO}T07:30:00.000Z`,
    },
    {
      id: 'srt-demo-2',
      sequenceNumber: 2,
      year,
      month,
      letterNumber: `002/UND/RA-CN/XII/${year}`,
      unitCode: 'RA-MJ',
      categoryCode: 'UND',
      letterDate: TODAY_ISO,
      subject: 'Undangan Kegiatan Outing Edukatif & Market Day Unit RA',
      recipient: 'Wali Murid Kelas RA A1, RA A2 & RA B1',
      authorName: 'Bpk. H. Arifin Santoso',
      authorAccountId: 'acc-cn-admin',
      authorRole: 'admin',
      status: 'Diarsipkan',
      notes: 'Surat undangan kegiatan semester ganjil (Mode Demo).',
      createdAt: `${TODAY_ISO}T08:00:00.000Z`,
      updatedAt: `${TODAY_ISO}T08:00:00.000Z`,
    },
  ];
  writeLocalJson(DEMO_KEYS.SURAT_LIST, seeded);
  return seeded;
}

export function saveDemoLetters(items: OfficialLetter[]): void {
  writeLocalJson(DEMO_KEYS.SURAT_LIST, items);
}

// ============================================================================
// ZISWAF LOCAL DEMO STORE
// ============================================================================
export interface DemoZiswafStore {
  programs: ZiswafProgram[];
  transactions: ZiswafTransaction[];
  commitments: ZiswafCommitment[];
  settings: ZiswafSettings;
}

export function loadDemoZiswafStore(): DemoZiswafStore {
  const stored = readLocalJson<DemoZiswafStore | null>(DEMO_KEYS.ZISWAF_STATE, null);
  if (stored && Array.isArray(stored.programs)) return stored;
  const seededTx: ZiswafTransaction[] = [
    {
      id: 'ztx-demo-1',
      receiptNo: 'ZIS-CN/2026/001',
      programId: 'ziswaf-prog-sedekah-jumat',
      programTitle: 'Sedekah Jumat Berkah RA & TPA Cendekia Nusantara',
      category: 'Infak & Sedekah Rutin',
      fundBucket: deriveFundBucket('Infak & Sedekah Rutin'),
      ledgerChannel: deriveLedgerChannel('Transfer Bank Mandiri'),
      amount: 150_000,
      paymentMethod: 'Transfer Bank Mandiri',
      status: 'Lunas',
      donorAccountId: 'acc-cn-wali',
      donorName: 'Bpk. Ahmad Pratama',
      studentName: 'Muhammad Al-Fatih Pratama',
      isAnonymous: false,
      displayDonorName: 'Bpk. Ahmad Pratama',
      notes: 'Semoga berkah untuk adik-adik santri',
      verifiedBy: 'Ibu Hj. Aminah Kusuma',
      verifiedAt: `${TODAY_ISO}T08:20:00.000Z`,
      createdAt: `${TODAY_ISO}T08:00:00.000Z`,
      updatedAt: `${TODAY_ISO}T08:20:00.000Z`,
    },
    {
      id: 'ztx-demo-2',
      receiptNo: 'ZIS-CN/2026/002',
      programId: 'ziswaf-prog-zakat-resmi',
      programTitle: 'Penyaluran Zakat (Penghasilan, Maal & Fitrah)',
      category: 'Zakat',
      fundBucket: deriveFundBucket('Zakat'),
      ledgerChannel: deriveLedgerChannel('Transfer Bank Mandiri'),
      zakatType: 'Penghasilan',
      amount: 500_000,
      paymentMethod: 'Transfer Bank Mandiri',
      status: 'Lunas',
      donorAccountId: 'acc-cn-wali',
      donorName: 'Hamba Allah',
      studentName: 'Salman Al-Farisi Pratama',
      isAnonymous: true,
      displayDonorName: 'Hamba Allah',
      notes: 'Zakat penghasilan bulanan',
      verifiedBy: 'Ibu Hj. Aminah Kusuma',
      verifiedAt: `${TODAY_ISO}T09:10:00.000Z`,
      createdAt: `${TODAY_ISO}T09:00:00.000Z`,
      updatedAt: `${TODAY_ISO}T09:10:00.000Z`,
    },
  ];
  const initial: DemoZiswafStore = {
    programs: DEFAULT_SEED_ZISWAF_PROGRAMS.map((p) => ({ ...p })),
    transactions: seededTx,
    commitments: [],
    settings: { ...DEFAULT_ZISWAF_SETTINGS },
  };
  writeLocalJson(DEMO_KEYS.ZISWAF_STATE, initial);
  return initial;
}

export function saveDemoZiswafStore(store: DemoZiswafStore): void {
  writeLocalJson(DEMO_KEYS.ZISWAF_STATE, store);
}

// ============================================================================
// NOTULEN RAPAT LOCAL DEMO STORE
// ============================================================================
export function loadDemoNotulenList(): NotulenRapatRecord[] {
  const stored = readLocalJson<NotulenRapatRecord[] | null>(DEMO_KEYS.NOTULEN_LIST, null);
  if (Array.isArray(stored)) return stored;
  const year = new Date().getFullYear();
  const month = new Date().getMonth() + 1;
  const seeded: NotulenRapatRecord[] = [
    {
      id: 'not-demo-1',
      sequenceNumber: 1,
      year,
      month,
      nomorNotulen: `001/NOT-CN/XII/${year}`,
      judulRapat: 'Rapat Koordinasi Kurikulum Tahfidz & Evaluasi Semester Ganjil',
      kategoriRapat: 'Rapat Gabungan Semua Pegawai',
      tanggalRapat: TODAY_ISO,
      jamMulai: '13:00',
      jamSelesai: '14:30',
      tempatRapat: `Ruang Rapat ${SCHOOL_INFO.name}`,
      pimpinanRapat: 'Bpk. H. Arifin Santoso',
      namaNotulis: 'Ustadzah Nurul Hidayah, S.Pd.I',
      pesertaHadir: INITIAL_TEACHERS.map((t) => ({
        id: t.id,
        name: t.name,
        roleLabel: t.role,
        unit: t.unit || 'RA',
      })),
      pesertaTamu: 'Perwakilan Komite Wali Murid',
      pembahasan:
        '1. Evaluasi capaian hafalan surat pendek Unit RA & Juz 30 Unit TPA.\n2. Penyelarasan laporan buku penghubung digital untuk orang tua.\n3. Persiapan kegiatan Parenting Islami dan Munaqasyah akhir bulan.',
      keputusan:
        '1. Seluruh guru menginput catatan mengaji & absensi harian maksimal pukul 17.00 WIB.\n2. Pelaksanaan Munaqasyah Tahfidz ditetapkan pada pekan keempat bulan berjalan.',
      tindakLanjut: [
        {
          id: 'act-demo-1',
          tugas: 'Menyusun jadwal simak hafalan per kelompok halaqah TPA',
          pic: 'Ustadz Fauzan Hakim, Lc.',
          tenggat: TODAY_ISO,
        },
        {
          id: 'act-demo-2',
          tugas: 'Mengirim edaran kegiatan Parenting Islami ke seluruh Wali Murid',
          pic: 'Ustadzah Nurul Hidayah, S.Pd.I',
          tenggat: TODAY_ISO,
        },
      ],
      createdById: 'acc-cn-admin',
      createdByName: 'Bpk. H. Arifin Santoso',
      createdByRole: 'admin',
      createdAt: `${TODAY_ISO}T14:40:00.000Z`,
      updatedAt: `${TODAY_ISO}T14:40:00.000Z`,
    },
  ];
  writeLocalJson(DEMO_KEYS.NOTULEN_LIST, seeded);
  return seeded;
}

export function saveDemoNotulenList(items: NotulenRapatRecord[]): void {
  writeLocalJson(DEMO_KEYS.NOTULEN_LIST, items);
}

// ============================================================================
// TEACHER ATTENDANCE LOCAL DEMO STORE
// ============================================================================
export function loadDemoTeacherAttendance(): TeacherAttendanceRecord[] {
  const stored = readLocalJson<TeacherAttendanceRecord[] | null>(
    DEMO_KEYS.TEACHER_ATTENDANCE,
    null
  );
  if (Array.isArray(stored)) return stored;
  const seeded: TeacherAttendanceRecord[] = [
    {
      id: 'tatt-demo-1',
      teacherId: 'tch-demo-1',
      accountId: 'acc-cn-guru-ra',
      teacherName: 'Ustadzah Nurul Hidayah, S.Pd.I',
      roleLabel: 'Wali Kelas RA B1 & RA A1',
      employeeCategory: 'guru',
      unit: 'RA',
      date: ACTIVE_SCHOOL_DAY_ISO,
      checkInTime: '07:12',
      status: 'Hadir',
      note: 'Hadir pagi & siap mengajar kelas RA B1',
      locationStatus: 'Di Area Sekolah',
      latitude: DEFAULT_SCHOOL_GEOFENCE.latitude,
      longitude: DEFAULT_SCHOOL_GEOFENCE.longitude,
      accuracyMeters: 15,
      distanceMeters: 12,
      createdAt: `${ACTIVE_SCHOOL_DAY_ISO}T07:12:00.000Z`,
    },
    {
      id: 'tatt-demo-2',
      teacherId: 'tch-demo-2',
      accountId: 'acc-cn-guru-ra2',
      teacherName: 'Ustadzah Rahma Aulia, S.Pd',
      roleLabel: 'Wali Kelas RA A2',
      employeeCategory: 'guru',
      unit: 'RA',
      date: ACTIVE_SCHOOL_DAY_ISO,
      checkInTime: '07:18',
      status: 'Hadir',
      note: 'Hadir mengajar RA A2',
      locationStatus: 'Di Area Sekolah',
      latitude: DEFAULT_SCHOOL_GEOFENCE.latitude,
      longitude: DEFAULT_SCHOOL_GEOFENCE.longitude,
      accuracyMeters: 18,
      distanceMeters: 20,
      createdAt: `${ACTIVE_SCHOOL_DAY_ISO}T07:18:00.000Z`,
    },
    {
      id: 'tatt-demo-3',
      teacherId: 'tch-demo-3',
      accountId: 'acc-cn-guru-tpa',
      teacherName: 'Ustadz Fauzan Hakim, Lc.',
      roleLabel: "Pengajar Al-Qur'an & Tahfidz TPA",
      employeeCategory: 'guru',
      unit: 'TPA',
      date: ACTIVE_SCHOOL_DAY_ISO,
      checkInTime: '15:40',
      status: 'Hadir',
      note: 'Hadir sesi Halaqah Sore',
      locationStatus: 'Di Area Sekolah',
      latitude: DEFAULT_SCHOOL_GEOFENCE.latitude,
      longitude: DEFAULT_SCHOOL_GEOFENCE.longitude,
      accuracyMeters: 14,
      distanceMeters: 10,
      createdAt: `${ACTIVE_SCHOOL_DAY_ISO}T15:40:00.000Z`,
    },
  ];
  writeLocalJson(DEMO_KEYS.TEACHER_ATTENDANCE, seeded);
  return seeded;
}

export function saveDemoTeacherAttendance(items: TeacherAttendanceRecord[]): void {
  writeLocalJson(DEMO_KEYS.TEACHER_ATTENDANCE, items);
}

export function loadDemoGeofence(): SchoolGeofenceConfig {
  const stored = readLocalJson<SchoolGeofenceConfig | null>(DEMO_KEYS.TEACHER_GEOFENCE, null);
  return stored || { ...DEFAULT_SCHOOL_GEOFENCE };
}

export function saveDemoGeofence(cfg: SchoolGeofenceConfig): void {
  writeLocalJson(DEMO_KEYS.TEACHER_GEOFENCE, cfg);
}

// ============================================================================
// SOCIAL MEDIA LINKS LOCAL DEMO STORE
// ============================================================================
export function loadDemoSocialLinks(): SocialMediaLinks {
  const stored = readLocalJson<SocialMediaLinks | null>(DEMO_KEYS.SOCIAL_LINKS, null);
  return stored || { ...DEFAULT_SOCIAL_LINKS };
}

export function saveDemoSocialLinks(links: SocialMediaLinks): void {
  writeLocalJson(DEMO_KEYS.SOCIAL_LINKS, links);
}

export function loadDemoAccountsRaw(): UserAccount[] | null {
  const stored = readLocalJson<UserAccount[] | null>(DEMO_KEYS.ACCOUNTS, null);
  return Array.isArray(stored) && stored.length > 0 ? stored : null;
}

export function saveDemoAccountsRaw(accounts: UserAccount[]): void {
  writeLocalJson(DEMO_KEYS.ACCOUNTS, accounts);
}

export function buildDemoTeacherAttendanceRecap(params: {
  date: string;
  month: string;
  unit: 'ALL' | 'RA' | 'TPA';
  category: 'ALL' | 'guru' | 'staf';
}): {
  ok: true;
  todayIso: string;
  selectedDate: string;
  selectedMonth: string;
  unit: 'ALL' | 'RA' | 'TPA';
  category: 'ALL' | 'guru' | 'staf';
  workingDaysInMonth: number;
  geofence: SchoolGeofenceConfig;
  summaryRows: Array<{
    teacherId: string;
    teacherName: string;
    nip: string;
    roleLabel: string;
    employeeCategory: 'guru' | 'staf';
    unit: 'RA' | 'TPA';
    photoUrl?: string;
    selectedDateRecord: TeacherAttendanceRecord | null;
    selectedDateStatus: 'Hadir' | 'Izin' | 'Sakit' | 'Belum Absen' | 'Alpha';
    hadirCount: number;
    izinCount: number;
    sakitCount: number;
    alphaCount: number;
    totalWorkingDays: number;
    onSiteCount: number;
    offSiteCount: number;
  }>;
  monthlyRecords: TeacherAttendanceRecord[];
  syncStatus: {
    supabaseConfigured: boolean;
    supabaseSynced: boolean;
    dataSource: 'local';
    activeTable: 'local';
    lastSyncedAt: string;
    pendingLocalCount: number;
    message: string;
  };
} {
  const state = loadDemoWorkspaceState();
  const allRecords = loadDemoTeacherAttendance();
  const geofence = loadDemoGeofence();
  const monthlyRecords = allRecords.filter((r) => {
    if (!r.date.startsWith(`${params.month}-`)) return false;
    if (params.unit !== 'ALL' && r.unit !== params.unit) return false;
    if (params.category !== 'ALL' && r.employeeCategory !== params.category) return false;
    return true;
  });

  const filteredTeachers = state.teachers.filter((t) => {
    if (t.status === 'Nonaktif') return false;
    const tUnit = t.unit === 'TPA' ? 'TPA' : 'RA';
    if (params.unit !== 'ALL' && tUnit !== params.unit) return false;
    const cat = t.classGroup === 'Staf & Karyawan' ? 'staf' : 'guru';
    if (params.category !== 'ALL' && cat !== params.category) return false;
    return true;
  });

  const workingDaysInMonth = 22;
  const summaryRows = filteredTeachers.map((t) => {
    const tUnit: 'RA' | 'TPA' = t.unit === 'TPA' ? 'TPA' : 'RA';
    const cat: 'guru' | 'staf' = t.classGroup === 'Staf & Karyawan' ? 'staf' : 'guru';
    const mine = monthlyRecords.filter(
      (r) => r.teacherId === t.id || r.teacherName.toLowerCase() === t.name.toLowerCase()
    );
    const dayRec = mine.find((r) => r.date === params.date) || null;
    const hadirCount = mine.filter((r) => r.status === 'Hadir').length;
    const izinCount = mine.filter((r) => r.status === 'Izin').length;
    const sakitCount = mine.filter((r) => r.status === 'Sakit').length;
    const onSiteCount = mine.filter((r) => r.locationStatus === 'Di Area Sekolah').length;
    const offSiteCount = mine.filter((r) => r.locationStatus === 'Luar Area').length;
    const selectedDateStatus: 'Hadir' | 'Izin' | 'Sakit' | 'Alpha' | 'Belum Absen' = dayRec
      ? (dayRec.status as 'Hadir' | 'Izin' | 'Sakit' | 'Alpha')
      : 'Belum Absen';
    return {
      teacherId: t.id,
      teacherName: t.name,
      nip: t.nip || '-',
      roleLabel: t.role,
      employeeCategory: cat,
      unit: tUnit,
      photoUrl: t.photoUrl,
      selectedDateRecord: dayRec,
      selectedDateStatus,
      hadirCount,
      izinCount,
      sakitCount,
      alphaCount: 0,
      totalWorkingDays: workingDaysInMonth,
      onSiteCount,
      offSiteCount,
    };
  });

  return {
    ok: true,
    todayIso: TODAY_ISO,
    selectedDate: params.date,
    selectedMonth: params.month,
    unit: params.unit,
    category: params.category,
    workingDaysInMonth,
    geofence,
    summaryRows,
    monthlyRecords,
    syncStatus: {
      supabaseConfigured: false,
      supabaseSynced: true,
      dataSource: 'local',
      activeTable: 'local',
      lastSyncedAt: new Date().toISOString(),
      pendingLocalCount: 0,
      message: 'Mode Demo Lokal aktif (data tersimpan di browser).',
    },
  };
}

/**
 * Resets all localStorage demo keys so prospective clients can restore fresh sample data anytime.
 */
export function resetAllDemoLocalData(): void {
  if (typeof window === 'undefined') return;
  try {
    Object.values(DEMO_KEYS).forEach((k) => {
      if (k !== DEMO_KEYS.SESSION) {
        window.localStorage.removeItem(k);
      }
    });
    // Also remove any legacy keys if present
    const legacyPrefixes = ['ra_cendekia_nusantara_', 'ramj_', 'cendekia_demo_'];
    for (let i = window.localStorage.length - 1; i >= 0; i -= 1) {
      const key = window.localStorage.key(i);
      if (!key || key === DEMO_KEYS.SESSION) continue;
      if (legacyPrefixes.some((p) => key.startsWith(p))) {
        window.localStorage.removeItem(key);
      }
    }
  } catch {
    // ignore storage errors
  }
}
