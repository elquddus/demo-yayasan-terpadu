import React, { useMemo, useState } from 'react';
import {
  BookHeart,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Megaphone,
  MessageCircle,
  Plus,
  QrCode,
  Users,
} from 'lucide-react';
import {
  AcademicCalendarEvent,
  Announcement,
  AttendanceRecord,
  AttendanceStatus,
  ClassGroup,
  DailyJournal,
  LeaveNotice,
  SchoolUnit,
  Student,
} from '../../types/school';
import {
  formatClassGroupLabel,
  formatDateDMY,
  formatDateID,
  formatHijriDateID,
  getWeekdayNameID,
} from '../../utils/formatters';
import { ProfileAvatar } from '../ProfileAvatar';

type PresensiTab = 'semua' | 'izin' | 'belum';

interface GuruDesktopDashboardProps {
  isTPA: boolean;
  unit: SchoolUnit;
  schoolName: string;
  teacherName: string;
  teacherRole: string;
  selectedClass: ClassGroup;
  availableClasses: ClassGroup[];
  canSwitchClass: boolean;
  onSelectClass: (cls: ClassGroup) => void;
  students: Student[];
  attendance: AttendanceRecord[];
  journals: DailyJournal[];
  leaveNotices: LeaveNotice[];
  announcements: Announcement[];
  upcomingEvents: AcademicCalendarEvent[];
  todayIso: string;
  pendingSavingsCount: number;
  searchQuery?: string;
  onNavigateTab: (tab: 'presensi' | 'absensi' | 'tabungan' | 'jurnal' | 'kalender' | 'notulen' | 'rekap') => void;
  onOpenStudentDetail: (studentId: string) => void;
  onQuickSetStatus: (studentId: string, status: AttendanceStatus) => void;
  onConfirmLeave: (noticeId: string) => void;
  onSelectStudentForJournal: (studentId: string) => void;
  onOpenQrScanner: (tab: 'absensi' | 'tabungan') => void;
  onOpenWhatsApp: () => void;
}

const SHORT_MONTHS = [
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

function formatShortDate(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  const d = Number(parts[2]);
  const m = Number(parts[1]) - 1;
  return `${d} ${SHORT_MONTHS[m] || ''}`;
}

export const GuruDesktopDashboard: React.FC<GuruDesktopDashboardProps> = ({
  isTPA,
  selectedClass,
  availableClasses,
  canSwitchClass,
  onSelectClass,
  students,
  attendance,
  journals,
  leaveNotices,
  announcements,
  upcomingEvents,
  todayIso,
  pendingSavingsCount,
  searchQuery = '',
  onNavigateTab,
  onOpenStudentDetail,
  onQuickSetStatus,
  onConfirmLeave,
  onSelectStudentForJournal,
  onOpenQrScanner,
  onOpenWhatsApp,
}) => {
  const [tableTab, setTableTab] = useState<PresensiTab>('semua');

  const accentPrimary = isTPA ? '#0F766E' : '#132E51';
  const accentBright = isTPA ? '#0D9488' : '#0E93B8';
  const orangeColor = '#E06D1F';

  const classLabel = formatClassGroupLabel(selectedClass);
  const classTitle = isTPA ? classLabel : `Kelas ${classLabel}`;
  const studentWord = isTPA ? 'Santri' : 'Anak';

  const attendanceMap = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const a of attendance) map.set(a.studentId, a);
    return map;
  }, [attendance]);

  const studentIds = useMemo(() => new Set(students.map((s) => s.id)), [students]);

  const todayJournals = useMemo(
    () =>
      journals.filter(
        (j) => studentIds.has(j.studentId) && j.date === todayIso
      ),
    [journals, studentIds, todayIso]
  );

  const latestJournalByStudent = useMemo(() => {
    const map = new Map<string, DailyJournal>();
    for (const j of journals) {
      if (!studentIds.has(j.studentId)) continue;
      if (!map.has(j.studentId) || j.date === todayIso) {
        if (!map.has(j.studentId) || map.get(j.studentId)!.date !== todayIso) {
          map.set(j.studentId, j);
        }
      }
    }
    return map;
  }, [journals, studentIds, todayIso]);

  const summary = useMemo(() => {
    let male = 0;
    let female = 0;
    let hadir = 0;
    let izinSakit = 0;
    let alpa = 0;
    let belum = 0;

    for (const s of students) {
      if (s.gender === 'L') male++;
      else female++;
      const rec = attendanceMap.get(s.id);
      const dayEntry =
        rec?.weeklyLog?.[todayIso] ??
        (rec?.date === todayIso ? { status: rec.status } : undefined);
      const st = dayEntry?.status ?? 'Belum Absen';
      if (st === 'Hadir') hadir++;
      else if (st === 'Izin' || st === 'Sakit') izinSakit++;
      else if (st === 'Alpa') alpa++;
      else belum++;
    }

    const total = students.length;
    const hadirPct = total > 0 ? Math.round((hadir / total) * 100) : 0;
    const journalStudentCount = new Set(todayJournals.map((j) => j.studentId)).size;
    const journalPct = total > 0 ? Math.round((journalStudentCount / total) * 100) : 0;

    return {
      total,
      male,
      female,
      hadir,
      izinSakit,
      alpa,
      belum,
      hadirPct,
      journalStudentCount,
      journalPct,
    };
  }, [students, attendanceMap, todayIso, todayJournals]);

  const pendingLeaves = useMemo(
    () => leaveNotices.filter((n) => n.classGroup === selectedClass && !n.confirmedByTeacher),
    [leaveNotices, selectedClass]
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const rows = useMemo(() => {
    return students
      .map((s) => {
        const rec = attendanceMap.get(s.id);
        const dayEntry =
          rec?.weeklyLog?.[todayIso] ??
          (rec?.date === todayIso
            ? { status: rec.status, arrivalTime: rec.arrivalTime, note: rec.note }
            : undefined);
        const status: AttendanceStatus = dayEntry?.status ?? 'Belum Absen';
        const arrivalTime = dayEntry?.arrivalTime || '';
        const latestJrn = latestJournalByStudent.get(s.id);
        const leave = pendingLeaves.find((n) => n.studentId === s.id);
        return { student: s, status, arrivalTime, note: dayEntry?.note || '', latestJrn, leave };
      })
      .filter((row) => {
        if (tableTab === 'izin' && row.status !== 'Izin' && row.status !== 'Sakit' && !row.leave) {
          return false;
        }
        if (tableTab === 'belum' && row.status !== 'Belum Absen') return false;
        if (!normalizedQuery) return true;
        return (
          row.student.name.toLowerCase().includes(normalizedQuery) ||
          (row.student.nis || '').toLowerCase().includes(normalizedQuery) ||
          (row.student.parentName || '').toLowerCase().includes(normalizedQuery) ||
          (row.latestJrn?.hafalan || '').toLowerCase().includes(normalizedQuery) ||
          (row.latestJrn?.activityNote || '').toLowerCase().includes(normalizedQuery)
        );
      });
  }, [students, attendanceMap, todayIso, latestJournalByStudent, pendingLeaves, tableTab, normalizedQuery]);

  const latestJournal = todayJournals[0] || journals.find((j) => studentIds.has(j.studentId));

  return (
    <div className="space-y-5">
      {/* Header Row matching reference */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl lg:text-2xl font-bold text-[#0F2744] tracking-tight truncate">
            Dashboard {isTPA ? 'Ustadz' : 'Guru'} — {classTitle}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="truncate">
              {isTPA
                ? 'Kelola Absensi Halaqah, Setoran Mengaji & Buku Penghubung Santri'
                : 'Kelola Absensi, Jurnal Pembelajaran & Perkembangan Hafalan Siswa'}
            </span>
            <span className="hidden sm:inline text-slate-300" aria-hidden="true">•</span>
            <span className="inline-flex items-center gap-1 font-semibold text-[#0F2744] tabular-nums whitespace-nowrap">
              <CalendarDays className="w-3.5 h-3.5 text-[#0E93B8] shrink-0" />
              {getWeekdayNameID(todayIso)}, {formatDateID(todayIso)} · {formatHijriDateID(todayIso)}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {canSwitchClass && availableClasses.length > 1 && (
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white border border-slate-200/90 shadow-xs max-w-full overflow-x-auto no-scrollbar">
              {availableClasses.slice(0, 3).map((grp) => {
                const active = grp === selectedClass;
                return (
                  <button
                    key={grp}
                    type="button"
                    onClick={() => onSelectClass(grp)}
                    className={`h-8 px-2.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                      active
                        ? 'text-white shadow-xs'
                        : 'text-slate-600 hover:text-[#0F2744] hover:bg-slate-50'
                    }`}
                    style={active ? { backgroundColor: accentPrimary } : undefined}
                  >
                    {formatClassGroupLabel(grp)}
                  </button>
                );
              })}
            </div>
          )}

          <button
            type="button"
            onClick={() => onNavigateTab('absensi')}
            className="h-9 px-3.5 rounded-xl text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-opacity hover:opacity-95 whitespace-nowrap shadow-xs"
            style={{ backgroundColor: accentBright }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Input Absensi</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('jurnal')}
            className="h-9 px-3.5 rounded-xl text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-opacity hover:opacity-95 whitespace-nowrap shadow-xs"
            style={{ backgroundColor: orangeColor }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isTPA ? 'Setoran Mengaji' : 'Jurnal Harian'}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenQrScanner('absensi')}
            className="h-9 px-3 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-[#0F2744] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shadow-xs"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>Scan QR</span>
          </button>
        </div>
      </div>

      {/* 70/30 Bento Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px] gap-5 items-start">
        {/* LEFT COLUMN */}
        <div className="space-y-5 min-w-0">
          {/* 4 KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <button
              type="button"
              onClick={() => onNavigateTab('absensi')}
              className="text-left rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] hover:border-slate-300 p-4 transition-colors flex flex-col justify-between gap-2.5"
            >
              <div className="w-8 h-8 rounded-xl bg-slate-50 flex items-center justify-center text-[#0F2744]">
                <Users className="w-4 h-4" />
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-500 truncate">
                  Total {isTPA ? 'Santri' : 'Siswa'}
                </div>
                <div className="text-xl font-extrabold text-[#0F2744] tracking-tight tabular-nums mt-0.5">
                  {summary.total} {studentWord}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5 truncate tabular-nums">
                  {summary.male} Laki-laki · {summary.female} Perempuan
                </div>
              </div>
              <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: '100%', backgroundColor: accentBright }}
                />
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('absensi')}
              className="text-left rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] hover:border-slate-300 p-4 transition-colors flex flex-col justify-between gap-2.5"
            >
              <div className="w-8 h-8 rounded-xl bg-slate-50 flex items-center justify-center text-[#0F2744]">
                <ClipboardCheck className="w-4 h-4" />
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-500 truncate">
                  Kehadiran Hari Ini
                </div>
                <div className="text-xl font-extrabold text-[#0F2744] tracking-tight tabular-nums mt-0.5">
                  {summary.hadir} / {summary.total} Hadir
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5 truncate tabular-nums">
                  {summary.hadirPct}% · {summary.izinSakit} Izin/Sakit · {summary.alpa} Alpa
                </div>
              </div>
              <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${summary.hadirPct}%`, backgroundColor: accentBright }}
                />
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('jurnal')}
              className="text-left rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] hover:border-slate-300 p-4 transition-colors flex flex-col justify-between gap-2.5"
            >
              <div className="w-8 h-8 rounded-xl bg-slate-50 flex items-center justify-center text-[#0F2744]">
                <BookOpen className="w-4 h-4" />
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-500 truncate">
                  Jurnal Penghubung
                </div>
                <div className="text-xl font-extrabold text-[#0F2744] tracking-tight mt-0.5 truncate">
                  {todayJournals.length > 0 ? 'Sudah Diinput' : 'Belum Diinput'}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                  {todayJournals.length > 0
                    ? `${todayJournals.length} catatan hari ini`
                    : 'Klik untuk mulai mencatat'}
                </div>
              </div>
              <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: todayJournals.length > 0 ? '100%' : '18%',
                    backgroundColor: accentBright,
                  }}
                />
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab(!isTPA && pendingSavingsCount > 0 ? 'tabungan' : 'jurnal')}
              className="text-left rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] hover:border-slate-300 p-4 transition-colors flex flex-col justify-between gap-2.5"
            >
              <div className="w-8 h-8 rounded-xl bg-slate-50 flex items-center justify-center text-[#0F2744]">
                <BookHeart className="w-4 h-4" />
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-500 truncate">
                  {isTPA ? 'Setoran Mengaji' : 'Setoran Hafalan'}
                </div>
                <div className="text-xl font-extrabold text-[#0F2744] tracking-tight tabular-nums mt-0.5">
                  {summary.journalStudentCount} / {summary.total} {isTPA ? 'Santri' : 'Siswa'}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5 truncate tabular-nums">
                  {!isTPA && pendingSavingsCount > 0
                    ? `${pendingSavingsCount} tabungan menunggu`
                    : `${summary.journalPct}% tercatat hari ini`}
                </div>
              </div>
              <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${Math.max(summary.journalPct, summary.journalStudentCount > 0 ? 12 : 0)}%`,
                    backgroundColor: accentPrimary,
                  }}
                />
              </div>
            </button>
          </div>

          {/* Presensi & Catatan Santri Hari Ini */}
          <section className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden">
            <div className="px-5 pt-4 border-b border-slate-100 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Users className="w-4 h-4 text-[#0F2744] shrink-0" />
                  <h3 className="text-[15px] font-bold text-[#0F2744] truncate">
                    Presensi &amp; Catatan {isTPA ? 'Santri' : 'Siswa'} Hari Ini
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('absensi')}
                  className="text-xs font-semibold hover:underline whitespace-nowrap shrink-0"
                  style={{ color: accentBright }}
                >
                  Kelola Lengkap
                </button>
              </div>

              <div className="flex items-center gap-5 overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'semua' as PresensiTab, label: `Daftar ${isTPA ? 'Santri' : 'Siswa'} (${students.length})` },
                    { id: 'izin' as PresensiTab, label: `Izin & Sakit (${summary.izinSakit + pendingLeaves.length})` },
                    { id: 'belum' as PresensiTab, label: `Belum Absen (${summary.belum})` },
                  ] as const
                ).map((t) => {
                  const active = tableTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTableTab(t.id)}
                      className={`pb-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors tabular-nums ${
                        active
                          ? 'text-[#0F2744]'
                          : 'border-transparent text-slate-500 hover:text-[#0F2744]'
                      }`}
                      style={active ? { borderColor: accentPrimary } : undefined}
                    >
                      {t.label}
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
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Catatan / Hafalan</th>
                    <th className="px-5 py-2.5 text-right">Aksi Cepat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-5 py-8 text-center text-xs text-slate-500">
                        Tidak ada data sesuai filter saat ini.
                      </td>
                    </tr>
                  ) : (
                    rows.slice(0, 12).map(({ student, status, arrivalTime, note, latestJrn, leave }) => {
                      const badgeCls =
                        status === 'Hadir'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                          : status === 'Izin' || status === 'Sakit'
                            ? 'bg-amber-50 text-amber-800 border-amber-200/80'
                            : status === 'Alpa'
                              ? 'bg-rose-50 text-rose-700 border-rose-200/80'
                              : 'bg-slate-100 text-slate-600 border-slate-200';
                      const caption = leave
                        ? `${leave.type}: ${leave.reason}`
                        : latestJrn?.setoranDetail || latestJrn?.hafalan || note || 'Belum ada catatan';
                      return (
                        <tr key={student.id} className="hover:bg-slate-50/60 transition-colors">
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <ProfileAvatar
                                src={student.photoUrl}
                                name={student.name}
                                size="sm"
                                tone={isTPA ? 'emerald' : 'sky'}
                              />
                              <div className="min-w-0">
                                <div className="text-[13px] font-semibold text-[#0F2744] truncate max-w-[180px]">
                                  {student.name}
                                </div>
                                <div className="text-[11px] text-slate-400 tabular-nums">
                                  NIS {student.nis || '-'}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${badgeCls}`}
                            >
                              {status}
                              {status === 'Hadir' && arrivalTime ? ` · ${arrivalTime}` : ''}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600 max-w-[240px] truncate">
                            {caption}
                          </td>
                          <td className="px-5 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => onOpenStudentDetail(student.id)}
                                className="h-7 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold transition-colors"
                              >
                                Detail
                              </button>
                              {leave ? (
                                <button
                                  type="button"
                                  onClick={() => onConfirmLeave(leave.id)}
                                  className="h-7 px-2.5 rounded-lg text-white text-[11px] font-semibold transition-opacity hover:opacity-95"
                                  style={{ backgroundColor: accentBright }}
                                >
                                  Setujui {leave.type}
                                </button>
                              ) : status === 'Belum Absen' ? (
                                <button
                                  type="button"
                                  onClick={() => onQuickSetStatus(student.id, 'Hadir')}
                                  className="h-7 px-2.5 rounded-lg text-white text-[11px] font-semibold transition-opacity hover:opacity-95"
                                  style={{ backgroundColor: accentPrimary }}
                                >
                                  Tandai Hadir
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => onSelectStudentForJournal(student.id)}
                                  className="h-7 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[#0F2744] text-[11px] font-semibold transition-colors"
                                >
                                  {isTPA ? 'Catat Mengaji' : 'Catat Hafalan'}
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
          </section>

          {/* Jurnal Pembelajaran Hari Ini */}
          <section className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <BookOpen className="w-4 h-4 text-[#0F2744] shrink-0" />
                <h3 className="text-[15px] font-bold text-[#0F2744] truncate">
                  {isTPA ? 'Setoran & Buku Penghubung Terbaru' : 'Jurnal Pembelajaran Hari Ini'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('jurnal')}
                className="text-xs font-semibold hover:underline whitespace-nowrap shrink-0"
                style={{ color: accentBright }}
              >
                {todayJournals.length > 0 ? 'Tambah / Lihat Semua' : 'Input Sekarang'}
              </button>
            </div>

            {latestJournal ? (
              <div className="space-y-2">
                <div className="text-sm font-bold text-[#0F2744]">
                  {latestJournal.setoranDetail || latestJournal.hafalan}
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {latestJournal.bukuPenghubungNote || latestJournal.activityNote}
                </p>
                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>
                      Terkirim ke wali {isTPA ? 'santri' : 'murid'} · {formatDateDMY(latestJournal.date)}
                    </span>
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-semibold">
                    {latestJournal.mood}
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 py-2">
                Belum ada jurnal harian tercatat untuk kelas ini. Klik tombol Input Sekarang untuk mengirim perkembangan ke wali.
              </p>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN */}
        <div className="space-y-5 min-w-0">
          {/* Pengumuman & Komunikasi Wali */}
          <section className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Megaphone className="w-4 h-4 text-[#0F2744] shrink-0" />
                <h3 className="text-[15px] font-bold text-[#0F2744] truncate">
                  Pengumuman &amp; Wali
                </h3>
              </div>
              <button
                type="button"
                onClick={onOpenWhatsApp}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:underline shrink-0"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WA</span>
              </button>
            </div>

            {pendingLeaves.length > 0 && (
              <div className="rounded-xl bg-amber-50/80 border border-amber-200/80 p-3 space-y-1">
                <div className="text-xs font-bold text-amber-900">
                  {pendingLeaves.length} Izin / Sakit Menunggu Konfirmasi
                </div>
                <p className="text-[11px] text-amber-800 truncate">
                  {pendingLeaves[0].studentName}: {pendingLeaves[0].reason}
                </p>
              </div>
            )}

            {announcements.length === 0 ? (
              <p className="text-xs text-slate-500">Belum ada pengumuman aktif.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {announcements.slice(0, 3).map((ann) => (
                  <div key={ann.id} className="py-2.5 first:pt-0 last:pb-0 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#0F2744] truncate">
                        {ann.title}
                      </span>
                      <span className="text-[10px] text-slate-400 shrink-0">
                        {formatShortDate(ann.date)}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 line-clamp-2">
                      {ann.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Agenda Kelas Terdekat */}
          <section className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <CalendarDays className="w-4 h-4 text-[#0F2744] shrink-0" />
                <h3 className="text-[15px] font-bold text-[#0F2744] truncate">
                  Agenda Kelas Terdekat
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('kalender')}
                className="text-xs font-semibold hover:underline shrink-0"
                style={{ color: accentBright }}
              >
                Kalender
              </button>
            </div>

            {upcomingEvents.length === 0 ? (
              <p className="text-xs text-slate-500">Belum ada agenda mendatang.</p>
            ) : (
              <div className="space-y-2.5">
                {upcomingEvents.slice(0, 3).map((ev) => (
                  <div
                    key={ev.id}
                    className="pl-3 border-l-2 space-y-0.5"
                    style={{ borderColor: ev.isHoliday ? '#E06D1F' : accentBright }}
                  >
                    <div className="text-[10px] font-semibold text-slate-400">
                      {ev.endDate && ev.endDate !== ev.startDate
                        ? `${formatShortDate(ev.startDate)} – ${formatShortDate(ev.endDate)}`
                        : formatShortDate(ev.startDate)}
                    </div>
                    <div className="text-xs font-semibold text-[#0F2744] leading-snug">
                      {ev.title}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
