/**
 * Offline / Local-Only Demo Stub for Firestore Sync.
 * Preserves pure utility helpers (`ALL_DOMAIN_KEYS`, `computeStableSignature`) while
 * ensuring ZERO external Firestore reads, writes, or listeners ever run.
 */
import type {
  AcademicCalendarEvent,
  Announcement,
  AttendanceRecord,
  BillItem,
  CashbookEntry,
  DailyJournal,
  DigitalReceipt,
  DomainKey,
  LeaveNotice,
  PersistedState,
  PublicAccountDirectoryItem,
  SavingsTransaction,
  SchoolNotification,
  Student,
  Teacher,
  UserAccount,
  UserRole,
} from '../types/school';

export const ALL_DOMAIN_KEYS: DomainKey[] = [
  'students',
  'teachers',
  'managementPhotos',
  'bills',
  'receipts',
  'savingsTx',
  'attendance',
  'leaveNotices',
  'journals',
  'cashbook',
  'announcements',
  'academicCalendar',
];

export function stripUndefinedDeep<T>(value: T): T {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

export function computeStableSignature(value: unknown): string {
  try {
    return JSON.stringify(value ?? null);
  } catch {
    return String(Date.now());
  }
}

export function sanitizeAccountDirectory(
  accounts: (UserAccount | PublicAccountDirectoryItem)[]
): PublicAccountDirectoryItem[] {
  return (accounts || []).map((a) => ({
    id: a.id,
    username: a.username,
    email: a.email,
    fullName: a.fullName,
    role: a.role,
    unit: a.unit,
    teacherId: a.teacherId,
    classGroup: a.classGroup,
    studentIds: a.studentIds,
    active: a.active,
    createdAt: a.createdAt,
    lastLoginAt: a.lastLoginAt,
  }));
}

export interface FirestoreDomainWriteOptions {
  allowEmptyOverwrite?: boolean;
  allowDeletes?: boolean;
  explicitDeletedIds?: string[];
  changedIds?: string[];
  forceFullSync?: boolean;
  actorName?: string;
}

export function parseStudentDoc(data: Record<string, unknown>): Student {
  return data as unknown as Student;
}
export function parseTeacherDoc(data: Record<string, unknown>): Teacher {
  return data as unknown as Teacher;
}
export function parseAttendanceDoc(data: Record<string, unknown>): AttendanceRecord {
  return data as unknown as AttendanceRecord;
}
export function parseLeaveDoc(data: Record<string, unknown>): LeaveNotice {
  return data as unknown as LeaveNotice;
}
export function parseJournalDoc(data: Record<string, unknown>): DailyJournal {
  return data as unknown as DailyJournal;
}
export function parseBillDoc(data: Record<string, unknown>): BillItem {
  return data as unknown as BillItem;
}
export function parseReceiptDoc(data: Record<string, unknown>): DigitalReceipt {
  return data as unknown as DigitalReceipt;
}
export function parseSavingsTxDoc(data: Record<string, unknown>): SavingsTransaction {
  return data as unknown as SavingsTransaction;
}
export function parseCashbookDoc(data: Record<string, unknown>): CashbookEntry {
  return data as unknown as CashbookEntry;
}
export function parseAnnouncementDoc(data: Record<string, unknown>): Announcement {
  return data as unknown as Announcement;
}
export function parseAcademicCalendarDoc(data: Record<string, unknown>): AcademicCalendarEvent {
  return data as unknown as AcademicCalendarEvent;
}
export function parseStaffUserDoc(
  docId: string,
  data: Record<string, unknown>
): PublicAccountDirectoryItem {
  return { ...(data as unknown as PublicAccountDirectoryItem), id: docId };
}
export function parseWaliAccountDoc(
  docId: string,
  data: Record<string, unknown>
): PublicAccountDirectoryItem {
  return { ...(data as unknown as PublicAccountDirectoryItem), id: docId };
}

export async function writeDomainToFirestore<K extends DomainKey>(
  _domainKey: K,
  _data: PersistedState[K],
  _updatedBy: string,
  _options?: FirestoreDomainWriteOptions
): Promise<boolean> {
  return true;
}

export async function syncAccountsAndInvitesToFirestore(
  _accounts: (UserAccount | PublicAccountDirectoryItem)[],
  _updatedBy: string
): Promise<boolean> {
  return true;
}

export async function readAdminAccountsDirectoryFromFirestore(): Promise<{
  accounts: PublicAccountDirectoryItem[];
  updatedAtMs: number;
} | null> {
  return null;
}

export function subscribeAdminAccountsDirectory(_params: {
  onAccounts: (accounts: PublicAccountDirectoryItem[], updatedAtMs: number) => void;
  onError?: (err: unknown) => void;
}): () => void {
  return () => undefined;
}

export async function writeNotificationToFirestore(
  _notif: SchoolNotification,
  _uid?: string
): Promise<boolean> {
  return true;
}

export async function markNotificationReadInFirestore(
  _notificationId: string,
  _accountId: string,
  _uid?: string
): Promise<void> {
  return;
}

export async function markAllNotificationsReadInFirestore(
  _accountIdOrIds: string | string[],
  _notificationIdsOrAccount: string[] | string,
  _uid?: string
): Promise<void> {
  return;
}

export async function deleteNotificationInFirestore(_notificationId: string): Promise<void> {
  return;
}

export async function deleteNotificationsInFirestore(_notificationIds: string[]): Promise<void> {
  return;
}

export function subscribeNotificationsFirestore(_params: {
  role: UserRole;
  accountId: string;
  onNotifications: (items: SchoolNotification[]) => void;
  onError?: (err: unknown) => void;
}): () => void {
  return () => undefined;
}

export async function lookupStaffByEmailFirestore(
  _email: string
): Promise<PublicAccountDirectoryItem | null> {
  return null;
}

export async function isStaffBootstrapInitializedFirestore(): Promise<boolean | null> {
  return true;
}

export async function verifyWaliWhatsAppPinFirestore(
  _phone: string,
  _pin: string
): Promise<{
  ok: boolean;
  account?: PublicAccountDirectoryItem;
  error?: string;
}> {
  return { ok: false, error: 'Mode Demo menggunakan verifikasi lokal.' };
}

export async function purgeLegacyDemoDataFromFirestore(): Promise<void> {
  return;
}

export function subscribeWorkspaceDomains(_params: {
  role: UserRole;
  studentIds?: string[];
  classGroup?: string;
  onDomainSnapshot: <K extends DomainKey>(
    domainKey: K,
    data: PersistedState[K],
    updatedAtMs: number
  ) => void;
  onAccountsSnapshot?: (accounts: PublicAccountDirectoryItem[], updatedAtMs: number) => void;
  onError?: (err: unknown) => void;
}): () => void {
  return () => undefined;
}
