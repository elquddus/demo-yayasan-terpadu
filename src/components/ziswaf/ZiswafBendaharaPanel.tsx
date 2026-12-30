import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Database,
  Download,
  Edit3,
  Eye,
  Globe,
  HeartHandshake,
  Landmark,
  Loader2,
  Plus,
  Power,
  QrCode,
  RefreshCw,
  Save,
  Search,
  Settings2,
  ShieldCheck,
  Trash2,
  Upload,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import {
  createZiswafProgram,
  deleteZiswafProgram,
  fetchZiswafOverview,
  updateZiswafProgram,
  updateZiswafSettings,
  verifyZiswafTransaction,
} from '../../services/ziswafService';
import { getAuthHeaders } from '../../services/realtimeSync';
import {
  DEFAULT_ZISWAF_SETTINGS,
  ZISWAF_CATEGORIES,
  ZISWAF_SUPABASE_SQL,
  type ZiswafCategory,
  type ZiswafOverviewPayload,
  type ZiswafProgram,
  type ZiswafTransaction,
} from '../../types/ziswaf';
import { formatDateTimeDMY, formatRupiah } from '../../utils/formatters';
import {
  broadcastZiswafSettingsUpdated,
  fetchLiveGoldPriceIDR,
  formatGoldUpdatedWIB,
  isSameJakartaDay,
  LIVE_GOLD_SOURCE_LABEL,
  MANUAL_GOLD_SOURCE_LABEL,
} from '../../utils/goldPriceFetcher';
import { compressTransferProofUnder80KB } from '../../utils/imageCompression';
import {
  downloadZiswafReceiptImage,
  renderQrisPosterDataUrl,
} from '../../utils/ziswafReceiptCanvas';

interface ZiswafBendaharaPanelProps {
  onPushToast?: (title: string, desc: string, tone?: 'teal' | 'sky' | 'amber') => void;
}

type BendaharaZiswafTab = 'verifikasi' | 'kampanye' | 'pengaturan';

function parseRupiahInput(raw: string): number {
  const digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return 0;
  const parsed = Number.parseInt(digits, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatInputNumber(val: number | null | undefined): string {
  if (!val || val <= 0) return '';
  return new Intl.NumberFormat('id-ID').format(val);
}

async function uploadOrInlineQrisImage(file: File): Promise<string> {
  const compressed = await compressTransferProofUnder80KB(file);
  return compressed.dataUrl;
}

export const ZiswafBendaharaPanel: React.FC<ZiswafBendaharaPanelProps> = ({ onPushToast }) => {
  const [subTab, setSubTab] = useState<BendaharaZiswafTab>('verifikasi');
  const [overview, setOverview] = useState<ZiswafOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Transaction Filters
  const [statusFilter, setStatusFilter] = useState<string>('Semua');
  const [bucketFilter, setBucketFilter] = useState<string>('Semua');
  const [methodFilter, setMethodFilter] = useState<string>('Semua');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [verifyingId, setVerifyingId] = useState<string | null>(null);

  // Proof Preview & Reject Modal
  const [proofModalTx, setProofModalTx] = useState<ZiswafTransaction | null>(null);
  const [rejectModalTx, setRejectModalTx] = useState<ZiswafTransaction | null>(null);
  const [rejectReason, setRejectReason] = useState<string>('');

  // Program CRUD Modal
  const [programModalOpen, setProgramModalOpen] = useState(false);
  const [editingProgram, setEditingProgram] = useState<ZiswafProgram | null>(null);
  const [progTitle, setProgTitle] = useState('');
  const [progCategory, setProgCategory] = useState<ZiswafCategory>('Infak & Sedekah Rutin');
  const [progDescription, setProgDescription] = useState('');
  const [progHasTarget, setProgHasTarget] = useState(false);
  const [progTargetInput, setProgTargetInput] = useState('');
  const [progIsActive, setProgIsActive] = useState(true);
  const [savingProgram, setSavingProgram] = useState(false);
  const [togglingProgramId, setTogglingProgramId] = useState<string | null>(null);
  const [programViewFilter, setProgramViewFilter] = useState<'aktif' | 'arsip'>('aktif');
  const [archivingProgramId, setArchivingProgramId] = useState<string | null>(null);
  const [deleteProgramModal, setDeleteProgramModal] = useState<ZiswafProgram | null>(null);
  const [deletingProgramId, setDeletingProgramId] = useState<string | null>(null);

  // Settings form
  const [goldPriceInput, setGoldPriceInput] = useState<string>('');
  const [goldAutoUpdate, setGoldAutoUpdate] = useState<boolean>(true);
  const [goldSource, setGoldSource] = useState<'auto' | 'manual'>('manual');
  const [goldSourceLabel, setGoldSourceLabel] = useState<string>(MANUAL_GOLD_SOURCE_LABEL);
  const [goldUpdatedAt, setGoldUpdatedAt] = useState<string>('');
  const [fetchingLiveGold, setFetchingLiveGold] = useState<boolean>(false);
  const [togglingAutoGold, setTogglingAutoGold] = useState<boolean>(false);
  const autoSyncAttemptedRef = useRef<boolean>(false);

  const [fitrahInput, setFitrahInput] = useState<string>('');
  const [bankAccountInput, setBankAccountInput] = useState<string>('');
  const [bankHolderInput, setBankHolderInput] = useState<string>('');
  const [qrisMerchantInput, setQrisMerchantInput] = useState<string>('');
  const [qrisNmidInput, setQrisNmidInput] = useState<string>('');
  const [qrisImageInput, setQrisImageInput] = useState<string | null>(null);
  const [qrisRenderedPreview, setQrisRenderedPreview] = useState<string>('');
  const [uploadingQris, setUploadingQris] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [showSqlSchema, setShowSqlSchema] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  const hydrateSettingsForm = useCallback((s: ZiswafOverviewPayload['settings']) => {
    setGoldPriceInput(formatInputNumber(s.goldPricePerGram));
    setGoldAutoUpdate(s.goldPriceAutoUpdate !== false);
    const resolvedSource: 'auto' | 'manual' = s.goldPriceSource === 'auto' ? 'auto' : 'manual';
    setGoldSource(resolvedSource);
    setGoldSourceLabel(
      s.goldPriceSourceLabel ||
        (resolvedSource === 'auto' ? LIVE_GOLD_SOURCE_LABEL : MANUAL_GOLD_SOURCE_LABEL)
    );
    setGoldUpdatedAt(s.goldPriceUpdatedAt || s.updatedAt || '');
    setFitrahInput(formatInputNumber(s.zakatFitrahPerPerson));
    setBankAccountInput(s.bankAccountNumber);
    setBankHolderInput(s.bankAccountHolder);
    setQrisMerchantInput(s.qrisMerchantName);
    setQrisNmidInput(s.qrisNmid);
    setQrisImageInput(s.qrisImageUrl || null);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const res = await fetchZiswafOverview();
    if (!res.ok) {
      setErrorMsg(res.error);
    } else {
      setOverview(res);
      hydrateSettingsForm(res.settings);
    }
    setLoading(false);
  }, [hydrateSettingsForm]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const settings = overview?.settings || DEFAULT_ZISWAF_SETTINGS;

  const runLiveGoldSync = useCallback(
    async (opts?: { silent?: boolean; fallbackPrice?: number; keepAutoEnabled?: boolean }) => {
      setFetchingLiveGold(true);
      try {
        const fallback = opts?.fallbackPrice ?? settings.goldPricePerGram;
        const live = await fetchLiveGoldPriceIDR(fallback);
        if (!live.ok) {
          if (!opts?.silent) {
            onPushToast?.(
              'Menggunakan Harga Tersimpan',
              live.errorMessage ||
                `Tidak dapat terhubung ke pasar emas global. Menggunakan harga terakhir (${formatRupiah(
                  live.pricePerGramIdr
                )}/gram).`,
              'amber'
            );
          }
          return;
        }

        const nextAuto = opts?.keepAutoEnabled ?? goldAutoUpdate;
        const saveRes = await updateZiswafSettings({
          goldPricePerGram: live.pricePerGramIdr,
          goldPriceAutoUpdate: nextAuto,
          goldPriceSource: 'auto',
          goldPriceSourceLabel: live.sourceLabel,
          goldPriceUpdatedAt: live.fetchedAt,
        });

        if (saveRes.ok && saveRes.settings) {
          const saved = saveRes.settings;
          setOverview((prev) => (prev ? { ...prev, settings: saved } : prev));
          hydrateSettingsForm(saved);
          broadcastZiswafSettingsUpdated();
          onPushToast?.(
            opts?.silent ? 'Harga Emas Harian Tersinkron' : 'Harga Emas Terkini Diperbarui',
            `${formatRupiah(saved.goldPricePerGram)}/gram • Nisab 85g: ${formatRupiah(
              saved.goldPricePerGram * 85
            )} (${live.sourceLabel}).`,
            'teal'
          );
        } else if (!opts?.silent) {
          onPushToast?.(
            'Gagal Menyimpan Harga Emas',
            saveRes.error || 'Terjadi kendala saat menyimpan ke database.',
            'amber'
          );
        }
      } finally {
        setFetchingLiveGold(false);
      }
    },
    [goldAutoUpdate, hydrateSettingsForm, onPushToast, settings.goldPricePerGram]
  );

  // Daily auto-sync (at most once per Jakarta calendar day when Bendahara opens dashboard)
  useEffect(() => {
    if (!overview || autoSyncAttemptedRef.current) return;
    autoSyncAttemptedRef.current = true;
    const s = overview.settings;
    if (s.goldPriceAutoUpdate === false) return;
    const alreadySyncedToday =
      s.goldPriceSource === 'auto' && isSameJakartaDay(s.goldPriceUpdatedAt);
    if (!alreadySyncedToday) {
      void runLiveGoldSync({
        silent: true,
        fallbackPrice: s.goldPricePerGram,
        keepAutoEnabled: true,
      });
    }
  }, [overview, runLiveGoldSync]);

  useEffect(() => {
    let cancelled = false;
    if (subTab === 'pengaturan') {
      void renderQrisPosterDataUrl({
        ...settings,
        bankAccountNumber: bankAccountInput || settings.bankAccountNumber,
        bankAccountHolder: bankHolderInput || settings.bankAccountHolder,
        qrisMerchantName: qrisMerchantInput || settings.qrisMerchantName,
        qrisNmid: qrisNmidInput || settings.qrisNmid,
        qrisImageUrl: qrisImageInput || undefined,
      }).then((url) => {
        if (!cancelled) setQrisRenderedPreview(url);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [
    subTab,
    settings,
    bankAccountInput,
    bankHolderInput,
    qrisMerchantInput,
    qrisNmidInput,
    qrisImageInput,
  ]);

  const filteredTransactions = useMemo(() => {
    const list = overview?.transactions || [];
    const q = searchQuery.trim().toLowerCase();
    return list.filter((tx) => {
      if (statusFilter !== 'Semua' && tx.status !== statusFilter) return false;
      if (bucketFilter !== 'Semua' && tx.fundBucket !== bucketFilter) return false;
      if (methodFilter !== 'Semua' && tx.paymentMethod !== methodFilter) return false;
      if (q) {
        const hay = `${tx.donorName} ${tx.studentName} ${tx.programTitle} ${tx.receiptNo || ''} ${tx.notes || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [overview, statusFilter, bucketFilter, methodFilter, searchQuery]);

  const activeCatalogPrograms = useMemo(
    () => (overview?.programs || []).filter((p) => !p.isArchived),
    [overview]
  );

  const archivedPrograms = useMemo(
    () => (overview?.programs || []).filter((p) => Boolean(p.isArchived)),
    [overview]
  );

  const visibleCatalogPrograms =
    programViewFilter === 'arsip' ? archivedPrograms : activeCatalogPrograms;

  const deleteModalTxCount = useMemo(() => {
    if (!deleteProgramModal || !overview) return 0;
    return overview.transactions.filter((tx) => tx.programId === deleteProgramModal.id).length;
  }, [deleteProgramModal, overview]);

  const openCreateProgramModal = () => {
    setEditingProgram(null);
    setProgTitle('');
    setProgCategory('Infak & Sedekah Rutin');
    setProgDescription('');
    setProgHasTarget(false);
    setProgTargetInput('');
    setProgIsActive(true);
    setProgramModalOpen(true);
  };

  const openEditProgramModal = (program: ZiswafProgram) => {
    setEditingProgram(program);
    setProgTitle(program.title);
    setProgCategory(program.category);
    setProgDescription(program.description);
    const hasTarget = Boolean(program.targetAmount && program.targetAmount > 0);
    setProgHasTarget(hasTarget);
    setProgTargetInput(hasTarget ? formatInputNumber(program.targetAmount) : '');
    setProgIsActive(program.isActive);
    setProgramModalOpen(true);
  };

  const handleSaveProgram = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = progTitle.trim();
    if (trimmedTitle.length < 3) {
      onPushToast?.('Nama Program Terlalu Pendek', 'Isi minimal 3 karakter.', 'amber');
      return;
    }
    const targetAmount = progHasTarget ? parseRupiahInput(progTargetInput) : null;
    if (progHasTarget && (!targetAmount || targetAmount < 100_000)) {
      onPushToast?.(
        'Target Dana Belum Valid',
        'Masukkan target dana minimal Rp100.000 atau pilih Program Rutin tanpa target.',
        'amber'
      );
      return;
    }

    setSavingProgram(true);
    try {
      const res = editingProgram
        ? await updateZiswafProgram(editingProgram.id, {
            title: trimmedTitle,
            category: progCategory,
            description: progDescription.trim(),
            targetAmount,
            isActive: progIsActive,
          })
        : await createZiswafProgram({
            title: trimmedTitle,
            category: progCategory,
            description: progDescription.trim(),
            targetAmount,
            isActive: progIsActive,
          });
      if (!res.ok) {
        onPushToast?.('Gagal Menyimpan Program', res.error || 'Coba kembali.', 'amber');
        return;
      }
      setProgramModalOpen(false);
      await loadData();
      onPushToast?.(
        editingProgram ? 'Program ZISWAF Diperbarui' : 'Program Baru Ditambahkan',
        `"${trimmedTitle}" langsung tersinkron ke Portal Wali Murid.`,
        'teal'
      );
    } finally {
      setSavingProgram(false);
    }
  };

  const handleToggleProgramActive = async (program: ZiswafProgram) => {
    setTogglingProgramId(program.id);
    try {
      const nextState = !program.isActive;
      const res = await updateZiswafProgram(program.id, { isActive: nextState });
      if (!res.ok) {
        onPushToast?.('Gagal Mengubah Status', res.error || 'Coba kembali.', 'amber');
        return;
      }
      await loadData();
      onPushToast?.(
        nextState ? 'Kampanye Diaktifkan' : 'Kampanye Ditutup',
        nextState
          ? `"${program.title}" kini tampil kembali di Portal Wali Murid.`
          : `"${program.title}" telah dinonaktifkan dari Portal Wali Murid.`,
        'teal'
      );
    } finally {
      setTogglingProgramId(null);
    }
  };

  const handleArchiveProgram = async (program: ZiswafProgram, archive: boolean) => {
    setArchivingProgramId(program.id);
    try {
      const res = await updateZiswafProgram(program.id, {
        isArchived: archive,
        isActive: archive ? false : true,
      });
      if (!res.ok) {
        onPushToast?.(
          archive ? 'Gagal Mengarsipkan Program' : 'Gagal Memulihkan Program',
          res.error || 'Coba kembali.',
          'amber'
        );
        return;
      }
      await loadData();
      onPushToast?.(
        archive ? 'Kampanye Diarsipkan' : 'Kampanye Dipulihkan',
        archive
          ? `"${program.title}" dipindahkan ke Arsip Kampanye dan disembunyikan dari Portal Wali Murid.`
          : `"${program.title}" telah dipulihkan ke daftar kampanye aktif.`,
        'teal'
      );
    } finally {
      setArchivingProgramId(null);
    }
  };

  const handleConfirmDeleteProgram = async () => {
    if (!deleteProgramModal) return;
    const target = deleteProgramModal;
    setDeletingProgramId(target.id);
    try {
      const res = await deleteZiswafProgram(target.id);
      if (!res.ok) {
        onPushToast?.('Program Tidak Dapat Dihapus', res.error || 'Coba kembali.', 'amber');
        return;
      }
      setDeleteProgramModal(null);
      await loadData();
      onPushToast?.(
        'Program ZISWAF Dihapus',
        `"${target.title}" telah dihapus secara permanen.`,
        'teal'
      );
    } finally {
      setDeletingProgramId(null);
    }
  };

  const handleApproveTx = async (tx: ZiswafTransaction) => {
    setVerifyingId(tx.id);
    try {
      const res = await verifyZiswafTransaction(tx.id, 'approve');
      if (!res.ok) {
        onPushToast?.('Verifikasi Gagal', res.error || 'Terjadi kesalahan.', 'amber');
        return;
      }
      await loadData();
      onPushToast?.(
        'Transaksi ZISWAF Lunas',
        `${formatRupiah(tx.amount)} ditambahkan ke ${tx.programTitle} (${tx.fundBucket} · ${tx.ledgerChannel}).`,
        'teal'
      );
    } finally {
      setVerifyingId(null);
    }
  };

  const handleConfirmRejectTx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectModalTx) return;
    setVerifyingId(rejectModalTx.id);
    try {
      const res = await verifyZiswafTransaction(
        rejectModalTx.id,
        'reject',
        rejectReason.trim() || 'Bukti pembayaran belum sesuai atau belum masuk mutasi.'
      );
      if (!res.ok) {
        onPushToast?.('Gagal Menolak Transaksi', res.error || 'Coba kembali.', 'amber');
        return;
      }
      setRejectModalTx(null);
      setRejectReason('');
      await loadData();
      onPushToast?.('Transaksi Ditolak', 'Catatan penolakan telah dikirim ke Wali Murid.', 'amber');
    } finally {
      setVerifyingId(null);
    }
  };

  const handleQrisUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onPushToast?.('Format Tidak Valid', 'Unggah gambar QRIS JPG, PNG, atau WebP.', 'amber');
      return;
    }
    setUploadingQris(true);
    try {
      const url = await uploadOrInlineQrisImage(file);
      setQrisImageInput(url);
      onPushToast?.(
        'Gambar QRIS Siap',
        'Klik "Simpan Pengaturan ZISWAF" untuk menerapkan ke Portal Wali Murid.',
        'teal'
      );
    } catch {
      onPushToast?.('Gagal Mengunggah QRIS', 'Coba unggah gambar lain.', 'amber');
    } finally {
      setUploadingQris(false);
      e.target.value = '';
    }
  };

  const handleToggleGoldAutoUpdate = async () => {
    const nextEnabled = !goldAutoUpdate;
    setGoldAutoUpdate(nextEnabled);
    setTogglingAutoGold(true);
    try {
      const saveRes = await updateZiswafSettings({
        goldPriceAutoUpdate: nextEnabled,
      });
      if (saveRes.ok && saveRes.settings) {
        const saved = saveRes.settings;
        setOverview((prev) => (prev ? { ...prev, settings: saved } : prev));
        broadcastZiswafSettingsUpdated();
      }
      if (nextEnabled) {
        const alreadySyncedToday =
          goldSource === 'auto' && isSameJakartaDay(goldUpdatedAt);
        if (!alreadySyncedToday) {
          await runLiveGoldSync({
            silent: false,
            fallbackPrice: parseRupiahInput(goldPriceInput) || settings.goldPricePerGram,
            keepAutoEnabled: true,
          });
        } else {
          onPushToast?.(
            'Update Otomatis Harian Aktif',
            'Harga emas hari ini sudah tersinkron dari Pasar Emas Global.',
            'teal'
          );
        }
      } else {
        onPushToast?.(
          'Mode Manual Diaktifkan',
          'Harga emas tidak lagi diperbarui otomatis dan mengikuti angka manual Bendahara.',
          'sky'
        );
      }
    } finally {
      setTogglingAutoGold(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const goldPrice = parseRupiahInput(goldPriceInput);
    const fitrahRate = parseRupiahInput(fitrahInput);
    if (goldPrice < 500_000) {
      onPushToast?.(
        'Harga Emas Belum Valid',
        'Masukkan harga emas per gram minimal Rp500.000.',
        'amber'
      );
      return;
    }
    if (fitrahRate < 10_000) {
      onPushToast?.('Nominal Fitrah Belum Valid', 'Masukkan nominal Zakat Fitrah per jiwa.', 'amber');
      return;
    }
    setSavingSettings(true);
    try {
      const manualChanged = goldPrice !== settings.goldPricePerGram;
      const resolvedSource: 'auto' | 'manual' = manualChanged ? 'manual' : goldSource;
      const resolvedLabel =
        resolvedSource === 'auto' ? LIVE_GOLD_SOURCE_LABEL : MANUAL_GOLD_SOURCE_LABEL;
      const resolvedUpdatedAt =
        manualChanged || resolvedSource === 'manual'
          ? new Date().toISOString()
          : goldUpdatedAt || new Date().toISOString();

      const res = await updateZiswafSettings({
        goldPricePerGram: goldPrice,
        goldPriceAutoUpdate: goldAutoUpdate,
        goldPriceSource: resolvedSource,
        goldPriceSourceLabel: resolvedLabel,
        goldPriceUpdatedAt: resolvedUpdatedAt,
        zakatFitrahPerPerson: fitrahRate,
        bankAccountNumber: bankAccountInput.trim(),
        bankAccountHolder: bankHolderInput.trim(),
        qrisMerchantName: qrisMerchantInput.trim(),
        qrisNmid: qrisNmidInput.trim(),
        qrisImageUrl: qrisImageInput,
      });
      if (!res.ok) {
        onPushToast?.('Gagal Menyimpan Pengaturan', res.error || 'Coba kembali.', 'amber');
        return;
      }
      if (res.settings) {
        setOverview((prev) => (prev ? { ...prev, settings: res.settings! } : prev));
        hydrateSettingsForm(res.settings);
      } else {
        await loadData();
      }
      broadcastZiswafSettingsUpdated();
      onPushToast?.(
        'Pengaturan ZISWAF Tersimpan',
        `Acuan nisab 85g emas (${formatRupiah(goldPrice * 85)}) langsung tersinkron ke Kalkulator Zakat Wali Murid.`,
        'teal'
      );
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(ZISWAF_SUPABASE_SQL);
      setCopiedSql(true);
      onPushToast?.('SQL Tersalin', 'Tempel di Supabase SQL Editor untuk membuat tabel.', 'teal');
      window.setTimeout(() => setCopiedSql(false), 2500);
    } catch {
      onPushToast?.('Salin Manual', 'Silakan salin kode SQL pada kotak yang tersedia.', 'amber');
    }
  };

  const summary = overview?.summary;
  const computedNisabPreview = parseRupiahInput(goldPriceInput) * 85;

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="rounded-3xl bg-gradient-to-r from-[#0B5E58] via-[#16362A] to-[#112D57] text-white p-5 sm:p-6 shadow-md flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#F5E7B8]">
            <HeartHandshake className="w-4 h-4" />
            <span>Portal Bendahara &amp; Yayasan · Modul ZISWAF Terpadu</span>
          </div>
          <h2 className="font-['Playfair_Display',Georgia,serif] text-2xl sm:text-3xl font-bold mt-1">
            Manajemen ZISWAF &amp; Kampanye Donasi
          </h2>
          <p className="text-xs sm:text-sm text-white/80 mt-1 max-w-2xl">
            Kelola kampanye program Wali Murid, verifikasi penerimaan Tunai, Transfer Bank Mandiri,
            dan QRIS, dengan pembukuan terpisah antara Dana Zakat dan Infak/Sedekah/Wakaf.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Segarkan</span>
          </button>
          <button
            type="button"
            onClick={openCreateProgramModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D96B27] hover:bg-[#C05C1E] text-white text-xs sm:text-sm font-bold shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Program Baru</span>
          </button>
        </div>
      </div>

      {/* 4-Column Segregated Accounting KPI Strip */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-white border border-[#B5E0DC] p-4 sm:p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#0B5E58]">
                Saldo Dana Zakat
              </span>
              <ShieldCheck className="w-5 h-5 text-[#0B5E58]" />
            </div>
            <div className="mt-2 text-2xl font-bold text-[#0B5E58] tabular-nums">
              {formatRupiah(summary.totalZakatFund)}
            </div>
            <div className="mt-1 text-xs text-[#5A655E]">
              Pembukuan terpisah · Khusus 8 Asnaf / Mustahik
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-[#C9D8EE] p-4 sm:p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#112D57]">
                Infak, Sedekah &amp; Wakaf
              </span>
              <HeartHandshake className="w-5 h-5 text-[#112D57]" />
            </div>
            <div className="mt-2 text-2xl font-bold text-[#112D57] tabular-nums">
              {formatRupiah(summary.totalInfakSedekahWakafFund)}
            </div>
            <div className="mt-1 text-xs text-[#5A655E]">
              Operasional, Beasiswa, Jumat/Subuh &amp; Sarana
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-[#E7D39C] p-4 sm:p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#8E6D12]">
                Saldo Kas Tunai
              </span>
              <Wallet className="w-5 h-5 text-[#C59B27]" />
            </div>
            <div className="mt-2 text-2xl font-bold text-[#1A2E23] tabular-nums">
              {formatRupiah(summary.totalCashBalance)}
            </div>
            <div className="mt-1 text-xs text-[#5A655E]">
              Setoran tunai terverifikasi di kantor Yayasan
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-[#E6E1D6] p-4 sm:p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#112D57]">
                Saldo Bank Mandiri
              </span>
              <Landmark className="w-5 h-5 text-[#112D57]" />
            </div>
            <div className="mt-2 text-2xl font-bold text-[#112D57] tabular-nums">
              {formatRupiah(summary.totalBankMandiriBalance)}
            </div>
            <div className="mt-1 text-xs text-[#5A655E]">
              Akumulasi Transfer Bank Mandiri &amp; QRIS
            </div>
          </div>
        </div>
      )}

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E1D6] pb-3">
        <div className="inline-flex flex-wrap gap-1.5 bg-[#F2EFE7] p-1.5 rounded-2xl border border-[#E6E1D6]">
          <button
            type="button"
            onClick={() => setSubTab('verifikasi')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
              subTab === 'verifikasi'
                ? 'bg-[#0B5E58] text-white shadow-sm'
                : 'text-[#4A554E] hover:text-[#0B5E58]'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Verifikasi &amp; Transaksi</span>
            {(summary?.pendingCount || 0) > 0 && (
              <span className="px-1.5 py-0.5 rounded-md bg-[#D96B27] text-white text-[11px] font-bold tabular-nums">
                {summary?.pendingCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSubTab('kampanye')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
              subTab === 'kampanye'
                ? 'bg-[#112D57] text-white shadow-sm'
                : 'text-[#4A554E] hover:text-[#112D57]'
            }`}
          >
            <HeartHandshake className="w-4 h-4" />
            <span>Kampanye Program &amp; Laporan</span>
            <span
              className={`px-1.5 py-0.5 rounded-md text-[11px] font-bold tabular-nums ${
                subTab === 'kampanye' ? 'bg-white/20 text-white' : 'bg-[#E6E1D6] text-[#1A2E23]'
              }`}
            >
              {activeCatalogPrograms.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('pengaturan')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
              subTab === 'pengaturan'
                ? 'bg-[#0B5E58] text-white shadow-sm'
                : 'text-[#4A554E] hover:text-[#0B5E58]'
            }`}
          >
            <Settings2 className="w-4 h-4" />
            <span>Nisab Emas, Rekening &amp; QRIS</span>
          </button>
        </div>

        {overview && (
          <div className="text-xs text-[#5A655E] flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5 text-[#112D57]" />
            <span>
              {overview.supabaseSynced
                ? 'Tersinkron ke Supabase (ziswaf_programs & ziswaf_transactions)'
                : overview.supabaseNotice || 'Tersimpan di penyimpanan server lokal'}
            </span>
          </div>
        )}
      </div>

      {/* Loading / Error */}
      {loading && !overview ? (
        <div className="rounded-2xl bg-white border border-[#E6E1D6] p-12 flex flex-col items-center gap-3 text-[#5A655E]">
          <Loader2 className="w-7 h-7 animate-spin text-[#0B5E58]" />
          <span className="text-sm">Memuat pembukuan ZISWAF...</span>
        </div>
      ) : errorMsg ? (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-5 text-rose-800 flex items-center justify-between gap-3">
          <span className="text-sm font-medium">{errorMsg}</span>
          <button
            type="button"
            onClick={() => void loadData()}
            className="px-4 py-2 rounded-xl bg-rose-700 text-white text-xs font-semibold"
          >
            Muat Ulang
          </button>
        </div>
      ) : null}

      {/* SUBTAB 1: VERIFIKASI & TRANSAKSI */}
      {overview && subTab === 'verifikasi' && (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="rounded-2xl bg-white border border-[#E6E1D6] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#5A655E] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari wali murid, ananda, program..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E6E1D6] bg-[#F9F7F2]/60 text-xs text-[#1A2E23] focus:outline-none focus:ring-2 focus:ring-[#0B5E58]/25"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#E6E1D6] bg-[#F9F7F2]/60 text-xs font-semibold text-[#1A2E23]"
            >
              <option value="Semua">Semua Status</option>
              <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
              <option value="Menunggu Penerimaan Tunai">Menunggu Penerimaan Tunai</option>
              <option value="Lunas">Lunas</option>
              <option value="Ditolak">Ditolak</option>
            </select>

            <select
              value={bucketFilter}
              onChange={(e) => setBucketFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#E6E1D6] bg-[#F9F7F2]/60 text-xs font-semibold text-[#1A2E23]"
            >
              <option value="Semua">Semua Pos Dana</option>
              <option value="Dana Zakat">Dana Zakat (8 Asnaf)</option>
              <option value="Dana Infak/Sedekah/Wakaf">Dana Infak/Sedekah/Wakaf</option>
            </select>

            <select
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#E6E1D6] bg-[#F9F7F2]/60 text-xs font-semibold text-[#1A2E23]"
            >
              <option value="Semua">Semua Metode</option>
              <option value="Tunai">Tunai (Kas Tunai)</option>
              <option value="Transfer Bank Mandiri">Transfer Bank Mandiri</option>
              <option value="QRIS">QRIS (Bank Mandiri)</option>
            </select>
          </div>

          {filteredTransactions.length === 0 ? (
            <div className="rounded-2xl bg-white border border-[#E6E1D6] p-10 text-center text-sm text-[#5A655E]">
              Belum ada transaksi ZISWAF yang sesuai filter.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredTransactions.map((tx) => {
                const isPending =
                  tx.status === 'Menunggu Verifikasi' ||
                  tx.status === 'Menunggu Penerimaan Tunai';
                return (
                  <div
                    key={tx.id}
                    className="rounded-2xl bg-white border border-[#E6E1D6] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-sm"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-bold ${
                            tx.status === 'Lunas'
                              ? 'bg-[#EAF7F6] text-[#0B5E58] border border-[#B5E0DC]'
                              : tx.status === 'Ditolak'
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : tx.status === 'Menunggu Penerimaan Tunai'
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-[#EEF3FA] text-[#112D57] border border-[#C9D8EE]'
                          }`}
                        >
                          {tx.status === 'Lunas' && <CheckCircle2 className="w-3.5 h-3.5" />}
                          {tx.status === 'Ditolak' && <XCircle className="w-3.5 h-3.5" />}
                          {isPending && <Clock className="w-3.5 h-3.5" />}
                          <span>{tx.status}</span>
                        </span>

                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                            tx.fundBucket === 'Dana Zakat'
                              ? 'bg-[#EAF7F6] text-[#0B5E58]'
                              : 'bg-[#EEF3FA] text-[#112D57]'
                          }`}
                        >
                          {tx.fundBucket}
                        </span>

                        <span className="text-[11px] font-semibold text-[#5A655E]">
                          {tx.paymentMethod} → {tx.ledgerChannel}
                        </span>
                      </div>

                      <div className="text-base font-bold text-[#0B5E58]">
                        {tx.programTitle}
                        {tx.zakatType ? ` (Zakat ${tx.zakatType})` : ''}
                      </div>

                      <div className="text-xs text-[#4A554E] flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <span>
                          Wali Murid: <strong className="text-[#1A2E23]">{tx.donorName}</strong>
                        </span>
                        {tx.studentName && (
                          <>
                            <span>·</span>
                            <span>Ananda: {tx.studentName}</span>
                          </>
                        )}
                        {tx.isAnonymous && (
                          <span className="px-2 py-0.5 rounded bg-[#FBF6E8] text-[#8E6D12] font-semibold">
                            Tampil sebagai Hamba Allah
                          </span>
                        )}
                        <span>·</span>
                        <span>{formatDateTimeDMY(tx.createdAt)}</span>
                      </div>

                      {(tx.transferTimeNote || tx.notes) && (
                        <div className="text-xs text-[#5A655E] italic">
                          {tx.transferTimeNote ? `Waktu transfer: ${tx.transferTimeNote}` : ''}
                          {tx.transferTimeNote && tx.notes ? ' · ' : ''}
                          {tx.notes ? `Catatan: “${tx.notes}”` : ''}
                        </div>
                      )}

                      {tx.receiptNo && (
                        <div className="text-xs font-mono text-[#112D57] font-semibold">
                          No. Bukti Setor: {tx.receiptNo}
                          {tx.verifiedBy ? ` · Diverifikasi oleh ${tx.verifiedBy}` : ''}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end gap-2.5 shrink-0">
                      <div className="text-xl font-bold text-[#112D57] tabular-nums">
                        {formatRupiah(tx.amount)}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {tx.proofImageUrl && (
                          <button
                            type="button"
                            onClick={() => setProofModalTx(tx)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#C9D8EE] bg-[#EEF3FA] hover:bg-[#DCE7F7] text-xs font-semibold text-[#112D57]"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Lihat Bukti</span>
                          </button>
                        )}

                        {isPending && (
                          <>
                            <button
                              type="button"
                              disabled={verifyingId === tx.id}
                              onClick={() => void handleApproveTx(tx)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0B5E58] hover:bg-[#084743] text-white text-xs font-bold shadow-sm transition-colors"
                            >
                              {verifyingId === tx.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              )}
                              <span>Verifikasi Lunas</span>
                            </button>
                            <button
                              type="button"
                              disabled={verifyingId === tx.id}
                              onClick={() => {
                                setRejectModalTx(tx);
                                setRejectReason('');
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Tolak</span>
                            </button>
                          </>
                        )}

                        {tx.status === 'Lunas' && (
                          <button
                            type="button"
                            onClick={() => void downloadZiswafReceiptImage(tx)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E6E1D6] bg-[#F9F7F2] hover:bg-[#EFECE3] text-xs font-semibold text-[#0B5E58]"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Bukti Setor</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 2: KAMPANYE PROGRAM & LAPORAN */}
      {overview && subTab === 'kampanye' && (
        <div className="space-y-4">
          {/* Active vs Archived Filter Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="inline-flex items-center gap-1.5 p-1 rounded-xl bg-[#F2EFE7] border border-[#E6E1D6]">
              <button
                type="button"
                onClick={() => setProgramViewFilter('aktif')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  programViewFilter === 'aktif'
                    ? 'bg-[#0B5E58] text-white shadow-xs'
                    : 'text-[#4A554E] hover:text-[#0B5E58]'
                }`}
              >
                <span>Daftar Kampanye</span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold tabular-nums ${
                    programViewFilter === 'aktif'
                      ? 'bg-white/20 text-white'
                      : 'bg-white text-[#1A2E23] border border-[#E6E1D6]'
                  }`}
                >
                  {activeCatalogPrograms.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setProgramViewFilter('arsip')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  programViewFilter === 'arsip'
                    ? 'bg-[#112D57] text-white shadow-xs'
                    : 'text-[#4A554E] hover:text-[#112D57]'
                }`}
              >
                <Archive className="w-3.5 h-3.5" />
                <span>Arsip</span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold tabular-nums ${
                    programViewFilter === 'arsip'
                      ? 'bg-white/20 text-white'
                      : 'bg-white text-[#1A2E23] border border-[#E6E1D6]'
                  }`}
                >
                  {archivedPrograms.length}
                </span>
              </button>
            </div>
            <p className="text-[11px] text-[#5A655E]">
              {programViewFilter === 'arsip'
                ? 'Kampanye yang diarsipkan disembunyikan dari Portal Wali Murid namun pembukuannya tetap utuh.'
                : 'Kelola kampanye aktif, arsipkan program selesai, atau hapus program yang belum memiliki transaksi.'}
            </p>
          </div>

          {visibleCatalogPrograms.length === 0 ? (
            <div className="rounded-2xl bg-white border border-[#E6E1D6] p-10 text-center space-y-2">
              <div className="w-10 h-10 rounded-xl bg-[#F9F7F2] border border-[#E6E1D6] text-[#5A655E] flex items-center justify-center mx-auto">
                <Archive className="w-5 h-5" />
              </div>
              <div className="text-sm font-bold text-[#0B5E58]">
                {programViewFilter === 'arsip'
                  ? 'Belum Ada Kampanye di Arsip'
                  : 'Belum Ada Kampanye Program ZISWAF'}
              </div>
              <p className="text-xs text-[#5A655E] max-w-md mx-auto">
                {programViewFilter === 'arsip'
                  ? 'Klik tombol "Arsipkan" pada kartu program untuk menyimpan kampanye yang telah selesai atau tidak digunakan.'
                  : 'Klik "Tambah Program Baru" di kanan atas untuk menerbitkan kampanye donasi ZISWAF baru.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {visibleCatalogPrograms.map((program) => {
                const hasTarget = Boolean(program.targetAmount && program.targetAmount > 0);
                const pct =
                  hasTarget && program.targetAmount
                    ? Math.min(100, Math.round((program.collectedAmount / program.targetAmount) * 100))
                    : 0;
                const isArchived = Boolean(program.isArchived);
                const isBusy =
                  togglingProgramId === program.id ||
                  archivingProgramId === program.id ||
                  deletingProgramId === program.id;
                return (
                  <div
                    key={program.id}
                    className={`rounded-2xl bg-white border p-5 flex flex-col justify-between gap-4 shadow-sm ${
                      isArchived
                        ? 'border-slate-200 bg-[#FAF9F6]'
                        : program.isActive
                          ? 'border-[#E6E1D6]'
                          : 'border-slate-200 opacity-85'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="px-2.5 py-0.5 rounded-lg bg-[#F9F7F2] border border-[#E6E1D6] text-[11px] font-bold text-[#0B5E58]">
                          {program.category}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-bold ${
                            isArchived
                              ? 'bg-[#EEF3FA] text-[#112D57] border border-[#C9D8EE]'
                              : program.isActive
                                ? 'bg-[#EAF7F6] text-[#0B5E58] border border-[#B5E0DC]'
                                : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          {isArchived && <Archive className="w-3 h-3" />}
                          <span>
                            {isArchived
                              ? 'Diarsipkan'
                              : program.isActive
                                ? 'Aktif di Portal Wali'
                                : 'Ditutup / Nonaktif'}
                          </span>
                        </span>
                      </div>

                      <div>
                        <h3 className="font-['Playfair_Display',Georgia,serif] text-lg font-bold text-[#0B5E58]">
                          {program.title}
                        </h3>
                        <p className="text-xs text-[#5A655E] mt-1 leading-relaxed">
                          {program.description}
                        </p>
                        {isArchived && program.archivedAt && (
                          <div className="text-[11px] text-[#5A655E] mt-1.5">
                            Diarsipkan pada: {formatDateTimeDMY(program.archivedAt)}
                          </div>
                        )}
                      </div>

                      <div className="rounded-xl bg-[#F9F7F2] border border-[#E6E1D6] p-3.5 space-y-2">
                        <div className="flex items-end justify-between gap-2">
                          <div>
                            <div className="text-[11px] uppercase tracking-wider font-semibold text-[#5A655E]">
                              Total Terkumpul (Lunas)
                            </div>
                            <div className="text-lg font-bold text-[#112D57] tabular-nums">
                              {formatRupiah(program.collectedAmount)}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-[11px] uppercase tracking-wider font-semibold text-[#5A655E]">
                              {hasTarget ? 'Target Dana' : 'Bulan Berjalan'}
                            </div>
                            <div className="text-sm font-bold text-[#0B5E58] tabular-nums">
                              {hasTarget && program.targetAmount
                                ? formatRupiah(program.targetAmount)
                                : formatRupiah(program.monthlyCollectedAmount || 0)}
                            </div>
                          </div>
                        </div>

                        {hasTarget && program.targetAmount ? (
                          <>
                            <div className="h-2 rounded-full bg-[#E6E1D6] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#112D57]"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <div className="flex justify-between text-[11px] font-semibold text-[#5A655E] tabular-nums">
                              <span>{pct}% tercapai</span>
                              <span>{program.donorCount || 0} donatur terverifikasi</span>
                            </div>
                          </>
                        ) : (
                          <div className="flex justify-between text-[11px] font-semibold text-[#5A655E] tabular-nums">
                            <span>Program rutin berkelanjutan</span>
                            <span>
                              {program.donorCount || 0} total donatur ({program.monthlyDonorCount || 0}{' '}
                              bln ini)
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#F0ECE2]">
                      {!isArchived ? (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => openEditProgramModal(program)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E6E1D6] bg-[#F9F7F2] hover:bg-[#EFECE3] text-xs font-semibold text-[#0B5E58] transition-colors"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Edit Program / Target</span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleToggleProgramActive(program)}
                            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors border ${
                              program.isActive
                                ? 'border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800'
                                : 'border-[#B5E0DC] bg-[#EAF7F6] hover:bg-[#D9EFE3] text-[#0B5E58]'
                            }`}
                          >
                            {togglingProgramId === program.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Power className="w-3.5 h-3.5" />
                            )}
                            <span>{program.isActive ? 'Nonaktifkan / Tutup' : 'Aktifkan Kembali'}</span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleArchiveProgram(program, true)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#C9D8EE] bg-[#EEF3FA] hover:bg-[#DCE7F7] text-xs font-semibold text-[#112D57] transition-colors"
                          >
                            {archivingProgramId === program.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Archive className="w-3.5 h-3.5" />
                            )}
                            <span>Arsipkan</span>
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleArchiveProgram(program, false)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#B5E0DC] bg-[#EAF7F6] hover:bg-[#D9EFE3] text-xs font-semibold text-[#0B5E58] transition-colors"
                        >
                          {archivingProgramId === program.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <ArchiveRestore className="w-3.5 h-3.5" />
                          )}
                          <span>Pulihkan dari Arsip</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setDeleteProgramModal(program)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-semibold text-rose-700 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 3: PENGATURAN NISAB, REKENING & QRIS */}
      {overview && subTab === 'pengaturan' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form
            onSubmit={handleSaveSettings}
            className="lg:col-span-7 rounded-2xl bg-white border border-[#E6E1D6] p-5 sm:p-6 space-y-5 shadow-sm"
          >
            <div>
              <h3 className="font-['Playfair_Display',Georgia,serif] text-xl font-bold text-[#0B5E58]">
                Acuan Nisab Zakat &amp; Kanal Pembayaran Resmi
              </h3>
              <p className="text-xs text-[#5A655E] mt-1">
                Perubahan acuan harga emas, Zakat Fitrah, nomor rekening Bank Mandiri, maupun gambar
                QRIS langsung aktif di Kalkulator Zakat &amp; formulir Wali Murid.
              </p>
            </div>

            {/* Acuan Harga Emas & Sinkronisasi Otomatis */}
            <div className="rounded-2xl bg-[#F9F7F2] border border-[#E6E1D6] p-4 space-y-3.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-[#0B5E58]">
                    Harga Emas per Gram (Rp)
                  </label>
                  <p className="text-[11px] text-[#5A655E]">
                    Acuan perhitungan Nisab Zakat 85 gram emas di Portal Wali Murid.
                  </p>
                </div>

                {/* Toggle Switch Update Otomatis Harian */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={goldAutoUpdate}
                  disabled={togglingAutoGold || fetchingLiveGold}
                  onClick={() => void handleToggleGoldAutoUpdate()}
                  className="inline-flex items-center gap-2.5 self-start sm:self-auto px-3 py-1.5 rounded-xl bg-white border border-[#E6E1D6] hover:border-[#0B5E58]/40 transition-colors shrink-0"
                >
                  <span
                    className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                      goldAutoUpdate ? 'bg-[#0B5E58]' : 'bg-[#CFC9BC]'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                        goldAutoUpdate ? 'translate-x-4.5' : 'translate-x-1'
                      }`}
                    />
                  </span>
                  <span className="text-xs font-semibold text-[#1A2E23] whitespace-nowrap">
                    Update Otomatis Harian
                  </span>
                </button>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="relative flex-1">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#5A655E]">
                    Rp
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={goldPriceInput}
                    onChange={(e) => {
                      setGoldPriceInput(formatInputNumber(parseRupiahInput(e.target.value)));
                      setGoldSource('manual');
                      setGoldSourceLabel(MANUAL_GOLD_SOURCE_LABEL);
                    }}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#E6E1D6] bg-white text-sm font-bold tabular-nums text-[#0B5E58] focus:outline-none focus:ring-2 focus:ring-[#0B5E58]/25"
                  />
                </div>

                <button
                  type="button"
                  disabled={fetchingLiveGold}
                  onClick={() =>
                    void runLiveGoldSync({
                      silent: false,
                      fallbackPrice: parseRupiahInput(goldPriceInput) || settings.goldPricePerGram,
                      keepAutoEnabled: goldAutoUpdate,
                    })
                  }
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#112D57] hover:bg-[#0D2345] disabled:opacity-60 text-white text-xs font-bold shadow-xs transition-colors shrink-0 whitespace-nowrap"
                >
                  {fetchingLiveGold ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Globe className="w-4 h-4 text-[#F5E7B8]" />
                  )}
                  <span>{fetchingLiveGold ? 'Mengambil Harga...' : 'Ambil Harga Terkini'}</span>
                </button>
              </div>

              <div className="space-y-1 pt-0.5">
                <div className="text-xs text-[#0B5E58] tabular-nums">
                  Nisab 85 gram emas ={' '}
                  <strong className="font-bold">{formatRupiah(computedNisabPreview)}</strong> / tahun{' '}
                  <span className="text-[#5A655E]">
                    (≈ {formatRupiah(Math.round(computedNisabPreview / 12))} / bulan)
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#5A655E]">
                  <span className="font-semibold text-[#112D57]">
                    Sumber:{' '}
                    {goldSource === 'auto'
                      ? goldSourceLabel || LIVE_GOLD_SOURCE_LABEL
                      : MANUAL_GOLD_SOURCE_LABEL}
                  </span>
                  {goldUpdatedAt && (
                    <>
                      <span>•</span>
                      <span className="tabular-nums">
                        Diperbarui: {formatGoldUpdatedWIB(goldUpdatedAt)}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#1A2E23] mb-1">
                  Nominal Zakat Fitrah / Jiwa (Rp)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={fitrahInput}
                  onChange={(e) =>
                    setFitrahInput(formatInputNumber(parseRupiahInput(e.target.value)))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6E1D6] bg-[#F9F7F2]/60 text-sm font-bold tabular-nums text-[#0B5E58]"
                />
                <div className="text-[11px] text-[#5A655E] mt-1">
                  Setara 2,5 kg / 3,5 liter beras premium
                </div>
              </div>
            </div>

            <div className="border-t border-[#EFECE3] pt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#1A2E23] mb-1">
                  No. Rekening Bank Mandiri Yayasan
                </label>
                <input
                  type="text"
                  required
                  value={bankAccountInput}
                  onChange={(e) => setBankAccountInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6E1D6] bg-[#F9F7F2]/60 text-sm font-mono font-bold text-[#112D57]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1A2E23] mb-1">
                  Atas Nama Rekening
                </label>
                <input
                  type="text"
                  required
                  value={bankHolderInput}
                  onChange={(e) => setBankHolderInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6E1D6] bg-[#F9F7F2]/60 text-sm font-semibold text-[#1A2E23]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1A2E23] mb-1">
                  Nama Merchant QRIS
                </label>
                <input
                  type="text"
                  required
                  value={qrisMerchantInput}
                  onChange={(e) => setQrisMerchantInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6E1D6] bg-[#F9F7F2]/60 text-sm font-semibold text-[#1A2E23]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1A2E23] mb-1">
                  NMID QRIS Bank Mandiri
                </label>
                <input
                  type="text"
                  required
                  value={qrisNmidInput}
                  onChange={(e) => setQrisNmidInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6E1D6] bg-[#F9F7F2]/60 text-sm font-mono text-[#112D57]"
                />
              </div>
            </div>

            <div className="border-t border-[#EFECE3] pt-4 space-y-2.5">
              <label className="block text-xs font-semibold text-[#1A2E23]">
                Gambar QRIS Resmi Yayasan Cendekia Nusantara (Sudah terpasang bawaan — unggah jika ingin mengganti)
              </label>
              <div className="flex flex-wrap items-center gap-2.5">
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-dashed border-[#112D57]/50 bg-[#EEF3FA] hover:bg-[#DCE7F7] text-xs font-semibold text-[#112D57] cursor-pointer">
                  {uploadingQris ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4" />
                  )}
                  <span>Ganti Gambar QRIS</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleQrisUpload}
                    className="hidden"
                  />
                </label>
                {qrisImageInput && qrisImageInput !== DEFAULT_ZISWAF_SETTINGS.qrisImageUrl && (
                  <button
                    type="button"
                    onClick={() => setQrisImageInput(DEFAULT_ZISWAF_SETTINGS.qrisImageUrl || null)}
                    className="text-xs font-semibold text-rose-600 hover:underline"
                  >
                    Kembalikan ke QRIS Resmi Bawaan
                  </button>
                )}
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#D96B27] hover:bg-[#C05C1E] text-white text-sm font-bold shadow-sm transition-colors"
              >
                {savingSettings ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>Simpan Pengaturan ZISWAF</span>
              </button>
            </div>
          </form>

          {/* Right: Live QRIS Preview & Supabase SQL Helper */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl bg-white border border-[#E6E1D6] p-5 space-y-3 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#112D57]">
                  Pratinjau QRIS Portal Wali Murid
                </span>
                <QrCode className="w-4 h-4 text-[#112D57]" />
              </div>
              <div className="rounded-xl bg-[#F9F7F2] border border-[#E6E1D6] p-3 flex items-center justify-center min-h-[260px]">
                {qrisRenderedPreview ? (
                  <img
                    src={qrisRenderedPreview}
                    alt="Pratinjau QRIS Yayasan Cendekia Nusantara"
                    className="max-h-72 w-auto rounded-lg shadow-sm"
                  />
                ) : (
                  <Loader2 className="w-6 h-6 animate-spin text-[#112D57]" />
                )}
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-[#E6E1D6] p-4 space-y-3 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#0B5E58]">
                  <Database className="w-4 h-4 text-[#112D57]" />
                  <span>Skema Tabel Supabase ZISWAF</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopySql()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EEF3FA] text-[#112D57] text-[11px] font-semibold"
                  >
                    {copiedSql ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedSql ? 'Tersalin' : 'Salin SQL'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSqlSchema((v) => !v)}
                    className="text-[11px] font-semibold text-[#5A655E] hover:text-[#0B5E58]"
                  >
                    {showSqlSchema ? 'Sembunyikan' : 'Lihat SQL'}
                  </button>
                </div>
              </div>
              {showSqlSchema && (
                <pre className="p-3 rounded-xl bg-[#112D57] text-[#E8F0FA] text-[11px] font-mono overflow-x-auto max-h-60 leading-relaxed">
                  {ZISWAF_SUPABASE_SQL}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CREATE / EDIT PROGRAM MODAL */}
      {programModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-3xl bg-[#F9F7F2] border border-[#E6E1D6] shadow-2xl overflow-hidden my-auto">
            <div className="bg-gradient-to-r from-[#0B5E58] to-[#112D57] text-white px-5 py-4 flex items-center justify-between">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#F5E7B8] font-semibold">
                  Manajemen Kampanye ZISWAF
                </div>
                <h3 className="text-base font-bold">
                  {editingProgram ? 'Edit Program Donasi' : 'Tambah Program Donasi Baru'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setProgramModalOpen(false)}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProgram} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#1A2E23] mb-1">
                  Nama Program / Kampanye <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={progTitle}
                  onChange={(e) => setProgTitle(e.target.value)}
                  placeholder="Contoh: Wakaf Pengadaan Perpustakaan Anak RA & TPA"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6E1D6] bg-white text-sm font-semibold text-[#1A2E23]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1A2E23] mb-1">
                  Kategori Program
                </label>
                <select
                  value={progCategory}
                  onChange={(e) => setProgCategory(e.target.value as ZiswafCategory)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6E1D6] bg-white text-sm font-semibold text-[#1A2E23]"
                >
                  {ZISWAF_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-[#5A655E] mt-1">
                  {progCategory === 'Zakat'
                    ? 'Otomatis masuk pembukuan terpisah: Pos Dana Zakat (8 Asnaf).'
                    : 'Otomatis masuk pembukuan: Pos Dana Infak, Sedekah & Wakaf.'}
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1A2E23] mb-1">
                  Deskripsi Program
                </label>
                <textarea
                  rows={3}
                  value={progDescription}
                  onChange={(e) => setProgDescription(e.target.value)}
                  placeholder="Jelaskan manfaat dan peruntukan dana program ini bagi santri dan yayasan..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6E1D6] bg-white text-sm text-[#1A2E23]"
                />
              </div>

              <div className="rounded-xl bg-white border border-[#E6E1D6] p-3.5 space-y-3">
                <label className="flex items-center justify-between cursor-pointer">
                  <div>
                    <div className="text-xs font-bold text-[#0B5E58]">
                      Gunakan Target Dana (Progress Bar)
                    </div>
                    <div className="text-[11px] text-[#5A655E]">
                      Kosongkan jika program bersifat rutin berkelanjutan (tanpa batas target).
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={progHasTarget}
                    onChange={(e) => setProgHasTarget(e.target.checked)}
                    className="w-4 h-4 accent-[#112D57]"
                  />
                </label>

                {progHasTarget && (
                  <div>
                    <label className="block text-xs font-semibold text-[#4A554E] mb-1">
                      Target Dana (Rp)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      required={progHasTarget}
                      value={progTargetInput}
                      onChange={(e) =>
                        setProgTargetInput(formatInputNumber(parseRupiahInput(e.target.value)))
                      }
                      placeholder="Contoh: 25.000.000"
                      className="w-full px-3.5 py-2 rounded-xl border border-[#C9D8EE] bg-[#F9F7F2]/60 text-sm font-bold tabular-nums text-[#112D57]"
                    />
                  </div>
                )}
              </div>

              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={progIsActive}
                  onChange={(e) => setProgIsActive(e.target.checked)}
                  className="w-4 h-4 accent-[#0B5E58]"
                />
                <span className="text-xs font-semibold text-[#1A2E23]">
                  Tampilkan aktif di Portal Wali Murid
                </span>
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#E6E1D6]">
                <button
                  type="button"
                  onClick={() => setProgramModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#E6E1D6] bg-white text-xs font-semibold text-[#4A554E]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingProgram}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#D96B27] hover:bg-[#C05C1E] text-white text-xs font-bold"
                >
                  {savingProgram && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingProgram ? 'Simpan Perubahan' : 'Terbitkan Program'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PROOF IMAGE MODAL */}
      {proofModalTx && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white border border-[#E6E1D6] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-5 py-3.5 bg-[#112D57] text-white flex items-center justify-between">
              <div className="min-w-0">
                <div className="text-xs font-bold truncate">
                  Bukti {proofModalTx.paymentMethod} · {proofModalTx.donorName}
                </div>
                <div className="text-[11px] text-white/75 tabular-nums">
                  {formatRupiah(proofModalTx.amount)} · {proofModalTx.programTitle}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setProofModalTx(null)}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-[#F9F7F2] overflow-y-auto flex items-center justify-center">
              {proofModalTx.proofImageUrl ? (
                <img
                  src={proofModalTx.proofImageUrl}
                  alt="Bukti pembayaran ZISWAF"
                  className="max-h-[65vh] w-auto rounded-xl border border-[#E6E1D6]"
                />
              ) : (
                <p className="text-sm text-[#5A655E]">Bukti gambar tidak tersedia.</p>
              )}
            </div>
            <div className="px-5 py-3 bg-white border-t border-[#E6E1D6] flex items-center justify-between gap-2">
              <span className="text-xs text-[#5A655E]">
                {proofModalTx.transferTimeNote || formatDateTimeDMY(proofModalTx.createdAt)}
              </span>
              {(proofModalTx.status === 'Menunggu Verifikasi' ||
                proofModalTx.status === 'Menunggu Penerimaan Tunai') && (
                <button
                  type="button"
                  onClick={() => {
                    const target = proofModalTx;
                    setProofModalTx(null);
                    void handleApproveTx(target);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B5E58] hover:bg-[#084743] text-white text-xs font-bold"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Verifikasi Lunas</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* REJECT REASON MODAL */}
      {rejectModalTx && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white border border-[#E6E1D6] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-rose-700 text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">Tolak Konfirmasi ZISWAF</h3>
              <button
                type="button"
                onClick={() => setRejectModalTx(null)}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmRejectTx} className="p-5 space-y-4">
              <div className="text-xs text-[#4A554E]">
                Transaksi dari <strong>{rejectModalTx.donorName}</strong> sebesar{' '}
                <strong className="tabular-nums">{formatRupiah(rejectModalTx.amount)}</strong> akan
                ditandai <strong>Ditolak</strong>.
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1A2E23] mb-1">
                  Alasan / Catatan untuk Wali Murid
                </label>
                <textarea
                  rows={3}
                  required
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Contoh: Bukti transfer kurang jelas / dana belum masuk mutasi Bank Mandiri."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6E1D6] bg-[#F9F7F2]/60 text-xs text-[#1A2E23]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRejectModalTx(null)}
                  className="px-4 py-2 rounded-xl border border-[#E6E1D6] text-xs font-semibold text-[#4A554E]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={verifyingId === rejectModalTx.id}
                  className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  {verifyingId === rejectModalTx.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Konfirmasi Tolak</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE PROGRAM CONFIRMATION MODAL */}
      {deleteProgramModal && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white border border-[#E6E1D6] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-rose-700 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <h3 className="text-sm font-bold">Hapus Kampanye Program</h3>
              </div>
              <button
                type="button"
                onClick={() => setDeleteProgramModal(null)}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="space-y-1.5">
                <div className="text-sm font-bold text-[#0B5E58]">
                  {deleteProgramModal.title}
                </div>
                <div className="text-xs text-[#5A655E]">
                  Kategori: {deleteProgramModal.category} · Total Terkumpul:{' '}
                  <strong className="text-[#112D57] tabular-nums">
                    {formatRupiah(deleteProgramModal.collectedAmount)}
                  </strong>
                </div>
              </div>

              {deleteModalTxCount > 0 ? (
                <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900 leading-relaxed">
                  Program ini sudah memiliki <strong>{deleteModalTxCount} riwayat transaksi ZISWAF</strong>.
                  Demi keutuhan laporan pembukuan dan kuitansi wali murid, program tidak dapat dihapus
                  permanen. Gunakan <strong>Arsipkan</strong> agar kampanye tidak lagi tampil di
                  Portal Wali Murid namun data keuangan tetap terjaga.
                </div>
              ) : (
                <p className="text-xs text-[#4A554E] leading-relaxed">
                  Program ini belum memiliki transaksi dan akan dihapus secara permanen dari daftar
                  kampanye ZISWAF. Tindakan ini tidak dapat dibatalkan.
                </p>
              )}

              <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[#F0ECE2]">
                <button
                  type="button"
                  onClick={() => setDeleteProgramModal(null)}
                  className="px-4 py-2 rounded-xl border border-[#E6E1D6] bg-white text-xs font-semibold text-[#4A554E]"
                >
                  Batal
                </button>
                {deleteModalTxCount > 0 ? (
                  !deleteProgramModal.isArchived && (
                    <button
                      type="button"
                      disabled={archivingProgramId === deleteProgramModal.id}
                      onClick={() => {
                        const target = deleteProgramModal;
                        setDeleteProgramModal(null);
                        void handleArchiveProgram(target, true);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#112D57] hover:bg-[#0D2345] text-white text-xs font-bold"
                    >
                      <Archive className="w-3.5 h-3.5" />
                      <span>Arsipkan Program Saja</span>
                    </button>
                  )
                ) : (
                  <button
                    type="button"
                    disabled={deletingProgramId === deleteProgramModal.id}
                    onClick={() => void handleConfirmDeleteProgram()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold"
                  >
                    {deletingProgramId === deleteProgramModal.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                    <span>Hapus Permanen</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
