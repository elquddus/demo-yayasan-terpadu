import type { UserRole } from './school.ts';

export type ZiswafCategory =
  | 'Zakat'
  | 'Infak & Sedekah Rutin'
  | 'Donatur Tetap'
  | 'Wakaf & Pembangunan';

export const ZISWAF_CATEGORIES: ZiswafCategory[] = [
  'Zakat',
  'Infak & Sedekah Rutin',
  'Donatur Tetap',
  'Wakaf & Pembangunan',
];

export type ZiswafPaymentMethod = 'Tunai' | 'Transfer Bank Mandiri' | 'QRIS';

export const ZISWAF_PAYMENT_METHODS: ZiswafPaymentMethod[] = [
  'Tunai',
  'Transfer Bank Mandiri',
  'QRIS',
];

export type ZiswafTxStatus =
  | 'Menunggu Penerimaan Tunai'
  | 'Menunggu Verifikasi'
  | 'Lunas'
  | 'Ditolak';

export type ZiswafFundBucket = 'Dana Zakat' | 'Dana Infak/Sedekah/Wakaf';

export type ZiswafLedgerChannel = 'Kas Tunai' | 'Saldo Bank Mandiri';

export type ZakatCalculationType = 'Penghasilan' | 'Maal' | 'Fitrah';

export interface ZiswafProgram {
  id: string;
  title: string;
  category: ZiswafCategory;
  description: string;
  /** Null or 0 means ongoing routine program without target cap */
  targetAmount: number | null;
  collectedAmount: number;
  isActive: boolean;
  isArchived?: boolean;
  archivedAt?: string;
  createdAt: string;
  updatedAt?: string;
  /** Computed live from verified transactions */
  donorCount?: number;
  monthlyCollectedAmount?: number;
  monthlyDonorCount?: number;
}

export interface ZiswafTransaction {
  id: string;
  receiptNo?: string;
  programId: string;
  programTitle: string;
  category: ZiswafCategory;
  fundBucket: ZiswafFundBucket;
  ledgerChannel: ZiswafLedgerChannel;
  zakatType?: ZakatCalculationType;
  amount: number;
  paymentMethod: ZiswafPaymentMethod;
  status: ZiswafTxStatus;
  donorAccountId: string;
  donorName: string;
  studentName: string;
  isAnonymous: boolean;
  displayDonorName: string;
  notes?: string;
  transferTimeNote?: string;
  proofImageUrl?: string;
  verifiedBy?: string;
  verifiedAt?: string;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ZiswafCommitment {
  id: string;
  accountId: string;
  donorName: string;
  studentName: string;
  programId: string;
  monthlyAmount: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ZiswafGoldPriceSource = 'auto' | 'manual';

export interface ZiswafSettings {
  goldPricePerGram: number;
  nisabGrams: number;
  goldPriceAutoUpdate?: boolean;
  goldPriceSource?: ZiswafGoldPriceSource;
  goldPriceSourceLabel?: string;
  goldPriceUpdatedAt?: string;
  zakatFitrahPerPerson: number;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  qrisImageUrl?: string;
  qrisMerchantName: string;
  qrisNmid: string;
  updatedAt: string;
  updatedBy?: string;
}

export interface ZiswafAccountingSummary {
  totalZakatFund: number;
  totalInfakSedekahWakafFund: number;
  totalCashBalance: number;
  totalBankMandiriBalance: number;
  totalVerifiedAmount: number;
  pendingCount: number;
  verifiedCount: number;
  monthlyVerifiedAmount: number;
}

export interface ZiswafOverviewPayload {
  programs: ZiswafProgram[];
  transactions: ZiswafTransaction[];
  commitment: ZiswafCommitment | null;
  hasDonatedDonaturTetapThisMonth: boolean;
  settings: ZiswafSettings;
  summary: ZiswafAccountingSummary;
  supabaseSynced: boolean;
  supabaseNotice?: string;
}

export const ZISWAF_WALI_ROLES: UserRole[] = ['wali'];

export const ZISWAF_MANAGE_ROLES: UserRole[] = [
  'bendahara',
  'bendahara_ra',
  'bendahara_tpa',
  'pembina',
  'admin',
  'kepala_tpa',
];

export const ZISWAF_ALLOWED_ROLES: UserRole[] = [
  ...ZISWAF_WALI_ROLES,
  ...ZISWAF_MANAGE_ROLES,
];

export function deriveFundBucket(category: ZiswafCategory): ZiswafFundBucket {
  return category === 'Zakat' ? 'Dana Zakat' : 'Dana Infak/Sedekah/Wakaf';
}

export function deriveLedgerChannel(method: ZiswafPaymentMethod): ZiswafLedgerChannel {
  return method === 'Tunai' ? 'Kas Tunai' : 'Saldo Bank Mandiri';
}

export const DEFAULT_OFFICIAL_QRIS_IMAGE_PATH = '/logo-cendekia.jpg';
export const DEFAULT_OFFICIAL_QRIS_NMID = 'ID2026000001234';

export const DEFAULT_ZISWAF_SETTINGS: ZiswafSettings = {
  goldPricePerGram: 1_550_000,
  nisabGrams: 85,
  goldPriceAutoUpdate: false,
  goldPriceSource: 'manual',
  goldPriceSourceLabel: 'Simulasi Mode Demo',
  goldPriceUpdatedAt: '2026-11-01T07:00:00.000Z',
  zakatFitrahPerPerson: 45_000,
  bankName: 'Bank Syariah Nusantara',
  bankAccountNumber: '7700123456',
  bankAccountHolder: 'Yayasan Cendekia Nusantara',
  qrisImageUrl: DEFAULT_OFFICIAL_QRIS_IMAGE_PATH,
  qrisMerchantName: 'YAYASAN CENDEKIA NUSANTARA',
  qrisNmid: DEFAULT_OFFICIAL_QRIS_NMID,
  updatedAt: '2026-11-01T07:00:00.000Z',
};

export const DEFAULT_SEED_ZISWAF_PROGRAMS: ZiswafProgram[] = [
  {
    id: 'ziswaf-prog-donatur-tetap',
    title: 'Donatur Tetap Operasional & Beasiswa Pendidikan',
    category: 'Donatur Tetap',
    description:
      'Dukungan rutin bulanan untuk operasional pendidikan, kesejahteraan guru ngaji, serta beasiswa anak yatim dan dhuafa di RA & TPA Cendekia Nusantara.',
    targetAmount: null,
    collectedAmount: 1_500_000,
    isActive: true,
    createdAt: '2026-11-01T07:00:00.000Z',
  },
  {
    id: 'ziswaf-prog-sedekah-jumat',
    title: 'Sedekah Jumat Berkah RA & TPA Cendekia Nusantara',
    category: 'Infak & Sedekah Rutin',
    description:
      'Program berbagi keberkahan setiap pekan di hari Jumat untuk konsumsi santri, bingkisan guru, dan santunan warga sekitar lingkungan yayasan.',
    targetAmount: null,
    collectedAmount: 850_000,
    isActive: true,
    createdAt: '2026-11-01T07:01:00.000Z',
  },
  {
    id: 'ziswaf-prog-sedekah-subuh',
    title: 'Sedekah Subuh Cendekia Nusantara',
    category: 'Infak & Sedekah Rutin',
    description:
      'Awali hari dengan amal jariyah terbaik melalui Sedekah Subuh rutin untuk mendukung kebutuhan pembelajaran Al-Qur’an dan kegiatan keislaman ananda.',
    targetAmount: null,
    collectedAmount: 450_000,
    isActive: true,
    createdAt: '2026-11-01T07:02:00.000Z',
  },
  {
    id: 'ziswaf-prog-wakaf-sarana',
    title: 'Program Pengadaan Sarana & Fasilitas Belajar',
    category: 'Wakaf & Pembangunan',
    description:
      'Wakaf tunai dan pembangunan untuk pengadaan meja belajar, mushaf Al-Qur’an, alat peraga edukatif (APE), dan kenyamanan ruang kelas RA & TPA.',
    targetAmount: 25_000_000,
    collectedAmount: 8_250_000,
    isActive: true,
    createdAt: '2026-11-01T07:03:00.000Z',
  },
  {
    id: 'ziswaf-prog-wakaf-alquran',
    title: 'Wakaf Al-Qur’an & Iqro Santri Cendekia Nusantara',
    category: 'Wakaf & Pembangunan',
    description:
      'Wakaf mushaf Al-Qur’an, buku Iqro, dan perlengkapan mengaji untuk santri TPA, murid RA, serta penghafal Al-Qur’an di lingkungan Yayasan Cendekia Nusantara.',
    targetAmount: null,
    collectedAmount: 1_200_000,
    isActive: true,
    createdAt: '2026-11-01T07:03:30.000Z',
  },
  {
    id: 'ziswaf-prog-zakat-resmi',
    title: 'Penyaluran Zakat (Penghasilan, Maal & Fitrah)',
    category: 'Zakat',
    description:
      'Dana Zakat dibukukan terpisah secara amanah dan disalurkan khusus untuk 8 asnaf / mustahik yang berhak di lingkungan Yayasan Cendekia Nusantara.',
    targetAmount: null,
    collectedAmount: 2_500_000,
    isActive: true,
    createdAt: '2026-11-01T07:04:00.000Z',
  },
];

export const ZISWAF_SUPABASE_SQL = `-- Mode Demo Lokal (Data tersimpan di localStorage browser)`;
