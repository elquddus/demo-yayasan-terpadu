import React, { useEffect, useMemo, useState } from 'react';
import {
  CreditCard,
  Download,
  Loader2,
  Printer,
  RefreshCw,
  X,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { SCHOOL_INFO } from '../../data/initialData';
import { ClassGroup, Student, UnitFilterMode } from '../../types/school';
import {
  downloadDigitalCardPng,
  generateQrDataUrl,
  getDigitalCardMeta,
  printBatchDigitalCardsA4,
  resolveAdminContactText,
  TPA_CARD_LOGO_URL,
} from '../../utils/digitalCardCanvas';
import { formatClassGroupLabel } from '../../utils/formatters';
import { resolveRecordUnit } from '../../utils/unitConfig';

const DEFAULT_LOGO_URL = '/logo-cendekia.jpg';

function getStudentInitials(name: string): string {
  const parts = String(name || 'MJ').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
}

export interface DigitalCardPreviewProps {
  student: Student;
  compact?: boolean;
}

/**
 * Interactive 2-Sided Digital ID Card (85.6mm x 54mm standard CR80 aspect ratio)
 * rendered directly in the browser with bright sky-blue theme, flip control, and PNG export.
 */
export const DigitalCardPreview: React.FC<DigitalCardPreviewProps> = ({
  student,
  compact = false,
}) => {
  const { teachers, managementPhotos, pushToast } = useSchool();
  const [side, setSide] = useState<'front' | 'back'>('front');
  const [qrUrl, setQrUrl] = useState<string>('');
  const [downloadingMode, setDownloadingMode] = useState<'front' | 'back' | 'both' | null>(null);

  const meta = useMemo(() => getDigitalCardMeta(student), [student]);
  const adminContact = useMemo(
    () => resolveAdminContactText(teachers, meta.unit),
    [teachers, meta.unit]
  );
  const schoolLogoUrl = meta.isTPA
    ? TPA_CARD_LOGO_URL
    : managementPhotos.schoolLogo || DEFAULT_LOGO_URL;

  useEffect(() => {
    let active = true;
    const qrColor = meta.isTPA ? '#0B4F4A' : '#132B52';
    void generateQrDataUrl(meta.qrPayload, 240, qrColor)
      .then((url) => {
        if (active) setQrUrl(url);
      })
      .catch(() => {
        if (active) setQrUrl('');
      });
    return () => {
      active = false;
    };
  }, [meta.qrPayload, meta.isTPA]);

  const handleDownload = async (mode: 'front' | 'back' | 'both') => {
    setDownloadingMode(mode);
    try {
      const fileName = await downloadDigitalCardPng(student, mode, {
        adminContact,
        schoolLogoUrl,
      });
      pushToast(
        `${meta.cardTitle} berhasil diunduh`,
        `File ${fileName} tersimpan di perangkat Anda.`,
        'teal'
      );
    } catch (err) {
      pushToast(
        'Gagal Mengunduh Kartu',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat merender PNG.',
        'amber'
      );
    } finally {
      setDownloadingMode(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* CR80 85.6mm x 54mm Interactive Flip Stage (Container-Query Proportional Scaling) */}
      <div
        className={`w-full mx-auto [container-type:inline-size] ${
          compact ? 'max-w-[440px]' : 'max-w-[520px]'
        }`}
      >
        <div
          onClick={() => setSide((prev) => (prev === 'front' ? 'back' : 'front'))}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setSide((prev) => (prev === 'front' ? 'back' : 'front'));
            }
          }}
          aria-label={`Balik ${meta.cardTitle} ${student.name}`}
          title="Klik untuk membalik sisi depan/belakang kartu"
          className="relative w-full aspect-[85.6/54] cursor-pointer select-none"
          style={{ perspective: '1200px' }}
        >
          <div
            className="relative w-full h-full transition-transform duration-500"
            style={{
              transformStyle: 'preserve-3d',
              transform: side === 'back' ? 'rotateY(180deg)' : 'rotateY(0deg)',
            }}
          >
            {/* FRONT SIDE */}
            <div
              className={`absolute inset-0 rounded-[3.2cqw] overflow-hidden border-2 shadow-lg flex flex-col justify-between ${
                meta.isTPA
                  ? 'border-[#A3D8D3] bg-gradient-to-br from-white via-[#F9F7F2] to-[#EAF7F6]'
                  : 'border-[#BBD0EC] bg-gradient-to-br from-white via-[#F9F7F2] to-[#EEF3FA]'
              }`}
              style={{ backfaceVisibility: 'hidden' }}
            >
              {/* Institutional Unit Header */}
              <div
                className={`relative px-[3.5cqw] py-[2.2cqw] border-b-2 border-[#C59B27]/70 flex items-center justify-between gap-[2cqw] overflow-hidden shrink-0 ${
                  meta.isTPA
                    ? 'bg-gradient-to-r from-[#0B4F4A] via-[#0F766E] to-[#217A50]'
                    : 'bg-gradient-to-r from-[#132B52] via-[#1B3B6F] to-[#234785]'
                }`}
              >
                {/* Subtle diagonal sheen accent */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-[8cqw] -top-[4cqw] w-[36cqw] h-[24cqw] -skew-x-12 bg-white/[0.07]"
                />
                <div className="relative flex items-center gap-[2.3cqw] min-w-0 flex-1">
                  <div className="w-[9.5cqw] h-[9.5cqw] rounded-[2cqw] bg-white p-[0.8cqw] shrink-0 shadow-xs ring-1 ring-[#F5E7B8]/60 flex items-center justify-center overflow-hidden">
                    <img
                      src={schoolLogoUrl}
                      alt="Logo Yayasan Cendekia Nusantara"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="min-w-0 text-white space-y-[0.2cqw]">
                    <div className="text-[1.85cqw] font-bold tracking-[0.06em] text-[#F5E7B8] leading-tight whitespace-nowrap">
                      YAYASAN CENDEKIA NUSANTARA
                    </div>
                    <div className="text-[3cqw] font-extrabold tracking-tight leading-tight whitespace-nowrap">
                      {meta.unitDisplayName.toUpperCase()}
                    </div>
                    <div className="text-[1.75cqw] text-white/85 font-medium leading-tight whitespace-nowrap">
                      Tahun Ajaran {meta.academicYear}
                    </div>
                  </div>
                </div>
                <div
                  className={`relative px-[2.2cqw] py-[1cqw] rounded-[1.4cqw] bg-[#F9F7F2] border border-[#C59B27]/60 text-[2.05cqw] font-extrabold tracking-wide whitespace-nowrap shrink-0 shadow-xs ${
                    meta.isTPA ? 'text-[#0F766E]' : 'text-[#1B3B6F]'
                  }`}
                >
                  {meta.cardTitle}
                </div>
              </div>

              {/* Front Body: Photo + Identity + QR Code */}
              <div className="flex-1 px-[3.5cqw] py-[2.2cqw] grid grid-cols-12 gap-[2.5cqw] items-center min-h-0">
                {/* Student Photo */}
                <div className="col-span-3 flex flex-col items-center gap-[1cqw]">
                  <div
                    className={`w-full aspect-[4/5] max-w-[19cqw] rounded-[2.2cqw] border-2 overflow-hidden flex items-center justify-center shadow-2xs ${
                      meta.isTPA
                        ? 'border-[#A3D8D3] bg-[#EAF7F6]'
                        : 'border-[#BBD0EC] bg-[#EEF3FA]'
                    }`}
                  >
                    {student.photoUrl ? (
                      <img
                        src={student.photoUrl}
                        alt={student.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span
                        className={`text-[4.2cqw] font-extrabold ${
                          meta.isTPA ? 'text-[#0F766E]' : 'text-[#1B3B6F]'
                        }`}
                      >
                        {getStudentInitials(student.name)}
                      </span>
                    )}
                  </div>
                  <span
                    className={`text-[1.75cqw] font-extrabold tracking-[0.06em] leading-none ${
                      meta.isTPA ? 'text-[#0F766E]' : 'text-[#1B3B6F]'
                    }`}
                  >
                    {meta.isTPA ? 'UNIT TPA' : 'UNIT RA'}
                  </span>
                </div>

                {/* Identity Info */}
                <div className="col-span-6 min-w-0 space-y-[1.4cqw]">
                  <div>
                    <div
                      className={`text-[1.65cqw] font-bold uppercase tracking-[0.06em] leading-tight ${
                        meta.isTPA ? 'text-[#0F766E]' : 'text-[#1B3B6F]'
                      }`}
                    >
                      Nama Lengkap
                    </div>
                    <div className="text-[2.95cqw] font-extrabold text-[#1A2E23] leading-[1.2] line-clamp-2 mt-[0.25cqw]">
                      {student.name}
                    </div>
                  </div>
                  <div className="border-t border-[#E6E1D6] pt-[1.2cqw] grid grid-cols-1 gap-[1cqw]">
                    <div>
                      <div className="text-[1.65cqw] font-semibold text-[#5A655E] leading-tight">
                        {meta.idLabel}
                      </div>
                      <div className="text-[2.35cqw] font-bold font-mono-num tabular-nums text-[#1A2E23] leading-tight mt-[0.15cqw]">
                        {student.nis || '-'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[1.65cqw] font-semibold text-[#5A655E] leading-tight">
                        {meta.groupLabel}
                      </div>
                      <div
                        className={`text-[2.25cqw] font-bold leading-[1.25] line-clamp-2 mt-[0.15cqw] ${
                          meta.isTPA ? 'text-[#0F766E]' : 'text-[#1B3B6F]'
                        }`}
                      >
                        {meta.groupValue}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Unique QR Code */}
                <div className="col-span-3 flex flex-col items-center">
                  <div
                    className={`w-full max-w-[20.5cqw] rounded-[2cqw] bg-white border p-[1.3cqw] shadow-2xs flex flex-col items-center ${
                      meta.isTPA ? 'border-[#B5E0DC]' : 'border-[#C9D8EE]'
                    }`}
                  >
                    {qrUrl ? (
                      <img
                        src={qrUrl}
                        alt={`QR Code ${student.name}`}
                        className="w-full aspect-square object-contain"
                      />
                    ) : (
                      <div
                        className={`w-full aspect-square flex items-center justify-center ${
                          meta.isTPA ? 'bg-[#EAF7F6]' : 'bg-[#EEF3FA]'
                        }`}
                      >
                        <Loader2
                          className={`w-[3.5cqw] h-[3.5cqw] animate-spin ${
                            meta.isTPA ? 'text-[#0F766E]' : 'text-[#1B3B6F]'
                          }`}
                        />
                      </div>
                    )}
                    <span
                      className={`text-[1.5cqw] font-extrabold tracking-wide mt-[0.7cqw] text-center leading-none whitespace-nowrap ${
                        meta.isTPA ? 'text-[#0F766E]' : 'text-[#1B3B6F]'
                      }`}
                    >
                      SCAN QR
                    </span>
                  </div>
                </div>
              </div>

              {/* Front Bottom Bar */}
              <div
                className={`px-[3.5cqw] py-[1.2cqw] border-t border-[#C59B27]/50 flex items-center justify-between gap-[2cqw] text-[1.75cqw] text-white shrink-0 ${
                  meta.isTPA ? 'bg-[#0F766E]' : 'bg-[#1B3B6F]'
                }`}
              >
                <span className="truncate font-medium">
                  {meta.isTPA
                    ? 'Absensi Mengaji · Infaq / Syahriah TPA'
                    : 'Absensi Harian · SPP / Infaq · Tabungan Murid'}
                </span>
                <span className="font-mono-num font-bold text-[#F5E7B8] shrink-0 whitespace-nowrap">
                  T.A. {meta.academicYear}
                </span>
              </div>
            </div>

            {/* BACK SIDE */}
            <div
              className={`absolute inset-0 rounded-[3.2cqw] overflow-hidden border-2 shadow-lg flex flex-col justify-between ${
                meta.isTPA
                  ? 'border-[#A3D8D3] bg-gradient-to-br from-white via-[#F9F7F2] to-[#EAF7F6]'
                  : 'border-[#BBD0EC] bg-gradient-to-br from-white via-[#F9F7F2] to-[#EEF3FA]'
              }`}
              style={{
                backfaceVisibility: 'hidden',
                transform: 'rotateY(180deg)',
              }}
            >
              {/* Back Header */}
              <div
                className={`relative px-[3.5cqw] py-[1.7cqw] border-b-2 border-[#C59B27]/70 flex items-center gap-[2cqw] text-white overflow-hidden shrink-0 ${
                  meta.isTPA
                    ? 'bg-gradient-to-r from-[#0B4F4A] via-[#0F766E] to-[#217A50]'
                    : 'bg-gradient-to-r from-[#132B52] via-[#1B3B6F] to-[#234785]'
                }`}
              >
                <div className="w-[6.5cqw] h-[6.5cqw] rounded-[1.5cqw] bg-white p-[0.6cqw] shrink-0 ring-1 ring-[#F5E7B8]/55 overflow-hidden flex items-center justify-center">
                  <img
                    src={schoolLogoUrl}
                    alt="Logo Yayasan"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-[2.2cqw] font-extrabold leading-tight truncate text-[#F5E7B8]">
                    YAYASAN CENDEKIA NUSANTARA
                  </div>
                  <div className="text-[1.75cqw] text-white/90 truncate leading-tight">
                    {meta.cardTitle} — {meta.unitDisplayName} (Sisi Belakang)
                  </div>
                </div>
              </div>

              {/* Back Content: Tata Tertib + Address & Contact */}
              <div className="flex-1 px-[3.5cqw] py-[2cqw] flex flex-col justify-between gap-[1.5cqw] min-h-0">
                <div>
                  <div
                    className={`text-[2cqw] font-extrabold tracking-wide mb-[1cqw] leading-none ${
                      meta.isTPA ? 'text-[#0F766E]' : 'text-[#1B3B6F]'
                    }`}
                  >
                    {meta.isTPA ? 'TATA TERTIB SANTRI' : 'TATA TERTIB MURID'}
                  </div>
                  <ol className="space-y-[1cqw] text-[1.95cqw] text-[#1A2E23] leading-[1.35]">
                    {meta.rules.map((rule, idx) => (
                      <li key={idx} className="flex items-start gap-[1.3cqw]">
                        <span
                          className={`w-[3cqw] h-[3cqw] rounded-full text-white text-[1.7cqw] font-bold flex items-center justify-center shrink-0 mt-[0.2cqw] ${
                            meta.isTPA ? 'bg-[#0F766E]' : 'bg-[#1B3B6F]'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <span>{rule}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div
                  className={`rounded-[2cqw] bg-white/95 border px-[2.4cqw] py-[1.5cqw] space-y-[0.4cqw] ${
                    meta.isTPA ? 'border-[#B5E0DC]' : 'border-[#C9D8EE]'
                  }`}
                >
                  <div
                    className={`text-[1.7cqw] font-bold tracking-wide leading-tight ${
                      meta.isTPA ? 'text-[#0F766E]' : 'text-[#1B3B6F]'
                    }`}
                  >
                    ALAMAT YAYASAN &amp; KONTAK ADMIN SEKOLAH
                  </div>
                  <div className="text-[1.85cqw] text-[#5A655E] leading-[1.3]">
                    {SCHOOL_INFO.address}
                  </div>
                  <div
                    className={`text-[1.95cqw] font-bold font-mono-num leading-tight ${
                      meta.isTPA ? 'text-[#115E59]' : 'text-[#132B52]'
                    }`}
                  >
                    Kontak Admin: {adminContact}
                  </div>
                </div>
              </div>

              {/* Back Footer */}
              <div
                className={`px-[3.5cqw] py-[1cqw] border-t border-[#C59B27]/50 text-center text-[1.7cqw] text-white font-medium shrink-0 ${
                  meta.isTPA ? 'bg-[#0F766E]' : 'bg-[#1B3B6F]'
                }`}
              >
                Portal Digital {SCHOOL_INFO.name} · {meta.idLabel}: {student.nis}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Controls: Flip & Download PNG */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => setSide((prev) => (prev === 'front' ? 'back' : 'front'))}
          className={`min-h-[40px] px-4 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
            meta.isTPA
              ? 'bg-[#EAF7F6] hover:bg-[#D5EFED] border-[#B5E0DC] text-[#0F766E]'
              : 'bg-[#EEF3FA] hover:bg-[#DFE9F7] border-[#C9D8EE] text-[#1B3B6F]'
          }`}
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>
            Balik Kartu ({side === 'front' ? 'Lihat Belakang' : 'Lihat Depan'})
          </span>
        </button>

        <button
          type="button"
          disabled={downloadingMode !== null}
          onClick={() => void handleDownload(side)}
          className="min-h-[40px] px-4 py-2 rounded-xl bg-[#D96B27] hover:bg-[#BF5819] active:bg-[#A94C14] text-white text-xs font-semibold inline-flex items-center gap-2 shadow-sm shadow-[#D96B27]/20 transition-colors whitespace-nowrap disabled:opacity-60"
        >
          {downloadingMode === side ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Download className="w-3.5 h-3.5" />
          )}
          <span>Unduh Kartu (PNG)</span>
        </button>

        <button
          type="button"
          disabled={downloadingMode !== null}
          onClick={() => void handleDownload('both')}
          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#F9F7F2] hover:bg-[#F1ECE0] border border-[#E6E1D6] text-[#1A2E23] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap disabled:opacity-60"
        >
          {downloadingMode === 'both' ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Download className="w-3.5 h-3.5" />
          )}
          <span>Unduh 2 Sisi (PNG)</span>
        </button>
      </div>
    </div>
  );
};

interface DigitalCardModalProps {
  student: Student | null;
  onClose: () => void;
}

export const DigitalCardModal: React.FC<DigitalCardModalProps> = ({ student, onClose }) => {
  if (!student) return null;
  const meta = getDigitalCardMeta(student);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={`${meta.cardTitle} ${student.name}`}
    >
      <div className="w-full max-w-2xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/80 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
              <CreditCard className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                {meta.cardTitle} Digital — {student.name}
              </h3>
              <p className="text-xs text-slate-500 truncate">
                {meta.unitDisplayName} · {meta.idLabel}: {student.nis} · Standar ID Card 85.6mm × 54mm
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup kartu digital"
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto">
          <DigitalCardPreview student={student} />
          <p className="text-[11px] text-slate-500 text-center mt-4">
            Kartu dirender langsung di browser dari data Supabase aktif tanpa membebani ruang Storage. Tunjukkan QR Code di sisi depan kepada Guru atau Bendahara untuk absensi dan administrasi cepat.
          </p>
        </div>
      </div>
    </div>
  );
};

interface BatchCardPrintModalProps {
  open: boolean;
  onClose: () => void;
  allStudents: Student[];
  selectedStudentIds: string[];
  activeUnitFilter: UnitFilterMode;
}

type BatchPrintScope = 'selected' | 'class' | 'all_ra' | 'all_tpa' | 'all';

export const BatchCardPrintModal: React.FC<BatchCardPrintModalProps> = ({
  open,
  onClose,
  allStudents,
  selectedStudentIds,
  activeUnitFilter,
}) => {
  const { teachers, managementPhotos, pushToast } = useSchool();
  const [scope, setScope] = useState<BatchPrintScope>(() =>
    selectedStudentIds.length > 0
      ? 'selected'
      : activeUnitFilter === 'TPA'
        ? 'all_tpa'
        : activeUnitFilter === 'RA'
          ? 'all_ra'
          : 'class'
  );
  const [selectedClass, setSelectedClass] = useState<string>('');
  const [includeBack, setIncludeBack] = useState<boolean>(true);
  const [printing, setPrinting] = useState<boolean>(false);

  const activeStudents = useMemo(
    () => allStudents.filter((s) => !s.archived && s.status !== 'Nonaktif'),
    [allStudents]
  );

  const availableClasses = useMemo(() => {
    const scoped =
      activeUnitFilter === 'ALL'
        ? activeStudents
        : activeStudents.filter((s) => resolveRecordUnit(s) === activeUnitFilter);
    const set = new Set<ClassGroup>();
    scoped.forEach((s) => set.add(s.classGroup));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [activeStudents, activeUnitFilter]);

  useEffect(() => {
    if (!open) return;
    if (selectedStudentIds.length > 0) {
      setScope('selected');
    } else if (activeUnitFilter === 'TPA') {
      setScope('all_tpa');
    } else if (activeUnitFilter === 'RA') {
      setScope('all_ra');
    } else {
      setScope('class');
    }
    if (availableClasses.length > 0 && !selectedClass) {
      setSelectedClass(availableClasses[0]);
    }
  }, [open, selectedStudentIds.length, activeUnitFilter, availableClasses, selectedClass]);

  const targetStudents = useMemo(() => {
    if (scope === 'selected') {
      return allStudents.filter((s) => selectedStudentIds.includes(s.id));
    }
    if (scope === 'class') {
      if (!selectedClass) return [];
      return activeStudents.filter((s) => s.classGroup === selectedClass);
    }
    if (scope === 'all_ra') {
      return activeStudents.filter((s) => resolveRecordUnit(s) === 'RA');
    }
    if (scope === 'all_tpa') {
      return activeStudents.filter((s) => resolveRecordUnit(s) === 'TPA');
    }
    return activeStudents;
  }, [scope, allStudents, selectedStudentIds, selectedClass, activeStudents]);

  const raCount = useMemo(
    () => targetStudents.filter((s) => resolveRecordUnit(s) === 'RA').length,
    [targetStudents]
  );
  const tpaCount = useMemo(
    () => targetStudents.filter((s) => resolveRecordUnit(s) === 'TPA').length,
    [targetStudents]
  );

  if (!open) return null;

  const handlePrint = async () => {
    if (targetStudents.length === 0) {
      pushToast('Belum Ada Data Dipilih', 'Pilih minimal satu murid/santri untuk dicetak.', 'amber');
      return;
    }
    setPrinting(true);
    try {
      const adminContact = resolveAdminContactText(teachers, 'RA');
      const tpaAdminContact = resolveAdminContactText(teachers, 'TPA');
      const schoolLogoUrl = managementPhotos.schoolLogo || DEFAULT_LOGO_URL;
      const result = await printBatchDigitalCardsA4(targetStudents, {
        includeBack,
        adminContact,
        tpaAdminContact,
        schoolLogoUrl,
      });
      pushToast(
        'Lembar Cetak A4 Siap',
        `${result.raCount} Kartu Murid RA dan ${result.tpaCount} Kartu Santri TPA dipisahkan per halaman unit.`,
        'teal'
      );
    } catch (err) {
      pushToast(
        'Gagal Menyiapkan Cetak A4',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat merender kartu.',
        'amber'
      );
    } finally {
      setPrinting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Cetak Massal Kartu Digital A4"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
              <Printer className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Cetak Massal Kartu Digital (Ukuran A4)
              </h3>
              <p className="text-xs text-slate-500">
                Tata letak Kartu Murid RA &amp; Kartu Santri TPA otomatis dipisah halaman
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700">
              Pilih Cakupan Cetak Kartu
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {selectedStudentIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setScope('selected')}
                  className={`min-h-[40px] px-3 py-2 rounded-xl border text-left text-xs font-semibold transition-colors ${
                    scope === 'selected'
                      ? 'bg-sky-600 border-sky-600 text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Terpilih di Tabel ({selectedStudentIds.length})
                </button>
              )}
              <button
                type="button"
                onClick={() => setScope('class')}
                className={`min-h-[40px] px-3 py-2 rounded-xl border text-left text-xs font-semibold transition-colors ${
                  scope === 'class'
                    ? 'bg-sky-600 border-sky-600 text-white'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                Per Kelas / Halaqah
              </button>
              {activeUnitFilter !== 'TPA' && (
                <button
                  type="button"
                  onClick={() => setScope('all_ra')}
                  className={`min-h-[40px] px-3 py-2 rounded-xl border text-left text-xs font-semibold transition-colors ${
                    scope === 'all_ra'
                      ? 'bg-sky-600 border-sky-600 text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Semua Kartu Murid RA
                </button>
              )}
              {activeUnitFilter !== 'RA' && (
                <button
                  type="button"
                  onClick={() => setScope('all_tpa')}
                  className={`min-h-[40px] px-3 py-2 rounded-xl border text-left text-xs font-semibold transition-colors ${
                    scope === 'all_tpa'
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Semua Kartu Santri TPA
                </button>
              )}
              {activeUnitFilter === 'ALL' && (
                <button
                  type="button"
                  onClick={() => setScope('all')}
                  className={`min-h-[40px] px-3 py-2 rounded-xl border text-left text-xs font-semibold transition-colors sm:col-span-2 ${
                    scope === 'all'
                      ? 'bg-sky-600 border-sky-600 text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Semua Unit Aktif (Halaman RA &amp; TPA Dipisah Otomatis)
                </button>
              )}
            </div>
          </div>

          {scope === 'class' && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Pilih Kelompok RA / Halaqah TPA
              </label>
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-sky-500/30"
              >
                {availableClasses.length === 0 ? (
                  <option value="">Tidak ada kelas aktif</option>
                ) : (
                  availableClasses.map((cg) => (
                    <option key={cg} value={cg}>
                      {formatClassGroupLabel(cg)} (
                      {activeStudents.filter((s) => s.classGroup === cg).length} anak)
                    </option>
                  ))
                )}
              </select>
            </div>
          )}

          {/* Print Layout Mode */}
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-slate-900">
                Sertakan Sisi Belakang (Tata Tertib &amp; Alamat)
              </div>
              <div className="text-[11px] text-slate-500">
                {includeBack
                  ? '4 pasang kartu (Depan + Belakang) per lembar A4 siap potong'
                  : '8 kartu sisi depan per lembar A4 siap potong'}
              </div>
            </div>
            <input
              type="checkbox"
              checked={includeBack}
              onChange={(e) => setIncludeBack(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
            />
          </div>

          {/* Separated Unit Count Preview */}
          <div className="rounded-xl bg-sky-50/70 border border-sky-200 px-4 py-3 text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
            <div>
              Siap dicetak:{' '}
              <strong className="font-mono-num text-slate-900">
                {targetStudents.length} kartu
              </strong>
            </div>
            <div className="flex items-center gap-3 font-semibold tabular-nums">
              <span className="text-sky-700">Kartu Murid RA: {raCount}</span>
              <span className="text-slate-300">·</span>
              <span className="text-emerald-700">Kartu Santri TPA: {tpaCount}</span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={printing}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={printing || targetStudents.length === 0}
              onClick={() => void handlePrint()}
              className="min-h-[40px] px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold inline-flex items-center gap-2 shadow-xs disabled:opacity-50"
            >
              {printing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Printer className="w-4 h-4" />
              )}
              <span>{printing ? 'Menyiapkan Lembar A4...' : 'Cetak Lembar A4'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
