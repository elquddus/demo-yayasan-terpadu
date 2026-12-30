/**
 * Lightweight client-side query cache (memory + sessionStorage) with stale-time
 * and inflight request deduplication to avoid redundant API / Supabase egress
 * when navigating between tabs/menus.
 */

export const DEFAULT_CLIENT_STALE_TIME_MS = 3 * 60_000; // 3 minutes
export const LONG_CLIENT_STALE_TIME_MS = 5 * 60_000; // 5 minutes

interface CacheEntry<T> {
  data: T;
  fetchedAtMs: number;
}

const SESSION_PREFIX = 'mj_qcache_v1:';
const memoryCache = new Map<string, CacheEntry<unknown>>();
const inflightRequests = new Map<string, Promise<unknown>>();

function readSessionEntry<T>(key: string): CacheEntry<T> | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(`${SESSION_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CacheEntry<T>>;
    if (
      parsed &&
      typeof parsed.fetchedAtMs === 'number' &&
      parsed.data !== undefined
    ) {
      return { data: parsed.data as T, fetchedAtMs: parsed.fetchedAtMs };
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

function writeSessionEntry<T>(key: string, entry: CacheEntry<T>): void {
  if (typeof window === 'undefined') return;
  try {
    const serialized = JSON.stringify(entry);
    // Avoid blowing sessionStorage quota on very large payloads (> 512 KB)
    if (serialized.length <= 512 * 1024) {
      window.sessionStorage.setItem(`${SESSION_PREFIX}${key}`, serialized);
    }
  } catch {
    // Ignore quota or privacy mode errors
  }
}

export function getCachedQuery<T>(
  key: string,
  staleTimeMs: number = DEFAULT_CLIENT_STALE_TIME_MS
): T | null {
  const now = Date.now();
  const mem = memoryCache.get(key) as CacheEntry<T> | undefined;
  if (mem && now - mem.fetchedAtMs < staleTimeMs) {
    return mem.data;
  }
  const sess = readSessionEntry<T>(key);
  if (sess && now - sess.fetchedAtMs < staleTimeMs) {
    memoryCache.set(key, sess);
    return sess.data;
  }
  return null;
}

export function setCachedQuery<T>(key: string, data: T): void {
  const entry: CacheEntry<T> = { data, fetchedAtMs: Date.now() };
  memoryCache.set(key, entry);
  writeSessionEntry(key, entry);
}

export function invalidateCachedQuery(keyOrPrefix: string): void {
  for (const k of Array.from(memoryCache.keys())) {
    if (k === keyOrPrefix || k.startsWith(keyOrPrefix)) {
      memoryCache.delete(k);
    }
  }
  if (typeof window !== 'undefined') {
    try {
      const targetPrefix = `${SESSION_PREFIX}${keyOrPrefix}`;
      for (let i = window.sessionStorage.length - 1; i >= 0; i -= 1) {
        const sk = window.sessionStorage.key(i);
        if (sk && (sk === targetPrefix || sk.startsWith(targetPrefix))) {
          window.sessionStorage.removeItem(sk);
        }
      }
    } catch {
      // Ignore storage cleanup errors
    }
  }
}

export async function fetchWithClientCache<T>(
  key: string,
  fetcher: () => Promise<T>,
  options?: {
    staleTimeMs?: number;
    force?: boolean;
    shouldCache?: (value: T) => boolean;
  }
): Promise<T> {
  const staleTimeMs = options?.staleTimeMs ?? DEFAULT_CLIENT_STALE_TIME_MS;
  if (!options?.force) {
    const cached = getCachedQuery<T>(key, staleTimeMs);
    if (cached !== null) {
      return cached;
    }
  }

  const existing = inflightRequests.get(key) as Promise<T> | undefined;
  if (existing && !options?.force) {
    return existing;
  }

  const promise = fetcher()
    .then((result) => {
      const allowCache = options?.shouldCache ? options.shouldCache(result) : true;
      if (allowCache) {
        setCachedQuery(key, result);
      }
      return result;
    })
    .finally(() => {
      if (inflightRequests.get(key) === promise) {
        inflightRequests.delete(key);
      }
    });

  inflightRequests.set(key, promise);
  return promise;
}
