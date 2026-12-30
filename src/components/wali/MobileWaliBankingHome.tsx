import React, { useMemo, useState } from 'react';
import {
  BookHeart,
  BookOpen,
  Building2,
  Calendar as CalendarIcon,
  CalendarDays,
  CheckCheck,
  ChevronRight,
  CreditCard,
  HeartHandshake,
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
  Wallet,
  X,
} from 'lucide-react';
import type {
  AcademicCalendarEvent,
  Announcement,
  DailyJournal,
  SchoolUnit,
  Student,
} from '../../types/school';
import {
  formatClassGroupLabel,
  formatDateID,
  formatHijriDateID,
  getLocalTodayISO,
  getWeekdayNameID,
} from '../../utils/formatters';
import { isHolidayCalendarEvent } from '../../utils/academicCalendar';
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
  return (name || 'AN')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

function formatCompactRupiah(amount: number): string {
  const val = Number(amount) || 0;
  if (val === 0) return 'Rp 0';
  if (val >= 1_000_000_000) {
    return `Rp ${(val / 1_000_000_000).toFixed(1).replace('.', ',')}M`;
  }
  if (val >= 1_000_000) {
    const jt = val / 1_000_000;
    return `Rp ${(jt >= 10 ? jt.toFixed(0) : jt.toFixed(1)).replace('.', ',')}jt`;
  }
  if (val >= 1_000) {
    return `Rp ${Math.round(val / 1_000)}rb`;
  }
  return `Rp ${val}`;
}

export type WaliMobileTab =
  | 'beranda'
  | 'tagihan'
  | 'tabungan'
  | 'ziswaf'
  | 'kehadiran'
  | 'kalender';

export interface MobileWaliBankingHomeProps {
  isTPA: boolean;
  unit: SchoolUnit;
  schoolName: string;
  parentDisplayName: string;
  currentChild: Student;
  allChildren: Student[];
  onSelectChild: (childId: string) => void;
  hasMultipleUnits: boolean;
  raCount: number;
  tpaCount: number;
  onSwitchUnit: (unit: SchoolUnit) => void;
  totalUnpaid: number;
  unpaidBillsCount: number;
  totalSavings: number;
  pendingSavingsCount: number;
  attendanceStatusText: string;
  attendanceBadgeShort: string;
  announcementsCount: number;
  unreadAnnouncementsCount: number;
  announcements?: Announcement[];
  readAnnouncementIds?: string[];
  onToggleAnnouncementRead?: (id: string) => void;
  onMarkAllAnnouncementsRead?: () => void;
  upcomingEvents: AcademicCalendarEvent[];
  journals?: DailyJournal[];
  onOpenJournal?: () => void;
  onNavigateTab: (tab: WaliMobileTab) => void;
  onOpenDigitalCard: () => void;
  onOpenWhatsApp: () => void;
  onOpenMoreMenu: () => void;
}

export const MobileWaliBankingHome: React.FC<MobileWaliBankingHomeProps> = ({
  isTPA,
  schoolName,
  parentDisplayName,
  currentChild,
  allChildren,
  onSelectChild,
  hasMultipleUnits,
  raCount,
  tpaCount,
  onSwitchUnit,
  totalUnpaid,
  unpaidBillsCount,
  totalSavings,
  pendingSavingsCount,
  attendanceStatusText,
  attendanceBadgeShort,
  announcementsCount,
  unreadAnnouncementsCount,
  announcements = [],
  readAnnouncementIds = [],
  onToggleAnnouncementRead,
  onMarkAllAnnouncementsRead,
  upcomingEvents,
  journals = [],
  onOpenJournal,
  onNavigateTab,
  onOpenDigitalCard,
  onOpenWhatsApp,
  onOpenMoreMenu,
}) => {
  const [searchText, setSearchText] = useState('');
  const [showChildSwitcher, setShowChildSwitcher] = useState(false);
  const [showAnnouncementsSheet, setShowAnnouncementsSheet] = useState(false);
  const [activeAnnouncementId, setActiveAnnouncementId] = useState<string | null>(null);

  const latestJournal = journals[0];
  const todayIso = useMemo(() => getLocalTodayISO(), []);
  const greeting = useMemo(() => getGreetingWib(), []);

  const heroBg = isTPA
    ? 'bg-gradient-to-br from-[#0B223D] via-[#0F2A4A] to-[#0369A1]'
    : 'bg-gradient-to-br from-[#0F2A4A] via-[#14375E] to-[#1D4E89]';
  const floatingCardBg = isTPA
    ? 'bg-gradient-to-r from-[#0F2A4A] via-[#0369A1] to-[#0EA5E9]'
    : 'bg-gradient-to-r from-[#0F2A4A] via-[#153C68] to-[#0EA5E9]';

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchText.trim().toLowerCase();
    if (!q) return;
    if (q.includes('tagih') || q.includes('spp') || q.includes('syahriah') || q.includes('bayar')) {
      onNavigateTab('tagihan');
    } else if (q.includes('mengaji') || q.includes('iqra') || q.includes('quran') || q.includes('setoran') || q.includes('hafalan')) {
      if (isTPA) {
        onNavigateTab('tabungan');
      } else if (onOpenJournal) {
        onOpenJournal();
      }
    } else if (q.includes('jurnal')) {
      if (isTPA) {
        onNavigateTab('tabungan');
      } else if (onOpenJournal) {
        onOpenJournal();
      }
    } else if (q.includes('tabung')) {
      onNavigateTab('tabungan');
    } else if (q.includes('ziswaf') || q.includes('infaq') || q.includes('wakaf') || q.includes('zakat')) {
      onNavigateTab('ziswaf');
    } else if (q.includes('hadir') || q.includes('absen') || q.includes('izin')) {
      onNavigateTab('kehadiran');
    } else if (q.includes('kalender') || q.includes('agenda') || q.includes('libur')) {
      onNavigateTab('kalender');
    } else if (q.includes('kartu') || q.includes('qr')) {
      onOpenDigitalCard();
    } else if (q.includes('wa') || q.includes('guru') || q.includes('pesan')) {
      onOpenWhatsApp();
    }
  };

  const classLabel = isTPA
    ? currentChild.classGroup
    : `Kelompok ${formatClassGroupLabel(currentChild.classGroup)}`;

  return (
    <div className="md:hidden -mx-4 -mt-5 pb-4 bg-[#FDFBF7] min-h-[calc(100vh-5rem)]">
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

        {/* Top Bar: Search Pill + Bell + Menu */}
        <div className="relative z-20 flex items-center gap-2 pt-3">
          <form onSubmit={handleSearchSubmit} className="flex-1 min-w-0">
            <div className="flex items-center gap-2 h-10 px-3.5 rounded-full bg-white text-slate-700 shadow-sm">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Cari layanan, tagihan, izin..."
                aria-label="Cari layanan wali murid"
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
            aria-label="Buka menu akun wali"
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
            {parentDisplayName}
          </h1>
          <div className="flex items-center gap-1.5 mt-1 text-[11px] text-white/80">
            <Building2 className="w-3.5 h-3.5 text-[#F5E7B8] shrink-0" />
            <span className="truncate">{schoolName}</span>
          </div>
        </div>
      </div>

      {/* Floating Student Identity Card Overlapping Hero */}
      <div className="relative z-10 px-4 -mt-11">
        <div
          className={`${floatingCardBg} rounded-2xl p-4 text-white shadow-[0_12px_28px_-10px_rgba(17,45,87,0.45)] border border-white/15`}
        >
          <div className="flex items-center gap-3.5">
            <button
              type="button"
              onClick={onOpenDigitalCard}
              title="Lihat Kartu Digital"
              className="shrink-0 rounded-full"
            >
              {currentChild.photoUrl ? (
                <img
                  src={currentChild.photoUrl}
                  alt={currentChild.name}
                  className="w-14 h-14 rounded-full object-cover border-2 border-white/80"
                />
              ) : (
                <div className="w-14 h-14 rounded-full bg-white/15 border-2 border-white/75 flex items-center justify-center text-lg font-bold text-white">
                  {getInitials(currentChild.name)}
                </div>
              )}
            </button>

            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold text-white leading-snug break-words">
                {currentChild.name}
              </div>
              <div className="text-[11px] text-white/85 mt-0.5 leading-snug break-words tabular-nums">
                NIS {currentChild.nis} · {classLabel}
              </div>
              <div className="text-[11px] text-[#F5E7B8] mt-0.5 leading-snug break-words tabular-nums">
                {getWeekdayNameID(todayIso)}, {formatDateID(todayIso)} · {formatHijriDateID(todayIso)}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                if (allChildren.length > 1 || hasMultipleUnits) {
                  setShowChildSwitcher((prev) => !prev);
                } else {
                  onOpenDigitalCard();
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
                  showChildSwitcher ? 'rotate-90' : ''
                }`}
              />
            </button>
          </div>

          {/* Expandable Child / Unit Switcher */}
          {showChildSwitcher && (allChildren.length > 1 || hasMultipleUnits) && (
            <div className="mt-3 pt-3 border-t border-white/15 space-y-2">
              {hasMultipleUnits && (
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSwitchUnit('RA')}
                    className={`min-h-[32px] rounded-xl text-xs font-semibold ${
                      !isTPA
                        ? 'bg-white text-[#112D57]'
                        : 'bg-white/15 text-white/90'
                    }`}
                  >
                    Unit RA ({raCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => onSwitchUnit('TPA')}
                    className={`min-h-[32px] rounded-xl text-xs font-semibold ${
                      isTPA
                        ? 'bg-white text-[#0F766E]'
                        : 'bg-white/15 text-white/90'
                    }`}
                  >
                    Unit TPA ({tpaCount})
                  </button>
                </div>
              )}
              {allChildren.length > 1 && (
                <div className="flex flex-wrap gap-1.5">
                  {allChildren.map((ch) => {
                    const active = ch.id === currentChild.id;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => {
                          onSelectChild(ch.id);
                          setShowChildSwitcher(false);
                        }}
                        className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold ${
                          active
                            ? 'bg-white text-[#112D57]'
                            : 'bg-white/15 text-white/90'
                        }`}
                      >
                        {ch.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Ringkasan hari ini */}
      <div className="px-4 mt-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#112D57]">Ringkasan hari ini</h2>
          <button
            type="button"
            onClick={onOpenDigitalCard}
            className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-white border text-xs font-semibold shadow-2xs active:scale-95 transition-transform ${
              isTPA
                ? 'border-emerald-200 text-[#0F766E]'
                : 'border-sky-200 text-sky-700'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>Kartu QR</span>
          </button>
        </div>

        {/* 4-Column Metric Strip */}
        <div className="rounded-2xl bg-white border border-[#E6E1D6] p-3.5 shadow-[0_2px_10px_-4px_rgba(17,45,87,0.08)]">
          <div className="grid grid-cols-4 divide-x divide-slate-100">
            <button
              type="button"
              onClick={() => onNavigateTab('kehadiran')}
              className="flex flex-col items-center text-center px-1 gap-1.5"
            >
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  isTPA ? 'bg-emerald-50 text-[#0F766E]' : 'bg-sky-50 text-sky-700'
                }`}
              >
                <UserCheck className="w-4 h-4" />
              </div>
              <div className="text-[10px] font-medium text-slate-500 leading-none">
                Hadir
              </div>
              <div className="text-xs font-bold text-[#112D57] leading-none truncate max-w-full">
                {attendanceBadgeShort}
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('tagihan')}
              className="flex flex-col items-center text-center px-1 gap-1.5"
            >
              <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                <CreditCard className="w-4 h-4" />
              </div>
              <div className="text-[10px] font-medium text-slate-500 leading-none">
                {isTPA ? 'Syahriah' : 'Tagihan'}
              </div>
              <div className="text-xs font-bold text-[#112D57] tabular-nums leading-none whitespace-nowrap">
                {formatCompactRupiah(totalUnpaid)}
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('tabungan')}
              className="flex flex-col items-center text-center px-1 gap-1.5"
            >
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  isTPA
                    ? 'bg-emerald-50 text-[#0F766E]'
                    : 'bg-[#EEF3FA] text-[#112D57]'
                }`}
              >
                {isTPA ? (
                  <BookOpen className="w-4 h-4" />
                ) : (
                  <Coins className="w-4 h-4" />
                )}
              </div>
              <div className="text-[10px] font-medium text-slate-500 leading-none">
                {isTPA ? 'Mengaji' : 'Tabungan'}
              </div>
              <div className="text-xs font-bold text-[#112D57] tabular-nums leading-none whitespace-nowrap">
                {isTPA
                  ? `${journals.length} Setoran`
                  : formatCompactRupiah(totalSavings)}
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveAnnouncementId(null);
                setShowAnnouncementsSheet(true);
              }}
              className="flex flex-col items-center text-center px-1 gap-1.5"
            >
              <div className="w-9 h-9 rounded-xl bg-[#FDF4E7] text-[#D96B27] flex items-center justify-center">
                <Megaphone className="w-4 h-4" />
              </div>
              <div className="text-[10px] font-medium text-slate-500 leading-none">
                Info
              </div>
              <div className="text-sm font-bold text-[#112D57] tabular-nums leading-none">
                {announcementsCount}
              </div>
            </button>
          </div>
        </div>

        {/* 2x2 Tinted Quick-Status Tiles */}
        <div className="rounded-2xl bg-white border border-[#E6E1D6] p-3 shadow-[0_2px_10px_-4px_rgba(17,45,87,0.08)]">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onNavigateTab('tagihan')}
              className="rounded-xl bg-rose-50/75 border border-rose-100 p-3 flex items-center gap-2.5 text-left"
            >
              <div className="w-8 h-8 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <Wallet className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-rose-800 tabular-nums leading-snug break-words whitespace-normal">
                  {unpaidBillsCount} Tagihan
                </div>
                <div className="text-[10px] text-rose-600/80 leading-snug break-words whitespace-normal mt-0.5">
                  {unpaidBillsCount > 0 ? 'Belum lunas' : 'Lunas'}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('kehadiran')}
              className="rounded-xl bg-sky-50/85 border border-sky-100 p-3 flex items-center gap-2.5 text-left"
            >
              <div className="w-8 h-8 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                <CalendarDays className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-[#112D57] leading-snug break-words whitespace-normal">
                  Kehadiran
                </div>
                <div className="text-[10px] text-sky-700/80 leading-snug break-words whitespace-normal mt-0.5">
                  {attendanceStatusText}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('tabungan')}
              className={`rounded-xl border p-3 flex items-center gap-2.5 text-left ${
                isTPA
                  ? 'bg-emerald-50/85 border-emerald-100'
                  : 'bg-[#EEF3FA] border-[#DCE6F4]'
              }`}
            >
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                  isTPA
                    ? 'bg-emerald-100 text-[#0F766E]'
                    : 'bg-white text-[#112D57]'
                }`}
              >
                {isTPA ? (
                  <BookOpen className="w-4 h-4" />
                ) : (
                  <Coins className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div
                  className={`text-xs font-bold leading-snug break-words whitespace-normal ${
                    isTPA ? 'text-[#115E59]' : 'text-[#112D57]'
                  }`}
                >
                  {isTPA ? 'Setoran Mengaji' : 'Tabungan'}
                </div>
                <div
                  className={`text-[10px] leading-snug break-words whitespace-normal mt-0.5 ${
                    isTPA ? 'text-[#0F766E]/80' : 'text-slate-600'
                  }`}
                >
                  {isTPA
                    ? latestJournal
                      ? latestJournal.setoranDetail ||
                        latestJournal.iqraProgress ||
                        'Lihat riwayat'
                      : 'Belum ada setoran'
                    : pendingSavingsCount > 0
                      ? `${pendingSavingsCount} pending`
                      : 'Lihat saldo'}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveAnnouncementId(null);
                setShowAnnouncementsSheet(true);
              }}
              className="rounded-xl bg-[#FDF4E7] border border-[#F5DEC0] p-3 flex items-center gap-2.5 text-left"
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
              label: isTPA ? 'Syahriah' : 'Tagihan',
              icon: CreditCard,
              bg: 'bg-rose-50 text-rose-600',
              onClick: () => onNavigateTab('tagihan'),
            },
            isTPA
              ? {
                  label: 'Mengaji',
                  icon: BookOpen,
                  bg: 'bg-emerald-100/80 text-[#0F766E]',
                  onClick: () => onNavigateTab('tabungan'),
                }
              : {
                  label: 'Tabungan',
                  icon: Coins,
                  bg: 'bg-sky-100/80 text-sky-700',
                  onClick: () => onNavigateTab('tabungan'),
                },
            ...(isTPA
              ? []
              : [
                  {
                    label: 'Jurnal',
                    icon: BookHeart,
                    bg: 'bg-[#FDF4E7] text-[#D96B27]',
                    onClick: () => {
                      if (onOpenJournal) onOpenJournal();
                    },
                  },
                ]),
            {
              label: 'Ziswaf',
              icon: HeartHandshake,
              bg: isTPA ? 'bg-teal-50 text-teal-700' : 'bg-emerald-50 text-emerald-700',
              onClick: () => onNavigateTab('ziswaf'),
            },
            {
              label: 'Kehadiran',
              icon: UserCheck,
              bg: 'bg-[#EEF3FA] text-[#112D57]',
              onClick: () => onNavigateTab('kehadiran'),
            },
            {
              label: 'Kalender',
              icon: CalendarIcon,
              bg: 'bg-amber-50 text-amber-700',
              onClick: () => onNavigateTab('kalender'),
            },
            ...(isTPA
              ? [
                  {
                    label: 'Kartu QR',
                    icon: QrCode,
                    bg: 'bg-indigo-50 text-indigo-700',
                    onClick: onOpenDigitalCard,
                  },
                ]
              : []),
            {
              label: 'WA Guru',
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

      {/* Jurnal Harian (RA) / Setoran Mengaji (TPA) Preview */}
      <div className="px-4 mt-6">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <h2 className="text-base font-bold text-[#112D57] truncate">
            {isTPA ? 'Setoran mengaji' : 'Jurnal harian'}
          </h2>
          <button
            type="button"
            onClick={() => {
              if (isTPA) {
                onNavigateTab('tabungan');
              } else if (onOpenJournal) {
                onOpenJournal();
              }
            }}
            className={`text-xs font-semibold shrink-0 ${
              isTPA ? 'text-[#0F766E]' : 'text-sky-700'
            }`}
          >
            Lihat semua
          </button>
        </div>

        {!latestJournal ? (
          <div className="rounded-2xl bg-white border border-dashed border-[#DFD8C8] p-4 text-center text-xs text-slate-500">
            {isTPA
              ? 'Belum ada catatan setoran mengaji terbaru.'
              : 'Belum ada jurnal harian dari guru kelas.'}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              if (isTPA) {
                onNavigateTab('tabungan');
              } else if (onOpenJournal) {
                onOpenJournal();
              }
            }}
            className="w-full rounded-2xl bg-white border border-[#E6E1D6] p-3.5 text-left shadow-2xs active:scale-[0.99] transition-transform"
          >
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                  isTPA
                    ? 'bg-emerald-50 border border-emerald-100 text-[#0F766E]'
                    : 'bg-[#FDF4E7] border border-[#F5DEC0] text-[#D96B27]'
                }`}
              >
                {isTPA ? (
                  <BookOpen className="w-4 h-4" />
                ) : (
                  <BookHeart className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-[#112D57] truncate">
                    {latestJournal.setoranDetail ||
                      latestJournal.iqraProgress ||
                      (isTPA ? 'Setoran Mengaji' : 'Jurnal Harian')}
                  </div>
                  <span className="text-[10px] font-medium text-slate-400 shrink-0 tabular-nums">
                    {formatDateID(latestJournal.date)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 mt-1">
                  {latestJournal.hafalan && (
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                        isTPA
                          ? 'bg-emerald-50 text-[#0F766E]'
                          : 'bg-[#EEF3FA] text-[#112D57]'
                      }`}
                    >
                      {latestJournal.hafalan}
                    </span>
                  )}
                  <span className="text-[10px] font-medium text-slate-500">
                    {isTPA && latestJournal.setoranQuality
                      ? `${latestJournal.setoranQuality} · ${latestJournal.mood}`
                      : latestJournal.mood}
                  </span>
                </div>
                {(latestJournal.bukuPenghubungNote || latestJournal.activityNote) && (
                  <p className="text-[11px] text-slate-600 mt-1.5 line-clamp-2 leading-relaxed">
                    {latestJournal.bukuPenghubungNote || latestJournal.activityNote}
                  </p>
                )}
                <div className="text-[10px] text-slate-400 mt-1 truncate">
                  {latestJournal.teacherName}
                  {journals.length > 1 ? ` · ${journals.length} catatan` : ''}
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-300 shrink-0 mt-1" />
            </div>
          </button>
        )}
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

        <div className="text-[11px] text-slate-500 mb-2 tabular-nums">
          {getWeekdayNameID(todayIso)}, {formatDateID(todayIso)} · {formatHijriDateID(todayIso)}
        </div>

        {upcomingEvents.length === 0 ? (
          <div className="rounded-2xl bg-white border border-dashed border-[#DFD8C8] p-4 text-center text-xs text-slate-500">
            Belum ada agenda mendatang.
          </div>
        ) : (
          <div className="space-y-2">
            {upcomingEvents.slice(0, 2).map((ev) => {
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

      {/* Slide-Up Sheet: Semua Pengumuman Sekolah */}
      {showAnnouncementsSheet && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[2px]"
          onClick={() => setShowAnnouncementsSheet(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-3xl max-h-[84vh] flex flex-col shadow-2xl overflow-hidden border border-[#E6E1D6]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3 flex items-center justify-between gap-2 border-b border-slate-100">
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#112D57] truncate">
                  Pengumuman Sekolah
                </div>
                <div className="text-[11px] text-slate-500">
                  {announcements.length} pengumuman aktif
                  {unreadAnnouncementsCount > 0
                    ? ` · ${unreadAnnouncementsCount} belum dibaca`
                    : ''}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {unreadAnnouncementsCount > 0 && onMarkAllAnnouncementsRead && (
                  <button
                    type="button"
                    onClick={onMarkAllAnnouncementsRead}
                    className="h-8 px-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold inline-flex items-center gap-1"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>Baca Semua</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowAnnouncementsSheet(false)}
                  aria-label="Tutup pengumuman"
                  className="w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-2.5">
              {announcements.length === 0 ? (
                <div className="rounded-2xl bg-[#F9F7F2] border border-dashed border-[#DFD8C8] p-6 text-center text-xs text-slate-500">
                  Belum ada pengumuman aktif saat ini.
                </div>
              ) : (
                announcements.map((ann) => {
                  const isRead = readAnnouncementIds.includes(ann.id);
                  const isFocused = activeAnnouncementId === ann.id;
                  return (
                    <div
                      key={ann.id}
                      className={`rounded-2xl border p-3.5 space-y-2 transition-colors ${
                        isFocused
                          ? 'bg-[#FFFBF4] border-[#D96B27]/50 ring-1 ring-[#D96B27]/20'
                          : isRead
                            ? 'bg-white border-[#E6E1D6]'
                            : 'bg-[#FFFBF4] border-[#F5DEC0]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            {!isRead && (
                              <span className="w-2 h-2 rounded-full bg-[#D96B27] shrink-0" />
                            )}
                            <h3 className="text-xs font-bold text-[#112D57] leading-snug">
                              {ann.title}
                            </h3>
                          </div>
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            {ann.author} · {formatDateID(ann.date)}
                          </div>
                        </div>
                        {onToggleAnnouncementRead && (
                          <button
                            type="button"
                            onClick={() => onToggleAnnouncementRead(ann.id)}
                            className={`px-2 py-1 rounded-lg text-[10px] font-semibold shrink-0 border ${
                              isRead
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-white text-slate-600 border-slate-200'
                            }`}
                          >
                            {isRead ? 'Dibaca' : 'Tandai baca'}
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                        {ann.content}
                      </p>
                    </div>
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

export const MobileWaliJournalSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  childName: string;
  isTPA: boolean;
  journals: DailyJournal[];
}> = ({ open, onClose, childName, isTPA, journals }) => {
  if (!open) return null;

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
            <div className="text-sm font-bold text-[#112D57] truncate">
              {isTPA ? 'Setoran Mengaji' : 'Jurnal Harian'}
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              {childName} · {journals.length} catatan
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jurnal"
            className="w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-2.5">
          {journals.length === 0 ? (
            <div className="rounded-2xl bg-[#F9F7F2] border border-dashed border-[#DFD8C8] p-6 text-center text-xs text-slate-500">
              {isTPA
                ? 'Belum ada catatan setoran mengaji untuk ananda.'
                : 'Belum ada catatan jurnal harian dari guru kelas.'}
            </div>
          ) : (
            journals.map((j) => (
              <div
                key={j.id}
                className="rounded-2xl border border-[#E6E1D6] bg-white p-3.5 space-y-2 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                      {isTPA
                        ? `Setoran ${j.setoranType || "Iqra / Al-Qur'an"}`
                        : 'Capaian Harian'}
                    </div>
                    <h3 className="text-xs font-bold text-[#112D57] leading-snug mt-0.5">
                      {j.setoranDetail || j.iqraProgress}
                    </h3>
                  </div>
                  <span className="text-[10px] font-medium text-slate-500 tabular-nums shrink-0">
                    {formatDateID(j.date)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {j.hafalan && (
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                        isTPA
                          ? 'bg-emerald-50 text-[#0F766E]'
                          : 'bg-[#EEF3FA] text-[#112D57]'
                      }`}
                    >
                      {j.hafalan}
                    </span>
                  )}
                  <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 text-[10px] font-semibold">
                    {isTPA && j.setoranQuality
                      ? `${j.setoranQuality} · ${j.mood}`
                      : j.mood}
                  </span>
                </div>

                {(j.bukuPenghubungNote || j.activityNote) && (
                  <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line bg-[#F9F7F2] rounded-xl p-2.5 border border-[#EFECE3]">
                    {j.bukuPenghubungNote || j.activityNote}
                  </p>
                )}

                <div className="text-[10px] text-slate-400">
                  Dicatat oleh {j.teacherName}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export const MobileWaliMoreSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  parentDisplayName: string;
  childName: string;
  isTPA: boolean;
  onNavigateTab: (tab: WaliMobileTab) => void;
  onOpenJournal?: () => void;
  onOpenDigitalCard: () => void;
  onOpenWhatsApp: () => void;
  onOpenChangePin: () => void;
  onOpenUserGuide: () => void;
  onOpenLogout: () => void;
}> = ({
  open,
  onClose,
  parentDisplayName,
  childName,
  isTPA,
  onNavigateTab,
  onOpenJournal,
  onOpenDigitalCard,
  onOpenWhatsApp,
  onOpenChangePin,
  onOpenUserGuide,
  onOpenLogout,
}) => {
  if (!open) return null;

  const items = [
    { label: 'Beranda', icon: LayoutGrid, action: () => onNavigateTab('beranda') },
    { label: isTPA ? 'Syahriah TPA' : 'Tagihan SPP', icon: CreditCard, action: () => onNavigateTab('tagihan') },
    isTPA
      ? { label: 'Setoran Mengaji', icon: BookOpen, action: () => onNavigateTab('tabungan') }
      : { label: 'Tabungan Ananda', icon: Coins, action: () => onNavigateTab('tabungan') },
    ...(!isTPA
      ? [{ label: 'Jurnal Harian', icon: BookHeart, action: () => onOpenJournal?.() }]
      : []),
    { label: 'Ziswaf / Infaq', icon: HeartHandshake, action: () => onNavigateTab('ziswaf') },
    { label: 'Kehadiran & Izin', icon: UserCheck, action: () => onNavigateTab('kehadiran') },
    { label: 'Kalender Akademik', icon: CalendarDays, action: () => onNavigateTab('kalender') },
    { label: 'Hubungi Guru (WA)', icon: MessageCircle, action: onOpenWhatsApp },
    { label: 'Ganti PIN', icon: KeyRound, action: onOpenChangePin },
    { label: 'Panduan Wali', icon: BookOpen, action: onOpenUserGuide },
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
            <div className="text-sm font-bold text-[#112D57] leading-snug break-words">
              {parentDisplayName}
            </div>
            <div className="text-[11px] text-slate-500 leading-snug break-words mt-0.5">
              Wali dari {childName}
            </div>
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
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenDigitalCard();
            }}
            className={`w-full min-h-[42px] rounded-xl text-white text-xs font-semibold flex items-center justify-center gap-2 ${
              isTPA ? 'bg-[#0F766E]' : 'bg-[#112D57]'
            }`}
          >
            <QrCode className="w-4 h-4 text-[#F5E7B8]" />
            <span>Tampilkan Kartu Digital {isTPA ? 'Santri' : 'Murid'}</span>
          </button>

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
