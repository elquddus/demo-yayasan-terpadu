import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileDown,
  FileSpreadsheet,
  Landmark,
  Loader2,
  MessageCircle,
  Plus,
  Receipt,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { OFFICIAL_BANK_ACCOUNT, SCHOOL_INFO } from '../../data/initialData';
import {
  BillCategory,
  BillItem,
  ClassGroup,
  PaymentMethod,
  Student,
} from '../../types/school';
import { exportStudentPaymentStatusExcel } from '../../utils/excelExport';
import {
  compressTransferProofUnder80KB,
  formatFileSizeKB,
} from '../../utils/imageCompression';
import {
  formatClassGroupLabel,
  formatDateID,
  formatDateTimeDMY,
  formatRupiah,
  getTodayISO,
  parseLocalISO,
} from '../../utils/formatters';
import { downloadTableReportPdf } from '../../utils/reportPdf';
import { DELETED_RECEIPT_SENTINEL, isValidReceiptNo } from '../../utils/receiptLookup';
import { matchesUnitFilter, resolveRecordUnit } from '../../utils/unitConfig';
import { AdaptiveUnitKey, getUnitTheme } from '../../utils/unitTheme';
import {
  buildWaliTemplates,
  isBillUnpaidOrOverdue,
  WhatsAppContactTarget,
} from '../../utils/whatsapp';
import { WhatsAppComposerModal } from '../common/WhatsAppComposerModal';
import { WhatsAppBillReminderButton } from './WhatsAppBillReminderButton';

export type StudentPaymentStatusFilter =
  | 'Semua'
  | 'Sudah Bayar'
  | 'Belum Bayar'
  | 'Belum Ada Tagihan';

interface StudentPaymentStatusPanelProps {
  students: Student[];
  bills: BillItem[];
  onMarkPaidCash: (billIds: string[]) => void;
  onVerifyBill: (billId: string) => void;
  onQuickCreateBill: (studentId: string, category: BillCategory, month: string) => void;
  onDeleteBill?: (bill: BillItem, studentName: string) => void;
  onViewReceipt?: (paidBills: BillItem[]) => void;
  onDownloadReceiptPdf?: (paidBills: BillItem[]) => void;
  lockedCategory?: BillCategory;
  unitFilter?: AdaptiveUnitKey;
  sectionRef?: React.RefObject<HTMLElement | null>;
  externalStatusSignal?: {
    status: StudentPaymentStatusFilter;
    nonce: number;
  } | null;
  selectedMonth?: string;
  onSelectedMonthChange?: (month: string) => void;
}

type PosFilter = 'Semua Pos' | BillCategory;
type StatusFilter = StudentPaymentStatusFilter;

const CATEGORIES: BillCategory[] = [
  'SPP',
  'Syahriah TPA',
  'Tabungan Wajib',
  'Uang Kegiatan',
  'Uang Ekskul',
];

const MONTH_NAMES_ID = [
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
] as const;

const ACADEMIC_YEAR_MONTH_ORDER = [
  { monthIdx: 6, yearOffset: 0 }, // Juli
  { monthIdx: 7, yearOffset: 0 }, // Agustus
  { monthIdx: 8, yearOffset: 0 }, // September
  { monthIdx: 9, yearOffset: 0 }, // Oktober
  { monthIdx: 10, yearOffset: 0 }, // November
  { monthIdx: 11, yearOffset: 0 }, // Desember
  { monthIdx: 0, yearOffset: 1 }, // Januari
  { monthIdx: 1, yearOffset: 1 }, // Februari
  { monthIdx: 2, yearOffset: 1 }, // Maret
  { monthIdx: 3, yearOffset: 1 }, // April
  { monthIdx: 4, yearOffset: 1 }, // Mei
  { monthIdx: 5, yearOffset: 1 }, // Juni
] as const;

function buildAcademicYearMonths(startYear: number): string[] {
  return ACADEMIC_YEAR_MONTH_ORDER.map(
    ({ monthIdx, yearOffset }) => `${MONTH_NAMES_ID[monthIdx]} ${startYear + yearOffset}`
  );
}

function getAcademicYearMonthGroups(): { label: string; months: string[] }[] {
  const base = parseLocalISO(getTodayISO()) ?? new Date();
  const todayYear = base.getFullYear();
  const todayMonth = base.getMonth();
  const todayAyStart = todayMonth >= 6 ? todayYear : todayYear - 1;

  const startYears = new Set<number>([todayAyStart]);

  // Also include the school's configured academic year (e.g. "2026 / 2027")
  const ayMatch = SCHOOL_INFO.academicYear.match(/(\d{4})/);
  if (ayMatch) {
    const configuredStart = Number(ayMatch[1]);
    if (Number.isFinite(configuredStart) && configuredStart >= 2020 && configuredStart <= 2100) {
      startYears.add(configuredStart);
    }
  }

  // Ensure upcoming academic year is also selectable when approaching May/June
  if (todayMonth >= 4 && todayMonth <= 5) {
    startYears.add(todayAyStart + 1);
  }

  return Array.from(startYears)
    .sort((a, b) => a - b)
    .map((startYear) => ({
      label: `Tahun Ajaran ${startYear} / ${startYear + 1}`,
      months: buildAcademicYearMonths(startYear),
    }));
}

export function getDefaultPaymentMonthLabel(): string {
  const base = parseLocalISO(getTodayISO()) ?? new Date();
  return `${MONTH_NAMES_ID[base.getMonth()]} ${base.getFullYear()}`;
}

export const StudentPaymentStatusPanel: React.FC<StudentPaymentStatusPanelProps> = ({
  students,
  bills,
  onMarkPaidCash,
  onVerifyBill,
  onQuickCreateBill,
  onDeleteBill,
  onViewReceipt,
  onDownloadReceiptPdf,
  lockedCategory,
  unitFilter,
  sectionRef,
  externalStatusSignal,
  selectedMonth: controlledSelectedMonth,
  onSelectedMonthChange,
}) => {
  const { pushToast, currentSession, payBills } = useSchool();
  const resolvedUnit: AdaptiveUnitKey =
    lockedCategory === 'Syahriah TPA'
      ? 'TPA'
      : lockedCategory === 'SPP' ||
          lockedCategory === 'Tabungan Wajib' ||
          lockedCategory === 'Uang Ekskul'
        ? 'RA'
        : unitFilter ?? 'ALL';
  const unitTheme = getUnitTheme(resolvedUnit);
  const excelButtonClass =
    resolvedUnit === 'RA'
      ? 'bg-[#EEF3FA] hover:bg-[#DFE9F7] border border-[#C9D8EE] text-[#1B3B6F]'
      : resolvedUnit === 'TPA'
        ? 'bg-[#EAF7F6] hover:bg-[#D5EFED] border border-[#B5E0DC] text-[#0F766E]'
        : 'bg-[#F4EFE0] hover:bg-[#EAE1C9] border border-[#DFD2AE] text-[#0B5E58]';
  const academicYearGroups = useMemo(() => getAcademicYearMonthGroups(), []);
  const currentMonthLabel = useMemo(() => getDefaultPaymentMonthLabel(), []);

  const monthOptionGroups = useMemo(() => {
    const known = new Set<string>();
    for (const grp of academicYearGroups) {
      for (const m of grp.months) known.add(m);
    }
    const extraMonths: string[] = [];
    for (const b of bills) {
      const m = (b.month || '').trim();
      if (m && !known.has(m)) {
        known.add(m);
        extraMonths.push(m);
      }
    }
    if (extraMonths.length === 0) return academicYearGroups;
    return [
      ...academicYearGroups,
      { label: 'Periode Lainnya', months: extraMonths },
    ];
  }, [academicYearGroups, bills]);

  const [selectedMonthState, setSelectedMonthState] = useState<string>(currentMonthLabel);
  const selectedMonth = controlledSelectedMonth ?? selectedMonthState;
  const setSelectedMonth = (nextMonth: string) => {
    setSelectedMonthState(nextMonth);
    onSelectedMonthChange?.(nextMonth);
  };
  const [selectedPosState, setSelectedPosState] = useState<PosFilter>(lockedCategory ?? 'Semua Pos');
  const selectedPos: PosFilter = lockedCategory ?? selectedPosState;
  const setSelectedPos = setSelectedPosState;
  const [classFilter, setClassFilter] = useState<ClassGroup | 'Semua'>('Semua');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('Semua');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [waStudentId, setWaStudentId] = useState<string | null>(null);
  const [deletePickerTarget, setDeletePickerTarget] = useState<{
    studentName: string;
    bills: BillItem[];
  } | null>(null);
  const [settleTarget, setSettleTarget] = useState<{
    student: Student;
    bills: BillItem[];
  } | null>(null);
  const [settleMethod, setSettleMethod] = useState<PaymentMethod>('Bayar Cash / Tunai di Kantor');
  const [settleSenderName, setSettleSenderName] = useState<string>('');
  const [settleProofDataUrl, setSettleProofDataUrl] = useState<string>('');
  const [settleProofFileName, setSettleProofFileName] = useState<string>('');
  const [settleProofSizeLabel, setSettleProofSizeLabel] = useState<string>('');
  const [settleCompressing, setSettleCompressing] = useState<boolean>(false);
  const [settleProofError, setSettleProofError] = useState<string>('');
  const [settleNote, setSettleNote] = useState<string>('');
  const settleFileInputRef = useRef<HTMLInputElement | null>(null);

  const openSettleModal = (student: Student, targetBills: BillItem[]) => {
    if (targetBills.length === 0) return;
    setSettleTarget({ student, bills: targetBills });
    setSettleMethod('Bayar Cash / Tunai di Kantor');
    setSettleSenderName(student.parentName || '');
    setSettleProofDataUrl('');
    setSettleProofFileName('');
    setSettleProofSizeLabel('');
    setSettleProofError('');
    setSettleNote('');
    setSettleCompressing(false);
    if (settleFileInputRef.current) {
      settleFileInputRef.current.value = '';
    }
  };

  const closeSettleModal = () => {
    setSettleTarget(null);
    setSettleProofDataUrl('');
    setSettleProofFileName('');
    setSettleProofSizeLabel('');
    setSettleProofError('');
    setSettleNote('');
    setSettleCompressing(false);
  };

  const handleSettleProofFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setSettleProofError('File harus berupa gambar (JPG, PNG, atau WebP).');
      return;
    }
    setSettleProofError('');
    setSettleCompressing(true);
    try {
      const compressed = await compressTransferProofUnder80KB(file);
      setSettleProofDataUrl(compressed.dataUrl);
      setSettleProofFileName(file.name);
      setSettleProofSizeLabel(formatFileSizeKB(compressed.sizeBytes));
    } catch {
      setSettleProofError('Gagal memproses foto bukti transfer. Coba unggah ulang gambar lain.');
    } finally {
      setSettleCompressing(false);
    }
  };

  const handleConfirmSettle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleTarget) return;
    const billIds = settleTarget.bills.map((b) => b.id);
    const trimmedNote = settleNote.trim();
    if (settleMethod === 'Transfer Bank Mandiri') {
      if (!settleProofDataUrl) {
        setSettleProofError('Bukti transfer wajib diunggah sebelum melunasi dengan metode Transfer.');
        return;
      }
      if (!settleSenderName.trim()) {
        setSettleProofError('Nama pengirim transfer wajib diisi.');
        return;
      }
      payBills(billIds, 'Transfer Bank Mandiri', {
        proofImage: settleProofDataUrl,
        fileName: settleProofFileName || 'bukti_transfer.jpg',
        senderName: settleSenderName.trim(),
        ...(trimmedNote ? { note: trimmedNote } : {}),
      });
      closeSettleModal();
      return;
    }
    if (trimmedNote) {
      payBills(billIds, 'Bayar Cash / Tunai di Kantor', { note: trimmedNote });
    } else {
      onMarkPaidCash(billIds);
    }
    closeSettleModal();
  };

  const handleTriggerDeleteBills = (targetBills: BillItem[], studentName: string) => {
    if (!onDeleteBill || targetBills.length === 0) return;
    if (targetBills.length === 1) {
      onDeleteBill(targetBills[0], studentName);
      return;
    }
    setDeletePickerTarget({ studentName, bills: targetBills });
  };

  useEffect(() => {
    if (externalStatusSignal) {
      setStatusFilter(externalStatusSignal.status);
    }
  }, [externalStatusSignal]);

  const handleSummaryCardClick = (targetStatus: StatusFilter) => {
    if (targetStatus === 'Semua') {
      setStatusFilter('Semua');
      return;
    }
    setStatusFilter((prev) => (prev === targetStatus ? 'Semua' : targetStatus));
  };

  const handleSummaryCardKeyDown = (
    e: React.KeyboardEvent<HTMLDivElement>,
    targetStatus: StatusFilter
  ) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleSummaryCardClick(targetStatus);
    }
  };

  // Build per-student status rows for the selected month
  const studentRows = useMemo(() => {
    const activeStudents = students.filter(
      (s) =>
        !s.archived &&
        s.status === 'Aktif' &&
        (resolvedUnit === 'ALL' || matchesUnitFilter(resolveRecordUnit(s), resolvedUnit))
    );
    const q = searchQuery.trim().toLowerCase();
    const targetMonth = selectedMonth.trim();

    return activeStudents
      .filter((s) => {
        const matchClass = classFilter === 'Semua' || s.classGroup === classFilter;
        const matchQuery =
          !q ||
          s.name.toLowerCase().includes(q) ||
          s.nis.includes(q) ||
          s.parentName.toLowerCase().includes(q);
        return matchClass && matchQuery;
      })
      .map((student) => {
        const monthBills = bills.filter(
          (b) => b.studentId === student.id && (b.month || '').trim() === targetMonth
        );

        const byCategory: Record<BillCategory, BillItem[]> = {
          SPP: monthBills.filter((b) => b.category === 'SPP'),
          'Syahriah TPA': monthBills.filter((b) => b.category === 'Syahriah TPA'),
          'Tabungan Wajib': monthBills.filter((b) => b.category === 'Tabungan Wajib'),
          'Uang Kegiatan': monthBills.filter((b) => b.category === 'Uang Kegiatan'),
          'Uang Ekskul': monthBills.filter((b) => b.category === 'Uang Ekskul'),
        };

        const relevantBills =
          selectedPos === 'Semua Pos' ? monthBills : byCategory[selectedPos];

        const unpaidBills = relevantBills.filter((b) => b.status === 'Belum Lunas');
        const transferPendingBills = relevantBills.filter(
          (b) => b.status === 'Menunggu Verifikasi Bendahara'
        );
        const cashQueueBills = relevantBills.filter(
          (b) => b.status === 'Bayar Tunai di Kantor (Menunggu Pelunasan)'
        );
        const cashCollectableBills = relevantBills.filter(
          (b) =>
            b.status === 'Belum Lunas' ||
            b.status === 'Bayar Tunai di Kantor (Menunggu Pelunasan)'
        );
        const pendingBills = [...transferPendingBills, ...cashQueueBills];
        const paidBills = relevantBills.filter((b) => b.status === 'Lunas');

        const totalPaid = paidBills.reduce((sum, b) => sum + b.amount, 0);
        const totalUnpaid = unpaidBills.reduce((sum, b) => sum + b.amount, 0);
        const totalPending = pendingBills.reduce((sum, b) => sum + b.amount, 0);

        let overallStatus: Exclude<StatusFilter, 'Semua'> = 'Belum Ada Tagihan';
        if (relevantBills.length > 0) {
          if (unpaidBills.length === 0 && pendingBills.length === 0) {
            overallStatus = 'Sudah Bayar';
          } else {
            overallStatus = 'Belum Bayar';
          }
        }

        const reminderBills = relevantBills.filter((b) =>
          isBillUnpaidOrOverdue(b.status)
        );
        const totalReminderAmount = reminderBills.reduce((sum, b) => sum + b.amount, 0);

        return {
          student,
          monthBills,
          byCategory,
          relevantBills,
          unpaidBills,
          transferPendingBills,
          cashQueueBills,
          cashCollectableBills,
          reminderBills,
          totalReminderAmount,
          pendingBills,
          paidBills,
          totalPaid,
          totalUnpaid,
          totalPending,
          overallStatus,
        };
      });
  }, [students, bills, selectedMonth, selectedPos, classFilter, searchQuery, resolvedUnit]);

  const summary = useMemo(() => {
    const totalStudents = studentRows.length;
    const paidStudents = studentRows.filter((r) => r.overallStatus === 'Sudah Bayar');
    const unpaidStudents = studentRows.filter((r) => r.overallStatus === 'Belum Bayar');
    const noBillStudents = studentRows.filter(
      (r) => r.overallStatus === 'Belum Ada Tagihan'
    );

    const totalPaidNominal = studentRows.reduce((s, r) => s + r.totalPaid, 0);
    const totalUnpaidNominal = studentRows.reduce(
      (s, r) => s + r.totalUnpaid + r.totalPending,
      0
    );

    return {
      totalStudents,
      paidCount: paidStudents.length,
      unpaidCount: unpaidStudents.length,
      noBillCount: noBillStudents.length,
      totalPaidNominal,
      totalUnpaidNominal,
    };
  }, [studentRows]);

  const visibleRows = useMemo(() => {
    if (statusFilter === 'Semua') return studentRows;
    return studentRows.filter((r) => r.overallStatus === statusFilter);
  }, [studentRows, statusFilter]);

  const [visibleLimit, setVisibleLimit] = useState(50);
  useEffect(() => {
    setVisibleLimit(50);
  }, [selectedMonth, selectedPos, classFilter, searchQuery, statusFilter, resolvedUnit]);

  const paginatedRows = useMemo(
    () => visibleRows.slice(0, visibleLimit),
    [visibleRows, visibleLimit]
  );

  const waliContacts = useMemo<WhatsAppContactTarget[]>(() => {
    const defaultSenderRole =
      resolvedUnit === 'RA'
        ? 'Bendahara RA'
        : resolvedUnit === 'TPA'
          ? 'Bendahara TPA'
          : 'Bendahara / Yayasan';
    const senderName = currentSession?.fullName || defaultSenderRole;
    return studentRows.map((row) => {
      const studentUnit = resolveRecordUnit(row.student);
      const unpaidTotal = row.totalUnpaid + row.totalPending;
      const unpaidTitles = [...row.unpaidBills, ...row.pendingBills]
        .map((b) => b.title)
        .join(', ');
      const unpaidSummary =
        unpaidTotal > 0
          ? `${unpaidTitles || selectedMonth} sebesar ${formatRupiah(unpaidTotal)}`
          : undefined;
      return {
        id: row.student.id,
        name: row.student.parentName || `Wali ${row.student.name}`,
        roleLabel: studentUnit === 'TPA' ? 'Wali Santri TPA' : 'Wali Murid RA',
        phone: row.student.parentPhone,
        studentName: row.student.name,
        classGroup: row.student.classGroup,
        templates: buildWaliTemplates({
          parentName: row.student.parentName,
          studentName: row.student.name,
          classGroup: row.student.classGroup,
          unit: studentUnit,
          senderRoleLabel: defaultSenderRole,
          senderName,
          unpaidSummary,
        }),
      };
    });
  }, [studentRows, currentSession?.fullName, selectedMonth, resolvedUnit]);

  const renderCategoryCell = (items: BillItem[]) => {
    if (items.length === 0) {
      return <span className="text-slate-400 text-[11px]">Belum ditagih</span>;
    }
    const allPaid = items.every((b) => b.status === 'Lunas');
    const hasTransferPending = items.some(
      (b) => b.status === 'Menunggu Verifikasi Bendahara'
    );
    const hasCashQueue = items.some(
      (b) => b.status === 'Bayar Tunai di Kantor (Menunggu Pelunasan)'
    );
    const total = items.reduce((s, b) => s + b.amount, 0);

    if (allPaid) {
      return (
        <div>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700">
            <CheckCircle2 className="w-3 h-3 shrink-0" />
            <span>Lunas</span>
          </span>
          <div className="font-mono-num text-[11px] text-slate-500">
            {formatRupiah(total)}
          </div>
        </div>
      );
    }

    if (hasTransferPending) {
      return (
        <div>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
            <Clock className="w-3 h-3 shrink-0" />
            <span>Verif. Mandiri</span>
          </span>
          <div className="font-mono-num text-[11px] text-slate-600">
            {formatRupiah(total)}
          </div>
        </div>
      );
    }

    if (hasCashQueue) {
      return (
        <div>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700">
            <Clock className="w-3 h-3 shrink-0" />
            <span>Tunai Kantor</span>
          </span>
          <div className="font-mono-num text-[11px] text-slate-600">
            {formatRupiah(total)}
          </div>
        </div>
      );
    }

    return (
      <div>
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
          <AlertCircle className="w-3 h-3 shrink-0" />
          <span>Belum Bayar</span>
        </span>
        <div className="font-mono-num text-[11px] font-semibold text-slate-800">
          {formatRupiah(total)}
        </div>
      </div>
    );
  };

  return (
    <section
      ref={sectionRef}
      className="rounded-2xl bg-white border border-slate-200 overflow-hidden scroll-mt-24"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-serif-brand text-base font-bold text-[#1A2E23]">
            Status Bayar
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {selectedMonth}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto shrink-0">
          <button
            type="button"
            disabled={visibleRows.length === 0}
            onClick={() => {
              const formatCatLabel = (items: BillItem[]) => {
                if (items.length === 0) return 'Belum ditagih';
                const total = items.reduce((s, b) => s + b.amount, 0);
                if (items.every((b) => b.status === 'Lunas')) {
                  return `Lunas (${formatRupiah(total)})`;
                }
                if (items.some((b) => b.status === 'Menunggu Verifikasi Bendahara')) {
                  return `Verifikasi Bendahara (${formatRupiah(total)})`;
                }
                if (
                  items.some(
                    (b) => b.status === 'Bayar Tunai di Kantor (Menunggu Pelunasan)'
                  )
                ) {
                  return `Tunai di Kantor (${formatRupiah(total)})`;
                }
                return `Belum Bayar (${formatRupiah(total)})`;
              };

              const filename = exportStudentPaymentStatusExcel(
                visibleRows.map((r) => ({
                  student: r.student,
                  sppLabel: formatCatLabel(r.byCategory.SPP),
                  twLabel: formatCatLabel(r.byCategory['Tabungan Wajib']),
                  kegLabel: formatCatLabel(r.byCategory['Uang Kegiatan']),
                  eksLabel: formatCatLabel(r.byCategory['Uang Ekskul']),
                  totalPaid: r.totalPaid,
                  totalUnpaidAndPending: r.totalUnpaid + r.totalPending,
                  overallStatus: r.overallStatus,
                })),
                selectedMonth,
                selectedPos,
                classFilter,
                statusFilter
              );
              pushToast(
                'Excel Status Pembayaran Diunduh',
                `${filename} (${visibleRows.length} santri)`,
                'teal'
              );
            }}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl disabled:bg-[#F3EFE6] disabled:border-[#E6E1D6] disabled:text-[#9AA39D] disabled:cursor-not-allowed text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${excelButtonClass}`}
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Unduh Excel</span>
          </button>
          <button
            type="button"
            disabled={visibleRows.length === 0}
            onClick={() => {
              const formatCatShort = (items: BillItem[]) => {
                if (items.length === 0) return '-';
                const total = items.reduce((s, b) => s + b.amount, 0);
                if (items.every((b) => b.status === 'Lunas')) {
                  return `Lunas`;
                }
                if (items.some((b) => b.status === 'Menunggu Verifikasi Bendahara')) {
                  return `Verif`;
                }
                if (
                  items.some(
                    (b) => b.status === 'Bayar Tunai di Kantor (Menunggu Pelunasan)'
                  )
                ) {
                  return `Tunai`;
                }
                return formatRupiah(total);
              };

              const filename = downloadTableReportPdf({
                title: `Status Pembayaran Santri (${selectedMonth})`,
                subtitle: `Pos: ${selectedPos} | Kelas: ${classFilter} | Status: ${statusFilter}`,
                columns: [
                  { header: 'No', width: 22 },
                  { header: 'Nama Santri', width: 104 },
                  { header: 'Kls', width: 36 },
                  { header: 'SPP', width: 56, align: 'right' },
                  { header: 'Tab.Wjb', width: 56, align: 'right' },
                  { header: 'Keg.', width: 54, align: 'right' },
                  { header: 'Ekskul', width: 54, align: 'right' },
                  { header: 'Tunggakan', width: 66, align: 'right' },
                  { header: 'Status', width: 75 },
                ],
                rows: visibleRows.map((r, idx) => [
                  idx + 1,
                  r.student.name,
                  r.student.classGroup,
                  formatCatShort(r.byCategory.SPP),
                  formatCatShort(r.byCategory['Tabungan Wajib']),
                  formatCatShort(r.byCategory['Uang Kegiatan']),
                  formatCatShort(r.byCategory['Uang Ekskul']),
                  r.totalUnpaid + r.totalPending > 0
                    ? formatRupiah(r.totalUnpaid + r.totalPending)
                    : 'Rp 0',
                  r.overallStatus,
                ]),
                summaryLabel: `LUNAS: ${summary.paidCount} SANTRI  |  BELUM BAYAR: ${summary.unpaidCount} SANTRI`,
                summaryValue: `Tunggakan: ${formatRupiah(summary.totalUnpaidNominal)}`,
                filename: `Status_Pembayaran_Santri_${selectedMonth.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`,
              });
              pushToast(
                'PDF Status Pembayaran Diunduh',
                `${filename} (${visibleRows.length} santri)`,
                'sky'
              );
            }}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#FDF3EC] hover:bg-[#FAE4D4] border border-[#ECC1A1] text-[#B85316] disabled:bg-[#F3EFE6] disabled:border-[#E6E1D6] disabled:text-[#9AA39D] disabled:cursor-not-allowed text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <FileDown className="w-4 h-4" />
            <span>Unduh PDF</span>
          </button>
        </div>
      </div>

      {/* Mini Summary Cards (Interaktif Filter Status) */}
      <div className="p-4 sm:px-5 bg-slate-50/70 border-b border-slate-100 grid grid-cols-2 xl:grid-cols-4 gap-3">
        <div
          role="button"
          tabIndex={0}
          aria-pressed={statusFilter === 'Semua'}
          onClick={() => handleSummaryCardClick('Semua')}
          onKeyDown={(e) => handleSummaryCardKeyDown(e, 'Semua')}
          className={`min-w-0 overflow-hidden rounded-xl border p-3.5 cursor-pointer select-none transition-all hover:shadow-sm hover:-translate-y-0.5 active:translate-y-0 focus:outline-none focus:ring-2 focus:ring-sky-500 ${
            statusFilter === 'Semua'
              ? 'bg-sky-50/60 border-sky-400 ring-2 ring-sky-500/20 shadow-xs'
              : 'bg-white border-slate-200 hover:border-sky-300'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <div className="text-[11px] text-slate-500 font-medium truncate">
              Santri Terpantau ({classFilter})
            </div>
            <span
              className={`text-[10px] font-semibold shrink-0 ${
                statusFilter === 'Semua' ? 'text-sky-700' : 'text-slate-400'
              }`}
            >
              {statusFilter === 'Semua' ? 'Aktif' : 'Semua'}
            </span>
          </div>
          <div className="text-base sm:text-lg font-mono-num font-bold text-slate-900 mt-0.5 whitespace-nowrap">
            {summary.totalStudents} Santri
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5 truncate">
            Pos: {selectedPos}
          </div>
        </div>

        <div
          role="button"
          tabIndex={0}
          aria-pressed={statusFilter === 'Sudah Bayar'}
          onClick={() => handleSummaryCardClick('Sudah Bayar')}
          onKeyDown={(e) => handleSummaryCardKeyDown(e, 'Sudah Bayar')}
          className={`min-w-0 overflow-hidden rounded-xl border p-3.5 cursor-pointer select-none transition-all hover:shadow-sm hover:-translate-y-0.5 active:translate-y-0 focus:outline-none focus:ring-2 focus:ring-teal-500 ${
            statusFilter === 'Sudah Bayar'
              ? 'bg-teal-50/80 border-teal-500 ring-2 ring-teal-500/20 shadow-xs'
              : 'bg-white border-teal-200/80 hover:border-teal-400'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <div className="text-[11px] text-teal-700 font-medium truncate">
              Sudah Bayar (Lunas)
            </div>
            <span className="text-[10px] font-semibold text-teal-700 shrink-0">
              {statusFilter === 'Sudah Bayar' ? 'Aktif' : 'Filter'}
            </span>
          </div>
          <div className="text-base sm:text-lg font-mono-num font-bold text-teal-600 mt-0.5 whitespace-nowrap">
            {summary.paidCount} Santri
          </div>
          <div className="text-[11px] font-mono-num text-slate-500 mt-0.5 truncate">
            Masuk: {formatRupiah(summary.totalPaidNominal)}
          </div>
        </div>

        <div
          role="button"
          tabIndex={0}
          aria-pressed={statusFilter === 'Belum Bayar'}
          onClick={() => handleSummaryCardClick('Belum Bayar')}
          onKeyDown={(e) => handleSummaryCardKeyDown(e, 'Belum Bayar')}
          className={`min-w-0 overflow-hidden rounded-xl border p-3.5 cursor-pointer select-none transition-all hover:shadow-sm hover:-translate-y-0.5 active:translate-y-0 focus:outline-none focus:ring-2 focus:ring-amber-500 ${
            statusFilter === 'Belum Bayar'
              ? 'bg-amber-50/80 border-amber-500 ring-2 ring-amber-500/20 shadow-xs'
              : 'bg-white border-amber-200/80 hover:border-amber-400'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <div className="text-[11px] text-amber-800 font-medium truncate">
              Belum Bayar / Menunggu
            </div>
            <span className="text-[10px] font-semibold text-amber-700 shrink-0">
              {statusFilter === 'Belum Bayar' ? 'Aktif' : 'Filter'}
            </span>
          </div>
          <div className="text-base sm:text-lg font-mono-num font-bold text-amber-600 mt-0.5 whitespace-nowrap">
            {summary.unpaidCount} Santri
          </div>
          <div className="text-[11px] font-mono-num text-slate-500 mt-0.5 truncate">
            Tunggakan: {formatRupiah(summary.totalUnpaidNominal)}
          </div>
        </div>

        <div
          role="button"
          tabIndex={0}
          aria-pressed={statusFilter === 'Belum Ada Tagihan'}
          onClick={() => handleSummaryCardClick('Belum Ada Tagihan')}
          onKeyDown={(e) => handleSummaryCardKeyDown(e, 'Belum Ada Tagihan')}
          className={`min-w-0 overflow-hidden rounded-xl border p-3.5 cursor-pointer select-none transition-all hover:shadow-sm hover:-translate-y-0.5 active:translate-y-0 focus:outline-none focus:ring-2 focus:ring-slate-400 ${
            statusFilter === 'Belum Ada Tagihan'
              ? 'bg-slate-100/90 border-slate-500 ring-2 ring-slate-400/25 shadow-xs'
              : 'bg-white border-slate-200 hover:border-slate-400'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <div className="text-[11px] text-slate-500 font-medium truncate">
              Belum Ada Tagihan ({selectedPos === 'Semua Pos' ? 'Bulan Ini' : selectedPos})
            </div>
            <span className="text-[10px] font-semibold text-slate-500 shrink-0">
              {statusFilter === 'Belum Ada Tagihan' ? 'Aktif' : 'Filter'}
            </span>
          </div>
          <div className="text-base sm:text-lg font-mono-num font-bold text-slate-700 mt-0.5 whitespace-nowrap">
            {summary.noBillCount} Santri
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5 truncate">
            Belum diterbitkan tagihannya
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="px-5 py-3.5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            aria-label="Pilih bulan pembayaran"
            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800"
          >
            {monthOptionGroups.map((group) => (
              <optgroup key={group.label} label={group.label}>
                {group.months.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>

          {!lockedCategory && (
            <select
              value={selectedPos}
              onChange={(e) => setSelectedPos(e.target.value as PosFilter)}
              aria-label="Pilih pos tagihan"
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-sky-700"
            >
              <option value="Semua Pos">Semua Pos (Matriks)</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  Khusus Pos: {cat}
                </option>
              ))}
            </select>
          )}

          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value as ClassGroup | 'Semua')}
            aria-label="Filter kelompok kelas atau halaqah"
            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700"
          >
            <option value="Semua">Semua Kelas / Halaqah</option>
            <optgroup label="Unit RA">
              <option value="PG">PG (Play Group)</option>
              <option value="RA A1">RA A1</option>
              <option value="RA A2">RA A2</option>
              <option value="RA B1">RA B1-Mekkah</option>
              <option value="RA B2">RA B2-Madinah</option>
            </optgroup>
            <optgroup label="Unit TPA (Halaqah)">
              <option value="Halaqah Pagi">Halaqah Pagi</option>
              <option value="Halaqah Siang">Halaqah Siang</option>
              <option value="Halaqah Sore">Halaqah Sore</option>
            </optgroup>
          </select>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto">
            {(
              [
                { id: 'Semua', label: `Semua (${summary.totalStudents})` },
                { id: 'Sudah Bayar', label: `Sudah (${summary.paidCount})` },
                { id: 'Belum Bayar', label: `Belum (${summary.unpaidCount})` },
                { id: 'Belum Ada Tagihan', label: `Kosong (${summary.noBillCount})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors ${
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
              placeholder="Cari santri / wali..."
              className="w-full sm:w-48 min-h-[38px] pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        {visibleRows.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Tidak ada data santri yang cocok dengan filter status/pencarian ini.
          </div>
        ) : selectedPos === 'Semua Pos' ? (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-3 px-4 font-semibold">Siswa / Santri &amp; Wali</th>
                <th className="py-3 px-3 font-semibold">SPP</th>
                <th className="py-3 px-3 font-semibold">Syahriah TPA</th>
                <th className="py-3 px-3 font-semibold">Tab. Wajib</th>
                <th className="py-3 px-3 font-semibold">Kegiatan</th>
                <th className="py-3 px-3 font-semibold">Ekskul</th>
                <th className="py-3 px-4 font-semibold text-right">Tunggakan</th>
                <th className="py-3 px-4 font-semibold text-right">Aksi Cepat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedRows.map((row) => (
                <tr key={row.student.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4">
                    <div className="font-bold text-slate-900">{row.student.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {formatClassGroupLabel(row.student.classGroup)} · NIS {row.student.nis}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {row.student.parentName} ({row.student.parentPhone})
                    </div>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    {renderCategoryCell(row.byCategory.SPP)}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    {renderCategoryCell(row.byCategory['Syahriah TPA'])}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    {renderCategoryCell(row.byCategory['Tabungan Wajib'])}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    {renderCategoryCell(row.byCategory['Uang Kegiatan'])}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    {renderCategoryCell(row.byCategory['Uang Ekskul'])}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    {row.overallStatus === 'Sudah Bayar' ? (
                      <span className="font-semibold text-teal-600">Lunas 100%</span>
                    ) : row.overallStatus === 'Belum Ada Tagihan' ? (
                      <span className="text-slate-400">—</span>
                    ) : (
                      <span className="font-mono-num font-bold text-amber-700">
                        {formatRupiah(row.totalUnpaid + row.totalPending)}
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      {row.reminderBills.length > 0 ? (
                        <WhatsAppBillReminderButton
                          parentPhone={row.student.parentPhone}
                          studentName={row.student.name}
                          unit={row.student.unit}
                          classGroup={row.student.classGroup}
                          billMonth={row.reminderBills[0]?.month || selectedMonth}
                          amount={row.totalReminderAmount}
                          onMissingPhone={(msg) =>
                            pushToast('Nomor WA Belum Terdaftar', msg, 'amber')
                          }
                          compact
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => setWaStudentId(row.student.id)}
                          title={`Kirim WA ke ${row.student.parentName}`}
                          className="min-h-[32px] px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                        >
                          <MessageCircle className="w-3 h-3" />
                          <span>WA</span>
                        </button>
                      )}
                      {row.transferPendingBills.length > 0 && (
                        <button
                          type="button"
                          onClick={() => onVerifyBill(row.transferPendingBills[0].id)}
                          className="min-h-[32px] px-2.5 py-1 rounded-lg bg-sky-500 hover:bg-sky-600 text-white text-[11px] font-semibold transition-colors"
                        >
                          Verifikasi Lunas
                        </button>
                      )}
                      {row.cashCollectableBills.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            openSettleModal(row.student, row.cashCollectableBills)
                          }
                          className="min-h-[32px] px-2.5 py-1 rounded-lg bg-teal-500 hover:bg-teal-600 text-white text-[11px] font-semibold transition-colors"
                        >
                          Lunasi
                        </button>
                      )}
                      {row.paidBills.some((b) => b.receiptNo?.trim() !== DELETED_RECEIPT_SENTINEL) &&
                        onViewReceipt && (
                        <button
                          type="button"
                          onClick={() => onViewReceipt(row.paidBills)}
                          title="Lihat kuitansi digital resmi"
                          className="min-h-[32px] px-2.5 py-1 rounded-lg border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                        >
                          <Receipt className="w-3 h-3" />
                          <span>Kuitansi</span>
                        </button>
                      )}
                      {row.paidBills.some((b) => b.receiptNo?.trim() !== DELETED_RECEIPT_SENTINEL) &&
                        onDownloadReceiptPdf && (
                        <button
                          type="button"
                          onClick={() => onDownloadReceiptPdf(row.paidBills)}
                          title="Unduh kuitansi PDF"
                          className="min-h-[32px] px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                        >
                          <FileDown className="w-3 h-3" />
                          <span>PDF</span>
                        </button>
                      )}
                      {row.cashCollectableBills.length === 0 &&
                        row.transferPendingBills.length === 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              onQuickCreateBill(row.student.id, 'SPP', selectedMonth)
                            }
                            className="min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 text-[11px] font-medium inline-flex items-center gap-1"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Tagih</span>
                          </button>
                        )}
                      {onDeleteBill && row.relevantBills.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            handleTriggerDeleteBills(row.relevantBills, row.student.name)
                          }
                          title={`Hapus tagihan ${row.student.name}`}
                          className="min-h-[32px] px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Hapus</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-3 px-4 font-semibold">Santri &amp; Kelompok</th>
                <th className="py-3 px-4 font-semibold">Wali Murid &amp; HP</th>
                <th className="py-3 px-4 font-semibold">Rincian {selectedPos}</th>
                <th className="py-3 px-4 font-semibold text-right">Nominal</th>
                <th className="py-3 px-4 font-semibold">Status Pembayaran</th>
                <th className="py-3 px-4 font-semibold text-right">Aksi Cepat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedRows.map((row) => {
                const items = row.relevantBills;
                const firstItem = items[0];
                const totalNominal = items.reduce((s, b) => s + b.amount, 0);
                return (
                  <tr key={row.student.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-bold text-slate-900">{row.student.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {formatClassGroupLabel(row.student.classGroup)} · NIS {row.student.nis}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      <div>{row.student.parentName}</div>
                      <div className="font-mono-num text-[11px] text-slate-400">
                        {row.student.parentPhone}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">
                      {items.length === 0 ? (
                        <span className="text-slate-400">
                          Belum ada tagihan {selectedPos} ({selectedMonth})
                        </span>
                      ) : (
                        <div>
                          <div className="font-medium">
                            {items.map((i) => i.title).join(', ')}
                          </div>
                          {firstItem.paidAt ? (
                            <div className="text-[11px] text-teal-700">
                              Dibayar {formatDateTimeDMY(firstItem.paidAt)} · {firstItem.paymentMethod}
                              {isValidReceiptNo(firstItem.receiptNo) ? ` · ${firstItem.receiptNo}` : ''}
                            </div>
                          ) : (
                            <div className="text-[11px] text-slate-400">
                              Jatuh tempo: {formatDateID(firstItem.dueDate)}
                            </div>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num font-bold text-slate-900 whitespace-nowrap">
                      {items.length === 0 ? '—' : formatRupiah(totalNominal)}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold whitespace-nowrap">
                      {row.overallStatus === 'Sudah Bayar' && (
                        <span className="text-teal-600">Sudah Bayar (Lunas)</span>
                      )}
                      {row.overallStatus === 'Belum Bayar' && (
                        <span className="text-amber-700">
                          {row.transferPendingBills.length > 0
                            ? 'Menunggu Verifikasi Bendahara'
                            : row.cashQueueBills.length > 0
                            ? 'Bayar Tunai di Kantor (Menunggu Pelunasan)'
                            : 'Belum Bayar'}
                        </span>
                      )}
                      {row.overallStatus === 'Belum Ada Tagihan' && (
                        <span className="text-slate-400 font-normal">Belum Ditagih</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {row.reminderBills.length > 0 ? (
                          <WhatsAppBillReminderButton
                            parentPhone={row.student.parentPhone}
                            studentName={row.student.name}
                            unit={row.student.unit}
                            classGroup={row.student.classGroup}
                            billMonth={row.reminderBills[0]?.month || selectedMonth}
                            amount={row.totalReminderAmount}
                            onMissingPhone={(msg) =>
                              pushToast('Nomor WA Belum Terdaftar', msg, 'amber')
                            }
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() => setWaStudentId(row.student.id)}
                            title={`Kirim WA ke ${row.student.parentName}`}
                            className="min-h-[32px] px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>WA</span>
                          </button>
                        )}
                        {row.paidBills.some((b) => b.receiptNo?.trim() !== DELETED_RECEIPT_SENTINEL) &&
                          onViewReceipt && (
                          <button
                            type="button"
                            onClick={() => onViewReceipt(row.paidBills)}
                            title="Lihat kuitansi digital resmi"
                            className="min-h-[32px] px-2.5 py-1 rounded-lg border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                          >
                            <Receipt className="w-3.5 h-3.5" />
                            <span>Kuitansi</span>
                          </button>
                        )}
                        {row.paidBills.some((b) => b.receiptNo?.trim() !== DELETED_RECEIPT_SENTINEL) &&
                          onDownloadReceiptPdf && (
                          <button
                            type="button"
                            onClick={() => onDownloadReceiptPdf(row.paidBills)}
                            title="Unduh kuitansi PDF"
                            className="min-h-[32px] px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                          >
                            <FileDown className="w-3.5 h-3.5" />
                            <span>PDF</span>
                          </button>
                        )}
                        {row.transferPendingBills.length > 0 ? (
                          <button
                            type="button"
                            onClick={() => onVerifyBill(row.transferPendingBills[0].id)}
                            className="min-h-[32px] px-3 py-1 rounded-lg bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold"
                          >
                            Verifikasi Lunas
                          </button>
                        ) : row.cashCollectableBills.length > 0 ? (
                          <button
                            type="button"
                            onClick={() =>
                              openSettleModal(row.student, row.cashCollectableBills)
                            }
                            className="min-h-[32px] px-3 py-1 rounded-lg bg-teal-500 hover:bg-teal-600 text-white text-xs font-semibold transition-colors"
                          >
                            Lunasi
                          </button>
                        ) : row.paidBills.length === 0 ? (
                          <button
                            type="button"
                            onClick={() =>
                              onQuickCreateBill(
                                row.student.id,
                                selectedPos as BillCategory,
                                selectedMonth
                              )
                            }
                            className="min-h-[32px] px-3 py-1 rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Buat Tagihan</span>
                          </button>
                        ) : null}
                        {onDeleteBill && items.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              handleTriggerDeleteBills(items, row.student.name)
                            }
                            title={`Hapus tagihan ${selectedPos} ${row.student.name}`}
                            className="min-h-[32px] px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Hapus</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {visibleRows.length > visibleLimit && (
        <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-slate-600">
            Menampilkan <strong className="font-mono-num">{paginatedRows.length}</strong> dari{' '}
            <strong className="font-mono-num">{visibleRows.length}</strong> siswa / santri
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setVisibleLimit((prev) => prev + 50)}
              className="min-h-[34px] px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-semibold transition-colors"
            >
              Tampilkan 50 Lagi
            </button>
            <button
              type="button"
              onClick={() => setVisibleLimit(visibleRows.length)}
              className="min-h-[34px] px-3 py-1.5 rounded-lg text-sky-700 hover:bg-sky-50 font-semibold transition-colors"
            >
              Tampilkan Semua
            </button>
          </div>
        </div>
      )}

      {settleTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          onClick={closeSettleModal}
        >
          <form
            onSubmit={handleConfirmSettle}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-3 bg-teal-50/60">
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                  Konfirmasi Pelunasan Tagihan
                </h3>
                <p className="text-xs text-slate-600 mt-0.5 truncate">
                  {settleTarget.student.name} ({formatClassGroupLabel(settleTarget.student.classGroup)}) · {selectedMonth}
                </p>
              </div>
              <button
                type="button"
                onClick={closeSettleModal}
                aria-label="Tutup dialog pelunasan"
                className="w-8 h-8 rounded-lg hover:bg-white/80 text-slate-500 flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
              {/* Ringkasan Tagihan */}
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-600">
                    {settleTarget.bills.length} pos tagihan
                  </span>
                  <span className="font-mono-num text-sm font-bold text-teal-700">
                    {formatRupiah(
                      settleTarget.bills.reduce((sum, b) => sum + b.amount, 0)
                    )}
                  </span>
                </div>
                <div className="space-y-1 border-t border-slate-200/70 pt-2">
                  {settleTarget.bills.map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center justify-between gap-2 text-[11px] text-slate-600"
                    >
                      <span className="truncate">{b.title}</span>
                      <span className="font-mono-num font-semibold text-slate-800 shrink-0">
                        {formatRupiah(b.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Pilihan Metode Pembayaran */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Metode Pembayaran
                </label>
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setSettleMethod('Bayar Cash / Tunai di Kantor');
                      setSettleProofError('');
                    }}
                    className={`min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      settleMethod === 'Bayar Cash / Tunai di Kantor'
                        ? 'bg-white text-teal-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Banknote className="w-4 h-4 shrink-0" />
                    <span>Tunai / Cash</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSettleMethod('Transfer Bank Mandiri');
                      setSettleProofError('');
                    }}
                    className={`min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      settleMethod === 'Transfer Bank Mandiri'
                        ? 'bg-white text-sky-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Landmark className="w-4 h-4 shrink-0" />
                    <span>Transfer Bank</span>
                  </button>
                </div>
              </div>

              {settleMethod === 'Transfer Bank Mandiri' ? (
                <div className="space-y-3.5">
                  <div className="rounded-xl bg-sky-50/70 border border-sky-200/80 px-3.5 py-2.5 text-[11px] text-sky-900 leading-relaxed">
                    <strong>{OFFICIAL_BANK_ACCOUNT.bankName}</strong> · No. Rek{' '}
                    <span className="font-mono-num font-bold">
                      {OFFICIAL_BANK_ACCOUNT.accountNumber}
                    </span>{' '}
                    a.n. {OFFICIAL_BANK_ACCOUNT.accountHolder}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Nama Pengirim Transfer <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={settleSenderName}
                      onChange={(e) => {
                        setSettleSenderName(e.target.value);
                        if (settleProofError) setSettleProofError('');
                      }}
                      placeholder="Contoh: Nama pemilik rekening pengirim"
                      className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Bukti Transfer <span className="text-rose-600">* (Wajib)</span>
                    </label>
                    <input
                      ref={settleFileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleSettleProofFileChange}
                      className="hidden"
                    />

                    {settleProofDataUrl ? (
                      <div className="rounded-xl border border-sky-200 bg-slate-50 p-3 space-y-2.5">
                        <div className="relative rounded-lg overflow-hidden border border-slate-200 bg-white max-h-48 flex items-center justify-center">
                          <img
                            src={settleProofDataUrl}
                            alt="Pratinjau bukti transfer"
                            className="max-h-48 w-auto object-contain"
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="text-slate-600 truncate">
                            {settleProofFileName || 'bukti_transfer.jpg'}
                            {settleProofSizeLabel ? ` (${settleProofSizeLabel})` : ''}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => settleFileInputRef.current?.click()}
                              className="px-2.5 py-1 rounded-lg border border-sky-200 bg-white hover:bg-sky-50 text-sky-700 font-semibold transition-colors"
                            >
                              Ganti
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSettleProofDataUrl('');
                                setSettleProofFileName('');
                                setSettleProofSizeLabel('');
                                if (settleFileInputRef.current) {
                                  settleFileInputRef.current.value = '';
                                }
                              }}
                              className="px-2.5 py-1 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 font-semibold transition-colors"
                            >
                              Hapus
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={settleCompressing}
                        onClick={() => settleFileInputRef.current?.click()}
                        className="w-full rounded-xl border-2 border-dashed border-sky-300 bg-sky-50/40 hover:bg-sky-50 px-4 py-5 flex flex-col items-center justify-center gap-1.5 text-center transition-colors cursor-pointer disabled:opacity-60"
                      >
                        {settleCompressing ? (
                          <>
                            <Loader2 className="w-5 h-5 text-sky-600 animate-spin" />
                            <span className="text-xs font-semibold text-sky-800">
                              Mengompresi foto bukti transfer...
                            </span>
                          </>
                        ) : (
                          <>
                            <Upload className="w-5 h-5 text-sky-600" />
                            <span className="text-xs font-semibold text-sky-900">
                              Unggah Foto Bukti Transfer
                            </span>
                            <span className="text-[11px] text-slate-500">
                              Format JPG / PNG · otomatis dikompresi &amp; masuk arsip bukti transfer
                            </span>
                          </>
                        )}
                      </button>
                    )}

                    {settleProofError && (
                      <p className="mt-1.5 text-[11px] font-medium text-rose-600">
                        {settleProofError}
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl bg-teal-50/70 border border-teal-200/80 px-3.5 py-2.5 text-xs text-teal-900 leading-relaxed">
                  Pembayaran akan dicatat lunas secara <strong>Tunai / Cash di Kantor</strong>, otomatis masuk Buku Kas Umum, dan menerbitkan Kuitansi Digital resmi.
                </div>
              )}

              {/* Catatan Tambahan pada Kuitansi (Opsional) */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="settle-receipt-note"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Catatan Kuitansi untuk Wali Murid{' '}
                    <span className="font-normal text-slate-400">(Opsional)</span>
                  </label>
                  <span className="text-[10px] text-slate-400 tabular-nums">
                    {settleNote.length}/500
                  </span>
                </div>
                <textarea
                  id="settle-receipt-note"
                  rows={2}
                  maxLength={500}
                  value={settleNote}
                  onChange={(e) => setSettleNote(e.target.value)}
                  placeholder="Contoh: Terima kasih, pembayaran SPP sudah diterima lengkap."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500 resize-y"
                />
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/70 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={closeSettleModal}
                className="min-h-[38px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={
                  settleCompressing ||
                  (settleMethod === 'Transfer Bank Mandiri' &&
                    (!settleProofDataUrl || !settleSenderName.trim()))
                }
                className={`min-h-[38px] px-4 py-2 rounded-xl text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed ${
                  settleMethod === 'Transfer Bank Mandiri'
                    ? 'bg-sky-600 hover:bg-sky-700'
                    : 'bg-teal-600 hover:bg-teal-700'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {settleMethod === 'Transfer Bank Mandiri'
                    ? 'Simpan Bukti & Lunasi'
                    : 'Konfirmasi Lunas (Tunai)'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}

      {deletePickerTarget && onDeleteBill && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setDeletePickerTarget(null)}
        >
          <div
            className="w-full sm:max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-3 bg-rose-50/60">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Pilih Tagihan untuk Dihapus
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  {deletePickerTarget.studentName} · {selectedMonth}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDeletePickerTarget(null)}
                aria-label="Tutup dialog pilih tagihan"
                className="w-8 h-8 rounded-lg hover:bg-white/80 text-slate-500 flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-2 overflow-y-auto">
              {deletePickerTarget.bills.map((bill) => (
                <div
                  key={bill.id}
                  className="rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">
                      {bill.title}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {bill.category} · {bill.status}
                    </div>
                    <div className="text-xs font-mono-num font-semibold text-slate-800 mt-0.5">
                      {formatRupiah(bill.amount)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const stuName = deletePickerTarget.studentName;
                      setDeletePickerTarget(null);
                      onDeleteBill(bill, stuName);
                    }}
                    className="min-h-[34px] px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold inline-flex items-center gap-1 shrink-0 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <WhatsAppComposerModal
        open={waStudentId !== null}
        onClose={() => setWaStudentId(null)}
        title={
          resolvedUnit === 'RA'
            ? 'Hubungi Wali Murid RA via WhatsApp'
            : resolvedUnit === 'TPA'
              ? 'Hubungi Wali Santri TPA via WhatsApp'
              : 'Hubungi Wali Murid via WhatsApp'
        }
        subtitle={
          resolvedUnit === 'RA'
            ? 'Khusus wali murid Unit RA — pilih template pengingat tagihan atau tulis pesan khusus.'
            : resolvedUnit === 'TPA'
              ? 'Khusus wali santri Unit TPA — pilih template pengingat Syahriah TPA atau tulis pesan khusus.'
              : 'Pilih template pengingat tagihan / info pembayaran atau tulis pesan khusus.'
        }
        lockPhoneInput={resolvedUnit === 'RA' || resolvedUnit === 'TPA'}
        contacts={waliContacts}
        initialContactId={waStudentId || undefined}
      />
    </section>
  );
};
