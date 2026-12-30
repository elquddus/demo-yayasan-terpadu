import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  FileImage,
  Loader2,
  MessageCircle,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  X,
  XCircle,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import type { ClassGroup, SchoolUnit, UnitFilterMode, YayasanRole } from '../../types/school';
import {
  formatPpdbRaGroupLabel,
  type PpdbDocType,
  type PpdbRegistration,
  type PpdbStatus,
} from '../../types/ppdb';
import {
  approveAndActivatePpdbAdmin,
  deletePpdbRegistrationAdmin,
  fetchPpdbDocumentBlobAdmin,
  fetchPpdbRegistrationsAdmin,
  updatePpdbStatusAdmin,
} from '../../services/ppdbService';
import { formatDateTimeDMY, normalizeWhatsAppPhone } from '../../utils/formatters';
import {
  getClassGroupsForUnit,
  getDefaultClassGroupForUnit,
} from '../../utils/unitConfig';
import { formatFileSizeKB } from '../../utils/imageCompression';
import { PpdbBannerAdminCard } from '../ppdb/PpdbPosterBanner';

interface PpdbAdminPanelProps {
  activeRole: YayasanRole;
  unitFilter: UnitFilterMode;
}

function buildParentWaLink(reg: PpdbRegistration): string {
  const digits = normalizeWhatsAppPhone(reg.parentPhone).replace(/\D/g, '');
  const intl = digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
  const unitName = reg.unit === 'TPA' ? 'TPA Cendekia Nusantara' : 'RA Cendekia Nusantara';
  const noteText = (reg.notes || reg.adminNotes || '').trim();
  let text = '';
  if (reg.status === 'Diterima') {
    text =
      `Assalamu'alaikum Bapak/Ibu Orang Tua dari ${reg.fullName}. ` +
      `Alhamdulillah, pendaftaran PPDB (${reg.registrationNumber}) di ${unitName} Tahun Ajaran ${reg.academicYear} telah DITERIMA` +
      `${reg.approvedClassGroup ? ` pada ${reg.approvedClassGroup}` : ''}. ` +
      `Akun Portal Wali Murid Anda telah aktif dan dapat login menggunakan Nomor WA ${reg.parentPhone} beserta PIN sementara 6 digit yang disampaikan panitia. Mohon segera ganti PIN pribadi setelah login. Terima kasih.`;
  } else if (reg.status === 'Terverifikasi') {
    text =
      `Assalamu'alaikum Bapak/Ibu Orang Tua dari ${reg.fullName}. ` +
      `Data pendaftaran PPDB (${reg.registrationNumber}) di ${unitName} telah TERVERIFIKASI oleh panitia.` +
      `${noteText ? ` Catatan: ${noteText}.` : ''} Mohon menunggu informasi penetapan kelas/diterima selanjutnya. Terima kasih.`;
  } else if (reg.status === 'Ditolak') {
    text =
      `Assalamu'alaikum Bapak/Ibu Orang Tua dari ${reg.fullName}. ` +
      `Terkait pendaftaran PPDB (${reg.registrationNumber}) di ${unitName}, mohon maaf pendaftaran belum dapat kami setujui` +
      `${noteText ? ` dengan catatan: ${noteText}` : ''}. Silakan hubungi admin sekolah untuk informasi lebih lanjut.`;
  } else {
    text =
      `Assalamu'alaikum Bapak/Ibu Orang Tua dari ${reg.fullName}. ` +
      `Terima kasih telah mendaftar PPDB Online (${reg.registrationNumber}) di ${unitName} Tahun Ajaran ${reg.academicYear}. ` +
      `Saat ini data pendaftaran Anda sedang dalam proses verifikasi panitia.`;
  }
  return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
}

export const PpdbAdminPanel: React.FC<PpdbAdminPanelProps> = ({
  activeRole,
  unitFilter,
}) => {
  const { pushToast } = useSchool();
  const [registrations, setRegistrations] = useState<PpdbRegistration[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [localUnitFilter, setLocalUnitFilter] = useState<'ALL' | SchoolUnit>(
    unitFilter === 'RA' ? 'RA' : unitFilter === 'TPA' ? 'TPA' : 'ALL'
  );
  const [statusFilter, setStatusFilter] = useState<'Semua' | PpdbStatus>('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  // Document viewer modal state
  const [docModalReg, setDocModalReg] = useState<PpdbRegistration | null>(null);
  const [activeDocTab, setActiveDocTab] = useState<PpdbDocType>('kk');
  const [docPreviewUrl, setDocPreviewUrl] = useState<string | null>(null);
  const [docPreviewFileName, setDocPreviewFileName] = useState<string>('');
  const [docLoading, setDocLoading] = useState(false);
  const [docError, setDocError] = useState('');

  // Approve & Activate modal state
  const [approveTarget, setApproveTarget] = useState<PpdbRegistration | null>(null);
  const [approveClassGroup, setApproveClassGroup] = useState<ClassGroup>('RA A1');
  const [approveNotes, setApproveNotes] = useState('');
  const [approving, setApproving] = useState(false);
  const [issuedPpdbPin, setIssuedPpdbPin] = useState<{
    studentName: string;
    phone: string;
    pin: string;
  } | null>(null);
  const [copiedIssuedPin, setCopiedIssuedPin] = useState(false);

  // Verify inline action state
  const [verifyingId, setVerifyingId] = useState<string | null>(null);

  // Reject modal state
  const [rejectTarget, setRejectTarget] = useState<PpdbRegistration | null>(null);
  const [rejectNotes, setRejectNotes] = useState('');
  const [rejecting, setRejecting] = useState(false);

  // Delete confirmation state
  const [deleteTarget, setDeleteTarget] = useState<PpdbRegistration | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (unitFilter === 'RA' || unitFilter === 'TPA') {
      setLocalUnitFilter(unitFilter);
    } else if (activeRole === 'kepala_tpa') {
      setLocalUnitFilter('TPA');
    }
  }, [unitFilter, activeRole]);

  const loadRegistrations = useCallback(async (force = true) => {
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await fetchPpdbRegistrationsAdmin({ force });
      setRegistrations(data.registrations);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memuat data PPDB dari Supabase.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRegistrations(true);
  }, [loadRegistrations]);

  // Load selected document preview blob securely when modal or tab changes
  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    if (!docModalReg) {
      setDocPreviewUrl(null);
      setDocError('');
      return;
    }

    const loadDoc = async () => {
      setDocLoading(true);
      setDocError('');
      setDocPreviewUrl(null);
      try {
        const res = await fetchPpdbDocumentBlobAdmin(docModalReg.id, activeDocTab);
        if (!active) return;
        objectUrl = URL.createObjectURL(res.blob);
        setDocPreviewUrl(objectUrl);
        setDocPreviewFileName(res.fileName);
      } catch (err) {
        if (!active) return;
        setDocError(
          err instanceof Error ? err.message : 'Berkas tidak tersedia.'
        );
      } finally {
        if (active) setDocLoading(false);
      }
    };

    void loadDoc();
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [docModalReg, activeDocTab]);

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return registrations.filter((reg) => {
      if (localUnitFilter !== 'ALL' && reg.unit !== localUnitFilter) return false;
      if (statusFilter !== 'Semua' && reg.status !== statusFilter) return false;
      if (!q) return true;
      return (
        reg.registrationNumber.toLowerCase().includes(q) ||
        reg.fullName.toLowerCase().includes(q) ||
        reg.nickname.toLowerCase().includes(q) ||
        (reg.parentName || '').toLowerCase().includes(q) ||
        reg.fatherName.toLowerCase().includes(q) ||
        reg.motherName.toLowerCase().includes(q) ||
        reg.address.toLowerCase().includes(q) ||
        (reg.notes || reg.adminNotes || '').toLowerCase().includes(q) ||
        reg.parentPhone.includes(q)
      );
    });
  }, [registrations, localUnitFilter, statusFilter, searchQuery]);

  const stats = useMemo(() => {
    const scoped =
      localUnitFilter === 'ALL'
        ? registrations
        : registrations.filter((r) => r.unit === localUnitFilter);
    return {
      total: scoped.length,
      pending: scoped.filter((r) => r.status === 'Menunggu Verifikasi').length,
      verified: scoped.filter((r) => r.status === 'Terverifikasi').length,
      accepted: scoped.filter((r) => r.status === 'Diterima').length,
      rejected: scoped.filter((r) => r.status === 'Ditolak').length,
    };
  }, [registrations, localUnitFilter]);

  const handleCopyPublicLink = async () => {
    try {
      const publicUrl = `${window.location.origin}/ppdb`;
      await navigator.clipboard.writeText(publicUrl);
      setCopiedLink(true);
      pushToast('Link PPDB Tersalin', `${publicUrl} siap dibagikan ke calon wali murid.`, 'teal');
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      pushToast('Link Formulir PPDB', `${window.location.origin}/ppdb`, 'sky');
    }
  };

  const openApproveModal = (reg: PpdbRegistration) => {
    setApproveTarget(reg);
    const preferredFromRaGroup: ClassGroup | undefined =
      reg.unit === 'RA'
        ? reg.raGroupLevel === 'PG'
          ? 'PG'
          : reg.raGroupLevel === 'B'
            ? 'RA B1'
            : reg.raGroupLevel === 'A'
              ? 'RA A1'
              : undefined
        : undefined;
    setApproveClassGroup(
      reg.approvedClassGroup || preferredFromRaGroup || getDefaultClassGroupForUnit(reg.unit)
    );
    setApproveNotes(reg.notes || reg.adminNotes || '');
  };

  const handleVerifyRegistration = async (reg: PpdbRegistration) => {
    setVerifyingId(reg.id);
    try {
      const res = await updatePpdbStatusAdmin(reg.id, {
        status: 'Terverifikasi',
      });
      setRegistrations(res.registrations);
      pushToast(
        'Pendaftar Terverifikasi',
        `Status ${reg.fullName} diperbarui menjadi Terverifikasi di Supabase.`,
        'sky'
      );
    } catch (err) {
      pushToast(
        'Gagal Memverifikasi Pendaftar',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat memperbarui status.',
        'amber'
      );
    } finally {
      setVerifyingId(null);
    }
  };

  const handleConfirmApprove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approveTarget) return;
    setApproving(true);
    try {
      const res = await approveAndActivatePpdbAdmin(approveTarget.id, {
        classGroup: approveClassGroup,
        adminNotes: approveNotes.trim() || undefined,
      });
      setRegistrations(res.registrations);
      setApproveTarget(null);
      if (res.waliPin) {
        setIssuedPpdbPin({
          studentName: res.student.name,
          phone: res.waliUsername,
          pin: res.waliPin,
        });
        setCopiedIssuedPin(false);
      }
      pushToast(
        `${res.student.name} Diterima & Aktif!`,
        res.waliPin
          ? `Masuk Data Siswa ${res.student.unit} (${res.student.classGroup}, NIS ${res.student.nis}). PIN sementara Wali Murid telah dibuat — salin dari kotak di atas.`
          : `Masuk Data Siswa ${res.student.unit} (${res.student.classGroup}, NIS ${res.student.nis}). Akun Wali Murid aktif menggunakan PIN tersimpan.`,
        'teal'
      );
    } catch (err) {
      pushToast(
        'Gagal Mengaktifkan Calon Siswa',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat migrasi data.',
        'amber'
      );
    } finally {
      setApproving(false);
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setRejecting(true);
    try {
      const res = await updatePpdbStatusAdmin(rejectTarget.id, {
        status: 'Ditolak',
        adminNotes: rejectNotes.trim() || undefined,
      });
      setRegistrations(res.registrations);
      setRejectTarget(null);
      pushToast(
        'Status Pendaftar Diperbarui',
        `${rejectTarget.fullName} ditandai Ditolak.`,
        'amber'
      );
    } catch (err) {
      pushToast(
        'Gagal Memperbarui Status',
        err instanceof Error ? err.message : 'Terjadi kesalahan.',
        'amber'
      );
    } finally {
      setRejecting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await deletePpdbRegistrationAdmin(deleteTarget.id);
      setRegistrations(res.registrations);
      setDeleteTarget(null);
      pushToast('Data PPDB Dihapus', `Pendaftaran ${deleteTarget.registrationNumber} dihapus dari Supabase.`, 'sky');
    } catch (err) {
      pushToast(
        'Gagal Menghapus Data PPDB',
        err instanceof Error ? err.message : 'Terjadi kesalahan.',
        'amber'
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-sky-600 text-white flex items-center justify-center shrink-0">
            <UserPlus className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              Data PPDB Online &amp; Aktivasi Siswa Baru
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              Verifikasi berkas calon siswa/santri dari halaman publik <span className="font-mono-num font-semibold text-sky-700">/ppdb</span>. Klik <strong>Terima &amp; Aktifkan</strong> untuk otomatis menyalin ke Data Siswa dan membuat PIN sementara 6 digit acak untuk Wali Murid.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleCopyPublicLink()}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            {copiedLink ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
            <span>{copiedLink ? 'Link /ppdb Tersalin' : 'Salin Link Formulir /ppdb'}</span>
          </button>
          <button
            type="button"
            onClick={() => void loadRegistrations(true)}
            disabled={loading}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Muat Ulang</span>
          </button>
        </div>
      </section>

      {issuedPpdbPin && (
        <section className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1 text-xs text-emerald-950">
            <div className="font-bold text-emerald-900">
              PIN Sementara Wali Murid — {issuedPpdbPin.studentName}
            </div>
            <p className="text-emerald-800 leading-relaxed">
              No. WA: <strong className="font-mono-num">{issuedPpdbPin.phone}</strong> · PIN Sementara:{' '}
              <strong className="font-mono-num text-sm tracking-widest bg-white px-2 py-0.5 rounded border border-emerald-200 select-all">
                {issuedPpdbPin.pin}
              </strong>{' '}
              (hanya tampil satu kali; kirim pribadi ke wali murid).
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                const msg = `Assalamu'alaikum Bapak/Ibu Orang Tua dari ${issuedPpdbPin.studentName}. Akun Portal Wali Murid Anda sudah aktif. Login menggunakan No. WA ${issuedPpdbPin.phone} dan PIN sementara: ${issuedPpdbPin.pin}. Mohon segera ganti dengan PIN pribadi Anda setelah login.`;
                navigator.clipboard?.writeText(msg).catch(() => {});
                setCopiedIssuedPin(true);
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              {copiedIssuedPin ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedIssuedPin ? 'Pesan Tersalin' : 'Salin Pesan PIN'}</span>
            </button>
            <button
              type="button"
              onClick={() => setIssuedPpdbPin(null)}
              className="min-h-[36px] px-3 py-1.5 rounded-xl border border-emerald-200 bg-white hover:bg-emerald-100/60 text-emerald-900 text-xs font-semibold"
            >
              Tutup
            </button>
          </div>
        </section>
      )}

      {/* Pengaturan Unggah & Saklar Banner Poster PPDB (Supabase Storage) */}
      <PpdbBannerAdminCard />

      {/* Summary KPI Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="text-xs text-slate-500 font-medium">Total Pendaftar</div>
          <div className="text-2xl font-bold font-mono-num tabular-nums text-slate-900 mt-1">
            {stats.total}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Tersimpan di Supabase</div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="text-xs text-amber-700 font-medium">Menunggu Verifikasi</div>
          <div className="text-2xl font-bold font-mono-num tabular-nums text-amber-700 mt-1">
            {stats.pending}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {stats.verified > 0
              ? `${stats.verified} sudah terverifikasi`
              : 'Perlu diperiksa berkasnya'}
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="text-xs text-emerald-700 font-medium">Diterima &amp; Aktif</div>
          <div className="text-2xl font-bold font-mono-num tabular-nums text-emerald-700 mt-1">
            {stats.accepted}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Otomatis masuk Data Siswa</div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="text-xs text-rose-700 font-medium">Ditolak</div>
          <div className="text-2xl font-bold font-mono-num tabular-nums text-rose-700 mt-1">
            {stats.rejected}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Belum memenuhi syarat</div>
        </div>
      </section>

      {/* Filter & Search Bar */}
      <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {/* Unit filter */}
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
              {(
                [
                  { id: 'ALL' as const, label: 'Semua Unit' },
                  { id: 'RA' as const, label: 'Unit RA' },
                  { id: 'TPA' as const, label: 'Unit TPA' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLocalUnitFilter(opt.id)}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    localUnitFilter === opt.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Status filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'Semua' | PpdbStatus)}
              aria-label="Filter status PPDB"
              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700"
            >
              <option value="Semua">Semua Status</option>
              <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
              <option value="Terverifikasi">Terverifikasi</option>
              <option value="Diterima">Diterima</option>
              <option value="Ditolak">Ditolak</option>
            </select>
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari No. Reg, nama anak, atau WA..."
              className="w-full min-h-[40px] pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
        </div>

        {errorMsg && (
          <div className="p-4 bg-rose-50 border-b border-rose-200 text-xs text-rose-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {loading ? (
          <div className="p-10 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
            <Loader2 className="w-6 h-6 text-sky-600 animate-spin" />
            <span>Memuat data pendaftar PPDB dari Supabase...</span>
          </div>
        ) : filteredList.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <div className="text-sm font-bold text-slate-900">
              Belum Ada Data Pendaftar PPDB
            </div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Bagikan tautan <span className="font-mono-num font-semibold text-sky-700">{window.location.origin}/ppdb</span> kepada calon wali murid untuk mulai menerima pendaftaran online.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">No. Registrasi</th>
                  <th className="py-3 px-4 font-semibold">Calon Siswa / Santri</th>
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">Unit &amp; T.A.</th>
                  <th className="py-3 px-4 font-semibold">Orang Tua &amp; WA</th>
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">
                    Berkas &amp; Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredList.map((reg) => {
                  const isPending = reg.status === 'Menunggu Verifikasi';
                  const isVerified = reg.status === 'Terverifikasi';
                  const isAccepted = reg.status === 'Diterima';
                  const isRejected = reg.status === 'Ditolak';
                  const hasDocs = Boolean(
                    reg.documents?.photo || reg.documents?.kk || reg.documents?.akta
                  );
                  const displayNotes = reg.notes || reg.adminNotes;
                  return (
                    <tr key={reg.id} className="hover:bg-slate-50/70 align-top">
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-mono-num font-bold text-sky-800">
                          {reg.registrationNumber}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                          {formatDateTimeDMY(reg.createdAt)}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 min-w-[200px]">
                        <div className="flex items-start gap-2.5">
                          {reg.avatarDataUrl ? (
                            <img
                              src={reg.avatarDataUrl}
                              alt={reg.fullName}
                              referrerPolicy="no-referrer"
                              className="w-9 h-9 rounded-xl object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-xl bg-sky-100 text-sky-700 font-bold flex items-center justify-center shrink-0">
                              {reg.fullName.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900">{reg.fullName}</div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {reg.nickname} · {reg.gender === 'L' ? 'Laki-laki' : 'Perempuan'} ·{' '}
                              {reg.birthPlaceDate}
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">
                              {reg.address}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div
                          className={`font-bold ${
                            reg.unit === 'TPA' ? 'text-emerald-700' : 'text-sky-700'
                          }`}
                        >
                          {reg.unit === 'TPA' ? 'Unit TPA' : 'Unit RA'}
                        </div>
                        <div className="text-[11px] font-mono-num text-slate-500 mt-0.5">
                          T.A. {reg.academicYear}
                        </div>
                        {reg.unit === 'RA' && reg.raGroupLevel && !reg.approvedClassGroup && (
                          <div className="text-[11px] text-sky-700 font-semibold mt-0.5">
                            {formatPpdbRaGroupLabel(reg.raGroupLevel)}
                          </div>
                        )}
                        {reg.approvedClassGroup && (
                          <div className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                            {reg.approvedClassGroup}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 min-w-[175px]">
                        {reg.fatherName || reg.motherName ? (
                          <>
                            <div className="font-semibold text-slate-800">
                              Ayah: {reg.fatherName || '—'}
                            </div>
                            <div className="text-[11px] text-slate-600">
                              Ibu: {reg.motherName || '—'}
                            </div>
                          </>
                        ) : (
                          <div className="font-semibold text-slate-800">
                            Wali: {reg.parentName || '—'}
                          </div>
                        )}
                        <div className="text-[11px] font-mono-num font-bold text-slate-700 mt-1">
                          WA: {reg.parentPhone}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div
                          className={`font-bold ${
                            isAccepted
                              ? 'text-emerald-700'
                              : isVerified
                                ? 'text-sky-700'
                                : isRejected
                                  ? 'text-rose-700'
                                  : 'text-amber-700'
                          }`}
                        >
                          {reg.status}
                        </div>
                        {reg.approvedStudentNis && (
                          <div className="text-[11px] font-mono-num text-slate-500 mt-0.5">
                            NIS: {reg.approvedStudentNis}
                          </div>
                        )}
                        {displayNotes && (
                          <div className="text-[11px] text-slate-500 mt-0.5 max-w-[160px] whitespace-normal">
                            {displayNotes}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          {hasDocs && (
                            <button
                              type="button"
                              onClick={() => {
                                setDocModalReg(reg);
                                setActiveDocTab('kk');
                              }}
                              className="min-h-[34px] px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Lihat Berkas (KK/Akta)</span>
                            </button>
                          )}

                          <a
                            href={buildParentWaLink(reg)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[34px] px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>Hubungi WA</span>
                          </a>

                          {isPending && (
                            <button
                              type="button"
                              disabled={verifyingId === reg.id}
                              onClick={() => void handleVerifyRegistration(reg)}
                              title="Tandai data terverifikasi"
                              className="min-h-[34px] px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors disabled:opacity-60"
                            >
                              {verifyingId === reg.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              )}
                              <span>Verifikasi</span>
                            </button>
                          )}

                          {!isAccepted && (
                            <button
                              type="button"
                              onClick={() => openApproveModal(reg)}
                              className="min-h-[34px] px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-bold inline-flex items-center gap-1 shadow-2xs transition-colors"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>Terima &amp; Aktifkan ke Data Siswa</span>
                            </button>
                          )}

                          {!isAccepted && !isRejected && (
                            <button
                              type="button"
                              onClick={() => {
                                setRejectTarget(reg);
                                setRejectNotes(reg.notes || reg.adminNotes || '');
                              }}
                              title="Tolak pendaftaran"
                              className="min-h-[34px] px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Tolak</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setDeleteTarget(reg)}
                            title="Hapus data pendaftaran"
                            aria-label={`Hapus ${reg.fullName}`}
                            className="min-h-[34px] min-w-[34px] rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* MODAL 1: LIHAT BERKAS (FOTO ANAK / KK / AKTA) */}
      {docModalReg && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label={`Berkas PPDB ${docModalReg.fullName}`}
        >
          <div className="w-full max-w-3xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                  Berkas Persyaratan — {docModalReg.fullName}
                </h3>
                <p className="text-xs text-slate-500 font-mono-num">
                  {docModalReg.registrationNumber} · Unit {docModalReg.unit} · WA{' '}
                  {docModalReg.parentPhone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDocModalReg(null)}
                className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-200/70"
                aria-label="Tutup pratinjau berkas"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                {(
                  [
                    { key: 'photo' as PpdbDocType, label: 'Foto Anak' },
                    { key: 'kk' as PpdbDocType, label: 'Kartu Keluarga (KK)' },
                    { key: 'akta' as PpdbDocType, label: 'Akta Kelahiran' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveDocTab(tab.key)}
                    className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      activeDocTab === tab.key
                        ? 'bg-white text-sky-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {docPreviewUrl && (
                <a
                  href={docPreviewUrl}
                  download={docPreviewFileName || `berkas_${activeDocTab}.jpg`}
                  className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh Gambar</span>
                </a>
              )}
            </div>

            <div className="p-5 overflow-y-auto flex-1 bg-slate-100/70 flex flex-col items-center justify-center min-h-[320px]">
              {docLoading ? (
                <div className="flex flex-col items-center gap-2 text-xs text-slate-500">
                  <Loader2 className="w-6 h-6 text-sky-600 animate-spin" />
                  <span>Mengambil berkas dari Supabase Storage...</span>
                </div>
              ) : docError ? (
                <div className="text-center space-y-1.5 text-xs text-rose-700">
                  <FileImage className="w-8 h-8 mx-auto text-rose-400" />
                  <div className="font-semibold">{docError}</div>
                </div>
              ) : docPreviewUrl ? (
                <img
                  src={docPreviewUrl}
                  alt={`Berkas ${activeDocTab} ${docModalReg.fullName}`}
                  referrerPolicy="no-referrer"
                  className="max-w-full max-h-[60vh] object-contain rounded-xl border border-slate-200 bg-white shadow-sm"
                />
              ) : null}

              {docModalReg.documents[activeDocTab] && (
                <div className="text-[11px] text-slate-500 font-mono-num mt-3">
                  {docModalReg.documents[activeDocTab]?.fileName} ·{' '}
                  {formatFileSizeKB(docModalReg.documents[activeDocTab]?.sizeBytes || 0)}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: TERIMA & AKTIFKAN KE DATA SISWA */}
      {approveTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmApprove}
            className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Terima &amp; Aktifkan ke Data Siswa
                  </h3>
                  <p className="text-xs text-slate-500">
                    {approveTarget.fullName} · Unit {approveTarget.unit}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setApproveTarget(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-sky-50 border border-sky-200 p-3.5 text-xs text-sky-900 leading-relaxed">
              Biodata calon siswa otomatis disalin ke tabel <strong>Data Siswa Unit {approveTarget.unit}</strong> dan akun login <strong>Wali Murid</strong> otomatis diaktifkan menggunakan Nomor WA{' '}
              <strong className="font-mono-num">{approveTarget.parentPhone}</strong> dengan <strong>PIN sementara 6 digit acak</strong> (ditampilkan sekali setelah konfirmasi untuk disampaikan secara pribadi).
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {approveTarget.unit === 'TPA'
                  ? 'Penempatan Jilid / Halaqah TPA'
                  : 'Penempatan Kelompok / Kelas RA'}
              </label>
              <select
                value={approveClassGroup}
                onChange={(e) => setApproveClassGroup(e.target.value as ClassGroup)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-900"
              >
                {getClassGroupsForUnit(approveTarget.unit).map((grp) => (
                  <option key={grp} value={grp}>
                    {grp}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Catatan Penerimaan (Opsional)
              </label>
              <input
                type="text"
                value={approveNotes}
                onChange={(e) => setApproveNotes(e.target.value)}
                placeholder="Contoh: Berkas lengkap, masuk kelas awal semester."
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-900"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setApproveTarget(null)}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={approving}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                {approving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Mengaktifkan...</span>
                  </>
                ) : (
                  <>
                    <UserCheck className="w-4 h-4" />
                    <span>Konfirmasi &amp; Aktifkan</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 3: TOLAK PENDAFTARAN */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmReject}
            className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4"
          >
            <h3 className="text-base font-bold text-slate-900">
              Tolak Pendaftaran {rejectTarget.fullName}?
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Alasan / Catatan untuk Orang Tua
              </label>
              <textarea
                rows={3}
                value={rejectNotes}
                onChange={(e) => setRejectNotes(e.target.value)}
                placeholder="Contoh: Usia belum mencukupi / berkas KK kurang jelas."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-900"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={rejecting}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:bg-slate-300 text-white text-xs font-bold"
              >
                {rejecting ? 'Menyimpan...' : 'Tandai Ditolak'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 4: HAPUS DATA PPDB */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Hapus Data PPDB?</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Pendaftaran <strong>{deleteTarget.registrationNumber}</strong> atas nama{' '}
              <strong>{deleteTarget.fullName}</strong> beserta berkas unggahannya akan dihapus permanen dari Supabase.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={deleting}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:bg-slate-300 text-white text-xs font-bold"
              >
                {deleting ? 'Menghapus...' : 'Hapus Permanen'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
