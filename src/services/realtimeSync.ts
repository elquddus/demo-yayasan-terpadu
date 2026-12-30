import { INITIAL_ACCOUNTS } from '../data/initialAccounts';
import { createDemoPersistedState } from '../data/initialData';
import {
  ClassGroup,
  DomainKey,
  DomainVersionMeta,
  NotificationCategory,
  PersistedState,
  PublicAccountDirectoryItem,
  SchoolNotification,
  SchoolUnit,
  Student,
  Teacher,
  UnitFilterMode,
  UserAccount,
  UserRole,
} from '../types/school';
import {
  generateSalt,
  hashPassword,
  normalizeIdentifier,
  verifyPassword,
} from '../utils/authCrypto';
import {
  DEFAULT_WALI_PIN,
  LEGACY_DEFAULT_WALI_PIN,
  resolveWaliPin,
} from '../utils/waliPin';

async function createPasswordHash(password: string): Promise<{ hash: string; salt: string }> {
  const salt = generateSalt(12);
  const hash = await hashPassword(password, salt);
  return { hash, salt };
}

function normalizeUsername(input: string): string {
  return normalizeIdentifier(input);
}

function normalizeWaliPhoneDigits(phone?: string): string {
  return String(phone || '').replace(/\D/g, '').replace(/^62/, '0');
}

function phonesMatchWali(a?: string, b?: string): boolean {
  const na = normalizeWaliPhoneDigits(a);
  const nb = normalizeWaliPhoneDigits(b);
  return Boolean(na && nb && na === nb);
}

function isDefaultWaliPin(pin?: string): boolean {
  const clean = String(pin || '').replace(/\D/g, '');
  return clean === DEFAULT_WALI_PIN || clean === LEGACY_DEFAULT_WALI_PIN;
}
import {
  DEMO_KEYS,
  loadDemoAccountsRaw,
  loadDemoNotifications,
  loadDemoWorkspaceState,
  readLocalJson,
  resetAllDemoLocalData,
  saveDemoAccountsRaw,
  saveDemoNotifications,
  saveDemoWorkspaceState,
  writeLocalJson,
} from './demoLocalStore';
import { ALL_DOMAIN_KEYS } from './firestoreSync';

export const CLIENT_ID = `cn-demo-${Date.now().toString(36)}-${Math.random()
  .toString(36)
  .slice(2, 8)}`;

const BROADCAST_CHANNEL_NAME = 'cendekia_demo_sync_v1';

let inMemoryAuthToken: string | null = null;

export function setServerAuthToken(token: string | null): void {
  inMemoryAuthToken = token && token.trim().length > 0 ? token.trim() : null;
}

export function getServerAuthToken(): string | null {
  return inMemoryAuthToken;
}

export function getAuthHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'XMLHttpRequest',
    ...(extra || {}),
  };
  if (inMemoryAuthToken) {
    headers.Authorization = `Bearer ${inMemoryAuthToken}`;
  }
  return headers;
}

export interface ServerStateSnapshot {
  state: PersistedState;
  domainMeta: Record<DomainKey, DomainVersionMeta>;
  accountsDirectory?: PublicAccountDirectoryItem[];
  accountsUpdatedAt?: string;
  notifications?: SchoolNotification[];
  deletedAnnouncementIds?: string[];
  deletedCalendarIds?: string[];
  serverTime: string;
}

export interface ServerMetaSnapshot {
  domainMeta: Record<DomainKey, DomainVersionMeta>;
  accountsUpdatedAt?: string;
  serverTime: string;
}

function toPublicAccount(acc: UserAccount): PublicAccountDirectoryItem {
  return {
    id: acc.id,
    username: acc.username,
    email: acc.email,
    fullName: acc.fullName,
    role: acc.role,
    unit: acc.unit,
    classGroup: acc.classGroup,
    studentIds: acc.studentIds,
    teacherId: acc.teacherId,
    active: acc.active,
    createdAt: acc.createdAt,
  };
}

function loadLocalAccounts(): UserAccount[] {
  const stored = loadDemoAccountsRaw();
  if (stored && stored.length > 0) return stored;
  const seeded = INITIAL_ACCOUNTS.map((a) => ({ ...a }));
  saveDemoAccountsRaw(seeded);
  return seeded;
}

function saveLocalAccounts(accounts: UserAccount[]): void {
  saveDemoAccountsRaw(accounts);
}

function buildDomainMeta(): Record<DomainKey, DomainVersionMeta> {
  const stored = readLocalJson<Partial<Record<DomainKey, DomainVersionMeta>> | null>(
    DEMO_KEYS.META,
    null
  );
  const now = new Date().toISOString();
  const out = {} as Record<DomainKey, DomainVersionMeta>;
  for (const key of ALL_DOMAIN_KEYS) {
    out[key] = stored?.[key] || {
      version: 1,
      updatedAt: now,
      updatedBy: 'Mode Demo Lokal',
    };
  }
  return out;
}

function bumpDomainMeta(domainKey: DomainKey, updatedBy: string): DomainVersionMeta {
  const meta = buildDomainMeta();
  const current = meta[domainKey] || { version: 0, updatedAt: '', updatedBy };
  const next: DomainVersionMeta = {
    version: (current.version || 0) + 1,
    updatedAt: new Date().toISOString(),
    updatedBy: updatedBy || 'Mode Demo Lokal',
  };
  meta[domainKey] = next;
  writeLocalJson(DEMO_KEYS.META, meta);
  return next;
}

export async function apiRefreshSession(_options?: {
  firebaseIdToken?: string;
  keepSignedIn?: boolean;
}): Promise<{
  ok: boolean;
  authenticated: boolean;
  deactivated?: boolean;
  account?: PublicAccountDirectoryItem;
  networkUnavailable?: boolean;
}> {
  const session = readLocalJson<{ accountId?: string } | null>(DEMO_KEYS.SESSION, null);
  if (!session?.accountId) {
    return { ok: false, authenticated: false };
  }
  const accounts = loadLocalAccounts();
  const found = accounts.find((a) => a.id === session.accountId);
  if (found) {
    return { ok: true, authenticated: true, account: toPublicAccount(found) };
  }
  return { ok: false, authenticated: false };
}

export async function apiLogout(): Promise<void> {
  setServerAuthToken(null);
}

export async function fetchAdminAccountsDirectoryWithMeta(): Promise<{
  accountsDirectory: PublicAccountDirectoryItem[];
  accountsUpdatedAt: string;
} | null> {
  return {
    accountsDirectory: loadLocalAccounts().map(toPublicAccount),
    accountsUpdatedAt: new Date().toISOString(),
  };
}

export async function fetchAdminAccountsDirectory(): Promise<
  PublicAccountDirectoryItem[] | null
> {
  return loadLocalAccounts().map(toPublicAccount);
}

export async function fetchOwnAccountStatus(accountId: string): Promise<{
  exists: boolean;
  account: PublicAccountDirectoryItem | null;
} | null> {
  const found = loadLocalAccounts().find((a) => a.id === accountId);
  if (!found) {
    return { exists: true, account: null };
  }
  return { exists: true, account: toPublicAccount(found) };
}

export async function apiGoogleLookup(
  email: string,
  _idToken?: string,
  _keepSignedIn = true
): Promise<{
  allowed: boolean;
  account: PublicAccountDirectoryItem | null;
  error?: string;
  networkUnavailable?: boolean;
}> {
  const norm = email.trim().toLowerCase();
  const found = loadLocalAccounts().find((a) => a.email.trim().toLowerCase() === norm && a.active);
  if (!found) {
    return {
      allowed: false,
      account: null,
      error: 'Email belum terdaftar di Mode Demo. Gunakan tombol Akses Cepat 1-Klik di halaman login.',
    };
  }
  return { allowed: true, account: toPublicAccount(found) };
}

export async function apiLoginWaliPin(
  phone: string,
  pin: string,
  _keepSignedIn = true
): Promise<{
  ok: boolean;
  account?: PublicAccountDirectoryItem;
  mustChangePin?: boolean;
  children?: { id: string; name: string; nickname: string; classGroup: ClassGroup; unit?: SchoolUnit }[];
  error?: string;
  networkUnavailable?: boolean;
}> {
  const cleanDigits = normalizeWaliPhoneDigits(phone);
  const cleanPin = pin.replace(/\D/g, '').slice(0, 6);
  if (cleanDigits.length < 8) {
    return { ok: false, error: 'Masukkan Nomor WhatsApp yang valid (contoh: 081234567890).' };
  }
  if (cleanPin.length !== 6) {
    return { ok: false, error: 'PIN harus terdiri dari 6 digit angka (contoh demo: 123456).' };
  }

  const state = loadDemoWorkspaceState();
  const matchingStudents = state.students.filter(
    (s) => s.status !== 'Nonaktif' && phonesMatchWali(s.parentPhone, cleanDigits)
  );
  if (matchingStudents.length === 0) {
    return {
      ok: false,
      error:
        'Nomor WhatsApp belum terdaftar pada data siswa demo. Coba 081234567890 (PIN 123456) atau klik "Coba sebagai Wali Murid".',
    };
  }

  const pinMatched = matchingStudents.some((s) => resolveWaliPin(s.parentPin) === cleanPin);
  if (!pinMatched) {
    return { ok: false, error: 'PIN 6 digit tidak sesuai. PIN demo bawaan adalah 123456.' };
  }

  const first = matchingStudents[0];
  const account: PublicAccountDirectoryItem = {
    id:
      cleanDigits === normalizeWaliPhoneDigits('081234567890')
        ? 'acc-cn-wali'
        : `acc-cn-wali-${cleanDigits.slice(-6)}`,
    username: cleanDigits,
    email: `wali.${cleanDigits.slice(-6)}@cendekianusantara.sch.id`,
    fullName: first.parentName || `Wali ${first.nickname}`,
    role: 'wali',
    unit: matchingStudents.every((s) => s.unit === 'TPA')
      ? 'TPA'
      : matchingStudents.every((s) => s.unit === 'RA')
        ? 'RA'
        : 'ALL',
    studentIds: matchingStudents.map((s) => s.id),
    active: true,
    createdAt: new Date().toISOString(),
  };

  setServerAuthToken(`demo-token-${account.id}`);
  return {
    ok: true,
    account,
    mustChangePin: false,
    children: matchingStudents.map((s) => ({
      id: s.id,
      name: s.name,
      nickname: s.nickname,
      classGroup: s.classGroup,
      unit: s.unit,
    })),
  };
}

export async function apiLoginGuruPin(
  phone: string,
  pin: string,
  _keepSignedIn = true
): Promise<{
  ok: boolean;
  account?: PublicAccountDirectoryItem;
  mustChangePin?: boolean;
  teacher?: {
    id: string;
    name: string;
    role: string;
    portalRole?: Exclude<UserRole, 'wali'>;
    unit: SchoolUnit;
    classGroup?: ClassGroup;
  };
  error?: string;
  networkUnavailable?: boolean;
}> {
  const cleanDigits = normalizeWaliPhoneDigits(phone);
  const cleanPin = pin.replace(/\D/g, '').slice(0, 6);
  if (cleanDigits.length < 8) {
    return { ok: false, error: 'Masukkan Nomor WhatsApp guru/pengurus yang valid.' };
  }
  if (cleanPin.length !== 6) {
    return { ok: false, error: 'PIN harus terdiri dari 6 digit angka (contoh demo: 123456).' };
  }

  const state = loadDemoWorkspaceState();
  const teacher = state.teachers.find(
    (t) => t.status !== 'Nonaktif' && phonesMatchWali(t.phone, cleanDigits)
  );
  if (!teacher) {
    return {
      ok: false,
      error:
        'Nomor WhatsApp tidak terdaftar di data guru demo. Coba 081234567801 (PIN 123456) atau klik "Coba sebagai Admin / Guru".',
    };
  }
  const expectedPin = resolveWaliPin(teacher.pin);
  if (expectedPin !== cleanPin) {
    return { ok: false, error: 'PIN 6 digit tidak sesuai. PIN demo bawaan adalah 123456.' };
  }

  const portalRole: Exclude<UserRole, 'wali'> =
    teacher.classGroup === 'Admin' || teacher.classGroup === 'Kepala RA'
      ? 'admin'
      : teacher.classGroup === 'Kepala TPA'
        ? 'kepala_tpa'
        : teacher.classGroup === 'Bendahara Yayasan'
          ? 'bendahara'
          : teacher.classGroup === 'Bendahara RA'
            ? 'bendahara_ra'
            : teacher.classGroup === 'Bendahara TPA'
              ? 'bendahara_tpa'
              : teacher.classGroup === 'Pembina'
                ? 'pembina'
                : teacher.classGroup === 'Staf & Karyawan'
                  ? 'staf'
                  : 'guru';
  const assignedClass =
    teacher.classGroup &&
    teacher.classGroup !== 'Admin' &&
    teacher.classGroup !== 'Kepala RA' &&
    teacher.classGroup !== 'Kepala TPA' &&
    teacher.classGroup !== 'Bendahara Yayasan' &&
    teacher.classGroup !== 'Bendahara RA' &&
    teacher.classGroup !== 'Bendahara TPA' &&
    teacher.classGroup !== 'Pembina' &&
    teacher.classGroup !== 'Staf & Karyawan'
      ? (teacher.classGroup as ClassGroup)
      : undefined;
  const account: PublicAccountDirectoryItem = {
    id: `acc-cn-tch-${teacher.id}`,
    username: cleanDigits,
    email: `${teacher.id}@cendekianusantara.sch.id`,
    fullName: teacher.name,
    role: portalRole,
    unit: teacher.unit || 'RA',
    classGroup: assignedClass,
    teacherId: teacher.id,
    active: true,
    createdAt: new Date().toISOString(),
  };

  setServerAuthToken(`demo-token-${account.id}`);
  return {
    ok: true,
    account,
    mustChangePin: isDefaultWaliPin(expectedPin) && false,
    teacher: {
      id: teacher.id,
      name: teacher.name,
      role: teacher.role,
      portalRole,
      unit: teacher.unit || 'RA',
      classGroup: assignedClass,
    },
  };
}

export async function apiResetTeacherPin(
  teacherId: string,
  newPin?: string,
  _requesterRole = 'admin'
): Promise<{
  ok: boolean;
  newPin?: string;
  teachers?: Teacher[];
  error?: string;
  networkUnavailable?: boolean;
}> {
  const pin = (newPin || DEFAULT_WALI_PIN).replace(/\D/g, '').slice(0, 6) || DEFAULT_WALI_PIN;
  const state = loadDemoWorkspaceState();
  const nextTeachers = state.teachers.map((t) =>
    t.id === teacherId ? { ...t, pin } : t
  );
  saveDemoWorkspaceState({ ...state, teachers: nextTeachers });
  return { ok: true, newPin: pin, teachers: nextTeachers };
}

export async function apiResetStudentWaliPin(
  studentId: string,
  newPin?: string
): Promise<{
  ok: boolean;
  newPin?: string;
  updatedCount?: number;
  students?: Student[];
  error?: string;
  networkUnavailable?: boolean;
}> {
  const pin = (newPin || DEFAULT_WALI_PIN).replace(/\D/g, '').slice(0, 6) || DEFAULT_WALI_PIN;
  const state = loadDemoWorkspaceState();
  const target = state.students.find((s) => s.id === studentId);
  if (!target) return { ok: false, error: 'Data siswa tidak ditemukan.' };
  let updatedCount = 0;
  const nextStudents = state.students.map((s) => {
    if (s.id === studentId || (target.parentPhone && phonesMatchWali(s.parentPhone, target.parentPhone))) {
      updatedCount += 1;
      return { ...s, parentPin: pin };
    }
    return s;
  });
  saveDemoWorkspaceState({ ...state, students: nextStudents });
  return { ok: true, newPin: pin, updatedCount, students: nextStudents };
}

export async function apiEmitNotification(payload: {
  id?: string;
  title: string;
  body: string;
  category: NotificationCategory;
  unit?: UnitFilterMode;
  targetRoles: UserRole[];
  targetAccountIds?: string[];
  targetStudentIds?: string[];
  targetClassGroups?: ClassGroup[];
  actorName: string;
}): Promise<{ ok: boolean; notification?: SchoolNotification }> {
  const now = Date.now();
  const notification: SchoolNotification = {
    id: payload.id || `notif-demo-${now}-${Math.random().toString(36).slice(2, 6)}`,
    unit: payload.unit || 'ALL',
    title: payload.title,
    body: payload.body,
    category: payload.category,
    targetRoles: payload.targetRoles,
    targetAccountIds: payload.targetAccountIds,
    targetStudentIds: payload.targetStudentIds,
    targetClassGroups: payload.targetClassGroups,
    actorName: payload.actorName,
    readBy: [],
    createdAtMs: now,
    createdAtIso: new Date(now).toISOString(),
  };
  const current = loadDemoNotifications();
  const next = [notification, ...current.filter((n) => n.id !== notification.id)].slice(0, 120);
  saveDemoNotifications(next);
  return { ok: true, notification };
}

export async function apiFetchNotifications(): Promise<SchoolNotification[] | null> {
  return loadDemoNotifications();
}

export async function apiMarkNotificationRead(
  notificationId: string,
  readerKey: string
): Promise<void> {
  const list = loadDemoNotifications().map((n) =>
    n.id === notificationId && !n.readBy.includes(readerKey)
      ? { ...n, readBy: [...n.readBy, readerKey] }
      : n
  );
  saveDemoNotifications(list);
}

export async function apiMarkAllNotificationsRead(
  readerKey: string,
  notificationIds: string[]
): Promise<void> {
  const idSet = new Set(notificationIds);
  const list = loadDemoNotifications().map((n) =>
    (idSet.size === 0 || idSet.has(n.id)) && !n.readBy.includes(readerKey)
      ? { ...n, readBy: [...n.readBy, readerKey] }
      : n
  );
  saveDemoNotifications(list);
}

export async function apiDeleteNotification(notificationId: string): Promise<void> {
  const list = loadDemoNotifications().filter((n) => n.id !== notificationId);
  saveDemoNotifications(list);
}

export async function apiDeleteAllNotifications(notificationIds: string[]): Promise<void> {
  const idSet = new Set(notificationIds);
  const list =
    idSet.size === 0
      ? []
      : loadDemoNotifications().filter((n) => !idSet.has(n.id));
  saveDemoNotifications(list);
}

export async function fetchServerMeta(): Promise<ServerMetaSnapshot | null> {
  return {
    domainMeta: buildDomainMeta(),
    accountsUpdatedAt: new Date().toISOString(),
    serverTime: new Date().toISOString(),
  };
}

export async function fetchServerWorkspaceState(
  _forceRefresh = false
): Promise<ServerStateSnapshot | null> {
  return {
    state: loadDemoWorkspaceState(),
    domainMeta: buildDomainMeta(),
    accountsDirectory: loadLocalAccounts().map(toPublicAccount),
    accountsUpdatedAt: new Date().toISOString(),
    notifications: loadDemoNotifications(),
    deletedAnnouncementIds: [],
    deletedCalendarIds: [],
    serverTime: new Date().toISOString(),
  };
}

export async function pushDomainToServer<K extends DomainKey>(
  domainKey: K,
  data: PersistedState[K],
  updatedBy: string,
  _sourceUpdatedAt?: string,
  _explicitDeletedIds?: string[],
  _userInitiated = false
): Promise<{
  ok: boolean;
  version?: number;
  updatedAt?: string;
  staleRejected?: boolean;
  mergedProtected?: boolean;
  currentData?: PersistedState[K];
}> {
  const state = loadDemoWorkspaceState();
  const nextState: PersistedState = { ...state, [domainKey]: data };
  saveDemoWorkspaceState(nextState);
  const meta = bumpDomainMeta(domainKey, updatedBy);
  return {
    ok: true,
    version: meta.version,
    updatedAt: meta.updatedAt,
    currentData: data,
  };
}

export async function apiSyncAccountsFromCloud(
  _accountsDirectory: Omit<PublicAccountDirectoryItem, 'email'>[],
  _cloudUpdatedAt?: string,
  _preserveWali = false
): Promise<{
  accountsDirectory: PublicAccountDirectoryItem[];
  accountsUpdatedAt: string;
} | null> {
  return {
    accountsDirectory: loadLocalAccounts().map(toPublicAccount),
    accountsUpdatedAt: new Date().toISOString(),
  };
}

export async function pushBulkDomainsToServer(
  domains: Partial<PersistedState>,
  updatedBy: string,
  _userInitiated = false
): Promise<boolean> {
  const current = loadDemoWorkspaceState();
  const merged: PersistedState = { ...current, ...domains };
  saveDemoWorkspaceState(merged);
  (Object.keys(domains) as DomainKey[]).forEach((key) => bumpDomainMeta(key, updatedBy));
  return true;
}

export async function resetServerWorkspaceState(
  updatedBy: string,
  _userInitiated = false
): Promise<boolean> {
  resetAllDemoLocalData();
  const fresh = createDemoPersistedState();
  saveDemoWorkspaceState(fresh);
  ALL_DOMAIN_KEYS.forEach((key) => bumpDomainMeta(key, updatedBy));
  return true;
}

export interface AuthApiResponse {
  ok: boolean;
  error?: string;
  account?: PublicAccountDirectoryItem;
  sessionToken?: string;
  accountsDirectory?: PublicAccountDirectoryItem[];
  accountsUpdatedAt?: string;
  networkUnavailable?: boolean;
}

export async function apiLogin(
  identifier: string,
  password: string,
  _keepSignedIn = true
): Promise<AuthApiResponse> {
  const norm = normalizeUsername(identifier);
  const accounts = loadLocalAccounts();
  const found = accounts.find(
    (a) =>
      normalizeUsername(a.username) === norm ||
      a.email.trim().toLowerCase() === identifier.trim().toLowerCase()
  );
  if (!found) {
    return { ok: false, error: 'Akun tidak ditemukan. Gunakan tombol Akses Cepat Mode Demo.' };
  }
  if (!found.active) {
    return { ok: false, error: 'Akun sedang dinonaktifkan.' };
  }
  const valid = await verifyPassword(password, found.passwordSalt, found.passwordHash);
  if (!valid && password !== 'demo123') {
    return { ok: false, error: 'Kata sandi salah. Password standar akun demo adalah demo123.' };
  }
  const token = `demo-token-${found.id}`;
  setServerAuthToken(token);
  return {
    ok: true,
    account: toPublicAccount(found),
    sessionToken: token,
    accountsDirectory: accounts.map(toPublicAccount),
    accountsUpdatedAt: new Date().toISOString(),
  };
}

export async function apiRegisterWali(payload: {
  username: string;
  email: string;
  fullName: string;
  password: string;
  childNis?: string;
}): Promise<AuthApiResponse> {
  const accounts = loadLocalAccounts();
  const norm = normalizeUsername(payload.username);
  if (accounts.some((a) => normalizeUsername(a.username) === norm)) {
    return { ok: false, error: 'Username sudah terdaftar di Mode Demo.' };
  }
  const { hash, salt } = await createPasswordHash(payload.password || 'demo123');
  const state = loadDemoWorkspaceState();
  const matchedStudent = payload.childNis
    ? state.students.find((s) => s.nis.trim().toLowerCase() === payload.childNis?.trim().toLowerCase())
    : undefined;
  const created: UserAccount = {
    id: `acc-cn-wali-${Date.now()}`,
    username: norm,
    email: payload.email.trim() || `${norm}@cendekianusantara.sch.id`,
    fullName: payload.fullName.trim(),
    role: 'wali',
    unit: matchedStudent?.unit || 'ALL',
    studentIds: matchedStudent ? [matchedStudent.id] : [],
    passwordHash: hash,
    passwordSalt: salt,
    active: true,
    createdAt: new Date().toISOString(),
  };
  const next = [...accounts, created];
  saveLocalAccounts(next);
  const token = `demo-token-${created.id}`;
  setServerAuthToken(token);
  return {
    ok: true,
    account: toPublicAccount(created),
    sessionToken: token,
    accountsDirectory: next.map(toPublicAccount),
    accountsUpdatedAt: new Date().toISOString(),
  };
}

export async function apiChangePassword(payload: {
  accountId: string;
  currentPassword: string;
  newPassword: string;
}): Promise<{ ok: boolean; error?: string; networkUnavailable?: boolean }> {
  const accounts = loadLocalAccounts();
  const idx = accounts.findIndex((a) => a.id === payload.accountId);
  if (idx < 0) return { ok: false, error: 'Akun tidak ditemukan.' };
  const target = accounts[idx];
  const valid =
    payload.currentPassword === 'demo123' ||
    (await verifyPassword(payload.currentPassword, target.passwordSalt, target.passwordHash));
  if (!valid) return { ok: false, error: 'Kata sandi saat ini tidak sesuai.' };
  const { hash, salt } = await createPasswordHash(payload.newPassword);
  const next = [...accounts];
  next[idx] = { ...target, passwordHash: hash, passwordSalt: salt };
  saveLocalAccounts(next);
  return { ok: true };
}

export async function apiChangePin(payload: {
  role: 'guru' | 'wali';
  teacherId?: string;
  studentIds?: string[];
  phone?: string;
  currentPin: string;
  newPin: string;
}): Promise<{
  ok: boolean;
  error?: string;
  teachers?: PersistedState['teachers'];
  students?: PersistedState['students'];
  updatedCount?: number;
  networkUnavailable?: boolean;
}> {
  const cleanNew = payload.newPin.replace(/\D/g, '').slice(0, 6);
  if (cleanNew.length !== 6) {
    return { ok: false, error: 'PIN baru harus 6 digit angka.' };
  }
  const state = loadDemoWorkspaceState();
  if (payload.role === 'guru') {
    let count = 0;
    const nextTeachers = state.teachers.map((t) => {
      if (
        (payload.teacherId && t.id === payload.teacherId) ||
        (payload.phone && phonesMatchWali(t.phone, payload.phone))
      ) {
        count += 1;
        return { ...t, pin: cleanNew };
      }
      return t;
    });
    saveDemoWorkspaceState({ ...state, teachers: nextTeachers });
    return { ok: true, teachers: nextTeachers, updatedCount: count };
  }

  let count = 0;
  const targetIds = new Set(payload.studentIds || []);
  const nextStudents = state.students.map((s) => {
    if (
      targetIds.has(s.id) ||
      (payload.phone && phonesMatchWali(s.parentPhone, payload.phone))
    ) {
      count += 1;
      return { ...s, parentPin: cleanNew };
    }
    return s;
  });
  saveDemoWorkspaceState({ ...state, students: nextStudents });
  return { ok: true, students: nextStudents, updatedCount: count };
}

export async function apiCreateAccount(payload: {
  username: string;
  email: string;
  fullName: string;
  role: UserRole;
  unit?: UnitFilterMode;
  password: string;
  classGroup?: ClassGroup;
  studentIds?: string[];
  teacherId?: string;
}): Promise<AuthApiResponse> {
  const accounts = loadLocalAccounts();
  const norm = normalizeUsername(payload.username);
  if (accounts.some((a) => normalizeUsername(a.username) === norm)) {
    return { ok: false, error: 'Username sudah dipakai di akun lain.' };
  }
  const { hash, salt } = await createPasswordHash(payload.password || 'demo123');
  const created: UserAccount = {
    id: `acc-cn-${Date.now()}`,
    username: norm,
    email: payload.email.trim() || `${norm}@cendekianusantara.sch.id`,
    fullName: payload.fullName.trim(),
    role: payload.role,
    unit: payload.unit || 'ALL',
    classGroup: payload.classGroup,
    studentIds: payload.studentIds,
    teacherId: payload.teacherId,
    passwordHash: hash,
    passwordSalt: salt,
    active: true,
    createdAt: new Date().toISOString(),
  };
  const next = [...accounts, created];
  saveLocalAccounts(next);
  return {
    ok: true,
    account: toPublicAccount(created),
    accountsDirectory: next.map(toPublicAccount),
    accountsUpdatedAt: new Date().toISOString(),
  };
}

export async function apiUpdateAccount(
  accountId: string,
  updates: Partial<
    Pick<
      PublicAccountDirectoryItem,
      | 'username'
      | 'fullName'
      | 'email'
      | 'role'
      | 'unit'
      | 'classGroup'
      | 'studentIds'
      | 'teacherId'
      | 'active'
    >
  >,
  matchHint?: { email?: string; username?: string }
): Promise<AuthApiResponse> {
  const accounts = loadLocalAccounts();
  const idx = accounts.findIndex(
    (a) =>
      a.id === accountId ||
      (matchHint?.email && a.email.toLowerCase() === matchHint.email.toLowerCase()) ||
      (matchHint?.username && normalizeUsername(a.username) === normalizeUsername(matchHint.username))
  );
  if (idx < 0) return { ok: false, error: 'Akun tidak ditemukan.' };
  const updated: UserAccount = {
    ...accounts[idx],
    ...updates,
    username: updates.username ? normalizeUsername(updates.username) : accounts[idx].username,
  };
  const next = [...accounts];
  next[idx] = updated;
  saveLocalAccounts(next);
  return {
    ok: true,
    account: toPublicAccount(updated),
    accountsDirectory: next.map(toPublicAccount),
    accountsUpdatedAt: new Date().toISOString(),
  };
}

export async function apiResetAccountPassword(
  accountId: string,
  newPassword: string
): Promise<{ ok: boolean; error?: string; networkUnavailable?: boolean }> {
  const accounts = loadLocalAccounts();
  const idx = accounts.findIndex((a) => a.id === accountId);
  if (idx < 0) return { ok: false, error: 'Akun tidak ditemukan.' };
  const { hash, salt } = await createPasswordHash(newPassword);
  const next = [...accounts];
  next[idx] = { ...accounts[idx], passwordHash: hash, passwordSalt: salt };
  saveLocalAccounts(next);
  return { ok: true };
}

export async function apiDeleteAccount(
  accountId: string,
  matchHint?: { email?: string; username?: string }
): Promise<AuthApiResponse> {
  const accounts = loadLocalAccounts();
  const next = accounts.filter(
    (a) =>
      a.id !== accountId &&
      !(matchHint?.email && a.email.toLowerCase() === matchHint.email.toLowerCase())
  );
  saveLocalAccounts(next);
  return {
    ok: true,
    accountsDirectory: next.map(toPublicAccount),
    accountsUpdatedAt: new Date().toISOString(),
  };
}

interface RealtimeSubscriptionHandlers {
  onDomainUpdated: <K extends DomainKey>(
    domainKey: K,
    data: PersistedState[K],
    source: 'sse' | 'broadcast',
    meta?: { version?: number; updatedAt?: string; updatedBy?: string; updatedAtMs?: number }
  ) => void;
  onAccountsUpdated: (
    accountsDirectory: PublicAccountDirectoryItem[] | undefined,
    source: 'sse' | 'broadcast',
    updatedAt?: string
  ) => void;
  onStateReset: (state: PersistedState) => void;
  onNotificationNew?: (notif: SchoolNotification, source: 'sse' | 'broadcast') => void;
  onNotificationRead?: (notificationId: string, readerKey: string) => void;
  onNotificationReadAll?: (readerKey: string, notificationIds?: string[]) => void;
  onNotificationDeleted?: (notificationId: string) => void;
  onNotificationDeletedAll?: (notificationIds?: string[]) => void;
  onServerMeta?: (
    domainMeta: Record<DomainKey, DomainVersionMeta>,
    accountsUpdatedAt?: string
  ) => void;
  onReconnected: () => void;
}

export function subscribeRealtimeEvents(handlers: RealtimeSubscriptionHandlers) {
  let channel: BroadcastChannel | null = null;
  if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
    try {
      channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      channel.onmessage = (event: MessageEvent) => {
        const msg = event.data as Record<string, unknown> | null;
        if (!msg || msg.originClientId === CLIENT_ID) return;
        if (msg.type === 'domain:updated' && typeof msg.domainKey === 'string') {
          handlers.onDomainUpdated(
            msg.domainKey as DomainKey,
            msg.data as PersistedState[DomainKey],
            'broadcast',
            { updatedAtMs: typeof msg.updatedAtMs === 'number' ? msg.updatedAtMs : Date.now() }
          );
        } else if (msg.type === 'accounts:updated') {
          handlers.onAccountsUpdated(
            msg.accountsDirectory as PublicAccountDirectoryItem[] | undefined,
            'broadcast'
          );
        } else if (msg.type === 'state:reset' && msg.state) {
          handlers.onStateReset(msg.state as PersistedState);
        } else if (msg.type === 'notification:new' && msg.notification) {
          handlers.onNotificationNew?.(msg.notification as SchoolNotification, 'broadcast');
        } else if (msg.type === 'notification:deleted' && typeof msg.notificationId === 'string') {
          handlers.onNotificationDeleted?.(msg.notificationId);
        } else if (msg.type === 'notification:deleted-all') {
          handlers.onNotificationDeletedAll?.(msg.notificationIds as string[] | undefined);
        }
      };
    } catch {
      channel = null;
    }
  }

  return {
    reconnect() {
      // Local-only mode: no remote stream needed
    },
    ensureConnected() {
      // Local-only mode: no remote stream needed
    },
    disconnectStream() {
      // Local-only mode: no remote stream needed
    },
    broadcastDomain<K extends DomainKey>(
      domainKey: K,
      data: PersistedState[K],
      updatedAtMs?: number
    ) {
      channel?.postMessage({
        type: 'domain:updated',
        domainKey,
        data,
        updatedAtMs: updatedAtMs ?? Date.now(),
        originClientId: CLIENT_ID,
      });
    },
    broadcastAccounts(accountsDirectory: PublicAccountDirectoryItem[]) {
      channel?.postMessage({
        type: 'accounts:updated',
        accountsDirectory,
        originClientId: CLIENT_ID,
      });
    },
    broadcastNotification(notification: SchoolNotification) {
      channel?.postMessage({
        type: 'notification:new',
        notification,
        originClientId: CLIENT_ID,
      });
    },
    broadcastNotificationDelete(notificationId: string) {
      channel?.postMessage({
        type: 'notification:deleted',
        notificationId,
        originClientId: CLIENT_ID,
      });
    },
    broadcastNotificationDeleteAll(notificationIds: string[]) {
      channel?.postMessage({
        type: 'notification:deleted-all',
        notificationIds,
        originClientId: CLIENT_ID,
      });
    },
    broadcastReset(state: PersistedState) {
      channel?.postMessage({
        type: 'state:reset',
        state,
        originClientId: CLIENT_ID,
      });
    },
    close() {
      channel?.close();
    },
  };
}
