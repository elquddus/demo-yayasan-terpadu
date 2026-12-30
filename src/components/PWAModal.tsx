import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  ImagePlus,
  Laptop,
  Loader2,
  PlusSquare,
  RotateCcw,
  Share,
  Smartphone,
  Tablet,
  WifiOff,
  X,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { compressImageUnder100KB, formatFileSizeKB } from '../utils/imageCompression';

export const TPA_LOGO_SRC = '/logo-cendekia.jpg';
export const FOUNDATION_LOGO_SRC = '/logo-cendekia.jpg';

export const SchoolEmblem: React.FC<{
  className?: string;
  editable?: boolean;
  unit?: 'RA' | 'TPA' | 'ALL';
  srcOverride?: string;
}> = ({ className = 'w-9 h-9', editable = false, unit, srcOverride }) => {
  const { managementPhotos, updateSchoolLogo, pushToast } = useSchool();
  const [showLogoModal, setShowLogoModal] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const isTPA = unit === 'TPA';
  const customLogo = managementPhotos?.schoolLogo;
  const logoSrc = srcOverride || (isTPA ? TPA_LOGO_SRC : customLogo || FOUNDATION_LOGO_SRC);
  const logoAlt = srcOverride
    ? 'Logo Resmi Lembaga Pendidikan Cendekia Nusantara'
    : isTPA
      ? 'Logo Resmi TPA Cendekia Nusantara'
      : 'Logo Resmi RA Cendekia Nusantara';
  const isOfficialHexLogo = Boolean(srcOverride) || isTPA || !customLogo;
  const imgFitClass = isOfficialHexLogo
    ? 'object-contain bg-white p-0.5 border border-emerald-100/90'
    : 'object-cover';

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      pushToast('Format Tidak Didukung', 'Pilih file gambar logo (PNG, JPG, WebP, atau SVG).', 'amber');
      return;
    }
    setIsCompressing(true);
    try {
      const result = await compressImageUnder100KB(file, {
        squareCrop: false,
        maxDimension: 360,
        maxBytes: 90 * 1024,
      });
      updateSchoolLogo(result.dataUrl, result.sizeBytes);
      setShowLogoModal(false);
    } catch {
      pushToast(
        'Gagal Memproses Logo',
        `Silakan pilih gambar lain (${formatFileSizeKB(file.size)}).`,
        'amber'
      );
    } finally {
      setIsCompressing(false);
    }
  };

  if (!editable || isTPA) {
    return (
      <img
        src={logoSrc}
        alt={logoAlt}
        className={`${className} rounded-xl ${imgFitClass} shrink-0 shadow-sm`}
      />
    );
  }

  return (
    <>
      <img
        src={logoSrc}
        alt={logoAlt}
        role="button"
        tabIndex={0}
        title="Klik untuk mengedit atau mengganti logo sekolah"
        onClick={() => setShowLogoModal(true)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setShowLogoModal(true);
          }
        }}
        className={`${className} rounded-xl ${imgFitClass} shrink-0 shadow-sm cursor-pointer hover:ring-2 hover:ring-sky-400 transition-all`}
      />

      {showLogoModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-school-logo-title"
          onClick={() => setShowLogoModal(false)}
        >
          <div
            className="w-full sm:max-w-sm rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4 pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3
                  id="edit-school-logo-title"
                  className="text-base font-bold text-slate-900"
                >
                  Edit / Ganti Logo Sekolah
                </h3>
                <p className="text-xs text-slate-500">
                  Otomatis dikompres &lt; 100 KB &amp; tersinkron real-time ke semua portal.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowLogoModal(false)}
                aria-label="Tutup dialog edit logo"
                className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 flex flex-col items-center justify-center gap-2">
              <img
                src={logoSrc}
                alt="Pratinjau Logo Sekolah"
                className="w-20 h-20 rounded-2xl object-cover border border-slate-200 bg-white shadow-sm"
              />
              <span className="text-[11px] font-medium text-slate-500">
                {customLogo ? 'Logo Kustom Aktif' : 'Logo Default RA Cendekia Nusantara'}
              </span>
            </div>

            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />

            <div className="space-y-2">
              <button
                type="button"
                disabled={isCompressing}
                onClick={() => inputRef.current?.click()}
                className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 disabled:bg-slate-300 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors"
              >
                {isCompressing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ImagePlus className="w-4 h-4" />
                )}
                <span>
                  {isCompressing ? 'Memproses Gambar...' : 'Pilih / Unggah Logo Baru'}
                </span>
              </button>

              {customLogo && (
                <button
                  type="button"
                  disabled={isCompressing}
                  onClick={() => {
                    updateSchoolLogo(undefined);
                    setShowLogoModal(false);
                  }}
                  className="w-full min-h-[40px] px-4 py-2 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Kembalikan ke Logo Default</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowLogoModal(false)}
                className="w-full min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-medium text-white shadow-lg">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Mode Offline — Menampilkan data tersimpan di perangkat</span>
    </div>
  );
};

interface PWAModalProps {
  open: boolean;
  onClose: () => void;
}

export const PWAInstallModal: React.FC<PWAModalProps> = ({ open, onClose }) => {
  const {
    canPromptNative,
    isInstalled,
    isInAppBrowser,
    isWhatsAppBrowser,
    inAppBrowserName,
    chromeIntentUrl,
    platform,
    installNative,
  } = usePWAInstall();
  const [activeTab, setActiveTab] = useState<'android' | 'ios' | 'ipad' | 'desktop'>(platform);
  const [justInstalled, setJustInstalled] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    if (open) {
      setActiveTab(platform);
      setCopiedUrl(false);
    }
  }, [open, platform]);

  if (!open) return null;

  const handleNativeInstall = async () => {
    const accepted = await installNative();
    if (accepted) {
      setJustInstalled(true);
    }
  };

  const handleCopyAppLink = async () => {
    if (typeof window === 'undefined') return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2500);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-modal-title"
    >
      <div className="w-full sm:max-w-lg rounded-2xl bg-white border border-[#E6E1D6] shadow-2xl overflow-hidden pb-safe">
        <div className="bg-gradient-to-r from-[#152E58] via-[#1B3B6F] to-[#132B52] bg-islamic-pattern-dark border-b-2 border-[#C59B27] px-6 py-5 text-white flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <img
              src="/pwa-192x192.png"
              alt="Ikon Aplikasi Cendekia Nusantara"
              className="w-12 h-12 rounded-xl bg-white/10 border border-[#D4AF37]/60 shadow-sm object-cover"
            />
            <div>
              <h2 id="pwa-modal-title" className="font-serif-brand text-base sm:text-lg font-bold leading-snug text-white">
                Install Cendekia Nusantara
              </h2>
              <p className="text-xs text-[#E8D59C] mt-0.5">
                Aplikasi Penuh (WebAPK) · Tanpa Lencana Logo Browser
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Tutup panduan instalasi"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-white/80 hover:text-white hover:bg-white/15 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {isInAppBrowser && !isInstalled && (
            <div className="rounded-xl bg-[#FDF7E7] border border-[#E5C878] p-4 space-y-3 text-[#1A2E23]">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-[#D96B27] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-sm font-bold text-[#0B5E58]">
                    {isWhatsAppBrowser
                      ? 'Dibuka dari Browser Dalam WhatsApp'
                      : `Dibuka dari ${inAppBrowserName || 'Browser Dalam Aplikasi'}`}
                  </p>
                  <p className="text-xs text-[#4A554E] leading-relaxed">
                    Browser bawaan WhatsApp tidak mendukung instalasi penuh (WebAPK). Buka halaman ini di{' '}
                    <strong>Google Chrome</strong> terlebih dahulu agar aplikasi terpasang penuh tanpa logo Chrome kecil di pojok ikon:
                  </p>
                </div>
              </div>
              <ol className="text-xs text-[#1A2E23] space-y-1.5 list-decimal list-inside pl-1">
                <li>
                  Ketuk ikon <strong>titik tiga (⋮)</strong> di pojok kanan atas layar WhatsApp.
                </li>
                <li>
                  Pilih <strong>Buka di Chrome</strong> (<em>Open in Chrome</em>).
                </li>
                <li>
                  Setelah terbuka di Google Chrome, ketuk tombol <strong>Install Aplikasi di Perangkat Ini</strong>.
                </li>
              </ol>
              <div className="flex flex-wrap gap-2 pt-1">
                {chromeIntentUrl && (
                  <a
                    href={chromeIntentUrl}
                    className="flex-1 min-h-[40px] px-3.5 py-2 rounded-xl bg-[#1B3B6F] hover:bg-[#152E58] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors shadow-xs"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    <span>Buka di Google Chrome</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => void handleCopyAppLink()}
                  className="flex-1 min-h-[40px] px-3.5 py-2 rounded-xl bg-white hover:bg-[#F9F7F2] border border-[#D8C58E] text-[#0B5E58] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                >
                  {copiedUrl ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                      <span>Tautan Tersalin!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 shrink-0" />
                      <span>Salin Tautan</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {isInstalled || justInstalled ? (
            <div className="rounded-xl bg-[#EAF7F6] border border-[#B5E0DC] p-4 flex items-center gap-3 text-[#0B5E58]">
              <CheckCircle2 className="w-5 h-5 text-[#0F766E] shrink-0" />
              <div className="text-sm">
                <p className="font-semibold">Aplikasi Sudah Terpasang</p>
                <p className="text-xs text-[#0F766E] mt-0.5">
                  Aplikasi <strong>Cendekia Nusantara</strong> siap dijalankan langsung dari layar utama perangkat Anda.
                </p>
              </div>
            </div>
          ) : canPromptNative && !isInAppBrowser ? (
            <div className="rounded-xl bg-[#EEF3FA] border border-[#C9D8EE] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-[#1B3B6F]">
                  Siap Install Penuh (WebAPK)
                </p>
                <p className="text-xs text-[#4A554E] mt-0.5">
                  Klik tombol di samping untuk memasang ikon resmi Cendekia Nusantara langsung ke layar utama tanpa logo browser.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleNativeInstall()}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#D96B27] hover:bg-[#BF5819] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shrink-0 transition-colors shadow-sm"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>Install Aplikasi di Perangkat Ini</span>
              </button>
            </div>
          ) : null}

          <div>
            <p className="text-xs font-medium text-[#5A655E] mb-2.5">
              Panduan Instalasi Aplikasi Penuh per Perangkat:
            </p>
            <div className="grid grid-cols-4 gap-1.5 p-1 bg-[#F4F1E8] border border-[#E6E1D6] rounded-xl">
              {[
                { id: 'android', label: 'Android', icon: Smartphone },
                { id: 'ios', label: 'iPhone', icon: Smartphone },
                { id: 'ipad', label: 'iPad', icon: Tablet },
                { id: 'desktop', label: 'Desktop', icon: Laptop },
              ].map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id as typeof activeTab)}
                    className={`min-h-[40px] px-2 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#1B3B6F] text-white shadow-sm'
                        : 'text-[#5A655E] hover:text-[#1A2E23]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-[#E6E1D6] bg-[#F9F7F2] p-4 space-y-3 text-sm text-[#1A2E23]">
            {activeTab === 'android' && (
              <div className="space-y-3">
                <p className="text-xs rounded-lg bg-white border border-[#E6E1D6] px-3 py-2 text-[#4A554E] leading-relaxed">
                  <strong className="text-[#1B3B6F]">Catatan pengguna WhatsApp:</strong> Jika membuka tautan langsung dari chat WhatsApp, ketuk menu <strong>titik tiga (⋮)</strong> di kanan atas lalu pilih <strong>Buka di Chrome</strong> terlebih dahulu agar terpasang sebagai aplikasi penuh (bukan shortcut browser).
                </p>
                <ol className="space-y-2.5 list-decimal list-inside">
                  <li>
                    Pastikan halaman ini dibuka di aplikasi <strong>Google Chrome</strong> Android.
                  </li>
                  <li>
                    Ketuk tombol <strong>Install Aplikasi di Perangkat Ini</strong>, atau ketuk menu <strong>titik tiga (⋮)</strong> di pojok kanan atas Chrome.
                  </li>
                  <li>
                    Pilih <strong>Install aplikasi</strong> (<em>Install app</em>) — bukan sekadar buat pintasan.
                  </li>
                  <li>
                    Konfirmasi <strong>Install</strong> — ikon biru navy <strong>Cendekia Nusantara</strong> akan terpasang penuh di layar utama tanpa logo Chrome.
                  </li>
                </ol>
              </div>
            )}
            {activeTab === 'ios' && (
              <ol className="space-y-2.5 list-decimal list-inside">
                <li>
                  Pastikan halaman dibuka melalui browser <strong>Safari</strong> di iPhone (jika dari WhatsApp, ketuk ikon Safari di pojok kanan bawah terlebih dahulu).
                </li>
                <li>
                  Ketuk ikon <strong className="inline-flex items-center gap-1">Bagikan / Share <Share className="w-3.5 h-3.5 text-[#1B3B6F] inline" /></strong> di bilah bawah Safari.
                </li>
                <li>
                  Gulir ke bawah lalu pilih <strong className="inline-flex items-center gap-1">Tambah ke Layar Utama <PlusSquare className="w-3.5 h-3.5 text-[#1B3B6F] inline" /></strong>.
                </li>
                <li>
                  Ketuk <strong>Tambah</strong> di pojok kanan atas untuk menyimpan aplikasi.
                </li>
              </ol>
            )}
            {activeTab === 'ipad' && (
              <ol className="space-y-2.5 list-decimal list-inside">
                <li>
                  Buka halaman melalui browser <strong>Safari</strong> di iPadOS.
                </li>
                <li>
                  Ketuk ikon <strong className="inline-flex items-center gap-1">Share <Share className="w-3.5 h-3.5 text-[#1B3B6F] inline" /></strong> di bagian kanan bilah alamat atas.
                </li>
                <li>
                  Pilih <strong>Add to Home Screen / Tambah ke Layar Utama</strong>.
                </li>
                <li>
                  Aplikasi akan tampil penuh (standalone) layaknya aplikasi iPad asli.
                </li>
              </ol>
            )}
            {activeTab === 'desktop' && (
              <ol className="space-y-2.5 list-decimal list-inside">
                <li>
                  Gunakan <strong>Google Chrome</strong> atau <strong>Microsoft Edge</strong> di Laptop/PC.
                </li>
                <li>
                  Klik ikon <strong>Install (+)</strong> di sisi kanan bilah alamat URL browser, atau buka menu titik tiga → <em>Simpan dan bagikan</em> → <em>Install halaman sebagai aplikasi</em>.
                </li>
                <li>
                  Aplikasi dapat disematkan di Taskbar Windows maupun Dock macOS.
                </li>
              </ol>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#0B5E58] hover:bg-[#0F766E] text-white text-sm font-semibold transition-colors"
          >
            Mengerti, Tutup Panduan
          </button>
        </div>
      </div>
    </div>
  );
};

export const PWAInstallTriggerButton: React.FC<{
  compact?: boolean;
  menuItem?: boolean;
  onOpenModal: () => void;
}> = ({ compact = false, menuItem = false, onOpenModal }) => {
  const { canPromptNative, isInstalled, isInAppBrowser, installNative } = usePWAInstall();

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInAppBrowser) {
      onOpenModal();
      return;
    }
    if (canPromptNative) {
      await installNative();
      return;
    }
    onOpenModal();
  };

  if (menuItem) {
    return (
      <button
        type="button"
        role="menuitem"
        onClick={() => void handleClick()}
        aria-label="Install Aplikasi di Perangkat Ini"
        className="w-full min-h-[44px] px-2.5 py-2 rounded-xl hover:bg-[#F9F7F2] active:bg-[#F3EFE2] flex items-center gap-3 text-left transition-colors group cursor-pointer"
      >
        <span className="w-8 h-8 rounded-lg bg-[#EEF3FA] text-[#1B3B6F] group-hover:bg-[#DCE7F7] flex items-center justify-center shrink-0 transition-colors">
          <Download className="w-4 h-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-semibold text-[#1A2E23] group-hover:text-[#1B3B6F] leading-tight truncate">
            Install Aplikasi di Perangkat Ini
          </span>
          <span className="block text-[11px] text-[#5A655E] leading-tight mt-0.5 truncate">
            {isInAppBrowser
              ? 'Buka di Google Chrome terlebih dahulu'
              : canPromptNative
                ? 'Pasang langsung sebagai aplikasi penuh'
                : 'Akses cepat dari layar utama'}
          </span>
        </span>
        <ChevronRight className="w-4 h-4 text-[#9AA59F] group-hover:text-[#1B3B6F] group-hover:translate-x-0.5 transition-all shrink-0" />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => void handleClick()}
      aria-label="Install Aplikasi di Perangkat Ini"
      title="Install Aplikasi di Perangkat Ini"
      className={`rounded-xl font-bold transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
        compact
          ? 'min-w-[36px] min-h-[36px] sm:min-h-[38px] px-2.5 sm:px-3 py-1.5 text-xs bg-[#F4EFE0] text-[#0B5E58] border border-[#DFD2AE] hover:bg-[#ECE4CE]'
          : 'w-full min-h-[40px] px-3.5 py-2.5 text-xs bg-[#D96B27] text-white hover:bg-[#BF5819] shadow-sm'
      }`}
    >
      <Download className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
      {compact ? (
        <span className="hidden sm:inline">Install App</span>
      ) : (
        <span>Install Aplikasi di Perangkat Ini</span>
      )}
    </button>
  );
};
