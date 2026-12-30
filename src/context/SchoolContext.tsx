import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ACTIVE_SCHOOL_DAY_ISO,
  createDemoPersistedState,
  SCHOOL_INFO,
  SCHOOL_WEEKDAYS,
  TODAY_ISO,
} from '../data/initialData';
import { INITIAL_ACCOUNTS } from '../data/initialAccounts';
import {
  DEMO_KEYS,
  loadDemoNotifications,
  loadDemoWorkspaceState,
  resetAllDemoLocalData,
  saveDemoWorkspaceState,
} from '../services/demoLocalStore';
import { getNationalHolidayCalendarEventById } from '../data/nationalHolidays';
import {
  createEmptyPersistedState,
  LEGACY_DEMO_ACCOUNT_IDS,
  stripLegacyDemoAccounts,
  stripLegacyDemoDataFromDomain,
} from '../data/demoRegistry';
import {
  AcademicCalendarEvent,
  Announcement,
  AttendanceRecord,
  AttendanceStatus,
  AuthSession,
  BillCategory,
  BillItem,
  CashbookCategory,
  CashbookEntry,
  ClassGroup,
  DailyJournal,
  DayAttendanceEntry,
  DigitalReceipt,
  DomainKey,
  DomainVersionMeta,
  LeaveNotice,
  NotificationCategory,
  PaymentMethod,
  PersistedState,
  PortalMode,
  PublicAccountDirectoryItem,
  SavingsTransaction,
  SavingsType,
  SchoolNotification,
  SchoolUnit,
  Student,
  Teacher,
  ToastMessage,
  UnitFilterMode,
  UserAccount,
  UserRole,
  YayasanRole,
} from '../types/school';
import {
  ALL_CLASS_GROUPS,
  getDefaultClassGroupForUnit,
  getTeacherTeachingClasses,
  resolveRecordUnit,
} from '../utils/unitConfig';
import {
  isSavingsTxAppliedToBalance,
  reconcileStudentsSavingsFromTx,
} from '../utils/savingsBalance';
import {
  formatFileSizeKB,
} from '../utils/imageCompression';
import { resolveReceiptUnit } from '../utils/receiptPdf';
import {
  formatDateDMY,
  formatDateID,
  formatHijriDateID,
  formatRupiah,
  getCurrentTimeWIB,
  getTodayISO,
  getWeekdayNameID,
  isSchoolWeekday,
  normalizeWhatsAppPhone,
} from '../utils/formatters';
import {
  doesCalendarEventApplyToStudent,
  getHolidayEventForDate,
  getWeekdayDatesInRange,
  isHolidayCalendarEvent,
} from '../utils/academicCalendar';
import { buildDueAttendanceReminderNotifications } from '../utils/attendanceReminder';
import {
  dedupeAttendanceRecords,
  mergeAttendanceArrays,
  recomputeMonthlySummaryFromWeeklyLog,
} from '../utils/attendanceMerge';
import {
  generateSalt,
  hashPassword,
  normalizeIdentifier,
  verifyPassword,
} from '../utils/authCrypto';
import { playNotificationChime } from '../utils/notificationSound';
import {
  DEFAULT_WALI_PIN,
  generateSecureRandomPin,
  isWeakPin,
} from '../utils/waliPin';
import { buildInitialAccounts } from '../data/initialAccounts';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  CloudConnectionStatus,
  CloudConnectionTestResult,
  consumeFirebaseGoogleRedirectResult,
  FIREBASE_DATABASE_ID,
  FIREBASE_PROJECT_ID,
  getFirestoreQuotaPauseUntilMs,
  isFirestoreOfflineError,
  isFirestoreQuotaExceededError,
  isFirestoreWriteQuotaPaused,
  signInFirebaseEmailPassword,
  signInFirebaseGoogle,
  signOutFirebase,
  subscribeFirestoreQuotaChange,
  syncVerifiedUserProfileToFirestore,
  testCloudDatabaseConnection,
} from '../firebase';
import {
  ALL_DOMAIN_KEYS,
  computeStableSignature,
  deleteNotificationInFirestore,
  deleteNotificationsInFirestore,
  FirestoreDomainWriteOptions,
  isStaffBootstrapInitializedFirestore,
  lookupStaffByEmailFirestore,
  markAllNotificationsReadInFirestore,
  markNotificationReadInFirestore,
  purgeLegacyDemoDataFromFirestore,
  readAdminAccountsDirectoryFromFirestore,
  subscribeAdminAccountsDirectory,
  subscribeNotificationsFirestore,
  subscribeWorkspaceDomains,
  syncAccountsAndInvitesToFirestore,
  verifyWaliWhatsAppPinFirestore,
  writeDomainToFirestore,
  writeNotificationToFirestore,
} from '../services/firestoreSync';
import {
  fetchLatestStudentAttendanceFromSupabase,
  getSupabaseProjectRef,
  getSupabaseUrl,
  initRuntimeSupabaseConfig,
  isSupabaseConfigured,
  pruneDeletedTombstonesForSupabase,
  readAllDomainsFromSupabase,
  readChangedDomainsFromSupabase,
  registerDeletedAnnouncementIdsForSupabase,
  registerDeletedCalendarIdsForSupabase,
  replaceDeletedAnnouncementIdsForSupabase,
  resetSupabaseSyncCache,
  subscribeSupabaseWorkspaceDomains,
  testSupabaseConnection,
  writeAccountsDirectoryToSupabase,
  writeDeletedAnnouncementIdsToSupabase,
  writeDeletedCalendarIdsToSupabase,
  writeDomainToSupabase,
} from '../services/supabaseSync';
import {
  SUPABASE_MEDIA_BUCKET,
  generateCollisionSafeReceiptNumber,
  isDataImageUrl,
  migrateStateMediaToSupabaseStorage,
  uploadImageDataUrlToSupabaseStorage,
} from '../services/supabaseStorage';
import {
  readFullFirestoreSnapshotForSupabase,
  type FirestoreSnapshotSummary,
} from '../services/firestoreToSupabaseMigration';
import {
  apiChangePassword,
  apiChangePin,
  apiCreateAccount,
  apiDeleteAccount,
  apiDeleteAllNotifications,
  apiDeleteNotification,
  apiEmitNotification,
  apiFetchNotifications,
  apiGoogleLookup,
  apiLogin,
  apiLoginGuruPin,
  apiLoginWaliPin,
  apiLogout,
  apiMarkAllNotificationsRead,
  apiMarkNotificationRead,
  apiRefreshSession,
  apiRegisterWali,
  apiResetAccountPassword,
  apiResetStudentWaliPin,
  apiResetTeacherPin,
  apiSyncAccountsFromCloud,
  apiUpdateAccount,
  fetchAdminAccountsDirectory,
  fetchAdminAccountsDirectoryWithMeta,
  fetchOwnAccountStatus,
  fetchServerMeta,
  fetchServerWorkspaceState,
  getAuthHeaders,
  pushDomainToServer,
  setServerAuthToken,
  subscribeRealtimeEvents,
} from '../services/realtimeSync';
import {
  clearDeviceAppBadge,
  syncExistingPushSubscription,
  unsubscribeDevicePushOnLogout,
} from '../services/pushNotifications';
import {
  clearAllWorkspaceDataFromIndexedDB,
  clearSessionFromIndexedDB,
  flushIndexedDbStateWrite,
  loadAccountsFromIndexedDB,
  loadFullStateFromIndexedDB,
  loadSessionFromIndexedDB,
  persistAccountsLocally,
  persistSessionToIndexedDB,
  persistWorkspaceStateLocally,
} from '../utils/localPersistence';

const STORAGE_KEY = DEMO_KEYS.STATE;
const STORAGE_META_KEY = DEMO_KEYS.META;
const ACCOUNTS_STORAGE_KEY = DEMO_KEYS.ACCOUNTS;
const SESSION_STORAGE_KEY = DEMO_KEYS.SESSION;
const WORKSPACE_INITIALIZED_KEY = DEMO_KEYS.INITIALIZED;
const PENDING_SERVER_DELETES_KEY = 'cendekia_demo_pending_srv_del_v1';
const PENDING_CLOUD_DELETES_KEY = 'cendekia_demo_pending_cld_del_v1';

const DEMO_ACCOUNT_IDS = LEGACY_DEMO_ACCOUNT_IDS;

interface LocalDomainMeta {
  updatedAtMs: number;
  serverVersion?: number;
  dirtyLocal?: boolean;
  dirtyCloud?: boolean;
}

function createEmptyDomainMetaMap(): Record<DomainKey, LocalDomainMeta> {
  const map = {} as Record<DomainKey, LocalDomainMeta>;
  for (const key of ALL_DOMAIN_KEYS) {
    map[key] = { updatedAtMs: 0, serverVersion: 0 };
  }
  return map;
}

function loadStoredDomainMeta(): Record<DomainKey, LocalDomainMeta> {
  const defaults = createEmptyDomainMetaMap();
  try {
    localStorage.removeItem('ra_cendekia_nusantara_state_meta_v1');
    const raw = localStorage.getItem(STORAGE_META_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<Record<DomainKey, LocalDomainMeta>>;
    for (const key of ALL_DOMAIN_KEYS) {
      const entry = parsed?.[key];
      if (entry && typeof entry.updatedAtMs === 'number') {
        defaults[key] = {
          updatedAtMs: entry.updatedAtMs,
          serverVersion: typeof entry.serverVersion === 'number' ? entry.serverVersion : 0,
          dirtyLocal: Boolean(entry.dirtyLocal),
          dirtyCloud: Boolean(entry.dirtyCloud),
        };
      }
    }
  } catch {
    // ignore storage parse failure
  }
  return defaults;
}

const ACCOUNTS_SYNC_META_KEY = 'ra_mj_accounts_sync_meta_v1';

interface LocalAccountsSyncMeta {
  dirtyServer: boolean;
  dirtyCloud: boolean;
  updatedAtMs: number;
}

function loadStoredAccountsSyncMeta(): LocalAccountsSyncMeta {
  try {
    const raw = localStorage.getItem(ACCOUNTS_SYNC_META_KEY);
    if (!raw) return { dirtyServer: false, dirtyCloud: false, updatedAtMs: 0 };
    const parsed = JSON.parse(raw) as Partial<LocalAccountsSyncMeta>;
    return {
      dirtyServer: Boolean(parsed.dirtyServer),
      dirtyCloud: Boolean(parsed.dirtyCloud),
      updatedAtMs: typeof parsed.updatedAtMs === 'number' ? parsed.updatedAtMs : 0,
    };
  } catch {
    return { dirtyServer: false, dirtyCloud: false, updatedAtMs: 0 };
  }
}

function saveStoredAccountsSyncMeta(meta: LocalAccountsSyncMeta): void {
  try {
    localStorage.setItem(ACCOUNTS_SYNC_META_KEY, JSON.stringify(meta));
  } catch {
    // ignore storage quota errors
  }
}

function saveStoredDomainMeta(meta: Record<DomainKey, LocalDomainMeta>): void {
  try {
    localStorage.setItem(STORAGE_META_KEY, JSON.stringify(meta));
  } catch {
    // ignore storage quota errors
  }
}

function loadStoredPendingDeletes(
  storageKey: string
): Partial<Record<DomainKey, Set<string>>> {
  const result: Partial<Record<DomainKey, Set<string>>> = {};
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return result;
    const parsed = JSON.parse(raw) as Partial<Record<DomainKey, string[]>>;
    for (const key of ALL_DOMAIN_KEYS) {
      const list = parsed?.[key];
      if (Array.isArray(list) && list.length > 0) {
        result[key] = new Set(list.filter((id): id is string => typeof id === 'string' && id.length > 0));
      }
    }
  } catch {
    // ignore parse failure
  }
  return result;
}

function saveStoredPendingDeletes(
  storageKey: string,
  map: Partial<Record<DomainKey, Set<string>>>
): void {
  try {
    const serialized: Partial<Record<DomainKey, string[]>> = {};
    for (const key of ALL_DOMAIN_KEYS) {
      const set = map[key];
      if (set && set.size > 0) {
        serialized[key] = Array.from(set).slice(-500);
      }
    }
    localStorage.setItem(storageKey, JSON.stringify(serialized));
  } catch {
    // ignore quota errors
  }
}

function getDomainRecordKey(domainKey: DomainKey, item: unknown): string {
  if (!item || typeof item !== 'object') return '';
  const rec = item as Record<string, unknown>;
  if (domainKey === 'receipts') {
    return String(rec.receiptNo || rec.id || '').trim();
  }
  if (domainKey === 'attendance') {
    return String(rec.studentId || rec.id || '').trim();
  }
  return String(rec.id || '').trim();
}

function getEffectiveServerUpdatedAtMs(meta?: DomainVersionMeta): number {
  if (!meta || meta.updatedBy === 'system') return 0;
  const ms = Date.parse(meta.updatedAt || '');
  return Number.isFinite(ms) ? ms : 0;
}

interface SchoolContextValue extends PersistedState {
  portalMode: PortalMode;
  setPortalMode: (mode: PortalMode) => void;
  yayasanRole: YayasanRole;
  setYayasanRole: (role: YayasanRole) => void;
  selectedChildId: string;
  setSelectedChildId: (id: string) => void;
  selectedTeacherClass: ClassGroup;
  setSelectedTeacherClass: (cls: ClassGroup) => void;
  toasts: ToastMessage[];
  pushToast: (title: string, description?: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
  canEditMasterAndFinance: boolean;

  // Auth & Multi-Role Accounts
  accounts: UserAccount[];
  accountsReady: boolean;
  currentSession: AuthSession | null;
  authChecking: boolean;
  canSwitchYayasanRole: boolean;
  loginWithWaliPin: (
    phone: string,
    pin: string,
    keepSignedIn?: boolean
  ) => Promise<{ ok: boolean; error?: string }>;
  loginWithGuruPin: (
    phone: string,
    pin: string,
    keepSignedIn?: boolean
  ) => Promise<{ ok: boolean; error?: string }>;
  loginWithCredentials: (
    identifier: string,
    password: string,
    keepSignedIn?: boolean
  ) => Promise<{ ok: boolean; error?: string; needsFirebaseEmailProvider?: boolean }>;
  loginWithGoogle: (keepSignedIn?: boolean) => Promise<{ ok: boolean; error?: string }>;
  loginDemoRole: (role: UserRole, preferredUnit?: SchoolUnit) => void;
  registerWaliAccount: (payload: {
    username: string;
    email: string;
    fullName: string;
    password: string;
    childNis?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  changeOwnPassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<{ ok: boolean; error?: string }>;
  changeOwnPin: (
    currentPin: string,
    newPin: string
  ) => Promise<{ ok: boolean; error?: string }>;
  createUserAccount: (payload: {
    username: string;
    email: string;
    fullName: string;
    role: UserRole;
    unit?: UnitFilterMode;
    password: string;
    classGroup?: ClassGroup;
    studentIds?: string[];
    teacherId?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  updateUserAccount: (
    accountId: string,
    updates: Partial<
      Pick<
        UserAccount,
        'fullName' | 'email' | 'role' | 'unit' | 'classGroup' | 'studentIds' | 'teacherId' | 'active'
      >
    >
  ) => void;
  resetAccountPassword: (
    accountId: string,
    newPassword: string
  ) => Promise<{ ok: boolean; error?: string }>;
  resetStudentWaliPin: (
    studentId: string,
    newPin?: string
  ) => Promise<{ ok: boolean; newPin?: string; updatedCount?: number; error?: string }>;
  resetTeacherLoginPin: (
    teacherId: string,
    newPin?: string
  ) => Promise<{ ok: boolean; newPin?: string; error?: string }>;
  addWaliMurid: (payload: {
    parentName: string;
    parentPhone: string;
    parentPin?: string;
    studentIds?: string[];
    newStudent?: {
      name: string;
      nickname?: string;
      gender: 'L' | 'P';
      classGroup: ClassGroup;
      address?: string;
    };
  }) => Promise<{ ok: boolean; error?: string; studentCount?: number; generatedPin?: string }>;
  updateWaliMurid: (payload: {
    accountId?: string;
    previousPhone?: string;
    previousStudentIds?: string[];
    parentName: string;
    parentPhone: string;
    parentPin?: string;
    studentIds: string[];
  }) => Promise<{ ok: boolean; error?: string }>;
  deleteWaliMurid: (payload: {
    accountId?: string;
    phone?: string;
    studentIds?: string[];
    parentName?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  deleteUserAccount: (accountId: string) => void;

  // Real-Time In-App & Push Notifications
  notifications: SchoolNotification[];
  myNotifications: SchoolNotification[];
  unreadNotificationsCount: number;
  markNotificationAsRead: (notificationId: string) => void;
  markAllNotificationsAsRead: () => void;
  deleteNotification: (notificationId: string) => void;
  deleteAllNotifications: () => void;
  recordLocalNotification: (notif: SchoolNotification) => void;

  // Actions
  payBills: (
    billIds: string[],
    method: PaymentMethod,
    options?: {
      proofImage?: string;
      fileName?: string;
      senderName?: string;
      note?: string;
    }
  ) => DigitalReceipt | null;
  submitMandiriTransferProof: (
    billIds: string[],
    senderName: string,
    proofImageDataUrl: string,
    fileName?: string
  ) => void;
  confirmOfficeCashPayment: (billIds: string[]) => void;
  depositDailySavingsFromParent: (
    studentId: string,
    amount: number,
    method: PaymentMethod,
    savingsType?: SavingsType,
    options?: {
      recipient?: 'Wali Kelas' | 'Bendahara';
      senderName?: string;
      proofImageDataUrl?: string;
      proofFileName?: string;
    }
  ) => void;
  recordTeacherSavingsDeposit: (
    studentId: string,
    amount: number,
    teacherName: string,
    savingsType?: SavingsType
  ) => void;
  recordTreasurerSavingsDeposit: (
    studentId: string,
    amount: number,
    method: PaymentMethod,
    note?: string
  ) => DigitalReceipt | null;
  confirmSavingsDepositByTeacher: (txId: string, teacherName: string) => void;
  rejectSavingsDepositByTeacher: (
    txId: string,
    teacherName: string,
    reason?: string
  ) => void;
  validatePendingSavings: (txId: string) => void;
  rejectPendingSavings: (txId: string, reason?: string) => void;
  adjustStudentSavings: (
    studentId: string,
    savingsType: SavingsType,
    newBalance: number,
    reason: string
  ) => void;
  deleteSavingsTransaction: (txId: string) => void;
  verifyPendingBill: (billIds: string | string[]) => DigitalReceipt | null;
  rejectPendingTransfer: (billIds: string | string[], reason: string) => void;
  createNewBill: (payload: {
    targetGroup: ClassGroup | 'Semua' | 'Semua RA' | 'Semua TPA' | string;
    unit?: SchoolUnit;
    category: BillCategory;
    title: string;
    description: string;
    month: string;
    amount: number;
    dueDate: string;
  }) => number;
  updateBill: (
    billId: string,
    updates: Partial<
      Pick<BillItem, 'title' | 'description' | 'category' | 'month' | 'amount' | 'dueDate' | 'status'>
    >
  ) => void;
  deleteBill: (billId: string) => void;
  deleteReceipt: (receipt: DigitalReceipt) => void;
  updateReceiptNote: (receipt: DigitalReceipt, note: string) => DigitalReceipt | null;
  updateReceiptPaymentMethod: (
    receipt: DigitalReceipt,
    method: PaymentMethod,
    transferProof?: {
      proofImage?: string;
      fileName?: string;
      senderName?: string;
    }
  ) => DigitalReceipt | null;
  addCashbookEntry: (payload: {
    unit?: SchoolUnit;
    category: CashbookCategory;
    type: 'Masuk' | 'Keluar';
    description: string;
    amount: number;
    recordedBy: string;
  }) => void;
  updateCashbookEntry: (
    entryId: string,
    updates: Partial<
      Pick<CashbookEntry, 'unit' | 'date' | 'category' | 'type' | 'description' | 'amount' | 'verified'>
    >
  ) => void;
  deleteCashbookEntry: (entryId: string) => void;
  submitLeaveNotice: (
    studentId: string,
    type: 'Sakit' | 'Izin',
    reason: string,
    date: string
  ) => void;
  confirmLeaveNotice: (noticeId: string, teacherName: string) => void;
  updateStudentAttendance: (studentId: string, status: AttendanceStatus, date?: string) => void;
  markClassAttendanceAll: (
    classGroup: ClassGroup,
    status: 'Hadir' | 'Libur',
    date?: string
  ) => void;
  saveClassAttendance: (
    classGroup: ClassGroup,
    date: string,
    entries: Record<string, AttendanceStatus>,
    holidayNote?: string
  ) => void;
  resetClassAttendance: (classGroup: ClassGroup, date?: string) => void;
  markStudentPickedUp: (studentId: string, pickupBy: string, date?: string) => void;
  sendDailyJournal: (payload: {
    studentId: string;
    unit?: SchoolUnit;
    teacherName: string;
    hafalan: string;
    iqraProgress: string;
    mood: DailyJournal['mood'];
    activityNote: string;
    setoranType?: DailyJournal['setoranType'];
    setoranDetail?: string;
    setoranQuality?: DailyJournal['setoranQuality'];
    bukuPenghubungNote?: string;
  }) => void;
  addStudent: (payload: {
    unit?: SchoolUnit;
    name: string;
    nickname: string;
    gender: 'L' | 'P';
    classGroup: ClassGroup;
    mengajiLevel?: Student['mengajiLevel'];
    mengajiDetail?: string;
    birthPlaceDate: string;
    parentName: string;
    parentPhone: string;
    address: string;
    academicYear?: string;
    photoUrl?: string;
  }) => void;
  updateStudent: (
    studentId: string,
    updates: Partial<Omit<Student, 'id' | 'mandatorySavingsBalance' | 'dailySavingsBalance'>>
  ) => void;
  updateStudentPhoto: (studentId: string, photoUrl?: string, sizeBytes?: number) => void;
  deleteStudent: (studentId: string) => void;
  transferStudentsClass: (
    studentIds: string[],
    targetClass: ClassGroup,
    targetAcademicYear?: string
  ) => void;
  setStudentsArchiveStatus: (
    studentIds: string[],
    archived: boolean,
    reason?: string
  ) => void;
  updateStudentsAcademicYear: (studentIds: string[], academicYear: string) => void;
  updateStudentsMengajiLevel: (
    studentIds: string[],
    mengajiLevel: Student['mengajiLevel'],
    mengajiDetail?: string
  ) => void;
  applyStudentsMengajiRecovery: (
    updates: Array<{
      id: string;
      mengajiLevel?: Student['mengajiLevel'];
      mengajiDetail?: string;
    }>
  ) => number;
  addTeacher: (
    payload: Omit<Teacher, 'id'> & {
      email?: string;
      portalRole?: Exclude<UserRole, 'wali'>;
      password?: string;
    }
  ) => void;
  updateTeacher: (
    teacherId: string,
    updates: Partial<Omit<Teacher, 'id'>> & {
      email?: string;
      portalRole?: Exclude<UserRole, 'wali'>;
      password?: string;
    }
  ) => void;
  updateTeacherPhoto: (teacherId: string, photoUrl?: string, sizeBytes?: number) => void;
  updateManagementPhoto: (role: YayasanRole, photoUrl?: string, sizeBytes?: number) => void;
  updateSchoolLogo: (logoUrl?: string, sizeBytes?: number) => void;
  deleteTeacher: (teacherId: string) => void;
  addAnnouncement: (payload: {
    unit?: UnitFilterMode;
    title: string;
    content: string;
    target: Announcement['target'];
    author: string;
  }) => void;
  updateAnnouncement: (id: string, updates: Partial<Omit<Announcement, 'id'>>) => void;
  setAnnouncementArchiveStatus: (id: string, archived: boolean) => void;
  deleteAnnouncement: (id: string) => void;
  addAcademicEvent: (
    payload: Omit<AcademicCalendarEvent, 'id' | 'createdAt' | 'createdBy'>,
    options?: {
      notifyUsers?: boolean;
      publishToAnnouncements?: boolean;
      syncHolidayToAttendance?: boolean;
    }
  ) => void;
  updateAcademicEvent: (
    id: string,
    updates: Partial<Omit<AcademicCalendarEvent, 'id' | 'createdAt' | 'createdBy'>>
  ) => void;
  deleteAcademicEvent: (id: string) => void;
  syncAcademicHolidayToAttendance: (eventId: string) => void;
  applyUnitMigrationPatch: (patch: {
    targetUnit: SchoolUnit;
    studentIds: string[];
    teacherIds: string[];
    importedStudents?: Student[];
    importedTeachers?: Teacher[];
    studentClassUpdates?: Array<{
      id: string;
      classGroup: ClassGroup;
      mengajiLevel?: Student['mengajiLevel'];
      mengajiDetail?: string;
      birthPlaceDate?: string;
      parentName?: string;
      parentPhone?: string;
      address?: string;
      parentPin?: string;
    }>;
    teacherClassUpdates?: Array<{
      id: string;
      classGroup: Teacher['classGroup'];
    }>;
    skipFirestoreWrite?: boolean;
  }) => void;
  cloudSyncInfo: CloudSyncInfo;
  attendanceSyncStatus: AttendanceSyncStatus;
  refreshAttendanceFromSupabase: () => Promise<AttendanceSyncStatus>;
  testCloudConnection: () => Promise<CloudConnectionTestResult>;
  syncLocalChangesToCloud: () => Promise<CloudSyncActionResult>;
  migrateAllLocalDataToSupabase: () => Promise<SupabaseFullMigrationResult>;
  migrateFirestoreToSupabase: () => Promise<FirestoreToSupabaseMigrationResult>;
  resetDemoData: () => void;
}

export interface SupabaseMigrationModuleResult {
  key: string;
  label: string;
  table: string;
  count: number;
  ok: boolean;
  error?: string;
}

export interface SupabaseFullMigrationResult {
  ok: boolean;
  partial?: boolean;
  supabaseConfigured: boolean;
  syncedAt: string;
  totalSyncedRecords: number;
  message: string;
  results: SupabaseMigrationModuleResult[];
}

export interface FirestoreToSupabaseMigrationResult extends SupabaseFullMigrationResult {
  needsGoogleSignIn?: boolean;
  firestoreEmail?: string;
  firestoreSummary?: FirestoreSnapshotSummary;
  warnings?: string[];
}

export interface AttendanceSyncStatus {
  supabaseConfigured: boolean;
  supabaseSynced: boolean;
  hasPendingLocal: boolean;
  dataSource: 'supabase' | 'local';
  activeTable: 'absensi_harian' | 'workspace_domains' | 'local';
  lastSyncedAtMs: number;
  isRefreshing: boolean;
  message: string;
}

export interface CloudSyncInfo {
  primaryProvider: 'supabase' | 'firestore';
  status: CloudConnectionStatus;
  projectId: string;
  databaseId: string;
  supabaseConfigured: boolean;
  supabaseConnected: boolean;
  supabaseCanRead: boolean;
  supabaseCanWrite: boolean;
  supabaseRealtimeActive: boolean;
  supabaseProjectRef: string;
  supabaseUrl: string;
  supabaseActiveTable: string | null;
  isOnline: boolean;
  isFirebaseAuthConnected: boolean;
  quotaPaused: boolean;
  quotaResetAtMs: number;
  pendingDomains: DomainKey[];
  pendingAccountsDirty: boolean;
  pendingChangesCount: number;
  isSyncing: boolean;
  lastSyncedAtMs: number;
  latencyMs: number | null;
  lastTestedAtMs: number | null;
  lastMessage: string | null;
}

export interface CloudSyncActionResult {
  ok: boolean;
  syncedDomains: DomainKey[];
  skippedCount: number;
  message: string;
}

const SchoolContext = createContext<SchoolContextValue | null>(null);

function ensureWeeklyLog(a: AttendanceRecord): AttendanceRecord {
  if (a.weeklyLog && Object.keys(a.weeklyLog).length > 0) return a;
  const generated: Record<string, DayAttendanceEntry> = {};
  for (const d of SCHOOL_WEEKDAYS) {
    generated[d.date] =
      d.date === ACTIVE_SCHOOL_DAY_ISO
        ? {
            status: a.status,
            arrivalTime: a.arrivalTime,
            pickupTime: a.pickupTime,
            pickupBy: a.pickupBy,
            note: a.note,
          }
        : { status: 'Belum Absen' };
  }
  return {
    ...a,
    date: a.date || ACTIVE_SCHOOL_DAY_ISO,
    weeklyLog: generated,
  };
}

function adjustMonthlySummary(
  summary: AttendanceRecord['monthlySummary'],
  prevStatus: AttendanceStatus,
  nextStatus: AttendanceStatus
): AttendanceRecord['monthlySummary'] {
  if (prevStatus === nextStatus) return summary;
  const next = { ...summary };
  if (prevStatus === 'Hadir' && next.hadir > 0) next.hadir -= 1;
  if (prevStatus === 'Sakit' && next.sakit > 0) next.sakit -= 1;
  if (prevStatus === 'Izin' && next.izin > 0) next.izin -= 1;
  if (prevStatus === 'Alpa' && next.alpa > 0) next.alpa -= 1;

  if (nextStatus === 'Hadir') next.hadir += 1;
  if (nextStatus === 'Sakit') next.sakit += 1;
  if (nextStatus === 'Izin') next.izin += 1;
  if (nextStatus === 'Alpa') next.alpa += 1;
  return next;
}

function normalizeLegacyMethod(method?: string): PaymentMethod | undefined {
  if (!method) return undefined;
  if (method === 'Bayar Cash / Tunai di Kantor' || method === 'Tunai Bendahara') {
    return 'Bayar Cash / Tunai di Kantor';
  }
  return 'Transfer Bank Mandiri';
}

function normalizeLegacyBill(b: BillItem): BillItem {
  const legacyStatus = b.status as string;
  const legacyMethod = b.paymentMethod as string | undefined;
  const normalizedMethod = normalizeLegacyMethod(legacyMethod);
  let normalizedStatus = b.status;
  if (legacyStatus === 'Menunggu Verifikasi') {
    normalizedStatus =
      normalizedMethod === 'Bayar Cash / Tunai di Kantor'
        ? 'Bayar Tunai di Kantor (Menunggu Pelunasan)'
        : 'Menunggu Verifikasi Bendahara';
  }
  return {
    ...b,
    status: normalizedStatus,
    paymentMethod: normalizedMethod,
  };
}

function hasNonEmptyDomainData<K extends DomainKey>(
  domainKey: K,
  value: PersistedState[K]
): boolean {
  if (domainKey === 'managementPhotos') {
    return Boolean(value && typeof value === 'object' && Object.keys(value).length > 0);
  }
  return Array.isArray(value) && value.length > 0;
}

function loadInitialState(): PersistedState {
  // Mode Demo Lokal: selalu siapkan data contoh Yayasan Cendekia Nusantara & pertahankan perubahan browser
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return loadDemoWorkspaceState();
    }
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      const cleaned: PersistedState = {
        students: stripLegacyDemoDataFromDomain(
          'students',
          Array.isArray(parsed.students) ? parsed.students : []
        ),
        teachers: stripLegacyDemoDataFromDomain(
          'teachers',
          Array.isArray(parsed.teachers) ? parsed.teachers : []
        ),
        managementPhotos:
          parsed.managementPhotos && typeof parsed.managementPhotos === 'object'
            ? parsed.managementPhotos
            : {},
        bills: stripLegacyDemoDataFromDomain(
          'bills',
          Array.isArray(parsed.bills) ? parsed.bills : []
        ).map(normalizeLegacyBill),
        receipts: stripLegacyDemoDataFromDomain(
          'receipts',
          Array.isArray(parsed.receipts) ? parsed.receipts : []
        ).map((r) => ({
          ...r,
          paymentMethod: normalizeLegacyMethod(r.paymentMethod) ?? 'Transfer Bank Mandiri',
        })),
        savingsTx: stripLegacyDemoDataFromDomain(
          'savingsTx',
          Array.isArray(parsed.savingsTx) ? parsed.savingsTx : []
        ),
        attendance: stripLegacyDemoDataFromDomain(
          'attendance',
          Array.isArray(parsed.attendance) ? parsed.attendance : []
        ).map(ensureWeeklyLog),
        leaveNotices: stripLegacyDemoDataFromDomain(
          'leaveNotices',
          Array.isArray(parsed.leaveNotices) ? parsed.leaveNotices : []
        ),
        journals: stripLegacyDemoDataFromDomain(
          'journals',
          Array.isArray(parsed.journals) ? parsed.journals : []
        ),
        cashbook: stripLegacyDemoDataFromDomain(
          'cashbook',
          Array.isArray(parsed.cashbook) ? parsed.cashbook : []
        ),
        announcements: (() => {
          const baseAnn = stripLegacyDemoDataFromDomain(
            'announcements',
            Array.isArray(parsed.announcements) ? parsed.announcements : []
          );
          let delSet = new Set<string>();
          try {
            const rawDelAnn = localStorage.getItem('ramj_deleted_announcement_ids_v2');
            if (rawDelAnn) {
              const delIds = JSON.parse(rawDelAnn);
              if (Array.isArray(delIds) && delIds.length > 0) {
                delSet = new Set<string>(
                  delIds.filter((id): id is string => typeof id === 'string' && id.length > 0)
                );
              }
            }
          } catch {
            // ignore storage errors
          }
          let mergedAnn = delSet.size > 0 ? baseAnn.filter((ann) => !delSet.has(ann.id)) : baseAnn;
          try {
            const rawPending = localStorage.getItem('ramj_pending_supa_announcements_v1');
            if (rawPending) {
              const pending = JSON.parse(rawPending) as {
                upsertedAnnouncements?: Record<string, Announcement>;
                deletedIds?: string[];
              };
              const pendingDel = new Set<string>(
                Array.isArray(pending?.deletedIds)
                  ? pending.deletedIds.filter((id): id is string => typeof id === 'string' && id.length > 0)
                  : []
              );
              const byId = new Map<string, Announcement>();
              for (const ann of mergedAnn) {
                if (ann?.id && !delSet.has(ann.id) && !pendingDel.has(ann.id)) {
                  byId.set(ann.id, ann);
                }
              }
              if (pending?.upsertedAnnouncements && typeof pending.upsertedAnnouncements === 'object') {
                for (const ann of Object.values(pending.upsertedAnnouncements)) {
                  if (ann?.id && !delSet.has(ann.id) && !pendingDel.has(ann.id)) {
                    byId.set(ann.id, ann);
                  }
                }
              }
              mergedAnn = Array.from(byId.values()).sort((a, b) => {
                const cmp = (b.date || '').localeCompare(a.date || '');
                return cmp !== 0 ? cmp : (b.id || '').localeCompare(a.id || '');
              });
            }
          } catch {
            // ignore storage errors
          }
          return mergedAnn;
        })(),
        academicCalendar: (() => {
          const baseCal = stripLegacyDemoDataFromDomain(
            'academicCalendar',
            Array.isArray(parsed.academicCalendar) ? parsed.academicCalendar : []
          );
          let delSet = new Set<string>();
          try {
            const rawDelCal = localStorage.getItem('ramj_deleted_calendar_ids_v2');
            if (rawDelCal) {
              const delIds = JSON.parse(rawDelCal);
              if (Array.isArray(delIds) && delIds.length > 0) {
                delSet = new Set<string>(
                  delIds.filter((id): id is string => typeof id === 'string' && id.length > 0)
                );
              }
            }
          } catch {
            // ignore storage errors
          }
          let mergedCal = delSet.size > 0 ? baseCal.filter((ev) => !delSet.has(ev.id)) : baseCal;
          try {
            const rawPending = localStorage.getItem('ramj_pending_supa_calendar_v1');
            if (rawPending) {
              const pending = JSON.parse(rawPending) as {
                upsertedEvents?: Record<string, AcademicCalendarEvent>;
                deletedIds?: string[];
              };
              const pendingDel = new Set<string>(
                Array.isArray(pending?.deletedIds)
                  ? pending.deletedIds.filter((id): id is string => typeof id === 'string' && id.length > 0)
                  : []
              );
              const byId = new Map<string, AcademicCalendarEvent>();
              for (const ev of mergedCal) {
                if (ev?.id && !delSet.has(ev.id) && !pendingDel.has(ev.id)) {
                  byId.set(ev.id, ev);
                }
              }
              if (pending?.upsertedEvents && typeof pending.upsertedEvents === 'object') {
                for (const ev of Object.values(pending.upsertedEvents)) {
                  if (ev?.id && !delSet.has(ev.id) && !pendingDel.has(ev.id)) {
                    byId.set(ev.id, ev);
                  }
                }
              }
              mergedCal = Array.from(byId.values()).sort((a, b) =>
                (a.startDate || '').localeCompare(b.startDate || '')
              );
            }
          } catch {
            // ignore storage errors
          }
          return mergedCal;
        })(),
      };
      return cleaned;
    }
  } catch {
    // fallback to clean empty state
  }
  return createEmptyPersistedState();
}

const VALID_SESSION_ROLES = new Set<UserRole>([
  'pembina',
  'bendahara',
  'bendahara_ra',
  'bendahara_tpa',
  'admin',
  'kepala_tpa',
  'guru',
  'wali',
]);

const VALID_AUTH_PROVIDERS = new Set<AuthSession['authProvider']>([
  'password',
  'firebase-email',
  'firebase-google',
  'wali-pin',
  'guru-pin',
]);

const VALID_UNITS = new Set<UnitFilterMode>(['ALL', 'RA', 'TPA']);

function sanitizeStoredSession(raw: unknown): AuthSession | null {
  if (!raw || typeof raw !== 'object') return null;
  const parsed = raw as Partial<AuthSession>;
  if (
    typeof parsed.accountId !== 'string' ||
    !parsed.accountId.trim() ||
    parsed.accountId.trim().startsWith('demo-') ||
    parsed.accountId.length > 160 ||
    typeof parsed.username !== 'string' ||
    !parsed.username.trim() ||
    parsed.username.length > 120 ||
    typeof parsed.role !== 'string' ||
    !VALID_SESSION_ROLES.has(parsed.role as UserRole)
  ) {
    return null;
  }

  const provider: AuthSession['authProvider'] =
    typeof parsed.authProvider === 'string' &&
    VALID_AUTH_PROVIDERS.has(parsed.authProvider as AuthSession['authProvider'])
      ? (parsed.authProvider as AuthSession['authProvider'])
      : 'password';

  const unit =
    typeof parsed.unit === 'string' && VALID_UNITS.has(parsed.unit as UnitFilterMode)
      ? (parsed.unit as UnitFilterMode)
      : undefined;

  const classGroup =
    typeof parsed.classGroup === 'string' &&
    (ALL_CLASS_GROUPS as string[]).includes(parsed.classGroup)
      ? (parsed.classGroup as ClassGroup)
      : undefined;

  const studentIds = Array.isArray(parsed.studentIds)
    ? parsed.studentIds
        .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
        .slice(0, 50)
    : undefined;

  return {
    accountId: parsed.accountId.trim(),
    username: parsed.username.trim(),
    email: typeof parsed.email === 'string' ? parsed.email.trim().slice(0, 160) : '',
    fullName:
      typeof parsed.fullName === 'string' && parsed.fullName.trim()
        ? parsed.fullName.trim().slice(0, 160)
        : parsed.username.trim(),
    role: parsed.role as UserRole,
    unit,
    teacherId:
      typeof parsed.teacherId === 'string' && parsed.teacherId.trim()
        ? parsed.teacherId.trim().slice(0, 120)
        : undefined,
    classGroup,
    studentIds,
    authProvider: provider,
    firebaseUid:
      typeof parsed.firebaseUid === 'string' && parsed.firebaseUid.trim()
        ? parsed.firebaseUid.trim().slice(0, 128)
        : undefined,
    emailVerified:
      typeof parsed.emailVerified === 'boolean' ? parsed.emailVerified : undefined,
    loggedInAt:
      typeof parsed.loggedInAt === 'string' && parsed.loggedInAt.trim()
        ? parsed.loggedInAt
        : new Date().toISOString(),
    persistInBrowser: parsed.persistInBrowser !== false,
  };
}

function parseStoredSession(raw: string | null): AuthSession | null {
  if (!raw) return null;
  try {
    return sanitizeStoredSession(JSON.parse(raw));
  } catch {
    // ignore corrupted session
  }
  return null;
}

function clearPersistedSessions() {
  try {
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
  try {
    localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
  void clearSessionFromIndexedDB();
}

async function clearAllBrowserAuthAndWorkspaceStorage(): Promise<void> {
  const localKeysToRemove = [
    SESSION_STORAGE_KEY,
    STORAGE_KEY,
    STORAGE_META_KEY,
    ACCOUNTS_STORAGE_KEY,
    ACCOUNTS_SYNC_META_KEY,
    WORKSPACE_INITIALIZED_KEY,
    PENDING_SERVER_DELETES_KEY,
    PENDING_CLOUD_DELETES_KEY,
    'ramj_media_in_idb_v1',
    'ramj_deleted_notification_ids_v1',
    'ra_cendekia_nusantara_state_meta_v1',
  ];
  try {
    for (const k of localKeysToRemove) {
      localStorage.removeItem(k);
    }
  } catch {
    // ignore storage errors
  }
  try {
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
    for (let i = sessionStorage.length - 1; i >= 0; i -= 1) {
      const key = sessionStorage.key(i);
      if (key && (key.startsWith('ra_cendekia_nusantara_') || key.startsWith('ramj_') || key.startsWith('ra_mj_'))) {
        sessionStorage.removeItem(key);
      }
    }
  } catch {
    // ignore storage errors
  }
  resetSupabaseSyncCache();
  await clearAllWorkspaceDataFromIndexedDB().catch(() => undefined);
}

function loadStoredSession(): AuthSession | null {
  try {
    const localSession = parseStoredSession(localStorage.getItem(SESSION_STORAGE_KEY));
    if (localSession) return localSession;
  } catch {
    // ignore storage errors
  }
  try {
    const tabSession = parseStoredSession(sessionStorage.getItem(SESSION_STORAGE_KEY));
    if (tabSession) return tabSession;
  } catch {
    // ignore storage errors
  }
  return null;
}

function loadStoredAccounts(): UserAccount[] {
  // Never preload account directory when unauthenticated
  if (!loadStoredSession()) {
    return [];
  }
  try {
    const raw = localStorage.getItem(ACCOUNTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as UserAccount[];
    return Array.isArray(parsed) ? stripLegacyDemoAccounts(parsed) : [];
  } catch {
    return [];
  }
}

function derivePortalFromRole(role: UserRole): PortalMode {
  if (role === 'wali') return 'wali';
  if (role === 'guru') return 'guru';
  if (role === 'staf') return 'staf';
  return 'yayasan';
}

function normalizeDomainValue<K extends DomainKey>(
  domainKey: K,
  value: PersistedState[K]
): PersistedState[K] {
  const cleaned = stripLegacyDemoDataFromDomain(domainKey, value);
  if (domainKey === 'bills' && Array.isArray(cleaned)) {
    return (cleaned as BillItem[]).map(normalizeLegacyBill) as PersistedState[K];
  }
  if (domainKey === 'receipts' && Array.isArray(cleaned)) {
    return (cleaned as DigitalReceipt[]).map((r) => ({
      ...r,
      paymentMethod: normalizeLegacyMethod(r.paymentMethod) ?? 'Transfer Bank Mandiri',
    })) as PersistedState[K];
  }
  if (domainKey === 'attendance' && Array.isArray(cleaned)) {
    return dedupeAttendanceRecords(
      (cleaned as AttendanceRecord[]).map(ensureWeeklyLog)
    ) as PersistedState[K];
  }
  if (domainKey === 'managementPhotos') {
    return (cleaned && typeof cleaned === 'object' ? cleaned : {}) as PersistedState[K];
  }
  return cleaned;
}

export const SchoolProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [accounts, setAccounts] = useState<UserAccount[]>(loadStoredAccounts);
  const [accountsReady, setAccountsReady] = useState<boolean>(() => loadStoredAccounts().length > 0);
  const [currentSession, setCurrentSession] = useState<AuthSession | null>(loadStoredSession);
  // Brand-new users & QR visitors have no stored session -> instant Portal Login.
  // Returning persistent users enter immediately from local cache while live server/Firebase verification
  // runs in the background (and revokes immediately on 401/403/deactivated).
  const [authChecking, setAuthChecking] = useState<boolean>(() => {
    const stored = loadStoredSession();
    if (!stored) return false;
    if (stored.accountId.startsWith('demo-')) return true;
    return stored.persistInBrowser === false;
  });
  const [portalMode, setPortalMode] = useState<PortalMode>(() => {
    const sess = loadStoredSession();
    return sess ? derivePortalFromRole(sess.role) : 'wali';
  });
  const [yayasanRole, setYayasanRole] = useState<YayasanRole>(() => {
    const sess = loadStoredSession();
    if (
      sess &&
      (sess.role === 'pembina' ||
        sess.role === 'bendahara' ||
        sess.role === 'bendahara_ra' ||
        sess.role === 'bendahara_tpa' ||
        sess.role === 'admin' ||
        sess.role === 'kepala_tpa')
    ) {
      return sess.role;
    }
    return 'pembina';
  });
  const [selectedChildId, setSelectedChildId] = useState<string>(() => {
    const sess = loadStoredSession();
    return sess?.studentIds?.[0] || '';
  });
  const [selectedTeacherClass, setSelectedTeacherClass] = useState<ClassGroup>(() => {
    const sess = loadStoredSession();
    return sess?.classGroup || 'RA B1';
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [notifications, setNotifications] = useState<SchoolNotification[]>([]);
  const [supabaseAuthReadyTick, setSupabaseAuthReadyTick] = useState<number>(0);
  const deletedNotificationIdsRef = useRef<Set<string>>(
    (() => {
      try {
        const raw = localStorage.getItem('ramj_deleted_notification_ids_v1');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            return new Set<string>(
              parsed.filter((id): id is string => typeof id === 'string')
            );
          }
        }
      } catch {
        // ignore storage errors
      }
      return new Set<string>();
    })()
  );

  const rememberDeletedNotificationIds = useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    let changed = false;
    for (const id of ids) {
      if (id && !deletedNotificationIdsRef.current.has(id)) {
        deletedNotificationIdsRef.current.add(id);
        changed = true;
      }
    }
    if (!changed) return;
    const arr = Array.from(deletedNotificationIdsRef.current).slice(-500);
    deletedNotificationIdsRef.current = new Set(arr);
    try {
      localStorage.setItem('ramj_deleted_notification_ids_v1', JSON.stringify(arr));
    } catch {
      // ignore quota errors
    }
  }, []);

  const deletedAnnouncementIdsRef = useRef<Set<string>>(
    (() => {
      try {
        // Clear legacy v1 key which could contain false-positive diff-inferred tombstones
        localStorage.removeItem('ramj_deleted_announcement_ids_v1');
        const raw = localStorage.getItem('ramj_deleted_announcement_ids_v2');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            const ids = parsed.filter(
              (id): id is string => typeof id === 'string' && id.trim().length > 0
            );
            if (ids.length > 0) {
              registerDeletedAnnouncementIdsForSupabase(ids);
            }
            return new Set<string>(ids);
          }
        }
      } catch {
        // ignore storage errors
      }
      return new Set<string>();
    })()
  );

  const localSessionDeletedAnnIdsRef = useRef<Set<string>>(new Set());
  const localSessionDeletedCalIdsRef = useRef<Set<string>>(new Set());

  const rememberDeletedAnnouncementIds = useCallback((ids: string[], fromUserAction = false) => {
    if (!Array.isArray(ids) || ids.length === 0) return;
    let changed = false;
    for (const rawId of ids) {
      const id = typeof rawId === 'string' ? rawId.trim() : '';
      if (!id) continue;
      if (fromUserAction) {
        localSessionDeletedAnnIdsRef.current.add(id);
      }
      if (!deletedAnnouncementIdsRef.current.has(id)) {
        deletedAnnouncementIdsRef.current.add(id);
        changed = true;
      }
    }
    if (!changed) return;
    const arr = Array.from(deletedAnnouncementIdsRef.current).slice(-500);
    deletedAnnouncementIdsRef.current = new Set(arr);
    registerDeletedAnnouncementIdsForSupabase(arr);
    try {
      localStorage.setItem('ramj_deleted_announcement_ids_v2', JSON.stringify(arr));
    } catch {
      // ignore quota errors
    }
  }, []);

  const pruneDeletedAnnouncementIds = useCallback((activeIds: string[]): boolean => {
    if (!Array.isArray(activeIds) || activeIds.length === 0) return false;
    let changed = false;
    for (const rawId of activeIds) {
      const id = typeof rawId === 'string' ? rawId.trim() : '';
      if (!id || localSessionDeletedAnnIdsRef.current.has(id)) continue;
      if (deletedAnnouncementIdsRef.current.delete(id)) {
        changed = true;
      }
    }
    if (!changed) return false;
    const arr = Array.from(deletedAnnouncementIdsRef.current).slice(-500);
    pruneDeletedTombstonesForSupabase('announcements', activeIds, localSessionDeletedAnnIdsRef.current);
    try {
      localStorage.setItem('ramj_deleted_announcement_ids_v2', JSON.stringify(arr));
    } catch {
      // ignore quota errors
    }
    return true;
  }, []);

  const syncDeletedAnnouncementIdsFromRemote = useCallback((remoteIds: string[]) => {
    if (!Array.isArray(remoteIds)) return;
    const merged = new Set<string>(localSessionDeletedAnnIdsRef.current);
    for (const rawId of remoteIds) {
      const id = typeof rawId === 'string' ? rawId.trim() : '';
      if (id) merged.add(id);
    }
    const nextArr = Array.from(merged).slice(-500);
    const prevArr = Array.from(deletedAnnouncementIdsRef.current);
    const unchanged =
      nextArr.length === prevArr.length && nextArr.every((id) => deletedAnnouncementIdsRef.current.has(id));
    if (unchanged) return;
    deletedAnnouncementIdsRef.current = new Set(nextArr);
    replaceDeletedAnnouncementIdsForSupabase(nextArr);
    try {
      localStorage.setItem('ramj_deleted_announcement_ids_v2', JSON.stringify(nextArr));
    } catch {
      // ignore quota errors
    }
  }, []);

  const deletedCalendarIdsRef = useRef<Set<string>>(
    (() => {
      try {
        // Clear legacy v1 key which could contain false-positive diff-inferred tombstones
        localStorage.removeItem('ramj_deleted_calendar_ids_v1');
        const raw = localStorage.getItem('ramj_deleted_calendar_ids_v2');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            const ids = parsed.filter(
              (id): id is string => typeof id === 'string' && id.trim().length > 0
            );
            if (ids.length > 0) {
              registerDeletedCalendarIdsForSupabase(ids);
            }
            return new Set<string>(ids);
          }
        }
      } catch {
        // ignore storage errors
      }
      return new Set<string>();
    })()
  );

  const rememberDeletedCalendarIds = useCallback((ids: string[], fromUserAction = false) => {
    if (!Array.isArray(ids) || ids.length === 0) return;
    let changed = false;
    for (const rawId of ids) {
      const id = typeof rawId === 'string' ? rawId.trim() : '';
      if (!id) continue;
      if (fromUserAction) {
        localSessionDeletedCalIdsRef.current.add(id);
      }
      if (!deletedCalendarIdsRef.current.has(id)) {
        deletedCalendarIdsRef.current.add(id);
        changed = true;
      }
    }
    if (!changed) return;
    const arr = Array.from(deletedCalendarIdsRef.current).slice(-500);
    deletedCalendarIdsRef.current = new Set(arr);
    registerDeletedCalendarIdsForSupabase(arr);
    try {
      localStorage.setItem('ramj_deleted_calendar_ids_v2', JSON.stringify(arr));
    } catch {
      // ignore quota errors
    }
  }, []);

  const syncDeletedCalendarIdsFromRemote = useCallback((remoteIds: string[]) => {
    if (!Array.isArray(remoteIds)) return;
    // Strict monotonic union: keep all previously deleted calendar IDs + remote deleted IDs
    const merged = new Set<string>([
      ...Array.from(deletedCalendarIdsRef.current),
      ...Array.from(localSessionDeletedCalIdsRef.current),
    ]);
    for (const rawId of remoteIds) {
      const id = typeof rawId === 'string' ? rawId.trim() : '';
      if (id) merged.add(id);
    }
    const nextArr = Array.from(merged).slice(-500);
    const prevArr = Array.from(deletedCalendarIdsRef.current);
    const unchanged =
      nextArr.length === prevArr.length && nextArr.every((id) => deletedCalendarIdsRef.current.has(id));
    if (unchanged) return;
    deletedCalendarIdsRef.current = new Set(nextArr);
    registerDeletedCalendarIdsForSupabase(nextArr);
    try {
      localStorage.setItem('ramj_deleted_calendar_ids_v2', JSON.stringify(nextArr));
    } catch {
      // ignore quota errors
    }
  }, []);

  interface PendingSupabaseCalendarQueue {
    upsertedEvents: Record<string, AcademicCalendarEvent>;
    deletedIds: string[];
    actorLabel: string;
    updatedAtMs: number;
  }

  const PENDING_SUPABASE_CALENDAR_QUEUE_KEY = 'ramj_pending_supa_calendar_v1';

  const hasPendingCalendarQueueItems = useCallback(
    (queue: PendingSupabaseCalendarQueue | null | undefined): boolean => {
      if (!queue) return false;
      return (
        Object.keys(queue.upsertedEvents || {}).length > 0 ||
        (Array.isArray(queue.deletedIds) && queue.deletedIds.length > 0)
      );
    },
    []
  );

  const pendingCalendarQueueRef = useRef<PendingSupabaseCalendarQueue | null>(
    (() => {
      try {
        const raw = localStorage.getItem(PENDING_SUPABASE_CALENDAR_QUEUE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as Partial<PendingSupabaseCalendarQueue>;
        const upsertedEvents: Record<string, AcademicCalendarEvent> = {};
        if (parsed.upsertedEvents && typeof parsed.upsertedEvents === 'object') {
          for (const [k, ev] of Object.entries(parsed.upsertedEvents)) {
            if (ev && typeof ev === 'object' && typeof ev.id === 'string' && ev.id.trim()) {
              upsertedEvents[k] = ev as AcademicCalendarEvent;
            }
          }
        }
        const deletedIds = Array.isArray(parsed.deletedIds)
          ? parsed.deletedIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
          : [];
        if (Object.keys(upsertedEvents).length === 0 && deletedIds.length === 0) {
          return null;
        }
        return {
          upsertedEvents,
          deletedIds,
          actorLabel: typeof parsed.actorLabel === 'string' && parsed.actorLabel ? parsed.actorLabel : 'Admin Cendekia Nusantara',
          updatedAtMs: typeof parsed.updatedAtMs === 'number' ? parsed.updatedAtMs : Date.now(),
        };
      } catch {
        return null;
      }
    })()
  );

  const persistPendingCalendarQueue = useCallback(
    (queue: PendingSupabaseCalendarQueue | null) => {
      const normalized = queue && hasPendingCalendarQueueItems(queue) ? queue : null;
      pendingCalendarQueueRef.current = normalized;
      try {
        if (normalized) {
          localStorage.setItem(PENDING_SUPABASE_CALENDAR_QUEUE_KEY, JSON.stringify(normalized));
        } else {
          localStorage.removeItem(PENDING_SUPABASE_CALENDAR_QUEUE_KEY);
        }
      } catch {
        // ignore quota errors
      }
    },
    [hasPendingCalendarQueueItems]
  );

  const enqueuePendingCalendarUpsert = useCallback(
    (ev: AcademicCalendarEvent, actorLabel: string) => {
      if (!ev?.id) return;
      const prev = pendingCalendarQueueRef.current;
      const nextUpserts: Record<string, AcademicCalendarEvent> = {
        ...(prev?.upsertedEvents || {}),
        [ev.id]: ev,
      };
      const nextDeleted = (prev?.deletedIds || []).filter((id) => id !== ev.id);
      persistPendingCalendarQueue({
        upsertedEvents: nextUpserts,
        deletedIds: nextDeleted,
        actorLabel: actorLabel || prev?.actorLabel || 'Admin Cendekia Nusantara',
        updatedAtMs: Date.now(),
      });
    },
    [persistPendingCalendarQueue]
  );

  const enqueuePendingCalendarDelete = useCallback(
    (id: string, actorLabel: string) => {
      const cleanId = typeof id === 'string' ? id.trim() : '';
      if (!cleanId) return;
      const prev = pendingCalendarQueueRef.current;
      const nextUpserts: Record<string, AcademicCalendarEvent> = {
        ...(prev?.upsertedEvents || {}),
      };
      delete nextUpserts[cleanId];
      const nextDeleted = Array.from(new Set([...(prev?.deletedIds || []), cleanId])).slice(-500);
      persistPendingCalendarQueue({
        upsertedEvents: nextUpserts,
        deletedIds: nextDeleted,
        actorLabel: actorLabel || prev?.actorLabel || 'Admin Cendekia Nusantara',
        updatedAtMs: Date.now(),
      });
    },
    [persistPendingCalendarQueue]
  );

  const mergePendingCalendarQueueIntoList = useCallback(
    (
      baseList: AcademicCalendarEvent[],
      queue: PendingSupabaseCalendarQueue | null,
      deletedSet: Set<string>
    ): { merged: AcademicCalendarEvent[]; stillPending: boolean } => {
      const cleanBase = Array.isArray(baseList) ? baseList : [];
      if (!queue || !hasPendingCalendarQueueItems(queue)) {
        return { merged: cleanBase, stillPending: false };
      }
      const pendingDelSet = new Set<string>(queue.deletedIds);
      const baseById = new Map<string, AcademicCalendarEvent>();
      let stillPending = false;

      for (const ev of cleanBase) {
        if (!ev?.id) continue;
        if (pendingDelSet.has(ev.id)) {
          stillPending = true;
          continue;
        }
        if (deletedSet.has(ev.id)) continue;
        baseById.set(ev.id, ev);
      }

      for (const pendingEv of Object.values(queue.upsertedEvents)) {
        if (!pendingEv?.id || deletedSet.has(pendingEv.id) || pendingDelSet.has(pendingEv.id)) {
          continue;
        }
        const remoteMatch = baseById.get(pendingEv.id);
        if (!remoteMatch || computeStableSignature(remoteMatch) !== computeStableSignature(pendingEv)) {
          stillPending = true;
        }
        baseById.set(pendingEv.id, pendingEv);
      }

      const merged = Array.from(baseById.values()).sort((a, b) =>
        (a.startDate || '').localeCompare(b.startDate || '')
      );
      return { merged, stillPending };
    },
    [hasPendingCalendarQueueItems]
  );

  interface PendingSupabaseAnnouncementQueue {
    upsertedAnnouncements: Record<string, Announcement>;
    deletedIds: string[];
    actorLabel: string;
    updatedAtMs: number;
  }

  const PENDING_SUPABASE_ANNOUNCEMENT_QUEUE_KEY = 'ramj_pending_supa_announcements_v1';

  const hasPendingAnnouncementQueueItems = useCallback(
    (queue: PendingSupabaseAnnouncementQueue | null | undefined): boolean => {
      if (!queue) return false;
      return (
        Object.keys(queue.upsertedAnnouncements || {}).length > 0 ||
        (Array.isArray(queue.deletedIds) && queue.deletedIds.length > 0)
      );
    },
    []
  );

  const pendingAnnouncementQueueRef = useRef<PendingSupabaseAnnouncementQueue | null>(
    (() => {
      try {
        const raw = localStorage.getItem(PENDING_SUPABASE_ANNOUNCEMENT_QUEUE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as Partial<PendingSupabaseAnnouncementQueue>;
        const upsertedAnnouncements: Record<string, Announcement> = {};
        if (parsed.upsertedAnnouncements && typeof parsed.upsertedAnnouncements === 'object') {
          for (const [k, ann] of Object.entries(parsed.upsertedAnnouncements)) {
            if (ann && typeof ann === 'object' && typeof ann.id === 'string' && ann.id.trim()) {
              upsertedAnnouncements[k] = ann as Announcement;
            }
          }
        }
        const deletedIds = Array.isArray(parsed.deletedIds)
          ? parsed.deletedIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
          : [];
        if (Object.keys(upsertedAnnouncements).length === 0 && deletedIds.length === 0) {
          return null;
        }
        return {
          upsertedAnnouncements,
          deletedIds,
          actorLabel: typeof parsed.actorLabel === 'string' && parsed.actorLabel ? parsed.actorLabel : 'Admin Yayasan',
          updatedAtMs: typeof parsed.updatedAtMs === 'number' ? parsed.updatedAtMs : Date.now(),
        };
      } catch {
        return null;
      }
    })()
  );

  const persistPendingAnnouncementQueue = useCallback(
    (queue: PendingSupabaseAnnouncementQueue | null) => {
      const normalized = queue && hasPendingAnnouncementQueueItems(queue) ? queue : null;
      pendingAnnouncementQueueRef.current = normalized;
      try {
        if (normalized) {
          localStorage.setItem(PENDING_SUPABASE_ANNOUNCEMENT_QUEUE_KEY, JSON.stringify(normalized));
        } else {
          localStorage.removeItem(PENDING_SUPABASE_ANNOUNCEMENT_QUEUE_KEY);
        }
      } catch {
        // ignore quota errors
      }
    },
    [hasPendingAnnouncementQueueItems]
  );

  const enqueuePendingAnnouncementUpsert = useCallback(
    (ann: Announcement, actorLabel: string) => {
      if (!ann?.id) return;
      const prev = pendingAnnouncementQueueRef.current;
      const nextUpserts: Record<string, Announcement> = {
        ...(prev?.upsertedAnnouncements || {}),
        [ann.id]: ann,
      };
      const nextDeleted = (prev?.deletedIds || []).filter((id) => id !== ann.id);
      persistPendingAnnouncementQueue({
        upsertedAnnouncements: nextUpserts,
        deletedIds: nextDeleted,
        actorLabel: actorLabel || prev?.actorLabel || 'Admin Yayasan',
        updatedAtMs: Date.now(),
      });
    },
    [persistPendingAnnouncementQueue]
  );

  const enqueuePendingAnnouncementDelete = useCallback(
    (id: string, actorLabel: string) => {
      const cleanId = typeof id === 'string' ? id.trim() : '';
      if (!cleanId) return;
      const prev = pendingAnnouncementQueueRef.current;
      const nextUpserts: Record<string, Announcement> = {
        ...(prev?.upsertedAnnouncements || {}),
      };
      delete nextUpserts[cleanId];
      const nextDeleted = Array.from(new Set([...(prev?.deletedIds || []), cleanId])).slice(-500);
      persistPendingAnnouncementQueue({
        upsertedAnnouncements: nextUpserts,
        deletedIds: nextDeleted,
        actorLabel: actorLabel || prev?.actorLabel || 'Admin Yayasan',
        updatedAtMs: Date.now(),
      });
    },
    [persistPendingAnnouncementQueue]
  );

  const mergePendingAnnouncementQueueIntoList = useCallback(
    (
      baseList: Announcement[],
      queue: PendingSupabaseAnnouncementQueue | null,
      deletedSet: Set<string>
    ): { merged: Announcement[]; stillPending: boolean } => {
      const cleanBase = Array.isArray(baseList) ? baseList : [];
      if (!queue || !hasPendingAnnouncementQueueItems(queue)) {
        return { merged: cleanBase, stillPending: false };
      }
      const pendingDelSet = new Set<string>(queue.deletedIds);
      const baseById = new Map<string, Announcement>();
      let stillPending = false;

      for (const ann of cleanBase) {
        if (!ann?.id) continue;
        if (pendingDelSet.has(ann.id)) {
          stillPending = true;
          continue;
        }
        if (deletedSet.has(ann.id)) continue;
        baseById.set(ann.id, ann);
      }

      for (const pendingAnn of Object.values(queue.upsertedAnnouncements)) {
        if (!pendingAnn?.id || deletedSet.has(pendingAnn.id) || pendingDelSet.has(pendingAnn.id)) {
          continue;
        }
        const remoteMatch = baseById.get(pendingAnn.id);
        if (!remoteMatch || computeStableSignature(remoteMatch) !== computeStableSignature(pendingAnn)) {
          stillPending = true;
        }
        baseById.set(pendingAnn.id, pendingAnn);
      }

      const merged = Array.from(baseById.values()).sort((a, b) => {
        const cmp = (b.date || '').localeCompare(a.date || '');
        return cmp !== 0 ? cmp : (b.id || '').localeCompare(a.id || '');
      });
      return { merged, stillPending };
    },
    [hasPendingAnnouncementQueueItems]
  );

  const stateRef = useRef<PersistedState>(state);
  stateRef.current = state;
  const accountsRef = useRef<UserAccount[]>(accounts);
  accountsRef.current = accounts;
  const currentSessionRef = useRef<AuthSession | null>(currentSession);
  currentSessionRef.current = currentSession;
  const notificationsRef = useRef<SchoolNotification[]>(notifications);
  notificationsRef.current = notifications;
  const explicitlyLoggedOutRef = useRef<boolean>(false);
  const idbHydratedRef = useRef<boolean>(false);
  const mediaVaultRef = useRef<{
    students: Map<string, string>;
    teachers: Map<string, string>;
    bills: Map<
      string,
      {
        transferProofImage: string;
        transferProofFileName?: string;
        transferSenderName?: string;
      }
    >;
    managementPhotos: Record<string, string>;
  }>({
    students: new Map(),
    teachers: new Map(),
    bills: new Map(),
    managementPhotos: {},
  });
  const explicitDeletedMediaKeysRef = useRef<Set<string>>(new Set());

  const recordMediaIntoVault = useCallback((domainKey: DomainKey, value: unknown) => {
    if (!value) return;
    if (domainKey === 'managementPhotos' && typeof value === 'object' && !Array.isArray(value)) {
      for (const [slot, url] of Object.entries(value as Record<string, unknown>)) {
        if (typeof url === 'string' && url.length > 0) {
          mediaVaultRef.current.managementPhotos[slot] = url;
          explicitDeletedMediaKeysRef.current.delete(`photo:${slot}`);
          explicitDeletedMediaKeysRef.current.delete(slot);
        }
      }
      return;
    }
    if (!Array.isArray(value)) return;
    if (domainKey === 'students') {
      for (const item of value) {
        if (!item || typeof item !== 'object') continue;
        const rec = item as { id?: string; photoUrl?: string };
        if (rec.id && typeof rec.photoUrl === 'string' && rec.photoUrl.length > 0) {
          mediaVaultRef.current.students.set(rec.id, rec.photoUrl);
          explicitDeletedMediaKeysRef.current.delete(`photo:${rec.id}`);
        }
      }
      return;
    }
    if (domainKey === 'teachers') {
      for (const item of value) {
        if (!item || typeof item !== 'object') continue;
        const rec = item as { id?: string; photoUrl?: string };
        if (rec.id && typeof rec.photoUrl === 'string' && rec.photoUrl.length > 0) {
          mediaVaultRef.current.teachers.set(rec.id, rec.photoUrl);
          explicitDeletedMediaKeysRef.current.delete(`photo:${rec.id}`);
        }
      }
      return;
    }
    if (domainKey === 'bills') {
      for (const item of value) {
        if (!item || typeof item !== 'object') continue;
        const rec = item as {
          id?: string;
          transferProofImage?: string;
          transferProofFileName?: string;
          transferSenderName?: string;
        };
        if (
          rec.id &&
          typeof rec.transferProofImage === 'string' &&
          rec.transferProofImage.length > 0
        ) {
          mediaVaultRef.current.bills.set(rec.id, {
            transferProofImage: rec.transferProofImage,
            transferProofFileName: rec.transferProofFileName,
            transferSenderName: rec.transferSenderName,
          });
          explicitDeletedMediaKeysRef.current.delete(`proof:${rec.id}`);
        }
      }
    }
  }, []);

  const reattachProtectedMedia = useCallback(
    <K extends DomainKey>(
      domainKey: K,
      incomingValue: PersistedState[K],
      explicitDeletedMediaKeys?: Iterable<string>
    ): PersistedState[K] => {
      if (
        domainKey !== 'students' &&
        domainKey !== 'teachers' &&
        domainKey !== 'bills' &&
        domainKey !== 'managementPhotos'
      ) {
        return incomingValue;
      }

      const deletedMediaSet = new Set<string>(Array.from(explicitDeletedMediaKeysRef.current));
      if (explicitDeletedMediaKeys) {
        for (const k of explicitDeletedMediaKeys) {
          if (k) deletedMediaSet.add(k);
        }
      }
      for (const k of pendingServerDeletesRef.current[domainKey] || []) {
        if (k.startsWith('photo:') || k.startsWith('proof:')) deletedMediaSet.add(k);
      }
      for (const k of pendingCloudDeletesRef.current[domainKey] || []) {
        if (k.startsWith('photo:') || k.startsWith('proof:')) deletedMediaSet.add(k);
      }

      if (domainKey === 'managementPhotos') {
        const incomingObj =
          incomingValue && typeof incomingValue === 'object' && !Array.isArray(incomingValue)
            ? (incomingValue as Record<string, string | undefined>)
            : {};
        const curObj = (stateRef.current.managementPhotos || {}) as Record<
          string,
          string | undefined
        >;
        const vaultObj = mediaVaultRef.current.managementPhotos;
        const merged: Record<string, string | undefined> = { ...incomingObj };
        let changed = false;

        const allSlots = new Set<string>([
          ...Object.keys(vaultObj),
          ...Object.keys(curObj),
        ]);
        for (const slot of allSlots) {
          if (merged[slot]) continue;
          if (deletedMediaSet.has(`photo:${slot}`) || deletedMediaSet.has(slot)) continue;
          const fallbackUrl = curObj[slot] || vaultObj[slot];
          if (typeof fallbackUrl === 'string' && fallbackUrl.length > 0) {
            merged[slot] = fallbackUrl;
            changed = true;
          }
        }
        return (changed ? merged : incomingValue) as PersistedState[K];
      }

      if (!Array.isArray(incomingValue)) return incomingValue;

      if (domainKey === 'students' || domainKey === 'teachers') {
        const curPhotoById = new Map<string, string>();
        const curList = stateRef.current[domainKey] as Array<{ id?: string; photoUrl?: string }>;
        for (const rec of curList || []) {
          if (rec?.id && typeof rec.photoUrl === 'string' && rec.photoUrl.length > 0) {
            curPhotoById.set(rec.id, rec.photoUrl);
          }
        }
        const vaultMap =
          domainKey === 'students'
            ? mediaVaultRef.current.students
            : mediaVaultRef.current.teachers;
        let changed = false;
        const patched = (incomingValue as unknown as Array<Record<string, unknown>>).map((item) => {
          const id = typeof item?.id === 'string' ? item.id : '';
          if (!id) return item;
          if (typeof item.photoUrl === 'string' && item.photoUrl.length > 0) return item;
          if (deletedMediaSet.has(`photo:${id}`)) return item;
          const fallbackUrl = curPhotoById.get(id) || vaultMap.get(id);
          if (fallbackUrl) {
            changed = true;
            return { ...item, photoUrl: fallbackUrl };
          }
          return item;
        });
        return (changed ? patched : incomingValue) as unknown as PersistedState[K];
      }

      if (domainKey === 'bills') {
        const curProofById = new Map<
          string,
          {
            transferProofImage: string;
            transferProofFileName?: string;
            transferSenderName?: string;
          }
        >();
        for (const b of stateRef.current.bills || []) {
          if (b?.id && typeof b.transferProofImage === 'string' && b.transferProofImage.length > 0) {
            curProofById.set(b.id, {
              transferProofImage: b.transferProofImage,
              transferProofFileName: b.transferProofFileName,
              transferSenderName: b.transferSenderName,
            });
          }
        }
        let changed = false;
        const patched = (incomingValue as unknown as Array<Record<string, unknown>>).map((item) => {
          const id = typeof item?.id === 'string' ? item.id : '';
          if (!id) return item;
          if (
            typeof item.transferProofImage === 'string' &&
            item.transferProofImage.length > 0
          ) {
            return item;
          }
          if (deletedMediaSet.has(`proof:${id}`)) return item;
          const status = typeof item.status === 'string' ? item.status : '';
          if (
            status === 'Belum Lunas' ||
            status === 'Bayar Tunai di Kantor (Menunggu Pelunasan)'
          ) {
            return item;
          }
          const fallbackProof = curProofById.get(id) || mediaVaultRef.current.bills.get(id);
          if (fallbackProof?.transferProofImage) {
            changed = true;
            return {
              ...item,
              transferProofImage: fallbackProof.transferProofImage,
              ...(!item.transferProofFileName && fallbackProof.transferProofFileName
                ? { transferProofFileName: fallbackProof.transferProofFileName }
                : {}),
              ...(!item.transferSenderName && fallbackProof.transferSenderName
                ? { transferSenderName: fallbackProof.transferSenderName }
                : {}),
            };
          }
          return item;
        });
        return (changed ? patched : incomingValue) as unknown as PersistedState[K];
      }

      return incomingValue;
    },
    []
  );

  const findLinkedAnnouncementNotificationIds = useCallback(
    (sourceNotifications: SchoolNotification[], removedAnns: Announcement[]): string[] => {
      if (removedAnns.length === 0 || sourceNotifications.length === 0) return [];
      const removedAnnIds = new Set(removedAnns.map((a) => a.id));
      const removedTitles = new Set(
        removedAnns.map((a) => a.title.trim().toLowerCase()).filter(Boolean)
      );
      const removedCalTitles = new Set(
        removedAnns
          .map((a) =>
            a.title.startsWith('[Kalender Akademik] ')
              ? a.title.slice('[Kalender Akademik] '.length).trim().toLowerCase()
              : ''
          )
          .filter(Boolean)
      );

      const matchedIds: string[] = [];
      for (const n of sourceNotifications) {
        const isLinkedById =
          n.id.startsWith('notif-ann-') && removedAnnIds.has(n.id.slice('notif-ann-'.length));
        const normTitle = (n.title || '').trim().toLowerCase();
        const strippedPrefix = normTitle.startsWith('pengumuman sekolah:')
          ? normTitle.slice('pengumuman sekolah:'.length).trim()
          : normTitle;
        const isLinkedByTitle =
          n.category === 'pengumuman' &&
          (removedTitles.has(strippedPrefix) ||
            removedTitles.has(normTitle) ||
            (removedCalTitles.size > 0 &&
              Array.from(removedCalTitles).some((ct) => ct.length >= 4 && normTitle.includes(ct))));
        if (isLinkedById || isLinkedByTitle) {
          matchedIds.push(n.id);
        }
      }
      return matchedIds;
    },
    []
  );

  const lastSignatureRef = useRef<Record<DomainKey, string>>(
    (() => {
      const map = {} as Record<DomainKey, string>;
      for (const k of ALL_DOMAIN_KEYS) {
        map[k] = computeStableSignature(state[k]);
      }
      return map;
    })()
  );
  const domainMetaRef = useRef<Record<DomainKey, LocalDomainMeta>>(loadStoredDomainMeta());
  const serverMetaRef = useRef<Partial<Record<DomainKey, DomainVersionMeta>>>({});
  const serverAccountsUpdatedAtRef = useRef<string>('');
  const serverClockOffsetRef = useRef<number>(0);
  const firestoreUpdatedAtRef = useRef<Partial<Record<DomainKey, number>>>({});
  const lastFirestoreSigRef = useRef<Partial<Record<DomainKey, string>>>({});
  const cloudAccountsUpdatedAtRef = useRef<number>(0);
  const inFlightAccountsWriteRef = useRef<number>(0);
  const lastLocalAccountsMutationMsRef = useRef<number>(0);
  const inFlightCloudWritesRef = useRef<Partial<Record<DomainKey, number>>>({});
  const inFlightServerWritesRef = useRef<Partial<Record<DomainKey, number>>>({});
  const activeServerWriteLocksRef = useRef<Set<DomainKey>>(new Set());
  const pendingServerWritesRef = useRef<
    Map<
      DomainKey,
      {
        value: PersistedState[DomainKey];
        actorLabel: string;
        sourceUpdatedAtMs?: number;
        explicitDeletedIds: Set<string>;
        userInitiated?: boolean;
        resolvers: Array<(ok: boolean) => void>;
      }
    >
  >(new Map());
  const activeCloudWriteLocksRef = useRef<Set<DomainKey>>(new Set());
  const pendingCloudWritesRef = useRef<
    Map<
      DomainKey,
      {
        value: PersistedState[DomainKey];
        uid: string;
        allowDeletes: boolean;
        explicitDeletedIds: Set<string>;
        resolvers: Array<(ok: boolean) => void>;
      }
    >
  >(new Map());
  const pendingServerDeletesRef = useRef<Partial<Record<DomainKey, Set<string>>>>(
    loadStoredPendingDeletes(PENDING_SERVER_DELETES_KEY)
  );
  const pendingCloudDeletesRef = useRef<Partial<Record<DomainKey, Set<string>>>>(
    loadStoredPendingDeletes(PENDING_CLOUD_DELETES_KEY)
  );
  const firebaseSyncRef = useRef<{
    uid: string | null;
    isAdmin: boolean;
    isWorkspaceMember: boolean;
  }>({ uid: null, isAdmin: false, isWorkspaceMember: false });
  const accountsSyncMetaRef = useRef<LocalAccountsSyncMeta>(loadStoredAccountsSyncMeta());
  const realtimeHandleRef = useRef<ReturnType<typeof subscribeRealtimeEvents> | null>(null);
  const lastSyncErrorToastRef = useRef<number>(0);
  const cloudReachableRef = useRef<boolean>(
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );
  const cloudLatencyRef = useRef<number | null>(null);
  const cloudLastTestedAtRef = useRef<number | null>(null);
  const cloudLastMessageRef = useRef<string | null>(null);
  const cloudManualSyncingRef = useRef<boolean>(false);
  const supabaseCheckedRef = useRef<boolean>(false);
  const supabaseConnectedRef = useRef<boolean>(false);
  const supabaseCanReadRef = useRef<boolean>(false);
  const supabaseCanWriteRef = useRef<boolean>(false);
  const supabaseRealtimeActiveRef = useRef<boolean>(false);
  const supabaseActiveTableRef = useRef<string | null>(null);
  const supabaseLastSyncedAtRef = useRef<number>(0);
  const supabaseHydratedDomainsRef = useRef<Set<DomainKey>>(new Set());
  const supabaseInitialPullCompletedRef = useRef<boolean>(false);
  const supabaseUpdatedAtRef = useRef<Partial<Record<DomainKey, number>>>({});
  const supabaseAccountsHydratedRef = useRef<boolean>(false);
  const supabaseAccountsUpdatedAtRef = useRef<number>(0);
  const inFlightSupabaseWritesRef = useRef<Partial<Record<DomainKey, number>>>({});
  const pendingUserSupabaseWritesRef = useRef<
    Map<DomainKey, { actorLabel: string; explicitDeletedIds: string[] }>
  >(
    (() => {
      const map = new Map<DomainKey, { actorLabel: string; explicitDeletedIds: string[] }>();
      const q = pendingCalendarQueueRef.current;
      if (q && (Object.keys(q.upsertedEvents).length > 0 || q.deletedIds.length > 0)) {
        map.set('academicCalendar', {
          actorLabel: q.actorLabel,
          explicitDeletedIds: [...q.deletedIds],
        });
      }
      return map;
    })()
  );
  const pendingUserSupabaseAccountsWriteRef = useRef<{ actorLabel: string } | null>(null);
  const pendingUserSupabaseDeletedCalRef = useRef<{ actorLabel: string } | null>(null);
  const pendingUserSupabaseDeletedAnnRef = useRef<{ actorLabel: string } | null>(null);

  const computeCloudSyncInfo = useCallback((): CloudSyncInfo => {
    const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
    const supabaseConfigured = isSupabaseConfigured();
    const supabaseConnected = supabaseConfigured && supabaseConnectedRef.current;
    const rawQuotaResetAtMs = getFirestoreQuotaPauseUntilMs();
    const rawQuotaPaused = isFirestoreWriteQuotaPaused();
    const isFirebaseAuthConnected = Boolean(
      firebaseSyncRef.current.uid && firebaseSyncRef.current.isWorkspaceMember
    );
    const pendingDomains = ALL_DOMAIN_KEYS.filter(
      (k) => Boolean(domainMetaRef.current[k]?.dirtyCloud)
    );
    const pendingAccountsDirty = Boolean(accountsSyncMetaRef.current.dirtyCloud);
    const pendingChangesCount = pendingDomains.length + (pendingAccountsDirty ? 1 : 0);
    const inFlightAny =
      cloudManualSyncingRef.current ||
      ALL_DOMAIN_KEYS.some((k) => (inFlightCloudWritesRef.current[k] ?? 0) > 0);
    let lastSyncedAtMs = Math.max(
      supabaseLastSyncedAtRef.current || 0,
      cloudAccountsUpdatedAtRef.current || 0
    );
    for (const k of ALL_DOMAIN_KEYS) {
      const ts = firestoreUpdatedAtRef.current[k] || 0;
      if (ts > lastSyncedAtMs) lastSyncedAtMs = ts;
    }

    const primaryProvider: 'supabase' | 'firestore' = supabaseConfigured
      ? 'supabase'
      : 'firestore';

    let status: CloudConnectionStatus;
    let quotaPaused = false;
    let quotaResetAtMs = 0;

    if (supabaseConfigured) {
      // Supabase is the primary Cloud Database benchmark; suppress Firestore quota red warning
      if (!isOnline) {
        status = 'disconnected';
      } else if (supabaseConnected) {
        status = 'connected';
      } else if (supabaseCheckedRef.current) {
        status = 'disconnected';
      } else {
        // Optimistic while initial boot probe is running online
        status = 'connected';
      }
    } else {
      quotaPaused = rawQuotaPaused;
      quotaResetAtMs = rawQuotaResetAtMs;
      if (!isOnline || !cloudReachableRef.current) {
        status = 'disconnected';
      } else if (rawQuotaPaused) {
        status = 'quota_saver';
      } else {
        status = 'connected';
      }
    }

    return {
      primaryProvider,
      status,
      projectId: supabaseConfigured
        ? getSupabaseProjectRef() || FIREBASE_PROJECT_ID
        : FIREBASE_PROJECT_ID,
      databaseId: supabaseConfigured
        ? supabaseActiveTableRef.current || 'workspace_domains'
        : FIREBASE_DATABASE_ID,
      supabaseConfigured,
      supabaseConnected,
      supabaseCanRead: supabaseCanReadRef.current,
      supabaseCanWrite: supabaseCanWriteRef.current,
      supabaseRealtimeActive: supabaseRealtimeActiveRef.current,
      supabaseProjectRef: getSupabaseProjectRef(),
      supabaseUrl: getSupabaseUrl(),
      supabaseActiveTable: supabaseActiveTableRef.current,
      isOnline,
      isFirebaseAuthConnected,
      quotaPaused,
      quotaResetAtMs,
      pendingDomains,
      pendingAccountsDirty,
      pendingChangesCount,
      isSyncing: inFlightAny,
      lastSyncedAtMs,
      latencyMs: cloudLatencyRef.current,
      lastTestedAtMs: cloudLastTestedAtRef.current,
      lastMessage: cloudLastMessageRef.current,
    };
  }, []);

  const [cloudSyncInfo, setCloudSyncInfo] = useState<CloudSyncInfo>(() => computeCloudSyncInfo());
  const attendanceActiveTableRef = useRef<'absensi_harian' | 'workspace_domains' | 'local'>('local');
  const attendanceLastSyncedAtRef = useRef<number>(0);
  const attendanceRefreshingRef = useRef<boolean>(false);
  const attendanceLastMessageRef = useRef<string>('Memeriksa sinkronisasi absensi dengan Supabase...');

  const computeAttendanceSyncStatus = useCallback((): AttendanceSyncStatus => {
    const configured = isSupabaseConfigured();
    const hasPendingLocal = Boolean(
      domainMetaRef.current.attendance?.dirtyCloud ||
        pendingUserSupabaseWritesRef.current.has('attendance')
    );
    const connected = Boolean(
      configured &&
        (supabaseConnectedRef.current || attendanceActiveTableRef.current !== 'local')
    );
    const lastSyncedAtMs = Math.max(
      attendanceLastSyncedAtRef.current,
      supabaseUpdatedAtRef.current.attendance ?? 0,
      connected ? supabaseLastSyncedAtRef.current : 0
    );
    const supabaseSynced = Boolean(connected && !hasPendingLocal && lastSyncedAtMs > 0);
    const dataSource: 'supabase' | 'local' = connected ? 'supabase' : 'local';
    const activeTable: 'absensi_harian' | 'workspace_domains' | 'local' = connected
      ? attendanceActiveTableRef.current !== 'local'
        ? attendanceActiveTableRef.current
        : 'workspace_domains'
      : 'local';

    let message = attendanceLastMessageRef.current;
    if (!configured) {
      message = 'Konfigurasi Supabase belum aktif; data absensi tersimpan lokal di perangkat.';
    } else if (hasPendingLocal) {
      message = 'Ada perubahan absensi lokal yang belum tersinkronisasi ke Supabase.';
    } else if (supabaseSynced) {
      message = `Data absensi siswa/santri tersinkronisasi dengan Supabase (${activeTable}).`;
    } else if (!connected) {
      message = 'Menampilkan data lokal sementara; klik Muat Ulang untuk menyinkronkan ke Supabase.';
    }

    return {
      supabaseConfigured: configured,
      supabaseSynced,
      hasPendingLocal,
      dataSource,
      activeTable,
      lastSyncedAtMs,
      isRefreshing: attendanceRefreshingRef.current,
      message,
    };
  }, []);

  const [attendanceSyncStatus, setAttendanceSyncStatus] = useState<AttendanceSyncStatus>(() =>
    computeAttendanceSyncStatus()
  );

  const refreshCloudSyncInfo = useCallback(() => {
    setCloudSyncInfo(computeCloudSyncInfo());
    setAttendanceSyncStatus(computeAttendanceSyncStatus());
  }, [computeAttendanceSyncStatus, computeCloudSyncInfo]);

  useEffect(() => {
    const runSupabaseProbe = async () => {
      if (!isSupabaseConfigured()) return;
      const res = await testSupabaseConnection();
      supabaseCheckedRef.current = true;
      supabaseConnectedRef.current = res.connected;
      supabaseCanReadRef.current = res.canRead;
      supabaseCanWriteRef.current = res.canWrite;
      supabaseRealtimeActiveRef.current = res.realtimeActive;
      supabaseActiveTableRef.current = res.activeTable;
      cloudReachableRef.current = res.connected;
      cloudLatencyRef.current = res.latencyMs;
      cloudLastTestedAtRef.current = res.checkedAtMs;
      cloudLastMessageRef.current = res.message;
      if (res.connected) {
        supabaseLastSyncedAtRef.current = Math.max(
          supabaseLastSyncedAtRef.current,
          Date.now()
        );
      }
      refreshCloudSyncInfo();
    };

    const bootProbeTimer = window.setTimeout(() => {
      if (currentSessionRef.current && !currentSessionRef.current.accountId.startsWith('demo-')) {
        void runSupabaseProbe();
      }
    }, 900);

    const handleOnline = () => {
      cloudReachableRef.current = true;
      refreshCloudSyncInfo();
      if (
        isSupabaseConfigured() &&
        currentSessionRef.current &&
        !currentSessionRef.current.accountId.startsWith('demo-')
      ) {
        void runSupabaseProbe();
      }
    };
    const handleOffline = () => {
      cloudReachableRef.current = false;
      supabaseConnectedRef.current = false;
      cloudLastMessageRef.current = 'Perangkat sedang offline. Periksa koneksi internet.';
      refreshCloudSyncInfo();
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    const unsubQuota = subscribeFirestoreQuotaChange(() => {
      if (!isSupabaseConfigured() || !supabaseConnectedRef.current) {
        cloudLastMessageRef.current =
          'Mode Hemat Kuota aktif karena batas tulis harian Firestore tercapai (reset otomatis pukul 15.00 WIB).';
      }
      refreshCloudSyncInfo();
    });
    const timer = window.setInterval(() => {
      refreshCloudSyncInfo();
    }, 60_000);
    return () => {
      window.clearTimeout(bootProbeTimer);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      unsubQuota();
      window.clearInterval(timer);
    };
  }, [refreshCloudSyncInfo]);

  const hasAuthenticatedSession = Boolean(
    currentSession && !authChecking && !currentSession.accountId.startsWith('demo-')
  );

  const resetWorkspaceMemoryOnUnauth = useCallback(async () => {
    currentSessionRef.current = null;
    setCurrentSession(null);
    setAuthChecking(false);
    setPortalMode('wali');
    setYayasanRole('admin');
    setSelectedChildId('');
    // Di Mode Demo Lokal: logout hanya menghapus sesi aktif, TIDAK menghapus data simulasi yang telah diedit
    try {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
      window.history.replaceState(null, '', '/login');
    }
  }, []);

  useEffect(() => {
    if (!hasAuthenticatedSession) return;
    let cancelled = false;
    let isWorkspaceInitialized = false;
    try {
      isWorkspaceInitialized = localStorage.getItem(WORKSPACE_INITIALIZED_KEY) === '1';
    } catch {
      // ignore storage read error
    }
    if (accounts.length === 0 && !isWorkspaceInitialized) {
      void buildInitialAccounts().then((seeded) => {
        if (cancelled || !currentSessionRef.current || accountsRef.current.length > 0) return;
        setAccounts(seeded);
        accountsRef.current = seeded;
        setAccountsReady(true);
        persistAccountsLocally(ACCOUNTS_STORAGE_KEY, seeded);
      });
    } else if (!accountsReady) {
      setAccountsReady(true);
    }
    return () => {
      cancelled = true;
    };
  }, [accounts.length, accountsReady, hasAuthenticatedSession]);

  useEffect(() => {
    if (!accountsReady || !hasAuthenticatedSession) return;
    persistAccountsLocally(ACCOUNTS_STORAGE_KEY, accounts);
  }, [accounts, accountsReady, hasAuthenticatedSession]);

  useEffect(() => {
    try {
      if (currentSession && !authChecking) {
        const sanitized = sanitizeStoredSession(currentSession);
        if (!sanitized) return;
        const serialized = JSON.stringify(sanitized);
        sessionStorage.setItem(SESSION_STORAGE_KEY, serialized);
        if (sanitized.persistInBrowser !== false) {
          try {
            localStorage.setItem(SESSION_STORAGE_KEY, serialized);
          } catch {
            // IndexedDB backup below preserves the session even if localStorage is full
          }
          void persistSessionToIndexedDB(sanitized);
        } else {
          try {
            localStorage.removeItem(SESSION_STORAGE_KEY);
          } catch {
            // ignore storage errors
          }
          void clearSessionFromIndexedDB();
        }
      } else if (!currentSession) {
        sessionStorage.removeItem(SESSION_STORAGE_KEY);
      }
    } catch {
      // ignore storage quota errors
    }
  }, [currentSession, authChecking]);

  // Keep browser tabs synchronized on login / logout in the same browser
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key !== SESSION_STORAGE_KEY) return;
      if (!event.newValue) {
        if (currentSessionRef.current && currentSessionRef.current.persistInBrowser !== false) {
          explicitlyLoggedOutRef.current = true;
          realtimeHandleRef.current?.disconnectStream();
          void resetWorkspaceMemoryOnUnauth();
        }
        return;
      }
      const nextSession = parseStoredSession(event.newValue);
      if (!nextSession) return;
      const cur = currentSessionRef.current;
      if (
        !cur ||
        cur.accountId !== nextSession.accountId ||
        cur.role !== nextSession.role ||
        cur.loggedInAt !== nextSession.loggedInAt
      ) {
        void apiRefreshSession({ keepSignedIn: nextSession.persistInBrowser !== false }).then((r) => {
          if (r.authenticated) {
            explicitlyLoggedOutRef.current = false;
            setAuthChecking(false);
            setCurrentSession(nextSession);
            setPortalMode(derivePortalFromRole(nextSession.role));
            if (
              nextSession.role === 'pembina' ||
              nextSession.role === 'bendahara' ||
              nextSession.role === 'bendahara_ra' ||
              nextSession.role === 'bendahara_tpa' ||
              nextSession.role === 'admin' ||
              nextSession.role === 'kepala_tpa'
            ) {
              setYayasanRole(nextSession.role);
            }
            if (nextSession.role === 'guru' && nextSession.classGroup) {
              setSelectedTeacherClass(nextSession.classGroup);
            }
            if (nextSession.role === 'wali' && nextSession.studentIds && nextSession.studentIds.length > 0) {
              setSelectedChildId(nextSession.studentIds[0]);
            }
            realtimeHandleRef.current?.reconnect();
          }
        });
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => {
      window.removeEventListener('storage', handleStorageChange);
    };
  }, [resetWorkspaceMemoryOnUnauth]);

  // Mode Demo Lokal: pulihkan sesi demo tersimpan secara instan tanpa panggilan server eksternal
  useEffect(() => {
    const sess = currentSessionRef.current;
    const loadedState = loadDemoWorkspaceState();
    stateRef.current = loadedState;
    setState(loadedState);
    if (accountsRef.current.length === 0) {
      const seededAccounts = INITIAL_ACCOUNTS.map((a) => ({ ...a }));
      accountsRef.current = seededAccounts;
      setAccounts(seededAccounts);
    }
    setAccountsReady(true);
    const localNotifs = loadDemoNotifications();
    notificationsRef.current = localNotifs;
    setNotifications(localNotifs);
    idbHydratedRef.current = true;

    if (sess && !sess.accountId.startsWith('demo-')) {
      setPortalMode(derivePortalFromRole(sess.role));
      if (
        sess.role === 'pembina' ||
        sess.role === 'bendahara' ||
        sess.role === 'bendahara_ra' ||
        sess.role === 'bendahara_tpa' ||
        sess.role === 'admin' ||
        sess.role === 'kepala_tpa'
      ) {
        setYayasanRole(sess.role);
      }
      if (sess.role === 'guru' && sess.classGroup) {
        setSelectedTeacherClass(sess.classGroup);
      }
      if (sess.role === 'wali' && sess.studentIds && sess.studentIds.length > 0) {
        setSelectedChildId(sess.studentIds[0]);
      }
    }
    setAuthChecking(false);
  }, []);

  useEffect(() => {
    if (!hasAuthenticatedSession || !idbHydratedRef.current) return;
    persistWorkspaceStateLocally(STORAGE_KEY, state);
  }, [state, hasAuthenticatedSession]);

  // Hydrate full local backup from IndexedDB ONLY after user authentication is verified,
  // so sensitive school data (students, bills, photos, transfer proofs) is never loaded pre-login.
  useEffect(() => {
    if (!hasAuthenticatedSession) {
      idbHydratedRef.current = false;
      return;
    }
    let cancelled = false;

    void Promise.all([
      loadFullStateFromIndexedDB(),
      loadAccountsFromIndexedDB(),
    ])
      .then(([idbStateEnvelope, idbAccounts]) => {
        if (cancelled || !currentSessionRef.current) return;

        if (idbAccounts && idbAccounts.length > 0 && accountsRef.current.length === 0) {
          const cleanedAccs = stripLegacyDemoAccounts(idbAccounts);
          if (cleanedAccs.length > 0) {
            accountsRef.current = cleanedAccs;
            setAccounts(cleanedAccs);
            setAccountsReady(true);
          }
        }

        if (!idbStateEnvelope?.state) {
          idbHydratedRef.current = true;
          return;
        }
        const idbState = idbStateEnvelope.state;

        // First seed the in-memory media vault from IndexedDB so every previously uploaded
        // photo & transfer proof is immediately shielded against stripped snapshots.
        for (const mediaDomain of [
          'students',
          'teachers',
          'bills',
          'managementPhotos',
        ] as const) {
          const rawMediaVal = idbState[mediaDomain];
          if (rawMediaVal !== undefined) {
            recordMediaIntoVault(mediaDomain, normalizeDomainValue(mediaDomain, rawMediaVal));
          }
        }

        setState((prev) => {
          let changed = false;
          const next: PersistedState = { ...prev };

          for (const domainKey of ALL_DOMAIN_KEYS) {
            const idbVal = idbState[domainKey];
            if (idbVal === undefined) continue;
            const normalizedIdb = normalizeDomainValue(domainKey, idbVal);
            const curVal = prev[domainKey];
            const isSupabaseHydrated = supabaseHydratedDomainsRef.current.has(domainKey);

            // Even if Supabase already hydrated this domain, still allow strictly filling
            // missing media fields (photoUrl / transferProofImage / managementPhotos) on
            // existing records without touching text fields or resurrecting deleted rows.
            if (isSupabaseHydrated) {
              if (
                domainKey === 'managementPhotos' ||
                domainKey === 'students' ||
                domainKey === 'teachers' ||
                domainKey === 'bills'
              ) {
                const patchedMedia = reattachProtectedMedia(
                  domainKey,
                  prev[domainKey] as never
                );
                if (patchedMedia !== curVal) {
                  (next as unknown as Record<string, unknown>)[domainKey] = patchedMedia;
                  lastSignatureRef.current[domainKey] = computeStableSignature(patchedMedia);
                  changed = true;
                }
              }
              continue;
            }

            if (domainKey === 'managementPhotos') {
              const curPhotos = (curVal || {}) as Record<string, string>;
              const idbPhotos = (normalizedIdb || {}) as Record<string, string>;
              const deletedSet = pendingServerDeletesRef.current.managementPhotos;
              const mergedPhotos: Record<string, string> = { ...curPhotos };
              let photoChanged = false;
              for (const [slot, url] of Object.entries(idbPhotos)) {
                if (!url || typeof url !== 'string') continue;
                if (
                  deletedSet?.has(`photo:${slot}`) ||
                  deletedSet?.has(slot) ||
                  explicitDeletedMediaKeysRef.current.has(`photo:${slot}`) ||
                  explicitDeletedMediaKeysRef.current.has(slot)
                ) {
                  continue;
                }
                if (!mergedPhotos[slot]) {
                  mergedPhotos[slot] = url;
                  photoChanged = true;
                }
              }
              if (photoChanged) {
                next.managementPhotos = mergedPhotos as PersistedState['managementPhotos'];
                lastSignatureRef.current.managementPhotos = computeStableSignature(
                  next.managementPhotos
                );
                changed = true;
              }
              continue;
            }

            if (!Array.isArray(curVal) || !Array.isArray(normalizedIdb)) continue;
            if (normalizedIdb.length === 0) continue;

            // Announcements and academicCalendar carry no stripped inline images; never resurrect
            // deleted announcements or calendar events from an older IndexedDB snapshot once
            // workspace state has been initialized.
            if (domainKey === 'announcements' || domainKey === 'academicCalendar') {
              let workspaceInitialized = false;
              try {
                workspaceInitialized = localStorage.getItem(WORKSPACE_INITIALIZED_KEY) === '1';
              } catch {
                // ignore storage errors
              }
              if (workspaceInitialized || (domainMetaRef.current[domainKey]?.updatedAtMs ?? 0) > 0) {
                continue;
              }
            }

            if (curVal.length === 0) {
              const deletedSet = pendingServerDeletesRef.current[domainKey];
              const filtered = normalizedIdb.filter((item) => {
                const k = getDomainRecordKey(domainKey, item);
                if (k && deletedSet?.has(k)) return false;
                if (domainKey === 'announcements' && k && deletedAnnouncementIdsRef.current.has(k)) {
                  return false;
                }
                if (domainKey === 'academicCalendar' && k && deletedCalendarIdsRef.current.has(k)) {
                  return false;
                }
                return true;
              });
              if (filtered.length > 0) {
                (next as unknown as Record<string, unknown>)[domainKey] = filtered;
                lastSignatureRef.current[domainKey] = computeStableSignature(filtered);
                changed = true;
              }
              continue;
            }

            if (domainKey === 'attendance') {
              const { merged: mergedAtt, changedCount } = mergeAttendanceArrays(
                curVal as AttendanceRecord[],
                normalizedIdb as AttendanceRecord[],
                pendingServerDeletesRef.current.attendance
              );
              if (changedCount > 0) {
                (next as unknown as Record<string, unknown>).attendance = mergedAtt;
                lastSignatureRef.current.attendance = computeStableSignature(mergedAtt);
                changed = true;
              }
              continue;
            }

            // Restore inline photos/proofs or missing records from IndexedDB
            const idbByKey = new Map<string, unknown>();
            for (const item of normalizedIdb) {
              const k = getDomainRecordKey(domainKey, item);
              if (k) idbByKey.set(k, item);
            }

            let domainChanged = false;
            const seenKeys = new Set<string>();
            const deletedSet = pendingServerDeletesRef.current[domainKey];
            const restoredArr = curVal.map((item) => {
              const k = getDomainRecordKey(domainKey, item);
              if (k) seenKeys.add(k);
              const idbMatch = k
                ? (idbByKey.get(k) as Record<string, unknown> | undefined)
                : undefined;
              if (!idbMatch) return item;

              const curRec = item as unknown as Record<string, unknown>;
              if (
                (domainKey === 'students' || domainKey === 'teachers') &&
                !curRec.photoUrl &&
                typeof idbMatch.photoUrl === 'string' &&
                idbMatch.photoUrl.length > 0 &&
                !deletedSet?.has(`photo:${k}`) &&
                !explicitDeletedMediaKeysRef.current.has(`photo:${k}`)
              ) {
                domainChanged = true;
                return { ...curRec, photoUrl: idbMatch.photoUrl };
              }
              if (
                domainKey === 'bills' &&
                !curRec.transferProofImage &&
                typeof idbMatch.transferProofImage === 'string' &&
                idbMatch.transferProofImage.length > 0 &&
                !deletedSet?.has(`proof:${k}`) &&
                !explicitDeletedMediaKeysRef.current.has(`proof:${k}`) &&
                curRec.status !== 'Belum Lunas' &&
                curRec.status !== 'Bayar Tunai di Kantor (Menunggu Pelunasan)'
              ) {
                domainChanged = true;
                return {
                  ...curRec,
                  transferProofImage: idbMatch.transferProofImage,
                  ...(!curRec.transferProofFileName && idbMatch.transferProofFileName
                    ? { transferProofFileName: idbMatch.transferProofFileName }
                    : {}),
                  ...(!curRec.transferSenderName && idbMatch.transferSenderName
                    ? { transferSenderName: idbMatch.transferSenderName }
                    : {}),
                };
              }
              return item;
            });

            for (const item of normalizedIdb) {
              const k = getDomainRecordKey(domainKey, item);
              if (k && !seenKeys.has(k) && !deletedSet?.has(k)) {
                restoredArr.push(item as never);
                seenKeys.add(k);
                domainChanged = true;
              }
            }

            if (domainChanged) {
              (next as unknown as Record<string, unknown>)[domainKey] = restoredArr;
              lastSignatureRef.current[domainKey] = computeStableSignature(restoredArr);
              changed = true;
            }
          }

          if (!changed) return prev;
          stateRef.current = next;
          return next;
        });

        idbHydratedRef.current = true;
      })
      .catch(() => {
        if (!cancelled && currentSessionRef.current) {
          idbHydratedRef.current = true;
        }
      });

    return () => {
      cancelled = true;
    };
  }, [hasAuthenticatedSession, reattachProtectedMedia, recordMediaIntoVault]);

  const notifySyncFailure = useCallback((message: string) => {
    const now = Date.now();
    if (now - lastSyncErrorToastRef.current < 60_000) return;
    lastSyncErrorToastRef.current = now;
    const toastId = `toast-sync-${now}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => {
      const alreadyShown = prev.some(
        (t) => t.title === 'Sinkronisasi Cloud Tertunda' && t.description === message
      );
      if (alreadyShown) return prev;
      return [
        ...prev.slice(-2),
        {
          id: toastId,
          title: 'Sinkronisasi Cloud Tertunda',
          description: message,
          tone: 'amber',
        },
      ];
    });
    window.setTimeout(() => {
      setToasts((prev) =>
        prev.some((t) => t.id === toastId)
          ? prev.filter((t) => t.id !== toastId)
          : prev
      );
    }, 4500);
  }, []);

  const inferItemUnit = useCallback((item: unknown): 'RA' | 'TPA' => {
    if (!item || typeof item !== 'object') return 'RA';
    const rec = item as Record<string, unknown>;
    if (rec.unit === 'TPA') return 'TPA';
    if (rec.unit === 'RA') return 'RA';
    const idStr = String(rec.id || '').toLowerCase();
    const cgStr = String(rec.classGroup || '').toLowerCase();
    if (idStr.startsWith('tpa_') || cgStr.includes('halaq') || cgStr.includes('tpa')) {
      return 'TPA';
    }
    return 'RA';
  }, []);

  const mergeDomainMissingRecords = useCallback(
    <K extends DomainKey>(
      domainKey: K,
      primaryVal: PersistedState[K],
      secondaryVal: PersistedState[K],
      explicitDeletedSet?: Set<string>,
      options?: { onlyRecoverMissingUnit?: boolean }
    ): { merged: PersistedState[K]; recoveredCount: number } => {
      // Safe per-slot merge for managementPhotos (schoolLogo & pengurus avatars)
      if (domainKey === 'managementPhotos') {
        if (options?.onlyRecoverMissingUnit) {
          return { merged: primaryVal, recoveredCount: 0 };
        }
        const primaryPhotos =
          primaryVal && typeof primaryVal === 'object'
            ? (primaryVal as Record<string, string>)
            : {};
        const secondaryPhotos =
          secondaryVal && typeof secondaryVal === 'object'
            ? (secondaryVal as Record<string, string>)
            : {};
        const mergedPhotos: Record<string, string> = { ...primaryPhotos };
        let recoveredCount = 0;
        for (const [slot, url] of Object.entries(secondaryPhotos)) {
          if (!url || typeof url !== 'string') continue;
          const explicitlyDeleted =
            explicitDeletedSet?.has(`photo:${slot}`) || explicitDeletedSet?.has(slot);
          if (!mergedPhotos[slot] && !explicitlyDeleted) {
            mergedPhotos[slot] = url;
            recoveredCount += 1;
          }
        }
        if (recoveredCount === 0) {
          return { merged: primaryVal, recoveredCount: 0 };
        }
        return {
          merged: mergedPhotos as unknown as PersistedState[K],
          recoveredCount,
        };
      }

      if (domainKey === 'attendance') {
        const priArr = Array.isArray(primaryVal) ? (primaryVal as AttendanceRecord[]) : [];
        const secArr = Array.isArray(secondaryVal) ? (secondaryVal as AttendanceRecord[]) : [];
        const { merged, changedCount } = mergeAttendanceArrays(
          priArr,
          secArr,
          explicitDeletedSet
        );
        return {
          merged: merged as unknown as PersistedState[K],
          recoveredCount: changedCount,
        };
      }

      if (!Array.isArray(primaryVal) || !Array.isArray(secondaryVal) || secondaryVal.length === 0) {
        return { merged: primaryVal, recoveredCount: 0 };
      }

      const secondaryByKey = new Map<string, unknown>();
      for (const item of secondaryVal) {
        const key = getDomainRecordKey(domainKey, item);
        if (key) secondaryByKey.set(key, item);
      }

      const primaryIds = new Set<string>();
      let mergedFieldCount = 0;
      const mergedPrimary = primaryVal.map((item) => {
        const key = getDomainRecordKey(domainKey, item);
        if (key) primaryIds.add(key);
        if (
          !options?.onlyRecoverMissingUnit &&
          domainKey === 'students' &&
          key &&
          secondaryByKey.has(key)
        ) {
          const priStu = item as Student;
          const secStu = secondaryByKey.get(key) as Student;
          const missingLevel = !priStu.mengajiLevel && Boolean(secStu.mengajiLevel);
          const missingDetail =
            !priStu.mengajiDetail?.trim() && Boolean(secStu.mengajiDetail?.trim());
          if (missingLevel || missingDetail) {
            mergedFieldCount += 1;
            return {
              ...priStu,
              ...(missingLevel ? { mengajiLevel: secStu.mengajiLevel } : {}),
              ...(missingDetail ? { mengajiDetail: secStu.mengajiDetail } : {}),
            };
          }
        }
        return item;
      });

      const recovered: unknown[] = [];

      if (options?.onlyRecoverMissingUnit) {
        if (domainKey !== 'students' && domainKey !== 'teachers') {
          return { merged: primaryVal, recoveredCount: 0 };
        }
        for (const unit of ['TPA', 'RA'] as const) {
          const primaryHasUnit = primaryVal.some((item) => inferItemUnit(item) === unit);
          const secondaryInUnit = secondaryVal.filter((item) => inferItemUnit(item) === unit);
          if (!primaryHasUnit && secondaryInUnit.length > 0) {
            for (const item of secondaryInUnit) {
              const id = getDomainRecordKey(domainKey, item);
              if (id && !primaryIds.has(id) && !explicitDeletedSet?.has(id)) {
                recovered.push(item);
                primaryIds.add(id);
              }
            }
          }
        }
      } else {
        for (const item of secondaryVal) {
          const id = getDomainRecordKey(domainKey, item);
          if (id && !primaryIds.has(id) && !explicitDeletedSet?.has(id)) {
            recovered.push(item);
            primaryIds.add(id);
          }
        }
      }

      if (recovered.length === 0 && mergedFieldCount === 0) {
        return { merged: primaryVal, recoveredCount: 0 };
      }

      return {
        merged: [...mergedPrimary, ...recovered] as unknown as PersistedState[K],
        recoveredCount: recovered.length + mergedFieldCount,
      };
    },
    [inferItemUnit]
  );

  const syncDomainToServer = useCallback(
    async <K extends DomainKey>(
      domainKey: K,
      value: PersistedState[K],
      actorLabel: string,
      sourceUpdatedAtMs?: number,
      explicitDeletedIds?: string[],
      userInitiated = false
    ): Promise<boolean> => {
      if (activeServerWriteLocksRef.current.has(domainKey)) {
        return new Promise<boolean>((resolve) => {
          const existing = pendingServerWritesRef.current.get(domainKey);
          if (existing) {
            existing.value = value;
            existing.actorLabel = actorLabel;
            existing.sourceUpdatedAtMs = sourceUpdatedAtMs;
            existing.userInitiated = Boolean(existing.userInitiated || userInitiated);
            for (const id of explicitDeletedIds || []) {
              if (id) existing.explicitDeletedIds.add(id);
            }
            existing.resolvers.push(resolve);
          } else {
            pendingServerWritesRef.current.set(domainKey, {
              value,
              actorLabel,
              sourceUpdatedAtMs,
              explicitDeletedIds: new Set((explicitDeletedIds || []).filter(Boolean)),
              userInitiated: Boolean(userInitiated),
              resolvers: [resolve],
            });
          }
        });
      }

      activeServerWriteLocksRef.current.add(domainKey);
      inFlightServerWritesRef.current[domainKey] =
        (inFlightServerWritesRef.current[domainKey] ?? 0) + 1;

      const sig = computeStableSignature(value);
      const effectiveDeletedIds = Array.from(
        new Set([
          ...(explicitDeletedIds || []),
          ...Array.from(pendingServerDeletesRef.current[domainKey] || []),
          ...(domainKey === 'announcements'
            ? Array.from(deletedAnnouncementIdsRef.current)
            : []),
          ...(domainKey === 'academicCalendar'
            ? Array.from(deletedCalendarIdsRef.current)
            : []),
        ])
      );
      let ok = false;
      try {
        const sourceUpdatedAt =
          sourceUpdatedAtMs && sourceUpdatedAtMs > 0
            ? new Date(sourceUpdatedAtMs).toISOString()
            : undefined;
        const res = await pushDomainToServer(
          domainKey,
          value,
          actorLabel,
          sourceUpdatedAt,
          effectiveDeletedIds,
          userInitiated
        );
        ok = res.ok;
        if (res.ok) {
          const serverMs = res.updatedAt ? Date.parse(res.updatedAt) || Date.now() : Date.now();
          if (res.version && res.updatedAt) {
            serverMetaRef.current[domainKey] = {
              version: res.version,
              updatedAt: res.updatedAt,
              updatedBy: actorLabel,
            };
          }
          const isSupabaseCacheMirror = !userInitiated && actorLabel === 'supabase-sync';
          if (
            !isSupabaseCacheMirror &&
            (res.staleRejected || res.mergedProtected) &&
            res.currentData !== undefined
          ) {
            // Server already has newer data or protected cross-unit records — hydrate cleanly!
            let newerNormalized = normalizeDomainValue(domainKey, res.currentData);
            if (
              domainKey === 'announcements' &&
              Array.isArray(newerNormalized) &&
              deletedAnnouncementIdsRef.current.size > 0
            ) {
              newerNormalized = (newerNormalized as Announcement[]).filter(
                (a) => !deletedAnnouncementIdsRef.current.has(a.id)
              ) as unknown as PersistedState[K];
            }
            if (
              domainKey === 'academicCalendar' &&
              Array.isArray(newerNormalized)
            ) {
              if (deletedCalendarIdsRef.current.size > 0) {
                newerNormalized = (newerNormalized as AcademicCalendarEvent[]).filter(
                  (ev) => !deletedCalendarIdsRef.current.has(ev.id)
                ) as unknown as PersistedState[K];
              }
              if (hasPendingCalendarQueueItems(pendingCalendarQueueRef.current)) {
                newerNormalized = mergePendingCalendarQueueIntoList(
                  newerNormalized as AcademicCalendarEvent[],
                  pendingCalendarQueueRef.current,
                  deletedCalendarIdsRef.current
                ).merged as unknown as PersistedState[K];
              }
            }
            newerNormalized = reattachProtectedMedia(
              domainKey,
              newerNormalized,
              effectiveDeletedIds
            );
            recordMediaIntoVault(domainKey, newerNormalized);
            const newerSig = computeStableSignature(newerNormalized);
            lastSignatureRef.current[domainKey] = newerSig;
            domainMetaRef.current[domainKey] = {
              updatedAtMs: Math.max(domainMetaRef.current[domainKey].updatedAtMs, serverMs),
              serverVersion: Math.max(
                domainMetaRef.current[domainKey].serverVersion ?? 0,
                res.version ?? 0
              ),
              dirtyLocal: false,
              dirtyCloud: domainMetaRef.current[domainKey].dirtyCloud,
            };
            saveStoredDomainMeta(domainMetaRef.current);
            setState((prev) => {
              const next = { ...prev, [domainKey]: newerNormalized };
              stateRef.current = next;
              if (idbHydratedRef.current) {
                persistWorkspaceStateLocally(STORAGE_KEY, next);
              }
              return next;
            });
          } else {
            const isLatestLocal = computeStableSignature(stateRef.current[domainKey]) === sig;
            if (effectiveDeletedIds.length > 0 && pendingServerDeletesRef.current[domainKey]) {
              for (const id of effectiveDeletedIds) {
                pendingServerDeletesRef.current[domainKey]?.delete(id);
              }
              saveStoredPendingDeletes(
                PENDING_SERVER_DELETES_KEY,
                pendingServerDeletesRef.current
              );
            }
            const syncedViaServerProxy = Boolean(userInitiated && isSupabaseConfigured());
            if (syncedViaServerProxy) {
              pendingUserSupabaseWritesRef.current.delete(domainKey);
              supabaseConnectedRef.current = true;
              supabaseCanReadRef.current = true;
              supabaseCanWriteRef.current = true;
              supabaseLastSyncedAtRef.current = Date.now();
              supabaseHydratedDomainsRef.current.add(domainKey);
              if (domainKey === 'academicCalendar' && isLatestLocal) {
                persistPendingCalendarQueue(null);
              }
              if (domainKey === 'announcements' && isLatestLocal) {
                persistPendingAnnouncementQueue(null);
              }
            }
            domainMetaRef.current[domainKey] = {
              ...domainMetaRef.current[domainKey],
              updatedAtMs:
                sourceUpdatedAtMs && sourceUpdatedAtMs > 0
                  ? Math.max(domainMetaRef.current[domainKey].updatedAtMs, sourceUpdatedAtMs)
                  : Math.max(domainMetaRef.current[domainKey].updatedAtMs, serverMs),
              serverVersion: Math.max(
                domainMetaRef.current[domainKey].serverVersion ?? 0,
                res.version ?? 0
              ),
              dirtyLocal: isLatestLocal ? false : domainMetaRef.current[domainKey].dirtyLocal,
              ...(syncedViaServerProxy && isLatestLocal ? { dirtyCloud: false } : {}),
            };
            saveStoredDomainMeta(domainMetaRef.current);
          }
        }
      } finally {
        inFlightServerWritesRef.current[domainKey] = Math.max(
          0,
          (inFlightServerWritesRef.current[domainKey] ?? 1) - 1
        );
        activeServerWriteLocksRef.current.delete(domainKey);
        const queued = pendingServerWritesRef.current.get(domainKey);
        if (queued) {
          pendingServerWritesRef.current.delete(domainKey);
          void syncDomainToServer(
            domainKey,
            queued.value as PersistedState[K],
            queued.actorLabel,
            queued.sourceUpdatedAtMs,
            Array.from(queued.explicitDeletedIds),
            Boolean(queued.userInitiated)
          ).then((queuedOk) => {
            for (const r of queued.resolvers) r(queuedOk);
          });
        }
      }
      return ok;
    },
    [
      hasPendingCalendarQueueItems,
      mergePendingCalendarQueueIntoList,
      reattachProtectedMedia,
      recordMediaIntoVault,
    ]
  );

  const syncDomainToFirestore = useCallback(
    async <K extends DomainKey>(
      _domainKey: K,
      _value: PersistedState[K],
      _uid: string,
      _options?: FirestoreDomainWriteOptions
    ): Promise<boolean> => {
      // Cloud Firestore writes are intentionally disabled: Supabase is the sole cloud database.
      return false;
    },
    []
  );

  // Legacy Firestore write block kept unused below to preserve helper imports if referenced:
  const _legacyUnusedFirestoreWriteRef = useRef(false);
  void _legacyUnusedFirestoreWriteRef;
  const _syncDomainToFirestoreDisabled = useCallback(
    async <K extends DomainKey>(
      domainKey: K,
      value: PersistedState[K],
      uid: string,
      options?: FirestoreDomainWriteOptions
    ): Promise<boolean> => {
      if (isFirestoreWriteQuotaPaused()) {
        return false;
      }
      if (activeCloudWriteLocksRef.current.has(domainKey)) {
        return new Promise<boolean>((resolve) => {
          const existing = pendingCloudWritesRef.current.get(domainKey);
          if (existing) {
            existing.value = value;
            existing.uid = uid;
            existing.allowDeletes = existing.allowDeletes || Boolean(options?.allowDeletes);
            for (const id of options?.explicitDeletedIds || []) {
              if (id) existing.explicitDeletedIds.add(id);
            }
            existing.resolvers.push(resolve);
          } else {
            pendingCloudWritesRef.current.set(domainKey, {
              value,
              uid,
              allowDeletes: Boolean(options?.allowDeletes),
              explicitDeletedIds: new Set((options?.explicitDeletedIds || []).filter(Boolean)),
              resolvers: [resolve],
            });
          }
        });
      }

      activeCloudWriteLocksRef.current.add(domainKey);
      const sig = computeStableSignature(value);
      const mergedExplicitDeletedIds = Array.from(
        new Set([
          ...(options?.explicitDeletedIds || []),
          ...Array.from(pendingCloudDeletesRef.current[domainKey] || []),
          ...(domainKey === 'announcements'
            ? Array.from(deletedAnnouncementIdsRef.current)
            : []),
          ...(domainKey === 'academicCalendar'
            ? Array.from(deletedCalendarIdsRef.current)
            : []),
        ])
      );
      const effectiveOptions: FirestoreDomainWriteOptions = {
        allowDeletes: Boolean(options?.allowDeletes),
        explicitDeletedIds: mergedExplicitDeletedIds,
      };
      inFlightCloudWritesRef.current[domainKey] =
        (inFlightCloudWritesRef.current[domainKey] ?? 0) + 1;
      let ok = false;
      try {
        const written = await writeDomainToFirestore(domainKey, value, uid, effectiveOptions);
        if (!written) {
          return false;
        }
        if (mergedExplicitDeletedIds.length > 0 && pendingCloudDeletesRef.current[domainKey]) {
          for (const id of mergedExplicitDeletedIds) {
            pendingCloudDeletesRef.current[domainKey]?.delete(id);
          }
          saveStoredPendingDeletes(
            PENDING_CLOUD_DELETES_KEY,
            pendingCloudDeletesRef.current
          );
        }
        lastFirestoreSigRef.current[domainKey] = sig;
        firestoreUpdatedAtRef.current[domainKey] = Date.now();
        const isLatestLocal = computeStableSignature(stateRef.current[domainKey]) === sig;
        const hasPendingSupabaseForDomain =
          pendingUserSupabaseWritesRef.current.has(domainKey) ||
          (inFlightSupabaseWritesRef.current[domainKey] ?? 0) > 0 ||
          (domainKey === 'academicCalendar' &&
            hasPendingCalendarQueueItems(pendingCalendarQueueRef.current));
        domainMetaRef.current[domainKey] = {
          ...domainMetaRef.current[domainKey],
          dirtyCloud:
            isLatestLocal && !hasPendingSupabaseForDomain
              ? false
              : domainMetaRef.current[domainKey].dirtyCloud,
        };
        saveStoredDomainMeta(domainMetaRef.current);
        cloudReachableRef.current = true;
        ok = true;
      } catch (err) {
        if (isFirestoreQuotaExceededError(err)) {
          if (!(isSupabaseConfigured() && supabaseConnectedRef.current)) {
            notifySyncFailure(
              'Kuota tulis harian Cloud Firestore mencapai batas hari ini (reset otomatis besok). Data tetap tersimpan & sinkron real-time melalui server sekolah.'
            );
          }
        } else {
          console.error(`Gagal menyimpan domain ${domainKey} ke Cloud Firestore:`, err);
          const msg = err instanceof Error ? err.message : '';
          if (msg.includes('client is offline') || msg.includes('unavailable')) {
            cloudReachableRef.current = false;
          }
          if (msg.includes('melebihi batas ukuran')) {
            notifySyncFailure(msg);
          } else {
            notifySyncFailure(
              'Perubahan tersimpan lokal dan akan otomatis dikirim ulang ke Cloud saat koneksi stabil.'
            );
          }
        }
        ok = false;
      } finally {
        inFlightCloudWritesRef.current[domainKey] = Math.max(
          0,
          (inFlightCloudWritesRef.current[domainKey] ?? 1) - 1
        );
        activeCloudWriteLocksRef.current.delete(domainKey);
        const queued = pendingCloudWritesRef.current.get(domainKey);
        if (queued) {
          pendingCloudWritesRef.current.delete(domainKey);
          if (isFirestoreWriteQuotaPaused()) {
            for (const r of queued.resolvers) r(false);
          } else {
            void syncDomainToFirestore(
              domainKey,
              queued.value as PersistedState[K],
              queued.uid,
              {
                allowDeletes: queued.allowDeletes,
                explicitDeletedIds: Array.from(queued.explicitDeletedIds),
              }
            ).then((queuedOk) => {
              for (const r of queued.resolvers) r(queuedOk);
            });
          }
        }
        refreshCloudSyncInfo();
      }
      return ok;
    },
    [hasPendingCalendarQueueItems, notifySyncFailure, refreshCloudSyncInfo]
  );

  const mergeDirectoryIntoAccounts = useCallback(
    (
      directory: (
        | PublicAccountDirectoryItem
        | Omit<PublicAccountDirectoryItem, 'email'>
      )[],
      options?: { preserveWali?: boolean }
    ) => {
      if (!Array.isArray(directory) || directory.length === 0) return;
      setAccounts((prev) => {
        const byId = new Map(prev.map((a) => [a.id, a]));
        const byEmail = new Map(
          prev
            .filter((a) => Boolean(a.email))
            .map((a) => [normalizeIdentifier(a.email), a])
        );
        const byUsername = new Map(
          prev.map((a) => [normalizeIdentifier(a.username), a])
        );

        const merged: UserAccount[] = [];
        const seenIds = new Set<string>();
        const seenUsernames = new Set<string>();

        const cleanDirectory = stripLegacyDemoAccounts(
          directory.map((pub) => ({
            ...pub,
            email: (pub as Partial<PublicAccountDirectoryItem>).email || '',
          }))
        );

        for (const pub of cleanDirectory) {
          if (!pub?.id || !pub.username) continue;
          const maybeEmail = (pub as Partial<PublicAccountDirectoryItem>).email;
          const cleanEmail = maybeEmail ? normalizeIdentifier(maybeEmail) : '';
          const cleanUser = normalizeIdentifier(pub.username);
          const existing =
            byId.get(pub.id) ||
            (cleanEmail ? byEmail.get(cleanEmail) : undefined) ||
            byUsername.get(cleanUser);

          const resolvedId = existing?.id || pub.id;
          if (seenIds.has(resolvedId) || seenUsernames.has(cleanUser)) continue;
          seenIds.add(resolvedId);
          seenUsernames.add(cleanUser);

          merged.push({
            ...pub,
            id: resolvedId,
            email:
              maybeEmail ||
              existing?.email ||
              `${pub.username}@cendekianusantara.sch.id`,
            passwordSalt: existing?.passwordSalt || '',
            passwordHash: existing?.passwordHash || '',
          });
        }

        if (options?.preserveWali) {
          for (const prevAcc of prev) {
            const normUser = normalizeIdentifier(prevAcc.username);
            // Never resurrect demo wali accounts (acc-wali-fauzi / acc-wali-hendra)
            if (
              prevAcc.role === 'wali' &&
              !DEMO_ACCOUNT_IDS.has(prevAcc.id) &&
              !seenIds.has(prevAcc.id) &&
              !seenUsernames.has(normUser)
            ) {
              merged.push(prevAcc);
              seenIds.add(prevAcc.id);
              seenUsernames.add(normUser);
            }
          }
        }
        accountsRef.current = merged;
        return merged;
      });
      setAccountsReady(true);
      try {
        localStorage.setItem(WORKSPACE_INITIALIZED_KEY, '1');
      } catch {
        // ignore storage quota
      }

      const sess = currentSessionRef.current;
      if (sess) {
        const cleanSessUser = normalizeIdentifier(sess.username);
        const updatedMe = directory.find(
          (d) => d.id === sess.accountId || normalizeIdentifier(d.username) === cleanSessUser
        );
        if (updatedMe) {
          if (!updatedMe.active) {
            explicitlyLoggedOutRef.current = true;
            realtimeHandleRef.current?.disconnectStream();
            void apiLogout();
            void resetWorkspaceMemoryOnUnauth();
            setToasts((prev) => [
              ...prev.slice(-2),
              {
                id: `toast-${Date.now()}`,
                title: 'Akun Dinonaktifkan',
                description: 'Akun Anda baru saja dinonaktifkan oleh Admin Sekolah.',
                tone: 'amber',
              },
            ]);
          } else {
            const maybeEmail = (updatedMe as Partial<PublicAccountDirectoryItem>).email;
            setCurrentSession((prev) =>
              prev
                ? {
                    ...prev,
                    fullName: updatedMe.fullName,
                    email: maybeEmail || prev.email,
                    classGroup: updatedMe.classGroup,
                    studentIds: updatedMe.studentIds,
                  }
                : null
            );
            if (updatedMe.role === 'guru' && updatedMe.classGroup) {
              setSelectedTeacherClass(updatedMe.classGroup);
            }
            if (
              updatedMe.role === 'wali' &&
              updatedMe.studentIds &&
              updatedMe.studentIds.length > 0
            ) {
              setSelectedChildId((curr) =>
                updatedMe.studentIds!.includes(curr) ? curr : updatedMe.studentIds![0]
              );
            }
          }
        }
      }
    },
    []
  );

  const persistAccountsToServerAndCloud = useCallback(
    async (options?: {
      serverOp?: () => Promise<{
        ok: boolean;
        accountsDirectory?: PublicAccountDirectoryItem[];
        accountsUpdatedAt?: string;
        networkUnavailable?: boolean;
      } | null>;
      mergeServerResponse?: boolean;
      failureNotice?: string;
    }): Promise<void> => {
      inFlightAccountsWriteRef.current += 1;
      const mutationMs = Date.now();
      lastLocalAccountsMutationMsRef.current = mutationMs;
      const mutationIso = new Date(mutationMs).toISOString();

      try {
        accountsSyncMetaRef.current = {
          dirtyServer: true,
          dirtyCloud: true,
          updatedAtMs: mutationMs,
        };
        saveStoredAccountsSyncMeta(accountsSyncMetaRef.current);

        try {
          localStorage.setItem(WORKSPACE_INITIALIZED_KEY, '1');
        } catch {
          // ignore storage quota
        }
        persistAccountsLocally(ACCOUNTS_STORAGE_KEY, accountsRef.current);

        let serverSynced = false;
        let serverOffline = false;
        if (options?.serverOp) {
          const res = await options.serverOp();
          if (res?.ok && res.accountsDirectory) {
            serverSynced = true;
            serverAccountsUpdatedAtRef.current = res.accountsUpdatedAt || mutationIso;
            if (options.mergeServerResponse !== false) {
              mergeDirectoryIntoAccounts(res.accountsDirectory);
            }
            realtimeHandleRef.current?.broadcastAccounts(res.accountsDirectory);
          } else if (res?.networkUnavailable) {
            serverOffline = true;
          }
        }

        // If no single-item serverOp was provided OR server returned 404 (e.g. ID mismatch),
        // push the full authoritative accounts list to server so server & disk stay 100% in sync.
        if (!serverSynced && !serverOffline && accountsRef.current.length > 0) {
          const fallbackSynced = await apiSyncAccountsFromCloud(
            accountsRef.current,
            mutationIso,
            false
          );
          if (fallbackSynced) {
            serverSynced = true;
            serverAccountsUpdatedAtRef.current =
              fallbackSynced.accountsUpdatedAt || mutationIso;
            if (options?.mergeServerResponse !== false) {
              mergeDirectoryIntoAccounts(fallbackSynced.accountsDirectory);
            }
            realtimeHandleRef.current?.broadcastAccounts(fallbackSynced.accountsDirectory);
          }
        }

        if (serverSynced) {
          accountsSyncMetaRef.current = {
            ...accountsSyncMetaRef.current,
            dirtyServer: false,
          };
          saveStoredAccountsSyncMeta(accountsSyncMetaRef.current);
        }

        const actorLabel =
          currentSessionRef.current?.fullName ||
          currentSessionRef.current?.username ||
          'Admin Yayasan';
        const supaAccRes = await writeAccountsDirectoryToSupabase(
          accountsRef.current,
          actorLabel,
          { userInitiated: true }
        );
        if (supaAccRes.ok) {
          pendingUserSupabaseAccountsWriteRef.current = null;
          supabaseConnectedRef.current = true;
          supabaseCanReadRef.current = true;
          supabaseCanWriteRef.current = true;
          supabaseLastSyncedAtRef.current = Date.now();
        } else if (!supaAccRes.skipped) {
          pendingUserSupabaseAccountsWriteRef.current = { actorLabel };
        }

        if (firebaseSyncRef.current.isAdmin && firebaseSyncRef.current.uid) {
          try {
            await syncAccountsAndInvitesToFirestore(
              accountsRef.current,
              firebaseSyncRef.current.uid
            );
            cloudAccountsUpdatedAtRef.current = Math.max(
              cloudAccountsUpdatedAtRef.current,
              Date.now()
            );
            accountsSyncMetaRef.current = {
              ...accountsSyncMetaRef.current,
              dirtyCloud: false,
            };
            saveStoredAccountsSyncMeta(accountsSyncMetaRef.current);
          } catch (err) {
            console.error('Gagal menyinkronkan direktori akun ke Firestore:', err);
            if (options?.failureNotice) {
              notifySyncFailure(options.failureNotice);
            }
          }
        }
      } finally {
        inFlightAccountsWriteRef.current = Math.max(0, inFlightAccountsWriteRef.current - 1);
      }
    },
    [mergeDirectoryIntoAccounts, notifySyncFailure]
  );

  const applyRemoteDomain = useCallback(
    <K extends DomainKey>(
      domainKey: K,
      rawValue: PersistedState[K],
      source: 'server' | 'sse' | 'broadcast' | 'firestore' | 'supabase',
      meta?: {
        updatedAtMs?: number;
        version?: number;
        updatedAt?: string;
        updatedBy?: string;
      }
    ) => {
      // Never let stale intermediate echoes overwrite local state while our own writes are in flight
      if (source === 'firestore' && (inFlightCloudWritesRef.current[domainKey] ?? 0) > 0) {
        return;
      }
      if (source === 'supabase' && (inFlightSupabaseWritesRef.current[domainKey] ?? 0) > 0) {
        return;
      }
      if (
        (source === 'server' || source === 'sse') &&
        (inFlightServerWritesRef.current[domainKey] ?? 0) > 0
      ) {
        return;
      }

      // SUPABASE IS THE AUTHORITATIVE PRIMARY SOURCE OF TRUTH:
      // Always pull & render directly from Supabase without ever letting localStorage,
      // IndexedDB, dummy seed data, or stale server disk overwrite Supabase.
      // Only guard against rolling back a strictly newer live Firestore snapshot already received in this session.
      if (source === 'supabase') {
        const supaMs =
          meta?.updatedAtMs ??
          (meta?.updatedAt ? Date.parse(meta.updatedAt) || 0 : 0);

        // Anti-clobber guard: NEVER let a periodic/in-flight Supabase poll overwrite a pending
        // or in-flight local user edit (e.g. teacher email/WA/PIN/photo save that hasn't settled yet).
        // For academicCalendar with persisted pending mutations, merge non-destructively below instead
        // of discarding remote events so concurrent edits from other admins still appear immediately.
        const hasPendingCalQueue =
          domainKey === 'academicCalendar' &&
          hasPendingCalendarQueueItems(pendingCalendarQueueRef.current);
        const hasPendingAnnQueue =
          domainKey === 'announcements' &&
          hasPendingAnnouncementQueueItems(pendingAnnouncementQueueRef.current);
        if (
          (inFlightSupabaseWritesRef.current[domainKey] ?? 0) > 0 ||
          (!hasPendingCalQueue && !hasPendingAnnQueue && pendingUserSupabaseWritesRef.current.has(domainKey))
        ) {
          return;
        }
        const localDomainMeta = domainMetaRef.current[domainKey];
        if (
          !hasPendingCalQueue &&
          !hasPendingAnnQueue &&
          localDomainMeta?.dirtyCloud &&
          localDomainMeta.updatedAtMs > 0 &&
          (supaMs === 0 || supaMs < localDomainMeta.updatedAtMs - 1500)
        ) {
          return;
        }

        if (supaMs > 0) {
          supabaseUpdatedAtRef.current[domainKey] = Math.max(
            supabaseUpdatedAtRef.current[domainKey] ?? 0,
            supaMs
          );
        }
        const fsMs = firestoreUpdatedAtRef.current[domainKey] ?? 0;
        // For academicCalendar & announcements, Supabase is ALWAYS authoritative
        // (never let a cached/older Firestore snapshot block them on Republish or cold boot).
        if (
          domainKey !== 'academicCalendar' &&
          domainKey !== 'announcements' &&
          fsMs > 0 &&
          supaMs > 0 &&
          fsMs > supaMs + 1500
        ) {
          supabaseHydratedDomainsRef.current.add(domainKey);
          return;
        }

        let normalizedSupa = normalizeDomainValue(domainKey, rawValue);
        let announcementsStillHasPendingQueue = false;
        if (domainKey === 'announcements' && Array.isArray(normalizedSupa)) {
          const activeSupaAnnIds = (normalizedSupa as Announcement[])
            .map((a) => a.id)
            .filter(Boolean);
          if (activeSupaAnnIds.length > 0) {
            pruneDeletedAnnouncementIds(activeSupaAnnIds);
          }
          if (localSessionDeletedAnnIdsRef.current.size > 0) {
            normalizedSupa = (normalizedSupa as Announcement[]).filter(
              (a) => !localSessionDeletedAnnIdsRef.current.has(a.id)
            ) as unknown as PersistedState[K];
          }
          if (hasPendingAnnouncementQueueItems(pendingAnnouncementQueueRef.current)) {
            const combinedDeleted = new Set<string>([
              ...Array.from(deletedAnnouncementIdsRef.current),
              ...Array.from(localSessionDeletedAnnIdsRef.current),
            ]);
            const mergedRes = mergePendingAnnouncementQueueIntoList(
              normalizedSupa as Announcement[],
              pendingAnnouncementQueueRef.current,
              combinedDeleted
            );
            normalizedSupa = mergedRes.merged as unknown as PersistedState[K];
            announcementsStillHasPendingQueue = mergedRes.stillPending;
            if (!mergedRes.stillPending) {
              persistPendingAnnouncementQueue(null);
              pendingUserSupabaseWritesRef.current.delete('announcements');
            } else if (pendingAnnouncementQueueRef.current) {
              pendingUserSupabaseWritesRef.current.set('announcements', {
                actorLabel: pendingAnnouncementQueueRef.current.actorLabel,
                explicitDeletedIds: Array.from(
                  new Set([
                    ...pendingAnnouncementQueueRef.current.deletedIds,
                    ...Array.from(deletedAnnouncementIdsRef.current),
                  ])
                ),
              });
            }
          }
        }
        let calendarStillHasPendingQueue = false;
        if (domainKey === 'academicCalendar' && Array.isArray(normalizedSupa)) {
          // NEVER prune deletedCalendarIds; ALWAYS filter out deleted calendar tombstones!
          if (deletedCalendarIdsRef.current.size > 0 || localSessionDeletedCalIdsRef.current.size > 0) {
            normalizedSupa = (normalizedSupa as AcademicCalendarEvent[]).filter(
              (ev) =>
                !deletedCalendarIdsRef.current.has(ev.id) &&
                !localSessionDeletedCalIdsRef.current.has(ev.id)
            ) as unknown as PersistedState[K];
          }
          // Preserve any locally added/edited/deleted calendar events waiting to flush to Supabase
          if (hasPendingCalendarQueueItems(pendingCalendarQueueRef.current)) {
            const combinedDeleted = new Set<string>([
              ...Array.from(deletedCalendarIdsRef.current),
              ...Array.from(localSessionDeletedCalIdsRef.current),
            ]);
            const mergedRes = mergePendingCalendarQueueIntoList(
              normalizedSupa as AcademicCalendarEvent[],
              pendingCalendarQueueRef.current,
              combinedDeleted
            );
            normalizedSupa = mergedRes.merged as unknown as PersistedState[K];
            calendarStillHasPendingQueue = mergedRes.stillPending;
            if (!mergedRes.stillPending) {
              persistPendingCalendarQueue(null);
              pendingUserSupabaseWritesRef.current.delete('academicCalendar');
            } else if (pendingCalendarQueueRef.current) {
              pendingUserSupabaseWritesRef.current.set('academicCalendar', {
                actorLabel: pendingCalendarQueueRef.current.actorLabel,
                explicitDeletedIds: Array.from(
                  new Set([
                    ...pendingCalendarQueueRef.current.deletedIds,
                    ...Array.from(deletedCalendarIdsRef.current),
                  ])
                ),
              });
            }
          }
        }
        if (
          domainKey === 'teachers' &&
          Array.isArray(normalizedSupa) &&
          Array.isArray(stateRef.current.teachers) &&
          stateRef.current.teachers.length > 0
        ) {
          const localPinById = new Map<string, string>();
          for (const loc of stateRef.current.teachers) {
            if (loc.id && loc.pin && loc.pin.trim()) {
              localPinById.set(loc.id, loc.pin);
            }
          }
          if (localPinById.size > 0) {
            normalizedSupa = (normalizedSupa as Teacher[]).map((t) =>
              !t.pin && localPinById.has(t.id) ? { ...t, pin: localPinById.get(t.id) } : t
            ) as unknown as PersistedState[K];
          }
        }
        normalizedSupa = reattachProtectedMedia(domainKey, normalizedSupa);
        recordMediaIntoVault(domainKey, normalizedSupa);
        const supaSig = computeStableSignature(normalizedSupa);
        supabaseHydratedDomainsRef.current.add(domainKey);
        lastSignatureRef.current[domainKey] = supaSig;
        const stillHasPendingQueue =
          calendarStillHasPendingQueue || announcementsStillHasPendingQueue;
        domainMetaRef.current[domainKey] = {
          ...domainMetaRef.current[domainKey],
          updatedAtMs:
            supaMs > 0
              ? Math.max(domainMetaRef.current[domainKey]?.updatedAtMs ?? 0, supaMs)
              : domainMetaRef.current[domainKey]?.updatedAtMs ?? 0,
          dirtyLocal: stillHasPendingQueue ? true : false,
          dirtyCloud: stillHasPendingQueue ? true : false,
        };
        saveStoredDomainMeta(domainMetaRef.current);
        setState((prev) => {
          if (computeStableSignature(prev[domainKey]) === supaSig) {
            return prev;
          }
          const next = { ...prev, [domainKey]: normalizedSupa };
          stateRef.current = next;
          if (idbHydratedRef.current) {
            persistWorkspaceStateLocally(STORAGE_KEY, next);
            if (
              domainKey === 'announcements' ||
              domainKey === 'academicCalendar' ||
              domainKey === 'attendance' ||
              domainKey === 'students' ||
              domainKey === 'teachers' ||
              domainKey === 'bills' ||
              domainKey === 'managementPhotos'
            ) {
              flushIndexedDbStateWrite(next);
            }
          }
          return next;
        });
        realtimeHandleRef.current?.broadcastDomain(
          domainKey,
          normalizedSupa,
          supaMs > 0 ? supaMs : Date.now()
        );
        // Refresh local Express server cache only (userInitiated=false so it NEVER writes back to Supabase)
        if (currentSessionRef.current) {
          const supaDeletedIds =
            domainKey === 'academicCalendar' && deletedCalendarIdsRef.current.size > 0
              ? Array.from(deletedCalendarIdsRef.current)
              : domainKey === 'announcements' && deletedAnnouncementIdsRef.current.size > 0
                ? Array.from(deletedAnnouncementIdsRef.current)
                : undefined;
          void syncDomainToServer(
            domainKey,
            normalizedSupa,
            'supabase-sync',
            supaMs > 0 ? supaMs : undefined,
            supaDeletedIds,
            false
          );
        }
        // Keep Cloud Firestore synchronized when Supabase holds strictly newer academicCalendar or announcements
        // so any older PWA client still listening on Firestore immediately converges.
        const sessRole = currentSessionRef.current?.role;
        const canMirrorCalOrAnnToFirestore =
          (domainKey === 'academicCalendar' &&
            (sessRole === 'admin' || sessRole === 'pembina' || sessRole === 'kepala_tpa')) ||
          (domainKey === 'announcements' &&
            (sessRole === 'admin' ||
              sessRole === 'kepala_tpa' ||
              sessRole === 'pembina' ||
              sessRole === 'bendahara' ||
              sessRole === 'bendahara_ra' ||
              sessRole === 'bendahara_tpa'));
        if (
          canMirrorCalOrAnnToFirestore &&
          ((domainKey === 'academicCalendar' && supaMs > 0) ||
            (supaMs > 0 && fsMs > 0 && supaMs > fsMs + 1500)) &&
          firebaseSyncRef.current.isWorkspaceMember &&
          firebaseSyncRef.current.uid &&
          !isFirestoreWriteQuotaPaused() &&
          lastFirestoreSigRef.current[domainKey] !== supaSig
        ) {
          void syncDomainToFirestore(
            domainKey,
            normalizedSupa,
            firebaseSyncRef.current.uid,
            {
              allowDeletes: false,
              explicitDeletedIds:
                domainKey === 'academicCalendar'
                  ? Array.from(deletedCalendarIdsRef.current)
                  : Array.from(deletedAnnouncementIdsRef.current),
            }
          );
        }
        return;
      }

      // REPUBLISH & COLD-BOOT PROTECTION FOR ACADEMIC CALENDAR & ANNOUNCEMENTS:
      // 1. While Supabase is configured and initial Supabase pull hasn't completed yet,
      //    NEVER let a pre-hydration Firestore or stale Preview server snapshot overwrite
      //    local state or bridge stale calendar/announcement items into Supabase!
      // 2. NEVER let an empty [] from server/firestore/sse wipe non-empty local/Supabase
      //    announcements or academicCalendar (only an authoritative Supabase read may empty them).
      if (domainKey === 'academicCalendar' || domainKey === 'announcements') {
        const localArr = Array.isArray(stateRef.current[domainKey])
          ? (stateRef.current[domainKey] as unknown[])
          : [];
        const incomingArr = Array.isArray(rawValue) ? (rawValue as unknown[]) : [];
        if (
          incomingArr.length === 0 &&
          localArr.length > 0 &&
          (source === 'server' || source === 'firestore' || source === 'sse')
        ) {
          return;
        }
        if (
          isSupabaseConfigured() &&
          !supabaseInitialPullCompletedRef.current &&
          (source === 'firestore' || source === 'server')
        ) {
          const incomingEarlyMs =
            meta?.updatedAtMs ??
            (meta?.updatedAt ? Date.parse(meta.updatedAt) || 0 : 0);
          if (source === 'firestore' && incomingEarlyMs > 0) {
            firestoreUpdatedAtRef.current[domainKey] = Math.max(
              firestoreUpdatedAtRef.current[domainKey] ?? 0,
              incomingEarlyMs
            );
          }
          return;
        }
      }

      let firestoreShouldBridgeToSupabase = false;
      let mergeFirestoreExtrasWithSupa = false;
      // When Supabase is active and already hydrated this domain:
      // - Never let stale local Express server snapshots overwrite Supabase's authoritative state.
      // - For academicCalendar: Supabase is the strict source of truth. NEVER resurrect deleted
      //   or missing calendar events from Firestore back into Supabase! If Firestore still holds
      //   stale or tombstoned calendar events, push Supabase's clean state UP to Firestore to purge them.
      if (isSupabaseConfigured() && supabaseHydratedDomainsRef.current.has(domainKey)) {
        if (source === 'server') {
          return;
        }
        if (source === 'firestore') {
          const incomingFsMs =
            meta?.updatedAtMs ??
            (meta?.updatedAt ? Date.parse(meta.updatedAt) || 0 : 0);
          const supaMs = supabaseUpdatedAtRef.current[domainKey] ?? 0;

          if (domainKey === 'academicCalendar') {
            if (incomingFsMs > 0) {
              firestoreUpdatedAtRef.current.academicCalendar = Math.max(
                firestoreUpdatedAtRef.current.academicCalendar ?? 0,
                incomingFsMs
              );
            }
            const sessRole = currentSessionRef.current?.role;
            const canPurgeStaleFsCal =
              sessRole === 'admin' || sessRole === 'pembina' || sessRole === 'kepala_tpa';
            const currentSupaCal = (stateRef.current.academicCalendar || []).filter(
              (ev) => !deletedCalendarIdsRef.current.has(ev.id)
            );
            const incomingFsCal = normalizeDomainValue(
              'academicCalendar',
              rawValue as PersistedState['academicCalendar']
            );
            const fsHasDeletedOrDiff =
              computeStableSignature(incomingFsCal) !== computeStableSignature(currentSupaCal);
            if (
              canPurgeStaleFsCal &&
              fsHasDeletedOrDiff &&
              firebaseSyncRef.current.isWorkspaceMember &&
              firebaseSyncRef.current.uid &&
              !isFirestoreWriteQuotaPaused()
            ) {
              void syncDomainToFirestore(
                'academicCalendar',
                currentSupaCal,
                firebaseSyncRef.current.uid,
                {
                  allowDeletes: false,
                  explicitDeletedIds: Array.from(deletedCalendarIdsRef.current),
                }
              );
            }
            return;
          }

          const isMissingMgmtPhotosInSupa =
            domainKey === 'managementPhotos' &&
            hasNonEmptyDomainData(
              'managementPhotos',
              rawValue as PersistedState['managementPhotos']
            ) &&
            !hasNonEmptyDomainData('managementPhotos', stateRef.current.managementPhotos);
          const isFirestoreStrictlyNewerThanSupa =
            incomingFsMs > 0 && (supaMs === 0 || incomingFsMs > supaMs + 1000);
          const currentSupaAnnIds =
            domainKey === 'announcements' && Array.isArray(stateRef.current.announcements)
              ? new Set(stateRef.current.announcements.map((a) => a.id))
              : new Set<string>();
          const hasPoisonedHiddenAnnouncements =
            domainKey === 'announcements' &&
            Array.isArray(rawValue) &&
            deletedAnnouncementIdsRef.current.size > 0 &&
            (rawValue as Announcement[]).some(
              (a) =>
                a?.id &&
                deletedAnnouncementIdsRef.current.has(a.id) &&
                !localSessionDeletedAnnIdsRef.current.has(a.id)
            );
          const hasFirestoreUndeletedExtras =
            domainKey === 'announcements' &&
            Array.isArray(rawValue) &&
            (rawValue as Announcement[]).some(
              (a) =>
                a?.id &&
                !currentSupaAnnIds.has(a.id) &&
                !deletedAnnouncementIdsRef.current.has(a.id) &&
                !localSessionDeletedAnnIdsRef.current.has(a.id)
            );
          if (
            !isFirestoreStrictlyNewerThanSupa &&
            !isMissingMgmtPhotosInSupa &&
            !hasPoisonedHiddenAnnouncements &&
            !hasFirestoreUndeletedExtras
          ) {
            if (incomingFsMs > 0) {
              firestoreUpdatedAtRef.current[domainKey] = Math.max(
                firestoreUpdatedAtRef.current[domainKey] ?? 0,
                incomingFsMs
              );
            }
            const sessRole = currentSessionRef.current?.role;
            const canPushSupaToFs =
              domainKey === 'announcements' &&
              (sessRole === 'admin' ||
                sessRole === 'kepala_tpa' ||
                sessRole === 'pembina' ||
                sessRole === 'bendahara' ||
                sessRole === 'bendahara_ra' ||
                sessRole === 'bendahara_tpa');
            if (
              canPushSupaToFs &&
              supaMs > 0 &&
              supaMs > incomingFsMs + 1500 &&
              firebaseSyncRef.current.isWorkspaceMember &&
              firebaseSyncRef.current.uid &&
              !isFirestoreWriteQuotaPaused()
            ) {
              const incomingFsSig = computeStableSignature(
                normalizeDomainValue(domainKey, rawValue)
              );
              const currentSupaVal = stateRef.current[domainKey];
              if (incomingFsSig !== computeStableSignature(currentSupaVal)) {
                void syncDomainToFirestore(
                  domainKey,
                  currentSupaVal,
                  firebaseSyncRef.current.uid,
                  {
                    allowDeletes: false,
                    explicitDeletedIds: Array.from(deletedAnnouncementIdsRef.current),
                  }
                );
              }
            }
            return;
          }
          firestoreShouldBridgeToSupabase = true;
          if (!isFirestoreStrictlyNewerThanSupa && hasFirestoreUndeletedExtras) {
            mergeFirestoreExtrasWithSupa = true;
          }
        }
      } else if (
        source === 'firestore' &&
        isSupabaseConfigured() &&
        supabaseInitialPullCompletedRef.current
      ) {
        // Only bridge from Firestore -> Supabase AFTER initial Supabase pull confirmed
        // Supabase genuinely did not have this domain row at all (prevents cold-boot/republish clobber!)
        if (hasNonEmptyDomainData(domainKey, rawValue)) {
          firestoreShouldBridgeToSupabase = true;
        }
      }

      let normalized = normalizeDomainValue(domainKey, rawValue);
      let prunedPoisonedAnnTombstones = false;
      if (domainKey === 'announcements' && Array.isArray(normalized)) {
        if (source === 'firestore' && firestoreShouldBridgeToSupabase) {
          let fsAnns = (normalized as Announcement[]).filter(
            (a) => !localSessionDeletedAnnIdsRef.current.has(a.id)
          );
          if (mergeFirestoreExtrasWithSupa) {
            const byId = new Map<string, Announcement>();
            for (const existing of stateRef.current.announcements || []) {
              if (existing?.id && !localSessionDeletedAnnIdsRef.current.has(existing.id)) {
                byId.set(existing.id, existing);
              }
            }
            for (const fsItem of fsAnns) {
              if (fsItem?.id && !byId.has(fsItem.id)) {
                byId.set(fsItem.id, fsItem);
              }
            }
            fsAnns = Array.from(byId.values());
          }
          normalized = fsAnns as unknown as PersistedState[K];
          const activeIds = fsAnns.map((a) => a.id).filter(Boolean);
          prunedPoisonedAnnTombstones = pruneDeletedAnnouncementIds(activeIds);
        } else if (deletedAnnouncementIdsRef.current.size > 0) {
          normalized = (normalized as Announcement[]).filter(
            (a) => !deletedAnnouncementIdsRef.current.has(a.id)
          ) as unknown as PersistedState[K];
        }
      }
      if (domainKey === 'academicCalendar' && Array.isArray(normalized)) {
        // ALWAYS filter out deleted calendar tombstones across ALL sources (never prune tombstones!)
        if (
          deletedCalendarIdsRef.current.size > 0 ||
          localSessionDeletedCalIdsRef.current.size > 0
        ) {
          normalized = (normalized as AcademicCalendarEvent[]).filter(
            (ev) =>
              !deletedCalendarIdsRef.current.has(ev.id) &&
              !localSessionDeletedCalIdsRef.current.has(ev.id)
          ) as unknown as PersistedState[K];
        }
      }
      normalized = reattachProtectedMedia(domainKey, normalized);
      recordMediaIntoVault(domainKey, normalized);
      const sig = computeStableSignature(normalized);
      const localMeta = domainMetaRef.current[domainKey];
      const incomingMs =
        meta?.updatedAtMs ??
        (meta?.updatedAt ? Date.parse(meta.updatedAt) || 0 : 0);
      const isServerSystemSeed =
        source === 'server' && (meta?.updatedBy === 'system' || incomingMs === 0);
      const localHasData = hasNonEmptyDomainData(domainKey, stateRef.current[domainKey]);
      const incomingHasData = hasNonEmptyDomainData(domainKey, normalized);

      const isNonAnnouncementEditorRole =
        currentSessionRef.current?.role === 'guru' || currentSessionRef.current?.role === 'wali';

      if (source === 'firestore') {
        if (incomingMs > 0) {
          firestoreUpdatedAtRef.current[domainKey] = Math.max(
            firestoreUpdatedAtRef.current[domainKey] ?? 0,
            incomingMs
          );
        }
        // Anti-clobber guard 1: NEVER overwrite an uncommitted local user edit (dirtyCloud = true)
        // regardless of client/server clock skew! Push the uncommitted local edit up to Cloud Firestore.
        const protectUncommittedLocal =
          domainKey === 'announcements' && isNonAnnouncementEditorRole
            ? false
            : Boolean(localMeta.dirtyCloud);
        // Anti-clobber guard 2: NEVER let an uninitialized empty Cloud collection (incomingMs === 0)
        // wipe real user data already present locally/on server — instead back it up to Cloud Firestore!
        const protectRealLocalOverUninitializedCloud =
          domainKey === 'announcements' && isNonAnnouncementEditorRole
            ? false
            : incomingMs === 0 && !incomingHasData && (localHasData || localMeta.updatedAtMs > 0);
        // Anti-clobber guard 3: If local/server already holds newer saved edits (e.g. from Wali WA+PIN
        // or password login) than Cloud Firestore, bridge those edits UP to Cloud instead of rolling back!
        const localServerNewerThanCloud =
          firestoreShouldBridgeToSupabase ||
          (domainKey === 'announcements' && isNonAnnouncementEditorRole)
            ? false
            : localMeta.updatedAtMs > 0 &&
              (incomingMs === 0 || localMeta.updatedAtMs > incomingMs + 1500);

        if (
          (protectUncommittedLocal ||
            protectRealLocalOverUninitializedCloud ||
            localServerNewerThanCloud) &&
          sig !== lastSignatureRef.current[domainKey]
        ) {
          // CRITICAL ANTI-WIPE MERGE: Before pushing local/server state UP to Firestore,
          // preserve any existing Firestore records (e.g. Unit TPA santri) missing from local
          // that were NOT explicitly deleted by the user.
          // Exception: NEVER resurrect deleted announcements or calendar events from an older Firestore snapshot.
          const cloudDeletedSet = pendingCloudDeletesRef.current[domainKey];
          const combinedAnnDeletes =
            domainKey === 'announcements'
              ? Array.from(
                  new Set([
                    ...Array.from(cloudDeletedSet || []),
                    ...Array.from(deletedAnnouncementIdsRef.current),
                  ])
                )
              : domainKey === 'academicCalendar'
                ? Array.from(
                    new Set([
                      ...Array.from(cloudDeletedSet || []),
                      ...Array.from(deletedCalendarIdsRef.current),
                    ])
                  )
                : Array.from(cloudDeletedSet || []);
          const { merged: safeMergedLocal, recoveredCount } =
            domainKey === 'announcements'
              ? {
                  merged: (
                    (stateRef.current.announcements || []).filter(
                      (a) => !deletedAnnouncementIdsRef.current.has(a.id)
                    ) as unknown as PersistedState[K]
                  ),
                  recoveredCount: 0,
                }
              : domainKey === 'academicCalendar'
                ? {
                    merged: (
                      (stateRef.current.academicCalendar || []).filter(
                        (ev) => !deletedCalendarIdsRef.current.has(ev.id)
                      ) as unknown as PersistedState[K]
                    ),
                    recoveredCount: 0,
                  }
                : mergeDomainMissingRecords(
                    domainKey,
                    stateRef.current[domainKey],
                    normalized,
                    cloudDeletedSet
                  );
          if (recoveredCount > 0) {
            const mergedSig = computeStableSignature(safeMergedLocal);
            lastSignatureRef.current[domainKey] = mergedSig;
            setState((prev) => {
              const next = { ...prev, [domainKey]: safeMergedLocal };
              stateRef.current = next;
              persistWorkspaceStateLocally(STORAGE_KEY, next);
              return next;
            });
            const actorLabel =
              currentSessionRef.current?.fullName ||
              currentSessionRef.current?.username ||
              'cloud-firestore';
            const preservedTs = Math.max(localMeta.updatedAtMs, incomingMs);
            void syncDomainToServer(
              domainKey,
              safeMergedLocal,
              actorLabel,
              preservedTs > 0 ? preservedTs : undefined
            );
          }
          if (
            firebaseSyncRef.current.isWorkspaceMember &&
            firebaseSyncRef.current.uid
          ) {
            void syncDomainToFirestore(
              domainKey,
              safeMergedLocal,
              firebaseSyncRef.current.uid,
              {
                allowDeletes: false,
                explicitDeletedIds: combinedAnnDeletes,
              }
            );
          }
          return;
        }
      }

      if (source === 'server') {
        const cloudMs = firestoreUpdatedAtRef.current[domainKey] ?? 0;
        const hasCloudNewer =
          firebaseSyncRef.current.isWorkspaceMember &&
          cloudMs > 0 &&
          (isServerSystemSeed || cloudMs > incomingMs + 1500);
        const localHasRealDataOverSystemSeed =
          isServerSystemSeed &&
          (Boolean(localMeta.dirtyLocal) ||
            Boolean(localMeta.dirtyCloud) ||
            localMeta.updatedAtMs > 0 ||
            localHasData ||
            cloudMs > 0);
        const isServerProxyCalOrAnn =
          !isSupabaseConfigured() &&
          !isServerSystemSeed &&
          !localMeta.dirtyLocal &&
          (domainKey === 'academicCalendar' || domainKey === 'announcements');
        const localEmptyWithIncomingData =
          !localMeta.dirtyLocal && !localHasData && incomingHasData;
        const localTimestampStrictlyNewer =
          !isServerProxyCalOrAnn &&
          !localEmptyWithIncomingData &&
          localMeta.updatedAtMs > 0 &&
          (incomingMs === 0 || localMeta.updatedAtMs > incomingMs + 1500);
        const localOrCloudIsNewer =
          isServerProxyCalOrAnn ||
          localEmptyWithIncomingData ||
          (domainKey === 'announcements' && isNonAnnouncementEditorRole && !localMeta.dirtyLocal)
            ? false
            : Boolean(localMeta.dirtyLocal) ||
              hasCloudNewer ||
              localHasRealDataOverSystemSeed ||
              localTimestampStrictlyNewer;

        if (localOrCloudIsNewer && sig !== lastSignatureRef.current[domainKey]) {
          // Preserve any non-deleted records present on the server (e.g. edits from WA+PIN sessions)
          // while keeping local/cloud records intact.
          // Exception: NEVER resurrect deleted announcements or calendar events from an older server snapshot.
          const serverDeletedSet = pendingServerDeletesRef.current[domainKey];
          const combinedServerDeletes =
            domainKey === 'announcements'
              ? Array.from(
                  new Set([
                    ...Array.from(serverDeletedSet || []),
                    ...Array.from(deletedAnnouncementIdsRef.current),
                  ])
                )
              : domainKey === 'academicCalendar'
                ? Array.from(
                    new Set([
                      ...Array.from(serverDeletedSet || []),
                      ...Array.from(deletedCalendarIdsRef.current),
                    ])
                  )
                : Array.from(serverDeletedSet || []);
          const { merged: safeMergedLocal, recoveredCount } =
            domainKey === 'announcements'
              ? {
                  merged: (
                    (stateRef.current.announcements || []).filter(
                      (a) => !deletedAnnouncementIdsRef.current.has(a.id)
                    ) as unknown as PersistedState[K]
                  ),
                  recoveredCount: 0,
                }
              : domainKey === 'academicCalendar'
                ? {
                    merged: (
                      (stateRef.current.academicCalendar || []).filter(
                        (ev) => !deletedCalendarIdsRef.current.has(ev.id)
                      ) as unknown as PersistedState[K]
                    ),
                    recoveredCount: 0,
                  }
                : mergeDomainMissingRecords(
                    domainKey,
                    stateRef.current[domainKey],
                    normalized,
                    serverDeletedSet
                  );
          if (recoveredCount > 0) {
            const mergedSig = computeStableSignature(safeMergedLocal);
            lastSignatureRef.current[domainKey] = mergedSig;
            setState((prev) => {
              const next = { ...prev, [domainKey]: safeMergedLocal };
              stateRef.current = next;
              persistWorkspaceStateLocally(STORAGE_KEY, next);
              return next;
            });
          }
          const actorLabel =
            currentSessionRef.current?.fullName ||
            currentSessionRef.current?.username ||
            'Pengguna RA';
          const effectiveSourceMs = Math.max(cloudMs, localMeta.updatedAtMs);
          void syncDomainToServer(
            domainKey,
            safeMergedLocal,
            actorLabel,
            effectiveSourceMs > 0 ? effectiveSourceMs : undefined,
            combinedServerDeletes
          );
          if (
            recoveredCount > 0 &&
            firebaseSyncRef.current.isWorkspaceMember &&
            firebaseSyncRef.current.uid
          ) {
            void syncDomainToFirestore(
              domainKey,
              safeMergedLocal,
              firebaseSyncRef.current.uid,
              { allowDeletes: false }
            );
          }
          return;
        }
      }

      if ((source === 'sse' || source === 'server') && meta?.version && meta?.updatedAt) {
        serverMetaRef.current[domainKey] = {
          version: meta.version,
          updatedAt: meta.updatedAt,
          updatedBy: meta.updatedBy || 'server',
        };
      }

      // Cross-unit & photo/attendance/calendar wipe guard when accepting remote updates:
      // Never let a stale single-unit or quota-delayed snapshot wipe existing RA/TPA records,
      // calendar events, management photos, or historical attendance dates in local state.
      let effectiveIncoming = normalized;
      let recoveredMissingUnitCount = 0;
      if (
        source === 'firestore' &&
        isFirestoreWriteQuotaPaused() &&
        domainKey !== 'announcements' &&
        domainKey !== 'academicCalendar'
      ) {
        const res = mergeDomainMissingRecords(
          domainKey,
          normalized,
          stateRef.current[domainKey],
          pendingCloudDeletesRef.current[domainKey]
        );
        effectiveIncoming = res.merged;
        recoveredMissingUnitCount = res.recoveredCount;
      } else if (
        source !== 'firestore' &&
        (domainKey === 'students' || domainKey === 'teachers')
      ) {
        const res = mergeDomainMissingRecords(
          domainKey,
          normalized,
          stateRef.current[domainKey],
          pendingServerDeletesRef.current[domainKey],
          { onlyRecoverMissingUnit: true }
        );
        effectiveIncoming = res.merged;
        recoveredMissingUnitCount = res.recoveredCount;
      } else if (
        domainKey === 'attendance' ||
        (source !== 'firestore' && domainKey === 'managementPhotos')
      ) {
        const res = mergeDomainMissingRecords(
          domainKey,
          normalized,
          stateRef.current[domainKey],
          source === 'firestore'
            ? pendingCloudDeletesRef.current[domainKey]
            : pendingServerDeletesRef.current[domainKey]
        );
        effectiveIncoming = res.merged;
        recoveredMissingUnitCount = res.recoveredCount;
      }
      const effectiveSig =
        recoveredMissingUnitCount > 0 ? computeStableSignature(effectiveIncoming) : sig;

      if (effectiveSig === lastSignatureRef.current[domainKey]) {
        if (source === 'firestore') {
          lastFirestoreSigRef.current[domainKey] = effectiveSig;
          domainMetaRef.current[domainKey] = {
            ...domainMetaRef.current[domainKey],
            updatedAtMs: Math.max(localMeta.updatedAtMs, incomingMs),
            dirtyCloud: false,
          };
          saveStoredDomainMeta(domainMetaRef.current);
        } else if (source === 'sse' || source === 'server') {
          domainMetaRef.current[domainKey] = {
            ...domainMetaRef.current[domainKey],
            updatedAtMs: isServerSystemSeed
              ? localMeta.updatedAtMs
              : Math.max(localMeta.updatedAtMs, incomingMs),
            serverVersion: Math.max(localMeta.serverVersion ?? 0, meta?.version ?? 0),
            dirtyLocal: false,
          };
          saveStoredDomainMeta(domainMetaRef.current);
          if (recoveredMissingUnitCount > 0) {
            const actorLabel =
              currentSessionRef.current?.fullName ||
              currentSessionRef.current?.username ||
              'cloud-firestore';
            const preservedTs = Math.max(localMeta.updatedAtMs, incomingMs);
            void syncDomainToServer(
              domainKey,
              effectiveIncoming,
              actorLabel,
              preservedTs > 0 ? preservedTs : undefined
            );
          }
          const cloudMs = firestoreUpdatedAtRef.current[domainKey] ?? 0;
          if (
            !isServerSystemSeed &&
            incomingMs > 0 &&
            firebaseSyncRef.current.isWorkspaceMember &&
            firebaseSyncRef.current.uid &&
            incomingMs > cloudMs + 1500 &&
            lastFirestoreSigRef.current[domainKey] !== effectiveSig
          ) {
            void syncDomainToFirestore(
              domainKey,
              effectiveIncoming,
              firebaseSyncRef.current.uid,
              { allowDeletes: false }
            );
          }
        }
        return;
      }

      lastSignatureRef.current[domainKey] = effectiveSig;
      if (source === 'firestore') {
        lastFirestoreSigRef.current[domainKey] = effectiveSig;
      }

      const nextUpdatedAtMs =
        source === 'firestore'
          ? incomingMs > 0
            ? Math.max(localMeta.updatedAtMs, incomingMs)
            : localMeta.updatedAtMs
          : isServerSystemSeed
            ? localMeta.updatedAtMs
            : Math.max(localMeta.updatedAtMs, incomingMs);

      domainMetaRef.current[domainKey] = {
        updatedAtMs: nextUpdatedAtMs,
        serverVersion:
          source === 'sse' || source === 'server'
            ? Math.max(localMeta.serverVersion ?? 0, meta?.version ?? 0)
            : localMeta.serverVersion,
        dirtyLocal: false,
        dirtyCloud:
          source === 'firestore'
            ? recoveredMissingUnitCount > 0 && isFirestoreWriteQuotaPaused()
              ? true
              : false
            : Boolean(localMeta.dirtyCloud),
      };
      saveStoredDomainMeta(domainMetaRef.current);

      const prevAnnouncements =
        domainKey === 'announcements' && Array.isArray(stateRef.current.announcements)
          ? stateRef.current.announcements
          : [];
      const nextAnnouncementIds =
        domainKey === 'announcements' && Array.isArray(effectiveIncoming)
          ? new Set((effectiveIncoming as Announcement[]).map((a) => a.id))
          : null;
      const removedAnnouncements =
        nextAnnouncementIds && prevAnnouncements.length > 0
          ? prevAnnouncements.filter((a) => !nextAnnouncementIds.has(a.id))
          : [];
      const removedAnnouncementIds = removedAnnouncements.map((a) => a.id);

      const prevCalendarEvents =
        domainKey === 'academicCalendar' && Array.isArray(stateRef.current.academicCalendar)
          ? stateRef.current.academicCalendar
          : [];
      const nextCalendarIds =
        domainKey === 'academicCalendar' && Array.isArray(effectiveIncoming)
          ? new Set((effectiveIncoming as AcademicCalendarEvent[]).map((ev) => ev.id))
          : null;
      const removedCalendarIds =
        nextCalendarIds && prevCalendarEvents.length > 0
          ? prevCalendarEvents.filter((ev) => ev.id && !nextCalendarIds.has(ev.id)).map((ev) => ev.id)
          : [];
      const removedExplicitIds =
        removedAnnouncementIds.length > 0
          ? removedAnnouncementIds
          : removedCalendarIds;

      effectiveIncoming = reattachProtectedMedia(domainKey, effectiveIncoming);
      recordMediaIntoVault(domainKey, effectiveIncoming);
      setState((prev) => {
        const next = { ...prev, [domainKey]: effectiveIncoming };
        stateRef.current = next;
        if (idbHydratedRef.current) {
          persistWorkspaceStateLocally(STORAGE_KEY, next);
          if (
            domainKey === 'announcements' ||
            domainKey === 'academicCalendar' ||
            domainKey === 'attendance' ||
            domainKey === 'students' ||
            domainKey === 'teachers' ||
            domainKey === 'bills' ||
            domainKey === 'managementPhotos'
          ) {
            flushIndexedDbStateWrite(next);
          }
        }
        return next;
      });

      // Never speculatively blacklist calendar or announcement IDs just from diffing two different sources;
      // tombstones are only recorded on explicit user deletion or explicit deletedCalendarIds / deletedAnnouncementIds sync.

      if (removedAnnouncements.length > 0) {
        const linkedNotifIds = findLinkedAnnouncementNotificationIds(
          notificationsRef.current,
          removedAnnouncements
        );
        if (linkedNotifIds.length > 0) {
          rememberDeletedNotificationIds(linkedNotifIds);
          const linkedIdSet = new Set(linkedNotifIds);
          setNotifications((prev) => prev.filter((n) => !linkedIdSet.has(n.id)));
        }
      }

      if (source === 'firestore') {
        realtimeHandleRef.current?.broadcastDomain(
          domainKey,
          effectiveIncoming,
          nextUpdatedAtMs || Date.now()
        );
        if (recoveredMissingUnitCount > 0 && firebaseSyncRef.current.isWorkspaceMember && firebaseSyncRef.current.uid) {
          // Local/SSE held fresher attendance entries than Firestore — push merged result right back up!
          void syncDomainToFirestore(
            domainKey,
            effectiveIncoming,
            firebaseSyncRef.current.uid,
            { allowDeletes: false }
          );
        }
        if (firestoreShouldBridgeToSupabase && isSupabaseConfigured()) {
          const bridgeActor =
            currentSessionRef.current?.fullName ||
            currentSessionRef.current?.username ||
            'cloud-firestore-bridge';
          const bridgeExplicitDeletes =
            domainKey === 'academicCalendar'
              ? Array.from(deletedCalendarIdsRef.current)
              : domainKey === 'announcements'
                ? Array.from(deletedAnnouncementIdsRef.current)
                : undefined;
          void writeDomainToSupabase(domainKey, effectiveIncoming, bridgeActor, {
            userInitiated: true,
            mergeWithRemote: true,
            forceWrite: true,
            explicitDeletedIds:
              bridgeExplicitDeletes && bridgeExplicitDeletes.length > 0
                ? bridgeExplicitDeletes
                : undefined,
          }).then((bridgeRes) => {
            if (bridgeRes.ok && bridgeRes.updatedAtMs) {
              supabaseUpdatedAtRef.current[domainKey] = Math.max(
                supabaseUpdatedAtRef.current[domainKey] ?? 0,
                bridgeRes.updatedAtMs
              );
              supabaseHydratedDomainsRef.current.add(domainKey);
              supabaseLastSyncedAtRef.current = Date.now();
            }
          });
          if (prunedPoisonedAnnTombstones) {
            void writeDeletedAnnouncementIdsToSupabase(
              Array.from(deletedAnnouncementIdsRef.current),
              bridgeActor,
              { userInitiated: true, replace: true }
            );
          }
        }
        if (
          incomingMs > 0 ||
          incomingHasData ||
          removedExplicitIds.length > 0 ||
          recoveredMissingUnitCount > 0 ||
          firestoreShouldBridgeToSupabase
        ) {
          const preservedServerTs = Math.max(nextUpdatedAtMs, incomingMs);
          void syncDomainToServer(
            domainKey,
            effectiveIncoming,
            firestoreShouldBridgeToSupabase
              ? 'cloud-firestore-bridge'
              : currentSessionRef.current?.fullName || 'cloud-firestore',
            preservedServerTs > 0 ? preservedServerTs : undefined,
            firestoreShouldBridgeToSupabase
              ? []
              : removedExplicitIds.length > 0
                ? removedExplicitIds
                : undefined,
            firestoreShouldBridgeToSupabase
          ).then((synced) => {
            if (!synced) {
              domainMetaRef.current[domainKey] = {
                ...domainMetaRef.current[domainKey],
                dirtyLocal: true,
              };
              saveStoredDomainMeta(domainMetaRef.current);
            }
          });
        }
      } else if (recoveredMissingUnitCount > 0) {
        const actorLabel =
          currentSessionRef.current?.fullName ||
          currentSessionRef.current?.username ||
          'cloud-firestore';
        const preservedRecoveredTs = Math.max(nextUpdatedAtMs, incomingMs);
        void syncDomainToServer(
          domainKey,
          effectiveIncoming,
          actorLabel,
          preservedRecoveredTs > 0 ? preservedRecoveredTs : undefined
        );
        if (firebaseSyncRef.current.isWorkspaceMember && firebaseSyncRef.current.uid) {
          void syncDomainToFirestore(
            domainKey,
            effectiveIncoming,
            firebaseSyncRef.current.uid,
            { allowDeletes: false }
          );
        }
      } else if (
        (source === 'sse' || source === 'server') &&
        !isServerSystemSeed &&
        incomingMs > 0 &&
        firebaseSyncRef.current.isWorkspaceMember &&
        firebaseSyncRef.current.uid &&
        !isFirestoreWriteQuotaPaused() &&
        lastFirestoreSigRef.current[domainKey] !== effectiveSig
      ) {
        const cloudMs = firestoreUpdatedAtRef.current[domainKey] ?? 0;
        if (
          incomingMs > cloudMs + 1500 ||
          removedExplicitIds.length > 0
        ) {
          void syncDomainToFirestore(
            domainKey,
            effectiveIncoming,
            firebaseSyncRef.current.uid,
            {
              allowDeletes: domainKey === 'academicCalendar',
              explicitDeletedIds:
                domainKey === 'academicCalendar'
                  ? Array.from(
                      new Set([
                        ...removedExplicitIds,
                        ...Array.from(deletedCalendarIdsRef.current),
                      ])
                    )
                  : removedExplicitIds.length > 0
                    ? removedExplicitIds
                    : undefined,
            }
          );
        }
      }
    },
    [
      findLinkedAnnouncementNotificationIds,
      hasPendingCalendarQueueItems,
      mergeDomainMissingRecords,
      mergePendingCalendarQueueIntoList,
      persistPendingCalendarQueue,
      pruneDeletedAnnouncementIds,
      reattachProtectedMedia,
      recordMediaIntoVault,
      rememberDeletedAnnouncementIds,
      rememberDeletedCalendarIds,
      rememberDeletedNotificationIds,
      syncDomainToFirestore,
      syncDomainToServer,
    ]
  );

  const flushPendingMutations = useCallback(async () => {
    const actorLabel =
      currentSessionRef.current?.fullName ||
      currentSessionRef.current?.username ||
      'Pengguna RA';

    for (const domainKey of ALL_DOMAIN_KEYS) {
      // Never flush stale localStorage academicCalendar before Supabase hydrates after Republish/reload
      if (
        domainKey === 'academicCalendar' &&
        isSupabaseConfigured() &&
        !supabaseInitialPullCompletedRef.current
      ) {
        continue;
      }
      const meta = domainMetaRef.current[domainKey];
      if (meta?.dirtyLocal) {
        await syncDomainToServer(
          domainKey,
          stateRef.current[domainKey],
          actorLabel,
          meta.updatedAtMs > 0 ? meta.updatedAtMs : undefined,
          Array.from(pendingServerDeletesRef.current[domainKey] || [])
        );
      }
      if (
        meta?.dirtyCloud &&
        firebaseSyncRef.current.isWorkspaceMember &&
        firebaseSyncRef.current.uid &&
        !isFirestoreWriteQuotaPaused()
      ) {
        await syncDomainToFirestore(
          domainKey,
          stateRef.current[domainKey],
          firebaseSyncRef.current.uid,
          {
            allowDeletes: domainKey === 'academicCalendar',
            explicitDeletedIds: Array.from(
              new Set([
                ...Array.from(pendingCloudDeletesRef.current[domainKey] || []),
                ...(domainKey === 'academicCalendar'
                  ? Array.from(deletedCalendarIdsRef.current)
                  : []),
              ])
            ),
          }
        );
      }
      const pendingSupa = pendingUserSupabaseWritesRef.current.get(domainKey);
      if (pendingSupa) {
        const supaRes = await writeDomainToSupabase(
          domainKey,
          stateRef.current[domainKey],
          pendingSupa.actorLabel,
          {
            userInitiated: true,
            explicitDeletedIds:
              pendingSupa.explicitDeletedIds.length > 0
                ? pendingSupa.explicitDeletedIds
                : undefined,
            mergeWithRemote: true,
          }
        );
        if (supaRes.ok) {
          pendingUserSupabaseWritesRef.current.delete(domainKey);
          if (domainKey === 'academicCalendar') {
            persistPendingCalendarQueue(null);
          }
          supabaseConnectedRef.current = true;
          supabaseCanReadRef.current = true;
          supabaseCanWriteRef.current = true;
          supabaseLastSyncedAtRef.current = Date.now();
        }
      }
    }

    if (pendingUserSupabaseAccountsWriteRef.current && accountsRef.current.length > 0) {
      const supaAccRes = await writeAccountsDirectoryToSupabase(
        accountsRef.current,
        pendingUserSupabaseAccountsWriteRef.current.actorLabel,
        { userInitiated: true }
      );
      if (supaAccRes.ok) {
        pendingUserSupabaseAccountsWriteRef.current = null;
      }
    }

    // Retry any pending account directory mutations (server & Cloud Firestore)
    const accSyncMeta = accountsSyncMetaRef.current;
    if (
      accSyncMeta.dirtyServer &&
      inFlightAccountsWriteRef.current === 0 &&
      accountsRef.current.length > 0
    ) {
      const iso =
        accSyncMeta.updatedAtMs > 0
          ? new Date(accSyncMeta.updatedAtMs).toISOString()
          : new Date().toISOString();
      const synced = await apiSyncAccountsFromCloud(accountsRef.current, iso, false);
      if (synced) {
        serverAccountsUpdatedAtRef.current = synced.accountsUpdatedAt || iso;
        accountsSyncMetaRef.current = {
          ...accountsSyncMetaRef.current,
          dirtyServer: false,
        };
        saveStoredAccountsSyncMeta(accountsSyncMetaRef.current);
      }
    }
    if (
      accSyncMeta.dirtyCloud &&
      inFlightAccountsWriteRef.current === 0 &&
      firebaseSyncRef.current.isAdmin &&
      firebaseSyncRef.current.uid &&
      accountsRef.current.length > 0 &&
      !isFirestoreWriteQuotaPaused()
    ) {
      try {
        await syncAccountsAndInvitesToFirestore(
          accountsRef.current,
          firebaseSyncRef.current.uid
        );
        cloudAccountsUpdatedAtRef.current = Math.max(
          cloudAccountsUpdatedAtRef.current,
          Date.now()
        );
        accountsSyncMetaRef.current = {
          ...accountsSyncMetaRef.current,
          dirtyCloud: false,
        };
        saveStoredAccountsSyncMeta(accountsSyncMetaRef.current);
      } catch {
        // Keep dirtyCloud=true so next reconnect/poll retries automatically
      }
    }
    refreshCloudSyncInfo();
  }, [persistPendingCalendarQueue, refreshCloudSyncInfo, syncDomainToFirestore, syncDomainToServer]);

  const syncDomainToSupabase = useCallback(
    async <K extends DomainKey>(
      domainKey: K,
      value: PersistedState[K],
      actorLabel: string,
      userInitiated = false,
      explicitDeletedIds?: string[],
      options?: { silent?: boolean }
    ): Promise<boolean> => {
      if (!userInitiated) return false;
      const isSilent = Boolean(options?.silent);
      const effectiveExplicitDeletedIds = Array.from(
        new Set([
          ...(explicitDeletedIds || []),
          ...(domainKey === 'announcements'
            ? Array.from(deletedAnnouncementIdsRef.current)
            : []),
          ...(domainKey === 'academicCalendar'
            ? Array.from(deletedCalendarIdsRef.current)
            : []),
        ])
      );
      const ready = isSupabaseConfigured() || (await initRuntimeSupabaseConfig());
      const coreDomainLabelMap: Partial<Record<DomainKey, string>> = {
        students: 'Data Murid/Santri',
        teachers: 'Data Guru & Pegawai',
        savingsTx: 'Transaksi Tabungan',
        bills: 'Tagihan SPP & Infaq',
        receipts: 'Kuitansi Pembayaran',
        cashbook: 'Kas & Keuangan Yayasan',
        attendance: 'Absensi Siswa/Santri',
        academicCalendar: 'Agenda Kalender Akademik',
        announcements: 'Pengumuman',
      };
      const domainNoticeLabel = coreDomainLabelMap[domainKey];
      if (!ready) {
        pendingUserSupabaseWritesRef.current.set(domainKey, {
          actorLabel,
          explicitDeletedIds: effectiveExplicitDeletedIds,
        });
        if (domainNoticeLabel && !isSilent) {
          notifySyncFailure(
            `${domainNoticeLabel} belum dapat dikirim ke Supabase karena konfigurasi/koneksi cloud belum siap. Periksa koneksi lalu coba sinkronkan ulang.`
          );
        }
        return false;
      }
      const sig = computeStableSignature(value);
      inFlightSupabaseWritesRef.current[domainKey] =
        (inFlightSupabaseWritesRef.current[domainKey] ?? 0) + 1;
      try {
        const res = await writeDomainToSupabase(domainKey, value, actorLabel, {
          userInitiated: true,
          explicitDeletedIds: effectiveExplicitDeletedIds,
          mergeWithRemote: true,
        });
        if (res.ok) {
          pendingUserSupabaseWritesRef.current.delete(domainKey);
          supabaseConnectedRef.current = true;
          supabaseCanReadRef.current = true;
          supabaseCanWriteRef.current = true;
          supabaseLastSyncedAtRef.current = Date.now();
          supabaseHydratedDomainsRef.current.add(domainKey);
          if (res.updatedAtMs) {
            supabaseUpdatedAtRef.current[domainKey] = Math.max(
              supabaseUpdatedAtRef.current[domainKey] ?? 0,
              res.updatedAtMs
            );
          }
          const isLatestLocal = computeStableSignature(stateRef.current[domainKey]) === sig;
          if (domainKey === 'academicCalendar' && isLatestLocal) {
            persistPendingCalendarQueue(null);
          }
          if (domainKey === 'announcements' && isLatestLocal) {
            persistPendingAnnouncementQueue(null);
          }
          // If safe read-merge-write incorporated concurrent edits from another Guru/Admin/PWA,
          // reflect the merged state locally immediately so both devices show identical data.
          if (isLatestLocal && res.mergedValue !== undefined) {
            let normalizedMerged = normalizeDomainValue(domainKey, res.mergedValue);
            if (
              domainKey === 'academicCalendar' &&
              Array.isArray(normalizedMerged) &&
              deletedCalendarIdsRef.current.size > 0
            ) {
              normalizedMerged = (normalizedMerged as AcademicCalendarEvent[]).filter(
                (ev) => !deletedCalendarIdsRef.current.has(ev.id)
              ) as unknown as PersistedState[K];
            } else if (
              domainKey === 'announcements' &&
              Array.isArray(normalizedMerged) &&
              deletedAnnouncementIdsRef.current.size > 0
            ) {
              normalizedMerged = (normalizedMerged as Announcement[]).filter(
                (a) => !deletedAnnouncementIdsRef.current.has(a.id)
              ) as unknown as PersistedState[K];
            }
            normalizedMerged = reattachProtectedMedia(
              domainKey,
              normalizedMerged,
              effectiveExplicitDeletedIds
            );
            recordMediaIntoVault(domainKey, normalizedMerged);
            const mergedSig = computeStableSignature(normalizedMerged);
            if (mergedSig !== sig) {
              lastSignatureRef.current[domainKey] = mergedSig;
              setState((prev) => {
                const next = { ...prev, [domainKey]: normalizedMerged };
                stateRef.current = next;
                if (idbHydratedRef.current) {
                  persistWorkspaceStateLocally(STORAGE_KEY, next);
                  if (domainKey === 'academicCalendar' || domainKey === 'announcements') {
                    flushIndexedDbStateWrite(next);
                  }
                }
                return next;
              });
            }
          }
          domainMetaRef.current[domainKey] = {
            ...domainMetaRef.current[domainKey],
            updatedAtMs: Math.max(
              domainMetaRef.current[domainKey]?.updatedAtMs ?? 0,
              res.updatedAtMs ?? Date.now()
            ),
            dirtyCloud: isLatestLocal ? false : domainMetaRef.current[domainKey].dirtyCloud,
          };
          saveStoredDomainMeta(domainMetaRef.current);
          refreshCloudSyncInfo();
          return true;
        }
        if (!res.skipped) {
          pendingUserSupabaseWritesRef.current.set(domainKey, {
            actorLabel,
            explicitDeletedIds: effectiveExplicitDeletedIds,
          });
          if (domainNoticeLabel && !isSilent) {
            notifySyncFailure(
              `${domainNoticeLabel} gagal tersimpan ke Supabase (${res.error || 'koneksi terputus'}). Periksa jaringan internet atau gunakan tombol Sinkronkan Semua Data Lokal ke Supabase.`
            );
          }
        }
        refreshCloudSyncInfo();
        return false;
      } finally {
        inFlightSupabaseWritesRef.current[domainKey] = Math.max(
          0,
          (inFlightSupabaseWritesRef.current[domainKey] ?? 1) - 1
        );
      }
    },
    [notifySyncFailure, persistPendingAnnouncementQueue, persistPendingCalendarQueue, reattachProtectedMedia, recordMediaIntoVault, refreshCloudSyncInfo]
  );

  const testCloudConnection = useCallback(async (): Promise<CloudConnectionTestResult> => {
    if (isSupabaseConfigured()) {
      const supa = await testSupabaseConnection();
      supabaseCheckedRef.current = true;
      supabaseConnectedRef.current = supa.connected;
      supabaseCanReadRef.current = supa.canRead;
      supabaseCanWriteRef.current = supa.canWrite;
      supabaseRealtimeActiveRef.current = supa.realtimeActive;
      supabaseActiveTableRef.current = supa.activeTable;
      cloudReachableRef.current = supa.connected;
      cloudLatencyRef.current = supa.latencyMs;
      cloudLastTestedAtRef.current = supa.checkedAtMs;
      cloudLastMessageRef.current = supa.message;
      if (supa.connected) {
        supabaseLastSyncedAtRef.current = Math.max(
          supabaseLastSyncedAtRef.current,
          Date.now()
        );
      }
      refreshCloudSyncInfo();
      return {
        status: supa.connected ? 'connected' : 'disconnected',
        reachable: supa.connected,
        quotaPaused: false,
        quotaResetAtMs: 0,
        authenticated: supa.connected,
        latencyMs: supa.latencyMs,
        checkedAtMs: supa.checkedAtMs,
        message: supa.message,
      };
    }

    const result = await testCloudDatabaseConnection();
    cloudReachableRef.current = result.reachable;
    cloudLatencyRef.current = result.latencyMs;
    cloudLastTestedAtRef.current = result.checkedAtMs;
    cloudLastMessageRef.current = result.message;
    refreshCloudSyncInfo();
    return result;
  }, [refreshCloudSyncInfo]);

  const syncLocalChangesToCloud = useCallback(async (): Promise<CloudSyncActionResult> => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      cloudReachableRef.current = false;
      supabaseConnectedRef.current = false;
      const msg =
        'Perangkat sedang offline. Sambungkan internet terlebih dahulu untuk menyinkronkan ke Cloud.';
      cloudLastMessageRef.current = msg;
      refreshCloudSyncInfo();
      return { ok: false, syncedDomains: [], skippedCount: ALL_DOMAIN_KEYS.length, message: msg };
    }

    const dirtyDomains = ALL_DOMAIN_KEYS.filter(
      (k) => Boolean(domainMetaRef.current[k]?.dirtyCloud)
    );
    const accountsDirty = Boolean(accountsSyncMetaRef.current.dirtyCloud);
    const localDirtyDomains = ALL_DOMAIN_KEYS.filter(
      (k) => Boolean(domainMetaRef.current[k]?.dirtyLocal)
    );

    const actorLabel =
      currentSessionRef.current?.fullName ||
      currentSessionRef.current?.username ||
      'Pengguna Yayasan';

    // Primary Cloud Path: Supabase (VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY)
    if (isSupabaseConfigured()) {
      cloudManualSyncingRef.current = true;
      refreshCloudSyncInfo();
      const syncedDomains: DomainKey[] = [];
      try {
        if (!supabaseConnectedRef.current) {
          const probe = await testSupabaseConnection();
          supabaseCheckedRef.current = true;
          supabaseConnectedRef.current = probe.connected;
          supabaseCanReadRef.current = probe.canRead;
          supabaseCanWriteRef.current = probe.canWrite;
          supabaseRealtimeActiveRef.current = probe.realtimeActive;
          supabaseActiveTableRef.current = probe.activeTable;
          cloudLatencyRef.current = probe.latencyMs;
          cloudLastTestedAtRef.current = probe.checkedAtMs;
          if (!probe.connected) {
            cloudLastMessageRef.current = probe.message;
            return {
              ok: false,
              syncedDomains: [],
              skippedCount: ALL_DOMAIN_KEYS.length,
              message: probe.message,
            };
          }
        }

        // 1. Flush any pending local server mutations first
        for (const domainKey of localDirtyDomains) {
          const meta = domainMetaRef.current[domainKey];
          await syncDomainToServer(
            domainKey,
            stateRef.current[domainKey],
            actorLabel,
            meta?.updatedAtMs > 0 ? meta.updatedAtMs : undefined,
            Array.from(pendingServerDeletesRef.current[domainKey] || [])
          );
        }

        if (dirtyDomains.length === 0 && localDirtyDomains.length === 0) {
          const msg =
            'Semua data lokal sudah sinkron dengan Supabase (Real-Time Aktif). Tidak ada perubahan baru yang dikirim.';
          cloudLastMessageRef.current = msg;
          return {
            ok: true,
            syncedDomains: [],
            skippedCount: ALL_DOMAIN_KEYS.length,
            message: msg,
          };
        }

        // 2. Push ONLY changed domains to Supabase (delta-only)
        let failedCount = 0;
        let missingTable = false;
        const targetDomains = dirtyDomains.length > 0 ? dirtyDomains : localDirtyDomains;
        for (const domainKey of targetDomains) {
          const explicitDeletes =
            domainKey === 'academicCalendar'
              ? Array.from(deletedCalendarIdsRef.current)
              : domainKey === 'announcements'
                ? Array.from(deletedAnnouncementIdsRef.current)
                : undefined;
          const res = await writeDomainToSupabase(
            domainKey,
            stateRef.current[domainKey],
            actorLabel,
            {
              userInitiated: true,
              explicitDeletedIds: explicitDeletes,
              mergeWithRemote: true,
            }
          );
          if (res.ok) {
            syncedDomains.push(domainKey);
            if (domainKey === 'academicCalendar') {
              persistPendingCalendarQueue(null);
              pendingUserSupabaseWritesRef.current.delete('academicCalendar');
            }
            if (domainKey === 'announcements') {
              persistPendingAnnouncementQueue(null);
              pendingUserSupabaseWritesRef.current.delete('announcements');
            }
            domainMetaRef.current[domainKey] = {
              ...domainMetaRef.current[domainKey],
              dirtyCloud: false,
            };
            supabaseLastSyncedAtRef.current = Date.now();
          } else {
            failedCount += 1;
            if (res.missingTable) missingTable = true;
          }
        }
        if (deletedCalendarIdsRef.current.size > 0) {
          void writeDeletedCalendarIdsToSupabase(
            Array.from(deletedCalendarIdsRef.current),
            actorLabel,
            { userInitiated: true }
          );
        }
        if (deletedAnnouncementIdsRef.current.size > 0) {
          void writeDeletedAnnouncementIdsToSupabase(
            Array.from(deletedAnnouncementIdsRef.current),
            actorLabel,
            { userInitiated: true }
          );
        }
        saveStoredDomainMeta(domainMetaRef.current);

        const skippedCount = Math.max(0, ALL_DOMAIN_KEYS.length - syncedDomains.length);
        if (failedCount > 0) {
          const msg = missingTable
            ? 'Terhubung ke Supabase, namun tabel workspace_domains belum ditemukan. Data lokal tetap tersimpan aman di server sekolah.'
            : `Berhasil menyinkronkan ${syncedDomains.length} kategori ke Supabase, namun ${failedCount} kategori tertunda.`;
          cloudLastMessageRef.current = msg;
          return { ok: syncedDomains.length > 0, syncedDomains, skippedCount, message: msg };
        }

        supabaseConnectedRef.current = true;
        supabaseCanReadRef.current = true;
        supabaseCanWriteRef.current = true;
        const msg =
          syncedDomains.length > 0
            ? `Berhasil menyinkronkan ${syncedDomains.length} kategori yang berubah ke Supabase (${skippedCount} kategori tidak berubah dilewati).`
            : 'Semua data lokal sudah sinkron dengan Supabase (Real-Time Aktif).';
        cloudLastMessageRef.current = msg;
        return { ok: true, syncedDomains, skippedCount, message: msg };
      } finally {
        cloudManualSyncingRef.current = false;
        refreshCloudSyncInfo();
      }
    }

    // Fallback Cloud Path: Firestore (when Supabase env vars are not configured)
    if (isFirestoreWriteQuotaPaused()) {
      const msg =
        'Mode Hemat Kuota sedang aktif karena kuota tulis harian Cloud Firestore penuh (reset otomatis pukul 15.00 WIB). Data tetap tersimpan aman di server sekolah.';
      cloudLastMessageRef.current = msg;
      refreshCloudSyncInfo();
      return { ok: false, syncedDomains: [], skippedCount: ALL_DOMAIN_KEYS.length, message: msg };
    }

    if (dirtyDomains.length === 0 && !accountsDirty && localDirtyDomains.length === 0) {
      const msg =
        'Semua data lokal sudah mutakhir dengan Cloud. Tidak ada perubahan baru yang dikirim (0 kuota terpakai).';
      cloudLastMessageRef.current = msg;
      refreshCloudSyncInfo();
      return { ok: true, syncedDomains: [], skippedCount: ALL_DOMAIN_KEYS.length, message: msg };
    }

    cloudManualSyncingRef.current = true;
    refreshCloudSyncInfo();

    const syncedDomains: DomainKey[] = [];

    try {
      // 1. Sync any local dirty domains to the school server first
      for (const domainKey of localDirtyDomains) {
        const meta = domainMetaRef.current[domainKey];
        await syncDomainToServer(
          domainKey,
          stateRef.current[domainKey],
          actorLabel,
          meta?.updatedAtMs > 0 ? meta.updatedAtMs : undefined,
          Array.from(pendingServerDeletesRef.current[domainKey] || [])
        );
      }

      // 2. Sync ONLY changed (dirtyCloud) domains to Cloud Firestore (delta-only to save quota)
      const uid = firebaseSyncRef.current.uid;
      const isMember = firebaseSyncRef.current.isWorkspaceMember;
      if (!uid || !isMember) {
        const msg =
          localDirtyDomains.length > 0
            ? `${localDirtyDomains.length} kategori tersimpan ke server sekolah. Untuk dorong langsung ke Cloud Firestore, masuk dengan akun Google/Email terverifikasi.`
            : 'Sesi saat ini menggunakan login lokal. Data sudah aman di server sekolah; login dengan Google/Email terverifikasi untuk sinkronisasi Cloud langsung.';
        cloudLastMessageRef.current = msg;
        return {
          ok: localDirtyDomains.length > 0,
          syncedDomains: localDirtyDomains,
          skippedCount: Math.max(0, ALL_DOMAIN_KEYS.length - localDirtyDomains.length),
          message: msg,
        };
      }

      let failedCount = 0;
      for (const domainKey of dirtyDomains) {
        if (isFirestoreWriteQuotaPaused()) {
          failedCount += 1;
          break;
        }
        const ok = await syncDomainToFirestore(
          domainKey,
          stateRef.current[domainKey],
          uid,
          {
            allowDeletes: false,
            explicitDeletedIds: Array.from(pendingCloudDeletesRef.current[domainKey] || []),
          }
        );
        if (ok) {
          syncedDomains.push(domainKey);
        } else {
          failedCount += 1;
        }
      }

      let accountsSynced = false;
      if (
        accountsDirty &&
        firebaseSyncRef.current.isAdmin &&
        accountsRef.current.length > 0 &&
        !isFirestoreWriteQuotaPaused()
      ) {
        try {
          await syncAccountsAndInvitesToFirestore(accountsRef.current, uid);
          cloudAccountsUpdatedAtRef.current = Math.max(
            cloudAccountsUpdatedAtRef.current,
            Date.now()
          );
          accountsSyncMetaRef.current = {
            ...accountsSyncMetaRef.current,
            dirtyCloud: false,
          };
          saveStoredAccountsSyncMeta(accountsSyncMetaRef.current);
          accountsSynced = true;
        } catch {
          failedCount += 1;
        }
      }

      const skippedCount = Math.max(0, ALL_DOMAIN_KEYS.length - syncedDomains.length);
      if (isFirestoreWriteQuotaPaused()) {
        const msg =
          'Kuota tulis harian Cloud Firestore tercapai saat sinkronisasi. Sistem beralih ke Mode Hemat Kuota; data tetap aman di server sekolah.';
        cloudLastMessageRef.current = msg;
        return { ok: false, syncedDomains, skippedCount, message: msg };
      }

      if (failedCount > 0) {
        const msg = `Berhasil menyinkronkan ${syncedDomains.length} kategori, namun ${failedCount} kategori tertunda. Coba lagi saat koneksi stabil.`;
        cloudLastMessageRef.current = msg;
        return { ok: false, syncedDomains, skippedCount, message: msg };
      }

      const syncedTotal = syncedDomains.length + (accountsSynced ? 1 : 0);
      const msg =
        syncedTotal > 0
          ? `Berhasil menyinkronkan ${syncedTotal} kategori yang berubah ke Cloud (${skippedCount} kategori tidak berubah dilewati agar hemat kuota).`
          : 'Semua data lokal sudah sinkron dengan Cloud (0 kuota terpakai).';
      cloudLastMessageRef.current = msg;
      return { ok: true, syncedDomains, skippedCount, message: msg };
    } finally {
      cloudManualSyncingRef.current = false;
      refreshCloudSyncInfo();
    }
  }, [persistPendingCalendarQueue, refreshCloudSyncInfo, syncDomainToFirestore, syncDomainToServer]);

  const migrateAllLocalDataToSupabase = useCallback(async (): Promise<SupabaseFullMigrationResult> => {
    const nowIso = new Date().toISOString();
    const actorLabel =
      currentSessionRef.current?.fullName ||
      currentSessionRef.current?.username ||
      'admin';

    // Gather ALL local snapshots on this device (active React state + localStorage + IndexedDB)
    // and merge cleanly by primary key so zero records are lost or duplicated.
    const mergedState: PersistedState = { ...stateRef.current };
    const extraStates: Partial<PersistedState>[] = [];

    try {
      const rawLs = localStorage.getItem(STORAGE_KEY);
      if (rawLs) {
        const parsed = JSON.parse(rawLs) as Partial<PersistedState>;
        if (parsed && typeof parsed === 'object') extraStates.push(parsed);
      }
    } catch {
      // ignore localStorage read error
    }

    try {
      const idbEnvelope = await loadFullStateFromIndexedDB();
      if (idbEnvelope?.state && typeof idbEnvelope.state === 'object') {
        extraStates.push(idbEnvelope.state);
      }
    } catch {
      // ignore IndexedDB read error
    }

    const mergeArrayByKey = <T extends Record<string, unknown>>(
      primary: T[],
      secondary: T[],
      keyFn: (item: T) => string
    ): T[] => {
      const byKey = new Map<string, T>();
      for (const item of secondary) {
        const k = keyFn(item);
        if (k) byKey.set(k, item);
      }
      for (const item of primary) {
        const k = keyFn(item);
        if (k) byKey.set(k, item);
      }
      return Array.from(byKey.values());
    };

    for (const extra of extraStates) {
      for (const dk of ALL_DOMAIN_KEYS) {
        const extraVal = extra[dk];
        if (!extraVal) continue;
        if (dk === 'managementPhotos') {
          if (typeof extraVal === 'object' && !Array.isArray(extraVal)) {
            mergedState.managementPhotos = {
              ...(extraVal as Record<string, string>),
              ...(mergedState.managementPhotos || {}),
            };
          }
          continue;
        }
        if (dk === 'attendance' && Array.isArray(extraVal)) {
          mergedState.attendance = mergeAttendanceArrays(
            mergedState.attendance,
            extraVal as AttendanceRecord[]
          ).merged;
          continue;
        }
        if (Array.isArray(extraVal) && Array.isArray(mergedState[dk])) {
          const keyFn =
            dk === 'receipts'
              ? (item: Record<string, unknown>) => String(item.receiptNo || item.id || '').trim()
              : (item: Record<string, unknown>) => String(item.id || '').trim();
          const mergedArr = mergeArrayByKey(
            mergedState[dk] as unknown as Record<string, unknown>[],
            extraVal as unknown as Record<string, unknown>[],
            keyFn
          );
          (mergedState as unknown as Record<string, unknown>)[dk] = stripLegacyDemoDataFromDomain(
            dk,
            mergedArr as unknown as PersistedState[typeof dk]
          );
        }
      }
    }

    // Gather all local accounts (stripped of password hashes for safe transport)
    const accMap = new Map<string, PublicAccountDirectoryItem>();
    const collectAccounts = (list: unknown) => {
      if (!Array.isArray(list)) return;
      for (const raw of list) {
        if (!raw || typeof raw !== 'object') continue;
        const a = raw as Partial<UserAccount>;
        if (!a.id || !a.username || !a.role || DEMO_ACCOUNT_IDS.has(a.id)) continue;
        accMap.set(a.id, {
          id: a.id,
          username: a.username,
          email: a.email || '',
          fullName: a.fullName || a.username,
          role: a.role,
          ...(a.unit ? { unit: a.unit } : {}),
          ...(a.classGroup ? { classGroup: a.classGroup } : {}),
          ...(Array.isArray(a.studentIds) ? { studentIds: a.studentIds } : {}),
          ...(a.teacherId ? { teacherId: a.teacherId } : {}),
          active: a.active !== false,
          createdAt: a.createdAt || nowIso,
          ...(a.lastLoginAt ? { lastLoginAt: a.lastLoginAt } : {}),
        });
      }
    };
    try {
      const rawLsAcc = localStorage.getItem(ACCOUNTS_STORAGE_KEY);
      if (rawLsAcc) collectAccounts(JSON.parse(rawLsAcc));
    } catch {
      // ignore
    }
    try {
      const idbAccounts = await loadAccountsFromIndexedDB();
      if (Array.isArray(idbAccounts)) collectAccounts(idbAccounts);
    } catch {
      // ignore
    }
    collectAccounts(accountsRef.current);
    const mergedPublicAccounts = Array.from(accMap.values());

    const emitMigrationToast = (
      title: string,
      description: string,
      tone: ToastMessage['tone']
    ) => {
      const id = `toast-mig-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { id, title, description, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4800);
    };

    cloudManualSyncingRef.current = true;
    refreshCloudSyncInfo();

    try {
      // 0) Upload all remaining local base64 profile photos & transfer proofs (< 100 KB)
      // to public Supabase Storage bucket `media-cendekia-nusantara` and replace with permanent URLs
      const mediaMigration = await migrateStateMediaToSupabaseStorage(mergedState);
      const stateWithCloudMedia = mediaMigration.state;
      const totalMediaUploaded =
        mediaMigration.uploadedStudentPhotos +
        mediaMigration.uploadedTeacherPhotos +
        mediaMigration.uploadedManagementPhotos +
        mediaMigration.uploadedTransferProofs;
      if (totalMediaUploaded > 0 || mediaMigration.linkedReceiptProofs > 0) {
        stateRef.current = stateWithCloudMedia;
        setState(stateWithCloudMedia);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(stateWithCloudMedia));
        } catch {
          // ignore localStorage quota limits
        }
      }
      const storageModuleResult: SupabaseMigrationModuleResult = {
        key: 'supabaseStorage',
        label: 'Foto Profil & Bukti Transfer (Storage)',
        table: `storage:${SUPABASE_MEDIA_BUCKET}`,
        count: totalMediaUploaded + mediaMigration.linkedReceiptProofs,
        ok: mediaMigration.failedCount === 0,
        ...(mediaMigration.failedCount > 0
          ? {
              error:
                mediaMigration.errors[0] ||
                (mediaMigration.bucketMissing
                  ? `Bucket ${SUPABASE_MEDIA_BUCKET} belum dibuat di Supabase Storage.`
                  : `${mediaMigration.failedCount} foto gagal diunggah ke Storage.`),
            }
          : {}),
      };

      // 1) Primary path: Authenticated Express server endpoint /api/supabase/migrate-all
      // (covers Agenda Surat Resmi, PPDB, Akun Wali Murid with hashes, Foto Pengurus, Kuitansi & all tables in one go)
      let serverResults: SupabaseMigrationModuleResult[] | null = [storageModuleResult];
      let serverOk = true;
      let serverPartial = false;
      let serverSyncedAt = nowIso;
      let serverTotal = stateWithCloudMedia.students.length + stateWithCloudMedia.teachers.length;

      if (serverResults) {
        const syncedNowMs = Date.now();
        supabaseConnectedRef.current = true;
        supabaseLastSyncedAtRef.current = syncedNowMs;
        for (const r of serverResults) {
          if (r.ok && (ALL_DOMAIN_KEYS as string[]).includes(r.key)) {
            const dk = r.key as DomainKey;
            pendingUserSupabaseWritesRef.current.delete(dk);
            domainMetaRef.current[dk] = {
              ...domainMetaRef.current[dk],
              updatedAtMs: syncedNowMs,
              dirtyCloud: false,
            };
          }
        }
        saveStoredDomainMeta(domainMetaRef.current);
        const failedItems = serverResults.filter((r) => !r.ok);
        const msg =
          failedItems.length === 0
            ? `Berhasil menyinkronkan ${serverTotal} data & media (${totalMediaUploaded} foto/bukti ke Storage) di ${serverResults.length} modul ke Cloud Supabase tanpa duplikasi.`
            : `Tersinkron ${serverResults.length - failedItems.length}/${serverResults.length} modul (${serverTotal} data). Modul belum siap: ${failedItems.map((f) => f.table).join(', ')}.`;
        cloudLastMessageRef.current = msg;
        emitMigrationToast(
          failedItems.length === 0 ? 'Sinkronisasi Penuh Supabase Berhasil' : 'Sinkronisasi Sebagian Berhasil',
          msg,
          failedItems.length === 0 ? 'teal' : 'amber'
        );
        return {
          ok: serverOk,
          partial: serverPartial,
          supabaseConfigured: true,
          syncedAt: serverSyncedAt,
          totalSyncedRecords: serverTotal,
          message: msg,
          results: serverResults,
        };
      }

      // Server-proxy enforcement: browsers never write directly to Supabase tables
      const msg =
        'Mode Demo Lokal aktif — seluruh data tersimpan di browser Anda tanpa server database eksternal.';
      cloudLastMessageRef.current = msg;
      emitMigrationToast('Supabase Server Belum Terkonfigurasi', msg, 'amber');
      return {
        ok: false,
        supabaseConfigured: false,
        syncedAt: nowIso,
        totalSyncedRecords: 0,
        message: msg,
        results: [storageModuleResult],
      };
    } finally {
      cloudManualSyncingRef.current = false;
      refreshCloudSyncInfo();
    }
  }, [refreshCloudSyncInfo]);

  const migrateFirestoreToSupabase = useCallback(async (): Promise<FirestoreToSupabaseMigrationResult> => {
    const nowIso = new Date().toISOString();
    const actorLabel =
      currentSessionRef.current?.fullName ||
      currentSessionRef.current?.username ||
      'admin';

    const emitMigrationToast = (
      title: string,
      description: string,
      tone: ToastMessage['tone']
    ) => {
      const id = `toast-fs2supa-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { id, title, description, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 6000);
    };

    cloudManualSyncingRef.current = true;
    refreshCloudSyncInfo();

    try {
      // 1) Read ALL collections from Cloud Firestore (Live Firestore + TPA Legacy) — strictly READ-ONLY
      const fsSnap = await readFullFirestoreSnapshotForSupabase({ interactiveSignIn: true });
      if (!fsSnap.ok) {
        const errMsg =
          fsSnap.error ||
          'Gagal membaca data dari Cloud Firestore. Pastikan akun Google Admin Yayasan sudah masuk.';
        cloudLastMessageRef.current = errMsg;
        emitMigrationToast('Gagal Membaca Cloud Firestore', errMsg, 'amber');
        return {
          ok: false,
          supabaseConfigured: isSupabaseConfigured(),
          syncedAt: nowIso,
          totalSyncedRecords: 0,
          message: errMsg,
          results: [],
          needsGoogleSignIn: fsSnap.needsGoogleSignIn,
          firestoreEmail: fsSnap.firestoreEmail,
          firestoreSummary: fsSnap.summary,
          warnings: fsSnap.warnings,
        };
      }

      // 2) Merge Firestore snapshot (primary source of historical RA + TPA truth) with existing non-demo local state
      const mergedState: PersistedState = { ...stateRef.current };
      const mergeArrayByKey = <T extends Record<string, unknown>>(
        primary: T[],
        secondary: T[],
        keyFn: (item: T) => string
      ): T[] => {
        const byKey = new Map<string, T>();
        for (const item of secondary) {
          const k = keyFn(item);
          if (k) byKey.set(k, item);
        }
        for (const item of primary) {
          const k = keyFn(item);
          if (k) byKey.set(k, item);
        }
        return Array.from(byKey.values());
      };

      for (const dk of ALL_DOMAIN_KEYS) {
        const fsVal = fsSnap.state[dk];
        if (!fsVal) continue;
        if (dk === 'managementPhotos') {
          if (typeof fsVal === 'object' && !Array.isArray(fsVal)) {
            mergedState.managementPhotos = {
              ...(mergedState.managementPhotos || {}),
              ...(fsVal as Record<string, string>),
            };
          }
          continue;
        }
        if (dk === 'attendance' && Array.isArray(fsVal)) {
          mergedState.attendance = mergeAttendanceArrays(
            fsVal as AttendanceRecord[],
            mergedState.attendance
          ).merged;
          continue;
        }
        if (Array.isArray(fsVal) && Array.isArray(mergedState[dk])) {
          const keyFn =
            dk === 'receipts'
              ? (item: Record<string, unknown>) => String(item.receiptNo || item.id || '').trim()
              : (item: Record<string, unknown>) => String(item.id || '').trim();
          const mergedArr = mergeArrayByKey(
            fsVal as unknown as Record<string, unknown>[],
            mergedState[dk] as unknown as Record<string, unknown>[],
            keyFn
          );
          (mergedState as unknown as Record<string, unknown>)[dk] = stripLegacyDemoDataFromDomain(
            dk,
            mergedArr as unknown as PersistedState[typeof dk]
          );
        }
      }

      // Merge accounts from Firestore (`staff_users` + `wali_accounts`) + existing accounts without duplicates
      const accMap = new Map<string, PublicAccountDirectoryItem>();
      for (const a of accountsRef.current) {
        if (!a.id || !a.username || !a.role || DEMO_ACCOUNT_IDS.has(a.id)) continue;
        accMap.set(a.id, {
          id: a.id,
          username: a.username,
          email: a.email || '',
          fullName: a.fullName || a.username,
          role: a.role,
          ...(a.unit ? { unit: a.unit } : {}),
          ...(a.classGroup ? { classGroup: a.classGroup } : {}),
          ...(Array.isArray(a.studentIds) ? { studentIds: a.studentIds } : {}),
          ...(a.teacherId ? { teacherId: a.teacherId } : {}),
          active: a.active !== false,
          createdAt: a.createdAt || nowIso,
          ...(a.lastLoginAt ? { lastLoginAt: a.lastLoginAt } : {}),
        });
      }
      for (const fa of fsSnap.accounts) {
        if (!fa.id || !fa.username || !fa.role || DEMO_ACCOUNT_IDS.has(fa.id)) continue;
        accMap.set(fa.id, fa);
      }
      const mergedPublicAccounts = Array.from(accMap.values());

      // 2.5) Upload any base64 profile photos & transfer proofs from Firestore into Supabase Storage (< 100 KB)
      const mediaMigration = await migrateStateMediaToSupabaseStorage(mergedState);
      const stateWithCloudMedia = mediaMigration.state;
      const totalMediaUploaded =
        mediaMigration.uploadedStudentPhotos +
        mediaMigration.uploadedTeacherPhotos +
        mediaMigration.uploadedManagementPhotos +
        mediaMigration.uploadedTransferProofs;
      const storageModuleResult: SupabaseMigrationModuleResult = {
        key: 'supabaseStorage',
        label: 'Foto Profil & Bukti Transfer (Storage)',
        table: `storage:${SUPABASE_MEDIA_BUCKET}`,
        count: totalMediaUploaded + mediaMigration.linkedReceiptProofs,
        ok: mediaMigration.failedCount === 0,
        ...(mediaMigration.failedCount > 0
          ? {
              error:
                mediaMigration.errors[0] ||
                (mediaMigration.bucketMissing
                  ? `Bucket ${SUPABASE_MEDIA_BUCKET} belum dibuat di Supabase Storage.`
                  : `${mediaMigration.failedCount} foto gagal diunggah ke Storage.`),
            }
          : {}),
      };

      // Immediately reflect migrated data (with permanent Storage URLs) in active React state & local browser cache
      stateRef.current = stateWithCloudMedia;
      setState(stateWithCloudMedia);
      if (mergedPublicAccounts.length > 0) {
        mergeDirectoryIntoAccounts(mergedPublicAccounts, { preserveWali: true });
      }
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(stateWithCloudMedia));
      } catch {
        // ignore quota limits
      }

      // 3) Upsert EVERYTHING to Supabase via authenticated Express server endpoint /api/supabase/migrate-all
      let serverResults: SupabaseMigrationModuleResult[] | null = [storageModuleResult];
      let serverOk = true;
      let serverPartial = false;
      let serverSyncedAt = nowIso;
      let serverTotal = stateWithCloudMedia.students.length + stateWithCloudMedia.teachers.length;

      if (serverResults) {
        const syncedNowMs = Date.now();
        supabaseConnectedRef.current = true;
        supabaseLastSyncedAtRef.current = syncedNowMs;
        for (const r of serverResults) {
          if (r.ok && (ALL_DOMAIN_KEYS as string[]).includes(r.key)) {
            const dk = r.key as DomainKey;
            pendingUserSupabaseWritesRef.current.delete(dk);
            domainMetaRef.current[dk] = {
              ...domainMetaRef.current[dk],
              updatedAtMs: syncedNowMs,
              dirtyCloud: false,
            };
          }
        }
        saveStoredDomainMeta(domainMetaRef.current);

        // Verify live read directly from Supabase so all dashboards stay 100% synced with Supabase
        resetSupabaseSyncCache();
        const okKeys = new Set(serverResults.filter((r) => r.ok).map((r) => r.key));
        const verifyRead = await readAllDomainsFromSupabase().catch(() => null);
        if (verifyRead?.ok) {
          for (const dk of ALL_DOMAIN_KEYS) {
            if (!okKeys.has(dk)) continue;
            const entry = verifyRead.domains[dk];
            if (entry) {
              applyRemoteDomain(dk, entry.value as PersistedState[typeof dk], 'supabase', {
                updatedAtMs: entry.updatedAtMs,
                version: entry.version,
              });
            }
          }
        }

        const failedItems = serverResults.filter((r) => !r.ok);
        const msg =
          failedItems.length === 0
            ? `Migrasi penuh Firestore → Supabase berhasil! ${fsSnap.summary.raStudents} Siswa RA, ${fsSnap.summary.tpaStudents} Santri TPA, ${fsSnap.summary.raTeachers} Guru RA, ${fsSnap.summary.tpaTeachers} Ustadz/Ustadzah TPA, beserta foto profil, bukti transfer, kuitansi digital, tabungan, SPP, kas, surat resmi & akun (${serverTotal} total data) kini tersimpan utuh di Supabase.`
            : `Tersinkron ${serverResults.length - failedItems.length}/${serverResults.length} modul (${serverTotal} data) dari Firestore ke Supabase. Tabel perlu dicek: ${failedItems.map((f) => f.table).join(', ')}.`;
        cloudLastMessageRef.current = msg;
        emitMigrationToast(
          failedItems.length === 0
            ? 'Migrasi Firestore ke Supabase Berhasil'
            : 'Migrasi Firestore Sebagian Berhasil',
          msg,
          failedItems.length === 0 ? 'teal' : 'amber'
        );
        return {
          ok: serverOk,
          partial: serverPartial,
          supabaseConfigured: true,
          syncedAt: serverSyncedAt,
          totalSyncedRecords: serverTotal,
          message: msg,
          results: serverResults,
          firestoreEmail: fsSnap.firestoreEmail,
          firestoreSummary: fsSnap.summary,
          warnings: fsSnap.warnings,
        };
      }

      // Server-proxy enforcement: migration to Supabase must execute via server backend only
      const msg =
        'Mode Demo Lokal aktif — seluruh data contoh tersimpan langsung di localStorage browser Anda.';
      cloudLastMessageRef.current = msg;
      emitMigrationToast('Supabase Server Belum Terkonfigurasi', msg, 'amber');
      return {
        ok: false,
        supabaseConfigured: false,
        syncedAt: nowIso,
        totalSyncedRecords: 0,
        message: msg,
        results: [storageModuleResult],
        firestoreEmail: fsSnap.firestoreEmail,
        firestoreSummary: fsSnap.summary,
        warnings: fsSnap.warnings,
      };
    } finally {
      cloudManualSyncingRef.current = false;
      refreshCloudSyncInfo();
    }
  }, [applyRemoteDomain, mergeDirectoryIntoAccounts, refreshCloudSyncInfo]);

  void _syncDomainToFirestoreDisabled;

  const refreshAttendanceFromSupabase = useCallback(async (): Promise<AttendanceSyncStatus> => {
    attendanceRefreshingRef.current = true;
    setAttendanceSyncStatus(computeAttendanceSyncStatus());
    try {
      const ready = isSupabaseConfigured() || (await initRuntimeSupabaseConfig());
      if (!ready) {
        attendanceActiveTableRef.current = 'local';
        attendanceLastMessageRef.current =
          'Konfigurasi Supabase belum aktif; data absensi masih dibaca dari penyimpanan lokal.';
        const status = computeAttendanceSyncStatus();
        setAttendanceSyncStatus(status);
        return status;
      }

      const fetchRes = await fetchLatestStudentAttendanceFromSupabase();
      if (!fetchRes.ok) {
        attendanceActiveTableRef.current = 'local';
        attendanceLastMessageRef.current =
          fetchRes.error || 'Gagal membaca data absensi terbaru dari Supabase.';
        const status = computeAttendanceSyncStatus();
        setAttendanceSyncStatus(status);
        return status;
      }

      supabaseCheckedRef.current = true;
      supabaseConnectedRef.current = true;
      supabaseCanReadRef.current = true;
      attendanceActiveTableRef.current = fetchRes.activeTable;

      const hasPendingLocal = Boolean(
        domainMetaRef.current.attendance?.dirtyCloud ||
          pendingUserSupabaseWritesRef.current.has('attendance')
      );

      if (hasPendingLocal) {
        const actorLabel =
          currentSessionRef.current?.fullName ||
          currentSessionRef.current?.username ||
          'Pengurus Yayasan';
        const mergedLocalAndRemote = mergeAttendanceArrays(
          stateRef.current.attendance,
          fetchRes.records
        ).merged;
        const pushRes = await writeDomainToSupabase('attendance', mergedLocalAndRemote, actorLabel, {
          userInitiated: true,
          mergeWithRemote: true,
          forceWrite: true,
        });
        if (pushRes.ok) {
          pendingUserSupabaseWritesRef.current.delete('attendance');
          domainMetaRef.current.attendance = {
            ...domainMetaRef.current.attendance,
            dirtyCloud: false,
            updatedAtMs: pushRes.updatedAtMs || Date.now(),
          };
          saveStoredDomainMeta(domainMetaRef.current);
          const finalRecords = (pushRes.mergedValue as AttendanceRecord[] | undefined) || mergedLocalAndRemote;
          applyRemoteDomain('attendance', finalRecords, 'supabase', {
            updatedAtMs: pushRes.updatedAtMs || Date.now(),
          });
          attendanceLastSyncedAtRef.current = Date.now();
          supabaseLastSyncedAtRef.current = Math.max(
            supabaseLastSyncedAtRef.current,
            attendanceLastSyncedAtRef.current
          );
          attendanceLastMessageRef.current = `Data absensi siswa/santri tersinkronisasi dengan Supabase (${fetchRes.activeTable}).`;
        } else {
          applyRemoteDomain('attendance', fetchRes.records, 'supabase', {
            updatedAtMs: fetchRes.updatedAtMs,
          });
          attendanceLastMessageRef.current =
            pushRes.error || 'Data lokal belum berhasil dikirim ke Supabase.';
        }
      } else {
        applyRemoteDomain('attendance', fetchRes.records, 'supabase', {
          updatedAtMs: fetchRes.updatedAtMs,
        });
        attendanceLastSyncedAtRef.current = Date.now();
        supabaseLastSyncedAtRef.current = Math.max(
          supabaseLastSyncedAtRef.current,
          attendanceLastSyncedAtRef.current
        );
        attendanceLastMessageRef.current = `Data absensi siswa/santri terbaru dimuat dari Supabase (${fetchRes.activeTable}).`;
      }

      refreshCloudSyncInfo();
      return computeAttendanceSyncStatus();
    } finally {
      attendanceRefreshingRef.current = false;
      setAttendanceSyncStatus(computeAttendanceSyncStatus());
    }
  }, [applyRemoteDomain, computeAttendanceSyncStatus, refreshCloudSyncInfo]);

  const hydrateFromServer = useCallback(async (forceRefresh = false) => {
    if (!currentSessionRef.current) return;
    // Resolve runtime Supabase config BEFORE applying Express server state so cold-boot
    // reloads never let an empty/stale server cache overwrite Supabase announcements/calendar.
    if (!isSupabaseConfigured()) {
      await initRuntimeSupabaseConfig();
    }
    let snap = await fetchServerWorkspaceState(forceRefresh);
    if (!snap) return;
    if (
      !forceRefresh &&
      Array.isArray(snap.state.students) &&
      snap.state.students.length === 0 &&
      Array.isArray(snap.state.teachers) &&
      snap.state.teachers.length === 0
    ) {
      const forcedSnap = await fetchServerWorkspaceState(true);
      if (forcedSnap) {
        snap = forcedSnap;
      }
    }

    if (snap.serverTime) {
      const serverTimeMs = Date.parse(snap.serverTime);
      if (Number.isFinite(serverTimeMs)) {
        serverClockOffsetRef.current = serverTimeMs - Date.now();
      }
    }

    const prevAccountsUpdatedAt = serverAccountsUpdatedAtRef.current;
    if (snap.accountsUpdatedAt) {
      serverAccountsUpdatedAtRef.current = snap.accountsUpdatedAt;
    }

    if (snap.notifications && Array.isArray(snap.notifications)) {
      setNotifications(
        snap.notifications.filter(
          (n) => !deletedNotificationIdsRef.current.has(n.id)
        )
      );
    }

    if (!isSupabaseConfigured()) {
      if (Array.isArray(snap.deletedAnnouncementIds)) {
        syncDeletedAnnouncementIdsFromRemote(snap.deletedAnnouncementIds);
      }
      if (Array.isArray(snap.deletedCalendarIds)) {
        syncDeletedCalendarIdsFromRemote(snap.deletedCalendarIds);
      }
    }

    for (const domainKey of ALL_DOMAIN_KEYS) {
      const meta = snap.domainMeta?.[domainKey];
      const serverMs = getEffectiveServerUpdatedAtMs(meta);
      if (snap.state[domainKey] !== undefined) {
        applyRemoteDomain(domainKey, snap.state[domainKey], 'server', {
          updatedAtMs: serverMs,
          version: meta?.version,
          updatedAt: meta?.updatedAt,
          updatedBy: meta?.updatedBy,
        });
      }
    }

    if (
      (currentSessionRef.current?.role === 'admin' ||
        currentSessionRef.current?.role === 'pembina') &&
      inFlightAccountsWriteRef.current === 0 &&
      Date.now() - lastLocalAccountsMutationMsRef.current > 2500
    ) {
      const dirRes = await fetchAdminAccountsDirectoryWithMeta();
      if (
        dirRes &&
        inFlightAccountsWriteRef.current === 0 &&
        Date.now() - lastLocalAccountsMutationMsRef.current > 2500
      ) {
        const effAccMs =
          dirRes.accountsUpdatedAt &&
          dirRes.accountsUpdatedAt !== '1970-01-01T00:00:00.000Z'
            ? Date.parse(dirRes.accountsUpdatedAt) || 0
            : 0;
        const prevAccMs =
          prevAccountsUpdatedAt &&
          prevAccountsUpdatedAt !== '1970-01-01T00:00:00.000Z'
            ? Date.parse(prevAccountsUpdatedAt) || 0
            : 0;
        const cloudAccMs = cloudAccountsUpdatedAtRef.current;

        // Only apply server directory if server genuinely has newer real edits than Cloud Firestore,
        // OR Cloud hasn't hydrated yet and server has real (non-1970 seed) accounts,
        // OR local accounts are completely empty.
        const serverBeatsCloud = effAccMs > 0 && effAccMs > cloudAccMs + 1500;
        const initialHydrateFromRealServer = cloudAccMs === 0 && effAccMs > 0;
        const initialFallbackEmptyLocal =
          cloudAccMs === 0 && effAccMs === 0 && accountsRef.current.length === 0;

        if (serverBeatsCloud || initialHydrateFromRealServer || initialFallbackEmptyLocal) {
          if (dirRes.accountsUpdatedAt) {
            serverAccountsUpdatedAtRef.current = dirRes.accountsUpdatedAt;
          }
          mergeDirectoryIntoAccounts(dirRes.accountsDirectory);
        }

        if (
          firebaseSyncRef.current.isAdmin &&
          firebaseSyncRef.current.uid &&
          effAccMs > prevAccMs &&
          effAccMs > cloudAccMs + 1500 &&
          effAccMs > 0
        ) {
          void syncAccountsAndInvitesToFirestore(
            accountsRef.current,
            firebaseSyncRef.current.uid
          )
            .then(() => {
              cloudAccountsUpdatedAtRef.current = Math.max(
                cloudAccountsUpdatedAtRef.current,
                Date.now()
              );
            })
            .catch((err) => {
              console.error('Gagal menyinkronkan direktori akun ke Firestore:', err);
            });
        }
      }
    }
  }, [
    applyRemoteDomain,
    mergeDirectoryIntoAccounts,
    syncDeletedAnnouncementIdsFromRemote,
    syncDeletedCalendarIdsFromRemote,
  ]);

  useEffect(() => {
    if (!hasAuthenticatedSession || supabaseAuthReadyTick === 0) return;
    void hydrateFromServer();
  }, [hasAuthenticatedSession, supabaseAuthReadyTick, hydrateFromServer]);

  const checkServerMetaAndSync = useCallback(async () => {
    if (!currentSessionRef.current) return;
    await flushPendingMutations();
    const metaSnap = await fetchServerMeta();
    if (!metaSnap) return;

    if (metaSnap.serverTime) {
      const serverTimeMs = Date.parse(metaSnap.serverTime);
      if (Number.isFinite(serverTimeMs)) {
        serverClockOffsetRef.current = serverTimeMs - Date.now();
      }
    }

    let needsStateHydrate = false;
    for (const domainKey of ALL_DOMAIN_KEYS) {
      const remoteMeta = metaSnap.domainMeta[domainKey];
      const localKnown = serverMetaRef.current[domainKey];
      if (!remoteMeta) continue;
      if (
        !localKnown ||
        remoteMeta.version > localKnown.version ||
        remoteMeta.updatedAt !== localKnown.updatedAt
      ) {
        if (!domainMetaRef.current[domainKey]?.dirtyLocal) {
          needsStateHydrate = true;
          break;
        }
      }
    }

    if (
      !needsStateHydrate &&
      metaSnap.accountsUpdatedAt &&
      metaSnap.accountsUpdatedAt !== serverAccountsUpdatedAtRef.current &&
      (currentSessionRef.current?.role === 'admin' ||
        currentSessionRef.current?.role === 'pembina')
    ) {
      needsStateHydrate = true;
    }

    if (needsStateHydrate) {
      await hydrateFromServer();
    }
  }, [flushPendingMutations, hydrateFromServer]);

  // Connect live multi-device SSE + BroadcastChannel + initial server hydrate + 5s delta check
  // ONLY after user authentication is verified (holds back all sensitive school data pre-login).
  useEffect(() => {
    if (!hasAuthenticatedSession) {
      realtimeHandleRef.current?.close();
      realtimeHandleRef.current = null;
      return;
    }

    void hydrateFromServer();

    const handle = subscribeRealtimeEvents({
      onDomainUpdated: (domainKey, data, source, meta) => {
        applyRemoteDomain(domainKey, data, source, meta);
      },
      onServerMeta: (remoteMetaMap, remoteAccountsUpdatedAt) => {
        let shouldHydrate = false;
        for (const domainKey of ALL_DOMAIN_KEYS) {
          const remoteMeta = remoteMetaMap[domainKey];
          const localKnown = serverMetaRef.current[domainKey];
          if (
            remoteMeta &&
            (!localKnown || remoteMeta.version > localKnown.version)
          ) {
            shouldHydrate = true;
            break;
          }
        }
        if (
          !shouldHydrate &&
          remoteAccountsUpdatedAt &&
          remoteAccountsUpdatedAt !== serverAccountsUpdatedAtRef.current &&
          (currentSessionRef.current?.role === 'admin' ||
            currentSessionRef.current?.role === 'pembina')
        ) {
          shouldHydrate = true;
        }
        if (shouldHydrate) {
          void hydrateFromServer();
        }
      },
      onAccountsUpdated: (accountsDirectory, source, updatedAt) => {
        if (
          inFlightAccountsWriteRef.current > 0 ||
          Date.now() - lastLocalAccountsMutationMsRef.current < 2000
        ) {
          return;
        }
        if (updatedAt && updatedAt === serverAccountsUpdatedAtRef.current) {
          return;
        }
        if (accountsDirectory && accountsDirectory.length > 0) {
          if (updatedAt) {
            serverAccountsUpdatedAtRef.current = updatedAt;
          }
          mergeDirectoryIntoAccounts(accountsDirectory);
          const effMs =
            updatedAt && updatedAt !== '1970-01-01T00:00:00.000Z'
              ? Date.parse(updatedAt) || 0
              : 0;
          if (
            source === 'sse' &&
            firebaseSyncRef.current.isAdmin &&
            firebaseSyncRef.current.uid &&
            effMs > cloudAccountsUpdatedAtRef.current + 1500
          ) {
            void syncAccountsAndInvitesToFirestore(
              accountsRef.current,
              firebaseSyncRef.current.uid
            )
              .then(() => {
                cloudAccountsUpdatedAtRef.current = Math.max(
                  cloudAccountsUpdatedAtRef.current,
                  Date.now()
                );
              })
              .catch((err) => {
                console.error('Gagal menyinkronkan pembaruan akun ke Firestore:', err);
              });
          }
          return;
        }

        const sess = currentSessionRef.current;
        if (!sess) return;

        if (sess.role === 'admin' || sess.role === 'pembina') {
          void fetchAdminAccountsDirectoryWithMeta().then((dirRes) => {
            if (
              !dirRes ||
              inFlightAccountsWriteRef.current > 0 ||
              Date.now() - lastLocalAccountsMutationMsRef.current < 2000
            ) {
              return;
            }
            const effMs =
              dirRes.accountsUpdatedAt &&
              dirRes.accountsUpdatedAt !== '1970-01-01T00:00:00.000Z'
                ? Date.parse(dirRes.accountsUpdatedAt) || 0
                : 0;
            if (effMs > 0 && effMs <= cloudAccountsUpdatedAtRef.current - 1500) {
              return;
            }
            if (dirRes.accountsUpdatedAt) {
              serverAccountsUpdatedAtRef.current = dirRes.accountsUpdatedAt;
            }
            mergeDirectoryIntoAccounts(dirRes.accountsDirectory);
            if (
              firebaseSyncRef.current.isAdmin &&
              firebaseSyncRef.current.uid &&
              effMs > cloudAccountsUpdatedAtRef.current + 1500
            ) {
              void syncAccountsAndInvitesToFirestore(
                accountsRef.current,
                firebaseSyncRef.current.uid
              )
                .then(() => {
                  cloudAccountsUpdatedAtRef.current = Math.max(
                    cloudAccountsUpdatedAtRef.current,
                    Date.now()
                  );
                })
                .catch((err) => {
                  console.error('Gagal menyinkronkan direktori akun ke Firestore:', err);
                });
            }
          });
        } else if (
          !sess.accountId.startsWith('fb-') &&
          !sess.accountId.startsWith('wali-wa-') &&
          !sess.accountId.startsWith('demo-')
        ) {
          void fetchOwnAccountStatus(sess.accountId).then((res) => {
            if (!res) return;
            if (!res.exists || (res.account && !res.account.active)) {
              explicitlyLoggedOutRef.current = true;
              realtimeHandleRef.current?.disconnectStream();
              void apiLogout();
              void resetWorkspaceMemoryOnUnauth();
              setToasts((prev) => [
                ...prev.slice(-2),
                {
                  id: `toast-${Date.now()}`,
                  title: 'Akun Dinonaktifkan',
                  description: 'Akun Anda dinonaktifkan atau dihapus oleh Admin Sekolah.',
                  tone: 'amber',
                },
              ]);
              return;
            }
            if (res.account) {
              const updatedMe = res.account;
              setCurrentSession((prev) =>
                prev
                  ? {
                      ...prev,
                      fullName: updatedMe.fullName,
                      email: updatedMe.email,
                      role: updatedMe.role,
                      unit: updatedMe.unit ?? prev.unit,
                      classGroup: updatedMe.classGroup,
                      studentIds: updatedMe.studentIds,
                    }
                  : null
              );
              setPortalMode(derivePortalFromRole(updatedMe.role));
              if (
                updatedMe.role === 'pembina' ||
                updatedMe.role === 'bendahara' ||
                updatedMe.role === 'bendahara_ra' ||
                updatedMe.role === 'bendahara_tpa' ||
                updatedMe.role === 'admin' ||
                updatedMe.role === 'kepala_tpa'
              ) {
                setYayasanRole(updatedMe.role);
              }
              if (updatedMe.role === 'guru' && updatedMe.classGroup) {
                setSelectedTeacherClass(updatedMe.classGroup);
              }
              if (
                updatedMe.role === 'wali' &&
                updatedMe.studentIds &&
                updatedMe.studentIds.length > 0
              ) {
                setSelectedChildId((curr) =>
                  updatedMe.studentIds!.includes(curr)
                    ? curr
                    : updatedMe.studentIds![0]
                );
              }
            }
          });
        }
      },
      onStateReset: (nextState) => {
        for (const domainKey of ALL_DOMAIN_KEYS) {
          applyRemoteDomain(domainKey, nextState[domainKey], 'sse', {
            updatedAtMs: Date.now(),
          });
        }
      },
      onNotificationNew: (notif) => {
        setNotifications((prev) =>
          prev.some((n) => n.id === notif.id) ? prev : [notif, ...prev].slice(0, 200)
        );
        const sess = currentSessionRef.current;
        if (sess) {
          const matchesRole = notif.targetRoles.includes(sess.role);
          const matchesAcc =
            notif.targetAccountIds && notif.targetAccountIds.includes(sess.accountId);
          const matchesWaliStudent =
            sess.role !== 'wali' ||
            !notif.targetStudentIds?.length ||
            (sess.studentIds || []).some((sid) => notif.targetStudentIds!.includes(sid));
          const matchesGuruClass =
            sess.role !== 'guru' ||
            !notif.targetClassGroups?.length ||
            !sess.classGroup ||
            notif.targetClassGroups.includes(sess.classGroup);
          if (matchesAcc || (matchesRole && matchesWaliStudent && matchesGuruClass)) {
            playNotificationChime();
          }
        }
      },
      onNotificationRead: (notificationId, readerKey) => {
        setNotifications((prev) =>
          prev.map((n) =>
            n.id === notificationId && !n.readBy.includes(readerKey)
              ? { ...n, readBy: [...n.readBy, readerKey] }
              : n
          )
        );
      },
      onNotificationReadAll: (readerKey, notificationIds) => {
        const idSet = Array.isArray(notificationIds) ? new Set(notificationIds) : null;
        setNotifications((prev) =>
          prev.map((n) => {
            if (idSet && !idSet.has(n.id)) return n;
            if (n.readBy.includes(readerKey)) return n;
            return { ...n, readBy: [...n.readBy, readerKey] };
          })
        );
      },
      onNotificationDeleted: (notificationId) => {
        rememberDeletedNotificationIds([notificationId]);
        setNotifications((prev) => prev.filter((n) => n.id !== notificationId));
      },
      onNotificationDeletedAll: (notificationIds) => {
        if (Array.isArray(notificationIds) && notificationIds.length > 0) {
          rememberDeletedNotificationIds(notificationIds);
          const idSet = new Set(notificationIds);
          setNotifications((prev) => prev.filter((n) => !idSet.has(n.id)));
        } else {
          setNotifications((prev) => {
            rememberDeletedNotificationIds(prev.map((n) => n.id));
            return [];
          });
        }
      },
      onReconnected: () => {
        void flushPendingMutations().then(() => hydrateFromServer());
        void apiFetchNotifications().then((list) => {
          if (list) {
            setNotifications(
              list.filter((n) => !deletedNotificationIdsRef.current.has(n.id))
            );
          }
        });
      },
    });
    realtimeHandleRef.current = handle;

    const onSwMessage = (evt: MessageEvent) => {
      if (evt.data?.type === 'RA_PUSH_RECEIVED') {
        playNotificationChime();
        if (currentSessionRef.current) {
          handle.ensureConnected();
          void checkServerMetaAndSync();
          void apiFetchNotifications().then((list) => {
            if (list) setNotifications(list);
          });
        }
      } else if (evt.data?.type === 'RA_PUSH_CLICKED') {
        clearDeviceAppBadge();
        if (currentSessionRef.current) {
          handle.ensureConnected();
          void checkServerMetaAndSync();
          void apiFetchNotifications().then((list) => {
            if (list) setNotifications(list);
          });
        }
      }
    };
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', onSwMessage);
    }

    let lastVisibilityServerMetaCheckMs = 0;
    const VISIBILITY_META_STALE_MS = 5 * 60_000;
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        clearDeviceAppBadge();
        if (currentSessionRef.current) {
          handle.ensureConnected();
          const now = Date.now();
          if (now - lastVisibilityServerMetaCheckMs >= VISIBILITY_META_STALE_MS) {
            lastVisibilityServerMetaCheckMs = now;
            void checkServerMetaAndSync();
          }
        }
      } else if (document.visibilityState === 'hidden') {
        flushIndexedDbStateWrite(stateRef.current);
        void flushPendingMutations();
      }
    };
    const onOnline = () => {
      if (currentSessionRef.current) {
        handle.ensureConnected();
        void flushPendingMutations().then(() => hydrateFromServer());
        const sess = currentSessionRef.current;
        void syncExistingPushSubscription({
          accountId: sess.accountId,
          role: sess.role,
          studentIds: sess.studentIds,
          classGroup: sess.classGroup,
        });
      }
    };

    const onPageHide = () => {
      flushIndexedDbStateWrite(stateRef.current);
      void flushPendingMutations();
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('online', onOnline);
    window.addEventListener('pagehide', onPageHide);

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('pagehide', onPageHide);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', onSwMessage);
      }
      handle.close();
      realtimeHandleRef.current = null;
    };
  }, [
    applyRemoteDomain,
    checkServerMetaAndSync,
    flushPendingMutations,
    hasAuthenticatedSession,
    hydrateFromServer,
    mergeDirectoryIntoAccounts,
  ]);

  // Sinkronkan ulang token Web Push secara otomatis setiap kali sesi login/peran/anak berubah
  // agar notifikasi layar perangkat tetap aktif saat aplikasi/PWA ditutup meskipun server restart atau ganti akun
  const sessionStudentIdsKey = (currentSession?.studentIds || []).join(',');
  useEffect(() => {
    if (!currentSession) return;
    clearDeviceAppBadge();
    void syncExistingPushSubscription({
      accountId: currentSession.accountId,
      role: currentSession.role,
      studentIds: currentSession.studentIds,
      classGroup: currentSession.classGroup,
    });
  }, [
    currentSession?.accountId,
    currentSession?.role,
    currentSession?.classGroup,
    sessionStudentIdsKey,
  ]);

  // Mode Demo Lokal: tidak menghubungkan Firebase Auth/Firestore produksi
  useEffect(() => {
    firebaseSyncRef.current = {
      uid: null,
      isAdmin: false,
      isWorkspaceMember: false,
    };
    refreshCloudSyncInfo();
  }, [currentSession?.accountId, refreshCloudSyncInfo]);

  // Primary Supabase Source-of-Truth hydration, Real-Time subscription & lightweight periodic poll
  // (BOTH AI Studio Preview & Published PWA).
  // Strictly gated behind authenticated sessions: holds back ALL sensitive school data pre-login,
  // and strictly READ-ONLY on startup/resume/poll (never auto-seeds dummy data or overwrites Supabase).
  useEffect(() => {
    if (!hasAuthenticatedSession) return;
    let cancelled = false;
    let unsubSupabase: (() => void) | null = null;
    let pollTimer: number | null = null;
    let pullInFlight = false;

    const applySupabaseAccountsSnapshot = (
      items: PublicAccountDirectoryItem[],
      updatedAtMs: number
    ) => {
      if (cancelled || !Array.isArray(items) || items.length === 0) return;
      if (
        inFlightAccountsWriteRef.current > 0 ||
        pendingUserSupabaseAccountsWriteRef.current !== null
      ) {
        return;
      }
      if (
        lastLocalAccountsMutationMsRef.current > 0 &&
        (updatedAtMs === 0 || updatedAtMs < lastLocalAccountsMutationMsRef.current - 1500)
      ) {
        return;
      }
      if (updatedAtMs > 0) {
        supabaseAccountsUpdatedAtRef.current = Math.max(
          supabaseAccountsUpdatedAtRef.current,
          updatedAtMs
        );
      }
      supabaseAccountsHydratedRef.current = true;
      mergeDirectoryIntoAccounts(items, { preserveWali: false });
      const sessRole = currentSessionRef.current?.role;
      if (sessRole === 'admin' || sessRole === 'pembina' || sessRole === 'kepala_tpa') {
        const iso = updatedAtMs > 0 ? new Date(updatedAtMs).toISOString() : undefined;
        void apiSyncAccountsFromCloud(items, iso, false).then((synced) => {
          if (!cancelled && synced?.accountsDirectory) {
            if (synced.accountsUpdatedAt) {
              serverAccountsUpdatedAtRef.current = synced.accountsUpdatedAt;
            }
            mergeDirectoryIntoAccounts(synced.accountsDirectory);
          }
        });
      }
    };

    const applyRemoteDeletedCalendarIds = (ids?: string[]) => {
      if (cancelled || !Array.isArray(ids)) return;
      syncDeletedCalendarIdsFromRemote(ids);
      const delSet = deletedCalendarIdsRef.current;
      if (delSet.size === 0) return;
      const curCal = stateRef.current.academicCalendar;
      if (Array.isArray(curCal) && curCal.some((ev) => delSet.has(ev.id))) {
        const filteredCal = curCal.filter((ev) => !delSet.has(ev.id));
        const nextSig = computeStableSignature(filteredCal);
        lastSignatureRef.current.academicCalendar = nextSig;
        setState((prev) => {
          const next = { ...prev, academicCalendar: filteredCal };
          stateRef.current = next;
          if (idbHydratedRef.current) {
            persistWorkspaceStateLocally(STORAGE_KEY, next);
            flushIndexedDbStateWrite(next);
          }
          return next;
        });
        if (currentSessionRef.current) {
          void syncDomainToServer(
            'academicCalendar',
            filteredCal,
            'supabase-sync',
            Date.now(),
            Array.from(delSet),
            false
          );
        }
      }
    };

    const applyRemoteDeletedAnnouncementIds = (ids?: string[]) => {
      if (cancelled || !Array.isArray(ids)) return;
      syncDeletedAnnouncementIdsFromRemote(ids);
      const delSet = deletedAnnouncementIdsRef.current;
      if (delSet.size === 0) return;
      const curAnn = stateRef.current.announcements;
      if (Array.isArray(curAnn) && curAnn.some((ann) => delSet.has(ann.id))) {
        const removedAnns = curAnn.filter((ann) => delSet.has(ann.id));
        const filteredAnn = curAnn.filter((ann) => !delSet.has(ann.id));
        const nextSig = computeStableSignature(filteredAnn);
        lastSignatureRef.current.announcements = nextSig;
        setState((prev) => {
          const next = { ...prev, announcements: filteredAnn };
          stateRef.current = next;
          if (idbHydratedRef.current) {
            persistWorkspaceStateLocally(STORAGE_KEY, next);
            flushIndexedDbStateWrite(next);
          }
          return next;
        });
        const linkedNotifIds = findLinkedAnnouncementNotificationIds(
          notificationsRef.current,
          removedAnns
        );
        if (linkedNotifIds.length > 0) {
          rememberDeletedNotificationIds(linkedNotifIds);
          const linkedSet = new Set(linkedNotifIds);
          setNotifications((prev) => prev.filter((n) => !linkedSet.has(n.id)));
        }
        if (currentSessionRef.current) {
          void syncDomainToServer(
            'announcements',
            filteredAnn,
            'supabase-sync',
            Date.now(),
            Array.from(delSet),
            false
          );
        }
      }
    };

    const flushPendingUserSupabaseWrites = async () => {
      if (cancelled) return;
      if (pendingUserSupabaseDeletedCalRef.current && deletedCalendarIdsRef.current.size > 0) {
        const { actorLabel } = pendingUserSupabaseDeletedCalRef.current;
        const delRes = await writeDeletedCalendarIdsToSupabase(
          Array.from(deletedCalendarIdsRef.current),
          actorLabel,
          { userInitiated: true }
        );
        if (delRes.ok) {
          pendingUserSupabaseDeletedCalRef.current = null;
        }
      }
      if (pendingUserSupabaseDeletedAnnRef.current && deletedAnnouncementIdsRef.current.size > 0) {
        const { actorLabel } = pendingUserSupabaseDeletedAnnRef.current;
        const delRes = await writeDeletedAnnouncementIdsToSupabase(
          Array.from(deletedAnnouncementIdsRef.current),
          actorLabel,
          { userInitiated: true }
        );
        if (delRes.ok) {
          pendingUserSupabaseDeletedAnnRef.current = null;
        }
      }
      if (
        hasPendingCalendarQueueItems(pendingCalendarQueueRef.current) &&
        !pendingUserSupabaseWritesRef.current.has('academicCalendar')
      ) {
        const q = pendingCalendarQueueRef.current!;
        pendingUserSupabaseWritesRef.current.set('academicCalendar', {
          actorLabel: q.actorLabel,
          explicitDeletedIds: Array.from(
            new Set([...q.deletedIds, ...Array.from(deletedCalendarIdsRef.current)])
          ),
        });
      }
      if (
        hasPendingAnnouncementQueueItems(pendingAnnouncementQueueRef.current) &&
        !pendingUserSupabaseWritesRef.current.has('announcements')
      ) {
        const q = pendingAnnouncementQueueRef.current!;
        pendingUserSupabaseWritesRef.current.set('announcements', {
          actorLabel: q.actorLabel,
          explicitDeletedIds: Array.from(
            new Set([...q.deletedIds, ...Array.from(deletedAnnouncementIdsRef.current)])
          ),
        });
      }
      if (pendingUserSupabaseWritesRef.current.size > 0) {
        const entries = Array.from(pendingUserSupabaseWritesRef.current.entries());
        for (const [domainKey, pending] of entries) {
          if (cancelled) return;
          const payloadToPush =
            domainKey === 'academicCalendar' &&
            hasPendingCalendarQueueItems(pendingCalendarQueueRef.current)
              ? mergePendingCalendarQueueIntoList(
                  stateRef.current.academicCalendar,
                  pendingCalendarQueueRef.current,
                  deletedCalendarIdsRef.current
                ).merged
              : domainKey === 'announcements' &&
                  hasPendingAnnouncementQueueItems(pendingAnnouncementQueueRef.current)
                ? mergePendingAnnouncementQueueIntoList(
                    stateRef.current.announcements,
                    pendingAnnouncementQueueRef.current,
                    deletedAnnouncementIdsRef.current
                  ).merged
                : stateRef.current[domainKey];
          await syncDomainToSupabase(
            domainKey,
            payloadToPush as PersistedState[typeof domainKey],
            pending.actorLabel,
            true,
            pending.explicitDeletedIds.length > 0 ? pending.explicitDeletedIds : undefined,
            { silent: true }
          );
        }
      }
      if (pendingUserSupabaseAccountsWriteRef.current && accountsRef.current.length > 0) {
        const { actorLabel } = pendingUserSupabaseAccountsWriteRef.current;
        const accRes = await writeAccountsDirectoryToSupabase(accountsRef.current, actorLabel, {
          userInitiated: true,
        });
        if (accRes.ok) {
          pendingUserSupabaseAccountsWriteRef.current = null;
        }
      }
    };

    const pullLatestFromSupabase = async (incremental = false) => {
      if (cancelled || pullInFlight) return;
      pullInFlight = true;
      try {
        const hasLocalHydratedData =
          stateRef.current.students.length > 0 || stateRef.current.teachers.length > 0;
        const res = incremental
          ? await readChangedDomainsFromSupabase()
          : await readAllDomainsFromSupabase({ skipFreshDedicated: hasLocalHydratedData });
        if (cancelled || !res.ok) return;
        supabaseCheckedRef.current = true;
        supabaseConnectedRef.current = true;
        supabaseCanReadRef.current = true;
        supabaseLastSyncedAtRef.current = Math.max(
          supabaseLastSyncedAtRef.current,
          Date.now()
        );
        if (Array.isArray(res.deletedCalendarIds)) {
          applyRemoteDeletedCalendarIds(res.deletedCalendarIds);
        }
        if (Array.isArray(res.deletedAnnouncementIds)) {
          applyRemoteDeletedAnnouncementIds(res.deletedAnnouncementIds);
        }
        for (const domainKey of ALL_DOMAIN_KEYS) {
          const entry = res.domains[domainKey];
          if (!entry) continue;
          applyRemoteDomain(
            domainKey,
            entry.value as PersistedState[typeof domainKey],
            'supabase',
            { updatedAtMs: entry.updatedAtMs, version: entry.version }
          );
        }
        if (res.accountsDirectory && res.accountsDirectory.items.length > 0) {
          applySupabaseAccountsSnapshot(
            res.accountsDirectory.items,
            res.accountsDirectory.updatedAtMs
          );
        }
        if (!incremental) {
          supabaseInitialPullCompletedRef.current = true;
        }
        refreshCloudSyncInfo();
      } finally {
        pullInFlight = false;
      }
    };

    let bootRetryTimer: number | null = null;
    const bootSupabase = async (attempt = 0) => {
      const ready = isSupabaseConfigured() || (await initRuntimeSupabaseConfig());
      if (cancelled) return;
      if (!ready) {
        // Retry briefly in case auth session cookie/Bearer token was still refreshing
        const retryDelays = [1200, 2500, 5000, 8000];
        if (attempt < retryDelays.length) {
          bootRetryTimer = window.setTimeout(() => {
            if (!cancelled) void bootSupabase(attempt + 1);
          }, retryDelays[attempt]);
        }
        return;
      }

      await pullLatestFromSupabase(false);
      if (cancelled) return;
      if (
        pendingUserSupabaseWritesRef.current.size > 0 ||
        hasPendingCalendarQueueItems(pendingCalendarQueueRef.current) ||
        hasPendingAnnouncementQueueItems(pendingAnnouncementQueueRef.current) ||
        pendingUserSupabaseDeletedCalRef.current ||
        pendingUserSupabaseDeletedAnnRef.current ||
        pendingUserSupabaseAccountsWriteRef.current
      ) {
        await flushPendingUserSupabaseWrites();
        if (cancelled) return;
      }

      unsubSupabase = subscribeSupabaseWorkspaceDomains({
        onRemoteDomain: (domainKey, value, updatedAtMs) => {
          if (cancelled) return;
          supabaseConnectedRef.current = true;
          supabaseCanReadRef.current = true;
          supabaseRealtimeActiveRef.current = true;
          supabaseLastSyncedAtRef.current = Date.now();
          applyRemoteDomain(
            domainKey,
            value as PersistedState[typeof domainKey],
            'supabase',
            { updatedAtMs }
          );
          refreshCloudSyncInfo();
        },
        onRemoteAccountsDirectory: (items, updatedAtMs) => {
          if (cancelled) return;
          supabaseConnectedRef.current = true;
          supabaseCanReadRef.current = true;
          supabaseRealtimeActiveRef.current = true;
          supabaseLastSyncedAtRef.current = Date.now();
          applySupabaseAccountsSnapshot(items, updatedAtMs);
          refreshCloudSyncInfo();
        },
        onRemoteDeletedCalendarIds: (ids) => {
          if (cancelled) return;
          supabaseConnectedRef.current = true;
          supabaseCanReadRef.current = true;
          supabaseRealtimeActiveRef.current = true;
          supabaseLastSyncedAtRef.current = Date.now();
          applyRemoteDeletedCalendarIds(ids);
          refreshCloudSyncInfo();
        },
        onRemoteDeletedAnnouncementIds: (ids) => {
          if (cancelled) return;
          supabaseConnectedRef.current = true;
          supabaseCanReadRef.current = true;
          supabaseRealtimeActiveRef.current = true;
          supabaseLastSyncedAtRef.current = Date.now();
          applyRemoteDeletedAnnouncementIds(ids);
          refreshCloudSyncInfo();
        },
        onStatusChange: (subscribed) => {
          if (cancelled) return;
          supabaseRealtimeActiveRef.current = subscribed;
          if (subscribed) {
            supabaseConnectedRef.current = true;
          }
          refreshCloudSyncInfo();
        },
      });

      // Supabase Realtime handles live updates automatically; no setInterval auto-polling needed.
    };

    void bootSupabase(0);

    let lastResumeRefreshMs = Date.now();
    const RESUME_STALE_TIME_MS = 5 * 60_000;
    const handleResumeRefresh = () => {
      if (document.visibilityState === 'visible') {
        const now = Date.now();
        if (now - lastResumeRefreshMs < RESUME_STALE_TIME_MS) return;
        lastResumeRefreshMs = now;
        void (isSupabaseConfigured()
          ? Promise.resolve(true)
          : initRuntimeSupabaseConfig()
        ).then((ready) => {
          if (cancelled || !ready) return;
          void flushPendingUserSupabaseWrites().finally(() => {
            void pullLatestFromSupabase(true);
          });
        });
      }
    };
    const handleOnlineRefresh = () => {
      void (isSupabaseConfigured()
        ? Promise.resolve(true)
        : initRuntimeSupabaseConfig()
      ).then((ready) => {
        if (cancelled || !ready) return;
        void flushPendingUserSupabaseWrites().finally(() => {
          void pullLatestFromSupabase(true);
        });
      });
    };
    document.addEventListener('visibilitychange', handleResumeRefresh);
    window.addEventListener('online', handleOnlineRefresh);

    return () => {
      cancelled = true;
      if (bootRetryTimer !== null) window.clearTimeout(bootRetryTimer);
      if (pollTimer !== null) window.clearInterval(pollTimer);
      document.removeEventListener('visibilitychange', handleResumeRefresh);
      window.removeEventListener('online', handleOnlineRefresh);
      if (unsubSupabase) unsubSupabase();
    };
  }, [
    applyRemoteDomain,
    findLinkedAnnouncementNotificationIds,
    hasAuthenticatedSession,
    hasPendingCalendarQueueItems,
    mergeDirectoryIntoAccounts,
    mergePendingCalendarQueueIntoList,
    refreshCloudSyncInfo,
    rememberDeletedNotificationIds,
    supabaseAuthReadyTick,
    syncDeletedAnnouncementIdsFromRemote,
    syncDeletedCalendarIdsFromRemote,
    syncDomainToServer,
    syncDomainToSupabase,
  ]);

  const commitStateUpdate = useCallback(
    (
      dirtyDomains: DomainKey[],
      updater: (prev: PersistedState) => PersistedState,
      options?: {
        explicitDeletedMediaKeys?: string[];
        flushMediaIdb?: boolean;
      }
    ) => {
      const explicitMediaDeletes = (options?.explicitDeletedMediaKeys || []).filter(Boolean);
      for (const marker of explicitMediaDeletes) {
        explicitDeletedMediaKeysRef.current.add(marker);
        if (marker.startsWith('photo:')) {
          const targetId = marker.slice('photo:'.length);
          mediaVaultRef.current.students.delete(targetId);
          mediaVaultRef.current.teachers.delete(targetId);
          delete mediaVaultRef.current.managementPhotos[targetId];
        } else if (marker.startsWith('proof:')) {
          const targetId = marker.slice('proof:'.length);
          mediaVaultRef.current.bills.delete(targetId);
        }
      }

      const prev = stateRef.current;
      const rawNext = updater(prev);
      const next: PersistedState = { ...rawNext };

      // Protect all uploaded profile photos, logos, and transfer proofs against accidental
      // loss during ordinary edits (e.g. saving tabungan, class, or status when localStorage
      // quota previously stripped inline base64 images).
      for (const domainKey of dirtyDomains) {
        if (
          domainKey === 'students' ||
          domainKey === 'teachers' ||
          domainKey === 'bills' ||
          domainKey === 'managementPhotos'
        ) {
          const protectedVal = reattachProtectedMedia(
            domainKey,
            next[domainKey],
            explicitMediaDeletes
          );
          (next as unknown as Record<string, unknown>)[domainKey] = protectedVal;
          recordMediaIntoVault(domainKey, protectedVal);
        }
      }

      stateRef.current = next;
      setState(next);
      try {
        localStorage.setItem(WORKSPACE_INITIALIZED_KEY, '1');
      } catch {
        // ignore storage quota
      }
      if (idbHydratedRef.current || options?.flushMediaIdb) {
        persistWorkspaceStateLocally(STORAGE_KEY, next);
        if (options?.flushMediaIdb) {
          flushIndexedDbStateWrite(next);
        }
      }

      const nowMs = Date.now() + serverClockOffsetRef.current;
      const actorLabel =
        currentSessionRef.current?.fullName ||
        currentSessionRef.current?.username ||
        'Pengguna RA';

      for (const domainKey of dirtyDomains) {
        const prevVal = prev[domainKey];
        const value = next[domainKey];
        const sig = computeStableSignature(value);
        lastSignatureRef.current[domainKey] = sig;

        // Detect exact IDs/keys intentionally removed by this user mutation so Firestore & server
        // only delete explicitly removed records and never wipe unrelated/concurrent data.
        const removedIds: string[] = [];
        if (domainKey === 'managementPhotos') {
          const prevPhotos =
            prevVal && typeof prevVal === 'object'
              ? (prevVal as Record<string, string | undefined>)
              : {};
          const nextPhotos =
            value && typeof value === 'object'
              ? (value as Record<string, string | undefined>)
              : {};
          for (const [slot, prevUrl] of Object.entries(prevPhotos)) {
            if (prevUrl && !nextPhotos[slot]) {
              removedIds.push(`photo:${slot}`);
            }
          }
          for (const marker of explicitMediaDeletes) {
            if (marker.startsWith('photo:') && !removedIds.includes(marker)) {
              removedIds.push(marker);
            }
          }
          // If a previously deleted slot is re-uploaded, clear its pending delete marker
          for (const [slot, nextUrl] of Object.entries(nextPhotos)) {
            if (nextUrl) {
              pendingServerDeletesRef.current.managementPhotos?.delete(`photo:${slot}`);
              pendingCloudDeletesRef.current.managementPhotos?.delete(`photo:${slot}`);
              explicitDeletedMediaKeysRef.current.delete(`photo:${slot}`);
              explicitDeletedMediaKeysRef.current.delete(slot);
            }
          }
        } else if (Array.isArray(prevVal) && Array.isArray(value)) {
          const nextIdSet = new Set(
            value.map((item) => getDomainRecordKey(domainKey, item)).filter(Boolean)
          );
          for (const item of prevVal) {
            const id = getDomainRecordKey(domainKey, item);
            if (id && !nextIdSet.has(id)) {
              removedIds.push(id);
            }
          }
          if (domainKey === 'students' || domainKey === 'teachers') {
            for (const marker of explicitMediaDeletes) {
              if (marker.startsWith('photo:') && !removedIds.includes(marker)) {
                removedIds.push(marker);
              }
            }
            for (const item of value as Array<{ id?: string; photoUrl?: string }>) {
              if (item?.id && item.photoUrl) {
                pendingServerDeletesRef.current[domainKey]?.delete(`photo:${item.id}`);
                pendingCloudDeletesRef.current[domainKey]?.delete(`photo:${item.id}`);
                explicitDeletedMediaKeysRef.current.delete(`photo:${item.id}`);
              }
            }
          } else if (domainKey === 'bills') {
            for (const marker of explicitMediaDeletes) {
              if (marker.startsWith('proof:') && !removedIds.includes(marker)) {
                removedIds.push(marker);
              }
            }
            for (const item of value as Array<{ id?: string; transferProofImage?: string }>) {
              if (item?.id && item.transferProofImage) {
                pendingServerDeletesRef.current.bills?.delete(`proof:${item.id}`);
                pendingCloudDeletesRef.current.bills?.delete(`proof:${item.id}`);
                explicitDeletedMediaKeysRef.current.delete(`proof:${item.id}`);
              }
            }
          }
        }
        if (removedIds.length > 0) {
          if (!pendingServerDeletesRef.current[domainKey]) {
            pendingServerDeletesRef.current[domainKey] = new Set<string>();
          }
          if (!pendingCloudDeletesRef.current[domainKey]) {
            pendingCloudDeletesRef.current[domainKey] = new Set<string>();
          }
          for (const id of removedIds) {
            pendingServerDeletesRef.current[domainKey]!.add(id);
            pendingCloudDeletesRef.current[domainKey]!.add(id);
          }
          saveStoredPendingDeletes(PENDING_SERVER_DELETES_KEY, pendingServerDeletesRef.current);
          saveStoredPendingDeletes(PENDING_CLOUD_DELETES_KEY, pendingCloudDeletesRef.current);

          if (domainKey === 'academicCalendar') {
            rememberDeletedCalendarIds(removedIds, true);
            flushIndexedDbStateWrite(next);
            void writeDeletedCalendarIdsToSupabase(
              Array.from(deletedCalendarIdsRef.current),
              actorLabel,
              { userInitiated: true }
            ).then((delRes) => {
              if (!delRes.ok) {
                pendingUserSupabaseDeletedCalRef.current = { actorLabel };
              } else {
                pendingUserSupabaseDeletedCalRef.current = null;
              }
            });
          } else if (domainKey === 'announcements') {
            rememberDeletedAnnouncementIds(removedIds, true);
            flushIndexedDbStateWrite(next);
            void writeDeletedAnnouncementIdsToSupabase(
              Array.from(deletedAnnouncementIdsRef.current),
              actorLabel,
              { userInitiated: true }
            ).then((delRes) => {
              if (!delRes.ok) {
                pendingUserSupabaseDeletedAnnRef.current = { actorLabel };
              } else {
                pendingUserSupabaseDeletedAnnRef.current = null;
              }
            });
          }
        } else if (domainKey === 'announcements' || domainKey === 'academicCalendar') {
          if (idbHydratedRef.current) {
            flushIndexedDbStateWrite(next);
          }
        }

        domainMetaRef.current[domainKey] = {
          updatedAtMs: nowMs,
          dirtyLocal: true,
          dirtyCloud: true,
        };

        realtimeHandleRef.current?.broadcastDomain(domainKey, value, nowMs);
        // Single authoritative authenticated server write (Express enforces RBAC & mirrors to Supabase)
        void syncDomainToServer(domainKey, value, actorLabel, nowMs, removedIds, true);

        if (
          firebaseSyncRef.current.isWorkspaceMember &&
          firebaseSyncRef.current.uid
        ) {
          const firestoreExplicitDeletes = Array.from(
            new Set([
              ...removedIds,
              ...(domainKey === 'academicCalendar'
                ? Array.from(deletedCalendarIdsRef.current)
                : []),
              ...(domainKey === 'announcements'
                ? Array.from(deletedAnnouncementIdsRef.current)
                : []),
            ])
          );
          void syncDomainToFirestore(
            domainKey,
            value,
            firebaseSyncRef.current.uid,
            {
              allowDeletes: false,
              explicitDeletedIds: firestoreExplicitDeletes,
            }
          );
        }
      }
      saveStoredDomainMeta(domainMetaRef.current);
      refreshCloudSyncInfo();
    },
    [
      reattachProtectedMedia,
      recordMediaIntoVault,
      refreshCloudSyncInfo,
      rememberDeletedAnnouncementIds,
      rememberDeletedCalendarIds,
      syncDomainToFirestore,
      syncDomainToServer,
      syncDomainToSupabase,
    ]
  );

  // Keep active Wali Murid session studentIds & fullName dynamically synced with live students & accounts
  useEffect(() => {
    if (!currentSession || currentSession.role !== 'wali') return;
    if (currentSession.accountId.startsWith('demo-')) return;

    const cleanUsername = normalizeIdentifier(currentSession.username);
    const matchedAccount = accounts.find(
      (a) =>
        a.role === 'wali' &&
        (a.id === currentSession.accountId ||
          (cleanUsername && normalizeIdentifier(a.username) === cleanUsername))
    );
    const sessionPhone = normalizeWhatsAppPhone(currentSession.username);
    const accountPhone = normalizeWhatsAppPhone(matchedAccount?.username || '');

    const activeStudentSet = new Set(
      state.students.filter((s) => !s.archived && s.status !== 'Nonaktif').map((s) => s.id)
    );

    const nextIds = new Set<string>(
      (currentSession.studentIds || []).filter((id) => activeStudentSet.has(id))
    );
    for (const id of matchedAccount?.studentIds || []) {
      if (activeStudentSet.has(id)) nextIds.add(id);
    }
    let matchedParentNameFromStudent = '';
    for (const s of state.students) {
      if (s.archived || s.status === 'Nonaktif') continue;
      const stuPhone = normalizeWhatsAppPhone(s.parentPhone);
      if (stuPhone.length >= 9 && (stuPhone === sessionPhone || stuPhone === accountPhone)) {
        nextIds.add(s.id);
        if (!matchedParentNameFromStudent && s.parentName?.trim()) {
          matchedParentNameFromStudent = s.parentName.trim();
        }
      }
    }

    const prevIds = currentSession.studentIds || [];
    const nextArr = Array.from(nextIds);
    const nextFullName =
      matchedAccount?.fullName?.trim() ||
      matchedParentNameFromStudent ||
      currentSession.fullName;
    const idsChanged =
      prevIds.length !== nextArr.length || nextArr.some((id, idx) => prevIds[idx] !== id);
    const nameChanged = Boolean(nextFullName && nextFullName !== currentSession.fullName);

    if (idsChanged || nameChanged) {
      setCurrentSession((prev) =>
        prev && prev.role === 'wali'
          ? { ...prev, studentIds: nextArr, fullName: nextFullName }
          : prev
      );
      if (idsChanged && nextArr.length > 0) {
        setSelectedChildId((curr) => (nextArr.includes(curr) ? curr : nextArr[0]));
      }
    }
  }, [state.students, accounts, currentSession]);

  // Keep active Guru session fullName, classGroup, unit & selectedTeacherClass live-synced with teachers/accounts
  useEffect(() => {
    if (!currentSession || currentSession.role !== 'guru') return;
    if (currentSession.accountId.startsWith('demo-')) return;

    const matchedAccount = accounts.find(
      (a) => a.id === currentSession.accountId && a.role === 'guru'
    );
    const teacherId = matchedAccount?.teacherId || currentSession.teacherId;
    const matchedTeacher = teacherId
      ? state.teachers.find((t) => t.id === teacherId)
      : undefined;
    if (!matchedTeacher && !matchedAccount) return;

    const assignedClasses = matchedTeacher ? getTeacherTeachingClasses(matchedTeacher) : [];
    const nextPrimaryClass =
      assignedClasses[0] || matchedAccount?.classGroup || currentSession.classGroup;
    const nextFullName =
      matchedTeacher?.name?.trim() || matchedAccount?.fullName?.trim() || currentSession.fullName;
    const nextUnit: SchoolUnit = resolveRecordUnit({
      unit: matchedTeacher?.unit ?? currentSession.unit,
      classGroup: nextPrimaryClass,
    });

    if (
      nextFullName !== currentSession.fullName ||
      nextPrimaryClass !== currentSession.classGroup ||
      nextUnit !== currentSession.unit
    ) {
      setCurrentSession((prev) =>
        prev && prev.role === 'guru'
          ? {
              ...prev,
              fullName: nextFullName,
              classGroup: nextPrimaryClass,
              unit: nextUnit,
            }
          : prev
      );
    }

    if (assignedClasses.length > 0 && !assignedClasses.includes(selectedTeacherClass)) {
      setSelectedTeacherClass(assignedClasses[0]);
    }
  }, [state.teachers, accounts, currentSession, selectedTeacherClass]);

  const pushToast = (
    title: string,
    description?: string,
    tone: ToastMessage['tone'] = 'teal'
  ) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, title, description, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const recordLocalNotification = useCallback((notif: SchoolNotification) => {
    setNotifications((prev) =>
      prev.some((n) => n.id === notif.id) ? prev : [notif, ...prev].slice(0, 200)
    );
  }, []);

  const emitCrossRoleNotification = useCallback(
    (payload: {
      id?: string;
      unit?: UnitFilterMode;
      title: string;
      body: string;
      category: NotificationCategory;
      targetRoles: UserRole[];
      targetAccountIds?: string[];
      targetStudentIds?: string[];
      targetClassGroups?: ClassGroup[];
    }) => {
      const nowMs = Date.now();
      const actorName =
        currentSessionRef.current?.fullName ||
        currentSessionRef.current?.username ||
        'Cendekia Nusantara';
      const notifId =
        payload.id || `notif-${nowMs}-${Math.random().toString(36).slice(2, 7)}`;

      const notif: SchoolNotification = {
        id: notifId,
        unit: payload.unit,
        title: payload.title,
        body: payload.body,
        category: payload.category,
        targetRoles: payload.targetRoles,
        targetAccountIds: payload.targetAccountIds || [],
        targetStudentIds: payload.targetStudentIds || [],
        targetClassGroups: payload.targetClassGroups || [],
        actorName,
        readBy: [],
        createdAtMs: nowMs,
        createdAtIso: new Date(nowMs).toISOString(),
      };

      setNotifications((prev) =>
        prev.some((n) => n.id === notif.id) ? prev : [notif, ...prev].slice(0, 200)
      );
      realtimeHandleRef.current?.broadcastNotification(notif);

      void apiEmitNotification({
        id: notif.id,
        title: notif.title,
        body: notif.body,
        category: notif.category,
        unit: notif.unit,
        targetRoles: notif.targetRoles,
        targetAccountIds: notif.targetAccountIds,
        targetStudentIds: notif.targetStudentIds,
        targetClassGroups: notif.targetClassGroups,
        actorName,
      });

      if (firebaseSyncRef.current.isWorkspaceMember && firebaseSyncRef.current.uid) {
        void writeNotificationToFirestore(notif, firebaseSyncRef.current.uid).catch((err) => {
          console.warn('Gagal menulis notifikasi ke Cloud Firestore:', err);
        });
      }
    },
    []
  );

  // Pengingat absensi otomatis berdasarkan jam WIB (Asia/Jakarta):
  // - Seluruh Guru RA & Admin: 08.00 WIB & 11.00 WIB
  // - Seluruh Guru TPA & Admin: 08.00 WIB & 16.00 WIB
  useEffect(() => {
    if (!currentSession) return;
    if (currentSession.role !== 'guru' && currentSession.role !== 'admin') return;

    const guruUnit: SchoolUnit | null =
      currentSession.role === 'guru'
        ? currentSession.unit === 'TPA'
          ? 'TPA'
          : currentSession.unit === 'RA'
            ? 'RA'
            : resolveRecordUnit({ classGroup: currentSession.classGroup })
        : null;

    const checkScheduledAttendanceReminders = () => {
      const dueReminders = buildDueAttendanceReminderNotifications(
        stateRef.current,
        new Date()
      );
      if (dueReminders.length === 0) return;

      for (const item of dueReminders) {
        if (guruUnit && item.unit !== guruUnit) continue;

        const reminderId = item.id;
        const storageKey = `mj_absen_auto_${reminderId}`;

        if (deletedNotificationIdsRef.current.has(reminderId)) continue;
        if (notifications.some((n) => n.id === reminderId)) continue;
        try {
          if (window.localStorage.getItem(storageKey) === '1') continue;
          window.localStorage.setItem(storageKey, '1');
        } catch {
          // ignore storage errors
        }

        emitCrossRoleNotification({
          id: reminderId,
          unit: item.unit,
          title: item.title,
          body: item.body,
          category: item.category,
          targetRoles: item.targetRoles,
          targetClassGroups: item.targetClassGroups,
        });
      }
    };

    checkScheduledAttendanceReminders();
    const timer = window.setInterval(checkScheduledAttendanceReminders, 60 * 1000);
    return () => window.clearInterval(timer);
  }, [currentSession, notifications, emitCrossRoleNotification]);

  const readerKey = currentSession?.accountId || '';

  const myWaliChildren = React.useMemo(() => {
    if (!currentSession || currentSession.role !== 'wali') return [];
    const cleanUser = currentSession.username.trim().toLowerCase();
    const liveAcc = accounts.find(
      (a) =>
        a.role === 'wali' &&
        (a.id === currentSession.accountId ||
          (cleanUser && a.username.trim().toLowerCase() === cleanUser))
    );
    const explicitIds = new Set<string>([
      ...(currentSession.studentIds || []),
      ...(liveAcc?.studentIds || []),
    ]);
    const sessionPhone = normalizeWhatsAppPhone(currentSession.username || '');
    const livePhone = normalizeWhatsAppPhone(liveAcc?.username || '');

    return state.students.filter((s) => {
      if (explicitIds.has(s.id)) return true;
      const stuPhone = normalizeWhatsAppPhone(s.parentPhone || '');
      return stuPhone.length >= 9 && (stuPhone === sessionPhone || stuPhone === livePhone);
    });
  }, [currentSession, accounts, state.students]);

  const myNotifications = React.useMemo(() => {
    if (!currentSession) return [];
    const myChildIds = new Set<string>([
      ...(currentSession.studentIds || []),
      ...myWaliChildren.map((c) => c.id),
    ]);
    const myChildClasses = new Set<ClassGroup>(myWaliChildren.map((c) => c.classGroup));

    return notifications.filter((n) => {
      if (
        n.targetAccountIds &&
        n.targetAccountIds.length > 0 &&
        n.targetAccountIds.includes(currentSession.accountId)
      ) {
        return true;
      }
      if (!n.targetRoles.includes(currentSession.role)) {
        return false;
      }
      if (currentSession.role === 'wali') {
        if (n.targetStudentIds && n.targetStudentIds.length > 0) {
          return n.targetStudentIds.some((sid) => myChildIds.has(sid));
        }
        if (n.targetClassGroups && n.targetClassGroups.length > 0 && myChildClasses.size > 0) {
          return n.targetClassGroups.some((cls) => myChildClasses.has(cls));
        }
      }
      if (
        currentSession.role === 'bendahara_ra' &&
        n.unit &&
        n.unit !== 'ALL' &&
        n.unit !== 'RA'
      ) {
        return false;
      }
      if (
        (currentSession.role === 'bendahara_tpa' || currentSession.role === 'kepala_tpa') &&
        n.unit &&
        n.unit !== 'ALL' &&
        n.unit !== 'TPA'
      ) {
        return false;
      }
      if (currentSession.role === 'guru' && n.unit && n.unit !== 'ALL') {
        const guruUnit: SchoolUnit =
          currentSession.unit === 'TPA'
            ? 'TPA'
            : currentSession.unit === 'RA'
              ? 'RA'
              : resolveRecordUnit({ classGroup: currentSession.classGroup });
        if (n.unit !== guruUnit) {
          return false;
        }
      }
      if (
        currentSession.role === 'guru' &&
        n.targetClassGroups &&
        n.targetClassGroups.length > 0 &&
        currentSession.classGroup
      ) {
        return n.targetClassGroups.includes(currentSession.classGroup);
      }
      return true;
    });
  }, [notifications, currentSession, myWaliChildren]);

  const unreadNotificationsCount = React.useMemo(() => {
    if (!readerKey) return 0;
    return myNotifications.filter((n) => !n.readBy.includes(readerKey)).length;
  }, [myNotifications, readerKey]);

  const markNotificationAsRead = useCallback(
    (notificationId: string) => {
      if (!readerKey) return;
      setNotifications((prev) =>
        prev.map((n) =>
          n.id === notificationId && !n.readBy.includes(readerKey)
            ? { ...n, readBy: [...n.readBy, readerKey] }
            : n
        )
      );
      void apiMarkNotificationRead(notificationId, readerKey);
      if (firebaseSyncRef.current.isWorkspaceMember && firebaseSyncRef.current.uid) {
        void markNotificationReadInFirestore(
          notificationId,
          readerKey,
          firebaseSyncRef.current.uid
        ).catch(() => undefined);
      }
    },
    [readerKey]
  );

  const markAllNotificationsAsRead = useCallback(() => {
    if (!readerKey) return;
    const ids = myNotifications.map((n) => n.id);
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    setNotifications((prev) =>
      prev.map((n) =>
        idSet.has(n.id) && !n.readBy.includes(readerKey)
          ? { ...n, readBy: [...n.readBy, readerKey] }
          : n
      )
    );
    void apiMarkAllNotificationsRead(readerKey, ids);
    if (firebaseSyncRef.current.isWorkspaceMember && firebaseSyncRef.current.uid) {
      void markAllNotificationsReadInFirestore(
        readerKey,
        ids,
        firebaseSyncRef.current.uid
      ).catch(() => undefined);
    }
  }, [myNotifications, readerKey]);

  const deleteNotification = useCallback(
    (notificationId: string) => {
      if (!notificationId) return;
      rememberDeletedNotificationIds([notificationId]);
      setNotifications((prev) => prev.filter((n) => n.id !== notificationId));
      realtimeHandleRef.current?.broadcastNotificationDelete(notificationId);
      void apiDeleteNotification(notificationId);
      if (firebaseSyncRef.current.isWorkspaceMember) {
        void deleteNotificationInFirestore(notificationId).catch(() => undefined);
      }
    },
    [rememberDeletedNotificationIds]
  );

  const deleteAllNotifications = useCallback(() => {
    const ids = myNotifications.map((n) => n.id);
    if (ids.length === 0) return;
    rememberDeletedNotificationIds(ids);
    const idSet = new Set(ids);
    setNotifications((prev) => prev.filter((n) => !idSet.has(n.id)));
    realtimeHandleRef.current?.broadcastNotificationDeleteAll(ids);
    void apiDeleteAllNotifications(ids);
    if (firebaseSyncRef.current.isWorkspaceMember) {
      void deleteNotificationsInFirestore(ids).catch(() => undefined);
    }
  }, [myNotifications, rememberDeletedNotificationIds]);

  const canEditMasterAndFinance = portalMode === 'yayasan';

  const requireYayasanRole = (
    allowedRoles: YayasanRole[],
    actionLabel: string
  ): boolean => {
    const isPermitted =
      allowedRoles.includes(yayasanRole) ||
      (yayasanRole === 'kepala_tpa' && allowedRoles.includes('admin'));
    if (portalMode !== 'yayasan' || !isPermitted) {
      pushToast(
        'Akses Dibatasi',
        `Hanya Kepala RA, Kepala TPA, Bendahara (Yayasan/RA/TPA), atau Pembina Yayasan yang dapat ${actionLabel}.`,
        'amber'
      );
      return false;
    }
    return true;
  };

  const requireFinanceUnitAccess = (
    targetUnit: SchoolUnit,
    actionLabel: string
  ): boolean => {
    if (yayasanRole === 'bendahara_ra' && targetUnit !== 'RA') {
      pushToast(
        'Akses Khusus Keuangan RA',
        `Bendahara RA hanya berwenang ${actionLabel} untuk Unit RA.`,
        'amber'
      );
      return false;
    }
    if (yayasanRole === 'bendahara_tpa' && targetUnit !== 'TPA') {
      pushToast(
        'Akses Khusus Keuangan TPA',
        `Bendahara TPA hanya berwenang ${actionLabel} untuk Unit TPA.`,
        'amber'
      );
      return false;
    }
    return true;
  };

  const getActiveTreasurerLabel = (): string => {
    if (yayasanRole === 'bendahara_ra') return 'Bendahara RA';
    if (yayasanRole === 'bendahara_tpa') return 'Bendahara TPA';
    if (yayasanRole === 'bendahara') return 'Bendahara Yayasan';
    if (yayasanRole === 'kepala_tpa') return 'Kepala TPA';
    if (yayasanRole === 'admin') return 'Admin / Kepala RA';
    return 'Pembina Yayasan';
  };

  const getFinanceTargetRolesForUnit = (
    unit: SchoolUnit,
    extras: UserRole[] = []
  ): UserRole[] => {
    const unitBendahara: UserRole = unit === 'TPA' ? 'bendahara_tpa' : 'bendahara_ra';
    const unitHead: UserRole = unit === 'TPA' ? 'kepala_tpa' : 'admin';
    return Array.from(
      new Set<UserRole>([...extras, 'bendahara', unitBendahara, unitHead, 'pembina'])
    );
  };

  const uploadProfilePhotoToSupabaseStorageAsync = (
    target:
      | { kind: 'student'; id: string; label?: string }
      | { kind: 'teacher'; id: string; label?: string }
      | { kind: 'management'; slot: YayasanRole | 'schoolLogo'; label?: string },
    rawDataUrl?: string
  ) => {
    if (!isDataImageUrl(rawDataUrl)) return;
    const folder =
      target.kind === 'student'
        ? 'profil/murid'
        : target.kind === 'teacher'
          ? 'profil/pegawai'
          : 'profil/pengurus';
    const entityId = target.kind === 'management' ? target.slot : target.id;
    void (async () => {
      const uploadRes = await uploadImageDataUrlToSupabaseStorage({
        dataUrl: rawDataUrl,
        folder,
        entityId,
        isProfilePhoto: true,
      });
      if (!uploadRes.ok || !uploadRes.publicUrl) {
        pushToast(
          'Foto Belum Terunggah ke Supabase Storage',
          uploadRes.error ||
            `Pastikan bucket publik "${SUPABASE_MEDIA_BUCKET}" sudah dibuat melalui SQL Supabase.`,
          'amber'
        );
        return;
      }
      const permanentUrl = uploadRes.publicUrl;
      if (target.kind === 'student') {
        commitStateUpdate(['students'], (prev) => ({
          ...prev,
          students: prev.students.map((s) =>
            s.id === target.id && s.photoUrl === rawDataUrl
              ? { ...s, photoUrl: permanentUrl }
              : s
          ),
        }));
      } else if (target.kind === 'teacher') {
        commitStateUpdate(['teachers'], (prev) => ({
          ...prev,
          teachers: prev.teachers.map((t) =>
            t.id === target.id && t.photoUrl === rawDataUrl
              ? { ...t, photoUrl: permanentUrl }
              : t
          ),
        }));
      } else {
        commitStateUpdate(['managementPhotos'], (prev) => {
          if ((prev.managementPhotos ?? {})[target.slot] !== rawDataUrl) return prev;
          return {
            ...prev,
            managementPhotos: {
              ...(prev.managementPhotos ?? {}),
              [target.slot]: permanentUrl,
            },
          };
        });
      }
      pushToast(
        'Foto Tersimpan Permanen di Supabase',
        `${target.label || 'Foto profil'} berhasil diunggah (< 100 KB) & langsung sinkron antar perangkat.`,
        'teal'
      );
    })();
  };

  const uploadTransferProofToSupabaseStorageAsync = (params: {
    billIds: string[];
    receiptNo?: string;
    entityId: string;
    rawDataUrl?: string;
  }) => {
    const { billIds, receiptNo, entityId, rawDataUrl } = params;
    if (!isDataImageUrl(rawDataUrl)) return;
    void (async () => {
      const uploadRes = await uploadImageDataUrlToSupabaseStorage({
        dataUrl: rawDataUrl,
        folder: 'bukti-transfer',
        entityId,
        isProfilePhoto: false,
      });
      if (!uploadRes.ok || !uploadRes.publicUrl) {
        pushToast(
          'Bukti Transfer Belum Terunggah ke Storage',
          uploadRes.error ||
            `Pastikan bucket publik "${SUPABASE_MEDIA_BUCKET}" sudah dibuat di Supabase Storage.`,
          'amber'
        );
        return;
      }
      const permanentUrl = uploadRes.publicUrl;
      const dirtyDomains: DomainKey[] = ['bills'];
      const hasMatchingReceipt =
        Boolean(receiptNo) ||
        stateRef.current.receipts.some(
          (r) =>
            r.transferProofUrl === rawDataUrl ||
            r.items.some((it) => billIds.includes(it.billId))
        );
      if (hasMatchingReceipt) {
        dirtyDomains.push('receipts');
      }
      commitStateUpdate(dirtyDomains, (prev) => ({
        ...prev,
        bills: prev.bills.map((b) =>
          billIds.includes(b.id) && b.transferProofImage === rawDataUrl
            ? { ...b, transferProofImage: permanentUrl }
            : b
        ),
        ...(hasMatchingReceipt
          ? {
              receipts: prev.receipts.map((r) =>
                (receiptNo && r.receiptNo === receiptNo) ||
                r.transferProofUrl === rawDataUrl ||
                r.items.some((it) => billIds.includes(it.billId))
                  ? { ...r, transferProofUrl: permanentUrl }
                  : r
              ),
            }
          : {}),
      }));
      pushToast(
        'Bukti Transfer Tersimpan di Supabase',
        `Foto bukti transfer (${uploadRes.sizeBytes ? formatFileSizeKB(uploadRes.sizeBytes) : '< 100 KB'}) kini tampil langsung di perangkat Bendahara & Admin.`,
        'teal'
      );
    })();
  };

  const payBills = (
    billIds: string[],
    method: PaymentMethod,
    options?: {
      proofImage?: string;
      fileName?: string;
      senderName?: string;
      note?: string;
    }
  ): DigitalReceipt | null => {
    const targetBills = state.bills.filter(
      (b) => billIds.includes(b.id) && b.status !== 'Lunas'
    );
    if (targetBills.length === 0) return null;

    const student = state.students.find((s) => s.id === targetBills[0].studentId);
    if (!student) return null;
    const studentUnit = resolveRecordUnit(student);

    if (
      method === 'Transfer Bank Mandiri' &&
      !options?.proofImage &&
      !targetBills.some((b) => Boolean(b.transferProofImage))
    ) {
      pushToast(
        'Bukti Transfer Wajib Dilampirkan',
        'Unggah foto bukti transfer terlebih dahulu untuk melunasi tagihan dengan metode Transfer.',
        'amber'
      );
      return null;
    }

    const receiptNo = generateCollisionSafeReceiptNumber(studentUnit, stateRef.current.receipts);
    const nowTime = getCurrentTimeWIB();
    const todayDate = getTodayISO();
    const paidAt = `${formatDateDMY(todayDate)} ${nowTime}`;
    const totalAmount = targetBills.reduce((sum, b) => sum + b.amount, 0);
    const proofBill = targetBills.find((b) => Boolean(b.transferProofImage));
    const effectiveProofImage =
      options?.proofImage || proofBill?.transferProofImage;
    const effectiveProofFileName =
      options?.fileName || proofBill?.transferProofFileName;
    const effectiveSenderName =
      options?.senderName?.trim() ||
      proofBill?.transferSenderName ||
      (method === 'Transfer Bank Mandiri' ? student.parentName : undefined);
    const cleanNote = options?.note?.trim().slice(0, 500) || undefined;
    const generatedBatchId =
      method === 'Transfer Bank Mandiri' && effectiveProofImage
        ? proofBill?.paymentBatchId ||
          `TRF-${todayDate.replace(/-/g, '')}-${Math.floor(100 + Math.random() * 899)}`
        : undefined;
    const verifiedBy =
      currentSessionRef.current?.fullName ||
      (method === 'Bayar Cash / Tunai di Kantor'
        ? getActiveTreasurerLabel()
        : 'Bendahara Yayasan');

    const receipt: DigitalReceipt = {
      receiptNo,
      unit: studentUnit,
      studentId: student.id,
      studentName: student.name,
      classGroup: student.classGroup,
      parentName: student.parentName,
      paidAt,
      paymentMethod: method,
      items: targetBills.map((b) => ({
        billId: b.id,
        category: b.category,
        title: b.title,
        amount: b.amount,
      })),
      totalAmount,
      verificationStatus: 'Lunas Terverifikasi',
      verifiedBy,
      ...(effectiveProofImage
        ? { transferProofUrl: effectiveProofImage }
        : {}),
      ...(effectiveProofFileName
        ? { transferProofFileName: effectiveProofFileName }
        : {}),
      ...(effectiveSenderName
        ? { transferSenderName: effectiveSenderName }
        : {}),
      ...(cleanNote ? { note: cleanNote } : {}),
    };

    const mandatoryCredit = targetBills
      .filter((b) => b.category === 'Tabungan Wajib')
      .reduce((sum, b) => sum + b.amount, 0);

    const newSavingsTx: SavingsTransaction[] = [];
    let runningMandBalance = student.mandatorySavingsBalance;
    for (const b of targetBills.filter((x) => x.category === 'Tabungan Wajib')) {
      runningMandBalance += b.amount;
      newSavingsTx.push({
        id: `sav-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        unit: studentUnit,
        studentId: student.id,
        date: todayDate,
        time: nowTime,
        savingsType: 'Tabungan Wajib',
        direction: 'Masuk',
        amount: b.amount,
        balanceAfter: runningMandBalance,
        note: `${b.title} (${method})`,
        recordedBy: `Pembayaran ${method}`,
        validationStatus: 'Tervalidasi',
      });
    }

    const newCashEntries: CashbookEntry[] = targetBills.map((b, idx) => ({
      id: `cb-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      unit: b.unit || studentUnit,
      date: todayDate,
      time: nowTime,
      category: b.category as CashbookCategory,
      type: 'Masuk',
      description: `${b.title} - ${student.name} (${student.classGroup})`,
      amount: b.amount,
      referenceNo: receiptNo,
      recordedBy:
        method === 'Bayar Cash / Tunai di Kantor'
          ? 'Tunai Kantor (Bendahara)'
          : 'Transfer Bank Mandiri',
      verified: true,
    }));

    commitStateUpdate(
      ['bills', 'students', 'receipts', 'savingsTx', 'cashbook'],
      (prev) => ({
        ...prev,
        bills: prev.bills.map((b) =>
          billIds.includes(b.id)
            ? {
                ...b,
                status: 'Lunas',
                paidAt,
                paymentMethod: method,
                receiptNo,
                rejectionReason: undefined,
                ...(effectiveProofImage
                  ? {
                      transferProofImage: effectiveProofImage,
                      transferProofFileName: effectiveProofFileName,
                      transferSenderName: effectiveSenderName,
                      submittedAt: b.submittedAt || paidAt,
                      paymentBatchId: b.paymentBatchId || generatedBatchId,
                    }
                  : {}),
              }
            : b
        ),
        students: prev.students.map((s) =>
          s.id === student.id
            ? { ...s, mandatorySavingsBalance: s.mandatorySavingsBalance + mandatoryCredit }
            : s
        ),
        receipts: [receipt, ...prev.receipts],
        savingsTx: [...newSavingsTx, ...prev.savingsTx],
        cashbook: [...newCashEntries, ...prev.cashbook],
      }),
      effectiveProofImage ? { flushMediaIdb: true } : undefined
    );

    if (effectiveProofImage && isDataImageUrl(effectiveProofImage)) {
      uploadTransferProofToSupabaseStorageAsync({
        billIds,
        receiptNo,
        entityId: `${student.id}_${receiptNo}`,
        rawDataUrl: effectiveProofImage,
      });
    }

    pushToast(
      'Pembayaran Lunas & Kuitansi Terbit',
      `${targetBills.length} pos tagihan (${student.nickname}) lunas via ${method} · No. ${receiptNo} tersimpan ke Supabase.`,
      'teal'
    );
    const hasMandatorySavings = targetBills.some((b) => b.category === 'Tabungan Wajib');
    emitCrossRoleNotification({
      title: `Pembayaran Lunas · ${student.nickname}`,
      body: `Pembayaran ${targetBills.length} tagihan Ananda ${student.name} (${formatRupiah(totalAmount)}) telah lunas · Kuitansi ${receiptNo}.`,
      category: 'keuangan',
      unit: studentUnit,
      targetRoles: getFinanceTargetRolesForUnit(
        studentUnit,
        hasMandatorySavings ? ['wali', 'guru'] : ['wali']
      ),
      targetStudentIds: [student.id],
      targetClassGroups: hasMandatorySavings ? [student.classGroup] : undefined,
    });
    return receipt;
  };

  const submitMandiriTransferProof = (
    billIds: string[],
    senderName: string,
    proofImageDataUrl: string,
    fileName?: string
  ) => {
    const targetBills = state.bills.filter(
      (b) => billIds.includes(b.id) && b.status !== 'Lunas'
    );
    if (targetBills.length === 0 || !proofImageDataUrl || !senderName.trim()) return;

    const student = state.students.find((s) => s.id === targetBills[0].studentId);
    const totalAmount = targetBills.reduce((sum, b) => sum + b.amount, 0);
    const nowTime = getCurrentTimeWIB();
    const todayDate = getTodayISO();
    const submittedAt = `${formatDateDMY(todayDate)} ${nowTime}`;
    const batchId = `TRF-${todayDate.replace(/-/g, '')}-${Math.floor(100 + Math.random() * 899)}`;

    commitStateUpdate(
      ['bills'],
      (prev) => ({
        ...prev,
        bills: prev.bills.map((b) =>
          billIds.includes(b.id)
            ? {
                ...b,
                status: 'Menunggu Verifikasi Bendahara',
                paymentMethod: 'Transfer Bank Mandiri',
                submittedAt,
                transferSenderName: senderName.trim(),
                transferProofImage: proofImageDataUrl,
                transferProofFileName: fileName || 'bukti-transfer-mandiri.jpg',
                paymentBatchId: batchId,
                rejectionReason: undefined,
              }
            : b
        ),
      }),
      { flushMediaIdb: true }
    );

    if (isDataImageUrl(proofImageDataUrl)) {
      uploadTransferProofToSupabaseStorageAsync({
        billIds,
        entityId: `${student?.id || targetBills[0].studentId}_${batchId}`,
        rawDataUrl: proofImageDataUrl,
      });
    }

    pushToast(
      'Bukti Transfer Terkirim',
      `${targetBills.length} pos tagihan kini berstatus Menunggu Verifikasi Bendahara & foto sedang diunggah ke Supabase Storage.`,
      'amber'
    );
    const transferUnit: SchoolUnit = student
      ? resolveRecordUnit(student)
      : resolveRecordUnit(targetBills[0]);
    emitCrossRoleNotification({
      title: 'Bukti Transfer Baru Menunggu Verifikasi',
      body: `Bukti transfer baru ${formatRupiah(totalAmount)} dari Wali Ananda ${student?.name || senderName} ke Bank Mandiri (7700123456) menunggu verifikasi.`,
      category: 'keuangan',
      unit: transferUnit,
      targetRoles: getFinanceTargetRolesForUnit(transferUnit, ['wali']),
      targetStudentIds: student ? [student.id] : [],
    });
  };

  const confirmOfficeCashPayment = (billIds: string[]) => {
    const targetBills = state.bills.filter(
      (b) => billIds.includes(b.id) && b.status !== 'Lunas'
    );
    if (targetBills.length === 0) return;

    const student = state.students.find((s) => s.id === targetBills[0].studentId);
    const totalAmount = targetBills.reduce((sum, b) => sum + b.amount, 0);
    const nowTime = getCurrentTimeWIB();
    const todayDate = getTodayISO();
    const submittedAt = `${formatDateDMY(todayDate)} ${nowTime}`;
    const batchId = `CASH-${todayDate.replace(/-/g, '')}-${Math.floor(100 + Math.random() * 899)}`;

    commitStateUpdate(
      ['bills'],
      (prev) => ({
        ...prev,
        bills: prev.bills.map((b) =>
          billIds.includes(b.id)
            ? {
                ...b,
                status: 'Bayar Tunai di Kantor (Menunggu Pelunasan)',
                paymentMethod: 'Bayar Cash / Tunai di Kantor',
                submittedAt,
                transferProofImage: undefined,
                transferProofFileName: undefined,
                transferSenderName: undefined,
                paymentBatchId: batchId,
                rejectionReason: undefined,
              }
            : b
        ),
      }),
      {
        explicitDeletedMediaKeys: targetBills.map((b) => `proof:${b.id}`),
        flushMediaIdb: true,
      }
    );

    pushToast(
      'Konfirmasi Bayar Tunai Dicatat',
      `${targetBills.length} pos tagihan masuk daftar antrean pelunasan Bendahara di kantor.`,
      'sky'
    );
    const cashUnit: SchoolUnit = student
      ? resolveRecordUnit(student)
      : resolveRecordUnit(targetBills[0]);
    emitCrossRoleNotification({
      title: 'Konfirmasi Bayar Tunai di Kantor',
      body: `Wali Ananda ${student?.name || 'Santri'} mengajukan pelunasan tunai di kantor sebesar ${formatRupiah(totalAmount)} menunggu verifikasi Bendahara.`,
      category: 'keuangan',
      unit: cashUnit,
      targetRoles: getFinanceTargetRolesForUnit(cashUnit, ['wali']),
      targetStudentIds: student ? [student.id] : [],
    });
  };

  const depositDailySavingsFromParent = (
    studentId: string,
    amount: number,
    method: PaymentMethod,
    savingsType: SavingsType = 'Tabungan Harian',
    options?: {
      recipient?: 'Wali Kelas' | 'Bendahara';
      senderName?: string;
      proofImageDataUrl?: string;
      proofFileName?: string;
    }
  ) => {
    const student = state.students.find((s) => s.id === studentId);
    if (!student || amount <= 0) return;

    const isMandatory = savingsType === 'Tabungan Wajib';
    const nowTime = getCurrentTimeWIB();
    const todayDate = getTodayISO();
    const currentBalance = isMandatory
      ? student.mandatorySavingsBalance
      : student.dailySavingsBalance;
    const studentUnit = resolveRecordUnit(student);

    // Kebijakan Resmi:
    // - Tabungan Wajib: boleh Transfer Bank Mandiri (verifikasi Bendahara) ATAU Tunai/Cash ke Wali Kelas atau Bendahara
    // - Tabungan Harian: HANYA Tunai/Cash ke Wali Kelas
    const isTransfer = isMandatory && method === 'Transfer Bank Mandiri';
    const recipientRole: 'Wali Kelas' | 'Bendahara' = !isMandatory
      ? 'Wali Kelas'
      : isTransfer
        ? 'Bendahara'
        : options?.recipient === 'Bendahara'
          ? 'Bendahara'
          : 'Wali Kelas';
    const effectiveMethod: PaymentMethod = isTransfer
      ? 'Transfer Bank Mandiri'
      : 'Bayar Cash / Tunai di Kantor';

    if (isTransfer && (!options?.proofImageDataUrl || !options?.senderName?.trim())) {
      pushToast(
        'Lengkapi Bukti Transfer',
        'Untuk setoran Tabungan Wajib via Transfer Bank Mandiri, masukkan nama pengirim dan unggah bukti transfer.',
        'amber'
      );
      return;
    }

    const cleanSender = options?.senderName?.trim();
    const isToBendahara = recipientRole === 'Bendahara';

    const newTx: SavingsTransaction = {
      id: `sav-${Date.now()}`,
      unit: studentUnit,
      studentId,
      date: todayDate,
      time: nowTime,
      savingsType,
      direction: 'Masuk',
      amount,
      balanceAfter: currentBalance,
      note: isTransfer
        ? `Pengajuan setoran Tabungan Wajib via Transfer Bank Mandiri (Pengirim: ${cleanSender}) — Menunggu verifikasi Bendahara`
        : isToBendahara
          ? `Pengajuan setoran tunai Tabungan Wajib ke Bendahara — Menunggu validasi Bendahara`
          : `Pengajuan setoran tunai ${savingsType} ke Wali Kelas (${student.classGroup}) — Menunggu konfirmasi Wali Kelas`,
      recordedBy: isTransfer
        ? 'Wali Murid (Transfer Bank · Menunggu Verifikasi Bendahara)'
        : isToBendahara
          ? 'Wali Murid (Tunai ke Bendahara · Menunggu Validasi)'
          : 'Wali Murid (Menunggu Konfirmasi Wali Kelas)',
      validationStatus: isToBendahara
        ? 'Menunggu Validasi'
        : 'Menunggu Konfirmasi Wali Kelas',
      paymentMethod: effectiveMethod,
      recipientRole,
      ...(isTransfer && cleanSender ? { transferSenderName: cleanSender } : {}),
      ...(isTransfer && options?.proofImageDataUrl
        ? {
            transferProofImage: options.proofImageDataUrl,
            transferProofFileName:
              options.proofFileName || 'bukti-transfer-tabungan-wajib.jpg',
          }
        : {}),
      balanceApplied: false,
    };

    commitStateUpdate(['savingsTx'], (prev) => ({
      ...prev,
      savingsTx: [newTx, ...prev.savingsTx],
    }));

    if (isTransfer) {
      pushToast(
        'Bukti Transfer Tabungan Wajib Terkirim',
        `Setoran ${formatRupiah(amount)} menunggu verifikasi Bendahara. Saldo ${student.nickname} bertambah setelah diverifikasi.`,
        'amber'
      );
      emitCrossRoleNotification({
        title: `Transfer Tabungan Wajib · ${student.nickname}`,
        body: `Wali Ananda ${student.name} (${student.classGroup}) mengirim bukti transfer Tabungan Wajib sebesar ${formatRupiah(amount)} (Pengirim: ${cleanSender}) menunggu verifikasi Bendahara.`,
        category: 'tabungan',
        unit: studentUnit,
        targetRoles: getFinanceTargetRolesForUnit(studentUnit, ['wali']),
        targetStudentIds: [student.id],
        targetClassGroups: [student.classGroup],
      });
    } else if (isToBendahara) {
      pushToast(
        'Pengajuan Tunai ke Bendahara Terkirim',
        `Setoran tunai Tabungan Wajib ${formatRupiah(amount)} menunggu validasi Bendahara di kantor.`,
        'amber'
      );
      emitCrossRoleNotification({
        title: `Setoran Tunai Tabungan Wajib · ${student.nickname}`,
        body: `Wali Ananda ${student.name} (${student.classGroup}) mengajukan setoran tunai Tabungan Wajib sebesar ${formatRupiah(amount)} ke Bendahara.`,
        category: 'tabungan',
        unit: studentUnit,
        targetRoles: getFinanceTargetRolesForUnit(studentUnit, ['wali']),
        targetStudentIds: [student.id],
        targetClassGroups: [student.classGroup],
      });
    } else {
      pushToast(
        `Pengajuan ${savingsType} Terkirim`,
        `Menunggu konfirmasi terima tunai dari Wali Kelas ${student.classGroup}. Saldo ${student.nickname} baru bertambah setelah dikonfirmasi.`,
        'amber'
      );
      emitCrossRoleNotification({
        title: `Konfirmasi Setoran ${savingsType} · ${student.nickname}`,
        body: `Wali Ananda ${student.name} (${student.classGroup}) mengajukan setoran tunai ${savingsType} sebesar ${formatRupiah(amount)}. Konfirmasi di menu Tabungan setelah uang tunai diterima Wali Kelas.`,
        category: 'tabungan',
        unit: studentUnit,
        targetRoles: ['guru'],
        targetStudentIds: [student.id],
        targetClassGroups: [student.classGroup],
      });
    }
  };

  const confirmSavingsDepositByTeacher = (txId: string, teacherName: string) => {
    if (portalMode !== 'guru' && portalMode !== 'yayasan') {
      pushToast(
        'Akses Dibatasi',
        'Konfirmasi penerimaan tunai tabungan hanya dapat dilakukan oleh Wali Kelas.',
        'amber'
      );
      return;
    }
    const tx = state.savingsTx.find((t) => t.id === txId);
    if (!tx || tx.validationStatus !== 'Menunggu Konfirmasi Wali Kelas') return;

    const student = state.students.find((s) => s.id === tx.studentId);
    if (!student) return;

    const isMandatory = tx.savingsType === 'Tabungan Wajib';
    const newBalance = isMandatory
      ? student.mandatorySavingsBalance + tx.amount
      : student.dailySavingsBalance + tx.amount;
    const nowTime = getCurrentTimeWIB();
    const todayDate = getTodayISO();
    const refNo = `TAB-${todayDate.replace(/-/g, '')}-${Math.floor(100 + Math.random() * 899)}`;
    const studentUnit = resolveRecordUnit(student);

    const newCb: CashbookEntry = {
      id: `cb-${Date.now()}`,
      unit: studentUnit,
      date: todayDate,
      time: nowTime,
      category: tx.savingsType,
      type: 'Masuk',
      description: `Setoran ${tx.savingsType} (Tunai - Diterima & Disimpan Wali Kelas) - ${student.name} (${student.classGroup})`,
      amount: tx.amount,
      referenceNo: refNo,
      recordedBy: `${teacherName} (Wali Kelas)`,
      verified: true,
    };

    commitStateUpdate(['students', 'savingsTx', 'cashbook'], (prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.id === student.id
          ? isMandatory
            ? { ...s, mandatorySavingsBalance: newBalance }
            : { ...s, dailySavingsBalance: newBalance }
          : s
      ),
      savingsTx: prev.savingsTx.map((t) =>
        t.id === txId
          ? {
              ...t,
              balanceAfter: newBalance,
              note: `Setoran tunai ${tx.savingsType} diterima & disimpan oleh Wali Kelas (${student.classGroup})`,
              recordedBy: `${teacherName} (Wali Kelas)`,
              validationStatus: 'Tervalidasi',
              paymentMethod: 'Bayar Cash / Tunai di Kantor',
              recipientRole: 'Wali Kelas',
              balanceApplied: true,
            }
          : t
      ),
      cashbook: [newCb, ...prev.cashbook],
    }));

    pushToast(
      `Setoran ${tx.savingsType} Dikonfirmasi`,
      `Tunai ${formatRupiah(tx.amount)} diterima & disimpan Wali Kelas. Saldo ${student.nickname} kini ${formatRupiah(newBalance)}.`,
      'teal'
    );
    emitCrossRoleNotification({
      title: `${tx.savingsType} Dikonfirmasi Wali Kelas · ${student.nickname}`,
      body: `${teacherName} mengonfirmasi penerimaan tunai ${tx.savingsType} sebesar ${formatRupiah(tx.amount)}. Saldo ${tx.savingsType} Ananda ${student.name} sekarang ${formatRupiah(newBalance)}.`,
      category: 'tabungan',
      unit: studentUnit,
      targetRoles: getFinanceTargetRolesForUnit(studentUnit, ['wali']),
      targetStudentIds: [student.id],
      targetClassGroups: [student.classGroup],
    });
  };

  const rejectSavingsDepositByTeacher = (
    txId: string,
    teacherName: string,
    reason?: string
  ) => {
    if (portalMode !== 'guru' && portalMode !== 'yayasan') {
      pushToast(
        'Akses Dibatasi',
        'Pembatalan pengajuan setoran tabungan hanya dapat dilakukan oleh Wali Kelas.',
        'amber'
      );
      return;
    }
    const tx = state.savingsTx.find((t) => t.id === txId);
    if (!tx || tx.validationStatus !== 'Menunggu Konfirmasi Wali Kelas') return;

    const student = state.students.find((s) => s.id === tx.studentId);
    const studentUnit = student ? resolveRecordUnit(student) : resolveRecordUnit(tx);
    const cleanReason = reason?.trim() || 'uang tunai belum diterima di kelas';

    commitStateUpdate(['savingsTx'], (prev) => ({
      ...prev,
      savingsTx: prev.savingsTx.map((t) =>
        t.id === txId
          ? {
              ...t,
              note: `Pengajuan setoran ${tx.savingsType} ditolak Wali Kelas (${cleanReason})`,
              recordedBy: `${teacherName} (Wali Kelas)`,
              validationStatus: 'Ditolak',
              balanceApplied: false,
            }
          : t
      ),
    }));

    pushToast(
      'Pengajuan Setoran Ditolak',
      `Pengajuan ${tx.savingsType} ${student?.nickname ?? 'santri'} tidak dicatat ke saldo.`,
      'amber'
    );
    if (student) {
      emitCrossRoleNotification({
        title: `Pengajuan ${tx.savingsType} Ditolak · ${student.nickname}`,
        body: `${teacherName} menolak pengajuan setoran tunai ${tx.savingsType} sebesar ${formatRupiah(tx.amount)} (${cleanReason}). Saldo tidak berubah.`,
        category: 'tabungan',
        unit: studentUnit,
        targetRoles: ['wali'],
        targetStudentIds: [student.id],
        targetClassGroups: [student.classGroup],
      });
    }
  };

  const recordTeacherSavingsDeposit = (
    studentId: string,
    amount: number,
    teacherName: string,
    savingsType: SavingsType = 'Tabungan Harian'
  ) => {
    if (portalMode !== 'guru' && portalMode !== 'yayasan') {
      pushToast(
        'Akses Dibatasi',
        'Pencatatan setoran tabungan kelas hanya dapat dilakukan oleh Wali Kelas atau Bendahara/Yayasan.',
        'amber'
      );
      return;
    }
    const student = state.students.find((s) => s.id === studentId);
    if (!student || amount <= 0) return;

    const isMandatory = savingsType === 'Tabungan Wajib';
    const nowTime = getCurrentTimeWIB();
    const todayDate = getTodayISO();
    const newBalance = isMandatory
      ? student.mandatorySavingsBalance + amount
      : student.dailySavingsBalance + amount;
    const refNo = `TITIP-${todayDate.replace(/-/g, '')}-${Math.floor(100 + Math.random() * 899)}`;

    const studentUnit = resolveRecordUnit(student);
    const newTx: SavingsTransaction = {
      id: `sav-${Date.now()}`,
      unit: studentUnit,
      studentId,
      date: todayDate,
      time: nowTime,
      savingsType,
      direction: 'Masuk',
      amount,
      balanceAfter: newBalance,
      note: `Setoran tunai ${savingsType} diterima & disimpan oleh Wali Kelas (${student.classGroup})`,
      recordedBy: `${teacherName} (Wali Kelas)`,
      validationStatus: 'Tervalidasi',
      paymentMethod: 'Bayar Cash / Tunai di Kantor',
      recipientRole: 'Wali Kelas',
      balanceApplied: true,
    };

    const newCb: CashbookEntry = {
      id: `cb-${Date.now()}`,
      unit: studentUnit,
      date: todayDate,
      time: nowTime,
      category: savingsType,
      type: 'Masuk',
      description: `Setoran ${savingsType} (Tunai - Diterima & Disimpan Wali Kelas) - ${student.name} (${student.classGroup})`,
      amount,
      referenceNo: refNo,
      recordedBy: `${teacherName} (Wali Kelas)`,
      verified: true,
    };

    commitStateUpdate(['students', 'savingsTx', 'cashbook'], (prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.id === studentId
          ? isMandatory
            ? { ...s, mandatorySavingsBalance: newBalance }
            : { ...s, dailySavingsBalance: newBalance }
          : s
      ),
      savingsTx: [newTx, ...prev.savingsTx],
      cashbook: [newCb, ...prev.cashbook],
    }));

    pushToast(
      `Setoran ${savingsType} Tercatat`,
      `Tunai ${formatRupiah(amount)} diterima & disimpan Wali Kelas. Saldo ${savingsType} ${student.nickname} kini ${formatRupiah(newBalance)}.`,
      'teal'
    );
    emitCrossRoleNotification({
      title: `Setoran ${savingsType} Ananda ${student.nickname}`,
      body: `${teacherName} menerima & menyimpan setoran tunai ${savingsType} Ananda ${student.name} sebesar ${formatRupiah(amount)} di kelas ${student.classGroup}.`,
      category: 'tabungan',
      unit: studentUnit,
      targetRoles: getFinanceTargetRolesForUnit(studentUnit, ['wali']),
      targetStudentIds: [student.id],
      targetClassGroups: [student.classGroup],
    });
  };

  const recordTreasurerSavingsDeposit = (
    studentId: string,
    amount: number,
    method: PaymentMethod,
    note?: string
  ): DigitalReceipt | null => {
    if (
      !requireYayasanRole(
        ['bendahara', 'bendahara_ra', 'bendahara_tpa', 'pembina'],
        'mencatat setoran Tabungan Wajib'
      )
    ) {
      return null;
    }
    const student = state.students.find((s) => s.id === studentId);
    if (!student || amount <= 0) return null;
    const studentUnit = resolveRecordUnit(student);
    if (!requireFinanceUnitAccess(studentUnit, 'mencatat setoran Tabungan Wajib')) {
      return null;
    }

    const effectiveMethod: PaymentMethod =
      method === 'Transfer Bank Mandiri'
        ? 'Transfer Bank Mandiri'
        : 'Bayar Cash / Tunai di Kantor';
    const roleLabel = getActiveTreasurerLabel();
    const nowTime = getCurrentTimeWIB();
    const todayDate = getTodayISO();
    const paidAt = `${formatDateDMY(todayDate)} ${nowTime}`;
    const newBalance = student.mandatorySavingsBalance + amount;
    const receiptNo = generateCollisionSafeReceiptNumber(studentUnit, stateRef.current.receipts);
    const txId = `sav-${Date.now()}`;
    const cleanNote =
      note?.trim() ||
      (effectiveMethod === 'Transfer Bank Mandiri'
        ? `Setoran Tabungan Wajib via Transfer Bank Mandiri — Dicatat ${roleLabel}`
        : `Setoran tunai Tabungan Wajib ke Bendahara — Dicatat ${roleLabel}`);

    const newTx: SavingsTransaction = {
      id: txId,
      unit: studentUnit,
      studentId,
      date: todayDate,
      time: nowTime,
      savingsType: 'Tabungan Wajib',
      direction: 'Masuk',
      amount,
      balanceAfter: newBalance,
      note: cleanNote,
      recordedBy: `${roleLabel} (${effectiveMethod === 'Transfer Bank Mandiri' ? 'Transfer Bank Mandiri' : 'Tunai di Bendahara'})`,
      validationStatus: 'Tervalidasi',
      paymentMethod: effectiveMethod,
      recipientRole: 'Bendahara',
      balanceApplied: true,
    };

    const newCb: CashbookEntry = {
      id: `cb-${Date.now()}`,
      unit: studentUnit,
      date: todayDate,
      time: nowTime,
      category: 'Tabungan Wajib',
      type: 'Masuk',
      description: `${cleanNote} - ${student.name} (${student.classGroup})`,
      amount,
      referenceNo: receiptNo,
      recordedBy: roleLabel,
      verified: true,
    };

    const receipt: DigitalReceipt = {
      receiptNo,
      unit: studentUnit,
      studentId: student.id,
      studentName: student.name,
      classGroup: student.classGroup,
      parentName: student.parentName,
      paidAt,
      paymentMethod: effectiveMethod,
      items: [
        {
          billId: txId,
          category: 'Tabungan Wajib',
          title: cleanNote,
          amount,
        },
      ],
      totalAmount: amount,
      verificationStatus: 'Lunas Terverifikasi',
      verifiedBy: roleLabel,
    };

    commitStateUpdate(['students', 'savingsTx', 'cashbook', 'receipts'], (prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.id === studentId ? { ...s, mandatorySavingsBalance: newBalance } : s
      ),
      savingsTx: [newTx, ...prev.savingsTx],
      cashbook: [newCb, ...prev.cashbook],
      receipts: [receipt, ...prev.receipts],
    }));

    pushToast(
      'Setoran Tabungan Wajib Tercatat',
      `${formatRupiah(amount)} (${effectiveMethod}) untuk ${student.name} masuk saldo · Kuitansi ${receiptNo}.`,
      'teal'
    );
    emitCrossRoleNotification({
      title: `Tabungan Wajib Tercatat · ${student.nickname}`,
      body: `${roleLabel} mencatat setoran Tabungan Wajib sebesar ${formatRupiah(amount)} (${effectiveMethod}) untuk Ananda ${student.name}. Saldo kini ${formatRupiah(newBalance)} · Kuitansi ${receiptNo}.`,
      category: 'tabungan',
      unit: studentUnit,
      targetRoles: getFinanceTargetRolesForUnit(studentUnit, ['wali', 'guru']),
      targetStudentIds: [student.id],
      targetClassGroups: [student.classGroup],
    });
    return receipt;
  };

  const validatePendingSavings = (txId: string) => {
    if (
      !requireYayasanRole(
        ['bendahara', 'bendahara_ra', 'bendahara_tpa', 'pembina'],
        'memvalidasi setoran tabungan'
      )
    ) {
      return;
    }
    const tx = state.savingsTx.find((t) => t.id === txId);
    if (!tx || tx.validationStatus !== 'Menunggu Validasi') return;
    const student = state.students.find((s) => s.id === tx.studentId);
    const txUnit: SchoolUnit = student ? resolveRecordUnit(student) : resolveRecordUnit(tx);
    if (!requireFinanceUnitAccess(txUnit, 'memvalidasi setoran tabungan')) {
      return;
    }
    const roleLabel = getActiveTreasurerLabel();
    const nowTime = getCurrentTimeWIB();
    const todayDate = getTodayISO();
    const paidAt = `${formatDateDMY(todayDate)} ${nowTime}`;
    const isMandatory = tx.savingsType === 'Tabungan Wajib';
    const isParentSubmitted =
      tx.balanceApplied === false || tx.recordedBy.startsWith('Wali Murid');
    const resolvedMethod: PaymentMethod =
      tx.paymentMethod ||
      (tx.transferProofImage || /transfer/i.test(tx.note) || /transfer/i.test(tx.recordedBy)
        ? 'Transfer Bank Mandiri'
        : 'Bayar Cash / Tunai di Kantor');
    const newBalance = student
      ? isParentSubmitted
        ? isMandatory
          ? student.mandatorySavingsBalance + tx.amount
          : student.dailySavingsBalance + tx.amount
        : isMandatory
          ? student.mandatorySavingsBalance
          : student.dailySavingsBalance
      : tx.balanceAfter;

    const savingsReceiptNo = student
      ? generateCollisionSafeReceiptNumber(txUnit, stateRef.current.receipts)
      : '';
    const verifiedNote = isParentSubmitted
      ? resolvedMethod === 'Transfer Bank Mandiri'
        ? `Setoran ${tx.savingsType} via Transfer Bank Mandiri${tx.transferSenderName ? ` (Pengirim: ${tx.transferSenderName})` : ''} — Terverifikasi ${roleLabel}`
        : `Setoran tunai ${tx.savingsType} ke Bendahara — Terverifikasi ${roleLabel}`
      : tx.note || `Setoran ${tx.savingsType}`;

    const savingsReceipt: DigitalReceipt | null = student
      ? {
          receiptNo: savingsReceiptNo,
          unit: txUnit,
          studentId: student.id,
          studentName: student.name,
          classGroup: student.classGroup,
          parentName: student.parentName,
          paidAt,
          paymentMethod: resolvedMethod,
          items: [
            {
              billId: tx.id,
              category: tx.savingsType,
              title: verifiedNote,
              amount: tx.amount,
            },
          ],
          totalAmount: tx.amount,
          verificationStatus: 'Lunas Terverifikasi',
          verifiedBy: roleLabel,
          ...(tx.transferProofImage ? { transferProofUrl: tx.transferProofImage } : {}),
          ...(tx.transferProofFileName
            ? { transferProofFileName: tx.transferProofFileName }
            : {}),
          ...(tx.transferSenderName ? { transferSenderName: tx.transferSenderName } : {}),
        }
      : null;

    const newCb: CashbookEntry | null =
      isParentSubmitted && student
        ? {
            id: `cb-${Date.now()}`,
            unit: txUnit,
            date: todayDate,
            time: nowTime,
            category: tx.savingsType,
            type: 'Masuk',
            description: `${verifiedNote} - ${student.name} (${student.classGroup})`,
            amount: tx.amount,
            referenceNo: savingsReceiptNo,
            recordedBy: roleLabel,
            verified: true,
          }
        : null;

    const sectionsToCommit: ('students' | 'savingsTx' | 'cashbook' | 'receipts')[] =
      isParentSubmitted
        ? savingsReceipt
          ? ['students', 'savingsTx', 'cashbook', 'receipts']
          : ['students', 'savingsTx', 'cashbook']
        : savingsReceipt
          ? ['savingsTx', 'cashbook', 'receipts']
          : ['savingsTx', 'cashbook'];

    commitStateUpdate(sectionsToCommit, (prev) => ({
      ...prev,
      ...(isParentSubmitted && student
        ? {
            students: prev.students.map((s) =>
              s.id === student.id
                ? isMandatory
                  ? { ...s, mandatorySavingsBalance: newBalance }
                  : { ...s, dailySavingsBalance: newBalance }
                : s
            ),
          }
        : {}),
      savingsTx: prev.savingsTx.map((t) =>
        t.id === txId
          ? {
              ...t,
              validationStatus: 'Tervalidasi',
              balanceAfter: newBalance,
              balanceApplied: true,
              paymentMethod: resolvedMethod,
              note: verifiedNote,
              recordedBy: isParentSubmitted
                ? `${roleLabel} (${resolvedMethod === 'Transfer Bank Mandiri' ? 'Transfer Bank Mandiri' : 'Tunai di Bendahara'})`
                : t.recordedBy,
            }
          : t
      ),
      cashbook: newCb
        ? [newCb, ...prev.cashbook]
        : prev.cashbook.map((cb) =>
            !cb.verified &&
            (cb.category === 'Tabungan Harian' || cb.category === 'Tabungan Wajib') &&
            cb.amount === tx.amount &&
            student &&
            cb.description.includes(student.name)
              ? { ...cb, verified: true, referenceNo: cb.referenceNo || savingsReceiptNo }
              : cb
          ),
      ...(savingsReceipt ? { receipts: [savingsReceipt, ...prev.receipts] } : {}),
    }));

    pushToast(
      'Setoran Tabungan Tervalidasi & Kuitansi Terbit',
      savingsReceipt
        ? `Setoran ${student?.name ?? 'santri'} (${resolvedMethod}) disahkan oleh ${roleLabel} · Kuitansi ${savingsReceiptNo}.`
        : `Setoran tabungan ${student?.name ?? 'santri'} telah disahkan oleh ${roleLabel} ke Buku Kas Umum.`,
      'teal'
    );
    if (student) {
      emitCrossRoleNotification({
        title: `${tx.savingsType} Tervalidasi · ${student.nickname}`,
        body: `Setoran ${tx.savingsType} ${formatRupiah(tx.amount)} (${resolvedMethod}) Ananda ${student.name} telah divalidasi oleh ${roleLabel}. Saldo kini ${formatRupiah(newBalance)}${savingsReceipt ? ` · Kuitansi ${savingsReceiptNo}` : ''}.`,
        category: 'tabungan',
        unit: txUnit,
        targetRoles: getFinanceTargetRolesForUnit(txUnit, ['wali', 'guru']),
        targetStudentIds: [student.id],
        targetClassGroups: [student.classGroup],
      });
    }
  };

  const rejectPendingSavings = (txId: string, reason?: string) => {
    if (
      !requireYayasanRole(
        ['bendahara', 'bendahara_ra', 'bendahara_tpa', 'pembina'],
        'menolak pengajuan setoran tabungan'
      )
    ) {
      return;
    }
    const tx = state.savingsTx.find((t) => t.id === txId);
    if (!tx || tx.validationStatus !== 'Menunggu Validasi') return;
    const student = state.students.find((s) => s.id === tx.studentId);
    const txUnit: SchoolUnit = student ? resolveRecordUnit(student) : resolveRecordUnit(tx);
    if (!requireFinanceUnitAccess(txUnit, 'menolak pengajuan setoran tabungan')) {
      return;
    }
    const roleLabel = getActiveTreasurerLabel();
    const cleanReason =
      reason?.trim() || 'bukti transfer / dana setoran belum sesuai verifikasi Bendahara';
    const wasLegacyApplied =
      tx.balanceApplied !== false && !tx.recordedBy.startsWith('Wali Murid');
    const isMandatory = tx.savingsType === 'Tabungan Wajib';

    commitStateUpdate(
      wasLegacyApplied ? ['students', 'savingsTx'] : ['savingsTx'],
      (prev) => ({
        ...prev,
        ...(wasLegacyApplied && student
          ? {
              students: prev.students.map((s) =>
                s.id === student.id
                  ? isMandatory
                    ? {
                        ...s,
                        mandatorySavingsBalance: Math.max(
                          0,
                          s.mandatorySavingsBalance - tx.amount
                        ),
                      }
                    : {
                        ...s,
                        dailySavingsBalance: Math.max(0, s.dailySavingsBalance - tx.amount),
                      }
                  : s
              ),
            }
          : {}),
        savingsTx: prev.savingsTx.map((t) =>
          t.id === txId
            ? {
                ...t,
                validationStatus: 'Ditolak',
                balanceApplied: false,
                note: `Pengajuan setoran ${tx.savingsType} ditolak ${roleLabel} (${cleanReason})`,
                recordedBy: roleLabel,
              }
            : t
        ),
      })
    );

    pushToast(
      'Pengajuan Setoran Tabungan Ditolak',
      `Setoran ${tx.savingsType} ${student?.name ?? 'santri'} ditolak dan tidak masuk saldo.`,
      'amber'
    );
    if (student) {
      emitCrossRoleNotification({
        title: `Pengajuan ${tx.savingsType} Ditolak · ${student.nickname}`,
        body: `${roleLabel} menolak pengajuan setoran ${tx.savingsType} sebesar ${formatRupiah(tx.amount)} (${cleanReason}). Saldo tidak berubah.`,
        category: 'tabungan',
        unit: txUnit,
        targetRoles: ['wali'],
        targetStudentIds: [student.id],
        targetClassGroups: [student.classGroup],
      });
    }
  };

  const adjustStudentSavings = (
    studentId: string,
    savingsType: SavingsType,
    newBalance: number,
    reason: string
  ) => {
    if (
      !requireYayasanRole(
        ['bendahara', 'bendahara_ra', 'bendahara_tpa', 'pembina', 'admin'],
        'mengubah saldo tabungan santri'
      )
    ) {
      return;
    }
    const student = state.students.find((s) => s.id === studentId);
    if (!student || newBalance < 0) return;
    const studentUnit = resolveRecordUnit(student);
    if (!requireFinanceUnitAccess(studentUnit, 'mengubah saldo tabungan santri')) {
      return;
    }

    const oldBalance =
      savingsType === 'Tabungan Wajib'
        ? student.mandatorySavingsBalance
        : student.dailySavingsBalance;
    const diff = newBalance - oldBalance;
    if (diff === 0) {
      pushToast('Tidak Ada Perubahan', 'Nominal saldo baru sama dengan saldo saat ini.', 'sky');
      return;
    }

    const nowTime = getCurrentTimeWIB();
    const todayDate = getTodayISO();
    const roleLabel = getActiveTreasurerLabel();

    const newTx: SavingsTransaction = {
      id: `sav-adj-${Date.now()}`,
      unit: studentUnit,
      studentId,
      date: todayDate,
      time: nowTime,
      savingsType,
      direction: diff > 0 ? 'Masuk' : 'Keluar',
      amount: Math.abs(diff),
      balanceAfter: newBalance,
      note: `Koreksi Saldo (${roleLabel}): ${reason.trim() || 'Penyesuaian pembukuan'}`,
      recordedBy: roleLabel,
      validationStatus: 'Tervalidasi',
    };

    commitStateUpdate(['students', 'savingsTx'], (prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.id === studentId
          ? savingsType === 'Tabungan Wajib'
            ? { ...s, mandatorySavingsBalance: newBalance }
            : { ...s, dailySavingsBalance: newBalance }
          : s
      ),
      savingsTx: [newTx, ...prev.savingsTx],
    }));

    pushToast(
      'Saldo Tabungan Diperbarui',
      `${savingsType} ${student.name} diperbarui oleh ${roleLabel}.`,
      'teal'
    );
    emitCrossRoleNotification({
      title: `Pembaruan Saldo ${savingsType}`,
      body: `${roleLabel} memperbarui saldo ${savingsType} Ananda ${student.name} menjadi ${formatRupiah(newBalance)}.`,
      category: 'tabungan',
      unit: studentUnit,
      targetRoles: getFinanceTargetRolesForUnit(studentUnit, ['wali', 'guru']),
      targetStudentIds: [student.id],
      targetClassGroups: [student.classGroup],
    });
  };

  const wasSavingsTxBalanceApplied = (tx: SavingsTransaction): boolean =>
    isSavingsTxAppliedToBalance(tx);

  const addStudentSavingsDelta = (
    deltas: Map<string, { mandatory: number; daily: number }>,
    studentId: string,
    savingsType: SavingsType,
    delta: number
  ) => {
    if (!studentId || !delta) return;
    const cur = deltas.get(studentId) ?? { mandatory: 0, daily: 0 };
    if (savingsType === 'Tabungan Wajib') {
      cur.mandatory += delta;
    } else {
      cur.daily += delta;
    }
    deltas.set(studentId, cur);
  };

  const applyStudentSavingsDeltas = (
    studentsList: Student[],
    deltas: Map<string, { mandatory: number; daily: number }>
  ): Student[] => {
    if (deltas.size === 0) return studentsList;
    return studentsList.map((s) => {
      const d = deltas.get(s.id);
      if (!d) return s;
      return {
        ...s,
        mandatorySavingsBalance: Math.max(0, s.mandatorySavingsBalance + d.mandatory),
        dailySavingsBalance: Math.max(0, s.dailySavingsBalance + d.daily),
      };
    });
  };

  const revertBillToUnpaid = (b: BillItem): BillItem => ({
    ...b,
    status: 'Belum Lunas',
    paidAt: undefined,
    paymentMethod: undefined,
    receiptNo: undefined,
    submittedAt: undefined,
    transferProofImage: undefined,
    transferProofFileName: undefined,
    transferSenderName: undefined,
    paymentBatchId: undefined,
    rejectionReason: undefined,
  });

  const findStudentMentionedInText = (
    text: string,
    studentsList: Student[]
  ): Student | undefined => {
    const lower = (text || '').toLowerCase();
    if (!lower) return undefined;
    let best: Student | undefined;
    for (const s of studentsList) {
      const name = (s.name || '').trim().toLowerCase();
      if (!name) continue;
      if (lower.includes(name)) {
        if (!best || name.length > best.name.trim().length) {
          best = s;
        }
      }
    }
    return best;
  };

  const pruneReceiptItems = (
    receiptsList: DigitalReceipt[],
    shouldRemoveItem: (r: DigitalReceipt, item: DigitalReceipt['items'][number]) => boolean
  ): { nextReceipts: DigitalReceipt[]; affectedReceiptNos: Set<string> } => {
    const affectedReceiptNos = new Set<string>();
    const nextReceipts: DigitalReceipt[] = [];
    for (const r of receiptsList) {
      const remaining = r.items.filter((item) => !shouldRemoveItem(r, item));
      if (remaining.length === r.items.length) {
        nextReceipts.push(r);
        continue;
      }
      if (r.receiptNo?.trim()) {
        affectedReceiptNos.add(r.receiptNo.trim());
      }
      if (remaining.length > 0) {
        nextReceipts.push({
          ...r,
          items: remaining,
          totalAmount: remaining.reduce((sum, item) => sum + item.amount, 0),
        });
      }
    }
    return { nextReceipts, affectedReceiptNos };
  };

  const findMatchingCashbookIndexForSavings = (
    cashbookList: CashbookEntry[],
    params: {
      savingsType: SavingsType;
      direction: 'Masuk' | 'Keluar';
      amount: number;
      date?: string;
      time?: string;
      studentName?: string;
      receiptNos?: Set<string>;
    }
  ): number => {
    const stuLower = (params.studentName || '').trim().toLowerCase();
    const matchesStudent = (cb: CashbookEntry) =>
      !stuLower || cb.description.toLowerCase().includes(stuLower);

    if (params.receiptNos && params.receiptNos.size > 0) {
      const byRef = cashbookList.findIndex(
        (cb) =>
          Boolean(cb.referenceNo?.trim()) &&
          params.receiptNos!.has(cb.referenceNo.trim()) &&
          cb.category === params.savingsType &&
          cb.type === params.direction &&
          cb.amount === params.amount
      );
      if (byRef !== -1) return byRef;
    }

    if (params.date && params.time) {
      const exact = cashbookList.findIndex(
        (cb) =>
          cb.category === params.savingsType &&
          cb.type === params.direction &&
          cb.amount === params.amount &&
          cb.date === params.date &&
          cb.time === params.time &&
          matchesStudent(cb)
      );
      if (exact !== -1) return exact;
    }

    if (params.date) {
      const sameDay = cashbookList.findIndex(
        (cb) =>
          cb.category === params.savingsType &&
          cb.type === params.direction &&
          cb.amount === params.amount &&
          cb.date === params.date &&
          matchesStudent(cb)
      );
      if (sameDay !== -1) return sameDay;
    }

    if (stuLower) {
      return cashbookList.findIndex(
        (cb) =>
          cb.category === params.savingsType &&
          cb.type === params.direction &&
          cb.amount === params.amount &&
          matchesStudent(cb)
      );
    }

    return -1;
  };

  const findMatchingSavingsTxForCashbook = (
    savingsList: SavingsTransaction[],
    cb: CashbookEntry,
    studentsList: Student[],
    excludeIds?: Set<string>
  ): SavingsTransaction | undefined => {
    if (cb.category !== 'Tabungan Wajib' && cb.category !== 'Tabungan Harian') {
      return undefined;
    }
    const descLower = (cb.description || '').toLowerCase();
    const candidates = savingsList.filter((tx) => {
      if (excludeIds?.has(tx.id)) return false;
      if (tx.savingsType !== cb.category) return false;
      if (tx.direction !== cb.type) return false;
      if (tx.amount !== cb.amount) return false;
      const stu = studentsList.find((s) => s.id === tx.studentId);
      if (!stu) return false;
      return descLower.includes(stu.name.trim().toLowerCase());
    });
    if (candidates.length === 0) return undefined;

    return (
      candidates.find((tx) => tx.date === cb.date && tx.time === cb.time) ||
      candidates.find((tx) => tx.date === cb.date) ||
      candidates.find((tx) => wasSavingsTxBalanceApplied(tx)) ||
      candidates[0]
    );
  };

  const deleteSavingsTransaction = (txId: string) => {
    if (portalMode !== 'guru' && portalMode !== 'yayasan') {
      pushToast(
        'Akses Dibatasi',
        'Penghapusan transaksi tabungan hanya dapat dilakukan oleh Wali Kelas atau Bendahara/Yayasan.',
        'amber'
      );
      return;
    }
    const current = stateRef.current;
    const tx = current.savingsTx.find((t) => t.id === txId);
    if (!tx) return;
    const student = current.students.find((s) => s.id === tx.studentId);
    const txUnit: SchoolUnit = student ? resolveRecordUnit(student) : resolveRecordUnit(tx);

    if (portalMode === 'yayasan') {
      if (
        !requireYayasanRole(
          ['bendahara', 'bendahara_ra', 'bendahara_tpa', 'pembina', 'admin'],
          'menghapus transaksi tabungan'
        )
      ) {
        return;
      }
      if (!requireFinanceUnitAccess(txUnit, 'menghapus transaksi tabungan')) {
        return;
      }
    }

    const affectedBalance = wasSavingsTxBalanceApplied(tx);
    const txNoteLower = (tx.note || '').toLowerCase();
    const preMatchedBill =
      tx.direction === 'Masuk'
        ? current.bills.find(
            (b) =>
              b.status === 'Lunas' &&
              b.studentId === tx.studentId &&
              b.category === tx.savingsType &&
              b.amount === tx.amount &&
              txNoteLower.includes(b.title.trim().toLowerCase())
          )
        : undefined;

    commitStateUpdate(
      portalMode === 'guru'
        ? ['students', 'savingsTx']
        : ['students', 'savingsTx', 'cashbook', 'receipts', 'bills'],
      (prev) => {
        const deltas = new Map<string, { mandatory: number; daily: number }>();

        // Check if this savings transaction came from a paid Tabungan Wajib bill
        let matchedBill: BillItem | undefined;
        if (tx.direction === 'Masuk') {
          matchedBill = prev.bills.find(
            (b) =>
              b.status === 'Lunas' &&
              b.studentId === tx.studentId &&
              b.category === tx.savingsType &&
              b.amount === tx.amount &&
              txNoteLower.includes(b.title.trim().toLowerCase())
          );
        }

        const linkedBillIds = new Set<string>([txId]);
        if (matchedBill) {
          linkedBillIds.add(matchedBill.id);
        }

        const { nextReceipts, affectedReceiptNos } = pruneReceiptItems(
          prev.receipts,
          (_r, item) => linkedBillIds.has(item.billId)
        );
        if (matchedBill?.receiptNo?.trim()) {
          affectedReceiptNos.add(matchedBill.receiptNo.trim());
        }

        const cbIdx = findMatchingCashbookIndexForSavings(prev.cashbook, {
          savingsType: tx.savingsType,
          direction: tx.direction,
          amount: tx.amount,
          date: tx.date,
          time: tx.time,
          studentName: student?.name,
          receiptNos: affectedReceiptNos,
        });
        const nextCashbook =
          cbIdx !== -1
            ? prev.cashbook.filter((_, idx) => idx !== cbIdx)
            : prev.cashbook;

        const nextBills = matchedBill
          ? prev.bills.map((b) => (b.id === matchedBill!.id ? revertBillToUnpaid(b) : b))
          : prev.bills;

        if (affectedBalance && student) {
          const delta = tx.direction === 'Masuk' ? -tx.amount : tx.amount;
          addStudentSavingsDelta(deltas, student.id, tx.savingsType, delta);
        }

        return {
          ...prev,
          students: applyStudentSavingsDeltas(prev.students, deltas),
          savingsTx: prev.savingsTx.filter((t) => t.id !== txId),
          cashbook: nextCashbook,
          receipts: nextReceipts,
          bills: nextBills,
        };
      },
      preMatchedBill
        ? {
            explicitDeletedMediaKeys: [`proof:${preMatchedBill.id}`],
            flushMediaIdb: Boolean(preMatchedBill.transferProofImage),
          }
        : undefined
    );

    pushToast(
      'Transaksi Tabungan Dihapus',
      affectedBalance && student
        ? `${tx.savingsType} ${formatRupiah(tx.amount)} (${student.name}) dihapus. Saldo kas & tabungan di Bendahara, Guru, dan Wali Murid disesuaikan otomatis.`
        : `Catatan ${tx.savingsType} (${formatRupiah(tx.amount)}) telah dihapus.`,
      'amber'
    );

    if (student) {
      const actorLabel =
        portalMode === 'yayasan'
          ? getActiveTreasurerLabel()
          : currentSessionRef.current?.fullName || 'Wali Kelas';
      emitCrossRoleNotification({
        title: `Penyesuaian ${tx.savingsType} · ${student.nickname}`,
        body: `${actorLabel} menghapus catatan ${tx.savingsType} sebesar ${formatRupiah(tx.amount)} untuk Ananda ${student.name}. Saldo telah diperbarui otomatis.`,
        category: 'tabungan',
        unit: txUnit,
        targetRoles: getFinanceTargetRolesForUnit(txUnit, ['wali', 'guru']),
        targetStudentIds: [student.id],
        targetClassGroups: [student.classGroup],
      });
    }
  };

  const verifyPendingBill = (billIds: string | string[]): DigitalReceipt | null => {
    if (
      !requireYayasanRole(
        ['bendahara', 'bendahara_ra', 'bendahara_tpa', 'pembina'],
        'memverifikasi tagihan santri'
      )
    ) {
      return null;
    }
    const idList = Array.isArray(billIds) ? billIds : [billIds];
    const targetBills = state.bills.filter(
      (b) => idList.includes(b.id) && b.status !== 'Lunas'
    );
    if (targetBills.length === 0) return null;
    const student = state.students.find((s) => s.id === targetBills[0].studentId);
    if (!student) return null;
    const studentUnit = resolveRecordUnit(student);
    if (!requireFinanceUnitAccess(studentUnit, 'memverifikasi tagihan santri')) {
      return null;
    }

    const receiptNo = generateCollisionSafeReceiptNumber(studentUnit, stateRef.current.receipts);
    const nowTime = getCurrentTimeWIB();
    const todayDate = getTodayISO();
    const paidAt = `${formatDateDMY(todayDate)} ${nowTime}`;
    const method: PaymentMethod =
      targetBills[0].paymentMethod || 'Transfer Bank Mandiri';
    const totalAmount = targetBills.reduce((sum, b) => sum + b.amount, 0);
    const proofBill = targetBills.find((b) => Boolean(b.transferProofImage));
    const verifierLabel = getActiveTreasurerLabel();

    const receipt: DigitalReceipt = {
      receiptNo,
      unit: studentUnit,
      studentId: student.id,
      studentName: student.name,
      classGroup: student.classGroup,
      parentName: student.parentName,
      paidAt,
      paymentMethod: method,
      items: targetBills.map((b) => ({
        billId: b.id,
        category: b.category,
        title: b.title,
        amount: b.amount,
      })),
      totalAmount,
      verificationStatus: 'Lunas Terverifikasi',
      verifiedBy: verifierLabel,
      ...(proofBill?.transferProofImage
        ? { transferProofUrl: proofBill.transferProofImage }
        : {}),
      ...(proofBill?.transferProofFileName
        ? { transferProofFileName: proofBill.transferProofFileName }
        : {}),
      ...(proofBill?.transferSenderName
        ? { transferSenderName: proofBill.transferSenderName }
        : {}),
    };

    const mandCredit = targetBills
      .filter((b) => b.category === 'Tabungan Wajib')
      .reduce((sum, b) => sum + b.amount, 0);

    const newSavingsTx: SavingsTransaction[] = [];
    let runningMandBalance = student.mandatorySavingsBalance;
    for (const b of targetBills.filter((x) => x.category === 'Tabungan Wajib')) {
      runningMandBalance += b.amount;
      newSavingsTx.push({
        id: `sav-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        unit: studentUnit,
        studentId: student.id,
        date: todayDate,
        time: nowTime,
        savingsType: 'Tabungan Wajib',
        direction: 'Masuk',
        amount: b.amount,
        balanceAfter: runningMandBalance,
        note: `${b.title} (${method})`,
        recordedBy: `Verifikasi Bendahara (${method})`,
        validationStatus: 'Tervalidasi',
      });
    }

    const newCashEntries: CashbookEntry[] = targetBills.map((b, idx) => ({
      id: `cb-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      unit: b.unit || studentUnit,
      date: todayDate,
      time: nowTime,
      category: b.category as CashbookCategory,
      type: 'Masuk',
      description: `${b.title} - ${student.name} (${student.classGroup})`,
      amount: b.amount,
      referenceNo: receiptNo,
      recordedBy:
        method === 'Bayar Cash / Tunai di Kantor'
          ? 'Tunai Kantor (Bendahara)'
          : 'Transfer Bank Mandiri (Verifikasi Bendahara)',
      verified: true,
    }));

    commitStateUpdate(['bills', 'students', 'receipts', 'savingsTx', 'cashbook'], (prev) => ({
      ...prev,
      bills: prev.bills.map((b) =>
        idList.includes(b.id)
          ? {
              ...b,
              status: 'Lunas',
              receiptNo,
              paidAt,
              paymentMethod: method,
              rejectionReason: undefined,
            }
          : b
      ),
      students: prev.students.map((s) =>
        s.id === student.id
          ? { ...s, mandatorySavingsBalance: s.mandatorySavingsBalance + mandCredit }
          : s
      ),
      receipts: [receipt, ...prev.receipts],
      savingsTx: [...newSavingsTx, ...prev.savingsTx],
      cashbook: [...newCashEntries, ...prev.cashbook],
    }));

    if (proofBill?.transferProofImage && isDataImageUrl(proofBill.transferProofImage)) {
      uploadTransferProofToSupabaseStorageAsync({
        billIds: idList,
        receiptNo,
        entityId: `${student.id}_${receiptNo}`,
        rawDataUrl: proofBill.transferProofImage,
      });
    }

    pushToast(
      'Pembayaran Diverifikasi Lunas',
      `Kuitansi ${receiptNo} terbit untuk ${student.name} & tersimpan permanen ke Supabase.`,
      'teal'
    );
    const hasMandatorySavings = targetBills.some((b) => b.category === 'Tabungan Wajib');
    emitCrossRoleNotification({
      title: 'Pembayaran Diverifikasi LUNAS',
      body: `Alhamdulillah, pembayaran SPP & Tagihan Ananda ${student.name} (${formatRupiah(totalAmount)}) telah diverifikasi LUNAS. Kuitansi: ${receiptNo}.`,
      category: 'keuangan',
      targetRoles: ['wali'],
      targetStudentIds: [student.id],
    });
    emitCrossRoleNotification({
      title: `Aktivitas Keuangan: Verifikasi Lunas ${receiptNo}`,
      body: `${getActiveTreasurerLabel()} memverifikasi lunas tagihan ${student.name} (${formatRupiah(totalAmount)}) dan masuk Buku Kas Umum.`,
      category: hasMandatorySavings ? 'tabungan' : 'keuangan',
      unit: studentUnit,
      targetRoles: getFinanceTargetRolesForUnit(
        studentUnit,
        hasMandatorySavings ? ['guru'] : []
      ),
      targetClassGroups: hasMandatorySavings ? [student.classGroup] : undefined,
    });
    return receipt;
  };

  const rejectPendingTransfer = (billIds: string | string[], reason: string) => {
    if (
      !requireYayasanRole(
        ['bendahara', 'bendahara_ra', 'bendahara_tpa', 'pembina'],
        'menolak bukti transfer santri'
      )
    ) {
      return;
    }
    const idList = Array.isArray(billIds) ? billIds : [billIds];
    const targetBills = state.bills.filter((b) => idList.includes(b.id));
    if (targetBills.length === 0) return;
    const student = state.students.find((s) => s.id === targetBills[0].studentId);
    const targetUnit: SchoolUnit = student
      ? resolveRecordUnit(student)
      : resolveRecordUnit(targetBills[0]);
    if (!requireFinanceUnitAccess(targetUnit, 'menolak bukti transfer santri')) {
      return;
    }
    const cleanReason =
      reason.trim() ||
      'Bukti transfer belum dapat diverifikasi (foto buram atau nominal belum sesuai). Silakan unggah ulang.';

    commitStateUpdate(
      ['bills'],
      (prev) => ({
        ...prev,
        bills: prev.bills.map((b) =>
          idList.includes(b.id)
            ? {
                ...b,
                status: 'Belum Lunas',
                paymentMethod: undefined,
                submittedAt: undefined,
                transferProofImage: undefined,
                transferProofFileName: undefined,
                transferSenderName: undefined,
                paymentBatchId: undefined,
                rejectionReason: cleanReason,
              }
            : b
        ),
      }),
      {
        explicitDeletedMediaKeys: targetBills.map((b) => `proof:${b.id}`),
        flushMediaIdb: true,
      }
    );

    pushToast(
      'Bukti Transfer Ditolak',
      `${student?.name ?? 'Wali murid'} diminta unggah ulang: ${cleanReason}`,
      'amber'
    );
    if (student) {
      emitCrossRoleNotification({
        title: `Bukti Transfer Perlu Diunggah Ulang · ${student.nickname}`,
        body: `Catatan Bendahara untuk Ananda ${student.name}: ${cleanReason}`,
        category: 'keuangan',
        targetRoles: ['wali'],
        targetStudentIds: [student.id],
      });
    }
    emitCrossRoleNotification({
      title: 'Aktivitas Bendahara: Penolakan Bukti Transfer',
      body: `${getActiveTreasurerLabel()} menolak bukti transfer Ananda ${student?.name || 'Santri'}: ${cleanReason}`,
      category: 'keuangan',
      unit: targetUnit,
      targetRoles: getFinanceTargetRolesForUnit(targetUnit),
    });
  };

  const createNewBill = (payload: {
    targetGroup: ClassGroup | 'Semua' | 'Semua RA' | 'Semua TPA' | string;
    unit?: SchoolUnit;
    category: BillCategory;
    title: string;
    description: string;
    month: string;
    amount: number;
    dueDate: string;
  }): number => {
    if (
      !requireYayasanRole(
        ['bendahara', 'bendahara_ra', 'bendahara_tpa', 'pembina', 'admin'],
        'membuat tagihan baru'
      )
    ) {
      return 0;
    }
    const forcedUnit: SchoolUnit | undefined =
      yayasanRole === 'bendahara_ra'
        ? 'RA'
        : yayasanRole === 'bendahara_tpa'
          ? 'TPA'
          : payload.unit;
    const currentStudents = stateRef.current.students;
    const isGroupTarget =
      payload.targetGroup === 'Semua' ||
      payload.targetGroup === 'Semua RA' ||
      payload.targetGroup === 'Semua TPA' ||
      (ALL_CLASS_GROUPS as string[]).includes(payload.targetGroup);
    const targets = currentStudents.filter((s) => {
      const sUnit = resolveRecordUnit(s);
      if (forcedUnit && sUnit !== forcedUnit) return false;
      if (isGroupTarget) {
        if (s.archived || s.status === 'Nonaktif') return false;
        if (payload.targetGroup === 'Semua') {
          return true;
        }
        if (payload.targetGroup === 'Semua RA') return sUnit === 'RA';
        if (payload.targetGroup === 'Semua TPA') return sUnit === 'TPA';
        return s.classGroup === payload.targetGroup;
      }
      return s.id === payload.targetGroup;
    });

    if (targets.length === 0) {
      pushToast(
        'Tidak Ada Siswa/Santri Target',
        `Tidak ditemukan siswa/santri aktif pada target "${payload.targetGroup}"${forcedUnit ? ` (Unit ${forcedUnit})` : ''}.`,
        'amber'
      );
      return 0;
    }

    const createdBills: BillItem[] = targets.map((s, idx) => ({
      id: `bill-new-${Date.now()}-${idx}-${s.id}`,
      unit: forcedUnit || resolveRecordUnit(s),
      studentId: s.id,
      month: payload.month,
      category: payload.category,
      title: payload.title,
      description: payload.description,
      amount: payload.amount,
      dueDate: payload.dueDate,
      status: 'Belum Lunas',
    }));

    commitStateUpdate(['bills'], (prev) => ({
      ...prev,
      bills: [...createdBills, ...prev.bills],
    }));

    const roleLabel = getActiveTreasurerLabel();
    const billUnit: SchoolUnit = forcedUnit || resolveRecordUnit(targets[0]);

    pushToast(
      'Tagihan Baru Diterbitkan',
      `${createdBills.length} tagihan ${payload.category} telah dikirim ke Portal Wali Murid.`,
      'sky'
    );
    emitCrossRoleNotification({
      title: `Tagihan Baru: ${payload.title}`,
      body: `${roleLabel} menerbitkan tagihan ${payload.category} sebesar ${formatRupiah(payload.amount)} (Jatuh tempo ${payload.dueDate}).`,
      category: 'keuangan',
      unit: billUnit,
      targetRoles: ['wali'],
      targetStudentIds: targets.map((t) => t.id),
    });
    emitCrossRoleNotification({
      title: `Aktivitas Keuangan: Tagihan ${payload.category} Diterbitkan`,
      body: `${roleLabel} menerbitkan ${createdBills.length} tagihan "${payload.title}" (${formatRupiah(payload.amount)}) untuk ${payload.targetGroup}.`,
      category: 'keuangan',
      unit: billUnit,
      targetRoles: getFinanceTargetRolesForUnit(billUnit),
    });
    return createdBills.length;
  };

  const updateBill = (
    billId: string,
    updates: Partial<
      Pick<BillItem, 'title' | 'description' | 'category' | 'month' | 'amount' | 'dueDate' | 'status'>
    >
  ) => {
    if (
      !requireYayasanRole(
        ['bendahara', 'bendahara_ra', 'bendahara_tpa', 'pembina', 'admin'],
        'mengubah data tagihan santri'
      )
    ) {
      return;
    }
    const targetBill = state.bills.find((b) => b.id === billId);
    const targetStu = targetBill
      ? state.students.find((s) => s.id === targetBill.studentId)
      : undefined;
    const billUnit: SchoolUnit = targetStu
      ? resolveRecordUnit(targetStu)
      : resolveRecordUnit(targetBill);
    if (!requireFinanceUnitAccess(billUnit, 'mengubah data tagihan santri')) {
      return;
    }
    commitStateUpdate(['bills'], (prev) => ({
      ...prev,
      bills: prev.bills.map((b) => (b.id === billId ? { ...b, ...updates } : b)),
    }));
    pushToast('Tagihan Diperbarui', 'Perubahan rincian tagihan telah disimpan.', 'teal');
    if (targetBill) {
      emitCrossRoleNotification({
        title: `Perubahan Tagihan: ${updates.title || targetBill.title}`,
        body: `Rincian tagihan ${updates.category || targetBill.category} diperbarui (${formatRupiah(updates.amount ?? targetBill.amount)}).`,
        category: 'keuangan',
        unit: billUnit,
        targetRoles: ['wali'],
        targetStudentIds: [targetBill.studentId],
      });
      emitCrossRoleNotification({
        title: 'Aktivitas Keuangan: Perubahan Tagihan',
        body: `Tagihan "${updates.title || targetBill.title}" diperbarui (${formatRupiah(updates.amount ?? targetBill.amount)}).`,
        category: 'keuangan',
        unit: billUnit,
        targetRoles: getFinanceTargetRolesForUnit(billUnit),
      });
    }
  };

  const deleteBill = (billId: string) => {
    if (
      !requireYayasanRole(
        ['bendahara', 'bendahara_ra', 'bendahara_tpa', 'pembina', 'admin'],
        'menghapus tagihan santri'
      )
    ) {
      return;
    }
    const current = stateRef.current;
    const targetBill = current.bills.find((b) => b.id === billId);
    const targetStu = targetBill
      ? current.students.find((s) => s.id === targetBill.studentId)
      : undefined;
    const billUnit: SchoolUnit = targetStu
      ? resolveRecordUnit(targetStu)
      : resolveRecordUnit(targetBill);
    if (!requireFinanceUnitAccess(billUnit, 'menghapus tagihan santri')) {
      return;
    }

    const wasPaid = targetBill?.status === 'Lunas';
    const isSavingsBill =
      targetBill?.category === 'Tabungan Wajib' ||
      (targetBill?.category as string | undefined) === 'Tabungan Harian';

    if (wasPaid && targetBill) {
      commitStateUpdate(
        ['bills', 'cashbook', 'receipts', 'savingsTx', 'students'],
        (prev) => {
          const deltas = new Map<string, { mandatory: number; daily: number }>();
          const billReceiptNo = targetBill.receiptNo?.trim() || '';
          const stuNameLower = (targetStu?.name || '').trim().toLowerCase();
          const titleLower = targetBill.title.trim().toLowerCase();

          const { nextReceipts } = pruneReceiptItems(
            prev.receipts,
            (_r, item) => item.billId === billId
          );

          // Remove linked cashbook entry for this paid bill
          let cbIdx = -1;
          if (billReceiptNo) {
            cbIdx = prev.cashbook.findIndex(
              (cb) =>
                cb.referenceNo?.trim() === billReceiptNo &&
                cb.category === targetBill.category &&
                cb.amount === targetBill.amount &&
                (cb.description.toLowerCase().includes(titleLower) ||
                  (stuNameLower && cb.description.toLowerCase().includes(stuNameLower)))
            );
          }
          if (cbIdx === -1) {
            cbIdx = prev.cashbook.findIndex(
              (cb) =>
                cb.type === 'Masuk' &&
                cb.category === targetBill.category &&
                cb.amount === targetBill.amount &&
                cb.description.toLowerCase().includes(titleLower) &&
                (!stuNameLower || cb.description.toLowerCase().includes(stuNameLower))
            );
          }
          const nextCashbook =
            cbIdx !== -1
              ? prev.cashbook.filter((_, idx) => idx !== cbIdx)
              : prev.cashbook;

          let nextSavingsTx = prev.savingsTx;
          if (isSavingsBill) {
            const savType = targetBill.category as SavingsType;
            const matchedTx =
              prev.savingsTx.find(
                (tx) =>
                  tx.studentId === targetBill.studentId &&
                  tx.savingsType === savType &&
                  tx.direction === 'Masuk' &&
                  tx.amount === targetBill.amount &&
                  tx.note.toLowerCase().includes(titleLower)
              ) ||
              prev.savingsTx.find(
                (tx) =>
                  tx.studentId === targetBill.studentId &&
                  tx.savingsType === savType &&
                  tx.direction === 'Masuk' &&
                  tx.amount === targetBill.amount
              );

            if (matchedTx) {
              nextSavingsTx = prev.savingsTx.filter((tx) => tx.id !== matchedTx.id);
              if (wasSavingsTxBalanceApplied(matchedTx)) {
                addStudentSavingsDelta(deltas, targetBill.studentId, savType, -matchedTx.amount);
              }
            } else {
              addStudentSavingsDelta(deltas, targetBill.studentId, savType, -targetBill.amount);
            }
          }

          return {
            ...prev,
            bills: prev.bills.filter((b) => b.id !== billId),
            cashbook: nextCashbook,
            receipts: nextReceipts,
            savingsTx: nextSavingsTx,
            students: applyStudentSavingsDeltas(prev.students, deltas),
          };
        },
        {
          explicitDeletedMediaKeys: [`proof:${billId}`],
          flushMediaIdb: Boolean(targetBill.transferProofImage),
        }
      );
      pushToast(
        'Tagihan Lunas Dihapus & Saldo Disesuaikan',
        `Tagihan "${targetBill.title}" dihapus beserta catatan kas${isSavingsBill ? ' dan saldo tabungan santri' : ''}.`,
        'amber'
      );
    } else {
      commitStateUpdate(
        ['bills'],
        (prev) => ({
          ...prev,
          bills: prev.bills.filter((b) => b.id !== billId),
        }),
        {
          explicitDeletedMediaKeys: [`proof:${billId}`],
          flushMediaIdb: Boolean(targetBill?.transferProofImage),
        }
      );
      pushToast('Tagihan Dihapus', 'Item tagihan telah dihapus dari daftar santri.', 'amber');
    }

    if (targetBill) {
      emitCrossRoleNotification({
        title: `Tagihan Dibatalkan: ${targetBill.title}`,
        body: `Tagihan ${targetBill.category} (${formatRupiah(targetBill.amount)}) telah dihapus oleh ${getActiveTreasurerLabel()}${wasPaid ? ' dan saldo terkait telah disesuaikan otomatis' : ''}.`,
        category: isSavingsBill ? 'tabungan' : 'keuangan',
        unit: billUnit,
        targetRoles: getFinanceTargetRolesForUnit(
          billUnit,
          wasPaid && isSavingsBill ? ['wali', 'guru'] : ['wali']
        ),
        targetStudentIds: [targetBill.studentId],
        ...(targetStu ? { targetClassGroups: [targetStu.classGroup] } : {}),
      });
    }
  };

  const updateReceiptNote = (
    receipt: DigitalReceipt,
    note: string
  ): DigitalReceipt | null => {
    if (
      !requireYayasanRole(
        ['bendahara', 'bendahara_ra', 'bendahara_tpa', 'pembina', 'admin'],
        'menambahkan catatan pada kuitansi digital'
      )
    ) {
      return null;
    }
    const current = stateRef.current;
    const receiptUnit = resolveReceiptUnit(receipt, current.students);
    if (!requireFinanceUnitAccess(receiptUnit, 'menambahkan catatan pada kuitansi digital')) {
      return null;
    }
    const targetNo = receipt.receiptNo.trim();
    if (!targetNo) return null;

    const cleanNote = note.trim().slice(0, 500) || undefined;
    const existing = current.receipts.find((r) => r.receiptNo.trim() === targetNo);
    const previousNote = (existing?.note ?? receipt.note ?? '').trim();

    const updatedReceipt: DigitalReceipt = {
      ...(existing ?? receipt),
      unit: receiptUnit,
      ...(cleanNote ? { note: cleanNote } : { note: undefined }),
    };

    commitStateUpdate(['receipts'], (prev) => {
      const existsInPrev = prev.receipts.some((r) => r.receiptNo.trim() === targetNo);
      if (existsInPrev) {
        return {
          ...prev,
          receipts: prev.receipts.map((r) =>
            r.receiptNo.trim() === targetNo
              ? {
                  ...r,
                  unit: r.unit || receiptUnit,
                  note: cleanNote,
                }
              : r
          ),
        };
      }
      return {
        ...prev,
        receipts: [updatedReceipt, ...prev.receipts],
      };
    });

    pushToast(
      cleanNote ? 'Catatan Kuitansi Disimpan' : 'Catatan Kuitansi Dihapus',
      cleanNote
        ? `Catatan pada kuitansi ${targetNo} (${receipt.studentName}) kini dapat dilihat oleh Wali Murid dan tercetak di PDF.`
        : `Catatan tambahan pada kuitansi ${targetNo} (${receipt.studentName}) telah dihapus.`,
      cleanNote ? 'teal' : 'amber'
    );

    if (cleanNote && cleanNote !== previousNote) {
      const targetStudent = current.students.find((s) => s.id === receipt.studentId);
      emitCrossRoleNotification({
        title: `Catatan Kuitansi · ${targetStudent?.nickname || receipt.studentName}`,
        body: `${getActiveTreasurerLabel()} menambahkan catatan pada kuitansi ${targetNo}: "${cleanNote.length > 110 ? `${cleanNote.slice(0, 107)}...` : cleanNote}"`,
        category: 'keuangan',
        unit: receiptUnit,
        targetRoles: getFinanceTargetRolesForUnit(receiptUnit, ['wali']),
        ...(receipt.studentId ? { targetStudentIds: [receipt.studentId] } : {}),
        ...(targetStudent ? { targetClassGroups: [targetStudent.classGroup] } : {}),
      });
    }

    return updatedReceipt;
  };

  const updateReceiptPaymentMethod = (
    receipt: DigitalReceipt,
    method: PaymentMethod,
    transferProof?: {
      proofImage?: string;
      fileName?: string;
      senderName?: string;
    }
  ): DigitalReceipt | null => {
    if (
      !requireYayasanRole(
        ['bendahara', 'bendahara_ra', 'bendahara_tpa', 'pembina', 'admin'],
        'mengubah metode pembayaran pada kuitansi digital'
      )
    ) {
      return null;
    }
    const current = stateRef.current;
    const receiptUnit = resolveReceiptUnit(receipt, current.students);
    if (
      !requireFinanceUnitAccess(
        receiptUnit,
        'mengubah metode pembayaran pada kuitansi digital'
      )
    ) {
      return null;
    }

    const targetNo = receipt.receiptNo.trim();
    if (!targetNo) return null;

    const existing = current.receipts.find((r) => r.receiptNo.trim() === targetNo);
    const baseReceipt = existing ?? receipt;
    const itemBillIds = new Set(baseReceipt.items.map((item) => item.billId));
    const linkedBills = current.bills.filter(
      (b) => b.receiptNo?.trim() === targetNo || itemBillIds.has(b.id)
    );
    const linkedBillIds = linkedBills.map((b) => b.id);
    const matchedProofBill = linkedBills.find((b) => Boolean(b.transferProofImage));

    const isTransfer = method === 'Transfer Bank Mandiri';
    const effectiveProofImage = isTransfer
      ? transferProof?.proofImage ||
        baseReceipt.transferProofUrl ||
        matchedProofBill?.transferProofImage
      : undefined;

    if (isTransfer && !effectiveProofImage) {
      pushToast(
        'Bukti Transfer Wajib Dilampirkan',
        'Unggah foto bukti transfer terlebih dahulu untuk mengubah metode pembayaran ke Transfer Bank Mandiri.',
        'amber'
      );
      return null;
    }

    const targetStudent = current.students.find((s) => s.id === baseReceipt.studentId);
    const effectiveSenderName = isTransfer
      ? transferProof?.senderName?.trim() ||
        baseReceipt.transferSenderName ||
        matchedProofBill?.transferSenderName ||
        baseReceipt.parentName ||
        targetStudent?.parentName ||
        'Wali Murid'
      : undefined;
    const effectiveProofFileName = isTransfer
      ? transferProof?.fileName ||
        baseReceipt.transferProofFileName ||
        matchedProofBill?.transferProofFileName ||
        'bukti_transfer.jpg'
      : undefined;
    const todayDate = getTodayISO();
    const generatedBatchId = isTransfer
      ? matchedProofBill?.paymentBatchId ||
        `TRF-${todayDate.replace(/-/g, '')}-${Math.floor(100 + Math.random() * 899)}`
      : undefined;

    const previousMethod = baseReceipt.paymentMethod;
    const clearedProofBillIds = !isTransfer
      ? linkedBills.filter((b) => Boolean(b.transferProofImage)).map((b) => b.id)
      : [];

    const updatedReceipt: DigitalReceipt = {
      ...baseReceipt,
      unit: baseReceipt.unit || receiptUnit,
      paymentMethod: method,
      transferProofUrl: effectiveProofImage,
      transferProofFileName: effectiveProofFileName,
      transferSenderName: effectiveSenderName,
    };

    const nextCashbookRecordedBy = isTransfer
      ? 'Transfer Bank Mandiri'
      : 'Tunai Kantor (Bendahara)';

    commitStateUpdate(
      ['receipts', 'bills', 'cashbook', 'savingsTx'],
      (prev) => {
        const existsInPrev = prev.receipts.some((r) => r.receiptNo.trim() === targetNo);
        const nextReceipts = existsInPrev
          ? prev.receipts.map((r) =>
              r.receiptNo.trim() === targetNo
                ? {
                    ...r,
                    unit: r.unit || receiptUnit,
                    paymentMethod: method,
                    transferProofUrl: effectiveProofImage,
                    transferProofFileName: effectiveProofFileName,
                    transferSenderName: effectiveSenderName,
                  }
                : r
            )
          : [updatedReceipt, ...prev.receipts];

        const nextBills = prev.bills.map((b) => {
          const isLinked = b.receiptNo?.trim() === targetNo || itemBillIds.has(b.id);
          if (!isLinked) return b;
          if (isTransfer) {
            return {
              ...b,
              paymentMethod: method,
              transferProofImage: effectiveProofImage,
              transferProofFileName: effectiveProofFileName,
              transferSenderName: effectiveSenderName,
              submittedAt: b.submittedAt || baseReceipt.paidAt,
              paymentBatchId: b.paymentBatchId || generatedBatchId,
            };
          }
          return {
            ...b,
            paymentMethod: method,
            transferProofImage: undefined,
            transferProofFileName: undefined,
            transferSenderName: undefined,
            paymentBatchId: undefined,
          };
        });

        const nextCashbook = prev.cashbook.map((cb) =>
          cb.referenceNo?.trim() === targetNo
            ? {
                ...cb,
                recordedBy: nextCashbookRecordedBy,
              }
            : cb
        );

        const directSavTxIds = new Set<string>();
        const savingsItems = baseReceipt.items.filter(
          (item) =>
            item.category === 'Tabungan Wajib' || item.category === 'Tabungan Harian'
        );
        for (const item of baseReceipt.items) {
          if (item.billId.startsWith('sav-ref:')) {
            directSavTxIds.add(item.billId.slice('sav-ref:'.length));
          }
        }

        const nextSavingsTx =
          directSavTxIds.size > 0 || savingsItems.length > 0
            ? prev.savingsTx.map((tx) => {
                const matchedDirect = directSavTxIds.has(tx.id);
                const matchedByItem =
                  !matchedDirect &&
                  tx.studentId === baseReceipt.studentId &&
                  tx.direction === 'Masuk' &&
                  savingsItems.some(
                    (it) =>
                      it.category === tx.savingsType &&
                      it.amount === tx.amount &&
                      it.title &&
                      tx.note.toLowerCase().includes(it.title.trim().toLowerCase())
                  );
                if (!matchedDirect && !matchedByItem) return tx;
                const updatedNote = tx.note
                  .replace(/Bayar Cash \/ Tunai di Kantor/gi, method)
                  .replace(/Transfer Bank Mandiri/gi, method);
                const updatedRecordedBy = tx.recordedBy.startsWith('Pembayaran ')
                  ? `Pembayaran ${method}`
                  : tx.recordedBy;
                return {
                  ...tx,
                  paymentMethod: method,
                  note: updatedNote,
                  recordedBy: updatedRecordedBy,
                  transferProofImage: effectiveProofImage,
                  transferProofFileName: effectiveProofFileName,
                  transferSenderName: effectiveSenderName,
                };
              })
            : prev.savingsTx;

        return {
          ...prev,
          receipts: nextReceipts,
          bills: nextBills,
          cashbook: nextCashbook,
          savingsTx: nextSavingsTx,
        };
      },
      isTransfer && effectiveProofImage
        ? { flushMediaIdb: true }
        : clearedProofBillIds.length > 0
          ? {
              explicitDeletedMediaKeys: clearedProofBillIds.map((id) => `proof:${id}`),
              flushMediaIdb: true,
            }
          : undefined
    );

    if (isTransfer && effectiveProofImage && isDataImageUrl(effectiveProofImage)) {
      uploadTransferProofToSupabaseStorageAsync({
        billIds: linkedBillIds,
        receiptNo: targetNo,
        entityId: `${baseReceipt.studentId}_${targetNo}`,
        rawDataUrl: effectiveProofImage,
      });
    }

    pushToast(
      'Metode Pembayaran Diperbarui',
      `Kuitansi ${targetNo} (${baseReceipt.studentName}) diperbarui menjadi ${method}. Data tagihan, buku kas, dan kuitansi wali murid telah disinkronkan.`,
      'teal'
    );

    if (previousMethod !== method) {
      emitCrossRoleNotification({
        title: `Perubahan Metode Pembayaran · ${targetStudent?.nickname || baseReceipt.studentName}`,
        body: `${getActiveTreasurerLabel()} memperbarui metode pembayaran kuitansi ${targetNo} dari ${previousMethod} menjadi ${method}.`,
        category: 'keuangan',
        unit: receiptUnit,
        targetRoles: getFinanceTargetRolesForUnit(receiptUnit, ['wali']),
        ...(baseReceipt.studentId ? { targetStudentIds: [baseReceipt.studentId] } : {}),
        ...(targetStudent ? { targetClassGroups: [targetStudent.classGroup] } : {}),
      });
    }

    return updatedReceipt;
  };

  const deleteReceipt = (receipt: DigitalReceipt) => {
    if (
      !requireYayasanRole(
        ['bendahara', 'bendahara_ra', 'bendahara_tpa', 'pembina', 'admin'],
        'menghapus kuitansi digital'
      )
    ) {
      return;
    }
    const current = stateRef.current;
    const receiptUnit = resolveReceiptUnit(receipt, current.students);
    if (!requireFinanceUnitAccess(receiptUnit, 'menghapus kuitansi digital')) {
      return;
    }
    const targetNo = receipt.receiptNo.trim();
    const itemBillIds = new Set(receipt.items.map((item) => item.billId));
    const targetStudent = current.students.find((s) => s.id === receipt.studentId);
    const hasSavingsItem = receipt.items.some(
      (item) =>
        item.category === 'Tabungan Wajib' || item.category === 'Tabungan Harian'
    );

    const revertedBillIds: string[] = [];
    for (const b of current.bills) {
      const matchesNo = Boolean(targetNo) && b.receiptNo?.trim() === targetNo;
      const matchesItem = itemBillIds.has(b.id) && b.status === 'Lunas';
      if (matchesNo || matchesItem) {
        revertedBillIds.push(b.id);
      }
    }

    commitStateUpdate(
      ['receipts', 'bills', 'cashbook', 'savingsTx', 'students'],
      (prev) => {
        const deltas = new Map<string, { mandatory: number; daily: number }>();
        const removedSavingsIds = new Set<string>();
        const stuNameLower = (receipt.studentName || targetStudent?.name || '')
          .trim()
          .toLowerCase();

        // 1. Remove cashbook entries linked to this receipt
        let removedByRefCount = 0;
        let nextCashbook = prev.cashbook.filter((cb) => {
          if (Boolean(targetNo) && cb.referenceNo?.trim() === targetNo) {
            removedByRefCount += 1;
            return false;
          }
          return true;
        });

        // Fallback for legacy receipts whose cashbook rows lacked referenceNo
        if (removedByRefCount === 0) {
          const removedCbIdxSet = new Set<number>();
          for (const item of receipt.items) {
            const titleLower = (item.title || '').trim().toLowerCase();
            let idx = nextCashbook.findIndex(
              (cb, i) =>
                !removedCbIdxSet.has(i) &&
                cb.type === 'Masuk' &&
                cb.category === item.category &&
                cb.amount === item.amount &&
                titleLower &&
                cb.description.toLowerCase().includes(titleLower) &&
                (!stuNameLower || cb.description.toLowerCase().includes(stuNameLower))
            );
            if (idx === -1) {
              idx = nextCashbook.findIndex(
                (cb, i) =>
                  !removedCbIdxSet.has(i) &&
                  cb.type === 'Masuk' &&
                  cb.category === item.category &&
                  cb.amount === item.amount &&
                  (!stuNameLower || cb.description.toLowerCase().includes(stuNameLower))
              );
            }
            if (idx !== -1) removedCbIdxSet.add(idx);
          }
          if (removedCbIdxSet.size > 0) {
            nextCashbook = nextCashbook.filter((_, idx) => !removedCbIdxSet.has(idx));
          }
        }

        // 2. Revert linked Lunas bills back to Belum Lunas
        const nextBills = prev.bills.map((b) => {
          const matchesNo = Boolean(targetNo) && b.receiptNo?.trim() === targetNo;
          const matchesItem = itemBillIds.has(b.id) && b.status === 'Lunas';
          if (!matchesNo && !matchesItem) return b;
          return revertBillToUnpaid(b);
        });

        // 3. Reverse savings transactions & student balances linked to this receipt
        for (const item of receipt.items) {
          const directTx = prev.savingsTx.find(
            (tx) => !removedSavingsIds.has(tx.id) && tx.id === item.billId
          );
          if (directTx) {
            removedSavingsIds.add(directTx.id);
            if (wasSavingsTxBalanceApplied(directTx)) {
              const delta = directTx.direction === 'Masuk' ? -directTx.amount : directTx.amount;
              addStudentSavingsDelta(deltas, directTx.studentId, directTx.savingsType, delta);
            }
            continue;
          }

          if (
            item.category === 'Tabungan Wajib' ||
            item.category === 'Tabungan Harian'
          ) {
            const savType = item.category as SavingsType;
            const titleLower = (item.title || '').trim().toLowerCase();
            const matchedTx =
              prev.savingsTx.find(
                (tx) =>
                  !removedSavingsIds.has(tx.id) &&
                  tx.studentId === receipt.studentId &&
                  tx.savingsType === savType &&
                  tx.direction === 'Masuk' &&
                  tx.amount === item.amount &&
                  titleLower &&
                  tx.note.toLowerCase().includes(titleLower)
              ) ||
              prev.savingsTx.find(
                (tx) =>
                  !removedSavingsIds.has(tx.id) &&
                  tx.studentId === receipt.studentId &&
                  tx.savingsType === savType &&
                  tx.direction === 'Masuk' &&
                  tx.amount === item.amount
              );

            if (matchedTx) {
              removedSavingsIds.add(matchedTx.id);
              if (wasSavingsTxBalanceApplied(matchedTx)) {
                addStudentSavingsDelta(deltas, matchedTx.studentId, savType, -matchedTx.amount);
              }
            } else if (receipt.studentId) {
              addStudentSavingsDelta(deltas, receipt.studentId, savType, -item.amount);
            }
          }
        }

        const nextSavingsTx =
          removedSavingsIds.size > 0
            ? prev.savingsTx.filter((tx) => !removedSavingsIds.has(tx.id))
            : prev.savingsTx;

        return {
          ...prev,
          receipts: prev.receipts.filter((r) => r.receiptNo.trim() !== targetNo),
          bills: nextBills,
          cashbook: nextCashbook,
          savingsTx: nextSavingsTx,
          students: applyStudentSavingsDeltas(prev.students, deltas),
        };
      },
      revertedBillIds.length > 0
        ? {
            explicitDeletedMediaKeys: revertedBillIds.map((id) => `proof:${id}`),
            flushMediaIdb: true,
          }
        : undefined
    );

    pushToast(
      'Kuitansi Dihapus & Saldo Disesuaikan',
      `Kuitansi ${targetNo} (${receipt.studentName}) dihapus. Saldo kas${hasSavingsItem ? ', tabungan,' : ''} dan status tagihan di Bendahara, Guru, dan Wali Murid diperbarui otomatis.`,
      'amber'
    );

    emitCrossRoleNotification({
      title: `Kuitansi Dibatalkan: ${targetNo}`,
      body: `${getActiveTreasurerLabel()} menghapus kuitansi ${targetNo} (${formatRupiah(receipt.totalAmount)}) untuk Ananda ${receipt.studentName}. Saldo kas${hasSavingsItem ? ', tabungan,' : ''} dan status pembayaran telah diperbarui.`,
      category: hasSavingsItem ? 'tabungan' : 'keuangan',
      unit: receiptUnit,
      targetRoles: getFinanceTargetRolesForUnit(
        receiptUnit,
        hasSavingsItem ? ['wali', 'guru'] : ['wali']
      ),
      ...(receipt.studentId ? { targetStudentIds: [receipt.studentId] } : {}),
      ...(targetStudent ? { targetClassGroups: [targetStudent.classGroup] } : {}),
    });
  };

  const addCashbookEntry = (payload: {
    unit?: SchoolUnit;
    category: CashbookCategory;
    type: 'Masuk' | 'Keluar';
    description: string;
    amount: number;
    recordedBy: string;
  }) => {
    if (
      !requireYayasanRole(
        ['bendahara', 'bendahara_ra', 'bendahara_tpa', 'pembina', 'admin'],
        'mencatat Buku Kas Umum'
      )
    ) {
      return;
    }
    const todayDate = getTodayISO();
    const nowTime = getCurrentTimeWIB();
    const resolvedUnit: SchoolUnit =
      yayasanRole === 'bendahara_ra'
        ? 'RA'
        : yayasanRole === 'bendahara_tpa'
          ? 'TPA'
          : payload.unit || (payload.category === 'Syahriah TPA' ? 'TPA' : 'RA');
    if (!requireFinanceUnitAccess(resolvedUnit, 'mencatat Buku Kas Umum')) {
      return;
    }
    const prefix = payload.type === 'Masuk' ? 'BKM-MJ' : 'BKK-MJ';
    const entry: CashbookEntry = {
      id: `cb-${Date.now()}`,
      unit: resolvedUnit,
      date: todayDate,
      time: nowTime,
      category: payload.category,
      type: payload.type,
      description: payload.description,
      amount: payload.amount,
      referenceNo: `${prefix}/${todayDate.slice(0, 7).replace('-', '')}/${Math.floor(100 + Math.random() * 899)}`,
      recordedBy: payload.recordedBy || getActiveTreasurerLabel(),
      verified: true,
    };

    commitStateUpdate(['cashbook'], (prev) => ({
      ...prev,
      cashbook: [entry, ...prev.cashbook],
    }));

    pushToast(
      `Transaksi Kas ${payload.type} Dicatat`,
      payload.description,
      'teal'
    );
    emitCrossRoleNotification({
      title: `Uang ${payload.type} · ${payload.category} (${formatRupiah(payload.amount)})`,
      body: `${entry.recordedBy} mencatat kas ${payload.type.toLowerCase()}: ${payload.description}.`,
      category: 'keuangan',
      unit: resolvedUnit,
      targetRoles: getFinanceTargetRolesForUnit(resolvedUnit),
    });
  };

  const updateCashbookEntry = (
    entryId: string,
    updates: Partial<
      Pick<CashbookEntry, 'unit' | 'date' | 'category' | 'type' | 'description' | 'amount' | 'verified'>
    >
  ) => {
    if (
      !requireYayasanRole(
        ['bendahara', 'bendahara_ra', 'bendahara_tpa', 'pembina', 'admin'],
        'mengubah transaksi Buku Kas Umum'
      )
    ) {
      return;
    }
    const existing = state.cashbook.find((c) => c.id === entryId);
    const entryUnit: SchoolUnit = resolveRecordUnit(existing);
    if (!requireFinanceUnitAccess(entryUnit, 'mengubah transaksi Buku Kas Umum')) {
      return;
    }
    const safeUpdates =
      yayasanRole === 'bendahara_ra'
        ? { ...updates, unit: 'RA' as SchoolUnit }
        : yayasanRole === 'bendahara_tpa'
          ? { ...updates, unit: 'TPA' as SchoolUnit }
          : updates;
    commitStateUpdate(['cashbook'], (prev) => ({
      ...prev,
      cashbook: prev.cashbook.map((cb) => (cb.id === entryId ? { ...cb, ...safeUpdates } : cb)),
    }));
    pushToast('Buku Kas Diperbarui', 'Perubahan transaksi kas telah disimpan.', 'teal');
    if (existing) {
      emitCrossRoleNotification({
        title: `Aktivitas Kas: Perubahan Entri ${existing.referenceNo}`,
        body: `Transaksi kas "${updates.description || existing.description}" diperbarui menjadi ${formatRupiah(updates.amount ?? existing.amount)}.`,
        category: 'keuangan',
        unit: entryUnit,
        targetRoles: getFinanceTargetRolesForUnit(entryUnit),
      });
    }
  };

  const deleteCashbookEntry = (entryId: string) => {
    if (
      !requireYayasanRole(
        ['bendahara', 'bendahara_ra', 'bendahara_tpa', 'pembina', 'admin'],
        'menghapus transaksi Buku Kas Umum'
      )
    ) {
      return;
    }
    const current = stateRef.current;
    const existing = current.cashbook.find((c) => c.id === entryId);
    if (!existing) return;
    const entryUnit: SchoolUnit = resolveRecordUnit(existing);
    if (!requireFinanceUnitAccess(entryUnit, 'menghapus transaksi Buku Kas Umum')) {
      return;
    }

    const isSavingsEntry =
      existing.category === 'Tabungan Wajib' || existing.category === 'Tabungan Harian';
    const refNo = existing.referenceNo?.trim() || '';
    const descLower = (existing.description || '').toLowerCase();

    const preRevertedBillIds: string[] = [];
    if (refNo) {
      const preLinkedReceipt = current.receipts.find((r) => r.receiptNo.trim() === refNo);
      if (preLinkedReceipt) {
        let idx = preLinkedReceipt.items.findIndex(
          (item) =>
            item.category === existing.category &&
            item.amount === existing.amount &&
            item.title.trim() &&
            descLower.includes(item.title.trim().toLowerCase())
        );
        if (idx === -1) {
          idx = preLinkedReceipt.items.findIndex(
            (item) => item.category === existing.category && item.amount === existing.amount
          );
        }
        if (
          idx === -1 &&
          preLinkedReceipt.items.length === 1 &&
          preLinkedReceipt.totalAmount === existing.amount
        ) {
          idx = 0;
        }
        if (idx !== -1) {
          const itemBill = current.bills.find(
            (b) => b.id === preLinkedReceipt.items[idx].billId && b.status === 'Lunas'
          );
          if (itemBill) preRevertedBillIds.push(itemBill.id);
        }
      }
      if (preRevertedBillIds.length === 0) {
        const preFallbackBill = current.bills.find(
          (b) =>
            b.status === 'Lunas' &&
            b.receiptNo?.trim() === refNo &&
            b.category === existing.category &&
            b.amount === existing.amount
        );
        if (preFallbackBill) preRevertedBillIds.push(preFallbackBill.id);
      }
    }

    let affectedStudentId: string | undefined;
    let affectedClassGroup: ClassGroup | undefined;
    let affectedSavings = false;
    const revertedBillIds: string[] = [];

    commitStateUpdate(
      ['cashbook', 'receipts', 'bills', 'savingsTx', 'students'],
      (prev) => {
        const deltas = new Map<string, { mandatory: number; daily: number }>();
        const removedSavingsIds = new Set<string>();
        const billIdsToRevert = new Set<string>();
        let nextReceipts = prev.receipts;

        // 1. Check if linked to a DigitalReceipt via referenceNo
        if (refNo) {
          const linkedReceiptIdx = prev.receipts.findIndex(
            (r) => r.receiptNo.trim() === refNo
          );
          if (linkedReceiptIdx !== -1) {
            const linkedReceipt = prev.receipts[linkedReceiptIdx];
            if (linkedReceipt.studentId) {
              affectedStudentId = linkedReceipt.studentId;
            }
            let itemIdx = linkedReceipt.items.findIndex(
              (item) =>
                item.category === existing.category &&
                item.amount === existing.amount &&
                item.title.trim() &&
                descLower.includes(item.title.trim().toLowerCase())
            );
            if (itemIdx === -1) {
              itemIdx = linkedReceipt.items.findIndex(
                (item) =>
                  item.category === existing.category &&
                  item.amount === existing.amount
              );
            }
            if (
              itemIdx === -1 &&
              linkedReceipt.items.length === 1 &&
              linkedReceipt.totalAmount === existing.amount
            ) {
              itemIdx = 0;
            }

            if (itemIdx !== -1) {
              const removedItem = linkedReceipt.items[itemIdx];
              const remainingItems = linkedReceipt.items.filter((_, idx) => idx !== itemIdx);
              if (remainingItems.length === 0) {
                nextReceipts = prev.receipts.filter((_, idx) => idx !== linkedReceiptIdx);
              } else {
                nextReceipts = prev.receipts.map((r, idx) =>
                  idx === linkedReceiptIdx
                    ? {
                        ...r,
                        items: remainingItems,
                        totalAmount: remainingItems.reduce((sum, it) => sum + it.amount, 0),
                      }
                    : r
                );
              }

              // Check if removedItem.billId points directly to a BillItem
              const matchedBill = prev.bills.find(
                (b) => b.id === removedItem.billId && b.status === 'Lunas'
              );
              if (matchedBill) {
                billIdsToRevert.add(matchedBill.id);
                affectedStudentId = matchedBill.studentId;
              }

              // Check if removedItem.billId points directly to a SavingsTransaction
              const directSavTx = prev.savingsTx.find(
                (tx) => tx.id === removedItem.billId
              );
              if (directSavTx) {
                removedSavingsIds.add(directSavTx.id);
                affectedStudentId = directSavTx.studentId;
                affectedSavings = true;
                if (wasSavingsTxBalanceApplied(directSavTx)) {
                  const delta =
                    directSavTx.direction === 'Masuk'
                      ? -directSavTx.amount
                      : directSavTx.amount;
                  addStudentSavingsDelta(
                    deltas,
                    directSavTx.studentId,
                    directSavTx.savingsType,
                    delta
                  );
                }
              }
            }
          }
        }

        // 2. Fallback: check if referenceNo matches a Lunas bill directly (legacy synthesized receipt)
        if (refNo && billIdsToRevert.size === 0) {
          const fallbackBill = prev.bills.find(
            (b) =>
              b.status === 'Lunas' &&
              b.receiptNo?.trim() === refNo &&
              b.category === existing.category &&
              b.amount === existing.amount &&
              (descLower.includes(b.title.trim().toLowerCase()) ||
                Boolean(
                  prev.students
                    .find((s) => s.id === b.studentId)
                    ?.name.trim()
                    .toLowerCase() &&
                    descLower.includes(
                      prev.students
                        .find((s) => s.id === b.studentId)!
                        .name.trim()
                        .toLowerCase()
                    )
                ))
          );
          if (fallbackBill) {
            billIdsToRevert.add(fallbackBill.id);
            affectedStudentId = fallbackBill.studentId;
          }
        }

        // 3. If this cashbook entry is Tabungan Wajib / Tabungan Harian and no savingsTx removed yet
        if (isSavingsEntry && removedSavingsIds.size === 0) {
          const savType = existing.category as SavingsType;
          const matchedSavTx = findMatchingSavingsTxForCashbook(
            prev.savingsTx,
            existing,
            prev.students,
            removedSavingsIds
          );
          if (matchedSavTx) {
            removedSavingsIds.add(matchedSavTx.id);
            affectedStudentId = matchedSavTx.studentId;
            affectedSavings = true;
            if (wasSavingsTxBalanceApplied(matchedSavTx)) {
              const delta =
                matchedSavTx.direction === 'Masuk'
                  ? -matchedSavTx.amount
                  : matchedSavTx.amount;
              addStudentSavingsDelta(deltas, matchedSavTx.studentId, savType, delta);
            }
            // Also prune any DigitalReceipt referencing this savingsTx
            nextReceipts = pruneReceiptItems(
              nextReceipts,
              (_r, item) => item.billId === matchedSavTx.id
            ).nextReceipts;
          } else {
            const mentionedStu =
              (affectedStudentId
                ? prev.students.find((s) => s.id === affectedStudentId)
                : undefined) || findStudentMentionedInText(existing.description, prev.students);
            if (mentionedStu) {
              affectedStudentId = mentionedStu.id;
              affectedSavings = true;
              const delta =
                existing.type === 'Masuk' ? -existing.amount : existing.amount;
              addStudentSavingsDelta(deltas, mentionedStu.id, savType, delta);
            }
          }
        }

        for (const id of billIdsToRevert) {
          revertedBillIds.push(id);
        }

        if (affectedStudentId) {
          const stu = prev.students.find((s) => s.id === affectedStudentId);
          if (stu) affectedClassGroup = stu.classGroup;
        }

        const nextBills =
          billIdsToRevert.size > 0
            ? prev.bills.map((b) =>
                billIdsToRevert.has(b.id) ? revertBillToUnpaid(b) : b
              )
            : prev.bills;

        const nextSavingsTx =
          removedSavingsIds.size > 0
            ? prev.savingsTx.filter((tx) => !removedSavingsIds.has(tx.id))
            : prev.savingsTx;

        return {
          ...prev,
          cashbook: prev.cashbook.filter((cb) => cb.id !== entryId),
          receipts: nextReceipts,
          bills: nextBills,
          savingsTx: nextSavingsTx,
          students: applyStudentSavingsDeltas(prev.students, deltas),
        };
      },
      preRevertedBillIds.length > 0
        ? {
            explicitDeletedMediaKeys: preRevertedBillIds.map((id) => `proof:${id}`),
            flushMediaIdb: true,
          }
        : undefined
    );

    pushToast(
      'Transaksi Kas Dihapus & Saldo Disesuaikan',
      affectedSavings || revertedBillIds.length > 0
        ? 'Entri kas dihapus. Saldo kas, tabungan, kuitansi, dan status pembayaran di Bendahara, Guru, dan Wali Murid diperbarui otomatis.'
        : 'Entri Buku Kas Umum telah dihapus dan saldo kas diperbarui otomatis.',
      'amber'
    );

    const extraRoles: ('wali' | 'guru')[] = [];
    if (affectedStudentId) extraRoles.push('wali');
    if (affectedSavings) extraRoles.push('guru');

    emitCrossRoleNotification({
      title: `Aktivitas Kas: Entri ${existing.referenceNo} Dihapus`,
      body: `Transaksi "${existing.description}" (${formatRupiah(existing.amount)}) dihapus oleh ${getActiveTreasurerLabel()}. Saldo terkait telah disesuaikan otomatis.`,
      category: affectedSavings ? 'tabungan' : 'keuangan',
      unit: entryUnit,
      targetRoles: getFinanceTargetRolesForUnit(entryUnit, extraRoles),
      ...(affectedStudentId ? { targetStudentIds: [affectedStudentId] } : {}),
      ...(affectedClassGroup ? { targetClassGroups: [affectedClassGroup] } : {}),
    });
  };

  const submitLeaveNotice = (
    studentId: string,
    type: 'Sakit' | 'Izin',
    reason: string,
    date: string
  ) => {
    if (!isSchoolWeekday(date)) {
      pushToast(
        'Hari Libur Sekolah (Sabtu & Minggu)',
        'Absensi dan pengajuan izin/sakit hanya berlaku pada hari efektif Senin – Jumat.',
        'amber'
      );
      return;
    }

    const student = state.students.find((s) => s.id === studentId);
    if (!student) return;

    const notice: LeaveNotice = {
      id: `ln-${Date.now()}`,
      studentId,
      studentName: student.name,
      classGroup: student.classGroup,
      parentName:
        currentSessionRef.current?.fullName ||
        student.parentName ||
        SCHOOL_INFO.parentAccountName,
      date,
      type,
      reason,
      submittedAt: getCurrentTimeWIB(),
      confirmedByTeacher: false,
    };

    const noteText = `${type} (${reason})`;
    const nowStampMs = Date.now() + serverClockOffsetRef.current;

    commitStateUpdate(['leaveNotices', 'attendance'], (prev) => {
      const targetStu = prev.students.find((s) => s.id === studentId) ?? student;
      let matched = false;
      const updated = prev.attendance.map((a) => {
        if (a.studentId !== studentId) return a;
        matched = true;
        const nextWeeklyLog: Record<string, DayAttendanceEntry> = {
          ...(a.weeklyLog ?? {}),
          [date]: {
            status: type,
            note: noteText,
            updatedAtMs: nowStampMs,
          },
        };
        const isCurrentActiveDay = date === ACTIVE_SCHOOL_DAY_ISO;
        return {
          ...a,
          unit: a.unit || resolveRecordUnit(targetStu),
          status: isCurrentActiveDay ? type : a.status,
          arrivalTime: isCurrentActiveDay ? undefined : a.arrivalTime,
          pickupTime: isCurrentActiveDay ? undefined : a.pickupTime,
          pickupBy: isCurrentActiveDay ? undefined : a.pickupBy,
          note: isCurrentActiveDay ? noteText : a.note,
          weeklyLog: nextWeeklyLog,
          monthlySummary: recomputeMonthlySummaryFromWeeklyLog(nextWeeklyLog, a.monthlySummary),
        };
      });
      if (!matched) {
        const nextWeeklyLog: Record<string, DayAttendanceEntry> = {
          [date]: {
            status: type,
            note: noteText,
            updatedAtMs: nowStampMs,
          },
        };
        updated.push({
          id: `att-${studentId}`,
          unit: resolveRecordUnit(targetStu),
          studentId,
          date,
          status: type,
          note: noteText,
          weeklyLog: nextWeeklyLog,
          monthlySummary: recomputeMonthlySummaryFromWeeklyLog(nextWeeklyLog),
        });
      }
      return {
        ...prev,
        leaveNotices: [notice, ...prev.leaveNotices],
        attendance: dedupeAttendanceRecords(updated),
      };
    });
    flushIndexedDbStateWrite(stateRef.current);

    pushToast(
      `Kabar ${type} Terkirim ke Guru Kelas`,
      `Wali kelas ${student.classGroup} menerima pemberitahuan (${getWeekdayNameID(date)}) untuk ${student.nickname}.`,
      'amber'
    );
    emitCrossRoleNotification({
      title: `Kabar ${type} dari Rumah · ${student.nickname} (${student.classGroup})`,
      body: `${notice.parentName} mengirim kabar ${type}: "${reason}" (${getWeekdayNameID(date)}, ${date}).`,
      category: 'izin',
      targetRoles: ['guru', 'admin', 'pembina'],
      targetClassGroups: [student.classGroup],
    });
  };

  const confirmLeaveNotice = (noticeId: string, teacherName: string) => {
    const notice = state.leaveNotices.find((n) => n.id === noticeId);
    if (!notice) return;

    const confirmedNote = `Dikonfirmasi ${teacherName}: ${notice.reason}`;
    const nowStampMs = Date.now() + serverClockOffsetRef.current;

    commitStateUpdate(['leaveNotices', 'attendance'], (prev) => {
      const targetStu = prev.students.find((s) => s.id === notice.studentId);
      let matched = false;
      const updated = prev.attendance.map((a) => {
        if (a.studentId !== notice.studentId) return a;
        matched = true;
        const nextWeeklyLog: Record<string, DayAttendanceEntry> = {
          ...(a.weeklyLog ?? {}),
          [notice.date]: {
            status: notice.type,
            note: confirmedNote,
            updatedAtMs: nowStampMs,
          },
        };
        const isCurrentActiveDay = notice.date === ACTIVE_SCHOOL_DAY_ISO;
        return {
          ...a,
          unit: a.unit || (targetStu ? resolveRecordUnit(targetStu) : notice.unit),
          status: isCurrentActiveDay ? notice.type : a.status,
          note: isCurrentActiveDay ? confirmedNote : a.note,
          weeklyLog: nextWeeklyLog,
          monthlySummary: recomputeMonthlySummaryFromWeeklyLog(nextWeeklyLog, a.monthlySummary),
        };
      });
      if (!matched) {
        const nextWeeklyLog: Record<string, DayAttendanceEntry> = {
          [notice.date]: {
            status: notice.type,
            note: confirmedNote,
            updatedAtMs: nowStampMs,
          },
        };
        updated.push({
          id: `att-${notice.studentId}`,
          unit: targetStu ? resolveRecordUnit(targetStu) : resolveRecordUnit(notice),
          studentId: notice.studentId,
          date: notice.date,
          status: notice.type,
          note: confirmedNote,
          weeklyLog: nextWeeklyLog,
          monthlySummary: recomputeMonthlySummaryFromWeeklyLog(nextWeeklyLog),
        });
      }
      return {
        ...prev,
        leaveNotices: prev.leaveNotices.map((n) =>
          n.id === noticeId
            ? { ...n, confirmedByTeacher: true, confirmedAt: getCurrentTimeWIB() }
            : n
        ),
        attendance: dedupeAttendanceRecords(updated),
      };
    });
    flushIndexedDbStateWrite(stateRef.current);

    pushToast(
      'Kabar Izin/Sakit Dikonfirmasi',
      `Status kehadiran ${notice.studentName} diperbarui otomatis.`,
      'teal'
    );
    emitCrossRoleNotification({
      title: `Kabar ${notice.type} Dikonfirmasi Guru`,
      body: `${teacherName} telah mengonfirmasi kabar ${notice.type} Ananda ${notice.studentName} (${notice.date}).`,
      category: 'izin',
      targetRoles: ['wali', 'admin', 'pembina'],
      targetStudentIds: [notice.studentId],
    });
  };

  const upsertAttendanceForStudents = (
    prevAttendance: AttendanceRecord[],
    targetStudents: Student[],
    date: string,
    updater: (record: AttendanceRecord, student: Student) => AttendanceRecord
  ): AttendanceRecord[] => {
    const cleanExisting = dedupeAttendanceRecords(prevAttendance);
    const targetById = new Map(targetStudents.map((s) => [s.id, s]));
    const touchedIds = new Set<string>();

    const nextList = cleanExisting.map((rec) => {
      const stu = targetById.get(rec.studentId);
      if (!stu) return rec;
      touchedIds.add(stu.id);
      return updater(rec, stu);
    });

    for (const stu of targetStudents) {
      if (touchedIds.has(stu.id)) continue;
      const freshRec: AttendanceRecord = {
        id: `att-${stu.id}`,
        unit: resolveRecordUnit(stu),
        studentId: stu.id,
        date,
        status: 'Belum Absen',
        weeklyLog: {},
        monthlySummary: { hadir: 0, sakit: 0, izin: 0, alpa: 0 },
      };
      nextList.push(updater(freshRec, stu));
    }

    return nextList;
  };

  const updateStudentAttendance = (
    studentId: string,
    status: AttendanceStatus,
    date: string = ACTIVE_SCHOOL_DAY_ISO
  ) => {
    if (!isSchoolWeekday(date)) {
      pushToast(
        'Hari Libur Sekolah (Sabtu & Minggu)',
        'Absensi hanya berlaku pada hari sekolah Senin – Jumat.',
        'amber'
      );
      return;
    }

    const student = stateRef.current.students.find((s) => s.id === studentId);
    const nowTime = getCurrentTimeWIB();
    const nowStampMs = Date.now() + serverClockOffsetRef.current;
    const isCurrentActiveDay = date === ACTIVE_SCHOOL_DAY_ISO;

    commitStateUpdate(['attendance'], (prev) => {
      const targetStu = prev.students.find((s) => s.id === studentId);
      if (!targetStu) return prev;
      return {
        ...prev,
        attendance: upsertAttendanceForStudents(prev.attendance, [targetStu], date, (a, stu) => {
          const existingDay = a.weeklyLog?.[date];
          const arrivalTime =
            status === 'Hadir'
              ? existingDay?.arrivalTime ||
                (isCurrentActiveDay ? a.arrivalTime : undefined) ||
                nowTime
              : undefined;
          const nextNote =
            status === 'Hadir'
              ? `Hadir - Tercatat pukul ${arrivalTime}`
              : status === 'Libur'
                ? 'Hari Libur Sekolah (Tidak Ada KBM)'
                : existingDay?.note ?? (isCurrentActiveDay ? a.note : undefined);

          const nextEntry: DayAttendanceEntry = {
            status,
            arrivalTime,
            pickupTime: status === 'Hadir' ? existingDay?.pickupTime : undefined,
            pickupBy: status === 'Hadir' ? existingDay?.pickupBy : undefined,
            note: nextNote,
            updatedAtMs: nowStampMs,
          };

          const nextWeeklyLog: Record<string, DayAttendanceEntry> = {
            ...(a.weeklyLog ?? {}),
            [date]: nextEntry,
          };

          return {
            ...a,
            unit: a.unit || resolveRecordUnit(stu),
            date: isCurrentActiveDay || !a.date ? date : a.date,
            status: isCurrentActiveDay || a.date === date ? status : a.status,
            arrivalTime: isCurrentActiveDay || a.date === date ? arrivalTime : a.arrivalTime,
            pickupTime: isCurrentActiveDay || a.date === date ? nextEntry.pickupTime : a.pickupTime,
            pickupBy: isCurrentActiveDay || a.date === date ? nextEntry.pickupBy : a.pickupBy,
            note: isCurrentActiveDay || a.date === date ? nextNote : a.note,
            weeklyLog: nextWeeklyLog,
            monthlySummary: recomputeMonthlySummaryFromWeeklyLog(nextWeeklyLog, a.monthlySummary),
          };
        }),
      };
    });
    flushIndexedDbStateWrite(stateRef.current);

    if (student) {
      pushToast(
        `Absensi ${student.nickname} (${getWeekdayNameID(date)}): ${status}`,
        status === 'Hadir'
          ? `Jam datang tercatat ${nowTime}`
          : status === 'Libur'
            ? 'Ditandai sebagai hari libur'
            : undefined,
        status === 'Hadir' ? 'teal' : status === 'Libur' ? 'sky' : 'amber'
      );

      if (status !== 'Belum Absen') {
        emitCrossRoleNotification({
          title:
            status === 'Hadir'
              ? `Ananda ${student.nickname} Tiba di Sekolah`
              : status === 'Libur'
                ? `Hari Libur · ${student.nickname}`
                : `Absensi Ananda ${student.nickname}: ${status}`,
          body:
            status === 'Hadir'
              ? `Ananda ${student.name} telah tiba di Cendekia Nusantara pukul ${nowTime}.`
              : status === 'Libur'
                ? `Guru kelas menandai ${getWeekdayNameID(date)} (${date}) sebagai Hari Libur untuk kelas ${student.classGroup}.`
                : `Guru kelas mencatat kehadiran Ananda ${student.name} (${getWeekdayNameID(date)}, ${date}) berstatus ${status}.`,
          category: 'absensi',
          targetRoles: ['wali'],
          targetStudentIds: [student.id],
        });
      }
      emitCrossRoleNotification({
        title: `Absensi Diperbarui (${student.classGroup})`,
        body: `Guru kelas memperbarui kehadiran Ananda ${student.name}: ${status} (${getWeekdayNameID(date)}).`,
        category: 'absensi',
        targetRoles: ['guru', 'admin', 'pembina'],
        targetClassGroups: [student.classGroup],
      });
    }
  };

  const markClassAttendanceAll = (
    classGroup: ClassGroup,
    status: 'Hadir' | 'Libur',
    date: string = ACTIVE_SCHOOL_DAY_ISO
  ) => {
    if (!isSchoolWeekday(date)) {
      pushToast(
        'Hari Libur Sekolah (Sabtu & Minggu)',
        'Absensi hanya berlaku pada hari sekolah Senin – Jumat.',
        'amber'
      );
      return;
    }

    const classStudents = stateRef.current.students.filter(
      (s) => !s.archived && s.classGroup === classGroup
    );
    if (classStudents.length === 0) return;

    const nowTime = getCurrentTimeWIB();
    const nowStampMs = Date.now() + serverClockOffsetRef.current;
    const isCurrentActiveDay = date === ACTIVE_SCHOOL_DAY_ISO;

    commitStateUpdate(['attendance'], (prev) => {
      const targetStudents = prev.students.filter(
        (s) => !s.archived && s.classGroup === classGroup
      );
      return {
        ...prev,
        attendance: upsertAttendanceForStudents(prev.attendance, targetStudents, date, (a, stu) => {
          const existingDay = a.weeklyLog?.[date];
          const arrivalTime =
            status === 'Hadir'
              ? existingDay?.arrivalTime ||
                (isCurrentActiveDay ? a.arrivalTime : undefined) ||
                nowTime
              : undefined;
          const nextNote =
            status === 'Hadir'
              ? `Hadir - Tercatat pukul ${arrivalTime}`
              : 'Hari Libur Sekolah (Tidak Ada KBM)';

          const nextEntry: DayAttendanceEntry = {
            status,
            arrivalTime,
            pickupTime: status === 'Hadir' ? existingDay?.pickupTime : undefined,
            pickupBy: status === 'Hadir' ? existingDay?.pickupBy : undefined,
            note: nextNote,
            updatedAtMs: nowStampMs,
          };

          const nextWeeklyLog: Record<string, DayAttendanceEntry> = {
            ...(a.weeklyLog ?? {}),
            [date]: nextEntry,
          };

          return {
            ...a,
            unit: a.unit || resolveRecordUnit(stu),
            date: isCurrentActiveDay || !a.date ? date : a.date,
            status: isCurrentActiveDay || a.date === date ? status : a.status,
            arrivalTime: isCurrentActiveDay || a.date === date ? arrivalTime : a.arrivalTime,
            pickupTime: isCurrentActiveDay || a.date === date ? nextEntry.pickupTime : a.pickupTime,
            pickupBy: isCurrentActiveDay || a.date === date ? nextEntry.pickupBy : a.pickupBy,
            note: isCurrentActiveDay || a.date === date ? nextNote : a.note,
            weeklyLog: nextWeeklyLog,
            monthlySummary: recomputeMonthlySummaryFromWeeklyLog(nextWeeklyLog, a.monthlySummary),
          };
        }),
      };
    });
    flushIndexedDbStateWrite(stateRef.current);

    pushToast(
      status === 'Hadir'
        ? `Hadir Semua: Kelompok ${classGroup} (${getWeekdayNameID(date)})`
        : `Hari Libur: Kelompok ${classGroup} (${getWeekdayNameID(date)})`,
      status === 'Hadir'
        ? `${classStudents.length} santri ditandai Hadir pada pukul ${nowTime}.`
        : `${classStudents.length} santri ditandai Libur (tidak memengaruhi rekap alpa/kehadiran).`,
      status === 'Hadir' ? 'teal' : 'sky'
    );

    for (const stu of classStudents) {
      emitCrossRoleNotification({
        title:
          status === 'Hadir'
            ? `Ananda ${stu.nickname} Tiba di Sekolah`
            : `Hari Libur · ${stu.nickname}`,
        body:
          status === 'Hadir'
            ? `Ananda ${stu.name} telah tiba di Cendekia Nusantara pukul ${nowTime}.`
            : `Guru kelas menandai ${getWeekdayNameID(date)} (${date}) sebagai Hari Libur untuk kelas ${classGroup}.`,
        category: 'absensi',
        targetRoles: ['wali'],
        targetStudentIds: [stu.id],
      });
    }
    emitCrossRoleNotification({
      title: `Absensi Kelas ${classGroup} Selesai Diabsen`,
      body: `${classStudents.length} santri kelas ${classGroup} ditandai ${status} pada ${getWeekdayNameID(date)} pukul ${nowTime}.`,
      category: 'absensi',
      targetRoles: ['guru', 'admin', 'pembina'],
      targetClassGroups: [classGroup],
    });
  };

  const saveClassAttendance = (
    classGroup: ClassGroup,
    date: string,
    entries: Record<string, AttendanceStatus>,
    holidayNote?: string
  ) => {
    if (!isSchoolWeekday(date)) {
      pushToast(
        'Hari Libur Sekolah (Sabtu & Minggu)',
        'Absensi hanya berlaku pada hari sekolah Senin – Jumat.',
        'amber'
      );
      return;
    }

    const classStudents = stateRef.current.students.filter(
      (s) => !s.archived && (s.classGroup === classGroup || s.id in entries)
    );
    if (classStudents.length === 0) return;

    const nowTime = getCurrentTimeWIB();
    const nowStampMs = Date.now() + serverClockOffsetRef.current;
    const isCurrentActiveDay = date === ACTIVE_SCHOOL_DAY_ISO;
    const resolvedHolidayNote = holidayNote?.trim() || 'Hari Libur Sekolah (Tidak Ada KBM)';

    const changedAttendanceStudents: { student: Student; status: AttendanceStatus }[] = [];
    for (const stu of classStudents) {
      const rec = stateRef.current.attendance.find((a) => a.studentId === stu.id);
      const prevStatus =
        rec?.weeklyLog?.[date]?.status ??
        (rec?.date === date || isCurrentActiveDay ? rec?.status : 'Belum Absen');
      const nextStatus = entries[stu.id] ?? prevStatus;
      if (nextStatus && nextStatus !== 'Belum Absen' && nextStatus !== prevStatus) {
        changedAttendanceStudents.push({ student: stu, status: nextStatus });
      }
    }

    commitStateUpdate(['attendance'], (prev) => {
      const targetStudents = prev.students.filter(
        (s) => !s.archived && (s.classGroup === classGroup || s.id in entries)
      );
      return {
        ...prev,
        attendance: upsertAttendanceForStudents(prev.attendance, targetStudents, date, (a, stu) => {
          const existingDay = a.weeklyLog?.[date];
          const prevStatus =
            existingDay?.status ??
            (a.date === date || isCurrentActiveDay ? a.status : 'Belum Absen');
          const nextStatus = entries[stu.id] ?? prevStatus;
          const arrivalTime =
            nextStatus === 'Hadir'
              ? existingDay?.arrivalTime ||
                (isCurrentActiveDay || a.date === date ? a.arrivalTime : undefined) ||
                nowTime
              : undefined;
          const nextNote =
            nextStatus === 'Hadir'
              ? `Hadir - Tercatat pukul ${arrivalTime}`
              : nextStatus === 'Libur'
                ? resolvedHolidayNote
                : nextStatus === 'Belum Absen'
                  ? undefined
                  : existingDay?.note ?? (isCurrentActiveDay || a.date === date ? a.note : undefined);

          const nextEntry: DayAttendanceEntry = {
            status: nextStatus,
            arrivalTime,
            pickupTime: nextStatus === 'Hadir' ? existingDay?.pickupTime : undefined,
            pickupBy: nextStatus === 'Hadir' ? existingDay?.pickupBy : undefined,
            note: nextNote,
            updatedAtMs: nowStampMs,
          };

          const nextWeeklyLog: Record<string, DayAttendanceEntry> = {
            ...(a.weeklyLog ?? {}),
            [date]: nextEntry,
          };

          return {
            ...a,
            unit: a.unit || resolveRecordUnit(stu),
            date: isCurrentActiveDay || !a.date ? date : a.date,
            status: isCurrentActiveDay || a.date === date ? nextStatus : a.status,
            arrivalTime: isCurrentActiveDay || a.date === date ? arrivalTime : a.arrivalTime,
            pickupTime: isCurrentActiveDay || a.date === date ? nextEntry.pickupTime : a.pickupTime,
            pickupBy: isCurrentActiveDay || a.date === date ? nextEntry.pickupBy : a.pickupBy,
            note: isCurrentActiveDay || a.date === date ? nextNote : a.note,
            weeklyLog: nextWeeklyLog,
            monthlySummary: recomputeMonthlySummaryFromWeeklyLog(nextWeeklyLog, a.monthlySummary),
          };
        }),
      };
    });
    flushIndexedDbStateWrite(stateRef.current);

    pushToast(
      `Absensi Kelompok ${classGroup} Tersimpan`,
      `${getWeekdayNameID(date)} (${date}) · Disimpan pukul ${nowTime} dan tersinkron langsung ke Dashboard Admin & Wali Murid.`,
      'teal'
    );

    for (const item of changedAttendanceStudents) {
      const { student: stu, status: st } = item;
      emitCrossRoleNotification({
        title:
          st === 'Hadir'
            ? `Ananda ${stu.nickname} Tiba di Sekolah`
            : st === 'Libur'
              ? `Hari Libur · ${stu.nickname}`
              : `Absensi Ananda ${stu.nickname}: ${st}`,
        body:
          st === 'Hadir'
            ? `Ananda ${stu.name} telah tiba di Cendekia Nusantara pukul ${nowTime}.`
            : st === 'Libur'
              ? `Guru kelas menandai ${getWeekdayNameID(date)} (${date}) sebagai Hari Libur (${resolvedHolidayNote}).`
              : `Guru kelas mencatat kehadiran Ananda ${stu.name} (${getWeekdayNameID(date)}, ${date}) berstatus ${st}.`,
        category: 'absensi',
        targetRoles: ['wali'],
        targetStudentIds: [stu.id],
      });
    }
    emitCrossRoleNotification({
      title: `Absensi Kelas ${classGroup} Disimpan`,
      body: `Guru kelas telah mengabsen kelas ${classGroup} (${getWeekdayNameID(date)}, ${date}) pukul ${nowTime}.`,
      category: 'absensi',
      targetRoles: ['guru', 'admin', 'pembina'],
      targetClassGroups: [classGroup],
    });
  };

  const resetClassAttendance = (
    classGroup: ClassGroup,
    date: string = ACTIVE_SCHOOL_DAY_ISO
  ) => {
    if (!isSchoolWeekday(date)) {
      pushToast(
        'Hari Libur Sekolah (Sabtu & Minggu)',
        'Absensi hanya berlaku pada hari sekolah Senin – Jumat.',
        'amber'
      );
      return;
    }

    const classStudents = stateRef.current.students.filter(
      (s) => !s.archived && s.classGroup === classGroup
    );
    if (classStudents.length === 0) return;

    const nowStampMs = Date.now() + serverClockOffsetRef.current;
    const isCurrentActiveDay = date === ACTIVE_SCHOOL_DAY_ISO;

    commitStateUpdate(['attendance'], (prev) => {
      const targetStudents = prev.students.filter(
        (s) => !s.archived && s.classGroup === classGroup
      );
      return {
        ...prev,
        attendance: upsertAttendanceForStudents(prev.attendance, targetStudents, date, (a, stu) => {
          const nextWeeklyLog: Record<string, DayAttendanceEntry> = {
            ...(a.weeklyLog ?? {}),
            [date]: { status: 'Belum Absen', updatedAtMs: nowStampMs },
          };

          return {
            ...a,
            unit: a.unit || resolveRecordUnit(stu),
            status: isCurrentActiveDay || a.date === date ? 'Belum Absen' : a.status,
            arrivalTime: isCurrentActiveDay || a.date === date ? undefined : a.arrivalTime,
            pickupTime: isCurrentActiveDay || a.date === date ? undefined : a.pickupTime,
            pickupBy: isCurrentActiveDay || a.date === date ? undefined : a.pickupBy,
            note: isCurrentActiveDay || a.date === date ? undefined : a.note,
            weeklyLog: nextWeeklyLog,
            monthlySummary: recomputeMonthlySummaryFromWeeklyLog(nextWeeklyLog, a.monthlySummary),
          };
        }),
      };
    });
    flushIndexedDbStateWrite(stateRef.current);

    pushToast(
      `Absensi Kelompok ${classGroup} Direset`,
      `Status absensi hari ${getWeekdayNameID(date)} dikembalikan ke Belum Absen.`,
      'amber'
    );
  };

  const markStudentPickedUp = (
    studentId: string,
    pickupBy: string,
    date: string = ACTIVE_SCHOOL_DAY_ISO
  ) => {
    if (!isSchoolWeekday(date)) {
      pushToast(
        'Hari Libur Sekolah (Sabtu & Minggu)',
        'Penjemputan santri hanya berlaku pada hari sekolah Senin – Jumat.',
        'amber'
      );
      return;
    }

    const student = stateRef.current.students.find((s) => s.id === studentId);
    const nowTime = getCurrentTimeWIB();
    const nowStampMs = Date.now() + serverClockOffsetRef.current;
    const cleanBy = pickupBy.trim() || 'Orang Tua / Wali';
    const isCurrentActiveDay = date === ACTIVE_SCHOOL_DAY_ISO;

    commitStateUpdate(['attendance'], (prev) => {
      const targetStu = prev.students.find((s) => s.id === studentId);
      if (!targetStu) return prev;
      return {
        ...prev,
        attendance: upsertAttendanceForStudents(prev.attendance, [targetStu], date, (a, stu) => {
          const existingDay = a.weeklyLog?.[date];
          const arrivalTime =
            existingDay?.arrivalTime ||
            (isCurrentActiveDay || a.date === date ? a.arrivalTime : undefined) ||
            '07:20 WIB';
          const nextEntry: DayAttendanceEntry = {
            ...existingDay,
            status: 'Hadir',
            arrivalTime,
            pickupTime: nowTime,
            pickupBy: cleanBy,
            updatedAtMs: nowStampMs,
          };
          const nextWeeklyLog: Record<string, DayAttendanceEntry> = {
            ...(a.weeklyLog ?? {}),
            [date]: nextEntry,
          };
          return {
            ...a,
            unit: a.unit || resolveRecordUnit(stu),
            date: isCurrentActiveDay || !a.date ? date : a.date,
            status: isCurrentActiveDay || a.date === date ? 'Hadir' : a.status,
            arrivalTime: isCurrentActiveDay || a.date === date ? arrivalTime : a.arrivalTime,
            pickupTime: isCurrentActiveDay || a.date === date ? nowTime : a.pickupTime,
            pickupBy: isCurrentActiveDay || a.date === date ? cleanBy : a.pickupBy,
            weeklyLog: nextWeeklyLog,
            monthlySummary: recomputeMonthlySummaryFromWeeklyLog(nextWeeklyLog, a.monthlySummary),
          };
        }),
      };
    });
    flushIndexedDbStateWrite(stateRef.current);

    if (student) {
      pushToast(
        'Penjemputan Tercatat',
        `${student.nickname} (${getWeekdayNameID(date)}) sudah dijemput oleh ${cleanBy} (${nowTime}).`,
        'sky'
      );
      emitCrossRoleNotification({
        title: `Penjemputan Ananda ${student.nickname}`,
        body: `Ananda ${student.name} telah dijemput oleh ${cleanBy} pada pukul ${nowTime}.`,
        category: 'absensi',
        targetRoles: ['wali', 'admin', 'pembina'],
        targetStudentIds: [student.id],
      });
    }
  };

  const sendDailyJournal = (payload: {
    studentId: string;
    unit?: SchoolUnit;
    teacherName: string;
    hafalan: string;
    iqraProgress: string;
    mood: DailyJournal['mood'];
    activityNote: string;
    setoranType?: DailyJournal['setoranType'];
    setoranDetail?: string;
    setoranQuality?: DailyJournal['setoranQuality'];
    bukuPenghubungNote?: string;
  }) => {
    const student = state.students.find((s) => s.id === payload.studentId);
    const resolvedUnit: SchoolUnit =
      payload.unit || (student ? resolveRecordUnit(student) : 'RA');
    const newJournal: DailyJournal = {
      id: `jrn-${Date.now()}`,
      unit: resolvedUnit,
      studentId: payload.studentId,
      date: TODAY_ISO,
      teacherName: payload.teacherName,
      hafalan: payload.hafalan,
      iqraProgress: payload.iqraProgress,
      mood: payload.mood,
      activityNote: payload.activityNote,
      setoranType: payload.setoranType,
      setoranDetail: payload.setoranDetail,
      setoranQuality: payload.setoranQuality,
      bukuPenghubungNote: payload.bukuPenghubungNote,
    };

    commitStateUpdate(['journals'], (prev) => ({
      ...prev,
      journals: [newJournal, ...prev.journals],
    }));

    pushToast(
      resolvedUnit === 'TPA' ? 'Setoran Mengaji & Buku Penghubung Terkirim' : 'Jurnal Harian Terkirim',
      `Laporan ${student?.nickname ?? 'ananda'} langsung tampil di Portal Wali Murid.`,
      'teal'
    );
    if (student) {
      emitCrossRoleNotification({
        title:
          resolvedUnit === 'TPA'
            ? `Setoran Mengaji TPA · ${student.nickname}`
            : `Catatan Hafalan & Jurnal · ${student.nickname}`,
        body:
          resolvedUnit === 'TPA'
            ? `${payload.teacherName} mencatat setoran ${payload.setoranType || 'Mengaji'} (${payload.setoranDetail || payload.iqraProgress}) · ${payload.setoranQuality || 'Lancar'}.`
            : `${payload.teacherName} mengirim laporan harian ${student.name}: Hafalan "${payload.hafalan}" · ${payload.iqraProgress}.`,
        category: 'hafalan',
        targetRoles: ['wali', 'admin', 'kepala_tpa', 'pembina'],
        targetStudentIds: [student.id],
      });
    }
  };

  const addStudent = (payload: {
    unit?: SchoolUnit;
    name: string;
    nickname: string;
    gender: 'L' | 'P';
    classGroup: ClassGroup;
    mengajiLevel?: Student['mengajiLevel'];
    mengajiDetail?: string;
    birthPlaceDate: string;
    parentName: string;
    parentPhone: string;
    address: string;
    academicYear?: string;
    photoUrl?: string;
  }) => {
    if (!requireYayasanRole(['admin', 'pembina', 'bendahara'], 'menambah data siswa/santri')) {
      return;
    }
    const resolvedUnit: SchoolUnit =
      payload.unit || resolveRecordUnit({ classGroup: payload.classGroup });
    const id = `std-${Date.now()}`;
    const nis = `2026${Math.floor(1000 + Math.random() * 8999)}`;
    const nisn = `3209${Math.floor(100000 + Math.random() * 899999)}`;
    const newStudent: Student = {
      id,
      unit: resolvedUnit,
      nis,
      nisn,
      name: payload.name,
      nickname: payload.nickname,
      gender: payload.gender,
      classGroup: payload.classGroup,
      mengajiLevel: resolvedUnit === 'TPA' ? payload.mengajiLevel : undefined,
      mengajiDetail:
        resolvedUnit === 'TPA' && payload.mengajiDetail?.trim()
          ? payload.mengajiDetail.trim()
          : undefined,
      birthPlaceDate: payload.birthPlaceDate,
      parentName: payload.parentName,
      parentPhone: payload.parentPhone,
      parentPin: generateSecureRandomPin(),
      pinMustChange: true,
      address: payload.address,
      photoUrl: payload.photoUrl,
      mandatorySavingsBalance: 0,
      dailySavingsBalance: 0,
      ekskulEnrolled: [],
      status: 'Aktif',
      academicYear: payload.academicYear?.trim() || SCHOOL_INFO.academicYear,
      archived: false,
    };

    const initialWeeklyLog: Record<string, DayAttendanceEntry> = {};
    for (const d of SCHOOL_WEEKDAYS) {
      initialWeeklyLog[d.date] = { status: 'Belum Absen' };
    }

    const newAtt: AttendanceRecord = {
      id: `att-${Date.now()}`,
      unit: resolvedUnit,
      studentId: id,
      date: ACTIVE_SCHOOL_DAY_ISO,
      status: 'Belum Absen',
      weeklyLog: initialWeeklyLog,
      monthlySummary: { hadir: 0, sakit: 0, izin: 0, alpa: 0 },
    };

    commitStateUpdate(['students', 'attendance'], (prev) => ({
      ...prev,
      students: [...prev.students, newStudent],
      attendance: [...prev.attendance, newAtt],
    }));

    if (isDataImageUrl(payload.photoUrl)) {
      uploadProfilePhotoToSupabaseStorageAsync(
        { kind: 'student', id, label: payload.nickname || payload.name },
        payload.photoUrl
      );
    }

    const normPhone = normalizeWhatsAppPhone(payload.parentPhone || '');
    if (normPhone.length >= 9) {
      const matchingWali = accountsRef.current.filter(
        (a) =>
          a.role === 'wali' &&
          normalizeWhatsAppPhone(a.username) === normPhone &&
          !(a.studentIds || []).includes(id)
      );
      if (matchingWali.length > 0) {
        const matchedIds = new Set(matchingWali.map((a) => a.id));
        const nextAccounts = accountsRef.current.map((a) =>
          matchedIds.has(a.id)
            ? {
                ...a,
                fullName: a.fullName || payload.parentName,
                studentIds: Array.from(new Set([...(a.studentIds || []), id])),
              }
            : a
        );
        accountsRef.current = nextAccounts;
        setAccounts(nextAccounts);
        const firstAcc = matchingWali[0];
        const firstNextIds = Array.from(new Set([...(firstAcc.studentIds || []), id]));
        void persistAccountsToServerAndCloud({
          serverOp:
            matchingWali.length === 1
              ? () =>
                  apiUpdateAccount(
                    firstAcc.id,
                    { studentIds: firstNextIds },
                    { email: firstAcc.email, username: firstAcc.username }
                  )
              : undefined,
          mergeServerResponse: false,
        });
      }
    }

    pushToast('Santri Baru Ditambahkan', `${payload.name} (${payload.classGroup})`, 'teal');
    emitCrossRoleNotification({
      title: 'Penambahan Data Santri Baru',
      body: `Santri baru ${payload.name} (${payload.classGroup}) telah ditambahkan ke data master sekolah.`,
      category: 'datamaster',
      unit: resolvedUnit,
      targetRoles: ['guru', 'admin', 'bendahara', 'pembina'],
      targetClassGroups: [payload.classGroup],
    });
  };

  const updateStudent = (
    studentId: string,
    updates: Partial<Omit<Student, 'id' | 'mandatorySavingsBalance' | 'dailySavingsBalance'>>
  ) => {
    const existing = stateRef.current.students.find((s) => s.id === studentId);
    if (!existing) {
      pushToast('Data Tidak Ditemukan', 'Data siswa/santri tidak ditemukan.', 'amber');
      return;
    }

    const isGuruPortal = portalMode === 'guru';
    if (isGuruPortal) {
      const sess = currentSessionRef.current;
      const teacher = sess?.teacherId
        ? stateRef.current.teachers.find((t) => t.id === sess.teacherId)
        : undefined;
      const teacherClasses = getTeacherTeachingClasses(teacher);
      const allowedClasses = new Set<ClassGroup>([
        ...teacherClasses,
        ...(sess?.classGroup ? [sess.classGroup] : []),
        ...(sess?.role !== 'guru' || (!sess?.teacherId && !sess?.classGroup)
          ? [selectedTeacherClass]
          : []),
      ]);
      if (!allowedClasses.has(existing.classGroup)) {
        pushToast(
          'Akses Dibatasi',
          'Anda hanya dapat mengubah data siswa/santri di kelas/halaqah yang Anda ampu.',
          'amber'
        );
        return;
      }
    } else if (
      !requireYayasanRole(['admin', 'pembina', 'bendahara'], 'mengubah data induk santri')
    ) {
      return;
    }

    const sanitizeText = (val: string | undefined, maxLen: number) =>
      val === undefined ? undefined : val.trim().slice(0, maxLen);

    const existingUnit = resolveRecordUnit(existing);
    const effectiveUpdates: Partial<
      Omit<Student, 'id' | 'mandatorySavingsBalance' | 'dailySavingsBalance'>
    > = isGuruPortal
      ? {
          ...(updates.nis !== undefined
            ? { nis: sanitizeText(updates.nis, 40) || existing.nis }
            : {}),
          ...(updates.nisn !== undefined
            ? { nisn: sanitizeText(updates.nisn, 40) ?? '' }
            : {}),
          ...(updates.name !== undefined
            ? { name: sanitizeText(updates.name, 140) || existing.name }
            : {}),
          ...(updates.nickname !== undefined
            ? { nickname: sanitizeText(updates.nickname, 80) ?? '' }
            : {}),
          ...(updates.gender === 'L' || updates.gender === 'P'
            ? { gender: updates.gender }
            : {}),
          ...(updates.birthPlaceDate !== undefined
            ? { birthPlaceDate: sanitizeText(updates.birthPlaceDate, 120) ?? '' }
            : {}),
          ...(updates.parentName !== undefined
            ? { parentName: sanitizeText(updates.parentName, 140) ?? '' }
            : {}),
          ...(updates.parentPhone !== undefined
            ? { parentPhone: sanitizeText(updates.parentPhone, 40) ?? '' }
            : {}),
          ...(updates.address !== undefined
            ? { address: sanitizeText(updates.address, 400) ?? '' }
            : {}),
          ...(updates.status === 'Aktif' || updates.status === 'Nonaktif'
            ? { status: updates.status }
            : {}),
          ...(updates.photoUrl !== undefined ? { photoUrl: updates.photoUrl } : {}),
          ...(existingUnit === 'TPA'
            ? {
                ...(updates.mengajiLevel !== undefined
                  ? {
                      mengajiLevel:
                        updates.mengajiLevel === "Al Qur'an" || updates.mengajiLevel === 'Iqro'
                          ? updates.mengajiLevel
                          : undefined,
                    }
                  : {}),
                ...(updates.mengajiDetail !== undefined
                  ? { mengajiDetail: sanitizeText(updates.mengajiDetail, 120) || undefined }
                  : {}),
              }
            : {}),
          unit: existingUnit,
          classGroup: existing.classGroup,
        }
      : updates;

    const resolvedUnit = resolveRecordUnit({
      unit: effectiveUpdates.unit ?? existing.unit,
      classGroup: effectiveUpdates.classGroup ?? existing.classGroup,
    });
    const resolvedUpdates = {
      ...effectiveUpdates,
      ...(effectiveUpdates.unit || effectiveUpdates.classGroup
        ? { unit: resolvedUnit }
        : {}),
    };

    const nextStudentName = resolvedUpdates.name ?? existing.name;
    const nextStudentClass = resolvedUpdates.classGroup ?? existing.classGroup;
    const nextStudentParentName = resolvedUpdates.parentName ?? existing.parentName;
    const prevUnit = resolveRecordUnit(existing);
    const metaChanged =
      nextStudentName !== existing.name ||
      nextStudentClass !== existing.classGroup ||
      nextStudentParentName !== existing.parentName ||
      resolvedUnit !== prevUnit;
    const unitChanged = resolvedUnit !== prevUnit;

    const curState = stateRef.current;
    const dirtyDomains: DomainKey[] = ['students'];
    if (
      metaChanged &&
      curState.leaveNotices.some((l) => l.studentId === studentId)
    ) {
      dirtyDomains.push('leaveNotices');
    }
    if (
      metaChanged &&
      curState.receipts.some((r) => r.studentId === studentId)
    ) {
      dirtyDomains.push('receipts');
    }
    if (unitChanged) {
      if (curState.attendance.some((a) => a.studentId === studentId)) {
        dirtyDomains.push('attendance');
      }
      if (curState.bills.some((b) => b.studentId === studentId)) {
        dirtyDomains.push('bills');
      }
      if (curState.savingsTx.some((tx) => tx.studentId === studentId)) {
        dirtyDomains.push('savingsTx');
      }
      if (curState.journals.some((j) => j.studentId === studentId)) {
        dirtyDomains.push('journals');
      }
    }

    const explicitlyRemovedStudentPhoto =
      'photoUrl' in resolvedUpdates &&
      !resolvedUpdates.photoUrl &&
      Boolean(existing.photoUrl);
    const uploadedStudentPhoto = Boolean(
      resolvedUpdates.photoUrl && resolvedUpdates.photoUrl !== existing.photoUrl
    );

    commitStateUpdate(
      dirtyDomains,
      (prev) => ({
        ...prev,
        students: prev.students.map((s) =>
          s.id === studentId ? { ...s, ...resolvedUpdates } : s
        ),
        ...(dirtyDomains.includes('leaveNotices')
          ? {
              leaveNotices: prev.leaveNotices.map((l) =>
                l.studentId === studentId
                  ? {
                      ...l,
                      unit: resolvedUnit,
                      studentName: nextStudentName,
                      classGroup: nextStudentClass,
                      parentName: nextStudentParentName,
                    }
                  : l
              ),
            }
          : {}),
        ...(dirtyDomains.includes('receipts')
          ? {
              receipts: prev.receipts.map((r) =>
                r.studentId === studentId
                  ? {
                      ...r,
                      unit: resolvedUnit,
                      studentName: nextStudentName,
                      classGroup: nextStudentClass,
                      parentName: nextStudentParentName,
                    }
                  : r
              ),
            }
          : {}),
        ...(dirtyDomains.includes('attendance')
          ? {
              attendance: prev.attendance.map((a) =>
                a.studentId === studentId ? { ...a, unit: resolvedUnit } : a
              ),
            }
          : {}),
        ...(dirtyDomains.includes('bills')
          ? {
              bills: prev.bills.map((b) =>
                b.studentId === studentId ? { ...b, unit: resolvedUnit } : b
              ),
            }
          : {}),
        ...(dirtyDomains.includes('savingsTx')
          ? {
              savingsTx: prev.savingsTx.map((tx) =>
                tx.studentId === studentId ? { ...tx, unit: resolvedUnit } : tx
              ),
            }
          : {}),
        ...(dirtyDomains.includes('journals')
          ? {
              journals: prev.journals.map((j) =>
                j.studentId === studentId ? { ...j, unit: resolvedUnit } : j
              ),
            }
          : {}),
      }),
      explicitlyRemovedStudentPhoto || uploadedStudentPhoto
        ? {
            explicitDeletedMediaKeys: explicitlyRemovedStudentPhoto
              ? [`photo:${studentId}`]
              : undefined,
            flushMediaIdb: true,
          }
        : undefined
    );

    if (uploadedStudentPhoto && isDataImageUrl(resolvedUpdates.photoUrl)) {
      uploadProfilePhotoToSupabaseStorageAsync(
        { kind: 'student', id: studentId, label: nextStudentName },
        resolvedUpdates.photoUrl
      );
    }

    if (!isGuruPortal) {
      const prevPhone = normalizeWhatsAppPhone(existing.parentPhone ?? '');
      const nextPhone = normalizeWhatsAppPhone(
        effectiveUpdates.parentPhone ?? existing.parentPhone ?? ''
      );
      const nextParentName = (effectiveUpdates.parentName ?? existing.parentName ?? '').trim();
      const phoneChanged =
        effectiveUpdates.parentPhone !== undefined && prevPhone !== nextPhone;

      const updatedWaliPatches: Array<{
        acc: UserAccount;
        patch: { fullName?: string; studentIds: string[] };
      }> = [];
      const nextAccounts = accountsRef.current.map((acc) => {
        if (acc.role !== 'wali') return acc;
        const accPhone = normalizeWhatsAppPhone(acc.username);
        const hasStu = (acc.studentIds || []).includes(studentId);
        if (nextPhone.length >= 9 && accPhone === nextPhone) {
          const nextIds = Array.from(new Set([...(acc.studentIds || []), studentId]));
          const nextFullName = nextParentName || acc.fullName;
          if (!hasStu || nextFullName !== acc.fullName) {
            updatedWaliPatches.push({
              acc,
              patch: { fullName: nextFullName, studentIds: nextIds },
            });
            return { ...acc, fullName: nextFullName, studentIds: nextIds };
          }
        } else if (phoneChanged && hasStu) {
          const nextIds = (acc.studentIds || []).filter((id) => id !== studentId);
          updatedWaliPatches.push({
            acc,
            patch: { studentIds: nextIds },
          });
          return {
            ...acc,
            studentIds: nextIds,
          };
        }
        return acc;
      });

      if (updatedWaliPatches.length > 0) {
        accountsRef.current = nextAccounts;
        setAccounts(nextAccounts);
        const single = updatedWaliPatches.length === 1 ? updatedWaliPatches[0] : null;
        void persistAccountsToServerAndCloud({
          serverOp: single
            ? () =>
                apiUpdateAccount(single.acc.id, single.patch, {
                  email: single.acc.email,
                  username: single.acc.username,
                })
            : undefined,
          mergeServerResponse: false,
        });
      }
    }

    const updatedName = resolvedUpdates.name ?? existing.name;
    const learnerLabel = resolvedUnit === 'TPA' ? 'Santri' : 'Siswa';
    pushToast(
      `Data ${learnerLabel} Diperbarui`,
      updatedName || `Perubahan data ${learnerLabel.toLowerCase()} tersimpan.`,
      'teal'
    );
    const actorName = isGuruPortal
      ? currentSessionRef.current?.fullName || 'Guru Kelas'
      : undefined;
    emitCrossRoleNotification({
      title: `Perubahan Data ${learnerLabel}`,
      body: actorName
        ? `Data ${updatedName} (${nextStudentClass}) telah diperbarui oleh ${actorName}.`
        : `Data induk ${learnerLabel.toLowerCase()} ${updatedName} telah diperbarui.`,
      category: 'datamaster',
      unit: resolvedUnit,
      targetRoles: ['wali', 'guru', 'admin', 'bendahara', 'pembina'],
      targetStudentIds: [studentId],
      targetClassGroups: Array.from(new Set([existing.classGroup, nextStudentClass])),
    });
  };

  const updateStudentPhoto = (studentId: string, photoUrl?: string, sizeBytes?: number) => {
    const stu = state.students.find((s) => s.id === studentId);
    commitStateUpdate(
      ['students'],
      (prev) => ({
        ...prev,
        students: prev.students.map((s) => (s.id === studentId ? { ...s, photoUrl } : s)),
      }),
      {
        explicitDeletedMediaKeys: !photoUrl ? [`photo:${studentId}`] : undefined,
        flushMediaIdb: true,
      }
    );
    if (isDataImageUrl(photoUrl)) {
      uploadProfilePhotoToSupabaseStorageAsync(
        { kind: 'student', id: studentId, label: stu?.nickname || stu?.name || 'Santri' },
        photoUrl
      );
    }
    pushToast(
      photoUrl ? 'Foto Profil Santri Diperbarui' : 'Foto Profil Santri Dihapus',
      photoUrl
        ? `${stu?.nickname ?? 'Santri'}${sizeBytes ? ` (${formatFileSizeKB(sizeBytes)} · < 100 KB)` : ''}`
        : stu?.name,
      photoUrl ? 'teal' : 'amber'
    );
    if (stu) {
      emitCrossRoleNotification({
        title: photoUrl ? 'Foto Profil Santri Diperbarui' : 'Foto Profil Santri Dihapus',
        body: `Foto profil Ananda ${stu.name} (${stu.classGroup}) telah ${photoUrl ? 'diperbarui' : 'dihapus'}.`,
        category: 'datamaster',
        targetRoles: ['wali', 'guru', 'admin', 'bendahara', 'pembina'],
        targetStudentIds: [studentId],
      });
    }
  };

  const deleteStudent = (studentId: string) => {
    if (!requireYayasanRole(['admin', 'pembina', 'bendahara'], 'menghapus data santri')) {
      return;
    }
    const target = stateRef.current.students.find((s) => s.id === studentId);
    if (!target) return;

    commitStateUpdate(
      ['students', 'attendance', 'bills', 'receipts', 'savingsTx', 'leaveNotices', 'journals'],
      (prev) => ({
        ...prev,
        students: prev.students.filter((s) => s.id !== studentId),
        attendance: prev.attendance.filter((a) => a.studentId !== studentId),
        bills: prev.bills.filter((b) => b.studentId !== studentId),
        receipts: prev.receipts.filter((r) => r.studentId !== studentId),
        savingsTx: prev.savingsTx.filter((tx) => tx.studentId !== studentId),
        leaveNotices: prev.leaveNotices.filter((l) => l.studentId !== studentId),
        journals: prev.journals.filter((j) => j.studentId !== studentId),
      })
    );

    if (selectedChildId === studentId) {
      const remaining = stateRef.current.students.filter((s) => s.id !== studentId);
      setSelectedChildId(remaining[0]?.id || '');
    }

    // Unlink deleted studentId from Wali accounts; remove Wali accounts left with zero remaining children
    const remainingStudentIds = new Set(stateRef.current.students.map((s) => s.id));
    const targetPhoneNorm = normalizeWhatsAppPhone(target.parentPhone || '');
    const affectedWali = accountsRef.current.filter(
      (a) =>
        a.role === 'wali' &&
        ((a.studentIds || []).includes(studentId) ||
          (targetPhoneNorm.length >= 9 &&
            normalizeWhatsAppPhone(a.username) === targetPhoneNorm))
    );
    if (affectedWali.length > 0) {
      const nextAccounts: UserAccount[] = [];
      for (const acc of accountsRef.current) {
        if (acc.role !== 'wali') {
          nextAccounts.push(acc);
          continue;
        }
        const isAffected = affectedWali.some((w) => w.id === acc.id);
        if (!isAffected) {
          nextAccounts.push(acc);
          continue;
        }
        const nextIds = (acc.studentIds || []).filter(
          (id) => id !== studentId && remainingStudentIds.has(id)
        );
        const hasRemainingByPhone =
          normalizeWhatsAppPhone(acc.username).length >= 9 &&
          stateRef.current.students.some(
            (s) =>
              normalizeWhatsAppPhone(s.parentPhone) === normalizeWhatsAppPhone(acc.username)
          );
        if (nextIds.length > 0 || hasRemainingByPhone) {
          nextAccounts.push({ ...acc, studentIds: nextIds });
        }
        // Otherwise omit orphaned Wali account so deleted students never leave ghost Wali rows
      }
      accountsRef.current = nextAccounts;
      setAccounts(nextAccounts);
      void persistAccountsToServerAndCloud({ mergeServerResponse: false });
    }

    pushToast('Data Santri Dihapus', `${target.name} telah dihapus permanen dari data master.`, 'amber');
    emitCrossRoleNotification({
      title: 'Penghapusan Data Santri',
      body: `Data santri ${target.name} (${target.classGroup}) telah dihapus dari data master.`,
      category: 'datamaster',
      targetRoles: ['guru', 'admin', 'bendahara', 'pembina'],
    });
  };

  const transferStudentsClass = (
    studentIds: string[],
    targetClass: ClassGroup,
    targetAcademicYear?: string
  ) => {
    if (!requireYayasanRole(['admin', 'pembina', 'bendahara'], 'memindahkan kelas santri')) {
      return;
    }
    const idSet = new Set(studentIds);
    const curState = stateRef.current;
    const affected = curState.students.filter((s) => idSet.has(s.id));
    if (affected.length === 0) return;

    const cleanYear = targetAcademicYear?.trim();
    const targetUnit = resolveRecordUnit({ classGroup: targetClass });
    const anyUnitChanged = affected.some((s) => resolveRecordUnit(s) !== targetUnit);

    const dirtyDomains: DomainKey[] = ['students'];
    if (curState.leaveNotices.some((l) => idSet.has(l.studentId))) {
      dirtyDomains.push('leaveNotices');
    }
    if (curState.receipts.some((r) => idSet.has(r.studentId))) {
      dirtyDomains.push('receipts');
    }
    if (anyUnitChanged) {
      if (curState.attendance.some((a) => idSet.has(a.studentId))) {
        dirtyDomains.push('attendance');
      }
      if (curState.bills.some((b) => idSet.has(b.studentId))) {
        dirtyDomains.push('bills');
      }
      if (curState.savingsTx.some((tx) => idSet.has(tx.studentId))) {
        dirtyDomains.push('savingsTx');
      }
      if (curState.journals.some((j) => idSet.has(j.studentId))) {
        dirtyDomains.push('journals');
      }
    }

    commitStateUpdate(dirtyDomains, (prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        idSet.has(s.id)
          ? {
              ...s,
              unit: targetUnit,
              classGroup: targetClass,
              ...(cleanYear ? { academicYear: cleanYear } : {}),
            }
          : s
      ),
      ...(dirtyDomains.includes('leaveNotices')
        ? {
            leaveNotices: prev.leaveNotices.map((l) =>
              idSet.has(l.studentId)
                ? { ...l, unit: targetUnit, classGroup: targetClass }
                : l
            ),
          }
        : {}),
      ...(dirtyDomains.includes('receipts')
        ? {
            receipts: prev.receipts.map((r) =>
              idSet.has(r.studentId)
                ? { ...r, unit: targetUnit, classGroup: targetClass }
                : r
            ),
          }
        : {}),
      ...(dirtyDomains.includes('attendance')
        ? {
            attendance: prev.attendance.map((a) =>
              idSet.has(a.studentId) ? { ...a, unit: targetUnit } : a
            ),
          }
        : {}),
      ...(dirtyDomains.includes('bills')
        ? {
            bills: prev.bills.map((b) =>
              idSet.has(b.studentId) ? { ...b, unit: targetUnit } : b
            ),
          }
        : {}),
      ...(dirtyDomains.includes('savingsTx')
        ? {
            savingsTx: prev.savingsTx.map((tx) =>
              idSet.has(tx.studentId) ? { ...tx, unit: targetUnit } : tx
            ),
          }
        : {}),
      ...(dirtyDomains.includes('journals')
        ? {
            journals: prev.journals.map((j) =>
              idSet.has(j.studentId) ? { ...j, unit: targetUnit } : j
            ),
          }
        : {}),
    }));

    const label =
      affected.length === 1
        ? `${affected[0].name} dipindahkan ke kelompok ${targetClass}${cleanYear ? ` (T.A ${cleanYear})` : ''}.`
        : `${affected.length} santri dipindahkan ke kelompok ${targetClass}${cleanYear ? ` (T.A ${cleanYear})` : ''}.`;
    pushToast('Transfer / Pindah Kelas Berhasil', label, 'teal');
    emitCrossRoleNotification({
      title: 'Transfer / Pindah Kelas Santri',
      body: label,
      category: 'datamaster',
      unit: targetUnit,
      targetRoles: ['wali', 'guru', 'admin', 'bendahara', 'pembina'],
      targetStudentIds: affected.map((s) => s.id),
      targetClassGroups: Array.from(
        new Set([...affected.map((s) => s.classGroup), targetClass])
      ),
    });
  };

  const setStudentsArchiveStatus = (
    studentIds: string[],
    archived: boolean,
    reason?: string
  ) => {
    if (!requireYayasanRole(['admin', 'pembina', 'bendahara'], 'mengarsipkan atau memulihkan data santri')) {
      return;
    }
    const idSet = new Set(studentIds);
    const affected = state.students.filter((s) => idSet.has(s.id));
    if (affected.length === 0) return;

    const cleanReason = reason?.trim() || (archived ? 'Diarsipkan Admin' : undefined);
    const todayIso = getTodayISO();

    commitStateUpdate(['students'], (prev) => ({
      ...prev,
      students: prev.students.map((s) => {
        if (!idSet.has(s.id)) return s;
        if (archived) {
          return {
            ...s,
            archived: true,
            status: 'Nonaktif',
            archiveReason: cleanReason,
            archivedAt: todayIso,
          };
        }
        return {
          ...s,
          archived: false,
          status: 'Aktif',
          archiveReason: undefined,
          archivedAt: undefined,
        };
      }),
    }));

    const label =
      affected.length === 1
        ? `${affected[0].name} ${archived ? 'telah diarsipkan' : 'dipulihkan ke daftar santri aktif'}.`
        : `${affected.length} santri ${archived ? 'telah diarsipkan' : 'dipulihkan ke daftar santri aktif'}.`;
    pushToast(
      archived ? 'Santri Diarsipkan' : 'Santri Dipulihkan dari Arsip',
      label,
      archived ? 'amber' : 'teal'
    );
    emitCrossRoleNotification({
      title: archived ? 'Pengarsipan Data Santri' : 'Pemulihan Data Santri',
      body: label,
      category: 'datamaster',
      targetRoles: ['wali', 'guru', 'admin', 'bendahara', 'pembina'],
      targetStudentIds: affected.map((s) => s.id),
    });
  };

  const updateStudentsAcademicYear = (studentIds: string[], academicYear: string) => {
    if (!requireYayasanRole(['admin', 'pembina', 'bendahara'], 'mengubah tahun ajaran santri')) {
      return;
    }
    const cleanYear = academicYear.trim();
    if (!cleanYear) return;
    const idSet = new Set(studentIds);
    const affected = state.students.filter((s) => idSet.has(s.id));
    if (affected.length === 0) return;

    commitStateUpdate(['students'], (prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        idSet.has(s.id) ? { ...s, academicYear: cleanYear } : s
      ),
    }));

    const label =
      affected.length === 1
        ? `Tahun ajaran ${affected[0].name} diperbarui ke T.A ${cleanYear}.`
        : `Tahun ajaran ${affected.length} santri diperbarui ke T.A ${cleanYear}.`;
    pushToast('Tahun Ajaran Diperbarui', label, 'teal');
    emitCrossRoleNotification({
      title: 'Pembaruan Tahun Ajaran Santri',
      body: label,
      category: 'datamaster',
      targetRoles: ['wali', 'guru', 'admin', 'bendahara', 'pembina'],
      targetStudentIds: affected.map((s) => s.id),
    });
  };

  const updateStudentsMengajiLevel = (
    studentIds: string[],
    mengajiLevel: Student['mengajiLevel'],
    mengajiDetail?: string
  ) => {
    if (
      !requireYayasanRole(
        ['admin', 'pembina', 'kepala_tpa', 'bendahara'],
        'mengubah tingkat mengaji santri'
      )
    ) {
      return;
    }
    const cleanLevel =
      mengajiLevel === "Al Qur'an" || mengajiLevel === 'Iqro' ? mengajiLevel : undefined;
    const cleanDetail = mengajiDetail?.trim().slice(0, 120) || undefined;
    const idSet = new Set(studentIds);
    const affected = stateRef.current.students.filter(
      (s) => idSet.has(s.id) && resolveRecordUnit(s) === 'TPA'
    );
    if (affected.length === 0) return;

    commitStateUpdate(['students'], (prev) => ({
      ...prev,
      students: prev.students.map((s) => {
        if (!idSet.has(s.id) || resolveRecordUnit(s) !== 'TPA') return s;
        return {
          ...s,
          mengajiLevel: cleanLevel,
          ...(cleanDetail !== undefined
            ? { mengajiDetail: cleanDetail }
            : !cleanLevel
              ? { mengajiDetail: undefined }
              : {}),
        };
      }),
    }));

    const levelLabel = cleanLevel
      ? cleanDetail
        ? `${cleanLevel} (${cleanDetail})`
        : cleanLevel
      : 'Belum Diatur';
    const label =
      affected.length === 1
        ? `Tingkat mengaji ${affected[0].name} diperbarui ke ${levelLabel}.`
        : `Tingkat mengaji ${affected.length} santri TPA diperbarui ke ${levelLabel}.`;
    pushToast('Tingkat Mengaji Diperbarui', label, 'teal');
  };

  const applyStudentsMengajiRecovery = (
    updates: Array<{
      id: string;
      mengajiLevel?: Student['mengajiLevel'];
      mengajiDetail?: string;
    }>
  ): number => {
    if (
      !requireYayasanRole(
        ['admin', 'pembina', 'kepala_tpa', 'bendahara'],
        'memulihkan tingkat mengaji santri'
      )
    ) {
      return 0;
    }
    if (updates.length === 0) return 0;
    const byId = new Map(updates.map((u) => [u.id, u]));
    let appliedCount = 0;

    commitStateUpdate(['students'], (prev) => ({
      ...prev,
      students: prev.students.map((s) => {
        const upd = byId.get(s.id);
        if (!upd || resolveRecordUnit(s) !== 'TPA') return s;
        const nextLevel = s.mengajiLevel || upd.mengajiLevel;
        const nextDetail = s.mengajiDetail?.trim() || upd.mengajiDetail?.trim();
        if (nextLevel === s.mengajiLevel && nextDetail === s.mengajiDetail) {
          return s;
        }
        appliedCount += 1;
        return {
          ...s,
          ...(nextLevel ? { mengajiLevel: nextLevel } : {}),
          ...(nextDetail ? { mengajiDetail: nextDetail.slice(0, 120) } : {}),
        };
      }),
    }));

    if (appliedCount > 0) {
      pushToast(
        'Tingkat Mengaji Dipulihkan',
        `${appliedCount} data tingkat mengaji santri TPA berhasil dipulihkan & disimpan.`,
        'teal'
      );
    }
    return appliedCount;
  };

  const findLinkedAccountForTeacher = (
    teacher: Pick<Teacher, 'id' | 'classGroup' | 'name'>,
    list: UserAccount[],
    cleanEmail?: string
  ): UserAccount | undefined => {
    const byId = list.find((a) => a.teacherId === teacher.id);
    if (byId) return byId;

    if (cleanEmail && cleanEmail.includes('@')) {
      const byEmail = list.find(
        (a) => a.role !== 'wali' && normalizeIdentifier(a.email) === cleanEmail
      );
      if (byEmail) return byEmail;
    }

    const livingTeacherIds = new Set(stateRef.current.teachers.map((t) => t.id));
    const isUnownedOrOrphaned = (a: UserAccount) =>
      !a.teacherId || !livingTeacherIds.has(a.teacherId);

    const normTeacherName = teacher.name.trim().toLowerCase();
    if (normTeacherName) {
      const byExactName = list.find(
        (a) =>
          a.role !== 'wali' &&
          isUnownedOrOrphaned(a) &&
          a.fullName.trim().toLowerCase() === normTeacherName
      );
      if (byExactName) return byExactName;
    }

    if (teacher.classGroup === 'Kepala RA' || teacher.classGroup === 'Admin') {
      return list.find((a) => a.role === 'admin' && isUnownedOrOrphaned(a));
    }
    if (teacher.classGroup === 'Kepala TPA') {
      return list.find((a) => a.role === 'kepala_tpa' && isUnownedOrOrphaned(a));
    }
    if (teacher.classGroup === 'Pembina') {
      return list.find((a) => a.role === 'pembina' && isUnownedOrOrphaned(a));
    }
    if (teacher.classGroup === 'Bendahara RA') {
      return (
        list.find((a) => a.role === 'bendahara_ra' && isUnownedOrOrphaned(a)) ||
        list.find((a) => a.role === 'bendahara' && isUnownedOrOrphaned(a))
      );
    }
    if (teacher.classGroup === 'Bendahara TPA') {
      return list.find((a) => a.role === 'bendahara_tpa' && isUnownedOrOrphaned(a));
    }
    if (teacher.classGroup === 'Bendahara Yayasan') {
      return list.find((a) => a.role === 'bendahara' && isUnownedOrOrphaned(a));
    }
    return list.find(
      (a) =>
        a.role === 'guru' &&
        a.classGroup === teacher.classGroup &&
        isUnownedOrOrphaned(a)
    );
  };

  const isNonClassTeacherGroup = (
    group: Teacher['classGroup']
  ): group is
    | 'Kepala RA'
    | 'Kepala TPA'
    | 'Bendahara RA'
    | 'Bendahara TPA'
    | 'Bendahara Yayasan'
    | 'Admin'
    | 'Pembina'
    | 'Staf & Karyawan' =>
    group === 'Kepala RA' ||
    group === 'Kepala TPA' ||
    group === 'Bendahara RA' ||
    group === 'Bendahara TPA' ||
    group === 'Bendahara Yayasan' ||
    group === 'Admin' ||
    group === 'Pembina' ||
    group === 'Staf & Karyawan';

  const resolveTeacherAccountRole = (
    classGroup: Teacher['classGroup'],
    explicitRole?: Exclude<UserRole, 'wali'>
  ): Exclude<UserRole, 'wali'> => {
    if (explicitRole) return explicitRole;
    if (classGroup === 'Pembina') return 'pembina';
    if (classGroup === 'Kepala TPA') return 'kepala_tpa';
    if (classGroup === 'Kepala RA' || classGroup === 'Admin') return 'admin';
    if (classGroup === 'Bendahara RA') return 'bendahara_ra';
    if (classGroup === 'Bendahara TPA') return 'bendahara_tpa';
    if (classGroup === 'Bendahara Yayasan') return 'bendahara';
    if (classGroup === 'Staf & Karyawan') return 'staf';
    return 'guru';
  };

  const syncTeacherGmailToAccount = async (
    teacher: Teacher,
    rawEmail?: string,
    previousClassGroup?: Teacher['classGroup'],
    explicitPortalRole?: Exclude<UserRole, 'wali'>,
    backupPassword?: string
  ) => {
    const cleanEmail =
      typeof rawEmail === 'string' ? normalizeIdentifier(rawEmail) : '';
    const cleanPassword =
      typeof backupPassword === 'string' ? backupPassword.trim() : '';
    const resolvedAccountRole = resolveTeacherAccountRole(
      teacher.classGroup,
      explicitPortalRole
    );
    const resolvedClassGroup: ClassGroup | undefined =
      resolvedAccountRole === 'guru' && !isNonClassTeacherGroup(teacher.classGroup)
        ? teacher.classGroup
        : undefined;

    const linked =
      findLinkedAccountForTeacher(teacher, accountsRef.current, cleanEmail) ||
      (previousClassGroup
        ? findLinkedAccountForTeacher(
            { id: teacher.id, classGroup: previousClassGroup, name: teacher.name },
            accountsRef.current,
            cleanEmail
          )
        : undefined);

    if (linked) {
      const nextEmail =
        cleanEmail && cleanEmail.includes('@') ? cleanEmail : linked.email;
      const isOwnerAccount =
        normalizeIdentifier(linked.email) === 'admin@cendekianusantara.sch.id' ||
        linked.id === 'acc-owner-admin';
      const patch = {
        fullName: teacher.name,
        email: nextEmail,
        role: isOwnerAccount && linked.role === 'admin' && !explicitPortalRole
          ? linked.role
          : resolvedAccountRole,
        classGroup: resolvedClassGroup,
        teacherId: teacher.id,
        active: isOwnerAccount ? true : teacher.status === 'Aktif',
      };
      setAccounts((prev) => {
        const next = prev.map((a) => (a.id === linked.id ? { ...a, ...patch } : a));
        accountsRef.current = next;
        return next;
      });
      if (currentSession?.accountId === linked.id) {
        setCurrentSession((prev) =>
          prev
            ? {
                ...prev,
                fullName: patch.fullName,
                email: patch.email,
                role: patch.role,
                classGroup: patch.classGroup,
              }
            : null
        );
      }
      await persistAccountsToServerAndCloud({
        serverOp: () =>
          apiUpdateAccount(linked.id, patch, {
            email: linked.email,
            username: linked.username,
          }),
        failureNotice: 'Data guru tersimpan, namun gagal menyinkronkan akun ke Cloud.',
      });
      if (cleanPassword.length >= 6) {
        await resetAccountPassword(linked.id, cleanPassword);
      }
      return;
    }

    if (cleanEmail && cleanEmail.includes('@')) {
      const duplicateByEmail = accountsRef.current.find(
        (a) => normalizeIdentifier(a.email) === cleanEmail
      );
      if (duplicateByEmail) {
        const isOwnerAccount =
          normalizeIdentifier(duplicateByEmail.email) === 'admin@cendekianusantara.sch.id' ||
          duplicateByEmail.id === 'acc-owner-admin';
        const patch = {
          teacherId: teacher.id,
          fullName: teacher.name,
          role:
            isOwnerAccount && duplicateByEmail.role === 'admin' && !explicitPortalRole
              ? duplicateByEmail.role
              : resolvedAccountRole,
          classGroup: resolvedClassGroup,
          active: isOwnerAccount ? true : teacher.status === 'Aktif',
        };
        setAccounts((prev) => {
          const next = prev.map((a) =>
            a.id === duplicateByEmail.id ? { ...a, ...patch } : a
          );
          accountsRef.current = next;
          return next;
        });
        await persistAccountsToServerAndCloud({
          serverOp: () =>
            apiUpdateAccount(duplicateByEmail.id, patch, {
              email: duplicateByEmail.email,
              username: duplicateByEmail.username,
            }),
          failureNotice: 'Tautan akun guru tersimpan lokal, namun gagal sinkron ke Cloud.',
        });
        if (cleanPassword.length >= 6) {
          await resetAccountPassword(duplicateByEmail.id, cleanPassword);
        }
        return;
      }

      const baseUsername = cleanEmail
        .split('@')[0]
        .replace(/[^a-z0-9._-]/g, '')
        .slice(0, 24);
      const uniqueUsername = accountsRef.current.some(
        (a) => normalizeIdentifier(a.username) === baseUsername
      )
        ? `${baseUsername || 'guru'}.${String(Date.now()).slice(-4)}`
        : baseUsername || `guru.${String(Date.now()).slice(-4)}`;
      await createUserAccount({
        username: uniqueUsername,
        email: cleanEmail,
        fullName: teacher.name,
        role: resolvedAccountRole,
        password: cleanPassword.length >= 6 ? cleanPassword : 'Guru2026!',
        classGroup: resolvedClassGroup,
        teacherId: teacher.id,
      });
    }
  };

  const addTeacher = (
    payload: Omit<Teacher, 'id'> & {
      email?: string;
      portalRole?: Exclude<UserRole, 'wali'>;
      password?: string;
    }
  ) => {
    if (!requireYayasanRole(['admin', 'pembina', 'kepala_tpa'], 'menambah data guru')) {
      return;
    }
    const { email, portalRole, password, ...teacherFields } = payload;
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const resolvedUnit: SchoolUnit =
      teacherFields.unit || resolveRecordUnit({ classGroup: teacherFields.classGroup });
    const newTeacher: Teacher = {
      ...teacherFields,
      unit: resolvedUnit,
      email: cleanEmail || undefined,
      pin:
        teacherFields.pin && String(teacherFields.pin).replace(/\D/g, '').length === 6
          ? String(teacherFields.pin).replace(/\D/g, '').slice(0, 6)
          : generateSecureRandomPin(),
      pinMustChange: true,
      id: `tch-${Date.now()}`,
    };
    commitStateUpdate(
      ['teachers'],
      (prev) => ({
        ...prev,
        teachers: [...prev.teachers, newTeacher],
      }),
      { flushMediaIdb: true }
    );
    if (isDataImageUrl(newTeacher.photoUrl)) {
      uploadProfilePhotoToSupabaseStorageAsync(
        { kind: 'teacher', id: newTeacher.id, label: newTeacher.name },
        newTeacher.photoUrl
      );
    }
    void syncTeacherGmailToAccount(newTeacher, cleanEmail || undefined, undefined, portalRole, password);
    pushToast(
      'Data Guru Ditambahkan',
      cleanEmail ? `${payload.name} (${cleanEmail})` : payload.name,
      'teal'
    );
    emitCrossRoleNotification({
      title: 'Penambahan Data Guru Baru',
      body: `${payload.name} (${payload.role}) telah ditambahkan ke data guru RA.`,
      category: 'datamaster',
      targetRoles: ['guru', 'admin', 'bendahara', 'pembina'],
    });
  };

  const updateTeacher = (
    teacherId: string,
    updates: Partial<Omit<Teacher, 'id'>> & {
      email?: string;
      portalRole?: Exclude<UserRole, 'wali'>;
      password?: string;
    }
  ) => {
    if (!requireYayasanRole(['admin', 'pembina', 'kepala_tpa'], 'mengubah data guru')) {
      return;
    }
    const { email, portalRole, password, ...rawTeacherUpdates } = updates;
    const existing = stateRef.current.teachers.find((t) => t.id === teacherId);
    const hasEmailUpdate = 'email' in updates;
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const explicitlyClearedEmail =
      hasEmailUpdate && !cleanEmail && Boolean(existing?.email);
    const resolvedEmail = hasEmailUpdate
      ? cleanEmail || undefined
      : existing?.email;
    const resolvedUnit = resolveRecordUnit({
      unit: rawTeacherUpdates.unit ?? existing?.unit,
      classGroup: rawTeacherUpdates.classGroup ?? existing?.classGroup,
    });
    const nextClassGroup = rawTeacherUpdates.classGroup ?? existing?.classGroup;
    const nextClassGroups =
      rawTeacherUpdates.classGroups !== undefined
        ? rawTeacherUpdates.classGroups
        : existing?.classGroups && nextClassGroup && !existing.classGroups.includes(nextClassGroup)
          ? [nextClassGroup, ...existing.classGroups.filter((c) => c !== existing.classGroup)]
          : existing?.classGroups;

    const teacherUpdates: Partial<Omit<Teacher, 'id'>> = {
      ...rawTeacherUpdates,
      unit: resolvedUnit,
      email: resolvedEmail,
      ...(nextClassGroups !== undefined ? { classGroups: nextClassGroups } : {}),
    };
    const mergedTeacher: Teacher | null = existing
      ? { ...existing, ...teacherUpdates }
      : null;

    const oldName = existing?.name?.trim() || '';
    const nextName = (teacherUpdates.name ?? existing?.name ?? '').trim();
    const nameChanged = Boolean(oldName && nextName && oldName !== nextName);
    const curState = stateRef.current;
    const dirtyDomains: DomainKey[] = ['teachers'];
    if (nameChanged && curState.journals.some((j) => j.teacherName === oldName)) {
      dirtyDomains.push('journals');
    }
    if (nameChanged && curState.savingsTx.some((tx) => tx.recordedBy === oldName)) {
      dirtyDomains.push('savingsTx');
    }

    const explicitlyRemovedTeacherPhoto =
      'photoUrl' in teacherUpdates &&
      !teacherUpdates.photoUrl &&
      Boolean(existing?.photoUrl);
    const explicitDeletedKeys: string[] = [];
    if (explicitlyRemovedTeacherPhoto) {
      explicitDeletedKeys.push(`photo:${teacherId}`);
    }
    if (explicitlyClearedEmail) {
      explicitDeletedKeys.push(`email:${teacherId}`);
    }

    commitStateUpdate(
      dirtyDomains,
      (prev) => ({
        ...prev,
        teachers: prev.teachers.map((t) =>
          t.id === teacherId ? { ...t, ...teacherUpdates } : t
        ),
        ...(dirtyDomains.includes('journals')
          ? {
              journals: prev.journals.map((j) =>
                j.teacherName === oldName ? { ...j, teacherName: nextName } : j
              ),
            }
          : {}),
        ...(dirtyDomains.includes('savingsTx')
          ? {
              savingsTx: prev.savingsTx.map((tx) =>
                tx.recordedBy === oldName ? { ...tx, recordedBy: nextName } : tx
              ),
            }
          : {}),
      }),
      {
        explicitDeletedMediaKeys:
          explicitDeletedKeys.length > 0 ? explicitDeletedKeys : undefined,
        flushMediaIdb: true,
      }
    );

    if (
      teacherUpdates.photoUrl &&
      teacherUpdates.photoUrl !== existing?.photoUrl &&
      isDataImageUrl(teacherUpdates.photoUrl)
    ) {
      uploadProfilePhotoToSupabaseStorageAsync(
        { kind: 'teacher', id: teacherId, label: nextName || existing?.name || 'Pegawai' },
        teacherUpdates.photoUrl
      );
    }

    if (mergedTeacher) {
      void syncTeacherGmailToAccount(
        mergedTeacher,
        cleanEmail || undefined,
        existing?.classGroup,
        portalRole,
        password
      );
    }

    pushToast(
      'Data Guru Diperbarui',
      updates.name ?? 'Perubahan data guru & akun Gmail tersimpan.',
      'teal'
    );
    emitCrossRoleNotification({
      title: 'Perubahan Data Guru',
      body: `Data guru ${updates.name ?? existing?.name ?? ''} telah diperbarui.`,
      category: 'datamaster',
      unit: resolvedUnit,
      targetRoles: ['guru', 'admin', 'bendahara', 'pembina'],
    });
  };

  const updateTeacherPhoto = (teacherId: string, photoUrl?: string, sizeBytes?: number) => {
    const tch = state.teachers.find((t) => t.id === teacherId);
    commitStateUpdate(
      ['teachers'],
      (prev) => ({
        ...prev,
        teachers: prev.teachers.map((t) => (t.id === teacherId ? { ...t, photoUrl } : t)),
      }),
      {
        explicitDeletedMediaKeys: !photoUrl ? [`photo:${teacherId}`] : undefined,
        flushMediaIdb: true,
      }
    );
    if (isDataImageUrl(photoUrl)) {
      uploadProfilePhotoToSupabaseStorageAsync(
        { kind: 'teacher', id: teacherId, label: tch?.name || 'Guru / Pegawai' },
        photoUrl
      );
    }
    pushToast(
      photoUrl ? 'Foto Profil Guru Diperbarui' : 'Foto Profil Guru Dihapus',
      photoUrl
        ? `${tch?.name ?? 'Guru'}${sizeBytes ? ` (${formatFileSizeKB(sizeBytes)} · < 100 KB)` : ''}`
        : tch?.name,
      photoUrl ? 'teal' : 'amber'
    );
    if (tch) {
      emitCrossRoleNotification({
        title: photoUrl ? 'Foto Profil Guru Diperbarui' : 'Foto Profil Guru Dihapus',
        body: `Foto profil guru ${tch.name} telah ${photoUrl ? 'diperbarui' : 'dihapus'}.`,
        category: 'datamaster',
        targetRoles: ['guru', 'admin', 'bendahara', 'pembina'],
      });
    }
  };

  const updateManagementPhoto = (
    role: YayasanRole,
    photoUrl?: string,
    sizeBytes?: number
  ) => {
    const roleLabel =
      role === 'pembina'
        ? 'Pembina Yayasan'
        : role === 'bendahara'
          ? 'Bendahara Yayasan'
          : role === 'bendahara_ra'
            ? 'Bendahara RA'
            : role === 'bendahara_tpa'
              ? 'Bendahara TPA'
              : role === 'kepala_tpa'
                ? 'Kepala TPA'
                : 'Admin / Kepala RA';
    commitStateUpdate(
      ['managementPhotos'],
      (prev) => {
        const next = { ...(prev.managementPhotos ?? {}) };
        if (photoUrl) next[role] = photoUrl;
        else delete next[role];
        return { ...prev, managementPhotos: next };
      },
      {
        explicitDeletedMediaKeys: !photoUrl ? [`photo:${role}`] : undefined,
        flushMediaIdb: true,
      }
    );
    if (isDataImageUrl(photoUrl)) {
      uploadProfilePhotoToSupabaseStorageAsync(
        { kind: 'management', slot: role, label: roleLabel },
        photoUrl
      );
    }
    pushToast(
      photoUrl ? `Foto Profil ${roleLabel} Diperbarui` : `Foto Profil ${roleLabel} Dihapus`,
      photoUrl && sizeBytes ? `Ukuran file ${formatFileSizeKB(sizeBytes)} (< 100 KB)` : undefined,
      photoUrl ? 'teal' : 'amber'
    );
  };

  const updateSchoolLogo = (logoUrl?: string, sizeBytes?: number) => {
    commitStateUpdate(
      ['managementPhotos'],
      (prev) => {
        const next = { ...(prev.managementPhotos ?? {}) };
        if (logoUrl) next.schoolLogo = logoUrl;
        else delete next.schoolLogo;
        return { ...prev, managementPhotos: next };
      },
      {
        explicitDeletedMediaKeys: !logoUrl ? ['photo:schoolLogo'] : undefined,
        flushMediaIdb: true,
      }
    );
    if (isDataImageUrl(logoUrl)) {
      uploadProfilePhotoToSupabaseStorageAsync(
        { kind: 'management', slot: 'schoolLogo', label: 'Logo Yayasan' },
        logoUrl
      );
    }
    pushToast(
      logoUrl ? 'Logo Sekolah Diperbarui' : 'Logo Dikembalikan ke Default',
      logoUrl && sizeBytes
        ? `Logo tersimpan (${formatFileSizeKB(sizeBytes)} · < 100 KB) & tersinkron ke semua perangkat.`
        : 'Logo resmi kembali ke ikon bawaan Yayasan Cendekia Nusantara.',
      logoUrl ? 'teal' : 'amber'
    );
    if (logoUrl) {
      emitCrossRoleNotification({
        title: 'Logo Sekolah Diperbarui',
        body: 'Pengurus Yayasan memperbarui tampilan logo resmi Yayasan Cendekia Nusantara.',
        category: 'datamaster',
        targetRoles: ['admin', 'pembina', 'bendahara', 'guru', 'wali'],
      });
    }
  };

  const deleteTeacher = (teacherId: string) => {
    if (!requireYayasanRole(['admin', 'pembina'], 'menghapus data guru')) {
      return;
    }
    const target = stateRef.current.teachers.find((t) => t.id === teacherId);
    if (!target) return;

    commitStateUpdate(['teachers'], (prev) => ({
      ...prev,
      teachers: prev.teachers.filter((t) => t.id !== teacherId),
    }));

    // Clean up any non-self, non-owner staff login account linked to this teacher
    const remainingTeacherIds = new Set(stateRef.current.teachers.map((t) => t.id));
    const normTargetName = target.name.trim().toLowerCase();
    const linkedStaffAccounts = accountsRef.current.filter(
      (a) =>
        a.role !== 'wali' &&
        a.id !== currentSessionRef.current?.accountId &&
        a.id !== 'acc-owner-admin' &&
        normalizeIdentifier(a.email) !== 'admin@cendekianusantara.sch.id' &&
        (a.teacherId === teacherId ||
          ((!a.teacherId || !remainingTeacherIds.has(a.teacherId)) &&
            a.fullName.trim().toLowerCase() === normTargetName))
    );
    if (linkedStaffAccounts.length > 0) {
      const removeIds = new Set(linkedStaffAccounts.map((a) => a.id));
      const nextAccounts = accountsRef.current.filter((a) => !removeIds.has(a.id));
      accountsRef.current = nextAccounts;
      setAccounts(nextAccounts);
      const firstAcc = linkedStaffAccounts[0];
      void persistAccountsToServerAndCloud({
        serverOp:
          linkedStaffAccounts.length === 1
            ? () =>
                apiDeleteAccount(firstAcc.id, {
                  email: firstAcc.email,
                  username: firstAcc.username,
                })
            : undefined,
        mergeServerResponse: false,
      });
    }

    pushToast('Data Guru Dihapus', `${target.name} telah dihapus permanen.`, 'amber');
    emitCrossRoleNotification({
      title: 'Penghapusan Data Guru',
      body: `Data guru ${target.name} telah dihapus.`,
      category: 'datamaster',
      targetRoles: ['guru', 'admin', 'bendahara', 'pembina'],
    });
  };

  const addAnnouncement = (payload: {
    unit?: UnitFilterMode;
    title: string;
    content: string;
    target: Announcement['target'];
    author: string;
  }) => {
    if (
      !requireYayasanRole(
        ['admin', 'kepala_tpa', 'pembina', 'bendahara', 'bendahara_ra', 'bendahara_tpa'],
        'membuat pengumuman sekolah'
      )
    ) {
      return;
    }
    const ann: Announcement = {
      id: `ann-${Date.now()}`,
      unit: payload.unit || 'ALL',
      title: payload.title,
      content: payload.content,
      date: getTodayISO(),
      target: payload.target,
      author: payload.author,
      archived: false,
    };
    enqueuePendingAnnouncementUpsert(
      ann,
      currentSessionRef.current?.fullName || payload.author || 'Admin Yayasan'
    );
    commitStateUpdate(
      ['announcements'],
      (prev) => ({
        ...prev,
        announcements: [ann, ...prev.announcements],
      }),
      { flushMediaIdb: true }
    );
    pushToast('Pengumuman Dipublikasikan', payload.title, 'sky');

    const roles: UserRole[] =
      payload.target === 'Wali Murid'
        ? ['wali', 'bendahara', 'admin', 'pembina']
        : payload.target === 'Seluruh Guru' || payload.target === 'Guru Kelas'
          ? ['guru', 'bendahara', 'admin', 'pembina']
          : payload.target === 'Staf & Karyawan'
            ? ['staf', 'bendahara', 'admin', 'pembina']
            : ['wali', 'guru', 'staf', 'bendahara', 'admin', 'pembina'];
    emitCrossRoleNotification({
      id: `notif-ann-${ann.id}`,
      unit: ann.unit,
      title: `Pengumuman Sekolah: ${payload.title}`,
      body: payload.content.slice(0, 180),
      category: 'pengumuman',
      targetRoles: roles,
    });
  };

  const updateAnnouncement = (id: string, updates: Partial<Omit<Announcement, 'id'>>) => {
    if (
      !requireYayasanRole(
        ['admin', 'kepala_tpa', 'pembina', 'bendahara', 'bendahara_ra', 'bendahara_tpa'],
        'mengubah pengumuman sekolah'
      )
    ) {
      return;
    }
    const existingAnn = stateRef.current.announcements.find((a) => a.id === id);
    if (existingAnn) {
      enqueuePendingAnnouncementUpsert(
        { ...existingAnn, ...updates },
        currentSessionRef.current?.fullName || existingAnn.author || 'Admin Yayasan'
      );
    }
    commitStateUpdate(
      ['announcements'],
      (prev) => ({
        ...prev,
        announcements: prev.announcements.map((a) => (a.id === id ? { ...a, ...updates } : a)),
      }),
      { flushMediaIdb: true }
    );
    pushToast('Pengumuman Diperbarui', updates.title ?? 'Pengumuman berhasil diperbarui.', 'teal');
  };

  const setAnnouncementArchiveStatus = (id: string, archived: boolean) => {
    if (
      !requireYayasanRole(
        ['admin', 'kepala_tpa', 'pembina', 'bendahara', 'bendahara_ra', 'bendahara_tpa'],
        archived ? 'mengarsipkan pengumuman sekolah' : 'memulihkan pengumuman dari arsip'
      )
    ) {
      return;
    }
    const targetAnn = stateRef.current.announcements.find((a) => a.id === id);
    if (!targetAnn) return;
    const archivedAt = archived ? new Date().toISOString() : undefined;
    enqueuePendingAnnouncementUpsert(
      { ...targetAnn, archived, archivedAt },
      currentSessionRef.current?.fullName || targetAnn.author || 'Admin Yayasan'
    );
    commitStateUpdate(
      ['announcements'],
      (prev) => ({
        ...prev,
        announcements: prev.announcements.map((a) =>
          a.id === id
            ? {
                ...a,
                archived,
                archivedAt,
              }
            : a
        ),
      }),
      { flushMediaIdb: true }
    );
    pushToast(
      archived ? 'Pengumuman Diarsipkan' : 'Pengumuman Dipulihkan',
      archived
        ? `"${targetAnn.title}" dipindahkan ke arsip pada seluruh akun Guru & Wali Murid.`
        : `"${targetAnn.title}" aktif kembali pada seluruh akun Guru & Wali Murid.`,
      archived ? 'amber' : 'teal'
    );
  };

  const deleteAnnouncement = (id: string) => {
    if (
      !requireYayasanRole(
        ['admin', 'kepala_tpa', 'pembina', 'bendahara', 'bendahara_ra', 'bendahara_tpa'],
        'menghapus pengumuman sekolah'
      )
    ) {
      return;
    }
    const targetAnn = stateRef.current.announcements.find((a) => a.id === id);
    rememberDeletedAnnouncementIds([id], true);
    enqueuePendingAnnouncementDelete(
      id,
      currentSessionRef.current?.fullName || 'Admin Yayasan'
    );
    commitStateUpdate(
      ['announcements'],
      (prev) => ({
        ...prev,
        announcements: prev.announcements.filter((a) => a.id !== id),
      }),
      { flushMediaIdb: true }
    );

    // Cascade-delete linked announcement notifications across all accounts (Guru, Wali Murid, Admin)
    const deterministicNotifId = `notif-ann-${id}`;
    const matchedNotifIds = new Set<string>([
      deterministicNotifId,
      ...(targetAnn
        ? findLinkedAnnouncementNotificationIds(notificationsRef.current, [targetAnn])
        : []),
    ]);
    const notifIdsToDelete = Array.from(matchedNotifIds);
    if (notifIdsToDelete.length > 0) {
      rememberDeletedNotificationIds(notifIdsToDelete);
      setNotifications((prev) => prev.filter((n) => !matchedNotifIds.has(n.id)));
      realtimeHandleRef.current?.broadcastNotificationDeleteAll(notifIdsToDelete);
      void apiDeleteAllNotifications(notifIdsToDelete);
      if (firebaseSyncRef.current.isWorkspaceMember) {
        void deleteNotificationsInFirestore(notifIdsToDelete).catch(() => undefined);
      }
    }

    pushToast('Pengumuman Dihapus', 'Pengumuman dihapus dari seluruh akun Guru & Wali Murid.', 'amber');
  };

  const applyHolidayEventToAttendanceList = (
    prevStudents: Student[],
    prevAttendance: AttendanceRecord[],
    ev: AcademicCalendarEvent
  ): { nextAttendance: AttendanceRecord[]; appliedCount: number } => {
    if (!isHolidayCalendarEvent(ev)) {
      return { nextAttendance: prevAttendance, appliedCount: 0 };
    }
    const holidayDates = getWeekdayDatesInRange(ev.startDate, ev.endDate);
    if (holidayDates.length === 0) {
      return { nextAttendance: prevAttendance, appliedCount: 0 };
    }

    const matchingStudents = prevStudents.filter(
      (s) => !s.archived && s.status !== 'Nonaktif' && doesCalendarEventApplyToStudent(ev, s)
    );
    if (matchingStudents.length === 0) {
      return { nextAttendance: prevAttendance, appliedCount: 0 };
    }

    const byStudentId = new Map(
      dedupeAttendanceRecords(prevAttendance).map((a) => [a.studentId, a])
    );
    const holidayStampMs = Date.now() + serverClockOffsetRef.current;
    let appliedCount = 0;

    for (const stu of matchingStudents) {
      const existing = byStudentId.get(stu.id);
      const baseWeeklyLog: Record<string, DayAttendanceEntry> = {
        ...(existing?.weeklyLog || {}),
      };
      let studentChanged = false;

      for (const iso of holidayDates) {
        const curEntry = baseWeeklyLog[iso];
        if (!curEntry || curEntry.status === 'Belum Absen') {
          baseWeeklyLog[iso] = {
            status: 'Libur',
            note: ev.title,
            updatedAtMs: holidayStampMs,
          };
          studentChanged = true;
        }
      }

      if (!studentChanged) continue;
      appliedCount += 1;

      if (existing) {
        const isActiveDate = holidayDates.includes(existing.date);
        byStudentId.set(stu.id, {
          ...existing,
          ...(isActiveDate && existing.status === 'Belum Absen'
            ? { status: 'Libur' as const, note: ev.title }
            : {}),
          weeklyLog: baseWeeklyLog,
        });
      } else {
        const firstDate = holidayDates[0];
        byStudentId.set(stu.id, {
          id: `att-${stu.id}`,
          unit: resolveRecordUnit(stu),
          studentId: stu.id,
          date: firstDate,
          status: 'Libur',
          note: ev.title,
          weeklyLog: baseWeeklyLog,
          monthlySummary: { hadir: 0, sakit: 0, izin: 0, alpa: 0 },
        });
      }
    }

    return {
      nextAttendance: appliedCount > 0 ? Array.from(byStudentId.values()) : prevAttendance,
      appliedCount,
    };
  };

  const addAcademicEvent = (
    payload: Omit<AcademicCalendarEvent, 'id' | 'createdAt' | 'createdBy'>,
    options?: {
      notifyUsers?: boolean;
      publishToAnnouncements?: boolean;
      syncHolidayToAttendance?: boolean;
    }
  ) => {
    if (
      !requireYayasanRole(
        ['admin', 'kepala_tpa', 'pembina'],
        'menambahkan agenda kalender akademik'
      )
    ) {
      return;
    }
    const cleanStart = payload.startDate || getTodayISO();
    const cleanEnd =
      payload.endDate && payload.endDate >= cleanStart ? payload.endDate : cleanStart;
    const creator =
      currentSessionRef.current?.fullName || 'Admin Cendekia Nusantara';
    const isHolidayFlag = Boolean(
      payload.isHoliday || payload.category === 'Libur & Tanggal Merah'
    );
    const newEvent: AcademicCalendarEvent = {
      id: `cal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      unit: payload.unit || 'ALL',
      title: payload.title.trim(),
      description: payload.description.trim(),
      startDate: cleanStart,
      endDate: cleanEnd,
      category: payload.category,
      academicYear: payload.academicYear || '2026/2027',
      semester: payload.semester,
      target: payload.target,
      location: payload.location?.trim() ? payload.location.trim() : undefined,
      isHoliday: isHolidayFlag,
      createdBy: creator,
      createdAt: getTodayISO(),
    };

    const shouldPublishAnnouncement = Boolean(options?.publishToAnnouncements);
    const shouldSyncHoliday = isHolidayFlag && options?.syncHolidayToAttendance !== false;

    const affectedDomains: DomainKey[] = ['academicCalendar'];
    if (shouldPublishAnnouncement) affectedDomains.push('announcements');
    if (shouldSyncHoliday) affectedDomains.push('attendance');

    let syncedHolidayStudents = 0;
    let linkedAnnouncementId: string | undefined;

    enqueuePendingCalendarUpsert(newEvent, creator);

    commitStateUpdate(affectedDomains, (prev) => {
      const nextCalendar = [...prev.academicCalendar, newEvent].sort((a, b) =>
        a.startDate.localeCompare(b.startDate)
      );

      let nextAnnouncements = prev.announcements;
      if (shouldPublishAnnouncement) {
        const dateRangeText =
          newEvent.startDate === newEvent.endDate
            ? formatDateID(newEvent.startDate)
            : `${formatDateID(newEvent.startDate)} s.d. ${formatDateID(newEvent.endDate)}`;
        const hijriText = formatHijriDateID(newEvent.startDate);
        const contentLines = [
          `Jadwal: ${dateRangeText}${hijriText ? ` (${hijriText})` : ''}`,
          `Kategori: ${newEvent.category}${newEvent.isHoliday ? ' · Hari Libur Sekolah' : ''}`,
          `Sasaran: ${newEvent.target}`,
          newEvent.location ? `Lokasi: ${newEvent.location}` : '',
          newEvent.description || '',
        ].filter(Boolean);
        const announcementTarget: Announcement['target'] =
          newEvent.target === 'Guru & Staf'
            ? 'Seluruh Guru'
            : newEvent.target === 'Wali Murid'
              ? 'Wali Murid'
              : 'Semua Wali & Guru';
        const linkedAnnouncement: Announcement = {
          id: `ann-cal-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          unit: newEvent.unit || 'ALL',
          title: `[Kalender Akademik] ${newEvent.title}`.slice(0, 200),
          content: contentLines.join('\n').slice(0, 4000),
          date: getTodayISO(),
          author: creator,
          target: announcementTarget,
          archived: false,
        };
        linkedAnnouncementId = linkedAnnouncement.id;
        enqueuePendingAnnouncementUpsert(linkedAnnouncement, creator);
        nextAnnouncements = [linkedAnnouncement, ...prev.announcements];
      }

      let nextAttendance = prev.attendance;
      if (shouldSyncHoliday) {
        const synced = applyHolidayEventToAttendanceList(
          prev.students,
          prev.attendance,
          newEvent
        );
        nextAttendance = synced.nextAttendance;
        syncedHolidayStudents = synced.appliedCount;
      }

      return {
        ...prev,
        academicCalendar: nextCalendar,
        announcements: nextAnnouncements,
        attendance: nextAttendance,
      };
    }, { flushMediaIdb: true });

    const syncNotes: string[] = [];
    if (shouldPublishAnnouncement) syncNotes.push('terbit di Pengumuman');
    if (syncedHolidayStudents > 0) {
      syncNotes.push(`${syncedHolidayStudents} absensi ditandai Libur`);
    }
    pushToast(
      'Agenda Kalender Ditambahkan',
      syncNotes.length > 0 ? `${newEvent.title} (${syncNotes.join(' · ')})` : newEvent.title,
      'teal'
    );

    if (options?.notifyUsers !== false) {
      const targetRoles: UserRole[] =
        newEvent.target === 'Wali Murid'
          ? ['wali', 'bendahara', 'bendahara_ra', 'bendahara_tpa', 'admin', 'kepala_tpa', 'pembina']
          : newEvent.target === 'Guru & Staf'
            ? ['guru', 'bendahara', 'bendahara_ra', 'bendahara_tpa', 'admin', 'kepala_tpa', 'pembina']
            : ['wali', 'guru', 'bendahara', 'bendahara_ra', 'bendahara_tpa', 'admin', 'kepala_tpa', 'pembina'];
      const targetClassGroups: ClassGroup[] = (ALL_CLASS_GROUPS as string[]).includes(
        newEvent.target
      )
        ? [newEvent.target as ClassGroup]
        : [];
      const dateLabel =
        newEvent.startDate === newEvent.endDate
          ? newEvent.startDate
          : `${newEvent.startDate} s.d. ${newEvent.endDate}`;

      emitCrossRoleNotification({
        id: linkedAnnouncementId ? `notif-ann-${linkedAnnouncementId}` : undefined,
        unit: newEvent.unit || 'ALL',
        title: `Kalender Akademik: ${newEvent.title}`,
        body: `${dateLabel} · ${newEvent.category}${newEvent.isHoliday ? ' (Hari Libur)' : ''}${newEvent.location ? ` · ${newEvent.location}` : ''}`,
        category: 'pengumuman',
        targetRoles,
        targetClassGroups: targetClassGroups.length > 0 ? targetClassGroups : undefined,
      });
    }
  };

  const updateAcademicEvent = (
    id: string,
    updates: Partial<Omit<AcademicCalendarEvent, 'id' | 'createdAt' | 'createdBy'>>
  ) => {
    if (
      !requireYayasanRole(
        ['admin', 'kepala_tpa', 'pembina'],
        'mengubah agenda kalender akademik'
      )
    ) {
      return;
    }

    const prevEvent = stateRef.current.academicCalendar.find((ev) => ev.id === id);
    const mergedHolidayFlag = Boolean(
      (updates.isHoliday ?? prevEvent?.isHoliday) ||
        (updates.category ?? prevEvent?.category) === 'Libur & Tanggal Merah'
    );
    const affectedDomains: DomainKey[] = mergedHolidayFlag
      ? ['academicCalendar', 'attendance']
      : ['academicCalendar'];

    commitStateUpdate(affectedDomains, (prev) => {
      let updatedEvent: AcademicCalendarEvent | null = null;
      const nextCalendar = prev.academicCalendar
        .map((ev) => {
          if (ev.id !== id) return ev;
          const nextStart = updates.startDate ?? ev.startDate;
          const rawEnd = updates.endDate ?? ev.endDate;
          const nextEnd = rawEnd >= nextStart ? rawEnd : nextStart;
          const nextObj: AcademicCalendarEvent = {
            ...ev,
            ...updates,
            title: updates.title !== undefined ? updates.title.trim() : ev.title,
            description:
              updates.description !== undefined ? updates.description.trim() : ev.description,
            location:
              updates.location !== undefined
                ? updates.location.trim() || undefined
                : ev.location,
            startDate: nextStart,
            endDate: nextEnd,
            isHoliday: Boolean(
              (updates.isHoliday ?? ev.isHoliday) ||
                (updates.category ?? ev.category) === 'Libur & Tanggal Merah'
            ),
          };
          updatedEvent = nextObj;
          return nextObj;
        })
        .sort((a, b) => a.startDate.localeCompare(b.startDate));

      if (updatedEvent) {
        enqueuePendingCalendarUpsert(
          updatedEvent,
          currentSessionRef.current?.fullName || 'Admin Cendekia Nusantara'
        );
      }

      let nextAttendance = prev.attendance;
      if (updatedEvent && isHolidayCalendarEvent(updatedEvent)) {
        nextAttendance = applyHolidayEventToAttendanceList(
          prev.students,
          prev.attendance,
          updatedEvent
        ).nextAttendance;
      }

      return {
        ...prev,
        academicCalendar: nextCalendar,
        attendance: nextAttendance,
      };
    }, { flushMediaIdb: true });
    pushToast(
      'Agenda Kalender Diperbarui',
      updates.title?.trim() || 'Perubahan agenda berhasil disimpan.',
      'teal'
    );
  };

  const deleteAcademicEvent = (id: string) => {
    if (
      !requireYayasanRole(
        ['admin', 'kepala_tpa', 'pembina'],
        'menghapus agenda kalender akademik'
      )
    ) {
      return;
    }
    rememberDeletedCalendarIds([id], true);
    enqueuePendingCalendarDelete(
      id,
      currentSessionRef.current?.fullName || 'Admin Cendekia Nusantara'
    );
    commitStateUpdate(
      ['academicCalendar'],
      (prev) => ({
        ...prev,
        academicCalendar: prev.academicCalendar.filter((ev) => ev.id !== id),
      }),
      { flushMediaIdb: true }
    );
    pushToast('Agenda Kalender Dihapus', undefined, 'amber');
  };

  const syncAcademicHolidayToAttendance = (eventId: string) => {
    if (
      !requireYayasanRole(
        ['admin', 'kepala_tpa', 'pembina'],
        'menyelaraskan hari libur kalender ke absensi'
      )
    ) {
      return;
    }
    const targetEv =
      stateRef.current.academicCalendar.find((ev) => ev.id === eventId) ||
      getNationalHolidayCalendarEventById(eventId);
    if (!targetEv || !isHolidayCalendarEvent(targetEv)) return;

    let appliedCount = 0;
    commitStateUpdate(['attendance'], (prev) => {
      const synced = applyHolidayEventToAttendanceList(
        prev.students,
        prev.attendance,
        targetEv
      );
      appliedCount = synced.appliedCount;
      return {
        ...prev,
        attendance: synced.nextAttendance,
      };
    });

    pushToast(
      'Hari Libur Diselaraskan ke Absensi',
      appliedCount > 0
        ? `${appliedCount} santri/murid otomatis ditandai Libur (${targetEv.title}).`
        : `Seluruh absensi pada tanggal ${targetEv.title} sudah terisi / selaras.`,
      'teal'
    );
  };

  const canSwitchYayasanRole = Boolean(
    currentSession?.authProvider === 'firebase-google' &&
      currentSession.email === 'admin@cendekianusantara.sch.id'
  );

  const applySessionContext = (session: AuthSession) => {
    explicitlyLoggedOutRef.current = false;
    const normalizedSession: AuthSession = {
      ...session,
      persistInBrowser: session.persistInBrowser !== false,
    };
    currentSessionRef.current = normalizedSession;
    setAuthChecking(false);
    setCurrentSession(normalizedSession);
    const nextPortal = derivePortalFromRole(normalizedSession.role);
    setPortalMode(nextPortal);
    if (
      normalizedSession.role === 'pembina' ||
      normalizedSession.role === 'bendahara' ||
      normalizedSession.role === 'bendahara_ra' ||
      normalizedSession.role === 'bendahara_tpa' ||
      normalizedSession.role === 'admin' ||
      normalizedSession.role === 'kepala_tpa'
    ) {
      setYayasanRole(normalizedSession.role);
    }
    if (normalizedSession.role === 'guru' && normalizedSession.classGroup) {
      setSelectedTeacherClass(normalizedSession.classGroup);
    }
    if (
      normalizedSession.role === 'wali' &&
      normalizedSession.studentIds &&
      normalizedSession.studentIds.length > 0
    ) {
      setSelectedChildId(normalizedSession.studentIds[0]);
    }
  };

  const loginWithCredentials = async (
    identifier: string,
    password: string,
    keepSignedIn = true
  ): Promise<{ ok: boolean; error?: string; needsFirebaseEmailProvider?: boolean }> => {
    const cleanId = normalizeIdentifier(identifier);
    if (!cleanId || !password) {
      return { ok: false, error: 'Masukkan username/email dan password terlebih dahulu.' };
    }

    // 1. Server-authoritative cross-device credential check
    const serverAuth = await apiLogin(identifier, password, keepSignedIn);
    if (serverAuth.ok && serverAuth.account) {
      if (serverAuth.accountsDirectory) {
        mergeDirectoryIntoAccounts(serverAuth.accountsDirectory);
      }
      const acc = serverAuth.account;
      const session: AuthSession = {
        accountId: acc.id,
        username: acc.username,
        email: acc.email,
        fullName: acc.fullName,
        role: acc.role,
        unit: acc.unit,
        teacherId: acc.teacherId,
        classGroup: acc.classGroup,
        studentIds: acc.studentIds,
        authProvider: 'password',
        loggedInAt: new Date().toISOString(),
        persistInBrowser: keepSignedIn,
      };
      applySessionContext(session);
      realtimeHandleRef.current?.reconnect();
      void hydrateFromServer();
      pushToast(`Selamat Datang, ${acc.fullName}`, `Masuk sebagai ${acc.role.toUpperCase()}`, 'teal');
      // Secondary Firebase Email/Password sign-in runs silently in the background so slow mobile
      // networks or Firestore latency never stall or fail credential login.
      if (acc.email && acc.email.includes('@')) {
        void signInFirebaseEmailPassword(acc.email, password, keepSignedIn)
          .then((fbUser) => {
            if (fbUser.emailVerified) {
              return syncVerifiedUserProfileToFirestore({
                user: fbUser,
                role: acc.role,
                displayName: acc.fullName,
                username: acc.username,
                classGroup: acc.classGroup,
              }).catch(() => undefined);
            }
            return undefined;
          })
          .catch(() => undefined);
      }
      return { ok: true };
    }

    if (!serverAuth.networkUnavailable && !cleanId.includes('@')) {
      return {
        ok: false,
        error:
          serverAuth.error ||
          'Akun atau password tidak ditemukan. Periksa username/email dan kata sandi Anda.',
      };
    }

    // 2. Offline PWA local fallback (only when server unreachable)
    if (serverAuth.networkUnavailable) {
      const activeAccounts =
        accounts.length > 0 ? accounts : await buildInitialAccounts();
      if (accounts.length === 0) {
        setAccounts(activeAccounts);
        setAccountsReady(true);
      }

      const matched = activeAccounts.find(
        (a) =>
          (normalizeIdentifier(a.username) === cleanId ||
            normalizeIdentifier(a.email) === cleanId) &&
          Boolean(a.passwordHash)
      );

      if (matched) {
        if (!matched.active) {
          return {
            ok: false,
            error:
              'Akun ini sedang dinonaktifkan oleh Admin RA. Silakan hubungi Admin Sekolah.',
          };
        }
        const valid = await verifyPassword(
          password,
          matched.passwordSalt,
          matched.passwordHash
        );
        if (!valid) {
          return {
            ok: false,
            error: 'Password tidak sesuai untuk akun tersebut. Periksa kembali kata sandi Anda.',
          };
        }

        const nowIso = new Date().toISOString();
        setAccounts((prev) =>
          prev.map((a) => (a.id === matched.id ? { ...a, lastLoginAt: nowIso } : a))
        );

        const session: AuthSession = {
          accountId: matched.id,
          username: matched.username,
          email: matched.email,
          fullName: matched.fullName,
          role: matched.role,
          teacherId: matched.teacherId,
          classGroup: matched.classGroup,
          studentIds: matched.studentIds,
          authProvider: 'password',
          loggedInAt: nowIso,
          persistInBrowser: keepSignedIn,
        };
        applySessionContext(session);
        pushToast(`Selamat Datang, ${matched.fullName}`, `Masuk sebagai ${matched.role.toUpperCase()} (Mode Offline)`, 'teal');
        return { ok: true };
      }
    }

    // 3. Fallback: try direct Firebase Email/Password login if user typed an email registered in Firebase Auth
    if (cleanId.includes('@')) {
      try {
        const fbUser = await signInFirebaseEmailPassword(cleanId, password, keepSignedIn);
        const derivedRole: UserRole =
          fbUser.email === 'admin@cendekianusantara.sch.id' ? 'admin' : 'wali';
        const displayName =
          fbUser.displayName || cleanId.split('@')[0] || 'Pengguna RA';
        let resolvedRole: UserRole = derivedRole;
        let resolvedClassGroup: ClassGroup | undefined;
        if (fbUser.emailVerified) {
          const syncRes = await syncVerifiedUserProfileToFirestore({
            user: fbUser,
            role: derivedRole,
            displayName,
            username: cleanId.split('@')[0],
          }).catch(() => undefined);
          if (syncRes) {
            resolvedRole = syncRes.resolvedRole;
            resolvedClassGroup = syncRes.resolvedClassGroup;
          }
        }
        const session: AuthSession = {
          accountId: `fb-${fbUser.uid}`,
          username: cleanId.split('@')[0],
          email: fbUser.email || cleanId,
          fullName: displayName,
          role: resolvedRole,
          classGroup: resolvedClassGroup,
          authProvider: 'firebase-email',
          firebaseUid: fbUser.uid,
          emailVerified: fbUser.emailVerified,
          loggedInAt: new Date().toISOString(),
          persistInBrowser: keepSignedIn,
        };
        const fbIdToken = await fbUser.getIdToken().catch(() => '');
        if (fbIdToken) {
          await apiRefreshSession({ firebaseIdToken: fbIdToken, keepSignedIn });
        }
        applySessionContext(session);
        realtimeHandleRef.current?.reconnect();
        void hydrateFromServer();
        pushToast(`Selamat Datang, ${displayName}`, 'Berhasil masuk via Akun Firebase', 'teal');
        return { ok: true };
      } catch (err) {
        const code = (err as { code?: string })?.code || '';
        if (code === 'auth/operation-not-allowed') {
          return {
            ok: false,
            needsFirebaseEmailProvider: true,
            error:
              'Login Email/Password Firebase belum diaktifkan di Firebase Console. Aktifkan di Authentication -> Sign-in method atau gunakan akun sekolah terdaftar.',
          };
        }
      }
    }

    return {
      ok: false,
      error:
        serverAuth.error ||
        'Akun atau password tidak ditemukan. Periksa username/email dan kata sandi Anda.',
    };
  };

  const loginWithWaliPin = async (
    phone: string,
    pin: string,
    keepSignedIn = true
  ): Promise<{ ok: boolean; error?: string }> => {
    const normalizedPhone = normalizeWhatsAppPhone(phone);
    const cleanPin = String(pin || '').replace(/\D/g, '').trim();
    if (!normalizedPhone || normalizedPhone.length < 9) {
      return { ok: false, error: 'Masukkan nomor WhatsApp Wali Murid yang valid (contoh: 0812...).' };
    }
    if (cleanPin.length !== 6) {
      return { ok: false, error: 'PIN harus terdiri dari 6 digit angka.' };
    }

    // 1. Verifikasi via server backend /api/auth/wali-pin agar sesi keamanan & SSE aktif secara resmi
    const res = await apiLoginWaliPin(normalizedPhone, cleanPin, keepSignedIn);
    if (res.ok && res.account) {
      const acc = res.account;
      const session: AuthSession = {
        accountId: acc.id,
        username: acc.username,
        email: acc.email,
        fullName: acc.fullName,
        role: 'wali',
        unit: acc.unit,
        studentIds: acc.studentIds,
        authProvider: 'wali-pin',
        loggedInAt: new Date().toISOString(),
        persistInBrowser: keepSignedIn,
        mustChangePin: Boolean(res.mustChangePin),
      };
      applySessionContext(session);
      realtimeHandleRef.current?.reconnect();
      void hydrateFromServer();
      pushToast(
        `Assalamu'alaikum, ${acc.fullName}`,
        `${acc.studentIds?.length || 1} profil ananda terhubung via WhatsApp ${normalizedPhone}.`,
        'teal'
      );
      return { ok: true };
    }

    if (!res.networkUnavailable) {
      return { ok: false, error: res.error || 'Nomor WhatsApp atau PIN 6 digit tidak sesuai.' };
    }

    return {
      ok: false,
      error:
        'Server autentikasi sedang tidak terjangkau. Periksa koneksi internet Anda lalu coba masuk kembali.',
    };
  };

  const describeStaffPortalLabel = (
    role: Exclude<UserRole, 'wali'>,
    unit: UnitFilterMode,
    classGroup?: ClassGroup
  ): string => {
    if (role === 'pembina') return 'Portal Pembina Yayasan';
    if (role === 'bendahara') return 'Portal Bendahara Yayasan';
    if (role === 'bendahara_ra') return 'Portal Bendahara RA (Khusus Keuangan RA)';
    if (role === 'bendahara_tpa') return 'Portal Bendahara TPA (Khusus Keuangan TPA)';
    if (role === 'kepala_tpa') return 'Portal Kepala TPA (Unit TPA)';
    if (role === 'admin') return 'Portal Admin / Kepala RA';
    if (role === 'staf') return 'Portal Staf & Karyawan Yayasan';
    return `Portal ${unit === 'TPA' ? 'Ustadz/Guru TPA' : 'Guru RA'}${classGroup ? ` (${classGroup})` : ''}`;
  };

  const resolveStaffUnitForRole = (
    role: Exclude<UserRole, 'wali'>,
    teacher: Pick<Teacher, 'unit' | 'classGroup'>,
    linkedAccountUnit?: UnitFilterMode
  ): UnitFilterMode => {
    if (role === 'guru') return resolveRecordUnit(teacher);
    if (role === 'staf') return 'ALL';
    if (role === 'kepala_tpa' || role === 'bendahara_tpa') return 'TPA';
    if (role === 'bendahara_ra') return 'RA';
    if (role === 'pembina') return 'ALL';
    if (linkedAccountUnit) return linkedAccountUnit;
    if (role === 'bendahara') {
      return teacher.classGroup === 'Bendahara RA'
        ? 'RA'
        : teacher.classGroup === 'Bendahara TPA'
          ? 'TPA'
          : 'ALL';
    }
    return teacher.classGroup === 'Admin' ? 'ALL' : resolveRecordUnit(teacher);
  };

  const loginWithGuruPin = async (
    phone: string,
    pin: string,
    keepSignedIn = true
  ): Promise<{ ok: boolean; error?: string }> => {
    const normalizedPhone = normalizeWhatsAppPhone(phone);
    const cleanPin = String(pin || '').replace(/\D/g, '').trim();
    if (!normalizedPhone || normalizedPhone.length < 9) {
      return {
        ok: false,
        error: 'Masukkan nomor WhatsApp terdaftar yang valid (contoh: 0812...).',
      };
    }
    if (cleanPin.length !== 6) {
      return { ok: false, error: 'PIN login harus terdiri dari 6 digit angka.' };
    }

    const res = await apiLoginGuruPin(normalizedPhone, cleanPin, keepSignedIn);
    if (res.ok && res.account) {
      const acc = res.account;
      const resolvedRole: Exclude<UserRole, 'wali'> =
        acc.role !== 'wali' ? acc.role : res.teacher?.portalRole || 'guru';
      const fallbackTeacherUnit: SchoolUnit =
        res.teacher?.unit || (acc.unit === 'TPA' ? 'TPA' : 'RA');
      const resolvedUnit: UnitFilterMode =
        resolvedRole === 'kepala_tpa' || resolvedRole === 'bendahara_tpa'
          ? 'TPA'
          : resolvedRole === 'bendahara_ra'
            ? 'RA'
            : acc.unit ||
              (resolvedRole === 'pembina' ||
              resolvedRole === 'bendahara' ||
              resolvedRole === 'staf'
                ? 'ALL'
                : fallbackTeacherUnit);
      const resolvedClass: ClassGroup | undefined =
        resolvedRole === 'guru'
          ? res.teacher?.classGroup ||
            acc.classGroup ||
            getDefaultClassGroupForUnit(fallbackTeacherUnit)
          : undefined;
      const session: AuthSession = {
        accountId: acc.id,
        username: acc.username,
        email: acc.email,
        fullName: acc.fullName,
        role: resolvedRole,
        unit: resolvedUnit,
        teacherId: res.teacher?.id || acc.teacherId,
        classGroup: resolvedClass,
        authProvider: 'guru-pin',
        loggedInAt: new Date().toISOString(),
        persistInBrowser: keepSignedIn,
        mustChangePin: Boolean(res.mustChangePin),
      };
      applySessionContext(session);
      realtimeHandleRef.current?.reconnect();
      void hydrateFromServer();
      if (
        resolvedRole === 'admin' ||
        resolvedRole === 'pembina' ||
        resolvedRole === 'kepala_tpa'
      ) {
        void fetchAdminAccountsDirectory().then((dir) => {
          if (dir) mergeDirectoryIntoAccounts(dir);
        });
      }
      pushToast(
        `Assalamu'alaikum, ${acc.fullName}`,
        `Masuk otomatis ke ${describeStaffPortalLabel(resolvedRole, resolvedUnit, resolvedClass)}.`,
        'teal'
      );
      return { ok: true };
    }

    if (!res.networkUnavailable) {
      return {
        ok: false,
        error: res.error || 'Nomor WhatsApp atau PIN 6 digit tidak sesuai.',
      };
    }

    return {
      ok: false,
      error:
        'Server autentikasi sedang tidak terjangkau. Periksa koneksi internet Anda lalu coba masuk kembali.',
    };
  };

  const loginDemoRole = (role: UserRole, preferredUnit?: SchoolUnit) => {
    explicitlyLoggedOutRef.current = false;
    const activeState = loadDemoWorkspaceState();
    stateRef.current = activeState;
    setState(activeState);

    const demoAccounts = accountsRef.current.length > 0 ? accountsRef.current : INITIAL_ACCOUNTS;
    if (accountsRef.current.length === 0) {
      accountsRef.current = demoAccounts;
      setAccounts(demoAccounts);
      setAccountsReady(true);
    }

    let picked =
      role === 'guru' && preferredUnit === 'TPA'
        ? demoAccounts.find((a) => a.id === 'acc-cn-guru-tpa')
        : role === 'guru'
          ? demoAccounts.find((a) => a.id === 'acc-cn-guru-ra')
          : role === 'wali'
            ? demoAccounts.find((a) => a.id === 'acc-cn-wali')
            : role === 'bendahara' || role === 'bendahara_ra' || role === 'bendahara_tpa'
              ? demoAccounts.find((a) => a.id === 'acc-cn-bendahara')
              : demoAccounts.find((a) => a.id === 'acc-cn-admin');

    if (!picked) {
      picked = INITIAL_ACCOUNTS[0];
    }

    const effectiveRole: UserRole =
      role === 'pembina' ||
      role === 'admin' ||
      role === 'bendahara' ||
      role === 'bendahara_ra' ||
      role === 'bendahara_tpa' ||
      role === 'kepala_tpa' ||
      role === 'guru' ||
      role === 'staf' ||
      role === 'wali'
        ? role
        : picked.role;

    const nowIso = new Date().toISOString();
    const session: AuthSession = {
      accountId: picked.id,
      username: picked.username,
      email: picked.email,
      fullName: picked.fullName,
      role: effectiveRole,
      unit: preferredUnit || picked.unit || 'ALL',
      classGroup: picked.classGroup,
      studentIds: picked.studentIds,
      teacherId: picked.teacherId,
      authProvider: 'password',
      persistInBrowser: true,
      loggedInAt: nowIso,
    };

    setServerAuthToken(`demo-token-${picked.id}`);
    currentSessionRef.current = session;
    setCurrentSession(session);
    setAuthChecking(false);
    setPortalMode(derivePortalFromRole(effectiveRole));

    if (
      effectiveRole === 'pembina' ||
      effectiveRole === 'admin' ||
      effectiveRole === 'bendahara' ||
      effectiveRole === 'bendahara_ra' ||
      effectiveRole === 'bendahara_tpa' ||
      effectiveRole === 'kepala_tpa'
    ) {
      setYayasanRole(effectiveRole);
    }
    if (effectiveRole === 'guru' && session.classGroup) {
      setSelectedTeacherClass(session.classGroup);
    }
    if (effectiveRole === 'wali' && session.studentIds && session.studentIds.length > 0) {
      setSelectedChildId(session.studentIds[0]);
    }

    const roleDisplay =
      effectiveRole === 'wali'
        ? 'Wali Murid (Bpk. Ahmad Pratama)'
        : effectiveRole === 'guru'
          ? preferredUnit === 'TPA'
            ? 'Ustadz TPA (Ustadz Fauzan Hakim)'
            : 'Guru RA (Ustadzah Nurul Hidayah)'
          : effectiveRole === 'bendahara'
            ? 'Bendahara Yayasan'
            : 'Admin Yayasan & Sekolah';

    pushToast(
      `Masuk Mode Demo · ${roleDisplay}`,
      'Seluruh data bersifat simulasi & tersimpan lokal di browser Anda.',
      'teal'
    );
  };

  const completeGoogleSignInWithUser = async (
    fbUser: {
      uid: string;
      email: string | null;
      displayName: string | null;
      emailVerified: boolean;
      getIdToken: (forceRefresh?: boolean) => Promise<string>;
    },
    keepSignedIn = true
  ): Promise<{ ok: boolean; error?: string }> => {
    const email = normalizeIdentifier(fbUser.email || '');
    if (!email) {
      return { ok: false, error: 'Akun Google tidak memiliki alamat email yang valid.' };
    }
    let fbIdToken = await fbUser.getIdToken().catch(() => '');
    let serverLookup = await apiGoogleLookup(email, fbIdToken, keepSignedIn);

    // Retry once with a force-refreshed Firebase ID token if a transient server/JWKS hiccup occurred
    if (
      !serverLookup.allowed &&
      !serverLookup.error?.includes('belum terdaftar') &&
      !serverLookup.error?.includes('dinonaktifkan')
    ) {
      const freshToken = await fbUser.getIdToken(true).catch(() => fbIdToken);
      if (freshToken) {
        fbIdToken = freshToken;
        serverLookup = await apiGoogleLookup(email, fbIdToken, keepSignedIn);
      }
    }

    const withSoftTimeout = <T,>(promise: Promise<T>, fallback: T, ms = 4000): Promise<T> =>
      Promise.race([
        promise.catch(() => fallback),
        new Promise<T>((resolve) => window.setTimeout(() => resolve(fallback), ms)),
      ]);

    const isBootstrappedAdmin = email === BOOTSTRAPPED_ADMIN_EMAIL;
    let bootstrapExists: boolean | null = null;
    let firestoreStaff: Awaited<ReturnType<typeof lookupStaffByEmailFirestore>> = null;

    // Fast path: if the Express server already verified & matched this staff account,
    // skip blocking Firestore lookups so mobile PWA login completes in ~200ms instead of 10-20s!
    if (!serverLookup.allowed && !isBootstrappedAdmin) {
      const [bootRes, fsStaff] = await Promise.all([
        withSoftTimeout(isStaffBootstrapInitializedFirestore(), null, 4000),
        withSoftTimeout(lookupStaffByEmailFirestore(email), null, 4000),
      ]);
      bootstrapExists = bootRes;
      firestoreStaff = fsStaff;
    }

    const localMatched = accountsRef.current.find(
      (a) => normalizeIdentifier(a.email) === email
    );
    const isFirstBootstrapLogin = bootstrapExists === false;
    const matched =
      serverLookup.account ||
      firestoreStaff ||
      (serverLookup.networkUnavailable ? localMatched : null);

    if (!matched && !isBootstrappedAdmin && !isFirstBootstrapLogin) {
      await signOutFirebase().catch(() => undefined);
      return {
        ok: false,
        error:
          serverLookup.error ||
          `Akses Ditolak: Email Google (${email}) belum terdaftar di Mode Demo Yayasan Cendekia Nusantara. Silakan gunakan tombol Akses Cepat 1-Klik.`,
      };
    }

    if (matched && !matched.active) {
      await signOutFirebase().catch(() => undefined);
      return {
        ok: false,
        error: 'Akses Ditolak: Akun Anda sedang dinonaktifkan oleh Admin RA.',
      };
    }

    if (!serverLookup.allowed && fbIdToken) {
      await apiRefreshSession({ firebaseIdToken: fbIdToken, keepSignedIn });
    }

    const finalRole: UserRole =
      isBootstrappedAdmin || isFirstBootstrapLogin ? 'admin' : matched?.role || 'admin';
    const fullName =
      matched?.fullName || fbUser.displayName || email.split('@')[0] || 'Pengguna RA';
    const username = matched?.username || email.split('@')[0] || fbUser.uid.slice(0, 8);

    const resolvedUnit: UnitFilterMode =
      finalRole === 'kepala_tpa' || finalRole === 'bendahara_tpa'
        ? 'TPA'
        : finalRole === 'bendahara_ra'
          ? 'RA'
          : matched?.unit ||
            (finalRole === 'pembina' ||
            finalRole === 'bendahara' ||
            finalRole === 'staf' ||
            isBootstrappedAdmin
              ? 'ALL'
              : 'RA');

    const session: AuthSession = {
      accountId: matched?.id || `fb-${fbUser.uid}`,
      username,
      email: fbUser.email || email,
      fullName,
      role: finalRole,
      unit: resolvedUnit,
      teacherId: matched?.teacherId,
      classGroup: matched?.classGroup,
      studentIds: matched?.studentIds,
      authProvider: 'firebase-google',
      firebaseUid: fbUser.uid,
      emailVerified: fbUser.emailVerified,
      loggedInAt: new Date().toISOString(),
      persistInBrowser: keepSignedIn,
    };

    applySessionContext(session);
    realtimeHandleRef.current?.reconnect();
    void hydrateFromServer();

    // Sync profile to Firestore & fetch admin directory in the background (never block mobile login!)
    void syncVerifiedUserProfileToFirestore({
      user: fbUser as Parameters<typeof syncVerifiedUserProfileToFirestore>[0]['user'],
      role: finalRole,
      displayName: fullName,
      username,
      classGroup: matched?.classGroup,
    }).catch(() => undefined);

    if (finalRole === 'admin' || finalRole === 'pembina' || finalRole === 'kepala_tpa') {
      void fetchAdminAccountsDirectory()
        .then((dir) => {
          if (dir) mergeDirectoryIntoAccounts(dir);
        })
        .catch(() => undefined);
    }

    const roleToastName =
      finalRole === 'kepala_tpa'
        ? 'KEPALA TPA'
        : finalRole === 'bendahara_ra'
          ? 'BENDAHARA RA'
          : finalRole === 'bendahara_tpa'
            ? 'BENDAHARA TPA'
            : finalRole === 'staf'
              ? 'STAF & KARYAWAN'
              : finalRole.toUpperCase();
    pushToast(
      `Selamat Datang, ${session.fullName}`,
      isFirstBootstrapLogin
        ? 'Email pertama otomatis terdaftar sebagai Admin / Pembina Yayasan.'
        : `Diarahkan otomatis ke portal ${roleToastName}`,
      'teal'
    );
    return { ok: true };
  };

  // Complete mobile PWA Google Sign-In automatically when returning from signInWithRedirect
  const googleRedirectHandledRef = useRef(false);
  useEffect(() => {
    if (googleRedirectHandledRef.current) return;
    googleRedirectHandledRef.current = true;
    void consumeFirebaseGoogleRedirectResult().then((redirectUser) => {
      if (redirectUser && !currentSessionRef.current) {
        void completeGoogleSignInWithUser(redirectUser, true);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loginWithGoogle = async (
    keepSignedIn = true
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const fbUser = await signInFirebaseGoogle(keepSignedIn);
      return await completeGoogleSignInWithUser(fbUser, keepSignedIn);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      const msg = err instanceof Error ? err.message : '';
      if (code === 'auth/redirect-started') {
        return { ok: true };
      }
      if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed-by-user')) {
        return {
          ok: false,
          error: 'Jendela login Google ditutup sebelum selesai. Silakan ketuk tombol Google sekali lagi.',
        };
      }
      if (code === 'auth/popup-blocked' || msg.includes('popup-blocked')) {
        return {
          ok: false,
          error: 'Popup login Google diblokir browser. Izinkan popup atau gunakan login No. WA & PIN.',
        };
      }
      if (code === 'auth/cancelled-popup-request') {
        return {
          ok: false,
          error: 'Permintaan login sebelumnya masih berjalan. Tunggu sebentar lalu ketuk sekali lagi.',
        };
      }
      if (code === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain')) {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'domain ini';
        return {
          ok: false,
          error: `Domain "${host}" belum didaftarkan di Firebase Auth (Authorized Domains). Tambahkan domain tersebut di Firebase Console → Authentication → Settings → Authorized domains.`,
        };
      }
      if (code === 'auth/network-request-failed') {
        return {
          ok: false,
          error: 'Koneksi internet sedang tidak stabil. Periksa jaringan lalu coba masuk kembali.',
        };
      }
      return { ok: false, error: 'Gagal masuk dengan akun Google. Silakan coba lagi.' };
    }
  };

  const registerWaliAccount = async (payload: {
    username: string;
    email: string;
    fullName: string;
    password: string;
    childNis?: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    const serverRes = await apiRegisterWali(payload);
    if (serverRes.ok && serverRes.account) {
      if (serverRes.accountsDirectory) {
        mergeDirectoryIntoAccounts(serverRes.accountsDirectory);
      }
      const acc = serverRes.account;
      applySessionContext({
        accountId: acc.id,
        username: acc.username,
        email: acc.email,
        fullName: acc.fullName,
        role: 'wali',
        studentIds: acc.studentIds,
        authProvider: 'password',
        loggedInAt: new Date().toISOString(),
      });
      realtimeHandleRef.current?.reconnect();
      void hydrateFromServer();
      pushToast('Akun Wali Murid Terdaftar', `Selamat datang, ${acc.fullName}`, 'teal');
      return { ok: true };
    }

    if (!serverRes.networkUnavailable) {
      return { ok: false, error: serverRes.error || 'Gagal mendaftar akun Wali Murid.' };
    }

    const cleanUsername = normalizeIdentifier(payload.username).replace(/[^a-z0-9._-]/g, '');
    const cleanEmail = normalizeIdentifier(payload.email);
    const fullName = payload.fullName.trim();
    if (cleanUsername.length < 3) {
      return { ok: false, error: 'Username minimal 3 karakter (huruf, angka, titik, atau strip).' };
    }
    if (!cleanEmail.includes('@')) {
      return { ok: false, error: 'Masukkan alamat email yang valid.' };
    }
    if (!fullName) {
      return { ok: false, error: 'Nama lengkap Ayah/Bunda wajib diisi.' };
    }
    if (payload.password.length < 6) {
      return { ok: false, error: 'Password minimal 6 karakter.' };
    }

    const exists = accounts.some(
      (a) =>
        normalizeIdentifier(a.username) === cleanUsername ||
        normalizeIdentifier(a.email) === cleanEmail
    );
    if (exists) {
      return { ok: false, error: 'Username atau email sudah terdaftar.' };
    }

    const linkedStudentIds: string[] = [];
    if (payload.childNis?.trim()) {
      const foundChild = state.students.find(
        (s) => s.nis.trim() === payload.childNis!.trim()
      );
      if (!foundChild) {
        return {
          ok: false,
          error: `NIS santri "${payload.childNis.trim()}" tidak ditemukan. Kosongkan NIS atau periksa nomor NIS ananda.`,
        };
      }
      linkedStudentIds.push(foundChild.id);
    }

    const salt = generateSalt();
    const passwordHash = await hashPassword(payload.password, salt);
    const nowIso = new Date().toISOString();
    const newAccount: UserAccount = {
      id: `acc-wali-${Date.now()}`,
      username: cleanUsername,
      email: cleanEmail,
      fullName,
      role: 'wali',
      studentIds: linkedStudentIds,
      passwordSalt: salt,
      passwordHash,
      active: true,
      createdAt: nowIso,
      lastLoginAt: nowIso,
    };

    setAccounts((prev) => [...prev, newAccount]);
    applySessionContext({
      accountId: newAccount.id,
      username: newAccount.username,
      email: newAccount.email,
      fullName: newAccount.fullName,
      role: 'wali',
      studentIds: newAccount.studentIds,
      authProvider: 'password',
      loggedInAt: nowIso,
    });
    pushToast('Akun Wali Murid Terdaftar', `Selamat datang, ${fullName}`, 'teal');
    return { ok: true };
  };

  const logout = async () => {
    explicitlyLoggedOutRef.current = true;
    const prevAccountId = currentSession?.accountId;
    realtimeHandleRef.current?.disconnectStream();
    if (prevAccountId) {
      void unsubscribeDevicePushOnLogout(prevAccountId);
    }
    await apiLogout();
    try {
      await signOutFirebase();
    } catch {
      // ignore firebase signout errors
    }
    await resetWorkspaceMemoryOnUnauth();
    pushToast('Berhasil Keluar', 'Seluruh sesi telah dihapus. Anda diarahkan ke Portal Login.', 'sky');
  };

  const changeOwnPassword = async (
    currentPassword: string,
    newPassword: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!currentSession) {
      return { ok: false, error: 'Sesi login tidak ditemukan.' };
    }
    if (newPassword.length < 6) {
      return { ok: false, error: 'Password baru minimal 6 karakter.' };
    }

    const serverRes = await apiChangePassword({
      accountId: currentSession.accountId,
      currentPassword,
      newPassword,
    });
    if (serverRes.ok) {
      pushToast('Password Diperbarui', 'Kata sandi baru berhasil disimpan lintas perangkat.', 'teal');
      return { ok: true };
    }
    if (!serverRes.networkUnavailable) {
      return { ok: false, error: serverRes.error || 'Gagal mengganti password.' };
    }

    const target = accounts.find((a) => a.id === currentSession.accountId);
    if (!target) {
      return {
        ok: false,
        error: 'Akun Google dikelola langsung melalui keamanan akun Google Anda.',
      };
    }
    const valid = await verifyPassword(
      currentPassword,
      target.passwordSalt,
      target.passwordHash
    );
    if (!valid) {
      return { ok: false, error: 'Password lama tidak sesuai.' };
    }
    const nextSalt = generateSalt();
    const nextHash = await hashPassword(newPassword, nextSalt);
    setAccounts((prev) =>
      prev.map((a) =>
        a.id === target.id
          ? { ...a, passwordSalt: nextSalt, passwordHash: nextHash }
          : a
      )
    );
    pushToast('Password Diperbarui', 'Kata sandi baru berhasil disimpan.', 'teal');
    return { ok: true };
  };

  const changeOwnPin = async (
    currentPin: string,
    newPin: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!currentSession) {
      return { ok: false, error: 'Sesi login tidak ditemukan.' };
    }

    const cleanCurrentPin = String(currentPin || '').replace(/\D/g, '').trim();
    const cleanNewPin = String(newPin || '').replace(/\D/g, '').trim();
    if (!/^\d{6}$/.test(cleanCurrentPin)) {
      return { ok: false, error: 'PIN lama harus terdiri dari 6 digit angka.' };
    }
    if (!/^\d{6}$/.test(cleanNewPin)) {
      return { ok: false, error: 'PIN baru harus terdiri dari 6 digit angka.' };
    }
    if (cleanCurrentPin === cleanNewPin) {
      return { ok: false, error: 'PIN baru harus berbeda dari PIN lama.' };
    }
    if (isWeakPin(cleanNewPin)) {
      return {
        ok: false,
        error:
          'PIN baru terlalu mudah ditebak (hindari angka berulang/berurutan seperti 112233, 123456, 000000). Gunakan kombinasi 6 digit pribadi.',
      };
    }

    if (currentSession.role === 'wali') {
      const sessionStudentIds = currentSession.studentIds || [];
      const firstMatchedChild = stateRef.current.students.find(
        (s) => !s.archived && s.status === 'Aktif' && sessionStudentIds.includes(s.id)
      );
      const phoneHint =
        normalizeWhatsAppPhone(firstMatchedChild?.parentPhone || '') ||
        normalizeWhatsAppPhone(currentSession.username || '');

      const res = await apiChangePin({
        role: 'wali',
        studentIds: sessionStudentIds,
        phone: phoneHint || undefined,
        currentPin: cleanCurrentPin,
        newPin: cleanNewPin,
      });

      if (res.ok && res.students) {
        const pinUpdatedAtMs = Date.now() + serverClockOffsetRef.current;
        applyRemoteDomain('students', res.students, 'supabase', {
          updatedAtMs: pinUpdatedAtMs,
        });
        if (currentSession.mustChangePin) {
          applySessionContext({ ...currentSession, mustChangePin: false });
        }
        pushToast(
          'PIN Berhasil Diperbarui',
          'PIN 6 digit baru Anda sudah aktif dan tersimpan aman secara terenkripsi.',
          'teal'
        );
        return { ok: true };
      }

      if (!res.networkUnavailable) {
        return { ok: false, error: res.error || 'Gagal mengganti PIN Wali Murid.' };
      }

      return {
        ok: false,
        error: 'Server autentikasi sedang tidak terjangkau. Periksa koneksi internet Anda lalu coba lagi.',
      };
    }

    // Guru / Ustadz / Staff dengan profil guru aktif
    const sessionPhone = normalizeWhatsAppPhone(currentSession.username || '');
    const matchedTeacher =
      (currentSession.teacherId
        ? stateRef.current.teachers.find(
            (t) => t.id === currentSession.teacherId && t.status === 'Aktif'
          )
        : undefined) ||
      (sessionPhone.length >= 9
        ? stateRef.current.teachers.find(
            (t) => t.status === 'Aktif' && normalizeWhatsAppPhone(t.phone) === sessionPhone
          )
        : undefined) ||
      stateRef.current.teachers.find(
        (t) =>
          t.status === 'Aktif' &&
          t.name.trim().toLowerCase() === currentSession.fullName.trim().toLowerCase()
      );

    const teacherId = matchedTeacher?.id || currentSession.teacherId;
    const phoneHint = normalizeWhatsAppPhone(matchedTeacher?.phone || '') || sessionPhone;
    if (!teacherId && phoneHint.length < 9) {
      return {
        ok: false,
        error: 'Profil guru/ustadz tidak tertaut pada akun ini. Hubungi Admin Yayasan.',
      };
    }

    const res = await apiChangePin({
      role: 'guru',
      teacherId,
      phone: phoneHint || undefined,
      currentPin: cleanCurrentPin,
      newPin: cleanNewPin,
    });

    if (res.ok && res.teachers) {
      const pinUpdatedAtMs = Date.now() + serverClockOffsetRef.current;
      applyRemoteDomain('teachers', res.teachers, 'supabase', {
        updatedAtMs: pinUpdatedAtMs,
      });
      if (currentSession.mustChangePin) {
        applySessionContext({ ...currentSession, mustChangePin: false });
      }
      pushToast(
        'PIN Berhasil Diperbarui',
        'PIN 6 digit baru Anda sudah aktif dan tersimpan aman secara terenkripsi.',
        'teal'
      );
      return { ok: true };
    }

    if (!res.networkUnavailable) {
      return { ok: false, error: res.error || 'Gagal mengganti PIN Guru.' };
    }

    return {
      ok: false,
      error: 'Server autentikasi sedang tidak terjangkau. Periksa koneksi internet Anda lalu coba lagi.',
    };
  };

  const createUserAccount = async (payload: {
    username: string;
    email: string;
    fullName: string;
    role: UserRole;
    password: string;
    classGroup?: ClassGroup;
    studentIds?: string[];
    teacherId?: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    if (!requireYayasanRole(['admin', 'pembina'], 'membuat akun pengguna baru')) {
      return { ok: false, error: 'Hanya Admin atau Pembina Yayasan yang dapat membuat akun pengguna.' };
    }

    let resolvedStudentIds = payload.studentIds;
    if (payload.role === 'wali' && (!resolvedStudentIds || resolvedStudentIds.length === 0)) {
      const phoneFromUser = normalizeWhatsAppPhone(payload.username);
      if (phoneFromUser.length >= 9) {
        const autoMatched = stateRef.current.students
          .filter(
            (s) =>
              !s.archived &&
              s.status !== 'Nonaktif' &&
              normalizeWhatsAppPhone(s.parentPhone) === phoneFromUser
          )
          .map((s) => s.id);
        if (autoMatched.length > 0) {
          resolvedStudentIds = autoMatched;
        }
      }
    }

    const effectivePayload = {
      ...payload,
      ...(payload.role === 'wali' ? { studentIds: resolvedStudentIds || [] } : {}),
    };

    inFlightAccountsWriteRef.current += 1;
    lastLocalAccountsMutationMsRef.current = Date.now();
    let serverRes: Awaited<ReturnType<typeof apiCreateAccount>>;
    try {
      serverRes = await apiCreateAccount(effectivePayload);
    } finally {
      inFlightAccountsWriteRef.current = Math.max(0, inFlightAccountsWriteRef.current - 1);
    }

    if (serverRes.ok && serverRes.accountsDirectory) {
      serverAccountsUpdatedAtRef.current =
        serverRes.accountsUpdatedAt || new Date().toISOString();
      mergeDirectoryIntoAccounts(serverRes.accountsDirectory);
      realtimeHandleRef.current?.broadcastAccounts(serverRes.accountsDirectory);
      void writeAccountsDirectoryToSupabase(
        accountsRef.current,
        currentSessionRef.current?.fullName || 'Admin Yayasan',
        { userInitiated: true }
      ).then((supaAccRes) => {
        if (!supaAccRes.ok && !supaAccRes.skipped) {
          pendingUserSupabaseAccountsWriteRef.current = {
            actorLabel: currentSessionRef.current?.fullName || 'Admin Yayasan',
          };
        }
      });
      if (firebaseSyncRef.current.isAdmin && firebaseSyncRef.current.uid) {
        inFlightAccountsWriteRef.current += 1;
        void syncAccountsAndInvitesToFirestore(
          accountsRef.current,
          firebaseSyncRef.current.uid
        )
          .then(() => {
            cloudAccountsUpdatedAtRef.current = Math.max(
              cloudAccountsUpdatedAtRef.current,
              Date.now()
            );
          })
          .catch((err) => {
            console.error('Gagal menyinkronkan akun baru ke Firestore:', err);
            notifySyncFailure('Akun baru tersimpan di server, namun gagal menyinkronkan ke Cloud.');
          })
          .finally(() => {
            inFlightAccountsWriteRef.current = Math.max(
              0,
              inFlightAccountsWriteRef.current - 1
            );
          });
      }
      pushToast(
        'Akun Pengguna Dibuat',
        `${payload.fullName.trim()} (@${normalizeIdentifier(payload.username)})`,
        'teal'
      );
      emitCrossRoleNotification({
        title: 'Penambahan Akun Pengguna Baru',
        body: `Admin menambahkan akun ${payload.fullName.trim()} (${payload.role.toUpperCase()}).`,
        category: 'datamaster',
        targetRoles: ['guru', 'admin', 'bendahara', 'pembina'],
      });
      return { ok: true };
    }
    if (!serverRes.networkUnavailable) {
      return { ok: false, error: serverRes.error || 'Gagal membuat akun pengguna.' };
    }

    const cleanUsername = normalizeIdentifier(payload.username).replace(/[^a-z0-9._-]/g, '');
    const cleanEmail = normalizeIdentifier(payload.email);
    const fullName = payload.fullName.trim();
    if (cleanUsername.length < 3) {
      return { ok: false, error: 'Username minimal 3 karakter.' };
    }
    if (!cleanEmail.includes('@')) {
      return { ok: false, error: 'Masukkan email yang valid.' };
    }
    if (!fullName) {
      return { ok: false, error: 'Nama lengkap wajib diisi.' };
    }
    if (payload.password.length < 6) {
      return { ok: false, error: 'Password minimal 6 karakter.' };
    }
    const duplicate = accounts.some(
      (a) =>
        normalizeIdentifier(a.username) === cleanUsername ||
        normalizeIdentifier(a.email) === cleanEmail
    );
    if (duplicate) {
      return { ok: false, error: 'Username atau email sudah digunakan oleh akun lain.' };
    }

    const salt = generateSalt();
    const passwordHash = await hashPassword(payload.password, salt);
    const newAccount: UserAccount = {
      id: `acc-${payload.role}-${Date.now()}`,
      username: cleanUsername,
      email: cleanEmail,
      fullName,
      role: payload.role,
      classGroup: payload.role === 'guru' ? payload.classGroup || 'RA B1' : undefined,
      studentIds: payload.role === 'wali' ? payload.studentIds || [] : undefined,
      teacherId: payload.teacherId,
      passwordSalt: salt,
      passwordHash,
      active: true,
      createdAt: new Date().toISOString(),
    };
    setAccounts((prev) => {
      const next = [...prev, newAccount];
      accountsRef.current = next;
      return next;
    });
    void writeAccountsDirectoryToSupabase(
      accountsRef.current,
      currentSessionRef.current?.fullName || 'Admin Yayasan',
      { userInitiated: true }
    ).then((supaAccRes) => {
      if (!supaAccRes.ok && !supaAccRes.skipped) {
        pendingUserSupabaseAccountsWriteRef.current = {
          actorLabel: currentSessionRef.current?.fullName || 'Admin Yayasan',
        };
      }
    });
    if (firebaseSyncRef.current.isAdmin && firebaseSyncRef.current.uid) {
      void syncAccountsAndInvitesToFirestore(
        accountsRef.current,
        firebaseSyncRef.current.uid
      ).catch((err) => {
        console.error('Gagal menyinkronkan akun baru ke Firestore:', err);
        notifySyncFailure('Akun baru tersimpan lokal, namun gagal menyinkronkan ke Cloud.');
      });
    }
    pushToast('Akun Pengguna Dibuat', `${fullName} (@${cleanUsername})`, 'teal');
    emitCrossRoleNotification({
      title: 'Penambahan Akun Pengguna Baru',
      body: `Admin menambahkan akun ${fullName} (${payload.role.toUpperCase()}).`,
      category: 'datamaster',
      targetRoles: ['guru', 'admin', 'bendahara', 'pembina'],
    });
    return { ok: true };
  };

  const updateUserAccount = (
    accountId: string,
    updates: Partial<
      Pick<
        UserAccount,
        'fullName' | 'email' | 'role' | 'classGroup' | 'studentIds' | 'teacherId' | 'active'
      >
    >
  ) => {
    if (!requireYayasanRole(['admin', 'pembina'], 'mengubah data akun pengguna')) {
      return;
    }
    if (currentSession?.accountId === accountId && updates.active === false) {
      pushToast('Tidak Dapat Menonaktifkan', 'Anda tidak dapat menonaktifkan akun yang sedang dipakai.', 'amber');
      return;
    }

    const existing = accountsRef.current.find((a) => a.id === accountId);
    const livingTeacherIds = new Set(stateRef.current.teachers.map((t) => t.id));
    const claimedByOtherAccount = new Set(
      accountsRef.current
        .filter((a) => a.id !== accountId && a.teacherId && livingTeacherIds.has(a.teacherId))
        .map((a) => a.teacherId as string)
    );
    const exactNameMatchTeacher =
      existing && existing.role !== 'wali'
        ? stateRef.current.teachers.find(
            (t) =>
              !claimedByOtherAccount.has(t.id) &&
              t.name.trim().toLowerCase() === existing.fullName.trim().toLowerCase()
          )
        : undefined;
    const validExistingTeacherId =
      existing?.teacherId && livingTeacherIds.has(existing.teacherId)
        ? existing.teacherId
        : undefined;
    const linkedTeacherId =
      updates.teacherId ?? validExistingTeacherId ?? exactNameMatchTeacher?.id;

    const effectiveUpdates =
      linkedTeacherId && linkedTeacherId !== existing?.teacherId
        ? { ...updates, teacherId: linkedTeacherId }
        : updates;

    setAccounts((prev) => {
      const next = prev.map((a) => (a.id === accountId ? { ...a, ...effectiveUpdates } : a));
      accountsRef.current = next;
      return next;
    });

    if (linkedTeacherId) {
      const linkedTeacher = stateRef.current.teachers.find(
        (t) => t.id === linkedTeacherId
      );
      if (linkedTeacher) {
        const nextName = updates.fullName ?? linkedTeacher.name;
        const nextClass =
          (updates.role ?? existing?.role) === 'guru' && updates.classGroup
            ? updates.classGroup
            : linkedTeacher.classGroup;
        const nextStatus =
          typeof updates.active === 'boolean'
            ? updates.active
              ? 'Aktif'
              : 'Nonaktif'
            : linkedTeacher.status;
        const nextUnit = resolveRecordUnit({
          unit: linkedTeacher.unit,
          classGroup: nextClass,
        });
        const nextClassGroups = linkedTeacher.classGroups
          ? linkedTeacher.classGroups.includes(nextClass)
            ? linkedTeacher.classGroups
            : [
                nextClass,
                ...linkedTeacher.classGroups.filter((c) => c !== linkedTeacher.classGroup),
              ]
          : undefined;
        if (
          nextName !== linkedTeacher.name ||
          nextClass !== linkedTeacher.classGroup ||
          nextStatus !== linkedTeacher.status
        ) {
          const teacherNameChanged = nextName !== linkedTeacher.name;
          const dirtyTeacherDomains: DomainKey[] = ['teachers'];
          if (
            teacherNameChanged &&
            stateRef.current.journals.some((j) => j.teacherName === linkedTeacher.name)
          ) {
            dirtyTeacherDomains.push('journals');
          }
          commitStateUpdate(dirtyTeacherDomains, (prev) => ({
            ...prev,
            teachers: prev.teachers.map((t) =>
              t.id === linkedTeacherId
                ? {
                    ...t,
                    name: nextName,
                    classGroup: nextClass,
                    unit: nextUnit,
                    ...(nextClassGroups ? { classGroups: nextClassGroups } : {}),
                    status: nextStatus,
                  }
                : t
            ),
            ...(dirtyTeacherDomains.includes('journals')
              ? {
                  journals: prev.journals.map((j) =>
                    j.teacherName === linkedTeacher.name
                      ? { ...j, teacherName: nextName }
                      : j
                  ),
                }
              : {}),
          }));
        }
      }
    }

    if ((updates.role ?? existing?.role) === 'wali' && updates.fullName?.trim()) {
      const nextWaliName = updates.fullName.trim().slice(0, 140);
      const linkedWaliStudentIds = new Set(updates.studentIds ?? existing?.studentIds ?? []);
      const waliPhoneNorm = normalizeWhatsAppPhone(existing?.username || '');
      const matchingStudentIds = new Set(
        stateRef.current.students
          .filter(
            (s) =>
              linkedWaliStudentIds.has(s.id) ||
              (waliPhoneNorm.length >= 9 &&
                normalizeWhatsAppPhone(s.parentPhone) === waliPhoneNorm)
          )
          .map((s) => s.id)
      );
      if (matchingStudentIds.size > 0) {
        const dirtyWaliDomains: DomainKey[] = ['students'];
        if (stateRef.current.leaveNotices.some((l) => matchingStudentIds.has(l.studentId))) {
          dirtyWaliDomains.push('leaveNotices');
        }
        if (stateRef.current.receipts.some((r) => matchingStudentIds.has(r.studentId))) {
          dirtyWaliDomains.push('receipts');
        }
        commitStateUpdate(dirtyWaliDomains, (prev) => ({
          ...prev,
          students: prev.students.map((s) =>
            matchingStudentIds.has(s.id) ? { ...s, parentName: nextWaliName } : s
          ),
          ...(dirtyWaliDomains.includes('leaveNotices')
            ? {
                leaveNotices: prev.leaveNotices.map((l) =>
                  matchingStudentIds.has(l.studentId)
                    ? { ...l, parentName: nextWaliName }
                    : l
                ),
              }
            : {}),
          ...(dirtyWaliDomains.includes('receipts')
            ? {
                receipts: prev.receipts.map((r) =>
                  matchingStudentIds.has(r.studentId)
                    ? { ...r, parentName: nextWaliName }
                    : r
                ),
              }
            : {}),
        }));
      }
    }

    if (currentSession?.accountId === accountId) {
      setCurrentSession((prev) =>
        prev
          ? {
              ...prev,
              fullName: updates.fullName ?? prev.fullName,
              email: updates.email ?? prev.email,
              classGroup: updates.classGroup ?? prev.classGroup,
              studentIds: updates.studentIds ?? prev.studentIds,
            }
          : null
      );
    }

    void persistAccountsToServerAndCloud({
      serverOp: () =>
        apiUpdateAccount(accountId, effectiveUpdates, {
          email: existing?.email,
          username: existing?.username,
        }),
      failureNotice: 'Perubahan akun tersimpan lokal, namun gagal sinkron ke Cloud.',
    });

    pushToast('Akun Diperbarui', updates.fullName ?? 'Perubahan akun tersimpan & tersinkron.', 'teal');
    emitCrossRoleNotification({
      title: 'Perubahan Akun & Akses Pengguna',
      body: `Hak akses akun ${updates.fullName ?? existing?.fullName ?? 'pengguna'} diperbarui oleh Admin.`,
      category: 'datamaster',
      targetRoles: ['guru', 'admin', 'bendahara', 'pembina'],
    });
  };

  const resetAccountPassword = async (
    accountId: string,
    newPassword: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!requireYayasanRole(['admin'], 'mengatur ulang password akun')) {
      return { ok: false, error: 'Hanya Admin yang dapat mereset password.' };
    }
    if (newPassword.length < 6) {
      return { ok: false, error: 'Password baru minimal 6 karakter.' };
    }
    const target = accounts.find((a) => a.id === accountId);
    if (!target) {
      return { ok: false, error: 'Akun tidak ditemukan.' };
    }

    const serverRes = await apiResetAccountPassword(accountId, newPassword);
    if (!serverRes.ok && !serverRes.networkUnavailable) {
      return { ok: false, error: serverRes.error || 'Gagal mereset password.' };
    }

    const salt = generateSalt();
    const passwordHash = await hashPassword(newPassword, salt);
    setAccounts((prev) =>
      prev.map((a) =>
        a.id === accountId
          ? { ...a, passwordSalt: salt, passwordHash }
          : a
      )
    );
    pushToast('Password Direset', `Kata sandi baru untuk @${target.username} telah disimpan lintas perangkat.`, 'teal');
    return { ok: true };
  };

  const resetStudentWaliPin = async (
    studentId: string,
    newPin?: string
  ): Promise<{ ok: boolean; newPin?: string; updatedCount?: number; error?: string }> => {
    if (!requireYayasanRole(['admin', 'pembina'], 'mereset PIN Wali Murid')) {
      return { ok: false, error: 'Hanya Admin atau Pembina Yayasan yang dapat mereset PIN Wali Murid.' };
    }
    const providedPin = newPin ? String(newPin).replace(/\D/g, '').trim() : '';
    const cleanPin = providedPin || generateSecureRandomPin();
    if (cleanPin.length !== 6) {
      return { ok: false, error: 'PIN baru Wali Murid harus tepat 6 digit angka.' };
    }
    if (isWeakPin(cleanPin)) {
      return {
        ok: false,
        error:
          'PIN terlalu mudah ditebak (hindari 112233, 123456, angka berulang/berurutan). Gunakan PIN acak atau kombinasi 6 digit aman.',
      };
    }

    const target = stateRef.current.students.find((s) => s.id === studentId);
    if (!target) {
      return { ok: false, error: 'Data santri tidak ditemukan.' };
    }

    const res = await apiResetStudentWaliPin(studentId, cleanPin);
    if (res.ok && res.students) {
      applyRemoteDomain('students', res.students, 'supabase', {
        updatedAtMs: Date.now() + serverClockOffsetRef.current,
      });
    } else if (!res.networkUnavailable && res.error) {
      return { ok: false, error: res.error };
    } else {
      return {
        ok: false,
        error: 'Server sedang tidak terjangkau. Reset PIN membutuhkan koneksi ke server.',
      };
    }

    const effectivePin = res.newPin || cleanPin;
    pushToast(
      'PIN Sementara Wali Murid Dibuat',
      `PIN sementara ${target.name} (${target.parentPhone}) telah dienkripsi di server. Sampaikan secara privat ke Wali Murid.`,
      'teal'
    );
    emitCrossRoleNotification({
      title: 'Reset PIN Wali Murid',
      body: `Admin mereset PIN akses Wali Ananda ${target.name} (${target.parentPhone}).`,
      category: 'datamaster',
      targetRoles: ['admin', 'guru', 'bendahara', 'pembina'],
    });
    return { ok: true, newPin: effectivePin, updatedCount: res.updatedCount ?? 1 };
  };

  const resetTeacherLoginPin = async (
    teacherId: string,
    newPin?: string
  ): Promise<{ ok: boolean; newPin?: string; error?: string }> => {
    if (!requireYayasanRole(['admin', 'pembina', 'kepala_tpa'], 'mereset PIN Guru / Ustadz / Pengurus')) {
      return {
        ok: false,
        error: 'Hanya Kepala Unit atau Pembina Yayasan yang dapat mereset PIN login WA.',
      };
    }
    const providedPin = newPin ? String(newPin).replace(/\D/g, '').trim() : '';
    const cleanPin = providedPin || generateSecureRandomPin();
    if (cleanPin.length !== 6) {
      return { ok: false, error: 'PIN baru harus tepat 6 digit angka.' };
    }
    if (isWeakPin(cleanPin)) {
      return {
        ok: false,
        error:
          'PIN terlalu mudah ditebak (hindari 123456, 112233, angka berulang/berurutan). Gunakan PIN acak atau kombinasi 6 digit aman.',
      };
    }

    const target = stateRef.current.teachers.find((t) => t.id === teacherId);
    if (!target) {
      return { ok: false, error: 'Data guru/pengurus tidak ditemukan.' };
    }

    const res = await apiResetTeacherPin(teacherId, cleanPin, yayasanRole);
    if (res.ok && res.teachers) {
      applyRemoteDomain('teachers', res.teachers, 'supabase', {
        updatedAtMs: Date.now() + serverClockOffsetRef.current,
      });
    } else if (!res.networkUnavailable && res.error) {
      return { ok: false, error: res.error };
    } else {
      return {
        ok: false,
        error: 'Server sedang tidak terjangkau. Reset PIN membutuhkan koneksi ke server.',
      };
    }

    const effectivePin = res.newPin || cleanPin;
    pushToast(
      'PIN Sementara Login WA Dibuat',
      `PIN sementara ${target.name} telah dienkripsi di server. Sampaikan secara privat via WhatsApp.`,
      'teal'
    );
    return { ok: true, newPin: effectivePin };
  };

  const addWaliMurid = async (payload: {
    parentName: string;
    parentPhone: string;
    parentPin?: string;
    studentIds?: string[];
    newStudent?: {
      name: string;
      nickname?: string;
      gender: 'L' | 'P';
      classGroup: ClassGroup;
      address?: string;
    };
  }): Promise<{ ok: boolean; error?: string; studentCount?: number; generatedPin?: string }> => {
    if (!requireYayasanRole(['admin', 'pembina'], 'menambah akun wali murid')) {
      return { ok: false, error: 'Hanya Admin atau Pembina Yayasan yang dapat menambah wali murid.' };
    }

    const parentName = payload.parentName.trim().slice(0, 140);
    if (!parentName) {
      return { ok: false, error: 'Nama lengkap Wali Murid wajib diisi.' };
    }

    const normalizedPhone = normalizeWhatsAppPhone(payload.parentPhone).slice(0, 40);
    if (!normalizedPhone || normalizedPhone.length < 9) {
      return {
        ok: false,
        error: 'Masukkan nomor WhatsApp Wali Murid yang valid (minimal 9 digit, contoh: 0812...).',
      };
    }

    const providedPin = payload.parentPin ? String(payload.parentPin).replace(/\D/g, '').trim() : '';
    const cleanPin = providedPin || generateSecureRandomPin();
    if (cleanPin.length !== 6) {
      return { ok: false, error: 'PIN akses Wali Murid harus tepat 6 digit angka.' };
    }
    if (isWeakPin(cleanPin)) {
      return {
        ok: false,
        error:
          'PIN terlalu mudah ditebak (hindari 112233, 123456, angka berulang/berurutan). Gunakan PIN acak atau kombinasi 6 digit aman.',
      };
    }

    const selectedIds = Array.isArray(payload.studentIds)
      ? Array.from(new Set(payload.studentIds.filter(Boolean)))
      : [];
    const newStudentName = payload.newStudent?.name?.trim().slice(0, 140) || '';

    if (selectedIds.length === 0 && !newStudentName) {
      return {
        ok: false,
        error: 'Pilih minimal satu santri terdaftar atau isi nama santri baru untuk ditautkan ke Wali Murid.',
      };
    }

    let createdStudent: Student | null = null;
    let createdAttendance: AttendanceRecord | null = null;

    if (newStudentName) {
      const nowStamp = Date.now();
      const newStudentId = `std-${nowStamp}`;
      const nis = `2026${Math.floor(1000 + Math.random() * 8999)}`;
      const nisn = `3209${Math.floor(100000 + Math.random() * 899999)}`;
      const nickname =
        (payload.newStudent?.nickname?.trim() || newStudentName.split(' ')[0] || 'Santri').slice(0, 80);
      const createdClassGroup = payload.newStudent?.classGroup || 'RA B1';
      const createdUnit = resolveRecordUnit({ classGroup: createdClassGroup });

      createdStudent = {
        id: newStudentId,
        unit: createdUnit,
        nis,
        nisn,
        name: newStudentName,
        nickname,
        gender: payload.newStudent?.gender === 'P' ? 'P' : 'L',
        classGroup: createdClassGroup,
        birthPlaceDate: '',
        parentName,
        parentPhone: normalizedPhone,
        parentPin: cleanPin,
        address: (payload.newStudent?.address?.trim() || '').slice(0, 400),
        mandatorySavingsBalance: 0,
        dailySavingsBalance: 0,
        ekskulEnrolled: [],
        status: 'Aktif',
        academicYear: SCHOOL_INFO.academicYear,
        archived: false,
      };

      const initialWeeklyLog: Record<string, DayAttendanceEntry> = {};
      for (const d of SCHOOL_WEEKDAYS) {
        initialWeeklyLog[d.date] = { status: 'Belum Absen' };
      }

      createdAttendance = {
        id: `att-${nowStamp}`,
        unit: createdUnit,
        studentId: newStudentId,
        date: ACTIVE_SCHOOL_DAY_ISO,
        status: 'Belum Absen',
        weeklyLog: initialWeeklyLog,
        monthlySummary: { hadir: 0, sakit: 0, izin: 0, alpa: 0 },
      };
    }

    const linkedStudentIds = createdStudent
      ? Array.from(new Set([...selectedIds, createdStudent.id]))
      : selectedIds;

    const selectedIdSet = new Set(selectedIds);
    const dirtyDomains: DomainKey[] = createdAttendance ? ['students', 'attendance'] : ['students'];
    if (
      selectedIds.length > 0 &&
      stateRef.current.leaveNotices.some((l) => selectedIdSet.has(l.studentId))
    ) {
      dirtyDomains.push('leaveNotices');
    }
    if (
      selectedIds.length > 0 &&
      stateRef.current.receipts.some((r) => selectedIdSet.has(r.studentId))
    ) {
      dirtyDomains.push('receipts');
    }
    commitStateUpdate(dirtyDomains, (prev) => {
      const updatedStudents = prev.students.map((s) =>
        selectedIdSet.has(s.id)
          ? {
              ...s,
              parentName,
              parentPhone: normalizedPhone,
              parentPin: cleanPin,
            }
          : s
      );
      if (createdStudent) {
        updatedStudents.push(createdStudent);
      }
      return {
        ...prev,
        students: updatedStudents,
        attendance: createdAttendance
          ? [...prev.attendance, createdAttendance]
          : prev.attendance,
        ...(dirtyDomains.includes('leaveNotices')
          ? {
              leaveNotices: prev.leaveNotices.map((l) =>
                selectedIdSet.has(l.studentId) ? { ...l, parentName } : l
              ),
            }
          : {}),
        ...(dirtyDomains.includes('receipts')
          ? {
              receipts: prev.receipts.map((r) =>
                selectedIdSet.has(r.studentId) ? { ...r, parentName } : r
              ),
            }
          : {}),
      };
    });

    const waliEmail = `${normalizedPhone}@wali.cendekianusantara.sch.id`;
    const existingWaliAcc = accountsRef.current.find(
      (a) =>
        a.role === 'wali' &&
        (normalizeIdentifier(a.username) === normalizedPhone ||
          normalizeIdentifier(a.email) === waliEmail)
    );

    if (existingWaliAcc) {
      const mergedIds = Array.from(
        new Set([...(existingWaliAcc.studentIds || []), ...linkedStudentIds])
      );
      setAccounts((prev) => {
        const next = prev.map((a) =>
          a.id === existingWaliAcc.id
            ? { ...a, fullName: parentName, studentIds: mergedIds, active: true }
            : a
        );
        accountsRef.current = next;
        return next;
      });
      await persistAccountsToServerAndCloud({
        serverOp: () =>
          apiUpdateAccount(
            existingWaliAcc.id,
            {
              fullName: parentName,
              studentIds: mergedIds,
              active: true,
            },
            { email: existingWaliAcc.email, username: existingWaliAcc.username }
          ),
      });
    } else {
      const accountPayload = {
        username: normalizedPhone,
        email: waliEmail,
        fullName: parentName,
        role: 'wali' as UserRole,
        password: cleanPin,
        studentIds: linkedStudentIds,
      };
      inFlightAccountsWriteRef.current += 1;
      lastLocalAccountsMutationMsRef.current = Date.now();
      let serverRes: Awaited<ReturnType<typeof apiCreateAccount>>;
      try {
        serverRes = await apiCreateAccount(accountPayload);
      } finally {
        inFlightAccountsWriteRef.current = Math.max(0, inFlightAccountsWriteRef.current - 1);
      }
      if (serverRes.ok && serverRes.accountsDirectory) {
        serverAccountsUpdatedAtRef.current =
          serverRes.accountsUpdatedAt || new Date().toISOString();
        mergeDirectoryIntoAccounts(serverRes.accountsDirectory);
        realtimeHandleRef.current?.broadcastAccounts(serverRes.accountsDirectory);
        if (firebaseSyncRef.current.isAdmin && firebaseSyncRef.current.uid) {
          await persistAccountsToServerAndCloud({
            serverOp: async () => serverRes,
            mergeServerResponse: false,
          });
        }
      } else {
        const salt = generateSalt();
        const passwordHash = await hashPassword(cleanPin, salt);
        const newAccount: UserAccount = {
          id: `acc-wali-${Date.now()}`,
          username: normalizedPhone,
          email: waliEmail,
          fullName: parentName,
          role: 'wali',
          studentIds: linkedStudentIds,
          passwordSalt: salt,
          passwordHash,
          active: true,
          createdAt: new Date().toISOString(),
        };
        setAccounts((prev) => {
          const next = [...prev, newAccount];
          accountsRef.current = next;
          return next;
        });
        await persistAccountsToServerAndCloud({ mergeServerResponse: false });
      }
    }

    pushToast(
      'Wali Murid Ditambahkan',
      `${parentName} (WA: ${normalizedPhone} · PIN: ${cleanPin}) siap masuk Portal Wali Murid.`,
      'teal'
    );
    emitCrossRoleNotification({
      title: 'Penambahan Wali Murid Baru',
      body: `Wali Murid ${parentName} (WA ${normalizedPhone}) telah ditambahkan dan ditautkan ke ${linkedStudentIds.length} santri.`,
      category: 'datamaster',
      targetRoles: ['admin', 'guru', 'bendahara', 'pembina'],
    });

    return { ok: true, studentCount: linkedStudentIds.length, generatedPin: cleanPin };
  };

  const updateWaliMurid = async (payload: {
    accountId?: string;
    previousPhone?: string;
    previousStudentIds?: string[];
    parentName: string;
    parentPhone: string;
    parentPin?: string;
    studentIds: string[];
  }): Promise<{ ok: boolean; error?: string }> => {
    if (!requireYayasanRole(['admin', 'pembina'], 'mengubah data wali murid')) {
      return { ok: false, error: 'Hanya Admin atau Pembina Yayasan yang dapat mengubah data wali murid.' };
    }

    const parentName = payload.parentName.trim().slice(0, 140);
    if (!parentName) {
      return { ok: false, error: 'Nama lengkap Wali Murid wajib diisi.' };
    }

    const normalizedPhone = normalizeWhatsAppPhone(payload.parentPhone).slice(0, 40);
    if (!normalizedPhone || normalizedPhone.length < 9) {
      return {
        ok: false,
        error: 'Masukkan nomor WhatsApp Wali Murid yang valid (minimal 9 digit, contoh: 0812...).',
      };
    }

    const providedPin = payload.parentPin ? String(payload.parentPin).replace(/\D/g, '').trim() : '';
    if (providedPin && providedPin.length !== 6) {
      return { ok: false, error: 'Jika ingin mengganti PIN, masukkan tepat 6 digit angka.' };
    }
    if (providedPin && isWeakPin(providedPin)) {
      return {
        ok: false,
        error:
          'PIN baru terlalu mudah ditebak (hindari 112233, 123456, angka berulang/berurutan). Gunakan kombinasi 6 digit aman.',
      };
    }

    const nextStudentIds = Array.from(new Set(payload.studentIds.filter(Boolean)));
    if (nextStudentIds.length === 0) {
      return { ok: false, error: 'Pilih minimal satu santri untuk ditautkan ke Wali Murid ini.' };
    }

    const prevPhoneNorm = normalizeWhatsAppPhone(payload.previousPhone || '');
    const prevIds = new Set(payload.previousStudentIds || []);
    const nextIdSet = new Set(nextStudentIds);
    const dirtyWaliUpdateDomains: DomainKey[] = ['students'];
    if (stateRef.current.leaveNotices.some((l) => nextIdSet.has(l.studentId))) {
      dirtyWaliUpdateDomains.push('leaveNotices');
    }
    if (stateRef.current.receipts.some((r) => nextIdSet.has(r.studentId))) {
      dirtyWaliUpdateDomains.push('receipts');
    }

    commitStateUpdate(dirtyWaliUpdateDomains, (prev) => ({
      ...prev,
      students: prev.students.map((s) => {
        if (nextIdSet.has(s.id)) {
          return {
            ...s,
            parentName,
            parentPhone: normalizedPhone,
            ...(providedPin ? { parentPin: providedPin, pinMustChange: true } : {}),
          };
        }
        const wasLinked =
          prevIds.has(s.id) ||
          (prevPhoneNorm.length >= 8 && normalizeWhatsAppPhone(s.parentPhone) === prevPhoneNorm);
        if (wasLinked) {
          return {
            ...s,
            parentName: '',
            parentPhone: '',
            parentPin: '',
          };
        }
        return s;
      }),
      ...(dirtyWaliUpdateDomains.includes('leaveNotices')
        ? {
            leaveNotices: prev.leaveNotices.map((l) =>
              nextIdSet.has(l.studentId) ? { ...l, parentName } : l
            ),
          }
        : {}),
      ...(dirtyWaliUpdateDomains.includes('receipts')
        ? {
            receipts: prev.receipts.map((r) =>
              nextIdSet.has(r.studentId) ? { ...r, parentName } : r
            ),
          }
        : {}),
    }));

    const waliEmail = `${normalizedPhone}@wali.cendekianusantara.sch.id`;
    const matchedAcc = accountsRef.current.find(
      (a) =>
        a.role === 'wali' &&
        ((payload.accountId && !payload.accountId.startsWith('wali-sync-') && a.id === payload.accountId) ||
          (prevPhoneNorm.length >= 8 && normalizeWhatsAppPhone(a.username) === prevPhoneNorm) ||
          normalizeWhatsAppPhone(a.username) === normalizedPhone)
    );

    if (matchedAcc) {
      const accountPatch = {
        username: normalizedPhone,
        fullName: parentName,
        email: waliEmail,
        studentIds: nextStudentIds,
      };
      setAccounts((prev) => {
        const next = prev.map((a) =>
          a.id === matchedAcc.id ? { ...a, ...accountPatch } : a
        );
        accountsRef.current = next;
        return next;
      });
      await persistAccountsToServerAndCloud({
        serverOp: () =>
          apiUpdateAccount(matchedAcc.id, accountPatch, {
            email: matchedAcc.email,
            username: matchedAcc.username,
          }),
      });
    } else {
      const initialAccPin = providedPin || generateSecureRandomPin();
      const salt = generateSalt();
      const passwordHash = await hashPassword(initialAccPin, salt);
      const createdWali: UserAccount = {
        id: `acc-wali-${Date.now()}`,
        username: normalizedPhone,
        email: waliEmail,
        fullName: parentName,
        role: 'wali',
        studentIds: nextStudentIds,
        passwordSalt: salt,
        passwordHash,
        active: true,
        createdAt: new Date().toISOString(),
      };
      const nextAccounts = [...accountsRef.current, createdWali];
      accountsRef.current = nextAccounts;
      setAccounts(nextAccounts);
      await persistAccountsToServerAndCloud({
        serverOp: () =>
          apiCreateAccount({
            username: normalizedPhone,
            email: waliEmail,
            fullName: parentName,
            role: 'wali',
            password: initialAccPin,
            studentIds: nextStudentIds,
          }),
      });
    }

    pushToast(
      'Data Wali Murid Diperbarui',
      providedPin
        ? `${parentName} (WA: ${normalizedPhone}) & PIN baru tersimpan terenkripsi.`
        : `${parentName} (WA: ${normalizedPhone}) tersimpan (PIN tetap aman).`,
      'teal'
    );
    emitCrossRoleNotification({
      title: 'Pembaruan Data Wali Murid',
      body: `Data Wali Murid ${parentName} (WA ${normalizedPhone}) telah diperbarui.`,
      category: 'datamaster',
      targetRoles: ['admin', 'guru', 'bendahara', 'pembina'],
    });
    return { ok: true };
  };

  const deleteWaliMurid = async (payload: {
    accountId?: string;
    phone?: string;
    studentIds?: string[];
    parentName?: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    if (!requireYayasanRole(['admin', 'pembina'], 'menghapus akun wali murid')) {
      return { ok: false, error: 'Hanya Admin atau Pembina Yayasan yang dapat menghapus akun wali murid.' };
    }

    const phoneNorm = normalizeWhatsAppPhone(payload.phone || '');
    const linkedIds = new Set(payload.studentIds || []);

    commitStateUpdate(['students'], (prev) => ({
      ...prev,
      students: prev.students.map((s) => {
        const match =
          linkedIds.has(s.id) ||
          (phoneNorm.length >= 8 && normalizeWhatsAppPhone(s.parentPhone) === phoneNorm);
        if (!match) return s;
        return {
          ...s,
          parentName: '',
          parentPhone: '',
          parentPin: '',
        };
      }),
    }));

    const matchingAccounts = accountsRef.current.filter(
      (a) =>
        a.role === 'wali' &&
        ((payload.accountId && !payload.accountId.startsWith('wali-sync-') && a.id === payload.accountId) ||
          (phoneNorm.length >= 8 && normalizeWhatsAppPhone(a.username) === phoneNorm) ||
          (a.studentIds || []).some((id) => linkedIds.has(id)))
    );

    if (matchingAccounts.length > 0) {
      const removeIds = new Set(matchingAccounts.map((a) => a.id));
      const nextAccounts = accountsRef.current.filter((a) => !removeIds.has(a.id));
      accountsRef.current = nextAccounts;
      setAccounts(nextAccounts);
      const firstAcc = matchingAccounts[0];
      await persistAccountsToServerAndCloud({
        serverOp:
          matchingAccounts.length === 1
            ? () =>
                apiDeleteAccount(firstAcc.id, {
                  email: firstAcc.email,
                  username: firstAcc.username,
                })
            : undefined,
        mergeServerResponse: false,
      });
    }

    const label = payload.parentName || phoneNorm || 'Wali Murid';
    pushToast('Akun Wali Murid Dihapus', `Akses login ${label} telah dihapus.`, 'amber');
    emitCrossRoleNotification({
      title: 'Penghapusan Akun Wali Murid',
      body: `Akun Wali Murid ${label} telah dihapus oleh Admin/Pembina.`,
      category: 'datamaster',
      targetRoles: ['admin', 'guru', 'bendahara', 'pembina'],
    });
    return { ok: true };
  };

  const deleteUserAccount = (accountId: string) => {
    if (!requireYayasanRole(['admin'], 'menghapus akun pengguna')) {
      return;
    }
    if (currentSession?.accountId === accountId) {
      pushToast('Tidak Dapat Dihapus', 'Tidak dapat menghapus akun yang sedang aktif login.', 'amber');
      return;
    }
    const target = accountsRef.current.find((a) => a.id === accountId);
    if (!target) return;
    if (
      target.role === 'admin' &&
      accountsRef.current.filter((a) => a.role === 'admin' && a.active).length <= 1
    ) {
      pushToast('Tidak Dapat Dihapus', 'Minimal satu akun Admin aktif harus tersedia.', 'amber');
      return;
    }
    const nextAccounts = accountsRef.current.filter((a) => a.id !== accountId);
    accountsRef.current = nextAccounts;
    setAccounts(nextAccounts);
    void persistAccountsToServerAndCloud({
      serverOp: () =>
        apiDeleteAccount(accountId, {
          email: target.email,
          username: target.username,
        }),
      mergeServerResponse: false,
      failureNotice: 'Penghapusan akun tersimpan lokal, namun gagal sinkron ke Cloud.',
    });
    pushToast('Akun Dihapus', `@${target.username}`, 'amber');
    emitCrossRoleNotification({
      title: 'Penghapusan Akun Pengguna',
      body: `Akun ${target.fullName} (@${target.username}) telah dihapus oleh Admin.`,
      category: 'datamaster',
      targetRoles: ['guru', 'admin', 'bendahara', 'pembina'],
    });
  };

  const applyUnitMigrationPatch = (patch: {
    targetUnit: SchoolUnit;
    studentIds: string[];
    teacherIds: string[];
    importedStudents?: Student[];
    importedTeachers?: Teacher[];
    studentClassUpdates?: Array<{
      id: string;
      classGroup: ClassGroup;
      mengajiLevel?: Student['mengajiLevel'];
      mengajiDetail?: string;
      birthPlaceDate?: string;
      parentName?: string;
      parentPhone?: string;
      address?: string;
      parentPin?: string;
    }>;
    teacherClassUpdates?: Array<{
      id: string;
      classGroup: Teacher['classGroup'];
    }>;
    skipFirestoreWrite?: boolean;
  }) => {
    const stuSet = new Set(patch.studentIds);
    const teachSet = new Set(patch.teacherIds);
    const importedStudents = patch.importedStudents || [];
    const importedTeachers = patch.importedTeachers || [];
    const stuClassMap = new Map(
      (patch.studentClassUpdates || []).map((u) => [u.id, u])
    );
    const teachClassMap = new Map(
      (patch.teacherClassUpdates || []).map((u) => [u.id, u])
    );

    if (
      stuSet.size === 0 &&
      teachSet.size === 0 &&
      importedStudents.length === 0 &&
      importedTeachers.length === 0 &&
      stuClassMap.size === 0 &&
      teachClassMap.size === 0
    ) {
      return;
    }

    const updater = (prev: PersistedState): PersistedState => {
      const existingStudentIds = new Set(prev.students.map((s) => s.id));
      const updatedStudents =
        stuSet.size > 0 || stuClassMap.size > 0
          ? prev.students.map((s) => {
              const clsUpd = stuClassMap.get(s.id);
              const unitUpd = stuSet.has(s.id);
              if (!clsUpd && !unitUpd) return s;
              return {
                ...s,
                ...(unitUpd ? { unit: patch.targetUnit } : {}),
                ...(clsUpd
                  ? {
                      unit: patch.targetUnit,
                      classGroup: clsUpd.classGroup,
                      ...(clsUpd.mengajiLevel ? { mengajiLevel: clsUpd.mengajiLevel } : {}),
                      ...(clsUpd.mengajiDetail ? { mengajiDetail: clsUpd.mengajiDetail } : {}),
                      ...(clsUpd.birthPlaceDate ? { birthPlaceDate: clsUpd.birthPlaceDate } : {}),
                      ...(clsUpd.parentName ? { parentName: clsUpd.parentName } : {}),
                      ...(clsUpd.parentPhone ? { parentPhone: clsUpd.parentPhone } : {}),
                      ...(clsUpd.address ? { address: clsUpd.address } : {}),
                      ...(clsUpd.parentPin ? { parentPin: clsUpd.parentPin } : {}),
                    }
                  : {}),
              };
            })
          : prev.students;
      const newImportedStudents = importedStudents.filter(
        (s) => !existingStudentIds.has(s.id)
      );
      const nextStudents =
        newImportedStudents.length > 0
          ? [...updatedStudents, ...newImportedStudents]
          : updatedStudents;

      const existingTeacherIds = new Set(prev.teachers.map((t) => t.id));
      const updatedTeachers =
        teachSet.size > 0 || teachClassMap.size > 0
          ? prev.teachers.map((t) => {
              const clsUpd = teachClassMap.get(t.id);
              const unitUpd = teachSet.has(t.id);
              if (!clsUpd && !unitUpd) return t;
              return {
                ...t,
                ...(unitUpd ? { unit: patch.targetUnit } : {}),
                ...(clsUpd ? { unit: patch.targetUnit, classGroup: clsUpd.classGroup } : {}),
              };
            })
          : prev.teachers;
      const newImportedTeachers = importedTeachers.filter(
        (t) => !existingTeacherIds.has(t.id)
      );
      const nextTeachers =
        newImportedTeachers.length > 0
          ? [...updatedTeachers, ...newImportedTeachers]
          : updatedTeachers;

      const nextBills =
        stuSet.size > 0
          ? prev.bills.map((b) =>
              stuSet.has(b.studentId) ? { ...b, unit: patch.targetUnit } : b
            )
          : prev.bills;
      const nextAttendance =
        stuSet.size > 0
          ? prev.attendance.map((a) =>
              stuSet.has(a.studentId) ? { ...a, unit: patch.targetUnit } : a
            )
          : prev.attendance;
      const nextJournals =
        stuSet.size > 0
          ? prev.journals.map((j) =>
              stuSet.has(j.studentId) ? { ...j, unit: patch.targetUnit } : j
            )
          : prev.journals;

      return {
        ...prev,
        students: nextStudents,
        teachers: nextTeachers,
        bills: nextBills,
        attendance: nextAttendance,
        journals: nextJournals,
      };
    };

    const affectedDomains: DomainKey[] = [];
    if (stuSet.size > 0 || importedStudents.length > 0 || stuClassMap.size > 0) {
      affectedDomains.push('students');
    }
    if (stuSet.size > 0) {
      affectedDomains.push('bills', 'attendance', 'journals');
    }
    if (teachSet.size > 0 || importedTeachers.length > 0 || teachClassMap.size > 0) {
      affectedDomains.push('teachers');
    }

    if (patch.skipFirestoreWrite) {
      // Firestore batch already wrote directly; update local React state, localStorage,
      // domainMetaRef, AND server.ts immediately so all WA+PIN sessions receive the data!
      const next = updater(stateRef.current);
      stateRef.current = next;
      setState(next);
      try {
        localStorage.setItem(WORKSPACE_INITIALIZED_KEY, '1');
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota
      }

      const nowMs = Date.now() + serverClockOffsetRef.current;
      const actorLabel =
        currentSessionRef.current?.fullName ||
        currentSessionRef.current?.username ||
        'cloud-firestore';

      for (const domainKey of affectedDomains) {
        const val = next[domainKey];
        const sig = computeStableSignature(val);
        lastSignatureRef.current[domainKey] = sig;
        lastFirestoreSigRef.current[domainKey] = sig;
        firestoreUpdatedAtRef.current[domainKey] = nowMs;
        domainMetaRef.current[domainKey] = {
          ...domainMetaRef.current[domainKey],
          updatedAtMs: nowMs,
          dirtyLocal: true,
          dirtyCloud: false,
        };
        realtimeHandleRef.current?.broadcastDomain(domainKey, val, nowMs);
        void syncDomainToServer(domainKey, val, actorLabel, nowMs);
      }
      saveStoredDomainMeta(domainMetaRef.current);
    } else {
      commitStateUpdate(affectedDomains, updater);
    }
  };

  const resetDemoData = () => {
    resetAllDemoLocalData();
    const fresh = createDemoPersistedState();
    saveDemoWorkspaceState(fresh);
    stateRef.current = fresh;
    setState(fresh);
    const freshAccounts = INITIAL_ACCOUNTS.map((a) => ({ ...a }));
    accountsRef.current = freshAccounts;
    setAccounts(freshAccounts);
    const freshNotifs = loadDemoNotifications();
    notificationsRef.current = freshNotifs;
    setNotifications(freshNotifs);
    pushToast(
      'Data Demo Berhasil Direset',
      'Seluruh data contoh Yayasan Cendekia Nusantara telah dikembalikan ke kondisi awal.',
      'teal'
    );
  };

  const reconciledStudents = useMemo(
    () => reconcileStudentsSavingsFromTx(state.students, state.savingsTx).students,
    [state.students, state.savingsTx]
  );

  return (
    <SchoolContext.Provider
      value={{
        ...state,
        students: reconciledStudents,
        portalMode,
        setPortalMode,
        yayasanRole,
        setYayasanRole,
        selectedChildId,
        setSelectedChildId,
        selectedTeacherClass,
        setSelectedTeacherClass,
        toasts,
        pushToast,
        dismissToast,
        canEditMasterAndFinance,
        accounts,
        accountsReady,
        currentSession,
        authChecking,
        canSwitchYayasanRole,
        loginWithWaliPin,
        loginWithGuruPin,
        loginWithCredentials,
        loginWithGoogle,
        loginDemoRole,
        registerWaliAccount,
        logout,
        changeOwnPassword,
        changeOwnPin,
        createUserAccount,
        updateUserAccount,
        resetAccountPassword,
        resetStudentWaliPin,
        resetTeacherLoginPin,
        addWaliMurid,
        updateWaliMurid,
        deleteWaliMurid,
        deleteUserAccount,
        notifications,
        myNotifications,
        unreadNotificationsCount,
        markNotificationAsRead,
        markAllNotificationsAsRead,
        deleteNotification,
        deleteAllNotifications,
        recordLocalNotification,
        payBills,
        submitMandiriTransferProof,
        confirmOfficeCashPayment,
        depositDailySavingsFromParent,
        recordTeacherSavingsDeposit,
        recordTreasurerSavingsDeposit,
        confirmSavingsDepositByTeacher,
        rejectSavingsDepositByTeacher,
        validatePendingSavings,
        rejectPendingSavings,
        adjustStudentSavings,
        deleteSavingsTransaction,
        verifyPendingBill,
        rejectPendingTransfer,
        createNewBill,
        updateBill,
        deleteBill,
        deleteReceipt,
        updateReceiptNote,
        updateReceiptPaymentMethod,
        addCashbookEntry,
        updateCashbookEntry,
        deleteCashbookEntry,
        submitLeaveNotice,
        confirmLeaveNotice,
        updateStudentAttendance,
        markClassAttendanceAll,
        saveClassAttendance,
        resetClassAttendance,
        markStudentPickedUp,
        sendDailyJournal,
        addStudent,
        updateStudent,
        updateStudentPhoto,
        deleteStudent,
        transferStudentsClass,
        setStudentsArchiveStatus,
        updateStudentsAcademicYear,
        updateStudentsMengajiLevel,
        applyStudentsMengajiRecovery,
        addTeacher,
        updateTeacher,
        updateTeacherPhoto,
        updateManagementPhoto,
        updateSchoolLogo,
        deleteTeacher,
        addAnnouncement,
        updateAnnouncement,
        setAnnouncementArchiveStatus,
        deleteAnnouncement,
        addAcademicEvent,
        updateAcademicEvent,
        deleteAcademicEvent,
        syncAcademicHolidayToAttendance,
        applyUnitMigrationPatch,
        cloudSyncInfo,
        attendanceSyncStatus,
        refreshAttendanceFromSupabase,
        testCloudConnection,
        syncLocalChangesToCloud,
        migrateAllLocalDataToSupabase,
        migrateFirestoreToSupabase,
        resetDemoData,
      }}
    >
      {children}
    </SchoolContext.Provider>
  );
};

export function useSchool() {
  const ctx = useContext(SchoolContext);
  if (!ctx) throw new Error('useSchool must be used inside SchoolProvider');
  return ctx;
}
