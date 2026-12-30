import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarCheck,
  CalendarDays,
  ChevronRight,
  CreditCard,
  Download,
  HeartHandshake,
  Megaphone,
  MessageCircle,
  Coins,
  QrCode,
  Receipt,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import {
  AcademicCalendarEvent,
  Announcement,
  AttendanceRecord,
  BillItem,
  DailyJournal,
  LeaveNotice,
  SchoolUnit,
  Student,
} from '../../types/school';
import { FOUNDATION_LOGO_SRC } from '../PWAModal';
import { ProfileAvatar } from '../ProfileAvatar';
import { buildCardQrPayload, generateQrDataUrl } from '../../utils/digitalCardCanvas';
import {
  formatClassGroupLabel,
  formatDateID,
  formatHijriDateID,
  formatRupiah,
  getWeekdayNameID,
} from '../../utils/formatters';
import { SCHOOL_INFO } from '../../data/initialData';

interface WaliDesktopDashboardProps {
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
  attendance?: AttendanceRecord;
  attendanceStatusText: string;
  unpaidBills: BillItem[];
  totalUnpaid: number;
  totalSavings: number;
  pendingSavingsCount: number;
  journals: DailyJournal[];
  leaveNotices: LeaveNotice[];
  announcements: Announcement[];
  upcomingEvents: AcademicCalendarEvent[];
  todayIso: string;
  receiptsCount: number;
  onNavigateTab: (tab: 'beranda' | 'tagihan' | 'tabungan' | 'ziswaf' | 'kehadiran' | 'kalender') => void;
  onOpenDigitalCard: () => void;
  onOpenReceipts: () => void;
  onOpenWhatsApp: () => void;
  onUpdateChildPhoto: (studentId: string, photoUrl: string, sizeBytes?: number) => void;
  onUploadError: (msg: string) => void;
}

const MONTH_NAMES = [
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
  const p = iso.split('-');
  if (p.length !== 3) return iso;
  return `${Number(p[2])} ${SHORT_MONTHS[Number(p[1]) - 1] || ''}`;
}

export const WaliDesktopDashboard: React.FC<WaliDesktopDashboardProps> = ({
  isTPA,
  parentDisplayName,
  currentChild,
  allChildren,
  onSelectChild,
  hasMultipleUnits,
  raCount,
  tpaCount,
  onSwitchUnit,
  attendance,
  unpaidBills,
  totalUnpaid,
  totalSavings,
  pendingSavingsCount,
  journals,
  leaveNotices,
  announcements,
  upcomingEvents,
  todayIso,
  receiptsCount,
  onNavigateTab,
  onOpenDigitalCard,
  onOpenReceipts,
  onOpenWhatsApp,
  onUpdateChildPhoto,
  onUploadError,
}) => {
  const [qrUrl, setQrUrl] = useState<string>('');

  const accentPrimary = isTPA ? '#0F766E' : '#132E51';
  const accentBright = isTPA ? '#0D9488' : '#0E93B8';

  useEffect(() => {
    let alive = true;
    const payload = buildCardQrPayload(currentChild.id);
    generateQrDataUrl(payload, 180, isTPA ? '#0F766E' : '#132B52')
      .then((url) => {
        if (alive) setQrUrl(url);
      })
      .catch(() => {
        if (alive) setQrUrl('');
      });
    return () => {
      alive = false;
    };
  }, [currentChild.id, isTPA]);

  const latestJournal = journals[0];
  const latestAnnouncement = announcements[0];
  const pendingLeaveCount = leaveNotices.filter((l) => !l.confirmedByTeacher).length;

  const monthly = attendance?.monthlySummary ?? {
    hadir: 0,
    sakit: 0,
    izin: 0,
    alpa: 0,
  };
  const totalDays = monthly.hadir + monthly.sakit + monthly.izin + monthly.alpa;
  const hadirPct = totalDays > 0 ? Math.round((monthly.hadir / totalDays) * 100) : 0;

  // Compact month grid for right sidebar
  const miniCal = useMemo(() => {
    const [yStr, mStr] = todayIso.split('-');
    const year = Number(yStr) || new Date().getFullYear();
    const month = (Number(mStr) || new Date().getMonth() + 1) - 1;
    const firstDay = new Date(year, month, 1);
    const startOffset = (firstDay.getDay() + 6) % 7; // Monday start
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: { day: number | null; iso?: string }[] = [];
    for (let i = 0; i < startOffset; i++) cells.push({ day: null });
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        day: d,
        iso: `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      });
    }
    return { label: `${MONTH_NAMES[month]} ${year}`, cells };
  }, [todayIso]);

  const eventDateSet = useMemo(() => {
    const s = new Set<string>();
    for (const ev of upcomingEvents) {
      s.add(ev.startDate);
    }
    return s;
  }, [upcomingEvents]);

  // SVG Donut geometry
  const donutSize = 112;
  const donutStroke = 14;
  const r = (donutSize - donutStroke) / 2;
  const circ = 2 * Math.PI * r;
  const hadirLen = (hadirPct / 100) * circ;
  const sakitLen = totalDays > 0 ? (monthly.sakit / totalDays) * circ : 0;
  const izinLen = totalDays > 0 ? (monthly.izin / totalDays) * circ : 0;
  const alpaLen = totalDays > 0 ? (monthly.alpa / totalDays) * circ : 0;

  const services = [
    {
      id: 'tagihan',
      label: isTPA ? 'Syahriah TPA' : 'Pembayaran SPP',
      icon: CreditCard,
      onClick: () => onNavigateTab('tagihan'),
    },
    {
      id: 'tabungan',
      label: isTPA ? 'Setoran Mengaji' : 'Setor Tabungan',
      icon: isTPA ? BookOpen : Coins,
      onClick: () => onNavigateTab('tabungan'),
    },
    {
      id: 'izin',
      label: 'Izin & Sakit',
      icon: CalendarCheck,
      onClick: () => onNavigateTab('kehadiran'),
    },
    {
      id: 'kuitansi',
      label: 'Kuitansi Digital',
      icon: Receipt,
      onClick: onOpenReceipts,
    },
    {
      id: 'kalender',
      label: 'Kalender Kegiatan',
      icon: CalendarDays,
      onClick: () => onNavigateTab('kalender'),
    },
    {
      id: 'ziswaf',
      label: 'ZISWAF & Infaq',
      icon: HeartHandshake,
      onClick: () => onNavigateTab('ziswaf'),
    },
    {
      id: 'kartu',
      label: isTPA ? 'Kartu Santri' : 'Kartu Murid',
      icon: QrCode,
      onClick: onOpenDigitalCard,
    },
    {
      id: 'wa',
      label: isTPA ? 'Chat Ustadz' : 'Chat Wali Kelas',
      icon: MessageCircle,
      onClick: onOpenWhatsApp,
    },
  ];

  const todayStatusShort =
    attendance?.status === 'Hadir'
      ? 'Hadir'
      : attendance?.status === 'Izin'
        ? 'Izin'
        : attendance?.status === 'Sakit'
          ? 'Sakit'
          : attendance?.status === 'Alpa'
            ? 'Alpa'
            : 'Belum';

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px] gap-5 items-start">
      {/* LEFT COLUMN */}
      <div className="space-y-5 min-w-0">
        {/* Compact Greeting Hero Banner with Islamic Geometric Pattern */}
        <section
          className={`rounded-2xl p-5 text-white shadow-sm overflow-hidden bg-islamic-pattern-dark ${
            isTPA
              ? 'bg-gradient-to-br from-[#0B4F4A] via-[#0F766E] to-[#0D9488]'
              : 'bg-gradient-to-br from-[#0F2744] via-[#133A63] to-[#0E93B8]'
          }`}
        >
          <div className="space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-medium text-white/80">
                  Assalamu&apos;alaikum, selamat pagi
                </div>
                <h2 className="text-xl lg:text-2xl font-bold tracking-tight mt-0.5 truncate">
                  {parentDisplayName}
                </h2>
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 border border-white/20 text-[11px] font-semibold text-white tabular-nums whitespace-nowrap self-start shrink-0">
                <CalendarDays className="w-3.5 h-3.5 text-[#F5E7B8] shrink-0" />
                <span>
                  {getWeekdayNameID(todayIso)}, {formatDateID(todayIso)} · {formatHijriDateID(todayIso)}
                </span>
              </div>
            </div>

            <div className="rounded-2xl bg-white/10 border border-white/15 backdrop-blur-sm p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <ProfileAvatar
                  src={currentChild.photoUrl}
                  name={currentChild.name}
                  size="lg"
                  tone="whiteOnSky"
                  editable
                  ariaLabel={`Ubah foto profil ${currentChild.name}`}
                  onUpload={(photoUrl, sizeBytes) =>
                    onUpdateChildPhoto(currentChild.id, photoUrl, sizeBytes)
                  }
                  onUploadError={onUploadError}
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-white truncate">
                      {currentChild.name}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-400/20 border border-emerald-300/40 text-emerald-100 text-[10px] font-semibold">
                      ● {currentChild.status}
                    </span>
                  </div>
                  <div className="text-[11px] text-white/80 mt-0.5 tabular-nums truncate">
                    NIS: {currentChild.nis} ·{' '}
                    {isTPA
                      ? currentChild.classGroup
                      : `Kelompok ${formatClassGroupLabel(currentChild.classGroup)}`}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {hasMultipleUnits ? (
                  <>
                    <button
                      type="button"
                      onClick={() => onSwitchUnit('RA')}
                      className={`h-8 px-3 rounded-full text-xs font-semibold transition-all ${
                        !isTPA
                          ? 'bg-white text-[#132E51] shadow-xs'
                          : 'bg-white/15 text-white hover:bg-white/25'
                      }`}
                    >
                      Unit RA ({raCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => onSwitchUnit('TPA')}
                      className={`h-8 px-3 rounded-full text-xs font-semibold transition-all ${
                        isTPA
                          ? 'bg-white text-[#0F766E] shadow-xs'
                          : 'bg-white/15 text-white hover:bg-white/25'
                      }`}
                    >
                      Unit TPA ({tpaCount})
                    </button>
                  </>
                ) : allChildren.length > 1 ? (
                  allChildren.slice(0, 3).map((child) => {
                    const active = child.id === currentChild.id;
                    return (
                      <button
                        key={child.id}
                        type="button"
                        onClick={() => onSelectChild(child.id)}
                        className={`h-8 px-3 rounded-full text-xs font-semibold transition-all truncate max-w-[140px] ${
                          active
                            ? 'bg-white text-[#0F2744] shadow-xs'
                            : 'bg-white/15 text-white hover:bg-white/25'
                        }`}
                      >
                        {child.nickname || child.name}
                      </button>
                    );
                  })
                ) : null}
              </div>
            </div>
          </div>
        </section>

        {/* Ringkasan Hari Ini (4 KPI Cards) */}
        <section className="space-y-2.5">
          <h3 className="text-[15px] font-bold text-[#0F2744]">Ringkasan Hari Ini</h3>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={() => onNavigateTab('tabungan')}
              className="text-left rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] hover:border-slate-300 p-4 transition-colors space-y-1.5"
            >
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <BookOpen className="w-3.5 h-3.5 shrink-0" style={{ color: accentBright }} />
                <span className="truncate">{isTPA ? 'Mengaji' : 'Hafalan'}</span>
              </div>
              <div className="text-lg font-extrabold text-[#0F2744] truncate">
                {latestJournal?.setoranQuality || (latestJournal ? 'Aktif' : 'Belum Ada')}
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                {latestJournal?.setoranDetail || latestJournal?.hafalan || 'Lihat Progres'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('kehadiran')}
              className="text-left rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] hover:border-slate-300 p-4 transition-colors space-y-1.5"
            >
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span className="truncate">Kehadiran Bln</span>
              </div>
              <div className="text-lg font-extrabold text-[#0F2744] tabular-nums">
                {hadirPct}%
              </div>
              <div className="text-[11px] text-slate-500 tabular-nums truncate">
                {monthly.hadir} dari {totalDays} hari
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('kehadiran')}
              className="text-left rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] hover:border-slate-300 p-4 transition-colors space-y-1.5"
            >
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <UserCheck className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                <span className="truncate">Status Hari Ini</span>
              </div>
              <div className="text-lg font-extrabold text-[#0F2744] truncate">
                {todayStatusShort}
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                {attendance?.arrivalTime ? `Masuk ${attendance.arrivalTime}` : 'Cek riwayat'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab(isTPA ? 'tagihan' : 'tabungan')}
              className="text-left rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] hover:border-slate-300 p-4 transition-colors space-y-1.5"
            >
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                {isTPA ? (
                  <CreditCard className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                ) : (
                  <Coins className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                )}
                <span className="truncate">{isTPA ? 'Kuitansi Lunas' : 'Tabungan Santri'}</span>
              </div>
              <div className="text-lg font-extrabold text-[#0F2744] tabular-nums truncate">
                {isTPA ? `${receiptsCount} Lembar` : formatRupiah(totalSavings)}
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                {isTPA
                  ? 'Bukti pembayaran resmi'
                  : pendingSavingsCount > 0
                    ? `${pendingSavingsCount} menunggu validasi`
                    : 'Saldo Wajib & Harian'}
              </div>
            </button>
          </div>
        </section>

        {/* 2x2 Action Highlight Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {/* Tagihan Belum Lunas */}
          <div className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <CreditCard className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#0F2744] truncate">
                  {unpaidBills.length > 0 ? 'Tagihan Belum Lunas' : 'Tagihan Lunas'}
                </div>
                <div className="text-xs text-slate-500 tabular-nums truncate">
                  {unpaidBills.length > 0
                    ? `${unpaidBills.length} item · ${formatRupiah(totalUnpaid)}`
                    : 'Semua kewajiban terpenuhi'}
                </div>
                {unpaidBills.length > 0 && (
                  <div className="text-[11px] font-semibold text-[#E06D1F] mt-0.5">
                    Menunggu Pembayaran
                  </div>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('tagihan')}
              className={`h-9 px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                unpaidBills.length > 0
                  ? 'bg-[#E06D1F] hover:bg-[#C65B15] text-white shadow-xs'
                  : 'bg-slate-100 hover:bg-slate-200 text-[#0F2744]'
              }`}
            >
              {unpaidBills.length > 0 ? 'Bayar Sekarang' : 'Lihat'}
            </button>
          </div>

          {/* Perizinan */}
          <button
            type="button"
            onClick={() => onNavigateTab('kehadiran')}
            className="text-left rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] hover:border-slate-300 p-4 flex items-center justify-between gap-3 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-sky-50 text-[#0E93B8] flex items-center justify-center shrink-0">
                <CalendarCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#0F2744] truncate">Perizinan</div>
                <div className="text-xs text-slate-500 tabular-nums truncate">
                  {pendingLeaveCount} izin pending
                </div>
                <div className="text-[11px] font-semibold text-emerald-600 mt-0.5">
                  {pendingLeaveCount > 0 ? 'Menunggu konfirmasi guru' : 'Semua terkonfirmasi'}
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>

          {/* Jurnal Harian Guru */}
          <button
            type="button"
            onClick={() => onNavigateTab('tabungan')}
            className="text-left rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] hover:border-slate-300 p-4 flex items-center justify-between gap-3 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-slate-100 text-[#0F2744] flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#0F2744] truncate">
                  {isTPA ? 'Setoran Mengaji' : 'Jurnal Harian Guru'}
                </div>
                <div className="text-xs text-slate-500 truncate">
                  {latestJournal
                    ? latestJournal.setoranDetail || latestJournal.hafalan
                    : 'Buku Penghubung Digital'}
                </div>
                <div className="text-[11px] text-slate-400 truncate mt-0.5">
                  {latestJournal
                    ? latestJournal.bukuPenghubungNote || latestJournal.activityNote
                    : 'Belum ada jurnal hari ini'}
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>

          {/* Pengumuman Terbaru */}
          <button
            type="button"
            onClick={() => onNavigateTab('kalender')}
            className="text-left rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] hover:border-slate-300 p-4 flex items-center justify-between gap-3 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-[#E06D1F] flex items-center justify-center shrink-0">
                <Megaphone className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#0F2744] truncate">
                  Pengumuman Terbaru
                </div>
                <div className="text-xs font-medium text-slate-700 truncate">
                  {latestAnnouncement?.title || 'Belum ada pengumuman'}
                </div>
                <div className="text-[11px] text-slate-400 truncate mt-0.5">
                  {latestAnnouncement
                    ? formatShortDate(latestAnnouncement.date)
                    : 'Info resmi sekolah'}
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>
        </div>

        {/* Layanan Utama Icon Grid */}
        <section className="space-y-2.5">
          <h3 className="text-[15px] font-bold text-[#0F2744]">Layanan Utama</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {services.map((svc) => {
              const Icon = svc.icon;
              return (
                <button
                  key={svc.id}
                  type="button"
                  onClick={svc.onClick}
                  className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] hover:border-slate-300 hover:bg-slate-50/70 p-4 flex flex-col items-center justify-center gap-2 text-center transition-all group"
                >
                  <div
                    className="w-10 h-10 rounded-xl bg-slate-50 group-hover:bg-white border border-slate-100 flex items-center justify-center transition-colors"
                    style={{ color: accentBright }}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-semibold text-[#0F2744] leading-tight">
                    {svc.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* RIGHT COLUMN */}
      <div className="space-y-5 min-w-0">
        {/* Kartu Murid Digital Preview */}
        <section className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 sm:p-5 space-y-3">
          <h3 className="text-[15px] font-bold text-[#0F2744]">
            {isTPA ? 'Kartu Santri Digital (TPA)' : 'Kartu Murid Digital (RA)'}
          </h3>

          <div className="rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <div
              className="px-3.5 py-2.5 text-white flex items-center gap-2 bg-islamic-pattern-dark"
              style={{ backgroundColor: accentPrimary }}
            >
              <img
                src={FOUNDATION_LOGO_SRC}
                alt="Logo"
                className="w-7 h-7 rounded-full bg-white p-0.5 shrink-0 object-contain"
              />
              <div className="min-w-0">
                <div className="text-[10px] font-bold leading-tight truncate">
                  {SCHOOL_INFO.name}
                </div>
                <div className="text-[9px] text-white/80 leading-tight truncate">
                  Yayasan Cendekia Nusantara
                </div>
              </div>
            </div>

            <div className="p-3 bg-white flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <ProfileAvatar
                  src={currentChild.photoUrl}
                  name={currentChild.name}
                  size="md"
                  shape="rounded"
                  tone={isTPA ? 'emerald' : 'sky'}
                />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#0F2744] leading-tight line-clamp-2">
                    {currentChild.name}
                  </div>
                  <div className="text-[10px] text-slate-500 tabular-nums mt-0.5">
                    {currentChild.nis}
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">
                    {formatClassGroupLabel(currentChild.classGroup)}
                  </div>
                </div>
              </div>

              <div className="shrink-0 text-center">
                {qrUrl ? (
                  <img
                    src={qrUrl}
                    alt={`QR ${currentChild.name}`}
                    className="w-16 h-16 rounded-lg border border-slate-200 p-0.5 bg-white"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-lg bg-slate-100 flex items-center justify-center">
                    <QrCode className="w-7 h-7 text-slate-400" />
                  </div>
                )}
                <div
                  className="mt-1 px-1.5 py-0.5 rounded text-[8px] font-bold text-white"
                  style={{ backgroundColor: accentPrimary }}
                >
                  SCAN QR
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenDigitalCard}
            className="w-full h-9 rounded-xl border border-slate-200 hover:bg-slate-50 text-[#0F2744] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Unduh / Tampilkan Penuh</span>
          </button>
        </section>

        {/* Kalender & Agenda Terdekat */}
        <section className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[15px] font-bold text-[#0F2744] truncate">
              Kalender &amp; Agenda
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('kalender')}
              className="text-xs font-semibold hover:underline shrink-0"
              style={{ color: accentBright }}
            >
              Semua
            </button>
          </div>

          <div className="text-[11px] font-semibold text-slate-500">{miniCal.label}</div>
          <div className="grid grid-cols-7 gap-y-1 text-center text-[10px]">
            {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((d) => (
              <span key={d} className="font-semibold text-slate-400 py-0.5">
                {d}
              </span>
            ))}
            {miniCal.cells.map((cell, idx) => {
              if (!cell.day || !cell.iso) return <span key={idx} />;
              const isToday = cell.iso === todayIso;
              const hasEvent = eventDateSet.has(cell.iso);
              return (
                <div key={cell.iso} className="flex flex-col items-center py-0.5">
                  <span
                    className={`w-6 h-6 rounded-md inline-flex items-center justify-center tabular-nums font-medium ${
                      isToday
                        ? 'text-white font-bold'
                        : hasEvent
                          ? 'bg-slate-100 text-[#0F2744] font-semibold'
                          : 'text-slate-600'
                    }`}
                    style={isToday ? { backgroundColor: accentPrimary } : undefined}
                  >
                    {cell.day}
                  </span>
                </div>
              );
            })}
          </div>

          {upcomingEvents.length > 0 && (
            <div className="pt-2 border-t border-slate-100 space-y-2">
              {upcomingEvents.slice(0, 2).map((ev) => (
                <div key={ev.id} className="flex items-start gap-2 text-xs">
                  <span
                    className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0"
                    style={{ backgroundColor: ev.isHoliday ? '#E06D1F' : accentBright }}
                  />
                  <div className="min-w-0">
                    <div className="font-semibold text-[#0F2744] truncate">{ev.title}</div>
                    <div className="text-[10px] text-slate-400">
                      {formatShortDate(ev.startDate)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Statistik Kehadiran Bulan Ini */}
        <section className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 sm:p-5 space-y-3">
          <h3 className="text-[15px] font-bold text-[#0F2744]">
            Statistik Kehadiran Bulan Ini
          </h3>

          <div className="flex items-center justify-between gap-4">
            <div className="relative shrink-0" style={{ width: donutSize, height: donutSize }}>
              <svg
                width={donutSize}
                height={donutSize}
                viewBox={`0 0 ${donutSize} ${donutSize}`}
                className="-rotate-90"
              >
                <circle
                  cx={donutSize / 2}
                  cy={donutSize / 2}
                  r={r}
                  fill="none"
                  stroke="#E5ECF4"
                  strokeWidth={donutStroke}
                />
                {hadirLen > 0 && (
                  <circle
                    cx={donutSize / 2}
                    cy={donutSize / 2}
                    r={r}
                    fill="none"
                    stroke={accentBright}
                    strokeWidth={donutStroke}
                    strokeDasharray={`${hadirLen} ${circ}`}
                  />
                )}
                {sakitLen > 0 && (
                  <circle
                    cx={donutSize / 2}
                    cy={donutSize / 2}
                    r={r}
                    fill="none"
                    stroke="#94A3B8"
                    strokeWidth={donutStroke}
                    strokeDasharray={`${sakitLen} ${circ}`}
                    strokeDashoffset={-hadirLen}
                  />
                )}
                {izinLen > 0 && (
                  <circle
                    cx={donutSize / 2}
                    cy={donutSize / 2}
                    r={r}
                    fill="none"
                    stroke="#F59E0B"
                    strokeWidth={donutStroke}
                    strokeDasharray={`${izinLen} ${circ}`}
                    strokeDashoffset={-(hadirLen + sakitLen)}
                  />
                )}
                {alpaLen > 0 && (
                  <circle
                    cx={donutSize / 2}
                    cy={donutSize / 2}
                    r={r}
                    fill="none"
                    stroke="#EF4444"
                    strokeWidth={donutStroke}
                    strokeDasharray={`${alpaLen} ${circ}`}
                    strokeDashoffset={-(hadirLen + sakitLen + izinLen)}
                  />
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-lg font-extrabold text-[#0F2744] tabular-nums leading-none">
                  {hadirPct}%
                </span>
                <span className="text-[10px] text-slate-500 mt-0.5">Hadir</span>
              </div>
            </div>

            <div className="flex-1 min-w-0 space-y-1.5 text-xs tabular-nums">
              <div className="flex items-center gap-2 text-slate-700">
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: accentBright }} />
                <span>{monthly.hadir} Hari Hadir</span>
              </div>
              <div className="flex items-center gap-2 text-slate-600">
                <span className="w-2 h-2 rounded-full bg-slate-400 shrink-0" />
                <span>{monthly.sakit} Sakit</span>
              </div>
              <div className="flex items-center gap-2 text-slate-600">
                <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                <span>{monthly.izin} Izin</span>
              </div>
              <div className="flex items-center gap-2 text-slate-600">
                <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                <span>{monthly.alpa} Alpa</span>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
