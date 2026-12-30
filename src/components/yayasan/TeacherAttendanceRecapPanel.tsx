import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Cloud,
  CloudOff,
  FileSpreadsheet,
  Loader2,
  MapPin,
  Navigation,
  RefreshCw,
  Save,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import {
  buildDemoTeacherAttendanceRecap,
  saveDemoGeofence,
} from '../../services/demoLocalStore';
import type { UnitFilterMode, YayasanRole } from '../../types/school';
import {
  DEFAULT_SCHOOL_GEOFENCE,
  type EmployeeCategoryFilter,
  type SchoolGeofenceConfig,
  type TeacherAttendanceRecapResponse,
  type TeacherAttendanceRecord,
  type TeacherAttendanceSyncStatus,
  type TeacherLocationStatus,
  type TeacherMonthlySummaryRow,
  type TeacherRecapDailyStatus,
} from '../../types/teacherAttendance';
import { exportTeacherAttendanceRecapExcel } from '../../utils/excelExport';
import { formatDateDMY, formatDateID, getLocalTodayISO, getWeekdayNameID } from '../../utils/formatters';
import {
  DEFAULT_CLIENT_STALE_TIME_MS,
  fetchWithClientCache,
} from '../../utils/clientQueryCache';

interface TeacherAttendanceRecapPanelProps {
  activeRole: YayasanRole;
  initialUnitFilter?: UnitFilterMode;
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

export const TeacherAttendanceRecapPanel: React.FC<TeacherAttendanceRecapPanelProps> = ({
  activeRole,
  initialUnitFilter = 'ALL',
}) => {
  const { pushToast } = useSchool();
  const isLockedTpa = activeRole === 'kepala_tpa';

  const defaultToday = useMemo(() => getLocalTodayISO(), []);
  const [selectedDate, setSelectedDate] = useState<string>(defaultToday);
  const [selectedMonth, setSelectedMonth] = useState<string>(() => defaultToday.slice(0, 7));
  const [unitFilter, setUnitFilter] = useState<UnitFilterMode>(() =>
    isLockedTpa ? 'TPA' : initialUnitFilter
  );
  const [categoryFilter, setCategoryFilter] = useState<EmployeeCategoryFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [viewMode, setViewMode] = useState<'summary' | 'logs'>('summary');

  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [todayIso, setTodayIso] = useState<string>(defaultToday);
  const [workingDaysInMonth, setWorkingDaysInMonth] = useState<number>(0);
  const [summaryRows, setSummaryRows] = useState<TeacherMonthlySummaryRow[]>([]);
  const [monthlyRecords, setMonthlyRecords] = useState<TeacherAttendanceRecord[]>([]);
  const [geofence, setGeofence] = useState<SchoolGeofenceConfig>(DEFAULT_SCHOOL_GEOFENCE);
  const [syncStatus, setSyncStatus] = useState<TeacherAttendanceSyncStatus | null>(null);

  // School GPS calibration drawer state
  const [showGpsSettings, setShowGpsSettings] = useState<boolean>(false);
  const [gpsLatInput, setGpsLatInput] = useState<string>(String(DEFAULT_SCHOOL_GEOFENCE.latitude));
  const [gpsLngInput, setGpsLngInput] = useState<string>(String(DEFAULT_SCHOOL_GEOFENCE.longitude));
  const [gpsRadiusInput, setGpsRadiusInput] = useState<string>(
    String(DEFAULT_SCHOOL_GEOFENCE.radiusMeters)
  );
  const [savingGps, setSavingGps] = useState<boolean>(false);
  const [locatingSchool, setLocatingSchool] = useState<boolean>(false);

  useEffect(() => {
    if (isLockedTpa) {
      setUnitFilter('TPA');
    }
  }, [isLockedTpa]);

  const fetchRecap = useCallback(async (_options?: { force?: boolean }) => {
    setLoading(true);
    setErrorMsg('');
    try {
      const effectiveUnit = isLockedTpa ? 'TPA' : unitFilter;
      const data = buildDemoTeacherAttendanceRecap({
        date: selectedDate,
        month: selectedMonth,
        unit: effectiveUnit,
        category: categoryFilter,
      });
      setTodayIso(data.todayIso);
      setWorkingDaysInMonth(data.workingDaysInMonth);
      setSummaryRows(data.summaryRows);
      setMonthlyRecords(data.monthlyRecords);
      setSyncStatus(data.syncStatus);
      setGeofence(data.geofence);
      setGpsLatInput(String(data.geofence.latitude));
      setGpsLngInput(String(data.geofence.longitude));
      setGpsRadiusInput(String(data.geofence.radiusMeters));
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memuat rekap kehadiran guru.'
      );
    } finally {
      setLoading(false);
    }
  }, [isLockedTpa, unitFilter, categoryFilter, selectedDate, selectedMonth]);

  useEffect(() => {
    void fetchRecap();
  }, [fetchRecap]);

  const formattedSyncTimeWib = useMemo(() => {
    if (!syncStatus?.lastSyncedAt) return '';
    const parsed = Date.parse(syncStatus.lastSyncedAt);
    if (!Number.isFinite(parsed)) return '';
    try {
      return new Intl.DateTimeFormat('id-ID', {
        timeZone: 'Asia/Jakarta',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(new Date(parsed)) + ' WIB';
    } catch {
      return '';
    }
  }, [syncStatus?.lastSyncedAt]);

  const filteredSummaryRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return summaryRows;
    return summaryRows.filter(
      (row) =>
        row.teacherName.toLowerCase().includes(q) ||
        row.roleLabel.toLowerCase().includes(q) ||
        row.nip.toLowerCase().includes(q)
    );
  }, [summaryRows, searchQuery]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return monthlyRecords;
    return monthlyRecords.filter(
      (rec) =>
        rec.teacherName.toLowerCase().includes(q) ||
        rec.roleLabel.toLowerCase().includes(q) ||
        rec.note.toLowerCase().includes(q)
    );
  }, [monthlyRecords, searchQuery]);

  const dailyTotals = useMemo(() => {
    let hadir = 0;
    let izinSakit = 0;
    let belumAtauAlpha = 0;
    let diAreaSekolah = 0;
    for (const row of filteredSummaryRows) {
      if (row.selectedDateStatus === 'Hadir') {
        hadir += 1;
        if (row.selectedDateRecord?.locationStatus === 'Di Area Sekolah') {
          diAreaSekolah += 1;
        }
      } else if (
        row.selectedDateStatus === 'Izin' ||
        row.selectedDateStatus === 'Sakit'
      ) {
        izinSakit += 1;
      } else {
        belumAtauAlpha += 1;
      }
    }
    return {
      total: filteredSummaryRows.length,
      hadir,
      izinSakit,
      belumAtauAlpha,
      diAreaSekolah,
    };
  }, [filteredSummaryRows]);

  const unitLabel =
    unitFilter === 'RA'
      ? 'Unit RA'
      : unitFilter === 'TPA'
        ? 'Unit TPA'
        : 'Semua Unit (RA & TPA)';

  const categoryLabel =
    categoryFilter === 'guru'
      ? 'Guru'
      : categoryFilter === 'staf'
        ? 'Staf & Karyawan'
        : 'Semua Pegawai (Guru & Staf)';

  const handleExportExcel = () => {
    const filename = exportTeacherAttendanceRecapExcel({
      summaryRows: filteredSummaryRows,
      monthlyRecords: filteredLogs,
      monthKey: selectedMonth,
      monthLabel: formatMonthLabelID(selectedMonth),
      unitLabel,
      categoryLabel,
      workingDaysInMonth,
    });
    pushToast(
      'Ekspor Excel Berhasil',
      `File ${filename} berhasil diunduh.`,
      'teal'
    );
  };

  const handleUseCurrentGpsForSchool = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      pushToast('GPS Tidak Tersedia', 'Browser ini tidak mendukung Geolocation API.', 'amber');
      return;
    }
    setLocatingSchool(true);

    const onSuccess = (pos: GeolocationPosition) => {
      setGpsLatInput(pos.coords.latitude.toFixed(6));
      setGpsLngInput(pos.coords.longitude.toFixed(6));
      setLocatingSchool(false);
      pushToast(
        'Koordinat GPS Terbaca',
        'Klik "Simpan Titik GPS" untuk menyimpan lokasi sekolah.',
        'sky'
      );
    };

    const showGeoError = (err: GeolocationPositionError) => {
      setLocatingSchool(false);
      const rawMsg = (err.message || '').toLowerCase();
      let detail = 'Pastikan izin lokasi browser dan GPS perangkat sudah aktif.';
      if (rawMsg.includes('permissions policy')) {
        detail =
          'Akses lokasi dibatasi oleh jendela pratinjau. Buka aplikasi di tab baru / PWA lalu coba kembali.';
      } else if (err.code === err.PERMISSION_DENIED) {
        detail =
          'Izin lokasi ditolak browser. Aktifkan izin Lokasi pada pengaturan situs browser Anda lalu coba lagi.';
      } else if (err.code === err.POSITION_UNAVAILABLE) {
        detail =
          'Sinyal GPS perangkat belum terbaca. Aktifkan layanan lokasi (GPS) di perangkat atau coba di area terbuka.';
      } else if (err.code === err.TIMEOUT) {
        detail = 'Waktu pencarian sinyal GPS habis. Silakan klik ulang tombol ambil lokasi.';
      }
      pushToast('Gagal Membaca GPS', detail, 'amber');
    };

    navigator.geolocation.getCurrentPosition(
      onSuccess,
      (err) => {
        if (err.code === err.TIMEOUT || err.code === err.POSITION_UNAVAILABLE) {
          navigator.geolocation.getCurrentPosition(onSuccess, showGeoError, {
            enableHighAccuracy: false,
            timeout: 12000,
            maximumAge: 60_000,
          });
          return;
        }
        showGeoError(err);
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 30_000 }
    );
  };

  const handleSaveGpsConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedLat = Number(String(gpsLatInput).trim().replace(',', '.'));
    const parsedLng = Number(String(gpsLngInput).trim().replace(',', '.'));
    const parsedRadius = Number(String(gpsRadiusInput).trim().replace(',', '.'));

    if (
      !Number.isFinite(parsedLat) ||
      parsedLat < -90 ||
      parsedLat > 90 ||
      !Number.isFinite(parsedLng) ||
      parsedLng < -180 ||
      parsedLng > 180
    ) {
      pushToast(
        'Koordinat GPS Tidak Valid',
        'Periksa kembali nilai Latitude (-90 s.d. 90) dan Longitude (-180 s.d. 180).',
        'amber'
      );
      return;
    }

    if (!Number.isFinite(parsedRadius) || parsedRadius < 50 || parsedRadius > 5000) {
      pushToast(
        'Radius Tidak Valid',
        'Radius area sekolah harus antara 50 hingga 5000 meter.',
        'amber'
      );
      return;
    }

    setSavingGps(true);
    try {
      const nextGeo: SchoolGeofenceConfig = {
        latitude: parsedLat,
        longitude: parsedLng,
        radiusMeters: Math.round(parsedRadius),
        label: geofence.label,
        updatedAt: new Date().toISOString(),
        updatedBy: 'Admin Demo',
      };
      saveDemoGeofence(nextGeo);
      setGeofence(nextGeo);
      setGpsLatInput(String(nextGeo.latitude));
      setGpsLngInput(String(nextGeo.longitude));
      setGpsRadiusInput(String(nextGeo.radiusMeters));
      setShowGpsSettings(false);
      pushToast(
        'Titik Lokasi Sekolah Diperbarui (Mode Demo)',
        `Koordinat & radius area sekolah (${nextGeo.radiusMeters} m) tersimpan lokal di browser.`,
        'teal'
      );
    } finally {
      setSavingGps(false);
    }
  };

  const statusTextClass = (st: TeacherRecapDailyStatus) => {
    if (st === 'Hadir') return 'text-emerald-700 font-semibold';
    if (st === 'Izin') return 'text-amber-700 font-semibold';
    if (st === 'Sakit') return 'text-rose-700 font-semibold';
    if (st === 'Alpha') return 'text-rose-800 font-semibold';
    return 'text-slate-400 font-medium';
  };

  const locationTextClass = (loc?: TeacherLocationStatus) => {
    if (loc === 'Di Area Sekolah') return 'text-emerald-700';
    if (loc === 'Luar Area') return 'text-amber-700';
    return 'text-slate-400';
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-serif-brand text-xl sm:text-2xl font-bold text-[#1A2E23] tracking-tight">
            Presensi Pegawai
          </h1>
          <p className="text-xs text-[#5A655E] mt-0.5">
            {categoryLabel} · {unitLabel}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowGpsSettings((prev) => !prev)}
            className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[#E6E1D6] bg-white hover:bg-[#F9F7F2] text-[#1A2E23] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#5A655E]" />
            <span>GPS Sekolah</span>
          </button>

          <button
            type="button"
            onClick={() => void fetchRecap({ force: true })}
            disabled={loading}
            className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[#E6E1D6] bg-white hover:bg-[#F9F7F2] text-[#1A2E23] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Segarkan</span>
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            disabled={loading || filteredSummaryRows.length === 0}
            className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Excel</span>
          </button>
        </div>
      </div>

      {/* Compact Sync Line */}
      <div className="flex items-center justify-between gap-2 px-1 text-xs text-[#5A655E]">
        <div className="flex items-center gap-1.5 min-w-0 truncate">
          {loading && !syncStatus ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-500 shrink-0" />
          ) : syncStatus?.supabaseSynced ? (
            <Cloud className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          ) : (
            <CloudOff className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          )}
          <span className="truncate tabular-nums">
            {loading && !syncStatus
              ? 'Memuat data...'
              : syncStatus?.supabaseSynced
                ? `Tersinkron${formattedSyncTimeWib ? ` · ${formattedSyncTimeWib}` : ''}`
                : 'Mode lokal'}
          </span>
        </div>
        <span className="text-[11px] font-medium tabular-nums shrink-0">
          {formatDateDMY(selectedDate)}
        </span>
      </div>

      {/* Collapsible School GPS Calibration Panel */}
      {showGpsSettings && (
        <form
          onSubmit={handleSaveGpsConfig}
          className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Kalibrasi Titik Lokasi Area Sekolah (Geofence GPS)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Digunakan untuk menentukan status lokasi guru (Di Area Sekolah / Luar Area) saat melakukan Check-in harian.
              </p>
            </div>
            <button
              type="button"
              onClick={handleUseCurrentGpsForSchool}
              disabled={locatingSchool}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <Navigation className={`w-3.5 h-3.5 ${locatingSchool ? 'animate-pulse' : ''}`} />
              <span>{locatingSchool ? 'Membaca GPS...' : 'Ambil Lokasi Saya Saat Ini'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="school-gps-lat">
                Latitude (Lintang)
              </label>
              <input
                id="school-gps-lat"
                type="number"
                step="any"
                required
                value={gpsLatInput}
                onChange={(e) => setGpsLatInput(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono-num text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="school-gps-lng">
                Longitude (Bujur)
              </label>
              <input
                id="school-gps-lng"
                type="number"
                step="any"
                required
                value={gpsLngInput}
                onChange={(e) => setGpsLngInput(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono-num text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="school-gps-radius">
                Radius Area Sekolah (meter)
              </label>
              <input
                id="school-gps-radius"
                type="number"
                min={50}
                max={5000}
                required
                value={gpsRadiusInput}
                onChange={(e) => setGpsRadiusInput(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono-num text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowGpsSettings(false)}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingGps}
              className="min-h-[38px] px-4 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:bg-slate-300 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              {savingGps ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>Simpan Titik GPS</span>
            </button>
          </div>
        </form>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs sm:text-sm text-rose-800 flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Flat Single-Elevation KPI Summary Strip */}
      <section className="rounded-2xl bg-white border border-[#E6E1D6] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#EFECE3]">
        <div className="p-4">
          <div className="text-xs text-[#5A655E]">Hadir</div>
          <div className="text-2xl font-bold text-emerald-700 font-mono-num tabular-nums mt-0.5">
            {dailyTotals.hadir}
          </div>
          <div className="text-[11px] text-[#5A655E] mt-0.5 font-mono-num tabular-nums">
            {dailyTotals.diAreaSekolah} di area
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-[#5A655E]">Izin / Sakit</div>
          <div className="text-2xl font-bold text-amber-700 font-mono-num tabular-nums mt-0.5">
            {dailyTotals.izinSakit}
          </div>
          <div className="text-[11px] text-[#5A655E] mt-0.5">
            Dengan keterangan
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-[#5A655E]">
            {selectedDate < todayIso ? 'Alpha' : 'Belum Absen'}
          </div>
          <div className="text-2xl font-bold text-[#1A2E23] font-mono-num tabular-nums mt-0.5">
            {dailyTotals.belumAtauAlpha}
          </div>
          <div className="text-[11px] text-[#5A655E] mt-0.5 font-mono-num tabular-nums">
            dari {dailyTotals.total}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-[#5A655E]">Hari Kerja</div>
          <div className="text-2xl font-bold text-[#112D57] font-mono-num tabular-nums mt-0.5">
            {workingDaysInMonth}
          </div>
          <div className="text-[11px] text-[#5A655E] mt-0.5 font-mono-num tabular-nums">
            {monthlyRecords.length} check-in
          </div>
        </div>
      </section>

      {/* Filter Toolbar + Table Container */}
      <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 space-y-4">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            {/* Employee Category & Unit Segmented Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl"
                role="group"
                aria-label="Filter Kategori Pegawai"
              >
                {(
                  [
                    { id: 'ALL', label: 'Semua' },
                    { id: 'guru', label: 'Guru' },
                    { id: 'staf', label: 'Staf & Karyawan' },
                  ] as const
                ).map((cat) => {
                  const active = categoryFilter === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategoryFilter(cat.id)}
                      className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-sky-600 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>

              {!isLockedTpa ? (
                <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                  {(
                    [
                      { id: 'ALL', label: 'Semua Unit' },
                      { id: 'RA', label: 'Unit RA' },
                      { id: 'TPA', label: 'Unit TPA' },
                    ] as const
                  ).map((u) => {
                    const active = unitFilter === u.id;
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => setUnitFilter(u.id)}
                        className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                          active
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {u.label}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="text-xs font-semibold text-emerald-800 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200">
                  Cakupan Khusus Unit TPA
                </div>
              )}

              {/* View Mode Switcher */}
              <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => setViewMode('summary')}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    viewMode === 'summary'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Harian &amp; Rekap Bulanan
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('logs')}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    viewMode === 'logs'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Log Check-in ({filteredLogs.length})
                </button>
              </div>
            </div>

            {/* Date, Month & Search Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="recap-date-filter"
                  className="text-[11px] font-semibold text-slate-500 whitespace-nowrap"
                >
                  Tanggal:
                </label>
                <div className="relative">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="recap-date-filter"
                    type="date"
                    value={selectedDate}
                    onChange={(e) => {
                      if (e.target.value) {
                        setSelectedDate(e.target.value);
                        setSelectedMonth(e.target.value.slice(0, 7));
                      }
                    }}
                    className="min-h-[38px] pl-8 pr-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 font-mono-num focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="recap-month-filter"
                  className="text-[11px] font-semibold text-slate-500 whitespace-nowrap"
                >
                  Bulan Rekap:
                </label>
                <input
                  id="recap-month-filter"
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => {
                    if (e.target.value) setSelectedMonth(e.target.value);
                  }}
                  className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 font-mono-num focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="relative flex-1 min-w-[180px] sm:w-52 sm:flex-none">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama guru / staf..."
                  className="w-full min-h-[38px] pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
            </div>
          </div>

          <div className="text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
            <span>
              Menampilkan kehadiran tanggal{' '}
              <strong className="text-slate-800">
                {getWeekdayNameID(selectedDate)}, {formatDateID(selectedDate)}
              </strong>{' '}
              serta akumulasi bulanan{' '}
              <strong className="text-slate-800">{formatMonthLabelID(selectedMonth)}</strong>.
            </span>
            <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
              <MapPin className="w-3.5 h-3.5 text-slate-400" />
              <span>Radius Area Sekolah: {geofence.radiusMeters} m</span>
            </span>
          </div>
        </div>

        {loading ? (
          <div className="p-10 flex items-center justify-center gap-2.5 text-sm text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin text-sky-600" />
            <span>Memuat data kehadiran guru...</span>
          </div>
        ) : viewMode === 'summary' ? (
          filteredSummaryRows.length === 0 ? (
            <div className="p-10 text-center space-y-1">
              <div className="text-sm font-semibold text-slate-700">
                Tidak ada data guru yang sesuai filter
              </div>
              <p className="text-xs text-slate-500">
                Pastikan data guru &amp; ustadz sudah terdaftar atau ubah filter unit/pencarian.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                    <th className="py-3 px-4">Pegawai</th>
                    <th className="py-3 px-3">Kategori</th>
                    <th className="py-3 px-3">Unit</th>
                    <th className="py-3 px-3">Status ({formatDateDMY(selectedDate)})</th>
                    <th className="py-3 px-3">Jam Masuk</th>
                    <th className="py-3 px-3">Lokasi GPS</th>
                    <th className="py-3 px-3">Keterangan</th>
                    <th className="py-3 px-3 text-right">Hadir</th>
                    <th className="py-3 px-3 text-right">Izin</th>
                    <th className="py-3 px-3 text-right">Sakit</th>
                    <th className="py-3 px-4 text-right">Alpha</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredSummaryRows.map((row) => (
                    <tr
                      key={row.teacherId}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-semibold text-slate-900">
                          {row.teacherName}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {row.roleLabel}
                          {row.nip && row.nip !== '-' ? ` · ${row.nip}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-slate-700 font-medium">
                        {row.employeeCategory === 'staf' ? 'Staf & Karyawan' : 'Guru'}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-slate-600 font-medium">
                        {row.employeeCategory === 'staf'
                          ? 'Yayasan'
                          : row.unit === 'TPA'
                            ? 'Unit TPA'
                            : 'Unit RA'}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className={statusTextClass(row.selectedDateStatus)}>
                          {row.selectedDateStatus}
                        </span>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap font-mono-num tabular-nums text-slate-700">
                        {row.selectedDateRecord
                          ? `${row.selectedDateRecord.checkInTime} WIB`
                          : '—'}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {row.selectedDateRecord ? (
                          <div>
                            <span
                              className={`font-medium ${locationTextClass(
                                row.selectedDateRecord.locationStatus
                              )}`}
                            >
                              {row.selectedDateRecord.locationStatus}
                            </span>
                            {typeof row.selectedDateRecord.distanceMeters === 'number' && (
                              <span className="text-[11px] text-slate-400 font-mono-num tabular-nums ml-1">
                                (±{row.selectedDateRecord.distanceMeters} m)
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-slate-600 max-w-[200px] truncate">
                        {row.selectedDateRecord?.note || '—'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-num tabular-nums font-bold text-emerald-700">
                        {row.hadirCount}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-num tabular-nums font-semibold text-amber-700">
                        {row.izinCount}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-num tabular-nums font-semibold text-rose-700">
                        {row.sakitCount}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num tabular-nums font-semibold text-slate-700">
                        {row.alphaCount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : filteredLogs.length === 0 ? (
          <div className="p-10 text-center space-y-1">
            <div className="text-sm font-semibold text-slate-700">
              Belum ada log presensi pada {formatMonthLabelID(selectedMonth)}
            </div>
            <p className="text-xs text-slate-500">
              Log harian akan terisi otomatis saat guru atau staf &amp; karyawan melakukan Check-in harian.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-3">Jam Masuk</th>
                  <th className="py-3 px-3">Nama Pegawai</th>
                  <th className="py-3 px-3">Kategori</th>
                  <th className="py-3 px-3">Unit</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Lokasi GPS</th>
                  <th className="py-3 px-4">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredLogs.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 whitespace-nowrap font-medium text-slate-900">
                      {getWeekdayNameID(rec.date)}, {formatDateDMY(rec.date)}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap font-mono-num tabular-nums text-slate-700">
                      {rec.checkInTime} WIB
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="font-semibold text-slate-900">{rec.teacherName}</div>
                      <div className="text-[11px] text-slate-500">{rec.roleLabel}</div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-slate-700 font-medium">
                      {rec.employeeCategory === 'staf' ? 'Staf & Karyawan' : 'Guru'}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-slate-600">
                      {rec.employeeCategory === 'staf'
                        ? 'Yayasan'
                        : rec.unit === 'TPA'
                          ? 'Unit TPA'
                          : 'Unit RA'}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className={statusTextClass(rec.status)}>{rec.status}</span>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className={`font-medium ${locationTextClass(rec.locationStatus)}`}>
                        {rec.locationStatus}
                      </span>
                      {typeof rec.distanceMeters === 'number' && (
                        <span className="text-[11px] text-slate-400 font-mono-num tabular-nums ml-1">
                          (±{rec.distanceMeters} m)
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-600 max-w-xs truncate">
                      {rec.note || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Footnote on Alpha calculation */}
      <div className="flex items-start gap-2 text-[11px] text-slate-500">
        <CheckCircle2 className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
        <span>
          Total Alpha dihitung otomatis berdasarkan hari kerja efektif (Senin–Jumat, di luar hari libur Kalender Akademik) yang telah berlalu tanpa catatan Hadir, Izin, maupun Sakit.
        </span>
      </div>
    </div>
  );
};
