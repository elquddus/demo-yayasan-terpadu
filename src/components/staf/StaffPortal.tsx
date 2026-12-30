import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  KeyRound,
  LogOut,
  MapPin,
  Megaphone,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { SCHOOL_INFO } from '../../data/initialData';
import { mergeWithNationalHolidays } from '../../data/nationalHolidays';
import type { SchoolUnit } from '../../types/school';
import { isHolidayCalendarEvent } from '../../utils/academicCalendar';
import {
  formatDateDMY,
  formatDateID,
  formatHijriDateID,
  getLocalTodayISO,
} from '../../utils/formatters';
import { resolveRecordUnit } from '../../utils/unitConfig';
import { ChangePinModal } from '../auth/ChangePinModal';
import { LogoutConfirmModal } from '../auth/LogoutConfirmModal';
import { SocialMediaFollowBar } from '../common/SocialMediaFollowBar';
import { NotulenRapatPanel } from '../common/NotulenRapatPanel';
import { TeacherAttendancePanel } from '../guru/TeacherAttendancePanel';
import { SchoolEmblem } from '../PWAModal';

interface StaffPortalProps {
  onOpenPWAModal?: () => void;
}

export const StaffPortal: React.FC<StaffPortalProps> = () => {
  const {
    currentSession,
    teachers,
    announcements,
    academicCalendar,
    logout,
  } = useSchool();

  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [showChangePinModal, setShowChangePinModal] = useState(false);
  const promptedMustChangePinRef = useRef(false);
  const [calendarScope, setCalendarScope] = useState<'upcoming' | 'month'>('upcoming');

  useEffect(() => {
    if (currentSession?.mustChangePin && !promptedMustChangePinRef.current) {
      promptedMustChangePinRef.current = true;
      setShowChangePinModal(true);
    }
  }, [currentSession?.mustChangePin]);

  const todayIso = useMemo(() => getLocalTodayISO(), []);
  const currentMonthKey = todayIso.slice(0, 7);

  const staffRecord = useMemo(() => {
    if (currentSession?.teacherId) {
      const byId = teachers.find((t) => t.id === currentSession.teacherId);
      if (byId) return byId;
    }
    if (currentSession?.fullName) {
      const byName = teachers.find(
        (t) =>
          t.name.trim().toLowerCase() ===
          currentSession.fullName.trim().toLowerCase()
      );
      if (byName) return byName;
    }
    return undefined;
  }, [teachers, currentSession?.teacherId, currentSession?.fullName]);

  const staffName =
    staffRecord?.name || currentSession?.fullName || 'Staf & Karyawan';
  const staffCode = staffRecord?.nip || undefined;
  const staffTask = staffRecord?.role || 'Staf & Karyawan Operasional';
  const staffUnit: SchoolUnit = staffRecord ? resolveRecordUnit(staffRecord) : 'RA';

  // Section 2 data: Official internal / general announcements (never Wali-only)
  const staffAnnouncements = useMemo(() => {
    return announcements
      .filter((a) => !a.archived && a.target !== 'Wali Murid')
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [announcements]);

  // Section 3 data: Academic Calendar + National Holidays for Yayasan/RA/TPA
  const calendarEvents = useMemo(() => {
    const merged = mergeWithNationalHolidays(academicCalendar);
    const filtered =
      calendarScope === 'month'
        ? merged.filter(
            (ev) =>
              ev.startDate.startsWith(`${currentMonthKey}-`) ||
              ev.endDate.startsWith(`${currentMonthKey}-`)
          )
        : merged.filter((ev) => ev.endDate >= todayIso).slice(0, 12);

    return filtered.sort((a, b) => a.startDate.localeCompare(b.startDate));
  }, [academicCalendar, calendarScope, currentMonthKey, todayIso]);

  return (
    <div className="min-h-screen bg-[#FDFBF7] text-[#0F2A4A] mj-theme-scope flex flex-col">
      <header className="sticky top-0 z-30 bg-[#0F2A4A] bg-islamic-pattern-dark border-b-2 border-[#0EA5E9]/60 text-white shadow-sm">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <SchoolEmblem className="w-9 h-9 ring-2 ring-[#0EA5E9]/50 rounded-xl bg-white" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-serif-brand text-sm sm:text-base font-bold text-white truncate">
                  Portal Staf &amp; Karyawan
                </span>
                <span className="px-2 py-0.5 rounded-md bg-[#0EA5E9] text-white text-[10px] font-bold uppercase tracking-wider shrink-0 whitespace-nowrap">
                  MODE DEMO
                </span>
              </div>
              <div className="text-[11px] text-[#BAE6FD] truncate">
                {SCHOOL_INFO.name}
                {staffCode ? ` · ${staffCode}` : ''}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowChangePinModal(true)}
              className="min-h-[40px] px-3 py-2 rounded-xl border border-white/20 bg-white/10 hover:bg-white/20 text-[#E0F2FE] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Ubah PIN</span>
            </button>
            <button
              type="button"
              onClick={() => setShowLogoutConfirm(true)}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#0EA5E9] hover:bg-[#0284C7] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content — Strictly 4 Focused Sections */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
        {/* 1. KARTU PRESENSI MASUK HARIAN (CHECK-IN ONLY DENGAN GPS + RIWAYAT BULANAN) */}
        <TeacherAttendancePanel
          unit={staffUnit}
          teacherName={staffName}
          roleLabel={staffTask}
          employeeCode={staffCode}
          heading="Presensi Masuk Harian"
          checkInButtonLabel="Absen Masuk Hari Ini"
          unitDisplayLabel="Yayasan Cendekia Nusantara (RA & TPA)"
          showCoordinates
        />

        {/* 2. KARTU PENGUMUMAN RESMI YAYASAN */}
        <section className="rounded-2xl bg-white border border-[#E6E1D6] overflow-hidden shadow-xs">
          <div className="p-5 sm:p-6 border-b border-[#EFECE3] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#F4EFE0] border border-[#DFD2AE] text-[#0B5E58] flex items-center justify-center shrink-0">
                <Megaphone className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="font-serif-brand text-base sm:text-lg font-bold text-[#1A2E23]">
                  Pengumuman Resmi
                </h2>
                <p className="text-xs text-[#5A655E] mt-0.5">
                  Informasi dan arahan terbaru dari Admin &amp; Yayasan Cendekia Nusantara
                </p>
              </div>
            </div>
            <span className="text-xs text-[#5A655E] font-mono-num tabular-nums shrink-0">
              {staffAnnouncements.length} info
            </span>
          </div>

          {staffAnnouncements.length === 0 ? (
            <div className="p-8 text-center space-y-1">
              <div className="text-sm font-semibold text-[#1A2E23]">
                Belum ada pengumuman aktif saat ini
              </div>
              <p className="text-xs text-[#5A655E]">
                Pengumuman resmi dari Yayasan untuk internal pegawai akan tampil otomatis di sini.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#EFECE3]">
              {staffAnnouncements.map((item) => (
                <article key={item.id} className="p-5 sm:px-6 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#5A655E]">
                    <span className="font-mono-num tabular-nums">
                      {formatDateID(item.date)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{item.author}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#0F766E] font-semibold">{item.target}</span>
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-[#1A2E23]">
                    {item.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#5A655E] leading-relaxed whitespace-pre-line">
                    {item.content}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* 3. KARTU KALENDER AKADEMIK YAYASAN / RA / TPA */}
        <section className="rounded-2xl bg-white border border-[#E6E1D6] overflow-hidden shadow-xs">
          <div className="p-5 sm:p-6 border-b border-[#EFECE3] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#EAF7F6] border border-[#B5E0DC] text-[#0F766E] flex items-center justify-center shrink-0">
                <CalendarDays className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="font-serif-brand text-base sm:text-lg font-bold text-[#1A2E23]">
                  Kalender Akademik &amp; Agenda Yayasan
                </h2>
                <p className="text-xs text-[#5A655E] mt-0.5">
                  Jadwal kegiatan sekolah, hari libur nasional, dan agenda penting RA &amp; TPA
                </p>
              </div>
            </div>

            <div className="inline-flex items-center gap-1 p-1 bg-[#F9F7F2] border border-[#E6E1D6] rounded-xl shrink-0 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setCalendarScope('upcoming')}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  calendarScope === 'upcoming'
                    ? 'bg-[#0B5E58] text-white shadow-xs'
                    : 'text-[#5A655E] hover:text-[#1A2E23]'
                }`}
              >
                Agenda Terdekat
              </button>
              <button
                type="button"
                onClick={() => setCalendarScope('month')}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  calendarScope === 'month'
                    ? 'bg-[#0B5E58] text-white shadow-xs'
                    : 'text-[#5A655E] hover:text-[#1A2E23]'
                }`}
              >
                Bulan Ini
              </button>
            </div>
          </div>

          {calendarEvents.length === 0 ? (
            <div className="p-8 text-center space-y-1">
              <div className="text-sm font-semibold text-slate-700">
                Belum ada agenda terjadwal pada periode ini
              </div>
              <p className="text-xs text-slate-500">
                Jadwal kegiatan dan hari libur resmi Yayasan Cendekia Nusantara akan muncul di sini.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {calendarEvents.map((ev) => {
                const isHoliday = isHolidayCalendarEvent(ev);
                const dateRange =
                  ev.startDate === ev.endDate
                    ? formatDateDMY(ev.startDate)
                    : `${formatDateDMY(ev.startDate)} – ${formatDateDMY(ev.endDate)}`;
                const unitText =
                  ev.unit === 'RA'
                    ? 'Unit RA'
                    : ev.unit === 'TPA'
                      ? 'Unit TPA'
                      : 'Yayasan / RA & TPA';

                return (
                  <div
                    key={ev.id}
                    className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-start justify-between gap-2.5"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                        <span
                          className={
                            isHoliday
                              ? 'font-bold text-rose-700'
                              : 'font-semibold text-sky-700'
                          }
                        >
                          {isHoliday ? `Libur · ${ev.category}` : ev.category}
                        </span>
                        <span className="text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-slate-500">{unitText}</span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-900">{ev.title}</h3>
                      {ev.description && (
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {ev.description}
                        </p>
                      )}
                      {ev.location && (
                        <div className="text-[11px] text-slate-500 inline-flex items-center gap-1 pt-0.5">
                          <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>{ev.location}</span>
                        </div>
                      )}
                    </div>

                    <div className="sm:text-right shrink-0 space-y-0.5">
                      <div className="text-xs font-semibold text-slate-800 font-mono-num tabular-nums whitespace-nowrap">
                        {dateRange}
                      </div>
                      <div className="text-[11px] text-teal-700 whitespace-nowrap">
                        {formatHijriDateID(ev.startDate)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 4. NOTULEN RAPAT RESMI (READ-ONLY) */}
        <NotulenRapatPanel viewerRole="staf" viewerUnit="ALL" compact />

        {/* 5. KARTU FOLLOW US ON SOCIAL MEDIA */}
        <SocialMediaFollowBar
          variant="card"
          label="Follow Us On Social Media"
          description="Ikuti dokumentasi kegiatan dan informasi resmi Yayasan, RA & TPA Cendekia Nusantara di Instagram, TikTok, dan YouTube."
        />
      </main>

      <ChangePinModal
        open={showChangePinModal}
        onClose={() => setShowChangePinModal(false)}
        roleLabel="Staf & Karyawan"
        userName={staffName}
        phoneLabel={staffRecord?.phone || currentSession?.username}
        recommendedPrompt={Boolean(currentSession?.mustChangePin)}
      />

      <LogoutConfirmModal
        open={showLogoutConfirm}
        userName={staffName}
        roleLabel="Staf & Karyawan"
        onClose={() => setShowLogoutConfirm(false)}
        onConfirm={() => {
          setShowLogoutConfirm(false);
          void logout();
        }}
      />
    </div>
  );
};
