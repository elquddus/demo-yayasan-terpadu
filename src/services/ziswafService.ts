import {
  deriveFundBucket,
  deriveLedgerChannel,
  type ZakatCalculationType,
  type ZiswafCategory,
  type ZiswafCommitment,
  type ZiswafOverviewPayload,
  type ZiswafPaymentMethod,
  type ZiswafProgram,
  type ZiswafSettings,
  type ZiswafTransaction,
} from '../types/ziswaf';
import { loadDemoZiswafStore, saveDemoZiswafStore } from './demoLocalStore';

export function invalidateZiswafOverviewCache(): void {
  // Local demo store reads directly from localStorage
}

function buildOverview(): { ok: true } & ZiswafOverviewPayload {
  const store = loadDemoZiswafStore();
  const verifiedTx = store.transactions.filter((t) => t.status === 'Lunas');
  const pendingTx = store.transactions.filter(
    (t) => t.status === 'Menunggu Verifikasi' || t.status === 'Menunggu Penerimaan Tunai'
  );
  const currentMonthKey = new Date().toISOString().slice(0, 7);

  const programs = store.programs.map((p) => {
    const progVerified = verifiedTx.filter((t) => t.programId === p.id);
    const progMonthly = progVerified.filter((t) => t.createdAt.startsWith(currentMonthKey));
    const donorSet = new Set(progVerified.map((t) => t.donorAccountId || t.donorName));
    const monthlyDonorSet = new Set(progMonthly.map((t) => t.donorAccountId || t.donorName));
    return {
      ...p,
      collectedAmount:
        progVerified.reduce((sum, t) => sum + t.amount, 0) || p.collectedAmount || 0,
      donorCount: Math.max(donorSet.size, p.donorCount || 0),
      monthlyCollectedAmount: progMonthly.reduce((sum, t) => sum + t.amount, 0),
      monthlyDonorCount: monthlyDonorSet.size,
    };
  });

  const totalZakatFund = verifiedTx
    .filter((t) => t.fundBucket === 'Dana Zakat')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalInfakSedekahWakafFund = verifiedTx
    .filter((t) => t.fundBucket === 'Dana Infak/Sedekah/Wakaf')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalCashBalance = verifiedTx
    .filter((t) => t.ledgerChannel === 'Kas Tunai')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalBankMandiriBalance = verifiedTx
    .filter((t) => t.ledgerChannel === 'Saldo Bank Mandiri')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalVerifiedAmount = verifiedTx.reduce((sum, t) => sum + t.amount, 0);
  const monthlyVerifiedAmount = verifiedTx
    .filter((t) => t.createdAt.startsWith(currentMonthKey))
    .reduce((sum, t) => sum + t.amount, 0);

  const activeCommitment = store.commitments.find((c) => c.isActive) || store.commitments[0] || null;
  const hasDonatedDonaturTetapThisMonth = verifiedTx.some(
    (t) => t.category === 'Donatur Tetap' && t.createdAt.startsWith(currentMonthKey)
  );

  return {
    ok: true,
    programs,
    transactions: store.transactions,
    commitment: activeCommitment,
    hasDonatedDonaturTetapThisMonth,
    settings: store.settings,
    summary: {
      totalZakatFund,
      totalInfakSedekahWakafFund,
      totalCashBalance,
      totalBankMandiriBalance,
      totalVerifiedAmount,
      pendingCount: pendingTx.length,
      verifiedCount: verifiedTx.length,
      monthlyVerifiedAmount,
    },
    supabaseSynced: false,
    supabaseNotice: 'Mode Demo Lokal aktif — transaksi ZISWAF tersimpan di browser Anda.',
  };
}

export async function fetchZiswafOverview(_options?: { force?: boolean }): Promise<
  ({ ok: true } & ZiswafOverviewPayload) | { ok: false; error: string }
> {
  return buildOverview();
}

export async function createZiswafProgram(input: {
  title: string;
  category: ZiswafCategory;
  description: string;
  targetAmount: number | null;
  isActive?: boolean;
}): Promise<{ ok: boolean; program?: ZiswafProgram; error?: string }> {
  const store = loadDemoZiswafStore();
  const nowIso = new Date().toISOString();
  const program: ZiswafProgram = {
    id: `ziswaf-prog-${Date.now()}`,
    title: input.title.trim(),
    category: input.category,
    description: input.description.trim(),
    targetAmount: input.targetAmount,
    collectedAmount: 0,
    isActive: input.isActive !== false,
    isArchived: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  saveDemoZiswafStore({ ...store, programs: [program, ...store.programs] });
  return { ok: true, program };
}

export async function updateZiswafProgram(
  id: string,
  input: Partial<{
    title: string;
    category: ZiswafCategory;
    description: string;
    targetAmount: number | null;
    isActive: boolean;
    isArchived: boolean;
  }>
): Promise<{ ok: boolean; program?: ZiswafProgram; error?: string }> {
  const store = loadDemoZiswafStore();
  let updated: ZiswafProgram | undefined;
  const programs = store.programs.map((p) => {
    if (p.id !== id) return p;
    updated = { ...p, ...input, updatedAt: new Date().toISOString() };
    return updated;
  });
  if (!updated) return { ok: false, error: 'Program ZISWAF tidak ditemukan.' };
  saveDemoZiswafStore({ ...store, programs });
  return { ok: true, program: updated };
}

export async function deleteZiswafProgram(
  id: string
): Promise<{ ok: boolean; deletedId?: string; hasTransactions?: boolean; error?: string }> {
  const store = loadDemoZiswafStore();
  const hasTx = store.transactions.some((t) => t.programId === id);
  if (hasTx) {
    return {
      ok: false,
      hasTransactions: true,
      error: 'Program ini sudah memiliki transaksi; silakan arsipkan atau nonaktifkan saja.',
    };
  }
  saveDemoZiswafStore({
    ...store,
    programs: store.programs.filter((p) => p.id !== id),
  });
  return { ok: true, deletedId: id };
}

export async function submitZiswafTransaction(input: {
  programId: string;
  amount: number;
  paymentMethod: ZiswafPaymentMethod;
  donorName: string;
  studentName: string;
  isAnonymous: boolean;
  notes?: string;
  transferTimeNote?: string;
  proofImageUrl?: string;
  zakatType?: ZakatCalculationType;
}): Promise<{ ok: boolean; transaction?: ZiswafTransaction; error?: string }> {
  const store = loadDemoZiswafStore();
  const prog = store.programs.find((p) => p.id === input.programId) || store.programs[0];
  const nowIso = new Date().toISOString();
  const seq = store.transactions.length + 1;
  const tx: ZiswafTransaction = {
    id: `ztx-demo-${Date.now()}`,
    receiptNo: `ZIS-CN/${new Date().getFullYear()}/${String(seq).padStart(3, '0')}`,
    programId: prog?.id || input.programId,
    programTitle: prog?.title || 'Program ZISWAF Cendekia Nusantara',
    category: prog?.category || 'Infak & Sedekah Rutin',
    fundBucket: deriveFundBucket(prog?.category || 'Infak & Sedekah Rutin'),
    ledgerChannel: deriveLedgerChannel(input.paymentMethod),
    zakatType: input.zakatType,
    amount: Math.max(0, Math.round(Number(input.amount) || 0)),
    paymentMethod: input.paymentMethod,
    status: 'Menunggu Verifikasi',
    donorAccountId: 'acc-cn-wali',
    donorName: input.donorName.trim() || 'Dermawan',
    studentName: input.studentName.trim() || 'Santri Demo',
    isAnonymous: Boolean(input.isAnonymous),
    displayDonorName: input.isAnonymous ? 'Hamba Allah' : input.donorName.trim() || 'Dermawan',
    notes: input.notes?.trim() || undefined,
    transferTimeNote: input.transferTimeNote?.trim() || undefined,
    proofImageUrl: input.proofImageUrl,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  saveDemoZiswafStore({ ...store, transactions: [tx, ...store.transactions] });
  return { ok: true, transaction: tx };
}

export async function verifyZiswafTransaction(
  id: string,
  action: 'approve' | 'reject',
  rejectionReason?: string
): Promise<{
  ok: boolean;
  transaction?: ZiswafTransaction;
  program?: ZiswafProgram | null;
  error?: string;
}> {
  const store = loadDemoZiswafStore();
  const nowIso = new Date().toISOString();
  let updatedTx: ZiswafTransaction | undefined;
  const transactions = store.transactions.map((t) => {
    if (t.id !== id) return t;
    updatedTx = {
      ...t,
      status: action === 'approve' ? 'Lunas' : 'Ditolak',
      verifiedBy: 'Bendahara Demo',
      verifiedAt: nowIso,
      rejectionReason: action === 'reject' ? rejectionReason || 'Bukti belum sesuai' : undefined,
      updatedAt: nowIso,
    };
    return updatedTx;
  });
  if (!updatedTx) return { ok: false, error: 'Transaksi ZISWAF tidak ditemukan.' };
  saveDemoZiswafStore({ ...store, transactions });
  const program = store.programs.find((p) => p.id === updatedTx?.programId) || null;
  return { ok: true, transaction: updatedTx, program };
}

export async function saveZiswafCommitment(input: {
  programId: string;
  monthlyAmount: number;
  isActive: boolean;
  donorName: string;
  studentName: string;
}): Promise<{ ok: boolean; commitment?: ZiswafCommitment; error?: string }> {
  const store = loadDemoZiswafStore();
  const nowIso = new Date().toISOString();
  const commitment: ZiswafCommitment = {
    id: `zcom-demo-${Date.now()}`,
    accountId: 'acc-cn-wali',
    donorName: input.donorName,
    studentName: input.studentName,
    programId: input.programId,
    monthlyAmount: Math.max(0, Math.round(Number(input.monthlyAmount) || 0)),
    isActive: input.isActive,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  const rest = store.commitments.filter((c) => c.programId !== input.programId);
  saveDemoZiswafStore({ ...store, commitments: [commitment, ...rest] });
  return { ok: true, commitment };
}

export async function updateZiswafSettings(
  input: Partial<{
    goldPricePerGram: number;
    goldPriceAutoUpdate: boolean;
    goldPriceSource: 'auto' | 'manual';
    goldPriceSourceLabel: string;
    goldPriceUpdatedAt: string;
    zakatFitrahPerPerson: number;
    bankAccountNumber: string;
    bankAccountHolder: string;
    qrisMerchantName: string;
    qrisNmid: string;
    qrisImageUrl: string | null;
  }>
): Promise<{ ok: boolean; settings?: ZiswafSettings; error?: string }> {
  const store = loadDemoZiswafStore();
  const nextSettings: ZiswafSettings = {
    ...store.settings,
    ...input,
    qrisImageUrl: input.qrisImageUrl ?? store.settings.qrisImageUrl,
    updatedAt: new Date().toISOString(),
  };
  saveDemoZiswafStore({ ...store, settings: nextSettings });
  return { ok: true, settings: nextSettings };
}
