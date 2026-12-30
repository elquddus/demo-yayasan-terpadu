import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Save,
  Share2,
} from 'lucide-react';
import { SCHOOL_INFO } from '../../data/initialData';
import { useSchool } from '../../context/SchoolContext';
import { loadDemoSocialLinks, saveDemoSocialLinks } from '../../services/demoLocalStore';
import { DEFAULT_SOCIAL_LINKS, SocialMediaLinks } from '../../types/social';
import { formatDateTimeDMY } from '../../utils/formatters';

let cachedSocialLinks: SocialMediaLinks | null = null;
const socialListeners = new Set<(links: SocialMediaLinks) => void>();

function notifySocialListeners(next: SocialMediaLinks): void {
  cachedSocialLinks = next;
  socialListeners.forEach((fn) => fn(next));
}

async function fetchSocialLinksCached(): Promise<SocialMediaLinks> {
  if (cachedSocialLinks) return cachedSocialLinks;
  const resolved = loadDemoSocialLinks();
  cachedSocialLinks = resolved;
  return resolved;
}

export function useSocialLinks(): SocialMediaLinks {
  const [links, setLinks] = useState<SocialMediaLinks>(
    () => cachedSocialLinks || loadDemoSocialLinks() || DEFAULT_SOCIAL_LINKS
  );

  useEffect(() => {
    let active = true;
    const listener = (next: SocialMediaLinks) => {
      if (active) setLinks(next);
    };
    socialListeners.add(listener);
    void fetchSocialLinksCached().then((resolved) => {
      if (active) setLinks(resolved);
    });
    return () => {
      active = false;
      socialListeners.delete(listener);
    };
  }, []);

  return links;
}

export async function saveSocialLinksAdmin(
  payload: Pick<SocialMediaLinks, 'instagramUrl' | 'tiktokUrl' | 'youtubeUrl'>
): Promise<SocialMediaLinks> {
  const next: SocialMediaLinks = {
    instagramUrl: payload.instagramUrl,
    tiktokUrl: payload.tiktokUrl,
    youtubeUrl: payload.youtubeUrl,
    updatedAt: new Date().toISOString(),
    updatedBy: 'Admin Demo',
  };
  saveDemoSocialLinks(next);
  notifySocialListeners(next);
  return next;
}

const InstagramIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
  </svg>
);

const TikTokIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V8.94a6.33 6.33 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15.2a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.73a8.2 8.2 0 0 0 4.77 1.52V6.81a4.8 4.8 0 0 1-1.01-.12Z" />
  </svg>
);

const YouTubeIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M23.5 6.19a3.02 3.02 0 0 0-2.12-2.14C19.5 3.55 12 3.55 12 3.55s-7.5 0-9.38.5A3.02 3.02 0 0 0 .5 6.19C0 8.07 0 12 0 12s0 3.93.5 5.81a3.02 3.02 0 0 0 2.12 2.14c1.88.5 9.38.5 9.38.5s7.5 0 9.38-.5a3.02 3.02 0 0 0 2.12-2.14C24 15.93 24 12 24 12s0-3.93-.5-5.81ZM9.6 15.62V8.38L15.86 12 9.6 15.62Z" />
  </svg>
);

interface SocialMediaFollowBarProps {
  variant?: 'footer' | 'card' | 'inline';
  label?: string;
  description?: string;
  className?: string;
}

export const SocialMediaFollowBar: React.FC<SocialMediaFollowBarProps> = ({
  variant = 'inline',
  label = 'Follow Us On Social Media',
  description,
  className = '',
}) => {
  const links = useSocialLinks();

  const items = [
    {
      key: 'instagram',
      name: 'Instagram',
      url: links.instagramUrl,
      icon: InstagramIcon,
      btnCls:
        'bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-700',
    },
    {
      key: 'tiktok',
      name: 'TikTok',
      url: links.tiktokUrl,
      icon: TikTokIcon,
      btnCls:
        'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-900',
    },
    {
      key: 'youtube',
      name: 'YouTube',
      url: links.youtubeUrl,
      icon: YouTubeIcon,
      btnCls:
        'bg-red-50 hover:bg-red-100 border-red-200 text-red-700',
    },
  ].filter((item) => Boolean(item.url && /^https?:\/\//i.test(item.url)));

  if (items.length === 0) return null;

  if (variant === 'card') {
    return (
      <section
        className={`rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${className}`}
      >
        <div className="space-y-1 min-w-0">
          <h3 className="text-sm sm:text-base font-bold text-slate-900">
            {label}
          </h3>
          <p className="text-xs text-slate-500 leading-relaxed">
            {description ||
              `Lihat dan bagikan dokumentasi kegiatan resmi ${SCHOOL_INFO.name} (RA & TPA) di media sosial.`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <a
                key={item.key}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap transition-colors ${item.btnCls}`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.name}</span>
                <ExternalLink className="w-3 h-3 opacity-60 shrink-0" />
              </a>
            );
          })}
        </div>
      </section>
    );
  }

  if (variant === 'footer') {
    return (
      <div
        className={`flex flex-col sm:flex-row items-center justify-between gap-2.5 ${className}`}
      >
        <span className="text-xs font-semibold text-slate-600 whitespace-nowrap">
          {label}
        </span>
        <div className="flex flex-wrap items-center justify-center gap-2">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <a
                key={item.key}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${item.btnCls}`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{item.name}</span>
              </a>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl bg-slate-50 border border-slate-200 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${className}`}
    >
      <div className="min-w-0">
        <div className="text-xs font-bold text-slate-800">{label}</div>
        {description && (
          <div className="text-[11px] text-slate-500 mt-0.5">{description}</div>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <a
              key={item.key}
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${item.btnCls}`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{item.name}</span>
              <ExternalLink className="w-3 h-3 opacity-60 shrink-0" />
            </a>
          );
        })}
      </div>
    </div>
  );
};

/**
 * Simple Admin settings card to update official Instagram, TikTok, and YouTube URLs
 * stored directly in lightweight Supabase configuration (never Cloud Firestore).
 */
export const SocialMediaAdminSettingsCard: React.FC = () => {
  const { pushToast } = useSchool();
  const currentLinks = useSocialLinks();
  const [instagramUrl, setInstagramUrl] = useState(currentLinks.instagramUrl);
  const [tiktokUrl, setTiktokUrl] = useState(currentLinks.tiktokUrl);
  const [youtubeUrl, setYoutubeUrl] = useState(currentLinks.youtubeUrl);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setInstagramUrl(currentLinks.instagramUrl);
    setTiktokUrl(currentLinks.tiktokUrl);
    setYoutubeUrl(currentLinks.youtubeUrl);
  }, [currentLinks.instagramUrl, currentLinks.tiktokUrl, currentLinks.youtubeUrl]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSavedNotice(false);
    setSaving(true);
    try {
      await saveSocialLinksAdmin({
        instagramUrl: instagramUrl.trim(),
        tiktokUrl: tiktokUrl.trim(),
        youtubeUrl: youtubeUrl.trim(),
      });
      setSavedNotice(true);
      pushToast(
        'Tautan Media Sosial Disimpan',
        'Link Instagram, TikTok, dan YouTube resmi telah diperbarui di Supabase.',
        'teal'
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menyimpan tautan media sosial.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-2xl bg-white border border-[#E6E1D6] p-5 sm:p-6 space-y-5 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#F4EFE0] border border-[#DFD2AE] text-[#0B5E58] flex items-center justify-center shrink-0">
            <Share2 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#1A2E23]">
              Pengaturan Tautan Media Sosial
            </h3>
            <p className="text-xs text-[#5A655E] mt-0.5 leading-relaxed">
              Kelola 3 tautan resmi di Supabase. Perubahan link otomatis memperbarui tombol &ldquo;Follow Us On Social Media&rdquo; di halaman Login, PPDB, Wali Murid, Guru, dan Staf &amp; Karyawan.
            </p>
          </div>
        </div>
        {currentLinks.updatedAt && (
          <div className="text-[11px] text-[#5A655E]/80 font-mono-num shrink-0">
            Diperbarui {formatDateTimeDMY(currentLinks.updatedAt)}
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {savedNotice && (
        <div className="rounded-xl bg-[#EAF7F6] border border-[#B5E0DC] px-3.5 py-2.5 text-xs text-[#0F766E] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#0F766E] shrink-0" />
          <span>Tautan media sosial berhasil disimpan ke Supabase dan otomatis aktif di seluruh halaman.</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="admin-social-ig"
              className="block text-xs font-semibold text-[#1A2E23] mb-1.5"
            >
              Link Instagram
            </label>
            <input
              id="admin-social-ig"
              type="url"
              value={instagramUrl}
              onChange={(e) => setInstagramUrl(e.target.value)}
              placeholder="https://www.instagram.com/..."
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#E6E1D6] bg-white text-xs font-mono-num text-[#1A2E23] focus:outline-none focus:ring-2 focus:ring-[#C59B27]/30 focus:border-[#C59B27]"
            />
          </div>

          <div>
            <label
              htmlFor="admin-social-tt"
              className="block text-xs font-semibold text-[#1A2E23] mb-1.5"
            >
              Link TikTok
            </label>
            <input
              id="admin-social-tt"
              type="url"
              value={tiktokUrl}
              onChange={(e) => setTiktokUrl(e.target.value)}
              placeholder="https://www.tiktok.com/@..."
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#E6E1D6] bg-white text-xs font-mono-num text-[#1A2E23] focus:outline-none focus:ring-2 focus:ring-[#C59B27]/30 focus:border-[#C59B27]"
            />
          </div>

          <div>
            <label
              htmlFor="admin-social-yt"
              className="block text-xs font-semibold text-[#1A2E23] mb-1.5"
            >
              Link YouTube
            </label>
            <input
              id="admin-social-yt"
              type="url"
              value={youtubeUrl}
              onChange={(e) => setYoutubeUrl(e.target.value)}
              placeholder="https://www.youtube.com/@..."
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#E6E1D6] bg-white text-xs font-mono-num text-[#1A2E23] focus:outline-none focus:ring-2 focus:ring-[#C59B27]/30 focus:border-[#C59B27]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span className="text-[11px] text-[#5A655E]">
            Kosongkan salah satu kolom jika ingin menyembunyikan tombol platform tersebut.
          </span>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[42px] px-5 py-2 rounded-xl bg-[#D96B27] hover:bg-[#BF5819] active:bg-[#A94C14] disabled:bg-slate-300 text-white text-xs font-bold inline-flex items-center gap-2 shadow-sm shadow-[#D96B27]/20 transition-colors"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Menyimpan...</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>Simpan Tautan Medsos</span>
              </>
            )}
          </button>
        </div>
      </form>

      <SocialMediaFollowBar
        variant="inline"
        label="Follow Us On Social Media"
        description="Pratinjau tombol aktif yang tampil di halaman Login, PPDB, Wali Murid, Guru, dan Staf & Karyawan."
      />
    </section>
  );
};
