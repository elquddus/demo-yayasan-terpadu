import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  Award,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Search,
  TrendingDown,
  TrendingUp,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type {
  AttendanceStatus,
  ClassGroup,
  Student,
  UnitFilterMode,
} from '../../types/school';
import { formatClassGroupLabel, formatDateID, getWeekdayNameID } from '../../utils/formatters';
import { ProfileAvatar } from '../ProfileAvatar';

export interface AttendanceGroupSummaryRow {
  kelas: ClassGroup;
  studentCount: number;
  Hadir: number;
  Sakit: number;
  Izin: number;
  'Sakit/Izin': number;
  Alpa: number;
  Libur: number;
  'Belum Absen': number;
  rate: number;
}

export interface AttendanceDateDetail {
  date: string;
  note?: string;
}

export interface ClassAttendanceAuditRow {
  kelas: ClassGroup;
  studentCount: number;
  recordedCount: number;
  unrecordedCount: number;
  hadirCount: number;
  absentCount: number;
  status: 'belum' | 'sebagian' | 'lengkap' | 'kosong';
  teachers: string[];
  missingDates: string[];
}

export interface AttendanceAttentionItem {
  student: Student;
  hadir: number;
  sakit: number;
  izin: number;
  alpa: number;
  belum: number;
  libur?: number;
  latestStatus: AttendanceStatus;
  note?: string;
  arrivalTime?: string;
  pickupTime?: string;
  hadirDates?: AttendanceDateDetail[];
  alpaDates?: AttendanceDateDetail[];
  sakitDates?: AttendanceDateDetail[];
  izinDates?: AttendanceDateDetail[];
  belumDates?: string[];
}

export interface MonitoringAttendanceAnalysisResult {
  mode: 'harian' | 'bulanan' | 'custom';
  caption: string;
  subtitle: string;
  schoolDayCount: number;
  isWeekendOnly: boolean;
  chartData: AttendanceGroupSummaryRow[];
  totals: {
    hadir: number;
    sakit: number;
    izin: number;
    sakitIzin: number;
    alpa: number;
    libur: number;
    belum: number;
  };
  attendanceRate: number;
  bestGroup: { kelas: ClassGroup; rate: number } | null;
  attentionStudents: AttendanceAttentionItem[];
  studentBreakdown?: AttendanceAttentionItem[];
  classAudit?: ClassAttendanceAuditRow[];
  cumulativeStudentAudit?: AttendanceAttentionItem[];
  auditDateLabel?: string;
  auditPeriodNote?: string;
}

type AttendanceKpiKey = 'hadir' | 'sakit_izin' | 'alpa_belum' | 'persentase';
type AuditTabKey = 'kelas_belum' | 'peringkat' | 'rincian_absen';
type AbsenceCategoryFilter = 'semua' | 'alpa' | 'sakit' | 'izin';

interface AttendanceAnalysisDetailsProps {
  result: MonitoringAttendanceAnalysisResult;
  attendanceDayFilter: string;
  selectedDayName: string;
  lastSchoolDayIso: string;
  currentMonthRawLabel: string;
  onJumpToDay: (iso: string) => void;
  onSwitchToCurrentMonth: () => void;
  selectedClassFilter?: ClassGroup | 'Semua';
  onSelectClass?: (kelas: ClassGroup) => void;
  compactHeader?: boolean;
  unitFilter?: UnitFilterMode;
}

export const AttendanceAnalysisDetails: React.FC<AttendanceAnalysisDetailsProps> = ({
  result,
  attendanceDayFilter,
  selectedDayName,
  lastSchoolDayIso,
  currentMonthRawLabel,
  onJumpToDay,
  onSwitchToCurrentMonth,
  selectedClassFilter,
  onSelectClass,
  compactHeader = false,
  unitFilter = 'ALL',
}) => {
  const [activeKpi, setActiveKpi] = React.useState<AttendanceKpiKey | null>(null);
  const [activeAuditTab, setActiveAuditTab] = React.useState<AuditTabKey>('kelas_belum');
  const [showAllAuditClasses, setShowAllAuditClasses] = React.useState(false);
  const [absenceFilter, setAbsenceFilter] = React.useState<AbsenceCategoryFilter>('semua');
  const [auditSearch, setAuditSearch] = React.useState('');

  const isTPA = unitFilter === 'TPA';
  const groupUnitNoun = isTPA ? 'Halaqah / Kelas' : 'Kelompok Kelas';
  const teacherNoun = isTPA ? 'Ustadz / Pengampu' : 'Wali Kelas';

  const toggleKpi = (key: AttendanceKpiKey) => {
    setActiveKpi((prev) => (prev === key ? null : key));
  };

  const handleKpiKeyDown = (
    event: React.KeyboardEvent<HTMLDivElement>,
    key: AttendanceKpiKey
  ) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      toggleKpi(key);
    }
  };

  const absenceTotal = result.totals.alpa + result.totals.belum;
  const chartRows = React.useMemo(
    () =>
      result.chartData.map((row) => ({
        ...row,
        'Belum / Alpa': row.Alpa + row['Belum Absen'],
      })),
    [result.chartData]
  );

  const allStudentRecords = React.useMemo(() => {
    const source = result.studentBreakdown ?? result.attentionStudents;
    if (!selectedClassFilter || selectedClassFilter === 'Semua') {
      return source;
    }
    return source.filter((item) => item.student.classGroup === selectedClassFilter);
  }, [result.studentBreakdown, result.attentionStudents, selectedClassFilter]);

  const kpiFilteredStudents = React.useMemo(() => {
    if (activeKpi === 'hadir') {
      return [...allStudentRecords]
        .filter((item) => item.hadir > 0)
        .sort((a, b) => b.hadir - a.hadir || a.student.name.localeCompare(b.student.name));
    }
    if (activeKpi === 'sakit_izin') {
      return [...allStudentRecords]
        .filter((item) => item.sakit + item.izin > 0)
        .sort(
          (a, b) =>
            b.sakit + b.izin - (a.sakit + a.izin) ||
            a.student.name.localeCompare(b.student.name)
        );
    }
    if (activeKpi === 'alpa_belum') {
      return [...allStudentRecords]
        .filter((item) => item.alpa + item.belum + (item.libur ?? 0) > 0)
        .sort(
          (a, b) =>
            b.alpa * 3 +
            b.belum * 2 +
            (b.libur ?? 0) -
            (a.alpa * 3 + a.belum * 2 + (a.libur ?? 0)) ||
            a.student.name.localeCompare(b.student.name)
        );
    }
    return [];
  }, [activeKpi, allStudentRecords]);

  const rankedGroups = React.useMemo(
    () => [...result.chartData].sort((a, b) => b.rate - a.rate || b.Hadir - a.Hadir),
    [result.chartData]
  );

  // Audit Kehadiran Derived Datasets
  const auditSourceStudents = React.useMemo(() => {
    const base =
      result.cumulativeStudentAudit && result.cumulativeStudentAudit.length > 0
        ? result.cumulativeStudentAudit
        : result.studentBreakdown ?? result.attentionStudents;
    if (!selectedClassFilter || selectedClassFilter === 'Semua') {
      return base;
    }
    return base.filter((item) => item.student.classGroup === selectedClassFilter);
  }, [
    result.cumulativeStudentAudit,
    result.studentBreakdown,
    result.attentionStudents,
    selectedClassFilter,
  ]);

  const auditClassRows = React.useMemo(() => {
    const base = result.classAudit ?? [];
    const activeOnly = base.filter((r) => r.studentCount > 0);
    if (!selectedClassFilter || selectedClassFilter === 'Semua') {
      return activeOnly;
    }
    return activeOnly.filter((r) => r.kelas === selectedClassFilter);
  }, [result.classAudit, selectedClassFilter]);

  const unrecordedAuditClasses = React.useMemo(
    () =>
      auditClassRows.filter(
        (r) => r.status === 'belum' || r.status === 'sebagian'
      ),
    [auditClassRows]
  );

  const visibleAuditClasses = React.useMemo(
    () => (showAllAuditClasses ? auditClassRows : unrecordedAuditClasses),
    [showAllAuditClasses, auditClassRows, unrecordedAuditClasses]
  );

  const mostPresentStudents = React.useMemo(() => {
    return [...auditSourceStudents]
      .filter((item) => item.hadir > 0)
      .sort((a, b) => {
        const effA = a.hadir + a.alpa + a.sakit + a.izin;
        const effB = b.hadir + b.alpa + b.sakit + b.izin;
        const rateA = effA > 0 ? a.hadir / effA : 0;
        const rateB = effB > 0 ? b.hadir / effB : 0;
        return (
          b.hadir - a.hadir ||
          rateB - rateA ||
          a.alpa + a.sakit + a.izin - (b.alpa + b.sakit + b.izin) ||
          a.student.name.localeCompare(b.student.name)
        );
      });
  }, [auditSourceStudents]);

  const mostAbsentStudents = React.useMemo(() => {
    return [...auditSourceStudents]
      .filter((item) => item.alpa + item.sakit + item.izin > 0)
      .sort((a, b) => {
        const totalA = a.alpa + a.sakit + a.izin;
        const totalB = b.alpa + b.sakit + b.izin;
        return (
          totalB - totalA ||
          b.alpa - a.alpa ||
          b.sakit - a.sakit ||
          b.izin - a.izin ||
          a.student.name.localeCompare(b.student.name)
        );
      });
  }, [auditSourceStudents]);

  const absenceTotals = React.useMemo(
    () =>
      auditSourceStudents.reduce(
        (acc, item) => ({
          alpaCount: acc.alpaCount + (item.alpa > 0 ? 1 : 0),
          sakitCount: acc.sakitCount + (item.sakit > 0 ? 1 : 0),
          izinCount: acc.izinCount + (item.izin > 0 ? 1 : 0),
          alpaDays: acc.alpaDays + item.alpa,
          sakitDays: acc.sakitDays + item.sakit,
          izinDays: acc.izinDays + item.izin,
        }),
        {
          alpaCount: 0,
          sakitCount: 0,
          izinCount: 0,
          alpaDays: 0,
          sakitDays: 0,
          izinDays: 0,
        }
      ),
    [auditSourceStudents]
  );

  const filteredAbsenceAuditList = React.useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    const filtered = auditSourceStudents.filter((item) => {
      if (absenceFilter === 'alpa' && item.alpa <= 0) return false;
      if (absenceFilter === 'sakit' && item.sakit <= 0) return false;
      if (absenceFilter === 'izin' && item.izin <= 0) return false;
      if (absenceFilter === 'semua' && item.alpa + item.sakit + item.izin <= 0) {
        return false;
      }
      if (!q) return true;
      return (
        item.student.name.toLowerCase().includes(q) ||
        formatClassGroupLabel(item.student.classGroup).toLowerCase().includes(q) ||
        item.student.parentName.toLowerCase().includes(q) ||
        item.student.nis.toLowerCase().includes(q)
      );
    });

    return filtered.sort((a, b) => {
      if (absenceFilter === 'alpa') {
        return b.alpa - a.alpa || b.sakit + b.izin - (a.sakit + a.izin) || a.student.name.localeCompare(b.student.name);
      }
      if (absenceFilter === 'sakit') {
        return b.sakit - a.sakit || b.alpa + b.izin - (a.alpa + a.izin) || a.student.name.localeCompare(b.student.name);
      }
      if (absenceFilter === 'izin') {
        return b.izin - a.izin || b.alpa + b.sakit - (a.alpa + a.sakit) || a.student.name.localeCompare(b.student.name);
      }
      const scoreA = a.alpa * 3 + a.sakit * 2 + a.izin;
      const scoreB = b.alpa * 3 + b.sakit * 2 + b.izin;
      return (
        b.alpa + b.sakit + b.izin - (a.alpa + a.sakit + a.izin) ||
        scoreB - scoreA ||
        a.student.name.localeCompare(b.student.name)
      );
    });
  }, [auditSourceStudents, absenceFilter, auditSearch]);

  const formatShortDayDate = (iso: string) => {
    const wd = getWeekdayNameID(iso);
    const shortWd = wd ? wd.slice(0, 3) : '';
    return shortWd ? `${shortWd}, ${formatDateID(iso)}` : formatDateID(iso);
  };

  const qualityBadge =
    result.isWeekendOnly
      ? { label: 'Akhir Pekan Libur', cls: 'bg-slate-100 text-slate-700 border-slate-200' }
      : result.totals.hadir === 0 && result.totals.belum > 0
        ? { label: 'Menunggu Absensi Guru', cls: 'bg-amber-50 text-amber-800 border-amber-200' }
        : result.attendanceRate >= 90
          ? { label: 'Kehadiran Sangat Baik', cls: 'bg-teal-50 text-teal-800 border-teal-200' }
          : result.attendanceRate >= 75
            ? { label: 'Perlu Pantauan Ringan', cls: 'bg-sky-50 text-sky-800 border-sky-200' }
            : { label: 'Perlu Perhatian Khusus', cls: 'bg-rose-50 text-rose-800 border-rose-200' };

  return (
    <div className="space-y-4">
      {!compactHeader && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-900">
              Analisis Absensi · {result.caption}
            </span>
            <span
              className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${qualityBadge.cls}`}
            >
              {qualityBadge.label}
            </span>
          </div>
          {result.bestGroup && !result.isWeekendOnly && result.totals.hadir > 0 && (
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-teal-700 bg-teal-50 border border-teal-200 px-2.5 py-1 rounded-lg tabular-nums">
              <Award className="w-3.5 h-3.5 shrink-0" />
              <span>
                Tertinggi: {result.bestGroup.kelas} ({result.bestGroup.rate}%)
              </span>
            </div>
          )}
        </div>
      )}

      {/* 4 KPI Analisis Kehadiran (Interaktif) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div
          role="button"
          tabIndex={0}
          aria-pressed={activeKpi === 'hadir'}
          onClick={() => toggleKpi('hadir')}
          onKeyDown={(e) => handleKpiKeyDown(e, 'hadir')}
          className={`rounded-xl border p-3 min-w-0 overflow-hidden cursor-pointer select-none transition-all hover:shadow-sm hover:-translate-y-0.5 active:translate-y-0 focus:outline-none focus:ring-2 focus:ring-teal-500 ${
            activeKpi === 'hadir'
              ? 'bg-teal-50 border-teal-500 ring-2 ring-teal-500/20 shadow-sm'
              : 'bg-teal-50/70 border-teal-200/80 hover:border-teal-400'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <div className="text-[11px] font-medium text-teal-800 truncate">Total Hadir</div>
            <span className="text-[10px] font-semibold text-teal-700/80 shrink-0">
              {activeKpi === 'hadir' ? 'Aktif' : 'Rincian'}
            </span>
          </div>
          <div className="text-base sm:text-lg font-mono-num font-bold text-teal-700 mt-0.5 whitespace-nowrap">
            {result.totals.hadir}
          </div>
          <div className="text-[11px] text-teal-700/80 mt-0.5 truncate tabular-nums">
            {result.schoolDayCount} hari efektif
          </div>
        </div>

        <div
          role="button"
          tabIndex={0}
          aria-pressed={activeKpi === 'sakit_izin'}
          onClick={() => toggleKpi('sakit_izin')}
          onKeyDown={(e) => handleKpiKeyDown(e, 'sakit_izin')}
          className={`rounded-xl border p-3 min-w-0 overflow-hidden cursor-pointer select-none transition-all hover:shadow-sm hover:-translate-y-0.5 active:translate-y-0 focus:outline-none focus:ring-2 focus:ring-amber-500 ${
            activeKpi === 'sakit_izin'
              ? 'bg-amber-50 border-amber-500 ring-2 ring-amber-500/20 shadow-sm'
              : 'bg-amber-50/70 border-amber-200/80 hover:border-amber-400'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <div className="text-[11px] font-medium text-amber-800 truncate">
              Sakit &amp; Izin
            </div>
            <span className="text-[10px] font-semibold text-amber-800/80 shrink-0">
              {activeKpi === 'sakit_izin' ? 'Aktif' : 'Rincian'}
            </span>
          </div>
          <div className="text-base sm:text-lg font-mono-num font-bold text-amber-700 mt-0.5 whitespace-nowrap">
            {result.totals.sakitIzin}
          </div>
          <div className="text-[11px] text-amber-800/80 mt-0.5 truncate tabular-nums">
            Sakit {result.totals.sakit} · Izin {result.totals.izin}
          </div>
        </div>

        <div
          role="button"
          tabIndex={0}
          aria-pressed={activeKpi === 'alpa_belum'}
          onClick={() => toggleKpi('alpa_belum')}
          onKeyDown={(e) => handleKpiKeyDown(e, 'alpa_belum')}
          className={`rounded-xl border p-3 min-w-0 overflow-hidden cursor-pointer select-none transition-all hover:shadow-sm hover:-translate-y-0.5 active:translate-y-0 focus:outline-none focus:ring-2 focus:ring-slate-500 ${
            activeKpi === 'alpa_belum'
              ? 'bg-slate-100 border-slate-500 ring-2 ring-slate-500/20 shadow-sm'
              : 'bg-slate-50 border-slate-200 hover:border-slate-400'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <div className="text-[11px] font-medium text-slate-600 truncate">
              {result.mode === 'bulanan'
                ? 'Alpa / Libur'
                : 'Belum Absen / Alpa'}
            </div>
            <span className="text-[10px] font-semibold text-slate-500 shrink-0">
              {activeKpi === 'alpa_belum' ? 'Aktif' : 'Rincian'}
            </span>
          </div>
          <div className="text-base sm:text-lg font-mono-num font-bold text-slate-800 mt-0.5 whitespace-nowrap">
            {absenceTotal}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 truncate tabular-nums">
            Alpa {result.totals.alpa} · Libur {result.totals.libur}
          </div>
        </div>

        <div
          role="button"
          tabIndex={0}
          aria-pressed={activeKpi === 'persentase'}
          onClick={() => toggleKpi('persentase')}
          onKeyDown={(e) => handleKpiKeyDown(e, 'persentase')}
          className={`rounded-xl border p-3 min-w-0 overflow-hidden cursor-pointer select-none transition-all hover:shadow-sm hover:-translate-y-0.5 active:translate-y-0 focus:outline-none focus:ring-2 focus:ring-sky-500 ${
            activeKpi === 'persentase'
              ? 'bg-sky-50 border-sky-500 ring-2 ring-sky-500/20 shadow-sm'
              : 'bg-sky-50/70 border-sky-200/80 hover:border-sky-400'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <div className="text-[11px] font-medium text-sky-800 truncate">
              Persentase Kehadiran
            </div>
            <span className="text-[10px] font-semibold text-sky-700/80 shrink-0">
              {activeKpi === 'persentase' ? 'Aktif' : 'Rincian'}
            </span>
          </div>
          <div className="text-base sm:text-lg font-mono-num font-bold text-sky-700 mt-0.5 whitespace-nowrap">
            {result.attendanceRate}%
          </div>
          <div className="text-[11px] text-sky-700/80 mt-0.5 truncate">
            {qualityBadge.label}
          </div>
        </div>
      </div>

      {/* Panel Rincian Interaktif saat salah satu KPI diklik */}
      {activeKpi && (
        <div
          className={`rounded-xl border overflow-hidden bg-white shadow-xs ${
            activeKpi === 'hadir'
              ? 'border-teal-200'
              : activeKpi === 'sakit_izin'
                ? 'border-amber-200'
                : activeKpi === 'alpa_belum'
                  ? 'border-slate-300'
                  : 'border-sky-200'
          }`}
        >
          <div
            className={`px-3.5 py-2.5 border-b flex items-center justify-between gap-2 ${
              activeKpi === 'hadir'
                ? 'bg-teal-50/70 border-teal-100'
                : activeKpi === 'sakit_izin'
                  ? 'bg-amber-50/70 border-amber-100'
                  : activeKpi === 'alpa_belum'
                    ? 'bg-slate-50 border-slate-200'
                    : 'bg-sky-50/70 border-sky-100'
            }`}
          >
            <div className="min-w-0 flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-900">
                {activeKpi === 'hadir' &&
                  `Daftar Santri Hadir (${kpiFilteredStudents.length})`}
                {activeKpi === 'sakit_izin' &&
                  `Daftar Santri Sakit & Izin (${kpiFilteredStudents.length})`}
                {activeKpi === 'alpa_belum' &&
                  `Daftar Santri ${
                    result.mode === 'bulanan' ? 'Alpa / Libur' : 'Belum Absen / Alpa'
                  } (${kpiFilteredStudents.length})`}
                {activeKpi === 'persentase' &&
                  `Peringkat Persentase Kehadiran per Kelompok (${result.attendanceRate}%)`}
              </span>
              {selectedClassFilter && selectedClassFilter !== 'Semua' && (
                <span className="px-2 py-0.5 rounded-md bg-white/90 border border-slate-200 text-[10px] font-semibold text-sky-700">
                  Kelompok {selectedClassFilter}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setActiveKpi(null)}
              className="min-h-[28px] px-2 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 transition-colors"
            >
              <X className="w-3 h-3" />
              <span>Tutup</span>
            </button>
          </div>

          {activeKpi === 'persentase' ? (
            <div className="divide-y divide-slate-100">
              {rankedGroups.map((row, idx) => {
                const isSelected = selectedClassFilter === row.kelas;
                return (
                  <div
                    key={row.kelas}
                    role={onSelectClass ? 'button' : undefined}
                    tabIndex={onSelectClass ? 0 : undefined}
                    onClick={() => onSelectClass?.(row.kelas)}
                    onKeyDown={(e) => {
                      if (onSelectClass && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        onSelectClass(row.kelas);
                      }
                    }}
                    className={`px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
                      onSelectClass ? 'cursor-pointer hover:bg-sky-50/50' : ''
                    } ${isSelected ? 'bg-sky-50/80' : ''}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-5 h-5 rounded-md bg-sky-100 text-sky-800 text-[11px] font-mono-num font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900">
                          Kelompok {row.kelas}{' '}
                          <span className="font-normal text-slate-500">
                            ({row.studentCount} santri)
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          Hadir {row.Hadir} · Sakit/Izin {row['Sakit/Izin']} · Alpa/Belum{' '}
                          {row.Alpa + row['Belum Absen']}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <div className="w-28 h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full bg-sky-500 rounded-full transition-all"
                          style={{
                            width: `${Math.min(100, Math.max(0, row.rate))}%`,
                          }}
                        />
                      </div>
                      <span className="font-mono-num font-bold text-sky-700 w-12 text-right">
                        {row.rate}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : kpiFilteredStudents.length === 0 ? (
            (result.studentBreakdown?.length ?? 0) === 0 &&
            ((activeKpi === 'hadir' && result.totals.hadir > 0) ||
              (activeKpi === 'sakit_izin' && result.totals.sakitIzin > 0) ||
              (activeKpi === 'alpa_belum' &&
                result.totals.alpa + result.totals.belum + result.totals.libur > 0)) ? (
              <div className="divide-y divide-slate-100">
                {result.chartData.map((row) => (
                  <div
                    key={row.kelas}
                    className="px-3.5 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="font-semibold text-slate-900">
                      Kelompok {row.kelas}{' '}
                      <span className="font-normal text-slate-500">
                        ({row.studentCount} santri)
                      </span>
                    </div>
                    <div className="font-mono-num font-semibold text-slate-700">
                      {activeKpi === 'hadir' && `${row.Hadir} hadir (${row.rate}%)`}
                      {activeKpi === 'sakit_izin' &&
                        `Sakit ${row.Sakit} · Izin ${row.Izin}`}
                      {activeKpi === 'alpa_belum' &&
                        `Alpa ${row.Alpa} · Libur ${row.Libur}`}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-3.5 text-xs text-slate-500 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
                <span>
                  {activeKpi === 'hadir'
                    ? 'Belum ada santri yang tercatat hadir pada periode ini.'
                    : activeKpi === 'sakit_izin'
                      ? 'Tidak ada santri yang tercatat sakit atau izin pada periode ini.'
                      : 'Tidak ada santri yang alpa atau belum absen pada periode ini.'}
                </span>
              </div>
            )
          ) : (
            <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
              {kpiFilteredStudents.map((item) => (
                <div
                  key={item.student.id}
                  className="px-3.5 py-2 flex items-center justify-between gap-2 text-xs hover:bg-slate-50/70"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ProfileAvatar
                      src={item.student.photoUrl}
                      name={item.student.name}
                      size="sm"
                      tone={
                        activeKpi === 'hadir'
                          ? 'teal'
                          : activeKpi === 'sakit_izin'
                            ? 'amber'
                            : 'slate'
                      }
                    />
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 truncate">
                        {item.student.name}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {formatClassGroupLabel(item.student.classGroup)} · NIS {item.student.nis}
                        {activeKpi === 'hadir' && item.arrivalTime
                          ? ` · Datang ${item.arrivalTime}${
                              item.pickupTime ? ` / Pulang ${item.pickupTime}` : ''
                            }`
                          : item.note
                            ? ` · ${item.note}`
                            : ''}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 tabular-nums">
                    {activeKpi === 'hadir' && (
                      <span className="px-2 py-0.5 rounded-md bg-teal-50 text-teal-700 text-[11px] font-semibold">
                        {result.mode === 'harian' ? 'Hadir' : `Hadir ${item.hadir} hari`}
                      </span>
                    )}
                    {activeKpi === 'sakit_izin' && (
                      <>
                        {item.sakit > 0 && (
                          <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 text-[11px] font-semibold">
                            Sakit {result.mode === 'harian' ? '' : `(${item.sakit})`}
                          </span>
                        )}
                        {item.izin > 0 && (
                          <span className="px-2 py-0.5 rounded-md bg-sky-50 text-sky-800 text-[11px] font-semibold">
                            Izin {result.mode === 'harian' ? '' : `(${item.izin})`}
                          </span>
                        )}
                      </>
                    )}
                    {activeKpi === 'alpa_belum' && (
                      <>
                        {item.alpa > 0 && (
                          <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 text-[11px] font-semibold">
                            Alpa {result.mode === 'harian' ? '' : `(${item.alpa})`}
                          </span>
                        )}
                        {item.belum > 0 && (
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-semibold">
                            Belum Absen {result.mode === 'harian' ? '' : `(${item.belum})`}
                          </span>
                        )}
                        {(item.libur ?? 0) > 0 && (
                          <span className="px-2 py-0.5 rounded-md bg-slate-200 text-slate-700 text-[11px] font-semibold">
                            Libur {result.mode === 'harian' ? '' : `(${item.libur})`}
                          </span>
                        )}
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {result.isWeekendOnly ? (
        <div className="min-h-56 flex flex-col items-center justify-center rounded-xl bg-slate-50 border border-dashed border-slate-200 p-6 text-center space-y-2.5">
          <Calendar className="w-7 h-7 text-slate-400" />
          <div className="text-sm font-semibold text-slate-800">
            {selectedDayName}, {formatDateID(attendanceDayFilter)} — Hari Libur Akhir Pekan
          </div>
          <p className="text-xs text-slate-500 max-w-md">
            Kegiatan Belajar Mengajar {isTPA ? 'TPA Cendekia Nusantara' : 'RA Cendekia Nusantara'} berlangsung Senin – Jumat. Pilih hari sekolah pada pekan berjalan atau beralih ke mode Bulanan / Custom.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => onJumpToDay(lastSchoolDayIso)}
              className="min-h-[34px] px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold transition-colors"
            >
              Lihat {getWeekdayNameID(lastSchoolDayIso)}, {formatDateID(lastSchoolDayIso)}
            </button>
            <button
              type="button"
              onClick={onSwitchToCurrentMonth}
              className="min-h-[34px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors"
            >
              Lihat Rekap {currentMonthRawLabel}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          {/* Grafik Per Kelompok RA */}
          <div className="xl:col-span-7 rounded-xl border border-slate-200/80 bg-slate-50/40 p-3.5">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="text-xs font-bold text-slate-800">
                Grafik Perbandingan Kehadiran per Kelompok
              </div>
              <span className="text-[11px] text-slate-500 tabular-nums">
                {result.caption}
              </span>
            </div>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartRows}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="kelas" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      borderColor: '#E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    dataKey="Hadir"
                    fill="#14B8A6"
                    fillOpacity={
                      !activeKpi || activeKpi === 'hadir' || activeKpi === 'persentase'
                        ? 1
                        : 0.25
                    }
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="Sakit/Izin"
                    fill="#FBBF24"
                    fillOpacity={
                      !activeKpi || activeKpi === 'sakit_izin' || activeKpi === 'persentase'
                        ? 1
                        : 0.25
                    }
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="Libur"
                    fill="#CBD5E1"
                    fillOpacity={
                      !activeKpi || activeKpi === 'alpa_belum' || activeKpi === 'persentase'
                        ? 1
                        : 0.25
                    }
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="Belum / Alpa"
                    name={result.mode === 'bulanan' ? 'Alpa' : 'Belum Absen / Alpa'}
                    fill="#94A3B8"
                    fillOpacity={
                      !activeKpi || activeKpi === 'alpa_belum' || activeKpi === 'persentase'
                        ? 1
                        : 0.25
                    }
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Tabel Analisis per Kelompok & Santri Perlu Perhatian */}
          <div className="xl:col-span-5 space-y-3 min-w-0">
            <div className="rounded-xl border border-slate-200 overflow-hidden bg-white">
              <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800 inline-flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-sky-600" />
                  <span>Rincian &amp; Rasio per Kelompok</span>
                </span>
                <span className="text-[11px] text-slate-500">Klik baris untuk filter</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-500">
                      <th className="py-2 px-3 font-semibold">Kelompok</th>
                      <th className="py-2 px-2 font-semibold text-right">H</th>
                      <th className="py-2 px-2 font-semibold text-right">S/I</th>
                      <th className="py-2 px-2 font-semibold text-right">A/B</th>
                      <th className="py-2 px-3 font-semibold text-right">% Hadir</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {result.chartData.map((row) => {
                      const active = selectedClassFilter === row.kelas;
                      return (
                        <tr
                          key={row.kelas}
                          onClick={() => onSelectClass?.(row.kelas)}
                          className={`${
                            onSelectClass ? 'cursor-pointer hover:bg-sky-50/60' : ''
                          } ${active ? 'bg-sky-50/80' : ''}`}
                        >
                          <td className="py-2 px-3 font-semibold text-slate-900 whitespace-nowrap">
                            {row.kelas}
                            <span className="ml-1.5 text-[10px] font-normal text-slate-400">
                              ({row.studentCount})
                            </span>
                          </td>
                          <td className="py-2 px-2 text-right font-mono-num font-semibold text-teal-700">
                            {row.Hadir}
                          </td>
                          <td className="py-2 px-2 text-right font-mono-num text-amber-700">
                            {row['Sakit/Izin']}
                          </td>
                          <td className="py-2 px-2 text-right font-mono-num text-slate-600">
                            {row.Alpa + row['Belum Absen']}
                          </td>
                          <td className="py-2 px-3 text-right">
                            <div className="inline-flex items-center gap-1.5 justify-end">
                              <div className="hidden sm:block w-12 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                                <div
                                  className="h-full bg-teal-500 rounded-full"
                                  style={{ width: `${Math.min(100, Math.max(0, row.rate))}%` }}
                                />
                              </div>
                              <span className="font-mono-num font-bold text-slate-800 whitespace-nowrap">
                                {row.rate}%
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Santri dengan Sakit / Izin / Alpa / Belum Absen pada Periode Terpilih */}
            <div className="rounded-xl border border-slate-200 overflow-hidden bg-white">
              <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800 inline-flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                  <span>Santri Tidak Hadir / Belum Absen</span>
                </span>
                <span className="text-[11px] font-mono-num text-slate-500">
                  {result.attentionStudents.length} santri
                </span>
              </div>
              {result.attentionStudents.length === 0 ? (
                <div className="p-3.5 text-xs text-teal-700 flex items-center gap-2 bg-teal-50/40">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Seluruh santri tercatat hadir penuh pada periode ini.</span>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 max-h-48 overflow-y-auto">
                  {result.attentionStudents.slice(0, 6).map((item) => (
                    <div
                      key={item.student.id}
                      className="px-3.5 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <ProfileAvatar
                          src={item.student.photoUrl}
                          name={item.student.name}
                          size="sm"
                          tone="amber"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 truncate">
                            {item.student.name}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {formatClassGroupLabel(item.student.classGroup)}
                            {item.note ? ` · ${item.note}` : ''}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0 tabular-nums">
                        {item.sakit > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 text-[10px] font-semibold">
                            S:{item.sakit}
                          </span>
                        )}
                        {item.izin > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-800 text-[10px] font-semibold">
                            I:{item.izin}
                          </span>
                        )}
                        {item.alpa > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-800 text-[10px] font-semibold">
                            A:{item.alpa}
                          </span>
                        )}
                        {item.belum > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold">
                            B:{item.belum}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PANEL AUDIT KEHADIRAN: Kelas Belum Diabsen, Paling Sering Hadir/Absen, Daftar Alfa/Sakit/Izin + Rincian Tanggal */}
      {!result.isWeekendOnly && (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
          {/* Header Audit */}
          <div
            className={`px-4 py-3.5 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
              isTPA
                ? 'bg-emerald-50/60 border-emerald-100'
                : 'bg-sky-50/50 border-slate-200'
            }`}
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <ClipboardCheck
                  className={`w-4 h-4 shrink-0 ${
                    isTPA ? 'text-emerald-700' : 'text-sky-700'
                  }`}
                />
                <h4 className="text-sm font-bold text-slate-900">
                  Audit Kehadiran {isTPA ? 'Unit TPA' : unitFilter === 'RA' ? 'Unit RA' : 'Terpadu'} — Kelengkapan Kelas &amp; Riwayat Absensi
                </h4>
                {selectedClassFilter && selectedClassFilter !== 'Semua' && (
                  <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[11px] font-semibold text-sky-700">
                    Filter: {formatClassGroupLabel(selectedClassFilter)}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                {result.auditPeriodNote ||
                  'Pantau kelas/halaqah yang belum diabsen, peringkat santri paling rajin & sering absen, serta rincian tanggal Alfa, Sakit, dan Izin.'}
              </p>
            </div>
            {result.auditDateLabel && (
              <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-slate-700 self-start sm:self-auto shrink-0 tabular-nums">
                Audit: {result.auditDateLabel}
              </span>
            )}
          </div>

          {/* 4 Mini Summary Cards */}
          <div className="p-3.5 bg-slate-50/50 border-b border-slate-100 grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setActiveAuditTab('kelas_belum');
                setShowAllAuditClasses(false);
              }}
              className={`rounded-xl border p-2.5 text-left transition-all ${
                activeAuditTab === 'kelas_belum'
                  ? 'bg-amber-50 border-amber-400 ring-2 ring-amber-400/20'
                  : 'bg-white border-slate-200 hover:border-amber-300'
              }`}
            >
              <div className="text-[11px] font-medium text-slate-500 truncate">
                {groupUnitNoun} Belum Absen
              </div>
              <div className="mt-0.5 flex items-baseline gap-1.5">
                <span
                  className={`text-base font-mono-num font-bold ${
                    unrecordedAuditClasses.length > 0 ? 'text-rose-600' : 'text-teal-700'
                  }`}
                >
                  {unrecordedAuditClasses.length}
                </span>
                <span className="text-[11px] text-slate-400 font-mono-num">
                  / {auditClassRows.length} kelas
                </span>
              </div>
              <div className="text-[10px] text-slate-500 truncate mt-0.5">
                {unrecordedAuditClasses.length === 0
                  ? 'Semua kelas sudah diabsen'
                  : 'Klik untuk lihat daftar kelas'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveAuditTab('peringkat')}
              className={`rounded-xl border p-2.5 text-left transition-all ${
                activeAuditTab === 'peringkat'
                  ? 'bg-teal-50 border-teal-400 ring-2 ring-teal-400/20'
                  : 'bg-white border-slate-200 hover:border-teal-300'
              }`}
            >
              <div className="text-[11px] font-medium text-slate-500 truncate">
                Paling Sering Hadir
              </div>
              <div className="mt-0.5 text-xs font-bold text-teal-800 truncate">
                {mostPresentStudents[0]?.student.name || 'Belum ada data'}
              </div>
              <div className="text-[10px] text-teal-700 font-mono-num truncate mt-0.5">
                {mostPresentStudents[0]
                  ? `${mostPresentStudents[0].hadir} hari hadir · ${formatClassGroupLabel(mostPresentStudents[0].student.classGroup)}`
                  : 'Menunggu input absensi'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveAuditTab('peringkat')}
              className={`rounded-xl border p-2.5 text-left transition-all ${
                activeAuditTab === 'peringkat'
                  ? 'bg-rose-50 border-rose-400 ring-2 ring-rose-400/20'
                  : 'bg-white border-slate-200 hover:border-rose-300'
              }`}
            >
              <div className="text-[11px] font-medium text-slate-500 truncate">
                Paling Sering Absen
              </div>
              <div className="mt-0.5 text-xs font-bold text-rose-700 truncate">
                {mostAbsentStudents[0]?.student.name || 'Nihil ketidakhadiran'}
              </div>
              <div className="text-[10px] text-rose-600 font-mono-num truncate mt-0.5">
                {mostAbsentStudents[0]
                  ? `${mostAbsentStudents[0].alpa + mostAbsentStudents[0].sakit + mostAbsentStudents[0].izin}x absen (A:${mostAbsentStudents[0].alpa} S:${mostAbsentStudents[0].sakit} I:${mostAbsentStudents[0].izin})`
                  : 'Semua santri hadir tertib'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveAuditTab('rincian_absen');
                setAbsenceFilter('semua');
              }}
              className={`rounded-xl border p-2.5 text-left transition-all ${
                activeAuditTab === 'rincian_absen'
                  ? 'bg-sky-50 border-sky-400 ring-2 ring-sky-400/20'
                  : 'bg-white border-slate-200 hover:border-sky-300'
              }`}
            >
              <div className="text-[11px] font-medium text-slate-500 truncate">
                Rincian Alfa · Sakit · Izin
              </div>
              <div className="mt-0.5 flex items-center gap-2 text-xs font-mono-num font-bold">
                <span className="text-rose-600">A:{absenceTotals.alpaDays}</span>
                <span className="text-amber-600">S:{absenceTotals.sakitDays}</span>
                <span className="text-sky-700">I:{absenceTotals.izinDays}</span>
              </div>
              <div className="text-[10px] text-slate-500 truncate mt-0.5">
                {mostAbsentStudents.length} santri · klik lihat tanggal
              </div>
            </button>
          </div>

          {/* Audit Sub-Tabs */}
          <div className="px-3.5 pt-3 border-b border-slate-100 flex items-center gap-1.5 overflow-x-auto">
            {(
              [
                {
                  id: 'kelas_belum' as AuditTabKey,
                  label: `Audit ${isTPA ? 'Halaqah' : 'Kelas'} Belum Diabsen`,
                  count: unrecordedAuditClasses.length,
                  icon: ClipboardCheck,
                  warn: unrecordedAuditClasses.length > 0,
                },
                {
                  id: 'peringkat' as AuditTabKey,
                  label: 'Paling Sering Hadir & Absen',
                  count: mostPresentStudents.length,
                  icon: TrendingUp,
                  warn: false,
                },
                {
                  id: 'rincian_absen' as AuditTabKey,
                  label: 'Daftar Alfa, Sakit, Izin & Tanggal',
                  count: mostAbsentStudents.length,
                  icon: Calendar,
                  warn: absenceTotals.alpaCount > 0,
                },
              ] as const
            ).map((tab) => {
              const TabIcon = tab.icon;
              const isTabActive = activeAuditTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveAuditTab(tab.id)}
                  className={`min-h-[38px] px-3 py-2 rounded-t-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 transition-colors ${
                    isTabActive
                      ? isTPA
                        ? 'border-emerald-600 text-emerald-800 bg-emerald-50/60'
                        : 'border-sky-600 text-sky-800 bg-sky-50/60'
                      : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <TabIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md font-mono-num text-[10px] font-bold ${
                      tab.warn
                        ? 'bg-rose-100 text-rose-700'
                        : isTabActive
                          ? isTPA
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-sky-100 text-sky-800'
                          : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: AUDIT KELAS / HALAQAH BELUM DIABSEN */}
          {activeAuditTab === 'kelas_belum' && (
            <div className="p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-slate-600">
                  Menampilkan kelengkapan input absensi per {groupUnitNoun.toLowerCase()} beserta {teacherNoun.toLowerCase()} penanggung jawab.
                </div>
                <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 border border-slate-200/80">
                  <button
                    type="button"
                    onClick={() => setShowAllAuditClasses(false)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                      !showAllAuditClasses
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Belum Diabsen ({unrecordedAuditClasses.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAllAuditClasses(true)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                      showAllAuditClasses
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Semua ({auditClassRows.length})
                  </button>
                </div>
              </div>

              {visibleAuditClasses.length === 0 ? (
                <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-4 flex items-center gap-2.5 text-xs text-teal-800">
                  <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
                  <span>
                    Alhamdulillah, seluruh {groupUnitNoun.toLowerCase()} pada periode ini sudah diabsen lengkap.
                  </span>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {visibleAuditClasses.map((clsRow) => {
                    const isBelum = clsRow.status === 'belum';
                    const isSebagian = clsRow.status === 'sebagian';
                    const progressPct =
                      clsRow.studentCount > 0
                        ? Math.round((clsRow.recordedCount / clsRow.studentCount) * 100)
                        : 0;
                    return (
                      <div
                        key={clsRow.kelas}
                        className={`rounded-xl border p-3 space-y-2 transition-colors ${
                          isBelum
                            ? 'bg-rose-50/40 border-rose-200'
                            : isSebagian
                              ? 'bg-amber-50/40 border-amber-200'
                              : 'bg-teal-50/30 border-teal-200/80'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => onSelectClass?.(clsRow.kelas)}
                              className="text-xs font-bold text-slate-900 hover:text-sky-700 text-left truncate block"
                            >
                              {formatClassGroupLabel(clsRow.kelas)}
                            </button>
                            <div className="text-[11px] text-slate-600 truncate mt-0.5">
                              {teacherNoun}:{' '}
                              <span className="font-medium text-slate-800">
                                {clsRow.teachers.length > 0
                                  ? clsRow.teachers.join(', ')
                                  : 'Belum ditetapkan'}
                              </span>
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                              isBelum
                                ? 'bg-rose-100 text-rose-700'
                                : isSebagian
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-teal-100 text-teal-800'
                            }`}
                          >
                            {isBelum
                              ? 'Belum Diabsen'
                              : isSebagian
                                ? 'Sebagian Belum'
                                : 'Sudah Lengkap'}
                          </span>
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px] tabular-nums">
                            <span className="text-slate-600">
                              Terisi{' '}
                              <strong className="text-slate-900">
                                {clsRow.recordedCount}/{clsRow.studentCount}
                              </strong>{' '}
                              santri
                            </span>
                            <span
                              className={`font-mono-num font-bold ${
                                clsRow.unrecordedCount > 0 ? 'text-rose-600' : 'text-teal-700'
                              }`}
                            >
                              {clsRow.unrecordedCount > 0
                                ? `${clsRow.unrecordedCount} belum absen`
                                : '100% terisi'}
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-white/80 border border-slate-200/60 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                isBelum
                                  ? 'bg-rose-400'
                                  : isSebagian
                                    ? 'bg-amber-500'
                                    : 'bg-teal-500'
                              }`}
                              style={{ width: `${Math.min(100, Math.max(0, progressPct))}%` }}
                            />
                          </div>
                        </div>

                        {clsRow.missingDates.length > 0 && (
                          <div className="pt-1 border-t border-slate-200/60 flex flex-wrap items-center gap-1">
                            <span className="text-[10px] font-semibold text-slate-500 mr-0.5">
                              Tanggal belum absen:
                            </span>
                            {clsRow.missingDates.slice(0, 5).map((dt) => (
                              <button
                                key={dt}
                                type="button"
                                onClick={() => onJumpToDay(dt)}
                                title={`Lihat detail absensi ${formatShortDayDate(dt)}`}
                                className="px-1.5 py-0.5 rounded bg-white border border-rose-200 hover:bg-rose-50 text-[10px] font-mono-num font-semibold text-rose-700 transition-colors"
                              >
                                {formatShortDayDate(dt)}
                              </button>
                            ))}
                            {clsRow.missingDates.length > 5 && (
                              <span className="text-[10px] font-semibold text-slate-500">
                                +{clsRow.missingDates.length - 5} tanggal lainnya
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: SANTRI PALING SERING HADIR & PALING SERING ABSEN */}
          {activeAuditTab === 'peringkat' && (
            <div className="p-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Paling Sering Hadir */}
              <div className="rounded-xl border border-teal-200/80 overflow-hidden bg-white">
                <div className="px-3.5 py-2.5 bg-teal-50/70 border-b border-teal-100 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-teal-900 inline-flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5 text-teal-700" />
                    <span>Santri Paling Sering Hadir</span>
                  </span>
                  <span className="text-[11px] font-mono-num font-semibold text-teal-700">
                    Top {Math.min(10, mostPresentStudents.length)}
                  </span>
                </div>
                {mostPresentStudents.length === 0 ? (
                  <div className="p-4 text-xs text-slate-500">
                    Belum ada catatan kehadiran santri pada periode ini.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                    {mostPresentStudents.slice(0, 10).map((item, idx) => {
                      const eff = item.hadir + item.alpa + item.sakit + item.izin;
                      const pct = eff > 0 ? Math.round((item.hadir / eff) * 100) : 100;
                      return (
                        <div
                          key={item.student.id}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-xs hover:bg-teal-50/30"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-5 h-5 rounded-md text-[10px] font-mono-num font-bold flex items-center justify-center shrink-0 ${
                                idx === 0
                                  ? 'bg-amber-100 text-amber-800'
                                  : idx < 3
                                    ? 'bg-teal-100 text-teal-800'
                                    : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {idx + 1}
                            </span>
                            <ProfileAvatar
                              src={item.student.photoUrl}
                              name={item.student.name}
                              size="sm"
                              tone="teal"
                            />
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 truncate">
                                {item.student.name}
                              </div>
                              <div className="text-[11px] text-slate-500 truncate">
                                {formatClassGroupLabel(item.student.classGroup)} · Kehadiran {pct}%
                              </div>
                            </div>
                          </div>
                          <div className="text-right shrink-0 tabular-nums">
                            <span className="px-2 py-0.5 rounded-md bg-teal-50 border border-teal-200 text-teal-800 text-[11px] font-mono-num font-bold">
                              {item.hadir} hari
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Paling Sering Absen (Tidak Hadir) */}
              <div className="rounded-xl border border-rose-200/80 overflow-hidden bg-white">
                <div className="px-3.5 py-2.5 bg-rose-50/70 border-b border-rose-100 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-rose-900 inline-flex items-center gap-1.5">
                    <TrendingDown className="w-3.5 h-3.5 text-rose-700" />
                    <span>Santri Paling Sering Absen (Tidak Hadir)</span>
                  </span>
                  <span className="text-[11px] font-mono-num font-semibold text-rose-700">
                    Top {Math.min(10, mostAbsentStudents.length)}
                  </span>
                </div>
                {mostAbsentStudents.length === 0 ? (
                  <div className="p-4 text-xs text-teal-700 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Tidak ada santri yang tercatat Alfa, Sakit, maupun Izin.</span>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                    {mostAbsentStudents.slice(0, 10).map((item, idx) => {
                      const totalAbs = item.alpa + item.sakit + item.izin;
                      const recentAbsDates = [
                        ...(item.alpaDates || []).map((d) => ({ ...d, tag: 'A' as const })),
                        ...(item.sakitDates || []).map((d) => ({ ...d, tag: 'S' as const })),
                        ...(item.izinDates || []).map((d) => ({ ...d, tag: 'I' as const })),
                      ].sort((a, b) => b.date.localeCompare(a.date));
                      return (
                        <div
                          key={item.student.id}
                          className="px-3.5 py-2.5 space-y-1.5 text-xs hover:bg-rose-50/30"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`w-5 h-5 rounded-md text-[10px] font-mono-num font-bold flex items-center justify-center shrink-0 ${
                                  idx < 3
                                    ? 'bg-rose-100 text-rose-700'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {idx + 1}
                              </span>
                              <ProfileAvatar
                                src={item.student.photoUrl}
                                name={item.student.name}
                                size="sm"
                                tone="amber"
                              />
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-900 truncate">
                                  {item.student.name}
                                </div>
                                <div className="text-[11px] text-slate-500 truncate">
                                  {formatClassGroupLabel(item.student.classGroup)} · Hadir {item.hadir} hari
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0 tabular-nums">
                              {item.alpa > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold">
                                  A:{item.alpa}
                                </span>
                              )}
                              {item.sakit > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                                  S:{item.sakit}
                                </span>
                              )}
                              {item.izin > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 text-[10px] font-bold">
                                  I:{item.izin}
                                </span>
                              )}
                              <span className="px-1.5 py-0.5 rounded bg-slate-900 text-white text-[10px] font-mono-num font-bold">
                                {totalAbs}x
                              </span>
                            </div>
                          </div>
                          {recentAbsDates.length > 0 && (
                            <div className="pl-7 flex flex-wrap gap-1">
                              {recentAbsDates.slice(0, 4).map((d, di) => (
                                <button
                                  key={`${d.date}-${d.tag}-${di}`}
                                  type="button"
                                  onClick={() => onJumpToDay(d.date)}
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono-num font-medium border ${
                                    d.tag === 'A'
                                      ? 'bg-rose-50 border-rose-200 text-rose-700'
                                      : d.tag === 'S'
                                        ? 'bg-amber-50 border-amber-200 text-amber-800'
                                        : 'bg-sky-50 border-sky-200 text-sky-800'
                                  }`}
                                >
                                  {d.tag} · {formatDateID(d.date)}
                                </button>
                              ))}
                              {recentAbsDates.length > 4 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAuditSearch(item.student.name);
                                    setAbsenceFilter('semua');
                                    setActiveAuditTab('rincian_absen');
                                  }}
                                  className="text-[10px] font-semibold text-sky-700 hover:underline px-1"
                                >
                                  +{recentAbsDates.length - 4} tanggal →
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: DAFTAR SANTRI SERING ALFA, SAKIT, IZIN BESERTA RINCIAN TANGGAL */}
          {activeAuditTab === 'rincian_absen' && (
            <div className="p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      {
                        id: 'semua' as AbsenceCategoryFilter,
                        label: 'Semua Tidak Hadir',
                        count: mostAbsentStudents.length,
                        activeCls: 'bg-slate-900 text-white border-slate-900',
                      },
                      {
                        id: 'alpa' as AbsenceCategoryFilter,
                        label: 'Sering Alfa',
                        count: absenceTotals.alpaCount,
                        activeCls: 'bg-rose-600 text-white border-rose-600',
                      },
                      {
                        id: 'sakit' as AbsenceCategoryFilter,
                        label: 'Sering Sakit',
                        count: absenceTotals.sakitCount,
                        activeCls: 'bg-amber-500 text-white border-amber-500',
                      },
                      {
                        id: 'izin' as AbsenceCategoryFilter,
                        label: 'Sering Izin',
                        count: absenceTotals.izinCount,
                        activeCls: 'bg-sky-600 text-white border-sky-600',
                      },
                    ] as const
                  ).map((f) => {
                    const active = absenceFilter === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setAbsenceFilter(f.id)}
                        className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                          active
                            ? f.activeCls
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span>{f.label}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded font-mono-num text-[10px] font-bold ${
                            active
                              ? 'bg-white/20 text-white'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {f.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="relative w-full sm:w-56">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={auditSearch}
                    onChange={(e) => setAuditSearch(e.target.value)}
                    placeholder="Cari nama santri / kelas..."
                    className="w-full min-h-[34px] pl-8 pr-7 py-1 rounded-lg border border-slate-200 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
                  />
                  {auditSearch && (
                    <button
                      type="button"
                      onClick={() => setAuditSearch('')}
                      aria-label="Hapus pencarian"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {filteredAbsenceAuditList.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-5 text-center text-xs text-slate-500">
                  Tidak ada santri yang tercatat{' '}
                  {absenceFilter === 'alpa'
                    ? 'Alfa'
                    : absenceFilter === 'sakit'
                      ? 'Sakit'
                      : absenceFilter === 'izin'
                        ? 'Izin'
                        : 'Alfa, Sakit, maupun Izin'}{' '}
                  sesuai filter saat ini.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden bg-white max-h-[420px] overflow-y-auto">
                  {filteredAbsenceAuditList.map((item) => {
                    const alpaDates = item.alpaDates ?? [];
                    const sakitDates = item.sakitDates ?? [];
                    const izinDates = item.izinDates ?? [];
                    const unloggedAlpa = Math.max(0, item.alpa - alpaDates.length);
                    const unloggedSakit = Math.max(0, item.sakit - sakitDates.length);
                    const unloggedIzin = Math.max(0, item.izin - izinDates.length);

                    return (
                      <div
                        key={item.student.id}
                        className="p-3.5 space-y-2.5 hover:bg-slate-50/60 transition-colors"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <ProfileAvatar
                              src={item.student.photoUrl}
                              name={item.student.name}
                              size="sm"
                              tone={item.alpa > 0 ? 'amber' : 'sky'}
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 truncate">
                                {item.student.name}
                              </div>
                              <div className="text-[11px] text-slate-500 truncate">
                                {formatClassGroupLabel(item.student.classGroup)} · Wali: {item.student.parentName} ({item.student.parentPhone})
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0 tabular-nums">
                            {item.alpa > 0 && (
                              <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 text-[11px] font-bold">
                                Alfa: {item.alpa}x
                              </span>
                            )}
                            {item.sakit > 0 && (
                              <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[11px] font-bold">
                                Sakit: {item.sakit}x
                              </span>
                            )}
                            {item.izin > 0 && (
                              <span className="px-2 py-0.5 rounded-md bg-sky-100 text-sky-800 text-[11px] font-bold">
                                Izin: {item.izin}x
                              </span>
                            )}
                            <span className="px-2 py-0.5 rounded-md bg-teal-50 text-teal-700 text-[11px] font-semibold">
                              Hadir: {item.hadir}x
                            </span>
                          </div>
                        </div>

                        {/* Rincian Tanggal per Status */}
                        <div className="pl-0 sm:pl-10 space-y-1.5 text-[11px]">
                          {(absenceFilter === 'semua' || absenceFilter === 'alpa') &&
                            item.alpa > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-bold text-rose-700 min-w-[44px]">
                                  Alfa:
                                </span>
                                {alpaDates.map((d, i) => (
                                  <button
                                    key={`alpa-${d.date}-${i}`}
                                    type="button"
                                    onClick={() => onJumpToDay(d.date)}
                                    title={d.note || `Lihat absensi ${formatShortDayDate(d.date)}`}
                                    className="px-2 py-0.5 rounded-md bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 font-mono-num text-[10px] font-semibold transition-colors"
                                  >
                                    {formatShortDayDate(d.date)}
                                    {d.note ? ` · ${d.note}` : ''}
                                  </button>
                                ))}
                                {unloggedAlpa > 0 && (
                                  <span className="px-2 py-0.5 rounded-md bg-rose-50/70 border border-dashed border-rose-200 text-rose-700 text-[10px]">
                                    +{unloggedAlpa} hari pada rekap bulanan
                                  </span>
                                )}
                              </div>
                            )}

                          {(absenceFilter === 'semua' || absenceFilter === 'sakit') &&
                            item.sakit > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-bold text-amber-800 min-w-[44px]">
                                  Sakit:
                                </span>
                                {sakitDates.map((d, i) => (
                                  <button
                                    key={`sakit-${d.date}-${i}`}
                                    type="button"
                                    onClick={() => onJumpToDay(d.date)}
                                    title={d.note || `Lihat absensi ${formatShortDayDate(d.date)}`}
                                    className="px-2 py-0.5 rounded-md bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 font-mono-num text-[10px] font-semibold transition-colors"
                                  >
                                    {formatShortDayDate(d.date)}
                                    {d.note ? ` · ${d.note}` : ''}
                                  </button>
                                ))}
                                {unloggedSakit > 0 && (
                                  <span className="px-2 py-0.5 rounded-md bg-amber-50/70 border border-dashed border-amber-200 text-amber-800 text-[10px]">
                                    +{unloggedSakit} hari pada rekap bulanan
                                  </span>
                                )}
                              </div>
                            )}

                          {(absenceFilter === 'semua' || absenceFilter === 'izin') &&
                            item.izin > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-bold text-sky-800 min-w-[44px]">
                                  Izin:
                                </span>
                                {izinDates.map((d, i) => (
                                  <button
                                    key={`izin-${d.date}-${i}`}
                                    type="button"
                                    onClick={() => onJumpToDay(d.date)}
                                    title={d.note || `Lihat absensi ${formatShortDayDate(d.date)}`}
                                    className="px-2 py-0.5 rounded-md bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 font-mono-num text-[10px] font-semibold transition-colors"
                                  >
                                    {formatShortDayDate(d.date)}
                                    {d.note ? ` · ${d.note}` : ''}
                                  </button>
                                ))}
                                {unloggedIzin > 0 && (
                                  <span className="px-2 py-0.5 rounded-md bg-sky-50/70 border border-dashed border-sky-200 text-sky-800 text-[10px]">
                                    +{unloggedIzin} hari pada rekap bulanan
                                  </span>
                                )}
                              </div>
                            )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
