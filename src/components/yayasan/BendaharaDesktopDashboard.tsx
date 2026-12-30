import React, { useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Banknote,
  Building2,
  ChevronRight,
  Eye,
  EyeOff,
  FileDown,
  FileSpreadsheet,
  Coins,
  Search,
  Trash2,
} from 'lucide-react';
import {
  BillItem,
  CashbookEntry,
  SavingsTransaction,
  Student,
} from '../../types/school';
import { OFFICIAL_BANK_ACCOUNT } from '../../data/initialData';
import {
  formatClassGroupLabel,
  formatDateDMY,
  formatDateTimeDMY,
  formatRupiah,
  getTodayISO,
} from '../../utils/formatters';
import { downloadUnpaidBillsPdf } from '../../utils/reportPdf';
import { isBillUnpaidOrOverdue } from '../../utils/whatsapp';
import { AdaptiveUnitKey } from '../../utils/unitTheme';
import { WhatsAppBillReminderButton } from './WhatsAppBillReminderButton';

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

const MONTH_SHORT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

export interface BendaharaPendingTransferBatch {
  batchKey: string;
  studentId: string;
  billIds: string[];
  items: BillItem[];
  totalAmount: number;
  senderName: string;
  submittedAt: string;
  proofImage?: string;
}

export interface BendaharaPendingCashBatch {
  batchKey: string;
  studentId: string;
  billIds: string[];
  items: BillItem[];
  totalAmount: number;
  submittedAt: string;
}

interface BendaharaDesktopDashboardProps {
  cashbook: CashbookEntry[];
  students: Student[];
  bills: BillItem[];
  savingsTx: SavingsTransaction[];
  roleLabel: string;
  unitFilter: AdaptiveUnitKey;
  pendingTransferBatches: BendaharaPendingTransferBatch[];
  pendingCashBatches: BendaharaPendingCashBatch[];
  pendingSavings: SavingsTransaction[];
  onVerifyTransferBatch: (billIds: string[]) => void;
  onRejectTransferBatch: (target: {
    billIds: string[];
    studentName: string;
    totalAmount: number;
  }) => void;
  onPreviewTransferProof: (batch: BendaharaPendingTransferBatch) => void;
  onAcceptCashBatch: (billIds: string[]) => void;
  onValidateSavings: (txId: string) => void;
  onRejectSavings: (txId: string) => void;
  onPreviewSavingsProof: (tx: SavingsTransaction) => void;
  onMarkPaidCash: (billIds: string[]) => void;
  onVerifyBill: (billId: string) => void;
  onDeleteBill?: (bill: BillItem, studentName: string) => void;
  onOpenSection: (
    section: 'spp' | 'syahriah_tpa' | 'tabungan' | 'kas_tagihan' | 'bukti_transfer' | 'kuitansi'
  ) => void;
  onPushToast?: (title: string, desc: string, tone?: 'teal' | 'amber' | 'sky') => void;
}

function formatCompactRupiah(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}Rp ${(abs / 1_000_000_000).toFixed(1).replace('.', ',')} M`;
  }
  if (abs >= 1_000_000) {
    const val = abs / 1_000_000;
    const text =
      val >= 100
        ? Math.round(val).toString()
        : val.toFixed(1).replace('.', ',').replace(/,0$/, '');
    return `${sign}Rp ${text} Jt`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp ${Math.round(abs / 1_000)} Rb`;
  }
  return formatRupiah(amount);
}

function formatAxisTick(value: number): string {
  if (value === 0) return '0';
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(value % 1_000_000 === 0 ? 0 : 1)}Jt`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}K`;
  return String(value);
}

function getRecentMonthKeys(currentMonthKey: string, count = 4): string[] {
  const match = /^(\d{4})-(\d{2})$/.exec(currentMonthKey);
  const now = new Date();
  const baseYear = match ? Number(match[1]) : now.getFullYear();
  const baseMonthIdx = match ? Number(match[2]) - 1 : now.getMonth();
  const keys: string[] = [];
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const d = new Date(baseYear, baseMonthIdx - offset, 1);
    keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return keys;
}

type QueueTab = 'transfer' | 'tunai' | 'tabungan';

export const BendaharaDesktopDashboard: React.FC<BendaharaDesktopDashboardProps> = ({
  cashbook,
  students,
  bills,
  savingsTx,
  roleLabel,
  unitFilter,
  pendingTransferBatches,
  pendingCashBatches,
  pendingSavings,
  onVerifyTransferBatch,
  onRejectTransferBatch,
  onPreviewTransferProof,
  onAcceptCashBatch,
  onValidateSavings,
  onRejectSavings,
  onPreviewSavingsProof,
  onMarkPaidCash,
  onVerifyBill,
  onDeleteBill,
  onOpenSection,
  onPushToast,
}) => {
  const todayIso = useMemo(() => getTodayISO(), []);
  const currentMonthKey = todayIso.slice(0, 7);
  const currentMonthIdx = Math.max(0, Math.min(11, Number(currentMonthKey.slice(5, 7)) - 1));
  const currentMonthLabel = `${MONTH_NAMES_ID[currentMonthIdx]} ${currentMonthKey.slice(0, 4)}`;

  const [hideBalances, setHideBalances] = useState(false);
  const [queueTab, setQueueTab] = useState<QueueTab>('transfer');
  const [unpaidSearch, setUnpaidSearch] = useState('');
  const unpaidRef = useRef<HTMLDivElement | null>(null);

  const isTpa = unitFilter === 'TPA';
  const navyColor = isTpa ? '#0F766E' : '#132E51';
  const cyanColor = isTpa ? '#0D9488' : '#0E9CC4';
  const orangeColor = '#E06D1F';

  const studentMap = useMemo(() => {
    const m = new Map<string, Student>();
    for (const s of students) m.set(s.id, s);
    return m;
  }, [students]);

  // Real cashbook & balance totals
  const metrics = useMemo(() => {
    let totalInAll = 0;
    let totalOutAll = 0;
    let monthIn = 0;
    let monthOut = 0;
    let operasionalBal = 0;
    let kegiatanBal = 0;
    let tabunganBookBal = 0;

    for (const entry of cashbook) {
      const amt = Number(entry.amount) || 0;
      const isIn = entry.type === 'Masuk';
      const signed = isIn ? amt : -amt;
      if (isIn) totalInAll += amt;
      else totalOutAll += amt;

      if (entry.date?.startsWith(currentMonthKey)) {
        if (isIn) monthIn += amt;
        else monthOut += amt;
      }

      if (entry.category === 'Uang Kegiatan' || entry.category === 'Uang Ekskul') {
        kegiatanBal += signed;
      } else if (
        entry.category === 'Tabungan Wajib' ||
        entry.category === 'Tabungan Harian'
      ) {
        tabunganBookBal += signed;
      } else {
        operasionalBal += signed;
      }
    }

    const totalCashBalance = totalInAll - totalOutAll;

    // Student savings balance from student records (if populated), fallback to cashbook savings
    const activeStudents = students.filter((s) => !s.archived);
    const studentSavingsSum = activeStudents.reduce(
      (sum, s) =>
        sum + (Number(s.mandatorySavingsBalance) || 0) + (Number(s.dailySavingsBalance) || 0),
      0
    );
    const totalTabungan = studentSavingsSum > 0 ? studentSavingsSum : Math.max(0, tabunganBookBal);

    // SPP / Syahriah monthly collection vs target
    const targetBills = bills.filter((b) =>
      b.category === 'SPP' || b.category === 'Syahriah TPA'
    );
    const monthTargetBills = targetBills.filter(
      (b) =>
        b.dueDate?.startsWith(currentMonthKey) ||
        b.paidAt?.startsWith(currentMonthKey)
    );
    const effectiveScope = monthTargetBills.length > 0 ? monthTargetBills : targetBills;
    const paidScopeSum = effectiveScope
      .filter((b) => b.status === 'Lunas')
      .reduce((sum, b) => sum + (Number(b.amount) || 0), 0);
    const allScopeSum = effectiveScope.reduce((sum, b) => sum + (Number(b.amount) || 0), 0);
    const sppCollected = paidScopeSum > 0 ? paidScopeSum : monthIn;
    const sppTarget = allScopeSum > 0 ? allScopeSum : Math.max(sppCollected, 0);
    const sppPct =
      sppTarget > 0 ? Math.min(100, Math.round((sppCollected / sppTarget) * 100)) : 0;

    return {
      totalCashBalance,
      monthIn,
      monthOut,
      sppCollected,
      sppTarget,
      sppPct,
      totalTabungan,
      operasionalBal,
      kegiatanBal,
      tabunganBookBal: totalTabungan,
      activeStudentCount: activeStudents.length,
    };
  }, [cashbook, students, bills, currentMonthKey]);

  // Donut: Pencapaian SPP / Tagihan
  const achievementStats = useMemo(() => {
    const paidStudentIds = new Set<string>();
    const unpaidStudentIds = new Set<string>();
    let lunasCount = 0;
    let belumCount = 0;

    for (const b of bills) {
      if (b.status === 'Lunas') {
        lunasCount += 1;
        paidStudentIds.add(b.studentId);
      } else {
        belumCount += 1;
        unpaidStudentIds.add(b.studentId);
      }
    }

    const totalBills = lunasCount + belumCount;
    const lunasPct = totalBills > 0 ? Math.round((lunasCount / totalBills) * 100) : 0;
    const belumPct = totalBills > 0 ? 100 - lunasPct : 0;

    // Students who have NO unpaid bills count as fully Lunas
    let cleanPaidStudents = 0;
    for (const sid of paidStudentIds) {
      if (!unpaidStudentIds.has(sid)) cleanPaidStudents += 1;
    }

    return {
      totalBills,
      lunasCount,
      belumCount,
      lunasPct,
      belumPct,
      lunasStudents: cleanPaidStudents,
      unpaidStudents: unpaidStudentIds.size,
    };
  }, [bills]);

  // Grouped 2-bar Arus Kas Bulanan (last 4 months, matching reference proportions)
  const cashflowChartData = useMemo(() => {
    const monthKeys = getRecentMonthKeys(currentMonthKey, 4);
    return monthKeys.map((mk) => {
      const idx = Math.max(0, Math.min(11, Number(mk.slice(5, 7)) - 1));
      let masuk = 0;
      let keluar = 0;
      for (const entry of cashbook) {
        if (!entry.date?.startsWith(mk)) continue;
        const amt = Number(entry.amount) || 0;
        if (entry.type === 'Masuk') masuk += amt;
        else keluar += amt;
      }
      return {
        label: `${MONTH_SHORT_ID[idx]} ${mk.slice(0, 4)}`,
        masuk,
        keluar,
      };
    });
  }, [cashbook, currentMonthKey]);

  // Latest real cashbook transactions
  const recentTransactions = useMemo(() => {
    return [...cashbook]
      .sort((a, b) => {
        const da = a.date || '';
        const db = b.date || '';
        if (da !== db) return db.localeCompare(da);
        return (b.id || '').localeCompare(a.id || '');
      })
      .slice(0, 5);
  }, [cashbook]);

  // Unpaid bills + Top arrears summary
  const unpaidBillsAll = useMemo(() => {
    return bills
      .filter((b) => isBillUnpaidOrOverdue(b.status))
      .sort((a, b) => (a.dueDate > b.dueDate ? 1 : -1));
  }, [bills]);

  const arrearsSummary = useMemo(() => {
    const byStudent = new Map<string, { studentId: string; name: string; total: number; count: number }>();
    let total = 0;
    for (const b of unpaidBillsAll) {
      const amt = Number(b.amount) || 0;
      total += amt;
      const stu = studentMap.get(b.studentId);
      const existing = byStudent.get(b.studentId);
      if (existing) {
        existing.total += amt;
        existing.count += 1;
      } else {
        byStudent.set(b.studentId, {
          studentId: b.studentId,
          name: stu?.name || 'Santri',
          total: amt,
          count: 1,
        });
      }
    }
    const top = Array.from(byStudent.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 3);
    return { total, studentCount: byStudent.size, top };
  }, [unpaidBillsAll, studentMap]);

  const filteredUnpaidBills = useMemo(() => {
    const q = unpaidSearch.trim().toLowerCase();
    if (!q) return unpaidBillsAll;
    return unpaidBillsAll.filter((b) => {
      const stu = studentMap.get(b.studentId);
      return (
        (stu?.name || '').toLowerCase().includes(q) ||
        b.title.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q) ||
        (b.month || '').toLowerCase().includes(q)
      );
    });
  }, [unpaidBillsAll, unpaidSearch, studentMap]);

  // SVG Donut geometry
  const donutSize = 152;
  const donutStroke = 20;
  const donutRadius = (donutSize - donutStroke) / 2;
  const donutCirc = 2 * Math.PI * donutRadius;
  const lunasLen = (achievementStats.lunasPct / 100) * donutCirc;

  const totalPendingCount =
    pendingTransferBatches.length + pendingCashBatches.length + pendingSavings.length;

  const scrollToUnpaid = () => {
    unpaidRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleExportExcel = async () => {
    const { exportUnpaidBillsExcel } = await import('../../utils/excelExport');
    exportUnpaidBillsExcel(filteredUnpaidBills, students, roleLabel);
    onPushToast?.(
      'Excel Tagihan Belum Lunas Diunduh',
      `${filteredUnpaidBills.length} item berhasil diekspor.`,
      'teal'
    );
  };

  const handleExportPdf = () => {
    downloadUnpaidBillsPdf(filteredUnpaidBills, students, roleLabel);
    onPushToast?.(
      'PDF Tagihan Belum Lunas Diunduh',
      `${filteredUnpaidBills.length} item berhasil diekspor.`,
      'sky'
    );
  };

  const sppTitle = isTpa ? 'Syahriah Terkumpul Bulan Ini' : 'SPP Terkumpul Bulan Ini';
  const savingsTotalPendingNote =
    savingsTx.filter((t) => t.validationStatus === 'Menunggu Validasi').length;

  return (
    <div className="space-y-5">
      {/* 70/30 Main Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_316px] xl:grid-cols-[minmax(0,1fr)_340px] gap-5 items-start">
        {/* KOLOM KIRI (~70%) */}
        <div className="space-y-5 min-w-0">
          {/* 4-Column White KPI Cards Row */}
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
            {/* KPI 1: Total Saldo Kas & Bank */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => onOpenSection('kas_tagihan')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenSection('kas_tagihan');
                }
              }}
              className="text-left rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] hover:border-slate-300 p-4 flex flex-col gap-2 transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#0E93B8]/40"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-medium text-slate-500 truncate">
                  Total Saldo Kas &amp; Bank
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setHideBalances((v) => !v);
                  }}
                  onKeyDown={(e) => e.stopPropagation()}
                  aria-label={hideBalances ? 'Tampilkan nominal' : 'Sembunyikan nominal'}
                  className="w-6 h-6 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center shrink-0 transition-colors"
                >
                  {hideBalances ? (
                    <Eye className="w-3.5 h-3.5" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
              <div
                title={hideBalances ? undefined : formatRupiah(metrics.totalCashBalance)}
                className="text-lg xl:text-xl font-extrabold text-[#0F2744] tabular-nums leading-tight truncate"
              >
                {hideBalances ? 'Rp •••••••' : formatRupiah(metrics.totalCashBalance)}
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                {OFFICIAL_BANK_ACCOUNT.bankName} · Kas Tunai
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden mt-auto">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${metrics.totalCashBalance > 0 ? 78 : 8}%`,
                    backgroundColor: navyColor,
                  }}
                />
              </div>
            </div>

            {/* KPI 2: SPP / Syahriah Terkumpul Bulan Ini */}
            <button
              type="button"
              onClick={() => onOpenSection(isTpa ? 'syahriah_tpa' : 'spp')}
              className="text-left rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] hover:border-slate-300 p-4 flex flex-col gap-2 transition-all"
            >
              <span className="text-[11px] font-medium text-slate-500 truncate">
                {sppTitle}
              </span>
              <div
                title={hideBalances ? undefined : formatRupiah(metrics.sppCollected)}
                className="text-lg xl:text-xl font-extrabold tabular-nums leading-tight truncate"
                style={{ color: cyanColor }}
              >
                {hideBalances ? 'Rp •••••••' : formatRupiah(metrics.sppCollected)}
              </div>
              <div className="text-[11px] text-slate-500 truncate tabular-nums">
                {metrics.sppPct}% dari Target {formatCompactRupiah(metrics.sppTarget)}
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden mt-auto">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${Math.max(metrics.sppCollected > 0 ? 6 : 0, metrics.sppPct)}%`,
                    backgroundColor: cyanColor,
                  }}
                />
              </div>
            </button>

            {/* KPI 3: Total Tabungan Santri */}
            <button
              type="button"
              onClick={() => onOpenSection('tabungan')}
              className="text-left rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] hover:border-slate-300 p-4 flex flex-col gap-2 transition-all"
            >
              <span className="text-[11px] font-medium text-slate-500 truncate">
                Total Tabungan {isTpa ? 'Santri' : 'Siswa'}
              </span>
              <div
                title={hideBalances ? undefined : formatRupiah(metrics.totalTabungan)}
                className="text-lg xl:text-xl font-extrabold text-[#0F2744] tabular-nums leading-tight truncate"
              >
                {hideBalances ? 'Rp •••••••' : formatRupiah(metrics.totalTabungan)}
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                {savingsTotalPendingNote > 0
                  ? `${savingsTotalPendingNote} menunggu validasi`
                  : 'Tabungan Wajib & Harian'}
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden mt-auto">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${metrics.totalTabungan > 0 ? 62 : 0}%`,
                    backgroundColor: navyColor,
                  }}
                />
              </div>
            </button>

            {/* KPI 4: Pengeluaran Bulan Ini */}
            <button
              type="button"
              onClick={() => onOpenSection('kas_tagihan')}
              className="text-left rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] hover:border-slate-300 p-4 flex flex-col gap-2 transition-all"
            >
              <span className="text-[11px] font-medium text-slate-500 truncate">
                Pengeluaran Bulan Ini
              </span>
              <div
                title={hideBalances ? undefined : formatRupiah(metrics.monthOut)}
                className="text-lg xl:text-xl font-extrabold tabular-nums leading-tight truncate"
                style={{ color: orangeColor }}
              >
                {hideBalances ? 'Rp •••••••' : formatRupiah(metrics.monthOut)}
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                Gaji, Operasional &amp; Kegiatan
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden mt-auto">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${
                      metrics.monthIn > 0
                        ? Math.min(100, Math.round((metrics.monthOut / Math.max(metrics.monthIn, metrics.monthOut)) * 100))
                        : metrics.monthOut > 0
                          ? 45
                          : 0
                    }%`,
                    backgroundColor: orangeColor,
                  }}
                />
              </div>
            </button>
          </div>

          {/* 2-Column Charts Row: Donut + Grouped 2-Bar Cashflow */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Left Chart: Pencapaian SPP */}
            <section className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[15px] font-bold text-[#0F2744] truncate">
                  Pencapaian {isTpa ? 'Syahriah' : 'SPP'} {currentMonthLabel}
                </h3>
              </div>

              <div className="flex items-center justify-center sm:justify-between gap-5 my-auto">
                <div
                  className="relative flex items-center justify-center shrink-0"
                  style={{ width: donutSize, height: donutSize }}
                >
                  <svg
                    width={donutSize}
                    height={donutSize}
                    viewBox={`0 0 ${donutSize} ${donutSize}`}
                    className="-rotate-90"
                    aria-label={`Pencapaian ${achievementStats.lunasPct}% Lunas`}
                  >
                    <circle
                      cx={donutSize / 2}
                      cy={donutSize / 2}
                      r={donutRadius}
                      fill="none"
                      stroke="#E5ECF4"
                      strokeWidth={donutStroke}
                    />
                    {achievementStats.lunasPct > 0 && (
                      <circle
                        cx={donutSize / 2}
                        cy={donutSize / 2}
                        r={donutRadius}
                        fill="none"
                        stroke={cyanColor}
                        strokeWidth={donutStroke}
                        strokeDasharray={`${lunasLen} ${donutCirc}`}
                        className="transition-all duration-500 ease-out"
                      />
                    )}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-2xl font-extrabold text-[#0F2744] tabular-nums leading-none">
                      {achievementStats.lunasPct}%
                    </span>
                    <span className="text-[11px] font-medium text-slate-500 mt-1">
                      Lunas
                    </span>
                  </div>
                </div>

                <div className="flex-1 min-w-0 space-y-2.5 text-xs tabular-nums">
                  <div className="flex items-center gap-2 text-[#0F2744] font-semibold">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: cyanColor }}
                    />
                    <span className="truncate">{achievementStats.lunasPct}% Lunas</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-500">
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-200 shrink-0" />
                    <span className="truncate">{achievementStats.belumPct}% Belum Lunas</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-600">
                    <span className="w-2.5 h-2.5 rounded-full bg-sky-500 shrink-0" />
                    <span className="truncate">
                      {achievementStats.lunasStudents} {isTpa ? 'Santri' : 'Siswa'} Lunas
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-600">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#D95338] shrink-0" />
                    <span className="truncate">
                      {achievementStats.unpaidStudents} {isTpa ? 'Santri' : 'Siswa'} Tunggakan
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* Right Chart: Arus Kas Bulanan */}
            <section className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[15px] font-bold text-[#0F2744] truncate">
                  Arus Kas Bulanan
                </h3>
                <button
                  type="button"
                  onClick={() => onOpenSection('kas_tagihan')}
                  className="text-xs font-semibold text-[#0E93B8] hover:text-[#0F2744] whitespace-nowrap shrink-0"
                >
                  Buku Kas
                </button>
              </div>

              <div className="h-[172px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={cashflowChartData}
                    margin={{ top: 8, right: 6, left: -14, bottom: 0 }}
                    barGap={4}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#EEF2F6"
                    />
                    <XAxis
                      dataKey="label"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#64748B', fontSize: 11 }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={formatAxisTick}
                      tick={{ fill: '#94A3B8', fontSize: 11 }}
                    />
                    <Tooltip
                      formatter={(val, name) => [
                        hideBalances ? 'Rp •••••••' : formatRupiah(Number(val ?? 0)),
                        name === 'masuk' ? 'Pemasukan' : 'Pengeluaran',
                      ]}
                      contentStyle={{
                        borderRadius: '12px',
                        borderColor: '#E2E8F0',
                        fontSize: '12px',
                        boxShadow: '0 4px 12px rgba(15,23,42,0.08)',
                      }}
                    />
                    <Bar
                      dataKey="masuk"
                      name="masuk"
                      fill={navyColor}
                      radius={[5, 5, 0, 0]}
                      maxBarSize={26}
                    />
                    <Bar
                      dataKey="keluar"
                      name="keluar"
                      fill={orangeColor}
                      radius={[5, 5, 0, 0]}
                      maxBarSize={26}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="flex items-center justify-center gap-5 text-xs text-slate-600 pt-1">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: navyColor }}
                  />
                  <span>Pemasukan</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: orangeColor }}
                  />
                  <span>Pengeluaran</span>
                </span>
              </div>
            </section>
          </div>

          {/* Konfirmasi & Verifikasi Pembayaran Queue Card */}
          <section className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden">
            <div className="px-5 pt-4 border-b border-slate-100 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[15px] font-bold text-[#0F2744]">
                  Konfirmasi &amp; Verifikasi Pembayaran
                </h3>
                <button
                  type="button"
                  onClick={() => onOpenSection('bukti_transfer')}
                  className="text-xs font-semibold text-[#0E93B8] hover:text-[#0F2744] whitespace-nowrap shrink-0"
                >
                  Semua Bukti
                </button>
              </div>

              <div className="flex items-center gap-5 overflow-x-auto no-scrollbar">
                {(
                  [
                    {
                      id: 'transfer' as QueueTab,
                      label: `Transfer SPP (${pendingTransferBatches.length})`,
                    },
                    {
                      id: 'tunai' as QueueTab,
                      label: `Bayar Tunai (${pendingCashBatches.length})`,
                    },
                    {
                      id: 'tabungan' as QueueTab,
                      label: `Setor Tabungan (${pendingSavings.length})`,
                    },
                  ] as const
                ).map((t) => {
                  const active = queueTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setQueueTab(t.id)}
                      className={`pb-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors tabular-nums ${
                        active
                          ? 'border-[#132E51] text-[#0F2744]'
                          : 'border-transparent text-slate-500 hover:text-[#0F2744]'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="divide-y divide-slate-100">
              {queueTab === 'transfer' &&
                (pendingTransferBatches.length === 0 ? (
                  <div className="px-5 py-7 text-center text-xs text-slate-500">
                    {totalPendingCount === 0
                      ? 'Semua konfirmasi pembayaran sudah diverifikasi.'
                      : 'Tidak ada transfer menunggu verifikasi.'}
                  </div>
                ) : (
                  pendingTransferBatches.slice(0, 6).map((batch) => {
                    const stu = studentMap.get(batch.studentId);
                    const period = batch.items[0]?.month || 'Tagihan';
                    return (
                      <div
                        key={batch.batchKey}
                        className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-[13px] font-bold text-[#0F2744] truncate">
                            {stu?.name ?? 'Santri'}{' '}
                            {stu ? (
                              <span className="font-normal text-slate-500">
                                ({formatClassGroupLabel(stu.classGroup)})
                              </span>
                            ) : null}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5 tabular-nums truncate">
                            {period} · {formatRupiah(batch.totalAmount)} ·{' '}
                            {batch.senderName || 'Transfer'}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {batch.proofImage && (
                            <button
                              type="button"
                              onClick={() => onPreviewTransferProof(batch)}
                              className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap"
                            >
                              Bukti
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onVerifyTransferBatch(batch.billIds)}
                            className="h-8 px-3.5 rounded-lg bg-[#0E93B8] hover:bg-[#0B7C9C] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                          >
                            Verifikasi
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onRejectTransferBatch({
                                billIds: batch.billIds,
                                studentName: stu?.name ?? 'Santri',
                                totalAmount: batch.totalAmount,
                              })
                            }
                            className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap"
                          >
                            Tolak
                          </button>
                        </div>
                      </div>
                    );
                  })
                ))}

              {queueTab === 'tunai' &&
                (pendingCashBatches.length === 0 ? (
                  <div className="px-5 py-7 text-center text-xs text-slate-500">
                    Tidak ada antrean pembayaran tunai di kantor.
                  </div>
                ) : (
                  pendingCashBatches.slice(0, 6).map((batch) => {
                    const stu = studentMap.get(batch.studentId);
                    return (
                      <div
                        key={batch.batchKey}
                        className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-[13px] font-bold text-[#0F2744] truncate">
                            {stu?.name ?? 'Santri'}{' '}
                            {stu ? (
                              <span className="font-normal text-slate-500">
                                ({formatClassGroupLabel(stu.classGroup)})
                              </span>
                            ) : null}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5 tabular-nums truncate">
                            {batch.items.length} item · {formatRupiah(batch.totalAmount)} ·{' '}
                            {formatDateTimeDMY(batch.submittedAt)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onAcceptCashBatch(batch.billIds)}
                          className="h-8 px-3.5 rounded-lg bg-[#0E93B8] hover:bg-[#0B7C9C] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                        >
                          Terima Tunai
                        </button>
                      </div>
                    );
                  })
                ))}

              {queueTab === 'tabungan' &&
                (pendingSavings.length === 0 ? (
                  <div className="px-5 py-7 text-center text-xs text-slate-500">
                    Tidak ada setoran tabungan menunggu validasi.
                  </div>
                ) : (
                  pendingSavings.slice(0, 6).map((tx) => {
                    const stu = studentMap.get(tx.studentId);
                    return (
                      <div
                        key={tx.id}
                        className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-[13px] font-bold text-[#0F2744] truncate">
                            {stu?.name ?? 'Santri'}{' '}
                            {stu ? (
                              <span className="font-normal text-slate-500">
                                ({formatClassGroupLabel(stu.classGroup)})
                              </span>
                            ) : null}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5 tabular-nums truncate">
                            {tx.savingsType} · {formatRupiah(tx.amount)} ·{' '}
                            {formatDateDMY(tx.date)}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {tx.transferProofImage && (
                            <button
                              type="button"
                              onClick={() => onPreviewSavingsProof(tx)}
                              className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap"
                            >
                              Bukti
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onValidateSavings(tx.id)}
                            className="h-8 px-3.5 rounded-lg bg-[#0E93B8] hover:bg-[#0B7C9C] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                          >
                            Validasi
                          </button>
                          <button
                            type="button"
                            onClick={() => onRejectSavings(tx.id)}
                            className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap"
                          >
                            Tolak
                          </button>
                        </div>
                      </div>
                    );
                  })
                ))}
            </div>
          </section>
        </div>

        {/* KOLOM KANAN (~30%): Rincian Rekening & Kas + Aktivitas Terbaru + Tunggakan Terbesar */}
        <div className="space-y-4 min-w-0">
          {/* Rincian Rekening & Kas */}
          <section className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 sm:p-5 space-y-3.5">
            <h3 className="text-[15px] font-bold text-[#0F2744]">
              Rincian Rekening &amp; Kas
            </h3>

            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                  <Building2 className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs text-slate-500 truncate">
                    Kas Operasional ({OFFICIAL_BANK_ACCOUNT.bankName})
                  </div>
                  <div className="text-sm font-bold text-[#0F2744] tabular-nums truncate">
                    {hideBalances ? 'Rp •••••••' : formatRupiah(metrics.operasionalBal)}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-sky-50 text-[#0E93B8] flex items-center justify-center shrink-0">
                  <Banknote className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs text-slate-500 truncate">
                    Kas Kegiatan &amp; Ekskul
                  </div>
                  <div className="text-sm font-bold text-[#0F2744] tabular-nums truncate">
                    {hideBalances ? 'Rp •••••••' : formatRupiah(metrics.kegiatanBal)}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-100 text-[#0F2744] flex items-center justify-center shrink-0">
                  <Coins className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs text-slate-500 truncate">
                    Tabungan Wajib &amp; Harian
                  </div>
                  <div className="text-sm font-bold text-[#0F2744] tabular-nums truncate">
                    {hideBalances ? 'Rp •••••••' : formatRupiah(metrics.tabunganBookBal)}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Aktivitas Transaksi Terbaru */}
          <section className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[15px] font-bold text-[#0F2744] truncate">
                Aktivitas Transaksi Terbaru
              </h3>
              <button
                type="button"
                onClick={() => onOpenSection('kas_tagihan')}
                className="text-xs font-semibold text-[#0E93B8] hover:text-[#0F2744] whitespace-nowrap shrink-0"
              >
                Semua
              </button>
            </div>

            {recentTransactions.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">
                Belum ada transaksi tercatat.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentTransactions.map((tx) => {
                  const isIn = tx.type === 'Masuk';
                  return (
                    <div
                      key={tx.id}
                      className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          {tx.date === todayIso ? 'Hari Ini' : formatDateDMY(tx.date)}
                        </div>
                        <div className="text-[13px] font-medium text-[#0F2744] truncate">
                          {tx.description || tx.category}
                        </div>
                      </div>
                      <div
                        className={`text-xs font-bold tabular-nums whitespace-nowrap shrink-0 ${
                          isIn ? 'text-[#0E93B8]' : 'text-rose-600'
                        }`}
                      >
                        {hideBalances
                          ? '•••'
                          : `${isIn ? '+' : '-'}${formatRupiah(Number(tx.amount) || 0)}`}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Tunggakan SPP Terbesar */}
          <section className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 sm:p-5 space-y-3">
            <h3 className="text-[15px] font-bold text-[#0F2744]">
              Tunggakan {isTpa ? 'Syahriah' : 'SPP'} Terbesar
            </h3>
            <div className="text-xs text-slate-600 tabular-nums">
              Total Tunggakan:{' '}
              <strong className="text-[#0F2744]">
                {hideBalances ? 'Rp •••••••' : formatRupiah(arrearsSummary.total)}
              </strong>{' '}
              ({arrearsSummary.studentCount} {isTpa ? 'Santri' : 'Siswa'})
            </div>

            {arrearsSummary.top.length > 0 && (
              <div className="space-y-2 pt-1 border-t border-slate-100">
                {arrearsSummary.top.map((item) => (
                  <div
                    key={item.studentId}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="text-slate-700 truncate font-medium">
                      {item.name}
                    </span>
                    <span className="font-semibold text-amber-700 tabular-nums whitespace-nowrap shrink-0">
                      {hideBalances ? '•••' : formatRupiah(item.total)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={scrollToUnpaid}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0E93B8] hover:text-[#0F2744] transition-colors pt-1"
            >
              <span>Lihat Daftar Tunggakan</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </section>
        </div>
      </div>

      {/* Daftar Tagihan Belum Lunas (tetap utuh untuk aksi cepat, WA, ekspor Excel & PDF) */}
      <div
        ref={unpaidRef}
        className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden scroll-mt-20"
      >
        <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-[15px] font-bold text-[#0F2744]">
              Tagihan Belum Lunas ({filteredUnpaidBills.length})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              Total: {hideBalances ? 'Rp •••••••' : formatRupiah(arrearsSummary.total)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={unpaidSearch}
                onChange={(e) => setUnpaidSearch(e.target.value)}
                placeholder="Cari nama / tagihan..."
                className="h-8 pl-8 pr-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0E93B8]"
              />
            </div>
            <button
              type="button"
              onClick={handleExportExcel}
              className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>Excel</span>
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5 text-rose-600" />
              <span>PDF</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50/80 text-left text-[11px] font-semibold text-slate-500 border-b border-slate-100">
                <th className="px-5 py-2.5">Siswa</th>
                <th className="px-4 py-2.5">Tagihan</th>
                <th className="px-4 py-2.5">Periode</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Nominal</th>
                <th className="px-5 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredUnpaidBills.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-7 text-center text-xs text-slate-500">
                    Tidak ada tagihan belum lunas saat ini.
                  </td>
                </tr>
              ) : (
                filteredUnpaidBills.slice(0, 15).map((b) => {
                  const stu = studentMap.get(b.studentId);
                  const isVerify = b.status === 'Menunggu Verifikasi Bendahara';
                  const isCash = b.status === 'Bayar Tunai di Kantor (Menunggu Pelunasan)';
                  return (
                    <tr key={b.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-5 py-3">
                        <div className="font-semibold text-[#0F2744] text-[13px] truncate max-w-[180px]">
                          {stu?.name ?? 'Santri'}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {stu ? formatClassGroupLabel(stu.classGroup) : '-'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700 truncate max-w-[180px]">
                        {b.title}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                        {b.month || formatDateDMY(b.dueDate)}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium whitespace-nowrap">
                        <span
                          className={
                            isVerify
                              ? 'text-amber-700'
                              : isCash
                                ? 'text-sky-700'
                                : 'text-rose-600'
                          }
                        >
                          {isVerify ? 'Verif' : isCash ? 'Tunai' : 'Belum'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-[#0F2744] text-xs tabular-nums whitespace-nowrap">
                        {hideBalances ? '•••' : formatRupiah(b.amount)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-1 justify-end">
                          {stu && (
                            <WhatsAppBillReminderButton
                              parentPhone={stu.parentPhone}
                              studentName={stu.name}
                              unit={stu.unit}
                              classGroup={stu.classGroup}
                              billMonth={b.month || formatDateDMY(b.dueDate)}
                              amount={b.amount}
                              onMissingPhone={(msg) =>
                                onPushToast?.('Nomor WA Belum Ada', msg, 'amber')
                              }
                              compact
                            />
                          )}
                          {isVerify ? (
                            <button
                              type="button"
                              onClick={() => onVerifyBill(b.id)}
                              className="h-7 px-2.5 rounded-lg bg-[#0E93B8] hover:bg-[#0B7C9C] text-white text-[11px] font-semibold transition-colors whitespace-nowrap"
                            >
                              Verif
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onMarkPaidCash([b.id])}
                              className="h-7 px-2.5 rounded-lg bg-[#132E51] hover:bg-[#0F2440] text-white text-[11px] font-semibold transition-colors whitespace-nowrap"
                            >
                              Lunas
                            </button>
                          )}
                          {onDeleteBill && (
                            <button
                              type="button"
                              onClick={() => onDeleteBill(b, stu?.name ?? 'Santri')}
                              aria-label="Hapus tagihan"
                              className="h-7 w-7 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
