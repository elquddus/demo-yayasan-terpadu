import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronRight,
  Download,
  FileDown,
  GraduationCap,
  HelpCircle,
  Search,
  Users,
  X,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { USER_GUIDES, UserGuideRoleKey } from '../../data/userGuideData';
import { downloadUserGuidePdf, UserGuidePdfScope } from '../../utils/userGuidePdf';

interface UserGuideModalProps {
  open: boolean;
  onClose: () => void;
  defaultRole?: UserGuideRoleKey;
}

export const UserGuideModal: React.FC<UserGuideModalProps> = ({
  open,
  onClose,
  defaultRole = 'guru',
}) => {
  const { pushToast } = useSchool();
  const [activeRole, setActiveRole] = useState<UserGuideRoleKey>(defaultRole);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeChapterId, setActiveChapterId] = useState<string>('');
  const [downloadingScope, setDownloadingScope] = useState<UserGuidePdfScope | null>(null);
  const contentScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      setActiveRole(defaultRole);
      setSearchQuery('');
      setActiveChapterId(USER_GUIDES[defaultRole].chapters[0]?.id || '');
    }
  }, [open, defaultRole]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const activeGuide = USER_GUIDES[activeRole];

  const filteredChapters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeGuide.chapters;
    return activeGuide.chapters.filter((ch) => {
      const hay = [
        ch.title,
        ch.summary,
        ch.unitScope || '',
        ...ch.steps.map((s) => `${s.title} ${s.detail}`),
        ...(ch.tips || []),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [activeGuide, searchQuery]);

  const filteredFaqs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeGuide.faqs;
    return activeGuide.faqs.filter((faq) =>
      `${faq.question} ${faq.answer}`.toLowerCase().includes(q)
    );
  }, [activeGuide, searchQuery]);

  if (!open) return null;

  const handleSwitchRole = (nextRole: UserGuideRoleKey) => {
    setActiveRole(nextRole);
    setActiveChapterId(USER_GUIDES[nextRole].chapters[0]?.id || '');
    contentScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleJumpToChapter = (chapterId: string) => {
    setActiveChapterId(chapterId);
    const el = document.getElementById(`guide-section-${chapterId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleDownloadPdf = (scope: UserGuidePdfScope) => {
    setDownloadingScope(scope);
    try {
      const filename = downloadUserGuidePdf(scope);
      const label =
        scope === 'guru'
          ? 'Panduan Guru & Staf (.pdf)'
          : scope === 'wali'
            ? 'Panduan Wali Murid (.pdf)'
            : 'Panduan Lengkap Guru, Staf & Wali Murid (.pdf)';
      pushToast('Panduan PDF Diunduh', `${label} — ${filename}`, 'teal');
    } catch {
      pushToast(
        'Gagal Mengunduh PDF',
        'Terjadi kendala saat menyiapkan file PDF. Silakan coba lagi.',
        'amber'
      );
    } finally {
      window.setTimeout(() => setDownloadingScope(null), 400);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-[2px] p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-guide-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-5xl h-[92vh] sm:h-[88vh] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
        {/* Top Header */}
        <header className="px-3.5 sm:px-6 py-3 sm:py-4 border-b border-slate-200 flex items-center justify-between gap-2.5 sm:gap-4 shrink-0 bg-white">
          <div className="min-w-0 flex items-center gap-2.5 sm:gap-3">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="user-guide-modal-title"
                className="text-sm sm:text-lg font-bold text-slate-900 tracking-tight leading-tight"
              >
                Panduan Pengguna
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500 leading-snug">
                Yayasan Cendekia Nusantara · Unit RA &amp; TPA
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleDownloadPdf('all')}
              disabled={downloadingScope !== null}
              className="hidden lg:inline-flex min-h-[38px] px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <FileDown className="w-4 h-4 text-slate-500 shrink-0" />
              <span>PDF Lengkap</span>
            </button>
            <button
              type="button"
              onClick={() => handleDownloadPdf(activeRole)}
              disabled={downloadingScope !== null}
              aria-label={`Unduh PDF Panduan ${activeRole === 'guru' ? 'Guru' : 'Wali Murid'}`}
              className="inline-flex min-h-[36px] sm:min-h-[38px] px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="sm:hidden">PDF</span>
              <span className="hidden sm:inline">
                Unduh PDF {activeRole === 'guru' ? 'Guru' : 'Wali'}
              </span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup panduan"
              className="min-w-[36px] min-h-[36px] sm:min-w-[38px] sm:min-h-[38px] rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Role Switcher + Search Toolbar */}
        <div className="px-3.5 sm:px-6 py-2.5 sm:py-3 border-b border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 shrink-0">
          <div
            role="tablist"
            aria-label="Pilih panduan peran"
            className="grid grid-cols-2 sm:inline-flex items-center p-1 rounded-xl bg-slate-200/75 w-full sm:w-auto gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeRole === 'guru'}
              onClick={() => handleSwitchRole('guru')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                activeRole === 'guru'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5 shrink-0" />
              <span>Guru &amp; Staf</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeRole === 'wali'}
              onClick={() => handleSwitchRole('wali')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                activeRole === 'wali'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span>Wali Murid</span>
            </button>
          </div>

          <div className="relative w-full sm:max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari topik (presensi GPS, absensi, PIN, SPP)..."
              className="w-full min-h-[38px] pl-9 pr-8 py-1.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Hapus pencarian"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Body: 2-Column Desktop Reader */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {/* Desktop Chapter Sidebar */}
          <aside
            aria-label="Daftar Bab Panduan"
            className="hidden lg:flex w-64 shrink-0 border-r border-slate-200 bg-slate-50/50 flex-col overflow-y-auto p-4"
          >
            <p className="text-xs font-semibold text-slate-500 px-2 pb-2">
              Daftar Isi · {activeGuide.shortLabel}
            </p>
            <nav className="space-y-1">
              {activeGuide.chapters.map((ch) => {
                const isActive = activeChapterId === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => handleJumpToChapter(ch.id)}
                    className={`w-full text-left px-2.5 py-2 rounded-xl text-xs transition-colors flex items-start gap-2 cursor-pointer ${
                      isActive
                        ? 'bg-teal-50 text-teal-800 font-semibold'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
                    }`}
                  >
                    <span className="font-mono tabular-nums text-[11px] text-slate-400 pt-0.5 shrink-0">
                      {ch.number}
                    </span>
                    <span className="leading-snug">{ch.title}</span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => handleJumpToChapter('faq')}
                className={`w-full text-left px-2.5 py-2 rounded-xl text-xs transition-colors flex items-center gap-2 cursor-pointer ${
                  activeChapterId === 'faq'
                    ? 'bg-teal-50 text-teal-800 font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
                }`}
              >
                <HelpCircle className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>Tanya Jawab &amp; Solusi</span>
              </button>
            </nav>

            <div className="mt-auto pt-4 border-t border-slate-200 space-y-2">
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Unduh versi PDF untuk disimpan di HP atau dibagikan ke grup WhatsApp guru dan wali murid.
              </p>
              <button
                type="button"
                onClick={() => handleDownloadPdf('all')}
                className="w-full min-h-[38px] px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5 shrink-0" />
                <span>Unduh Gabungan (.pdf)</span>
              </button>
            </div>
          </aside>

          {/* Main Reading Pane */}
          <div
            ref={contentScrollRef}
            className="flex-1 min-w-0 overflow-y-auto px-4 sm:px-8 py-6 space-y-8 bg-white"
          >
            {/* Guide Intro */}
            <section className="pb-6 border-b border-slate-200">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-2">
                <span>{activeGuide.audience}</span>
                <span aria-hidden="true">·</span>
                <span>{activeGuide.chapters.length} Bab Panduan</span>
                <span aria-hidden="true">·</span>
                <span>Unit RA &amp; Unit TPA</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight text-balance">
                {activeGuide.title}
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed max-w-3xl">
                {activeGuide.subtitle}
              </p>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {activeGuide.quickHighlights.map((item, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-xs text-slate-700 leading-relaxed flex items-start gap-2"
                  >
                    <span className="font-mono tabular-nums text-[11px] font-semibold text-teal-700 shrink-0 pt-0.5">
                      0{idx + 1}
                    </span>
                    <span>{item}</span>
                  </div>
                ))}
              </div>

              {/* Mobile Quick Chapter Jump */}
              <div className="mt-4 lg:hidden">
                <label
                  htmlFor="mobile-guide-jump"
                  className="block text-xs font-semibold text-slate-600 mb-1.5"
                >
                  Lompat ke Bab:
                </label>
                <select
                  id="mobile-guide-jump"
                  value={activeChapterId}
                  onChange={(e) => handleJumpToChapter(e.target.value)}
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
                >
                  {activeGuide.chapters.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      Bab {ch.number} — {ch.title}
                    </option>
                  ))}
                  <option value="faq">Tanya Jawab &amp; Solusi Cepat</option>
                </select>
              </div>
            </section>

            {/* Chapters */}
            {filteredChapters.length === 0 && filteredFaqs.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <p className="text-sm font-semibold text-slate-700">
                  Tidak ada panduan yang cocok dengan &ldquo;{searchQuery}&rdquo;
                </p>
                <p className="text-xs text-slate-500">
                  Coba kata kunci lain seperti presensi, GPS, absensi, tabungan, SPP, kuitansi, PIN, atau WhatsApp.
                </p>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="mt-2 inline-flex min-h-[38px] px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Reset Pencarian
                </button>
              </div>
            ) : (
              <>
                <div className="space-y-8">
                  {filteredChapters.map((ch) => (
                    <article
                      key={ch.id}
                      id={`guide-section-${ch.id}`}
                      className="scroll-mt-4 pb-8 border-b border-slate-200 last:border-b-0"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h4 className="text-base sm:text-lg font-bold text-slate-900">
                          <span className="font-mono tabular-nums text-teal-700 mr-2">
                            {ch.number}.
                          </span>
                          {ch.title}
                        </h4>
                        {ch.unitScope && (
                          <span className="text-xs font-medium text-slate-500">
                            {ch.unitScope}
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                        {ch.summary}
                      </p>

                      <ol className="mt-4 space-y-3.5">
                        {ch.steps.map((step, sIdx) => (
                          <li
                            key={sIdx}
                            className="flex items-start gap-3 text-sm leading-relaxed"
                          >
                            <span className="w-6 h-6 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 font-mono tabular-nums text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                              {sIdx + 1}
                            </span>
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900">{step.title}</p>
                              <p className="mt-0.5 text-slate-600 text-[13px] leading-relaxed">
                                {step.detail}
                              </p>
                            </div>
                          </li>
                        ))}
                      </ol>

                      {ch.tips && ch.tips.length > 0 && (
                        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 space-y-1">
                          <p className="text-xs font-semibold text-amber-900">
                            Catatan Penting
                          </p>
                          <ul className="space-y-1 text-xs text-amber-900/90 leading-relaxed">
                            {ch.tips.map((tip, tIdx) => (
                              <li key={tIdx} className="flex items-start gap-2">
                                <ChevronRight className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                                <span>{tip}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </article>
                  ))}
                </div>

                {/* FAQ Section */}
                {filteredFaqs.length > 0 && (
                  <section
                    id="guide-section-faq"
                    className="scroll-mt-4 pt-2 pb-4 space-y-4"
                  >
                    <div>
                      <h4 className="text-base sm:text-lg font-bold text-slate-900">
                        Tanya Jawab &amp; Solusi Cepat
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Pertanyaan yang paling sering ditemui oleh {activeGuide.shortLabel}
                      </p>
                    </div>
                    <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-slate-50/40">
                      {filteredFaqs.map((faq, idx) => (
                        <div key={idx} className="p-4">
                          <p className="text-sm font-semibold text-slate-900">
                            {faq.question}
                          </p>
                          <p className="mt-1 text-[13px] text-slate-600 leading-relaxed">
                            {faq.answer}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </>
            )}
          </div>
        </div>

        {/* Footer Bar */}
        <footer className="px-4 sm:px-6 py-3 border-t border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <p className="text-xs text-slate-500">
            Format PDF siap cetak (A4) · Dapat dibagikan langsung melalui WhatsApp
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleDownloadPdf('guru')}
              disabled={downloadingScope !== null}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              PDF Guru
            </button>
            <button
              type="button"
              onClick={() => handleDownloadPdf('wali')}
              disabled={downloadingScope !== null}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              PDF Wali Murid
            </button>
            <button
              type="button"
              onClick={() => handleDownloadPdf('all')}
              disabled={downloadingScope !== null}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              PDF Lengkap
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
};
