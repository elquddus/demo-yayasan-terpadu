import { AuthSession, PersistedState, UserAccount } from '../types/school';

const IDB_NAME = 'mj_workspace_durable_db_v1';
const IDB_VERSION = 1;
const IDB_STORE_NAME = 'workspace_kv';
const STATE_RECORD_KEY = 'persisted_state_v1';
const ACCOUNTS_RECORD_KEY = 'accounts_v1';
const SESSION_RECORD_KEY = 'auth_session_v1';
const MEDIA_IN_IDB_FLAG_KEY = 'ramj_media_in_idb_v1';

interface StoredStateEnvelope {
  savedAtMs: number;
  state: PersistedState;
}

interface StoredAccountsEnvelope {
  savedAtMs: number;
  accounts: UserAccount[];
}

interface StoredSessionEnvelope {
  savedAtMs: number;
  session: AuthSession;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDurableDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE_NAME)) {
          db.createObjectStore(IDB_STORE_NAME);
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onclose = () => {
          dbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        dbPromise = null;
        resolve(null);
      };
      req.onblocked = () => {
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });

  return dbPromise;
}

async function idbPut<T>(key: string, value: T): Promise<boolean> {
  const db = await openDurableDb();
  if (!db) return false;
  return new Promise<boolean>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
      const store = tx.objectStore(IDB_STORE_NAME);
      store.put(value, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openDurableDb();
  if (!db) return null;
  return new Promise<T | null>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE_NAME, 'readonly');
      const store = tx.objectStore(IDB_STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbDelete(key: string): Promise<boolean> {
  const db = await openDurableDb();
  if (!db) return false;
  return new Promise<boolean>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
      const store = tx.objectStore(IDB_STORE_NAME);
      store.delete(key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

/**
 * Strips heavy inline base64 data URLs ONLY for the fallback localStorage skeleton
 * when the browser's 5 MB localStorage quota is exceeded.
 * The complete state (including 100% of profile photos, logos, and transfer proofs)
 * is always preserved inside IndexedDB.
 */
function buildQuotaSafeSkeleton(state: PersistedState): PersistedState {
  const stripInlineImage = (val?: string): string | undefined => {
    if (!val) return val;
    return val.startsWith('data:image/') ? undefined : val;
  };

  return {
    ...state,
    students: state.students.map((s) =>
      s.photoUrl?.startsWith('data:image/') ? { ...s, photoUrl: undefined } : s
    ),
    teachers: state.teachers.map((t) =>
      t.photoUrl?.startsWith('data:image/') ? { ...t, photoUrl: undefined } : t
    ),
    managementPhotos: {},
    bills: state.bills.map((b) =>
      b.transferProofImage?.startsWith('data:image/')
        ? { ...b, transferProofImage: stripInlineImage(b.transferProofImage) }
        : b
    ),
  };
}

let pendingIdbStateWrite: PersistedState | null = null;
let idbWriteTimer: number | null = null;

function scheduleIndexedDbStateWrite(state: PersistedState): void {
  pendingIdbStateWrite = state;
  if (typeof window === 'undefined') return;
  if (idbWriteTimer !== null) return;
  idbWriteTimer = window.setTimeout(() => {
    idbWriteTimer = null;
    const latest = pendingIdbStateWrite;
    pendingIdbStateWrite = null;
    if (!latest) return;
    void idbPut<StoredStateEnvelope>(STATE_RECORD_KEY, {
      savedAtMs: Date.now(),
      state: latest,
    });
  }, 60);
}

/**
 * Immediately flushes any queued IndexedDB state write (e.g. on pagehide).
 */
export function flushIndexedDbStateWrite(latestState?: PersistedState): void {
  if (typeof window !== 'undefined' && idbWriteTimer !== null) {
    window.clearTimeout(idbWriteTimer);
    idbWriteTimer = null;
  }
  const target = latestState ?? pendingIdbStateWrite;
  pendingIdbStateWrite = null;
  if (!target) return;
  void idbPut<StoredStateEnvelope>(STATE_RECORD_KEY, {
    savedAtMs: Date.now(),
    state: target,
  });
}

function hasPersistableWorkspaceData(state: PersistedState): boolean {
  return (
    state.students.length > 0 ||
    state.teachers.length > 0 ||
    state.bills.length > 0 ||
    state.receipts.length > 0 ||
    state.attendance.length > 0 ||
    state.cashbook.length > 0 ||
    state.announcements.length > 0 ||
    state.academicCalendar.length > 0 ||
    Object.keys(state.managementPhotos || {}).length > 0
  );
}

/**
 * Saves workspace state durably to BOTH IndexedDB (full state with all photos & transfer proofs)
 * and localStorage (fast synchronous boot cache with automatic quota-overflow fallback).
 */
export function persistWorkspaceStateLocally(storageKey: string, state: PersistedState): void {
  if (!hasPersistableWorkspaceData(state)) {
    return;
  }
  scheduleIndexedDbStateWrite(state);

  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
    localStorage.removeItem(MEDIA_IN_IDB_FLAG_KEY);
  } catch {
    // localStorage 5 MB quota exceeded (common when many profile photos/transfer proofs exist).
    // Persist the full payload immediately in IndexedDB and store a lightweight skeleton in localStorage
    // so text records still boot synchronously while IndexedDB restores all photos cleanly.
    flushIndexedDbStateWrite(state);
    try {
      const skeleton = buildQuotaSafeSkeleton(state);
      localStorage.setItem(storageKey, JSON.stringify(skeleton));
      localStorage.setItem(MEDIA_IN_IDB_FLAG_KEY, '1');
    } catch {
      // IndexedDB holds the complete state safely
    }
  }
}

export async function loadFullStateFromIndexedDB(): Promise<StoredStateEnvelope | null> {
  const envelope = await idbGet<StoredStateEnvelope>(STATE_RECORD_KEY);
  if (!envelope || !envelope.state || typeof envelope.state !== 'object') {
    return null;
  }
  return envelope;
}

export function persistAccountsLocally(storageKey: string, accounts: UserAccount[]): void {
  void idbPut<StoredAccountsEnvelope>(ACCOUNTS_RECORD_KEY, {
    savedAtMs: Date.now(),
    accounts,
  });
  try {
    localStorage.setItem(storageKey, JSON.stringify(accounts));
  } catch {
    // IndexedDB holds the full backup
  }
}

export async function loadAccountsFromIndexedDB(): Promise<UserAccount[] | null> {
  const envelope = await idbGet<StoredAccountsEnvelope>(ACCOUNTS_RECORD_KEY);
  if (!envelope || !Array.isArray(envelope.accounts) || envelope.accounts.length === 0) {
    return null;
  }
  return envelope.accounts;
}

export function hadLocalStorageMediaFallback(): boolean {
  try {
    return localStorage.getItem(MEDIA_IN_IDB_FLAG_KEY) === '1';
  } catch {
    return false;
  }
}

export async function persistSessionToIndexedDB(session: AuthSession): Promise<void> {
  await idbPut<StoredSessionEnvelope>(SESSION_RECORD_KEY, {
    savedAtMs: Date.now(),
    session,
  });
}

export async function loadSessionFromIndexedDB(): Promise<AuthSession | null> {
  const envelope = await idbGet<StoredSessionEnvelope>(SESSION_RECORD_KEY);
  if (!envelope || !envelope.session || typeof envelope.session !== 'object') {
    return null;
  }
  return envelope.session;
}

export async function clearSessionFromIndexedDB(): Promise<void> {
  await idbDelete(SESSION_RECORD_KEY);
}

/**
 * Completely wipes cached sessions, sensitive school workspace state, and accounts
 * from IndexedDB (and cancels any pending debounced IDB writes) when logging out
 * or invalidating an unauthenticated session.
 */
export async function clearAllWorkspaceDataFromIndexedDB(): Promise<void> {
  if (typeof window !== 'undefined' && idbWriteTimer !== null) {
    window.clearTimeout(idbWriteTimer);
    idbWriteTimer = null;
  }
  pendingIdbStateWrite = null;
  try {
    localStorage.removeItem(MEDIA_IN_IDB_FLAG_KEY);
  } catch {
    // ignore storage errors
  }
  await Promise.all([
    idbDelete(SESSION_RECORD_KEY),
    idbDelete(STATE_RECORD_KEY),
    idbDelete(ACCOUNTS_RECORD_KEY),
  ]);
}
