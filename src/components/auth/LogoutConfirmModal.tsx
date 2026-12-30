import React from 'react';
import { LogOut } from 'lucide-react';

interface LogoutConfirmModalProps {
  open: boolean;
  userName?: string;
  roleLabel?: string;
  onClose: () => void;
  onConfirm: () => void;
}

export const LogoutConfirmModal: React.FC<LogoutConfirmModalProps> = ({
  open,
  userName,
  roleLabel,
  onClose,
  onConfirm,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="global-logout-confirm-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <LogOut className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3
              id="global-logout-confirm-title"
              className="text-base font-bold text-slate-900"
            >
              Apakah Anda yakin ingin keluar / logout?
            </h3>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              {userName ? (
                <>
                  Anda sedang masuk sebagai{' '}
                  <strong className="text-slate-800">{userName}</strong>
                  {roleLabel ? ` (${roleLabel})` : ''}.{' '}
                </>
              ) : null}
              Sesi Anda akan diakhiri dan Anda akan kembali ke halaman login.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onConfirm();
            }}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Ya, Keluar</span>
          </button>
        </div>
      </div>
    </div>
  );
};
