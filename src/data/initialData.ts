import type {
  AcademicCalendarEvent,
  Announcement,
  AttendanceRecord,
  BillItem,
  CashbookEntry,
  DailyJournal,
  DayAttendanceEntry,
  DigitalReceipt,
  LeaveNotice,
  PersistedState,
  SavingsTransaction,
  Student,
  Teacher,
} from '../types/school.ts';

export const SCHOOL_LOGO_URL = '/logo-cendekia.jpg';
export const PPDB_BANNER_URL = '/banner-ppdb-cendekia.jpg';

export const SCHOOL_INFO = {
  name: 'Yayasan Cendekia Nusantara',
  raName: 'RA Cendekia Nusantara',
  tpaName: 'TPA Cendekia Nusantara',
  tagline: "Mencetak Generasi Qur'ani & Berakhlak Mulia",
  systemTitle: 'Portal Pendidikan Cendekia Nusantara',
  foundation: 'Unit RA & Unit TPA Cendekia Nusantara',
  nsm: '101234560001',
  npsn: '69901234',
  address: 'Jl. Pendidikan Nusantara No. 10, Kel. Cendekia, Kota Harmoni, 12345',
  phone: '(021) 5550-1234',
  email: 'admin@cendekianusantara.sch.id',
  treasurerName: 'Bendahara Yayasan Cendekia Nusantara',
  treasurerWhatsapp: '0812-3456-7890',
  academicYear: '2026 / 2027',
  semester: 'Ganjil',
  parentAccountName: 'Wali Murid / Wali Santri Cendekia Nusantara',
};

export const OFFICIAL_BANK_ACCOUNT = {
  bankName: 'Bank Syariah Nusantara',
  accountNumber: '7700123456',
  accountHolder: 'Yayasan Cendekia Nusantara',
} as const;

export const OFFICIAL_OFFICE_PAYMENT = {
  location: 'Kantor Administrasi & Bendahara Yayasan Cendekia Nusantara',
  address: 'Jl. Pendidikan Nusantara No. 10, Kel. Cendekia, Kota Harmoni, 12345',
  operationalHours: 'Senin – Jumat, pukul 07.30 – 14.00 WIB',
  note: 'Sabtu, Minggu & hari libur nasional kantor tutup (Data Simulasi Demo).',
} as const;

function toLocalISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function buildRecentSchoolWeekdays(): {
  todayIso: string;
  activeSchoolDayIso: string;
  weekdays: ReadonlyArray<{ date: string; dayName: string; shortDay: string; label: string }>;
  currentMonthLabel: string;
  prevMonthLabel: string;
} {
  const now = new Date();
  const todayIso = toLocalISODate(now);
  const dayNames = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const shortNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  const monthNames = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
  ];

  // Start from Monday of the current week
  const dow = now.getDay();
  const diffToMon = dow === 0 ? -6 : 1 - dow;
  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMon);

  const weekdays: { date: string; dayName: string; shortDay: string; label: string }[] = [];
  for (let i = 0; i < 5; i += 1) {
    const cur = new Date(monday);
    cur.setDate(monday.getDate() + i);
    const iso = toLocalISODate(cur);
    const dd = String(cur.getDate()).padStart(2, '0');
    const mm = String(cur.getMonth() + 1).padStart(2, '0');
    const yyyy = cur.getFullYear();
    weekdays.push({
      date: iso,
      dayName: dayNames[cur.getDay()],
      shortDay: shortNames[cur.getDay()],
      label: `${shortNames[cur.getDay()]}, ${dd}-${mm}-${yyyy}`,
    });
  }

  const activeSchoolDayIso =
    dow >= 1 && dow <= 5 ? todayIso : weekdays[weekdays.length - 1].date;

  const currentMonthLabel = `${monthNames[now.getMonth()]} ${now.getFullYear()}`;
  const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevMonthLabel = `${monthNames[prevDate.getMonth()]} ${prevDate.getFullYear()}`;

  return {
    todayIso,
    activeSchoolDayIso,
    weekdays,
    currentMonthLabel,
    prevMonthLabel,
  };
}

const DYNAMIC_DATES = buildRecentSchoolWeekdays();

export const TODAY_ISO = DYNAMIC_DATES.todayIso;
export const SCHOOL_WEEKDAYS = DYNAMIC_DATES.weekdays;
export const ACTIVE_SCHOOL_DAY_ISO = DYNAMIC_DATES.activeSchoolDayIso;
const CURRENT_MONTH_LABEL = DYNAMIC_DATES.currentMonthLabel;
const PREV_MONTH_LABEL = DYNAMIC_DATES.prevMonthLabel;

// ============================================================================
// 3 GURU CONTOH (UNIT RA & UNIT TPA)
// ============================================================================
export const INITIAL_TEACHERS: Teacher[] = [
  {
    id: 'tch-demo-1',
    unit: 'RA',
    nip: 'GR-2026-001',
    name: 'Ustadzah Nurul Hidayah, S.Pd.I',
    role: 'Wali Kelas RA B1 & RA A1',
    classGroup: 'RA B1',
    classGroups: ['RA B1', 'RA A1'],
    phone: '081234567801',
    email: 'nurul.hidayah@cendekianusantara.sch.id',
    pin: '123456',
    pinConfigured: true,
    pinMustChange: false,
    education: 'S1 Pendidikan Islam Anak Usia Dini (PIAUD)',
    status: 'Aktif',
  },
  {
    id: 'tch-demo-2',
    unit: 'RA',
    nip: 'GR-2026-002',
    name: 'Ustadzah Rahma Aulia, S.Pd',
    role: 'Wali Kelas RA A2 & Pengampu Tahfidz Anak',
    classGroup: 'RA A2',
    classGroups: ['RA A2', 'PG'],
    phone: '081234567802',
    email: 'rahma.aulia@cendekianusantara.sch.id',
    pin: '123456',
    pinConfigured: true,
    pinMustChange: false,
    education: 'S1 Pendidikan Guru PAUD',
    status: 'Aktif',
  },
  {
    id: 'tch-demo-3',
    unit: 'TPA',
    nip: 'GR-2026-003',
    name: 'Ustadz Fauzan Hakim, Lc.',
    role: "Pengajar Al-Qur'an, Iqro & Tahfidz TPA",
    classGroup: 'Halaqah Sore',
    classGroups: ['Halaqah Sore', 'Halaqah Pagi'],
    phone: '081234567803',
    email: 'fauzan.hakim@cendekianusantara.sch.id',
    pin: '123456',
    pinConfigured: true,
    pinMustChange: false,
    education: 'S1 Ilmu Al-Qur\'an & Tafsir',
    status: 'Aktif',
  },
];

// ============================================================================
// 8 SISWA FIKTIF (4 UNIT RA + 4 UNIT TPA)
// ============================================================================
export const INITIAL_STUDENTS: Student[] = [
  {
    id: 'std-demo-ra-1',
    unit: 'RA',
    nis: '260101',
    nisn: '3201001001',
    name: 'Muhammad Al-Fatih Pratama',
    nickname: 'Fatih',
    gender: 'L',
    classGroup: 'RA B1',
    mengajiLevel: 'Iqro',
    mengajiDetail: 'Iqro Jilid 3 · Hal. 14',
    birthPlaceDate: 'Kota Harmoni, 14 Mei 2020',
    parentName: 'Bpk. Ahmad Pratama',
    parentPhone: '081234567890',
    parentPin: '123456',
    pinConfigured: true,
    pinMustChange: false,
    address: 'Jl. Melati Indah No. 12, Kel. Cendekia, Kota Harmoni',
    isParentPortalChild: true,
    mandatorySavingsBalance: 350000,
    dailySavingsBalance: 185000,
    ekskulEnrolled: ['Tahfidz Cilik', 'Mewarnai & Kaligrafi'],
    status: 'Aktif',
    academicYear: '2026 / 2027',
  },
  {
    id: 'std-demo-ra-2',
    unit: 'RA',
    nis: '260102',
    nisn: '3201001002',
    name: 'Aisyah Humaira Putri',
    nickname: 'Aisyah',
    gender: 'P',
    classGroup: 'RA B1',
    mengajiLevel: 'Iqro',
    mengajiDetail: 'Iqro Jilid 4 · Hal. 08',
    birthPlaceDate: 'Kota Harmoni, 22 Agustus 2020',
    parentName: 'Ibu Siti Rahmawati',
    parentPhone: '081234567891',
    parentPin: '123456',
    pinConfigured: true,
    pinMustChange: false,
    address: 'Jl. Kenanga Raya No. 05, Kel. Cendekia, Kota Harmoni',
    mandatorySavingsBalance: 300000,
    dailySavingsBalance: 140000,
    ekskulEnrolled: ['Tahfidz Cilik'],
    status: 'Aktif',
    academicYear: '2026 / 2027',
  },
  {
    id: 'std-demo-ra-3',
    unit: 'RA',
    nis: '260103',
    nisn: '3201001003',
    name: 'Rayyan Zaki Nugroho',
    nickname: 'Rayyan',
    gender: 'L',
    classGroup: 'RA A1',
    mengajiLevel: 'Iqro',
    mengajiDetail: 'Iqro Jilid 2 · Hal. 21',
    birthPlaceDate: 'Kota Harmoni, 09 Januari 2021',
    parentName: 'Bpk. Hendra Nugroho',
    parentPhone: '081234567892',
    parentPin: '123456',
    pinConfigured: true,
    pinMustChange: false,
    address: 'Perum Griya Cendekia Blok B-04, Kota Harmoni',
    mandatorySavingsBalance: 250000,
    dailySavingsBalance: 95000,
    ekskulEnrolled: ['Drumband Anak'],
    status: 'Aktif',
    academicYear: '2026 / 2027',
  },
  {
    id: 'std-demo-ra-4',
    unit: 'RA',
    nis: '260104',
    nisn: '3201001004',
    name: 'Khansa Zahira Ramadhani',
    nickname: 'Khansa',
    gender: 'P',
    classGroup: 'RA A2',
    mengajiLevel: 'Iqro',
    mengajiDetail: 'Iqro Jilid 2 · Hal. 16',
    birthPlaceDate: 'Kota Harmoni, 03 April 2021',
    parentName: 'Ibu Dewi Kartika',
    parentPhone: '081234567893',
    parentPin: '123456',
    pinConfigured: true,
    pinMustChange: false,
    address: 'Jl. Flamboyan No. 18, Kel. Cendekia, Kota Harmoni',
    mandatorySavingsBalance: 300000,
    dailySavingsBalance: 120000,
    ekskulEnrolled: ['Mewarnai & Kaligrafi'],
    status: 'Aktif',
    academicYear: '2026 / 2027',
  },
  {
    id: 'std-demo-tpa-1',
    unit: 'TPA',
    nis: '260201',
    nisn: '3202002001',
    name: 'Salman Al-Farisi Pratama',
    nickname: 'Salman',
    gender: 'L',
    classGroup: 'Halaqah Sore',
    mengajiLevel: "Al Qur'an",
    mengajiDetail: 'Juz 30 · Q.S. An-Naba ayat 1–20',
    birthPlaceDate: 'Kota Harmoni, 11 November 2017',
    parentName: 'Bpk. Ahmad Pratama',
    parentPhone: '081234567890',
    parentPin: '123456',
    pinConfigured: true,
    pinMustChange: false,
    address: 'Jl. Melati Indah No. 12, Kel. Cendekia, Kota Harmoni',
    isParentPortalChild: true,
    mandatorySavingsBalance: 0,
    dailySavingsBalance: 0,
    ekskulEnrolled: ['Tahfidz Juz 30'],
    status: 'Aktif',
    academicYear: '2026 / 2027',
  },
  {
    id: 'std-demo-tpa-2',
    unit: 'TPA',
    nis: '260202',
    nisn: '3202002002',
    name: 'Nayla Azzahra Wibowo',
    nickname: 'Nayla',
    gender: 'P',
    classGroup: 'Halaqah Sore',
    mengajiLevel: "Al Qur'an",
    mengajiDetail: "Al-Qur'an Juz 1 · Al-Baqarah hal. 14",
    birthPlaceDate: 'Kota Harmoni, 27 Maret 2018',
    parentName: 'Ibu Rina Wibowo',
    parentPhone: '081234567894',
    parentPin: '123456',
    pinConfigured: true,
    pinMustChange: false,
    address: 'Jl. Anggrek Putih No. 08, Kel. Cendekia, Kota Harmoni',
    mandatorySavingsBalance: 0,
    dailySavingsBalance: 0,
    ekskulEnrolled: ['Tilawah & Tajwid'],
    status: 'Aktif',
    academicYear: '2026 / 2027',
  },
  {
    id: 'std-demo-tpa-3',
    unit: 'TPA',
    nis: '260203',
    nisn: '3202002003',
    name: 'Bilal Hakim Santoso',
    nickname: 'Bilal',
    gender: 'L',
    classGroup: 'Halaqah Pagi',
    mengajiLevel: 'Iqro',
    mengajiDetail: 'Iqro Jilid 4 · Hal. 18',
    birthPlaceDate: 'Kota Harmoni, 19 Juli 2019',
    parentName: 'Bpk. Budi Santoso',
    parentPhone: '081234567895',
    parentPin: '123456',
    pinConfigured: true,
    pinMustChange: false,
    address: 'Jl. Cempaka Baru No. 21, Kel. Cendekia, Kota Harmoni',
    mandatorySavingsBalance: 0,
    dailySavingsBalance: 0,
    ekskulEnrolled: [],
    status: 'Aktif',
    academicYear: '2026 / 2027',
  },
  {
    id: 'std-demo-tpa-4',
    unit: 'TPA',
    nis: '260204',
    nisn: '3202002004',
    name: 'Hafsah Maryam Lestari',
    nickname: 'Hafsah',
    gender: 'P',
    classGroup: 'Halaqah Pagi',
    mengajiLevel: 'Iqro',
    mengajiDetail: 'Iqro Jilid 5 · Hal. 22',
    birthPlaceDate: 'Kota Harmoni, 06 Oktober 2018',
    parentName: 'Ibu Lina Lestari',
    parentPhone: '081234567896',
    parentPin: '123456',
    pinConfigured: true,
    pinMustChange: false,
    address: 'Perum Taman Harmoni Blok C-11, Kota Harmoni',
    mandatorySavingsBalance: 0,
    dailySavingsBalance: 0,
    ekskulEnrolled: ['Tahfidz Juz 30'],
    status: 'Aktif',
    academicYear: '2026 / 2027',
  },
];

// ============================================================================
// TRANSAKSI SPP & SYAHRIAH (LUNAS, MENUNGGU VERIFIKASI, & BELUM LUNAS)
// ============================================================================
const DUE_CURRENT = `${TODAY_ISO.slice(0, 7)}-10`;
const PAID_DATE_1 = `${TODAY_ISO.slice(0, 7)}-04`;
const PAID_DATE_2 = `${TODAY_ISO.slice(0, 7)}-06`;

export const INITIAL_BILLS: BillItem[] = [
  // Fatih (RA B1) - SPP Bulan Lalu Lunas, SPP Bulan Ini Belum Lunas, Tabungan Wajib Lunas
  {
    id: 'bill-demo-1',
    unit: 'RA',
    studentId: 'std-demo-ra-1',
    month: PREV_MONTH_LABEL,
    category: 'SPP',
    title: `SPP Bulanan RA (${PREV_MONTH_LABEL})`,
    description: 'Iuran pendidikan bulanan Unit RA Cendekia Nusantara',
    amount: 250000,
    dueDate: PAID_DATE_1,
    status: 'Lunas',
    paidAt: `${PAID_DATE_1} 08:42 WIB`,
    paymentMethod: 'Transfer Bank Mandiri',
    receiptNo: 'KW-CN/2026/0001',
    transferSenderName: 'Ahmad Pratama',
  },
  {
    id: 'bill-demo-2',
    unit: 'RA',
    studentId: 'std-demo-ra-1',
    month: CURRENT_MONTH_LABEL,
    category: 'SPP',
    title: `SPP Bulanan RA (${CURRENT_MONTH_LABEL})`,
    description: 'Iuran pendidikan bulanan Unit RA Cendekia Nusantara',
    amount: 250000,
    dueDate: DUE_CURRENT,
    status: 'Belum Lunas',
  },
  {
    id: 'bill-demo-3',
    unit: 'RA',
    studentId: 'std-demo-ra-1',
    month: CURRENT_MONTH_LABEL,
    category: 'Uang Kegiatan',
    title: `Uang Kegiatan Outing Edukatif (${CURRENT_MONTH_LABEL})`,
    description: 'Kunjungan edukasi taman baca & prakarya Islami',
    amount: 75000,
    dueDate: DUE_CURRENT,
    status: 'Belum Lunas',
  },
  // Aisyah (RA B1) - Lunas
  {
    id: 'bill-demo-4',
    unit: 'RA',
    studentId: 'std-demo-ra-2',
    month: CURRENT_MONTH_LABEL,
    category: 'SPP',
    title: `SPP Bulanan RA (${CURRENT_MONTH_LABEL})`,
    description: 'Iuran pendidikan bulanan Unit RA Cendekia Nusantara',
    amount: 250000,
    dueDate: DUE_CURRENT,
    status: 'Lunas',
    paidAt: `${PAID_DATE_2} 09:15 WIB`,
    paymentMethod: 'Transfer Bank Mandiri',
    receiptNo: 'KW-CN/2026/0002',
    transferSenderName: 'Siti Rahmawati',
  },
  // Rayyan (RA A1) - Menunggu Verifikasi Bendahara
  {
    id: 'bill-demo-5',
    unit: 'RA',
    studentId: 'std-demo-ra-3',
    month: CURRENT_MONTH_LABEL,
    category: 'SPP',
    title: `SPP Bulanan RA (${CURRENT_MONTH_LABEL})`,
    description: 'Iuran pendidikan bulanan Unit RA Cendekia Nusantara',
    amount: 250000,
    dueDate: DUE_CURRENT,
    status: 'Menunggu Verifikasi Bendahara',
    submittedAt: `${TODAY_ISO} 08:10 WIB`,
    paymentMethod: 'Transfer Bank Mandiri',
    transferSenderName: 'Hendra Nugroho',
  },
  // Khansa (RA A2) - Belum Lunas
  {
    id: 'bill-demo-6',
    unit: 'RA',
    studentId: 'std-demo-ra-4',
    month: CURRENT_MONTH_LABEL,
    category: 'SPP',
    title: `SPP Bulanan RA (${CURRENT_MONTH_LABEL})`,
    description: 'Iuran pendidikan bulanan Unit RA Cendekia Nusantara',
    amount: 250000,
    dueDate: DUE_CURRENT,
    status: 'Belum Lunas',
  },
  // Salman (TPA Halaqah Sore) - Syahriah Bulan Ini Lunas
  {
    id: 'bill-demo-7',
    unit: 'TPA',
    studentId: 'std-demo-tpa-1',
    month: CURRENT_MONTH_LABEL,
    category: 'Syahriah TPA',
    title: `Syahriah Bulanan TPA (${CURRENT_MONTH_LABEL})`,
    description: 'Infaq syahriah bulanan Unit TPA Cendekia Nusantara',
    amount: 100000,
    dueDate: DUE_CURRENT,
    status: 'Lunas',
    paidAt: `${PAID_DATE_1} 08:45 WIB`,
    paymentMethod: 'Transfer Bank Mandiri',
    receiptNo: 'KW-CN/2026/0003',
    transferSenderName: 'Ahmad Pratama',
  },
  // Nayla (TPA Halaqah Sore) - Lunas Tunai
  {
    id: 'bill-demo-8',
    unit: 'TPA',
    studentId: 'std-demo-tpa-2',
    month: CURRENT_MONTH_LABEL,
    category: 'Syahriah TPA',
    title: `Syahriah Bulanan TPA (${CURRENT_MONTH_LABEL})`,
    description: 'Infaq syahriah bulanan Unit TPA Cendekia Nusantara',
    amount: 100000,
    dueDate: DUE_CURRENT,
    status: 'Lunas',
    paidAt: `${PAID_DATE_2} 16:20 WIB`,
    paymentMethod: 'Bayar Cash / Tunai di Kantor',
    receiptNo: 'KW-CN/2026/0004',
  },
  // Bilal (TPA Halaqah Pagi) - Belum Lunas
  {
    id: 'bill-demo-9',
    unit: 'TPA',
    studentId: 'std-demo-tpa-3',
    month: CURRENT_MONTH_LABEL,
    category: 'Syahriah TPA',
    title: `Syahriah Bulanan TPA (${CURRENT_MONTH_LABEL})`,
    description: 'Infaq syahriah bulanan Unit TPA Cendekia Nusantara',
    amount: 100000,
    dueDate: DUE_CURRENT,
    status: 'Belum Lunas',
  },
  // Hafsah (TPA Halaqah Pagi) - Belum Lunas
  {
    id: 'bill-demo-10',
    unit: 'TPA',
    studentId: 'std-demo-tpa-4',
    month: CURRENT_MONTH_LABEL,
    category: 'Syahriah TPA',
    title: `Syahriah Bulanan TPA (${CURRENT_MONTH_LABEL})`,
    description: 'Infaq syahriah bulanan Unit TPA Cendekia Nusantara',
    amount: 100000,
    dueDate: DUE_CURRENT,
    status: 'Belum Lunas',
  },
];

export const INITIAL_RECEIPTS: DigitalReceipt[] = [
  {
    receiptNo: 'KW-CN/2026/0001',
    unit: 'RA',
    studentId: 'std-demo-ra-1',
    studentName: 'Muhammad Al-Fatih Pratama',
    classGroup: 'RA B1',
    parentName: 'Bpk. Ahmad Pratama',
    paidAt: `${PAID_DATE_1} 08:42 WIB`,
    paymentMethod: 'Transfer Bank Mandiri',
    items: [
      {
        billId: 'bill-demo-1',
        category: 'SPP',
        title: `SPP Bulanan RA (${PREV_MONTH_LABEL})`,
        amount: 250000,
      },
    ],
    totalAmount: 250000,
    verificationStatus: 'Terverifikasi Bendahara',
    verifiedBy: 'Ibu Hj. Aminah Kusuma (Bendahara)',
    transferSenderName: 'Ahmad Pratama',
  },
  {
    receiptNo: 'KW-CN/2026/0002',
    unit: 'RA',
    studentId: 'std-demo-ra-2',
    studentName: 'Aisyah Humaira Putri',
    classGroup: 'RA B1',
    parentName: 'Ibu Siti Rahmawati',
    paidAt: `${PAID_DATE_2} 09:15 WIB`,
    paymentMethod: 'Transfer Bank Mandiri',
    items: [
      {
        billId: 'bill-demo-4',
        category: 'SPP',
        title: `SPP Bulanan RA (${CURRENT_MONTH_LABEL})`,
        amount: 250000,
      },
    ],
    totalAmount: 250000,
    verificationStatus: 'Terverifikasi Bendahara',
    verifiedBy: 'Ibu Hj. Aminah Kusuma (Bendahara)',
    transferSenderName: 'Siti Rahmawati',
  },
  {
    receiptNo: 'KW-CN/2026/0003',
    unit: 'TPA',
    studentId: 'std-demo-tpa-1',
    studentName: 'Salman Al-Farisi Pratama',
    classGroup: 'Halaqah Sore',
    parentName: 'Bpk. Ahmad Pratama',
    paidAt: `${PAID_DATE_1} 08:45 WIB`,
    paymentMethod: 'Transfer Bank Mandiri',
    items: [
      {
        billId: 'bill-demo-7',
        category: 'Syahriah TPA',
        title: `Syahriah Bulanan TPA (${CURRENT_MONTH_LABEL})`,
        amount: 100000,
      },
    ],
    totalAmount: 100000,
    verificationStatus: 'Terverifikasi Bendahara',
    verifiedBy: 'Ibu Hj. Aminah Kusuma (Bendahara)',
    transferSenderName: 'Ahmad Pratama',
  },
  {
    receiptNo: 'KW-CN/2026/0004',
    unit: 'TPA',
    studentId: 'std-demo-tpa-2',
    studentName: 'Nayla Azzahra Wibowo',
    classGroup: 'Halaqah Sore',
    parentName: 'Ibu Rina Wibowo',
    paidAt: `${PAID_DATE_2} 16:20 WIB`,
    paymentMethod: 'Bayar Cash / Tunai di Kantor',
    items: [
      {
        billId: 'bill-demo-8',
        category: 'Syahriah TPA',
        title: `Syahriah Bulanan TPA (${CURRENT_MONTH_LABEL})`,
        amount: 100000,
      },
    ],
    totalAmount: 100000,
    verificationStatus: 'Terverifikasi Bendahara',
    verifiedBy: 'Ibu Hj. Aminah Kusuma (Bendahara)',
  },
];

// ============================================================================
// MUTASI TABUNGAN SISWA UNIT RA
// ============================================================================
export const INITIAL_SAVINGS_TX: SavingsTransaction[] = [
  {
    id: 'sav-demo-1',
    unit: 'RA',
    studentId: 'std-demo-ra-1',
    date: PAID_DATE_1,
    time: '07:40',
    savingsType: 'Tabungan Wajib',
    direction: 'Masuk',
    amount: 350000,
    balanceAfter: 350000,
    note: 'Akumulasi setoran tabungan wajib semester ganjil',
    recordedBy: 'Ibu Hj. Aminah Kusuma (Bendahara)',
    validationStatus: 'Tervalidasi',
    paymentMethod: 'Transfer Bank Mandiri',
    balanceApplied: true,
  },
  {
    id: 'sav-demo-2',
    unit: 'RA',
    studentId: 'std-demo-ra-1',
    date: PAID_DATE_2,
    time: '07:35',
    savingsType: 'Tabungan Harian',
    direction: 'Masuk',
    amount: 185000,
    balanceAfter: 185000,
    note: 'Setoran tabungan harian melalui Wali Kelas RA B1',
    recordedBy: 'Ustadzah Nurul Hidayah, S.Pd.I',
    validationStatus: 'Tervalidasi',
    paymentMethod: 'Bayar Cash / Tunai di Kantor',
    balanceApplied: true,
  },
  {
    id: 'sav-demo-3',
    unit: 'RA',
    studentId: 'std-demo-ra-2',
    date: PAID_DATE_1,
    time: '07:50',
    savingsType: 'Tabungan Wajib',
    direction: 'Masuk',
    amount: 300000,
    balanceAfter: 300000,
    note: 'Setoran tabungan wajib semester ganjil',
    recordedBy: 'Ibu Hj. Aminah Kusuma (Bendahara)',
    validationStatus: 'Tervalidasi',
    paymentMethod: 'Transfer Bank Mandiri',
    balanceApplied: true,
  },
  {
    id: 'sav-demo-4',
    unit: 'RA',
    studentId: 'std-demo-ra-2',
    date: PAID_DATE_2,
    time: '07:45',
    savingsType: 'Tabungan Harian',
    direction: 'Masuk',
    amount: 140000,
    balanceAfter: 140000,
    note: 'Setoran celengan harian anak',
    recordedBy: 'Ustadzah Nurul Hidayah, S.Pd.I',
    validationStatus: 'Tervalidasi',
    paymentMethod: 'Bayar Cash / Tunai di Kantor',
    balanceApplied: true,
  },
  {
    id: 'sav-demo-5',
    unit: 'RA',
    studentId: 'std-demo-ra-3',
    date: PAID_DATE_1,
    time: '08:05',
    savingsType: 'Tabungan Wajib',
    direction: 'Masuk',
    amount: 250000,
    balanceAfter: 250000,
    note: 'Setoran tabungan wajib RA A1',
    recordedBy: 'Ibu Hj. Aminah Kusuma (Bendahara)',
    validationStatus: 'Tervalidasi',
    balanceApplied: true,
  },
  {
    id: 'sav-demo-6',
    unit: 'RA',
    studentId: 'std-demo-ra-3',
    date: PAID_DATE_2,
    time: '08:00',
    savingsType: 'Tabungan Harian',
    direction: 'Masuk',
    amount: 95000,
    balanceAfter: 95000,
    note: 'Setoran tabungan harian RA A1',
    recordedBy: 'Ustadzah Nurul Hidayah, S.Pd.I',
    validationStatus: 'Tervalidasi',
    balanceApplied: true,
  },
  {
    id: 'sav-demo-7',
    unit: 'RA',
    studentId: 'std-demo-ra-4',
    date: PAID_DATE_1,
    time: '08:15',
    savingsType: 'Tabungan Wajib',
    direction: 'Masuk',
    amount: 300000,
    balanceAfter: 300000,
    note: 'Setoran tabungan wajib RA A2',
    recordedBy: 'Ibu Hj. Aminah Kusuma (Bendahara)',
    validationStatus: 'Tervalidasi',
    balanceApplied: true,
  },
  {
    id: 'sav-demo-8',
    unit: 'RA',
    studentId: 'std-demo-ra-4',
    date: PAID_DATE_2,
    time: '08:10',
    savingsType: 'Tabungan Harian',
    direction: 'Masuk',
    amount: 120000,
    balanceAfter: 120000,
    note: 'Setoran tabungan harian RA A2',
    recordedBy: 'Ustadzah Rahma Aulia, S.Pd',
    validationStatus: 'Tervalidasi',
    balanceApplied: true,
  },
];

// ============================================================================
// RIWAYAT ABSENSI HARIAN (DINAMIS PEKAN AKTIF UNTUK 8 SISWA)
// ============================================================================
function buildWeeklyAttendanceLog(
  statuses: Array<{ status: AttendanceRecord['status']; arrival?: string; note?: string }>
): {
  weeklyLog: Record<string, DayAttendanceEntry>;
  activeEntry: DayAttendanceEntry;
  summary: { hadir: number; sakit: number; izin: number; alpa: number };
} {
  const weeklyLog: Record<string, DayAttendanceEntry> = {};
  let hadir = 0;
  let sakit = 0;
  let izin = 0;
  let alpa = 0;

  SCHOOL_WEEKDAYS.forEach((day, idx) => {
    // Only fill up to ACTIVE_SCHOOL_DAY_ISO so future days stay clean
    if (day.date > ACTIVE_SCHOOL_DAY_ISO) return;
    const spec = statuses[idx % statuses.length];
    const entry: DayAttendanceEntry = {
      status: spec.status,
      arrivalTime: spec.status === 'Hadir' ? spec.arrival || '07:25' : undefined,
      note: spec.note,
      updatedAtMs: Date.now() - (5 - idx) * 86400000,
    };
    weeklyLog[day.date] = entry;
    if (spec.status === 'Hadir') hadir += 1;
    else if (spec.status === 'Sakit') sakit += 1;
    else if (spec.status === 'Izin') izin += 1;
    else if (spec.status === 'Alpa') alpa += 1;
  });

  const activeEntry = weeklyLog[ACTIVE_SCHOOL_DAY_ISO] || {
    status: 'Hadir',
    arrivalTime: '07:25',
  };

  // Add realistic monthly cumulative baseline (+12 days earlier in month)
  return {
    weeklyLog,
    activeEntry,
    summary: {
      hadir: hadir + 12,
      sakit,
      izin,
      alpa,
    },
  };
}

export const INITIAL_ATTENDANCE: AttendanceRecord[] = [
  (() => {
    const data = buildWeeklyAttendanceLog([
      { status: 'Hadir', arrival: '07:20', note: 'Datang tepat waktu & semangat' },
      { status: 'Hadir', arrival: '07:25' },
      { status: 'Hadir', arrival: '07:18' },
      { status: 'Hadir', arrival: '07:22' },
      { status: 'Hadir', arrival: '07:24', note: 'Aktif mengikuti murojaah pagi' },
    ]);
    return {
      id: 'att-demo-ra-1',
      unit: 'RA',
      studentId: 'std-demo-ra-1',
      date: ACTIVE_SCHOOL_DAY_ISO,
      status: data.activeEntry.status,
      arrivalTime: data.activeEntry.arrivalTime,
      note: data.activeEntry.note,
      weeklyLog: data.weeklyLog,
      monthlySummary: data.summary,
    };
  })(),
  (() => {
    const data = buildWeeklyAttendanceLog([
      { status: 'Hadir', arrival: '07:28' },
      { status: 'Hadir', arrival: '07:22' },
      { status: 'Izin', note: 'Acara keluarga di luar kota' },
      { status: 'Hadir', arrival: '07:30' },
      { status: 'Hadir', arrival: '07:26' },
    ]);
    return {
      id: 'att-demo-ra-2',
      unit: 'RA',
      studentId: 'std-demo-ra-2',
      date: ACTIVE_SCHOOL_DAY_ISO,
      status: data.activeEntry.status,
      arrivalTime: data.activeEntry.arrivalTime,
      note: data.activeEntry.note,
      weeklyLog: data.weeklyLog,
      monthlySummary: data.summary,
    };
  })(),
  (() => {
    const data = buildWeeklyAttendanceLog([
      { status: 'Hadir', arrival: '07:32' },
      { status: 'Sakit', note: 'Demam ringan, istirahat di rumah' },
      { status: 'Hadir', arrival: '07:29' },
      { status: 'Hadir', arrival: '07:25' },
      { status: 'Hadir', arrival: '07:27' },
    ]);
    return {
      id: 'att-demo-ra-3',
      unit: 'RA',
      studentId: 'std-demo-ra-3',
      date: ACTIVE_SCHOOL_DAY_ISO,
      status: data.activeEntry.status,
      arrivalTime: data.activeEntry.arrivalTime,
      note: data.activeEntry.note,
      weeklyLog: data.weeklyLog,
      monthlySummary: data.summary,
    };
  })(),
  (() => {
    const data = buildWeeklyAttendanceLog([
      { status: 'Hadir', arrival: '07:19' },
      { status: 'Hadir', arrival: '07:21' },
      { status: 'Hadir', arrival: '07:24' },
      { status: 'Hadir', arrival: '07:20' },
      { status: 'Izin', note: 'Izin pemeriksaan kesehatan rutin' },
    ]);
    return {
      id: 'att-demo-ra-4',
      unit: 'RA',
      studentId: 'std-demo-ra-4',
      date: ACTIVE_SCHOOL_DAY_ISO,
      status: data.activeEntry.status,
      arrivalTime: data.activeEntry.arrivalTime,
      note: data.activeEntry.note,
      weeklyLog: data.weeklyLog,
      monthlySummary: data.summary,
    };
  })(),
  (() => {
    const data = buildWeeklyAttendanceLog([
      { status: 'Hadir', arrival: '15:55', note: 'Setoran tahfidz lancar' },
      { status: 'Hadir', arrival: '15:58' },
      { status: 'Hadir', arrival: '16:00' },
      { status: 'Hadir', arrival: '15:54' },
      { status: 'Hadir', arrival: '15:57', note: 'Murojaah Juz 30 sangat baik' },
    ]);
    return {
      id: 'att-demo-tpa-1',
      unit: 'TPA',
      studentId: 'std-demo-tpa-1',
      date: ACTIVE_SCHOOL_DAY_ISO,
      status: data.activeEntry.status,
      arrivalTime: data.activeEntry.arrivalTime,
      note: data.activeEntry.note,
      weeklyLog: data.weeklyLog,
      monthlySummary: data.summary,
    };
  })(),
  (() => {
    const data = buildWeeklyAttendanceLog([
      { status: 'Hadir', arrival: '16:02' },
      { status: 'Hadir', arrival: '15:59' },
      { status: 'Hadir', arrival: '16:01' },
      { status: 'Hadir', arrival: '15:56' },
      { status: 'Hadir', arrival: '16:00' },
    ]);
    return {
      id: 'att-demo-tpa-2',
      unit: 'TPA',
      studentId: 'std-demo-tpa-2',
      date: ACTIVE_SCHOOL_DAY_ISO,
      status: data.activeEntry.status,
      arrivalTime: data.activeEntry.arrivalTime,
      note: data.activeEntry.note,
      weeklyLog: data.weeklyLog,
      monthlySummary: data.summary,
    };
  })(),
  (() => {
    const data = buildWeeklyAttendanceLog([
      { status: 'Hadir', arrival: '08:00' },
      { status: 'Hadir', arrival: '08:05' },
      { status: 'Hadir', arrival: '07:58' },
      { status: 'Sakit', note: 'Batuk pilek ringan' },
      { status: 'Hadir', arrival: '08:02' },
    ]);
    return {
      id: 'att-demo-tpa-3',
      unit: 'TPA',
      studentId: 'std-demo-tpa-3',
      date: ACTIVE_SCHOOL_DAY_ISO,
      status: data.activeEntry.status,
      arrivalTime: data.activeEntry.arrivalTime,
      note: data.activeEntry.note,
      weeklyLog: data.weeklyLog,
      monthlySummary: data.summary,
    };
  })(),
  (() => {
    const data = buildWeeklyAttendanceLog([
      { status: 'Hadir', arrival: '07:55' },
      { status: 'Hadir', arrival: '07:58' },
      { status: 'Hadir', arrival: '07:54' },
      { status: 'Hadir', arrival: '07:56' },
      { status: 'Hadir', arrival: '07:59' },
    ]);
    return {
      id: 'att-demo-tpa-4',
      unit: 'TPA',
      studentId: 'std-demo-tpa-4',
      date: ACTIVE_SCHOOL_DAY_ISO,
      status: data.activeEntry.status,
      arrivalTime: data.activeEntry.arrivalTime,
      note: data.activeEntry.note,
      weeklyLog: data.weeklyLog,
      monthlySummary: data.summary,
    };
  })(),
];

export const INITIAL_LEAVE_NOTICES: LeaveNotice[] = [
  {
    id: 'ln-demo-1',
    unit: 'RA',
    studentId: 'std-demo-ra-4',
    studentName: 'Khansa Zahira Ramadhani',
    classGroup: 'RA A2',
    parentName: 'Ibu Dewi Kartika',
    date: ACTIVE_SCHOOL_DAY_ISO,
    type: 'Izin',
    reason: 'Izin mengikuti pemeriksaan kesehatan rutin anak bersama orang tua.',
    submittedAt: `${ACTIVE_SCHOOL_DAY_ISO} 06:45 WIB`,
    confirmedByTeacher: true,
    confirmedAt: `${ACTIVE_SCHOOL_DAY_ISO} 07:05 WIB`,
  },
];

// ============================================================================
// CONTOH SETORAN MENGAJI / HAFALAN & JURNAL HARIAN
// ============================================================================
const PREV_DAY_ISO = SCHOOL_WEEKDAYS[Math.max(0, SCHOOL_WEEKDAYS.length - 2)].date;

export const INITIAL_JOURNALS: DailyJournal[] = [
  {
    id: 'jrn-demo-1',
    unit: 'RA',
    studentId: 'std-demo-ra-1',
    date: ACTIVE_SCHOOL_DAY_ISO,
    teacherName: 'Ustadzah Nurul Hidayah, S.Pd.I',
    hafalan: "Q.S. Al-Ma'un ayat 1–7 & Doa Sebelum Makan",
    iqraProgress: 'Iqro Jilid 3 · Halaman 14 (Lancar, makhraj jelas)',
    mood: 'Ceria & Aktif',
    activityNote:
      'Ananda Fatih sangat antusias saat praktik shalat Dhuha berjamaah dan membantu merapikan alat bermain bersama teman.',
    setoranType: 'Iqra',
    setoranDetail: 'Iqro 3 hal. 14',
    setoranQuality: 'Lancar',
    bukuPenghubungNote: 'Mohon murojaah Q.S. Al-Maun di rumah 5 menit sebelum tidur ya Ayah/Bunda.',
  },
  {
    id: 'jrn-demo-2',
    unit: 'RA',
    studentId: 'std-demo-ra-2',
    date: ACTIVE_SCHOOL_DAY_ISO,
    teacherName: 'Ustadzah Nurul Hidayah, S.Pd.I',
    hafalan: 'Q.S. Al-Quraish ayat 1–4 & Hadits Senyum',
    iqraProgress: 'Iqro Jilid 4 · Halaman 8 (Lancar)',
    mood: 'Tenang & Fokus',
    activityNote:
      'Aisyah menyelesaikan tugas kolase huruf hijaiyah dengan sangat rapi dan sabar.',
    setoranType: 'Iqra',
    setoranDetail: 'Iqro 4 hal. 8',
    setoranQuality: 'Lancar',
    bukuPenghubungNote: 'Alhamdulillah Aisyah sudah siap lanjut ke halaman 9 besok.',
  },
  {
    id: 'jrn-demo-3',
    unit: 'RA',
    studentId: 'std-demo-ra-3',
    date: ACTIVE_SCHOOL_DAY_ISO,
    teacherName: 'Ustadzah Nurul Hidayah, S.Pd.I',
    hafalan: 'Q.S. Al-Ikhlas & Doa Kedua Orang Tua',
    iqraProgress: 'Iqro Jilid 2 · Halaman 21 (Cukup Lancar)',
    mood: 'Semangat Bermain',
    activityNote:
      'Rayyan mulai percaya diri memimpin doa pembuka kelas dengan suara lantang.',
    setoranType: 'Iqra',
    setoranDetail: 'Iqro 2 hal. 21',
    setoranQuality: 'Cukup Lancar',
    bukuPenghubungNote: 'Perlu pengulangan membedakan panjang-pendek bacaan mad thabi’i.',
  },
  {
    id: 'jrn-demo-4',
    unit: 'TPA',
    studentId: 'std-demo-tpa-1',
    date: ACTIVE_SCHOOL_DAY_ISO,
    teacherName: 'Ustadz Fauzan Hakim, Lc.',
    hafalan: 'Tahfidz Juz 30 · Q.S. An-Naba ayat 1–20',
    iqraProgress: "Al-Qur'an Juz 30 · Q.S. An-Naba (Lancar, tajwid baik)",
    mood: 'Tenang & Fokus',
    activityNote:
      'Ananda Salman menyetorkan tambahan 5 ayat baru Q.S. An-Naba dengan tartil dan memperhatikan hukum idgham.',
    setoranType: 'Tahfidz',
    setoranDetail: 'Q.S. An-Naba ayat 16–20 (Ziyadah)',
    setoranQuality: 'Lancar',
    bukuPenghubungNote: 'Target pekan depan menuntaskan Q.S. An-Naba sampai ayat 30. Mohon dukungan murojaah ba’da Maghrib.',
  },
  {
    id: 'jrn-demo-5',
    unit: 'TPA',
    studentId: 'std-demo-tpa-2',
    date: ACTIVE_SCHOOL_DAY_ISO,
    teacherName: 'Ustadz Fauzan Hakim, Lc.',
    hafalan: 'Murojaah Q.S. An-Naziat ayat 1–15',
    iqraProgress: "Al-Qur'an Juz 1 · Q.S. Al-Baqarah hal. 14",
    mood: 'Ceria & Aktif',
    activityNote:
      'Nayla membaca dengan tartil dan sudah konsisten pada hukum ikhfa serta ghunnah.',
    setoranType: "Al-Qur'an",
    setoranDetail: 'Q.S. Al-Baqarah hal. 14 (ayat 89–93)',
    setoranQuality: 'Lancar',
    bukuPenghubungNote: 'Sangat baik, pertahankan irama tilawah yang tenang.',
  },
  {
    id: 'jrn-demo-6',
    unit: 'TPA',
    studentId: 'std-demo-tpa-3',
    date: ACTIVE_SCHOOL_DAY_ISO,
    teacherName: 'Ustadz Fauzan Hakim, Lc.',
    hafalan: 'Q.S. Al-Fil & Doa Keluar Rumah',
    iqraProgress: 'Iqro Jilid 4 · Halaman 18 (Cukup Lancar)',
    mood: 'Semangat Bermain',
    activityNote:
      'Bilal antusias menyimak kisah teladan sahabat nabi setelah sesi mengaji.',
    setoranType: 'Iqra',
    setoranDetail: 'Iqro 4 hal. 18 (Latihan tanwin)',
    setoranQuality: 'Cukup Lancar',
    bukuPenghubungNote: 'Mohon latihan kembali huruf qalqalah di halaman 18.',
  },
  {
    id: 'jrn-demo-7',
    unit: 'TPA',
    studentId: 'std-demo-tpa-4',
    date: PREV_DAY_ISO,
    teacherName: 'Ustadz Fauzan Hakim, Lc.',
    hafalan: 'Q.S. Ad-Dhuha ayat 1–11',
    iqraProgress: 'Iqro Jilid 5 · Halaman 22 (Lancar)',
    mood: 'Tenang & Fokus',
    activityNote:
      'Hafsah sudah menguasai tanda waqaf dasar dan membaca dengan ketukan mad yang stabil.',
    setoranType: 'Iqra',
    setoranDetail: 'Iqro 5 hal. 22',
    setoranQuality: 'Lancar',
    bukuPenghubungNote: 'InsyaAllah 2 pekan lagi Hafsah siap mengikuti munaqasyah naik ke Al-Qur’an.',
  },
];

// ============================================================================
// BUKU KAS YAYASAN (MASUK & KELUAR)
// ============================================================================
export const INITIAL_CASHBOOK: CashbookEntry[] = [
  {
    id: 'cb-demo-1',
    unit: 'RA',
    date: PAID_DATE_1,
    time: '08:42',
    category: 'SPP',
    type: 'Masuk',
    description: `Pembayaran SPP RA a.n. Muhammad Al-Fatih Pratama (${PREV_MONTH_LABEL})`,
    amount: 250000,
    referenceNo: 'KW-CN/2026/0001',
    recordedBy: 'Ibu Hj. Aminah Kusuma (Bendahara)',
    verified: true,
  },
  {
    id: 'cb-demo-2',
    unit: 'RA',
    date: PAID_DATE_2,
    time: '09:15',
    category: 'SPP',
    type: 'Masuk',
    description: `Pembayaran SPP RA a.n. Aisyah Humaira Putri (${CURRENT_MONTH_LABEL})`,
    amount: 250000,
    referenceNo: 'KW-CN/2026/0002',
    recordedBy: 'Ibu Hj. Aminah Kusuma (Bendahara)',
    verified: true,
  },
  {
    id: 'cb-demo-3',
    unit: 'TPA',
    date: PAID_DATE_1,
    time: '08:45',
    category: 'Syahriah TPA',
    type: 'Masuk',
    description: `Pembayaran Syahriah TPA a.n. Salman Al-Farisi Pratama (${CURRENT_MONTH_LABEL})`,
    amount: 100000,
    referenceNo: 'KW-CN/2026/0003',
    recordedBy: 'Ibu Hj. Aminah Kusuma (Bendahara)',
    verified: true,
  },
  {
    id: 'cb-demo-4',
    unit: 'TPA',
    date: PAID_DATE_2,
    time: '16:20',
    category: 'Syahriah TPA',
    type: 'Masuk',
    description: `Pembayaran Syahriah TPA a.n. Nayla Azzahra Wibowo (${CURRENT_MONTH_LABEL})`,
    amount: 100000,
    referenceNo: 'KW-CN/2026/0004',
    recordedBy: 'Ibu Hj. Aminah Kusuma (Bendahara)',
    verified: true,
  },
  {
    id: 'cb-demo-5',
    unit: 'RA',
    date: PAID_DATE_2,
    time: '11:00',
    category: 'ATK',
    type: 'Keluar',
    description: 'Pengadaan buku penghubung, kertas gambar, dan perlengkapan alat peraga kelas RA',
    amount: 185000,
    referenceNo: 'BKK-CN/2026/001',
    recordedBy: 'Ibu Hj. Aminah Kusuma (Bendahara)',
    verified: true,
  },
  {
    id: 'cb-demo-6',
    unit: 'TPA',
    date: PAID_DATE_2,
    time: '13:30',
    category: 'Operasional',
    type: 'Keluar',
    description: 'Pengadaan buku Iqro baru & spidol papan tulis Halaqah TPA',
    amount: 120000,
    referenceNo: 'BKK-CN/2026/002',
    recordedBy: 'Ibu Hj. Aminah Kusuma (Bendahara)',
    verified: true,
  },
];

// ============================================================================
// PENGUMUMAN & KALENDER AKADEMIK
// ============================================================================
export const INITIAL_ANNOUNCEMENTS: Announcement[] = [
  {
    id: 'ann-demo-1',
    unit: 'ALL',
    title: 'Selamat Datang di Mode Demo Portal Yayasan Cendekia Nusantara',
    content:
      'Seluruh data siswa, guru, absensi, setoran mengaji, dan transaksi SPP di aplikasi ini adalah data simulasi (fiktif). Anda bebas menambah, mengubah, atau menghapus data — seluruh perubahan tersimpan aman di browser Anda.',
    date: TODAY_ISO,
    target: 'Semua Wali & Guru',
    author: 'Admin Yayasan Cendekia Nusantara',
  },
  {
    id: 'ann-demo-2',
    unit: 'RA',
    title: 'Jadwal Kegiatan Outing Edukatif & Prakarya Islami Unit RA',
    content:
      'Assalamu’alaikum Ayah/Bunda. InsyaAllah pekan depan Unit RA Cendekia Nusantara akan melaksanakan kegiatan Outing Edukatif. Mohon ananda mengenakan seragam olahraga dan membawa bekal minum pribadi.',
    date: PREV_DAY_ISO,
    target: 'Wali Murid',
    author: 'Ustadzah Nurul Hidayah, S.Pd.I',
  },
  {
    id: 'ann-demo-3',
    unit: 'TPA',
    title: 'Persiapan Munaqasyah Tahfidz Juz 30 & Kenaikan Jilid Iqro',
    content:
      'Diberitahukan kepada seluruh Wali Santri TPA Cendekia Nusantara bahwa evaluasi setoran hafalan dan kenaikan jilid Iqro dilaksanakan di akhir bulan ini. Mohon pendampingan murojaah rutin di rumah.',
    date: PREV_DAY_ISO,
    target: 'Wali Murid',
    author: 'Ustadz Fauzan Hakim, Lc.',
  },
];

export const INITIAL_ACADEMIC_CALENDAR: AcademicCalendarEvent[] = [
  {
    id: 'cal-demo-1',
    unit: 'ALL',
    title: 'Parenting Islami & Silaturahmi Wali Murid',
    description: 'Kajian pengasuhan anak Qur’ani bersama praktisi pendidikan keluarga.',
    startDate: TODAY_ISO,
    endDate: TODAY_ISO,
    category: 'Rapat & Parenting',
    academicYear: '2026/2027',
    semester: 'Ganjil',
    target: 'Semua Warga Sekolah',
    location: 'Aula Yayasan Cendekia Nusantara',
    isHoliday: false,
    createdBy: 'Admin Yayasan Cendekia Nusantara',
    createdAt: `${TODAY_ISO}T07:00:00.000Z`,
  },
  {
    id: 'cal-demo-2',
    unit: 'RA',
    title: 'Outing Edukatif & Market Day Cilik Unit RA',
    description: 'Melatih kemandirian, adab bertransaksi, dan kreativitas siswa RA.',
    startDate: SCHOOL_WEEKDAYS[SCHOOL_WEEKDAYS.length - 1].date,
    endDate: SCHOOL_WEEKDAYS[SCHOOL_WEEKDAYS.length - 1].date,
    category: 'Outing & Ekskul',
    academicYear: '2026/2027',
    semester: 'Ganjil',
    target: 'Wali Murid',
    location: 'Halaman Kampus RA Cendekia Nusantara',
    isHoliday: false,
    createdBy: 'Admin Yayasan Cendekia Nusantara',
    createdAt: `${TODAY_ISO}T07:00:00.000Z`,
  },
  {
    id: 'cal-demo-3',
    unit: 'TPA',
    title: 'Munaqasyah Tahfidz Juz 30 & Evaluasi Iqro TPA',
    description: 'Penilaian hafalan surat pendek dan kelancaran membaca Al-Qur’an santri TPA.',
    startDate: `${TODAY_ISO.slice(0, 7)}-28`,
    endDate: `${TODAY_ISO.slice(0, 7)}-28`,
    category: 'Ujian & Rapor',
    academicYear: '2026/2027',
    semester: 'Ganjil',
    target: 'Semua Warga Sekolah',
    location: 'Ruang Halaqah TPA Cendekia Nusantara',
    isHoliday: false,
    createdBy: 'Admin Yayasan Cendekia Nusantara',
    createdAt: `${TODAY_ISO}T07:00:00.000Z`,
  },
];

export interface HistoricalCashflowPoint {
  month: string;
  spp: number;
  kegiatan: number;
  ekskul: number;
  pengeluaran: number;
}

export const HISTORICAL_CASHFLOW_CHART: HistoricalCashflowPoint[] = [
  { month: 'Agu', spp: 2450000, kegiatan: 450000, ekskul: 300000, pengeluaran: 1200000 },
  { month: 'Sep', spp: 2600000, kegiatan: 525000, ekskul: 350000, pengeluaran: 1350000 },
  { month: 'Okt', spp: 2750000, kegiatan: 600000, ekskul: 350000, pengeluaran: 1180000 },
  { month: 'Nov', spp: 2800000, kegiatan: 450000, ekskul: 400000, pengeluaran: 1420000 },
];

export function createDemoPersistedState(): PersistedState {
  return JSON.parse(
    JSON.stringify({
      students: INITIAL_STUDENTS,
      teachers: INITIAL_TEACHERS,
      managementPhotos: {},
      bills: INITIAL_BILLS,
      receipts: INITIAL_RECEIPTS,
      savingsTx: INITIAL_SAVINGS_TX,
      attendance: INITIAL_ATTENDANCE,
      leaveNotices: INITIAL_LEAVE_NOTICES,
      journals: INITIAL_JOURNALS,
      cashbook: INITIAL_CASHBOOK,
      announcements: INITIAL_ANNOUNCEMENTS,
      academicCalendar: INITIAL_ACADEMIC_CALENDAR,
    })
  ) as PersistedState;
}
