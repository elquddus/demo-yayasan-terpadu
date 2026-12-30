import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileDown,
  FileImage,
  Landmark,
  Receipt,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { OFFICIAL_BANK_ACCOUNT } from '../../data/initialData';
import { BillCategory, BillItem, Student } from '../../types/school';
import {
  formatClassGroupLabel,
  formatDateTimeDMY,
  formatRupiah,
  parseTimestampToSortableISO,
} from '../../utils/formatters';
import { isValidReceiptNo } from '../../utils/receiptLookup';

export interface TransferProofArchiveBatch {
  batchKey: string;
  studentId: string;
  student?: Student;
  billIds: string[];
  items: BillItem[];
  categories: BillCategory[];
  totalAmount: number;
  senderName: string;
  submittedAt: string;
  paidAt?: string;
  receiptNo?: string;
  status: 'Menunggu Verifikasi Bendahara' | 'Lunas';
  proofImage: string;
  proofFileName?: string;
  periodMonth: string;
  year: string;
  sortKey: string;
}

export interface TransferProofPreviewPayload {
  studentName: string;
  senderName: string;
  submittedAt: string;
  totalAmount: number;
  image: string;
  items: BillItem[];
  receiptNo?: string;
  paidAt?: string;
  status?: string;
  periodMonth?: string;
}

export type TransferArchiveStatusFilter =
  | 'Semua'
  | 'Lunas'
  | 'Menunggu Verifikasi Bendahara';

interface TransferProofArchivePanelProps {
  bills: BillItem[];
  students: Student[];
  lockedCategory?: BillCategory;
  onPreviewBatch: (payload: TransferProofPreviewPayload) => void;
  onDownloadJpg: (batch: TransferProofArchiveBatch) => void;
  onViewReceipt?: (batch: TransferProofArchiveBatch) => void;
  onDownloadReceiptPdf?: (batch: TransferProofArchiveBatch) => void;
  onVerifyBatch?: (billIds: string[]) => void;
  onRejectBatch?: (target: {
    billIds: string[];
    studentName: string;
    totalAmount: number;
  }) => void;
  sectionRef?: React.RefObject<HTMLElement | null>;
  externalStatusSignal?: {
    status: TransferArchiveStatusFilter;
    nonce: number;
  } | null;
}

const INDONESIAN_MONTH_INDEX: Record<string, number> = {
  januari: 1,
  februari: 2,
  maret: 3,
  april: 4,
  mei: 5,
  juni: 6,
  juli: 7,
  agustus: 8,
  september: 9,
  oktober: 10,
  november: 11,
  desember: 12,
};

function extractYearFromBill(b: BillItem): string {
  const candidates = [b.paidAt, b.submittedAt, b.dueDate];
  for (const c of candidates) {
    if (!c) continue;
    const sortable = parseTimestampToSortableISO(c);
    if (sortable && !sortable.startsWith('0000')) {
      return sortable.slice(0, 4);
    }
  }
  const monthMatch = b.month?.match(/\b(20\d{2})\b/);
  if (monthMatch) return monthMatch[1];
  return String(new Date().getFullYear());
}

function getMonthSortNumber(monthLabel: string): number {
  const lower = monthLabel.toLowerCase();
  const yearMatch = lower.match(/\b(20\d{2})\b/);
  const yearNum = yearMatch ? Number(yearMatch[1]) : new Date().getFullYear();
  let monthNum = 0;
  for (const [name, num] of Object.entries(INDONESIAN_MONTH_INDEX)) {
    if (lower.includes(name)) {
      monthNum = num;
      break;
    }
  }
  return yearNum * 100 + monthNum;
}

function getTimestampSortKey(b: BillItem): string {
  const raw = b.submittedAt || b.paidAt || b.dueDate || '';
  return parseTimestampToSortableISO(raw);
}

export const TransferProofArchivePanel: React.FC<TransferProofArchivePanelProps> = ({
  bills,
  students,
  lockedCategory,
  onPreviewBatch,
  onDownloadJpg,
  onViewReceipt,
  onDownloadReceiptPdf,
  onVerifyBatch,
  onRejectBatch,
  sectionRef,
  externalStatusSignal,
}) => {
  const [yearFilter, setYearFilter] = useState<string>('Semua Tahun');
  const [monthFilter, setMonthFilter] = useState<string>('Semua Bulan');
  const [categoryFilterState, setCategoryFilterState] = useState<'Semua Pos' | BillCategory>(
    lockedCategory ?? 'Semua Pos'
  );
  const categoryFilter = lockedCategory ?? categoryFilterState;
  const [statusFilter, setStatusFilter] = useState<
    'Semua' | 'Menunggu Verifikasi Bendahara' | 'Lunas'
  >('Semua');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const allBatches = useMemo<TransferProofArchiveBatch[]>(() => {
    const withProof = bills.filter((b) => Boolean(b.transferProofImage));
    const grouped = new Map<string, TransferProofArchiveBatch>();

    for (const b of withProof) {
      const validReceiptNo = isValidReceiptNo(b.receiptNo) ? b.receiptNo!.trim() : undefined;
      const key = b.paymentBatchId || validReceiptNo || b.id;
      const stu = students.find((s) => s.id === b.studentId);
      if (!grouped.has(key)) {
        grouped.set(key, {
          batchKey: key,
          studentId: b.studentId,
          student: stu,
          billIds: [],
          items: [],
          categories: [],
          totalAmount: 0,
          senderName: b.transferSenderName || stu?.parentName || '-',
          submittedAt: b.submittedAt || b.paidAt || '-',
          paidAt: b.paidAt,
          receiptNo: validReceiptNo,
          status: b.status === 'Lunas' ? 'Lunas' : 'Menunggu Verifikasi Bendahara',
          proofImage: b.transferProofImage!,
          proofFileName: b.transferProofFileName,
          periodMonth: b.month || 'Periode Lainnya',
          year: extractYearFromBill(b),
          sortKey: getTimestampSortKey(b),
        });
      }
      const batch = grouped.get(key)!;
      batch.billIds.push(b.id);
      batch.items.push(b);
      if (!batch.categories.includes(b.category)) {
        batch.categories.push(b.category);
      }
      batch.totalAmount += b.amount;
      if (b.status !== 'Lunas') {
        batch.status = 'Menunggu Verifikasi Bendahara';
      }
      if (!batch.receiptNo && validReceiptNo) batch.receiptNo = validReceiptNo;
      if (!batch.paidAt && b.paidAt) batch.paidAt = b.paidAt;
      if (!batch.proofImage && b.transferProofImage) batch.proofImage = b.transferProofImage;
    }

    return Array.from(grouped.values()).sort((a, b) =>
      b.sortKey.localeCompare(a.sortKey)
    );
  }, [bills, students]);

  const scopedBatches = useMemo(() => {
    if (!lockedCategory) return allBatches;
    return allBatches.filter((batch) => batch.categories.includes(lockedCategory));
  }, [allBatches, lockedCategory]);

  const yearOptions = useMemo(() => {
    const years = Array.from(new Set(scopedBatches.map((b) => b.year))).sort((a, b) =>
      b.localeCompare(a)
    );
    return ['Semua Tahun', ...years];
  }, [scopedBatches]);

  const monthOptions = useMemo(() => {
    const relevant =
      yearFilter === 'Semua Tahun'
        ? scopedBatches
        : scopedBatches.filter((b) => b.year === yearFilter);
    const months = Array.from(new Set(relevant.map((b) => b.periodMonth))).sort(
      (a, b) => getMonthSortNumber(b) - getMonthSortNumber(a)
    );
    return ['Semua Bulan', ...months];
  }, [scopedBatches, yearFilter]);

  const effectiveMonthFilter = monthOptions.includes(monthFilter)
    ? monthFilter
    : 'Semua Bulan';

  const [showNominalBreakdown, setShowNominalBreakdown] = useState(false);

  useEffect(() => {
    if (externalStatusSignal) {
      setStatusFilter(externalStatusSignal.status);
    }
  }, [externalStatusSignal]);

  const baseFilteredBatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedBatches.filter((batch) => {
      const matchYear = yearFilter === 'Semua Tahun' || batch.year === yearFilter;
      const matchMonth =
        effectiveMonthFilter === 'Semua Bulan' ||
        batch.periodMonth === effectiveMonthFilter;
      const matchCategory =
        categoryFilter === 'Semua Pos' || batch.categories.includes(categoryFilter);
      const matchQuery =
        !q ||
        (batch.student?.name.toLowerCase().includes(q) ?? false) ||
        (batch.student?.classGroup.toLowerCase().includes(q) ?? false) ||
        batch.senderName.toLowerCase().includes(q) ||
        (batch.receiptNo?.toLowerCase().includes(q) ?? false) ||
        batch.batchKey.toLowerCase().includes(q) ||
        batch.items.some((i) => i.title.toLowerCase().includes(q));
      return matchYear && matchMonth && matchCategory && matchQuery;
    });
  }, [
    scopedBatches,
    yearFilter,
    effectiveMonthFilter,
    categoryFilter,
    searchQuery,
  ]);

  const filteredBatches = useMemo(() => {
    return baseFilteredBatches.filter(
      (batch) => statusFilter === 'Semua' || batch.status === statusFilter
    );
  }, [baseFilteredBatches, statusFilter]);

  const groupedByPeriod = useMemo(() => {
    const groups = new Map<
      string,
      { period: string; totalNominal: number; batches: TransferProofArchiveBatch[] }
    >();
    for (const batch of filteredBatches) {
      const key = batch.periodMonth;
      if (!groups.has(key)) {
        groups.set(key, { period: key, totalNominal: 0, batches: [] });
      }
      const g = groups.get(key)!;
      g.batches.push(batch);
      g.totalNominal += batch.totalAmount;
    }
    return Array.from(groups.values()).sort(
      (a, b) => getMonthSortNumber(b.period) - getMonthSortNumber(a.period)
    );
  }, [filteredBatches]);

  const summary = useMemo(() => {
    const totalCount = baseFilteredBatches.length;
    const pendingBatches = baseFilteredBatches.filter(
      (b) => b.status === 'Menunggu Verifikasi Bendahara'
    );
    const verifiedBatches = baseFilteredBatches.filter((b) => b.status === 'Lunas');
    const pendingCount = pendingBatches.length;
    const verifiedCount = verifiedBatches.length;
    const verifiedNominal = verifiedBatches.reduce((sum, b) => sum + b.totalAmount, 0);
    const pendingNominal = pendingBatches.reduce((sum, b) => sum + b.totalAmount, 0);
    const totalNominal = filteredBatches.reduce((sum, b) => sum + b.totalAmount, 0);
    return {
      totalCount,
      pendingCount,
      verifiedCount,
      verifiedNominal,
      pendingNominal,
      totalNominal,
    };
  }, [baseFilteredBatches, filteredBatches]);

  const handleStatusCardClick = (target: TransferArchiveStatusFilter) => {
    if (target === 'Semua') {
      setStatusFilter('Semua');
      return;
    }
    setStatusFilter((prev) => (prev === target ? 'Semua' : target));
  };

  const handleStatusCardKeyDown = (
    e: React.KeyboardEvent<HTMLDivElement>,
    target: TransferArchiveStatusFilter
  ) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleStatusCardClick(target);
    }
  };

  return (
    <section
      ref={sectionRef}
      className="rounded-2xl bg-white border border-slate-200 overflow-hidden scroll-mt-24"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-serif-brand text-base sm:text-lg font-bold text-[#1A2E23]">
            Bukti Transfer{lockedCategory ? ` · ${lockedCategory}` : ''}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {OFFICIAL_BANK_ACCOUNT.bankName} · {OFFICIAL_BANK_ACCOUNT.accountNumber}
          </p>
        </div>
      </div>

      {/* Ringkasan Angka (Interaktif Filter) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-100 border-b border-slate-100">
        <div
          role="button"
          tabIndex={0}
          aria-pressed={statusFilter === 'Semua'}
          onClick={() => handleStatusCardClick('Semua')}
          onKeyDown={(e) => handleStatusCardKeyDown(e, 'Semua')}
          className={`p-4 cursor-pointer select-none transition-colors ${
            statusFilter === 'Semua' ? 'bg-slate-50' : 'hover:bg-slate-50/70'
          }`}
        >
          <div className="text-[11px] font-medium text-slate-500">Semua</div>
          <div className="font-mono-num text-lg font-bold text-slate-900 mt-0.5">
            {summary.totalCount}
          </div>
        </div>

        <div
          role="button"
          tabIndex={0}
          aria-pressed={statusFilter === 'Lunas'}
          onClick={() => handleStatusCardClick('Lunas')}
          onKeyDown={(e) => handleStatusCardKeyDown(e, 'Lunas')}
          className={`p-4 cursor-pointer select-none transition-colors ${
            statusFilter === 'Lunas' ? 'bg-teal-50/70' : 'hover:bg-slate-50/70'
          }`}
        >
          <div className="text-[11px] font-medium text-slate-500">Lunas</div>
          <div className="font-mono-num text-lg font-bold text-teal-700 mt-0.5">
            {summary.verifiedCount}
          </div>
        </div>

        <div
          role="button"
          tabIndex={0}
          aria-pressed={statusFilter === 'Menunggu Verifikasi Bendahara'}
          onClick={() => handleStatusCardClick('Menunggu Verifikasi Bendahara')}
          onKeyDown={(e) =>
            handleStatusCardKeyDown(e, 'Menunggu Verifikasi Bendahara')
          }
          className={`p-4 cursor-pointer select-none transition-colors ${
            statusFilter === 'Menunggu Verifikasi Bendahara'
              ? 'bg-amber-50/70'
              : 'hover:bg-slate-50/70'
          }`}
        >
          <div className="text-[11px] font-medium text-slate-500">Menunggu</div>
          <div className="font-mono-num text-lg font-bold text-amber-700 mt-0.5">
            {summary.pendingCount}
          </div>
        </div>

        <div
          role="button"
          tabIndex={0}
          aria-pressed={showNominalBreakdown}
          onClick={() => setShowNominalBreakdown((prev) => !prev)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setShowNominalBreakdown((prev) => !prev);
            }
          }}
          className={`p-4 cursor-pointer select-none transition-colors ${
            showNominalBreakdown
              ? 'bg-sky-50/70'
              : 'hover:bg-slate-50/70'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <div className="text-[11px] font-medium text-slate-500 truncate">
              Nominal
            </div>
            <span className="text-[10px] font-semibold text-sky-700 shrink-0">
              {showNominalBreakdown ? 'Tutup' : 'Rincian'}
            </span>
          </div>
          <div className="font-mono-num text-lg font-bold text-sky-700 mt-0.5 truncate">
            {formatRupiah(summary.totalNominal)}
          </div>
        </div>
      </div>

      {showNominalBreakdown && (
        <div className="px-5 py-3 bg-sky-50/50 border-b border-sky-100 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="font-bold text-slate-800">Rincian Nominal Arsip:</span>
              <span className="inline-flex items-center gap-1.5 text-teal-700 font-medium">
                <span>Lunas:</span>
                <strong className="font-mono-num">
                  {formatRupiah(summary.verifiedNominal)}
                </strong>
                <span className="text-slate-400">({summary.verifiedCount})</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-amber-800 font-medium">
                <span>Menunggu Verif.:</span>
                <strong className="font-mono-num">
                  {formatRupiah(summary.pendingNominal)}
                </strong>
                <span className="text-slate-400">({summary.pendingCount})</span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowNominalBreakdown(false)}
              aria-label="Tutup rincian nominal"
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-white/80 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {groupedByPeriod.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {groupedByPeriod.map((g) => (
                <button
                  key={g.period}
                  type="button"
                  onClick={() =>
                    setMonthFilter((prev) =>
                      prev === g.period ? 'Semua Bulan' : g.period
                    )
                  }
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
                    effectiveMonthFilter === g.period
                      ? 'bg-sky-600 border-sky-600 text-white'
                      : 'bg-white border-sky-200 text-slate-700 hover:border-sky-400'
                  }`}
                >
                  <span>{g.period}: </span>
                  <span className="font-mono-num">{formatRupiah(g.totalNominal)}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Bar Filter Tahun, Bulan, Pos, Status & Cari */}
      <div className="px-5 py-3.5 border-b border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={yearFilter}
            onChange={(e) => {
              setYearFilter(e.target.value);
              setMonthFilter('Semua Bulan');
            }}
            aria-label="Filter tahun bukti transfer"
            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y === 'Semua Tahun' ? 'Semua Tahun' : `Tahun ${y}`}
              </option>
            ))}
          </select>

          <select
            value={effectiveMonthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            aria-label="Filter bulan bukti transfer"
            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800"
          >
            {monthOptions.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          {!lockedCategory && (
            <select
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilterState(e.target.value as 'Semua Pos' | BillCategory)
              }
              aria-label="Filter pos tagihan bukti transfer"
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-sky-700"
            >
              <option value="Semua Pos">Semua Pos Tagihan</option>
              <option value="SPP">Pos: SPP</option>
              <option value="Uang Kegiatan">Pos: Uang Kegiatan</option>
              <option value="Tabungan Wajib">Pos: Tabungan Wajib</option>
              <option value="Uang Ekskul">Pos: Uang Ekskul</option>
            </select>
          )}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto">
            {(
              [
                { id: 'Semua', label: 'Semua Status' },
                { id: 'Lunas', label: 'Lunas' },
                { id: 'Menunggu Verifikasi Bendahara', label: 'Menunggu Verif.' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  statusFilter === opt.id
                    ? 'bg-white text-sky-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari santri, pengirim, kuitansi..."
              className="w-full sm:w-56 min-h-[38px] pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
        </div>
      </div>

      {/* Isi Arsip Dikelompokkan Per Bulan */}
      <div className="p-5 space-y-6">
        {groupedByPeriod.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center space-y-1.5">
            <p className="text-sm font-semibold text-slate-700">
              Belum ada arsip bukti transfer pada filter ini
            </p>
            <p className="text-xs text-slate-500">
              Coba pilih &ldquo;Semua Tahun&rdquo; atau &ldquo;Semua Bulan&rdquo; untuk menampilkan bukti transfer dari periode sebelumnya.
            </p>
          </div>
        ) : (
          groupedByPeriod.map((group) => (
            <div key={group.period} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-slate-900">{group.period}</span>
                  <span className="text-xs text-slate-500">
                    · {group.batches.length} bukti transfer
                  </span>
                </div>
                <div className="font-mono-num text-xs font-bold text-sky-700">
                  Total Periode: {formatRupiah(group.totalNominal)}
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
                {group.batches.map((batch) => {
                  const studentName = batch.student?.name ?? 'Santri';
                  const previewPayload: TransferProofPreviewPayload = {
                    studentName,
                    senderName: batch.senderName,
                    submittedAt: batch.submittedAt,
                    totalAmount: batch.totalAmount,
                    image: batch.proofImage,
                    items: batch.items,
                    receiptNo: batch.receiptNo,
                    paidAt: batch.paidAt,
                    status: batch.status,
                    periodMonth: batch.periodMonth,
                  };

                  return (
                    <div
                      key={batch.batchKey}
                      className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col sm:flex-row gap-3.5 hover:border-sky-200 transition-colors"
                    >
                      {/* Thumbnail Bukti Transfer */}
                      <button
                        type="button"
                        onClick={() => onPreviewBatch(previewPayload)}
                        className="group relative w-full sm:w-28 h-32 rounded-xl border border-slate-200 bg-slate-50 overflow-hidden shrink-0 flex items-center justify-center"
                        title="Klik untuk memperbesar bukti transfer"
                      >
                        <img
                          src={batch.proofImage}
                          alt={`Bukti transfer ${studentName}`}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                        <span className="absolute inset-x-0 bottom-0 bg-slate-900/75 text-white text-[10px] font-semibold py-1 px-1.5 flex items-center justify-center gap-1">
                          <Eye className="w-3 h-3" />
                          <span>Perbesar</span>
                        </span>
                      </button>

                      {/* Metadata & Actions */}
                      <div className="flex-1 min-w-0 flex flex-col justify-between gap-2.5">
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                {batch.status === 'Lunas' ? (
                                  <span className="inline-flex items-center gap-1 font-semibold text-teal-700">
                                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                    <span>Lunas</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                                    <Clock className="w-3.5 h-3.5 shrink-0" />
                                    <span>Menunggu Verifikasi</span>
                                  </span>
                                )}
                                <span className="text-slate-400">·</span>
                                <span className="text-slate-600 font-medium">
                                  {formatClassGroupLabel(batch.student?.classGroup) || '-'}
                                </span>
                                {batch.receiptNo && (
                                  <>
                                    <span className="text-slate-400">·</span>
                                    <span className="font-mono-num text-slate-600">
                                      {batch.receiptNo}
                                    </span>
                                  </>
                                )}
                              </div>
                              <div className="text-sm font-bold text-slate-900 mt-0.5 truncate">
                                {studentName}
                              </div>
                              <div className="text-xs text-slate-600">
                                Pengirim: <strong className="text-slate-800">{batch.senderName}</strong>
                              </div>
                              <div className="text-[11px] text-slate-500 font-mono-num">
                                Upload: {formatDateTimeDMY(batch.submittedAt)}
                                {batch.paidAt ? ` · Lunas: ${formatDateTimeDMY(batch.paidAt)}` : ''}
                              </div>
                            </div>

                            <div className="text-right shrink-0">
                              <div className="text-[10px] uppercase tracking-wide text-slate-400">
                                Nominal
                              </div>
                              <div className="font-mono-num text-sm sm:text-base font-bold text-sky-700">
                                {formatRupiah(batch.totalAmount)}
                              </div>
                            </div>
                          </div>

                          {/* Itemized Pos Breakdown */}
                          <div className="rounded-lg bg-slate-50 border border-slate-200/80 px-2.5 py-1.5 space-y-0.5">
                            {batch.items.map((item) => (
                              <div
                                key={item.id}
                                className="flex items-center justify-between gap-2 text-[11px] text-slate-700"
                              >
                                <span className="truncate">
                                  <strong className="text-sky-700">{item.category}</strong> ·{' '}
                                  {item.title}
                                </span>
                                <span className="font-mono-num font-semibold shrink-0">
                                  {formatRupiah(item.amount)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Tombol Aksi: Perbesar, Unduh JPG, & Verifikasi (jika masih pending) */}
                        <div className="flex flex-wrap items-center justify-end gap-2 pt-1.5 border-t border-slate-100">
                          <button
                            type="button"
                            onClick={() => onPreviewBatch(previewPayload)}
                            className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5 text-slate-500" />
                            <span>Perbesar</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onDownloadJpg(batch)}
                            className="min-h-[34px] px-3 py-1 rounded-lg bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Unduh JPG</span>
                          </button>

                          {batch.status === 'Lunas' && onViewReceipt && (
                            <button
                              type="button"
                              onClick={() => onViewReceipt(batch)}
                              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                            >
                              <Receipt className="w-3.5 h-3.5" />
                              <span>Kuitansi</span>
                            </button>
                          )}

                          {batch.status === 'Lunas' && onDownloadReceiptPdf && (
                            <button
                              type="button"
                              onClick={() => onDownloadReceiptPdf(batch)}
                              className="min-h-[34px] px-3 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors"
                            >
                              <FileDown className="w-3.5 h-3.5" />
                              <span>Unduh PDF</span>
                            </button>
                          )}

                          {batch.status === 'Menunggu Verifikasi Bendahara' &&
                            onRejectBatch && (
                              <button
                                type="button"
                                onClick={() =>
                                  onRejectBatch({
                                    billIds: batch.billIds,
                                    studentName,
                                    totalAmount: batch.totalAmount,
                                  })
                                }
                                className="min-h-[34px] px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Tolak</span>
                              </button>
                            )}

                          {batch.status === 'Menunggu Verifikasi Bendahara' &&
                            onVerifyBatch && (
                              <button
                                type="button"
                                onClick={() => onVerifyBatch(batch.billIds)}
                                className="min-h-[34px] px-3 py-1 rounded-lg bg-teal-500 hover:bg-teal-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Verifikasi Lunas</span>
                              </button>
                            )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
};
