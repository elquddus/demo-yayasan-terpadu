import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Calculator,
  CalendarHeart,
  Check,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Copy,
  Download,
  Eye,
  HeartHandshake,
  History,
  Image as ImageIcon,
  Loader2,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Upload,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { OFFICIAL_OFFICE_PAYMENT, SCHOOL_INFO } from '../../data/initialData';
import {
  fetchZiswafOverview,
  invalidateZiswafOverviewCache,
  saveZiswafCommitment,
  submitZiswafTransaction,
} from '../../services/ziswafService';
import { getAuthHeaders } from '../../services/realtimeSync';
import {
  DEFAULT_ZISWAF_SETTINGS,
  ZISWAF_CATEGORIES,
  type ZakatCalculationType,
  type ZiswafCategory,
  type ZiswafOverviewPayload,
  type ZiswafPaymentMethod,
  type ZiswafProgram,
  type ZiswafTransaction,
} from '../../types/ziswaf';
import { formatDateTimeDMY, formatRupiah } from '../../utils/formatters';
import {
  formatGoldUpdatedWIB,
  LIVE_GOLD_SOURCE_LABEL,
  MANUAL_GOLD_SOURCE_LABEL,
  ZISWAF_SETTINGS_BROADCAST_CHANNEL,
} from '../../utils/goldPriceFetcher';
import { compressTransferProofUnder80KB } from '../../utils/imageCompression';
import {
  downloadQrisPosterImage,
  downloadZiswafReceiptImage,
  renderQrisPosterDataUrl,
  renderZiswafReceiptDataUrl,
} from '../../utils/ziswafReceiptCanvas';

interface ZiswafWaliPanelProps {
  donorName: string;
  studentName: string;
  onPushToast?: (title: string, desc: string, tone?: 'teal' | 'sky' | 'amber') => void;
  onBackHome?: () => void;
  isTPA?: boolean;
}

type WaliZiswafTab = 'kampanye' | 'kalkulator' | 'riwayat';

const QUICK_NOMINALS = [10_000, 20_000, 50_000, 100_000];
const COMMITMENT_PRESETS = [50_000, 100_000, 200_000, 300_000, 500_000];

function parseRupiahInput(raw: string): number {
  const digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return 0;
  const parsed = Number.parseInt(digits, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatInputNumber(val: number): string {
  if (!val || val <= 0) return '';
  return new Intl.NumberFormat('id-ID').format(val);
}

async function uploadOrInlineZiswafProof(file: File): Promise<string> {
  const compressed = await compressTransferProofUnder80KB(file);
  return compressed.dataUrl;
}

export const ZiswafWaliPanel: React.FC<ZiswafWaliPanelProps> = ({
  donorName,
  studentName,
  onPushToast,
  onBackHome,
  isTPA = false,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<WaliZiswafTab>('kampanye');
  const [overview, setOverview] = useState<ZiswafOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua');

  // Per-program quick nominal selections for routine campaigns
  const [cardNominalMap, setCardNominalMap] = useState<Record<string, number>>({});
  const [cardCustomMode, setCardCustomMode] = useState<Record<string, boolean>>({});
  const [cardCustomText, setCardCustomText] = useState<Record<string, string>>({});

  // Donatur Tetap commitment modal
  const [commitmentModalOpen, setCommitmentModalOpen] = useState(false);
  const [commitmentAmountInput, setCommitmentAmountInput] = useState<number>(100_000);
  const [commitmentActiveInput, setCommitmentActiveInput] = useState<boolean>(true);
  const [savingCommitment, setSavingCommitment] = useState(false);

  // Kalkulator Zakat state
  const [zakatTab, setZakatTab] = useState<ZakatCalculationType>('Penghasilan');
  const [monthlySalary, setMonthlySalary] = useState<string>('');
  const [monthlyBonus, setMonthlyBonus] = useState<string>('');
  const [monthlyExpense, setMonthlyExpense] = useState<string>('');
  const [maalSavings, setMaalSavings] = useState<string>('');
  const [maalGoldValue, setMaalGoldValue] = useState<string>('');
  const [maalInvestment, setMaalInvestment] = useState<string>('');
  const [maalDebt, setMaalDebt] = useState<string>('');
  const [fitrahPeople, setFitrahPeople] = useState<number>(1);

  // Checkout modal state
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutProgram, setCheckoutProgram] = useState<ZiswafProgram | null>(null);
  const [checkoutAmount, setCheckoutAmount] = useState<string>('50.000');
  const [checkoutZakatType, setCheckoutZakatType] = useState<ZakatCalculationType | undefined>(
    undefined
  );
  const [checkoutDonorName, setCheckoutDonorName] = useState<string>(donorName);
  const [checkoutStudentName, setCheckoutStudentName] = useState<string>(studentName);
  const [checkoutAnonymous, setCheckoutAnonymous] = useState<boolean>(false);
  const [checkoutNotes, setCheckoutNotes] = useState<string>('');
  const [checkoutMethod, setCheckoutMethod] = useState<ZiswafPaymentMethod>('Transfer Bank Mandiri');
  const [checkoutTransferTime, setCheckoutTransferTime] = useState<string>('');
  const [checkoutProofUrl, setCheckoutProofUrl] = useState<string>('');
  const [uploadingProof, setUploadingProof] = useState<boolean>(false);
  const [submittingCheckout, setSubmittingCheckout] = useState<boolean>(false);
  const [copiedAccount, setCopiedAccount] = useState<boolean>(false);
  const [qrisPreviewUrl, setQrisPreviewUrl] = useState<string>('');
  const [savingQris, setSavingQris] = useState<boolean>(false);

  // Receipt preview modal
  const [receiptPreviewTx, setReceiptPreviewTx] = useState<ZiswafTransaction | null>(null);
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string>('');
  const [loadingReceipt, setLoadingReceipt] = useState<boolean>(false);
  const [downloadingReceiptId, setDownloadingReceiptId] = useState<string | null>(null);

  const loadData = useCallback(async (opts?: { silent?: boolean; force?: boolean }) => {
    if (!opts?.silent) {
      setLoading(true);
      setErrorMsg(null);
    }
    const res = await fetchZiswafOverview({ force: opts?.force });
    if (!res.ok) {
      if (!opts?.silent) setErrorMsg(res.error);
    } else {
      setOverview(res);
      if (res.commitment) {
        setCommitmentAmountInput(res.commitment.monthlyAmount || 100_000);
        setCommitmentActiveInput(res.commitment.isActive);
      }
    }
    if (!opts?.silent) setLoading(false);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Listen only for explicit Bendahara ZISWAF settings updates across tabs (no focus/tab-switch polling)
  useEffect(() => {
    const handleStorage = (ev: StorageEvent) => {
      if (ev.key === 'mj_ziswaf_settings_ping') {
        invalidateZiswafOverviewCache();
        void loadData({ silent: true, force: true });
      }
    };

    window.addEventListener('storage', handleStorage);

    let bc: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        bc = new BroadcastChannel(ZISWAF_SETTINGS_BROADCAST_CHANNEL);
        bc.onmessage = () => {
          invalidateZiswafOverviewCache();
          void loadData({ silent: true, force: true });
        };
      }
    } catch {
      bc = null;
    }

    return () => {
      window.removeEventListener('storage', handleStorage);
      if (bc) bc.close();
    };
  }, [loadData]);

  useEffect(() => {
    setCheckoutDonorName(donorName);
    setCheckoutStudentName(studentName);
  }, [donorName, studentName]);

  const settings = overview?.settings || DEFAULT_ZISWAF_SETTINGS;

  useEffect(() => {
    let cancelled = false;
    if (checkoutOpen && checkoutMethod === 'QRIS') {
      void renderQrisPosterDataUrl(settings).then((url) => {
        if (!cancelled) setQrisPreviewUrl(url);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [checkoutOpen, checkoutMethod, settings]);

  const activePrograms = useMemo(
    () => (overview?.programs || []).filter((p) => p.isActive),
    [overview]
  );

  const donaturTetapProgram = useMemo(
    () =>
      activePrograms.find((p) => p.category === 'Donatur Tetap') ||
      overview?.programs.find((p) => p.category === 'Donatur Tetap') ||
      null,
    [activePrograms, overview]
  );

  const zakatProgram = useMemo(
    () =>
      activePrograms.find((p) => p.category === 'Zakat') ||
      overview?.programs.find((p) => p.category === 'Zakat') ||
      activePrograms[0] ||
      null,
    [activePrograms, overview]
  );

  const filteredPrograms = useMemo(() => {
    if (selectedCategory === 'Semua') return activePrograms;
    return activePrograms.filter((p) => p.category === selectedCategory);
  }, [activePrograms, selectedCategory]);

  // Zakat calculation figures
  const nisabAnnual = settings.goldPricePerGram * (settings.nisabGrams || 85);
  const nisabMonthly = Math.round(nisabAnnual / 12);

  const penghasilanNet = Math.max(
    0,
    parseRupiahInput(monthlySalary) +
      parseRupiahInput(monthlyBonus) -
      parseRupiahInput(monthlyExpense)
  );
  const penghasilanMeetsNisab = penghasilanNet >= nisabMonthly;
  const penghasilanZakatAmount = Math.round(penghasilanNet * 0.025);

  const maalNet = Math.max(
    0,
    parseRupiahInput(maalSavings) +
      parseRupiahInput(maalGoldValue) +
      parseRupiahInput(maalInvestment) -
      parseRupiahInput(maalDebt)
  );
  const maalMeetsNisab = maalNet >= nisabAnnual;
  const maalZakatAmount = Math.round(maalNet * 0.025);

  const fitrahTotalAmount = Math.max(1, fitrahPeople) * settings.zakatFitrahPerPerson;

  const openCheckout = (
    program: ZiswafProgram,
    initialAmount?: number,
    zakatType?: ZakatCalculationType
  ) => {
    const resolvedAmount = initialAmount && initialAmount >= 1000 ? initialAmount : 50_000;
    setCheckoutProgram(program);
    setCheckoutAmount(formatInputNumber(resolvedAmount));
    setCheckoutZakatType(zakatType);
    setCheckoutDonorName(donorName);
    setCheckoutStudentName(studentName);
    setCheckoutAnonymous(false);
    setCheckoutNotes('');
    setCheckoutMethod('Transfer Bank Mandiri');
    setCheckoutTransferTime('');
    setCheckoutProofUrl('');
    setCopiedAccount(false);
    setCheckoutOpen(true);
  };

  const handleCopyAccount = async () => {
    try {
      await navigator.clipboard.writeText(settings.bankAccountNumber);
      setCopiedAccount(true);
      onPushToast?.(
        'No. Rekening Disalin',
        `Bank Mandiri ${settings.bankAccountNumber} a.n. ${settings.bankAccountHolder}`,
        'teal'
      );
      window.setTimeout(() => setCopiedAccount(false), 2600);
    } catch {
      onPushToast?.('Salin Manual', `No. Rek Bank Mandiri: ${settings.bankAccountNumber}`, 'amber');
    }
  };

  const handleDownloadQris = async () => {
    setSavingQris(true);
    try {
      await downloadQrisPosterImage(settings);
      onPushToast?.(
        'QRIS Tersimpan',
        'Gambar kode QRIS Yayasan Cendekia Nusantara berhasil disimpan ke perangkat Anda.',
        'teal'
      );
    } catch {
      onPushToast?.('Gagal Menyimpan QRIS', 'Silakan coba kembali beberapa saat lagi.', 'amber');
    } finally {
      setSavingQris(false);
    }
  };

  const handleProofFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onPushToast?.('Format Tidak Valid', 'Unggah file gambar JPG, PNG, atau WebP.', 'amber');
      return;
    }
    setUploadingProof(true);
    try {
      const url = await uploadOrInlineZiswafProof(file);
      setCheckoutProofUrl(url);
      onPushToast?.('Bukti Pembayaran Siap', 'Gambar telah dikompresi otomatis.', 'teal');
    } catch {
      onPushToast?.('Gagal Memproses Gambar', 'Coba unggah foto bukti bayar lainnya.', 'amber');
    } finally {
      setUploadingProof(false);
      e.target.value = '';
    }
  };

  const handleSubmitCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkoutProgram) return;
    const numericAmount = parseRupiahInput(checkoutAmount);
    if (numericAmount < 1000) {
      onPushToast?.('Nominal Belum Sesuai', 'Minimal penyaluran adalah Rp1.000.', 'amber');
      return;
    }
    if (checkoutMethod !== 'Tunai' && !checkoutProofUrl) {
      onPushToast?.(
        'Bukti Pembayaran Diperlukan',
        `Mohon unggah bukti pembayaran ${checkoutMethod} sebelum mengirim.`,
        'amber'
      );
      return;
    }

    setSubmittingCheckout(true);
    try {
      const res = await submitZiswafTransaction({
        programId: checkoutProgram.id,
        amount: numericAmount,
        paymentMethod: checkoutMethod,
        donorName: checkoutDonorName.trim() || donorName,
        studentName: checkoutStudentName.trim() || studentName,
        isAnonymous: checkoutAnonymous,
        notes: checkoutNotes.trim() || undefined,
        transferTimeNote: checkoutTransferTime.trim() || undefined,
        proofImageUrl: checkoutProofUrl || undefined,
        zakatType: checkoutZakatType,
      });
      if (!res.ok) {
        onPushToast?.('Gagal Mengirim Penyaluran', res.error || 'Terjadi kendala server.', 'amber');
        return;
      }
      setCheckoutOpen(false);
      await loadData();
      setActiveSubTab('riwayat');
      onPushToast?.(
        'Penyaluran ZISWAF Tercatat',
        checkoutMethod === 'Tunai'
          ? 'Status: Menunggu Penerimaan Tunai di kantor Yayasan Cendekia Nusantara.'
          : 'Status: Menunggu Verifikasi Bendahara. Bukti setor resmi tersedia setelah Lunas.',
        'teal'
      );
    } finally {
      setSubmittingCheckout(false);
    }
  };

  const handleSaveCommitment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!donaturTetapProgram) return;
    if (commitmentActiveInput && commitmentAmountInput < 10_000) {
      onPushToast?.('Nominal Minimal', 'Komitmen Donatur Tetap minimal Rp10.000/bulan.', 'amber');
      return;
    }
    setSavingCommitment(true);
    try {
      const res = await saveZiswafCommitment({
        programId: donaturTetapProgram.id,
        monthlyAmount: commitmentAmountInput,
        isActive: commitmentActiveInput,
        donorName,
        studentName,
      });
      if (!res.ok) {
        onPushToast?.('Gagal Menyimpan Komitmen', res.error || 'Coba kembali.', 'amber');
        return;
      }
      setCommitmentModalOpen(false);
      await loadData();
      onPushToast?.(
        commitmentActiveInput ? 'Komitmen Donatur Tetap Aktif' : 'Komitmen Dinonaktifkan',
        commitmentActiveInput
          ? `Pengingat lembut bulanan sebesar ${formatRupiah(commitmentAmountInput)} telah disimpan.`
          : 'Pengingat bulanan Donatur Tetap telah dimatikan.',
        'teal'
      );
    } finally {
      setSavingCommitment(false);
    }
  };

  const handleOpenReceiptPreview = async (tx: ZiswafTransaction) => {
    setReceiptPreviewTx(tx);
    setReceiptPreviewUrl('');
    setLoadingReceipt(true);
    try {
      const url = await renderZiswafReceiptDataUrl(tx);
      setReceiptPreviewUrl(url);
    } finally {
      setLoadingReceipt(false);
    }
  };

  const handleDownloadReceipt = async (tx: ZiswafTransaction) => {
    setDownloadingReceiptId(tx.id);
    try {
      await downloadZiswafReceiptImage(tx);
      onPushToast?.(
        'Bukti Setor ZISWAF Diunduh',
        `Nomor ${tx.receiptNo || tx.id} berhasil disimpan.`,
        'teal'
      );
    } catch {
      onPushToast?.('Gagal Mengunduh', 'Tidak dapat membuat gambar bukti setor.', 'amber');
    } finally {
      setDownloadingReceiptId(null);
    }
  };

  const statusBadgeClass = (status: ZiswafTransaction['status']) => {
    if (status === 'Lunas') {
      return 'bg-[#EAF7F6] text-[#0B5E58] border border-[#B5E0DC]';
    }
    if (status === 'Ditolak') {
      return 'bg-rose-50 text-rose-700 border border-rose-200';
    }
    if (status === 'Menunggu Penerimaan Tunai') {
      return 'bg-amber-50 text-amber-800 border border-amber-200';
    }
    return 'bg-[#EEF3FA] text-[#112D57] border border-[#C9D8EE]';
  };

  const categoryBadgeClass = (category: ZiswafCategory) => {
    if (category === 'Zakat') return 'bg-[#EAF7F6] text-[#0B5E58] border border-[#B5E0DC]';
    if (category === 'Wakaf & Pembangunan')
      return 'bg-[#EEF3FA] text-[#112D57] border border-[#C9D8EE]';
    if (category === 'Donatur Tetap')
      return 'bg-[#FBF6E8] text-[#8E6D12] border border-[#E7D39C]';
    return 'bg-[#F9F7F2] text-[#0B5E58] border border-[#E6E1D6]';
  };

  const showMonthlyReminder =
    Boolean(overview?.commitment?.isActive) &&
    !overview?.hasDonatedDonaturTetapThisMonth &&
    Boolean(donaturTetapProgram);

  const myVerifiedTotal = useMemo(
    () =>
      (overview?.transactions || [])
        .filter((tx) => tx.status === 'Lunas')
        .reduce((acc, tx) => acc + tx.amount, 0),
    [overview]
  );

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Mobile m-banking Curved Hero */}
      <div
        className={`md:hidden -mx-4 -mt-5 pt-safe pb-11 px-4 rounded-b-[28px] text-white relative overflow-hidden bg-islamic-pattern-dark ${
          isTPA
            ? 'bg-gradient-to-br from-[#0B4F4A] via-[#0F766E] to-[#115E59]'
            : 'bg-gradient-to-br from-[#0B5E58] via-[#153428] to-[#112D57]'
        }`}
      >
        <div className="flex items-center justify-between gap-2 pt-3">
          {onBackHome ? (
            <button
              type="button"
              onClick={onBackHome}
              aria-label="Kembali ke beranda"
              className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          ) : (
            <div className="w-9 h-9" aria-hidden="true" />
          )}
          <h2 className="font-serif-brand text-base font-bold text-white truncate">
            ZISWAF
          </h2>
          <button
            type="button"
            onClick={() => void loadData()}
            aria-label="Segarkan data ZISWAF"
            className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0"
          >
            <RefreshCw className={`w-4 h-4 text-[#F5E7B8] ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="mt-4 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] text-white/75">Total amal terverifikasi</div>
            <div className="font-mono-num text-2xl font-bold text-[#F5E7B8] leading-tight mt-0.5 truncate">
              {formatRupiah(myVerifiedTotal)}
            </div>
            <div className="text-[11px] text-white/75 mt-0.5 truncate">
              Wali dari {studentName || donorName}
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-white/15 border border-white/20 text-[10px] font-bold text-white shrink-0 inline-flex items-center gap-1">
            <ShieldCheck className="w-3 h-3 text-[#F5E7B8]" />
            Amanah
          </span>
        </div>
      </div>

      {/* Desktop / Tablet Hero Banner (unchanged) */}
      <section className="hidden md:block rounded-3xl bg-gradient-to-br from-[#0B5E58] via-[#153428] to-[#112D57] text-white p-6 sm:p-7 shadow-[0_14px_34px_rgba(17,45,87,0.14)] relative overflow-hidden">
        <div
          className="pointer-events-none absolute -right-14 -top-14 w-56 h-56 rounded-full opacity-15"
          style={{
            background: 'radial-gradient(circle, #C59B27 0%, transparent 70%)',
          }}
        />
        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#F2DC9B]">
              <HeartHandshake className="w-4 h-4" />
              <span>Layanan ZISWAF Amanah · Yayasan Cendekia Nusantara</span>
            </div>
            <h2 className="font-['Playfair_Display',Georgia,serif] text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Zakat, Infak, Sedekah &amp; Wakaf
            </h2>
            <p className="text-sm text-white/80 leading-relaxed">
              Salurkan kebaikan untuk operasional pendidikan, beasiswa santri, sedekah rutin, hingga
              zakat yang dibukukan terpisah khusus 8 asnaf secara transparan bersama Bendahara
              Yayasan.
            </p>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-3">
            <div className="rounded-2xl bg-white/10 backdrop-blur-sm border border-white/15 px-4 py-3 min-w-[175px]">
              <div className="text-[11px] uppercase tracking-wider text-white/70 font-semibold">
                Total Amal Terverifikasi
              </div>
              <div className="mt-1 text-lg sm:text-xl font-bold tabular-nums text-[#F5E7B8]">
                {formatRupiah(myVerifiedTotal)}
              </div>
              <div className="text-[11px] text-white/70 mt-0.5 truncate">
                Wali dari {studentName}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadData()}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white transition-colors"
              title="Muat ulang data ZISWAF"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span>Segarkan</span>
            </button>
          </div>
        </div>
      </section>

      {/* Mobile Compact 3-Column Segmented Tab Bar overlapping Hero */}
      <div className="md:hidden -mt-9 relative z-10">
        <div className="bg-white rounded-2xl p-1 border border-[#E6E1D6] shadow-sm grid grid-cols-3 gap-1">
          <button
            type="button"
            onClick={() => setActiveSubTab('kampanye')}
            className={`h-9 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 transition-all ${
              activeSubTab === 'kampanye'
                ? 'bg-[#0B5E58] text-white shadow-xs'
                : 'text-slate-500'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Program</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('kalkulator')}
            className={`h-9 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 transition-all ${
              activeSubTab === 'kalkulator'
                ? 'bg-[#0B5E58] text-white shadow-xs'
                : 'text-slate-500'
            }`}
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>Zakat</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('riwayat')}
            className={`h-9 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 transition-all ${
              activeSubTab === 'riwayat'
                ? 'bg-[#112D57] text-white shadow-xs'
                : 'text-slate-500'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Riwayat</span>
            {(overview?.transactions.length || 0) > 0 && (
              <span
                className={`text-[10px] px-1 rounded tabular-nums ${
                  activeSubTab === 'riwayat'
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {overview?.transactions.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Gentle Monthly Donatur Tetap Reminder */}
      {showMonthlyReminder && overview?.commitment && donaturTetapProgram && (
        <section className="rounded-2xl bg-[#FBF6E8] border border-[#E7D39C] p-3.5 md:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 md:gap-4 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 md:w-11 md:h-11 rounded-xl md:rounded-2xl bg-[#0B5E58] text-[#F5E7B8] flex items-center justify-center shrink-0">
              <CalendarHeart className="w-4 h-4 md:w-5 md:h-5" />
            </div>
            <div className="min-w-0">
              <div className="hidden md:block text-xs font-bold uppercase tracking-wider text-[#8E6D12]">
                Pengingat Lembut Donatur Tetap
              </div>
              <h3 className="text-xs md:text-lg font-bold text-[#0B5E58] md:mt-0.5">
                Donasi rutin bulan ini · {formatRupiah(overview.commitment.monthlyAmount)}
              </h3>
              <p className="hidden md:block text-sm text-[#4A554E] mt-1 leading-relaxed">
                Terima kasih atas komitmen kebaikan Bapak/Ibu sebesar{' '}
                <span className="font-bold text-[#0B5E58] tabular-nums">
                  {formatRupiah(overview.commitment.monthlyAmount)}
                </span>{' '}
                / bulan untuk <span className="font-semibold">{donaturTetapProgram.title}</span>.
                Belum ada setoran tercatat pada bulan berjalan.
              </p>
              <p className="md:hidden text-[11px] text-[#5A655E] mt-0.5 truncate">
                {donaturTetapProgram.title}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                openCheckout(donaturTetapProgram, overview.commitment?.monthlyAmount || 100_000)
              }
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 md:px-5 md:py-2.5 rounded-xl bg-[#D96B27] hover:bg-[#C05C1E] text-white text-xs md:text-sm font-semibold shadow-sm transition-colors"
            >
              <HeartHandshake className="w-4 h-4" />
              <span>Salurkan</span>
            </button>
          </div>
        </section>
      )}

      {/* Desktop / Tablet Segmented Navigation Bar (unchanged) */}
      <div className="hidden md:flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E1D6] pb-3">
        <div className="inline-flex flex-wrap gap-1.5 bg-[#F2EFE7] p-1.5 rounded-2xl border border-[#E6E1D6]">
          <button
            type="button"
            onClick={() => setActiveSubTab('kampanye')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
              activeSubTab === 'kampanye'
                ? 'bg-[#0B5E58] text-white shadow-sm'
                : 'text-[#4A554E] hover:text-[#0B5E58]'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Program Donasi</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('kalkulator')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
              activeSubTab === 'kalkulator'
                ? 'bg-[#0B5E58] text-white shadow-sm'
                : 'text-[#4A554E] hover:text-[#0B5E58]'
            }`}
          >
            <Calculator className="w-4 h-4" />
            <span>Kalkulator Zakat</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('riwayat')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
              activeSubTab === 'riwayat'
                ? 'bg-[#112D57] text-white shadow-sm'
                : 'text-[#4A554E] hover:text-[#112D57]'
            }`}
          >
            <History className="w-4 h-4" />
            <span>Riwayat &amp; Bukti Setor</span>
            {(overview?.transactions.length || 0) > 0 && (
              <span
                className={`ml-0.5 text-xs px-1.5 py-0.5 rounded-md tabular-nums ${
                  activeSubTab === 'riwayat'
                    ? 'bg-white/20 text-white'
                    : 'bg-[#E6E1D6] text-[#1A2E23]'
                }`}
              >
                {overview?.transactions.length}
              </span>
            )}
          </button>
        </div>

        <div className="text-xs text-[#5A655E] flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-[#0B5E58]" />
          <span>Dana Zakat &amp; Infak/Wakaf dibukukan terpisah</span>
        </div>
      </div>

      {/* Loading / Error State */}
      {loading && !overview ? (
        <div className="rounded-2xl bg-white border border-[#E6E1D6] p-12 flex flex-col items-center justify-center gap-3 text-[#5A655E]">
          <Loader2 className="w-7 h-7 animate-spin text-[#0B5E58]" />
          <p className="text-sm font-medium">Memuat program ZISWAF Yayasan Cendekia Nusantara...</p>
        </div>
      ) : errorMsg ? (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-6 text-rose-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm font-medium">{errorMsg}</p>
          <button
            type="button"
            onClick={() => void loadData()}
            className="px-4 py-2 rounded-xl bg-rose-700 text-white text-xs font-semibold hover:bg-rose-800"
          >
            Coba Muat Ulang
          </button>
        </div>
      ) : null}

      {/* TAB 1: KAMPANYE PROGRAM DONASI */}
      {overview && activeSubTab === 'kampanye' && (
        <div className="space-y-3 md:space-y-5">
          {/* Category Filters — horizontal single-line rail on mobile, wrap on desktop */}
          <div className="flex md:flex-wrap items-center gap-1.5 md:gap-2 overflow-x-auto md:overflow-visible [scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mx-1 px-1 pb-0.5 md:mx-0 md:px-0 md:pb-0">
            {['Semua', ...ZISWAF_CATEGORIES].map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`shrink-0 whitespace-nowrap px-3 md:px-3.5 py-1.5 rounded-full md:rounded-xl text-[11px] md:text-xs font-semibold transition-all border ${
                    active
                      ? 'bg-[#112D57] text-white border-[#112D57] shadow-xs'
                      : 'bg-white text-[#4A554E] border-[#E6E1D6] hover:border-[#112D57]/40 hover:text-[#112D57]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {filteredPrograms.length === 0 ? (
            <div className="rounded-2xl bg-white border border-[#E6E1D6] p-7 md:p-10 text-center text-xs md:text-sm text-[#5A655E]">
              Belum ada program donasi aktif pada kategori ini.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 md:gap-5">
              {filteredPrograms.map((program) => {
                const isTargeted = Boolean(program.targetAmount && program.targetAmount > 0);
                const pct =
                  isTargeted && program.targetAmount
                    ? Math.min(100, Math.round((program.collectedAmount / program.targetAmount) * 100))
                    : 0;
                const isDonaturTetap = program.category === 'Donatur Tetap';
                const isCustom = Boolean(cardCustomMode[program.id]);
                const selectedQuickNominal =
                  cardNominalMap[program.id] ?? (isDonaturTetap ? 100_000 : 20_000);
                const effectiveRoutineNominal = isCustom
                  ? parseRupiahInput(cardCustomText[program.id] || '')
                  : selectedQuickNominal;

                return (
                  <article
                    key={program.id}
                    className="rounded-2xl bg-white border border-slate-200/80 md:border-[#E6E1D6] p-3.5 md:p-6 flex flex-col justify-between gap-2.5 md:gap-5 shadow-[0_2px_12px_rgba(17,45,87,0.04)] md:shadow-[0_6px_22px_rgba(11,94,88,0.04)] hover:border-[#C59B27]/60 transition-colors"
                  >
                    <div className="space-y-2 md:space-y-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 md:px-2.5 md:py-1 rounded-md md:rounded-lg text-[10px] md:text-[11px] font-bold tracking-wide shrink-0 ${categoryBadgeClass(
                            program.category
                          )}`}
                        >
                          {program.category}
                        </span>
                        <span className="inline-flex items-center gap-1 md:gap-1.5 text-[11px] md:text-xs font-medium text-[#5A655E] truncate">
                          <Users className="w-3 h-3 md:w-3.5 md:h-3.5 text-[#0B5E58] shrink-0" />
                          <span className="tabular-nums truncate">
                            {isTargeted ? (
                              `${program.donorCount || 0} Donatur`
                            ) : (
                              <>
                                {program.monthlyDonorCount || 0}{' '}
                                <span className="md:hidden">Bulan ini</span>
                                <span className="hidden md:inline">Partisipan Bulan Ini</span>
                              </>
                            )}
                          </span>
                        </span>
                      </div>

                      <div>
                        <h3 className="font-['Playfair_Display',Georgia,serif] text-[15px] md:text-xl font-bold text-[#0B5E58] leading-snug">
                          {program.title}
                        </h3>
                        <p className="text-xs md:text-sm text-[#5A655E] mt-0.5 md:mt-1.5 leading-snug md:leading-relaxed line-clamp-2 md:line-clamp-none">
                          {program.description}
                        </p>
                      </div>

                      {/* Progress Bar (Targeted) vs Monthly Summary (Routine) */}
                      {isTargeted && program.targetAmount ? (
                        <div className="rounded-xl bg-[#F8F6F0] md:bg-[#F9F7F2] border border-[#ECE7DC] md:border-[#E6E1D6] px-3 py-2 md:p-4 space-y-1.5 md:space-y-2.5">
                          <div className="flex items-baseline md:items-end justify-between gap-2">
                            <div className="min-w-0">
                              <div className="hidden md:block text-[11px] uppercase tracking-wider font-semibold text-[#5A655E]">
                                Terkumpul Saat Ini
                              </div>
                              <div className="text-sm md:text-lg font-bold text-[#112D57] tabular-nums truncate">
                                {formatRupiah(program.collectedAmount)}
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="hidden md:block text-[11px] uppercase tracking-wider font-semibold text-[#5A655E]">
                                Target Dana
                              </div>
                              <div className="text-[11px] md:text-sm font-semibold md:font-bold text-[#5A655E] md:text-[#1A2E23] tabular-nums">
                                <span className="md:hidden font-normal">Target </span>
                                {formatRupiah(program.targetAmount)}
                              </div>
                            </div>
                          </div>
                          <div className="h-1.5 md:h-2.5 w-full rounded-full bg-[#E6E1D6] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#112D57] to-[#0B5E58] transition-all duration-500"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-[11px] md:text-xs font-semibold gap-2">
                            <span className="text-[#0B5E58] tabular-nums shrink-0">
                              {pct}% tercapai
                            </span>
                            <span className="text-[#5A655E] tabular-nums truncate">
                              <span className="md:hidden">Sisa </span>
                              <span className="hidden md:inline">Sisa kebutuhan: </span>
                              {formatRupiah(
                                Math.max(0, program.targetAmount - program.collectedAmount)
                              )}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2 md:space-y-3">
                          <div className="rounded-xl bg-[#F8F6F0] md:bg-[#F9F7F2] border border-[#ECE7DC] md:border-[#E6E1D6] px-3 py-2 md:p-3.5 flex items-center justify-between gap-2 md:gap-3">
                            <div className="min-w-0">
                              <div className="text-[10px] md:text-[11px] uppercase tracking-wider font-semibold text-[#5A655E]">
                                <span className="md:hidden">Bulan Ini</span>
                                <span className="hidden md:inline">Terkumpul Bulan Ini</span>
                              </div>
                              <div className="text-sm md:text-lg font-bold text-[#0B5E58] tabular-nums truncate">
                                {formatRupiah(program.monthlyCollectedAmount || 0)}
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="text-[10px] md:text-[11px] uppercase tracking-wider font-semibold text-[#5A655E]">
                                <span className="md:hidden">Akumulasi</span>
                                <span className="hidden md:inline">Akumulasi Program</span>
                              </div>
                              <div className="text-xs md:text-sm font-bold text-[#112D57] tabular-nums">
                                {formatRupiah(program.collectedAmount)}
                              </div>
                            </div>
                          </div>

                          {/* Quick Nominal Selector — single-line horizontal scroll on mobile */}
                          <div className="space-y-1.5 md:space-y-2">
                            <div className="hidden md:block text-xs font-semibold text-[#4A554E]">
                              Pilih Nominal Cepat:
                            </div>
                            <div className="flex md:flex-wrap items-center gap-1.5 overflow-x-auto md:overflow-visible [scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mx-0.5 px-0.5 md:mx-0 md:px-0">
                              {QUICK_NOMINALS.map((amt) => {
                                const picked = !isCustom && selectedQuickNominal === amt;
                                return (
                                  <button
                                    key={amt}
                                    type="button"
                                    onClick={() => {
                                      setCardCustomMode((prev) => ({
                                        ...prev,
                                        [program.id]: false,
                                      }));
                                      setCardNominalMap((prev) => ({
                                        ...prev,
                                        [program.id]: amt,
                                      }));
                                    }}
                                    className={`shrink-0 whitespace-nowrap px-2.5 md:px-3 py-1 md:py-1.5 rounded-lg md:rounded-xl text-[11px] md:text-xs font-semibold tabular-nums transition-colors border ${
                                      picked
                                        ? 'bg-[#0B5E58] text-white border-[#0B5E58]'
                                        : 'bg-white text-[#1A2E23] border-[#E6E1D6] hover:border-[#0B5E58]/50'
                                    }`}
                                  >
                                    {formatRupiah(amt)}
                                  </button>
                                );
                              })}
                              <button
                                type="button"
                                onClick={() =>
                                  setCardCustomMode((prev) => ({ ...prev, [program.id]: true }))
                                }
                                className={`shrink-0 whitespace-nowrap px-2.5 md:px-3 py-1 md:py-1.5 rounded-lg md:rounded-xl text-[11px] md:text-xs font-semibold transition-colors border ${
                                  isCustom
                                    ? 'bg-[#112D57] text-white border-[#112D57]'
                                    : 'bg-white text-[#112D57] border-[#E6E1D6] hover:border-[#112D57]/50'
                                }`}
                              >
                                <span className="md:hidden">Lainnya</span>
                                <span className="hidden md:inline">Nominal Bebas</span>
                              </button>
                            </div>
                            {isCustom && (
                              <div className="relative">
                                <span className="absolute left-3 md:left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#5A655E]">
                                  Rp
                                </span>
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  value={cardCustomText[program.id] || ''}
                                  onChange={(e) => {
                                    const num = parseRupiahInput(e.target.value);
                                    setCardCustomText((prev) => ({
                                      ...prev,
                                      [program.id]: formatInputNumber(num),
                                    }));
                                  }}
                                  placeholder="Masukkan nominal sedekah"
                                  className="w-full pl-9 md:pl-10 pr-3 md:pr-3.5 py-1.5 md:py-2 rounded-xl border border-[#C9D8EE] bg-white text-xs md:text-sm font-semibold tabular-nums text-[#1A2E23] focus:outline-none focus:ring-2 focus:ring-[#112D57]/30"
                                />
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Donatur Tetap Monthly Commitment Strip */}
                      {isDonaturTetap && (
                        <div className="rounded-xl bg-[#FBF6E8] border border-[#E7D39C] px-2.5 py-2 md:p-3.5 flex items-center justify-between gap-2">
                          <div className="text-[11px] md:text-xs text-[#5E490E] min-w-0 truncate md:whitespace-normal">
                            {overview.commitment?.isActive ? (
                              <span>
                                <span className="md:hidden">Rutin: </span>
                                <span className="hidden md:inline">Komitmen bulanan aktif: </span>
                                <strong className="text-[#0B5E58] tabular-nums">
                                  {formatRupiah(overview.commitment.monthlyAmount)}/bln
                                </strong>
                              </span>
                            ) : (
                              <span>
                                <span className="md:hidden">
                                  Aktifkan pengingat <strong>Donatur Tetap</strong>
                                </span>
                                <span className="hidden md:inline">
                                  Ingin jadi <strong>Donatur Tetap</strong> dengan pengingat rutin
                                  setiap bulan?
                                </span>
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => setCommitmentModalOpen(true)}
                            className="text-[11px] md:text-xs font-bold text-[#112D57] hover:underline shrink-0"
                          >
                            {overview.commitment?.isActive ? (
                              <>
                                <span className="md:hidden">Ubah</span>
                                <span className="hidden md:inline">Ubah Komitmen</span>
                              </>
                            ) : (
                              <>
                                <span className="md:hidden">Atur</span>
                                <span className="hidden md:inline">Atur Komitmen Bulanan</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="pt-2 border-t border-[#F0ECE2] flex items-center justify-between gap-2.5 md:gap-3">
                      <div className="text-[11px] md:text-xs text-[#5A655E] truncate">
                        {program.category === 'Zakat'
                          ? 'Pos Dana Zakat (8 Asnaf)'
                          : 'Pos Dana Infak / Wakaf'}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          openCheckout(
                            program,
                            isTargeted ? 100_000 : effectiveRoutineNominal || 20_000
                          )
                        }
                        className="inline-flex items-center justify-center gap-1.5 md:gap-2 px-3.5 md:px-5 py-2 md:py-2.5 min-h-[38px] md:min-h-[42px] rounded-xl bg-gradient-to-r from-[#0B5E58] to-[#112D57] md:bg-none md:bg-[#D96B27] hover:opacity-95 md:hover:bg-[#C05C1E] active:scale-[0.98] text-white text-xs md:text-sm font-semibold shadow-sm transition-all shrink-0"
                      >
                        <HeartHandshake className="w-3.5 h-3.5 md:w-4 md:h-4" />
                        <span>
                          Salurkan<span className="hidden md:inline"> Sekarang</span>
                        </span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: KALKULATOR ZAKAT */}
      {overview && activeSubTab === 'kalkulator' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 md:gap-5 items-start">
          {/* Left: Calculator Form */}
          <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200/80 md:border-[#E6E1D6] p-3.5 md:p-6 space-y-3.5 md:space-y-5 shadow-xs md:shadow-sm">
            <div className="grid grid-cols-3 md:flex md:flex-wrap gap-1 md:gap-2 bg-[#F4F1EA] md:bg-transparent p-1 md:p-0 rounded-xl md:rounded-none md:border-b md:border-[#EFECE3] md:pb-4">
              {(['Penghasilan', 'Maal', 'Fitrah'] as ZakatCalculationType[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setZakatTab(mode)}
                  className={`px-2 md:px-4 py-1.5 md:py-2 rounded-lg md:rounded-xl text-xs md:text-sm font-semibold transition-colors md:border ${
                    zakatTab === mode
                      ? 'bg-[#0B5E58] text-white md:border-[#0B5E58] shadow-xs md:shadow-none'
                      : 'bg-transparent md:bg-[#F9F7F2] text-[#4A554E] md:border-[#E6E1D6] hover:border-[#0B5E58]/40'
                  }`}
                >
                  <span className="hidden md:inline">Zakat </span>
                  {mode}
                </button>
              ))}
            </div>

            {zakatTab === 'Penghasilan' && (
              <div className="space-y-3 md:space-y-4">
                <div>
                  <h3 className="text-sm md:text-base font-bold text-[#0B5E58]">
                    Kalkulator Zakat Penghasilan / Profesi (2,5%)
                  </h3>
                  <p className="text-[11px] md:text-xs text-[#5A655E] mt-0.5 md:mt-1 leading-relaxed">
                    Nisab bulanan (85g emas / 12):{' '}
                    <strong className="text-[#0B5E58] tabular-nums">
                      {formatRupiah(nisabMonthly)} / bulan
                    </strong>{' '}
                    <span className="hidden sm:inline">
                      (acuan emas{' '}
                      <strong className="text-[#0B5E58] tabular-nums">
                        {formatRupiah(settings.goldPricePerGram)}/gram
                      </strong>
                      )
                    </span>
                    .
                  </p>
                  <p className="text-[10px] md:text-[11px] text-[#5A655E] mt-0.5 md:mt-1 tabular-nums">
                    Sumber:{' '}
                    <span className="font-semibold text-[#112D57]">
                      {settings.goldPriceSource === 'auto'
                        ? settings.goldPriceSourceLabel || LIVE_GOLD_SOURCE_LABEL
                        : MANUAL_GOLD_SOURCE_LABEL}
                    </span>
                    {' • '}
                    {formatGoldUpdatedWIB(settings.goldPriceUpdatedAt || settings.updatedAt)}
                  </p>
                </div>

                <div className="space-y-2.5 md:space-y-3">
                  <div>
                    <label className="block text-[11px] md:text-xs font-semibold text-[#1A2E23] mb-1">
                      Penghasilan / Gaji per Bulan (Rp)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={monthlySalary}
                      onChange={(e) =>
                        setMonthlySalary(formatInputNumber(parseRupiahInput(e.target.value)))
                      }
                      placeholder="Contoh: 8.500.000"
                      className="w-full px-3 md:px-3.5 py-2 md:py-2.5 rounded-xl border border-[#E6E1D6] bg-[#F9F7F2]/60 text-sm font-semibold tabular-nums text-[#1A2E23] focus:outline-none focus:ring-2 focus:ring-[#0B5E58]/25"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] md:text-xs font-semibold text-[#1A2E23] mb-1">
                      Pendapatan Lain / Bonus Bulan Ini (Rp)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={monthlyBonus}
                      onChange={(e) =>
                        setMonthlyBonus(formatInputNumber(parseRupiahInput(e.target.value)))
                      }
                      placeholder="Opsional, contoh: 1.500.000"
                      className="w-full px-3 md:px-3.5 py-2 md:py-2.5 rounded-xl border border-[#E6E1D6] bg-[#F9F7F2]/60 text-sm font-semibold tabular-nums text-[#1A2E23] focus:outline-none focus:ring-2 focus:ring-[#0B5E58]/25"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] md:text-xs font-semibold text-[#1A2E23] mb-1">
                      Cicilan / Utang Jatuh Tempo Bulan Ini (Rp)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={monthlyExpense}
                      onChange={(e) =>
                        setMonthlyExpense(formatInputNumber(parseRupiahInput(e.target.value)))
                      }
                      placeholder="Opsional, contoh: 1.000.000"
                      className="w-full px-3 md:px-3.5 py-2 md:py-2.5 rounded-xl border border-[#E6E1D6] bg-[#F9F7F2]/60 text-sm font-semibold tabular-nums text-[#1A2E23] focus:outline-none focus:ring-2 focus:ring-[#0B5E58]/25"
                    />
                  </div>
                </div>
              </div>
            )}

            {zakatTab === 'Maal' && (
              <div className="space-y-3 md:space-y-4">
                <div>
                  <h3 className="text-sm md:text-base font-bold text-[#0B5E58]">
                    Kalkulator Zakat Maal / Harta (2,5%)
                  </h3>
                  <p className="text-[11px] md:text-xs text-[#5A655E] mt-0.5 md:mt-1 leading-relaxed">
                    Nisab 85 gram emas (haul 1 tahun):{' '}
                    <strong className="text-[#0B5E58] tabular-nums">
                      {formatRupiah(nisabAnnual)}
                    </strong>
                    <span className="hidden sm:inline">
                      {' '}
                      (acuan emas{' '}
                      <strong className="text-[#0B5E58] tabular-nums">
                        {formatRupiah(settings.goldPricePerGram)}/gram
                      </strong>
                      )
                    </span>
                    .
                  </p>
                  <p className="text-[10px] md:text-[11px] text-[#5A655E] mt-0.5 md:mt-1 tabular-nums">
                    Sumber:{' '}
                    <span className="font-semibold text-[#112D57]">
                      {settings.goldPriceSource === 'auto'
                        ? settings.goldPriceSourceLabel || LIVE_GOLD_SOURCE_LABEL
                        : MANUAL_GOLD_SOURCE_LABEL}
                    </span>
                    {' • '}
                    {formatGoldUpdatedWIB(settings.goldPriceUpdatedAt || settings.updatedAt)}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 md:gap-3">
                  <div>
                    <label className="block text-[11px] md:text-xs font-semibold text-[#1A2E23] mb-1">
                      Tabungan / Deposito / Kas (Rp)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={maalSavings}
                      onChange={(e) =>
                        setMaalSavings(formatInputNumber(parseRupiahInput(e.target.value)))
                      }
                      placeholder="Contoh: 100.000.000"
                      className="w-full px-3 md:px-3.5 py-2 md:py-2.5 rounded-xl border border-[#E6E1D6] bg-[#F9F7F2]/60 text-sm font-semibold tabular-nums text-[#1A2E23] focus:outline-none focus:ring-2 focus:ring-[#0B5E58]/25"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] md:text-xs font-semibold text-[#1A2E23] mb-1">
                      Nilai Emas / Logam Mulia (Rp)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={maalGoldValue}
                      onChange={(e) =>
                        setMaalGoldValue(formatInputNumber(parseRupiahInput(e.target.value)))
                      }
                      placeholder="Opsional"
                      className="w-full px-3 md:px-3.5 py-2 md:py-2.5 rounded-xl border border-[#E6E1D6] bg-[#F9F7F2]/60 text-sm font-semibold tabular-nums text-[#1A2E23] focus:outline-none focus:ring-2 focus:ring-[#0B5E58]/25"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] md:text-xs font-semibold text-[#1A2E23] mb-1">
                      Saham / Reksa Dana / Aset Usaha (Rp)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={maalInvestment}
                      onChange={(e) =>
                        setMaalInvestment(formatInputNumber(parseRupiahInput(e.target.value)))
                      }
                      placeholder="Opsional"
                      className="w-full px-3 md:px-3.5 py-2 md:py-2.5 rounded-xl border border-[#E6E1D6] bg-[#F9F7F2]/60 text-sm font-semibold tabular-nums text-[#1A2E23] focus:outline-none focus:ring-2 focus:ring-[#0B5E58]/25"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] md:text-xs font-semibold text-[#1A2E23] mb-1">
                      Utang Jatuh Tempo (Rp)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={maalDebt}
                      onChange={(e) =>
                        setMaalDebt(formatInputNumber(parseRupiahInput(e.target.value)))
                      }
                      placeholder="Opsional"
                      className="w-full px-3 md:px-3.5 py-2 md:py-2.5 rounded-xl border border-[#E6E1D6] bg-[#F9F7F2]/60 text-sm font-semibold tabular-nums text-[#1A2E23] focus:outline-none focus:ring-2 focus:ring-[#0B5E58]/25"
                    />
                  </div>
                </div>
              </div>
            )}

            {zakatTab === 'Fitrah' && (
              <div className="space-y-3 md:space-y-4">
                <div>
                  <h3 className="text-sm md:text-base font-bold text-[#0B5E58]">
                    Kalkulator Zakat Fitrah
                  </h3>
                  <p className="text-[11px] md:text-xs text-[#5A655E] mt-0.5 md:mt-1">
                    Setara 2,5 kg / 3,5 liter beras premium:{' '}
                    <strong className="text-[#0B5E58] tabular-nums">
                      {formatRupiah(settings.zakatFitrahPerPerson)} / jiwa
                    </strong>
                    .
                  </p>
                </div>

                <div className="rounded-xl bg-[#F9F7F2] border border-[#E6E1D6] p-3 md:p-4 flex items-center justify-between gap-3 md:gap-4">
                  <div>
                    <div className="text-xs md:text-sm font-bold text-[#1A2E23]">
                      Jumlah Anggota Keluarga
                    </div>
                    <div className="text-[11px] md:text-xs text-[#5A655E]">
                      Orang tua, anak &amp; tanggungan
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 md:gap-2">
                    <button
                      type="button"
                      onClick={() => setFitrahPeople((p) => Math.max(1, p - 1))}
                      className="w-8 h-8 md:w-9 md:h-9 rounded-xl bg-white border border-[#E6E1D6] font-bold text-base md:text-lg text-[#0B5E58] hover:bg-[#EAF7F6]"
                    >
                      −
                    </button>
                    <span className="w-8 md:w-10 text-center font-bold text-base md:text-lg tabular-nums text-[#0B5E58]">
                      {fitrahPeople}
                    </span>
                    <button
                      type="button"
                      onClick={() => setFitrahPeople((p) => Math.min(30, p + 1))}
                      className="w-8 h-8 md:w-9 md:h-9 rounded-xl bg-white border border-[#E6E1D6] font-bold text-base md:text-lg text-[#0B5E58] hover:bg-[#EAF7F6]"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right: Live Result Card */}
          <div className="lg:col-span-5 rounded-2xl bg-[#0B5E58] text-white p-4 md:p-6 space-y-3 md:space-y-5 shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-[11px] md:text-xs font-bold uppercase tracking-wider text-[#F5E7B8]">
                Ringkasan Zakat {zakatTab}
              </span>
              <Calculator className="w-4 h-4 md:w-5 md:h-5 text-[#F5E7B8]" />
            </div>

            {zakatTab === 'Penghasilan' && (
              <>
                <div className="space-y-1.5 md:space-y-2 text-xs md:text-sm">
                  <div className="flex justify-between text-white/80">
                    <span>Penghasilan Bersih / Bulan</span>
                    <span className="font-semibold tabular-nums text-white">
                      {formatRupiah(penghasilanNet)}
                    </span>
                  </div>
                  <div className="flex justify-between text-white/80">
                    <span>Nisab Bulanan (85g Emas / 12)</span>
                    <span className="font-semibold tabular-nums text-white">
                      {formatRupiah(nisabMonthly)}
                    </span>
                  </div>
                </div>
                <div className="rounded-xl bg-white/10 border border-white/15 p-3 md:p-4">
                  <div className="text-[11px] md:text-xs uppercase tracking-wider text-white/75">
                    {penghasilanMeetsNisab
                      ? 'Wajib Zakat Penghasilan (2,5%)'
                      : 'Belum Mencapai Nisab (Dapat Disalurkan sebagai Infak)'}
                  </div>
                  <div className="mt-0.5 md:mt-1 text-2xl md:text-3xl font-bold tabular-nums text-[#F5E7B8]">
                    {formatRupiah(penghasilanZakatAmount)}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!zakatProgram || penghasilanZakatAmount < 1000}
                  onClick={() => {
                    if (!zakatProgram) return;
                    openCheckout(zakatProgram, penghasilanZakatAmount, 'Penghasilan');
                  }}
                  className="w-full py-2.5 md:py-3 rounded-xl bg-[#D96B27] hover:bg-[#C05C1E] disabled:opacity-50 text-white text-xs md:text-sm font-bold shadow-sm transition-colors flex items-center justify-center gap-2"
                >
                  <HeartHandshake className="w-4 h-4" />
                  <span>Salurkan Sekarang</span>
                </button>
              </>
            )}

            {zakatTab === 'Maal' && (
              <>
                <div className="space-y-1.5 md:space-y-2 text-xs md:text-sm">
                  <div className="flex justify-between text-white/80">
                    <span>Total Harta Bersih</span>
                    <span className="font-semibold tabular-nums text-white">
                      {formatRupiah(maalNet)}
                    </span>
                  </div>
                  <div className="flex justify-between text-white/80">
                    <span>Nisab Tahunan (85g Emas)</span>
                    <span className="font-semibold tabular-nums text-white">
                      {formatRupiah(nisabAnnual)}
                    </span>
                  </div>
                </div>
                <div className="rounded-xl bg-white/10 border border-white/15 p-3 md:p-4">
                  <div className="text-[11px] md:text-xs uppercase tracking-wider text-white/75">
                    {maalMeetsNisab
                      ? 'Mencapai Nisab · Zakat Maal (2,5%)'
                      : 'Belum Mencapai Nisab 85 Gram Emas'}
                  </div>
                  <div className="mt-0.5 md:mt-1 text-2xl md:text-3xl font-bold tabular-nums text-[#F5E7B8]">
                    {formatRupiah(maalZakatAmount)}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!zakatProgram || maalZakatAmount < 1000}
                  onClick={() => {
                    if (!zakatProgram) return;
                    openCheckout(zakatProgram, maalZakatAmount, 'Maal');
                  }}
                  className="w-full py-2.5 md:py-3 rounded-xl bg-[#D96B27] hover:bg-[#C05C1E] disabled:opacity-50 text-white text-xs md:text-sm font-bold shadow-sm transition-colors flex items-center justify-center gap-2"
                >
                  <HeartHandshake className="w-4 h-4" />
                  <span>Salurkan Sekarang</span>
                </button>
              </>
            )}

            {zakatTab === 'Fitrah' && (
              <>
                <div className="space-y-1.5 md:space-y-2 text-xs md:text-sm">
                  <div className="flex justify-between text-white/80">
                    <span>Jumlah Jiwa</span>
                    <span className="font-semibold tabular-nums text-white">
                      {fitrahPeople} Orang
                    </span>
                  </div>
                  <div className="flex justify-between text-white/80">
                    <span>Nominal / Jiwa</span>
                    <span className="font-semibold tabular-nums text-white">
                      {formatRupiah(settings.zakatFitrahPerPerson)}
                    </span>
                  </div>
                </div>
                <div className="rounded-xl bg-white/10 border border-white/15 p-3 md:p-4">
                  <div className="text-[11px] md:text-xs uppercase tracking-wider text-white/75">
                    Total Zakat Fitrah
                  </div>
                  <div className="mt-0.5 md:mt-1 text-2xl md:text-3xl font-bold tabular-nums text-[#F5E7B8]">
                    {formatRupiah(fitrahTotalAmount)}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!zakatProgram}
                  onClick={() => {
                    if (!zakatProgram) return;
                    openCheckout(zakatProgram, fitrahTotalAmount, 'Fitrah');
                  }}
                  className="w-full py-2.5 md:py-3 rounded-xl bg-[#D96B27] hover:bg-[#C05C1E] disabled:opacity-50 text-white text-xs md:text-sm font-bold shadow-sm transition-colors flex items-center justify-center gap-2"
                >
                  <HeartHandshake className="w-4 h-4" />
                  <span>Salurkan Sekarang</span>
                </button>
              </>
            )}

            <p className="text-[10px] md:text-[11px] text-white/70 leading-relaxed border-t border-white/15 pt-2.5 md:pt-3">
              Dana Zakat yang masuk melalui formulir ini dibukukan secara terpisah pada pos{' '}
              <strong className="text-white">Dana Zakat</strong> khusus penyaluran 8 asnaf /
              mustahik.
            </p>
          </div>
        </div>
      )}

      {/* TAB 3: RIWAYAT & BUKTI SETOR */}
      {overview && activeSubTab === 'riwayat' && (
        <div className="space-y-3 md:space-y-4">
          {overview.transactions.length === 0 ? (
            <div className="rounded-2xl bg-white border border-[#E6E1D6] p-7 md:p-10 text-center space-y-2.5 md:space-y-3">
              <HeartHandshake className="w-8 h-8 md:w-10 md:h-10 text-[#C59B27] mx-auto" />
              <div className="text-sm md:text-base font-bold text-[#0B5E58]">
                Belum Ada Riwayat Penyaluran ZISWAF
              </div>
              <p className="text-xs md:text-sm text-[#5A655E] max-w-md mx-auto">
                Mulai salurkan Zakat, Infak, Sedekah rutin, atau Wakaf melalui tab Program Donasi
                atau Kalkulator Zakat.
              </p>
              <button
                type="button"
                onClick={() => setActiveSubTab('kampanye')}
                className="inline-flex items-center gap-2 px-4 md:px-5 py-2 md:py-2.5 rounded-xl bg-[#0B5E58] md:bg-[#D96B27] hover:opacity-95 md:hover:bg-[#C05C1E] text-white text-xs md:text-sm font-semibold"
              >
                <span>Lihat Program Donasi</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2.5 md:space-y-3">
              {overview.transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="rounded-2xl bg-white border border-slate-200/80 md:border-[#E6E1D6] p-3.5 md:p-5 flex flex-col md:flex-row md:items-center justify-between gap-2.5 md:gap-4 shadow-xs md:shadow-sm"
                >
                  <div className="space-y-1 md:space-y-1.5 min-w-0">
                    <div className="flex items-center justify-between md:justify-start gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 md:gap-2 min-w-0">
                        <span
                          className={`inline-flex items-center gap-1 px-2 md:px-2.5 py-0.5 rounded-md md:rounded-lg text-[10px] md:text-[11px] font-bold shrink-0 ${statusBadgeClass(
                            tx.status
                          )}`}
                        >
                          {tx.status === 'Lunas' && <CheckCircle2 className="w-3 h-3 md:w-3.5 md:h-3.5" />}
                          {tx.status === 'Ditolak' && <XCircle className="w-3 h-3 md:w-3.5 md:h-3.5" />}
                          {(tx.status === 'Menunggu Verifikasi' ||
                            tx.status === 'Menunggu Penerimaan Tunai') && (
                            <Clock className="w-3 h-3 md:w-3.5 md:h-3.5" />
                          )}
                          <span>{tx.status}</span>
                        </span>
                        <span className="text-[11px] md:text-xs font-medium text-[#5A655E] truncate">
                          {tx.paymentMethod} · {formatDateTimeDMY(tx.createdAt)}
                        </span>
                      </div>
                      <div className="md:hidden text-sm font-bold text-[#112D57] tabular-nums shrink-0">
                        {formatRupiah(tx.amount)}
                      </div>
                    </div>

                    <div className="text-sm md:text-base font-bold text-[#0B5E58] leading-snug">
                      {tx.programTitle}
                      {tx.zakatType ? ` (Zakat ${tx.zakatType})` : ''}
                    </div>

                    <div className="text-[11px] md:text-xs text-[#5A655E] flex flex-wrap items-center gap-x-2 md:gap-x-3 gap-y-0.5 md:gap-y-1">
                      <span>
                        <strong className="text-[#1A2E23]">
                          {tx.isAnonymous ? 'Hamba Allah' : tx.displayDonorName}
                        </strong>
                      </span>
                      <span>·</span>
                      <span>{tx.fundBucket}</span>
                      {tx.receiptNo && (
                        <>
                          <span>·</span>
                          <span className="font-mono text-[#112D57] font-semibold">
                            {tx.receiptNo}
                          </span>
                        </>
                      )}
                    </div>

                    {tx.status === 'Ditolak' && tx.rejectionReason && (
                      <div className="text-[11px] md:text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1 md:px-3 md:py-1.5 mt-1">
                        Catatan Bendahara: {tx.rejectionReason}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center md:flex-col md:items-end justify-between gap-2 md:gap-2.5 shrink-0">
                    <div className="hidden md:block text-lg font-bold text-[#112D57] tabular-nums">
                      {formatRupiah(tx.amount)}
                    </div>

                    {tx.status === 'Lunas' && (
                      <div className="flex items-center gap-1.5 md:gap-2 w-full md:w-auto">
                        <button
                          type="button"
                          onClick={() => void handleOpenReceiptPreview(tx)}
                          className="flex-1 md:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-1.5 md:py-2 rounded-xl border border-[#E6E1D6] bg-[#F9F7F2] hover:bg-[#EFECE3] text-xs font-semibold text-[#0B5E58]"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Lihat</span>
                        </button>
                        <button
                          type="button"
                          disabled={downloadingReceiptId === tx.id}
                          onClick={() => void handleDownloadReceipt(tx)}
                          className="flex-1 md:flex-initial inline-flex items-center justify-center gap-1.5 px-3 md:px-3.5 py-1.5 md:py-2 rounded-xl bg-[#0B5E58] hover:bg-[#084743] text-white text-xs font-semibold shadow-sm transition-colors"
                        >
                          {downloadingReceiptId === tx.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Download className="w-3.5 h-3.5" />
                          )}
                          <span className="md:hidden">Unduh Bukti</span>
                          <span className="hidden md:inline">Unduh Bukti Setor ZISWAF</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* CHECKOUT MODAL (3 PAYMENT METHODS) */}
      {checkoutOpen && checkoutProgram && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-3xl bg-[#F9F7F2] border border-[#E6E1D6] shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-[#0B5E58] to-[#112D57] text-white px-5 sm:px-6 py-4 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="text-[11px] uppercase tracking-wider text-[#F5E7B8] font-semibold">
                  Formulir Penyaluran ZISWAF
                </div>
                <h3 className="text-base sm:text-lg font-bold truncate">
                  {checkoutProgram.title}
                  {checkoutZakatType ? ` — Zakat ${checkoutZakatType}` : ''}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutOpen(false)}
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white shrink-0"
                aria-label="Tutup formulir"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSubmitCheckout}
              className="p-5 sm:p-6 space-y-5 overflow-y-auto"
            >
              {/* Nominal */}
              <div className="rounded-2xl bg-white border border-[#E6E1D6] p-4 space-y-3">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#5A655E]">
                  Nominal Penyaluran (Rp)
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-base font-bold text-[#0B5E58]">
                    Rp
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={checkoutAmount}
                    onChange={(e) =>
                      setCheckoutAmount(formatInputNumber(parseRupiahInput(e.target.value)))
                    }
                    className="w-full pl-12 pr-4 py-3 rounded-xl border border-[#D8D1C2] bg-[#F9F7F2]/60 text-xl font-bold tabular-nums text-[#112D57] focus:outline-none focus:ring-2 focus:ring-[#0B5E58]/30"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[10_000, 20_000, 50_000, 100_000, 250_000, 500_000].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setCheckoutAmount(formatInputNumber(amt))}
                      className="px-2.5 py-1 rounded-lg bg-[#F9F7F2] hover:bg-[#EAF7F6] border border-[#E6E1D6] text-xs font-semibold tabular-nums text-[#0B5E58]"
                    >
                      {formatRupiah(amt)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Donor & Child Identity */}
              <div className="rounded-2xl bg-white border border-[#E6E1D6] p-4 space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#4A554E] mb-1">
                      Nama Wali Murid / Muzakki
                    </label>
                    <input
                      type="text"
                      required
                      value={checkoutDonorName}
                      onChange={(e) => setCheckoutDonorName(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-[#E6E1D6] bg-[#F9F7F2]/60 text-sm font-semibold text-[#1A2E23] focus:outline-none focus:ring-2 focus:ring-[#0B5E58]/25"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#4A554E] mb-1">
                      Nama Ananda (RA / TPA)
                    </label>
                    <input
                      type="text"
                      value={checkoutStudentName}
                      onChange={(e) => setCheckoutStudentName(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-[#E6E1D6] bg-[#F9F7F2]/60 text-sm font-semibold text-[#1A2E23] focus:outline-none focus:ring-2 focus:ring-[#0B5E58]/25"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={checkoutAnonymous}
                    onChange={(e) => setCheckoutAnonymous(e.target.checked)}
                    className="w-4 h-4 rounded accent-[#0B5E58]"
                  />
                  <span className="text-sm font-medium text-[#1A2E23]">
                    Sembunyikan Nama / tampilkan sebagai <strong>Hamba Allah</strong>
                  </span>
                </label>

                <div>
                  <label className="block text-xs font-semibold text-[#4A554E] mb-1">
                    Doa atau Catatan (Opsional)
                  </label>
                  <input
                    type="text"
                    value={checkoutNotes}
                    onChange={(e) => setCheckoutNotes(e.target.value)}
                    placeholder="Contoh: Semoga keluarga diberi kesehatan dan keberkahan"
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E6E1D6] bg-[#F9F7F2]/60 text-sm text-[#1A2E23] focus:outline-none focus:ring-2 focus:ring-[#0B5E58]/25"
                  />
                </div>
              </div>

              {/* 3 Payment Methods */}
              <div className="space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-[#5A655E]">
                  Pilih Metode Pembayaran
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(
                    [
                      {
                        id: 'Transfer Bank Mandiri' as ZiswafPaymentMethod,
                        label: 'Transfer Bank Mandiri',
                        sub: 'Rekening Resmi Yayasan',
                        icon: Building2,
                      },
                      {
                        id: 'QRIS' as ZiswafPaymentMethod,
                        label: 'QRIS Yayasan',
                        sub: 'Scan / Simpan Galeri',
                        icon: QrCode,
                      },
                      {
                        id: 'Tunai' as ZiswafPaymentMethod,
                        label: 'Tunai di Kantor',
                        sub: 'Serahkan ke Bendahara / TU',
                        icon: Wallet,
                      },
                    ] as const
                  ).map((m) => {
                    const Icon = m.icon;
                    const active = checkoutMethod === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setCheckoutMethod(m.id)}
                        className={`p-3.5 rounded-2xl border text-left transition-all ${
                          active
                            ? 'bg-[#112D57] text-white border-[#112D57] shadow-sm'
                            : 'bg-white text-[#1A2E23] border-[#E6E1D6] hover:border-[#112D57]/40'
                        }`}
                      >
                        <Icon
                          className={`w-5 h-5 mb-2 ${active ? 'text-[#F5E7B8]' : 'text-[#112D57]'}`}
                        />
                        <div className="text-xs font-bold">{m.label}</div>
                        <div
                          className={`text-[11px] mt-0.5 ${
                            active ? 'text-white/75' : 'text-[#5A655E]'
                          }`}
                        >
                          {m.sub}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Method Details */}
                {checkoutMethod === 'Tunai' && (
                  <div className="rounded-2xl bg-[#FBF6E8] border border-[#E7D39C] p-4 space-y-2 text-sm text-[#4A3B0E]">
                    <div className="font-bold text-[#0B5E58]">
                      Instruksi Penyerahan Tunai Langsung
                    </div>
                    <p className="text-xs leading-relaxed">
                      Silakan serahkan dana tunai secara langsung kepada{' '}
                      <strong>Bendahara / Tata Usaha Yayasan Cendekia Nusantara</strong> di kantor
                      yayasan ({SCHOOL_INFO.address}) pada jam operasional{' '}
                      <strong>{OFFICIAL_OFFICE_PAYMENT.operationalHours}</strong>.
                    </p>
                    <p className="text-xs font-semibold text-[#0B5E58]">
                      Setelah mengirim formulir ini, transaksi berstatus{' '}
                      <span className="underline">Menunggu Penerimaan Tunai</span> hingga diterima
                      &amp; diverifikasi Bendahara.
                    </p>
                  </div>
                )}

                {checkoutMethod === 'Transfer Bank Mandiri' && (
                  <div className="rounded-2xl bg-white border border-[#C9D8EE] p-4 space-y-4">
                    <div className="rounded-xl bg-[#EEF3FA] border border-[#C9D8EE] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-[11px] font-bold uppercase tracking-wider text-[#112D57]">
                          Rekening Resmi {settings.bankName}
                        </div>
                        <div className="font-mono text-xl font-bold text-[#112D57] tracking-wider mt-0.5">
                          {settings.bankAccountNumber}
                        </div>
                        <div className="text-xs font-semibold text-[#4A554E] mt-0.5">
                          a.n. {settings.bankAccountHolder}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleCopyAccount()}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#112D57] hover:bg-[#0D2345] text-white text-xs font-semibold transition-colors shrink-0"
                      >
                        {copiedAccount ? (
                          <>
                            <Check className="w-4 h-4 text-[#F5E7B8]" />
                            <span>Tersalin</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4" />
                            <span>Salin No. Rekening</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#4A554E] mb-1">
                          Catatan Waktu Transfer (Opsional)
                        </label>
                        <input
                          type="text"
                          value={checkoutTransferTime}
                          onChange={(e) => setCheckoutTransferTime(e.target.value)}
                          placeholder="Contoh: Hari ini pukul 08.15 WIB via Livin'"
                          className="w-full px-3.5 py-2 rounded-xl border border-[#E6E1D6] bg-[#F9F7F2]/60 text-xs text-[#1A2E23]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#4A554E] mb-1">
                          Unggah Bukti Transfer <span className="text-rose-600">*</span>
                        </label>
                        <label className="flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl border border-dashed border-[#112D57]/50 bg-[#F9F7F2] hover:bg-[#EEF3FA] text-xs font-semibold text-[#112D57] cursor-pointer transition-colors">
                          {uploadingProof ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Upload className="w-4 h-4" />
                          )}
                          <span>
                            {checkoutProofUrl ? 'Ganti Bukti Transfer' : 'Pilih Foto Bukti Transfer'}
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleProofFileChange}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>

                    {checkoutProofUrl && (
                      <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#EAF7F6] border border-[#B5E0DC]">
                        <img
                          src={checkoutProofUrl}
                          alt="Pratinjau bukti transfer"
                          className="w-14 h-14 rounded-lg object-cover border border-white"
                        />
                        <div className="text-xs text-[#0B5E58] flex-1">
                          <div className="font-bold">Bukti transfer siap dikirim</div>
                          <div className="text-[#4A554E]">Otomatis terkompresi untuk verifikasi cepat.</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setCheckoutProofUrl('')}
                          className="text-xs font-semibold text-rose-600 hover:underline px-2"
                        >
                          Hapus
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {checkoutMethod === 'QRIS' && (
                  <div className="rounded-2xl bg-white border border-[#C9D8EE] p-4 space-y-4">
                    <div className="flex flex-col sm:flex-row items-center gap-4 rounded-xl bg-[#F9F7F2] border border-[#E6E1D6] p-4">
                      <div className="w-44 h-56 rounded-xl bg-white border border-[#E6E1D6] overflow-hidden flex items-center justify-center shrink-0 shadow-sm">
                        {qrisPreviewUrl ? (
                          <img
                            src={qrisPreviewUrl}
                            alt="QRIS Yayasan Cendekia Nusantara Bank Mandiri"
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <Loader2 className="w-6 h-6 animate-spin text-[#112D57]" />
                        )}
                      </div>
                      <div className="space-y-2.5 text-center sm:text-left">
                        <div className="text-xs font-bold uppercase tracking-wider text-[#112D57]">
                          QRIS Resmi Bank Mandiri
                        </div>
                        <div className="text-base font-bold text-[#0B5E58]">
                          {settings.qrisMerchantName}
                        </div>
                        <div className="text-xs font-mono text-[#5A655E]">
                          NMID: {settings.qrisNmid}
                        </div>
                        <p className="text-xs text-[#5A655E] leading-relaxed">
                          Simpan gambar QRIS ke galeri lalu pindai lewat Livin’ by Mandiri, mobile
                          banking, atau dompet digital (GoPay, OVO, DANA, ShopeePay).
                        </p>
                        <button
                          type="button"
                          disabled={savingQris}
                          onClick={() => void handleDownloadQris()}
                          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#112D57] hover:bg-[#0D2345] text-white text-xs font-semibold transition-colors"
                        >
                          {savingQris ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Download className="w-4 h-4" />
                          )}
                          <span>Simpan Gambar QRIS ke Galeri</span>
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="block text-xs font-semibold text-[#4A554E]">
                        Unggah Bukti Bayar QRIS <span className="text-rose-600">*</span>
                      </label>
                      <label className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-dashed border-[#112D57]/50 bg-[#F9F7F2] hover:bg-[#EEF3FA] text-xs font-semibold text-[#112D57] cursor-pointer transition-colors">
                        {uploadingProof ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <ImageIcon className="w-4 h-4" />
                        )}
                        <span>
                          {checkoutProofUrl ? 'Ganti Bukti Bayar QRIS' : 'Unggah Screenshot Bukti QRIS'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleProofFileChange}
                          className="hidden"
                        />
                      </label>

                      {checkoutProofUrl && (
                        <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#EAF7F6] border border-[#B5E0DC]">
                          <img
                            src={checkoutProofUrl}
                            alt="Pratinjau bukti QRIS"
                            className="w-14 h-14 rounded-lg object-cover border border-white"
                          />
                          <div className="text-xs text-[#0B5E58] flex-1">
                            <div className="font-bold">Bukti bayar QRIS terlampir</div>
                            <div className="text-[#4A554E]">Siap dikirim ke Bendahara Yayasan.</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setCheckoutProofUrl('')}
                            className="text-xs font-semibold text-rose-600 hover:underline px-2"
                          >
                            Hapus
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5 pt-2 border-t border-[#E6E1D6]">
                <button
                  type="button"
                  onClick={() => setCheckoutOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-[#E6E1D6] bg-white text-sm font-semibold text-[#4A554E] hover:bg-[#F2EFE7]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingCheckout || uploadingProof}
                  className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#D96B27] hover:bg-[#C05C1E] disabled:opacity-50 text-white text-sm font-bold shadow-sm transition-colors"
                >
                  {submittingCheckout ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <HeartHandshake className="w-4 h-4" />
                  )}
                  <span>
                    {checkoutMethod === 'Tunai'
                      ? 'Ajukan Penyaluran Tunai'
                      : 'Kirim Konfirmasi Penyaluran'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DONATUR TETAP COMMITMENT MODAL */}
      {commitmentModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-[#F9F7F2] border border-[#E6E1D6] shadow-2xl overflow-hidden">
            <div className="bg-[#0B5E58] text-white px-5 py-4 flex items-center justify-between">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#F5E7B8] font-semibold">
                  Komitmen Bulanan
                </div>
                <h3 className="text-base font-bold">Donatur Tetap Cendekia Nusantara</h3>
              </div>
              <button
                type="button"
                onClick={() => setCommitmentModalOpen(false)}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveCommitment} className="p-5 space-y-4">
              <p className="text-xs text-[#4A554E] leading-relaxed">
                Aktifkan komitmen Donatur Tetap agar Portal Wali Murid menampilkan pengingat lembut{' '}
                <strong>“Waktunya Donasi Rutin Bulan Ini”</strong> apabila belum tercatat setoran di
                bulan berjalan.
              </p>

              <label className="flex items-center justify-between p-3.5 rounded-xl bg-white border border-[#E6E1D6] cursor-pointer">
                <span className="text-sm font-semibold text-[#0B5E58]">
                  Aktifkan Pengingat Bulanan
                </span>
                <input
                  type="checkbox"
                  checked={commitmentActiveInput}
                  onChange={(e) => setCommitmentActiveInput(e.target.checked)}
                  className="w-4 h-4 accent-[#0B5E58]"
                />
              </label>

              {commitmentActiveInput && (
                <div className="space-y-2.5">
                  <label className="block text-xs font-semibold text-[#4A554E]">
                    Nominal Komitmen per Bulan (Rp)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={formatInputNumber(commitmentAmountInput)}
                    onChange={(e) => setCommitmentAmountInput(parseRupiahInput(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6E1D6] bg-white text-base font-bold tabular-nums text-[#0B5E58]"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {COMMITMENT_PRESETS.map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setCommitmentAmountInput(amt)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold tabular-nums border ${
                          commitmentAmountInput === amt
                            ? 'bg-[#0B5E58] text-white border-[#0B5E58]'
                            : 'bg-white text-[#1A2E23] border-[#E6E1D6]'
                        }`}
                      >
                        {formatRupiah(amt)}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCommitmentModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#E6E1D6] bg-white text-xs font-semibold text-[#4A554E]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingCommitment}
                  className="px-5 py-2 rounded-xl bg-[#D96B27] hover:bg-[#C05C1E] text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  {savingCommitment && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Simpan Komitmen</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* BUKTI SETOR PREVIEW MODAL */}
      {receiptPreviewTx && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-3xl bg-white border border-[#E6E1D6] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
            <div className="px-5 py-3.5 bg-[#0B5E58] text-white flex items-center justify-between">
              <div className="text-sm font-bold">
                Bukti Setor ZISWAF · {receiptPreviewTx.receiptNo || receiptPreviewTx.id}
              </div>
              <button
                type="button"
                onClick={() => setReceiptPreviewTx(null)}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-[#F9F7F2] overflow-y-auto flex items-center justify-center min-h-[300px]">
              {loadingReceipt ? (
                <Loader2 className="w-7 h-7 animate-spin text-[#0B5E58]" />
              ) : receiptPreviewUrl ? (
                <img
                  src={receiptPreviewUrl}
                  alt="Bukti Setor ZISWAF Resmi"
                  className="w-full h-auto rounded-xl border border-[#E6E1D6] shadow-sm"
                />
              ) : (
                <p className="text-sm text-[#5A655E]">Gagal merender pratinjau bukti setor.</p>
              )}
            </div>
            <div className="px-5 py-3.5 border-t border-[#E6E1D6] flex justify-end gap-2 bg-white">
              <button
                type="button"
                onClick={() => setReceiptPreviewTx(null)}
                className="px-4 py-2 rounded-xl border border-[#E6E1D6] text-xs font-semibold text-[#4A554E]"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => void handleDownloadReceipt(receiptPreviewTx)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D96B27] hover:bg-[#C05C1E] text-white text-xs font-bold"
              >
                <Download className="w-4 h-4" />
                <span>Unduh Bukti Setor ZISWAF</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
