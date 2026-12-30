import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Eye,
  EyeOff,
  GraduationCap,
  Info,
  KeyRound,
  Lock,
  Phone,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { SCHOOL_INFO } from '../../data/initialData';
import { SocialMediaFollowBar } from '../common/SocialMediaFollowBar';
import { LiveDateBadge } from '../LiveDateBadge';
import type { SchoolUnit } from '../../types/school';

type LoginTab = 'wali' | 'staff';

interface LoginScreenProps {
  onOpenPWAModal?: () => void;
  onOpenPpdb?: (unit?: SchoolUnit) => void;
}

interface SixDigitPinInputProps {
  idPrefix: string;
  value: string;
  onChange: (nextVal: string) => void;
  showPin: boolean;
  onToggleShow: () => void;
  disabled?: boolean;
}

const SixDigitPinInput: React.FC<SixDigitPinInputProps> = ({
  idPrefix,
  value,
  onChange,
  showPin,
  onToggleShow,
  disabled = false,
}) => {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] || '');

  const focusBox = (index: number) => {
    const clamped = Math.max(0, Math.min(5, index));
    const el = inputRefs.current[clamped];
    if (el) {
      el.focus();
      el.select();
    }
  };

  const handleDigitChange = (index: number, raw: string) => {
    const clean = raw.replace(/\D/g, '');
    if (!clean) {
      const nextArr = [...digits];
      nextArr[index] = '';
      onChange(nextArr.join('').slice(0, 6));
      return;
    }

    if (clean.length > 1) {
      const merged = clean.slice(0, 6);
      onChange(merged);
      focusBox(Math.min(5, merged.length - 1));
      return;
    }

    const nextArr = [...digits];
    nextArr[index] = clean;
    const joined = nextArr.join('').slice(0, 6);
    onChange(joined);
    if (index < 5) {
      focusBox(index + 1);
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (digits[index]) {
        const nextArr = [...digits];
        nextArr[index] = '';
        onChange(nextArr.join(''));
      } else if (index > 0) {
        const nextArr = [...digits];
        nextArr[index - 1] = '';
        onChange(nextArr.join(''));
        focusBox(index - 1);
      }
      e.preventDefault();
      return;
    }
    if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      focusBox(index - 1);
      return;
    }
    if (e.key === 'ArrowRight' && index < 5) {
      e.preventDefault();
      focusBox(index + 1);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    onChange(pasted);
    focusBox(Math.min(5, pasted.length));
  };

  return (
    <div className="flex items-center gap-2">
      <div className="grid grid-cols-6 gap-1.5 sm:gap-2 flex-1">
        {digits.map((digit, idx) => (
          <input
            key={`${idPrefix}-${idx}`}
            ref={(el) => {
              inputRefs.current[idx] = el;
            }}
            id={idx === 0 ? `${idPrefix}-0` : undefined}
            type={showPin ? 'text' : 'password'}
            inputMode="numeric"
            autoComplete={idx === 0 ? 'one-time-code' : 'off'}
            maxLength={6}
            value={digit}
            disabled={disabled}
            aria-label={`Digit PIN ke-${idx + 1}`}
            placeholder="·"
            onChange={(e) => handleDigitChange(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            onPaste={handlePaste}
            onFocus={(e) => e.target.select()}
            className={`w-full h-11 sm:h-12 text-center rounded-xl border bg-white font-mono-num text-base font-bold text-[#0F2A4A] placeholder:text-[#CBD5E1] transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/35 focus:border-[#0EA5E9] disabled:bg-[#F8FAFC] ${
              digit
                ? 'border-[#7DD3FC] bg-[#F0F9FF]'
                : 'border-[#DCE4EE] hover:border-[#B6C7DA]'
            }`}
          />
        ))}
      </div>
      <button
        type="button"
        onClick={onToggleShow}
        aria-label={showPin ? 'Sembunyikan PIN' : 'Lihat PIN'}
        title={showPin ? 'Sembunyikan PIN' : 'Lihat PIN'}
        className="w-11 h-11 sm:h-12 shrink-0 rounded-xl border border-[#DCE4EE] bg-[#FDFBF7] hover:bg-[#F0F9FF] hover:border-[#BAE6FD] flex items-center justify-center text-[#52647A] hover:text-[#0F2A4A] transition-colors"
      >
        {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );
};

export const LoginScreen: React.FC<LoginScreenProps> = ({ onOpenPpdb }) => {
  const {
    loginWithWaliPin,
    loginWithGuruPin,
    loginWithCredentials,
    loginDemoRole,
  } = useSchool();

  const [activeTab, setActiveTab] = useState<LoginTab>('wali');
  const [showManualForm, setShowManualForm] = useState(false);

  const [waliPhone, setWaliPhone] = useState('081234567890');
  const [waliPin, setWaliPin] = useState('123456');
  const [showWaliPin, setShowWaliPin] = useState(false);

  const [guruPhone, setGuruPhone] = useState('081234567801');
  const [guruPin, setGuruPin] = useState('123456');
  const [showGuruPin, setShowGuruPin] = useState(false);

  const [showStaffFallback, setShowStaffFallback] = useState(false);
  const [identifier, setIdentifier] = useState('admin@cendekianusantara.sch.id');
  const [password, setPassword] = useState('demo123');
  const [showPassword, setShowPassword] = useState(false);

  const keepSignedIn = true;
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleWaliSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (waliPin.length !== 6) {
      setErrorMsg('Masukkan 6 digit angka PIN Keamanan terlebih dahulu.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await loginWithWaliPin(waliPhone, waliPin, keepSignedIn);
      if (!res.ok) {
        setErrorMsg(res.error || 'Nomor WhatsApp atau PIN 6 digit tidak sesuai.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGuruPinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (guruPin.length !== 6) {
      setErrorMsg('Masukkan 6 digit angka PIN Keamanan terlebih dahulu.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await loginWithGuruPin(guruPhone, guruPin, keepSignedIn);
      if (!res.ok) {
        setErrorMsg(res.error || 'Nomor WhatsApp atau PIN 6 digit tidak sesuai.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleStaffCredentialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await loginWithCredentials(identifier, password, keepSignedIn);
      if (!res.ok) {
        setErrorMsg(res.error || 'Username/Email atau password tidak valid.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const heroFeatures = [
    {
      icon: CheckCircle2,
      label: 'Data Dummy Realistis (8 Siswa RA & TPA, 3 Guru)',
    },
    {
      icon: BookOpen,
      label: 'Absensi Harian, Setoran Mengaji & Hafalan',
    },
    {
      icon: CreditCard,
      label: 'Tagihan SPP, Kuitansi Digital & Pembukuan Kas',
    },
  ] as const;

  return (
    <div className="min-h-screen bg-[#FDFBF7] flex flex-col justify-between relative text-[#0F2A4A]">
      {/* Mobile Header (< lg) */}
      <header className="lg:hidden bg-gradient-to-br from-[#0F2A4A] via-[#14375E] to-[#1B4A7A] bg-islamic-pattern-navy-soft text-white px-4 pt-5 pb-12 relative overflow-hidden">
        <div className="max-w-lg mx-auto space-y-3">
          <div className="flex items-center gap-3">
            <img
              src="/logo-cendekia.jpg"
              alt="Logo Yayasan Cendekia Nusantara"
              className="w-11 h-11 rounded-xl object-cover bg-white p-0.5 shrink-0 shadow-md shadow-black/15"
            />
            <div className="min-w-0 flex-1">
              <div className="font-serif-brand text-base font-bold leading-tight text-white truncate">
                {SCHOOL_INFO.foundation}
              </div>
              <div className="text-[11px] text-[#BAE6FD] truncate">
                {SCHOOL_INFO.tagline}
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-md bg-[#0EA5E9] text-white text-[10px] font-bold tracking-wider uppercase shrink-0 whitespace-nowrap shadow-xs">
              MODE DEMO
            </span>
          </div>
          <div className="pt-2 border-t border-white/15 flex items-center justify-between gap-2">
            <LiveDateBadge compact variant="onNavy" showHijri />
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 -mt-7 lg:mt-0 py-0 pb-8 lg:py-10 flex-1 flex flex-col justify-center relative z-10">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Desktop Left Hero Panel */}
          <section className="hidden lg:flex lg:col-span-6 rounded-3xl bg-gradient-to-br from-[#0F2A4A] via-[#13355B] to-[#1A4978] bg-islamic-pattern-navy-soft text-white p-8 xl:p-10 flex-col justify-between shadow-[0_24px_60px_-24px_rgba(15,42,74,0.45)] border border-white/10 relative overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#0EA5E9]/20 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 -left-24 w-64 h-64 rounded-full bg-[#38BDF8]/12 blur-3xl"
            />

            <div className="space-y-6 relative z-10">
              {/* Brand Lockup + MODE DEMO */}
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <img
                      src="/logo-cendekia.jpg"
                      alt="Logo Yayasan Cendekia Nusantara"
                      className="w-12 h-12 rounded-2xl object-cover bg-white p-0.5 shrink-0 shadow-md shadow-black/20"
                    />
                    <div className="min-w-0">
                      <div className="font-serif-brand text-xl font-bold leading-tight text-white truncate">
                        {SCHOOL_INFO.foundation}
                      </div>
                      <div className="text-xs text-[#BAE6FD] mt-0.5 truncate">
                        {SCHOOL_INFO.tagline}
                      </div>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-md bg-[#0EA5E9] text-white text-[11px] font-bold uppercase tracking-wider shrink-0 whitespace-nowrap shadow-sm">
                    MODE DEMO
                  </span>
                </div>

                <div className="pt-1 text-[#E0F2FE]/90">
                  <LiveDateBadge compact variant="onNavy" showHijri />
                </div>
              </div>

              <div className="space-y-3.5 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-white/10 border border-white/15 text-[11px] font-semibold text-[#E0F2FE]">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#38BDF8]" />
                    <span>Simulasi Interaktif · Penyimpanan Lokal Browser</span>
                  </span>
                </div>

                <h1 className="font-serif-brand text-3xl xl:text-[2.15rem] font-bold leading-[1.18] text-balance text-white">
                  Portal Manajemen Sekolah &amp; Yayasan Terpadu (RA &amp; TPA)
                </h1>

                <p className="text-sm text-[#CBD5E1] leading-relaxed max-w-md">
                  Coba langsung seluruh fitur portal pendidikan Islam secara aman tanpa akun
                  produksi. Seluruh data siswa, absensi, setoran hafalan, tabungan, dan SPP
                  disimpan di browser Anda.
                </p>
              </div>

              <div className="flex flex-col items-start gap-2.5 pt-1">
                {heroFeatures.map((feat) => {
                  const Icon = feat.icon;
                  return (
                    <div
                      key={feat.label}
                      className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-white/[0.08] border border-white/15 text-[13px] font-medium text-white/95"
                    >
                      <Icon className="w-4 h-4 text-[#38BDF8] shrink-0" />
                      <span>{feat.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-6 mt-8 border-t border-white/15 flex items-center justify-between gap-3 text-xs text-[#BAE6FD]/85 relative z-10">
              <span>{SCHOOL_INFO.foundation} · Simulasi Klien</span>
              <span className="font-mono-num font-medium text-white/90">
                TA {SCHOOL_INFO.academicYear}
              </span>
            </div>
          </section>

          {/* Right Panel: 1-Click Demo Quick Access + Optional Standard Login */}
          <section className="lg:col-span-6 w-full max-w-lg mx-auto lg:max-w-none rounded-3xl bg-white border border-[#E5E0D5] shadow-[0_20px_50px_-20px_rgba(15,42,74,0.14)] p-5 sm:p-7 xl:p-8 flex flex-col justify-between gap-5">
            <div className="space-y-5">
              {/* Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#0284C7]">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Akses Simulasi Instan</span>
                  </div>
                  <h2 className="font-serif-brand text-xl sm:text-2xl font-bold text-[#0F2A4A] leading-snug">
                    Coba Portal Cendekia Nusantara
                  </h2>
                  <p className="text-xs sm:text-[13px] text-[#52647A] leading-relaxed">
                    Pilih peran di bawah ini untuk langsung masuk dalam <strong>1 klik</strong>{' '}
                    tanpa password. Semua data bersifat fiktif &amp; aman diubah.
                  </p>
                </div>
                <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-md bg-[#E0F2FE] border border-[#BAE6FD] text-[#0369A1] text-[10px] font-bold uppercase tracking-wider shrink-0 whitespace-nowrap">
                  MODE DEMO
                </span>
              </div>

              {/* 1-CLICK DEMO QUICK ACCESS */}
              <div className="rounded-2xl bg-[#FDFBF7] border border-[#E5E0D5] p-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => loginDemoRole('admin')}
                    className="w-full min-h-[54px] px-4 py-3 rounded-xl bg-[#0F2A4A] hover:bg-[#173A63] text-white text-left flex items-center justify-between gap-3 shadow-md shadow-[#0F2A4A]/15 active:scale-[0.99] transition-all cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-[#0EA5E9]/20 text-[#38BDF8] flex items-center justify-center shrink-0">
                        <GraduationCap className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-[13px] font-bold leading-tight">
                          Coba sebagai Admin / Guru
                        </div>
                        <div className="text-[11px] text-[#BAE6FD] truncate mt-0.5">
                          Dasbor Yayasan, Siswa, SPP &amp; Kas
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#38BDF8] shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => loginDemoRole('wali')}
                    className="w-full min-h-[54px] px-4 py-3 rounded-xl bg-[#0EA5E9] hover:bg-[#0284C7] text-white text-left flex items-center justify-between gap-3 shadow-md shadow-[#0EA5E9]/20 active:scale-[0.99] transition-all cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-white/20 text-white flex items-center justify-center shrink-0">
                        <Users className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-[13px] font-bold leading-tight">
                          Coba sebagai Wali Murid
                        </div>
                        <div className="text-[11px] text-[#E0F2FE] truncate mt-0.5">
                          Pantau Ananda RA &amp; TPA, SPP
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-white shrink-0" />
                  </button>
                </div>

                {/* Direct 1-click sub-roles for Teacher RA, Ustadz TPA, Treasurer */}
                <div className="pt-2 border-t border-[#E5E0D5]/80 space-y-2">
                  <div className="text-[11px] font-semibold text-[#52647A]">
                    Atau langsung masuk ke peran spesifik:
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => loginDemoRole('guru', 'RA')}
                      className="min-h-[38px] px-2.5 py-2 rounded-xl bg-white hover:bg-[#F0F9FF] border border-[#DCE4EE] hover:border-[#7DD3FC] text-[#0F2A4A] text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                    >
                      <GraduationCap className="w-3.5 h-3.5 text-[#0EA5E9] shrink-0" />
                      <span>Guru RA</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => loginDemoRole('guru', 'TPA')}
                      className="min-h-[38px] px-2.5 py-2 rounded-xl bg-white hover:bg-[#F0F9FF] border border-[#DCE4EE] hover:border-[#7DD3FC] text-[#0F2A4A] text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />
                      <span>Ustadz TPA</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => loginDemoRole('bendahara')}
                      className="min-h-[38px] px-2.5 py-2 rounded-xl bg-white hover:bg-[#F0F9FF] border border-[#DCE4EE] hover:border-[#7DD3FC] text-[#0F2A4A] text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                    >
                      <Wallet className="w-3.5 h-3.5 text-[#0F2A4A] shrink-0" />
                      <span>Bendahara</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Public PPDB Preview Link */}
              {onOpenPpdb && (
                <button
                  type="button"
                  onClick={() => onOpenPpdb('RA')}
                  className="w-full min-h-[42px] px-4 py-2.5 rounded-xl bg-[#F0F9FF] hover:bg-[#E0F2FE] border border-[#BAE6FD] text-[#0F2A4A] text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-[#0284C7] shrink-0" />
                    <span>Coba Formulir PPDB Online Publik (Unit RA &amp; TPA)</span>
                  </span>
                  <ArrowRight className="w-4 h-4 text-[#0284C7] shrink-0" />
                </button>
              )}

              {/* Collapsible Standard Login Form (WA + 6-digit PIN) for clients who want to test login UX */}
              <div className="border-t border-[#ECE7DD] pt-4">
                <button
                  type="button"
                  onClick={() => setShowManualForm((v) => !v)}
                  className="w-full flex items-center justify-between text-xs font-bold text-[#52647A] hover:text-[#0F2A4A] py-1 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-[#0EA5E9]" />
                    <span>Uji Simulasi Login Manual (No. WA + PIN 6 Digit)</span>
                  </span>
                  {showManualForm ? (
                    <ChevronUp className="w-4 h-4 text-[#64748B]" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#64748B]" />
                  )}
                </button>

                {showManualForm && (
                  <div className="mt-4 space-y-4">
                    {/* Segmented Control */}
                    <div
                      role="tablist"
                      aria-label="Pilih portal masuk manual"
                      className="relative grid grid-cols-2 p-1 bg-[#F1F5F9] border border-[#E2E8F0] rounded-xl"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'wali'}
                        onClick={() => {
                          setActiveTab('wali');
                          setErrorMsg('');
                        }}
                        className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                          activeTab === 'wali'
                            ? 'bg-[#0F2A4A] text-white shadow-xs'
                            : 'text-[#475569] hover:text-[#0F2A4A]'
                        }`}
                      >
                        <Users className="w-3.5 h-3.5 shrink-0" />
                        <span>Wali Murid</span>
                      </button>

                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'staff'}
                        onClick={() => {
                          setActiveTab('staff');
                          setErrorMsg('');
                        }}
                        className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                          activeTab === 'staff'
                            ? 'bg-[#0F2A4A] text-white shadow-xs'
                            : 'text-[#475569] hover:text-[#0F2A4A]'
                        }`}
                      >
                        <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                        <span>Guru &amp; Yayasan</span>
                      </button>
                    </div>

                    {errorMsg && (
                      <div
                        role="alert"
                        className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800 flex items-start gap-2"
                      >
                        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        <span>{errorMsg}</span>
                      </div>
                    )}

                    {activeTab === 'wali' ? (
                      <form onSubmit={handleWaliSubmit} className="space-y-3.5">
                        <div className="rounded-xl bg-[#F0F9FF] border border-[#BAE6FD] px-3.5 py-2.5 text-[11px] text-[#0F2A4A] flex items-start gap-2">
                          <Info className="w-3.5 h-3.5 text-[#0EA5E9] shrink-0 mt-0.5" />
                          <span>
                            Akun Demo Wali: <strong className="font-mono-num">081234567890</strong>{' '}
                            · PIN <strong className="font-mono-num">123456</strong> (terisi otomatis)
                          </span>
                        </div>

                        <div className="space-y-1">
                          <label
                            htmlFor="wali-phone"
                            className="block text-xs font-semibold text-[#0F2A4A]"
                          >
                            Nomor WhatsApp Orang Tua / Wali
                          </label>
                          <div className="relative">
                            <Phone className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              id="wali-phone"
                              type="tel"
                              inputMode="tel"
                              value={waliPhone}
                              onChange={(e) => setWaliPhone(e.target.value)}
                              placeholder="081234567890"
                              className="w-full min-h-[44px] pl-10 pr-3.5 py-2 rounded-xl border border-[#DCE4EE] bg-white font-mono-num text-sm text-[#0F2A4A] focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/35 focus:border-[#0EA5E9]"
                              required
                            />
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label
                            htmlFor="wali-pin-0"
                            className="block text-xs font-semibold text-[#0F2A4A]"
                          >
                            PIN Keamanan (6 Digit)
                          </label>
                          <SixDigitPinInput
                            idPrefix="wali-pin"
                            value={waliPin}
                            onChange={setWaliPin}
                            showPin={showWaliPin}
                            onToggleShow={() => setShowWaliPin((v) => !v)}
                            disabled={submitting}
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={submitting}
                          className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0F2A4A] hover:bg-[#173A63] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                        >
                          <span>{submitting ? 'Memverifikasi...' : 'Masuk Portal Wali Murid'}</span>
                          {!submitting && <ArrowRight className="w-4 h-4" />}
                        </button>
                      </form>
                    ) : (
                      <div className="space-y-3.5">
                        <form onSubmit={handleGuruPinSubmit} className="space-y-3.5">
                          <div className="rounded-xl bg-[#F0F9FF] border border-[#BAE6FD] px-3.5 py-2.5 text-[11px] text-[#0F2A4A] flex items-start gap-2">
                            <Info className="w-3.5 h-3.5 text-[#0EA5E9] shrink-0 mt-0.5" />
                            <span>
                              Demo Guru RA: <strong className="font-mono-num">081234567801</strong>{' '}
                              · Ustadz TPA: <strong className="font-mono-num">081234567803</strong>{' '}
                              · PIN <strong className="font-mono-num">123456</strong>
                            </span>
                          </div>

                          <div className="space-y-1">
                            <label
                              htmlFor="guru-phone"
                              className="block text-xs font-semibold text-[#0F2A4A]"
                            >
                              Nomor WhatsApp Pegawai
                            </label>
                            <div className="relative">
                              <Phone className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <input
                                id="guru-phone"
                                type="tel"
                                inputMode="tel"
                                value={guruPhone}
                                onChange={(e) => setGuruPhone(e.target.value)}
                                placeholder="081234567801"
                                className="w-full min-h-[44px] pl-10 pr-3.5 py-2 rounded-xl border border-[#DCE4EE] bg-white font-mono-num text-sm text-[#0F2A4A] focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/35 focus:border-[#0EA5E9]"
                                required
                              />
                            </div>
                          </div>

                          <div className="space-y-1">
                            <label
                              htmlFor="guru-pin-0"
                              className="block text-xs font-semibold text-[#0F2A4A]"
                            >
                              PIN Keamanan (6 Digit)
                            </label>
                            <SixDigitPinInput
                              idPrefix="guru-pin"
                              value={guruPin}
                              onChange={setGuruPin}
                              showPin={showGuruPin}
                              onToggleShow={() => setShowGuruPin((v) => !v)}
                              disabled={submitting}
                            />
                          </div>

                          <button
                            type="submit"
                            disabled={submitting}
                            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0F2A4A] hover:bg-[#173A63] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                          >
                            <span>
                              {submitting ? 'Memverifikasi...' : 'Masuk Portal Guru & Staf'}
                            </span>
                            {!submitting && <ArrowRight className="w-4 h-4" />}
                          </button>
                        </form>

                        <div className="pt-2 border-t border-[#ECE7DD]">
                          <button
                            type="button"
                            onClick={() => setShowStaffFallback((v) => !v)}
                            className="w-full flex items-center justify-between text-[11px] font-semibold text-[#52647A] hover:text-[#0F2A4A] py-1"
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <Lock className="w-3.5 h-3.5" />
                              <span>Masuk dengan Email &amp; Password Demo</span>
                            </span>
                            {showStaffFallback ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>

                          {showStaffFallback && (
                            <form onSubmit={handleStaffCredentialSubmit} className="mt-2.5 space-y-2.5">
                              <input
                                type="text"
                                value={identifier}
                                onChange={(e) => setIdentifier(e.target.value)}
                                placeholder="admin@cendekianusantara.sch.id"
                                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#DCE4EE] text-xs text-[#0F2A4A]"
                                required
                              />
                              <div className="relative">
                                <input
                                  type={showPassword ? 'text' : 'password'}
                                  value={password}
                                  onChange={(e) => setPassword(e.target.value)}
                                  placeholder="demo123"
                                  className="w-full min-h-[42px] pl-3 pr-10 py-2 rounded-xl border border-[#DCE4EE] text-xs text-[#0F2A4A]"
                                  required
                                />
                                <button
                                  type="button"
                                  onClick={() => setShowPassword((v) => !v)}
                                  className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center text-[#64748B]"
                                >
                                  {showPassword ? (
                                    <EyeOff className="w-3.5 h-3.5" />
                                  ) : (
                                    <Eye className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </div>
                              <button
                                type="submit"
                                disabled={submitting}
                                className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#0EA5E9] hover:bg-[#0284C7] text-white text-xs font-bold"
                              >
                                Masuk dengan Email Demo
                              </button>
                            </form>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Quiet Demo Note Footer */}
            <div className="pt-3 border-t border-[#EFECE4] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#52647A]">
              <span>Kontak Demo: {SCHOOL_INFO.phone}</span>
              <span className="font-mono-num">{SCHOOL_INFO.email}</span>
            </div>
          </section>
        </div>
      </div>

      {/* Footer */}
      <footer className="w-full border-t border-[#E5E0D5] bg-white/90 backdrop-blur-xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs text-[#52647A] text-center sm:text-left">
            <strong>{SCHOOL_INFO.foundation}</strong> · {SCHOOL_INFO.address}
          </div>
          <SocialMediaFollowBar
            variant="footer"
            label="Media Sosial Demo"
          />
        </div>
      </footer>
    </div>
  );
};
