import React, { useMemo, useState } from 'react';
import {
  Building2,
  Calendar as CalendarIcon,
  CalendarDays,
  ChevronRight,
  Cloud,
  CloudOff,
  FileSpreadsheet,
  FolderArchive,
  GraduationCap,
  LayoutGrid,
  Loader2,
  LogOut,
  Megaphone,
  MessageCircle,
  Plus,
  QrCode,
  Search,
  Settings,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  X,
  FileText,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  AcademicCalendarEvent,
  Announcement,
  BillItem,
  CashbookEntry,
  UnitFilterMode,
  YayasanRole,
} from '../../types/school';
import {
  formatDateID,
  formatHijriDateID,
  getLocalTodayISO,
  getWeekdayNameID,
} from '../../utils/formatters';
import {
  isHolidayCalendarEvent,
  matchesCalendarEventScope,
} from '../../utils/academicCalendar';
import { mergeWithNationalHolidays } from '../../data/nationalHolidays';
import { NotificationBell } from '../notifications/NotificationBell';
import { PushNotificationBanner } from '../notifications/PushNotificationBanner';
import { ProfileAvatar } from '../ProfileAvatar';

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

function getIslamicGreetingWib(): string {
  try {
    const hourStr = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      hour12: false,
    }).format(new Date());
    const h = Number(hourStr);
    if (h >= 4 && h < 11) return 'Assalamualaikum, selamat pagi';
    if (h >= 11 && h < 15) return 'Assalamualaikum, selamat siang';
    if (h >= 15 && h < 18) return 'Assalamualaikum, selamat sore';
    return 'Assalamualaikum, selamat malam';
  } catch {
    return 'Assalamualaikum';
  }
}

export interface MobileAdminBankingHomeProps {
  role: YayasanRole;
  displayName: string;
  roleTitle: string;
  profilePhotoUrl?: string;
  onUploadPhoto?: (photoUrl: string, sizeBytes: number) => void;
  onUploadPhotoError?: (message: string) => void;
  schoolName: string;
  academicYear: string;
  unitFilter: UnitFilterMode;
  canFilterUnits: boolean;
  raCount: number;
  tpaCount: number;
  onChangeUnitFilter: (unit: UnitFilterMode) => void;
  activeStudentCount: number;
  activeTeacherCount: number;
  announcementsCount: number;
  announcements?: Announcement[];
  waliAccountCount: number;
  studentAttendance: {
    hadir: number;
    sakit: number;
    izin: number;
    alpa: number;
    belum: number;
    libur: number;
    total: number;
    rate: number;
    isWeekend?: boolean;
  };
  academicCalendar: AcademicCalendarEvent[];
  cashbook: CashbookEntry[];
  bills: BillItem[];
  unpaidBillsCount: number;
  pendingConfirmCount: number;
  syncStatus: {
    isRefreshing: boolean;
    supabaseSynced: boolean;
    hasPendingLocal: boolean;
    timeWib: string;
  };
  onRefreshSync: () => void;
  onNavigateSection: (
    section: 'monitoring' | 'murid' | 'guru' | 'kalender' | 'pengumuman' | 'akun' | 'pengaturan'
  ) => void;
  onNavigateTab: (
    tab: 'kalender' | 'surat' | 'notulen' | 'ppdb' | 'presensi_guru' | 'excel' | 'pengaturan'
  ) => void;
  onSearchSubmit: (query: string) => void;
  onOpenAddStudent: () => void;
  onOpenAddTeacher: () => void;
  onOpenAddAgenda: (dateIso?: string) => void;
  onOpenQrScanner: () => void;
  onOpenMoreMenu: () => void;
  onOpenFinancePending?: () => void;
  canAccessTeacherRecap: boolean;
}

export const MobileAdminBankingHome: React.FC<MobileAdminBankingHomeProps> = ({
  role,
  displayName,
  roleTitle,
  profilePhotoUrl,
  onUploadPhoto,
  onUploadPhotoError,
  schoolName,
  academicYear,
  unitFilter,
  canFilterUnits,
  raCount,
  tpaCount,
  onChangeUnitFilter,
  activeStudentCount,
  activeTeacherCount,
  announcementsCount,
  announcements = [],
  waliAccountCount,
  studentAttendance,
  academicCalendar,
  syncStatus,
  onRefreshSync,
  onNavigateSection,
  onNavigateTab,
  onSearchSubmit,
  onOpenAddStudent,
  onOpenAddTeacher,
  onOpenAddAgenda,
  onOpenMoreMenu,
  canAccessTeacherRecap,
}) => {
  const [searchText, setSearchText] = useState('');
  const [showQuickUnitPicker, setShowQuickUnitPicker] = useState(false);

  const todayIso = useMemo(() => getLocalTodayISO(), []);
  const greeting = useMemo(() => getIslamicGreetingWib(), []);

  const upcomingAgendas = useMemo(() => {
    return mergeWithNationalHolidays(academicCalendar)
      .filter(
        (ev) =>
          (ev.endDate || ev.startDate) >= todayIso &&
          matchesCalendarEventScope(ev, { role, unit: unitFilter })
      )
      .sort((a, b) => a.startDate.localeCompare(b.startDate))
      .slice(0, 2);
  }, [academicCalendar, role, unitFilter, todayIso]);

  const isTpa = unitFilter === 'TPA';
  const heroBg = isTpa
    ? 'bg-gradient-to-br from-[#0B223D] via-[#0F2A4A] to-[#0369A1]'
    : 'bg-gradient-to-br from-[#0F2A4A] via-[#14375E] to-[#1D4E89]';
  const floatingCardBg = isTpa
    ? 'bg-gradient-to-r from-[#0F2A4A] via-[#0369A1] to-[#0EA5E9]'
    : 'bg-gradient-to-r from-[#0F2A4A] via-[#153C68] to-[#0EA5E9]';

  const unitShortLabel =
    unitFilter === 'TPA'
      ? 'Unit TPA Cendekia Nusantara'
      : unitFilter === 'RA'
        ? 'Unit RA Cendekia Nusantara'
        : 'Yayasan Cendekia Nusantara';

  const izinSakitCount = studentAttendance.izin + studentAttendance.sakit;
  const alpaBelumCount = studentAttendance.isWeekend
    ? 0
    : studentAttendance.alpa + studentAttendance.belum;

  const handleSearchFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchText.trim();
    if (!q) {
      onNavigateSection('murid');
      return;
    }
    onSearchSubmit(q);
  };

  return (
    <div className="md:hidden -mx-4 -mt-5 pb-4 bg-[#FDFBF7] min-h-[calc(100vh-5rem)]">
      {/* Curved Geometric Hero Header */}
      <div className="relative z-0 text-white pt-safe pb-16 px-4">
        <div className={`pointer-events-none absolute inset-0 ${heroBg} bg-islamic-pattern-dark rounded-b-[28px] overflow-hidden`}>
          {/* Subtle decorative mosque dome & crescent silhouette (low contrast watermark) */}
          <svg
            aria-hidden="true"
            viewBox="0 0 220 140"
            className="pointer-events-none absolute -right-4 bottom-0 w-48 h-32 text-white/[0.08]"
            fill="currentColor"
          >
            <path d="M168 38a18 18 0 1 0 14 28 14 14 0 1 1-14-28Z" />
            <path d="M110 56c0-18 14-28 24-38 10 10 24 20 24 38v84h-48V56Z" />
            <rect x="92" y="72" width="12" height="68" rx="4" />
            <path d="M98 56l6 16H92l6-16Z" />
            <rect x="166" y="78" width="10" height="62" rx="3" />
            <path d="M171 64l5 14h-10l5-14Z" />
            <path d="M40 94c0-12 9-18 16-24 7 6 16 12 16 24v46H40V94Z" />
          </svg>
        </div>

        {/* Top Bar: Search Pill + Notification Bell + Profile/Menu */}
        <div className="relative z-20 flex items-center gap-2 pt-3">
          <form onSubmit={handleSearchFormSubmit} className="flex-1 min-w-0">
            <div className="flex items-center gap-2 h-10 px-3.5 rounded-full bg-white text-slate-700 shadow-sm">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Cari siswa, guru, menu..."
                aria-label="Cari siswa, guru, atau menu"
                className="w-full min-w-0 bg-transparent text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none"
              />
              {searchText ? (
                <button
                  type="button"
                  onClick={() => setSearchText('')}
                  aria-label="Hapus pencarian"
                  className="text-slate-400 hover:text-slate-600 shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenMoreMenu}
                  aria-label="Buka menu filter dan lainnya"
                  className="text-slate-400 hover:text-slate-600 shrink-0"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </form>

          <div className="shrink-0">
            <NotificationBell variant="circle" />
          </div>

          <button
            type="button"
            onClick={onOpenMoreMenu}
            aria-label="Buka menu akun dan layanan"
            className="w-10 h-10 rounded-full bg-white text-[#112D57] shadow-sm flex items-center justify-center shrink-0 hover:bg-sky-50 transition-colors"
          >
            <LayoutGrid className="w-[18px] h-[18px]" />
          </button>
        </div>

        {/* Greeting Block */}
        <div className="relative z-10 mt-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-[#BAE6FD]">
              {greeting}
            </p>
            <span className="px-2 py-0.5 rounded-md bg-[#0EA5E9] text-white text-[10px] font-bold uppercase tracking-wider shrink-0 whitespace-nowrap">
              MODE DEMO
            </span>
          </div>
          <h1 className="font-serif-brand text-xl font-bold text-white leading-tight mt-0.5 truncate">
            {displayName || roleTitle}
          </h1>
          <div className="flex items-center gap-1.5 mt-1 text-[11px] text-white/80">
            <Building2 className="w-3.5 h-3.5 text-[#F5E7B8] shrink-0" />
            <span className="truncate">
              {schoolName} · TA {academicYear}
            </span>
          </div>
        </div>
      </div>

      {/* Floating Identity Card Overlapping Hero */}
      <div className="relative z-10 px-4 -mt-11">
        <div className={`${floatingCardBg} rounded-2xl p-4 text-white shadow-[0_12px_28px_-10px_rgba(17,45,87,0.45)] border border-white/15`}>
          <div className="flex items-center gap-3.5">
            <ProfileAvatar
              src={profilePhotoUrl}
              name={displayName || roleTitle}
              size="lg"
              tone="whiteOnSky"
              editable={Boolean(onUploadPhoto)}
              ariaLabel={`Ubah foto profil ${roleTitle}`}
              onUpload={onUploadPhoto}
              onUploadError={onUploadPhotoError}
            />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold text-white truncate">
                {unitShortLabel}
              </div>
              <div className="text-[11px] text-white/85 mt-0.5 tabular-nums truncate">
                {activeStudentCount} {isTpa ? 'Santri' : 'Siswa'} · {activeTeacherCount}{' '}
                {isTpa ? 'Ustadz' : 'Guru'} &amp; Staf
              </div>
              <div className="text-[11px] text-[#F5E7B8] mt-0.5 leading-snug tabular-nums">
                {getWeekdayNameID(todayIso)}, {formatDateID(todayIso)} · {formatHijriDateID(todayIso)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (canFilterUnits) {
                  setShowQuickUnitPicker((prev) => !prev);
                } else {
                  onNavigateSection('murid');
                }
              }}
              className="flex flex-col items-end gap-1.5 shrink-0"
            >
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white text-[#112D57] text-[10px] font-bold shadow-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />
                Aktif
              </span>
              <ChevronRight
                className={`w-4 h-4 text-white/85 transition-transform ${
                  showQuickUnitPicker ? 'rotate-90' : ''
                }`}
              />
            </button>
          </div>

          {/* Expandable Compact Unit Filter Pills */}
          {canFilterUnits && showQuickUnitPicker && (
            <div className="mt-3 pt-3 border-t border-white/15 grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'ALL' as UnitFilterMode, label: 'Semua', count: raCount + tpaCount },
                  { id: 'RA' as UnitFilterMode, label: 'RA', count: raCount },
                  { id: 'TPA' as UnitFilterMode, label: 'TPA', count: tpaCount },
                ] as const
              ).map((opt) => {
                const active = unitFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onChangeUnitFilter(opt.id);
                      setShowQuickUnitPicker(false);
                    }}
                    className={`min-h-[34px] px-2 py-1 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 transition-colors ${
                      active
                        ? 'bg-white text-[#112D57] shadow-xs'
                        : 'bg-white/10 text-white/90 hover:bg-white/20'
                    }`}
                  >
                    <span>{opt.label}</span>
                    <span className="text-[10px] opacity-80 tabular-nums">{opt.count}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Section: Ringkasan hari ini */}
      <div className="px-4 mt-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#112D57]">
            Ringkasan hari ini
          </h2>
          <button
            type="button"
            onClick={onRefreshSync}
            disabled={syncStatus.isRefreshing}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-white border border-sky-200 text-sky-700 text-xs font-semibold shadow-2xs active:scale-95 transition-transform disabled:opacity-60"
          >
            {syncStatus.isRefreshing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : syncStatus.supabaseSynced ? (
              <Cloud className="w-3.5 h-3.5" />
            ) : (
              <CloudOff className="w-3.5 h-3.5 text-amber-600" />
            )}
            <span className="tabular-nums">
              {syncStatus.isRefreshing
                ? 'Sync...'
                : syncStatus.timeWib
                  ? syncStatus.timeWib.replace(' WIB', '')
                  : 'Sync'}
            </span>
          </button>
        </div>

        {/* 3-Column Metric Strip Card */}
        <div className="rounded-2xl bg-white border border-[#E6E1D6] p-3.5 shadow-[0_2px_10px_-4px_rgba(17,45,87,0.08)]">
          <div className="grid grid-cols-3 divide-x divide-slate-100">
            <button
              type="button"
              onClick={() => onNavigateSection('murid')}
              className="flex flex-col items-center text-center px-1 gap-1.5 active:opacity-70"
            >
              <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center">
                <GraduationCap className="w-4 h-4" />
              </div>
              <div className="text-[10px] font-medium text-slate-500 leading-none">
                {isTpa ? 'Santri' : 'Siswa'}
              </div>
              <div className="text-sm font-bold text-[#112D57] tabular-nums leading-none">
                {activeStudentCount}
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateSection('guru')}
              className="flex flex-col items-center text-center px-1 gap-1.5 active:opacity-70"
            >
              <div className="w-9 h-9 rounded-xl bg-[#EEF3FA] text-[#112D57] flex items-center justify-center">
                <Users className="w-4 h-4" />
              </div>
              <div className="text-[10px] font-medium text-slate-500 leading-none">
                {isTpa ? 'Ustadz' : 'Guru'}
              </div>
              <div className="text-sm font-bold text-[#112D57] tabular-nums leading-none">
                {activeTeacherCount}
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateSection('monitoring')}
              className="flex flex-col items-center text-center px-1 gap-1.5 active:opacity-70"
            >
              <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center">
                <UserCheck className="w-4 h-4" />
              </div>
              <div className="text-[10px] font-medium text-slate-500 leading-none">
                Hadir
              </div>
              <div className="text-sm font-bold text-[#112D57] tabular-nums leading-none">
                {studentAttendance.isWeekend ? 'Libur' : `${Math.round(studentAttendance.rate)}%`}
              </div>
            </button>
          </div>
        </div>

        {/* Tinted Quick-Status Tiles */}
        <div className="rounded-2xl bg-white border border-[#E6E1D6] p-3 shadow-[0_2px_10px_-4px_rgba(17,45,87,0.08)]">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onNavigateSection('monitoring')}
              className="rounded-xl bg-sky-50/85 border border-sky-100 p-3 flex items-center gap-2.5 text-left active:scale-[0.98] transition-transform"
            >
              <div className="w-8 h-8 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                <CalendarDays className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#112D57] tabular-nums truncate">
                  {izinSakitCount} Izin
                </div>
                <div className="text-[10px] text-sky-700/80 truncate">
                  {izinSakitCount > 0
                    ? `${studentAttendance.izin} Izin · ${studentAttendance.sakit} Sakit`
                    : 'Nihil hari ini'}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateSection('monitoring')}
              className="rounded-xl bg-[#EEF3FA] border border-[#DCE6F4] p-3 flex items-center gap-2.5 text-left active:scale-[0.98] transition-transform"
            >
              <div className="w-8 h-8 rounded-lg bg-white text-[#112D57] flex items-center justify-center shrink-0">
                <UserCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#112D57] tabular-nums truncate">
                  {studentAttendance.isWeekend ? 'Libur' : `${alpaBelumCount} Belum`}
                </div>
                <div className="text-[10px] text-slate-600 truncate">
                  {studentAttendance.isWeekend
                    ? 'Akhir pekan'
                    : alpaBelumCount > 0
                      ? 'Perlu absensi'
                      : 'Lengkap'}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateSection('pengumuman')}
              className="col-span-2 rounded-xl bg-[#FDF4E7] border border-[#F5DEC0] p-3 flex items-center gap-2.5 text-left active:scale-[0.98] transition-transform"
            >
              <div className="w-8 h-8 rounded-lg bg-[#FCE7CC] text-[#D96B27] flex items-center justify-center shrink-0">
                <Megaphone className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#8F3F0E] tabular-nums truncate">
                  {announcementsCount} Info
                </div>
                <div className="text-[10px] text-[#B45309]/85 truncate">
                  Pengumuman
                </div>
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Section: Layanan utama (4x2 m-banking Icon Grid) */}
      <div className="px-4 mt-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="text-base font-bold text-[#112D57]">
            Layanan utama
          </h2>
          <button
            type="button"
            onClick={onOpenMoreMenu}
            className="text-xs font-semibold text-sky-700 inline-flex items-center gap-0.5 active:opacity-70"
          >
            <span>Semua</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-y-4 gap-x-2">
          {[
            {
              label: 'Absensi',
              icon: CalendarDays,
              bg: 'bg-[#EEF3FA] text-[#112D57]',
              onClick: () => onNavigateSection('monitoring'),
            },
            {
              label: isTpa ? 'Santri' : 'Siswa',
              icon: GraduationCap,
              bg: 'bg-sky-100/80 text-sky-700',
              onClick: () => onNavigateSection('murid'),
            },
            {
              label: isTpa ? 'Ustadz' : 'Guru',
              icon: Users,
              bg: 'bg-indigo-50 text-indigo-700',
              onClick: () => onNavigateSection('guru'),
            },
            {
              label: 'Kalender',
              icon: CalendarIcon,
              bg: 'bg-[#FDF4E7] text-[#D96B27]',
              onClick: () => onNavigateTab('kalender'),
            },
            {
              label: 'Info',
              icon: Megaphone,
              bg: 'bg-amber-50 text-amber-700',
              onClick: () => onNavigateSection('pengumuman'),
            },
            {
              label: 'Akun Wali',
              icon: ShieldCheck,
              bg: 'bg-sky-50 text-sky-700',
              badge: waliAccountCount > 0 ? String(waliAccountCount) : undefined,
              onClick: () => onNavigateSection('akun'),
            },
            canAccessTeacherRecap
              ? {
                  label: 'Pegawai',
                  icon: UserCheck,
                  bg: 'bg-[#EEF3FA] text-[#1B3B6F]',
                  onClick: () => onNavigateTab('presensi_guru'),
                }
              : {
                  label: 'Laporan',
                  icon: FileSpreadsheet,
                  bg: 'bg-[#EEF3FA] text-[#1B3B6F]',
                  onClick: () => onNavigateTab('excel'),
                },
            {
              label: 'Lainnya',
              icon: LayoutGrid,
              bg: 'bg-slate-100 text-[#112D57]',
              onClick: onOpenMoreMenu,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                onClick={item.onClick}
                className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform"
              >
                <div className="relative">
                  <div
                    className={`w-13 h-13 w-[52px] h-[52px] rounded-2xl ${item.bg} flex items-center justify-center shadow-2xs`}
                  >
                    <Icon className="w-[22px] h-[22px]" />
                  </div>
                </div>
                <span className="text-[11px] font-medium text-slate-700 leading-tight text-center truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Section: Pengumuman Sekolah */}
      <div className="px-4 mt-6">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-base font-bold text-[#112D57] truncate">
              Pengumuman
            </h2>
            {announcements.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-md bg-[#D96B27] text-white text-[10px] font-bold leading-none tabular-nums shrink-0">
                {announcements.length}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => onNavigateSection('pengumuman')}
            className={`text-xs font-semibold shrink-0 ${
              isTpa ? 'text-[#0F766E]' : 'text-sky-700'
            }`}
          >
            Lihat semua
          </button>
        </div>

        {announcements.length === 0 ? (
          <button
            type="button"
            onClick={() => onNavigateSection('pengumuman')}
            className="w-full rounded-2xl bg-white border border-dashed border-[#DFD8C8] p-4 text-center text-xs text-slate-500"
          >
            Belum ada pengumuman aktif terbaru.
          </button>
        ) : (
          <div className="space-y-2">
            {announcements.slice(0, 2).map((ann) => (
              <button
                key={ann.id}
                type="button"
                onClick={() => onNavigateSection('pengumuman')}
                className="w-full rounded-2xl bg-white border border-[#E6E1D6] p-3 flex items-start gap-3 text-left shadow-2xs active:scale-[0.99] transition-transform"
              >
                <div className="w-10 h-10 rounded-xl bg-[#FDF4E7] border border-[#F5DEC0] text-[#D96B27] flex items-center justify-center shrink-0 mt-0.5">
                  <Megaphone className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-[#112D57] truncate">
                    {ann.title}
                  </div>
                  <p className="text-[11px] text-slate-600 mt-0.5 line-clamp-2 leading-relaxed">
                    {ann.content}
                  </p>
                  <div className="text-[10px] text-slate-400 mt-1 truncate">
                    {ann.author} · {formatDateID(ann.date)}
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-300 shrink-0 mt-1" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Section: Agenda Terdekat (compact 2-row peek) */}
      <div className="px-4 mt-6">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <h2 className="text-base font-bold text-[#112D57]">
            Agenda terdekat
          </h2>
          <button
            type="button"
            onClick={() => onOpenAddAgenda(todayIso)}
            className="text-xs font-semibold text-[#D96B27] inline-flex items-center gap-1 active:opacity-70"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah</span>
          </button>
        </div>

        {upcomingAgendas.length === 0 ? (
          <button
            type="button"
            onClick={() => onNavigateTab('kalender')}
            className="w-full rounded-2xl bg-white border border-dashed border-[#DFD8C8] p-4 text-center text-xs text-slate-500"
          >
            Belum ada agenda mendatang. Ketuk untuk membuka Kalender.
          </button>
        ) : (
          <div className="space-y-2">
            {upcomingAgendas.map((ev) => {
              const isHoliday = isHolidayCalendarEvent(ev);
              const dayNum = ev.startDate.slice(8, 10);
              const monIdx = Math.max(0, Math.min(11, Number(ev.startDate.slice(5, 7)) - 1));
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => onNavigateTab('kalender')}
                  className="w-full rounded-2xl bg-white border border-[#E6E1D6] p-3 flex items-center gap-3 text-left shadow-2xs active:scale-[0.99] transition-transform"
                >
                  <div
                    className={`w-11 h-11 rounded-xl flex flex-col items-center justify-center shrink-0 ${
                      isHoliday
                        ? 'bg-rose-50 text-rose-700 border border-rose-200'
                        : 'bg-[#EEF3FA] text-[#112D57] border border-[#D4E0F2]'
                    }`}
                  >
                    <span className="text-sm font-bold leading-none tabular-nums">
                      {dayNum}
                    </span>
                    <span className="text-[9px] font-bold uppercase mt-0.5 leading-none">
                      {SHORT_MONTHS_ID[monIdx]}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-[#112D57] truncate">
                      {ev.title}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                      {ev.category} · {formatDateID(ev.startDate)}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick Action Buttons: Tambah Siswa / Tambah Guru / Scan QR */}
      <div className="px-4 mt-4 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onOpenAddStudent}
          className="min-h-[42px] rounded-xl bg-[#D96B27] hover:bg-[#BF5819] text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm shadow-[#D96B27]/20 active:scale-[0.98] transition-transform"
        >
          <UserPlus className="w-4 h-4 shrink-0" />
          <span>{isTpa ? 'Tambah Santri' : 'Tambah Siswa'}</span>
        </button>
        <button
          type="button"
          onClick={onOpenAddTeacher}
          className="min-h-[42px] rounded-xl bg-white border border-[#E6E1D6] text-[#112D57] text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
        >
          <Plus className="w-4 h-4 text-sky-700 shrink-0" />
          <span>{isTpa ? 'Tambah Ustadz' : 'Tambah Guru'}</span>
        </button>
      </div>
    </div>
  );
};

/* Reusable Slide-up Sheet for "Lainnya" / "Menu" on mobile Admin */
export interface MobileAdminMoreSheetProps {
  open: boolean;
  onClose: () => void;
  roleTitle: string;
  displayName: string;
  isTpa: boolean;
  canSwitchRole: boolean;
  roles: { id: YayasanRole; title: string }[];
  activeRole: YayasanRole;
  onSwitchRole: (role: YayasanRole) => void;
  canAccessSurat: boolean;
  canAccessPpdb: boolean;
  canAccessTeacherRecap: boolean;
  canAccessSettings: boolean;
  onOpenSection: (
    section: 'ringkasan' | 'monitoring' | 'murid' | 'guru' | 'pengumuman' | 'akun'
  ) => void;
  onOpenTab: (
    tab: 'kalender' | 'surat' | 'notulen' | 'ppdb' | 'presensi_guru' | 'excel' | 'pengaturan'
  ) => void;
  onOpenAddStudent: () => void;
  onOpenAddTeacher: () => void;
  onOpenQrScanner: () => void;
  onOpenWhatsApp: () => void;
  onOpenLogout: () => void;
}

export const MobileAdminMoreSheet: React.FC<MobileAdminMoreSheetProps> = ({
  open,
  onClose,
  roleTitle,
  displayName,
  isTpa,
  canSwitchRole,
  roles,
  activeRole,
  onSwitchRole,
  canAccessSurat,
  canAccessPpdb,
  canAccessTeacherRecap,
  canAccessSettings,
  onOpenSection,
  onOpenTab,
  onOpenAddStudent,
  onOpenAddTeacher,
  onOpenQrScanner,
  onOpenWhatsApp,
  onOpenLogout,
}) => {
  if (!open) return null;

  const menuItems = [
    { label: 'Ringkasan', icon: LayoutGrid, action: () => onOpenSection('ringkasan') },
    { label: 'Monitoring Kehadiran', icon: CalendarDays, action: () => onOpenSection('monitoring') },
    { label: isTpa ? 'Data Santri' : 'Data Siswa / Santri', icon: GraduationCap, action: () => onOpenSection('murid') },
    { label: isTpa ? 'Data Ustadz' : 'Data Guru & Ustadz', icon: Users, action: () => onOpenSection('guru') },
    { label: 'Pengumuman', icon: Megaphone, action: () => onOpenSection('pengumuman') },
    { label: 'Akun Wali Murid', icon: ShieldCheck, action: () => onOpenSection('akun') },
    { label: 'Kalender Akademik', icon: CalendarIcon, action: () => onOpenTab('kalender') },
    ...(canAccessSurat
      ? [{ label: 'Agenda Surat Resmi', icon: FolderArchive, action: () => onOpenTab('surat') }]
      : []),
    { label: 'Notulen Rapat', icon: FileText, action: () => onOpenTab('notulen') },
    ...(canAccessPpdb
      ? [{ label: 'Data PPDB', icon: UserPlus, action: () => onOpenTab('ppdb') }]
      : []),
    ...(canAccessTeacherRecap
      ? [{ label: 'Rekap Presensi Pegawai', icon: UserCheck, action: () => onOpenTab('presensi_guru') }]
      : []),
    { label: 'Laporan & Excel', icon: FileSpreadsheet, action: () => onOpenTab('excel') },
    { label: 'Kirim WhatsApp Wali', icon: MessageCircle, action: onOpenWhatsApp },
    ...(canAccessSettings
      ? [{ label: 'Pengaturan Yayasan', icon: Settings, action: () => onOpenTab('pengaturan') }]
      : []),
  ];

  return (
    <div
      className="md:hidden fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-3xl max-h-[84vh] flex flex-col shadow-2xl overflow-hidden border border-[#E6E1D6]"
        onClick={(e) => e.stopPropagation()}
      >

        {/* Sheet Header */}
        <div className="px-5 py-3 flex items-center justify-between gap-2 border-b border-slate-100">
          <div className="min-w-0">
            <div className="text-sm font-bold text-[#112D57] leading-snug break-words">
              {displayName || roleTitle}
            </div>
            <div className="text-[11px] text-slate-500 leading-snug break-words mt-0.5">{roleTitle}</div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup menu"
            className="w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
          {/* Quick Actions */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenQrScanner();
              }}
              className="rounded-xl bg-[#112D57] text-white p-2.5 flex flex-col items-center gap-1 text-[11px] font-semibold"
            >
              <QrCode className="w-4 h-4 text-[#F5E7B8]" />
              <span>Scan QR</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAddStudent();
              }}
              className="rounded-xl bg-[#D96B27] text-white p-2.5 flex flex-col items-center gap-1 text-[11px] font-semibold"
            >
              <UserPlus className="w-4 h-4" />
              <span>+ {isTpa ? 'Santri' : 'Siswa'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAddTeacher();
              }}
              className="rounded-xl bg-[#EEF3FA] text-[#112D57] p-2.5 flex flex-col items-center gap-1 text-[11px] font-semibold"
            >
              <Plus className="w-4 h-4 text-sky-700" />
              <span>+ {isTpa ? 'Ustadz' : 'Guru'}</span>
            </button>
          </div>

          {/* Role switcher if multi-role */}
          {canSwitchRole && roles.length > 1 && (
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
                Peran Manajemen
              </div>
              <div className="flex flex-wrap gap-1.5">
                {roles.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      onSwitchRole(r.id);
                      onClose();
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                      activeRole === r.id
                        ? 'bg-[#112D57] text-white'
                        : 'bg-[#F9F7F2] text-slate-700 border border-[#E6E1D6]'
                    }`}
                  >
                    {r.title}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Complete Navigation Grid */}
          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
              Semua Menu
            </div>
            <div className="grid grid-cols-2 gap-2">
              {menuItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      onClose();
                      item.action();
                    }}
                    className="rounded-xl border border-[#EFECE3] bg-[#F9F7F2]/60 hover:bg-sky-50 px-2.5 py-2.5 flex items-center gap-2 text-left transition-colors"
                  >
                    <Icon className="w-4 h-4 text-[#112D57] shrink-0" />
                    <span className="text-xs font-medium text-slate-800 leading-snug break-words whitespace-normal">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Pengaturan Notifikasi */}
          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
              Pengaturan Notifikasi
            </div>
            <PushNotificationBanner menuItem />
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenLogout();
            }}
            className="w-full min-h-[42px] rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold flex items-center justify-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar Akun</span>
          </button>
        </div>
      </div>
    </div>
  );
};
