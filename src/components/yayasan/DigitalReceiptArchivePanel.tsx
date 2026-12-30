import React, { useMemo, useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  Eye,
  FileDown,
  Landmark,
  Loader2,
  Receipt,
  Search,
  Trash2,
} from 'lucide-react';
import {
  ClassGroup,
  DigitalReceipt,
  Student,
  UnitFilterMode,
} from '../../types/school';
import {
  formatClassGroupLabel,
  formatDateTimeDMY,
  formatRupiah,
} from '../../utils/formatters';
import { resolveReceiptUnit } from '../../utils/receiptPdf';
import { getClassGroupsForUnit } from '../../utils/unitConfig';

interface DigitalReceiptArchivePanelProps {
  receipts: DigitalReceipt[];
  students: Student[];
  activeUnitFilter: UnitFilterMode;
  onViewReceipt: (receipt: DigitalReceipt) => void;
  onDownloadReceiptPdf: (receipt: DigitalReceipt) => Promise<void> | void;
  onDeleteReceipt?: (receipt: DigitalReceipt) => void;
}

type PaymentMethodFilter = 'Semua' | 'Transfer' | 'Tunai';

function isTransferMethod(method: string): boolean {
  const lower = method.toLowerCase();
  return (
    lower.includes('transfer') ||
    lower.includes('mandiri') ||
    lower.includes('qris') ||
    lower.includes('bank') ||
    lower.includes('virtual')
  );
}

export const DigitalReceiptArchivePanel: React.FC<
  DigitalReceiptArchivePanelProps
> = ({
  receipts,
  students,
  activeUnitFilter,
  onViewReceipt,
  onDownloadReceiptPdf,
  onDeleteReceipt,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [methodFilter, setMethodFilter] = useState<PaymentMethodFilter>('Semua');
  const [classFilter, setClassFilter] = useState<ClassGroup | 'Semua'>('Semua');
  const [downloadingReceiptNo, setDownloadingReceiptNo] = useState<string | null>(
    null
  );

  const classOptions = useMemo(() => {
    if (activeUnitFilter === 'RA') return getClassGroupsForUnit('RA');
    if (activeUnitFilter === 'TPA') return getClassGroupsForUnit('TPA');
    return [...getClassGroupsForUnit('RA'), ...getClassGroupsForUnit('TPA')];
  }, [activeUnitFilter]);

  const effectiveClassFilter =
    classFilter === 'Semua' || classOptions.includes(classFilter)
      ? classFilter
      : 'Semua';

  const summary = useMemo(() => {
    let totalNominal = 0;
    let transferCount = 0;
    let cashCount = 0;
    for (const r of receipts) {
      totalNominal += r.totalAmount;
      if (isTransferMethod(r.paymentMethod)) {
        transferCount += 1;
      } else {
        cashCount += 1;
      }
    }
    return {
      totalCount: receipts.length,
      totalNominal,
      transferCount,
      cashCount,
    };
  }, [receipts]);

  const filteredReceipts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return receipts.filter((r) => {
      if (effectiveClassFilter !== 'Semua' && r.classGroup !== effectiveClassFilter) {
        return false;
      }
      if (methodFilter === 'Transfer' && !isTransferMethod(r.paymentMethod)) {
        return false;
      }
      if (methodFilter === 'Tunai' && isTransferMethod(r.paymentMethod)) {
        return false;
      }
      if (!q) return true;
      const stu = students.find((s) => s.id === r.studentId);
      const haystack = [
        r.receiptNo,
        r.studentName,
        formatClassGroupLabel(r.classGroup),
        r.paymentMethod,
        r.paidAt,
        stu?.nis || '',
        stu?.parentName || '',
        r.note || '',
        ...r.items.map((i) => `${i.category} ${i.title}`),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [receipts, effectiveClassFilter, methodFilter, searchQuery, students]);

  const filteredTotalNominal = useMemo(
    () => filteredReceipts.reduce((sum, r) => sum + r.totalAmount, 0),
    [filteredReceipts]
  );

  const handleDownloadClick = async (receipt: DigitalReceipt) => {
    if (downloadingReceiptNo) return;
    setDownloadingReceiptNo(receipt.receiptNo);
    try {
      await onDownloadReceiptPdf(receipt);
    } finally {
      setDownloadingReceiptNo(null);
    }
  };

  return (
    <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-serif-brand text-base sm:text-lg font-bold text-[#1A2E23]">
            Kuitansi
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {filteredReceipts.length} dari {receipts.length} · {formatRupiah(filteredTotalNominal)}
          </p>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-100 border-b border-slate-100">
        <div className="p-4">
          <div className="text-[11px] font-medium text-slate-500">Total</div>
          <div className="font-mono-num text-lg font-bold text-slate-900 mt-0.5">
            {summary.totalCount}
          </div>
        </div>

        <div className="p-4">
          <div className="text-[11px] font-medium text-slate-500">Nominal</div>
          <div className="font-mono-num text-lg font-bold text-teal-700 mt-0.5 truncate">
            {formatRupiah(summary.totalNominal)}
          </div>
        </div>

        <div className="p-4">
          <div className="text-[11px] font-medium text-slate-500">Transfer</div>
          <div className="font-mono-num text-lg font-bold text-sky-700 mt-0.5">
            {summary.transferCount}
          </div>
        </div>

        <div className="p-4">
          <div className="text-[11px] font-medium text-slate-500">Tunai</div>
          <div className="font-mono-num text-lg font-bold text-slate-900 mt-0.5">
            {summary.cashCount}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="px-5 py-3.5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            {(
              [
                { id: 'Semua', label: `Semua (${summary.totalCount})` },
                { id: 'Transfer', label: `Transfer (${summary.transferCount})` },
                { id: 'Tunai', label: `Tunai (${summary.cashCount})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMethodFilter(opt.id)}
                className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  methodFilter === opt.id
                    ? 'bg-white text-sky-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <select
            value={effectiveClassFilter}
            onChange={(e) => setClassFilter(e.target.value as ClassGroup | 'Semua')}
            aria-label="Filter kelas kuitansi"
            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700"
          >
            <option value="Semua">Semua Kelas / Halaqah</option>
            {classOptions.map((cg) => (
              <option key={cg} value={cg}>
                {formatClassGroupLabel(cg)}
              </option>
            ))}
          </select>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari no. kuitansi, murid, rincian..."
            className="w-full sm:w-64 min-h-[38px] pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>
      </div>

      {/* Receipt Table */}
      <div className="overflow-x-auto">
        {filteredReceipts.length === 0 ? (
          <div className="p-8 text-center space-y-1.5">
            <p className="text-sm font-semibold text-slate-700">
              Belum ada kuitansi digital yang cocok dengan filter ini
            </p>
            <p className="text-xs text-slate-500">
              Kuitansi digital otomatis diterbitkan saat pembayaran tagihan diverifikasi atau diterima tunai.
            </p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-3 px-4 font-semibold">No. Kuitansi &amp; Waktu</th>
                <th className="py-3 px-4 font-semibold">Siswa / Santri</th>
                <th className="py-3 px-4 font-semibold">Rincian Pembayaran</th>
                <th className="py-3 px-4 font-semibold">Metode</th>
                <th className="py-3 px-4 font-semibold text-right">Total Lunas</th>
                <th className="py-3 px-4 font-semibold text-right">Aksi Kuitansi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredReceipts.map((receipt) => {
                const unit = resolveReceiptUnit(receipt, students);
                const isDownloading = downloadingReceiptNo === receipt.receiptNo;
                return (
                  <tr
                    key={`${receipt.receiptNo}-${receipt.studentId}`}
                    className="hover:bg-slate-50/70"
                  >
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-mono-num text-xs font-bold text-slate-900">
                        {receipt.receiptNo}
                      </div>
                      <div className="font-mono-num text-[11px] text-slate-500 mt-0.5">
                        {formatDateTimeDMY(receipt.paidAt)}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-semibold text-slate-900">
                        {receipt.studentName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {formatClassGroupLabel(receipt.classGroup)} · Unit {unit}
                      </div>
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      <div className="space-y-0.5">
                        {receipt.items.map((item) => (
                          <div
                            key={`${receipt.receiptNo}-${item.billId}`}
                            className="text-xs text-slate-700 truncate"
                            title={`${item.category} - ${item.title}`}
                          >
                            <span className="font-semibold text-sky-700">
                              {item.category}
                            </span>{' '}
                            · {item.title}
                          </div>
                        ))}
                        {receipt.note?.trim() && (
                          <div
                            className="text-[11px] text-amber-800 bg-amber-50/90 border border-amber-200/70 rounded px-1.5 py-0.5 truncate mt-1"
                            title={`Catatan Bendahara: ${receipt.note}`}
                          >
                            Catatan: {receipt.note}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 font-medium text-teal-700">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>{receipt.paymentMethod}</span>
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num font-bold text-slate-900 whitespace-nowrap">
                      {formatRupiah(receipt.totalAmount)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onViewReceipt(receipt)}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5 text-sky-600" />
                          <span>Lihat Kuitansi</span>
                        </button>
                        <button
                          type="button"
                          disabled={isDownloading}
                          onClick={() => void handleDownloadClick(receipt)}
                          className="min-h-[34px] px-3 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors"
                        >
                          {isDownloading ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <FileDown className="w-3.5 h-3.5" />
                          )}
                          <span>{isDownloading ? 'Menyiapkan...' : 'Unduh PDF'}</span>
                        </button>
                        {onDeleteReceipt && (
                          <button
                            type="button"
                            onClick={() => onDeleteReceipt(receipt)}
                            title={`Hapus kuitansi ${receipt.receiptNo}`}
                            className="min-h-[34px] px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Hapus</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
};
