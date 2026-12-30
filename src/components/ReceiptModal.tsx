import React, { useEffect, useRef, useState } from 'react';
import {
  Banknote,
  Check,
  CheckCircle2,
  Cloud,
  Download,
  FileDown,
  Image as ImageIcon,
  Landmark,
  Loader2,
  Pencil,
  Save,
  StickyNote,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { OFFICIAL_BANK_ACCOUNT, SCHOOL_INFO } from '../data/initialData';
import { DigitalReceipt, PaymentMethod } from '../types/school';
import { formatClassGroupLabel, formatDateTimeDMY, formatRupiah } from '../utils/formatters';
import {
  compressTransferProofUnder80KB,
  downloadTransferProofAsJpg,
  formatFileSizeKB,
} from '../utils/imageCompression';
import {
  downloadReceiptPdf,
  formatTerbilangRupiah,
  preloadReceiptLogo,
  RECEIPT_LOGO_URL,
  resolveReceiptUnit,
} from '../utils/receiptPdf';

interface ReceiptModalProps {
  receipt: DigitalReceipt | null;
  onClose: () => void;
  onDeleteReceipt?: (receipt: DigitalReceipt) => void;
  canEditNote?: boolean;
  canEditPaymentMethod?: boolean;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  receipt,
  onClose,
  onDeleteReceipt,
  canEditNote = false,
  canEditPaymentMethod = false,
}) => {
  const {
    pushToast,
    students,
    bills,
    receipts,
    updateReceiptNote,
    updateReceiptPaymentMethod,
  } = useSchool();
  const [downloaded, setDownloaded] = useState(false);

  // Treasurer note editor state
  const [isEditingNote, setIsEditingNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');

  // Payment method editor state
  const [isEditingMethod, setIsEditingMethod] = useState(false);
  const [methodDraft, setMethodDraft] = useState<PaymentMethod>(
    'Bayar Cash / Tunai di Kantor'
  );
  const [senderDraft, setSenderDraft] = useState('');
  const [proofDraftUrl, setProofDraftUrl] = useState('');
  const [proofDraftFileName, setProofDraftFileName] = useState('');
  const [proofDraftSizeLabel, setProofDraftSizeLabel] = useState('');
  const [proofCompressing, setProofCompressing] = useState(false);
  const [methodError, setMethodError] = useState('');
  const proofFileInputRef = useRef<HTMLInputElement | null>(null);

  const liveReceipt = receipt
    ? receipts.find((r) => r.receiptNo.trim() === receipt.receiptNo.trim()) ?? receipt
    : null;

  useEffect(() => {
    if (liveReceipt) {
      void preloadReceiptLogo();
      setNoteDraft(liveReceipt.note || '');
      setIsEditingNote(false);
      setIsEditingMethod(false);
      setMethodError('');
    }
  }, [liveReceipt?.receiptNo]);

  useEffect(() => {
    if (liveReceipt && !isEditingNote) {
      setNoteDraft(liveReceipt.note || '');
    }
  }, [liveReceipt?.note, isEditingNote]);

  if (!liveReceipt) return null;

  const receiptUnit = resolveReceiptUnit(liveReceipt, students);
  const unitHeaderLabel =
    receiptUnit === 'TPA' ? 'Unit TPA Cendekia Nusantara' : 'Unit RA Cendekia Nusantara';
  const studentFieldLabel = receiptUnit === 'TPA' ? 'Nama Santri' : 'Nama Murid';
  const groupFieldLabel = receiptUnit === 'TPA' ? 'Halaqah' : 'Kelas / Kelompok';
  const headerTone =
    receiptUnit === 'TPA'
      ? 'bg-[#0F766E] bg-islamic-pattern-dark'
      : 'bg-[#1B3B6F] bg-islamic-pattern-dark';

  // Resolve permanent transfer proof URL directly from receipt or fallback to matching paid bill
  const matchedProofBill = !liveReceipt.transferProofUrl
    ? bills.find(
        (b) =>
          Boolean(b.transferProofImage) &&
          (b.receiptNo === liveReceipt.receiptNo ||
            liveReceipt.items.some((it) => it.billId === b.id))
      )
    : undefined;
  const proofUrl = liveReceipt.transferProofUrl || matchedProofBill?.transferProofImage;
  const proofSenderName = liveReceipt.transferSenderName || matchedProofBill?.transferSenderName;
  const proofFileName = liveReceipt.transferProofFileName || matchedProofBill?.transferProofFileName;
  const verificationStatusText = (
    liveReceipt.verificationStatus || 'Lunas Terverifikasi'
  ).toUpperCase();
  const savedNote = (liveReceipt.note || '').trim();

  const openMethodEditor = () => {
    setMethodDraft(liveReceipt.paymentMethod);
    setSenderDraft(proofSenderName || liveReceipt.parentName || '');
    setProofDraftUrl(proofUrl || '');
    setProofDraftFileName(proofFileName || '');
    setProofDraftSizeLabel('');
    setProofCompressing(false);
    setMethodError('');
    setIsEditingMethod(true);
    if (proofFileInputRef.current) {
      proofFileInputRef.current.value = '';
    }
  };

  const handleMethodProofChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setMethodError('File harus berupa gambar (JPG, PNG, atau WebP).');
      return;
    }
    setMethodError('');
    setProofCompressing(true);
    try {
      const compressed = await compressTransferProofUnder80KB(file);
      setProofDraftUrl(compressed.dataUrl);
      setProofDraftFileName(file.name);
      setProofDraftSizeLabel(formatFileSizeKB(compressed.sizeBytes));
    } catch {
      setMethodError('Gagal memproses foto bukti transfer. Coba unggah gambar lain.');
    } finally {
      setProofCompressing(false);
    }
  };

  const handleSavePaymentMethod = () => {
    if (methodDraft === 'Transfer Bank Mandiri') {
      if (!senderDraft.trim()) {
        setMethodError('Nama pengirim transfer wajib diisi.');
        return;
      }
      if (!proofDraftUrl) {
        setMethodError(
          'Bukti transfer wajib dilampirkan saat memilih metode Transfer Bank Mandiri.'
        );
        return;
      }
      const updated = updateReceiptPaymentMethod(liveReceipt, 'Transfer Bank Mandiri', {
        proofImage: proofDraftUrl,
        fileName: proofDraftFileName || 'bukti_transfer.jpg',
        senderName: senderDraft.trim(),
      });
      if (updated) {
        setIsEditingMethod(false);
        setMethodError('');
      }
      return;
    }

    const updated = updateReceiptPaymentMethod(liveReceipt, 'Bayar Cash / Tunai di Kantor');
    if (updated) {
      setIsEditingMethod(false);
      setMethodError('');
    }
  };

  const handleSaveNote = () => {
    updateReceiptNote(liveReceipt, noteDraft);
    setIsEditingNote(false);
  };

  const handleClearNote = () => {
    updateReceiptNote(liveReceipt, '');
    setNoteDraft('');
    setIsEditingNote(false);
  };

  const handlePrintOrSavePdf = async () => {
    const filename = await downloadReceiptPdf(liveReceipt, receiptUnit);
    setDownloaded(true);
    pushToast(
      'Kuitansi PDF Berhasil Disimpan',
      `File ${filename} telah diunduh ke perangkat Anda.`,
      'teal'
    );
    setTimeout(() => setDownloaded(false), 3000);

    // Only invoke window.print() in top-level/standalone context so sandboxed iframes never silently ignore or block
    try {
      if (window.self === window.top) {
        window.print();
      }
    } catch {
      // Cross-origin iframe: PDF download already succeeded above
    }
  };

  const handleDownloadProof = async () => {
    if (!proofUrl) return;
    try {
      const safeNo = liveReceipt.receiptNo.replace(/[^a-zA-Z0-9_-]+/g, '-');
      const file = await downloadTransferProofAsJpg(
        proofUrl,
        proofFileName || `bukti-transfer-${safeNo}.jpg`
      );
      pushToast('Bukti Transfer Diunduh', `File ${file} berhasil diunduh.`, 'teal');
    } catch {
      pushToast('Gagal Mengunduh Bukti', 'Silakan coba beberapa saat lagi.', 'amber');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-title"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
        {/* Institutional Header Banner */}
        <div
          className={`${headerTone} border-b-[3px] border-[#C59B27] px-5 py-4 text-white flex items-start justify-between gap-3`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={RECEIPT_LOGO_URL}
              alt={`Logo ${unitHeaderLabel}`}
              className="w-12 h-12 rounded-xl object-contain bg-white border border-[#D4AF37]/80 p-1 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-[11px] font-semibold tracking-wide text-[#F3E5B8] uppercase">
                {SCHOOL_INFO.name}
              </div>
              <h3 id="receipt-title" className="font-serif-brand text-base font-bold text-white leading-tight">
                {unitHeaderLabel}
              </h3>
              <div className="text-[11px] text-white/85 mt-0.5 truncate">
                NSM {SCHOOL_INFO.nsm} · NPSN {SCHOOL_INFO.npsn}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup kuitansi"
            className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-white/80 hover:text-white hover:bg-white/15 transition-colors shrink-0 no-print"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Address Bar */}
        <div className="px-5 py-2 bg-slate-50 border-b border-slate-200/80 text-[11px] text-slate-500 text-center">
          {SCHOOL_INFO.address}
        </div>

        <div className="p-5 sm:p-6 space-y-4 max-h-[76vh] overflow-y-auto">
          {/* Structured 2-Column Metadata */}
          <div className="rounded-xl bg-slate-50/90 border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-2">
              <div className="text-[10px] font-bold tracking-wider uppercase text-slate-400">
                {receiptUnit === 'TPA' ? 'Data Santri' : 'Data Murid'}
              </div>
              <div>
                <span className="text-slate-500 block">{studentFieldLabel}</span>
                <span className="font-bold text-slate-900">{liveReceipt.studentName}</span>
              </div>
              <div>
                <span className="text-slate-500 block">{groupFieldLabel}</span>
                <span className="font-medium text-slate-800">
                  {formatClassGroupLabel(liveReceipt.classGroup)}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Orang Tua / Wali</span>
                <span className="font-medium text-slate-800">{liveReceipt.parentName || '-'}</span>
              </div>
            </div>

            <div className="space-y-2 sm:border-l sm:border-slate-200 sm:pl-4">
              <div className="text-[10px] font-bold tracking-wider uppercase text-slate-400">
                Detail Transaksi
              </div>
              <div>
                <span className="text-slate-500 block">No. Kuitansi</span>
                <span className="font-mono-num font-bold text-slate-900">
                  {liveReceipt.receiptNo}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Tanggal &amp; Waktu</span>
                <span className="font-medium text-slate-900 tabular-nums">
                  {formatDateTimeDMY(liveReceipt.paidAt)}
                </span>
              </div>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 block">Metode Pembayaran</span>
                  {canEditPaymentMethod && !isEditingMethod && (
                    <button
                      type="button"
                      onClick={openMethodEditor}
                      className="px-2 py-0.5 rounded-md border border-sky-200 bg-white hover:bg-sky-50 text-[10px] font-semibold text-sky-700 inline-flex items-center gap-1 transition-colors no-print"
                    >
                      <Pencil className="w-2.5 h-2.5" />
                      <span>Edit</span>
                    </button>
                  )}
                </div>
                <span className="font-medium text-slate-800">{liveReceipt.paymentMethod}</span>
              </div>
              {liveReceipt.verifiedBy && (
                <div>
                  <span className="text-slate-500 block">Diverifikasi Oleh</span>
                  <span className="font-medium text-slate-800">{liveReceipt.verifiedBy}</span>
                </div>
              )}
            </div>
          </div>

          {/* Inline Editor Metode Pembayaran (Khusus Bendahara / Admin) */}
          {canEditPaymentMethod && isEditingMethod && (
            <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-4 space-y-3.5 no-print">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-sky-900">
                  Edit Metode Pembayaran
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsEditingMethod(false);
                    setMethodError('');
                  }}
                  aria-label="Tutup edit metode pembayaran"
                  className="p-1 rounded-md text-slate-500 hover:bg-white/80 hover:text-slate-800 transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-white border border-sky-200/80">
                <button
                  type="button"
                  onClick={() => {
                    setMethodDraft('Bayar Cash / Tunai di Kantor');
                    setMethodError('');
                  }}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                    methodDraft === 'Bayar Cash / Tunai di Kantor'
                      ? 'bg-teal-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Banknote className="w-4 h-4 shrink-0" />
                  <span>Tunai / Cash</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMethodDraft('Transfer Bank Mandiri');
                    setMethodError('');
                  }}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                    methodDraft === 'Transfer Bank Mandiri'
                      ? 'bg-sky-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Landmark className="w-4 h-4 shrink-0" />
                  <span>Transfer Bank</span>
                </button>
              </div>

              {methodDraft === 'Transfer Bank Mandiri' ? (
                <div className="space-y-3">
                  <div className="rounded-lg bg-white/90 border border-sky-200/80 px-3 py-2 text-[11px] text-sky-900 leading-relaxed">
                    <strong>{OFFICIAL_BANK_ACCOUNT.bankName}</strong> · No. Rek{' '}
                    <span className="font-mono-num font-bold">
                      {OFFICIAL_BANK_ACCOUNT.accountNumber}
                    </span>{' '}
                    a.n. {OFFICIAL_BANK_ACCOUNT.accountHolder}
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Nama Pengirim Transfer <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={senderDraft}
                      onChange={(e) => {
                        setSenderDraft(e.target.value);
                        if (methodError) setMethodError('');
                      }}
                      placeholder="Nama pemilik rekening pengirim"
                      className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Bukti Transfer <span className="text-rose-600">* (Wajib)</span>
                    </label>
                    <input
                      ref={proofFileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleMethodProofChange}
                      className="hidden"
                    />

                    {proofDraftUrl ? (
                      <div className="rounded-xl border border-sky-200 bg-white p-2.5 space-y-2">
                        <div className="rounded-lg overflow-hidden border border-slate-200 bg-slate-50 max-h-40 flex items-center justify-center">
                          <img
                            src={proofDraftUrl}
                            alt="Pratinjau bukti transfer"
                            className="max-h-40 w-auto object-contain"
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="text-slate-600 truncate">
                            {proofDraftFileName || 'bukti_transfer.jpg'}
                            {proofDraftSizeLabel ? ` (${proofDraftSizeLabel})` : ''}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={proofCompressing}
                              onClick={() => proofFileInputRef.current?.click()}
                              className="px-2.5 py-1 rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-700 font-semibold transition-colors"
                            >
                              {proofCompressing ? 'Memproses...' : 'Ganti Foto'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setProofDraftUrl('');
                                setProofDraftFileName('');
                                setProofDraftSizeLabel('');
                                if (proofFileInputRef.current) {
                                  proofFileInputRef.current.value = '';
                                }
                              }}
                              className="px-2.5 py-1 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 font-semibold transition-colors"
                            >
                              Hapus
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={proofCompressing}
                        onClick={() => proofFileInputRef.current?.click()}
                        className="w-full rounded-xl border-2 border-dashed border-sky-300 bg-white hover:bg-sky-50/70 px-3 py-4 flex flex-col items-center justify-center gap-1 text-center transition-colors disabled:opacity-60"
                      >
                        {proofCompressing ? (
                          <>
                            <Loader2 className="w-4 h-4 text-sky-600 animate-spin" />
                            <span className="text-xs font-semibold text-sky-800">
                              Mengompresi bukti transfer...
                            </span>
                          </>
                        ) : (
                          <>
                            <Upload className="w-4 h-4 text-sky-600" />
                            <span className="text-xs font-semibold text-sky-900">
                              Unggah Foto Bukti Transfer
                            </span>
                            <span className="text-[11px] text-slate-500">
                              Format JPG / PNG · otomatis tersimpan ke arsip bukti transfer
                            </span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-lg bg-white/90 border border-teal-200/80 px-3 py-2 text-[11px] text-teal-900 leading-relaxed">
                  Kuitansi, status tagihan, dan Buku Kas Umum akan diperbarui ke metode{' '}
                  <strong>Tunai / Cash di Kantor</strong>
                  {proofUrl ? ' serta lampiran bukti transfer sebelumnya akan dihapus.' : '.'}
                </div>
              )}

              {methodError && (
                <p className="text-[11px] font-medium text-rose-600">{methodError}</p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditingMethod(false);
                    setMethodError('');
                  }}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-semibold transition-colors"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={
                    proofCompressing ||
                    (methodDraft === 'Transfer Bank Mandiri' &&
                      (!proofDraftUrl || !senderDraft.trim()))
                  }
                  onClick={handleSavePaymentMethod}
                  className={`px-3.5 py-1.5 rounded-lg text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-colors disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed ${
                    methodDraft === 'Transfer Bank Mandiri'
                      ? 'bg-sky-600 hover:bg-sky-700'
                      : 'bg-teal-600 hover:bg-teal-700'
                  }`}
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Simpan Metode</span>
                </button>
              </div>
            </div>
          )}

          {/* Rincian Pos */}
          <div className="rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs font-semibold text-slate-600">
              <span>Rincian Pembayaran</span>
              <span className="text-[11px] font-normal text-slate-500">
                {liveReceipt.items.length} item pembayaran
              </span>
            </div>
            <div className="divide-y divide-slate-100">
              {liveReceipt.items.map((item, idx) => (
                <div
                  key={`${item.billId}-${idx}`}
                  className="px-4 py-3 flex items-start justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900">
                      {idx + 1}. {item.title}
                    </div>
                    <div
                      className={`text-[11px] font-medium mt-0.5 ${
                        receiptUnit === 'TPA' ? 'text-[#0F766E]' : 'text-[#1B3B6F]'
                      }`}
                    >
                      Pos {item.category}
                    </div>
                  </div>
                  <div className="font-mono-num font-bold text-slate-900 shrink-0 tabular-nums">
                    {formatRupiah(item.amount)}
                  </div>
                </div>
              ))}
            </div>
            <div
              className={`px-4 py-3.5 border-t flex items-center justify-between gap-4 ${
                receiptUnit === 'TPA'
                  ? 'bg-[#EAF7F6]/90 border-[#A3D8D3]'
                  : 'bg-[#EEF3FA]/90 border-[#BBD0EC]'
              }`}
            >
              <div className="min-w-0">
                <div
                  className={`text-[11px] font-bold uppercase tracking-wide ${
                    receiptUnit === 'TPA' ? 'text-[#0F766E]' : 'text-[#1B3B6F]'
                  }`}
                >
                  Total Pembayaran
                </div>
                <div className="text-[11px] italic text-slate-600 mt-0.5">
                  Terbilang: {formatTerbilangRupiah(liveReceipt.totalAmount)}
                </div>
              </div>
              <div
                className={`text-lg font-mono-num font-bold shrink-0 tabular-nums ${
                  receiptUnit === 'TPA' ? 'text-[#0F766E]' : 'text-[#1B3B6F]'
                }`}
              >
                {formatRupiah(liveReceipt.totalAmount)}
              </div>
            </div>
          </div>

          {/* Catatan Bendahara untuk Wali Murid */}
          {(savedNote || canEditNote) && (
            <div className="rounded-xl border border-amber-200/90 bg-amber-50/60 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                  <StickyNote className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    {canEditNote ? 'Catatan Bendahara untuk Wali Murid' : 'Catatan dari Bendahara'}
                  </span>
                </div>
                {canEditNote && !isEditingNote && savedNote && (
                  <button
                    type="button"
                    onClick={() => {
                      setNoteDraft(savedNote);
                      setIsEditingNote(true);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white hover:bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-800 inline-flex items-center gap-1 transition-colors no-print"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>Edit Catatan</span>
                  </button>
                )}
              </div>

              {canEditNote && isEditingNote ? (
                <div className="space-y-2.5 no-print">
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    placeholder="Tulis catatan tambahan untuk wali murid (misal: terima kasih, informasi sisa administrasi, atau pesan khusus)..."
                    className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs text-slate-800 leading-relaxed focus:outline-none focus:ring-2 focus:ring-amber-500 resize-y"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500 tabular-nums">
                      {noteDraft.length}/500 karakter
                    </span>
                    <div className="flex items-center gap-1.5">
                      {savedNote && (
                        <button
                          type="button"
                          onClick={handleClearNote}
                          className="px-2.5 py-1.5 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 text-[11px] font-semibold transition-colors"
                        >
                          Hapus Catatan
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setNoteDraft(savedNote);
                          setIsEditingNote(false);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-[11px] font-semibold transition-colors"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveNote}
                        className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold inline-flex items-center gap-1 shadow-xs transition-colors"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>Simpan Catatan</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : savedNote ? (
                <p className="text-xs text-slate-800 leading-relaxed whitespace-pre-line break-words">
                  {savedNote}
                </p>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setNoteDraft('');
                    setIsEditingNote(true);
                  }}
                  className="w-full rounded-lg border border-dashed border-amber-300 bg-white/80 hover:bg-white px-3 py-2 text-left text-xs font-medium text-amber-800 flex items-center justify-between gap-2 transition-colors no-print"
                >
                  <span>Tambahkan catatan tambahan untuk wali murid pada kuitansi ini...</span>
                  <span className="text-[11px] font-bold text-amber-700 shrink-0">+ Tulis</span>
                </button>
              )}
            </div>
          )}

          {/* Lampiran Bukti Transfer Permanen dari Cloud */}
          {proofUrl && (
            <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-3.5 space-y-2.5 no-print">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-sky-900">
                  <ImageIcon className="w-4 h-4 text-sky-600 shrink-0" />
                  <span>Lampiran Bukti Transfer</span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDownloadProof()}
                  className="px-2.5 py-1 rounded-lg bg-white hover:bg-sky-50 border border-sky-200 text-[11px] font-semibold text-sky-700 inline-flex items-center gap-1.5 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh JPG</span>
                </button>
              </div>
              <div className="flex items-center gap-3">
                <img
                  src={proofUrl}
                  alt="Bukti Transfer Pembayaran"
                  className="w-20 h-20 rounded-lg object-cover border border-sky-200 bg-white shrink-0"
                />
                <div className="min-w-0 text-[11px] text-slate-600 space-y-1">
                  {proofSenderName && (
                    <p className="font-semibold text-slate-800 truncate">
                      Pengirim: {proofSenderName}
                    </p>
                  )}
                  <p className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                    <Cloud className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {/^https?:\/\//i.test(proofUrl)
                        ? 'Tersimpan permanen di Supabase Storage'
                        : 'Bukti transfer terlampir'}
                    </span>
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-xs">
            <div className="flex items-center gap-2 font-bold text-emerald-700">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>STATUS: {verificationStatusText}</span>
            </div>
            <span className="text-[11px] text-slate-500">Sah Tanpa Tanda Tangan Basah</span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 no-print pt-1">
            {onDeleteReceipt && (
              <button
                type="button"
                onClick={() => onDeleteReceipt(liveReceipt)}
                className="min-h-[44px] py-2.5 px-4 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                <span>Hapus Kuitansi</span>
              </button>
            )}
            <button
              type="button"
              onClick={handlePrintOrSavePdf}
              className="flex-1 min-h-[44px] py-2.5 px-4 rounded-xl bg-[#D96B27] hover:bg-[#BF5819] text-white text-sm font-bold flex items-center justify-center gap-2 shadow-xs transition-colors"
            >
              {downloaded ? (
                <Check className="w-4 h-4 text-white" />
              ) : (
                <FileDown className="w-4 h-4" />
              )}
              <span>{downloaded ? 'PDF Tersimpan' : 'Unduh Kuitansi PDF'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] py-2.5 px-5 rounded-xl border border-[#E6E1D6] hover:bg-[#F9F7F2] text-[#1A2E23] text-sm font-semibold transition-colors"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
