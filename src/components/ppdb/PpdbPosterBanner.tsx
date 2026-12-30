import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Eye,
  EyeOff,
  GraduationCap,
  Image as ImageIcon,
  ImagePlus,
  Loader2,
  Maximize2,
  MessageCircle,
  RotateCcw,
  UserPlus,
  X,
} from 'lucide-react';
import type { SchoolUnit } from '../../types/school';
import {
  DEFAULT_PPDB_BANNER_CONFIG,
  DEFAULT_PPDB_POSTER_ASSET_URL,
  DEFAULT_PPDB_TPA_BANNER_CONFIG,
  DEFAULT_PPDB_TPA_POSTER_ASSET_URL,
  DEFAULT_PPDB_WA_RA,
  DEFAULT_PPDB_WA_TPA,
  DEFAULT_PPDB_WA_TPA_SECONDARY,
  type PpdbBannerConfig,
  type PpdbBannersBundle,
} from '../../types/ppdb';
import {
  compressPpdbPosterInBrowser,
  fetchPpdbBannersConfig,
  getCachedPpdbBannersConfig,
  subscribePpdbBannersConfig,
  updatePpdbBannerAdmin,
} from '../../services/ppdbService';
import { formatDateTimeDMY, normalizeWhatsAppPhone } from '../../utils/formatters';
import { formatFileSizeKB } from '../../utils/imageCompression';

function buildWaHref(phone: string, message: string): string {
  const digits = normalizeWhatsAppPhone(phone).replace(/\D/g, '');
  const intl = digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
  return `https://wa.me/${intl}?text=${encodeURIComponent(message)}`;
}

export function usePpdbBannersConfig(): {
  banners: PpdbBannersBundle;
  loading: boolean;
} {
  const [banners, setBanners] = useState<PpdbBannersBundle>(() => getCachedPpdbBannersConfig());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = subscribePpdbBannersConfig(setBanners);
    let active = true;
    void fetchPpdbBannersConfig()
      .then((bundle) => {
        if (active) setBanners(bundle);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  return { banners, loading };
}

interface PosterImageProps {
  banner: PpdbBannerConfig;
  defaultAssetUrl: string;
  alt: string;
  className?: string;
}

const PosterImage: React.FC<PosterImageProps> = ({
  banner,
  defaultAssetUrl,
  alt,
  className = 'w-full h-auto object-contain block',
}) => {
  const [src, setSrc] = useState(banner.imageUrl || defaultAssetUrl);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setSrc(banner.imageUrl || defaultAssetUrl);
    setFailed(false);
  }, [banner.imageUrl, banner.version, defaultAssetUrl]);

  if (failed) {
    return (
      <div className="w-full py-10 rounded-xl bg-slate-100 border border-slate-200 flex flex-col items-center justify-center gap-1.5 text-slate-600">
        <ImageIcon className="w-7 h-7 text-slate-400" />
        <span className="text-xs font-semibold">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => {
        if (src !== defaultAssetUrl) {
          setSrc(defaultAssetUrl);
          return;
        }
        setFailed(true);
      }}
      className={className}
    />
  );
};

interface PpdbPosterBannerProps {
  variant: 'ppdb-hero' | 'login-card' | 'wali-ra-card' | 'wali-tpa-card';
  selectedUnit?: SchoolUnit;
  onSelectUnit?: (unit: SchoolUnit) => void;
  onOpenPpdb?: (unit?: SchoolUnit) => void;
  onScrollToForm?: () => void;
  className?: string;
}

export const PpdbPosterBanner: React.FC<PpdbPosterBannerProps> = ({
  variant,
  selectedUnit,
  onSelectUnit,
  onOpenPpdb,
  onScrollToForm,
  className = '',
}) => {
  const { banners } = usePpdbBannersConfig();
  const [lightboxUnit, setLightboxUnit] = useState<SchoolUnit | null>(null);

  const renderLightboxModal = () => {
    if (!lightboxUnit) return null;
    const isTpa = lightboxUnit === 'TPA';
    const targetBanner = isTpa ? banners.tpa : banners.ra;
    const defaultAsset = isTpa ? DEFAULT_PPDB_TPA_POSTER_ASSET_URL : DEFAULT_PPDB_POSTER_ASSET_URL;
    const modalTitle = isTpa
      ? 'Brosur Resmi Penerimaan Santri Baru TPA Cendekia Nusantara'
      : 'Brosur Resmi PPDB RA Cendekia Nusantara';

    return (
      <div
        className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
        role="dialog"
        aria-modal="true"
        aria-label={modalTitle}
        onClick={() => setLightboxUnit(null)}
      >
        <div
          className="relative w-full max-w-2xl max-h-[92vh] rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-3">
            <div className="text-xs sm:text-sm font-bold text-slate-900 truncate">{modalTitle}</div>
            <button
              type="button"
              onClick={() => setLightboxUnit(null)}
              aria-label="Tutup pratinjau poster"
              className="min-h-[36px] min-w-[36px] rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-3 sm:p-4 bg-slate-100/80 overflow-y-auto flex items-center justify-center flex-1">
            <PosterImage
              banner={targetBanner}
              defaultAssetUrl={defaultAsset}
              alt={modalTitle}
              className="w-full h-auto max-h-[72vh] object-contain rounded-xl bg-white shadow-sm"
            />
          </div>
          <div className="px-4 py-3 border-t border-slate-100 bg-white flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setLightboxUnit(null)}
              className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Tutup
            </button>
            {onOpenPpdb && (
              <button
                type="button"
                onClick={() => {
                  const chosen = lightboxUnit;
                  setLightboxUnit(null);
                  onOpenPpdb(chosen);
                }}
                className={`min-h-[40px] px-4 py-2 rounded-xl text-white text-xs font-bold inline-flex items-center gap-1.5 ${
                  isTpa ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-sky-600 hover:bg-sky-700'
                }`}
              >
                <UserPlus className="w-4 h-4" />
                <span>{isTpa ? 'Daftar Santri TPA Sekarang' : 'Daftar Murid RA Sekarang'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  // =========================================================================
  // VARIANT 1: TOP OF PUBLIC /ppdb PAGE (UNIT-AWARE RA & TPA BROCHURE VIEWER)
  // =========================================================================
  if (variant === 'ppdb-hero') {
    const raEnabled = banners.ra.enabled;
    const tpaEnabled = banners.tpa.enabled;
    if (!raEnabled && !tpaEnabled) return null;

    const preferredUnit: SchoolUnit = selectedUnit === 'TPA' ? 'TPA' : 'RA';
    const activePosterUnit: SchoolUnit =
      preferredUnit === 'TPA'
        ? tpaEnabled
          ? 'TPA'
          : 'RA'
        : raEnabled
          ? 'RA'
          : 'TPA';
    const isTpa = activePosterUnit === 'TPA';
    const activeBanner = isTpa ? banners.tpa : banners.ra;
    const defaultAsset = isTpa ? DEFAULT_PPDB_TPA_POSTER_ASSET_URL : DEFAULT_PPDB_POSTER_ASSET_URL;

    return (
      <>
        <section
          className={`rounded-3xl bg-white border shadow-sm overflow-hidden ${
            isTpa ? 'border-emerald-200/90' : 'border-sky-200/90'
          } ${className}`}
        >
          {raEnabled && tpaEnabled && (
            <div className="px-4 sm:px-6 py-3 bg-slate-50/90 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2.5">
              <div className="text-xs font-semibold text-slate-600">
                Pilih Brosur Informasi Pendaftaran:
              </div>
              <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1 gap-1">
                <button
                  type="button"
                  onClick={() => onSelectUnit?.('RA')}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                    !isTpa
                      ? 'bg-sky-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                  <span>Brosur Unit RA</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectUnit?.('TPA')}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                    isTpa
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5 shrink-0" />
                  <span>Brosur Unit TPA</span>
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 items-center">
            <div
              className={`lg:col-span-6 p-3 sm:p-5 flex items-center justify-center ${
                isTpa ? 'bg-emerald-50/60' : 'bg-sky-50/70'
              }`}
            >
              <button
                type="button"
                onClick={() => setLightboxUnit(activePosterUnit)}
                className={`group relative block w-full max-w-[440px] rounded-2xl overflow-hidden border bg-white shadow-sm focus:outline-none focus-visible:ring-2 ${
                  isTpa
                    ? 'border-emerald-200/90 focus-visible:ring-emerald-500'
                    : 'border-sky-200/80 focus-visible:ring-sky-500'
                }`}
                aria-label={
                  isTpa
                    ? 'Perbesar Brosur Penerimaan Santri Baru TPA Cendekia Nusantara'
                    : 'Perbesar Poster PPDB RA Cendekia Nusantara'
                }
              >
                <PosterImage
                  banner={activeBanner}
                  defaultAssetUrl={defaultAsset}
                  alt={
                    isTpa
                      ? 'Brosur Resmi Penerimaan Santri Baru TPA Cendekia Nusantara'
                      : 'Banner Poster Resmi PPDB RA Cendekia Nusantara'
                  }
                />
                <span className="absolute bottom-2.5 right-2.5 px-2.5 py-1.5 rounded-lg bg-slate-900/75 text-white text-[11px] font-semibold inline-flex items-center gap-1 opacity-90 group-hover:opacity-100 transition-opacity">
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Perbesar</span>
                </span>
              </button>
            </div>

            <div className="lg:col-span-6 p-5 sm:p-7 space-y-4">
              {isTpa ? (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-emerald-700">
                    Penerimaan Santri Baru · Unit TPA Cendekia Nusantara
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold text-slate-900 leading-snug text-balance">
                    Mewarnai Dunia Dengan Al-Qur&apos;an — TPA Cendekia Nusantara
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    Program pembelajaran <strong>Senin – Jum&apos;at</strong> meliputi Baca Tulis Huruf Al-Qur&apos;an, Praktek Shalat Wajib &amp; Sunnah, Aqidah &amp; Akhlaq, Fiqh, Tajwid, serta Tahfizul Qur&apos;an &amp; Hadits.
                  </p>
                  <div className="text-xs text-slate-500 font-mono-num pt-0.5">
                    Kontak Panitia TPA: {DEFAULT_PPDB_WA_TPA} (Panitia PPDB TPA) · {DEFAULT_PPDB_WA_TPA_SECONDARY} (Sekretariat Yayasan)
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-sky-700">
                    Informasi Resmi PPDB · Unit RA Cendekia Nusantara
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold text-slate-900 leading-snug text-balance">
                    Penerimaan Murid Baru RA Cendekia Nusantara
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    Dibuka pendaftaran <strong>Unit RA</strong> untuk jenjang <strong>Kelompok PG (Playgroup)</strong>, <strong>Kelompok A</strong>, dan <strong>Kelompok B</strong>. Daftarkan putra-putri Anda secara online langsung melalui formulir di bawah ini.
                  </p>
                  <div className="text-xs text-slate-500 font-mono-num pt-0.5">
                    Kontak Panitia RA: {DEFAULT_PPDB_WA_RA} (WhatsApp Resmi PPDB RA)
                  </div>
                </div>
              )}

              <div className="pt-1 flex flex-wrap items-center gap-2.5">
                {onScrollToForm && (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectUnit?.(activePosterUnit);
                      onScrollToForm();
                    }}
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap transition-colors ${
                      isTpa
                        ? 'bg-emerald-600 hover:bg-emerald-700'
                        : 'bg-sky-600 hover:bg-sky-700'
                    }`}
                  >
                    <UserPlus className="w-4 h-4 shrink-0" />
                    <span>{isTpa ? 'Daftar Santri TPA' : 'Daftar Murid RA'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setLightboxUnit(activePosterUnit)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <Maximize2
                    className={`w-4 h-4 shrink-0 ${isTpa ? 'text-emerald-600' : 'text-sky-600'}`}
                  />
                  <span>Lihat Poster Penuh</span>
                </button>
              </div>
            </div>
          </div>
        </section>
        {renderLightboxModal()}
      </>
    );
  }

  // =========================================================================
  // VARIANT 2: MAIN LOGIN PORTAL CARD (RA & TPA POSTERS -> DIRECTLY TO /ppdb)
  // =========================================================================
  if (variant === 'login-card') {
    const raEnabled = banners.ra.enabled;
    const tpaEnabled = banners.tpa.enabled;
    if (!raEnabled && !tpaEnabled) return null;

    if (raEnabled && tpaEnabled) {
      return (
        <>
          <section
            className={`rounded-3xl bg-white border border-sky-200/80 shadow-md shadow-sky-900/5 overflow-hidden ${className}`}
          >
            <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-sky-700">
                  Info Pendaftaran Siswa Baru · Klik Poster untuk Daftar
                </div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                  PPDB Online RA &amp; TPA Cendekia Nusantara Dibuka
                </h3>
              </div>
              {onOpenPpdb && (
                <button
                  type="button"
                  onClick={() => onOpenPpdb()}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                >
                  <UserPlus className="w-4 h-4 shrink-0" />
                  <span>Buka Formulir PPDB</span>
                  <ChevronRight className="w-4 h-4 shrink-0" />
                </button>
              )}
            </div>

            <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
              {/* Unit RA Brochure Card */}
              <div className="rounded-2xl border border-sky-200/90 bg-sky-50/40 overflow-hidden flex flex-col">
                <div className="p-3 sm:p-4 flex items-center justify-center bg-sky-50/70">
                  <button
                    type="button"
                    onClick={() => onOpenPpdb?.('RA')}
                    className="group relative block w-full max-w-[300px] rounded-xl overflow-hidden border border-sky-200 bg-white shadow-xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 transition-transform active:scale-[0.99]"
                    aria-label="Klik poster PPDB RA untuk mendaftar Unit RA"
                  >
                    <PosterImage
                      banner={banners.ra}
                      defaultAssetUrl={DEFAULT_PPDB_POSTER_ASSET_URL}
                      alt="Poster PPDB RA Cendekia Nusantara — Klik untuk mendaftar"
                    />
                  </button>
                </div>
                <div className="p-4 bg-white border-t border-sky-100 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-sky-700">Unit RA · PG, Kelompok A &amp; B</div>
                    <div className="text-sm font-bold text-slate-900 mt-0.5">
                      Pendaftaran Murid Baru RA Cendekia Nusantara
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {onOpenPpdb && (
                      <button
                        type="button"
                        onClick={() => onOpenPpdb('RA')}
                        className="min-h-[40px] flex-1 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                      >
                        <UserPlus className="w-3.5 h-3.5 shrink-0" />
                        <span>Daftar Unit RA</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setLightboxUnit('RA')}
                      className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                    >
                      <Maximize2 className="w-3.5 h-3.5 text-sky-600" />
                      <span>Perbesar</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Unit TPA Brochure Card */}
              <div className="rounded-2xl border border-emerald-200/90 bg-emerald-50/40 overflow-hidden flex flex-col">
                <div className="p-3 sm:p-4 flex items-center justify-center bg-emerald-50/70">
                  <button
                    type="button"
                    onClick={() => onOpenPpdb?.('TPA')}
                    className="group relative block w-full max-w-[300px] rounded-xl overflow-hidden border border-emerald-200 bg-white shadow-xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 transition-transform active:scale-[0.99]"
                    aria-label="Klik brosur PPDB TPA untuk mendaftar Unit TPA"
                  >
                    <PosterImage
                      banner={banners.tpa}
                      defaultAssetUrl={DEFAULT_PPDB_TPA_POSTER_ASSET_URL}
                      alt="Brosur Penerimaan Santri Baru TPA Cendekia Nusantara — Klik untuk mendaftar"
                    />
                  </button>
                </div>
                <div className="p-4 bg-white border-t border-emerald-100 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-emerald-700">Unit TPA · Senin – Jum&apos;at</div>
                    <div className="text-sm font-bold text-slate-900 mt-0.5">
                      Penerimaan Santri Baru TPA Cendekia Nusantara
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {onOpenPpdb && (
                      <button
                        type="button"
                        onClick={() => onOpenPpdb('TPA')}
                        className="min-h-[40px] flex-1 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                      >
                        <UserPlus className="w-3.5 h-3.5 shrink-0" />
                        <span>Daftar Unit TPA</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setLightboxUnit('TPA')}
                      className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                    >
                      <Maximize2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Perbesar</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>
          {renderLightboxModal()}
        </>
      );
    }

    // Single enabled poster fallback on Login screen (either RA only or TPA only)
    const singleUnit: SchoolUnit = tpaEnabled ? 'TPA' : 'RA';
    const isTpa = singleUnit === 'TPA';
    const singleBanner = isTpa ? banners.tpa : banners.ra;
    const defaultAsset = isTpa ? DEFAULT_PPDB_TPA_POSTER_ASSET_URL : DEFAULT_PPDB_POSTER_ASSET_URL;

    return (
      <>
        <section
          className={`rounded-3xl bg-white border shadow-md shadow-sky-900/5 overflow-hidden ${
            isTpa ? 'border-emerald-200/80' : 'border-sky-200/80'
          } ${className}`}
        >
          <div className="grid grid-cols-1 md:grid-cols-12 items-center">
            <div
              className={`md:col-span-5 p-3 sm:p-4 flex items-center justify-center ${
                isTpa ? 'bg-emerald-50/70' : 'bg-sky-50/70'
              }`}
            >
              <button
                type="button"
                onClick={() => onOpenPpdb?.(singleUnit)}
                className={`group relative block w-full max-w-[300px] rounded-2xl overflow-hidden border bg-white shadow-sm cursor-pointer focus:outline-none focus-visible:ring-2 transition-transform active:scale-[0.99] ${
                  isTpa
                    ? 'border-emerald-200 focus-visible:ring-emerald-500'
                    : 'border-sky-200 focus-visible:ring-sky-500'
                }`}
                aria-label={`Klik poster untuk membuka formulir PPDB ${singleUnit} Cendekia Nusantara`}
              >
                <PosterImage
                  banner={singleBanner}
                  defaultAssetUrl={defaultAsset}
                  alt={
                    isTpa
                      ? 'Brosur Penerimaan Santri Baru TPA Cendekia Nusantara — Klik untuk mendaftar'
                      : 'Poster PPDB RA Cendekia Nusantara — Klik untuk mendaftar'
                  }
                />
              </button>
            </div>

            <div className="md:col-span-7 p-5 sm:p-6 space-y-3.5">
              <div className={`text-xs font-semibold ${isTpa ? 'text-emerald-700' : 'text-sky-700'}`}>
                Info Pendaftaran Siswa Baru · Klik Poster untuk Daftar
              </div>
              <h3 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug text-balance">
                {isTpa
                  ? 'Penerimaan Santri Baru TPA Cendekia Nusantara Dibuka'
                  : 'Pendaftaran Murid Baru (PPDB) RA Cendekia Nusantara Dibuka'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {isTpa
                  ? 'Daftarkan calon santri Unit TPA Cendekia Nusantara (program mengaji, tahfidz, tajwid, fiqh & akhlaq) langsung secara online dari HP.'
                  : 'Daftarkan calon murid Unit RA (Kelompok PG, A, B) langsung dari HP tanpa perlu datang ke sekolah terlebih dahulu.'}
              </p>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {onOpenPpdb && (
                  <button
                    type="button"
                    onClick={() => onOpenPpdb(singleUnit)}
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap shadow-xs transition-colors ${
                      isTpa
                        ? 'bg-emerald-600 hover:bg-emerald-700'
                        : 'bg-sky-600 hover:bg-sky-700'
                    }`}
                  >
                    <UserPlus className="w-4 h-4 shrink-0" />
                    <span>{isTpa ? 'Daftar Santri TPA Online' : 'Daftar PPDB RA Online'}</span>
                    <ChevronRight className="w-4 h-4 shrink-0" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setLightboxUnit(singleUnit)}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <Maximize2
                    className={`w-3.5 h-3.5 ${isTpa ? 'text-emerald-600' : 'text-sky-600'}`}
                  />
                  <span>Perbesar Brosur</span>
                </button>
              </div>
            </div>
          </div>
        </section>
        {renderLightboxModal()}
      </>
    );
  }

  // =========================================================================
  // VARIANT 3: WALI MURID RA DASHBOARD CARD (DISCOUNT SIBLINGS PROMOTION)
  // =========================================================================
  if (variant === 'wali-ra-card') {
    if (!banners.ra.enabled) return null;
    return (
      <>
        <section
          className={`rounded-2xl bg-white border border-[#E6E1D6] shadow-xs overflow-hidden ${className}`}
        >
          <div className="grid grid-cols-1 md:grid-cols-12 items-center">
            <div className="md:col-span-5 bg-[#EEF3FA]/70 p-3.5 sm:p-4 flex items-center justify-center">
              <button
                type="button"
                onClick={() => setLightboxUnit('RA')}
                className="group relative block w-full max-w-[320px] rounded-xl overflow-hidden border border-[#C9D8EE] bg-white shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1B3B6F]"
                aria-label="Lihat Poster PPDB Promo Discount Siblings"
              >
                <PosterImage
                  banner={banners.ra}
                  defaultAssetUrl={DEFAULT_PPDB_POSTER_ASSET_URL}
                  alt="Poster PPDB RA Cendekia Nusantara — Promo Discount Siblings"
                />
                <span className="absolute bottom-2 right-2 px-2 py-1 rounded-lg bg-[#132B52]/80 text-white text-[11px] font-semibold inline-flex items-center gap-1">
                  <Maximize2 className="w-3 h-3" />
                  <span>Perbesar</span>
                </span>
              </button>
            </div>

            <div className="md:col-span-7 p-5 sm:p-6 space-y-3.5">
              <div className="text-xs font-semibold text-[#1B3B6F]">
                Program Khusus Keluarga RA · Promo Enrollment &amp; Discount Siblings
              </div>
              <h3 className="text-base sm:text-lg font-bold text-[#1A2E23] leading-snug text-balance">
                Daftarkan Adik Kandung di RA Cendekia Nusantara
              </h3>
              <p className="text-xs sm:text-sm text-[#5A655E] leading-relaxed">
                Manfaatkan program <strong>Discount Siblings</strong> untuk pendaftaran adik kandung pada <strong>Kelompok PG (Playgroup), Kelompok A, atau Kelompok B</strong>. Gunakan Nomor WhatsApp yang sama agar data kakak dan adik langsung terhubung dalam satu akun Portal Wali Murid.
              </p>
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {onOpenPpdb && (
                  <button
                    type="button"
                    onClick={() => onOpenPpdb('RA')}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#D96B27] hover:bg-[#BF5819] active:bg-[#A94C14] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shadow-sm shadow-[#D96B27]/20 transition-colors"
                  >
                    <UserPlus className="w-4 h-4 shrink-0" />
                    <span>Daftar Adik via PPDB Online</span>
                  </button>
                )}
                <a
                  href={buildWaHref(
                    DEFAULT_PPDB_WA_RA,
                    "Assalamu'alaikum Panitia PPDB RA Cendekia Nusantara. Saya wali murid RA ingin menanyakan informasi program Discount Siblings untuk pendaftaran adik kandung. Terima kasih."
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#EAF7F6] hover:bg-[#D5EFED] border border-[#B5E0DC] text-[#0F766E] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <MessageCircle className="w-4 h-4 shrink-0 text-[#0F766E]" />
                  <span>Tanya Panitia RA ({DEFAULT_PPDB_WA_RA})</span>
                </a>
              </div>
            </div>
          </div>
        </section>
        {renderLightboxModal()}
      </>
    );
  }

  // =========================================================================
  // VARIANT 4: WALI SANTRI TPA DASHBOARD CARD (PENDAFTARAN SANTRI BARU TPA)
  // =========================================================================
  if (!banners.tpa.enabled) return null;
  return (
    <>
      <section
        className={`rounded-2xl bg-white border border-[#E6E1D6] shadow-xs overflow-hidden ${className}`}
      >
        <div className="grid grid-cols-1 md:grid-cols-12 items-center">
          <div className="md:col-span-5 bg-[#EAF7F6]/75 p-3.5 sm:p-4 flex items-center justify-center">
            <button
              type="button"
              onClick={() => setLightboxUnit('TPA')}
              className="group relative block w-full max-w-[320px] rounded-xl overflow-hidden border border-[#B5E0DC] bg-white shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
              aria-label="Lihat Brosur Penerimaan Santri Baru TPA Cendekia Nusantara"
            >
              <PosterImage
                banner={banners.tpa}
                defaultAssetUrl={DEFAULT_PPDB_TPA_POSTER_ASSET_URL}
                alt="Brosur Penerimaan Santri Baru TPA Cendekia Nusantara"
              />
              <span className="absolute bottom-2 right-2 px-2 py-1 rounded-lg bg-[#0B4F4A]/80 text-white text-[11px] font-semibold inline-flex items-center gap-1">
                <Maximize2 className="w-3 h-3" />
                <span>Perbesar</span>
              </span>
            </button>
          </div>

          <div className="md:col-span-7 p-5 sm:p-6 space-y-3.5">
            <div className="text-xs font-semibold text-[#0F766E]">
              Penerimaan Santri Baru · Unit TPA Cendekia Nusantara
            </div>
            <h3 className="text-base sm:text-lg font-bold text-[#1A2E23] leading-snug text-balance">
              Daftarkan Adik atau Kerabat di TPA Cendekia Nusantara
            </h3>
            <p className="text-xs sm:text-sm text-[#5A655E] leading-relaxed">
              Program belajar mengaji <strong>Senin – Jum&apos;at</strong> (Baca Tulis Al-Qur&apos;an, Praktek Shalat, Aqidah &amp; Akhlaq, Fiqh, Tajwid, serta Tahfizul Qur&apos;an &amp; Hadits). Gunakan Nomor WhatsApp yang sama saat mendaftar adik agar data santri langsung terhubung dalam satu akun Portal Wali Santri.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {onOpenPpdb && (
                <button
                  type="button"
                  onClick={() => onOpenPpdb('TPA')}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#D96B27] hover:bg-[#BF5819] active:bg-[#A94C14] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shadow-sm shadow-[#D96B27]/20 transition-colors"
                >
                  <UserPlus className="w-4 h-4 shrink-0" />
                  <span>Daftar Santri Baru via PPDB</span>
                </button>
              )}
              <a
                href={buildWaHref(
                  DEFAULT_PPDB_WA_TPA,
                  "Assalamu'alaikum Panitia PPDB TPA Cendekia Nusantara (Panitia PPDB Demo). Saya wali santri TPA ingin menanyakan informasi pendaftaran santri baru. Terima kasih."
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#EAF7F6] hover:bg-[#D5EFED] border border-[#B5E0DC] text-[#0F766E] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <MessageCircle className="w-4 h-4 shrink-0 text-[#0F766E]" />
                <span>Panitia TPA ({DEFAULT_PPDB_WA_TPA})</span>
              </a>
            </div>
            <div className="text-[11px] text-[#5A655E] font-mono-num">
              Kontak Pengurus TPA: {DEFAULT_PPDB_WA_TPA} (Panitia PPDB TPA) · {DEFAULT_PPDB_WA_TPA_SECONDARY} (Sekretariat Yayasan)
            </div>
          </div>
        </div>
      </section>
      {renderLightboxModal()}
    </>
  );
};

// =====================================================================
// ADMIN SETTINGS CARD: BANNER POSTER PPDB (UNIT RA & UNIT TPA)
// =====================================================================

export const PpdbBannerAdminCard: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { banners, loading } = usePpdbBannersConfig();
  const [selectedUnit, setSelectedUnit] = useState<SchoolUnit>('RA');
  const [compressing, setCompressing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [compressionNote, setCompressionNote] = useState('');

  const isTpa = selectedUnit === 'TPA';
  const banner = isTpa ? banners.tpa : banners.ra;
  const defaultBanner = isTpa ? DEFAULT_PPDB_TPA_BANNER_CONFIG : DEFAULT_PPDB_BANNER_CONFIG;
  const unitLabel = isTpa ? 'Unit TPA' : 'Unit RA';

  const handleSelectUnitTab = (unit: SchoolUnit) => {
    setSelectedUnit(unit);
    setErrorMsg('');
    setSuccessMsg('');
    setCompressionNote('');
  };

  const handleToggleEnabled = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    setSaving(true);
    try {
      const { banner: next } = await updatePpdbBannerAdmin({
        unit: selectedUnit,
        enabled: !banner.enabled,
      });
      setSuccessMsg(
        next.enabled
          ? `Poster PPDB ${unitLabel} diaktifkan dan langsung tampil di halaman /ppdb, Portal Login, serta Dasbor Wali ${unitLabel}.`
          : `Poster PPDB ${unitLabel} dinonaktifkan dan disembunyikan dari halaman publik & Dasbor Wali ${unitLabel}.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : `Gagal mengubah status tampilan Poster PPDB ${unitLabel}.`
      );
    } finally {
      setSaving(false);
    }
  };

  const handleFileSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setErrorMsg('');
    setSuccessMsg('');
    setCompressionNote('');
    setCompressing(true);

    try {
      const compressed = await compressPpdbPosterInBrowser(file);
      setCompressionNote(
        `Dikompresi di browser (${compressed.width}×${compressed.height}px, kualitas 80%): ${formatFileSizeKB(compressed.originalSizeBytes)} → ${formatFileSizeKB(compressed.sizeBytes)}`
      );
      setCompressing(false);
      setSaving(true);
      await updatePpdbBannerAdmin({
        unit: selectedUnit,
        enabled: true,
        imageDataUrl: compressed.dataUrl,
        fileName: compressed.fileName,
      });
      setSuccessMsg(
        `Banner Poster PPDB ${unitLabel} berhasil diunggah ke Supabase Storage (menimpa file ${unitLabel} sebelumnya) dan langsung aktif.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : `Gagal mengunggah gambar poster PPDB ${unitLabel}.`
      );
    } finally {
      setCompressing(false);
      setSaving(false);
    }
  };

  const handleResetDefault = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    setCompressionNote('');
    setSaving(true);
    try {
      await updatePpdbBannerAdmin({
        unit: selectedUnit,
        resetToDefault: true,
        enabled: true,
      });
      setSuccessMsg(
        `Banner Poster PPDB ${unitLabel} dikembalikan ke brosur resmi bawaan ${isTpa ? 'TPA' : 'RA'} Cendekia Nusantara.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal mengembalikan poster bawaan.'
      );
    } finally {
      setSaving(false);
    }
  };

  const activeImgSrc = banner.imageUrl || defaultBanner.imageUrl;

  return (
    <section
      className={`rounded-2xl bg-white border border-[#E6E1D6] p-5 sm:p-6 space-y-4 shadow-sm ${className}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
              isTpa
                ? 'bg-[#EAF7F6] border-[#B5E0DC] text-[#0F766E]'
                : 'bg-[#EEF3FA] border-[#C9D8EE] text-[#1B3B6F]'
            }`}
          >
            <ImageIcon className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#1A2E23]">Banner Poster PPDB (RA &amp; TPA)</h3>
            <p className="text-xs text-[#5A655E] mt-0.5 leading-relaxed">
              Kelola brosur/poster PPDB masing-masing unit (JPG/PNG/WebP). Gambar otomatis dikompresi (maks lebar 1000px, kualitas 80%) dan menimpa file unit sebelumnya di Supabase Storage agar hemat kuota.
            </p>
          </div>
        </div>

        {/* Toggle Switch: Tampilkan Poster PPDB per Unit */}
        <button
          type="button"
          role="switch"
          aria-checked={banner.enabled}
          disabled={saving || compressing || loading}
          onClick={() => void handleToggleEnabled()}
          className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 transition-colors ${
            banner.enabled
              ? isTpa
                ? 'bg-[#EAF7F6] border-[#B5E0DC] text-[#0F766E] hover:bg-[#D5EFED]'
                : 'bg-[#EEF3FA] border-[#C9D8EE] text-[#1B3B6F] hover:bg-[#DFE9F7]'
              : 'bg-[#F9F7F2] border-[#E6E1D6] text-[#5A655E] hover:bg-[#EFEAE0]'
          }`}
        >
          {banner.enabled ? (
            <Eye className={`w-4 h-4 shrink-0 ${isTpa ? 'text-[#0F766E]' : 'text-[#1B3B6F]'}`} />
          ) : (
            <EyeOff className="w-4 h-4 text-[#5A655E] shrink-0" />
          )}
          <span>
            Tampilkan Poster {unitLabel}: {banner.enabled ? 'Aktif' : 'Nonaktif'}
          </span>
          <span
            aria-hidden="true"
            className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
              banner.enabled
                ? isTpa
                  ? 'bg-[#0F766E] justify-end'
                  : 'bg-[#1B3B6F] justify-end'
                : 'bg-[#C8C2B6] justify-start'
            }`}
          >
            <span className="w-4 h-4 rounded-full bg-white shadow-2xs block" />
          </span>
        </button>
      </div>

      {/* Unit Switcher Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#EFECE3] pb-3">
        <button
          type="button"
          onClick={() => handleSelectUnitTab('RA')}
          className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-2 transition-colors ${
            !isTpa
              ? 'bg-[#1B3B6F] border-[#1B3B6F] text-white shadow-sm'
              : 'bg-[#F9F7F2] border-[#E6E1D6] text-[#1A2E23] hover:bg-[#EEF3FA] hover:border-[#C9D8EE]'
          }`}
        >
          <GraduationCap className="w-4 h-4 shrink-0" />
          <span>Poster PPDB Unit RA</span>
          <span
            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${
              !isTpa
                ? 'bg-white/20 text-white'
                : banners.ra.enabled
                  ? 'bg-[#EEF3FA] text-[#1B3B6F]'
                  : 'bg-white text-[#5A655E]'
            }`}
          >
            {banners.ra.enabled ? 'Aktif' : 'Nonaktif'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectUnitTab('TPA')}
          className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-2 transition-colors ${
            isTpa
              ? 'bg-[#0F766E] border-[#0F766E] text-white shadow-sm'
              : 'bg-[#F9F7F2] border-[#E6E1D6] text-[#1A2E23] hover:bg-[#EAF7F6] hover:border-[#B5E0DC]'
          }`}
        >
          <BookOpen className="w-4 h-4 shrink-0" />
          <span>Poster PPDB Unit TPA</span>
          <span
            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${
              isTpa
                ? 'bg-white/20 text-white'
                : banners.tpa.enabled
                  ? 'bg-[#EAF7F6] text-[#0F766E]'
                  : 'bg-white text-[#5A655E]'
            }`}
          >
            {banners.tpa.enabled ? 'Aktif' : 'Nonaktif'}
          </span>
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800 flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="rounded-xl bg-[#EAF7F6] border border-[#B5E0DC] px-3.5 py-2.5 text-xs text-[#0F766E] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#0F766E] shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
        {/* Preview Thumbnail */}
        <div className="md:col-span-5 rounded-2xl bg-[#F9F7F2] border border-[#E6E1D6] p-3 flex flex-col items-center gap-2">
          <div className="w-full max-w-[260px] rounded-xl overflow-hidden border border-[#E6E1D6] bg-white">
            <img
              src={activeImgSrc}
              alt={`Pratinjau Banner Poster PPDB ${unitLabel}`}
              referrerPolicy="no-referrer"
              className={`w-full h-auto object-contain block transition-opacity ${
                banner.enabled ? 'opacity-100' : 'opacity-45 grayscale'
              }`}
            />
          </div>
          <div className="text-[11px] text-[#5A655E] text-center font-mono-num">
            {banner.hasCustomUpload
              ? `Tersimpan di Supabase Storage (${unitLabel})`
              : `Brosur Resmi Bawaan ${unitLabel}`}
            {typeof banner.sizeBytes === 'number'
              ? ` · ${formatFileSizeKB(banner.sizeBytes)}`
              : ''}
          </div>
        </div>

        {/* Upload & Info Controls */}
        <div className="md:col-span-7 space-y-4">
          <div className="rounded-xl bg-[#F9F7F2] border border-[#E6E1D6] p-4 space-y-2 text-xs text-[#5A655E]">
            <div className="font-bold text-[#1A2E23]">
              Lokasi Penampilan Poster {unitLabel} Saat Aktif
            </div>
            <p className="leading-relaxed">
              1. Bagian atas halaman pendaftaran publik{' '}
              <span className={`font-mono-num font-semibold ${isTpa ? 'text-[#0F766E]' : 'text-[#1B3B6F]'}`}>/ppdb</span> (otomatis tampil saat pendaftar memilih <strong>{unitLabel}</strong>)
              <br />
              2. Kartu info PPDB di halaman Portal Login utama (klik poster langsung menuju{' '}
              <span className={`font-mono-num font-semibold ${isTpa ? 'text-[#0F766E]' : 'text-[#1B3B6F]'}`}>/ppdb</span> dengan <strong>{unitLabel}</strong> terpilih)
              <br />
              3. Kartu informasi PPDB di Dasbor Wali {isTpa ? 'Santri' : 'Murid'} <strong>{unitLabel}</strong>
            </p>
            {banner.updatedAt && (
              <div className="text-[11px] text-[#5A655E] pt-1 border-t border-[#E6E1D6] font-mono-num">
                Terakhir diperbarui: {formatDateTimeDMY(banner.updatedAt)}
                {banner.updatedBy ? ` · oleh ${banner.updatedBy}` : ''}
              </div>
            )}
          </div>

          {compressionNote && (
            <div className={`text-[11px] font-mono-num ${isTpa ? 'text-[#0F766E]' : 'text-[#1B3B6F]'}`}>{compressionNote}</div>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <label
              className={`min-h-[42px] px-4 py-2 rounded-xl bg-[#D96B27] hover:bg-[#BF5819] active:bg-[#A94C14] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer shadow-sm shadow-[#D96B27]/20 transition-colors ${
                saving || compressing ? 'opacity-60 pointer-events-none' : ''
              }`}
            >
              {compressing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Mengompresi (maks 1000px)...</span>
                </>
              ) : saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Mengunggah ke Supabase...</span>
                </>
              ) : (
                <>
                  <ImagePlus className="w-4 h-4" />
                  <span>Unggah / Ganti Poster {unitLabel}</span>
                </>
              )}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                disabled={saving || compressing}
                onChange={(ev) => void handleFileSelected(ev)}
              />
            </label>

            {banner.hasCustomUpload && (
              <button
                type="button"
                disabled={saving || compressing}
                onClick={() => void handleResetDefault()}
                className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Poster Bawaan {unitLabel}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
