import React, { useMemo, useState } from 'react';
import {
  BookHeart,
  BookOpen,
  Building2,
  Calendar as CalendarIcon,
  CalendarDays,
  CheckCheck,
  ChevronRight,
  ClipboardCheck,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  KeyRound,
  LayoutGrid,
  LogOut,
  Megaphone,
  MessageCircle,
  Coins,
  QrCode,
  Search,
  SlidersHorizontal,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type {
  AcademicCalendarEvent,
  Announcement,
  ClassGroup,
  SchoolUnit,
} from '../../types/school';
import {
  formatClassGroupLabel,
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

function getGreetingWib(): string {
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

function getInitials(name: string): string {
  return (name || 'GR')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

export type GuruMobileTab =
  | 'presensi'
  | 'absensi'
  | 'tabungan'
  | 'jurnal'
  | 'kalender'
  | 'notulen'
  | 'rekap';

export interface MobileGuruBankingHomeProps {
  isTPA: boolean;
  unit: SchoolUnit;
  schoolName: string;
  teacherName: string;
  teacherRole: string;
  teacherPhotoUrl?: string;
  selectedClass: ClassGroup;
  availableClasses: ClassGroup[];
  canSwitchClass: boolean;
  onSelectClass: (cls: ClassGroup) => void;
  stats: {
    total: number;
    hadir: number;
    sakitIzin: number;
    alpa: number;
    libur: number;
  };
  pendingLeaveCount: number;
  pendingSavingsCount: number;
  announcementsCount: number;
  announcements?: Announcement[];
  unreadAnnouncementsCount?: number;
  readAnnouncementIds?: string[];
  onToggleAnnouncementRead?: (id: string) => void;
  onMarkAllAnnouncementsRead?: () => void;
  academicCalendar: AcademicCalendarEvent[];
  onNavigateTab: (tab: GuruMobileTab) => void;
  onOpenQrScanner: (tab?: 'absensi' | 'tabungan') => void;
  onOpenWhatsApp: () => void;
  onOpenMoreMenu: () => void;
}

export const MobileGuruBankingHome: React.FC<MobileGuruBankingHomeProps> = ({
  isTPA,
  unit,
  schoolName,
  teacherName,
  teacherRole,
  teacherPhotoUrl,
  selectedClass,
  availableClasses,
  canSwitchClass,
  onSelectClass,
  stats,
  pendingLeaveCount,
  pendingSavingsCount,
  announcementsCount,
  announcements = [],
  unreadAnnouncementsCount = 0,
  readAnnouncementIds = [],
  onToggleAnnouncementRead,
  onMarkAllAnnouncementsRead,
  academicCalendar,
  onNavigateTab,
  onOpenQrScanner,
  onOpenWhatsApp,
  onOpenMoreMenu,
}) => {
  const [searchText, setSearchText] = useState('');
  const [showClassPicker, setShowClassPicker] = useState(false);
  const [showAnnouncementsSheet, setShowAnnouncementsSheet] = useState(false);
  const [activeAnnouncementId, setActiveAnnouncementId] = useState<string | null>(null);

  const todayIso = useMemo(() => getLocalTodayISO(), []);
  const greeting = useMemo(() => getGreetingWib(), []);
  const classLabel = formatClassGroupLabel(selectedClass);

  const upcomingAgendas = useMemo(() => {
    return mergeWithNationalHolidays(academicCalendar)
      .filter(
        (ev) =>
          (ev.endDate || ev.startDate) >= todayIso &&
          matchesCalendarEventScope(ev, {
            role: 'guru',
            unit,
            classGroups: [selectedClass],
          })
      )
      .sort((a, b) => a.startDate.localeCompare(b.startDate))
      .slice(0, 2);
  }, [academicCalendar, todayIso, unit, selectedClass]);

  const heroBg = isTPA
    ? 'bg-gradient-to-br from-[#0B223D] via-[#0F2A4A] to-[#0369A1]'
    : 'bg-gradient-to-br from-[#0F2A4A] via-[#14375E] to-[#1D4E89]';
  const floatingCardBg = isTPA
    ? 'bg-gradient-to-r from-[#0F2A4A] via-[#0369A1] to-[#0EA5E9]'
    : 'bg-gradient-to-r from-[#0F2A4A] via-[#153C68] to-[#0EA5E9]';

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchText.trim().toLowerCase();
    if (!q) {
      onNavigateTab('absensi');
      return;
    }
    if (q.includes('tabung')) onNavigateTab('tabungan');
    else if (q.includes('jurnal') || q.includes('mengaji')) onNavigateTab('jurnal');
    else if (q.includes('kalender') || q.includes('agenda')) onNavigateTab('kalender');
    else if (q.includes('notulen')) onNavigateTab('notulen');
    else if (q.includes('rekap') || q.includes('excel')) onNavigateTab('rekap');
    else if (q.includes('presensi')) onNavigateTab('presensi');
    else if (q.includes('wa') || q.includes('wali')) onOpenWhatsApp();
    else onNavigateTab('absensi');
  };

  return (
    <div className="md:hidden -mx-4 -mt-5 pb-4 bg-[#F9F7F2] min-h-[calc(100vh-5rem)]">
      {/* Curved Geometric Hero Header */}
      <div className="relative z-0 text-white pt-safe pb-16 px-4">
        <div className={`pointer-events-none absolute inset-0 ${heroBg} bg-islamic-pattern-dark rounded-b-[28px] overflow-hidden`}>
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
          </svg>
        </div>

        {/* Top Bar: Search Pill + Notification Bell + Grid Menu */}
        <div className="relative z-20 flex items-center gap-2 pt-3">
          <form onSubmit={handleSearchSubmit} className="flex-1 min-w-0">
            <div className="flex items-center gap-2 h-10 px-3.5 rounded-full bg-white text-slate-700 shadow-sm">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Cari absensi, jurnal, menu..."
                aria-label="Cari menu guru"
                className="w-full min-w-0 bg-transparent text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none"
              />
              {searchText ? (
                <button
                  type="button"
                  onClick={() => setSearchText('')}
                  className="text-slate-400 hover:text-slate-600 shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenMoreMenu}
                  aria-label="Buka menu lainnya"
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
            aria-label="Buka menu lengkap"
            className="w-10 h-10 rounded-full bg-white text-[#112D57] shadow-sm flex items-center justify-center shrink-0"
          >
            <LayoutGrid className="w-[18px] h-[18px]" />
          </button>
        </div>

        {/* Greeting Block */}
        <div className="relative z-10 mt-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-[#BAE6FD]">{greeting}</p>
            <span className="px-2 py-0.5 rounded-md bg-[#0EA5E9] text-white text-[10px] font-bold uppercase tracking-wider shrink-0 whitespace-nowrap">
              MODE DEMO
            </span>
          </div>
          <h1 className="font-serif-brand text-xl font-bold text-white leading-tight mt-0.5 truncate">
            {teacherName}
          </h1>
          <div className="flex items-center gap-1.5 mt-1 text-[11px] text-white/80">
            <Building2 className="w-3.5 h-3.5 text-[#F5E7B8] shrink-0" />
            <span className="truncate">{schoolName}</span>
          </div>
        </div>
      </div>

      {/* Floating Class / Identity Card */}
      <div className="relative z-10 px-4 -mt-11">
        <div
          className={`${floatingCardBg} rounded-2xl p-4 text-white shadow-[0_12px_28px_-10px_rgba(17,45,87,0.45)] border border-white/15`}
        >
          <div className="flex items-center gap-3.5">
            {teacherPhotoUrl ? (
              <img
                src={teacherPhotoUrl}
                alt={teacherName}
                className="w-14 h-14 rounded-full object-cover border-2 border-white/80 shrink-0"
              />
            ) : (
              <div className="w-14 h-14 rounded-full bg-white/15 border-2 border-white/75 flex items-center justify-center shrink-0 text-lg font-bold text-white">
                {getInitials(teacherName)}
              </div>
            )}

            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold text-white leading-snug break-words">
                {isTPA ? classLabel : `Kelompok ${classLabel}`}
              </div>
              <div className="text-[11px] text-white/85 mt-0.5 leading-snug break-words">
                {teacherRole} · {stats.total} {isTPA ? 'Santri' : 'Siswa'}
              </div>
              <div className="text-[11px] text-[#F5E7B8] mt-0.5 leading-snug break-words tabular-nums">
                {getWeekdayNameID(todayIso)}, {formatDateID(todayIso)} · {formatHijriDateID(todayIso)}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                if (canSwitchClass && availableClasses.length > 1) {
                  setShowClassPicker((prev) => !prev);
                } else {
                  onNavigateTab('absensi');
                }
              }}
              className="flex flex-col items-end gap-1.5 shrink-0"
            >
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white text-[#112D57] text-[10px] font-bold shadow-xs">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isTPA ? 'bg-emerald-500' : 'bg-sky-500'
                  }`}
                />
                Aktif
              </span>
              <ChevronRight
                className={`w-4 h-4 text-white/85 transition-transform ${
                  showClassPicker ? 'rotate-90' : ''
                }`}
              />
            </button>
          </div>

          {canSwitchClass && showClassPicker && availableClasses.length > 1 && (
            <div className="mt-3 pt-3 border-t border-white/15 flex flex-wrap gap-1.5">
              {availableClasses.map((cls) => {
                const active = cls === selectedClass;
                return (
                  <button
                    key={cls}
                    type="button"
                    onClick={() => {
                      onSelectClass(cls);
                      setShowClassPicker(false);
                    }}
                    className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold transition-colors ${
                      active
                        ? 'bg-white text-[#112D57]'
                        : 'bg-white/15 text-white/90 hover:bg-white/25'
                    }`}
                  >
                    {formatClassGroupLabel(cls)}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Ringkasan Hari Ini */}
      <div className="px-4 mt-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#112D57]">Ringkasan hari ini</h2>
          <button
            type="button"
            onClick={() => onNavigateTab('presensi')}
            className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-white border text-xs font-semibold shadow-2xs active:scale-95 transition-transform ${
              isTPA
                ? 'border-emerald-200 text-[#0F766E]'
                : 'border-sky-200 text-sky-700'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>Presensi</span>
          </button>
        </div>

        {/* 4-Column Metric Strip */}
        <div className="rounded-2xl bg-white border border-[#E6E1D6] p-3.5 shadow-[0_2px_10px_-4px_rgba(17,45,87,0.08)]">
          <div className="grid grid-cols-4 divide-x divide-slate-100">
            <button
              type="button"
              onClick={() => onNavigateTab('absensi')}
              className="flex flex-col items-center text-center px-1 gap-1.5"
            >
              <div className="w-9 h-9 rounded-xl bg-[#EEF3FA] text-[#112D57] flex items-center justify-center">
                <Users className="w-4 h-4" />
              </div>
              <div className="text-[10px] font-medium text-slate-500 leading-none">
                {isTPA ? 'Santri' : 'Siswa'}
              </div>
              <div className="text-sm font-bold text-[#112D57] tabular-nums leading-none">
                {stats.total}
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('absensi')}
              className="flex flex-col items-center text-center px-1 gap-1.5"
            >
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  isTPA
                    ? 'bg-emerald-50 text-[#0F766E]'
                    : 'bg-sky-50 text-sky-700'
                }`}
              >
                <ClipboardCheck className="w-4 h-4" />
              </div>
              <div className="text-[10px] font-medium text-slate-500 leading-none">
                Hadir
              </div>
              <div className="text-sm font-bold text-[#112D57] tabular-nums leading-none">
                {stats.hadir}
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('absensi')}
              className="flex flex-col items-center text-center px-1 gap-1.5"
            >
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <CalendarDays className="w-4 h-4" />
              </div>
              <div className="text-[10px] font-medium text-slate-500 leading-none">
                Izin/Skt
              </div>
              <div className="text-sm font-bold text-[#112D57] tabular-nums leading-none">
                {stats.sakitIzin}
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('absensi')}
              className="flex flex-col items-center text-center px-1 gap-1.5"
            >
              <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                <GraduationCap className="w-4 h-4" />
              </div>
              <div className="text-[10px] font-medium text-slate-500 leading-none">
                Alpa
              </div>
              <div className="text-sm font-bold text-[#112D57] tabular-nums leading-none">
                {stats.alpa}
              </div>
            </button>
          </div>
        </div>

        {/* 2x2 Tinted Quick-Status Tiles */}
        <div className="rounded-2xl bg-white border border-[#E6E1D6] p-3 shadow-[0_2px_10px_-4px_rgba(17,45,87,0.08)]">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onNavigateTab('absensi')}
              className="rounded-xl bg-rose-50/75 border border-rose-100 p-3 flex items-center gap-2.5 text-left"
            >
              <div className="w-8 h-8 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-rose-800 tabular-nums leading-snug break-words whitespace-normal">
                  {pendingLeaveCount} Surat Izin
                </div>
                <div className="text-[10px] text-rose-600/80 leading-snug break-words whitespace-normal mt-0.5">
                  {pendingLeaveCount > 0 ? 'Perlu konfirmasi' : 'Tidak ada pending'}
                </div>
              </div>
            </button>

            {isTPA ? (
              <button
                type="button"
                onClick={() => onNavigateTab('jurnal')}
                className="rounded-xl bg-emerald-50/80 border border-emerald-100 p-3 flex items-center gap-2.5 text-left"
              >
                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-[#0F766E] flex items-center justify-center shrink-0">
                  <BookHeart className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-[#0F766E] leading-snug break-words whitespace-normal">
                    Mengaji
                  </div>
                  <div className="text-[10px] text-emerald-700/80 leading-snug break-words whitespace-normal mt-0.5">
                    Input setoran santri
                  </div>
                </div>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigateTab('tabungan')}
                className="rounded-xl bg-sky-50/85 border border-sky-100 p-3 flex items-center gap-2.5 text-left"
              >
                <div className="w-8 h-8 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                  <Coins className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-[#112D57] tabular-nums leading-snug break-words whitespace-normal">
                    {pendingSavingsCount} Tabungan
                  </div>
                  <div className="text-[10px] text-sky-700/80 leading-snug break-words whitespace-normal mt-0.5">
                    {pendingSavingsCount > 0 ? 'Menunggu validasi' : 'Setoran lunas'}
                  </div>
                </div>
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigateTab('presensi')}
              className="rounded-xl bg-[#EEF3FA] border border-[#DCE6F4] p-3 flex items-center gap-2.5 text-left"
            >
              <div className="w-8 h-8 rounded-lg bg-white text-[#112D57] flex items-center justify-center shrink-0">
                <UserCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-[#112D57] leading-snug break-words whitespace-normal">
                  Presensi Saya
                </div>
                <div className="text-[10px] text-slate-600 leading-snug break-words whitespace-normal mt-0.5">
                  Absen masuk guru
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveAnnouncementId(null);
                setShowAnnouncementsSheet(true);
              }}
              className="rounded-xl bg-[#FDF4E7] border border-[#F5DEC0] p-3 flex items-center gap-2.5 text-left active:scale-[0.98] transition-transform"
            >
              <div className="w-8 h-8 rounded-lg bg-[#FCE7CC] text-[#D96B27] flex items-center justify-center shrink-0">
                <Megaphone className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#8F3F0E] tabular-nums truncate">
                  {unreadAnnouncementsCount > 0
                    ? `${unreadAnnouncementsCount} Baru`
                    : `${announcementsCount} Info`}
                </div>
                <div className="text-[10px] text-[#B45309]/85 truncate">
                  Pengumuman
                </div>
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Layanan Utama 4x2 Grid */}
      <div className="px-4 mt-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="text-base font-bold text-[#112D57]">Layanan utama</h2>
          <button
            type="button"
            onClick={onOpenMoreMenu}
            className={`text-xs font-semibold inline-flex items-center gap-0.5 ${
              isTPA ? 'text-[#0F766E]' : 'text-sky-700'
            }`}
          >
            <span>Semua</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-y-4 gap-x-2">
          {[
            {
              label: 'Presensi',
              icon: UserCheck,
              bg: isTPA ? 'bg-emerald-50 text-[#0F766E]' : 'bg-[#EEF3FA] text-[#112D57]',
              onClick: () => onNavigateTab('presensi'),
            },
            {
              label: 'Absensi',
              icon: ClipboardCheck,
              bg: 'bg-sky-100/80 text-sky-700',
              onClick: () => onNavigateTab('absensi'),
            },
            isTPA
              ? {
                  label: 'Mengaji',
                  icon: BookHeart,
                  bg: 'bg-emerald-100/80 text-[#0F766E]',
                  onClick: () => onNavigateTab('jurnal'),
                }
              : {
                  label: 'Tabungan',
                  icon: Coins,
                  bg: 'bg-indigo-50 text-indigo-700',
                  onClick: () => onNavigateTab('tabungan'),
                },
            isTPA
              ? {
                  label: 'Scan QR',
                  icon: QrCode,
                  bg: 'bg-[#FDF4E7] text-[#D96B27]',
                  onClick: () => onOpenQrScanner('absensi'),
                }
              : {
                  label: 'Jurnal',
                  icon: BookHeart,
                  bg: 'bg-[#FDF4E7] text-[#D96B27]',
                  onClick: () => onNavigateTab('jurnal'),
                },
            {
              label: 'Kalender',
              icon: CalendarIcon,
              bg: 'bg-amber-50 text-amber-700',
              onClick: () => onNavigateTab('kalender'),
            },
            {
              label: 'Notulen',
              icon: FileText,
              bg: 'bg-sky-50 text-sky-700',
              onClick: () => onNavigateTab('notulen'),
            },
            {
              label: 'WA Wali',
              icon: MessageCircle,
              bg: 'bg-emerald-50 text-emerald-700',
              onClick: onOpenWhatsApp,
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
                <div
                  className={`w-[52px] h-[52px] rounded-2xl ${item.bg} flex items-center justify-center shadow-2xs`}
                >
                  <Icon className="w-[22px] h-[22px]" />
                </div>
                <span className="text-[11px] font-medium text-slate-700 leading-tight text-center truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Pengumuman Sekolah */}
      <div className="px-4 mt-6">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-base font-bold text-[#112D57] truncate">
              Pengumuman
            </h2>
            {unreadAnnouncementsCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-md bg-[#D96B27] text-white text-[10px] font-bold leading-none tabular-nums shrink-0">
                {unreadAnnouncementsCount} baru
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setActiveAnnouncementId(null);
              setShowAnnouncementsSheet(true);
            }}
            className={`text-xs font-semibold shrink-0 ${
              isTPA ? 'text-[#0F766E]' : 'text-sky-700'
            }`}
          >
            Lihat semua
          </button>
        </div>

        {announcements.length === 0 ? (
          <div className="rounded-2xl bg-white border border-dashed border-[#DFD8C8] p-4 text-center text-xs text-slate-500">
            Belum ada pengumuman aktif terbaru.
          </div>
        ) : (
          <div className="space-y-2">
            {announcements.slice(0, 2).map((ann) => {
              const isRead = readAnnouncementIds.includes(ann.id);
              return (
                <button
                  key={ann.id}
                  type="button"
                  onClick={() => {
                    setActiveAnnouncementId(ann.id);
                    setShowAnnouncementsSheet(true);
                    if (!isRead && onToggleAnnouncementRead) {
                      onToggleAnnouncementRead(ann.id);
                    }
                  }}
                  className={`w-full rounded-2xl bg-white border p-3 flex items-start gap-3 text-left shadow-2xs active:scale-[0.99] transition-transform ${
                    isRead ? 'border-[#E6E1D6]' : 'border-[#F5DEC0] bg-[#FFFBF4]'
                  }`}
                >
                  <div className="w-10 h-10 rounded-xl bg-[#FDF4E7] border border-[#F5DEC0] text-[#D96B27] flex items-center justify-center shrink-0 mt-0.5">
                    <Megaphone className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      {!isRead && (
                        <span
                          className="w-2 h-2 rounded-full bg-[#D96B27] shrink-0"
                          aria-label="Belum dibaca"
                        />
                      )}
                      <div className="text-xs font-bold text-[#112D57] truncate">
                        {ann.title}
                      </div>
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
              );
            })}
          </div>
        )}
      </div>

      {/* Agenda Terdekat */}
      <div className="px-4 mt-6">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <h2 className="text-base font-bold text-[#112D57]">Agenda terdekat</h2>
          <button
            type="button"
            onClick={() => onNavigateTab('kalender')}
            className={`text-xs font-semibold ${
              isTPA ? 'text-[#0F766E]' : 'text-sky-700'
            }`}
          >
            Lihat semua
          </button>
        </div>
        {upcomingAgendas.length === 0 ? (
          <div className="rounded-2xl bg-white border border-dashed border-[#DFD8C8] p-4 text-center text-xs text-slate-500">
            Belum ada agenda mendatang.
          </div>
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
                  className="w-full rounded-2xl bg-white border border-[#E6E1D6] p-3 flex items-center gap-3 text-left shadow-2xs"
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

      {/* Modal: Semua Pengumuman */}
      {showAnnouncementsSheet && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[2px]"
          onClick={() => setShowAnnouncementsSheet(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-3xl max-h-[84vh] flex flex-col shadow-2xl overflow-hidden border border-[#E6E1D6]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-100 shrink-0">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-[#112D57] truncate">
                  Pengumuman Sekolah
                </h3>
                <p className="text-[11px] text-slate-500">
                  {announcements.length} pengumuman aktif
                  {unreadAnnouncementsCount > 0 ? ` · ${unreadAnnouncementsCount} belum dibaca` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {unreadAnnouncementsCount > 0 && onMarkAllAnnouncementsRead && (
                  <button
                    type="button"
                    onClick={onMarkAllAnnouncementsRead}
                    className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 border ${
                      isTPA
                        ? 'text-[#0F766E] bg-[#EAF7F6] border-[#BDE4E0]'
                        : 'text-sky-700 bg-sky-50 border-sky-200'
                    }`}
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>Tandai dibaca</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowAnnouncementsSheet(false)}
                  aria-label="Tutup pengumuman"
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
              {announcements.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#DFD8C8] p-6 text-center text-xs text-slate-500">
                  Belum ada pengumuman aktif saat ini.
                </div>
              ) : (
                announcements.map((ann) => {
                  const isRead = readAnnouncementIds.includes(ann.id);
                  const isHighlighted = activeAnnouncementId === ann.id;
                  return (
                    <article
                      key={ann.id}
                      className={`rounded-2xl border p-3.5 space-y-1.5 ${
                        isHighlighted
                          ? 'bg-[#FFFBF4] border-[#E8BE88]'
                          : isRead
                            ? 'bg-white border-slate-200'
                            : 'bg-[#FFFBF4] border-[#F5DEC0]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-xs font-bold text-[#112D57] leading-snug">
                          {ann.title}
                        </h4>
                        <span className="text-[10px] font-medium text-slate-400 shrink-0 tabular-nums">
                          {formatDateID(ann.date)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                        {ann.content}
                      </p>
                      <div className="text-[10px] text-slate-400 pt-0.5">
                        {ann.author}
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const MobileGuruMoreSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  teacherName: string;
  teacherRole: string;
  isTPA: boolean;
  onGoHome: () => void;
  onNavigateTab: (tab: GuruMobileTab) => void;
  onOpenQrScanner: (tab: 'absensi' | 'tabungan') => void;
  onOpenWhatsApp: () => void;
  onOpenChangePin: () => void;
  onOpenUserGuide: () => void;
  onOpenLogout: () => void;
}> = ({
  open,
  onClose,
  teacherName,
  teacherRole,
  isTPA,
  onGoHome,
  onNavigateTab,
  onOpenQrScanner,
  onOpenWhatsApp,
  onOpenChangePin,
  onOpenUserGuide,
  onOpenLogout,
}) => {
  if (!open) return null;

  const items = [
    { label: 'Beranda', icon: LayoutGrid, action: onGoHome },
    { label: 'Presensi Saya', icon: UserCheck, action: () => onNavigateTab('presensi') },
    { label: isTPA ? 'Absensi Halaqah' : 'Absensi Kelas', icon: ClipboardCheck, action: () => onNavigateTab('absensi') },
    ...(!isTPA
      ? [{ label: 'Tabungan Siswa', icon: Coins, action: () => onNavigateTab('tabungan') }]
      : []),
    { label: isTPA ? 'Setoran Mengaji' : 'Jurnal Harian', icon: BookHeart, action: () => onNavigateTab('jurnal') },
    { label: 'Kalender Akademik', icon: CalendarDays, action: () => onNavigateTab('kalender') },
    { label: 'Notulen Rapat', icon: FileText, action: () => onNavigateTab('notulen') },
    { label: 'Rekap Excel', icon: FileSpreadsheet, action: () => onNavigateTab('rekap') },
    { label: 'Kirim WA Wali', icon: MessageCircle, action: onOpenWhatsApp },
    { label: 'Ganti PIN', icon: KeyRound, action: onOpenChangePin },
    { label: 'Panduan Pengguna', icon: BookOpen, action: onOpenUserGuide },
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
        <div className="px-5 py-3 flex items-center justify-between gap-2 border-b border-slate-100">
          <div className="min-w-0">
            <div className="text-sm font-bold text-[#112D57] leading-snug break-words">{teacherName}</div>
            <div className="text-[11px] text-slate-500 leading-snug break-words mt-0.5">{teacherRole}</div>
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
          <div className={`grid ${isTPA ? 'grid-cols-1' : 'grid-cols-2'} gap-2`}>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenQrScanner('absensi');
              }}
              className="min-h-[42px] rounded-xl bg-[#112D57] text-white text-xs font-semibold flex items-center justify-center gap-2"
            >
              <QrCode className="w-4 h-4 text-[#F5E7B8]" />
              <span>Scan QR Absensi</span>
            </button>
            {!isTPA && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenQrScanner('tabungan');
                }}
                className="min-h-[42px] rounded-xl bg-[#D96B27] text-white text-xs font-semibold flex items-center justify-center gap-2"
              >
                <Coins className="w-4 h-4" />
                <span>Scan QR Tabungan</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            {items.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    onClose();
                    item.action();
                  }}
                  className="rounded-xl border border-[#EFECE3] bg-[#F9F7F2]/60 hover:bg-sky-50 px-2.5 py-2.5 flex items-center gap-2 text-left"
                >
                  <Icon className="w-4 h-4 text-[#112D57] shrink-0" />
                  <span className="text-xs font-medium text-slate-800 leading-snug break-words whitespace-normal">
                    {item.label}
                  </span>
                </button>
              );
            })}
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
