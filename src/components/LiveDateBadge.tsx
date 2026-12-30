import React, { useEffect, useState } from 'react';
import { Calendar } from 'lucide-react';
import {
  formatDateID,
  formatHijriDateID,
  getLocalTodayISO,
  getWeekdayNameID,
} from '../utils/formatters';

interface LiveDateBadgeProps {
  compact?: boolean;
  variant?: 'default' | 'onDark' | 'onNavy';
  showHijri?: boolean;
}

export const LiveDateBadge: React.FC<LiveDateBadgeProps> = ({
  compact = false,
  variant = 'default',
  showHijri = true,
}) => {
  const [todayIso, setTodayIso] = useState<string>(() => getLocalTodayISO());

  useEffect(() => {
    const syncDate = () => {
      const next = getLocalTodayISO();
      setTodayIso((prev) => (prev === next ? prev : next));
    };
    const timer = window.setInterval(syncDate, 30000);
    window.addEventListener('focus', syncDate);
    document.addEventListener('visibilitychange', syncDate);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', syncDate);
      document.removeEventListener('visibilitychange', syncDate);
    };
  }, []);

  const dayName = getWeekdayNameID(todayIso);
  const fullDate = formatDateID(todayIso);
  const label = dayName ? `${dayName}, ${fullDate}` : fullDate;
  const hijriLabel = showHijri ? formatHijriDateID(todayIso) : '';
  const isOnDark = variant === 'onDark';
  const isOnNavy = variant === 'onNavy';

  if (compact) {
    if (isOnNavy) {
      return (
        <div
          title={hijriLabel ? `Tanggal hari ini: ${label} · ${hijriLabel}` : `Tanggal hari ini: ${label}`}
          className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-xs tabular-nums leading-snug text-white/90"
        >
          <span className="inline-flex items-center gap-1.5 font-medium text-white whitespace-nowrap">
            <Calendar className="w-3.5 h-3.5 shrink-0 text-[#7DD3FC]" />
            <span>{label}</span>
          </span>
          {showHijri && hijriLabel && (
            <>
              <span className="text-[#7DD3FC]/60 select-none" aria-hidden="true">
                ·
              </span>
              <span className="font-medium text-[#BAE6FD] whitespace-nowrap">
                {hijriLabel}
              </span>
            </>
          )}
        </div>
      );
    }

    if (isOnDark) {
      return (
        <div
          title={hijriLabel ? `Tanggal hari ini: ${label} · ${hijriLabel}` : `Tanggal hari ini: ${label}`}
          className="w-full flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs tabular-nums leading-snug text-white"
        >
          <span className="inline-flex items-center gap-2 font-semibold text-white whitespace-nowrap">
            <Calendar className="w-3.5 h-3.5 shrink-0 text-[#F5E7B8]" />
            <span>{label}</span>
          </span>
          {showHijri && hijriLabel && (
            <span className="text-[11px] sm:text-xs font-medium text-[#F5E7B8] whitespace-nowrap">
              {hijriLabel}
            </span>
          )}
        </div>
      );
    }

    return (
      <div
        title={hijriLabel ? `Tanggal hari ini: ${label} · ${hijriLabel}` : `Tanggal hari ini: ${label}`}
        className="inline-flex items-center gap-1.5 max-w-full text-[11px] sm:text-xs font-semibold tabular-nums leading-tight text-sky-900"
      >
        <Calendar className="w-3.5 h-3.5 shrink-0 text-sky-600" />
        <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
          <span className="whitespace-nowrap">{label}</span>
          {showHijri && hijriLabel && (
            <>
              <span className="text-sky-400 select-none" aria-hidden="true">
                ·
              </span>
              <span className="font-medium text-sky-700 whitespace-nowrap">
                {hijriLabel}
              </span>
            </>
          )}
        </span>
      </div>
    );
  }

  return (
    <div
      title={hijriLabel ? `Tanggal hari ini: ${label} · ${hijriLabel}` : `Tanggal hari ini: ${label}`}
      className={`inline-flex items-center gap-2 min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold tabular-nums whitespace-nowrap ${
        isOnDark
          ? 'bg-white/10 border-white/20 text-white'
          : 'bg-sky-50/80 border-sky-200/80 text-sky-900'
      }`}
    >
      <Calendar className={`w-3.5 h-3.5 shrink-0 ${isOnDark ? 'text-[#F5E7B8]' : 'text-sky-600'}`} />
      <span className="inline-flex items-center gap-1.5">
        <span>{label}</span>
        {showHijri && hijriLabel && (
          <>
            <span
              className={`select-none ${isOnDark ? 'text-white/40' : 'text-sky-300'}`}
              aria-hidden="true"
            >
              ·
            </span>
            <span className={`font-medium ${isOnDark ? 'text-[#F5E7B8]' : 'text-sky-700'}`}>
              {hijriLabel}
            </span>
          </>
        )}
      </span>
    </div>
  );
};
