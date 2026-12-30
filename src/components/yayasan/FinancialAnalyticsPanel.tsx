import React, { useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  FileDown,
  FileSpreadsheet,
  Coins,
  Search,
  Trash2,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import {
  BillCategory,
  BillItem,
  CashbookEntry,
  SavingsTransaction,
  Student,
} from '../../types/school';
import { exportUnpaidBillsExcel } from '../../utils/excelExport';
import {
  formatClassGroupLabel,
  formatDateDMY,
  formatDateID,
  formatLocalISO,
  formatRupiah,
  getTodayISO,
  parseLocalISO,
} from '../../utils/formatters';
import { downloadUnpaidBillsPdf } from '../../utils/reportPdf';
import { isBillUnpaidOrOverdue } from '../../utils/whatsapp';
import { WhatsAppBillReminderButton } from './WhatsAppBillReminderButton';

import { AdaptiveUnitKey } from '../../utils/unitTheme';

export type AnalyticsPeriodMode = 'harian' | 'bulanan' | 'custom';

interface FinancialAnalyticsPanelProps {
  cashbook: CashbookEntry[];
  students: Student[];
  bills: BillItem[];
  savingsTx: SavingsTransaction[];
  roleLabel: string;
  unitFilter?: AdaptiveUnitKey;
  onMarkPaidCash?: (billIds: string[]) => void;
  onVerifyBill?: (billId: string) => void;
  onDeleteBill?: (bill: BillItem, studentName: string) => void;
}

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

function formatMonthMeta(monthKey: string, isCurrent: boolean): { id: string; label: string; short: string } {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) {
    return { id: monthKey, label: monthKey, short: monthKey };
  }
  const year = Number(match[1]);
  const monthIdx = Math.max(0, Math.min(11, Number(match[2]) - 1));
  const fullName = MONTH_NAMES_ID[monthIdx];
  const shortName = MONTH_SHORT_ID[monthIdx];
  return {
    id: monthKey,
    label: isCurrent ? `${fullName} ${year} (Bulan Berjalan)` : `${fullName} ${year}`,
    short: isCurrent ? `${shortName} (Live)` : shortName,
  };
}

function getRecentMonthKeys(currentMonthKey: string, count = 6): string[] {
  const match = /^(\d{4})-(\d{2})$/.exec(currentMonthKey);
  const now = new Date();
  const baseYear = match ? Number(match[1]) : now.getFullYear();
  const baseMonthIdx = match ? Number(match[2]) - 1 : now.getMonth();
  const keys: string[] = [];
  for (let offset = 0; offset < count; offset += 1) {
    const d = new Date(baseYear, baseMonthIdx - offset, 1);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    keys.push(`${yyyy}-${mm}`);
  }
  return keys;
}

export const FinancialAnalyticsPanel: React.FC<FinancialAnalyticsPanelProps> = ({
  cashbook,
  students,
  bills,
  savingsTx,
  roleLabel,
  unitFilter = 'ALL',
  onMarkPaidCash,
  onVerifyBill,
  onDeleteBill,
}) => {
  const { pushToast, validatePendingSavings } = useSchool();
  const liveTodayISO = useMemo(() => getTodayISO(), []);
  const currentMonthKey = liveTodayISO.slice(0, 7);
  const currentMonthStartISO = `${currentMonthKey}-01`;
  const sevenDaysAgoISO = useMemo(() => {
    const base = parseLocalISO(liveTodayISO) ?? new Date();
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() - 6);
    return formatLocalISO(d);
  }, [liveTodayISO]);
  const currentMonthShort = useMemo(() => {
    const idx = Math.max(0, Math.min(11, Number(currentMonthKey.slice(5, 7)) - 1));
    return MONTH_SHORT_ID[idx];
  }, [currentMonthKey]);

  const monthOptions = useMemo(() => {
    const rollingKeys = getRecentMonthKeys(currentMonthKey, 6);
    const keySet = new Set<string>(rollingKeys);
    for (const c of cashbook) {
      if (typeof c.date === 'string' && /^\d{4}-\d{2}/.test(c.date)) {
        keySet.add(c.date.slice(0, 7));
      }
    }
    const sortedKeys = Array.from(keySet).sort((a, b) => (a > b ? -1 : 1));
    const options = sortedKeys.map((k) => formatMonthMeta(k, k === currentMonthKey));
    const oldest = sortedKeys[sortedKeys.length - 1] || currentMonthKey;
    const newest = sortedKeys[0] || currentMonthKey;
    const oldestMeta = formatMonthMeta(oldest, false);
    const newestMeta = formatMonthMeta(newest, false);
    options.push({
      id: 'all',
      label: `Semua Periode (${oldestMeta.short} ${oldest.slice(0, 4)} – ${newestMeta.short} ${newest.slice(0, 4)})`,
      short: 'Semua',
    });
    return options;
  }, [currentMonthKey, cashbook]);

  const [periodMode, setPeriodMode] = useState<AnalyticsPeriodMode>('bulanan');
  const [selectedDate, setSelectedDate] = useState<string>(liveTodayISO);
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthKey);
  const [customStart, setCustomStart] = useState<string>(currentMonthStartISO);
  const [customEnd, setCustomEnd] = useState<string>(liveTodayISO);
  const [unpaidCategoryFilter, setUnpaidCategoryFilter] = useState<'Semua' | BillCategory>('Semua');
  const [unpaidSearch, setUnpaidSearch] = useState<string>('');
  const [activeKpi, setActiveKpi] = useState<
    'arus-bersih' | 'pemasukan' | 'pengeluaran' | 'tabungan' | 'unpaid' | null
  >(null);
  const [showPendingSavingsModal, setShowPendingSavingsModal] = useState(false);
  const [hideBalance, setHideBalance] = useState(false);
  const unpaidSectionRef = useRef<HTMLDivElement | null>(null);

  const handleKpiSelect = (
    kpi: 'arus-bersih' | 'pemasukan' | 'pengeluaran' | 'tabungan' | 'unpaid'
  ) => {
    if (kpi === 'unpaid') {
      setActiveKpi((prev) => (prev === 'unpaid' ? null : 'unpaid'));
      setUnpaidCategoryFilter('Semua');
      setUnpaidSearch('');
      unpaidSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    setActiveKpi((prev) => (prev === kpi ? null : kpi));
  };

  // Recent distinct dates available in cashbook for quick 1-tap inspection in Harian mode
  const quickDates = useMemo(() => {
    const unique = Array.from(new Set([liveTodayISO, ...cashbook.map((c) => c.date)]));
    return unique.sort((a, b) => (a > b ? -1 : 1)).slice(0, 5);
  }, [cashbook, liveTodayISO]);

  // Overall live trust savings balances (always separated from operational cash)
  const currentTrustTotals = useMemo(() => {
    const totalTabWajib = students.reduce((s, st) => s + st.mandatorySavingsBalance, 0);
    const totalTabHarian = students.reduce((s, st) => s + st.dailySavingsBalance, 0);
    return {
      totalTabWajib,
      totalTabHarian,
      totalTitipan: totalTabWajib + totalTabHarian,
    };
  }, [students]);

  const studentMap = useMemo(() => {
    const map = new Map<string, Student>();
    for (const s of students) map.set(s.id, s);
    return map;
  }, [students]);

  const unpaidBillsAll = useMemo(() => {
    return bills
      .filter((b) => b.status !== 'Lunas')
      .sort((a, b) => (a.dueDate > b.dueDate ? 1 : -1));
  }, [bills]);

  const unpaidBillsSummary = useMemo(() => {
    const belumLunas = unpaidBillsAll.filter((b) => b.status === 'Belum Lunas');
    const menunggu = unpaidBillsAll.filter(
      (b) =>
        b.status === 'Menunggu Verifikasi Bendahara' ||
        b.status === 'Bayar Tunai di Kantor (Menunggu Pelunasan)'
    );
    const uniqueStudents = new Set(unpaidBillsAll.map((b) => b.studentId));
    return {
      count: unpaidBillsAll.length,
      total: unpaidBillsAll.reduce((sum, b) => sum + b.amount, 0),
      belumLunasCount: belumLunas.length,
      belumLunasTotal: belumLunas.reduce((sum, b) => sum + b.amount, 0),
      menungguCount: menunggu.length,
      menungguTotal: menunggu.reduce((sum, b) => sum + b.amount, 0),
      studentCount: uniqueStudents.size,
    };
  }, [unpaidBillsAll]);

  const filteredUnpaidBills = useMemo(() => {
    const q = unpaidSearch.trim().toLowerCase();
    return unpaidBillsAll.filter((b) => {
      const stu = studentMap.get(b.studentId);
      const matchCategory =
        unpaidCategoryFilter === 'Semua' || b.category === unpaidCategoryFilter;
      const matchQuery =
        !q ||
        (stu?.name.toLowerCase().includes(q) ?? false) ||
        (stu?.classGroup.toLowerCase().includes(q) ?? false) ||
        b.title.toLowerCase().includes(q) ||
        b.month.toLowerCase().includes(q);
      return matchCategory && matchQuery;
    });
  }, [unpaidBillsAll, unpaidCategoryFilter, unpaidSearch, studentMap]);

  const filteredUnpaidTotal = useMemo(
    () => filteredUnpaidBills.reduce((sum, b) => sum + b.amount, 0),
    [filteredUnpaidBills]
  );

  const pendingSavingsList = useMemo(
    () => savingsTx.filter((t) => t.validationStatus === 'Menunggu Validasi'),
    [savingsTx]
  );
  const pendingSavingsCount = pendingSavingsList.length;

  // Period-filtered cashbook entries (used for Harian, Custom, and Bulanan)
  const periodCashbook = useMemo(() => {
    if (periodMode === 'harian') {
      return cashbook.filter((c) => c.date === selectedDate);
    }
    if (periodMode === 'custom') {
      const start = customStart <= customEnd ? customStart : customEnd;
      const end = customStart <= customEnd ? customEnd : customStart;
      return cashbook.filter((c) => c.date >= start && c.date <= end);
    }
    if (selectedMonth === 'all') {
      return cashbook;
    }
    return cashbook.filter((c) => c.date.startsWith(selectedMonth));
  }, [cashbook, periodMode, selectedDate, selectedMonth, customStart, customEnd]);

  // Period-level KPI metrics — dihitung murni dari transaksi Buku Kas nyata
  const periodSummary = useMemo(() => {
    // Live calculation from periodCashbook (Harian, Bulanan, Custom, atau Semua Bulan)
    let sppMasuk = 0;
    let kegMasuk = 0;
    let eksMasuk = 0;
    let tabWajibMasuk = 0;
    let tabHarianMasuk = 0;
    let opsKeluar = 0;
    let kegKeluar = 0;

    for (const c of periodCashbook) {
      if (c.type === 'Masuk') {
        if (c.category === 'SPP' || c.category === 'Syahriah TPA') sppMasuk += c.amount;
        if (c.category === 'Uang Kegiatan') kegMasuk += c.amount;
        if (c.category === 'Uang Ekskul') eksMasuk += c.amount;
        if (c.category === 'Tabungan Wajib') tabWajibMasuk += c.amount;
        if (c.category === 'Tabungan Harian') tabHarianMasuk += c.amount;
      } else {
        if (c.category === 'Uang Kegiatan') kegKeluar += c.amount;
        else opsKeluar += c.amount;
      }
    }

    const totalPendidikanMasuk = sppMasuk + kegMasuk + eksMasuk;
    const totalPengeluaran = opsKeluar + kegKeluar;

    return {
      sppMasuk,
      kegMasuk,
      eksMasuk,
      opsKeluar,
      kegKeluar,
      totalPendidikanMasuk,
      totalPengeluaran,
      saldoKasPeriode: totalPendidikanMasuk - totalPengeluaran,
      tabWajibMasuk,
      tabHarianMasuk,
      txCount: periodCashbook.length,
    };
  }, [periodCashbook]);

  interface BarChartPoint {
    label: string;
    spp?: number;
    kegiatan?: number;
    ekskul?: number;
    pengeluaran?: number;
    masuk?: number;
    keluar?: number;
  }

  // BarChart dataset adapted to Harian / Bulanan / Custom
  const barChartData: BarChartPoint[] = useMemo(() => {
    if (periodMode === 'bulanan') {
      const targetKeys =
        selectedMonth === 'all' || selectedMonth === currentMonthKey
          ? getRecentMonthKeys(currentMonthKey, 6).reverse()
          : [selectedMonth];

      return targetKeys.map((monthKey): BarChartPoint => {
        const meta = formatMonthMeta(monthKey, monthKey === currentMonthKey);
        const entries = cashbook.filter((c) => c.date.startsWith(monthKey));
        let spp = 0;
        let kegiatan = 0;
        let ekskul = 0;
        let pengeluaran = 0;
        for (const c of entries) {
          if (c.type === 'Masuk') {
            if (c.category === 'SPP' || c.category === 'Syahriah TPA') spp += c.amount;
            if (c.category === 'Uang Kegiatan') kegiatan += c.amount;
            if (c.category === 'Uang Ekskul') ekskul += c.amount;
          } else {
            pengeluaran += c.amount;
          }
        }
        return {
          label: meta.short,
          spp,
          kegiatan,
          ekskul,
          pengeluaran,
        };
      });
    }

    if (periodMode === 'harian') {
      const categories = [
        'SPP',
        'Uang Kegiatan',
        'Uang Ekskul',
        'Tabungan Wajib',
        'Tabungan Harian',
        'Operasional',
        'ATK',
        'Konsumsi',
      ] as const;
      return categories.map((cat): BarChartPoint => {
        const masuk = periodCashbook
          .filter((c) => c.category === cat && c.type === 'Masuk')
          .reduce((s, c) => s + c.amount, 0);
        const keluar = periodCashbook
          .filter((c) => c.category === cat && c.type === 'Keluar')
          .reduce((s, c) => s + c.amount, 0);
        return {
          label: cat.replace('Tabungan ', 'Tab. ').replace('Uang ', ''),
          masuk,
          keluar,
        };
      });
    }

    // Custom date range: group cashbook entries chronologically by date
    const byDate = new Map<
      string,
      { label: string; spp: number; kegiatan: number; ekskul: number; pengeluaran: number }
    >();
    const sorted = [...periodCashbook].sort((a, b) => (a.date > b.date ? 1 : -1));
    for (const c of sorted) {
      const shortDate = formatDateDMY(c.date);
      const existing = byDate.get(c.date) ?? {
        label: shortDate,
        spp: 0,
        kegiatan: 0,
        ekskul: 0,
        pengeluaran: 0,
      };
      if (c.type === 'Masuk') {
        if (c.category === 'SPP') existing.spp += c.amount;
        if (c.category === 'Uang Kegiatan') existing.kegiatan += c.amount;
        if (c.category === 'Uang Ekskul') existing.ekskul += c.amount;
      } else {
        existing.pengeluaran += c.amount;
      }
      byDate.set(c.date, existing);
    }
    return Array.from(byDate.values());
  }, [periodMode, selectedMonth, currentMonthKey, cashbook, periodCashbook]);

  // Fund Separation Pie Chart (strictly separating operational/educational funds vs student savings trust)
  const fundSeparationData = useMemo(() => {
    const isRangeOrDaily = periodMode === 'harian' || periodMode === 'custom';
    return [
      {
        name: 'Kas Operasional & SPP',
        value: Math.max(periodSummary.sppMasuk - periodSummary.opsKeluar, 0),
        color: '#0EA5E9',
      },
      {
        name: 'Dana Kegiatan & Ekskul',
        value: Math.max(periodSummary.kegMasuk + periodSummary.eksMasuk - periodSummary.kegKeluar, 0),
        color: '#FBBF24',
      },
      {
        name: isRangeOrDaily ? 'Setoran Tabungan Wajib (Periode)' : 'Titipan Tabungan Wajib',
        value: isRangeOrDaily ? periodSummary.tabWajibMasuk : currentTrustTotals.totalTabWajib,
        color: '#14B8A6',
      },
      {
        name: isRangeOrDaily ? 'Setoran Tabungan Harian (Periode)' : 'Titipan Tabungan Harian',
        value: isRangeOrDaily ? periodSummary.tabHarianMasuk : currentTrustTotals.totalTabHarian,
        color: '#38BDF8',
      },
    ];
  }, [periodMode, periodSummary, currentTrustTotals]);

  const periodCaption = useMemo(() => {
    if (periodMode === 'harian') return `Harian · ${formatDateID(selectedDate)}`;
    if (periodMode === 'custom') {
      const start = customStart <= customEnd ? customStart : customEnd;
      const end = customStart <= customEnd ? customEnd : customStart;
      return `Custom · ${formatDateID(start)} – ${formatDateID(end)}`;
    }
    return monthOptions.find((m) => m.id === selectedMonth)?.label ?? 'Bulanan';
  }, [periodMode, selectedDate, selectedMonth, customStart, customEnd, monthOptions]);

  const hasPieValue = fundSeparationData.some((d) => d.value > 0);

  // CMS Finance-style 2-bar cashflow comparison (Masuk vs Keluar)
  const cashflowCompareData = useMemo(() => {
    if (periodMode === 'bulanan') {
      const targetKeys =
        selectedMonth === 'all' || selectedMonth === currentMonthKey
          ? getRecentMonthKeys(currentMonthKey, 6).reverse()
          : [selectedMonth];

      return targetKeys.map((monthKey) => {
        const meta = formatMonthMeta(monthKey, false);
        const entries = cashbook.filter((c) => c.date.startsWith(monthKey));
        let masuk = 0;
        let keluar = 0;
        for (const c of entries) {
          if (c.type === 'Masuk') {
            if (
              c.category === 'SPP' ||
              c.category === 'Syahriah TPA' ||
              c.category === 'Uang Kegiatan' ||
              c.category === 'Uang Ekskul'
            ) {
              masuk += c.amount;
            }
          } else {
            keluar += c.amount;
          }
        }
        return {
          label: `${meta.short} '${monthKey.slice(2, 4)}`,
          masuk,
          keluar,
        };
      });
    }
    if (periodMode === 'harian') {
      return barChartData.map((d) => ({
        label: d.label,
        masuk: d.masuk ?? 0,
        keluar: d.keluar ?? 0,
      }));
    }
    return barChartData.map((d) => ({
      label: d.label,
      masuk: (d.spp ?? 0) + (d.kegiatan ?? 0) + (d.ekskul ?? 0),
      keluar: d.pengeluaran ?? 0,
    }));
  }, [periodMode, selectedMonth, currentMonthKey, cashbook, barChartData]);

  // Stacked bill status stats (Lunas / Menunggu / Belum)
  const billStatusStats = useMemo(() => {
    const total = bills.length;
    const lunas = bills.filter((b) => b.status === 'Lunas').length;
    const menunggu = bills.filter(
      (b) =>
        b.status === 'Menunggu Verifikasi Bendahara' ||
        b.status === 'Bayar Tunai di Kantor (Menunggu Pelunasan)'
    ).length;
    const belum = Math.max(total - lunas - menunggu, 0);
    const pct = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0);
    return {
      total,
      lunas,
      menunggu,
      belum,
      lunasPct: pct(lunas),
      menungguPct: pct(menunggu),
      belumPct: pct(belum),
    };
  }, [bills]);

  // Today cash-in footnote for Card 2
  const todayCashIn = useMemo(() => {
    let sum = 0;
    for (const c of cashbook) {
      if (
        c.date === liveTodayISO &&
        c.type === 'Masuk' &&
        (c.category === 'SPP' ||
          c.category === 'Syahriah TPA' ||
          c.category === 'Uang Kegiatan' ||
          c.category === 'Uang Ekskul')
      ) {
        sum += c.amount;
      }
    }
    return sum;
  }, [cashbook, liveTodayISO]);

  // Compact bottom summary table (per Unit when ALL, per Class when filtered to RA/TPA)
  const unitOrClassSummary = useMemo(() => {
    const activeStudents = students.filter((s) => !s.archived && s.status === 'Aktif');
    if (unitFilter === 'ALL') {
      const units: Array<{ key: 'RA' | 'TPA'; label: string }> = [
        { key: 'RA', label: 'Unit RA' },
        { key: 'TPA', label: 'Unit TPA' },
      ];
      return units.map((u) => {
        const unitStu = activeStudents.filter((s) => s.unit === u.key);
        const unitStuIds = new Set(unitStu.map((s) => s.id));
        const masuk = periodCashbook
          .filter((c) => {
            if (c.type !== 'Masuk') return false;
            if (u.key === 'TPA') return c.unit === 'TPA' || c.category === 'Syahriah TPA';
            return (
              c.unit === 'RA' ||
              (!c.unit &&
                (c.category === 'SPP' ||
                  c.category === 'Uang Ekskul' ||
                  c.category === 'Uang Kegiatan'))
            );
          })
          .reduce((s, c) => s + c.amount, 0);
        const tunggakan = bills
          .filter((b) => b.status !== 'Lunas' && (b.unit === u.key || unitStuIds.has(b.studentId)))
          .reduce((s, b) => s + b.amount, 0);
        const lunas = bills.filter(
          (b) => b.status === 'Lunas' && (b.unit === u.key || unitStuIds.has(b.studentId))
        ).length;
        const total = bills.filter((b) => b.unit === u.key || unitStuIds.has(b.studentId)).length;
        return {
          key: u.key,
          badge: u.key,
          label: u.label,
          studentCount: unitStu.length,
          masuk,
          tunggakan,
          rate: total > 0 ? Math.round((lunas / total) * 100) : 0,
        };
      });
    }

    const byClass = new Map<string, Student[]>();
    for (const s of activeStudents) {
      const list = byClass.get(s.classGroup) ?? [];
      list.push(s);
      byClass.set(s.classGroup, list);
    }
    return Array.from(byClass.entries())
      .map(([cg, list]) => {
        const ids = new Set(list.map((s) => s.id));
        const classBills = bills.filter((b) => ids.has(b.studentId));
        const paidBills = classBills.filter((b) => b.status === 'Lunas');
        const unpaidBills = classBills.filter((b) => b.status !== 'Lunas');
        const masuk = paidBills.reduce((s, b) => s + b.amount, 0);
        const tunggakan = unpaidBills.reduce((s, b) => s + b.amount, 0);
        return {
          key: cg,
          badge: unitFilter,
          label: formatClassGroupLabel(cg),
          studentCount: list.length,
          masuk,
          tunggakan,
          rate: classBills.length > 0 ? Math.round((paidBills.length / classBills.length) * 100) : 0,
        };
      })
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [students, bills, periodCashbook, unitFilter]);

  const heroCardBg =
    unitFilter === 'RA'
      ? 'bg-gradient-to-br from-[#1B3B6F] via-[#15315E] to-[#0E2448]'
      : unitFilter === 'TPA'
        ? 'bg-gradient-to-br from-[#0F766E] via-[#0D655F] to-[#0B4F4A]'
        : 'bg-gradient-to-br from-[#0F766E] via-[#115E59] to-[#134E4A]';

  const activePeriodPillClass =
    unitFilter === 'RA'
      ? 'bg-[#1B3B6F] text-white'
      : 'bg-[#0F766E] text-white';

  const verifyQueueTotal = unpaidBillsSummary.menungguCount + pendingSavingsCount;
  const hasCashflowData = cashflowCompareData.some((d) => d.masuk > 0 || d.keluar > 0);
  const shortFundLabel = (name: string) =>
    name
      .replace('Kas Operasional & SPP', 'Operasional')
      .replace('Dana Kegiatan & Ekskul', 'Kegiatan')
      .replace('Setoran Tabungan Wajib (Periode)', 'Tab. Wajib')
      .replace('Setoran Tabungan Harian (Periode)', 'Tab. Harian')
      .replace('Titipan Tabungan Wajib', 'Tab. Wajib')
      .replace('Titipan Tabungan Harian', 'Tab. Harian');

  return (
    <section className="space-y-5">
      {/* Compact Period Switch Bar (CMS Finance top strip) */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-white border border-slate-200/80">
          {(
            [
              { id: 'harian', label: 'Harian', icon: Calendar },
              { id: 'bulanan', label: 'Bulanan', icon: CalendarDays },
              { id: 'custom', label: 'Custom', icon: CalendarRange },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = periodMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPeriodMode(tab.id)}
                className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  active
                    ? activePeriodPillClass
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {periodMode === 'harian' && (
            <>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-slate-800 text-xs font-mono-num focus:outline-none focus:ring-2 focus:ring-teal-500/30"
              />
              {quickDates.slice(0, 2).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setSelectedDate(d)}
                  className={`h-9 px-2.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                    selectedDate === d
                      ? activePeriodPillClass
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {d === liveTodayISO ? 'Hari Ini' : `${d.slice(8, 10)}/${d.slice(5, 7)}`}
                </button>
              ))}
            </>
          )}

          {periodMode === 'bulanan' && (
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-slate-800 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500/30"
            >
              {monthOptions.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.id === 'all' ? 'Semua Periode' : m.label.replace(' (Bulan Berjalan)', '')}
                </option>
              ))}
            </select>
          )}

          {periodMode === 'custom' && (
            <>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="h-9 px-2.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-xs font-mono-num focus:outline-none focus:ring-2 focus:ring-teal-500/30"
              />
              <span className="text-slate-400 text-xs">–</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="h-9 px-2.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-xs font-mono-num focus:outline-none focus:ring-2 focus:ring-teal-500/30"
              />
              <button
                type="button"
                onClick={() => {
                  setCustomStart(sevenDaysAgoISO);
                  setCustomEnd(liveTodayISO);
                }}
                className="h-9 px-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold whitespace-nowrap"
              >
                7 Hr
              </button>
              <button
                type="button"
                onClick={() => {
                  setCustomStart(currentMonthStartISO);
                  setCustomEnd(liveTodayISO);
                }}
                className="h-9 px-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold whitespace-nowrap"
              >
                {currentMonthShort}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setHideBalance((prev) => !prev)}
            aria-label={hideBalance ? 'Tampilkan nominal' : 'Sembunyikan nominal'}
            title={hideBalance ? 'Tampilkan nominal' : 'Sembunyikan nominal'}
            className="h-9 w-9 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 flex items-center justify-center shrink-0 transition-colors"
          >
            {hideBalance ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* CMS Finance 4-Column KPI Strip */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Card 1: Highlight Gradient Hero KPI */}
        <button
          type="button"
          aria-pressed={activeKpi === 'arus-bersih'}
          onClick={() => handleKpiSelect('arus-bersih')}
          className={`rounded-2xl ${heroCardBg} text-white p-5 text-left flex flex-col justify-between min-h-[126px] transition-all hover:brightness-105 ${
            activeKpi === 'arus-bersih' ? 'ring-2 ring-offset-2 ring-teal-500' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-white/80">Saldo Kas</span>
            <Wallet className="w-4 h-4 text-white/70 shrink-0" />
          </div>
          <div className="font-mono-num text-xl sm:text-2xl font-bold tracking-tight truncate mt-2">
            {hideBalance ? 'Rp ••••••••' : formatRupiah(periodSummary.saldoKasPeriode)}
          </div>
          <div className="text-[11px] text-white/70 mt-2 tabular-nums">
            {periodSummary.txCount} transaksi · {roleLabel.split('·')[0].trim()}
          </div>
        </button>

        {/* Card 2: Pemasukan */}
        <button
          type="button"
          aria-pressed={activeKpi === 'pemasukan'}
          onClick={() => handleKpiSelect('pemasukan')}
          className={`rounded-2xl bg-white border p-5 text-left flex flex-col justify-between min-h-[126px] transition-colors ${
            activeKpi === 'pemasukan'
              ? 'border-teal-400 ring-2 ring-teal-500/15'
              : 'border-slate-200/80 hover:border-teal-300'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">Pemasukan</span>
            <TrendingUp className="w-4 h-4 text-teal-600 shrink-0" />
          </div>
          <div className="font-mono-num text-xl sm:text-2xl font-bold text-slate-900 tracking-tight truncate mt-2">
            {hideBalance ? 'Rp •••••' : formatRupiah(periodSummary.totalPendidikanMasuk)}
          </div>
          <div className="text-[11px] text-slate-500 mt-2 tabular-nums truncate">
            Hari ini: {hideBalance ? '•••' : formatRupiah(todayCashIn)}
          </div>
        </button>

        {/* Card 3: Tunggakan */}
        <button
          type="button"
          aria-pressed={activeKpi === 'unpaid'}
          onClick={() => handleKpiSelect('unpaid')}
          className={`rounded-2xl bg-white border p-5 text-left flex flex-col justify-between min-h-[126px] transition-colors ${
            activeKpi === 'unpaid'
              ? 'border-amber-400 ring-2 ring-amber-500/15'
              : 'border-slate-200/80 hover:border-amber-300'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">Tunggakan</span>
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
          </div>
          <div className="font-mono-num text-xl sm:text-2xl font-bold text-slate-900 tracking-tight truncate mt-2">
            {hideBalance ? 'Rp •••••' : formatRupiah(unpaidBillsSummary.total)}
          </div>
          <div className="text-[11px] text-slate-500 mt-2 tabular-nums">
            {unpaidBillsSummary.studentCount} siswa · {unpaidBillsSummary.belumLunasCount} item
          </div>
        </button>

        {/* Card 4: Verifikasi */}
        <button
          type="button"
          aria-pressed={activeKpi === 'tabungan'}
          onClick={() =>
            pendingSavingsCount > 0
              ? setShowPendingSavingsModal(true)
              : handleKpiSelect('tabungan')
          }
          className={`rounded-2xl bg-white border p-5 text-left flex flex-col justify-between min-h-[126px] transition-colors ${
            activeKpi === 'tabungan'
              ? 'border-sky-400 ring-2 ring-sky-500/15'
              : 'border-slate-200/80 hover:border-sky-300'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">Verifikasi</span>
            {verifyQueueTotal > 0 ? (
              <Clock className="w-4 h-4 text-amber-600 shrink-0" />
            ) : (
              <Coins className="w-4 h-4 text-sky-600 shrink-0" />
            )}
          </div>
          <div className="flex items-baseline gap-1.5 mt-2">
            <span className="font-mono-num text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              {verifyQueueTotal}
            </span>
            <span className="text-xs font-medium text-slate-500">antrean</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-2 tabular-nums truncate">
            Tabungan: {hideBalance ? '•••' : formatRupiah(currentTrustTotals.totalTitipan)}
          </div>
        </button>
      </div>

      {/* Interactive Drill-Down Detail Panel when KPI Card 1-4 is clicked */}
      {activeKpi && activeKpi !== 'unpaid' && (
        <div className="rounded-2xl bg-white border border-sky-200 shadow-sm overflow-hidden">
          <div className="px-5 py-3.5 bg-sky-50/70 border-b border-sky-100 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {activeKpi === 'arus-bersih' &&
                  `Rincian Arus Bersih Kas (${periodCaption})`}
                {activeKpi === 'pemasukan' &&
                  `Rincian Pemasukan SPP, Kegiatan & Ekskul (${periodCaption})`}
                {activeKpi === 'pengeluaran' &&
                  `Rincian Pengeluaran Yayasan (${periodCaption})`}
                {activeKpi === 'tabungan' &&
                  'Rincian Saldo Titipan Tabungan Santri (Wajib & Harian)'}
              </h3>
              <p className="text-xs text-slate-500">
                {activeKpi === 'tabungan'
                  ? 'Dana titipan tabungan dikelola terpisah dari kas operasional yayasan.'
                  : 'Klik kembali kartu ringkasan atau tombol tutup untuk menyembunyikan rincian ini.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveKpi(null)}
              className="min-h-[34px] px-3 py-1 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-600 flex items-center gap-1 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
              <span>Tutup</span>
            </button>
          </div>

          {activeKpi === 'tabungan' ? (
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-xl bg-teal-50/70 border border-teal-200 p-3.5">
                  <div className="text-[11px] font-medium text-teal-800">
                    Total Tabungan Wajib
                  </div>
                  <div className="text-lg font-mono-num font-bold text-teal-700 mt-1">
                    {formatRupiah(currentTrustTotals.totalTabWajib)}
                  </div>
                </div>
                <div className="rounded-xl bg-sky-50/70 border border-sky-200 p-3.5">
                  <div className="text-[11px] font-medium text-sky-800">
                    Total Tabungan Harian
                  </div>
                  <div className="text-lg font-mono-num font-bold text-sky-700 mt-1">
                    {formatRupiah(currentTrustTotals.totalTabHarian)}
                  </div>
                </div>
                <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3.5">
                  <div className="text-[11px] font-medium text-amber-800">
                    Titipan Guru Menunggu Validasi
                  </div>
                  <div className="text-lg font-mono-num font-bold text-amber-700 mt-1">
                    {pendingSavingsCount} setoran
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto max-h-72 overflow-y-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-2.5 px-4 font-semibold">Nama Santri</th>
                      <th className="py-2.5 px-4 font-semibold">Kelompok</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Tab. Wajib</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Tab. Harian</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Total Titipan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {[...students]
                      .sort(
                        (a, b) =>
                          b.mandatorySavingsBalance +
                          b.dailySavingsBalance -
                          (a.mandatorySavingsBalance + a.dailySavingsBalance)
                      )
                      .map((st) => (
                        <tr key={st.id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-4 font-semibold text-slate-900">
                            {st.name}
                          </td>
                          <td className="py-2.5 px-4 text-sky-700 font-medium">
                            {formatClassGroupLabel(st.classGroup)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono-num text-teal-700">
                            {formatRupiah(st.mandatorySavingsBalance)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono-num text-sky-700">
                            {formatRupiah(st.dailySavingsBalance)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono-num font-bold text-slate-900">
                            {formatRupiah(
                              st.mandatorySavingsBalance + st.dailySavingsBalance
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {activeKpi === 'arus-bersih' && (
                  <>
                    <div className="rounded-xl bg-teal-50/70 border border-teal-200 p-3.5">
                      <div className="text-[11px] font-medium text-teal-800">
                        Total Pemasukan Pendidikan
                      </div>
                      <div className="text-lg font-mono-num font-bold text-teal-700 mt-1">
                        {formatRupiah(periodSummary.totalPendidikanMasuk)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-rose-50/70 border border-rose-200 p-3.5">
                      <div className="text-[11px] font-medium text-rose-800">
                        Total Pengeluaran Yayasan
                      </div>
                      <div className="text-lg font-mono-num font-bold text-rose-600 mt-1">
                        {formatRupiah(periodSummary.totalPengeluaran)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-sky-50/70 border border-sky-200 p-3.5">
                      <div className="text-[11px] font-medium text-sky-800">
                        Surplus / Arus Bersih Kas
                      </div>
                      <div className="text-lg font-mono-num font-bold text-sky-700 mt-1">
                        {formatRupiah(periodSummary.saldoKasPeriode)}
                      </div>
                    </div>
                  </>
                )}

                {activeKpi === 'pemasukan' && (
                  <>
                    <div className="rounded-xl bg-sky-50/70 border border-sky-200 p-3.5">
                      <div className="text-[11px] font-medium text-sky-800">
                        SPP / Syahriah
                      </div>
                      <div className="text-lg font-mono-num font-bold text-sky-700 mt-1">
                        {formatRupiah(periodSummary.sppMasuk)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3.5">
                      <div className="text-[11px] font-medium text-amber-800">
                        Uang Kegiatan
                      </div>
                      <div className="text-lg font-mono-num font-bold text-amber-700 mt-1">
                        {formatRupiah(periodSummary.kegMasuk)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-teal-50/70 border border-teal-200 p-3.5">
                      <div className="text-[11px] font-medium text-teal-800">
                        Uang Ekskul
                      </div>
                      <div className="text-lg font-mono-num font-bold text-teal-700 mt-1">
                        {formatRupiah(periodSummary.eksMasuk)}
                      </div>
                    </div>
                  </>
                )}

                {activeKpi === 'pengeluaran' && (
                  <>
                    <div className="rounded-xl bg-rose-50/70 border border-rose-200 p-3.5">
                      <div className="text-[11px] font-medium text-rose-800">
                        Belanja Operasional
                      </div>
                      <div className="text-lg font-mono-num font-bold text-rose-600 mt-1">
                        {formatRupiah(periodSummary.opsKeluar)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3.5">
                      <div className="text-[11px] font-medium text-amber-800">
                        Biaya Kegiatan Santri
                      </div>
                      <div className="text-lg font-mono-num font-bold text-amber-700 mt-1">
                        {formatRupiah(periodSummary.kegKeluar)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                      <div className="text-[11px] font-medium text-slate-600">
                        Total Pengeluaran Periode
                      </div>
                      <div className="text-lg font-mono-num font-bold text-slate-900 mt-1">
                        {formatRupiah(periodSummary.totalPengeluaran)}
                      </div>
                    </div>
                  </>
                )}
              </div>

              {(() => {
                const matchingEntries = periodCashbook.filter((c) => {
                  if (activeKpi === 'pemasukan') {
                    return (
                      c.type === 'Masuk' &&
                      (c.category === 'SPP' ||
                        c.category === 'Uang Kegiatan' ||
                        c.category === 'Uang Ekskul')
                    );
                  }
                  if (activeKpi === 'pengeluaran') {
                    return c.type === 'Keluar';
                  }
                  return (
                    c.category !== 'Tabungan Wajib' && c.category !== 'Tabungan Harian'
                  );
                });

                if (matchingEntries.length === 0) {
                  return (
                    <div className="rounded-xl bg-slate-50 border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                      Tidak ada transaksi Buku Kas Umum pada filter periode ini.
                    </div>
                  );
                }

                return (
                  <div className="overflow-x-auto max-h-64 overflow-y-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-600">
                        <tr>
                          <th className="py-2.5 px-4 font-semibold">Tanggal</th>
                          <th className="py-2.5 px-4 font-semibold">Kategori</th>
                          <th className="py-2.5 px-4 font-semibold">Keterangan</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Nominal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {matchingEntries.map((entry) => (
                          <tr key={entry.id} className="hover:bg-slate-50/70">
                            <td className="py-2.5 px-4 text-slate-500 tabular-nums whitespace-nowrap">
                              {formatDateID(entry.date)}
                            </td>
                            <td className="py-2.5 px-4 font-medium text-sky-700 whitespace-nowrap">
                              {entry.category}
                            </td>
                            <td className="py-2.5 px-4 text-slate-800">
                              {entry.description}
                            </td>
                            <td
                              className={`py-2.5 px-4 text-right font-mono-num font-bold whitespace-nowrap ${
                                entry.type === 'Masuk' ? 'text-teal-600' : 'text-rose-600'
                              }`}
                            >
                              {entry.type === 'Masuk' ? '+' : '-'}
                              {formatRupiah(entry.amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      )}

      {/* CMS Finance Bento Grid: 2-Bar Cashflow (7 cols) + Status Bar & Donut (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Grouped Vertical Bar Chart */}
        <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200/80 p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {periodMode === 'harian'
                  ? `Arus Kas · ${formatDateID(selectedDate)}`
                  : periodMode === 'custom'
                    ? 'Tren Arus Kas'
                    : 'Arus Kas 6 Bulan'}
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Pemasukan vs Pengeluaran
              </p>
            </div>
            {pendingSavingsCount > 0 && (
              <button
                type="button"
                onClick={() => setShowPendingSavingsModal(true)}
                className="text-[11px] font-semibold text-amber-700 hover:underline inline-flex items-center gap-0.5 shrink-0"
              >
                <span>{pendingSavingsCount} titipan</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {!hasCashflowData ? (
            <div className="flex-1 min-h-[260px] flex items-center justify-center rounded-xl bg-slate-50 border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400">
              Belum ada transaksi pada periode ini.
            </div>
          ) : (
            <div className="h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={cashflowCompareData} barGap={6}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    width={46}
                    tick={{ fontSize: 11, fill: '#94A3B8' }}
                    tickFormatter={(v) =>
                      v >= 1000000
                        ? `${(v / 1000000).toFixed(1).replace('.0', '')}jt`
                        : v > 0
                          ? `${Math.round(v / 1000)}rb`
                          : '0'
                    }
                  />
                  <Tooltip
                    formatter={(value) => formatRupiah(Number(value ?? 0))}
                    cursor={{ fill: '#F8FAFC' }}
                    contentStyle={{
                      borderRadius: '12px',
                      borderColor: '#E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} iconType="circle" />
                  <Bar
                    dataKey="masuk"
                    name="Pemasukan"
                    fill="#14B8A6"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={28}
                  />
                  <Bar
                    dataKey="keluar"
                    name="Pengeluaran"
                    fill="#F87171"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={28}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Right: Stacked Status Tagihan + Komposisi Dana Donut */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          {/* Card A: Status Tagihan Stacked Horizontal Bar */}
          <div className="rounded-2xl bg-white border border-slate-200/80 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">Status Tagihan</h3>
              <span className="text-[11px] text-slate-400 tabular-nums">
                {billStatusStats.total} tagihan
              </span>
            </div>

            <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden flex">
              {billStatusStats.lunasPct > 0 && (
                <div
                  className="bg-teal-500 h-full transition-all"
                  style={{ width: `${billStatusStats.lunasPct}%` }}
                />
              )}
              {billStatusStats.menungguPct > 0 && (
                <div
                  className="bg-amber-400 h-full transition-all"
                  style={{ width: `${billStatusStats.menungguPct}%` }}
                />
              )}
              {billStatusStats.belumPct > 0 && (
                <div
                  className="bg-rose-400 h-full transition-all"
                  style={{ width: `${billStatusStats.belumPct}%` }}
                />
              )}
            </div>

            <div className="space-y-2 text-xs">
              {[
                { label: 'Lunas', count: billStatusStats.lunas, pct: billStatusStats.lunasPct, dot: 'bg-teal-500' },
                { label: 'Menunggu', count: billStatusStats.menunggu, pct: billStatusStats.menungguPct, dot: 'bg-amber-400' },
                { label: 'Belum Bayar', count: billStatusStats.belum, pct: billStatusStats.belumPct, dot: 'bg-rose-400' },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-slate-600">
                    <span className={`w-2 h-2 rounded-full ${row.dot} shrink-0`} />
                    <span>{row.label}</span>
                  </span>
                  <div className="flex items-center gap-3 tabular-nums">
                    <span className="font-bold text-slate-900">{row.count}</span>
                    <span className="text-[11px] text-slate-400 w-8 text-right">{row.pct}%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Card B: Komposisi Dana Donut (Side Legend) */}
          <div className="rounded-2xl bg-white border border-slate-200/80 p-5 flex-1 flex flex-col justify-between gap-3">
            <h3 className="text-sm font-bold text-slate-900">Komposisi Dana</h3>
            {!hasPieValue ? (
              <div className="h-32 flex items-center justify-center rounded-xl bg-slate-50 border border-dashed border-slate-200 p-4 text-center text-xs text-slate-400">
                Belum ada saldo bersih.
              </div>
            ) : (
              <div className="flex items-center gap-4">
                <div className="w-32 h-32 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={fundSeparationData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={38}
                        outerRadius={56}
                        paddingAngle={3}
                        strokeWidth={0}
                      >
                        {fundSeparationData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value) => formatRupiah(Number(value ?? 0))}
                        contentStyle={{
                          borderRadius: '10px',
                          borderColor: '#E2E8F0',
                          fontSize: '11px',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="flex-1 min-w-0 space-y-2 text-xs">
                  {fundSeparationData.map((item) => (
                    <div key={item.name} className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-slate-600 min-w-0">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="truncate">{shortFundLabel(item.name)}</span>
                      </span>
                      <span className="font-mono-num font-semibold text-slate-900 shrink-0">
                        {hideBalance ? '•••' : formatRupiah(item.value).replace(',00', '')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* CMS Finance Bottom Summary Table: Per Unit / Per Kelas */}
      {unitOrClassSummary.length > 0 && (
        <div className="rounded-2xl bg-white border border-slate-200/80 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900">
              {unitFilter === 'ALL' ? 'Ringkasan per Unit' : 'Ringkasan per Kelas'}
            </h3>
            <span className="text-[11px] text-slate-400">
              {unitFilter === 'ALL' ? 'RA & TPA' : `Unit ${unitFilter}`}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-100">
                  <th className="py-2.5 px-5 font-semibold">
                    {unitFilter === 'ALL' ? 'Unit' : 'Kelas'}
                  </th>
                  <th className="py-2.5 px-4 font-semibold text-right">Siswa</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Lunas</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Masuk</th>
                  <th className="py-2.5 px-5 font-semibold text-right">Tunggakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {unitOrClassSummary.map((row) => (
                  <tr key={row.key} className="hover:bg-slate-50/70">
                    <td className="py-3 px-5 font-semibold text-slate-900 whitespace-nowrap">
                      {row.label}
                    </td>
                    <td className="py-3 px-4 text-right text-slate-600 tabular-nums">
                      {row.studentCount}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-teal-700 tabular-nums">
                      {row.rate}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num font-semibold text-teal-700 whitespace-nowrap">
                      {hideBalance ? '•••' : formatRupiah(row.masuk)}
                    </td>
                    <td className="py-3 px-5 text-right font-mono-num font-semibold text-amber-700 whitespace-nowrap">
                      {hideBalance ? '•••' : formatRupiah(row.tunggakan)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Daftar Tagihan Belum Lunas langsung di Dashboard */}
      <div
        ref={unpaidSectionRef}
        className={`rounded-2xl bg-white border overflow-hidden transition-all scroll-mt-20 ${
          activeKpi === 'unpaid'
            ? 'border-amber-400 ring-2 ring-amber-400/20'
            : 'border-slate-200/80'
        }`}
      >
        <div className="px-5 py-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900">
              Belum Lunas
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {unpaidBillsAll.length} item · {formatRupiah(unpaidBillsSummary.total)}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={unpaidSearch}
                onChange={(e) => setUnpaidSearch(e.target.value)}
                placeholder="Cari santri / kelas / tagihan..."
                className="w-full sm:w-56 min-h-[36px] pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50/70 text-xs focus:outline-none focus:bg-white focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  try {
                    const filename = exportUnpaidBillsExcel(
                      filteredUnpaidBills,
                      students,
                      unpaidCategoryFilter
                    );
                    pushToast(
                      'Excel Tagihan Belum Lunas Diunduh',
                      filteredUnpaidBills.length === 0
                        ? `${filename} (0 tunggakan — seluruh tagihan pada filter ini sudah Lunas)`
                        : `${filename} (${filteredUnpaidBills.length} item)`,
                      'teal'
                    );
                  } catch (err) {
                    pushToast(
                      'Gagal Mengunduh Excel',
                      err instanceof Error ? err.message : 'Terjadi kendala saat membuat file Excel.',
                      'amber'
                    );
                  }
                }}
                className={`min-h-[36px] px-3 py-1.5 rounded-xl border cursor-pointer text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shadow-xs transition-colors ${
                  unitFilter === 'RA'
                    ? 'bg-[#EEF3FA] hover:bg-[#DCE7F7] border-[#C9D8EE] text-[#1B3B6F]'
                    : unitFilter === 'TPA'
                      ? 'bg-[#EAF7F6] hover:bg-[#D8EFE2] border-[#B5E0DC] text-[#0F766E]'
                      : 'bg-[#F4EFE0] hover:bg-[#EAE1C8] border-[#DFD2AE] text-[#0B5E58]'
                }`}
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Excel</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    const filename = downloadUnpaidBillsPdf(
                      filteredUnpaidBills,
                      students,
                      unpaidCategoryFilter
                    );
                    pushToast(
                      'PDF Tagihan Belum Lunas Diunduh',
                      filteredUnpaidBills.length === 0
                        ? `${filename} (0 tunggakan — seluruh tagihan pada filter ini sudah Lunas)`
                        : `${filename} (${filteredUnpaidBills.length} item)`,
                      'sky'
                    );
                  } catch (err) {
                    pushToast(
                      'Gagal Mengunduh PDF',
                      err instanceof Error ? err.message : 'Terjadi kendala saat membuat file PDF.',
                      'amber'
                    );
                  }
                }}
                className={`min-h-[36px] px-3 py-1.5 rounded-xl border cursor-pointer text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  unitFilter === 'RA'
                    ? 'bg-[#1B3B6F] hover:bg-[#142D56] border-[#1B3B6F]'
                    : unitFilter === 'TPA'
                      ? 'bg-[#0F766E] hover:bg-[#115E59] border-[#0F766E]'
                      : 'bg-[#0B5E58] hover:bg-[#084743] border-[#C59B27]/40'
                }`}
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>
            </div>
          </div>
        </div>

        <div className="px-5 py-2.5 bg-[#F9F7F2] border-b border-[#EFECE3] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {(unitFilter === 'TPA'
              ? (['Semua', 'Syahriah TPA', 'Uang Kegiatan'] as const)
              : unitFilter === 'RA'
                ? (['Semua', 'SPP', 'Tabungan Wajib', 'Uang Kegiatan', 'Uang Ekskul'] as const)
                : (['Semua', 'SPP', 'Syahriah TPA', 'Tabungan Wajib', 'Uang Kegiatan', 'Uang Ekskul'] as const)
            ).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setUnpaidCategoryFilter(cat)}
                className={`min-h-[30px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                  unpaidCategoryFilter === cat
                    ? unitFilter === 'RA'
                      ? 'bg-[#1B3B6F] text-white shadow-xs'
                      : unitFilter === 'TPA'
                        ? 'bg-[#0F766E] text-white shadow-xs'
                        : 'bg-[#0B5E58] text-white shadow-xs ring-1 ring-[#C59B27]/40'
                    : 'bg-white border border-[#E6E1D6] text-[#5A655E] hover:text-[#1A2E23] hover:bg-white/80'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            Menampilkan <strong className="text-slate-800">{filteredUnpaidBills.length}</strong> tagihan · Subtotal{' '}
            <strong className="font-mono-num text-amber-700">{formatRupiah(filteredUnpaidTotal)}</strong>
          </div>
        </div>

        {filteredUnpaidBills.length === 0 ? (
          <div className="p-8 text-center">
            <div className="w-11 h-11 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center mx-auto mb-2.5">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="text-sm font-bold text-slate-900">
              {unpaidBillsAll.length === 0
                ? 'Seluruh tagihan sudah lunas!'
                : 'Tidak ada tagihan belum lunas yang cocok dengan filter'}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {unpaidBillsAll.length === 0
                ? 'Semua tagihan santri pada sistem saat ini berstatus Lunas.'
                : 'Coba ubah kategori pos atau kata kunci pencarian.'}
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="divide-y divide-slate-100 md:hidden">
              {filteredUnpaidBills.map((b) => {
                const stu = studentMap.get(b.studentId);
                return (
                  <div key={b.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="font-semibold text-sky-700">{b.category}</span>
                          <span className="text-slate-300">·</span>
                          <span className="text-slate-500">{b.month}</span>
                        </div>
                        <div className="text-sm font-bold text-slate-900 truncate mt-0.5">
                          {stu?.name ?? 'Santri'} ({formatClassGroupLabel(stu?.classGroup) || '-'})
                        </div>
                        <div className="text-xs text-slate-600">{b.title}</div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-sm font-mono-num font-bold text-slate-900">
                          {formatRupiah(b.amount)}
                        </div>
                        <div
                          className={`text-[11px] font-semibold mt-0.5 ${
                            b.status === 'Menunggu Verifikasi Bendahara'
                              ? 'text-amber-700'
                              : b.status === 'Bayar Tunai di Kantor (Menunggu Pelunasan)'
                              ? 'text-sky-700'
                              : 'text-amber-600'
                          }`}
                        >
                          {b.status}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] text-slate-500 tabular-nums">
                        Jatuh tempo: {formatDateID(b.dueDate)}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {isBillUnpaidOrOverdue(b.status) && (
                          <WhatsAppBillReminderButton
                            parentPhone={stu?.parentPhone}
                            studentName={stu?.name ?? 'Santri'}
                            unit={stu?.unit ?? b.unit}
                            classGroup={stu?.classGroup}
                            billMonth={b.month}
                            amount={b.amount}
                            onMissingPhone={(msg) =>
                              pushToast('Nomor WA Belum Terdaftar', msg, 'amber')
                            }
                            compact
                          />
                        )}
                        {(b.status === 'Belum Lunas' ||
                          b.status === 'Bayar Tunai di Kantor (Menunggu Pelunasan)') &&
                          onMarkPaidCash && (
                            <button
                              type="button"
                              onClick={() => onMarkPaidCash([b.id])}
                              className="min-h-[34px] px-3 py-1 rounded-lg bg-teal-500 hover:bg-teal-600 text-white text-xs font-semibold transition-colors"
                            >
                              Terima Uang Tunai / Lunas
                            </button>
                          )}
                        {b.status === 'Menunggu Verifikasi Bendahara' && onVerifyBill && (
                          <button
                            type="button"
                            onClick={() => onVerifyBill(b.id)}
                            className="min-h-[34px] px-3 py-1 rounded-lg bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold transition-colors"
                          >
                            Verifikasi Lunas
                          </button>
                        )}
                        {onDeleteBill && (
                          <button
                            type="button"
                            onClick={() => onDeleteBill(b, stu?.name ?? 'Santri')}
                            title={`Hapus tagihan ${b.title}`}
                            className="min-h-[34px] px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Hapus</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto max-h-[420px] overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-slate-50 z-10 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="py-2.5 px-5 font-semibold">Siswa</th>
                    <th className="py-2.5 px-4 font-semibold">Tagihan</th>
                    <th className="py-2.5 px-4 font-semibold">Periode</th>
                    <th className="py-2.5 px-4 font-semibold">Status</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Nominal</th>
                    <th className="py-2.5 px-5 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUnpaidBills.map((b) => {
                    const stu = studentMap.get(b.studentId);
                    const shortStatus =
                      b.status === 'Menunggu Verifikasi Bendahara'
                        ? 'Verif'
                        : b.status === 'Bayar Tunai di Kantor (Menunggu Pelunasan)'
                          ? 'Tunai'
                          : 'Belum';
                    return (
                      <tr key={b.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-5">
                          <div className="font-semibold text-slate-900">
                            {stu?.name ?? 'Santri'}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {formatClassGroupLabel(stu?.classGroup) || '-'}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-800">{b.title}</div>
                          <div className="text-[11px] text-slate-400">{b.category}</div>
                        </td>
                        <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                          {b.month}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`text-[11px] font-semibold ${
                              b.status === 'Menunggu Verifikasi Bendahara'
                                ? 'text-amber-700'
                                : b.status === 'Bayar Tunai di Kantor (Menunggu Pelunasan)'
                                  ? 'text-sky-700'
                                  : 'text-rose-600'
                            }`}
                          >
                            {shortStatus}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono-num font-bold text-slate-900 whitespace-nowrap">
                          {formatRupiah(b.amount)}
                        </td>
                        <td className="py-3 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {isBillUnpaidOrOverdue(b.status) && (
                              <WhatsAppBillReminderButton
                                parentPhone={stu?.parentPhone}
                                studentName={stu?.name ?? 'Santri'}
                                unit={stu?.unit ?? b.unit}
                                classGroup={stu?.classGroup}
                                billMonth={b.month}
                                amount={b.amount}
                                onMissingPhone={(msg) =>
                                  pushToast('Nomor WA Belum Terdaftar', msg, 'amber')
                                }
                                compact
                              />
                            )}
                            {(b.status === 'Belum Lunas' ||
                              b.status ===
                                'Bayar Tunai di Kantor (Menunggu Pelunasan)') &&
                            onMarkPaidCash ? (
                              <button
                                type="button"
                                onClick={() => onMarkPaidCash([b.id])}
                                className="min-h-[30px] px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-semibold transition-colors"
                              >
                                Lunas
                              </button>
                            ) : b.status === 'Menunggu Verifikasi Bendahara' &&
                              onVerifyBill ? (
                              <button
                                type="button"
                                onClick={() => onVerifyBill(b.id)}
                                className="min-h-[30px] px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-semibold transition-colors"
                              >
                                Verif
                              </button>
                            ) : null}
                            {onDeleteBill && (
                              <button
                                type="button"
                                onClick={() => onDeleteBill(b, stu?.name ?? 'Santri')}
                                title={`Hapus tagihan ${b.title}`}
                                aria-label={`Hapus tagihan ${b.title}`}
                                className="min-h-[30px] w-7 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 inline-flex items-center justify-center transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Modal Validasi Titipan Tabungan Guru */}
      {showPendingSavingsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[85vh] pb-safe">
            <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Validasi Titipan Tabungan Guru ({pendingSavingsList.length})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Setoran Tabungan Harian yang dicatat Wali Kelas menunggu pengesahan ke Buku Kas Umum.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPendingSavingsModal(false)}
                aria-label="Tutup modal validasi titipan guru"
                className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-700 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-3">
              {pendingSavingsList.length === 0 ? (
                <div className="py-6 text-center space-y-2">
                  <div className="w-11 h-11 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <div className="text-sm font-bold text-slate-900">
                    Semua setoran titipan guru sudah tervalidasi!
                  </div>
                  <p className="text-xs text-slate-500">
                    Seluruh setoran Tabungan Harian dari Wali Kelas telah disahkan ke Buku Kas Umum.
                  </p>
                </div>
              ) : (
                pendingSavingsList.map((tx) => {
                  const stu = studentMap.get(tx.studentId);
                  return (
                    <div
                      key={tx.id}
                      className="rounded-xl bg-amber-50/40 border border-amber-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {formatDateID(tx.date)} {tx.time} · {tx.recordedBy}
                        </div>
                        <div className="text-sm font-bold text-slate-900 truncate">
                          {stu?.name ?? 'Santri'} ({formatClassGroupLabel(stu?.classGroup) || '-'})
                        </div>
                        <div className="text-xs text-slate-600">{tx.note}</div>
                      </div>
                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                        <div className="font-mono-num text-sm font-bold text-teal-600">
                          +{formatRupiah(tx.amount)}
                        </div>
                        <button
                          type="button"
                          onClick={() => validatePendingSavings(tx.id)}
                          className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-teal-500 hover:bg-teal-600 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-colors"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Validasi Setoran</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50 flex items-center justify-between gap-2">
              {pendingSavingsList.length > 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    pendingSavingsList.forEach((tx) => validatePendingSavings(tx.id));
                    setShowPendingSavingsModal(false);
                  }}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold transition-colors"
                >
                  Validasi Semua ({pendingSavingsList.length})
                </button>
              ) : (
                <span className="text-[11px] text-slate-500">
                  Terhubung langsung ke Buku Kas Umum
                </span>
              )}
              <button
                type="button"
                onClick={() => setShowPendingSavingsModal(false)}
                className="min-h-[38px] px-4 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
