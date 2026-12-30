/**
 * Offline / Local-Only Demo Stub for Firebase module.
 * Zero connections to external Firebase Auth or Cloud Firestore servers.
 * All data in this Demo version is stored strictly in browser localStorage.
 */
import type { ClassGroup, UnitFilterMode, UserRole } from './types/school';

export const db = null as unknown as Record<string, never>;
export const auth = {
  currentUser: null as null | {
    uid: string;
    email: string | null;
    displayName: string | null;
    emailVerified: boolean;
    isAnonymous?: boolean;
    tenantId?: string | null;
    providerData?: { providerId?: string | null; email?: string | null }[];
    getIdToken: (forceRefresh?: boolean) => Promise<string>;
  },
};
export const googleProvider = {};

export async function configureFirebaseAuthPersistence(_keepSignedIn = true): Promise<void> {
  return;
}

export const FIREBASE_PROJECT_ID = 'demo-local-only';
export const FIREBASE_DATABASE_ID = 'local-browser-storage';
export const FIREBASE_CONSOLE_AUTH_URL = '#';
export const WORKSPACE_ID = 'yayasan-cendekia-nusantara-demo';
export const BOOTSTRAPPED_ADMIN_EMAIL = 'admin@cendekianusantara.sch.id';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function subscribeFirestoreQuotaChange(_listener: () => void): () => void {
  return () => undefined;
}

export function getFirestoreQuotaPauseUntilMs(): number {
  return 0;
}

export function isFirestoreQuotaExceededError(_error: unknown): boolean {
  return false;
}

export function isFirestoreWriteQuotaPaused(): boolean {
  return false;
}

export function pauseFirestoreNetworkForQuota(): void {
  return;
}

export function recordFirestoreQuotaExceeded(_error: unknown): boolean {
  return false;
}

export async function runFirestoreWrite<T>(writePromise: Promise<T>): Promise<T> {
  return writePromise;
}

export function isFirestoreOfflineError(_error: unknown): boolean {
  return false;
}

export function handleFirestoreError(
  error: unknown,
  _operationType: OperationType,
  _path: string | null
): never {
  throw error instanceof Error ? error : new Error(String(error));
}

export function emailToInviteId(email: string): string {
  return email
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '_')
    .slice(0, 120);
}

export type CloudConnectionStatus = 'connected' | 'disconnected' | 'quota_saver';

export interface CloudConnectionTestResult {
  status: CloudConnectionStatus;
  reachable: boolean;
  quotaPaused: boolean;
  quotaResetAtMs: number;
  authenticated: boolean;
  latencyMs: number;
  checkedAtMs: number;
  message: string;
}

export async function testCloudDatabaseConnection(): Promise<CloudConnectionTestResult> {
  return {
    status: 'connected',
    reachable: true,
    quotaPaused: false,
    quotaResetAtMs: 0,
    authenticated: true,
    latencyMs: 1,
    checkedAtMs: Date.now(),
    message: 'Mode Demo Lokal aktif — seluruh data tersimpan aman di browser Anda.',
  };
}

export function isStandalonePwaDisplayMode(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    Boolean(window.matchMedia?.('(display-mode: standalone)').matches) ||
    Boolean(window.matchMedia?.('(display-mode: fullscreen)').matches) ||
    Boolean(nav.standalone)
  );
}

export function hasPendingGoogleRedirect(): boolean {
  return false;
}

export function clearPendingGoogleRedirect(): void {
  return;
}

export interface DemoFirebaseUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  emailVerified: boolean;
  isAnonymous?: boolean;
  tenantId?: string | null;
  providerData?: { providerId?: string | null; email?: string | null }[];
  getIdToken: (forceRefresh?: boolean) => Promise<string>;
}

export async function consumeFirebaseGoogleRedirectResult(): Promise<DemoFirebaseUser | null> {
  return null;
}

export async function signInFirebaseGoogle(_keepSignedIn = true): Promise<DemoFirebaseUser> {
  throw new Error(
    'Login Google tidak digunakan pada Mode Demo. Gunakan tombol akses cepat "Coba sebagai Admin / Guru" atau "Coba sebagai Wali Murid".'
  );
}

export async function signInFirebaseEmailPassword(
  _email: string,
  _password: string,
  _keepSignedIn = true
): Promise<DemoFirebaseUser> {
  throw new Error('Autentikasi eksternal dinonaktifkan pada Mode Demo Lokal.');
}

export async function registerFirebaseEmailPassword(
  _email: string,
  _password: string,
  _displayName: string
): Promise<DemoFirebaseUser> {
  throw new Error('Pendaftaran akun eksternal dinonaktifkan pada Mode Demo Lokal.');
}

export async function signOutFirebase(): Promise<void> {
  return;
}

export interface VerifiedSyncResult {
  isAdmin: boolean;
  isFirstBootstrapAdmin: boolean;
  isWorkspaceMember: boolean;
  resolvedRole: UserRole;
  resolvedUnit?: UnitFilterMode;
  resolvedClassGroup?: ClassGroup;
  resolvedTeacherId?: string;
  resolvedStudentIds?: string[];
  resolvedDisplayName: string;
  resolvedUsername: string;
}

export async function syncVerifiedUserProfileToFirestore(params: {
  user: unknown;
  role: UserRole;
  displayName: string;
  username: string;
  classGroup?: ClassGroup;
}): Promise<VerifiedSyncResult> {
  return {
    isAdmin: params.role === 'admin' || params.role === 'pembina',
    isFirstBootstrapAdmin: false,
    isWorkspaceMember: true,
    resolvedRole: params.role,
    resolvedUnit: 'ALL',
    resolvedClassGroup: params.classGroup,
    resolvedDisplayName: params.displayName,
    resolvedUsername: params.username,
  };
}
