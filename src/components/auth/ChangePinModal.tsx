import React, { useEffect, useState } from 'react';
import { AlertCircle, Eye, EyeOff, KeyRound, Lock, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { isWeakPin } from '../../utils/waliPin';

interface ChangePinModalProps {
  open: boolean;
  onClose: () => void;
  roleLabel: string;
  userName?: string;
  phoneLabel?: string;
  recommendedPrompt?: boolean;
}

const sanitizePinInput = (value: string): string =>
  value.replace(/\D/g, '').slice(0, 6);

export const ChangePinModal: React.FC<ChangePinModalProps> = ({
  open,
  onClose,
  roleLabel,
  userName,
  phoneLabel,
  recommendedPrompt = false,
}) => {
  const { currentSession, changeOwnPin } = useSchool();
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPins, setShowPins] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) {
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      setShowPins(false);
      setError('');
      setSaving(false);
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, saving, onClose]);

  if (!open || !currentSession) return null;

  const displayName = userName || currentSession.fullName;
  const showSecurityPrompt = recommendedPrompt || Boolean(currentSession.mustChangePin);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (currentPin.length !== 6) {
      setError('PIN lama harus terdiri dari 6 digit angka.');
      return;
    }
    if (newPin.length !== 6) {
      setError('PIN baru harus terdiri dari 6 digit angka.');
      return;
    }
    if (newPin === currentPin) {
      setError('PIN baru harus berbeda dari PIN lama.');
      return;
    }
    if (isWeakPin(newPin)) {
      setError(
        'PIN baru terlalu mudah ditebak (hindari angka berulang/berurutan seperti 112233, 123456, 000000). Gunakan kombinasi 6 digit pribadi.'
      );
      return;
    }
    if (newPin !== confirmPin) {
      setError('Konfirmasi PIN baru tidak sama.');
      return;
    }

    setSaving(true);
    try {
      const res = await changeOwnPin(currentPin, newPin);
      if (!res.ok) {
        setError(res.error || 'Gagal memperbarui PIN.');
        return;
      }
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-pin-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
              <KeyRound className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3
                id="change-pin-modal-title"
                className="text-sm font-bold text-slate-900 truncate"
              >
                Ganti PIN Login (6 Digit)
              </h3>
              <p className="text-[11px] text-slate-500 truncate">
                {displayName} · {roleLabel}
                {phoneLabel ? ` · ${phoneLabel}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-500 flex items-center justify-center shrink-0 transition-colors"
            aria-label="Tutup dialog ganti PIN"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
          {showSecurityPrompt ? (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900 flex items-start gap-2 leading-relaxed">
              <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                Anda saat ini masih menggunakan <strong>PIN awal / sementara</strong>. Demi
                melindungi data siswa &amp; keuangan, segera ganti dengan 6 digit PIN pribadi yang
                unik (hindari angka berulang atau berurutan).
              </span>
            </div>
          ) : (
            <div className="rounded-xl bg-sky-50/80 border border-sky-200/70 px-3.5 py-2.5 text-xs text-sky-900 flex items-start gap-2 leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
              <span>
                PIN baru disimpan secara terenkripsi di server. Gunakan 6 digit angka pribadi yang
                mudah Anda ingat namun tidak mudah ditebak (hindari pola berurutan/berulang).
              </span>
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-1">
            <label
              htmlFor="change-pin-current"
              className="block text-xs font-semibold text-slate-700"
            >
              PIN Lama / Sementara (6 digit)
            </label>
            <input
              id="change-pin-current"
              type={showPins ? 'text' : 'password'}
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              autoComplete="current-password"
              placeholder="Masukkan 6 digit PIN saat ini"
              value={currentPin}
              onChange={(e) => {
                setCurrentPin(sanitizePinInput(e.target.value));
                if (error) setError('');
              }}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-mono-num tracking-[0.2em] focus:outline-none focus:ring-2 focus:ring-sky-500"
              required
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="change-pin-new"
              className="block text-xs font-semibold text-slate-700"
            >
              PIN Baru Pribadi (6 digit angka)
            </label>
            <input
              id="change-pin-new"
              type={showPins ? 'text' : 'password'}
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              autoComplete="new-password"
              placeholder="Masukkan 6 digit PIN baru"
              value={newPin}
              onChange={(e) => {
                setNewPin(sanitizePinInput(e.target.value));
                if (error) setError('');
              }}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-mono-num tracking-[0.2em] focus:outline-none focus:ring-2 focus:ring-sky-500"
              required
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="change-pin-confirm"
              className="block text-xs font-semibold text-slate-700"
            >
              Konfirmasi PIN Baru
            </label>
            <input
              id="change-pin-confirm"
              type={showPins ? 'text' : 'password'}
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              autoComplete="new-password"
              placeholder="Ulangi 6 digit PIN baru"
              value={confirmPin}
              onChange={(e) => {
                setConfirmPin(sanitizePinInput(e.target.value));
                if (error) setError('');
              }}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-mono-num tracking-[0.2em] focus:outline-none focus:ring-2 focus:ring-sky-500"
              required
            />
          </div>

          <div className="flex items-center justify-between pt-0.5">
            <button
              type="button"
              onClick={() => setShowPins((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-sky-700 transition-colors"
            >
              {showPins ? (
                <>
                  <EyeOff className="w-3.5 h-3.5" />
                  <span>Sembunyikan angka PIN</span>
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5" />
                  <span>Tampilkan angka PIN</span>
                </>
              )}
            </button>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
            >
              {showSecurityPrompt ? 'Nanti Saja' : 'Batal'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-colors"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{saving ? 'Menyimpan...' : 'Simpan PIN Baru'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
