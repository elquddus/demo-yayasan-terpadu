import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  Lock,
  MapPin,
  Navigation,
  RefreshCw,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import {
  loadDemoGeofence,
  loadDemoTeacherAttendance,
  saveDemoTeacherAttendance,
} from '../../services/demoLocalStore';
import type { SchoolUnit } from '../../types/school';
import {
  DEFAULT_SCHOOL_GEOFENCE,
  type SchoolGeofenceConfig,
  type TeacherAttendanceRecord,
  type TeacherCheckInStatus,
  type TeacherLocationStatus,
} from '../../types/teacherAttendance';
import { formatDateDMY, formatDateID, getWeekdayNameID } from '../../utils/formatters';

interface TeacherAttendancePanelProps {
  unit: SchoolUnit;
  teacherName: string;
  roleLabel: string;
  employeeCode?: string;
  heading?: string;
  checkInButtonLabel?: string;
  unitDisplayLabel?: string;
  showCoordinates?: boolean;
}

interface BrowserGeoFix {
  latitude: number;
  longitude: number;
  accuracyMeters: number | null;
}

function haversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6_371_000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

function getJakartaClockStrings(): {
  dateIso: string;
  monthKey: string;
  timeWib: string;
} {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const pick = (type: string, fallback: string) =>
    parts.find((p) => p.type === type)?.value || fallback;

  const year = pick('year', String(now.getFullYear()));
  const month = pick('month', String(now.getMonth() + 1).padStart(2, '0'));
  const day = pick('day', String(now.getDate()).padStart(2, '0'));
  const rawHour = pick('hour', '00');
  const hour = rawHour === '24' ? '00' : rawHour;
  const minute = pick('minute', '00');
  const second = pick('second', '00');

  return {
    dateIso: `${year}-${month}-${day}`,
    monthKey: `${year}-${month}`,
    timeWib: `${hour}:${minute}:${second}`,
  };
}

function formatMonthLabelID(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  if (!Number.isFinite(y) || !Number.isFinite(m) || m < 1 || m > 12) return monthKey;
  const monthNames = [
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
  ];
  return `${monthNames[m - 1]} ${y}`;
}

export const TeacherAttendancePanel: React.FC<TeacherAttendancePanelProps> = ({
  unit,
  teacherName,
  roleLabel,
  employeeCode,
  heading = 'Presensi Saya',
  checkInButtonLabel = 'Absen Hadir (Check-in)',
  unitDisplayLabel,
  showCoordinates = false,
}) => {
  const { pushToast, currentSession } = useSchool();
  const isTPA = unit === 'TPA';
  const resolvedUnitLabel =
    unitDisplayLabel || (isTPA ? 'Unit TPA Cendekia Nusantara' : 'Unit RA Cendekia Nusantara');

  const [clock, setClock] = useState(() => getJakartaClockStrings());
  const [selectedMonth, setSelectedMonth] = useState<string>(() => clock.monthKey);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [todayIso, setTodayIso] = useState<string>(() => clock.dateIso);
  const [todayRecord, setTodayRecord] = useState<TeacherAttendanceRecord | null>(null);
  const [monthlyRecords, setMonthlyRecords] = useState<TeacherAttendanceRecord[]>([]);
  const [geofence, setGeofence] = useState<SchoolGeofenceConfig>(DEFAULT_SCHOOL_GEOFENCE);

  // Check-in form states
  const [selectedStatus, setSelectedStatus] = useState<TeacherCheckInStatus>('Hadir');
  const [note, setNote] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);

  // Browser GPS Geolocation state (no paid API)
  const [geoFix, setGeoFix] = useState<BrowserGeoFix | null>(null);
  const [geoLoading, setGeoLoading] = useState<boolean>(false);
  const [geoError, setGeoError] = useState<string>('');

  // Live WIB clock tick
  useEffect(() => {
    const interval = window.setInterval(() => {
      setClock(getJakartaClockStrings());
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  const fetchMyAttendance = useCallback(
    async (monthKey: string) => {
      setLoading(true);
      setErrorMsg('');
      try {
        const nowClock = getJakartaClockStrings();
        setTodayIso(nowClock.dateIso);
        const all = loadDemoTeacherAttendance();
        const myId = currentSession?.teacherId || currentSession?.accountId || '';
        const mine = all.filter(
          (r) =>
            (myId && (r.teacherId === myId || r.accountId === myId)) ||
            r.teacherName.toLowerCase() === teacherName.toLowerCase()
        );
        const forMonth = mine.filter((r) => r.date.startsWith(`${monthKey}-`));
        const forToday = mine.find((r) => r.date === nowClock.dateIso) || null;
        setTodayRecord(forToday);
        setMonthlyRecords(forMonth);
        setGeofence(loadDemoGeofence());
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Gagal memuat riwayat presensi guru.'
        );
      } finally {
        setLoading(false);
      }
    },
    [currentSession?.accountId, currentSession?.teacherId, teacherName]
  );

  useEffect(() => {
    void fetchMyAttendance(selectedMonth);
  }, [selectedMonth, fetchMyAttendance]);

  const requestBrowserLocation = useCallback((): Promise<BrowserGeoFix | null> => {
    return new Promise((resolve) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        setGeoError('Browser tidak mendukung GPS / Geolocation.');
        setGeoLoading(false);
        resolve(null);
        return;
      }
      setGeoLoading(true);
      setGeoError('');

      const onSuccess = (pos: GeolocationPosition) => {
        const fix: BrowserGeoFix = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracyMeters: Number.isFinite(pos.coords.accuracy)
            ? Math.round(pos.coords.accuracy)
            : null,
        };
        setGeoFix(fix);
        setGeoError('');
        setGeoLoading(false);
        resolve(fix);
      };

      const onFinalError = (err: GeolocationPositionError) => {
        const rawMsg = (err.message || '').toLowerCase();
        let message = 'Izin lokasi GPS tidak aktif.';
        if (rawMsg.includes('permissions policy')) {
          message = 'Akses GPS dibatasi di jendela pratinjau. Buka di tab baru / PWA untuk izin GPS.';
        } else if (err.code === err.PERMISSION_DENIED) {
          message = 'Akses lokasi ditolak browser. Aktifkan izin lokasi untuk verifikasi area sekolah.';
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          message = 'Sinyal GPS belum tersedia di perangkat ini.';
        } else if (err.code === err.TIMEOUT) {
          message = 'Waktu pencarian lokasi GPS habis. Anda dapat mencoba ulang.';
        }
        setGeoError(message);
        setGeoLoading(false);
        resolve(null);
      };

      navigator.geolocation.getCurrentPosition(
        onSuccess,
        (err) => {
          if (err.code === err.TIMEOUT || err.code === err.POSITION_UNAVAILABLE) {
            navigator.geolocation.getCurrentPosition(onSuccess, onFinalError, {
              enableHighAccuracy: false,
              timeout: 12000,
              maximumAge: 60_000,
            });
            return;
          }
          onFinalError(err);
        },
        {
          enableHighAccuracy: true,
          timeout: 8000,
          maximumAge: 30_000,
        }
      );
    });
  }, []);

  // Automatically probe GPS once when opening check-in card if not yet checked in
  useEffect(() => {
    if (!loading && !todayRecord && !geoFix && !geoError) {
      void requestBrowserLocation();
    }
  }, [loading, todayRecord, geoFix, geoError, requestBrowserLocation]);

  const liveDistanceMeters = useMemo(() => {
    if (!geoFix) return null;
    return haversineDistanceMeters(
      geoFix.latitude,
      geoFix.longitude,
      geofence.latitude,
      geofence.longitude
    );
  }, [geoFix, geofence]);

  const liveLocationStatus: TeacherLocationStatus = useMemo(() => {
    if (liveDistanceMeters === null) return 'Lokasi Tidak Aktif';
    return liveDistanceMeters <= geofence.radiusMeters
      ? 'Di Area Sekolah'
      : 'Luar Area';
  }, [liveDistanceMeters, geofence.radiusMeters]);

  const monthlyStats = useMemo(() => {
    let hadir = 0;
    let izin = 0;
    let sakit = 0;
    for (const r of monthlyRecords) {
      if (r.status === 'Hadir') hadir += 1;
      else if (r.status === 'Izin') izin += 1;
      else if (r.status === 'Sakit') sakit += 1;
    }
    return { hadir, izin, sakit, total: monthlyRecords.length };
  }, [monthlyRecords]);

  const handleSubmitCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (todayRecord || submitting) return;

    const trimmedNote = note.trim();
    if ((selectedStatus === 'Izin' || selectedStatus === 'Sakit') && trimmedNote.length < 3) {
      setErrorMsg(`Mohon isi keterangan singkat untuk pengajuan ${selectedStatus}.`);
      return;
    }

    setErrorMsg('');
    setSubmitting(true);
    try {
      const effectiveGeo = geoFix || (await requestBrowserLocation());
      const nowClock = getJakartaClockStrings();
      const distance = effectiveGeo
        ? haversineDistanceMeters(
            effectiveGeo.latitude,
            effectiveGeo.longitude,
            geofence.latitude,
            geofence.longitude
          )
        : null;
      const locationStatus: TeacherLocationStatus =
        distance === null
          ? 'Lokasi Tidak Aktif'
          : distance <= geofence.radiusMeters
            ? 'Di Area Sekolah'
            : 'Luar Area';

      const saved: TeacherAttendanceRecord = {
        id: `tatt-demo-${Date.now()}`,
        teacherId: currentSession?.teacherId || currentSession?.accountId || 'tch-demo-1',
        accountId: currentSession?.accountId || 'acc-cn-guru-ra',
        teacherName,
        roleLabel,
        employeeCategory: currentSession?.role === 'staf' ? 'staf' : 'guru',
        unit,
        date: nowClock.dateIso,
        checkInTime: nowClock.timeWib.slice(0, 5),
        status: selectedStatus,
        note: trimmedNote,
        locationStatus,
        latitude: effectiveGeo?.latitude ?? null,
        longitude: effectiveGeo?.longitude ?? null,
        accuracyMeters: effectiveGeo?.accuracyMeters ?? null,
        distanceMeters: distance,
        createdAt: new Date().toISOString(),
      };

      const existing = loadDemoTeacherAttendance();
      saveDemoTeacherAttendance([saved, ...existing]);
      setTodayRecord(saved);
      setNote('');

      if (saved.date.startsWith(`${selectedMonth}-`)) {
        setMonthlyRecords((prev) => [
          saved,
          ...prev.filter((item) => item.id !== saved.id && item.date !== saved.date),
        ]);
      }

      pushToast(
        saved.status === 'Hadir'
          ? 'Check-in Hadir Tercatat (Mode Demo)'
          : `Presensi ${saved.status} Tercatat`,
        `Tersimpan lokal pukul ${saved.checkInTime} WIB · ${saved.locationStatus}.`,
        'teal'
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal mengirim presensi harian.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const accentBtnCls =
    'bg-[#D96B27] hover:bg-[#BF5819] focus-visible:ring-[#D96B27]';

  const statusTextColor = (status: TeacherCheckInStatus) => {
    if (status === 'Hadir') return 'text-emerald-700 font-semibold';
    if (status === 'Izin') return 'text-amber-700 font-semibold';
    return 'text-rose-700 font-semibold';
  };

  const locationTextColor = (loc: TeacherLocationStatus) => {
    if (loc === 'Di Area Sekolah') return 'text-emerald-700';
    if (loc === 'Luar Area') return 'text-amber-700';
    return 'text-slate-500';
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            {heading}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {teacherName}
            {employeeCode ? ` (${employeeCode})` : ''} · {roleLabel} · {resolvedUnitLabel}
          </p>
        </div>
        <div className="text-xs text-slate-500 font-mono-num tabular-nums">
          {getWeekdayNameID(todayIso)}, {formatDateID(todayIso)} · {clock.timeWib} WIB
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs sm:text-sm text-rose-800 flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Main Daily Check-in Card (Single Elevation, Clean Structure) */}
      <section className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div className="space-y-1">
            <div className="text-xs font-medium text-slate-500">
              Presensi Harian (Check-in 1x / Hari)
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-slate-900 font-mono-num tabular-nums tracking-tight">
              {clock.timeWib} <span className="text-sm font-semibold text-slate-400">WIB</span>
            </div>
            <div className="text-xs text-slate-500">
              {getWeekdayNameID(todayIso)}, {formatDateID(todayIso)} · Penempatan:{' '}
              <span className="font-semibold text-slate-700">
                {unitDisplayLabel || (isTPA ? 'Unit TPA' : 'Unit RA')}
              </span>
            </div>
          </div>

          {/* Browser GPS Geolocation Status Strip */}
          <div className="flex flex-col sm:items-end gap-1.5">
            <div className="flex items-center gap-2 text-xs">
              <MapPin
                className={`w-4 h-4 shrink-0 ${
                  todayRecord
                    ? locationTextColor(todayRecord.locationStatus)
                    : locationTextColor(liveLocationStatus)
                }`}
              />
              <span className="font-semibold text-slate-800">
                {todayRecord
                  ? todayRecord.locationStatus
                  : geoLoading
                    ? 'Mendeteksi lokasi GPS...'
                    : liveLocationStatus}
              </span>
              {!todayRecord && liveDistanceMeters !== null && (
                <span className="text-slate-400 font-mono-num tabular-nums">
                  · ±{liveDistanceMeters} m dari sekolah
                </span>
              )}
              {todayRecord && typeof todayRecord.distanceMeters === 'number' && (
                <span className="text-slate-400 font-mono-num tabular-nums">
                  · ±{todayRecord.distanceMeters} m
                </span>
              )}
            </div>
            {showCoordinates &&
              ((todayRecord &&
                typeof todayRecord.latitude === 'number' &&
                typeof todayRecord.longitude === 'number') ||
                geoFix) && (
                <div className="text-[11px] text-slate-400 font-mono-num tabular-nums">
                  Koordinat:{' '}
                  {todayRecord &&
                  typeof todayRecord.latitude === 'number' &&
                  typeof todayRecord.longitude === 'number'
                    ? `${todayRecord.latitude.toFixed(5)}, ${todayRecord.longitude.toFixed(5)}`
                    : geoFix
                      ? `${geoFix.latitude.toFixed(5)}, ${geoFix.longitude.toFixed(5)}`
                      : ''}
                </div>
              )}

            {!todayRecord && (
              <div className="flex items-center gap-3 text-[11px] text-slate-500">
                <span className="truncate max-w-[260px]">
                  {geoError || `Radius area sekolah: ${geofence.radiusMeters} m`}
                </span>
                <button
                  type="button"
                  onClick={() => void requestBrowserLocation()}
                  disabled={geoLoading}
                  className="inline-flex items-center gap-1 font-semibold text-sky-700 hover:text-sky-800 underline underline-offset-2 whitespace-nowrap shrink-0"
                >
                  <Navigation className={`w-3 h-3 ${geoLoading ? 'animate-pulse' : ''}`} />
                  <span>{geoLoading ? 'Mencari...' : 'Perbarui GPS'}</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {loading ? (
          <div className="py-8 flex items-center justify-center gap-2.5 text-sm text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin text-sky-600" />
            <span>Memeriksa status presensi hari ini...</span>
          </div>
        ) : todayRecord ? (
          /* LOCKED STATE: Already checked in today */
          <div className="space-y-4">
            <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <div className="text-base font-bold text-emerald-950 flex items-center gap-2">
                    <span>Sudah Absen Hari Ini</span>
                  </div>
                  <div className="text-xs sm:text-sm text-emerald-900 font-mono-num tabular-nums">
                    Jam Masuk: <strong>{todayRecord.checkInTime} WIB</strong> · Status:{' '}
                    <strong>{todayRecord.status}</strong> · Unit:{' '}
                    <strong>{todayRecord.unit === 'TPA' ? 'Unit TPA' : 'Unit RA'}</strong>
                  </div>
                  <div className="text-xs text-emerald-800">
                    Status Lokasi: <strong>{todayRecord.locationStatus}</strong>
                    {typeof todayRecord.distanceMeters === 'number'
                      ? ` (±${todayRecord.distanceMeters} m dari sekolah)`
                      : ''}
                  </div>
                  {todayRecord.note && (
                    <div className="text-xs text-slate-700 pt-1">
                      Keterangan: {todayRecord.note}
                    </div>
                  )}
                </div>
              </div>

              <button
                type="button"
                disabled
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-emerald-200 text-emerald-800 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-not-allowed whitespace-nowrap shrink-0"
              >
                <Lock className="w-4 h-4" />
                <span>Presensi Terkunci (1x/Hari)</span>
              </button>
            </div>
          </div>
        ) : (
          /* ACTIVE CHECK-IN FORM */
          <form onSubmit={handleSubmitCheckIn} className="space-y-5">
            {/* Segmented Mode Control: Hadir / Izin / Sakit */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-700">
                Pilih Status Kehadiran Hari Ini
              </div>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl max-w-md">
                {(['Hadir', 'Izin', 'Sakit'] as const).map((st) => {
                  const active = selectedStatus === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        setSelectedStatus(st);
                        setErrorMsg('');
                      }}
                      className={`min-h-[44px] px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {st}
                    </button>
                  );
                })}
              </div>
            </div>

            {(selectedStatus === 'Izin' || selectedStatus === 'Sakit') && (
              <div className="space-y-1.5 max-w-xl">
                <label
                  htmlFor="teacher-attendance-note"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Keterangan Singkat ({selectedStatus}) <span className="text-rose-600">*</span>
                </label>
                <textarea
                  id="teacher-attendance-note"
                  rows={2}
                  maxLength={240}
                  required
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={
                    selectedStatus === 'Sakit'
                      ? 'Contoh: Demam / istirahat sesuai anjuran dokter'
                      : 'Contoh: Keperluan keluarga mendesak / dinas luar'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <div className="text-[11px] text-slate-400 font-mono-num tabular-nums">
                  {note.length}/240 karakter
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
              <button
                type="submit"
                disabled={submitting}
                className={`min-h-[48px] px-6 py-3 rounded-xl text-white text-sm font-bold inline-flex items-center justify-center gap-2.5 shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-60 whitespace-nowrap ${
                  selectedStatus === 'Hadir'
                    ? accentBtnCls
                    : selectedStatus === 'Izin'
                      ? 'bg-amber-600 hover:bg-amber-700 focus-visible:ring-amber-500'
                      : 'bg-rose-600 hover:bg-rose-700 focus-visible:ring-rose-500'
                }`}
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Mencatat Presensi...</span>
                  </>
                ) : selectedStatus === 'Hadir' ? (
                  <>
                    <Clock className="w-4 h-4" />
                    <span>{checkInButtonLabel}</span>
                  </>
                ) : (
                  <>
                    <FileText className="w-4 h-4" />
                    <span>Kirim Keterangan {selectedStatus}</span>
                  </>
                )}
              </button>

              <p className="text-xs text-slate-500 leading-relaxed">
                Otomatis mencatat tanggal, jam kedatangan (WIB), unit mengajar, serta status lokasi GPS ke Supabase.
              </p>
            </div>
          </form>
        )}
      </section>

      {/* Monthly Attendance History Section */}
      <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              Riwayat Kehadiran — {formatMonthLabelID(selectedMonth)}
            </h2>
            <div className="text-xs text-slate-500 mt-1 font-mono-num tabular-nums flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-emerald-700 font-semibold">Hadir: {monthlyStats.hadir}</span>
              <span aria-hidden="true">·</span>
              <span className="text-amber-700 font-semibold">Izin: {monthlyStats.izin}</span>
              <span aria-hidden="true">·</span>
              <span className="text-rose-700 font-semibold">Sakit: {monthlyStats.sakit}</span>
              <span aria-hidden="true">·</span>
              <span>Total Tercatat: {monthlyStats.total} hari</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label className="sr-only" htmlFor="guru-attendance-month">
              Pilih Bulan Riwayat
            </label>
            <div className="relative">
              <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="guru-attendance-month"
                type="month"
                value={selectedMonth}
                onChange={(e) => {
                  if (e.target.value) setSelectedMonth(e.target.value);
                }}
                className="min-h-[40px] pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <button
              type="button"
              onClick={() => void fetchMyAttendance(selectedMonth)}
              disabled={loading}
              title="Muat ulang riwayat presensi"
              className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 inline-flex items-center justify-center transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Memuat daftar riwayat kehadiran...
          </div>
        ) : monthlyRecords.length === 0 ? (
          <div className="p-8 text-center space-y-1">
            <div className="text-sm font-semibold text-slate-700">
              Belum ada catatan presensi pada {formatMonthLabelID(selectedMonth)}
            </div>
            <p className="text-xs text-slate-500">
              Setiap presensi Check-in, Izin, atau Sakit yang Anda kirim akan muncul otomatis di sini.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-5">Tanggal</th>
                  <th className="py-3 px-4">Jam Masuk</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Unit</th>
                  <th className="py-3 px-4">Lokasi GPS</th>
                  <th className="py-3 px-5">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {monthlyRecords.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-5 whitespace-nowrap font-medium text-slate-900">
                      <div>{getWeekdayNameID(rec.date)}, {formatDateDMY(rec.date)}</div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap font-mono-num tabular-nums text-slate-700">
                      {rec.checkInTime} WIB
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className={statusTextColor(rec.status)}>{rec.status}</span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap text-slate-600">
                      {rec.unit === 'TPA' ? 'Unit TPA' : 'Unit RA'}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className={`font-medium ${locationTextColor(rec.locationStatus)}`}>
                        {rec.locationStatus}
                      </span>
                      {typeof rec.distanceMeters === 'number' && (
                        <span className="text-[11px] text-slate-400 font-mono-num tabular-nums ml-1.5">
                          (±{rec.distanceMeters} m)
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-slate-600 max-w-xs truncate">
                      {rec.note || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
