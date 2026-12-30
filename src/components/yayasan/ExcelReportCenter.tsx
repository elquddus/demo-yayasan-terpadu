import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpenCheck,
  CalendarCheck,
  CreditCard,
  FileDown,
  FileSpreadsheet,
  Coins,
  Users,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import {
  ACTIVE_SCHOOL_DAY_ISO,
  SCHOOL_INFO,
  SCHOOL_WEEKDAYS,
} from '../../data/initialData';
import { ClassGroup, UnitFilterMode } from '../../types/school';
import {
  exportAttendanceExcel,
  exportCashbookExcel,
  exportMasterStudentsExcel,
  exportPaymentsExcel,
  exportSavingsExcel,
} from '../../utils/excelExport';
import { formatClassGroupLabel, formatDateDMY, formatDateID, formatRupiah } from '../../utils/formatters';
import { downloadTableReportPdf } from '../../utils/reportPdf';
import {
  formatUnitLabel,
  matchesUnitFilter,
  RA_CLASS_GROUPS,
  resolveRecordUnit,
  TPA_HALAQAH_GROUPS,
} from '../../utils/unitConfig';
import { getUnitTheme, MJ_CTA_BUTTON } from '../../utils/unitTheme';

type ReportType =
  | 'master'
  | 'absensi'
  | 'pembayaran'
  | 'tabungan'
  | 'kas';

interface ExcelReportCenterProps {
  unitFilter?: UnitFilterMode;
}

export const ExcelReportCenter: React.FC<ExcelReportCenterProps> = ({
  unitFilter = 'ALL',
}) => {
  const {
    students: allStudents,
    bills: allBills,
    attendance: allAttendance,
    savingsTx: allSavingsTx,
    cashbook: allCashbook,
    pushToast,
  } = useSchool();
  const [reportType, setReportType] = useState<ReportType>('pembayaran');
  const unitTheme = getUnitTheme(unitFilter);
  const excelButtonCls =
    unitFilter === 'RA'
      ? 'bg-[#1B3B6F] hover:bg-[#132B52] text-white'
      : unitFilter === 'TPA'
        ? 'bg-[#0F766E] hover:bg-[#115E59] text-white'
        : 'bg-[#0B5E58] hover:bg-[#084743] text-white ring-1 ring-[#C59B27]/35';

  // Filters
  const [classFilter, setClassFilter] = useState<ClassGroup | 'Semua'>('Semua');
  const [periodeFilter, setPeriodeFilter] = useState<'Harian' | 'Bulanan (Nov 2026)' | 'Semester Ganjil'>('Bulanan (Nov 2026)');
  const [monthFilter, setMonthFilter] = useState<string>('November 2026');
  const [statusFilter, setStatusFilter] = useState<'Semua' | 'Lunas' | 'Belum Lunas'>('Semua');
  const [savingsSheetPreview, setSavingsSheetPreview] = useState<1 | 2>(1);
  const [cashCategoryFilter, setCashCategoryFilter] = useState<string>('Semua');

  useEffect(() => {
    setClassFilter('Semua');
    setCashCategoryFilter('Semua');
  }, [unitFilter]);

  const students = useMemo(
    () =>
      allStudents.filter((s) =>
        matchesUnitFilter(resolveRecordUnit(s), unitFilter)
      ),
    [allStudents, unitFilter]
  );

  const studentIdSet = useMemo(
    () => new Set(students.map((s) => s.id)),
    [students]
  );

  const bills = useMemo(
    () =>
      allBills.filter((b) => {
        const stu = allStudents.find((s) => s.id === b.studentId);
        const recUnit = resolveRecordUnit({
          unit: b.unit || stu?.unit,
          classGroup: stu?.classGroup,
          category: b.category,
        });
        return matchesUnitFilter(recUnit, unitFilter);
      }),
    [allBills, allStudents, unitFilter]
  );

  const attendance = useMemo(
    () => allAttendance.filter((a) => studentIdSet.has(a.studentId)),
    [allAttendance, studentIdSet]
  );

  const savingsTx = useMemo(
    () => allSavingsTx.filter((tx) => studentIdSet.has(tx.studentId)),
    [allSavingsTx, studentIdSet]
  );

  const cashbook = useMemo(
    () =>
      allCashbook.filter((c) =>
        matchesUnitFilter(
          resolveRecordUnit({ unit: c.unit, category: c.category }),
          unitFilter
        )
      ),
    [allCashbook, unitFilter]
  );

  const unitTag = formatUnitLabel(unitFilter);
  const unitFileSlug =
    unitFilter === 'RA' ? 'Unit_RA' : unitFilter === 'TPA' ? 'Unit_TPA' : 'Yayasan';

  const reportTabs: {
    id: ReportType;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'master', label: '1. Master Santri', icon: Users },
    { id: 'absensi', label: '2. Kehadiran Santri', icon: CalendarCheck },
    { id: 'pembayaran', label: '3. Pembayaran SPP & Pos', icon: CreditCard },
    { id: 'tabungan', label: '4. Tabungan (2 Sheet)', icon: Coins },
    { id: 'kas', label: '5. Buku Kas Umum', icon: BookOpenCheck },
  ];

  // Derived preview rows for Master Santri
  const filteredStudents = useMemo(
    () =>
      classFilter === 'Semua'
        ? students
        : students.filter((s) => s.classGroup === classFilter),
    [students, classFilter]
  );

  // Derived preview rows for Pembayaran (separated columns)
  const paymentPreviewRows = useMemo(() => {
    const targetBills = bills.filter((b) =>
      monthFilter === 'Semua' ? true : b.month === monthFilter
    );
    const map = new Map<
      string,
      {
        id: string;
        nis: string;
        name: string;
        classGroup: ClassGroup;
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
      if (!map.has(key)) {
        map.set(key, {
          id: key,
          nis: stu.nis,
          name: stu.name,
          classGroup: stu.classGroup,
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
      const g = map.get(key)!;
      if (b.category === 'SPP' || b.category === 'Syahriah TPA') g.spp += b.amount;
      if (b.category === 'Tabungan Wajib') g.tw += b.amount;
      if (b.category === 'Uang Kegiatan') g.keg += b.amount;
      if (b.category === 'Uang Ekskul') g.eks += b.amount;
      g.statuses.add(b.status);
      if (b.paymentMethod) g.methods.add(b.paymentMethod);
      if (b.receiptNo) g.receipts.add(b.receiptNo);
    }

    let list = Array.from(map.values()).map((g) => {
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
      list = list.filter((r) =>
        statusFilter === 'Lunas' ? r.statusLabel === 'Lunas' : r.statusLabel !== 'Lunas'
      );
    }
    return list;
  }, [bills, students, monthFilter, statusFilter]);

  // Derived preview rows for Cashbook
  const cashbookPreviewRows = useMemo(() => {
    const filtered =
      cashCategoryFilter === 'Semua'
        ? cashbook
        : cashbook.filter((c) => c.category === cashCategoryFilter);
    const sorted = [...filtered].sort((a, b) => a.date.localeCompare(b.date));
    let running = 0;
    return sorted.map((c) => {
      const masuk = c.type === 'Masuk' ? c.amount : 0;
      const keluar = c.type === 'Keluar' ? c.amount : 0;
      running += masuk - keluar;
      return { ...c, masuk, keluar, running };
    });
  }, [cashbook, cashCategoryFilter]);

  const handleDownload = () => {
    if (reportType === 'master') {
      exportMasterStudentsExcel(students, classFilter);
    } else if (reportType === 'absensi') {
      exportAttendanceExcel(students, attendance, classFilter, periodeFilter);
    } else if (reportType === 'pembayaran') {
      exportPaymentsExcel(students, bills, monthFilter, statusFilter);
    } else if (reportType === 'tabungan') {
      exportSavingsExcel(students, savingsTx);
    } else if (reportType === 'kas') {
      exportCashbookExcel(cashbook, cashCategoryFilter);
    }
    pushToast(
      'File Excel (.xlsx) Diunduh',
      'Laporan berhasil diekspor ke format spreadsheet.',
      'teal'
    );
  };

  const handleDownloadPdf = () => {
    let filename = '';
    if (reportType === 'master') {
      filename = downloadTableReportPdf({
        title: `Rekap Data Master Santri (${unitTag})`,
        subtitle: `Lingkup: ${unitTag} | Kelompok: ${classFilter} | Tahun Ajaran ${SCHOOL_INFO.academicYear}`,
        columns: [
          { header: 'No', width: 24 },
          { header: 'NIS', width: 58 },
          { header: 'Nama Santri', width: 128 },
          { header: 'L/P', width: 26 },
          { header: 'Kelas', width: 48 },
          { header: 'Wali & No. HP', width: 138 },
          { header: 'Ekskul', width: 101 },
        ],
        rows: filteredStudents.map((s, idx) => [
          idx + 1,
          s.nis,
          s.name,
          s.gender,
          s.classGroup,
          `${s.parentName} (${s.parentPhone})`,
          s.ekskulEnrolled.join(', ') || '-',
        ]),
        summaryLabel: 'TOTAL SANTRI TERDAFTAR',
        summaryValue: `${filteredStudents.length} Santri`,
        filename: `Rekap_Data_Santri_${unitFileSlug}_Cendekia_Nusantara_${classFilter.replace(/\s+/g, '_')}.pdf`,
      });
    } else if (reportType === 'absensi') {
      filename = downloadTableReportPdf({
        title: `Rekap Kehadiran Santri (${unitTag})`,
        subtitle: `Lingkup: ${unitTag} | Kelompok: ${classFilter} | Periode: ${periodeFilter} | Jadwal KBM: Senin – Jumat`,
        columns: [
          { header: 'No', width: 22 },
          { header: 'Nama Santri', width: 128 },
          { header: 'Kelas', width: 40 },
          { header: 'Sen', width: 28, align: 'center' },
          { header: 'Sel', width: 28, align: 'center' },
          { header: 'Rab', width: 28, align: 'center' },
          { header: 'Kam', width: 28, align: 'center' },
          { header: 'Jum', width: 28, align: 'center' },
          { header: 'H', width: 34, align: 'right' },
          { header: 'S', width: 32, align: 'right' },
          { header: 'I', width: 32, align: 'right' },
          { header: 'A', width: 32, align: 'right' },
          { header: '%', width: 63, align: 'right' },
        ],
        rows: filteredStudents.map((s, idx) => {
          const rec = attendance.find((a) => a.studentId === s.id);
          const sum = rec?.monthlySummary ?? { hadir: 0, sakit: 0, izin: 0, alpa: 0 };
          const tot = sum.hadir + sum.sakit + sum.izin + sum.alpa;
          const pct = tot > 0 ? Math.round((sum.hadir / tot) * 1000) / 10 : 0;
          const codes = SCHOOL_WEEKDAYS.map((d) => {
            const st =
              rec?.weeklyLog?.[d.date]?.status ??
              (d.date === ACTIVE_SCHOOL_DAY_ISO ? rec?.status : undefined);
            if (st === 'Hadir') return 'H';
            if (st === 'Sakit') return 'S';
            if (st === 'Izin') return 'I';
            if (st === 'Alpa') return 'A';
            if (st === 'Libur') return 'L';
            return '-';
          });
          return [
            idx + 1,
            s.name,
            s.classGroup,
            ...codes,
            sum.hadir,
            sum.sakit,
            sum.izin,
            sum.alpa,
            `${pct}%`,
          ];
        }),
        summaryLabel: 'TOTAL SANTRI DI REKAP ABSENSI SENIN – JUMAT',
        summaryValue: `${filteredStudents.length} Santri`,
        filename: `Rekap_Absensi_${unitFileSlug}_${classFilter.replace(/\s+/g, '_')}_${periodeFilter.replace(/\s+/g, '_')}.pdf`,
      });
    } else if (reportType === 'pembayaran') {
      const grandTotal = paymentPreviewRows.reduce((s, r) => s + r.total, 0);
      filename = downloadTableReportPdf({
        title: `Rekap Pembayaran ${unitFilter === 'TPA' ? 'Syahriah & Pos TPA' : 'SPP, Kegiatan & Ekskul'} (${unitTag})`,
        subtitle: `Lingkup: ${unitTag} | Bulan: ${monthFilter} | Status: ${statusFilter}`,
        columns: [
          { header: 'No', width: 22 },
          { header: 'Nama Santri', width: 108 },
          { header: 'Kls', width: 36 },
          { header: unitFilter === 'TPA' ? 'Syahriah' : 'SPP/Syah.', width: 58, align: 'right' },
          { header: 'Tab.Wjb', width: 58, align: 'right' },
          { header: 'Keg.', width: 56, align: 'right' },
          { header: 'Ekskul', width: 56, align: 'right' },
          { header: 'Total', width: 66, align: 'right' },
          { header: 'Status', width: 63 },
        ],
        rows: paymentPreviewRows.map((r, idx) => [
          idx + 1,
          r.name,
          r.classGroup,
          formatRupiah(r.spp),
          formatRupiah(r.tw),
          formatRupiah(r.keg),
          formatRupiah(r.eks),
          formatRupiah(r.total),
          r.statusLabel,
        ]),
        summaryLabel: `TOTAL TAGIHAN (${paymentPreviewRows.length} DATA)`,
        summaryValue: formatRupiah(grandTotal),
        filename: `Rekap_Pembayaran_${unitFileSlug}_Cendekia_Nusantara_${monthFilter.replace(/\s+/g, '_')}.pdf`,
      });
    } else if (reportType === 'tabungan') {
      if (savingsSheetPreview === 1) {
        const totalAll = students.reduce(
          (s, st) => s + st.mandatorySavingsBalance + st.dailySavingsBalance,
          0
        );
        filename = downloadTableReportPdf({
          title: 'Rekap Saldo Akhir Tabungan Santri',
          subtitle: 'Pemisahan Tabungan Wajib (Akhir Tahun) & Tabungan Harian (Sukarela)',
          columns: [
            { header: 'No', width: 24 },
            { header: 'NIS', width: 65 },
            { header: 'Nama Santri', width: 155 },
            { header: 'Kelas', width: 48 },
            { header: 'Tab. Wajib', width: 77, align: 'right' },
            { header: 'Tab. Harian', width: 77, align: 'right' },
            { header: 'Total Saldo', width: 77, align: 'right' },
          ],
          rows: students.map((s, idx) => [
            idx + 1,
            s.nis,
            s.name,
            s.classGroup,
            formatRupiah(s.mandatorySavingsBalance),
            formatRupiah(s.dailySavingsBalance),
            formatRupiah(s.mandatorySavingsBalance + s.dailySavingsBalance),
          ]),
          summaryLabel: 'TOTAL DANA TITIPAN TABUNGAN SANTRI',
          summaryValue: formatRupiah(totalAll),
          filename: 'Rekap_Saldo_Tabungan_Santri_RA_Cendekia_Nusantara.pdf',
        });
      } else {
        const totalMutasi = savingsTx.reduce((s, t) => s + t.amount, 0);
        filename = downloadTableReportPdf({
          title: 'Log Mutasi Transaksi Tabungan Santri',
          subtitle: 'Riwayat Setoran Tabungan Wajib & Tabungan Harian Seluruh Santri',
          columns: [
            { header: 'No', width: 22 },
            { header: 'Tanggal', width: 76 },
            { header: 'Santri', width: 115 },
            { header: 'Jenis Tabungan', width: 82 },
            { header: 'Nominal', width: 68, align: 'right' },
            { header: 'Saldo Akhir', width: 68, align: 'right' },
            { header: 'Status', width: 92 },
          ],
          rows: savingsTx.map((tx, idx) => {
            const stu = students.find((s) => s.id === tx.studentId);
            return [
              idx + 1,
              `${formatDateDMY(tx.date)} ${tx.time}`,
              `${stu?.name ?? '-'} (${stu?.classGroup ?? '-'})`,
              tx.savingsType,
              `+${formatRupiah(tx.amount)}`,
              formatRupiah(tx.balanceAfter),
              tx.validationStatus,
            ];
          }),
          summaryLabel: `TOTAL NILAI MUTASI (${savingsTx.length} TRANSAKSI)`,
          summaryValue: formatRupiah(totalMutasi),
          filename: 'Log_Mutasi_Tabungan_RA_Cendekia_Nusantara.pdf',
        });
      }
    } else if (reportType === 'kas') {
      const endingBalance =
        cashbookPreviewRows.length > 0
          ? cashbookPreviewRows[cashbookPreviewRows.length - 1].running
          : 0;
      filename = downloadTableReportPdf({
        title: `Buku Kas Umum (${unitTag})`,
        subtitle: `Lingkup: ${unitTag} | Kategori Pos: ${cashCategoryFilter} | Tahun Ajaran ${SCHOOL_INFO.academicYear}`,
        columns: [
          { header: 'No', width: 22 },
          { header: 'Tanggal', width: 62 },
          { header: 'Kategori', width: 76 },
          { header: 'Uraian Transaksi', width: 162 },
          { header: 'Masuk', width: 66, align: 'right' },
          { header: 'Keluar', width: 66, align: 'right' },
          { header: 'Saldo', width: 69, align: 'right' },
        ],
        rows: cashbookPreviewRows.map((row, idx) => [
          idx + 1,
          formatDateDMY(row.date),
          row.category,
          row.description,
          row.masuk > 0 ? formatRupiah(row.masuk) : '-',
          row.keluar > 0 ? formatRupiah(row.keluar) : '-',
          formatRupiah(row.running),
        ]),
        summaryLabel: `SALDO AKHIR BUKU KAS (${cashCategoryFilter})`,
        summaryValue: formatRupiah(endingBalance),
        filename: `Buku_Kas_Umum_${unitFileSlug}_Cendekia_Nusantara_${cashCategoryFilter.replace(/\s+/g, '_')}.pdf`,
      });
    }

    if (filename) {
      pushToast('File PDF (.pdf) Diunduh', filename, 'sky');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">
          Pusat Unduh &amp; Rekap Laporan (Excel &amp; PDF)
        </h2>
        <p className="text-sm text-slate-500 mt-0.5">
          Ekspor file Excel asli (.xlsx) maupun dokumen PDF resmi lengkap dengan kop surat {SCHOOL_INFO.name} — {SCHOOL_INFO.foundation} dan pratinjau tabel sebelum unduh.
        </p>
      </div>

      {/* Report Type Tabs */}
      <div className="flex flex-wrap gap-2">
        {reportTabs.map((t) => {
          const Icon = t.icon;
          const active = reportType === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setReportType(t.id)}
              className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 border transition-colors whitespace-nowrap ${
                active
                  ? `${unitTheme.activeTabBtn} border-transparent`
                  : 'bg-white border-[#E6E1D6] text-[#4E5A53] hover:bg-[#F9F7F2] hover:text-[#1A2E23]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Filter & Export Action Bar */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {(reportType === 'master' || reportType === 'absensi') && (
            <div className="flex items-center gap-2">
              <label className="text-xs font-medium text-slate-600">Kelompok:</label>
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value as ClassGroup | 'Semua')}
                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium bg-white"
              >
                <option value="Semua">Semua Kelompok ({unitTag})</option>
                {unitFilter !== 'TPA' &&
                  RA_CLASS_GROUPS.map((cg) => (
                    <option key={cg} value={cg}>
                      {formatClassGroupLabel(cg)}
                    </option>
                  ))}
                {unitFilter !== 'RA' &&
                  TPA_HALAQAH_GROUPS.map((cg) => (
                    <option key={cg} value={cg}>
                      {cg} (TPA)
                    </option>
                  ))}
              </select>
            </div>
          )}

          {reportType === 'absensi' && (
            <div className="flex items-center gap-2">
              <label className="text-xs font-medium text-slate-600">Periode:</label>
              <select
                value={periodeFilter}
                onChange={(e) =>
                  setPeriodeFilter(e.target.value as typeof periodeFilter)
                }
                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium bg-white"
              >
                <option value="Harian">Harian (Hari Ini)</option>
                <option value="Bulanan (Nov 2026)">Bulanan (Nov 2026)</option>
                <option value="Semester Ganjil">Semester Ganjil</option>
              </select>
            </div>
          )}

          {reportType === 'pembayaran' && (
            <>
              <div className="flex items-center gap-2">
                <label className="text-xs font-medium text-slate-600">Bulan:</label>
                <select
                  value={monthFilter}
                  onChange={(e) => setMonthFilter(e.target.value)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium bg-white"
                >
                  <option value="Semua">Semua Bulan</option>
                  <option value="November 2026">November 2026</option>
                  <option value="Oktober 2026">Oktober 2026</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <label className="text-xs font-medium text-slate-600">Status:</label>
                <select
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(e.target.value as typeof statusFilter)
                  }
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium bg-white"
                >
                  <option value="Semua">Semua Status</option>
                  <option value="Lunas">Lunas</option>
                  <option value="Belum Lunas">Belum Lunas / Pending</option>
                </select>
              </div>
            </>
          )}

          {reportType === 'tabungan' && (
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
              <button
                onClick={() => setSavingsSheetPreview(1)}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold ${
                  savingsSheetPreview === 1
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                Sheet 1: Saldo Akhir per Santri
              </button>
              <button
                onClick={() => setSavingsSheetPreview(2)}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold ${
                  savingsSheetPreview === 2
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                Sheet 2: Log Mutasi Tabungan
              </button>
            </div>
          )}

          {reportType === 'kas' && (
            <div className="flex items-center gap-2">
              <label className="text-xs font-medium text-slate-600">Kategori Pos:</label>
              <select
                value={cashCategoryFilter}
                onChange={(e) => setCashCategoryFilter(e.target.value)}
                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium bg-white"
              >
                <option value="Semua">Semua Kategori</option>
                {unitFilter !== 'TPA' && <option value="SPP">SPP (Unit RA)</option>}
                {unitFilter !== 'RA' && (
                  <option value="Syahriah TPA">Syahriah TPA (Unit TPA)</option>
                )}
                <option value="Tabungan Wajib">Tabungan Wajib</option>
                <option value="Tabungan Harian">Tabungan Harian</option>
                <option value="Uang Kegiatan">Uang Kegiatan</option>
                {unitFilter !== 'TPA' && (
                  <option value="Uang Ekskul">Uang Ekskul</option>
                )}
                <option value="Operasional">Operasional</option>
                <option value="ATK">ATK</option>
                <option value="Konsumsi">Konsumsi</option>
              </select>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDownload}
            className={`min-h-[44px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap shadow-sm transition-colors ${excelButtonCls}`}
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Unduh Excel (.xlsx)</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadPdf}
            className={`min-h-[44px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap ${MJ_CTA_BUTTON}`}
          >
            <FileDown className="w-4 h-4" />
            <span>Unduh PDF (.pdf)</span>
          </button>
        </div>
      </div>

      {/* Preview Table with Official Kop */}
      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="bg-sky-50/70 border-b border-slate-200 px-5 py-4 text-center space-y-0.5">
          <div className="text-xs font-bold text-sky-800 tracking-wide">
            {SCHOOL_INFO.foundation.toUpperCase()}
          </div>
          <div className="text-sm font-bold text-slate-900">
            {SCHOOL_INFO.name.toUpperCase()} · NSM {SCHOOL_INFO.nsm}
          </div>
          <div className="text-[11px] text-slate-500">{SCHOOL_INFO.address}</div>
        </div>

        <div className="overflow-x-auto">
          {reportType === 'master' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-3 px-4 font-semibold">NIS</th>
                  <th className="py-3 px-4 font-semibold">Nama Santri</th>
                  <th className="py-3 px-4 font-semibold">L/P</th>
                  <th className="py-3 px-4 font-semibold">Kelompok</th>
                  <th className="py-3 px-4 font-semibold">Orang Tua / Wali</th>
                  <th className="py-3 px-4 font-semibold">No. HP</th>
                  <th className="py-3 px-4 font-semibold">Ekskul</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono-num text-slate-600">{s.nis}</td>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">{s.name}</td>
                    <td className="py-2.5 px-4 text-slate-600">{s.gender}</td>
                    <td className="py-2.5 px-4 text-sky-700 font-medium">{formatClassGroupLabel(s.classGroup)}</td>
                    <td className="py-2.5 px-4 text-slate-700">{s.parentName}</td>
                    <td className="py-2.5 px-4 font-mono-num text-slate-600">{s.parentPhone}</td>
                    <td className="py-2.5 px-4 text-slate-600">
                      {s.ekskulEnrolled.join(', ') || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {reportType === 'absensi' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-3 px-4 font-semibold">Nama Santri</th>
                  <th className="py-3 px-3 font-semibold">Kelompok</th>
                  {SCHOOL_WEEKDAYS.map((d) => (
                    <th
                      key={d.date}
                      className="py-3 px-2 font-semibold text-center whitespace-nowrap"
                      title={d.label}
                    >
                      {d.shortDay}
                    </th>
                  ))}
                  <th className="py-3 px-3 font-semibold text-right">Hadir</th>
                  <th className="py-3 px-3 font-semibold text-right">Sakit</th>
                  <th className="py-3 px-3 font-semibold text-right">Izin</th>
                  <th className="py-3 px-3 font-semibold text-right">Alpa</th>
                  <th className="py-3 px-4 font-semibold text-right">% Hadir</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.map((s) => {
                  const rec = attendance.find((a) => a.studentId === s.id);
                  const sum = rec?.monthlySummary ?? { hadir: 0, sakit: 0, izin: 0, alpa: 0 };
                  const tot = sum.hadir + sum.sakit + sum.izin + sum.alpa;
                  const pct = tot > 0 ? Math.round((sum.hadir / tot) * 1000) / 10 : 0;
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-semibold text-slate-900">{s.name}</td>
                      <td className="py-2.5 px-3 text-sky-700 font-medium">{formatClassGroupLabel(s.classGroup)}</td>
                      {SCHOOL_WEEKDAYS.map((d) => {
                        const st =
                          rec?.weeklyLog?.[d.date]?.status ??
                          (d.date === ACTIVE_SCHOOL_DAY_ISO ? rec?.status : 'Belum Absen');
                        let code = '—';
                        let badgeCls = 'text-slate-400 bg-slate-50';
                        if (st === 'Hadir') {
                          code = 'H';
                          badgeCls = 'bg-teal-50 text-teal-700';
                        } else if (st === 'Sakit') {
                          code = 'S';
                          badgeCls = 'bg-amber-50 text-amber-700';
                        } else if (st === 'Izin') {
                          code = 'I';
                          badgeCls = 'bg-sky-50 text-sky-700';
                        } else if (st === 'Alpa') {
                          code = 'A';
                          badgeCls = 'bg-rose-50 text-rose-700';
                        } else if (st === 'Libur') {
                          code = 'L';
                          badgeCls = 'bg-slate-200 text-slate-700';
                        }
                        return (
                          <td key={d.date} className="py-2.5 px-2 text-center">
                            <span
                              title={`${d.label}: ${st}`}
                              className={`inline-flex items-center justify-center w-6 h-6 rounded-md text-[11px] font-bold ${badgeCls}`}
                            >
                              {code}
                            </span>
                          </td>
                        );
                      })}
                      <td className="py-2.5 px-3 text-right font-mono-num text-teal-700 font-semibold">
                        {sum.hadir}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num">{sum.sakit}</td>
                      <td className="py-2.5 px-3 text-right font-mono-num">{sum.izin}</td>
                      <td className="py-2.5 px-3 text-right font-mono-num">{sum.alpa}</td>
                      <td className="py-2.5 px-4 text-right font-mono-num font-bold text-sky-700">
                        {pct}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {reportType === 'pembayaran' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-3 px-3 font-semibold">Santri</th>
                  <th className="py-3 px-3 font-semibold">Kelas</th>
                  <th className="py-3 px-3 font-semibold">Bulan</th>
                  <th className="py-3 px-3 font-semibold text-right">
                    {unitFilter === 'TPA' ? 'Syahriah TPA' : 'Tagihan SPP / Syahriah'}
                  </th>
                  <th className="py-3 px-3 font-semibold text-right">Tab. Wajib</th>
                  <th className="py-3 px-3 font-semibold text-right">Uang Kegiatan</th>
                  <th className="py-3 px-3 font-semibold text-right">Uang Ekskul</th>
                  <th className="py-3 px-3 font-semibold text-right">Total Tagihan</th>
                  <th className="py-3 px-3 font-semibold">Status</th>
                  <th className="py-3 px-3 font-semibold">Metode &amp; Kuitansi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paymentPreviewRows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-semibold text-slate-900">{r.name}</td>
                    <td className="py-2.5 px-3 text-slate-600">{formatClassGroupLabel(r.classGroup)}</td>
                    <td className="py-2.5 px-3 text-slate-600">{r.month}</td>
                    <td className="py-2.5 px-3 text-right font-mono-num">{formatRupiah(r.spp)}</td>
                    <td className="py-2.5 px-3 text-right font-mono-num">{formatRupiah(r.tw)}</td>
                    <td className="py-2.5 px-3 text-right font-mono-num">{formatRupiah(r.keg)}</td>
                    <td className="py-2.5 px-3 text-right font-mono-num">{formatRupiah(r.eks)}</td>
                    <td className="py-2.5 px-3 text-right font-mono-num font-bold text-slate-900">
                      {formatRupiah(r.total)}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`font-semibold ${
                          r.statusLabel === 'Lunas'
                            ? 'text-teal-700'
                            : r.statusLabel === 'Menunggu Verifikasi Bendahara' ||
                              r.statusLabel === 'Bayar Tunai di Kantor'
                            ? 'text-sky-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {r.statusLabel}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">
                      <div>{r.methodStr}</div>
                      <div className="font-mono-num text-[11px] text-slate-400">
                        {r.receiptStr}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {reportType === 'tabungan' && savingsSheetPreview === 1 && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-3 px-4 font-semibold">NIS</th>
                  <th className="py-3 px-4 font-semibold">Nama Santri</th>
                  <th className="py-3 px-4 font-semibold">Kelompok</th>
                  <th className="py-3 px-4 font-semibold text-right">Saldo Tabungan Wajib</th>
                  <th className="py-3 px-4 font-semibold text-right">Saldo Tabungan Harian</th>
                  <th className="py-3 px-4 font-semibold text-right">Total Saldo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono-num text-slate-600">{s.nis}</td>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">{s.name}</td>
                    <td className="py-2.5 px-4 text-sky-700 font-medium">{formatClassGroupLabel(s.classGroup)}</td>
                    <td className="py-2.5 px-4 text-right font-mono-num">
                      {formatRupiah(s.mandatorySavingsBalance)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-num">
                      {formatRupiah(s.dailySavingsBalance)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-num font-bold text-teal-700">
                      {formatRupiah(s.mandatorySavingsBalance + s.dailySavingsBalance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {reportType === 'tabungan' && savingsSheetPreview === 2 && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-3 px-4 font-semibold">Tanggal &amp; Jam</th>
                  <th className="py-3 px-4 font-semibold">Santri</th>
                  <th className="py-3 px-4 font-semibold">Jenis Tabungan</th>
                  <th className="py-3 px-4 font-semibold text-right">Nominal</th>
                  <th className="py-3 px-4 font-semibold text-right">Saldo Akhir</th>
                  <th className="py-3 px-4 font-semibold">Keterangan &amp; Pencatat</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {savingsTx.map((tx) => {
                  const stu = students.find((s) => s.id === tx.studentId);
                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-mono-num text-slate-600">
                        {formatDateID(tx.date)} {tx.time}
                      </td>
                      <td className="py-2.5 px-4 font-semibold text-slate-900">
                        {stu?.name} ({formatClassGroupLabel(stu?.classGroup)})
                      </td>
                      <td className="py-2.5 px-4 text-sky-700 font-medium">
                        {tx.savingsType}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono-num text-teal-700 font-semibold">
                        +{formatRupiah(tx.amount)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono-num">
                        {formatRupiah(tx.balanceAfter)}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600">
                        {tx.note} · {tx.recordedBy}
                      </td>
                      <td className="py-2.5 px-4 font-medium">
                        <span
                          className={
                            tx.validationStatus === 'Tervalidasi'
                              ? 'text-teal-700'
                              : 'text-amber-700'
                          }
                        >
                          {tx.validationStatus}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {reportType === 'kas' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-3 px-4 font-semibold">Tanggal</th>
                  <th className="py-3 px-4 font-semibold">Kategori Pos</th>
                  <th className="py-3 px-4 font-semibold">Uraian Transaksi</th>
                  <th className="py-3 px-4 font-semibold text-right">Uang Masuk</th>
                  <th className="py-3 px-4 font-semibold text-right">Uang Keluar</th>
                  <th className="py-3 px-4 font-semibold text-right">Saldo Berjalan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cashbookPreviewRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono-num text-slate-600">
                      {formatDateDMY(row.date)}
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-sky-700">
                      {row.category}
                    </td>
                    <td className="py-2.5 px-4 text-slate-800">{row.description}</td>
                    <td className="py-2.5 px-4 text-right font-mono-num text-teal-700 font-semibold">
                      {row.masuk > 0 ? formatRupiah(row.masuk) : '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-num text-rose-600 font-semibold">
                      {row.keluar > 0 ? formatRupiah(row.keluar) : '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-num font-bold text-slate-900">
                      {formatRupiah(row.running)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
