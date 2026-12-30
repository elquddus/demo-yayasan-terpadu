import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  RefreshCw,
  Users,
} from 'lucide-react';
import type {
  AcademicCalendarEvent,
  AttendanceRecord,
  BillItem,
  CashbookEntry,
  ClassGroup,
  SavingsTransaction,
  Student,
  Teacher,
  UnitFilterMode,
  YayasanRole,
} from '../../types/school';
import type {
  TeacherMonthlySummaryRow,
} from '../../types/teacherAttendance';
import { buildDemoTeacherAttendanceRecap } from '../../services/demoLocalStore';
import {
  formatClassGroupLabel,
  formatDateID,
  getLocalTodayISO,
} from '../../utils/formatters';
import {
  isHolidayCalendarEvent,
  matchesCalendarEventScope,
} from '../../utils/academicCalendar';
import { mergeWithNationalHolidays } from '../../data/nationalHolidays';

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
];

const SHORT_MONTHS_ID = [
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
];

const WEEKDAYS_MINI = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

// Lightweight module-level cache (3-min TTL) to avoid duplicate API requests across tab switches
const TEACHER_RECAP_CACHE_TTL_MS = 3 * 60_000;
const teacherRecapCache = new Map<
  string,
  { fetchedAt: number; rows: TeacherMonthlySummaryRow[]; todayIso: string }
>();

interface StudentAttendanceSummary {
  hadir: number;
  sakit: number;
  izin: number;
  alpa: number;
  belum: number;
  libur: number;
  total: number;
  rate: number;
  isWeekend?: boolean;
}

export interface PendingTransferQueueItem {
  batchKey: string;
  studentId: string;
  totalAmount: number;
  senderName: string;
  submittedAt: string;
}

export interface PendingCashQueueItem {
  batchKey: string;
  studentId: string;
  totalAmount: number;
  submittedAt: string;
}

export interface RingkasanManajemenPanelProps {
  role: YayasanRole;
  unitFilter: UnitFilterMode;
  activeStudentCount: number;
  activeTeacherCount: number;
  totalFoundationStudentCount?: number;
  academicCalendar: AcademicCalendarEvent[];
  cashbook: CashbookEntry[];
  bills: BillItem[];
  students?: Student[];
  teachers?: Teacher[];
  attendanceRecords?: AttendanceRecord[];
  todayIsoOverride?: string;
  studentAttendance: StudentAttendanceSummary;
  pendingTransferCount: number;
  pendingCashCount: number;
  pendingSavingsCount: number;
  pendingTransferBatches?: PendingTransferQueueItem[];
  pendingCashBatches?: PendingCashQueueItem[];
  pendingSavingsItems?: SavingsTransaction[];
  unpaidBillsCount: number;
  unpaidBillsTotal: number;
  onNavigateTab: (
    section: 'monitoring' | 'murid' | 'guru' | 'kalender' | 'pengumuman'
  ) => void;
  onOpenAddAgenda: (prefillDate?: string) => void;
  onOpenTeacherAttendanceRecap?: () => void;
  onOpenFinancePending?: (target: 'bukti_transfer' | 'tabungan' | 'kas_tagihan') => void;
  onOpenClassMonitoring?: (classGroup: ClassGroup) => void;
  onOpenStudentSearch?: (query: string) => void;
}

function toIso(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function formatShortDateRange(startDate: string, endDate?: string): string {
  const formatPart = (iso: string, includeYear: boolean) => {
    const day = Number(iso.slice(8, 10));
    const monIdx = Math.max(0, Math.min(11, Number(iso.slice(5, 7)) - 1));
    const year = iso.slice(0, 4);
    return includeYear
      ? `${day} ${SHORT_MONTHS_ID[monIdx]} ${year}`
      : `${day} ${SHORT_MONTHS_ID[monIdx]}`;
  };
  if (!endDate || endDate === startDate) {
    return formatPart(startDate, true);
  }
  const sameYear = startDate.slice(0, 4) === endDate.slice(0, 4);
  return `${formatPart(startDate, !sameYear)} – ${formatPart(endDate, true)}`;
}

interface DonutSegment {
  value: number;
  color: string;
  label: string;
}

function SegmentedDonut({
  segments,
  percentage,
  percentageColor,
  size = 160,
  strokeWidth = 20,
  ariaLabel,
}: {
  segments: DonutSegment[];
  percentage: number;
  percentageColor: string;
  size?: number;
  strokeWidth?: number;
  ariaLabel: string;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const total = segments.reduce((sum, s) => sum + Math.max(0, s.value), 0);
  const clampedPct = Math.max(0, Math.min(100, Number.isFinite(percentage) ? percentage : 0));

  let offsetAcc = 0;

  return (
    <div
      className="relative flex items-center justify-center shrink-0 mx-auto"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-label={ariaLabel}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#E5ECF4"
          strokeWidth={strokeWidth}
        />
        {total > 0 &&
          segments
            .filter((seg) => seg.value > 0)
            .map((seg) => {
              const frac = Math.max(0, seg.value) / total;
              const segLen = frac * circumference;
              const dashOffset = -offsetAcc;
              offsetAcc += segLen;
              return (
                <circle
                  key={seg.label}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={strokeWidth}
                  strokeDasharray={`${Math.max(segLen - (segments.filter((s) => s.value > 0).length > 1 ? 2 : 0), 0)} ${circumference}`}
                  strokeDashoffset={dashOffset}
                  className="transition-all duration-500 ease-out"
                />
              );
            })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
        <span
          className="text-2xl sm:text-[26px] font-extrabold tracking-tight tabular-nums leading-none"
          style={{ color: percentageColor }}
        >
          {Math.round(clampedPct)}%
        </span>
      </div>
    </div>
  );
}

type AttentionTab = 'izin_pin' | 'alpa';

export const RingkasanManajemenPanel: React.FC<RingkasanManajemenPanelProps> = ({
  role,
  unitFilter,
  activeStudentCount,
  activeTeacherCount,
  totalFoundationStudentCount,
  academicCalendar,
  cashbook: _cashbook,
  bills: _bills,
  students = [],
  teachers = [],
  attendanceRecords = [],
  todayIsoOverride,
  studentAttendance,
  pendingTransferCount: _pendingTransferCount,
  pendingCashCount: _pendingCashCount,
  pendingSavingsCount: _pendingSavingsCount,
  pendingTransferBatches: _pendingTransferBatches,
  pendingCashBatches: _pendingCashBatches,
  pendingSavingsItems: _pendingSavingsItems,
  unpaidBillsCount: _unpaidBillsCount,
  unpaidBillsTotal: _unpaidBillsTotal,
  onNavigateTab,
  onOpenAddAgenda,
  onOpenTeacherAttendanceRecap,
  onOpenFinancePending: _onOpenFinancePending,
  onOpenClassMonitoring,
  onOpenStudentSearch,
}) => {
  const todayIso = useMemo(
    () => todayIsoOverride || getLocalTodayISO(),
    [todayIsoOverride]
  );
  const currentMonthKey = todayIso.slice(0, 7);

  // Interactive mini calendar state
  const [calYear, setCalYear] = useState<number>(() => Number(todayIso.slice(0, 4)));
  const [calMonth, setCalMonth] = useState<number>(() => Number(todayIso.slice(5, 7)) - 1);
  const [selectedDateIso, setSelectedDateIso] = useState<string | null>(null);
  const [attentionTab, setAttentionTab] = useState<AttentionTab>('izin_pin');

  // Cached single-shot fetch for today's teacher attendance
  const [teacherRows, setTeacherRows] = useState<TeacherMonthlySummaryRow[]>([]);
  const [teacherLoading, setTeacherLoading] = useState<boolean>(false);
  const [teacherFetchError, setTeacherFetchError] = useState<boolean>(false);

  const effectiveTeacherUnit = role === 'kepala_tpa' ? 'TPA' : unitFilter;

  const loadTeacherAttendance = async (forceRefresh = false) => {
    const cacheKey = `${todayIso}|${effectiveTeacherUnit}`;
    const cached = teacherRecapCache.get(cacheKey);
    if (
      !forceRefresh &&
      cached &&
      Date.now() - cached.fetchedAt < TEACHER_RECAP_CACHE_TTL_MS
    ) {
      setTeacherRows(cached.rows);
      setTeacherFetchError(false);
      return;
    }

    setTeacherLoading(true);
    setTeacherFetchError(false);
    try {
      const data = buildDemoTeacherAttendanceRecap({
        date: todayIso,
        month: currentMonthKey,
        unit: effectiveTeacherUnit,
        category: 'ALL',
      });
      const rows = data.summaryRows;
      teacherRecapCache.set(cacheKey, {
        fetchedAt: Date.now(),
        rows,
        todayIso: data.todayIso || todayIso,
      });
      setTeacherRows(rows);
    } catch {
      setTeacherFetchError(true);
    } finally {
      setTeacherLoading(false);
    }
  };

  useEffect(() => {
    void loadTeacherAttendance(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todayIso, effectiveTeacherUnit]);

  const isTpa = unitFilter === 'TPA';
  const isRa = unitFilter === 'RA';
  const navyAccent = isTpa ? '#0F766E' : '#132E51';
  const cyanAccent = isTpa ? '#0D9488' : '#0E9CC4';

  // Scoped calendar events
  const scopedEvents = useMemo(() => {
    return mergeWithNationalHolidays(academicCalendar).filter((ev) =>
      matchesCalendarEventScope(ev, { role, unit: unitFilter })
    );
  }, [academicCalendar, role, unitFilter]);

  // Monthly agenda count
  const currentMonthAgendaCount = useMemo(() => {
    const start = `${currentMonthKey}-01`;
    const end = `${currentMonthKey}-31`;
    return scopedEvents.filter(
      (ev) => ev.startDate <= end && (ev.endDate || ev.startDate) >= start
    ).length;
  }, [scopedEvents, currentMonthKey]);

  const upcomingCount = useMemo(() => {
    return scopedEvents.filter((ev) => (ev.endDate || ev.startDate) >= todayIso).length;
  }, [scopedEvents, todayIso]);

  // Teacher / Staff breakdown from existing teachers array
  const staffBreakdown = useMemo(() => {
    const active = teachers.filter((t) => t.status === 'Aktif');
    let educators = 0;
    let staff = 0;
    for (const t of active) {
      const r = `${t.role} ${t.classGroup}`.toLowerCase();
      if (
        r.includes('staf') ||
        r.includes('karyawan') ||
        r.includes('admin') ||
        r.includes('bendahara') ||
        r.includes('tu ') ||
        r.includes('tata usaha')
      ) {
        staff += 1;
      } else {
        educators += 1;
      }
    }
    return { educators, staff, total: active.length || activeTeacherCount };
  }, [teachers, activeTeacherCount]);

  // Teacher attendance summary computed from today's recap
  const teacherStats = useMemo(() => {
    const total = teacherRows.length > 0 ? teacherRows.length : activeTeacherCount;
    let hadir = 0;
    let izin = 0;
    let sakit = 0;
    let alpha = 0;
    let belum = 0;

    for (const row of teacherRows) {
      if (row.selectedDateStatus === 'Hadir') hadir += 1;
      else if (row.selectedDateStatus === 'Izin') izin += 1;
      else if (row.selectedDateStatus === 'Sakit') sakit += 1;
      else if (row.selectedDateStatus === 'Alpha') alpha += 1;
      else belum += 1;
    }
    if (teacherRows.length === 0 && activeTeacherCount > 0) {
      belum = activeTeacherCount;
    }
    const notPresent = izin + sakit + alpha;
    const rate = total > 0 ? Math.round((hadir / total) * 1000) / 10 : 0;
    return { total, hadir, izin, sakit, alpha, belum, notPresent, rate };
  }, [teacherRows, activeTeacherCount]);

  // Perlu Perhatian Hari Ini — real queues from in-memory props
  const attendanceQueues = useMemo(() => {
    const activeStudents = students.filter((s) => !s.archived);
    const recByStudent = new Map<string, AttendanceRecord>();
    for (const r of attendanceRecords) {
      recByStudent.set(r.studentId, r);
    }

    const izinSakitRows: Array<{
      id: string;
      name: string;
      group: ClassGroup;
      detail: string;
      student: Student;
    }> = [];
    const alpaBelumRows: Array<{
      id: string;
      name: string;
      group: ClassGroup;
      detail: string;
      status: string;
      student: Student;
    }> = [];

    for (const s of activeStudents) {
      const r = recByStudent.get(s.id);
      const dayEntry = r?.weeklyLog?.[todayIso];
      const st = dayEntry?.status ?? (r?.date === todayIso ? r.status : 'Belum Absen');
      const note = dayEntry
        ? dayEntry.note?.trim() || ''
        : r?.date === todayIso
          ? r.note?.trim() || ''
          : '';

      if (st === 'Izin' || st === 'Sakit') {
        izinSakitRows.push({
          id: s.id,
          name: s.name,
          group: s.classGroup,
          detail: note ? `${st} (${note})` : st === 'Sakit' ? 'Izin Sakit hari ini' : 'Izin tidak masuk',
          student: s,
        });
      } else if (!studentAttendance.isWeekend && (st === 'Alpa' || st === 'Belum Absen')) {
        alpaBelumRows.push({
          id: s.id,
          name: s.name,
          group: s.classGroup,
          detail: st === 'Alpa' ? 'Alpa (Tanpa keterangan)' : 'Belum dicatat absen',
          status: st,
          student: s,
        });
      }
    }

    // Prioritize Alpa before Belum Absen
    alpaBelumRows.sort((a, b) => (a.status === 'Alpa' ? -1 : b.status === 'Alpa' ? 1 : a.name.localeCompare(b.name)));

    return { izinSakitRows, alpaBelumRows };
  }, [students, attendanceRecords, todayIso, studentAttendance.isWeekend]);

  // Class / Halaqoh summary bars computed from real in-memory students + attendance
  const classSummaryRows = useMemo(() => {
    const activeStudents = students.filter((s) => !s.archived);
    const recByStudent = new Map<string, AttendanceRecord>();
    for (const r of attendanceRecords) {
      recByStudent.set(r.studentId, r);
    }

    const grouped = new Map<ClassGroup, { total: number; hadir: number }>();
    for (const s of activeStudents) {
      const key = s.classGroup;
      if (!grouped.has(key)) grouped.set(key, { total: 0, hadir: 0 });
      const entry = grouped.get(key)!;
      entry.total += 1;
      const rec = recByStudent.get(s.id);
      const st =
        rec?.weeklyLog?.[todayIso]?.status ??
        (rec?.date === todayIso ? rec.status : 'Belum Absen');
      if (st === 'Hadir') entry.hadir += 1;
    }

    return Array.from(grouped.entries())
      .map(([classGroup, stat]) => ({
        classGroup,
        label: formatClassGroupLabel(classGroup),
        total: stat.total,
        hadir: stat.hadir,
        rate: stat.total > 0 ? Math.round((stat.hadir / stat.total) * 100) : 0,
      }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 6);
  }, [students, attendanceRecords, todayIso]);

  // Mini calendar grid cells for (calYear, calMonth)
  const calendarCells = useMemo(() => {
    const firstDay = new Date(calYear, calMonth, 1);
    const startOffset = (firstDay.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const cells: Array<{
      iso: string | null;
      day: number | null;
      eventCount: number;
      hasHoliday: boolean;
    }> = [];

    for (let i = 0; i < startOffset; i += 1) {
      cells.push({ iso: null, day: null, eventCount: 0, hasHoliday: false });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const iso = toIso(calYear, calMonth, d);
      let eventCount = 0;
      let hasHoliday = false;
      for (const ev of scopedEvents) {
        if (iso >= ev.startDate && iso <= (ev.endDate || ev.startDate)) {
          eventCount += 1;
          if (isHolidayCalendarEvent(ev)) hasHoliday = true;
        }
      }
      cells.push({ iso, day: d, eventCount, hasHoliday });
    }
    return cells;
  }, [calYear, calMonth, scopedEvents]);

  // Upcoming or selected-date agendas list
  const displayedAgendas = useMemo(() => {
    if (selectedDateIso) {
      return scopedEvents
        .filter(
          (ev) =>
            selectedDateIso >= ev.startDate &&
            selectedDateIso <= (ev.endDate || ev.startDate)
        )
        .sort((a, b) => a.startDate.localeCompare(b.startDate))
        .slice(0, 4);
    }
    return scopedEvents
      .filter((ev) => (ev.endDate || ev.startDate) >= todayIso)
      .sort((a, b) => a.startDate.localeCompare(b.startDate))
      .slice(0, 3);
  }, [scopedEvents, selectedDateIso, todayIso]);

  const handlePrevMonth = () => {
    setSelectedDateIso(null);
    if (calMonth === 0) {
      setCalMonth(11);
      setCalYear((y) => y - 1);
    } else {
      setCalMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    setSelectedDateIso(null);
    if (calMonth === 11) {
      setCalMonth(0);
      setCalYear((y) => y + 1);
    } else {
      setCalMonth((m) => m + 1);
    }
  };

  const studentIzinSakit = studentAttendance.izin + studentAttendance.sakit;
  const studentSharePct =
    totalFoundationStudentCount && totalFoundationStudentCount > 0
      ? Math.min(100, Math.round((activeStudentCount / totalFoundationStudentCount) * 100))
      : 100;

  const studentLabel = isTpa ? 'Total Santri Aktif' : 'Total Siswa Aktif';
  const teacherLabel = isTpa ? 'Ustadz & Staf' : 'Guru & Staf';
  const studentFootnote =
    totalFoundationStudentCount && (isRa || isTpa)
      ? `${isRa ? 'Unit RA' : 'Unit TPA'} · ${totalFoundationStudentCount} total yayasan`
      : 'Unit RA & TPA aktif';

  const agendaProgressPct = Math.min(100, Math.max(currentMonthAgendaCount > 0 ? 18 : 0, Math.round((upcomingCount / Math.max(currentMonthAgendaCount, 1)) * 100)));

  const studentDonutSegments: DonutSegment[] = studentAttendance.isWeekend
    ? [{ value: 1, color: '#CBD5E1', label: 'Libur' }]
    : [
        { value: studentAttendance.hadir, color: cyanAccent, label: 'Hadir' },
        { value: studentIzinSakit, color: '#7CC6DF', label: 'Izin/Sakit' },
        { value: studentAttendance.alpa, color: '#D95338', label: 'Alpa' },
        { value: studentAttendance.belum, color: '#E2E8F0', label: 'Belum' },
      ];

  const teacherDonutSegments: DonutSegment[] = [
    { value: teacherStats.hadir, color: navyAccent, label: 'Hadir' },
    { value: teacherStats.notPresent, color: '#D95338', label: 'Tidak hadir' },
    { value: teacherStats.belum, color: '#E2E8F0', label: 'Belum' },
  ];

  const getEventUnitBadge = (ev: AcademicCalendarEvent): string => {
    if (!ev.unit || ev.unit === 'ALL') return 'Semua Unit';
    return ev.unit === 'TPA' ? 'Unit TPA' : 'Unit RA';
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_316px] xl:grid-cols-[minmax(0,1fr)_340px] gap-5 items-start">
      {/* KOLOM KIRI (~70%) */}
      <div className="space-y-5 min-w-0">
        {/* 3-Column White KPI Cards Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <button
            type="button"
            onClick={() => onNavigateTab('murid')}
            className="text-left rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] hover:border-slate-300 hover:shadow-[0_4px_12px_rgba(15,23,42,0.06)] p-4 flex flex-col gap-2.5 transition-all"
          >
            <Users className="w-5 h-5 text-slate-600" />
            <div>
              <div className="text-xs font-medium text-slate-600">{studentLabel}</div>
              <div className="text-2xl sm:text-[26px] font-bold text-[#0F2744] tabular-nums leading-tight mt-0.5">
                {activeStudentCount}
              </div>
              <div className="text-[11px] text-slate-500 truncate mt-1">
                {studentFootnote}
              </div>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden mt-auto">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.max(12, studentSharePct)}%`, backgroundColor: navyAccent }}
              />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('guru')}
            className="text-left rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] hover:border-slate-300 hover:shadow-[0_4px_12px_rgba(15,23,42,0.06)] p-4 flex flex-col gap-2.5 transition-all"
          >
            <Users className="w-5 h-5 text-slate-600" />
            <div>
              <div className="text-xs font-medium text-slate-600">{teacherLabel}</div>
              <div className="text-2xl sm:text-[26px] font-bold text-[#0F2744] tabular-nums leading-tight mt-0.5">
                {activeTeacherCount}
              </div>
              <div className="text-[11px] text-slate-500 truncate mt-1">
                {staffBreakdown.educators} Pendidik · {staffBreakdown.staff} Staf
              </div>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden mt-auto">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${Math.max(15, Math.round(teacherStats.rate || 60))}%`,
                  backgroundColor: navyAccent,
                }}
              />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('kalender')}
            className="text-left rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] hover:border-slate-300 hover:shadow-[0_4px_12px_rgba(15,23,42,0.06)] p-4 flex flex-col gap-2.5 transition-all"
          >
            <CalendarIcon className="w-5 h-5 text-slate-600" />
            <div>
              <div className="text-xs font-medium text-slate-600">Agenda Bulan Ini</div>
              <div className="text-2xl sm:text-[26px] font-bold text-[#0F2744] tabular-nums leading-tight mt-0.5">
                {currentMonthAgendaCount}
              </div>
              <div className="text-[11px] text-slate-500 truncate mt-1">
                {upcomingCount} kegiatan terdekat
              </div>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden mt-auto">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${agendaProgressPct}%`, backgroundColor: navyAccent }}
              />
            </div>
          </button>
        </div>

        {/* 2-Column Attendance Donut Charts Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Donat 1: Kehadiran Siswa Hari Ini */}
          <section className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onNavigateTab('monitoring')}
                className="text-[15px] font-bold text-[#0F2744] hover:text-[#0E9CC4] text-left transition-colors truncate"
              >
                Kehadiran {isTpa ? 'Santri' : 'Siswa'} Hari Ini
              </button>
              <span className="text-[11px] font-medium text-slate-400 tabular-nums shrink-0">
                {studentAttendance.isWeekend ? 'Akhir Pekan' : `${studentAttendance.hadir}/${studentAttendance.total}`}
              </span>
            </div>

            <SegmentedDonut
              segments={studentDonutSegments}
              percentage={studentAttendance.isWeekend ? 0 : studentAttendance.rate}
              percentageColor={cyanAccent}
              size={162}
              strokeWidth={20}
              ariaLabel="Kehadiran Siswa Hari Ini"
            />

            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-slate-600 tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: cyanAccent }} />
                <span>{studentAttendance.hadir} Hadir</span>
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#7CC6DF] shrink-0" />
                <span>{studentIzinSakit} Izin/Sakit</span>
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#D95338] shrink-0" />
                <span>{studentAttendance.alpa} Alpa</span>
              </span>
            </div>
          </section>

          {/* Donat 2: Kehadiran Guru & Staf Hari Ini */}
          <section className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2 min-w-0">
              <button
                type="button"
                onClick={() => onOpenTeacherAttendanceRecap?.()}
                disabled={!onOpenTeacherAttendanceRecap}
                className="min-w-0 flex-1 text-[15px] font-bold text-[#0F2744] hover:text-[#0E9CC4] text-left transition-colors truncate disabled:hover:text-[#0F2744]"
              >
                Kehadiran {teacherLabel}
              </button>
              <button
                type="button"
                onClick={() => void loadTeacherAttendance(true)}
                disabled={teacherLoading}
                title="Muat ulang presensi pegawai"
                aria-label="Muat ulang presensi pegawai"
                className="w-7 h-7 rounded-lg text-slate-400 hover:text-[#0F2744] hover:bg-slate-100 flex items-center justify-center transition-colors disabled:opacity-50 shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${teacherLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            <SegmentedDonut
              segments={teacherDonutSegments}
              percentage={teacherStats.rate}
              percentageColor={navyAccent}
              size={162}
              strokeWidth={20}
              ariaLabel="Kehadiran Guru dan Staf Hari Ini"
            />

            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-slate-600 tabular-nums">
              {teacherFetchError ? (
                <span className="text-amber-700">Gagal memuat presensi pegawai</span>
              ) : (
                <>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: navyAccent }} />
                    <span>{teacherStats.hadir} Hadir</span>
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#D95338] shrink-0" />
                    <span>{teacherStats.notPresent} Tidak hadir</span>
                  </span>
                  {teacherStats.belum > 0 && (
                    <>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="text-slate-500">{teacherStats.belum} Belum</span>
                    </>
                  )}
                </>
              )}
            </div>
          </section>
        </div>

        {/* Action Queue Table: Perlu Perhatian Hari Ini */}
        <section className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden">
          <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100">
            <h3 className="text-[15px] font-bold text-[#0F2744]">
              Perlu Perhatian Hari Ini
            </h3>
            <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100/90">
              {(
                [
                  {
                    id: 'izin_pin' as AttentionTab,
                    label: `Izin & Sakit (${attendanceQueues.izinSakitRows.length})`,
                  },
                  {
                    id: 'alpa' as AttentionTab,
                    label: `Alpa / Belum (${attendanceQueues.alpaBelumRows.length})`,
                  },
                ] as const
              ).map((tab) => {
                const active = attentionTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setAttentionTab(tab.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap tabular-nums ${
                      active
                        ? 'bg-white text-[#0F2744] shadow-xs'
                        : 'text-slate-600 hover:text-[#0F2744]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50/80 text-left text-[11px] font-semibold text-slate-500 border-b border-slate-100">
                  <th className="px-5 py-2.5">Nama</th>
                  <th className="px-4 py-2.5">Keterangan</th>
                  <th className="px-5 py-2.5 text-right w-44">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {attentionTab === 'izin_pin' &&
                  (attendanceQueues.izinSakitRows.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-5 py-7 text-center text-xs text-slate-500">
                        Tidak ada catatan izin atau sakit hari ini.
                      </td>
                    </tr>
                  ) : (
                    attendanceQueues.izinSakitRows.slice(0, 6).map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="px-5 py-3">
                          <div className="font-semibold text-[#0F2744] text-[13px] leading-snug">
                            {item.name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {formatClassGroupLabel(item.group)}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-[13px] text-slate-700">
                          {item.detail}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5 justify-end">
                            <button
                              type="button"
                              onClick={() =>
                                onOpenClassMonitoring
                                  ? onOpenClassMonitoring(item.group)
                                  : onNavigateTab('monitoring')
                              }
                              className="h-7 px-3 rounded-lg bg-[#0E93B8] hover:bg-[#0B7C9C] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                            >
                              Lihat
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onOpenStudentSearch
                                  ? onOpenStudentSearch(item.name)
                                  : onNavigateTab('murid')
                              }
                              className="h-7 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap"
                            >
                              Profil
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  ))}

                {attentionTab === 'alpa' &&
                  (attendanceQueues.alpaBelumRows.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-5 py-7 text-center text-xs text-slate-500">
                        {studentAttendance.isWeekend
                          ? 'Akhir pekan — tidak ada jadwal KBM.'
                          : 'Semua siswa sudah tercatat kehadirannya hari ini.'}
                      </td>
                    </tr>
                  ) : (
                    attendanceQueues.alpaBelumRows.slice(0, 6).map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="px-5 py-3">
                          <div className="font-semibold text-[#0F2744] text-[13px] leading-snug">
                            {item.name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {formatClassGroupLabel(item.group)}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-[13px] text-slate-700">
                          {item.detail}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5 justify-end">
                            <button
                              type="button"
                              onClick={() =>
                                onOpenClassMonitoring
                                  ? onOpenClassMonitoring(item.group)
                                  : onNavigateTab('monitoring')
                              }
                              className="h-7 px-3 rounded-lg bg-[#0E93B8] hover:bg-[#0B7C9C] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                            >
                              Absensi
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onOpenStudentSearch
                                  ? onOpenStudentSearch(item.name)
                                  : onNavigateTab('murid')
                              }
                              className="h-7 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap"
                            >
                              Profil
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* KOLOM KANAN (~30%): Kalender Akademik + Agenda Terdekat + Ringkasan Kelas */}
      <div className="space-y-4 min-w-0">
        {/* Kalender Akademik */}
        <section className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-[15px] font-bold text-[#0F2744] truncate">
                Kalender Akademik
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {MONTH_NAMES_ID[calMonth]} {calYear}
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handlePrevMonth}
                aria-label="Bulan sebelumnya"
                className="w-7 h-7 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 flex items-center justify-center transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                aria-label="Bulan berikutnya"
                className="w-7 h-7 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 flex items-center justify-center transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS_MINI.map((wd) => (
              <div
                key={wd}
                className="text-[11px] font-semibold text-slate-400 py-1"
              >
                {wd}
              </div>
            ))}
            {calendarCells.map((cell, idx) => {
              if (!cell.iso || !cell.day) {
                return <div key={`empty-${idx}`} className="h-8" />;
              }
              const isToday = cell.iso === todayIso;
              const isSelected = cell.iso === selectedDateIso;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() =>
                    setSelectedDateIso((prev) => (prev === cell.iso ? null : cell.iso))
                  }
                  className={`relative h-8 rounded-lg text-xs font-medium tabular-nums flex flex-col items-center justify-center transition-colors ${
                    isSelected
                      ? 'bg-[#132E51] text-white font-bold shadow-xs'
                      : isToday
                        ? 'bg-[#1D78C1] text-white font-bold shadow-xs'
                        : cell.hasHoliday
                          ? 'bg-rose-50 text-rose-600 font-semibold hover:bg-rose-100/80'
                          : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span>{cell.day}</span>
                  {cell.eventCount > 0 && (
                    <span
                      className={`absolute bottom-1 w-1 h-1 rounded-full ${
                        isSelected || isToday
                          ? 'bg-white'
                          : cell.hasHoliday
                            ? 'bg-rose-500'
                            : 'bg-[#0E9CC4]'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onOpenAddAgenda(selectedDateIso || todayIso)}
            className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[#0F2744] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Agenda</span>
          </button>
        </section>

        {/* Agenda Terdekat */}
        <section className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[15px] font-bold text-[#0F2744] truncate">
              {selectedDateIso
                ? `Agenda ${formatDateID(selectedDateIso)}`
                : 'Agenda Terdekat'}
            </h3>
            {selectedDateIso ? (
              <button
                type="button"
                onClick={() => setSelectedDateIso(null)}
                className="text-xs font-semibold text-[#0E93B8] hover:text-[#0F2744] whitespace-nowrap shrink-0"
              >
                Reset
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigateTab('kalender')}
                className="text-xs font-semibold text-[#0E93B8] hover:text-[#0F2744] whitespace-nowrap shrink-0"
              >
                Semua
              </button>
            )}
          </div>

          {displayedAgendas.length === 0 ? (
            <div className="rounded-xl bg-slate-50 border border-dashed border-slate-200 px-3.5 py-5 text-center space-y-1">
              <Clock className="w-4 h-4 text-slate-400 mx-auto" />
              <p className="text-xs text-slate-500">
                {selectedDateIso
                  ? 'Tidak ada agenda pada tanggal ini.'
                  : 'Belum ada agenda mendatang.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {displayedAgendas.map((ev) => {
                const isHoliday = isHolidayCalendarEvent(ev);
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => onNavigateTab('kalender')}
                    className="w-full text-left flex items-start justify-between gap-3 group"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        aria-hidden="true"
                        className={`w-1 self-stretch rounded-full shrink-0 mt-0.5 ${
                          isHoliday ? 'bg-amber-500' : 'bg-[#0E9CC4]'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {formatShortDateRange(ev.startDate, ev.endDate)}
                        </div>
                        <div className="text-[13px] font-semibold text-[#0F2744] group-hover:text-[#0E93B8] leading-snug line-clamp-2 transition-colors">
                          {ev.title}
                        </div>
                      </div>
                    </div>
                    <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap shrink-0 mt-1">
                      {getEventUnitBadge(ev)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Ringkasan Kelas / Halaqoh */}
        <section className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[15px] font-bold text-[#0F2744] truncate">
              Ringkasan Kelas / Halaqoh
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('monitoring')}
              className="text-xs font-semibold text-[#0E93B8] hover:text-[#0F2744] whitespace-nowrap shrink-0"
            >
              Detail
            </button>
          </div>

          {classSummaryRows.length === 0 ? (
            <p className="text-xs text-slate-500 py-2">
              Belum ada data kelas aktif.
            </p>
          ) : (
            <div className="space-y-3">
              {classSummaryRows.map((row) => (
                <button
                  key={row.classGroup}
                  type="button"
                  onClick={() =>
                    onOpenClassMonitoring
                      ? onOpenClassMonitoring(row.classGroup)
                      : onNavigateTab('monitoring')
                  }
                  className="w-full text-left group space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#0F2744] group-hover:text-[#0E93B8] truncate transition-colors">
                      {row.label}
                    </span>
                    <span className="text-slate-500 font-medium tabular-nums whitespace-nowrap shrink-0">
                      {studentAttendance.isWeekend
                        ? `${row.total} siswa`
                        : `${row.rate}% Hadir (${row.hadir}/${row.total})`}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${studentAttendance.isWeekend ? 0 : Math.max(row.hadir > 0 ? 6 : 0, row.rate)}%`,
                        backgroundColor: row.rate >= 90 ? cyanAccent : navyAccent,
                      }}
                    />
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
