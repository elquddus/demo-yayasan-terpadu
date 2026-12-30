import * as XLSX from 'xlsx';
import { ACTIVE_SCHOOL_DAY_ISO, SCHOOL_INFO, SCHOOL_WEEKDAYS } from '../data/initialData';
import {
  AttendanceRecord,
  BillItem,
  CashbookEntry,
  ClassGroup,
  SavingsTransaction,
  Student,
  Teacher,
  UnitFilterMode,
} from '../types/school';
import { OfficialLetter } from '../types/surat';
import {
  TeacherAttendanceRecord,
  TeacherMonthlySummaryRow,
} from '../types/teacherAttendance';
import { formatClassGroupLabel, formatDateDMY } from './formatters';
import {
  formatLetterFileSize,
  getLetterCategoryLabel,
  getLetterUnitLabel,
} from './suratHelpers';
import { resolveRecordUnit } from './unitConfig';

function buildHeaderRows(reportTitle: string, subtitle: string) {
  return [
    [SCHOOL_INFO.foundation.toUpperCase()],
    [`${SCHOOL_INFO.name.toUpperCase()} — NSM: ${SCHOOL_INFO.nsm} / NPSN: ${SCHOOL_INFO.npsn}`],
    [SCHOOL_INFO.address],
    [],
    [reportTitle.toUpperCase()],
    [subtitle],
    [],
  ];
}

function autoFitColumns(ws: XLSX.WorkSheet, rows: (string | number)[][]) {
  const colCount = Math.max(...rows.map((r) => r.length));
  const widths: { wch: number }[] = [];
  for (let c = 0; c < colCount; c++) {
    let maxLen = 12;
    for (const row of rows) {
      const val = row[c];
      if (val !== undefined && val !== null) {
        const len = String(val).length;
        if (len > maxLen) maxLen = len;
      }
    }
    widths.push({ wch: Math.min(maxLen + 4, 46) });
  }
  ws['!cols'] = widths;
}

export function exportMasterStudentsExcel(
  students: Student[],
  classFilter: ClassGroup | 'Semua'
) {
  const filtered =
    classFilter === 'Semua'
      ? students
      : students.filter((s) => s.classGroup === classFilter);

  const header = buildHeaderRows(
    'Rekap Data Master Santri',
    `Kelompok: ${formatClassGroupLabel(classFilter)} | Tahun Ajaran ${SCHOOL_INFO.academicYear}`
  );
  const tableHead = [
    'No',
    'NIS',
    'NISN',
    'Nama Lengkap Santri',
    'L/P',
    'Kelompok',
    'Tempat, Tanggal Lahir',
    'Nama Orang Tua / Wali',
    'No. HP Wali',
    'Ekskul Diikuti',
    'Status',
  ];

  const body = filtered.map((s, idx) => [
    idx + 1,
    s.nis,
    s.nisn,
    s.name,
    s.gender,
    formatClassGroupLabel(s.classGroup),
    s.birthPlaceDate,
    s.parentName,
    s.parentPhone,
    s.ekskulEnrolled.join(', ') || '-',
    s.status,
  ]);

  const rows = [...header, tableHead, ...body];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  autoFitColumns(ws, rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data Master Santri');
  XLSX.writeFile(wb, `Rekap_Data_Santri_RA_Cendekia_Nusantara_${classFilter.replace(/\s+/g, '_')}.xlsx`);
}

export function exportCustomStudentsExcel(
  selectedStudents: Student[],
  scopeLabel: string,
  filenameSuffix: string,
  unitFilter: UnitFilterMode = 'ALL'
): string {
  const allAreTpa =
    unitFilter === 'TPA' ||
    (selectedStudents.length > 0 &&
      selectedStudents.every((s) => resolveRecordUnit(s) === 'TPA'));
  const hasAnyTpa =
    allAreTpa || selectedStudents.some((s) => resolveRecordUnit(s) === 'TPA');
  const subjectLabel = allAreTpa ? 'Santri TPA' : unitFilter === 'RA' ? 'Siswa RA' : 'Murid / Santri';

  const header = buildHeaderRows(
    allAreTpa
      ? 'Rekap Data Master Santri TPA Cendekia Nusantara'
      : unitFilter === 'RA'
        ? 'Rekap Data Master Siswa RA Cendekia Nusantara'
        : 'Rekap Data Master Siswa RA & Santri TPA Cendekia Nusantara',
    `Cakupan: ${scopeLabel} | Total: ${selectedStudents.length} ${subjectLabel} | Tahun Ajaran ${SCHOOL_INFO.academicYear}`
  );

  let tableHead: string[];
  let body: (string | number)[][];

  if (allAreTpa) {
    tableHead = [
      'No',
      'NIS',
      'Nama Lengkap Santri',
      'L/P',
      'Halaqah / Kelas',
      'Tingkat Mengaji',
      'Detail Mengaji',
      'Tahun Ajaran',
      'Tempat, Tanggal Lahir',
      'Nama Orang Tua / Wali',
      'No. HP Wali',
      'Alamat',
      'Status',
    ];
    body = selectedStudents.map((s, idx) => [
      idx + 1,
      s.nis,
      s.name,
      s.gender,
      formatClassGroupLabel(s.classGroup),
      s.mengajiLevel || '-',
      s.mengajiDetail || '-',
      s.academicYear || SCHOOL_INFO.academicYear,
      s.birthPlaceDate || '-',
      s.parentName || '-',
      s.parentPhone || '-',
      s.address || '-',
      s.archived ? `Arsip${s.archiveReason ? ` (${s.archiveReason})` : ''}` : s.status,
    ]);
  } else if (hasAnyTpa) {
    tableHead = [
      'No',
      'Unit',
      'NIS',
      'NISN',
      'Nama Lengkap Murid / Santri',
      'L/P',
      'Kelas / Halaqah',
      'Tingkat Mengaji',
      'Detail Mengaji',
      'Tahun Ajaran',
      'Tempat, Tanggal Lahir',
      'Nama Orang Tua / Wali',
      'No. HP Wali',
      'Alamat',
      'Status',
    ];
    body = selectedStudents.map((s, idx) => [
      idx + 1,
      resolveRecordUnit(s),
      s.nis,
      s.nisn || '-',
      s.name,
      s.gender,
      formatClassGroupLabel(s.classGroup),
      s.mengajiLevel || '-',
      s.mengajiDetail || '-',
      s.academicYear || SCHOOL_INFO.academicYear,
      s.birthPlaceDate || '-',
      s.parentName || '-',
      s.parentPhone || '-',
      s.address || '-',
      s.archived ? `Arsip${s.archiveReason ? ` (${s.archiveReason})` : ''}` : s.status,
    ]);
  } else {
    tableHead = [
      'No',
      'NIS',
      'NISN',
      'Nama Lengkap Murid',
      'L/P',
      'Kelompok',
      'Tahun Ajaran',
      'Tempat, Tanggal Lahir',
      'Nama Orang Tua / Wali',
      'No. HP Wali',
      'Alamat',
      'Ekskul Diikuti',
      'Status',
    ];
    body = selectedStudents.map((s, idx) => [
      idx + 1,
      s.nis,
      s.nisn || '-',
      s.name,
      s.gender,
      formatClassGroupLabel(s.classGroup),
      s.academicYear || SCHOOL_INFO.academicYear,
      s.birthPlaceDate || '-',
      s.parentName || '-',
      s.parentPhone || '-',
      s.address || '-',
      s.ekskulEnrolled.join(', ') || '-',
      s.archived ? `Arsip${s.archiveReason ? ` (${s.archiveReason})` : ''}` : s.status,
    ]);
  }

  const rows = [...header, tableHead, ...body];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  autoFitColumns(ws, rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    wb,
    ws,
    allAreTpa ? 'Data Santri TPA' : unitFilter === 'RA' ? 'Data Siswa RA' : 'Data Murid'
  );
  const safeSuffix =
    filenameSuffix.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'Export';
  const filePrefix = allAreTpa
    ? 'Data_Santri_TPA_Cendekia_Nusantara'
    : unitFilter === 'RA'
      ? 'Data_Siswa_RA_Cendekia_Nusantara'
      : 'Data_Siswa_Santri_Cendekia_Nusantara';
  const filename = `${filePrefix}_${safeSuffix}.xlsx`;
  XLSX.writeFile(wb, filename);
  return filename;
}

export function exportCustomTeachersExcel(
  selectedTeachers: Teacher[],
  teacherEmails: Record<string, string>,
  scopeLabel: string,
  filenameSuffix: string
): string {
  const header = buildHeaderRows(
    'Rekap Data Guru & Wali Kelas',
    `Cakupan: ${scopeLabel} | Total: ${selectedTeachers.length} Guru | Tahun Ajaran ${SCHOOL_INFO.academicYear}`
  );
  const tableHead = [
    'No',
    'NIP / NUPTK',
    'Nama Lengkap Guru',
    'Jabatan / Peran',
    'Kelompok / Tugas',
    'No. HP / WhatsApp',
    'Email Login (Gmail)',
    'Pendidikan Terakhir',
    'Status',
  ];

  const body = selectedTeachers.map((t, idx) => [
    idx + 1,
    t.nip || '-',
    t.name,
    t.role || '-',
    formatClassGroupLabel(t.classGroup) || '-',
    t.phone || '-',
    teacherEmails[t.id] || '-',
    t.education || '-',
    t.status || 'Aktif',
  ]);

  const rows = [...header, tableHead, ...body];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  autoFitColumns(ws, rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data Guru');
  const safeSuffix =
    filenameSuffix.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'Export';
  const filename = `Data_Guru_RA_Cendekia_Nusantara_${safeSuffix}.xlsx`;
  XLSX.writeFile(wb, filename);
  return filename;
}

export function exportAttendanceExcel(
  students: Student[],
  attendance: AttendanceRecord[],
  classFilter: ClassGroup | 'Semua',
  periodeLabel: string
) {
  const filteredStudents =
    classFilter === 'Semua'
      ? students
      : students.filter((s) => s.classGroup === classFilter);

  const header = buildHeaderRows(
    'Rekap Kehadiran Santri (Senin – Jumat)',
    `Kelompok: ${formatClassGroupLabel(classFilter)} | Periode: ${periodeLabel} | Jadwal KBM: Senin – Jumat (Sabtu & Minggu Libur) | Tahun Ajaran ${SCHOOL_INFO.academicYear}`
  );
  const tableHead = [
    'No',
    'NIS',
    'Nama Santri',
    'Kelompok',
    ...SCHOOL_WEEKDAYS.map((d) => d.label),
    'Status Hari Aktif',
    'Jam Datang',
    'Jam Pulang',
    'Nama Penjemput',
    'Total Hadir',
    'Sakit',
    'Izin',
    'Alpa',
    'Persentase Hadir (%)',
  ];

  const body = filteredStudents.map((s, idx) => {
    const rec = attendance.find((a) => a.studentId === s.id);
    const sum = rec?.monthlySummary ?? { hadir: 0, sakit: 0, izin: 0, alpa: 0 };
    const totalDays = sum.hadir + sum.sakit + sum.izin + sum.alpa;
    const pct = totalDays > 0 ? Math.round((sum.hadir / totalDays) * 1000) / 10 : 0;
    const weekdayCells = SCHOOL_WEEKDAYS.map((d) => {
      const entry = rec?.weeklyLog?.[d.date];
      const st = entry?.status ?? (d.date === ACTIVE_SCHOOL_DAY_ISO ? rec?.status : undefined);
      return st && st !== 'Belum Absen' ? st : '-';
    });
    const activeEntry = rec?.weeklyLog?.[ACTIVE_SCHOOL_DAY_ISO];

    return [
      idx + 1,
      s.nis,
      s.name,
      formatClassGroupLabel(s.classGroup),
      ...weekdayCells,
      activeEntry?.status ?? rec?.status ?? 'Belum Absen',
      activeEntry?.arrivalTime ?? rec?.arrivalTime ?? '-',
      activeEntry?.pickupTime ?? rec?.pickupTime ?? '-',
      activeEntry?.pickupBy ?? rec?.pickupBy ?? '-',
      sum.hadir,
      sum.sakit,
      sum.izin,
      sum.alpa,
      `${pct}%`,
    ];
  });

  const rows = [...header, tableHead, ...body];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  autoFitColumns(ws, rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Rekap Absensi Sen-Jum');
  XLSX.writeFile(wb, `Rekap_Absensi_Senin_Jumat_${classFilter.replace(/\s+/g, '_')}_${periodeLabel.replace(/\s+/g, '_')}.xlsx`);
}

export function exportPaymentsExcel(
  students: Student[],
  bills: BillItem[],
  monthFilter: string,
  statusFilter: string
) {
  const header = buildHeaderRows(
    'Rekap Pembayaran SPP, Kegiatan & Ekskul',
    `Periode Bulan: ${monthFilter} | Status: ${statusFilter} | Tahun Ajaran ${SCHOOL_INFO.academicYear}`
  );
  const tableHead = [
    'No',
    'NIS',
    'Nama Santri',
    'Kelompok',
    'Bulan',
    'Tagihan SPP (Rp)',
    'Tabungan Wajib (Rp)',
    'Uang Kegiatan (Rp)',
    'Uang Ekskul (Rp)',
    'Total Tagihan (Rp)',
    'Status',
    'Metode Bayar',
    'No. Kuitansi',
  ];

  const targetBills = bills.filter((b) =>
    monthFilter === 'Semua' ? true : b.month === monthFilter
  );

  // Group per student + month
  const grouped = new Map<
    string,
    {
      student: Student;
      month: string;
      spp: number;
      tw: number;
      keg: number;
      eks: number;
      statuses: Set<string>;
      methods: Set<string>;
      receipts: Set<string>;
    }
  >();

  for (const b of targetBills) {
    const stu = students.find((s) => s.id === b.studentId);
    if (!stu) continue;
    const key = `${stu.id}__${b.month}`;
    if (!grouped.has(key)) {
      grouped.set(key, {
        student: stu,
        month: b.month,
        spp: 0,
        tw: 0,
        keg: 0,
        eks: 0,
        statuses: new Set(),
        methods: new Set(),
        receipts: new Set(),
      });
    }
    const g = grouped.get(key)!;
    if (b.category === 'SPP') g.spp += b.amount;
    if (b.category === 'Tabungan Wajib') g.tw += b.amount;
    if (b.category === 'Uang Kegiatan') g.keg += b.amount;
    if (b.category === 'Uang Ekskul') g.eks += b.amount;
    g.statuses.add(b.status);
    if (b.paymentMethod) g.methods.add(b.paymentMethod);
    if (b.receiptNo) g.receipts.add(b.receiptNo);
  }

  let rowEntries = Array.from(grouped.values()).map((g) => {
    let statusLabel = 'Belum Lunas';
    if (g.statuses.size === 1 && g.statuses.has('Lunas')) statusLabel = 'Lunas';
    else if (g.statuses.has('Menunggu Verifikasi Bendahara'))
      statusLabel = 'Menunggu Verifikasi Bendahara';
    else if (g.statuses.has('Bayar Tunai di Kantor (Menunggu Pelunasan)'))
      statusLabel = 'Bayar Tunai di Kantor';
    else if (g.statuses.has('Lunas')) statusLabel = 'Sebagian Lunas';

    return {
      ...g,
      total: g.spp + g.tw + g.keg + g.eks,
      statusLabel,
      methodStr: Array.from(g.methods).join(', ') || '-',
      receiptStr: Array.from(g.receipts).join(', ') || '-',
    };
  });

  if (statusFilter !== 'Semua') {
    rowEntries = rowEntries.filter((r) =>
      statusFilter === 'Lunas' ? r.statusLabel === 'Lunas' : r.statusLabel !== 'Lunas'
    );
  }

  let totSpp = 0,
    totTw = 0,
    totKeg = 0,
    totEks = 0,
    totAll = 0;

  const body = rowEntries.map((r, idx) => {
    totSpp += r.spp;
    totTw += r.tw;
    totKeg += r.keg;
    totEks += r.eks;
    totAll += r.total;
    return [
      idx + 1,
      r.student.nis,
      r.student.name,
      formatClassGroupLabel(r.student.classGroup),
      r.month,
      r.spp,
      r.tw,
      r.keg,
      r.eks,
      r.total,
      r.statusLabel,
      r.methodStr,
      r.receiptStr,
    ];
  });

  const totalRow = [
    '',
    '',
    'TOTAL KESELURUHAN',
    '',
    '',
    totSpp,
    totTw,
    totKeg,
    totEks,
    totAll,
    '',
    '',
    '',
  ];

  const rows = [...header, tableHead, ...body, totalRow];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  autoFitColumns(ws, rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Rekap Pembayaran');
  XLSX.writeFile(wb, `Rekap_Pembayaran_RA_Cendekia_Nusantara_${monthFilter.replace(/\s+/g, '_')}.xlsx`);
}

export function exportSavingsExcel(
  students: Student[],
  transactions: SavingsTransaction[]
) {
  // Sheet 1: Saldo Akhir per Santri
  const header1 = buildHeaderRows(
    'Rekap Saldo Akhir Tabungan Santri',
    `Dipisahkan antara Tabungan Wajib (Akhir Tahun) & Tabungan Harian (Sukarela)`
  );
  const head1 = [
    'No',
    'NIS',
    'Nama Santri',
    'Kelompok',
    'Saldo Tabungan Wajib (Rp)',
    'Saldo Tabungan Harian (Rp)',
    'Total Saldo Tabungan (Rp)',
  ];
  let sumWajib = 0;
  let sumHarian = 0;
  const body1 = students.map((s, idx) => {
    sumWajib += s.mandatorySavingsBalance;
    sumHarian += s.dailySavingsBalance;
    return [
      idx + 1,
      s.nis,
      s.name,
      formatClassGroupLabel(s.classGroup),
      s.mandatorySavingsBalance,
      s.dailySavingsBalance,
      s.mandatorySavingsBalance + s.dailySavingsBalance,
    ];
  });
  const total1 = [
    '',
    '',
    'TOTAL DANA TITIPAN TABUNGAN SANTRI',
    '',
    sumWajib,
    sumHarian,
    sumWajib + sumHarian,
  ];
  const rows1 = [...header1, head1, ...body1, total1];
  const ws1 = XLSX.utils.aoa_to_sheet(rows1);
  autoFitColumns(ws1, rows1);

  // Sheet 2: Log Mutasi Tabungan
  const header2 = buildHeaderRows(
    'Log Mutasi Transaksi Tabungan Santri',
    `Riwayat Setoran & Penarikan Seluruh Santri`
  );
  const head2 = [
    'No',
    'Tanggal',
    'Jam',
    'Nama Santri',
    'Kelompok',
    'Jenis Tabungan',
    'Arah',
    'Nominal (Rp)',
    'Saldo Akhir (Rp)',
    'Keterangan',
    'Dicatat Oleh',
    'Status Validasi',
  ];
  const body2 = transactions.map((tx, idx) => {
    const stu = students.find((s) => s.id === tx.studentId);
    return [
      idx + 1,
      formatDateDMY(tx.date),
      tx.time,
      stu?.name ?? '-',
      formatClassGroupLabel(stu?.classGroup) || '-',
      tx.savingsType,
      tx.direction,
      tx.amount,
      tx.balanceAfter,
      tx.note,
      tx.recordedBy,
      tx.validationStatus,
    ];
  });
  const rows2 = [...header2, head2, ...body2];
  const ws2 = XLSX.utils.aoa_to_sheet(rows2);
  autoFitColumns(ws2, rows2);

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws1, 'Saldo Akhir Santri');
  XLSX.utils.book_append_sheet(wb, ws2, 'Log Mutasi Tabungan');
  XLSX.writeFile(wb, 'Rekap_Tabungan_Santri_RA_Cendekia_Nusantara.xlsx');
}

export function exportCashbookExcel(entries: CashbookEntry[], categoryFilter: string) {
  const filtered =
    categoryFilter === 'Semua'
      ? entries
      : entries.filter((e) => e.category === categoryFilter);

  const sorted = [...filtered].sort((a, b) => a.date.localeCompare(b.date));

  const header = buildHeaderRows(
    'Buku Kas Umum Yayasan Cendekia Nusantara',
    `Kategori: ${categoryFilter} | Tahun Ajaran ${SCHOOL_INFO.academicYear}`
  );
  const tableHead = [
    'No',
    'Tanggal',
    'Jam',
    'No. Referensi',
    'Kategori Pos',
    'Uraian Transaksi',
    'Uang Masuk (Rp)',
    'Uang Keluar (Rp)',
    'Saldo Berjalan (Rp)',
    'Status',
  ];

  let running = 0;
  let totalIn = 0;
  let totalOut = 0;

  const body = sorted.map((e, idx) => {
    const masuk = e.type === 'Masuk' ? e.amount : 0;
    const keluar = e.type === 'Keluar' ? e.amount : 0;
    running += masuk - keluar;
    totalIn += masuk;
    totalOut += keluar;
    return [
      idx + 1,
      formatDateDMY(e.date),
      e.time,
      e.referenceNo,
      e.category,
      e.description,
      masuk,
      keluar,
      running,
      e.verified ? 'Terverifikasi' : 'Menunggu Validasi',
    ];
  });

  const totalRow = [
    '',
    '',
    '',
    '',
    '',
    'TOTAL MUTASI BUKU KAS UMUM',
    totalIn,
    totalOut,
    running,
    '',
  ];

  const rows = [...header, tableHead, ...body, totalRow];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  autoFitColumns(ws, rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Buku Kas Umum');
  XLSX.writeFile(wb, `Buku_Kas_Umum_Yayasan_Cendekia_Nusantara_${categoryFilter.replace(/\s+/g, '_')}.xlsx`);
}

export function exportUnpaidBillsExcel(
  bills: BillItem[],
  students: Student[],
  categoryLabel: string
): string {
  const studentMap = new Map(students.map((s) => [s.id, s]));
  const header = buildHeaderRows(
    'Daftar Tagihan Belum Lunas',
    `Filter Pos: ${categoryLabel} | Tahun Ajaran ${SCHOOL_INFO.academicYear}`
  );
  const tableHead = [
    'No',
    'NIS',
    'Nama Santri',
    'Kelompok',
    'Nama Orang Tua / Wali',
    'No. HP Wali',
    'Pos Kategori',
    'Nama Tagihan',
    'Periode Bulan',
    'Jatuh Tempo',
    'Status',
    'Nominal (Rp)',
  ];

  let totalAmount = 0;
  const body = bills.map((b, idx) => {
    const stu = studentMap.get(b.studentId);
    totalAmount += b.amount;
    return [
      idx + 1,
      stu?.nis ?? '-',
      stu?.name ?? 'Santri',
      formatClassGroupLabel(stu?.classGroup) || '-',
      stu?.parentName ?? '-',
      stu?.parentPhone ?? '-',
      b.category,
      b.title,
      b.month,
      formatDateDMY(b.dueDate),
      b.status,
      b.amount,
    ];
  });

  const totalRow = [
    '',
    '',
    'TOTAL TAGIHAN BELUM LUNAS',
    '',
    '',
    '',
    '',
    `${bills.length} item`,
    '',
    '',
    '',
    totalAmount,
  ];

  const emptyRow =
    body.length === 0
      ? [
          [
            '-',
            '-',
            'Seluruh tagihan pada filter ini sudah Lunas (0 tunggakan)',
            '-',
            '-',
            '-',
            categoryLabel,
            '-',
            '-',
            '-',
            'Lunas',
            0,
          ],
        ]
      : [];

  const rows = [...header, tableHead, ...body, ...emptyRow, totalRow];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  autoFitColumns(ws, rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Tagihan Belum Lunas');
  const safeCat = categoryLabel.replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `Tagihan_Belum_Lunas_RA_Cendekia_Nusantara_${safeCat}.xlsx`;
  XLSX.writeFile(wb, filename);
  return filename;
}

export interface PaymentStatusExportRow {
  student: Student;
  sppLabel: string;
  twLabel: string;
  kegLabel: string;
  eksLabel: string;
  totalPaid: number;
  totalUnpaidAndPending: number;
  overallStatus: string;
}

export function exportStudentPaymentStatusExcel(
  rowsData: PaymentStatusExportRow[],
  monthLabel: string,
  posLabel: string,
  classLabel: string,
  statusLabel: string
): string {
  const header = buildHeaderRows(
    'Status Pembayaran Santri per Bulan & Pos',
    `Bulan: ${monthLabel} | Pos: ${posLabel} | Kelompok: ${formatClassGroupLabel(classLabel)} | Status: ${statusLabel}`
  );
  const tableHead = [
    'No',
    'NIS',
    'Nama Santri',
    'Kelompok',
    'Bulan',
    'SPP',
    'Tabungan Wajib',
    'Uang Kegiatan',
    'Uang Ekskul',
    'Sudah Dibayar (Rp)',
    'Belum Bayar / Pending (Rp)',
    'Status Keseluruhan',
  ];

  let sumPaid = 0;
  let sumUnpaid = 0;

  const body = rowsData.map((r, idx) => {
    sumPaid += r.totalPaid;
    sumUnpaid += r.totalUnpaidAndPending;
    return [
      idx + 1,
      r.student.nis,
      r.student.name,
      formatClassGroupLabel(r.student.classGroup),
      monthLabel,
      r.sppLabel,
      r.twLabel,
      r.kegLabel,
      r.eksLabel,
      r.totalPaid,
      r.totalUnpaidAndPending,
      r.overallStatus,
    ];
  });

  const totalRow = [
    '',
    '',
    'TOTAL KESELURUHAN',
    '',
    '',
    '',
    '',
    '',
    `${rowsData.length} santri`,
    sumPaid,
    sumUnpaid,
    '',
  ];

  const rows = [...header, tableHead, ...body, totalRow];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  autoFitColumns(ws, rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Status Pembayaran');
  const safeMonth = monthLabel.replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `Status_Pembayaran_Santri_${safeMonth}.xlsx`;
  XLSX.writeFile(wb, filename);
  return filename;
}

function safeExcelCellText(value: string | undefined): string {
  const str = String(value ?? '').trim();
  if (!str) return '-';
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

export function exportOfficialLettersExcel(
  letters: OfficialLetter[],
  unitFilterLabel: string
): string {
  const header = buildHeaderRows(
    'Buku Agenda Surat Keluar Resmi — RA & TPA Cendekia Nusantara',
    `Filter Unit: ${unitFilterLabel} | Total Surat: ${letters.length} | Tahun Ajaran ${SCHOOL_INFO.academicYear}`
  );

  const tableHead = [
    'No',
    'Nomor Surat',
    'Tanggal Surat',
    'Unit Penerbit',
    'Jenis / Kategori',
    'Perihal / Judul Surat',
    'Tujuan Surat',
    'Pembuat / PJ',
    'Status',
    'Arsip File',
    'Ukuran File',
    'Catatan',
  ];

  const body = letters.map((item, idx) => [
    idx + 1,
    item.letterNumber,
    formatDateDMY(item.letterDate),
    getLetterUnitLabel(item.unitCode),
    getLetterCategoryLabel(item.categoryCode),
    safeExcelCellText(item.subject),
    safeExcelCellText(item.recipient),
    safeExcelCellText(item.authorName),
    item.status,
    item.fileName ? `Tersedia (${safeExcelCellText(item.fileName)})` : 'Belum Diunggah',
    formatLetterFileSize(item.fileSizeBytes),
    safeExcelCellText(item.notes),
  ]);

  const rows = [...header, tableHead, ...body];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  autoFitColumns(ws, rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Agenda Surat Resmi');
  const safeFilter = unitFilterLabel.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'Semua';
  const todayStamp = new Date().toISOString().slice(0, 10);
  const filename = `Buku_Agenda_Surat_Resmi_${safeFilter}_${todayStamp}.xlsx`;
  XLSX.writeFile(wb, filename);
  return filename;
}

export function exportTeacherAttendanceRecapExcel(params: {
  summaryRows: TeacherMonthlySummaryRow[];
  monthlyRecords: TeacherAttendanceRecord[];
  monthKey: string;
  monthLabel: string;
  unitLabel: string;
  categoryLabel?: string;
  workingDaysInMonth: number;
}): string {
  const {
    summaryRows,
    monthlyRecords,
    monthKey,
    monthLabel,
    unitLabel,
    categoryLabel = 'Semua Pegawai (Guru & Staf)',
    workingDaysInMonth,
  } = params;

  const header = buildHeaderRows(
    `Rekap Presensi Bulanan Pegawai (Guru, Staf & Karyawan) — ${monthLabel}`,
    `Kategori: ${categoryLabel} | Unit: ${unitLabel} | Hari Kerja Efektif Berjalan: ${workingDaysInMonth} hari | Tahun Ajaran ${SCHOOL_INFO.academicYear}`
  );

  const summaryHead = [
    'No',
    'Nama Pegawai',
    'Kode ID / NIP',
    'Kategori',
    'Jabatan / Tugas',
    'Unit',
    'Total Hadir',
    'Total Izin',
    'Total Sakit',
    'Total Alpha',
    'Di Area Sekolah',
    'Luar Area',
    'Kehadiran (%)',
  ];

  let sumHadir = 0;
  let sumIzin = 0;
  let sumSakit = 0;
  let sumAlpha = 0;
  let sumOnSite = 0;
  let sumOffSite = 0;

  const summaryBody = summaryRows.map((row, idx) => {
    sumHadir += row.hadirCount;
    sumIzin += row.izinCount;
    sumSakit += row.sakitCount;
    sumAlpha += row.alphaCount;
    sumOnSite += row.onSiteCount;
    sumOffSite += row.offSiteCount;

    const denom = Math.max(1, row.hadirCount + row.izinCount + row.sakitCount + row.alphaCount);
    const pct =
      row.hadirCount + row.izinCount + row.sakitCount + row.alphaCount > 0
        ? `${Math.round((row.hadirCount / denom) * 100)}%`
        : '-';

    return [
      idx + 1,
      safeExcelCellText(row.teacherName),
      safeExcelCellText(row.nip),
      row.employeeCategory === 'staf' ? 'Staf & Karyawan' : 'Guru',
      safeExcelCellText(row.roleLabel),
      row.employeeCategory === 'staf'
        ? 'Yayasan / Operasional'
        : row.unit === 'TPA'
          ? 'Unit TPA'
          : 'Unit RA',
      row.hadirCount,
      row.izinCount,
      row.sakitCount,
      row.alphaCount,
      row.onSiteCount,
      row.offSiteCount,
      pct,
    ];
  });

  const totalRow = [
    '',
    'TOTAL KESELURUHAN',
    '',
    '',
    '',
    `${summaryRows.length} Pegawai`,
    sumHadir,
    sumIzin,
    sumSakit,
    sumAlpha,
    sumOnSite,
    sumOffSite,
    '',
  ];

  const summarySheetRows = [...header, summaryHead, ...summaryBody, totalRow];
  const wsSummary = XLSX.utils.aoa_to_sheet(summarySheetRows);
  autoFitColumns(wsSummary, summarySheetRows);

  const logHeader = buildHeaderRows(
    `Log Harian Presensi Pegawai — ${monthLabel}`,
    `Kategori: ${categoryLabel} | Unit: ${unitLabel} | Total Catatan Check-in: ${monthlyRecords.length}`
  );
  const logHead = [
    'No',
    'Tanggal',
    'Jam Masuk (WIB)',
    'Nama Pegawai',
    'Kategori',
    'Jabatan / Tugas',
    'Unit',
    'Status',
    'Status Lokasi GPS',
    'Jarak dari Sekolah (m)',
    'Keterangan',
  ];

  const logBody = monthlyRecords.map((rec, idx) => [
    idx + 1,
    formatDateDMY(rec.date),
    `${rec.checkInTime} WIB`,
    safeExcelCellText(rec.teacherName),
    rec.employeeCategory === 'staf' ? 'Staf & Karyawan' : 'Guru',
    safeExcelCellText(rec.roleLabel),
    rec.employeeCategory === 'staf'
      ? 'Yayasan / Operasional'
      : rec.unit === 'TPA'
        ? 'Unit TPA'
        : 'Unit RA',
    rec.status,
    rec.locationStatus,
    typeof rec.distanceMeters === 'number' ? rec.distanceMeters : '-',
    safeExcelCellText(rec.note),
  ]);

  const logSheetRows = [...logHeader, logHead, ...logBody];
  const wsLog = XLSX.utils.aoa_to_sheet(logSheetRows);
  autoFitColumns(wsLog, logSheetRows);

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Rekap Bulanan Pegawai');
  XLSX.utils.book_append_sheet(wb, wsLog, 'Log Harian Presensi');

  const safeUnit = unitLabel.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'Semua';
  const safeCat = categoryLabel.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'Semua';
  const safeMonth = monthKey.replace(/[^0-9-]/g, '') || new Date().toISOString().slice(0, 7);
  const filename = `Rekap_Presensi_Pegawai_${safeCat}_${safeUnit}_${safeMonth}.xlsx`;
  XLSX.writeFile(wb, filename);
  return filename;
}


