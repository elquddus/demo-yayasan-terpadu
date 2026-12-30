import type {
  DomainKey,
  PersistedState,
  PublicAccountDirectoryItem,
  UserAccount,
} from '../types/school.ts';
import { createDemoPersistedState } from './initialData.ts';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'admin@cendekianusantara.sch.id';

export const LEGACY_DEMO_STUDENT_IDS = new Set<string>();
export const LEGACY_DEMO_TEACHER_IDS = new Set<string>();
export const LEGACY_DEMO_BILL_IDS = new Set<string>();
export const LEGACY_DEMO_RECEIPT_NOS = new Set<string>();
export const LEGACY_DEMO_SAVINGS_IDS = new Set<string>();
export const LEGACY_DEMO_ATTENDANCE_IDS = new Set<string>();
export const LEGACY_DEMO_LEAVE_IDS = new Set<string>();
export const LEGACY_DEMO_JOURNAL_IDS = new Set<string>();
export const LEGACY_DEMO_CASHBOOK_IDS = new Set<string>();
export const LEGACY_DEMO_ANNOUNCEMENT_IDS = new Set<string>();
export const LEGACY_DEMO_CALENDAR_IDS = new Set<string>();
export const LEGACY_DEMO_ACCOUNT_IDS = new Set<string>();
export const LEGACY_DEMO_ACCOUNT_EMAILS = new Set<string>();
export const LEGACY_DEMO_STAFF_DOC_IDS = new Set<string>();
export const LEGACY_DEMO_FIRESTORE_IDS_BY_COLLECTION: Record<string, Set<string>> = {};

export function isLegacyDemoAccount(
  _acc: Pick<UserAccount | PublicAccountDirectoryItem, 'id' | 'email'>
): boolean {
  return false;
}

export function stripLegacyDemoAccounts<
  T extends Pick<UserAccount | PublicAccountDirectoryItem, 'id' | 'email'>
>(accounts: T[]): T[] {
  return Array.isArray(accounts) ? accounts : [];
}

export function stripLegacyDemoDataFromDomain<K extends DomainKey>(
  domainKey: K,
  value: PersistedState[K]
): PersistedState[K] {
  if (domainKey === 'managementPhotos') {
    return (value && typeof value === 'object' ? value : {}) as PersistedState[K];
  }
  return (Array.isArray(value) ? value : []) as unknown as PersistedState[K];
}

export function createEmptyPersistedState(): PersistedState {
  return createDemoPersistedState();
}
