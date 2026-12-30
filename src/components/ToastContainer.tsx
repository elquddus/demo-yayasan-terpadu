import React from 'react';
import { CheckCircle2, Info, X } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useSchool();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 w-[calc(100%-2rem)] sm:w-96 pointer-events-none no-print">
      {toasts.map((toast) => {
        const toneStyles =
          toast.tone === 'teal'
            ? 'bg-teal-600 text-white border-teal-500'
            : toast.tone === 'amber'
            ? 'bg-amber-500 text-slate-950 border-amber-400'
            : 'bg-sky-600 text-white border-sky-500';

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto rounded-2xl border px-4 py-3 shadow-xl flex items-start gap-3 transition-all ${toneStyles}`}
          >
            {toast.tone === 'teal' ? (
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
            ) : (
              <Info className="w-5 h-5 shrink-0 mt-0.5" />
            )}
            <div className="flex-1 min-w-0">
              <div className="text-xs sm:text-sm font-bold leading-snug">
                {toast.title}
              </div>
              {toast.description && (
                <div className="text-[11px] opacity-90 mt-0.5 leading-snug">
                  {toast.description}
                </div>
              )}
            </div>
            <button
              onClick={() => dismissToast(toast.id)}
              aria-label="Tutup notifikasi"
              className="p-1 rounded-lg hover:bg-black/10 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
