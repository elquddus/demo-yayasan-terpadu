import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  FileImage,
  GraduationCap,
  ImagePlus,
  Loader2,
  MessageCircle,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { SCHOOL_INFO } from '../../data/initialData';
import type { SchoolUnit } from '../../types/school';
import {
  DEFAULT_PPDB_WA_RA,
  DEFAULT_PPDB_WA_TPA,
  formatPpdbRaGroupLabel,
  PPDB_RA_GROUP_OPTIONS,
  type PpdbDocType,
  type PpdbPublicConfig,
  type PpdbPublicStatusItem,
  type PpdbRaGroupLevel,
} from '../../types/ppdb';
import {
  checkPpdbStatusByPhone,
  compressPpdbImageInBrowser,
  CompressedPpdbImage,
  fetchPpdbPublicConfig,
  submitPpdbRegistration,
} from '../../services/ppdbService';
import { formatFileSizeKB } from '../../utils/imageCompression';
import { formatDateTimeDMY, normalizeWhatsAppPhone } from '../../utils/formatters';
import { SocialMediaFollowBar } from '../common/SocialMediaFollowBar';
import { PpdbPosterBanner } from './PpdbPosterBanner';

interface PublicPpdbPageProps {
  onNavigateToLogin: () => void;
  initialUnit?: SchoolUnit;
}

type PpdbPageMode = 'form' | 'status';

function buildWaMeHref(phone: string, message: string): string {
  const digits = normalizeWhatsAppPhone(phone).replace(/\D/g, '');
  const intl = digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
  return `https://wa.me/${intl}?text=${encodeURIComponent(message)}`;
}

export const PublicPpdbPage: React.FC<PublicPpdbPageProps> = ({
  onNavigateToLogin,
  initialUnit,
}) => {
  const [mode, setMode] = useState<PpdbPageMode>('form');
  const [config, setConfig] = useState<PpdbPublicConfig | null>(null);
  const [loadingConfig, setLoadingConfig] = useState(true);

  // Registration Form State
  const formSectionRef = useRef<HTMLDivElement>(null);
  const [unit, setUnit] = useState<SchoolUnit>(initialUnit === 'TPA' ? 'TPA' : 'RA');
  const [raGroupLevel, setRaGroupLevel] = useState<PpdbRaGroupLevel>('A');
  const [academicYear, setAcademicYear] = useState<string>('2027/2028');

  useEffect(() => {
    if (initialUnit === 'RA' || initialUnit === 'TPA') {
      setUnit(initialUnit);
    }
  }, [initialUnit]);
  const [fullName, setFullName] = useState('');
  const [nickname, setNickname] = useState('');
  const [birthPlace, setBirthPlace] = useState('Jakarta');
  const [birthDate, setBirthDate] = useState('');
  const [gender, setGender] = useState<'L' | 'P'>('L');
  const [address, setAddress] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [motherName, setMotherName] = useState('');
  const [parentPhone, setParentPhone] = useState('');

  const [docs, setDocs] = useState<Partial<Record<PpdbDocType, CompressedPpdbImage>>>({});
  const [compressingDoc, setCompressingDoc] = useState<PpdbDocType | null>(null);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Submitted registration proof state
  const [submittedProof, setSubmittedProof] = useState<PpdbPublicStatusItem | null>(null);
  const [submittedPhone, setSubmittedPhone] = useState('');
  const [copiedRegNo, setCopiedRegNo] = useState(false);

  // Status Checker state
  const [statusPhoneInput, setStatusPhoneInput] = useState('');
  const [statusLoading, setStatusLoading] = useState(false);
  const [statusError, setStatusError] = useState('');
  const [statusResults, setStatusResults] = useState<PpdbPublicStatusItem[] | null>(null);
  const [statusCheckedPhone, setStatusCheckedPhone] = useState('');

  useEffect(() => {
    let active = true;
    void fetchPpdbPublicConfig()
      .then((cfg) => {
        if (!active) return;
        setConfig(cfg);
        setAcademicYear(cfg.defaultAcademicYear || '2027/2028');
      })
      .catch(() => {
        // Use resilient fallback config
      })
      .finally(() => {
        if (active) setLoadingConfig(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const academicYearOptions = useMemo(
    () => config?.academicYearOptions || ['2026/2027', '2027/2028', '2028/2029'],
    [config]
  );

  const raWaPhone = config?.raWhatsappPhone || DEFAULT_PPDB_WA_RA;
  const tpaWaPhone = config?.tpaWhatsappPhone || DEFAULT_PPDB_WA_TPA;
  const activeUnitWaPhone = unit === 'TPA' ? tpaWaPhone : raWaPhone;

  const handleFileChange = async (
    docType: PpdbDocType,
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setFormError('');
    setCompressingDoc(docType);
    try {
      const compressed = await compressPpdbImageInBrowser(file, docType);
      setDocs((prev) => ({ ...prev, [docType]: compressed }));
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal memproses file gambar. Gunakan format JPG atau PNG.'
      );
    } finally {
      setCompressingDoc(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (fullName.trim().length < 2) {
      setFormError('Nama lengkap calon siswa/santri wajib diisi.');
      return;
    }
    if (!birthPlace.trim() || !birthDate) {
      setFormError('Tempat dan tanggal lahir wajib diisi lengkap.');
      return;
    }
    if (address.trim().length < 3) {
      setFormError('Alamat lengkap domisili wajib diisi.');
      return;
    }
    const normalizedWa = normalizeWhatsAppPhone(parentPhone);
    if (!/^08\d{7,13}$/.test(normalizedWa)) {
      setFormError('Nomor WhatsApp aktif orang tua harus diawali 08 (contoh: 081234567890).');
      return;
    }
    const { photo, kk, akta } = docs;
    if (!photo || !kk || !akta) {
      const missingDocs: string[] = [];
      if (!photo) missingDocs.push('Foto Anak');
      if (!kk) missingDocs.push('Foto Kartu Keluarga (KK)');
      if (!akta) missingDocs.push('Foto Akta Kelahiran');
      setFormError(
        `Mohon lengkapi unggahan berkas persyaratan berikut: ${missingDocs.join(', ')}.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const registration = await submitPpdbRegistration({
        unit,
        raGroupLevel: unit === 'RA' ? raGroupLevel : undefined,
        academicYear,
        fullName: fullName.trim(),
        nickname: nickname.trim() || fullName.trim().split(/\s+/)[0] || fullName.trim(),
        birthPlace: birthPlace.trim(),
        birthDate,
        gender,
        address: address.trim(),
        fatherName: fatherName.trim(),
        motherName: motherName.trim(),
        parentPhone: normalizedWa,
        avatarDataUrl: photo.avatarDataUrl,
        documents: {
          photo: { dataUrl: photo.dataUrl, fileName: photo.fileName },
          kk: { dataUrl: kk.dataUrl, fileName: kk.fileName },
          akta: { dataUrl: akta.dataUrl, fileName: akta.fileName },
        },
      });
      setSubmittedProof(registration);
      setSubmittedPhone(normalizedWa);
      setStatusPhoneInput(normalizedWa);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : '';
      const friendlyMsg =
        !rawMsg || /fetch failed|failed to fetch|networkerror/i.test(rawMsg)
          ? 'Koneksi ke server sedang terganggu. Periksa jaringan internet Anda lalu klik kirim kembali.'
          : rawMsg;
      setFormError(friendlyMsg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckStatus = async (overridePhone?: string) => {
    const rawPhone = overridePhone ?? statusPhoneInput;
    const normalized = normalizeWhatsAppPhone(rawPhone);
    setStatusError('');
    if (!/^08\d{7,13}$/.test(normalized)) {
      setStatusError('Masukkan Nomor WhatsApp aktif yang digunakan saat mendaftar (contoh: 0812...).');
      return;
    }
    setStatusLoading(true);
    try {
      const data = await checkPpdbStatusByPhone(normalized);
      setStatusResults(data.results);
      setStatusCheckedPhone(data.phone);
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Gagal mengecek status pendaftaran.'
      );
      setStatusResults(null);
    } finally {
      setStatusLoading(false);
    }
  };

  const handleCopyRegistrationNumber = async (regNo: string) => {
    try {
      await navigator.clipboard.writeText(regNo);
      setCopiedRegNo(true);
      window.setTimeout(() => setCopiedRegNo(false), 2000);
    } catch {
      // ignore clipboard fallback
    }
  };

  const resetForNewApplicant = () => {
    setSubmittedProof(null);
    setFullName('');
    setNickname('');
    setBirthDate('');
    setDocs({});
    setFormError('');
  };

  return (
    <div className="min-h-screen bg-[#FDFBF7] bg-islamic-pattern text-[#0F2A4A] mj-theme-scope flex flex-col">
      {/* Clean 3-Zone Top Header Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E5E0D5]">
        <div className="w-full h-1 bg-gradient-to-r from-[#0F2A4A] via-[#0EA5E9] to-[#38BDF8]" />
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/logo-cendekia.jpg"
              alt="Logo Yayasan Cendekia Nusantara"
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-xl object-cover bg-white border border-[#E5E0D5] p-0.5 shrink-0"
            />
            <span className="font-serif-brand text-sm sm:text-base font-bold text-[#0F2A4A] truncate whitespace-nowrap">
              PPDB Cendekia Nusantara
            </span>
            <span className="px-2 py-0.5 rounded-md bg-[#E0F2FE] border border-[#7DD3FC] text-[#0369A1] text-[10px] font-bold uppercase tracking-wider shrink-0 whitespace-nowrap">
              MODE DEMO
            </span>
          </div>

          <nav className="hidden sm:flex items-center gap-6 text-xs font-semibold text-[#5A655E]">
            <button
              type="button"
              onClick={() => setMode('form')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                mode === 'form'
                  ? unit === 'TPA'
                    ? 'border-[#0F766E] text-[#0F766E]'
                    : 'border-[#1B3B6F] text-[#1B3B6F]'
                  : 'border-transparent hover:text-[#1A2E23]'
              }`}
            >
              Formulir Pendaftaran
            </button>
            <button
              type="button"
              onClick={() => setMode('status')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                mode === 'status'
                  ? unit === 'TPA'
                    ? 'border-[#0F766E] text-[#0F766E]'
                    : 'border-[#1B3B6F] text-[#1B3B6F]'
                  : 'border-transparent hover:text-[#1A2E23]'
              }`}
            >
              Cek Status Pendaftaran
            </button>
          </nav>

          <button
            type="button"
            onClick={onNavigateToLogin}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#E6E1D6] bg-white hover:bg-[#F9F7F2] text-[#0B5E58] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Portal Login</span>
          </button>
        </div>
      </header>

      <main className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 flex-1 space-y-6">
        {/* Banner Poster Resmi PPDB Unit RA & Unit TPA (Tampil penuh & proporsional jika saklar Admin aktif) */}
        <PpdbPosterBanner
          variant="ppdb-hero"
          selectedUnit={unit}
          onSelectUnit={(nextUnit) => setUnit(nextUnit)}
          onScrollToForm={() => {
            setMode('form');
            formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
        />

        {/* Hero Banner (Adaptive: Deep Navy for RA, Deep Emerald for TPA) */}
        <section
          className={`rounded-2xl bg-islamic-pattern-dark text-white p-6 sm:p-8 shadow-lg border border-[#C59B27]/35 transition-colors duration-300 ${
            unit === 'TPA'
              ? 'bg-gradient-to-br from-[#0F766E] via-[#0F766E] to-[#133D29]'
              : 'bg-gradient-to-br from-[#1B3B6F] via-[#1E40AF]/90 to-[#132B52]'
          }`}
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <div className="text-xs font-semibold text-[#F3E5B8]">
                Penerimaan Peserta Didik Baru Online · Unit RA &amp; Unit TPA
              </div>
              <h1 className="font-serif-brand text-2xl sm:text-3xl font-bold leading-tight text-balance text-white">
                Pendaftaran Siswa &amp; Santri Baru Yayasan Cendekia Nusantara
              </h1>
              <p className="text-sm text-white/90 leading-relaxed">
                Daftarkan putra-putri Anda ke <strong>Raudhatul Athfal (RA)</strong> (Kelompok PG, A, B) atau{' '}
                <strong>Taman Pendidikan Al-Qur&apos;an (TPA)</strong> secara online. Setelah diverifikasi oleh admin, Nomor WhatsApp Anda otomatis aktif sebagai akun Portal Wali Murid.
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                <a
                  href={buildWaMeHref(
                    raWaPhone,
                    "Assalamu'alaikum Panitia PPDB RA Cendekia Nusantara. Saya ingin menanyakan informasi pendaftaran PPDB Unit RA. Terima kasih."
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-[#F3E5B8]" />
                  <span>WA Panitia RA: {raWaPhone}</span>
                </a>
                <a
                  href={buildWaMeHref(
                    tpaWaPhone,
                    "Assalamu'alaikum Panitia PPDB TPA Cendekia Nusantara. Saya ingin menanyakan informasi pendaftaran PPDB Unit TPA. Terima kasih."
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-[#F3E5B8]" />
                  <span>WA Panitia TPA: {tpaWaPhone}</span>
                </a>
              </div>
            </div>
            <div className="rounded-2xl bg-white/15 border border-[#D4AF37]/40 backdrop-blur-sm px-4 py-3 text-xs space-y-1 shrink-0">
              <div className="font-bold text-[#F3E5B8]">Tahun Ajaran Aktif PPDB</div>
              <div className="text-lg font-bold font-mono-num text-white">
                {loadingConfig ? '...' : academicYear}
              </div>
              <div className="text-white/85">Kompresi berkas otomatis · Hemat kuota</div>
            </div>
          </div>
        </section>

        <div ref={formSectionRef} className="scroll-mt-20" />

        {/* Mobile Mode Switcher */}
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-white border border-[#E6E1D6] rounded-2xl sm:max-w-md shadow-xs">
          <button
            type="button"
            onClick={() => setMode('form')}
            className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
              mode === 'form'
                ? unit === 'TPA'
                  ? 'bg-[#0F766E] text-white shadow-xs'
                  : 'bg-[#1B3B6F] text-white shadow-xs'
                : 'text-[#5A655E] hover:text-[#1A2E23]'
            }`}
          >
            <UserPlus className="w-4 h-4 shrink-0" />
            <span>Formulir PPDB</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('status')}
            className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
              mode === 'status'
                ? unit === 'TPA'
                  ? 'bg-[#0F766E] text-white shadow-xs'
                  : 'bg-[#1B3B6F] text-white shadow-xs'
                : 'text-[#5A655E] hover:text-[#1A2E23]'
            }`}
          >
            <Search className="w-4 h-4 shrink-0" />
            <span>Cek Status</span>
          </button>
        </div>

        {/* MODE 1: REGISTRATION FORM OR PROOF CARD */}
        {mode === 'form' && (
          <>
            {submittedProof ? (
              /* OFFICIAL REGISTRATION PROOF CARD */
              <section className="rounded-2xl bg-white border border-[#E6E1D6] shadow-lg overflow-hidden">
                <div className="bg-gradient-to-r from-[#0B5E58] to-[#0F766E] bg-islamic-pattern-dark border-b-2 border-[#C59B27] px-6 py-5 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-white/15 border border-[#D4AF37]/40 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-6 h-6 text-[#F3E5B8]" />
                    </div>
                    <div>
                      <h2 className="font-serif-brand text-lg font-bold text-white">Pendaftaran Berhasil Dikirim</h2>
                      <p className="text-xs text-[#E0F2F0]">
                        Simpan atau tangkap layar Kartu Bukti Pendaftaran berikut ini.
                      </p>
                    </div>
                  </div>
                  <div className="text-xs font-semibold text-white/90 font-mono-num">
                    {formatDateTimeDMY(submittedProof.createdAt)}
                  </div>
                </div>

                <div className="p-6 sm:p-8 space-y-6">
                  {/* Highlight Registration Number */}
                  <div className="rounded-2xl bg-sky-50 border border-sky-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="text-xs font-semibold text-sky-800">
                        Nomor Registrasi PPDB Resmi
                      </div>
                      <div className="text-2xl sm:text-3xl font-extrabold font-mono-num text-sky-950 tracking-wide mt-0.5">
                        {submittedProof.registrationNumber}
                      </div>
                      <div className="text-xs text-slate-600 mt-1">
                        Status saat ini:{' '}
                        <strong className="text-amber-700">{submittedProof.status}</strong>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopyRegistrationNumber(submittedProof.registrationNumber)
                      }
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-white hover:bg-sky-100 border border-sky-200 text-sky-800 text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors shrink-0"
                    >
                      {copiedRegNo ? (
                        <>
                          <Check className="w-4 h-4 text-emerald-600" />
                          <span>Nomor Tersalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" />
                          <span>Salin Nomor Registrasi</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Summary Details */}
                  <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                      <dt className="text-slate-500">Nama Calon {submittedProof.unit === 'TPA' ? 'Santri' : 'Murid'}</dt>
                      <dd className="text-sm font-bold text-slate-900 mt-1">
                        {submittedProof.fullName}
                      </dd>
                    </div>
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                      <dt className="text-slate-500">Unit Pendidikan</dt>
                      <dd className="text-sm font-bold text-slate-900 mt-1">
                        {submittedProof.unit === 'TPA'
                          ? 'Unit TPA Cendekia Nusantara'
                          : 'Unit RA Cendekia Nusantara'}
                      </dd>
                      {submittedProof.unit === 'RA' && submittedProof.raGroupLevel && (
                        <div className="text-xs font-semibold text-sky-700 mt-0.5">
                          {formatPpdbRaGroupLabel(submittedProof.raGroupLevel)}
                        </div>
                      )}
                    </div>
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                      <dt className="text-slate-500">Tahun Ajaran</dt>
                      <dd className="text-sm font-bold font-mono-num text-slate-900 mt-1">
                        {submittedProof.academicYear}
                      </dd>
                    </div>
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                      <dt className="text-slate-500">Nomor WhatsApp Wali</dt>
                      <dd className="text-sm font-bold font-mono-num text-slate-900 mt-1">
                        {submittedPhone}
                      </dd>
                    </div>
                  </dl>

                  {/* Action Buttons */}
                  <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 pt-2">
                    <a
                      href={buildWaMeHref(
                        submittedProof.unit === 'TPA' ? tpaWaPhone : raWaPhone,
                        `Assalamu'alaikum Panitia PPDB ${
                          submittedProof.unit === 'TPA' ? 'TPA' : 'RA'
                        } Cendekia Nusantara. Saya telah mendaftar PPDB Online dengan Nomor Registrasi ${
                          submittedProof.registrationNumber
                        } atas nama ${submittedProof.fullName} (Unit ${submittedProof.unit}${
                          submittedProof.raGroupLevel
                            ? ` - ${formatPpdbRaGroupLabel(submittedProof.raGroupLevel)}`
                            : ''
                        }, T.A. ${
                          submittedProof.academicYear
                        }). Mohon informasi proses verifikasi selanjutnya. Terima kasih.`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[46px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>
                        Hubungi Panitia {submittedProof.unit === 'TPA' ? 'TPA' : 'RA'} via WhatsApp (
                        {submittedProof.unit === 'TPA' ? tpaWaPhone : raWaPhone})
                      </span>
                    </a>

                    <button
                      type="button"
                      onClick={() => {
                        setMode('status');
                        void handleCheckStatus(submittedPhone);
                      }}
                      className="min-h-[46px] px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm transition-colors"
                    >
                      <ClipboardCheck className="w-4 h-4" />
                      <span>Cek Status Pendaftaran</span>
                    </button>

                    <button
                      type="button"
                      onClick={resetForNewApplicant}
                      className="min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>Daftarkan Anak Lainnya</span>
                    </button>
                  </div>

                  {/* Follow Official Social Media Accounts */}
                  <div className="pt-2">
                    <SocialMediaFollowBar
                      variant="inline"
                      label="Follow Us On Social Media"
                      description="Ikuti akun resmi Yayasan Cendekia Nusantara untuk melihat dokumentasi kegiatan belajar, acara sekolah, dan info PPDB terbaru."
                    />
                  </div>
                </div>
              </section>
            ) : (
              /* PUBLIC REGISTRATION FORM */
              <form
                onSubmit={handleSubmit}
                className="rounded-3xl bg-white border border-slate-200 shadow-sm p-5 sm:p-8 space-y-7"
              >
                {formError && (
                  <div
                    role="alert"
                    className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs sm:text-sm text-rose-800 flex items-start gap-2.5"
                  >
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>{formError}</span>
                  </div>
                )}

                {/* Section 1: Pilihan Unit & Tahun Ajaran */}
                <div className="space-y-4">
                  <div className="border-b border-slate-100 pb-2.5">
                    <h2 className="text-base font-bold text-slate-900">
                      1. Pilihan Unit Pendidikan &amp; Tahun Ajaran
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Pilih jenjang pendidikan tujuan putra/putri Anda di Yayasan Cendekia Nusantara.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setUnit('RA')}
                      className={`text-left rounded-2xl border-2 p-4 transition-all min-h-[76px] flex items-start gap-3 ${
                        unit === 'RA'
                          ? 'border-sky-500 bg-sky-50/70 shadow-xs'
                          : 'border-slate-200 bg-white hover:border-sky-300'
                      }`}
                    >
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          unit === 'RA'
                            ? 'bg-sky-600 text-white'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        <GraduationCap className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-slate-900">
                          Unit RA (Raudhatul Athfal)
                        </div>
                        <div className="text-xs text-slate-600 mt-0.5">
                          Pendidikan anak usia dini (Kelompok PG, Kelompok A &amp; Kelompok B).
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setUnit('TPA')}
                      className={`text-left rounded-2xl border-2 p-4 transition-all min-h-[76px] flex items-start gap-3 ${
                        unit === 'TPA'
                          ? 'border-emerald-500 bg-emerald-50/70 shadow-xs'
                          : 'border-slate-200 bg-white hover:border-emerald-300'
                      }`}
                    >
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          unit === 'TPA'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        <BookOpen className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-slate-900">
                          Unit TPA (Taman Pendidikan Al-Qur&apos;an)
                        </div>
                        <div className="text-xs text-slate-600 mt-0.5">
                          Pembelajaran baca tulis Al-Qur&apos;an (Iqro, Al-Qur&apos;an &amp; Tahfidz).
                        </div>
                      </div>
                    </button>
                  </div>

                  {/* Pilihan Jenjang Kelompok khusus Unit RA */}
                  {unit === 'RA' && (
                    <div className="space-y-2 pt-1">
                      <span className="block text-xs font-semibold text-slate-700">
                        Pilihan Jenjang Kelompok Unit RA <span className="text-rose-500">*</span>
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {PPDB_RA_GROUP_OPTIONS.map((grp) => {
                          const selected = raGroupLevel === grp.value;
                          return (
                            <button
                              key={grp.value}
                              type="button"
                              onClick={() => setRaGroupLevel(grp.value)}
                              aria-pressed={selected}
                              className={`text-left rounded-xl border-2 p-3.5 transition-all min-h-[68px] ${
                                selected
                                  ? 'border-sky-500 bg-sky-50/80 shadow-2xs'
                                  : 'border-slate-200 bg-white hover:border-sky-300'
                              }`}
                            >
                              <div
                                className={`text-xs sm:text-sm font-bold ${
                                  selected ? 'text-sky-900' : 'text-slate-900'
                                }`}
                              >
                                {grp.label}
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                                {grp.description}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                    <div>
                      <label
                        htmlFor="ppdb-academic-year"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Tahun Ajaran <span className="text-rose-500">*</span>
                      </label>
                      <select
                        id="ppdb-academic-year"
                        value={academicYear}
                        onChange={(e) => setAcademicYear(e.target.value)}
                        className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-mono-num text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                        required
                      >
                        {academicYearOptions.map((opt) => (
                          <option key={opt} value={opt}>
                            Tahun Ajaran {opt}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="text-[11px] text-slate-500">
                          Kontak WhatsApp Panitia {unit === 'TPA' ? 'TPA' : 'RA'}
                        </div>
                        <div className="font-mono-num font-bold text-slate-900">
                          {activeUnitWaPhone}
                        </div>
                      </div>
                      <a
                        href={buildWaMeHref(
                          activeUnitWaPhone,
                          `Assalamu'alaikum Panitia PPDB ${
                            unit === 'TPA' ? 'TPA' : 'RA'
                          } Cendekia Nusantara. Saya butuh bantuan pengisian formulir PPDB online.`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[34px] px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Chat WA</span>
                      </a>
                    </div>
                  </div>
                </div>

                {/* Section 2: Biodata Calon Siswa */}
                <div className="space-y-4">
                  <div className="border-b border-slate-100 pb-2.5">
                    <h2 className="text-base font-bold text-slate-900">
                      2. Biodata Calon {unit === 'TPA' ? 'Santri' : 'Siswa'}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Isi sesuai data pada Kartu Keluarga dan Akta Kelahiran.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="ppdb-fullname"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Nama Lengkap Calon {unit === 'TPA' ? 'Santri' : 'Siswa'}{' '}
                        <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="ppdb-fullname"
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Sesuai Akta Kelahiran"
                        className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                        required
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="ppdb-nickname"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Nama Panggilan <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="ppdb-nickname"
                        type="text"
                        value={nickname}
                        onChange={(e) => setNickname(e.target.value)}
                        placeholder="Contoh: Aisyah / Fatih"
                        className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                        required
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="ppdb-birthplace"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Tempat Lahir <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="ppdb-birthplace"
                        type="text"
                        value={birthPlace}
                        onChange={(e) => setBirthPlace(e.target.value)}
                        placeholder="Contoh: Jakarta"
                        className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                        required
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="ppdb-birthdate"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Tanggal Lahir <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="ppdb-birthdate"
                        type="date"
                        value={birthDate}
                        onChange={(e) => setBirthDate(e.target.value)}
                        className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-mono-num text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Jenis Kelamin <span className="text-rose-500">*</span>
                    </span>
                    <div className="grid grid-cols-2 gap-3 sm:max-w-sm">
                      {(
                        [
                          { val: 'L' as const, label: 'Laki-laki' },
                          { val: 'P' as const, label: 'Perempuan' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.val}
                          type="button"
                          onClick={() => setGender(opt.val)}
                          className={`min-h-[44px] px-4 py-2 rounded-xl border text-sm font-semibold transition-colors ${
                            gender === opt.val
                              ? 'border-sky-500 bg-sky-50 text-sky-800'
                              : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="ppdb-address"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Alamat Lengkap Domisili <span className="text-rose-500">*</span>
                    </label>
                    <textarea
                      id="ppdb-address"
                      rows={3}
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Nama jalan, nomor rumah, RT/RW, kelurahan, kecamatan"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                      required
                    />
                  </div>
                </div>

                {/* Section 3: Data Orang Tua & WhatsApp Login */}
                <div className="space-y-4">
                  <div className="border-b border-slate-100 pb-2.5">
                    <h2 className="text-base font-bold text-slate-900">
                      3. Data Orang Tua / Wali &amp; Nomor WhatsApp
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Nomor WhatsApp ini akan otomatis diaktifkan untuk login Portal Wali Murid saat pendaftaran diterima.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="ppdb-father"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Nama Ayah <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="ppdb-father"
                        type="text"
                        value={fatherName}
                        onChange={(e) => setFatherName(e.target.value)}
                        placeholder="Nama lengkap ayah kandung / wali"
                        className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                        required
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="ppdb-mother"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Nama Ibu <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="ppdb-mother"
                        type="text"
                        value={motherName}
                        onChange={(e) => setMotherName(e.target.value)}
                        placeholder="Nama lengkap ibu kandung / wali"
                        className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                        required
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor="ppdb-phone"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Nomor WhatsApp Aktif Orang Tua (Format 08...){' '}
                        <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="ppdb-phone"
                        type="tel"
                        inputMode="tel"
                        value={parentPhone}
                        onChange={(e) => setParentPhone(e.target.value)}
                        placeholder="Contoh: 081234567890"
                        className="w-full sm:max-w-md min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white font-mono-num text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                        required
                      />
                      <p className="text-[11px] text-slate-500 mt-1">
                        Digunakan untuk konfirmasi status PPDB dan login Portal Wali Murid dengan PIN 6 digit pribadi yang diberikan panitia saat pendaftaran diterima.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Section 4: Unggah Berkas Persyaratan (Kompresi Otomatis di Browser) */}
                <div className="space-y-4">
                  <div className="border-b border-slate-100 pb-2.5">
                    <h2 className="text-base font-bold text-slate-900">
                      4. Unggah Dokumen Persyaratan (JPG / PNG)
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Gambar otomatis dikompresi di perangkat Anda sebelum dikirim ke Supabase Storage sehingga hemat kuota namun tetap jelas terbaca.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {(
                      [
                        {
                          key: 'photo' as PpdbDocType,
                          title: 'Foto Anak',
                          hint: 'Pas foto / foto wajah anak jelas (JPG/PNG)',
                        },
                        {
                          key: 'kk' as PpdbDocType,
                          title: 'Foto Kartu Keluarga (KK)',
                          hint: 'Pastikan tulisan nama & NIK terbaca jelas',
                        },
                        {
                          key: 'akta' as PpdbDocType,
                          title: 'Foto Akta Kelahiran',
                          hint: 'Foto utuh Akta Kelahiran calon siswa',
                        },
                      ] as const
                    ).map((slot) => {
                      const uploaded = docs[slot.key];
                      const isProcessing = compressingDoc === slot.key;
                      return (
                        <div
                          key={slot.key}
                          className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col justify-between gap-3"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-slate-900">
                                {slot.title} <span className="text-rose-500">*</span>
                              </span>
                              {uploaded && (
                                <span className="text-[11px] font-semibold text-emerald-700 font-mono-num">
                                  {formatFileSizeKB(uploaded.sizeBytes)}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 mt-0.5">{slot.hint}</p>
                          </div>

                          {uploaded ? (
                            <div className="space-y-2.5">
                              <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-white aspect-[4/3]">
                                <img
                                  src={uploaded.dataUrl}
                                  alt={`Pratinjau ${slot.title}`}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div className="text-[11px] text-slate-500 font-mono-num">
                                Dikompresi dari {formatFileSizeKB(uploaded.originalSizeBytes)} →{' '}
                                <strong className="text-emerald-700">
                                  {formatFileSizeKB(uploaded.sizeBytes)}
                                </strong>
                              </div>
                              <div className="flex items-center gap-2">
                                <label className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl border border-sky-200 bg-white hover:bg-sky-50 text-sky-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors">
                                  <FileImage className="w-3.5 h-3.5" />
                                  <span>Ganti Foto</span>
                                  <input
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    className="sr-only"
                                    onChange={(ev) => void handleFileChange(slot.key, ev)}
                                  />
                                </label>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDocs((prev) => {
                                      const next = { ...prev };
                                      delete next[slot.key];
                                      return next;
                                    })
                                  }
                                  aria-label={`Hapus ${slot.title}`}
                                  className="min-h-[38px] min-w-[38px] rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 flex items-center justify-center transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ) : (
                            <label className="min-h-[124px] rounded-xl border-2 border-dashed border-slate-300 hover:border-sky-400 bg-white p-4 flex flex-col items-center justify-center text-center gap-2 cursor-pointer transition-colors">
                              {isProcessing ? (
                                <>
                                  <Loader2 className="w-6 h-6 text-sky-600 animate-spin" />
                                  <span className="text-xs font-semibold text-sky-700">
                                    Mengompresi gambar...
                                  </span>
                                </>
                              ) : (
                                <>
                                  <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                                    <ImagePlus className="w-5 h-5" />
                                  </div>
                                  <span className="text-xs font-semibold text-slate-700">
                                    Pilih / Ambil Foto {slot.title}
                                  </span>
                                  <span className="text-[11px] text-slate-400">
                                    JPG / PNG · Otomatis diperkecil
                                  </span>
                                </>
                              )}
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                className="sr-only"
                                disabled={isProcessing}
                                onChange={(ev) => void handleFileChange(slot.key, ev)}
                              />
                            </label>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Inline Error Alert near Submit Button */}
                {formError && (
                  <div
                    role="alert"
                    className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs sm:text-sm text-rose-800 flex items-start gap-2.5"
                  >
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>{formError}</span>
                  </div>
                )}

                {/* Submit Bar */}
                <div className="pt-4 border-t border-[#EFECE3] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="text-xs text-[#5A655E] flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#0F766E] shrink-0" />
                    <span>Data &amp; berkas disimpan aman langsung ke server Yayasan.</span>
                  </div>
                  <button
                    type="submit"
                    disabled={submitting || compressingDoc !== null}
                    className="min-h-[48px] px-6 py-3 rounded-xl bg-[#D96B27] hover:bg-[#BF5819] disabled:bg-[#C9C4B8] text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm shadow-[#D96B27]/20 transition-colors whitespace-nowrap"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Mengirim Pendaftaran...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        <span>Kirim Formulir Pendaftaran PPDB</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </>
        )}

        {/* MODE 2: STATUS CHECKER BY WHATSAPP NUMBER */}
        {mode === 'status' && (
          <section className="rounded-3xl bg-white border border-slate-200 shadow-sm p-5 sm:p-8 space-y-6">
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-slate-900">
                Cek Status Pendaftaran PPDB
              </h2>
              <p className="text-xs sm:text-sm text-slate-500">
                Masukkan Nomor WhatsApp orang tua yang digunakan saat mengisi formulir pendaftaran.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleCheckStatus();
              }}
              className="flex flex-col sm:flex-row gap-3"
            >
              <input
                type="tel"
                inputMode="tel"
                value={statusPhoneInput}
                onChange={(e) => setStatusPhoneInput(e.target.value)}
                placeholder="Contoh: 081234567890"
                className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-200 bg-white font-mono-num text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                required
              />
              <button
                type="submit"
                disabled={statusLoading}
                className="min-h-[46px] px-6 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:bg-slate-300 text-white text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
              >
                {statusLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Mencari...</span>
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4" />
                    <span>Cek Status</span>
                  </>
                )}
              </button>
            </form>

            {statusError && (
              <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-800 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{statusError}</span>
              </div>
            )}

            {statusResults !== null && (
              <div className="space-y-4 pt-2">
                {statusResults.length === 0 ? (
                  <div className="rounded-2xl bg-slate-50 border border-slate-200 p-6 text-center space-y-2">
                    <div className="text-sm font-bold text-slate-900">
                      Data Pendaftaran Belum Ditemukan
                    </div>
                    <p className="text-xs text-slate-500">
                      Tidak ditemukan pendaftaran PPDB dengan Nomor WhatsApp{' '}
                      <span className="font-mono-num font-semibold text-slate-700">
                        {statusCheckedPhone}
                      </span>
                      . Pastikan nomor sesuai saat mengisi formulir.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {statusResults.map((item) => {
                      const isAccepted = item.status === 'Diterima';
                      const isVerified = item.status === 'Terverifikasi';
                      const isRejected = item.status === 'Ditolak';
                      return (
                        <div
                          key={item.registrationNumber}
                          className="rounded-2xl border border-slate-200 bg-slate-50/60 p-5 space-y-3"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <div className="text-xs font-mono-num font-bold text-sky-700">
                                {item.registrationNumber}
                              </div>
                              <h3 className="text-base font-bold text-slate-900 mt-0.5">
                                {item.fullName}
                              </h3>
                              <div className="text-xs text-slate-600 mt-0.5">
                                Unit {item.unit}
                                {item.unit === 'RA' && item.raGroupLevel
                                  ? ` · ${formatPpdbRaGroupLabel(item.raGroupLevel)}`
                                  : ''}{' '}
                                · Tahun Ajaran {item.academicYear} · Daftar{' '}
                                {formatDateTimeDMY(item.createdAt)}
                              </div>
                            </div>
                            <span
                              className={`text-xs font-bold px-3 py-1 rounded-lg border ${
                                isAccepted
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : isVerified
                                    ? 'bg-sky-50 text-sky-800 border-sky-200'
                                    : isRejected
                                      ? 'bg-rose-50 text-rose-800 border-rose-200'
                                      : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}
                            >
                              {item.status}
                            </span>
                          </div>

                          {item.adminNotes && (
                            <div className="text-xs text-slate-700 bg-white border border-slate-200 rounded-xl px-3.5 py-2.5">
                              <strong>Catatan Panitia:</strong> {item.adminNotes}
                            </div>
                          )}

                          {isAccepted && (
                            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 space-y-2">
                              <div className="text-xs font-bold text-emerald-900">
                                Selamat! Putra/Putri Anda Diterima &amp; Akun Wali Murid Telah Aktif
                              </div>
                              <div className="text-xs text-emerald-800 leading-relaxed">
                                {item.approvedStudentNis && (
                                  <>
                                    Nomor Induk:{' '}
                                    <strong className="font-mono-num">
                                      {item.approvedStudentNis}
                                    </strong>{' '}
                                    ·{' '}
                                  </>
                                )}
                                {item.approvedClassGroup && (
                                  <>
                                    Penempatan: <strong>{item.approvedClassGroup}</strong> ·{' '}
                                  </>
                                )}
                                Masuk ke Portal Wali Murid menggunakan Nomor WA{' '}
                                <strong className="font-mono-num">{statusCheckedPhone}</strong> dan
                                PIN sementara 6 digit yang dikirimkan oleh admin/panitia sekolah.
                              </div>
                              <div className="pt-1">
                                <button
                                  type="button"
                                  onClick={onNavigateToLogin}
                                  className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                                >
                                  <span>Buka Portal Login Wali Murid</span>
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </section>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white/80 py-5 px-4 text-center text-xs text-slate-500">
        <div>{SCHOOL_INFO.name} · {SCHOOL_INFO.address}</div>
      </footer>
    </div>
  );
};
