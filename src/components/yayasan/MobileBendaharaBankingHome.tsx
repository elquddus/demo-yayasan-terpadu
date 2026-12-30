import React, { useMemo, useState } from 'react';
import {
  Banknote,
  BookOpen,
  Building2,
  Calendar,
  CalendarDays,
  ChevronRight,
  Eye,
  EyeOff,
  FileImage,
  FileSpreadsheet,
  FileText,
  HeartHandshake,
  Landmark,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Megaphone,
  MessageCircle,
  Coins,
  Plus,
  QrCode,
  Receipt,
  Search,
  SlidersHorizontal,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import type {
  Announcement,
  BillItem,
  CashbookEntry,
  DigitalReceipt,
  SavingsTransaction,
  Student,
  UnitFilterMode,
  YayasanRole,
} from '../../types/school';
import {
  formatDateID,
  formatHijriDateID,
  formatRupiah,
  getLocalTodayISO,
  getWeekdayNameID,
} from '../../utils/formatters';
import { NotificationBell } from '../notifications/NotificationBell';
import { PushNotificationBanner } from '../notifications/PushNotificationBanner';
import { ProfileAvatar } from '../ProfileAvatar';

export type MobileBendaharaSectionId =
  | 'ringkasan'
  | 'spp'
  | 'syahriah_tpa'
  | 'kegiatan'
  | 'tabungan'
  | 'ekskul'
  | 'bukti_transfer'
  | 'kuitansi'
  | 'kas_tagihan'
  | 'ziswaf'
  | 'pengumuman';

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

function formatCompactRupiah(amount: number): string {
  const val = Number(amount) || 0;
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  if (abs === 0) return 'Rp 0';
  if (abs >= 1_000_000_000) {
    return `${sign}Rp ${(abs / 1_000_000_000).toFixed(1).replace('.', ',')}M`;
  }
  if (abs >= 1_000_000) {
    const jt = abs / 1_000_000;
    return `${sign}Rp ${(jt >= 10 ? jt.toFixed(0) : jt.toFixed(1)).replace('.', ',')}jt`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp ${Math.round(abs / 1_000)}rb`;
  }
  return `${sign}Rp ${abs}`;
}

export interface PendingBatchPreview {
  batchKey: string;
  studentId: string;
  billIds: string[];
  items: BillItem[];
  totalAmount: number;
  senderName?: string;
  submittedAt: string;
  proofImage?: string;
}

export interface MobileBendaharaBankingHomeProps {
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
  students: Student[];
  cashbook: CashbookEntry[];
  bills: BillItem[];
  receipts: DigitalReceipt[];
  pendingTransferBatches: PendingBatchPreview[];
  pendingCashBatches: PendingBatchPreview[];
  pendingSavings: SavingsTransaction[];
  unpaidBillsCount: number;
  unpaidBillsTotal: number;
  transferProofCount: number;
  onNavigateSection: (section: MobileBendaharaSectionId) => void;
  onSearchSubmit: (query: string) => void;
  onOpenNewBill: () => void;
  onOpenNewCash: () => void;
  onOpenQrScanner: (tab: 'keuangan' | 'tabungan') => void;
  onOpenWhatsApp: () => void;
  onOpenMoreMenu: () => void;
  onVerifyTransferBatch: (billIds: string[]) => void;
  onAcceptCashBatch: (billIds: string[]) => void;
  onValidateSavings: (txId: string) => void;
  onPreviewTransferProof: (batch: PendingBatchPreview) => void;
  announcements?: Announcement[];
  readAnnouncementIds?: string[];
  unreadAnnouncementCount?: number;
}

export const MobileBendaharaBankingHome: React.FC<MobileBendaharaBankingHomeProps> = ({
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
  students,
  cashbook,
  bills,
  receipts,
  pendingTransferBatches,
  pendingCashBatches,
  pendingSavings,
  unpaidBillsCount,
  unpaidBillsTotal,
  transferProofCount,
  onNavigateSection,
  onSearchSubmit,
  onOpenNewBill,
  onOpenNewCash,
  onOpenWhatsApp,
  onOpenMoreMenu,
  onVerifyTransferBatch,
  onAcceptCashBatch,
  onValidateSavings,
  onPreviewTransferProof,
  announcements = [],
  readAnnouncementIds = [],
  unreadAnnouncementCount = 0,
}) => {
  const [searchText, setSearchText] = useState('');
  const [showQuickUnitPicker, setShowQuickUnitPicker] = useState(false);
  const [hideBalance, setHideBalance] = useState(false);

  const todayIso = useMemo(() => getLocalTodayISO(), []);
  const currentMonthKey = todayIso.slice(0, 7);
  const greeting = useMemo(() => getIslamicGreetingWib(), []);

  const studentById = useMemo(() => {
    const map = new Map<string, Student>();
    for (const s of students) map.set(s.id, s);
    return map;
  }, [students]);

  const financeSummary = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    let monthIn = 0;
    let monthOut = 0;

    for (const entry of cashbook) {
      const amt = Number(entry.amount) || 0;
      const isThisMonth = Boolean(entry.date?.startsWith(currentMonthKey));
      if (entry.type === 'Masuk') {
        totalIn += amt;
        if (isThisMonth) monthIn += amt;
      } else {
        totalOut += amt;
        if (isThisMonth) monthOut += amt;
      }
    }

    // Fallback when cashbook has no monthly income yet
    if (monthIn === 0) {
      monthIn = bills
        .filter(
          (b) =>
            b.status === 'Lunas' &&
            (b.paidAt?.startsWith(currentMonthKey) || b.dueDate?.startsWith(currentMonthKey))
        )
        .reduce((sum, b) => sum + (Number(b.amount) || 0), 0);
    }

    return {
      balance: totalIn - totalOut,
      monthIn,
      monthOut,
    };
  }, [cashbook, bills, currentMonthKey]);

  const isTpa = unitFilter === 'TPA';
  const isRa = unitFilter === 'RA';
  const effectivePendingSavings = isTpa ? [] : pendingSavings;
  const totalPendingVerif =
    pendingTransferBatches.length +
    pendingCashBatches.length +
    effectivePendingSavings.length;

  const heroBg = isTpa
    ? 'bg-gradient-to-br from-[#0B223D] via-[#0F2A4A] to-[#0369A1]'
    : 'bg-gradient-to-br from-[#0F2A4A] via-[#14375E] to-[#1D4E89]';
  const floatingCardBg = isTpa
    ? 'bg-gradient-to-r from-[#0F2A4A] via-[#0369A1] to-[#0EA5E9]'
    : 'bg-gradient-to-r from-[#0F2A4A] via-[#153C68] to-[#0EA5E9]';

  const unitShortLabel = isTpa
    ? 'Kas Unit TPA'
    : isRa
      ? 'Kas Unit RA'
      : 'Kas Yayasan Cendekia Nusantara';
  const activeStudentCount = isTpa ? tpaCount : isRa ? raCount : raCount + tpaCount;

  const handleSearchFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchText.trim();
    if (!q) {
      onNavigateSection('kas_tagihan');
      return;
    }
    onSearchSubmit(q);
  };

  // Service grid items strictly respecting unit filter (8 tiles max for clean 4x2 grid)
  const serviceItems: {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    bg: string;
    badge?: number;
    onClick: () => void;
  }[] = isTpa
    ? [
        {
          label: 'Syahriah',
          icon: BookOpen,
          bg: 'bg-[#E6F4EC] text-[#0F766E]',
          onClick: () => onNavigateSection('syahriah_tpa'),
        },
        {
          label: 'Kegiatan',
          icon: Calendar,
          bg: 'bg-[#FDF4E7] text-[#D96B27]',
          onClick: () => onNavigateSection('kegiatan'),
        },
        {
          label: 'Bukti',
          icon: FileImage,
          bg: 'bg-sky-50 text-sky-700',
          badge: pendingTransferBatches.length,
          onClick: () => onNavigateSection('bukti_transfer'),
        },
        {
          label: 'Kuitansi',
          icon: Receipt,
          bg: 'bg-indigo-50 text-indigo-700',
          onClick: () => onNavigateSection('kuitansi'),
        },
        {
          label: 'Buku Kas',
          icon: Wallet,
          bg: 'bg-[#EEF3FA] text-[#112D57]',
          onClick: () => onNavigateSection('kas_tagihan'),
        },
        {
          label: 'ZISWAF',
          icon: HeartHandshake,
          bg: 'bg-amber-50 text-amber-700',
          onClick: () => onNavigateSection('ziswaf'),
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
      ]
    : isRa
      ? [
          {
            label: 'SPP RA',
            icon: Receipt,
            bg: 'bg-[#EEF3FA] text-[#1B3B6F]',
            onClick: () => onNavigateSection('spp'),
          },
          {
            label: 'Kegiatan',
            icon: Calendar,
            bg: 'bg-[#FDF4E7] text-[#D96B27]',
            onClick: () => onNavigateSection('kegiatan'),
          },
          {
            label: 'Tabungan',
            icon: Coins,
            bg: 'bg-sky-100/80 text-sky-700',
            badge: pendingSavings.length,
            onClick: () => onNavigateSection('tabungan'),
          },
          {
            label: 'Ekskul',
            icon: Sparkles,
            bg: 'bg-indigo-50 text-indigo-700',
            onClick: () => onNavigateSection('ekskul'),
          },
          {
            label: 'Bukti',
            icon: FileImage,
            bg: 'bg-sky-50 text-sky-700',
            badge: pendingTransferBatches.length,
            onClick: () => onNavigateSection('bukti_transfer'),
          },
          {
            label: 'Kuitansi',
            icon: FileText,
            bg: 'bg-amber-50 text-amber-700',
            onClick: () => onNavigateSection('kuitansi'),
          },
          {
            label: 'Buku Kas',
            icon: Wallet,
            bg: 'bg-[#EEF3FA] text-[#112D57]',
            onClick: () => onNavigateSection('kas_tagihan'),
          },
          {
            label: 'Lainnya',
            icon: LayoutGrid,
            bg: 'bg-slate-100 text-[#112D57]',
            onClick: onOpenMoreMenu,
          },
        ]
      : [
          {
            label: 'SPP RA',
            icon: Receipt,
            bg: 'bg-[#EEF3FA] text-[#1B3B6F]',
            onClick: () => onNavigateSection('spp'),
          },
          {
            label: 'Syahriah',
            icon: BookOpen,
            bg: 'bg-[#E6F4EC] text-[#0F766E]',
            onClick: () => onNavigateSection('syahriah_tpa'),
          },
          {
            label: 'Kegiatan',
            icon: Calendar,
            bg: 'bg-[#FDF4E7] text-[#D96B27]',
            onClick: () => onNavigateSection('kegiatan'),
          },
          {
            label: 'Tabungan',
            icon: Coins,
            bg: 'bg-sky-100/80 text-sky-700',
            badge: pendingSavings.length,
            onClick: () => onNavigateSection('tabungan'),
          },
          {
            label: 'Bukti',
            icon: FileImage,
            bg: 'bg-sky-50 text-sky-700',
            badge: pendingTransferBatches.length,
            onClick: () => onNavigateSection('bukti_transfer'),
          },
          {
            label: 'Kuitansi',
            icon: FileText,
            bg: 'bg-indigo-50 text-indigo-700',
            onClick: () => onNavigateSection('kuitansi'),
          },
          {
            label: 'Buku Kas',
            icon: Wallet,
            bg: 'bg-[#EEF3FA] text-[#112D57]',
            onClick: () => onNavigateSection('kas_tagihan'),
          },
          {
            label: 'Lainnya',
            icon: LayoutGrid,
            bg: 'bg-slate-100 text-[#112D57]',
            onClick: onOpenMoreMenu,
          },
        ];

  // Build compact peek list (max 2 items) across transfer, cash, and savings
  const pendingPeekItems = useMemo(() => {
    const list: (
      | { kind: 'transfer'; batch: PendingBatchPreview }
      | { kind: 'cash'; batch: PendingBatchPreview }
      | { kind: 'savings'; tx: SavingsTransaction }
    )[] = [];

    for (const batch of pendingTransferBatches) {
      if (list.length >= 2) break;
      list.push({ kind: 'transfer', batch });
    }
    for (const batch of pendingCashBatches) {
      if (list.length >= 2) break;
      list.push({ kind: 'cash', batch });
    }
    for (const tx of effectivePendingSavings) {
      if (list.length >= 2) break;
      list.push({ kind: 'savings', tx });
    }
    return list;
  }, [pendingTransferBatches, pendingCashBatches, effectivePendingSavings]);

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
            <path d="M40 94c0-12 9-18 16-24 7 6 16 12 16 24v46H40V94Z" />
          </svg>
        </div>

        {/* Top Bar: Search Pill + Notification Bell + Menu Grid */}
        <div className="relative z-20 flex items-center gap-2 pt-3">
          <form onSubmit={handleSearchFormSubmit} className="flex-1 min-w-0">
            <div className="flex items-center gap-2 h-10 px-3.5 rounded-full bg-white text-slate-700 shadow-sm">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Cari tagihan, kas, kuitansi..."
                aria-label="Cari tagihan, kas, atau kuitansi"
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
            aria-label="Buka menu bendahara"
            className="w-10 h-10 rounded-full bg-white text-[#112D57] shadow-sm flex items-center justify-center shrink-0 hover:bg-sky-50 transition-colors"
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

      {/* Floating Balance & Unit Identity Card */}
      <div className="relative z-10 px-4 -mt-11">
        <div
          className={`${floatingCardBg} rounded-2xl p-4 text-white shadow-[0_12px_28px_-10px_rgba(17,45,87,0.45)] border border-white/15`}
        >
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
              <div className="flex items-center gap-1.5 text-[11px] text-white/85">
                <span className="truncate">{unitShortLabel}</span>
                <button
                  type="button"
                  onClick={() => setHideBalance((prev) => !prev)}
                  aria-label={hideBalance ? 'Tampilkan saldo' : 'Sembunyikan saldo'}
                  className="text-white/80 hover:text-white shrink-0"
                >
                  {hideBalance ? (
                    <EyeOff className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
              <div className="font-mono-num text-lg font-bold text-white leading-tight mt-0.5 truncate">
                {hideBalance ? 'Rp ••••••••' : formatRupiah(financeSummary.balance)}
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
                  onNavigateSection('kas_tagihan');
                }
              }}
              className="flex flex-col items-end gap-1.5 shrink-0"
            >
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white text-[#112D57] text-[10px] font-bold shadow-xs">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isTpa ? 'bg-[#0F766E]' : 'bg-sky-500'
                  }`}
                />
                Aktif
              </span>
              <ChevronRight
                className={`w-4 h-4 text-white/85 transition-transform ${
                  showQuickUnitPicker ? 'rotate-90' : ''
                }`}
              />
            </button>
          </div>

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
            Ringkasan keuangan
          </h2>
          <button
            type="button"
            onClick={onOpenNewCash}
            className="inline-flex items-center gap-1 h-8 px-3 rounded-full bg-white border border-sky-200 text-sky-700 text-xs font-semibold shadow-2xs active:scale-95 transition-transform"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Catat Kas</span>
          </button>
        </div>

        {/* 4-Column Metric Strip Card */}
        <div className="rounded-2xl bg-white border border-[#E6E1D6] p-3.5 shadow-[0_2px_10px_-4px_rgba(17,45,87,0.08)]">
          <div className="grid grid-cols-4 divide-x divide-slate-100">
            <button
              type="button"
              onClick={() => onNavigateSection('kas_tagihan')}
              className="flex flex-col items-center text-center px-1 gap-1.5 active:opacity-70"
            >
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <Banknote className="w-4 h-4" />
              </div>
              <div className="text-[10px] font-medium text-slate-500 leading-none">
                Masuk
              </div>
              <div className="text-[11px] font-bold text-[#112D57] tabular-nums leading-none whitespace-nowrap">
                {hideBalance ? '•••' : formatCompactRupiah(financeSummary.monthIn)}
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateSection('kas_tagihan')}
              className="flex flex-col items-center text-center px-1 gap-1.5 active:opacity-70"
            >
              <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                <Wallet className="w-4 h-4" />
              </div>
              <div className="text-[10px] font-medium text-slate-500 leading-none">
                Keluar
              </div>
              <div className="text-[11px] font-bold text-[#112D57] tabular-nums leading-none whitespace-nowrap">
                {hideBalance ? '•••' : formatCompactRupiah(financeSummary.monthOut)}
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateSection('kas_tagihan')}
              className="flex flex-col items-center text-center px-1 gap-1.5 active:opacity-70"
            >
              <div className="w-9 h-9 rounded-xl bg-[#FDF4E7] text-[#D96B27] flex items-center justify-center">
                <Receipt className="w-4 h-4" />
              </div>
              <div className="text-[10px] font-medium text-slate-500 leading-none">
                Piutang
              </div>
              <div className="text-[11px] font-bold text-[#112D57] tabular-nums leading-none whitespace-nowrap">
                {hideBalance ? '•••' : formatCompactRupiah(unpaidBillsTotal)}
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateSection('bukti_transfer')}
              className="flex flex-col items-center text-center px-1 gap-1.5 active:opacity-70"
            >
              <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center">
                <Landmark className="w-4 h-4" />
              </div>
              <div className="text-[10px] font-medium text-slate-500 leading-none">
                Antrean
              </div>
              <div className="text-sm font-bold text-[#112D57] tabular-nums leading-none">
                {totalPendingVerif}
              </div>
            </button>
          </div>
        </div>

        {/* 2x2 Tinted Quick-Status Tiles */}
        <div className="rounded-2xl bg-white border border-[#E6E1D6] p-3 shadow-[0_2px_10px_-4px_rgba(17,45,87,0.08)]">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onNavigateSection('kas_tagihan')}
              className="rounded-xl bg-rose-50/75 border border-rose-100 p-3 flex items-center gap-2.5 text-left active:scale-[0.98] transition-transform"
            >
              <div className="w-8 h-8 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <Receipt className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-rose-800 tabular-nums truncate">
                  {unpaidBillsCount} Tagihan
                </div>
                <div className="text-[10px] text-rose-600/80 truncate">
                  {unpaidBillsCount > 0 ? 'Belum lunas' : 'Lunas semua'}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateSection('bukti_transfer')}
              className="rounded-xl bg-amber-50/85 border border-amber-100 p-3 flex items-center gap-2.5 text-left active:scale-[0.98] transition-transform"
            >
              <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <Landmark className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-amber-900 tabular-nums truncate">
                  {pendingTransferBatches.length + pendingCashBatches.length} Verif
                </div>
                <div className="text-[10px] text-amber-700/85 truncate">
                  {pendingTransferBatches.length > 0 || pendingCashBatches.length > 0
                    ? `${pendingTransferBatches.length} TF · ${pendingCashBatches.length} Tunai`
                    : 'Tidak ada antrean'}
                </div>
              </div>
            </button>

            {isTpa ? (
              <button
                type="button"
                onClick={() => onNavigateSection('bukti_transfer')}
                className="rounded-xl bg-sky-50/85 border border-sky-100 p-3 flex items-center gap-2.5 text-left active:scale-[0.98] transition-transform"
              >
                <div className="w-8 h-8 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                  <FileImage className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#112D57] tabular-nums truncate">
                    {transferProofCount} Bukti
                  </div>
                  <div className="text-[10px] text-sky-700/80 truncate">
                    Arsip transfer
                  </div>
                </div>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigateSection('tabungan')}
                className="rounded-xl bg-sky-50/85 border border-sky-100 p-3 flex items-center gap-2.5 text-left active:scale-[0.98] transition-transform"
              >
                <div className="w-8 h-8 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                  <Coins className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#112D57] tabular-nums truncate">
                    {pendingSavings.length} Tabungan
                  </div>
                  <div className="text-[10px] text-sky-700/80 truncate">
                    {pendingSavings.length > 0 ? 'Perlu validasi' : 'Semua valid'}
                  </div>
                </div>
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigateSection('kuitansi')}
              className="rounded-xl bg-[#FDF4E7] border border-[#F5DEC0] p-3 flex items-center gap-2.5 text-left active:scale-[0.98] transition-transform"
            >
              <div className="w-8 h-8 rounded-lg bg-[#FCE7CC] text-[#D96B27] flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#8F3F0E] tabular-nums truncate">
                  {receipts.length} Kuitansi
                </div>
                <div className="text-[10px] text-[#B45309]/85 truncate">
                  Arsip digital
                </div>
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Section: Layanan utama (4x2 m-banking Icon Grid) */}
      <div className="px-4 mt-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="text-base font-bold text-[#112D57]">Layanan utama</h2>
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
          {serviceItems.map((item) => {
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
                    className={`w-[52px] h-[52px] rounded-2xl ${item.bg} flex items-center justify-center shadow-2xs`}
                  >
                    <Icon className="w-[22px] h-[22px]" />
                  </div>
                  {item.badge && item.badge > 0 ? (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D96B27] text-white text-[10px] font-bold flex items-center justify-center tabular-nums shadow-xs">
                      {item.badge}
                    </span>
                  ) : null}
                </div>
                <span className="text-[11px] font-medium text-slate-700 leading-tight text-center truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Section: Pengumuman (Baca Saja) */}
      <div className="px-4 mt-6">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-base font-bold text-[#112D57] truncate">
              Pengumuman
            </h2>
            {unreadAnnouncementCount > 0 && (
              <span className="text-xs font-bold text-[#D96B27] tabular-nums shrink-0">
                {unreadAnnouncementCount} baru
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => onNavigateSection('pengumuman')}
            className={`text-xs font-semibold inline-flex items-center gap-0.5 shrink-0 active:opacity-70 ${
              isTpa ? 'text-[#0F766E]' : 'text-sky-700'
            }`}
          >
            <span>Lihat semua</span>
            <ChevronRight className="w-3.5 h-3.5" />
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
            {announcements.slice(0, 2).map((ann) => {
              const isUnread = !readAnnouncementIds.includes(ann.id);
              return (
                <button
                  key={ann.id}
                  type="button"
                  onClick={() => onNavigateSection('pengumuman')}
                  className={`w-full rounded-2xl bg-white border p-3 flex items-start gap-3 text-left shadow-2xs active:scale-[0.99] transition-transform ${
                    isUnread ? 'border-[#E8C99B]' : 'border-[#E6E1D6]'
                  }`}
                >
                  <div className="w-10 h-10 rounded-xl bg-[#FDF4E7] border border-[#F5DEC0] text-[#D96B27] flex items-center justify-center shrink-0 mt-0.5">
                    <Megaphone className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-[#112D57] leading-snug line-clamp-1">
                      {ann.title}
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5 line-clamp-2 leading-relaxed">
                      {ann.content}
                    </p>
                    <div className="text-[10px] text-slate-400 mt-1 truncate">
                      {ann.author} · {formatDateID(ann.date)}
                      {isUnread ? ' · Belum dibaca' : ''}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-300 shrink-0 mt-1" />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Section: Antrean verifikasi (compact peek) */}
      <div className="px-4 mt-6">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <h2 className="text-base font-bold text-[#112D57]">
            Antrean verifikasi
          </h2>
          <button
            type="button"
            onClick={() => onNavigateSection('bukti_transfer')}
            className="text-xs font-semibold text-sky-700 inline-flex items-center gap-0.5 active:opacity-70"
          >
            <span>Lihat semua</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {pendingPeekItems.length === 0 ? (
          <button
            type="button"
            onClick={() => onNavigateSection('bukti_transfer')}
            className="w-full rounded-2xl bg-white border border-dashed border-[#DFD8C8] p-4 text-center text-xs text-slate-500"
          >
            Tidak ada transfer, pembayaran tunai, atau tabungan yang menunggu verifikasi.
          </button>
        ) : (
          <div className="space-y-2">
            {pendingPeekItems.map((entry) => {
              if (entry.kind === 'transfer') {
                const stu = studentById.get(entry.batch.studentId);
                return (
                  <div
                    key={`tf-${entry.batch.batchKey}`}
                    className="rounded-2xl bg-white border border-amber-200 p-3 flex items-center gap-3 shadow-2xs"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        entry.batch.proofImage
                          ? onPreviewTransferProof(entry.batch)
                          : onNavigateSection('bukti_transfer')
                      }
                      className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0 overflow-hidden"
                    >
                      {entry.batch.proofImage ? (
                        <img
                          src={entry.batch.proofImage}
                          alt={`Bukti ${stu?.name ?? 'santri'}`}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Landmark className="w-5 h-5" />
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-[#112D57] truncate">
                        {stu?.name ?? 'Santri'}
                      </div>
                      <div className="text-[11px] text-amber-800 truncate">
                        Transfer · {formatRupiah(entry.batch.totalAmount)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onVerifyTransferBatch(entry.batch.billIds)}
                      className="min-h-[32px] px-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-semibold shrink-0"
                    >
                      Lunas
                    </button>
                  </div>
                );
              }
              if (entry.kind === 'cash') {
                const stu = studentById.get(entry.batch.studentId);
                return (
                  <div
                    key={`cash-${entry.batch.batchKey}`}
                    className="rounded-2xl bg-white border border-teal-200 p-3 flex items-center gap-3 shadow-2xs"
                  >
                    <div className="w-11 h-11 rounded-xl bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center shrink-0">
                      <Banknote className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-[#112D57] truncate">
                        {stu?.name ?? 'Santri'}
                      </div>
                      <div className="text-[11px] text-teal-700 truncate">
                        Tunai · {formatRupiah(entry.batch.totalAmount)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onAcceptCashBatch(entry.batch.billIds)}
                      className="min-h-[32px] px-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-semibold shrink-0"
                    >
                      Terima
                    </button>
                  </div>
                );
              }
              const stu = studentById.get(entry.tx.studentId);
              return (
                <div
                  key={`sav-${entry.tx.id}`}
                  className="rounded-2xl bg-white border border-sky-200 p-3 flex items-center gap-3 shadow-2xs"
                >
                  <div className="w-11 h-11 rounded-xl bg-sky-50 border border-sky-200 text-sky-700 flex items-center justify-center shrink-0">
                    <Coins className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-[#112D57] truncate">
                      {stu?.name ?? 'Santri'}
                    </div>
                    <div className="text-[11px] text-sky-700 truncate">
                      {entry.tx.savingsType} · {formatRupiah(entry.tx.amount)} ·{' '}
                      {formatDateID(entry.tx.date)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onValidateSavings(entry.tx.id)}
                    className="min-h-[32px] px-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-semibold shrink-0"
                  >
                    Validasi
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick Action Buttons */}
      <div className="px-4 mt-4 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onOpenNewBill}
          className="min-h-[42px] rounded-xl bg-[#D96B27] hover:bg-[#BF5819] text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm shadow-[#D96B27]/20 active:scale-[0.98] transition-transform"
        >
          <Receipt className="w-4 h-4 shrink-0" />
          <span>Buat Tagihan</span>
        </button>
        <button
          type="button"
          onClick={onOpenWhatsApp}
          className="min-h-[42px] rounded-xl bg-white border border-[#E6E1D6] text-[#0F766E] text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
        >
          <MessageCircle className="w-4 h-4 shrink-0" />
          <span>WA Wali</span>
        </button>
      </div>
    </div>
  );
};

export interface MobileBendaharaMoreSheetProps {
  open: boolean;
  onClose: () => void;
  roleTitle: string;
  displayName: string;
  unitFilter: UnitFilterMode;
  canSwitchRole: boolean;
  roles: { id: YayasanRole; title: string }[];
  activeRole: YayasanRole;
  onSwitchRole: (role: YayasanRole) => void;
  pendingTransferCount: number;
  pendingSavingsCount: number;
  unreadAnnouncementCount?: number;
  onOpenSection: (section: MobileBendaharaSectionId) => void;
  onOpenTab: (tab: 'kalender' | 'notulen' | 'excel') => void;
  onOpenNewBill: () => void;
  onOpenNewCash: () => void;
  onOpenQrScanner: () => void;
  onOpenWhatsApp: () => void;
  onOpenLogout: () => void;
}

export const MobileBendaharaMoreSheet: React.FC<MobileBendaharaMoreSheetProps> = ({
  open,
  onClose,
  roleTitle,
  displayName,
  unitFilter,
  canSwitchRole,
  roles,
  activeRole,
  onSwitchRole,
  pendingTransferCount,
  pendingSavingsCount,
  unreadAnnouncementCount = 0,
  onOpenSection,
  onOpenTab,
  onOpenNewBill,
  onOpenNewCash,
  onOpenQrScanner,
  onOpenWhatsApp,
  onOpenLogout,
}) => {
  if (!open) return null;

  const isTpa = unitFilter === 'TPA';
  const isRa = unitFilter === 'RA';

  const menuItems: {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    action: () => void;
  }[] = [
    { label: 'Ringkasan', icon: LayoutDashboard, action: () => onOpenSection('ringkasan') },
    ...(!isTpa
      ? [{ label: 'SPP (RA)', icon: Receipt, action: () => onOpenSection('spp') }]
      : []),
    ...(!isRa
      ? [
          {
            label: 'Syahriah TPA',
            icon: BookOpen,
            action: () => onOpenSection('syahriah_tpa'),
          },
        ]
      : []),
    { label: 'Uang Kegiatan', icon: Calendar, action: () => onOpenSection('kegiatan') },
    ...(!isTpa
      ? [
          {
            label: 'Tabungan RA',
            icon: Coins,
            badge: pendingSavingsCount,
            action: () => onOpenSection('tabungan'),
          },
          { label: 'Uang Ekskul', icon: Sparkles, action: () => onOpenSection('ekskul') },
        ]
      : []),
    {
      label: 'Bukti Transfer',
      icon: FileImage,
      badge: pendingTransferCount,
      action: () => onOpenSection('bukti_transfer'),
    },
    { label: 'Kuitansi Digital', icon: FileText, action: () => onOpenSection('kuitansi') },
    { label: 'Buku Kas & Tagihan', icon: Wallet, action: () => onOpenSection('kas_tagihan') },
    { label: 'ZISWAF Wali Murid', icon: HeartHandshake, action: () => onOpenSection('ziswaf') },
    {
      label: 'Pengumuman',
      icon: Megaphone,
      badge: unreadAnnouncementCount,
      action: () => onOpenSection('pengumuman'),
    },
    { label: 'Kalender Akademik', icon: CalendarDays, action: () => onOpenTab('kalender') },
    { label: 'Notulen Rapat', icon: FileText, action: () => onOpenTab('notulen') },
    { label: 'Laporan & Excel', icon: FileSpreadsheet, action: () => onOpenTab('excel') },
    { label: 'Kirim WA Wali', icon: MessageCircle, action: onOpenWhatsApp },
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
              className={`rounded-xl text-white p-2.5 flex flex-col items-center gap-1 text-[11px] font-semibold ${
                isTpa ? 'bg-[#115E59]' : 'bg-[#112D57]'
              }`}
            >
              <QrCode className="w-4 h-4 text-[#F5E7B8]" />
              <span>Scan QR</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenNewBill();
              }}
              className="rounded-xl bg-[#D96B27] text-white p-2.5 flex flex-col items-center gap-1 text-[11px] font-semibold"
            >
              <Receipt className="w-4 h-4" />
              <span>+ Tagihan</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenNewCash();
              }}
              className="rounded-xl bg-[#EEF3FA] text-[#112D57] p-2.5 flex flex-col items-center gap-1 text-[11px] font-semibold"
            >
              <Plus className="w-4 h-4 text-sky-700" />
              <span>+ Kas</span>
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

          {/* Complete Bendahara Navigation Grid */}
          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
              Semua Menu Keuangan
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
                    className="rounded-xl border border-[#EFECE3] bg-[#F9F7F2]/60 hover:bg-sky-50 px-2.5 py-2.5 flex items-center justify-between gap-1.5 text-left transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Icon className="w-4 h-4 text-[#112D57] shrink-0" />
                      <span className="text-xs font-medium text-slate-800 leading-snug break-words whitespace-normal">
                        {item.label}
                      </span>
                    </div>
                    {item.badge && item.badge > 0 ? (
                      <span className="px-1.5 py-0.5 rounded-md bg-[#D96B27] text-white text-[10px] font-bold tabular-nums shrink-0">
                        {item.badge}
                      </span>
                    ) : null}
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
