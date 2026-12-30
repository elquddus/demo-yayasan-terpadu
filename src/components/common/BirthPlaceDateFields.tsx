import React, { useEffect, useRef, useState } from 'react';
import { Calendar } from 'lucide-react';
import {
  formatBirthDateID,
  formatBirthPlaceDate,
  parseBirthPlaceDate,
} from '../../utils/birthPlaceDate';
import { getTodayISO } from '../../utils/formatters';

interface BirthPlaceDateFieldsProps {
  value: string;
  onChange: (combinedValue: string) => void;
  resetKey?: string;
  idPrefix?: string;
}

export const BirthPlaceDateFields: React.FC<BirthPlaceDateFieldsProps> = ({
  value,
  onChange,
  resetKey,
  idPrefix = 'student-birth',
}) => {
  const initialParsed = parseBirthPlaceDate(value);
  const [birthPlace, setBirthPlace] = useState<string>(initialParsed.birthPlace);
  const [birthDateIso, setBirthDateIso] = useState<string>(initialParsed.birthDateIso);
  const dateInputRef = useRef<HTMLInputElement>(null);
  const todayIso = getTodayISO();

  useEffect(() => {
    const parsed = parseBirthPlaceDate(value);
    setBirthPlace(parsed.birthPlace);
    setBirthDateIso(parsed.birthDateIso);
    // Re-sync explicitly when switching student/opening a fresh modal
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);

  useEffect(() => {
    const currentFormatted = formatBirthPlaceDate(birthPlace, birthDateIso);
    if (String(value || '').trim() !== currentFormatted.trim()) {
      const parsed = parseBirthPlaceDate(value);
      setBirthPlace(parsed.birthPlace);
      setBirthDateIso(parsed.birthDateIso);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const handlePlaceChange = (nextPlace: string) => {
    setBirthPlace(nextPlace);
    onChange(formatBirthPlaceDate(nextPlace, birthDateIso));
  };

  const handleDateChange = (nextIso: string) => {
    setBirthDateIso(nextIso);
    onChange(formatBirthPlaceDate(birthPlace, nextIso));
  };

  const openDatePicker = () => {
    const input = dateInputRef.current as
      | (HTMLInputElement & { showPicker?: () => void })
      | null;
    if (!input) return;
    try {
      if (typeof input.showPicker === 'function') {
        input.showPicker();
      } else {
        input.focus();
      }
    } catch {
      input.focus();
    }
  };

  const previewText = formatBirthPlaceDate(birthPlace, birthDateIso);
  const formattedDateOnly = formatBirthDateID(birthDateIso);

  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label
            htmlFor={`${idPrefix}-place`}
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            Tempat Lahir
          </label>
          <input
            id={`${idPrefix}-place`}
            type="text"
            maxLength={60}
            placeholder="Contoh: Jakarta"
            value={birthPlace}
            onChange={(e) => handlePlaceChange(e.target.value)}
            className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
          />
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-date`}
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            Tanggal Lahir (Kalender)
          </label>
          <div className="relative">
            <input
              ref={dateInputRef}
              id={`${idPrefix}-date`}
              type="date"
              min="1990-01-01"
              max={todayIso}
              value={birthDateIso}
              onClick={openDatePicker}
              onKeyDown={(e) => {
                // Keep entry calendar-driven while preserving keyboard navigation & clearing
                if (
                  e.key !== 'Tab' &&
                  e.key !== 'Escape' &&
                  e.key !== 'Enter' &&
                  e.key !== ' ' &&
                  e.key !== 'Backspace' &&
                  e.key !== 'Delete'
                ) {
                  e.preventDefault();
                  openDatePicker();
                } else if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  openDatePicker();
                } else if (e.key === 'Backspace' || e.key === 'Delete') {
                  e.preventDefault();
                  handleDateChange('');
                }
              }}
              onChange={(e) => handleDateChange(e.target.value)}
              className="relative w-full min-h-[40px] pl-3 pr-9 py-1.5 rounded-xl border border-slate-200 text-xs font-mono-num text-slate-900 bg-white cursor-pointer focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500 [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:cursor-pointer"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
            >
              <Calendar className="w-4 h-4" />
            </span>
          </div>
        </div>
      </div>

      {previewText && (
        <p className="text-[11px] text-slate-500">
          Format tersimpan:{' '}
          <span className="font-semibold text-slate-700">{previewText}</span>
          {!formattedDateOnly && birthPlace && (
            <span className="text-amber-600 ml-1">(pilih tanggal lahir di kalender)</span>
          )}
        </p>
      )}
    </div>
  );
};
