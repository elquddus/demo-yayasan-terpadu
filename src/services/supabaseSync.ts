/**
 * Offline / Local-Only Demo Stub for Supabase Sync.
 * Zero connections to external Supabase databases or backend proxy endpoints.
 */
import type {
  AttendanceRecord,
  DomainKey,
  PersistedState,
  PublicAccountDirectoryItem,
} from '../types/school';
import { loadDemoWorkspaceState } from './demoLocalStore';

export const SUPABASE_CALENDAR_TABLE = 'kalender_akademik';
export const SUPABASE_ANNOUNCEMENTS_TABLE = 'pengumuman';
export const SUPABASE_STUDENT_ATTENDANCE_TABLE = 'absensi_harian';

export let SUPABASE_URL = '';
export let SUPABASE_PROJECT_REF = 'demo-local';

export function getSupabaseUrl(): string {
  return '';
}

export function getSupabaseProjectRef(): string {
  return 'demo-local';
}

export function isSupabaseConfigured(): boolean {
  return false;
}

export function isSupabaseUsingServiceRole(): boolean {
  return false;
}

export async function initRuntimeSupabaseConfig(): Promise<boolean> {
  SUPABASE_URL = '';
  SUPABASE_PROJECT_REF = 'demo-local';
  return false;
}

export function registerDeletedCalendarIdsForSupabase(_ids: string[]): void {
  return;
}

export function replaceDeletedCalendarIdsForSupabase(_ids: string[]): void {
  return;
}

export function registerDeletedAnnouncementIdsForSupabase(_ids: string[]): void {
  return;
}

export function replaceDeletedAnnouncementIdsForSupabase(_ids: string[]): void {
  return;
}

export function pruneDeletedTombstonesForSupabase(
  _domainKey: 'academicCalendar' | 'announcements',
  _activeIds: string[],
  _protectedIds?: Set<string>
): void {
  return;
}

export function resetSupabaseSyncCache(): void {
  return;
}

export interface SupabaseConnectionTestResult {
  configured: boolean;
  connected: boolean;
  canRead: boolean;
  canWrite: boolean;
  realtimeActive: boolean;
  activeTable: string;
  latencyMs: number;
  checkedAtMs: number;
  message: string;
}

export async function testSupabaseConnection(): Promise<SupabaseConnectionTestResult> {
  return {
    configured: false,
    connected: true,
    canRead: true,
    canWrite: true,
    realtimeActive: false,
    activeTable: 'localStorage',
    latencyMs: 1,
    checkedAtMs: Date.now(),
    message: 'Mode Demo Lokal aktif — data tersimpan langsung di localStorage browser.',
  };
}

export interface SupabaseLiveAttendanceFetchResult {
  ok: boolean;
  records: AttendanceRecord[];
  updatedAtMs: number;
  sourceTable: string;
  activeTable: 'absensi_harian' | 'workspace_domains' | 'local';
  error?: string;
}

export async function fetchLatestStudentAttendanceFromSupabase(): Promise<SupabaseLiveAttendanceFetchResult> {
  const local = loadDemoWorkspaceState();
  return {
    ok: true,
    records: local.attendance,
    updatedAtMs: Date.now(),
    sourceTable: 'local',
    activeTable: 'local',
  };
}

export interface SupabaseWriteResult<T = unknown> {
  ok: boolean;
  updatedAtMs: number;
  activeTable: string;
  savedData?: T;
  mergedValue?: T;
  skipped?: boolean;
  missingTable?: boolean;
  error?: string;
}

export interface SupabaseWriteOptions {
  allowEmptyOverwrite?: boolean;
  allowDeletes?: boolean;
  explicitDeletedIds?: string[];
  forceFullSync?: boolean;
  forceWrite?: boolean;
  userInitiated?: boolean;
  mergeWithRemote?: boolean;
  replace?: boolean;
  actorName?: string;
}

export async function writeDomainToSupabase<K extends DomainKey>(
  _domainKey: K,
  data: PersistedState[K],
  _updatedBy: string,
  _options?: SupabaseWriteOptions
): Promise<SupabaseWriteResult<PersistedState[K]>> {
  return {
    ok: true,
    updatedAtMs: Date.now(),
    activeTable: 'localStorage',
    savedData: data,
    skipped: false,
    missingTable: false,
  };
}

export async function writeAccountsDirectoryToSupabase(
  _accounts: PublicAccountDirectoryItem[],
  _updatedBy: string,
  _options?: SupabaseWriteOptions
): Promise<SupabaseWriteResult> {
  return {
    ok: true,
    updatedAtMs: Date.now(),
    activeTable: 'localStorage',
    skipped: false,
  };
}

export async function writeDeletedCalendarIdsToSupabase(
  _ids: string[],
  _updatedBy: string,
  _options?: SupabaseWriteOptions
): Promise<SupabaseWriteResult> {
  return {
    ok: true,
    updatedAtMs: Date.now(),
    activeTable: 'localStorage',
    skipped: false,
  };
}

export async function writeDeletedAnnouncementIdsToSupabase(
  _ids: string[],
  _updatedBy: string,
  _options?: SupabaseWriteOptions
): Promise<SupabaseWriteResult> {
  return {
    ok: true,
    updatedAtMs: Date.now(),
    activeTable: 'localStorage',
    skipped: false,
  };
}

export interface SupabaseDomainRow<T = unknown> {
  value: T;
  updatedAtMs: number;
  version?: number;
}

export interface SupabaseReadAllResult {
  ok: boolean;
  domains: Partial<{ [K in DomainKey]: SupabaseDomainRow<PersistedState[K]> }>;
  updatedAtByDomain: Partial<Record<DomainKey, number>>;
  accountsDirectory?: {
    items: PublicAccountDirectoryItem[];
    updatedAtMs: number;
  };
  accountsUpdatedAtMs?: number;
  deletedCalendarIds?: string[];
  deletedAnnouncementIds?: string[];
  activeTable: string;
  error?: string;
}

export async function readAllDomainsFromSupabase(_options?: {
  force?: boolean;
  skipFreshDedicated?: boolean;
}): Promise<SupabaseReadAllResult> {
  return {
    ok: false,
    domains: {},
    updatedAtByDomain: {},
    activeTable: 'local',
  };
}

export async function readChangedDomainsFromSupabase(): Promise<SupabaseReadAllResult> {
  return {
    ok: false,
    domains: {},
    updatedAtByDomain: {},
    activeTable: 'local',
  };
}

export function subscribeSupabaseWorkspaceDomains(_params: {
  onRemoteDomain?: (domainKey: DomainKey, value: unknown, updatedAtMs: number) => void;
  onRemoteAccounts?: (items: PublicAccountDirectoryItem[], updatedAtMs: number) => void;
  onRemoteAccountsDirectory?: (items: PublicAccountDirectoryItem[], updatedAtMs: number) => void;
  onRemoteDeletedCalendarIds?: (ids: string[]) => void;
  onRemoteDeletedAnnouncementIds?: (ids: string[]) => void;
  onDomainChange?: (domainKey: DomainKey, data: unknown, updatedAtMs: number) => void;
  onAccountsChange?: (accounts: PublicAccountDirectoryItem[], updatedAtMs: number) => void;
  onDeletedCalendarIds?: (ids: string[]) => void;
  onDeletedAnnouncementIds?: (ids: string[]) => void;
  onStatusChange?: (connected: boolean) => void;
}): () => void {
  return () => undefined;
}
