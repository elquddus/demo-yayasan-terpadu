import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Check,
  Clock,
  Edit3,
  FileText,
  Loader2,
  MapPin,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { SCHOOL_INFO } from '../../data/initialData';
import {
  loadDemoNotulenList,
  loadDemoWorkspaceState,
  saveDemoNotulenList,
} from '../../services/demoLocalStore';
import {
  canManageNotulenRole,
  formatNotulenNumber,
  NOTULEN_KATEGORI_LIST,
  type NotulenActionItem,
  type NotulenAttendee,
  type NotulenKategori,
  type NotulenRapatRecord,
} from '../../types/notulen';
import type { SchoolUnit, UserRole } from '../../types/school';
import { formatDateDMY, formatDateID, getLocalTodayISO, getWeekdayNameID } from '../../utils/formatters';
import {
  DEFAULT_CLIENT_STALE_TIME_MS,
  fetchWithClientCache,
  invalidateCachedQuery,
} from '../../utils/clientQueryCache';
import { NotulenPrintModal } from './NotulenPrintModal';

const NOTULEN_LIST_CACHE_KEY = 'notulen:list';

interface NotulenRapatPanelProps {
  viewerRole: UserRole;
  viewerUnit?: SchoolUnit | 'ALL';
  compact?: boolean;
}

interface NotulenListResponse {
  ok?: boolean;
  items?: NotulenRapatRecord[];
  staffDirectory?: NotulenAttendee[];
  canManage?: boolean;
  viewerUnit?: SchoolUnit | 'ALL';
  supabaseSynced?: boolean;
  missingTable?: boolean;
  error?: string;
}

function createEmptyActionItem(): NotulenActionItem {
  return {
    id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    tugas: '',
    pic: '',
    tenggat: '',
  };
}

export const NotulenRapatPanel: React.FC<NotulenRapatPanelProps> = ({
  viewerRole,
  viewerUnit = 'ALL',
  compact = false,
}) => {
  const { currentSession, pushToast } = useSchool();
  const canManage = canManageNotulenRole(viewerRole);

  const [items, setItems] = useState<NotulenRapatRecord[]>([]);
  const [staffDirectory, setStaffDirectory] = useState<NotulenAttendee[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | NotulenKategori>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Detail / Print modal state
  const [selectedNotulen, setSelectedNotulen] = useState<NotulenRapatRecord | null>(null);

  // Create / Edit modal state
  const [editorOpen, setEditorOpen] = useState<boolean>(false);
  const [editingRecord, setEditingRecord] = useState<NotulenRapatRecord | null>(null);
  const [saving, setSaving] = useState<boolean>(false);
  const [previewNumber, setPreviewNumber] = useState<string>('001/NOT-MJ/XII/2026');
  const [loadingNumber, setLoadingNumber] = useState<boolean>(false);

  // Form fields
  const [judulRapat, setJudulRapat] = useState<string>('');
  const [kategoriRapat, setKategoriRapat] = useState<NotulenKategori>(
    'Rapat Gabungan Semua Pegawai'
  );
  const [tanggalRapat, setTanggalRapat] = useState<string>(() => getLocalTodayISO());
  const [jamMulai, setJamMulai] = useState<string>('08:30');
  const [jamSelesai, setJamSelesai] = useState<string>('10:30');
  const [tempatRapat, setTempatRapat] = useState<string>(
    `Ruang Rapat ${SCHOOL_INFO.name}`
  );
  const [pimpinanRapat, setPimpinanRapat] = useState<string>('');
  const [namaNotulis, setNamaNotulis] = useState<string>('');
  const [selectedAttendees, setSelectedAttendees] = useState<NotulenAttendee[]>([]);
  const [attendeeSearch, setAttendeeSearch] = useState<string>('');
  const [pesertaTamu, setPesertaTamu] = useState<string>('');
  const [pembahasan, setPembahasan] = useState<string>('');
  const [keputusan, setKeputusan] = useState<string>('');
  const [tindakLanjut, setTindakLanjut] = useState<NotulenActionItem[]>([
    createEmptyActionItem(),
  ]);
  const [formError, setFormError] = useState<string>('');

  // Delete confirm state
  const [deleteTarget, setDeleteTarget] = useState<NotulenRapatRecord | null>(null);
  const [deleting, setDeleting] = useState<boolean>(false);

  const fetchNotulenList = useCallback(async (_options?: { force?: boolean }) => {
    setLoading(true);
    setErrorMsg('');
    try {
      const list = loadDemoNotulenList();
      const ws = loadDemoWorkspaceState();
      const staff: NotulenAttendee[] = ws.teachers.map((t) => ({
        id: t.id,
        name: t.name,
        roleLabel: t.role,
        unit: t.unit === 'TPA' ? 'TPA' : 'RA',
      }));
      setItems(list);
      setStaffDirectory(staff);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memuat data Notulen Rapat.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchNotulenList();
  }, [fetchNotulenList]);

  const fetchNextNumberPreview = useCallback(async (dateIso: string) => {
    setLoadingNumber(true);
    try {
      const m = /^(\d{4})-(\d{1,2})/.exec(dateIso || '');
      const year = m ? Number(m[1]) : new Date().getFullYear();
      const month = m ? Number(m[2]) : new Date().getMonth() + 1;
      const list = loadDemoNotulenList().filter((n) => n.year === year);
      const seq = list.reduce((max, n) => Math.max(max, n.sequenceNumber || 0), 0) + 1;
      setPreviewNumber(formatNotulenNumber(seq, month, year));
    } finally {
      setLoadingNumber(false);
    }
  }, []);

  useEffect(() => {
    if (editorOpen && !editingRecord && canManage) {
      void fetchNextNumberPreview(tanggalRapat);
    }
  }, [editorOpen, editingRecord, canManage, tanggalRapat, fetchNextNumberPreview]);

  const availableCategoryFilters = useMemo<Array<'ALL' | NotulenKategori>>(() => {
    if (canManage) {
      return ['ALL', ...NOTULEN_KATEGORI_LIST];
    }
    const opts: Array<'ALL' | NotulenKategori> = ['ALL', 'Rapat Gabungan Semua Pegawai'];
    if (viewerUnit === 'RA' || viewerUnit === 'ALL') {
      opts.push('Rapat Unit RA');
    }
    if (viewerUnit === 'TPA' || viewerUnit === 'ALL') {
      opts.push('Rapat Unit TPA');
    }
    return opts;
  }, [canManage, viewerUnit]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== 'ALL' && item.kategoriRapat !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.judulRapat.toLowerCase().includes(q) ||
        item.nomorNotulen.toLowerCase().includes(q) ||
        item.pimpinanRapat.toLowerCase().includes(q) ||
        item.namaNotulis.toLowerCase().includes(q) ||
        item.tempatRapat.toLowerCase().includes(q) ||
        item.keputusan.toLowerCase().includes(q)
      );
    });
  }, [items, categoryFilter, searchQuery]);

  const filteredStaffOptions = useMemo(() => {
    const q = attendeeSearch.trim().toLowerCase();
    if (!q) return staffDirectory;
    return staffDirectory.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.roleLabel.toLowerCase().includes(q) ||
        s.unit.toLowerCase().includes(q)
    );
  }, [staffDirectory, attendeeSearch]);

  const selectedAttendeeIds = useMemo(
    () => new Set(selectedAttendees.map((a) => a.id)),
    [selectedAttendees]
  );

  const openCreateModal = () => {
    const today = getLocalTodayISO();
    const defaultCat: NotulenKategori =
      viewerRole === 'kepala_tpa' || viewerRole === 'bendahara_tpa'
        ? 'Rapat Unit TPA'
        : viewerRole === 'bendahara_ra'
          ? 'Rapat Unit RA'
          : 'Rapat Gabungan Semua Pegawai';
    setEditingRecord(null);
    setJudulRapat('');
    setKategoriRapat(defaultCat);
    setTanggalRapat(today);
    setJamMulai('08:30');
    setJamSelesai('10:30');
    setTempatRapat(`Ruang Rapat ${SCHOOL_INFO.name}`);
    setPimpinanRapat(currentSession?.fullName || '');
    setNamaNotulis(currentSession?.fullName || '');
    setSelectedAttendees([]);
    setAttendeeSearch('');
    setPesertaTamu('');
    setPembahasan('');
    setKeputusan('');
    setTindakLanjut([createEmptyActionItem()]);
    setFormError('');
    setEditorOpen(true);
  };

  const openEditModal = (rec: NotulenRapatRecord) => {
    setSelectedNotulen(null);
    setEditingRecord(rec);
    setPreviewNumber(rec.nomorNotulen);
    setJudulRapat(rec.judulRapat);
    setKategoriRapat(rec.kategoriRapat);
    setTanggalRapat(rec.tanggalRapat);
    setJamMulai(rec.jamMulai);
    setJamSelesai(rec.jamSelesai);
    setTempatRapat(rec.tempatRapat);
    setPimpinanRapat(rec.pimpinanRapat);
    setNamaNotulis(rec.namaNotulis);
    setSelectedAttendees(rec.pesertaHadir);
    setAttendeeSearch('');
    setPesertaTamu(rec.pesertaTamu);
    setPembahasan(rec.pembahasan);
    setKeputusan(rec.keputusan);
    setTindakLanjut(
      rec.tindakLanjut.length > 0 ? rec.tindakLanjut : [createEmptyActionItem()]
    );
    setFormError('');
    setEditorOpen(true);
  };

  const toggleAttendee = (att: NotulenAttendee) => {
    setSelectedAttendees((prev) =>
      prev.some((p) => p.id === att.id)
        ? prev.filter((p) => p.id !== att.id)
        : [...prev, att]
    );
  };

  const selectAttendeesByGroup = (mode: 'ALL' | 'RA' | 'TPA' | 'NONE') => {
    if (mode === 'NONE') {
      setSelectedAttendees([]);
      return;
    }
    if (mode === 'ALL') {
      setSelectedAttendees(staffDirectory);
      return;
    }
    const matching = staffDirectory.filter((s) => s.unit === mode || s.unit === 'Yayasan');
    setSelectedAttendees(matching);
  };

  const updateActionItem = (
    id: string,
    field: 'tugas' | 'pic' | 'tenggat',
    val: string
  ) => {
    setTindakLanjut((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: val } : item))
    );
  };

  const addActionRow = () => {
    setTindakLanjut((prev) => [...prev, createEmptyActionItem()]);
  };

  const removeActionRow = (id: string) => {
    setTindakLanjut((prev) => {
      const next = prev.filter((item) => item.id !== id);
      return next.length > 0 ? next : [createEmptyActionItem()];
    });
  };

  const handleSaveNotulen = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!judulRapat.trim()) {
      setFormError('Judul / Agenda Rapat wajib diisi.');
      return;
    }
    if (!tempatRapat.trim()) {
      setFormError('Tempat / Lokasi Rapat wajib diisi.');
      return;
    }
    if (!pimpinanRapat.trim()) {
      setFormError('Nama Pimpinan Rapat wajib diisi.');
      return;
    }
    if (!pembahasan.trim() && !keputusan.trim()) {
      setFormError('Mohon isi minimal Pembahasan atau Keputusan Final Rapat.');
      return;
    }

    const cleanedActions = tindakLanjut
      .map((a) => ({
        ...a,
        tugas: a.tugas.trim(),
        pic: a.pic.trim(),
        tenggat: (a.tenggat || '').trim(),
      }))
      .filter((a) => a.tugas.length > 0 || a.pic.length > 0);

    setSaving(true);
    try {
      const isEdit = Boolean(editingRecord);
      const nowIso = new Date().toISOString();
      const existing = loadDemoNotulenList();
      let savedItem: NotulenRapatRecord;
      let nextList: NotulenRapatRecord[];

      if (isEdit && editingRecord) {
        savedItem = {
          ...editingRecord,
          judulRapat: judulRapat.trim(),
          kategoriRapat,
          tanggalRapat,
          jamMulai,
          jamSelesai,
          tempatRapat: tempatRapat.trim(),
          pimpinanRapat: pimpinanRapat.trim(),
          namaNotulis: namaNotulis.trim() || currentSession?.fullName || '',
          pesertaHadir: selectedAttendees,
          pesertaTamu: pesertaTamu.trim(),
          pembahasan: pembahasan.trim(),
          keputusan: keputusan.trim(),
          tindakLanjut: cleanedActions,
          updatedAt: nowIso,
        };
        nextList = existing.map((it) => (it.id === editingRecord.id ? savedItem : it));
      } else {
        const m = /^(\d{4})-(\d{1,2})/.exec(tanggalRapat || '');
        const year = m ? Number(m[1]) : new Date().getFullYear();
        const month = m ? Number(m[2]) : new Date().getMonth() + 1;
        const seq =
          existing
            .filter((n) => n.year === year)
            .reduce((max, n) => Math.max(max, n.sequenceNumber || 0), 0) + 1;
        savedItem = {
          id: `not-demo-${Date.now()}`,
          sequenceNumber: seq,
          year,
          month,
          nomorNotulen: formatNotulenNumber(seq, month, year),
          judulRapat: judulRapat.trim(),
          kategoriRapat,
          tanggalRapat,
          jamMulai,
          jamSelesai,
          tempatRapat: tempatRapat.trim(),
          pimpinanRapat: pimpinanRapat.trim(),
          namaNotulis: namaNotulis.trim() || currentSession?.fullName || '',
          pesertaHadir: selectedAttendees,
          pesertaTamu: pesertaTamu.trim(),
          pembahasan: pembahasan.trim(),
          keputusan: keputusan.trim(),
          tindakLanjut: cleanedActions,
          createdById: currentSession?.accountId || 'acc-cn-admin',
          createdByName: currentSession?.fullName || 'Admin Demo',
          createdByRole: currentSession?.role || 'admin',
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        nextList = [savedItem, ...existing];
      }

      saveDemoNotulenList(nextList);
      invalidateCachedQuery(NOTULEN_LIST_CACHE_KEY);
      setItems(nextList);
      setEditorOpen(false);
      setEditingRecord(null);
      pushToast(
        isEdit ? 'Notulen Rapat Diperbarui' : 'Notulen Rapat Tersimpan',
        `${savedItem.nomorNotulen} — ${savedItem.judulRapat}`,
        'teal'
      );
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal menyimpan Notulen Rapat.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const nextList = loadDemoNotulenList().filter((it) => it.id !== deleteTarget.id);
      saveDemoNotulenList(nextList);
      invalidateCachedQuery(NOTULEN_LIST_CACHE_KEY);
      setItems(nextList);
      if (selectedNotulen?.id === deleteTarget.id) {
        setSelectedNotulen(null);
      }
      pushToast(
        'Notulen Rapat Dihapus',
        `${deleteTarget.nomorNotulen} telah dihapus.`,
        'amber'
      );
      setDeleteTarget(null);
    } catch (err) {
      pushToast(
        'Gagal Menghapus Notulen',
        err instanceof Error ? err.message : 'Silakan coba kembali.',
        'amber'
      );
    } finally {
      setDeleting(false);
    }
  };

  const categoryAccentText = (kat: NotulenKategori) => {
    if (kat === 'Rapat Pimpinan Yayasan') return 'text-indigo-700 font-semibold';
    if (kat === 'Rapat Unit RA') return 'text-sky-700 font-semibold';
    if (kat === 'Rapat Unit TPA') return 'text-emerald-700 font-semibold';
    return 'text-teal-700 font-semibold';
  };

  return (
    <section
      className={
        compact
          ? 'rounded-2xl bg-white border border-slate-200 overflow-hidden'
          : 'space-y-6'
      }
    >
      {/* Header Zone */}
      <div
        className={
          compact
            ? 'p-5 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3'
            : 'flex flex-col lg:flex-row lg:items-end justify-between gap-4'
        }
      >
        <div className={compact ? 'flex items-center gap-3 min-w-0' : 'min-w-0'}>
          {compact && (
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
          )}
          <div className="min-w-0">
            <h2
              className={
                compact
                  ? 'text-base sm:text-lg font-bold text-slate-900'
                  : 'text-xl sm:text-2xl font-bold text-slate-900 tracking-tight'
              }
            >
              Notulen Rapat Resmi
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              {canManage
                ? 'Arsip resmi hasil rapat Yayasan, Unit RA, Unit TPA, dan Rapat Gabungan Pegawai dengan cetak Kop Surat A4.'
                : 'Daftar hasil rapat resmi untuk unit Anda dan Rapat Gabungan Semua Pegawai (mode baca & cetak PDF).'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void fetchNotulenList({ force: true })}
            disabled={loading}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Muat Ulang</span>
          </button>

          {canManage && (
            <button
              type="button"
              onClick={openCreateModal}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#D96B27] hover:bg-[#BF5819] active:bg-[#A94C14] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shadow-sm shadow-[#D96B27]/20 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Buat Notulen Baru</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Container (Flat Single-Elevation Surface) */}
      <div
        className={
          compact
            ? ''
            : 'rounded-2xl bg-white border border-slate-200 overflow-hidden'
        }
      >
        {/* Filter & Search Toolbar */}
        <div className="p-4 sm:px-6 border-b border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div
            className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto max-w-full"
            role="tablist"
            aria-label="Filter Kategori Rapat"
          >
            {availableCategoryFilters.map((cat) => {
              const active = categoryFilter === cat;
              const shortLabel =
                cat === 'ALL'
                  ? 'Semua Kategori'
                  : cat === 'Rapat Pimpinan Yayasan'
                    ? 'Pimpinan Yayasan'
                    : cat === 'Rapat Unit RA'
                      ? 'Unit RA'
                      : cat === 'Rapat Unit TPA'
                        ? 'Unit TPA'
                        : 'Semua Pegawai';
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategoryFilter(cat)}
                  className={`min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {shortLabel}
                </button>
              );
            })}
          </div>

          <div className="relative w-full xl:w-72 shrink-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nomor, agenda, pimpinan..."
              className="w-full min-h-[38px] pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        {/* Error Alert */}
        {errorMsg && (
          <div className="p-4 sm:px-6">
            <div
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs sm:text-sm text-rose-800 flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          </div>
        )}

        {/* Loading State */}
        {loading ? (
          <div className="p-10 flex items-center justify-center gap-2.5 text-sm text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
            <span>Memuat daftar Notulen Rapat...</span>
          </div>
        ) : filteredItems.length === 0 ? (
          /* Empty State */
          <div className="p-10 text-center space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <FileText className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <div className="text-sm font-semibold text-slate-800">
                {items.length === 0
                  ? 'Belum ada Notulen Rapat yang tercatat'
                  : 'Tidak ada Notulen Rapat yang sesuai pencarian'}
              </div>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                {canManage
                  ? 'Buat notulen rapat resmi untuk mencatat daftar hadir, keputusan rapat, dan tindak lanjut PIC lengkap dengan format cetak Kop Surat Yayasan.'
                  : 'Notulen rapat resmi yang ditujukan untuk unit Anda atau Semua Pegawai akan muncul di sini setelah diterbitkan oleh Pengurus Yayasan.'}
              </p>
            </div>
            {canManage && items.length === 0 && (
              <button
                type="button"
                onClick={openCreateModal}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#D96B27] hover:bg-[#BF5819] active:bg-[#A94C14] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm shadow-[#D96B27]/20 transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Buat Notulen Pertama</span>
              </button>
            )}
          </div>
        ) : (
          /* Clean Flat List Rows */
          <div className="divide-y divide-slate-100">
            {filteredItems.map((item) => (
              <article
                key={item.id}
                className="p-4 sm:px-6 py-4 hover:bg-slate-50/80 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                    <span className="font-mono-num font-bold text-slate-800">
                      {item.nomorNotulen}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={categoryAccentText(item.kategoriRapat)}>
                      {item.kategoriRapat}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num tabular-nums">
                      {getWeekdayNameID(item.tanggalRapat)}, {formatDateDMY(item.tanggalRapat)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num tabular-nums">
                      {item.jamMulai}–{item.jamSelesai} WIB
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedNotulen(item)}
                    className="text-left block text-sm sm:text-base font-bold text-slate-900 hover:text-emerald-700 transition-colors"
                  >
                    {item.judulRapat}
                  </button>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                    <span>
                      Pimpinan: <strong className="text-slate-800">{item.pimpinanRapat}</strong>
                    </span>
                    <span>
                      Notulis: <strong className="text-slate-800">{item.namaNotulis}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate max-w-[220px]">{item.tempatRapat}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-500 font-mono-num tabular-nums">
                      <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>
                        {item.pesertaHadir.length} hadir
                        {item.tindakLanjut.length > 0
                          ? ` · ${item.tindakLanjut.length} tindak lanjut`
                          : ''}
                      </span>
                    </span>
                  </div>

                  {item.keputusan && (
                    <p className="text-xs text-slate-500 line-clamp-2 pt-0.5">
                      Keputusan: {item.keputusan}
                    </p>
                  )}
                </div>

                {/* Row Actions */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelectedNotulen(item)}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Cetak / Unduh PDF</span>
                  </button>

                  {canManage && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-slate-500" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    </>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Official Detail / Print A4 Modal */}
      <NotulenPrintModal
        notulen={selectedNotulen}
        canManage={canManage}
        onClose={() => setSelectedNotulen(null)}
        onEdit={canManage ? openEditModal : undefined}
        onDelete={canManage ? (rec) => setDeleteTarget(rec) : undefined}
        onPdfDownloaded={(filename) =>
          pushToast('PDF Notulen Diunduh', filename, 'teal')
        }
      />

      {/* Create / Edit Modal (Managers Only) */}
      {canManage && editorOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-start justify-center overflow-y-auto p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="notulen-editor-title"
        >
          <form
            onSubmit={handleSaveNotulen}
            className="w-full max-w-3xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-auto"
          >
            {/* Modal Header */}
            <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-5 sm:px-6 py-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2
                  id="notulen-editor-title"
                  className="text-base sm:text-lg font-bold text-slate-900"
                >
                  {editingRecord ? 'Edit Notulen Rapat' : 'Buat Notulen Rapat Baru'}
                </h2>
                <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                  <span>Nomor Otomatis:</span>
                  <span className="font-mono-num font-bold text-emerald-700">
                    {loadingNumber ? 'Menghitung...' : previewNumber}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                aria-label="Tutup formulir notulen"
                className="min-h-[38px] min-w-[38px] rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 inline-flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-6 max-h-[75vh] overflow-y-auto">
              {/* 1. Identitas & Jadwal Rapat */}
              <div className="space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  1. Informasi Utama Rapat
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="notulen-judul"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Judul / Agenda Rapat *
                    </label>
                    <input
                      id="notulen-judul"
                      type="text"
                      required
                      value={judulRapat}
                      onChange={(e) => setJudulRapat(e.target.value)}
                      placeholder="Contoh: Rapat Koordinasi Persiapan Akhir Semester Genap"
                      className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="notulen-kategori"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Kategori / Target Peserta *
                    </label>
                    <select
                      id="notulen-kategori"
                      value={kategoriRapat}
                      onChange={(e) =>
                        setKategoriRapat(e.target.value as NotulenKategori)
                      }
                      className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      {NOTULEN_KATEGORI_LIST.map((kat) => (
                        <option key={kat} value={kat}>
                          {kat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="notulen-tanggal"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Tanggal Rapat *
                    </label>
                    <div className="relative">
                      <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="notulen-tanggal"
                        type="date"
                        required
                        value={tanggalRapat}
                        onChange={(e) => setTanggalRapat(e.target.value)}
                        className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm font-mono-num text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="notulen-jam-mulai"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Jam Mulai (WIB) *
                    </label>
                    <div className="relative">
                      <Clock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="notulen-jam-mulai"
                        type="time"
                        required
                        value={jamMulai}
                        onChange={(e) => setJamMulai(e.target.value)}
                        className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm font-mono-num text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="notulen-jam-selesai"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Jam Selesai (WIB) *
                    </label>
                    <div className="relative">
                      <Clock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="notulen-jam-selesai"
                        type="time"
                        required
                        value={jamSelesai}
                        onChange={(e) => setJamSelesai(e.target.value)}
                        className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm font-mono-num text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="notulen-tempat"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Tempat / Lokasi Rapat *
                    </label>
                    <input
                      id="notulen-tempat"
                      type="text"
                      required
                      value={tempatRapat}
                      onChange={(e) => setTempatRapat(e.target.value)}
                      placeholder="Contoh: Ruang Rapat Yayasan / Aula RA Cendekia Nusantara"
                      className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="notulen-pimpinan"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Pimpinan Rapat *
                    </label>
                    <input
                      id="notulen-pimpinan"
                      type="text"
                      required
                      value={pimpinanRapat}
                      onChange={(e) => setPimpinanRapat(e.target.value)}
                      placeholder="Nama Ketua / Pimpinan Rapat"
                      className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="notulen-notulis"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Nama Notulis *
                    </label>
                    <input
                      id="notulen-notulis"
                      type="text"
                      required
                      value={namaNotulis}
                      onChange={(e) => setNamaNotulis(e.target.value)}
                      placeholder="Nama pencatat notulen"
                      className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>
              </div>

              {/* 2. Daftar Hadir Peserta */}
              <div className="pt-5 border-t border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      2. Daftar Hadir Peserta ({selectedAttendees.length} dipilih)
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Pilih pegawai (Pengurus, Guru, Staf &amp; Karyawan) yang hadir pada rapat ini.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => selectAttendeesByGroup('ALL')}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold transition-colors"
                    >
                      Semua
                    </button>
                    <button
                      type="button"
                      onClick={() => selectAttendeesByGroup('RA')}
                      className="px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-800 text-[11px] font-semibold transition-colors"
                    >
                      Unit RA
                    </button>
                    <button
                      type="button"
                      onClick={() => selectAttendeesByGroup('TPA')}
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-semibold transition-colors"
                    >
                      Unit TPA
                    </button>
                    <button
                      type="button"
                      onClick={() => selectAttendeesByGroup('NONE')}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 text-[11px] font-semibold transition-colors"
                    >
                      Bersihkan
                    </button>
                  </div>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={attendeeSearch}
                    onChange={(e) => setAttendeeSearch(e.target.value)}
                    placeholder="Filter nama pegawai..."
                    className="w-full min-h-[36px] pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100">
                  {filteredStaffOptions.length === 0 ? (
                    <div className="p-4 text-xs text-slate-500 text-center">
                      Tidak ada data pegawai yang cocok.
                    </div>
                  ) : (
                    filteredStaffOptions.map((staff) => {
                      const checked = selectedAttendeeIds.has(staff.id);
                      return (
                        <label
                          key={staff.id}
                          className={`flex items-center gap-3 px-3.5 py-2.5 cursor-pointer transition-colors ${
                            checked ? 'bg-emerald-50/60' : 'hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleAttendee(staff)}
                            className="sr-only"
                          />
                          <span
                            className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors ${
                              checked
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : 'border-slate-300 bg-white'
                            }`}
                          >
                            {checked && <Check className="w-3 h-3" />}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-semibold text-slate-900 truncate">
                              {staff.name}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {staff.roleLabel} ·{' '}
                              {staff.unit === 'Yayasan' ? 'Yayasan' : `Unit ${staff.unit}`}
                            </div>
                          </div>
                        </label>
                      );
                    })
                  )}
                </div>

                <div>
                  <label
                    htmlFor="notulen-tamu"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Peserta Tamu / Tambahan (opsional)
                  </label>
                  <input
                    id="notulen-tamu"
                    type="text"
                    value={pesertaTamu}
                    onChange={(e) => setPesertaTamu(e.target.value)}
                    placeholder="Contoh: Ketua Komite Orang Tua, Perwakilan RT 03"
                    className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* 3. Pembahasan, Keputusan & Tindak Lanjut */}
              <div className="pt-5 border-t border-slate-200 space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  3. Pembahasan, Keputusan Final &amp; Tindak Lanjut (PIC)
                </h3>

                <div>
                  <label
                    htmlFor="notulen-pembahasan"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Poin-Poin Pembahasan Rapat *
                  </label>
                  <textarea
                    id="notulen-pembahasan"
                    rows={4}
                    value={pembahasan}
                    onChange={(e) => setPembahasan(e.target.value)}
                    placeholder={'1. Evaluasi kegiatan belajar mengajar bulan berjalan...\n2. Persiapan agenda kegiatan sekolah mendatang...'}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm text-slate-900 leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="notulen-keputusan"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Keputusan Final Rapat *
                  </label>
                  <textarea
                    id="notulen-keputusan"
                    rows={3}
                    value={keputusan}
                    onChange={(e) => setKeputusan(e.target.value)}
                    placeholder={'1. Menyetujui jadwal pelaksanaan kegiatan...\n2. Menetapkan panitia pelaksana dan anggaran...'}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm text-slate-900 leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                {/* Dynamic Action Items / PIC Table */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-slate-700">
                      Daftar Tindak Lanjut / PIC (Tugas &amp; Penanggung Jawab)
                    </label>
                    <button
                      type="button"
                      onClick={addActionRow}
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tambah Tugas</span>
                    </button>
                  </div>

                  <div className="space-y-2">
                    {tindakLanjut.map((row, index) => (
                      <div
                        key={row.id}
                        className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                      >
                        <div className="sm:col-span-6">
                          <input
                            type="text"
                            value={row.tugas}
                            onChange={(e) =>
                              updateActionItem(row.id, 'tugas', e.target.value)
                            }
                            placeholder={`Tugas tindak lanjut #${index + 1}`}
                            className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                          />
                        </div>
                        <div className="sm:col-span-3">
                          <input
                            type="text"
                            value={row.pic}
                            onChange={(e) =>
                              updateActionItem(row.id, 'pic', e.target.value)
                            }
                            placeholder="PIC / Penanggung Jawab"
                            className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <input
                            type="text"
                            value={row.tenggat || ''}
                            onChange={(e) =>
                              updateActionItem(row.id, 'tenggat', e.target.value)
                            }
                            placeholder="Target (ops.)"
                            className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                          />
                        </div>
                        <div className="sm:col-span-1 flex justify-end">
                          <button
                            type="button"
                            onClick={() => removeActionRow(row.id)}
                            aria-label="Hapus baris tindak lanjut"
                            className="min-h-[36px] min-w-[36px] rounded-xl border border-slate-200 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-slate-400 inline-flex items-center justify-center transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-800 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}
            </div>

            {/* Footer Actions */}
            <div className="bg-slate-50 border-t border-slate-200 px-5 sm:px-6 py-3.5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[40px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>{editingRecord ? 'Simpan Perubahan' : 'Simpan Notulen'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {canManage && deleteTarget && (
        <div
          className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-notulen-title"
        >
          <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4">
            <div className="space-y-1.5">
              <h3 id="delete-notulen-title" className="text-base font-bold text-slate-900">
                Hapus Notulen Rapat?
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Notulen{' '}
                <strong className="font-mono-num text-slate-900">
                  {deleteTarget.nomorNotulen}
                </strong>{' '}
                ({deleteTarget.judulRapat} · {formatDateID(deleteTarget.tanggalRapat)}) akan
                dihapus secara permanen.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:bg-rose-300 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                {deleting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                <span>Ya, Hapus</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
