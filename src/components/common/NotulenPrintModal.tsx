import React, { useEffect } from 'react';
import { Download, Edit3, Printer, Trash2, X } from 'lucide-react';
import { SCHOOL_INFO } from '../../data/initialData';
import type { NotulenRapatRecord } from '../../types/notulen';
import { formatDateID, getWeekdayNameID } from '../../utils/formatters';
import { downloadNotulenPdf } from '../../utils/notulenPdf';
import { FOUNDATION_LOGO_SRC } from '../PWAModal';

interface NotulenPrintModalProps {
  notulen: NotulenRapatRecord | null;
  canManage: boolean;
  onClose: () => void;
  onEdit?: (item: NotulenRapatRecord) => void;
  onDelete?: (item: NotulenRapatRecord) => void;
  onPdfDownloaded?: (filename: string) => void;
}

export const NotulenPrintModal: React.FC<NotulenPrintModalProps> = ({
  notulen,
  canManage,
  onClose,
  onEdit,
  onDelete,
  onPdfDownloaded,
}) => {
  useEffect(() => {
    if (!notulen) return;
    const handleAfterPrint = () => {
      document.body.classList.remove('notulen-printing');
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('afterprint', handleAfterPrint);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.classList.remove('notulen-printing');
      window.removeEventListener('afterprint', handleAfterPrint);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [notulen, onClose]);

  if (!notulen) return null;

  const handlePrintA4 = () => {
    document.body.classList.add('notulen-printing');
    window.setTimeout(() => {
      window.print();
      window.setTimeout(() => {
        document.body.classList.remove('notulen-printing');
      }, 600);
    }, 80);
  };

  const handleDownloadPdf = () => {
    const filename = downloadNotulenPdf(notulen);
    onPdfDownloaded?.(filename);
  };

  const weekday = getWeekdayNameID(notulen.tanggalRapat);
  const formattedDate = formatDateID(notulen.tanggalRapat);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-start justify-center overflow-y-auto p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="notulen-detail-title"
    >
      <div className="w-full max-w-4xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-auto">
        {/* Top Action Bar (hidden on print) */}
        <div className="no-print sticky top-0 z-10 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-mono-num text-slate-500">
              {notulen.nomorNotulen} · {notulen.kategoriRapat}
            </div>
            <h2
              id="notulen-detail-title"
              className="text-sm sm:text-base font-bold text-slate-900 truncate"
            >
              Pratinjau Resmi Notulen Rapat (A4)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrintA4}
              className="min-h-[38px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak A4 / PDF</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPdf}
              className="min-h-[38px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>Unduh PDF</span>
            </button>

            {canManage && onEdit && (
              <button
                type="button"
                onClick={() => onEdit(notulen)}
                className="min-h-[38px] px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <Edit3 className="w-3.5 h-3.5 text-slate-500" />
                <span>Edit</span>
              </button>
            )}

            {canManage && onDelete && (
              <button
                type="button"
                onClick={() => onDelete(notulen)}
                className="min-h-[38px] px-3 py-2 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Hapus</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pratinjau notulen"
              className="min-h-[38px] min-w-[38px] rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 inline-flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable A4 Official Sheet */}
        <div className="p-4 sm:p-8 bg-slate-100/70">
          <article className="notulen-print-sheet bg-white border border-slate-200 rounded-xl shadow-xs max-w-[210mm] mx-auto px-6 py-7 sm:px-10 sm:py-9 text-slate-900">
            {/* Kop Surat Resmi Yayasan Cendekia Nusantara */}
            <header className="flex items-center gap-4 pb-4 border-b-[3px] border-double border-emerald-800">
              <img
                src={FOUNDATION_LOGO_SRC}
                alt="Logo Yayasan Cendekia Nusantara"
                referrerPolicy="no-referrer"
                className="w-16 h-16 sm:w-20 sm:h-20 object-contain shrink-0"
              />
              <div className="flex-1 text-center pr-2 sm:pr-10">
                <div className="text-base sm:text-xl font-extrabold tracking-tight text-slate-900 uppercase">
                  {SCHOOL_INFO.name}
                </div>
                <div className="text-[11px] sm:text-xs font-semibold text-slate-700 mt-0.5">
                  Raudhatul Athfal (RA) &amp; Taman Pendidikan Al-Qur&apos;an (TPA) Cendekia Nusantara
                </div>
                <div className="text-[10px] sm:text-[11px] text-slate-600 mt-1 leading-snug">
                  {SCHOOL_INFO.address}
                </div>
                <div className="text-[10px] sm:text-[11px] text-slate-600">
                  Telp. 0812-3456-7890 · NSM: {SCHOOL_INFO.nsm} · NPSN: {SCHOOL_INFO.npsn}
                </div>
              </div>
            </header>

            {/* Judul Dokumen */}
            <div className="text-center my-6">
              <h1 className="text-base sm:text-lg font-extrabold tracking-wide text-slate-900 uppercase underline underline-offset-4">
                Notulen Rapat Resmi
              </h1>
              <div className="text-xs sm:text-sm font-mono-num font-semibold text-slate-700 mt-1.5">
                Nomor: {notulen.nomorNotulen}
              </div>
            </div>

            {/* Tabel Informasi Rapat */}
            <section className="mb-6">
              <table className="w-full text-xs sm:text-[13px] border-collapse border border-slate-300">
                <tbody>
                  <tr className="border-b border-slate-300">
                    <th className="w-40 sm:w-48 text-left font-semibold bg-slate-50 text-slate-700 px-3 py-2 border-r border-slate-300 align-top">
                      Judul / Agenda Rapat
                    </th>
                    <td className="px-3 py-2 font-bold text-slate-900">
                      {notulen.judulRapat}
                    </td>
                  </tr>
                  <tr className="border-b border-slate-300">
                    <th className="text-left font-semibold bg-slate-50 text-slate-700 px-3 py-2 border-r border-slate-300">
                      Kategori Rapat
                    </th>
                    <td className="px-3 py-2 text-slate-800">{notulen.kategoriRapat}</td>
                  </tr>
                  <tr className="border-b border-slate-300">
                    <th className="text-left font-semibold bg-slate-50 text-slate-700 px-3 py-2 border-r border-slate-300">
                      Hari / Tanggal
                    </th>
                    <td className="px-3 py-2 text-slate-800">
                      {weekday}, {formattedDate}
                    </td>
                  </tr>
                  <tr className="border-b border-slate-300">
                    <th className="text-left font-semibold bg-slate-50 text-slate-700 px-3 py-2 border-r border-slate-300">
                      Waktu
                    </th>
                    <td className="px-3 py-2 font-mono-num tabular-nums text-slate-800">
                      {notulen.jamMulai} – {notulen.jamSelesai} WIB
                    </td>
                  </tr>
                  <tr className="border-b border-slate-300">
                    <th className="text-left font-semibold bg-slate-50 text-slate-700 px-3 py-2 border-r border-slate-300">
                      Tempat / Lokasi
                    </th>
                    <td className="px-3 py-2 text-slate-800">{notulen.tempatRapat}</td>
                  </tr>
                  <tr className="border-b border-slate-300">
                    <th className="text-left font-semibold bg-slate-50 text-slate-700 px-3 py-2 border-r border-slate-300">
                      Pimpinan Rapat
                    </th>
                    <td className="px-3 py-2 font-semibold text-slate-900">
                      {notulen.pimpinanRapat}
                    </td>
                  </tr>
                  <tr>
                    <th className="text-left font-semibold bg-slate-50 text-slate-700 px-3 py-2 border-r border-slate-300">
                      Notulis
                    </th>
                    <td className="px-3 py-2 text-slate-800">{notulen.namaNotulis}</td>
                  </tr>
                </tbody>
              </table>
            </section>

            {/* A. Daftar Hadir Peserta */}
            <section className="mb-6">
              <h3 className="text-xs sm:text-sm font-bold text-emerald-900 bg-emerald-50/80 border border-emerald-200/80 px-3 py-1.5 uppercase tracking-wide">
                A. Daftar Hadir Peserta ({notulen.pesertaHadir.length} Pegawai
                {notulen.pesertaTamu ? ' + Peserta Tamu' : ''})
              </h3>
              <div className="mt-2.5 text-xs sm:text-[13px] text-slate-800">
                {notulen.pesertaHadir.length > 0 ? (
                  <ol className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 list-decimal list-inside">
                    {notulen.pesertaHadir.map((att) => (
                      <li key={att.id} className="leading-snug">
                        <span className="font-semibold text-slate-900">{att.name}</span>{' '}
                        <span className="text-slate-600 text-[11px]">
                          ({att.roleLabel}
                          {att.unit === 'Yayasan' ? '' : ` · Unit ${att.unit}`})
                        </span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-slate-500 italic">Tidak ada peserta pegawai yang dipilih.</p>
                )}
                {notulen.pesertaTamu && (
                  <div className="mt-3 pt-2.5 border-t border-slate-200">
                    <span className="font-semibold text-slate-700">Peserta Tamu / Tambahan: </span>
                    <span className="text-slate-800">{notulen.pesertaTamu}</span>
                  </div>
                )}
              </div>
            </section>

            {/* B. Pembahasan Rapat */}
            <section className="mb-6">
              <h3 className="text-xs sm:text-sm font-bold text-emerald-900 bg-emerald-50/80 border border-emerald-200/80 px-3 py-1.5 uppercase tracking-wide">
                B. Ringkasan Pembahasan Rapat
              </h3>
              <div className="mt-2.5 text-xs sm:text-[13px] text-slate-800 leading-relaxed whitespace-pre-line">
                {notulen.pembahasan || '—'}
              </div>
            </section>

            {/* C. Keputusan Final */}
            <section className="mb-6">
              <h3 className="text-xs sm:text-sm font-bold text-emerald-900 bg-emerald-50/80 border border-emerald-200/80 px-3 py-1.5 uppercase tracking-wide">
                C. Keputusan Final Rapat
              </h3>
              <div className="mt-2.5 text-xs sm:text-[13px] text-slate-900 font-medium leading-relaxed whitespace-pre-line">
                {notulen.keputusan || '—'}
              </div>
            </section>

            {/* D. Tindak Lanjut & PIC */}
            {notulen.tindakLanjut.length > 0 && (
              <section className="mb-8">
                <h3 className="text-xs sm:text-sm font-bold text-emerald-900 bg-emerald-50/80 border border-emerald-200/80 px-3 py-1.5 uppercase tracking-wide">
                  D. Tindak Lanjut &amp; Penanggung Jawab (PIC)
                </h3>
                <div className="mt-2.5 overflow-x-auto">
                  <table className="w-full text-xs sm:text-[13px] border-collapse border border-slate-300">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-300 text-slate-700">
                        <th className="w-10 py-2 px-2.5 text-center border-r border-slate-300 font-semibold">
                          No
                        </th>
                        <th className="py-2 px-3 text-left border-r border-slate-300 font-semibold">
                          Tugas / Rencana Tindak Lanjut
                        </th>
                        <th className="w-44 py-2 px-3 text-left border-r border-slate-300 font-semibold">
                          PIC / Penanggung Jawab
                        </th>
                        <th className="w-28 py-2 px-3 text-left font-semibold">Target</th>
                      </tr>
                    </thead>
                    <tbody>
                      {notulen.tindakLanjut.map((item, idx) => (
                        <tr key={item.id} className="border-b border-slate-300 last:border-b-0">
                          <td className="py-2 px-2.5 text-center font-mono-num border-r border-slate-300 align-top">
                            {idx + 1}
                          </td>
                          <td className="py-2 px-3 border-r border-slate-300 align-top text-slate-900">
                            {item.tugas}
                          </td>
                          <td className="py-2 px-3 border-r border-slate-300 align-top font-semibold text-slate-800">
                            {item.pic}
                          </td>
                          <td className="py-2 px-3 align-top font-mono-num text-slate-700">
                            {item.tenggat || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* Blok Tanda Tangan Resmi */}
            <footer className="mt-10 pt-2 break-inside-avoid">
              <div className="text-right text-xs sm:text-[13px] text-slate-700 mb-6">
                Jakarta, {formattedDate}
              </div>
              <div className="grid grid-cols-2 gap-8 text-center text-xs sm:text-[13px]">
                <div>
                  <div className="text-slate-600">Mengetahui,</div>
                  <div className="font-bold text-slate-900 mt-0.5">Pimpinan Rapat</div>
                  <div className="h-16 sm:h-20" />
                  <div className="font-bold text-slate-900 underline underline-offset-4">
                    {notulen.pimpinanRapat}
                  </div>
                </div>
                <div>
                  <div className="text-slate-600">Dicatat oleh,</div>
                  <div className="font-bold text-slate-900 mt-0.5">Notulis</div>
                  <div className="h-16 sm:h-20" />
                  <div className="font-bold text-slate-900 underline underline-offset-4">
                    {notulen.namaNotulis}
                  </div>
                </div>
              </div>
            </footer>
          </article>
        </div>
      </div>
    </div>
  );
};
