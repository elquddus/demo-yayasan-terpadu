import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  Eye,
  Landmark,
  Pencil,
  Coins,
  Plus,
  Receipt,
  Search,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  BillCategory,
  BillItem,
  CashbookEntry,
  ClassGroup,
  PaymentMethod,
  SavingsTransaction,
  SavingsType,
  Student,
} from '../../types/school';
import { formatClassGroupLabel, formatDateDMY, formatDateID, formatRupiah } from '../../utils/formatters';
import { resolveRecordUnit } from '../../utils/unitConfig';
import { StudentPaymentStatusPanel } from './StudentPaymentStatusPanel';
import {
  TransferProofArchiveBatch,
  TransferProofArchivePanel,
  TransferProofPreviewPayload,
} from './TransferProofArchivePanel';

interface BendaharaTabunganPanelProps {
  students: Student[];
  bills: BillItem[];
  savingsTx: SavingsTransaction[];
  cashbook: CashbookEntry[];
  pendingSavings: SavingsTransaction[];
  onValidatePendingSavings: (txId: string) => void;
  onRejectPendingSavings?: (txId: string) => void;
  onRecordTreasurerSavings?: (
    studentId: string,
    amount: number,
    method: PaymentMethod,
    note?: string
  ) => void;
  onOpenAdjustSavings: (studentId?: string, type?: SavingsType) => void;
  onQuickCreateBill: (studentId: string, category: BillCategory, month: string) => void;
  onCreateTabunganWajibBill: () => void;
  onMarkPaidCash: (billIds: string[]) => void;
  onVerifyBill: (billId: string) => void;
  onDeleteBill?: (bill: BillItem, studentName: string) => void;
  onPreviewProof: (payload: TransferProofPreviewPayload) => void;
  onDownloadProofJpg: (batch: TransferProofArchiveBatch) => void;
  onViewBillsReceipt?: (paidBills: BillItem[]) => void;
  onDownloadBillsReceiptPdf?: (paidBills: BillItem[]) => void;
  onViewBatchReceipt?: (batch: TransferProofArchiveBatch) => void;
  onDownloadBatchReceiptPdf?: (batch: TransferProofArchiveBatch) => void;
  onVerifyBatch: (billIds: string[]) => void;
  onRejectBatch: (target: {
    billIds: string[];
    studentName: string;
    totalAmount: number;
  }) => void;
  onEditCash: (entry: CashbookEntry) => void;
  onDeleteCash: (entry: CashbookEntry) => void;
  onDeleteSavingsTx?: (tx: SavingsTransaction, studentName: string) => void;
}

type SavingsFocusMode = 'semua' | 'wajib' | 'harian';

export const BendaharaTabunganPanel: React.FC<BendaharaTabunganPanelProps> = ({
  students,
  bills,
  savingsTx,
  cashbook,
  pendingSavings,
  onValidatePendingSavings,
  onRejectPendingSavings,
  onRecordTreasurerSavings,
  onOpenAdjustSavings,
  onQuickCreateBill,
  onCreateTabunganWajibBill,
  onMarkPaidCash,
  onVerifyBill,
  onDeleteBill,
  onPreviewProof,
  onDownloadProofJpg,
  onViewBillsReceipt,
  onDownloadBillsReceiptPdf,
  onViewBatchReceipt,
  onDownloadBatchReceiptPdf,
  onVerifyBatch,
  onRejectBatch,
  onEditCash,
  onDeleteCash,
  onDeleteSavingsTx,
}) => {
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState<ClassGroup | 'Semua'>('Semua');
  const [savingsFocus, setSavingsFocus] = useState<SavingsFocusMode>('semua');
  const [showRecordWajibModal, setShowRecordWajibModal] = useState(false);
  const [wajibStudentId, setWajibStudentId] = useState('');
  const [wajibAmount, setWajibAmount] = useState(20000);
  const [wajibMethod, setWajibMethod] = useState<PaymentMethod>('Transfer Bank Mandiri');
  const [wajibNote, setWajibNote] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(50);

  useEffect(() => {
    setVisibleLimit(50);
  }, [search, classFilter, savingsFocus]);

  const pendingSectionRef = useRef<HTMLElement | null>(null);
  const ledgerSectionRef = useRef<HTMLElement | null>(null);

  // Strictly enforce Unit RA only: Unit TPA does NOT have Tabungan
  const activeStudents = useMemo(
    () =>
      students.filter(
        (s) => !s.archived && s.status !== 'Nonaktif' && resolveRecordUnit(s) === 'RA'
      ),
    [students]
  );

  const raStudentIdSet = useMemo(
    () => new Set(students.filter((s) => resolveRecordUnit(s) === 'RA').map((s) => s.id)),
    [students]
  );

  const totals = useMemo(() => {
    const wajib = activeStudents.reduce(
      (sum, s) => sum + s.mandatorySavingsBalance,
      0
    );
    const harian = activeStudents.reduce((sum, s) => sum + s.dailySavingsBalance, 0);
    return {
      wajib,
      harian,
      combined: wajib + harian,
      studentCount: activeStudents.length,
    };
  }, [activeStudents]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = activeStudents.filter((s) => {
      const matchClass = classFilter === 'Semua' || s.classGroup === classFilter;
      const matchSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.nis.includes(q) ||
        s.parentName.toLowerCase().includes(q);
      return matchClass && matchSearch;
    });

    if (savingsFocus === 'wajib') {
      return [...list].sort(
        (a, b) =>
          b.mandatorySavingsBalance - a.mandatorySavingsBalance ||
          a.name.localeCompare(b.name)
      );
    }
    if (savingsFocus === 'harian') {
      return [...list].sort(
        (a, b) =>
          b.dailySavingsBalance - a.dailySavingsBalance ||
          a.name.localeCompare(b.name)
      );
    }
    return list;
  }, [activeStudents, classFilter, search, savingsFocus]);

  const savingsCashbook = useMemo(
    () =>
      cashbook.filter((c) => {
        if (savingsFocus === 'wajib') return c.category === 'Tabungan Wajib';
        if (savingsFocus === 'harian') return c.category === 'Tabungan Harian';
        return c.category === 'Tabungan Wajib' || c.category === 'Tabungan Harian';
      }),
    [cashbook, savingsFocus]
  );

  const recentSavingsTx = useMemo(
    () =>
      savingsTx
        .filter((tx) => {
          if (!raStudentIdSet.has(tx.studentId)) return false;
          if (savingsFocus === 'wajib') return tx.savingsType === 'Tabungan Wajib';
          if (savingsFocus === 'harian') return tx.savingsType === 'Tabungan Harian';
          return true;
        })
        .slice(0, 20),
    [savingsTx, raStudentIdSet, savingsFocus]
  );

  const handleSummaryCardAction = (mode: SavingsFocusMode) => {
    const nextMode: SavingsFocusMode =
      mode === 'semua' ? 'semua' : savingsFocus === mode ? 'semua' : mode;
    setSavingsFocus(nextMode);

    if (mode === 'semua' && pendingSavings.length > 0 && pendingSectionRef.current) {
      pendingSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (mode === 'harian' && nextMode === 'harian' && pendingSavings.length > 0 && pendingSectionRef.current) {
      pendingSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    ledgerSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSummaryCardKeyDown = (
    e: React.KeyboardEvent<HTMLDivElement>,
    mode: SavingsFocusMode
  ) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleSummaryCardAction(mode);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Ringkasan Dana Tabungan */}
      <section className="rounded-2xl bg-white border border-slate-200/80 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-serif-brand text-base sm:text-lg font-bold text-[#1A2E23]">
              Tabungan
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {totals.studentCount} siswa aktif · Wajib &amp; Harian
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onRecordTreasurerSavings && (
              <button
                type="button"
                onClick={() => {
                  setWajibStudentId(activeStudents[0]?.id || '');
                  setWajibAmount(20000);
                  setWajibMethod('Transfer Bank Mandiri');
                  setWajibNote('');
                  setShowRecordWajibModal(true);
                }}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#1B3B6F] hover:bg-[#142D56] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Setoran</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenAdjustSavings(undefined, 'Tabungan Harian')}
              className="min-h-[36px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
            >
              <Coins className="w-3.5 h-3.5 text-[#1B3B6F]" />
              <span>Koreksi</span>
            </button>
            <button
              type="button"
              onClick={onCreateTabunganWajibBill}
              className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#D96B27] hover:bg-[#BF5819] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>Tagih</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
          <div
            role="button"
            tabIndex={0}
            aria-pressed={savingsFocus === 'wajib'}
            onClick={() => handleSummaryCardAction('wajib')}
            onKeyDown={(e) => handleSummaryCardKeyDown(e, 'wajib')}
            className={`p-4 cursor-pointer select-none transition-colors ${
              savingsFocus === 'wajib' ? 'bg-sky-50/70' : 'hover:bg-slate-50/70'
            }`}
          >
            <div className="text-[11px] font-medium text-slate-500">Wajib</div>
            <div className="font-mono-num text-xl font-bold text-[#1B3B6F] mt-0.5">
              {formatRupiah(totals.wajib)}
            </div>
          </div>

          <div
            role="button"
            tabIndex={0}
            aria-pressed={savingsFocus === 'harian'}
            onClick={() => handleSummaryCardAction('harian')}
            onKeyDown={(e) => handleSummaryCardKeyDown(e, 'harian')}
            className={`p-4 cursor-pointer select-none transition-colors ${
              savingsFocus === 'harian' ? 'bg-teal-50/70' : 'hover:bg-slate-50/70'
            }`}
          >
            <div className="text-[11px] font-medium text-slate-500">Harian</div>
            <div className="font-mono-num text-xl font-bold text-teal-700 mt-0.5">
              {formatRupiah(totals.harian)}
            </div>
          </div>

          <div
            role="button"
            tabIndex={0}
            aria-pressed={savingsFocus === 'semua'}
            onClick={() => handleSummaryCardAction('semua')}
            onKeyDown={(e) => handleSummaryCardKeyDown(e, 'semua')}
            className={`p-4 cursor-pointer select-none transition-colors ${
              savingsFocus === 'semua' ? 'bg-slate-50' : 'hover:bg-slate-50/70'
            }`}
          >
            <div className="text-[11px] font-medium text-slate-500">
              Total{pendingSavings.length > 0 ? ` · ${pendingSavings.length} pending` : ''}
            </div>
            <div className="font-mono-num text-xl font-bold text-slate-900 mt-0.5">
              {formatRupiah(totals.combined)}
            </div>
          </div>
        </div>
      </section>

      {/* Validasi Setoran Tabungan Menunggu Verifikasi Bendahara */}
      {pendingSavings.length > 0 && (
        <section
          ref={pendingSectionRef}
          className="rounded-2xl bg-sky-50/80 border border-sky-200 p-5 space-y-3 scroll-mt-24"
        >
          <div>
            <h3 className="text-sm font-bold text-sky-900">
              Validasi Setoran Tabungan Menunggu Verifikasi ({pendingSavings.length})
            </h3>
            <p className="text-xs text-sky-800/80 mt-0.5">
              Mencakup setoran Tabungan Wajib via Transfer Bank Mandiri, setoran tunai ke Bendahara, dan titipan yang menunggu validasi.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pendingSavings.map((tx) => {
              const stu = students.find((s) => s.id === tx.studentId);
              const isTransfer =
                tx.paymentMethod === 'Transfer Bank Mandiri' ||
                Boolean(tx.transferProofImage) ||
                /transfer/i.test(tx.note);
              return (
                <div
                  key={tx.id}
                  className="rounded-xl bg-white border border-sky-200 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-md bg-sky-50 border border-sky-200 text-sky-800 text-[10px] font-bold">
                        {tx.savingsType}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-bold inline-flex items-center gap-1 ${
                          isTransfer
                            ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                            : 'bg-teal-50 border-teal-200 text-teal-700'
                        }`}
                      >
                        {isTransfer ? (
                          <Landmark className="w-3 h-3" />
                        ) : (
                          <Banknote className="w-3 h-3" />
                        )}
                        {isTransfer ? 'Transfer Bank Mandiri' : 'Tunai / Cash'}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-slate-900 truncate">
                      {stu?.name} ({formatClassGroupLabel(stu?.classGroup)})
                    </div>
                    <div className="text-xs text-slate-500">
                      {formatDateID(tx.date)} {tx.time}
                      {tx.transferSenderName ? ` · Pengirim: ${tx.transferSenderName}` : ''}
                    </div>
                    <div className="text-xs text-slate-600 line-clamp-2">{tx.note}</div>
                  </div>
                  <div className="text-left sm:text-right shrink-0 space-y-2">
                    <div className="font-mono-num text-sm font-bold text-teal-600">
                      +{formatRupiah(tx.amount)}
                    </div>
                    <div className="flex flex-wrap sm:justify-end items-center gap-1.5">
                      {tx.transferProofImage && (
                        <button
                          type="button"
                          onClick={() =>
                            onPreviewProof({
                              studentName: stu?.name || 'Santri',
                              senderName: tx.transferSenderName || stu?.parentName || 'Wali Murid',
                              submittedAt: `${formatDateDMY(tx.date)} ${tx.time}`,
                              totalAmount: tx.amount,
                              image: tx.transferProofImage!,
                              items: [
                                {
                                  id: tx.id,
                                  studentId: tx.studentId,
                                  category: 'Tabungan Wajib',
                                  title: tx.note || `Setoran ${tx.savingsType}`,
                                  description: tx.recordedBy,
                                  month: formatDateID(tx.date),
                                  amount: tx.amount,
                                  dueDate: tx.date,
                                  status: 'Menunggu Verifikasi Bendahara',
                                },
                              ],
                              status: 'Menunggu Verifikasi Bendahara',
                            })
                          }
                          className="min-h-[32px] px-2.5 py-1 rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Bukti</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onValidatePendingSavings(tx.id)}
                        className="min-h-[32px] px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Validasi</span>
                      </button>
                      {onRejectPendingSavings && (
                        <button
                          type="button"
                          onClick={() => onRejectPendingSavings(tx.id)}
                          className="min-h-[32px] px-2.5 py-1 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Tolak</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Buku Besar Saldo Tabungan Per Santri */}
      <section
        ref={ledgerSectionRef}
        className="rounded-2xl bg-white border border-slate-200 overflow-hidden scroll-mt-24"
      >
        <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold text-slate-900">
                Buku Besar Saldo Tabungan Santri ({filteredStudents.length})
              </h3>
              {savingsFocus !== 'semua' && (
                <button
                  type="button"
                  onClick={() => setSavingsFocus('semua')}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors ${
                    savingsFocus === 'wajib'
                      ? 'bg-sky-100 text-sky-800 hover:bg-sky-200'
                      : 'bg-teal-100 text-teal-800 hover:bg-teal-200'
                  }`}
                >
                  Fokus: {savingsFocus === 'wajib' ? 'Tabungan Wajib' : 'Tabungan Harian'} ×
                </button>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Cek rincian saldo Tabungan Wajib &amp; Tabungan Harian tiap santri serta lakukan koreksi pembukuan bila diperlukan.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value as ClassGroup | 'Semua')}
              aria-label="Filter kelas tabungan"
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700"
            >
              <option value="Semua">Semua Kelas</option>
              <option value="PG">PG (Play Group)</option>
              <option value="RA A1">RA A1</option>
              <option value="RA A2">RA A2</option>
              <option value="RA B1">RA B1-Mekkah</option>
              <option value="RA B2">RA B2-Madinah</option>
            </select>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari santri..."
                className="w-full sm:w-48 min-h-[38px] pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-3 px-4 font-semibold">Santri &amp; Kelompok</th>
                <th className="py-3 px-4 font-semibold text-right">Tabungan Wajib</th>
                <th className="py-3 px-4 font-semibold text-right">Tabungan Harian</th>
                <th className="py-3 px-4 font-semibold text-right">Total Saldo</th>
                <th className="py-3 px-4 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredStudents.slice(0, visibleLimit).map((stu) => (
                <tr key={stu.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-900">{stu.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {formatClassGroupLabel(stu.classGroup)} · NIS {stu.nis}
                    </div>
                  </td>
                  <td
                    className={`py-3 px-4 text-right font-mono-num font-semibold text-sky-700 whitespace-nowrap ${
                      savingsFocus === 'wajib' ? 'bg-sky-50/70' : ''
                    }`}
                  >
                    {formatRupiah(stu.mandatorySavingsBalance)}
                  </td>
                  <td
                    className={`py-3 px-4 text-right font-mono-num font-semibold text-teal-700 whitespace-nowrap ${
                      savingsFocus === 'harian' ? 'bg-teal-50/70' : ''
                    }`}
                  >
                    {formatRupiah(stu.dailySavingsBalance)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-num font-bold text-slate-900 whitespace-nowrap">
                    {formatRupiah(stu.mandatorySavingsBalance + stu.dailySavingsBalance)}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenAdjustSavings(stu.id, 'Tabungan Wajib')}
                        className="min-h-[30px] px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] font-semibold"
                      >
                        Ubah Wajib
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenAdjustSavings(stu.id, 'Tabungan Harian')}
                        className="min-h-[30px] px-2.5 py-1 rounded-lg border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 text-[11px] font-semibold"
                      >
                        Ubah Harian
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filteredStudents.length > visibleLimit && (
          <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-600">
              Menampilkan <strong className="font-mono-num">{Math.min(visibleLimit, filteredStudents.length)}</strong> dari{' '}
              <strong className="font-mono-num">{filteredStudents.length}</strong> santri
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setVisibleLimit((prev) => prev + 50)}
                className="min-h-[34px] px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-semibold transition-colors"
              >
                Tampilkan 50 Lagi
              </button>
              <button
                type="button"
                onClick={() => setVisibleLimit(filteredStudents.length)}
                className="min-h-[34px] px-3 py-1.5 rounded-lg text-sky-700 hover:bg-sky-50 font-semibold transition-colors"
              >
                Tampilkan Semua
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Status Pembayaran Tagihan Tabungan Wajib */}
      <StudentPaymentStatusPanel
        students={students}
        bills={bills}
        lockedCategory="Tabungan Wajib"
        onMarkPaidCash={onMarkPaidCash}
        onVerifyBill={onVerifyBill}
        onQuickCreateBill={onQuickCreateBill}
        onDeleteBill={onDeleteBill}
        onViewReceipt={onViewBillsReceipt}
        onDownloadReceiptPdf={onDownloadBillsReceiptPdf}
      />

      {/* Arsip Bukti Transfer Tabungan Wajib */}
      <TransferProofArchivePanel
        bills={bills}
        students={students}
        lockedCategory="Tabungan Wajib"
        onPreviewBatch={onPreviewProof}
        onDownloadJpg={onDownloadProofJpg}
        onViewReceipt={onViewBatchReceipt}
        onDownloadReceiptPdf={onDownloadBatchReceiptPdf}
        onVerifyBatch={onVerifyBatch}
        onRejectBatch={onRejectBatch}
      />

      {/* Riwayat Transaksi & Mutasi Kas Tabungan */}
      <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Mutasi Terakhir Kas{' '}
              {savingsFocus === 'wajib'
                ? 'Tabungan Wajib'
                : savingsFocus === 'harian'
                  ? 'Tabungan Harian'
                  : 'Tabungan'}{' '}
              ({savingsCashbook.length})
            </h3>
            <p className="text-xs text-slate-500">
              Catatan arus masuk/keluar pos Tabungan Wajib dan Tabungan Harian di Buku Kas Umum.
            </p>
          </div>
          {savingsFocus !== 'semua' && (
            <button
              type="button"
              onClick={() => setSavingsFocus('semua')}
              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
            >
              Tampilkan Semua Mutasi
            </button>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-3 px-4 font-semibold">Tanggal</th>
                <th className="py-3 px-4 font-semibold">Jenis</th>
                <th className="py-3 px-4 font-semibold">Uraian</th>
                <th className="py-3 px-4 font-semibold text-right">Nominal</th>
                <th className="py-3 px-4 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {savingsCashbook.slice(0, 15).map((entry) => (
                <tr key={entry.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-mono-num text-xs text-slate-600 whitespace-nowrap">
                    {formatDateDMY(entry.date)} · {entry.time}
                  </td>
                  <td className="py-3 px-4 font-semibold text-teal-700 whitespace-nowrap">
                    {entry.category}
                  </td>
                  <td className="py-3 px-4 text-slate-800">{entry.description}</td>
                  <td
                    className={`py-3 px-4 text-right font-mono-num font-bold whitespace-nowrap ${
                      entry.type === 'Masuk' ? 'text-teal-600' : 'text-rose-600'
                    }`}
                  >
                    {entry.type === 'Masuk' ? '+' : '-'}
                    {formatRupiah(entry.amount)}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEditCash({ ...entry })}
                        aria-label="Edit mutasi kas tabungan"
                        className="p-2 rounded-lg text-slate-500 hover:text-sky-600 hover:bg-sky-50"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCash(entry)}
                        aria-label="Hapus mutasi kas tabungan"
                        className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {savingsCashbook.length === 0 && recentSavingsTx.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 px-4 text-center text-xs text-slate-500">
                    Belum ada mutasi kas tabungan tercatat.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Riwayat Transaksi Tabungan Siswa (Sinkron Bendahara, Guru, & Wali Murid) */}
      {onDeleteSavingsTx && (
        <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Riwayat Transaksi Tabungan Siswa ({recentSavingsTx.length})
              </h3>
              <p className="text-xs text-slate-500">
                Menghapus transaksi tabungan di sini otomatis menyesuaikan saldo di akun Bendahara, Guru, dan Wali Murid.
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-3 px-4 font-semibold">Tanggal</th>
                  <th className="py-3 px-4 font-semibold">Siswa &amp; Jenis</th>
                  <th className="py-3 px-4 font-semibold">Keterangan</th>
                  <th className="py-3 px-4 font-semibold text-right">Nominal</th>
                  <th className="py-3 px-4 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentSavingsTx.map((tx) => {
                  const stu = students.find((s) => s.id === tx.studentId);
                  const stuName = stu?.name ?? 'Siswa';
                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono-num text-xs text-slate-600 whitespace-nowrap">
                        {formatDateDMY(tx.date)}
                        {tx.time ? ` · ${tx.time}` : ''}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{stuName}</div>
                        <div className="text-[11px] text-sky-700 font-medium">
                          {tx.savingsType} · {tx.validationStatus}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        <div>{tx.note}</div>
                        <div className="text-[11px] text-slate-400">{tx.recordedBy}</div>
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono-num font-bold whitespace-nowrap ${
                          tx.direction === 'Masuk' ? 'text-teal-600' : 'text-rose-600'
                        }`}
                      >
                        {tx.direction === 'Masuk' ? '+' : '-'}
                        {formatRupiah(tx.amount)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onDeleteSavingsTx(tx, stuName)}
                          aria-label={`Hapus transaksi ${tx.savingsType} ${stuName}`}
                          className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {recentSavingsTx.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-6 px-4 text-center text-xs text-slate-500">
                      Belum ada riwayat transaksi tabungan siswa.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Modal Catat Setoran Tabungan Wajib Langsung oleh Bendahara (Transfer / Tunai) */}
      {showRecordWajibModal && onRecordTreasurerSavings && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const targetId = wajibStudentId || activeStudents[0]?.id;
              if (!targetId || wajibAmount < 1000) return;
              onRecordTreasurerSavings(targetId, wajibAmount, wajibMethod, wajibNote);
              setShowRecordWajibModal(false);
            }}
            className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Catat Setoran Tabungan Wajib
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Khusus Tabungan Wajib (Transfer Bank Mandiri atau Cash/Tunai ke Bendahara). Tabungan Harian dicatat tunai oleh Wali Kelas.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRecordWajibModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Pilih Santri (Unit RA)
              </label>
              <select
                value={wajibStudentId || activeStudents[0]?.id || ''}
                onChange={(e) => setWajibStudentId(e.target.value)}
                required
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-900"
              >
                {activeStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({formatClassGroupLabel(s.classGroup)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Metode Penerimaan
              </label>
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100">
                <button
                  type="button"
                  onClick={() => setWajibMethod('Transfer Bank Mandiri')}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    wajibMethod === 'Transfer Bank Mandiri'
                      ? 'bg-white text-sky-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Landmark className="w-3.5 h-3.5" />
                  <span>Transfer Bank</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWajibMethod('Bayar Cash / Tunai di Kantor')}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    wajibMethod !== 'Transfer Bank Mandiri'
                      ? 'bg-white text-teal-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Banknote className="w-3.5 h-3.5" />
                  <span>Cash / Tunai</span>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nominal Setoran (Rp)
              </label>
              <div className="grid grid-cols-4 gap-1.5 mb-2">
                {[20000, 50000, 100000, 200000].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setWajibAmount(v)}
                    className={`min-h-[34px] rounded-lg text-xs font-mono-num font-semibold border cursor-pointer ${
                      wajibAmount === v
                        ? 'bg-sky-50 border-sky-500 text-sky-700'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {v / 1000}rb
                  </button>
                ))}
              </div>
              <input
                type="text"
                inputMode="numeric"
                value={wajibAmount > 0 ? wajibAmount.toLocaleString('id-ID') : ''}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, '');
                  setWajibAmount(digits ? Number(digits) : 0);
                }}
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 font-mono-num text-sm font-semibold text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Catatan (Opsional)
              </label>
              <input
                type="text"
                value={wajibNote}
                onChange={(e) => setWajibNote(e.target.value)}
                placeholder="Contoh: Transfer a.n. Orang Tua / Setoran bulan ini"
                className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-900"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowRecordWajibModal(false)}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={wajibAmount < 1000 || activeStudents.length === 0}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1B3B6F] hover:bg-[#142D56] disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold cursor-pointer"
              >
                Simpan &amp; Terbitkan Kuitansi
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
