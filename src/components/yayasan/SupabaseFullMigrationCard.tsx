import React, { useState } from 'react';
import { Database, RotateCcw, ShieldCheck, X } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';

export const SupabaseFullMigrationCard: React.FC = () => {
  const {
    students,
    teachers,
    savingsTx,
    bills,
    receipts,
    cashbook,
    accounts,
    resetDemoData,
  } = useSchool();

  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const summaryItems = [
    { label: 'Murid & Santri', count: students.length },
    { label: 'Guru & Ustadz', count: teachers.length },
    { label: 'Akun Demo', count: accounts.length },
    { label: 'Mutasi Tabungan', count: savingsTx.length },
    { label: 'Tagihan SPP', count: bills.length },
    { label: 'Kuitansi Digital', count: receipts.length },
    { label: 'Buku Kas', count: cashbook.length },
  ];

  const handleConfirmReset = () => {
    setConfirmResetOpen(false);
    resetDemoData();
  };

  return (
    <>
      <section className="rounded-2xl bg-white border border-[#E5E0D5] overflow-hidden shadow-xs">
        <div className="p-5 sm:p-6 space-y-4 bg-gradient-to-br from-[#FDFBF7] via-white to-[#F0F9FF]/60">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-[#0F2A4A] text-[#38BDF8] flex items-center justify-center shrink-0 shadow-xs">
                <Database className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-[#0F2A4A]">
                    Penyimpanan Simulasi Lokal (Mode Demo)
                  </h3>
                  <span className="px-2 py-0.5 rounded-md bg-[#E0F2FE] text-[#0369A1] border border-[#BAE6FD] text-[10px] font-bold uppercase tracking-wider">
                    Browser LocalStorage
                  </span>
                </div>
                <p className="text-xs text-[#52647A] mt-1 leading-relaxed">
                  Seluruh data siswa, absensi, setoran mengaji, tabungan, SPP, dan kas pada demo{' '}
                  <strong>Yayasan Cendekia Nusantara</strong> disimpan langsung di browser Anda
                  (tanpa terhubung ke database eksternal). Anda bebas menambah, mengubah, atau
                  menghapus data kapan saja.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#0F2A4A] hover:bg-[#173A63] text-white text-xs font-semibold inline-flex items-center gap-1.5 self-start shrink-0 whitespace-nowrap transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Data Demo</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
            {summaryItems.map((item) => (
              <div
                key={item.label}
                className="rounded-xl bg-[#FDFBF7] border border-[#E5E0D5] px-3 py-2"
              >
                <p className="text-[11px] font-medium text-[#52647A] truncate">{item.label}</p>
                <p className="text-sm font-bold text-[#0F2A4A] mt-0.5 tabular-nums">{item.count}</p>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2 text-[11px] text-[#52647A]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#0EA5E9] shrink-0" />
            <span>
              Aman untuk uji coba klien: tidak mengirim data ke server produksi dan dapat direset ke
              data contoh awal dalam satu klik.
            </span>
          </div>
        </div>
      </section>

      {confirmResetOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-[#E5E0D5] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EFECE4] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#E0F2FE] text-[#0369A1] flex items-center justify-center">
                  <RotateCcw className="w-4 h-4" />
                </div>
                <h4 className="text-sm font-bold text-[#0F2A4A]">Reset Data Simulasi Demo?</h4>
              </div>
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-500 flex items-center justify-center"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 text-xs text-[#52647A] leading-relaxed space-y-2">
              <p className="text-sm font-semibold text-[#0F2A4A]">
                Kembalikan seluruh data ke kondisi contoh awal?
              </p>
              <p>
                Perubahan yang Anda buat selama simulasi akan dibersihkan dan digantikan kembali
                dengan 8 siswa contoh (Unit RA &amp; TPA), 3 guru, riwayat absensi, setoran mengaji,
                serta transaksi SPP bawaan.
              </p>
            </div>
            <div className="px-5 py-3.5 bg-[#FDFBF7] border-t border-[#EFECE4] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="min-h-[38px] px-4 py-2 rounded-xl border border-[#E5E0D5] bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F2A4A]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmReset}
                className="min-h-[38px] px-4 py-2 rounded-xl bg-[#0EA5E9] hover:bg-[#0284C7] text-white text-xs font-bold transition-colors"
              >
                Ya, Reset Data Demo
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
