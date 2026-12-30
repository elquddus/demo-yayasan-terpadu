import React, { useMemo, useRef, useState } from 'react';
import {
  FileDown,
  FileSpreadsheet,
  Pencil,
  Plus,
  Receipt,
  Trash2,
} from 'lucide-react';
import { SCHOOL_INFO } from '../../data/initialData';
import {
  BillCategory,
  BillItem,
  CashbookEntry,
  Student,
} from '../../types/school';
import { exportCashbookExcel } from '../../utils/excelExport';
import { formatDateDMY, formatRupiah } from '../../utils/formatters';
import { downloadTableReportPdf } from '../../utils/reportPdf';
import { matchesUnitFilter, resolveRecordUnit } from '../../utils/unitConfig';
import { AdaptiveUnitKey } from '../../utils/unitTheme';
import {
  getDefaultPaymentMonthLabel,
  StudentPaymentStatusFilter,
  StudentPaymentStatusPanel,
} from './StudentPaymentStatusPanel';
import {
  TransferArchiveStatusFilter,
  TransferProofArchiveBatch,
  TransferProofArchivePanel,
  TransferProofPreviewPayload,
} from './TransferProofArchivePanel';

interface BendaharaCategoryPanelProps {
  category: Exclude<BillCategory, 'Tabungan Wajib'>;
  subtitle: string;
  students: Student[];
  bills: BillItem[];
  cashbook: CashbookEntry[];
  onQuickCreateBill: (studentId: string, category: BillCategory, month: string) => void;
  onCreateCategoryBill: (category: BillCategory) => void;
  onMarkPaidCash: (billIds: string[]) => void;
  onVerifyBill: (billId: string) => void;
  onDeleteBill?: (bill: BillItem, studentName: string) => void;
  onPreviewProof: (payload: TransferProofPreviewPayload) => void;
  onDownloadProofJpg: (batch: TransferProofArchiveBatch) => void;
  onViewBillsReceipt?: (paidBills: BillItem[]) => void;
  onDownloadBillsReceiptPdf?: (paidBills: BillItem[]) => void;
  onViewBatchReceipt?: (batch: TransferProofArchiveBatch) => void;
  onDownloadBatchReceiptPdf?: (batch: TransferProofArchiveBatch) => void;
  onVerifyBatch: (billIds: string[]) => void;
  onRejectBatch: (target: {
    billIds: string[];
    studentName: string;
    totalAmount: number;
  }) => void;
  onEditCash: (entry: CashbookEntry) => void;
  onDeleteCash: (entry: CashbookEntry) => void;
  onNotifyToast: (title: string, desc: string, tone?: 'sky' | 'teal' | 'amber') => void;
  unitFilter?: AdaptiveUnitKey;
}

export const BendaharaCategoryPanel: React.FC<BendaharaCategoryPanelProps> = ({
  category,
  subtitle,
  students,
  bills,
  cashbook,
  onQuickCreateBill,
  onCreateCategoryBill,
  onMarkPaidCash,
  onVerifyBill,
  onDeleteBill,
  onPreviewProof,
  onDownloadProofJpg,
  onViewBillsReceipt,
  onDownloadBillsReceiptPdf,
  onViewBatchReceipt,
  onDownloadBatchReceiptPdf,
  onVerifyBatch,
  onRejectBatch,
  onEditCash,
  onDeleteCash,
  onNotifyToast,
  unitFilter,
}) => {
  const resolvedUnit: AdaptiveUnitKey =
    category === 'Syahriah TPA'
      ? 'TPA'
      : category === 'SPP' || category === 'Uang Ekskul'
        ? 'RA'
        : unitFilter ?? 'ALL';

  const excelButtonClass =
    resolvedUnit === 'RA'
      ? 'bg-[#EEF3FA] hover:bg-[#DFE9F7] border border-[#C9D8EE] text-[#1B3B6F]'
      : resolvedUnit === 'TPA'
        ? 'bg-[#EAF7F6] hover:bg-[#D5EFED] border border-[#B5E0DC] text-[#0F766E]'
        : 'bg-[#F4EFE0] hover:bg-[#EAE1C9] border border-[#DFD2AE] text-[#0B5E58]';

  const [selectedMonth, setSelectedMonth] = useState<string>(() =>
    getDefaultPaymentMonthLabel()
  );

  const activeStudents = useMemo(
    () =>
      students.filter(
        (s) =>
          !s.archived &&
          s.status === 'Aktif' &&
          (resolvedUnit === 'ALL' || matchesUnitFilter(resolveRecordUnit(s), resolvedUnit))
      ),
    [students, resolvedUnit]
  );

  const activeStudentIdSet = useMemo(
    () => new Set(activeStudents.map((s) => s.id)),
    [activeStudents]
  );

  const categoryBills = useMemo(
    () => bills.filter((b) => b.category === category),
    [bills, category]
  );

  const categoryCashbook = useMemo(
    () => cashbook.filter((c) => c.category === category),
    [cashbook, category]
  );

  const stats = useMemo(() => {
    const kasMasuk = categoryCashbook
      .filter((c) => c.type === 'Masuk')
      .reduce((sum, c) => sum + c.amount, 0);
    const kasKeluar = categoryCashbook
      .filter((c) => c.type === 'Keluar')
      .reduce((sum, c) => sum + c.amount, 0);

    const targetMonth = selectedMonth.trim();
    let paidCount = 0;
    let paidNominal = 0;
    let unpaidCount = 0;
    let unpaidNominal = 0;

    for (const student of activeStudents) {
      const monthBills = categoryBills.filter(
        (b) => b.studentId === student.id && (b.month || '').trim() === targetMonth
      );
      if (monthBills.length === 0) continue;

      const paidBills = monthBills.filter((b) => b.status === 'Lunas');
      const unpaidBills = monthBills.filter((b) => b.status !== 'Lunas');
      paidNominal += paidBills.reduce((s, b) => s + b.amount, 0);
      unpaidNominal += unpaidBills.reduce((s, b) => s + b.amount, 0);

      if (unpaidBills.length === 0) {
        paidCount += 1;
      } else {
        unpaidCount += 1;
      }
    }

    const pendingVerifyCount = categoryBills.filter(
      (b) =>
        activeStudentIdSet.has(b.studentId) &&
        b.status === 'Menunggu Verifikasi Bendahara'
    ).length;

    return {
      kasMasuk,
      kasKeluar,
      kasSaldo: kasMasuk - kasKeluar,
      paidCount,
      paidNominal,
      unpaidCount,
      unpaidNominal,
      pendingVerifyCount,
    };
  }, [activeStudents, activeStudentIdSet, categoryBills, categoryCashbook, selectedMonth]);

  const paymentSectionRef = useRef<HTMLElement | null>(null);
  const transferSectionRef = useRef<HTMLElement | null>(null);
  const cashbookSectionRef = useRef<HTMLElement | null>(null);

  const [activeKpi, setActiveKpi] = useState<'kas' | 'lunas' | 'unpaid' | 'verify' | null>(null);
  const [paymentStatusSignal, setPaymentStatusSignal] = useState<{
    status: StudentPaymentStatusFilter;
    nonce: number;
  } | null>(null);
  const [transferStatusSignal, setTransferStatusSignal] = useState<{
    status: TransferArchiveStatusFilter;
    nonce: number;
  } | null>(null);

  const scrollToSection = (ref: React.RefObject<HTMLElement | null>) => {
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleKpiAction = (kpi: 'kas' | 'lunas' | 'unpaid' | 'verify') => {
    setActiveKpi(kpi);
    const nonce = Date.now();
    if (kpi === 'kas') {
      scrollToSection(cashbookSectionRef);
      return;
    }
    if (kpi === 'lunas') {
      setPaymentStatusSignal({ status: 'Sudah Bayar', nonce });
      scrollToSection(paymentSectionRef);
      return;
    }
    if (kpi === 'unpaid') {
      setPaymentStatusSignal({ status: 'Belum Bayar', nonce });
      scrollToSection(paymentSectionRef);
      return;
    }
    setTransferStatusSignal({
      status: stats.pendingVerifyCount > 0 ? 'Menunggu Verifikasi Bendahara' : 'Semua',
      nonce,
    });
    scrollToSection(transferSectionRef);
  };

  const handleKpiKeyDown = (
    e: React.KeyboardEvent<HTMLDivElement>,
    kpi: 'kas' | 'lunas' | 'unpaid' | 'verify'
  ) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleKpiAction(kpi);
    }
  };

  return (
    <div className="space-y-5">
      {/* Focused Pos Header & KPI Strip */}
      <section className="rounded-2xl bg-white border border-slate-200/80 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-serif-brand text-base sm:text-lg font-bold text-[#1A2E23]">
              {category}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => onCreateCategoryBill(category)}
            className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#D96B27] hover:bg-[#BF5819] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tagihan</span>
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-100">
          <div
            role="button"
            tabIndex={0}
            aria-pressed={activeKpi === 'kas'}
            onClick={() => handleKpiAction('kas')}
            onKeyDown={(e) => handleKpiKeyDown(e, 'kas')}
            className={`p-4 cursor-pointer select-none transition-colors ${
              activeKpi === 'kas' ? 'bg-teal-50/70' : 'hover:bg-slate-50/70'
            }`}
          >
            <div className="text-[11px] font-medium text-slate-500">Saldo</div>
            <div className="font-mono-num text-lg font-bold text-slate-900 mt-0.5 truncate">
              {formatRupiah(stats.kasSaldo)}
            </div>
            <div className="text-[11px] font-mono-num text-slate-400 mt-0.5 truncate">
              Masuk {formatRupiah(stats.kasMasuk)}
            </div>
          </div>

          <div
            role="button"
            tabIndex={0}
            aria-pressed={activeKpi === 'lunas'}
            onClick={() => handleKpiAction('lunas')}
            onKeyDown={(e) => handleKpiKeyDown(e, 'lunas')}
            className={`p-4 cursor-pointer select-none transition-colors ${
              activeKpi === 'lunas' ? 'bg-teal-50/70' : 'hover:bg-slate-50/70'
            }`}
          >
            <div className="text-[11px] font-medium text-slate-500 truncate">
              Lunas · {selectedMonth}
            </div>
            <div className="font-mono-num text-lg font-bold text-teal-700 mt-0.5 whitespace-nowrap">
              {stats.paidCount} Santri
            </div>
            <div className="text-[11px] font-mono-num text-slate-400 mt-0.5 truncate">
              {formatRupiah(stats.paidNominal)}
            </div>
          </div>

          <div
            role="button"
            tabIndex={0}
            aria-pressed={activeKpi === 'unpaid'}
            onClick={() => handleKpiAction('unpaid')}
            onKeyDown={(e) => handleKpiKeyDown(e, 'unpaid')}
            className={`p-4 cursor-pointer select-none transition-colors ${
              activeKpi === 'unpaid' ? 'bg-amber-50/70' : 'hover:bg-slate-50/70'
            }`}
          >
            <div className="text-[11px] font-medium text-slate-500 truncate">
              Belum Lunas · {selectedMonth}
            </div>
            <div className="font-mono-num text-lg font-bold text-amber-700 mt-0.5 whitespace-nowrap">
              {stats.unpaidCount} Santri
            </div>
            <div className="text-[11px] font-mono-num text-slate-400 mt-0.5 truncate">
              {formatRupiah(stats.unpaidNominal)}
            </div>
          </div>

          <div
            role="button"
            tabIndex={0}
            aria-pressed={activeKpi === 'verify'}
            onClick={() => handleKpiAction('verify')}
            onKeyDown={(e) => handleKpiKeyDown(e, 'verify')}
            className={`p-4 cursor-pointer select-none transition-colors ${
              activeKpi === 'verify' ? 'bg-sky-50/70' : 'hover:bg-slate-50/70'
            }`}
          >
            <div className="text-[11px] font-medium text-slate-500">Verifikasi</div>
            <div className="font-mono-num text-lg font-bold text-slate-900 mt-0.5">
              {stats.pendingVerifyCount}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {stats.pendingVerifyCount > 0 ? 'menunggu cek' : 'arsip bukti'}
            </div>
          </div>
        </div>
      </section>

      {/* Status Pembayaran Santri Khusus Pos Ini */}
      <StudentPaymentStatusPanel
        students={students}
        bills={bills}
        lockedCategory={category}
        unitFilter={resolvedUnit}
        onMarkPaidCash={onMarkPaidCash}
        onVerifyBill={onVerifyBill}
        onQuickCreateBill={onQuickCreateBill}
        onDeleteBill={onDeleteBill}
        onViewReceipt={onViewBillsReceipt}
        onDownloadReceiptPdf={onDownloadBillsReceiptPdf}
        sectionRef={paymentSectionRef}
        externalStatusSignal={paymentStatusSignal}
        selectedMonth={selectedMonth}
        onSelectedMonthChange={setSelectedMonth}
      />

      {/* Arsip Bukti Transfer Khusus Pos Ini */}
      <TransferProofArchivePanel
        bills={bills}
        students={students}
        lockedCategory={category}
        onPreviewBatch={onPreviewProof}
        onDownloadJpg={onDownloadProofJpg}
        onViewReceipt={onViewBatchReceipt}
        onDownloadReceiptPdf={onDownloadBatchReceiptPdf}
        onVerifyBatch={onVerifyBatch}
        onRejectBatch={onRejectBatch}
        sectionRef={transferSectionRef}
        externalStatusSignal={transferStatusSignal}
      />

      {/* Buku Kas Khusus Pos Ini */}
      <section
        ref={cashbookSectionRef}
        className={`rounded-2xl bg-white border overflow-hidden scroll-mt-24 transition-colors ${
          activeKpi === 'kas' ? 'border-sky-300 ring-2 ring-sky-500/15' : 'border-slate-200'
        }`}
      >
        <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
              <Receipt className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Mutasi Kas Pos {category} ({categoryCashbook.length})
              </h3>
              <p className="text-xs text-slate-500">
                Riwayat uang masuk &amp; keluar yang tercatat khusus untuk pos {category}.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={categoryCashbook.length === 0}
              onClick={() => {
                exportCashbookExcel(cashbook, category);
                onNotifyToast(
                  `Excel Kas ${category} Diunduh`,
                  `${categoryCashbook.length} transaksi pos ${category}`,
                  'teal'
                );
              }}
              className={`min-h-[34px] px-3 py-1 rounded-xl disabled:bg-[#F3EFE6] disabled:border-[#E6E1D6] disabled:text-[#9AA39D] disabled:cursor-not-allowed text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${excelButtonClass}`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Unduh Excel</span>
            </button>
            <button
              type="button"
              disabled={categoryCashbook.length === 0}
              onClick={() => {
                const sorted = [...categoryCashbook].sort((a, b) =>
                  a.date.localeCompare(b.date)
                );
                let running = 0;
                const rows = sorted.map((c, idx) => {
                  const masuk = c.type === 'Masuk' ? c.amount : 0;
                  const keluar = c.type === 'Keluar' ? c.amount : 0;
                  running += masuk - keluar;
                  return [
                    idx + 1,
                    formatDateDMY(c.date),
                    c.category,
                    c.description,
                    masuk > 0 ? formatRupiah(masuk) : '-',
                    keluar > 0 ? formatRupiah(keluar) : '-',
                    formatRupiah(running),
                  ];
                });
                const filename = downloadTableReportPdf({
                  title: `Buku Kas Pos ${category}`,
                  subtitle: `RA Cendekia Nusantara | Tahun Ajaran ${SCHOOL_INFO.academicYear}`,
                  columns: [
                    { header: 'No', width: 22 },
                    { header: 'Tanggal', width: 62 },
                    { header: 'Kategori', width: 76 },
                    { header: 'Uraian Transaksi', width: 162 },
                    { header: 'Masuk', width: 66, align: 'right' },
                    { header: 'Keluar', width: 66, align: 'right' },
                    { header: 'Saldo', width: 69, align: 'right' },
                  ],
                  rows,
                  summaryLabel: `SALDO POS ${category.toUpperCase()}`,
                  summaryValue: formatRupiah(running),
                  filename: `Buku_Kas_${category.replace(/\s+/g, '_')}.pdf`,
                });
                onNotifyToast('PDF Kas Diunduh', filename, 'sky');
              }}
              className="min-h-[34px] px-3 py-1 rounded-xl bg-[#FDF3EC] hover:bg-[#FAE4D4] border border-[#ECC1A1] text-[#B85316] disabled:bg-[#F3EFE6] disabled:border-[#E6E1D6] disabled:text-[#9AA39D] disabled:cursor-not-allowed text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Unduh PDF</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-3 px-4 font-semibold">Tanggal</th>
                <th className="py-3 px-4 font-semibold">Uraian</th>
                <th className="py-3 px-4 font-semibold">Ref / Pencatat</th>
                <th className="py-3 px-4 font-semibold text-right">Nominal</th>
                <th className="py-3 px-4 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {categoryCashbook.map((entry) => (
                <tr key={entry.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-mono-num text-xs text-slate-600 whitespace-nowrap">
                    {formatDateDMY(entry.date)} · {entry.time}
                  </td>
                  <td className="py-3 px-4 text-slate-800">{entry.description}</td>
                  <td className="py-3 px-4 text-xs text-slate-500">
                    <div className="font-mono-num">{entry.referenceNo}</div>
                    <div>{entry.recordedBy}</div>
                  </td>
                  <td
                    className={`py-3 px-4 text-right font-mono-num font-bold whitespace-nowrap ${
                      entry.type === 'Masuk' ? 'text-teal-600' : 'text-rose-600'
                    }`}
                  >
                    {entry.type === 'Masuk' ? '+' : '-'}
                    {formatRupiah(entry.amount)}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEditCash({ ...entry })}
                        aria-label="Edit transaksi kas"
                        className="p-2 rounded-lg text-slate-500 hover:text-sky-600 hover:bg-sky-50"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCash(entry)}
                        aria-label="Hapus transaksi kas"
                        className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {categoryCashbook.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 px-4 text-center text-xs text-slate-500">
                    Belum ada transaksi kas pada pos {category}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
