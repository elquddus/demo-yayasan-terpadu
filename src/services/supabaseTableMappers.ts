import type {
  BillCategory,
  BillItem,
  BillStatus,
  CashbookCategory,
  CashbookEntry,
  ClassGroup,
  DigitalReceipt,
  DomainKey,
  MengajiLevel,
  PaymentMethod,
  PublicAccountDirectoryItem,
  SavingsTransaction,
  SavingsType,
  SchoolUnit,
  Student,
  Teacher,
  UnitFilterMode,
  UserAccount,
  UserRole,
} from '../types/school.ts';

export const SUPABASE_TABLE_NAMES = {
  students: 'murid_santri',
  teachers: 'guru_pegawai',
  savingsTx: 'tabungan_transaksi',
  bills: 'tagihan_spp',
  receipts: 'kuitansi_pembayaran',
  cashbook: 'kas_keuangan',
  accounts: 'akun_wali_murid',
  officialLetters: 'agenda_surat_resmi',
  ppdb: 'ppdb_registrations',
  academicCalendar: 'kalender_akademik',
  announcements: 'pengumuman',
  attendance: 'absensi_harian',
  teacherAttendance: 'absensi_guru',
  managementPhotos: 'foto_profil_pengurus',
} as const;

export type DedicatedCoreDomainKey =
  | 'students'
  | 'teachers'
  | 'savingsTx'
  | 'bills'
  | 'receipts'
  | 'cashbook';

export const DEDICATED_CORE_DOMAIN_TABLE: Record<DedicatedCoreDomainKey, string> = {
  students: SUPABASE_TABLE_NAMES.students,
  teachers: SUPABASE_TABLE_NAMES.teachers,
  savingsTx: SUPABASE_TABLE_NAMES.savingsTx,
  bills: SUPABASE_TABLE_NAMES.bills,
  receipts: SUPABASE_TABLE_NAMES.receipts,
  cashbook: SUPABASE_TABLE_NAMES.cashbook,
};

export const DEDICATED_CORE_DOMAIN_PK: Record<DedicatedCoreDomainKey, string> = {
  students: 'id',
  teachers: 'id',
  savingsTx: 'id',
  bills: 'id',
  receipts: 'receipt_no',
  cashbook: 'id',
};

export function isDedicatedCoreDomainKey(key: DomainKey): key is DedicatedCoreDomainKey {
  return (
    key === 'students' ||
    key === 'teachers' ||
    key === 'savingsTx' ||
    key === 'bills' ||
    key === 'receipts' ||
    key === 'cashbook'
  );
}

function normUnit(raw: unknown): SchoolUnit {
  return String(raw || '').trim().toUpperCase() === 'TPA' ? 'TPA' : 'RA';
}

function normUnitFilter(raw: unknown): UnitFilterMode | undefined {
  const s = String(raw || '').trim().toUpperCase();
  if (s === 'ALL' || s === 'RA' || s === 'TPA') return s;
  return undefined;
}

function safeStr(raw: unknown, fallback = ''): string {
  if (raw === null || raw === undefined) return fallback;
  return String(raw);
}

function safeOptStr(raw: unknown): string | undefined {
  if (raw === null || raw === undefined) return undefined;
  const s = String(raw).trim();
  return s.length > 0 ? s : undefined;
}

function safeNum(raw: unknown, fallback = 0): number {
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

function safeDateOnly(raw: unknown, fallbackDate: string): string {
  const s = String(raw || '').trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const parsed = Date.parse(s);
  if (Number.isFinite(parsed)) return new Date(parsed).toISOString().slice(0, 10);
  return fallbackDate;
}

function safeIsoTs(raw: unknown, fallbackIso: string): string {
  const s = String(raw || '').trim();
  if (!s) return fallbackIso;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return `${s}T00:00:00.000Z`;
  const parsed = Date.parse(s);
  if (Number.isFinite(parsed)) return new Date(parsed).toISOString();
  return fallbackIso;
}

// =====================================================================
// 1. MURID RA & SANTRI TPA (public.murid_santri)
// =====================================================================
export function mapStudentToSupabaseRow(s: Student, nowIso: string): Record<string, unknown> {
  return {
    id: safeStr(s.id).trim(),
    unit: normUnit(s.unit),
    nis: safeStr(s.nis).trim(),
    nisn: safeStr(s.nisn).trim(),
    name: safeStr(s.name).trim(),
    nickname: safeStr(s.nickname).trim(),
    gender: s.gender === 'P' ? 'P' : 'L',
    class_group: safeStr(s.classGroup, 'RA A1').trim(),
    mengaji_level: s.mengajiLevel || null,
    mengaji_detail: s.mengajiDetail ? safeStr(s.mengajiDetail).trim() : null,
    birth_place_date: safeStr(s.birthPlaceDate).trim(),
    parent_name: safeStr(s.parentName).trim(),
    parent_phone: safeStr(s.parentPhone).trim(),
    parent_pin: s.parentPin ? safeStr(s.parentPin).trim() : null,
    address: safeStr(s.address).trim(),
    is_parent_portal_child: Boolean(s.isParentPortalChild),
    mandatory_savings_balance: Math.round(safeNum(s.mandatorySavingsBalance, 0)),
    daily_savings_balance: Math.round(safeNum(s.dailySavingsBalance, 0)),
    ekskul_enrolled: Array.isArray(s.ekskulEnrolled) ? s.ekskulEnrolled : [],
    status: s.status === 'Nonaktif' ? 'Nonaktif' : 'Aktif',
    academic_year: s.academicYear ? safeStr(s.academicYear).trim() : null,
    archived: Boolean(s.archived),
    archive_reason: s.archiveReason ? safeStr(s.archiveReason).trim() : null,
    archived_at: s.archivedAt ? safeIsoTs(s.archivedAt, nowIso) : null,
    photo_url: s.photoUrl || null,
    updated_at: nowIso,
  };
}

export function mapSupabaseRowToStudent(row: Record<string, unknown>): Student | null {
  const id = safeStr(row.id).trim();
  const name = safeStr(row.name).trim();
  if (!id || !name) return null;
  const mengajiLevelRaw = safeOptStr(row.mengaji_level ?? row.mengajiLevel);
  const mengajiLevel: MengajiLevel | undefined =
    mengajiLevelRaw === "Al Qur'an" || mengajiLevelRaw === 'Iqro' ? mengajiLevelRaw : undefined;
  const mengajiDetail = safeOptStr(row.mengaji_detail ?? row.mengajiDetail);
  const parentPin = safeOptStr(row.parent_pin ?? row.parentPin);
  const academicYear = safeOptStr(row.academic_year ?? row.academicYear);
  const archiveReason = safeOptStr(row.archive_reason ?? row.archiveReason);
  const archivedAt = safeOptStr(row.archived_at ?? row.archivedAt);
  const photoUrl = safeOptStr(row.photo_url ?? row.photoUrl);
  const rawEkskul = row.ekskul_enrolled ?? row.ekskulEnrolled;
  const ekskulEnrolled = Array.isArray(rawEkskul)
    ? rawEkskul.filter((x): x is string => typeof x === 'string')
    : [];

  return {
    id,
    unit: normUnit(row.unit),
    nis: safeStr(row.nis).trim(),
    nisn: safeStr(row.nisn).trim(),
    name,
    nickname: safeStr(row.nickname || name.split(' ')[0]).trim(),
    gender: safeStr(row.gender).toUpperCase() === 'P' ? 'P' : 'L',
    classGroup: safeStr(row.class_group ?? row.classGroup, 'RA A1').trim() as ClassGroup,
    ...(mengajiLevel ? { mengajiLevel } : {}),
    ...(mengajiDetail ? { mengajiDetail } : {}),
    birthPlaceDate: safeStr(row.birth_place_date ?? row.birthPlaceDate).trim(),
    parentName: safeStr(row.parent_name ?? row.parentName).trim(),
    parentPhone: safeStr(row.parent_phone ?? row.parentPhone).trim(),
    ...(parentPin ? { parentPin } : {}),
    address: safeStr(row.address).trim(),
    ...(row.is_parent_portal_child || row.isParentPortalChild
      ? { isParentPortalChild: true }
      : {}),
    mandatorySavingsBalance: Math.round(
      safeNum(row.mandatory_savings_balance ?? row.mandatorySavingsBalance, 0)
    ),
    dailySavingsBalance: Math.round(
      safeNum(row.daily_savings_balance ?? row.dailySavingsBalance, 0)
    ),
    ekskulEnrolled,
    status: safeStr(row.status) === 'Nonaktif' ? 'Nonaktif' : 'Aktif',
    ...(academicYear ? { academicYear } : {}),
    ...(row.archived ? { archived: true } : { archived: false }),
    ...(archiveReason ? { archiveReason } : {}),
    ...(archivedAt ? { archivedAt } : {}),
    ...(photoUrl ? { photoUrl } : {}),
  };
}

// =====================================================================
// 2. GURU, STAF, & PENGURUS YAYASAN (public.guru_pegawai)
// =====================================================================
export function mapTeacherToSupabaseRow(t: Teacher, nowIso: string): Record<string, unknown> {
  return {
    id: safeStr(t.id).trim(),
    unit: normUnit(t.unit),
    nip: safeStr(t.nip).trim(),
    name: safeStr(t.name).trim(),
    role: safeStr(t.role, 'Guru').trim(),
    class_group: safeStr(t.classGroup, 'RA A1').trim(),
    class_groups: Array.isArray(t.classGroups) ? t.classGroups : [],
    phone: safeStr(t.phone).trim(),
    email: t.email ? safeStr(t.email).trim() : null,
    pin: t.pin ? safeStr(t.pin).trim() : null,
    education: safeStr(t.education).trim(),
    status: t.status === 'Nonaktif' ? 'Nonaktif' : 'Aktif',
    photo_url: t.photoUrl || null,
    updated_at: nowIso,
  };
}

export function mapSupabaseRowToTeacher(row: Record<string, unknown>): Teacher | null {
  const id = safeStr(row.id).trim();
  const name = safeStr(row.name).trim();
  if (!id || !name) return null;
  const rawClassGroups = row.class_groups ?? row.classGroups;
  const classGroups = Array.isArray(rawClassGroups)
    ? (rawClassGroups.filter((x): x is string => typeof x === 'string') as Teacher['classGroups'])
    : undefined;
  const email = safeOptStr(row.email);
  const pin = safeOptStr(row.pin);
  const photoUrl = safeOptStr(row.photo_url ?? row.photoUrl);

  return {
    id,
    unit: normUnit(row.unit),
    nip: safeStr(row.nip).trim(),
    name,
    role: safeStr(row.role, 'Guru').trim(),
    classGroup: safeStr(row.class_group ?? row.classGroup, 'RA A1').trim() as Teacher['classGroup'],
    ...(classGroups && classGroups.length > 0 ? { classGroups } : {}),
    phone: safeStr(row.phone).trim(),
    ...(email ? { email } : {}),
    ...(pin ? { pin } : {}),
    education: safeStr(row.education).trim(),
    status: safeStr(row.status) === 'Nonaktif' ? 'Nonaktif' : 'Aktif',
    ...(photoUrl ? { photoUrl } : {}),
  };
}

// =====================================================================
// 3. TABUNGAN SISWA / SANTRI (public.tabungan_transaksi)
// =====================================================================
export function mapSavingsTxToSupabaseRow(
  tx: SavingsTransaction,
  nowIso: string
): Record<string, unknown> {
  const todayDate = nowIso.slice(0, 10);
  return {
    id: safeStr(tx.id).trim(),
    unit: normUnit(tx.unit),
    student_id: safeStr(tx.studentId).trim(),
    date: safeDateOnly(tx.date, todayDate),
    time: safeStr(tx.time, '08:00').trim(),
    savings_type: tx.savingsType === 'Tabungan Harian' ? 'Tabungan Harian' : 'Tabungan Wajib',
    direction: tx.direction === 'Keluar' ? 'Keluar' : 'Masuk',
    amount: Math.round(safeNum(tx.amount, 0)),
    balance_after: Math.round(safeNum(tx.balanceAfter, 0)),
    note: safeStr(tx.note),
    recorded_by: safeStr(tx.recordedBy, 'Admin').trim(),
    validation_status: safeStr(tx.validationStatus, 'Tervalidasi').trim(),
    updated_at: nowIso,
  };
}

export function mapSupabaseRowToSavingsTx(row: Record<string, unknown>): SavingsTransaction | null {
  const id = safeStr(row.id).trim();
  const studentId = safeStr(row.student_id ?? row.studentId).trim();
  if (!id || !studentId) return null;
  const fallbackDate = new Date().toISOString().slice(0, 10);
  const rawType = safeStr(row.savings_type ?? row.savingsType);
  const savingsType: SavingsType =
    rawType === 'Tabungan Harian' ? 'Tabungan Harian' : 'Tabungan Wajib';
  const rawVal = safeStr(row.validation_status ?? row.validationStatus, 'Tervalidasi');
  const validStatuses: SavingsTransaction['validationStatus'][] = [
    'Tervalidasi',
    'Menunggu Konfirmasi Wali Kelas',
    'Menunggu Validasi',
    'Ditolak',
  ];
  const validationStatus = validStatuses.includes(rawVal as SavingsTransaction['validationStatus'])
    ? (rawVal as SavingsTransaction['validationStatus'])
    : 'Tervalidasi';

  return {
    id,
    unit: normUnit(row.unit),
    studentId,
    date: safeDateOnly(row.date, fallbackDate),
    time: safeStr(row.time, '08:00').trim(),
    savingsType,
    direction: safeStr(row.direction) === 'Keluar' ? 'Keluar' : 'Masuk',
    amount: Math.round(safeNum(row.amount, 0)),
    balanceAfter: Math.round(safeNum(row.balance_after ?? row.balanceAfter, 0)),
    note: safeStr(row.note),
    recordedBy: safeStr(row.recorded_by ?? row.recordedBy, 'Admin').trim(),
    validationStatus,
  };
}

// =====================================================================
// 4. PEMBAYARAN SPP, INFAQ, & ADMINISTRASI (public.tagihan_spp & public.kuitansi_pembayaran)
// =====================================================================
export function mapBillToSupabaseRow(b: BillItem, nowIso: string): Record<string, unknown> {
  return {
    id: safeStr(b.id).trim(),
    unit: normUnit(b.unit),
    student_id: safeStr(b.studentId).trim(),
    month: safeStr(b.month).trim(),
    category: safeStr(b.category, 'SPP').trim(),
    title: safeStr(b.title).trim(),
    description: safeStr(b.description),
    amount: Math.round(safeNum(b.amount, 0)),
    due_date: safeStr(b.dueDate).trim(),
    status: safeStr(b.status, 'Belum Lunas').trim(),
    paid_at: b.paidAt ? safeStr(b.paidAt).trim() : null,
    payment_method: b.paymentMethod ? safeStr(b.paymentMethod).trim() : null,
    receipt_no: b.receiptNo ? safeStr(b.receiptNo).trim() : null,
    submitted_at: b.submittedAt ? safeStr(b.submittedAt).trim() : null,
    transfer_proof_image: b.transferProofImage || null,
    transfer_proof_file_name: b.transferProofFileName ? safeStr(b.transferProofFileName).trim() : null,
    transfer_sender_name: b.transferSenderName ? safeStr(b.transferSenderName).trim() : null,
    payment_batch_id: b.paymentBatchId ? safeStr(b.paymentBatchId).trim() : null,
    rejection_reason: b.rejectionReason ? safeStr(b.rejectionReason).trim() : null,
    updated_at: nowIso,
  };
}

export function mapSupabaseRowToBill(row: Record<string, unknown>): BillItem | null {
  const id = safeStr(row.id).trim();
  const studentId = safeStr(row.student_id ?? row.studentId).trim();
  if (!id || !studentId) return null;
  const paidAt = safeOptStr(row.paid_at ?? row.paidAt);
  const paymentMethod = safeOptStr(row.payment_method ?? row.paymentMethod) as PaymentMethod | undefined;
  const receiptNo = safeOptStr(row.receipt_no ?? row.receiptNo);
  const submittedAt = safeOptStr(row.submitted_at ?? row.submittedAt);
  const transferProofImage = safeOptStr(row.transfer_proof_image ?? row.transferProofImage);
  const transferProofFileName = safeOptStr(row.transfer_proof_file_name ?? row.transferProofFileName);
  const transferSenderName = safeOptStr(row.transfer_sender_name ?? row.transferSenderName);
  const paymentBatchId = safeOptStr(row.payment_batch_id ?? row.paymentBatchId);
  const rejectionReason = safeOptStr(row.rejection_reason ?? row.rejectionReason);

  return {
    id,
    unit: normUnit(row.unit),
    studentId,
    month: safeStr(row.month).trim(),
    category: safeStr(row.category, 'SPP').trim() as BillCategory,
    title: safeStr(row.title).trim(),
    description: safeStr(row.description),
    amount: Math.round(safeNum(row.amount, 0)),
    dueDate: safeStr(row.due_date ?? row.dueDate).trim(),
    status: safeStr(row.status, 'Belum Lunas').trim() as BillStatus,
    ...(paidAt ? { paidAt } : {}),
    ...(paymentMethod ? { paymentMethod } : {}),
    ...(receiptNo ? { receiptNo } : {}),
    ...(submittedAt ? { submittedAt } : {}),
    ...(transferProofImage ? { transferProofImage } : {}),
    ...(transferProofFileName ? { transferProofFileName } : {}),
    ...(transferSenderName ? { transferSenderName } : {}),
    ...(paymentBatchId ? { paymentBatchId } : {}),
    ...(rejectionReason ? { rejectionReason } : {}),
  };
}

export function mapReceiptToSupabaseRow(
  r: DigitalReceipt,
  nowIso: string
): Record<string, unknown> {
  return {
    receipt_no: safeStr(r.receiptNo).trim(),
    unit: normUnit(r.unit),
    student_id: safeStr(r.studentId).trim(),
    student_name: safeStr(r.studentName).trim(),
    class_group: safeStr(r.classGroup).trim(),
    parent_name: safeStr(r.parentName).trim(),
    paid_at: safeStr(r.paidAt).trim(),
    payment_method: safeStr(r.paymentMethod, 'Transfer Bank Mandiri').trim(),
    items: Array.isArray(r.items) ? r.items : [],
    total_amount: Math.round(safeNum(r.totalAmount, 0)),
    verification_status: safeStr(r.verificationStatus, 'Lunas Terverifikasi').trim(),
    verified_by: r.verifiedBy ? safeStr(r.verifiedBy).trim() : null,
    transfer_proof_url: r.transferProofUrl ? safeStr(r.transferProofUrl).trim() : null,
    transfer_proof_file_name: r.transferProofFileName
      ? safeStr(r.transferProofFileName).trim()
      : null,
    transfer_sender_name: r.transferSenderName ? safeStr(r.transferSenderName).trim() : null,
    updated_at: nowIso,
  };
}

export function mapSupabaseRowToReceipt(row: Record<string, unknown>): DigitalReceipt | null {
  const receiptNo = safeStr(row.receipt_no ?? row.receiptNo).trim();
  const studentId = safeStr(row.student_id ?? row.studentId).trim();
  if (!receiptNo || !studentId) return null;
  const rawItems = Array.isArray(row.items) ? row.items : [];
  const items = rawItems
    .filter((it): it is Record<string, unknown> => Boolean(it && typeof it === 'object'))
    .map((it) => ({
      billId: safeStr(it.billId).trim(),
      category: safeStr(it.category, 'SPP').trim() as BillCategory | SavingsType,
      title: safeStr(it.title).trim(),
      amount: Math.round(safeNum(it.amount, 0)),
    }));
  const rawMethod = safeStr(row.payment_method ?? row.paymentMethod);
  const paymentMethod: PaymentMethod =
    rawMethod === 'Bayar Cash / Tunai di Kantor'
      ? 'Bayar Cash / Tunai di Kantor'
      : 'Transfer Bank Mandiri';
  const verificationStatus = safeOptStr(row.verification_status ?? row.verificationStatus);
  const verifiedBy = safeOptStr(row.verified_by ?? row.verifiedBy);
  const transferProofUrl = safeOptStr(
    row.transfer_proof_url ?? row.transferProofUrl ?? row.transfer_proof_image
  );
  const transferProofFileName = safeOptStr(
    row.transfer_proof_file_name ?? row.transferProofFileName
  );
  const transferSenderName = safeOptStr(row.transfer_sender_name ?? row.transferSenderName);

  return {
    receiptNo,
    unit: normUnit(row.unit),
    studentId,
    studentName: safeStr(row.student_name ?? row.studentName).trim(),
    classGroup: safeStr(row.class_group ?? row.classGroup).trim() as ClassGroup,
    parentName: safeStr(row.parent_name ?? row.parentName).trim(),
    paidAt: safeStr(row.paid_at ?? row.paidAt).trim(),
    paymentMethod,
    items,
    totalAmount: Math.round(safeNum(row.total_amount ?? row.totalAmount, 0)),
    ...(verificationStatus ? { verificationStatus } : {}),
    ...(verifiedBy ? { verifiedBy } : {}),
    ...(transferProofUrl ? { transferProofUrl } : {}),
    ...(transferProofFileName ? { transferProofFileName } : {}),
    ...(transferSenderName ? { transferSenderName } : {}),
  };
}

// =====================================================================
// 4B. FOTO PROFIL PENGURUS YAYASAN & LOGO SEKOLAH (public.foto_profil_pengurus)
// =====================================================================
const MANAGEMENT_ROLE_LABELS: Record<string, string> = {
  pembina: 'Pembina Yayasan',
  bendahara: 'Bendahara Yayasan',
  bendahara_ra: 'Bendahara RA',
  bendahara_tpa: 'Bendahara TPA',
  admin: 'Admin / Kepala RA',
  kepala_tpa: 'Kepala TPA',
  schoolLogo: 'Logo Sekolah / Yayasan',
};

export function mapManagementPhotosToSupabaseRows(
  photos: Record<string, string | undefined> | null | undefined,
  actorLabel: string,
  nowIso: string
): Record<string, unknown>[] {
  if (!photos || typeof photos !== 'object') return [];
  const rows: Record<string, unknown>[] = [];
  for (const [slotKey, url] of Object.entries(photos)) {
    const cleanSlot = safeStr(slotKey).trim();
    const cleanUrl = safeStr(url).trim();
    if (!cleanSlot || !cleanUrl) continue;
    rows.push({
      slot_key: cleanSlot,
      role_label: MANAGEMENT_ROLE_LABELS[cleanSlot] || cleanSlot,
      photo_url: cleanUrl,
      updated_by: safeStr(actorLabel, 'admin').slice(0, 120),
      updated_at: nowIso,
    });
  }
  return rows;
}

export function mapSupabaseRowsToManagementPhotos(
  rows: Record<string, unknown>[]
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    const slot = safeStr(row.slot_key ?? row.slotKey).trim();
    const url = safeStr(row.photo_url ?? row.photoUrl).trim();
    if (slot && url) {
      result[slot] = url;
    }
  }
  return result;
}

// =====================================================================
// 5. KEUANGAN & KAS YAYASAN / UNIT RA / TPA (public.kas_keuangan)
// =====================================================================
export function mapCashbookToSupabaseRow(
  c: CashbookEntry,
  nowIso: string
): Record<string, unknown> {
  const todayDate = nowIso.slice(0, 10);
  return {
    id: safeStr(c.id).trim(),
    unit: normUnit(c.unit),
    date: safeDateOnly(c.date, todayDate),
    time: safeStr(c.time, '08:00').trim(),
    category: safeStr(c.category, 'Operasional').trim(),
    type: c.type === 'Keluar' ? 'Keluar' : 'Masuk',
    description: safeStr(c.description),
    amount: Math.round(safeNum(c.amount, 0)),
    reference_no: safeStr(c.referenceNo).trim(),
    recorded_by: safeStr(c.recordedBy, 'Bendahara').trim(),
    verified: Boolean(c.verified),
    updated_at: nowIso,
  };
}

export function mapSupabaseRowToCashbook(row: Record<string, unknown>): CashbookEntry | null {
  const id = safeStr(row.id).trim();
  if (!id) return null;
  const fallbackDate = new Date().toISOString().slice(0, 10);
  return {
    id,
    unit: normUnit(row.unit),
    date: safeDateOnly(row.date, fallbackDate),
    time: safeStr(row.time, '08:00').trim(),
    category: safeStr(row.category, 'Operasional').trim() as CashbookCategory,
    type: safeStr(row.type) === 'Keluar' ? 'Keluar' : 'Masuk',
    description: safeStr(row.description),
    amount: Math.round(safeNum(row.amount, 0)),
    referenceNo: safeStr(row.reference_no ?? row.referenceNo).trim(),
    recordedBy: safeStr(row.recorded_by ?? row.recordedBy, 'Bendahara').trim(),
    verified: Boolean(row.verified),
  };
}

// =====================================================================
// 6. AKUN WALI MURID & PENGGUNA (public.akun_wali_murid)
// =====================================================================
const VALID_ROLES = new Set<UserRole>([
  'pembina',
  'bendahara',
  'bendahara_ra',
  'bendahara_tpa',
  'admin',
  'kepala_tpa',
  'guru',
  'staf',
  'wali',
]);

export function mapUserAccountToSupabaseRow(
  acc: UserAccount | PublicAccountDirectoryItem,
  nowIso: string,
  includeCredentials = false
): Record<string, unknown> {
  const row: Record<string, unknown> = {
    id: safeStr(acc.id).trim(),
    username: safeStr(acc.username).trim(),
    email: safeStr(acc.email).trim(),
    full_name: safeStr(acc.fullName).trim(),
    phone: /^0\d{8,}$/.test(safeStr(acc.username).replace(/\D/g, ''))
      ? safeStr(acc.username).replace(/\D/g, '')
      : '',
    role: VALID_ROLES.has(acc.role) ? acc.role : 'wali',
    unit: acc.unit || null,
    class_group: acc.classGroup || null,
    teacher_id: acc.teacherId || null,
    student_ids: Array.isArray(acc.studentIds) ? acc.studentIds : [],
    active: acc.active !== false,
    created_at: safeIsoTs(acc.createdAt, nowIso),
    last_login_at: acc.lastLoginAt ? safeIsoTs(acc.lastLoginAt, nowIso) : null,
    updated_at: nowIso,
  };
  if (includeCredentials && 'passwordHash' in acc && 'passwordSalt' in acc) {
    row.password_salt = safeStr(acc.passwordSalt);
    row.password_hash = safeStr(acc.passwordHash);
  }
  return row;
}

export function mapSupabaseRowToPublicAccount(
  row: Record<string, unknown>
): PublicAccountDirectoryItem | null {
  const id = safeStr(row.id).trim();
  const username = safeStr(row.username).trim();
  const rawRole = safeStr(row.role).trim() as UserRole;
  if (!id || !username || !VALID_ROLES.has(rawRole)) return null;
  const unit = normUnitFilter(row.unit);
  const classGroup = safeOptStr(row.class_group ?? row.classGroup) as ClassGroup | undefined;
  const teacherId = safeOptStr(row.teacher_id ?? row.teacherId);
  const rawStudentIds = row.student_ids ?? row.studentIds;
  const studentIds = Array.isArray(rawStudentIds)
    ? rawStudentIds.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
    : undefined;
  const lastLoginAt = safeOptStr(row.last_login_at ?? row.lastLoginAt);

  return {
    id,
    username,
    email: safeStr(row.email).trim(),
    fullName: safeStr(row.full_name ?? row.fullName, username).trim(),
    role: rawRole,
    ...(unit ? { unit } : {}),
    ...(classGroup ? { classGroup } : {}),
    ...(teacherId ? { teacherId } : {}),
    ...(studentIds && studentIds.length > 0 ? { studentIds } : {}),
    active: row.active !== false,
    createdAt: safeIsoTs(row.created_at ?? row.createdAt, new Date().toISOString()),
    ...(lastLoginAt ? { lastLoginAt } : {}),
  };
}

export function mapSupabaseRowToFullAccount(
  row: Record<string, unknown>
): UserAccount | null {
  const pub = mapSupabaseRowToPublicAccount(row);
  if (!pub) return null;
  return {
    ...pub,
    passwordSalt: safeStr(row.password_salt ?? row.passwordSalt),
    passwordHash: safeStr(row.password_hash ?? row.passwordHash),
  };
}

// =====================================================================
// GENERIC DISPATCHER FOR DEDICATED CORE DOMAINS
// =====================================================================
export function mapCoreDomainItemToRow(
  domainKey: DedicatedCoreDomainKey,
  item: unknown,
  nowIso: string
): Record<string, unknown> | null {
  if (!item || typeof item !== 'object') return null;
  switch (domainKey) {
    case 'students': {
      const s = item as Student;
      if (!s.id || !s.name) return null;
      return mapStudentToSupabaseRow(s, nowIso);
    }
    case 'teachers': {
      const t = item as Teacher;
      if (!t.id || !t.name) return null;
      return mapTeacherToSupabaseRow(t, nowIso);
    }
    case 'savingsTx': {
      const tx = item as SavingsTransaction;
      if (!tx.id || !tx.studentId) return null;
      return mapSavingsTxToSupabaseRow(tx, nowIso);
    }
    case 'bills': {
      const b = item as BillItem;
      if (!b.id || !b.studentId) return null;
      return mapBillToSupabaseRow(b, nowIso);
    }
    case 'receipts': {
      const r = item as DigitalReceipt;
      if (!r.receiptNo || !r.studentId) return null;
      return mapReceiptToSupabaseRow(r, nowIso);
    }
    case 'cashbook': {
      const c = item as CashbookEntry;
      if (!c.id) return null;
      return mapCashbookToSupabaseRow(c, nowIso);
    }
  }
}

export function mapRowToCoreDomainItem(
  domainKey: DedicatedCoreDomainKey,
  row: Record<string, unknown>
): unknown | null {
  switch (domainKey) {
    case 'students':
      return mapSupabaseRowToStudent(row);
    case 'teachers':
      return mapSupabaseRowToTeacher(row);
    case 'savingsTx':
      return mapSupabaseRowToSavingsTx(row);
    case 'bills':
      return mapSupabaseRowToBill(row);
    case 'receipts':
      return mapSupabaseRowToReceipt(row);
    case 'cashbook':
      return mapSupabaseRowToCashbook(row);
  }
}
