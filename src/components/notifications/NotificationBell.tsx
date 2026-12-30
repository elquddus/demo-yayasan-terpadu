import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bell,
  BookOpen,
  CalendarCheck,
  CheckCheck,
  CreditCard,
  Megaphone,
  Coins,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { NotificationCategory, SchoolNotification } from '../../types/school';
import { formatDateTimeDMY } from '../../utils/formatters';
import { PushNotificationBanner } from './PushNotificationBanner';

const CATEGORY_META: Record<
  NotificationCategory,
  {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badgeClass: string;
  }
> = {
  absensi: {
    label: 'Absensi',
    icon: CalendarCheck,
    badgeClass: 'bg-teal-50 text-teal-700 border-teal-200',
  },
  keuangan: {
    label: 'Keuangan',
    icon: CreditCard,
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  tabungan: {
    label: 'Tabungan',
    icon: Coins,
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  hafalan: {
    label: 'Hafalan & Jurnal',
    icon: BookOpen,
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  pengumuman: {
    label: 'Pengumuman',
    icon: Megaphone,
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  izin: {
    label: 'Kabar Izin / Sakit',
    icon: Bell,
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  datamaster: {
    label: 'Data & Akun',
    icon: ShieldCheck,
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  sistem: {
    label: 'Sistem',
    icon: Bell,
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
};

function formatNotifTimestamp(ms: number): string {
  try {
    const formatted = formatDateTimeDMY(ms);
    return formatted && formatted !== '-' ? formatted : 'Baru saja';
  } catch {
    return 'Baru saja';
  }
}

interface BellItem {
  id: string;
  createdAtMs: number;
  unread: boolean;
  data: SchoolNotification;
}

interface NotificationBellProps {
  variant?: 'default' | 'onDark' | 'circle';
}

export const NotificationBell: React.FC<NotificationBellProps> = ({
  variant = 'default',
}) => {
  const isOnDark = variant === 'onDark';
  const isCircle = variant === 'circle';
  const {
    currentSession,
    myNotifications,
    unreadNotificationsCount,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    deleteNotification,
    deleteAllNotifications,
  } = useSchool();

  const [open, setOpen] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setIsMobileViewport(window.innerWidth < 640);
    const onResize = () => setIsMobileViewport(window.innerWidth < 640);
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (containerRef.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('resize', onResize);
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      window.removeEventListener('resize', onResize);
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  useEffect(() => {
    if (!open) setConfirmClearAll(false);
  }, [open]);

  const readerKey = currentSession?.accountId || '';

  const totalUnreadCount = unreadNotificationsCount;

  const items = useMemo<BellItem[]>(() => {
    const list: BellItem[] = myNotifications.map((n) => ({
      id: n.id,
      createdAtMs: n.createdAtMs,
      unread: !n.readBy.includes(readerKey),
      data: n,
    }));
    list.sort((a, b) => b.createdAtMs - a.createdAtMs);
    return list.slice(0, 60);
  }, [myNotifications, readerKey]);

  if (!currentSession) return null;

  const handleMarkAllRead = () => {
    markAllNotificationsAsRead();
  };

  const handleClearAll = () => {
    deleteAllNotifications();
    setConfirmClearAll(false);
  };

  const triggerButton = (
    <button
      type="button"
      onClick={() => {
        setIsMobileViewport(window.innerWidth < 640);
        setOpen((v) => !v);
      }}
      aria-label={`Notifikasi (${totalUnreadCount} belum dibaca)`}
      aria-expanded={open}
      className={`relative flex items-center justify-center transition-colors ${
        isCircle
          ? 'w-10 h-10 rounded-full bg-white text-[#112D57] shadow-sm hover:bg-sky-50'
          : isOnDark
            ? 'min-w-[36px] min-h-[36px] sm:min-w-[38px] sm:min-h-[38px] px-2 rounded-xl border border-white/25 bg-white/10 hover:bg-white/20 hover:border-[#F5E7B8]/70 text-white'
            : 'min-w-[36px] min-h-[36px] sm:min-w-[38px] sm:min-h-[38px] px-2 rounded-xl border border-slate-200 bg-white hover:bg-sky-50 hover:border-sky-300 text-slate-700'
      }`}
    >
      <Bell
        className={`w-[18px] h-[18px] ${
          isOnDark
            ? totalUnreadCount > 0
              ? 'text-[#F5E7B8]'
              : 'text-white/90'
            : totalUnreadCount > 0
              ? 'text-sky-600'
              : isCircle
                ? 'text-[#112D57]'
                : 'text-slate-600'
        }`}
      />
      {totalUnreadCount > 0 && (
        <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold tabular-nums flex items-center justify-center shadow-sm ring-2 ring-white">
          {totalUnreadCount > 99 ? '99+' : totalUnreadCount}
        </span>
      )}
    </button>
  );

  const dialogContent = (
    <div
      ref={panelRef}
      role="dialog"
      aria-label="Pusat Notifikasi Real-Time"
      className={
        isMobileViewport
          ? 'fixed top-[68px] left-3 right-3 max-h-[75vh] rounded-2xl bg-white border border-[#E6E1D6] shadow-2xl z-[95] flex flex-col overflow-hidden'
          : 'absolute right-0 top-full mt-2 w-96 max-h-[75vh] rounded-2xl bg-white border border-[#E6E1D6] shadow-2xl z-50 flex flex-col overflow-hidden'
      }
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#E6E1D6] bg-[#F9F7F2] space-y-2 shrink-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-[#0B5E58]">Notifikasi</h3>
              {totalUnreadCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-md bg-[#D96B27] text-white text-[10px] font-bold tabular-nums">
                  {totalUnreadCount} baru
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#5A655E] truncate">
              Pembaruan real-time lintas peran Cendekia Nusantara
            </p>
          </div>

          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Tutup panel notifikasi"
            className="w-7 h-7 rounded-lg hover:bg-black/5 text-[#5A655E] flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {myNotifications.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-[#E6E1D6]/80">
            <div>
              {totalUnreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="min-h-[28px] px-2.5 py-1 rounded-lg bg-white border border-[#E6E1D6] hover:bg-[#EAF7F6] text-[#0B5E58] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Tandai Semua Dibaca</span>
                </button>
              )}
            </div>

            {confirmClearAll ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="min-h-[28px] px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Ya, Hapus Semua</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(false)}
                  className="min-h-[28px] px-2 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 text-[11px] font-medium transition-colors"
                >
                  Batal
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="min-h-[28px] px-2.5 py-1 rounded-lg bg-white border border-rose-200 hover:bg-rose-50 text-rose-600 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Hapus Semua</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Notification List */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
        {items.length === 0 ? (
          <div className="py-10 px-5 text-center space-y-2">
            <div className="w-10 h-10 rounded-xl bg-[#F9F7F2] text-[#5A655E] flex items-center justify-center mx-auto">
              <Bell className="w-5 h-5" />
            </div>
            <div className="text-xs font-semibold text-[#0B5E58]">
              Belum Ada Notifikasi Masuk
            </div>
            <p className="text-[11px] text-[#5A655E] leading-relaxed">
              Aktivitas absensi, hafalan, pembayaran, tabungan, dan pengumuman terbaru akan muncul di sini.
            </p>
          </div>
        ) : (
          items.map((item) => {
            const n = item.data;
            const meta = CATEGORY_META[n.category] || CATEGORY_META.datamaster;
            const CatIcon = meta.icon;
            return (
              <div
                key={n.id}
                className={`flex items-start gap-2 px-4 py-3 transition-colors ${
                  item.unread
                    ? 'bg-sky-50/90 hover:bg-sky-100/70'
                    : 'bg-white hover:bg-slate-50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (item.unread) markNotificationAsRead(n.id);
                  }}
                  className="flex-1 min-w-0 text-left flex items-start gap-3"
                >
                  <div
                    className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${meta.badgeClass}`}
                  >
                    <CatIcon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`text-xs leading-snug ${
                          item.unread
                            ? 'font-bold text-slate-900'
                            : 'font-semibold text-slate-700'
                        }`}
                      >
                        {n.title}
                      </span>
                      {item.unread && (
                        <span
                          className="w-2 h-2 rounded-full bg-sky-500 shrink-0 mt-1"
                          title="Belum dibaca"
                        />
                      )}
                    </div>
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      {n.body}
                    </p>
                    <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
                      <span className="truncate">{n.actorName}</span>
                      <span className="tabular-nums shrink-0">
                        {formatNotifTimestamp(n.createdAtMs)}
                      </span>
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteNotification(n.id);
                  }}
                  aria-label={`Hapus notifikasi: ${n.title}`}
                  title="Hapus notifikasi"
                  className="w-7 h-7 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center shrink-0 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Pengaturan Notifikasi Layar */}
      <div className="px-3 py-2.5 border-t border-[#E6E1D6] bg-[#F9F7F2]/70 space-y-1.5 shrink-0">
        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 px-0.5">
          Pengaturan Notifikasi
        </div>
        <PushNotificationBanner menuItem />
      </div>
    </div>
  );

  return (
    <div ref={containerRef} className="relative">
      {triggerButton}
      {open &&
        (isMobileViewport && typeof document !== 'undefined'
          ? createPortal(
              <>
                <div
                  className="fixed inset-0 z-[90] bg-slate-900/40 backdrop-blur-[2px]"
                  onClick={() => setOpen(false)}
                  aria-hidden="true"
                />
                {dialogContent}
              </>,
              document.body
            )
          : dialogContent)}
    </div>
  );
};
