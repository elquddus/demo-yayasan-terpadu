/**
 * Client-side live gold price utility (XAU/USD -> IDR per gram)
 * Uses free public no-API-key endpoints with automatic multi-provider fallback
 * and safe fallback to the last persisted database price when offline.
 */

const TROY_OUNCE_IN_GRAMS = 31.1034768;
const FETCH_TIMEOUT_MS = 7000;

export const LIVE_GOLD_SOURCE_LABEL = 'Pasar Emas Global (XAU/IDR)';
export const MANUAL_GOLD_SOURCE_LABEL = 'Manual oleh Bendahara';

export interface LiveGoldPriceResult {
  ok: boolean;
  pricePerGramIdr: number;
  xauUsd?: number;
  usdToIdr?: number;
  sourceLabel: string;
  fetchedAt: string;
  usedFallback: boolean;
  errorMessage?: string;
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = FETCH_TIMEOUT_MS): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timer);
  }
}

async function fetchSpotXauUsd(): Promise<number> {
  // Primary: api.gold-api.com (free, no API key)
  try {
    const data = await fetchJsonWithTimeout<{ price?: number }>('https://api.gold-api.com/price/XAU');
    const price = Number(data?.price);
    if (Number.isFinite(price) && price >= 500 && price <= 50_000) {
      return price;
    }
  } catch {
    // Try secondary public endpoint below
  }

  // Secondary fallback: goldprice.org public feed
  const secondary = await fetchJsonWithTimeout<{ items?: Array<{ xauPrice?: number }> }>(
    'https://data-asg.goldprice.org/dbXRates/USD'
  );
  const price = Number(secondary?.items?.[0]?.xauPrice);
  if (Number.isFinite(price) && price >= 500 && price <= 50_000) {
    return price;
  }
  throw new Error('Data harga emas XAU/USD tidak valid');
}

async function fetchUsdToIdrRate(): Promise<number> {
  // Primary: open.er-api.com (free, no API key)
  try {
    const data = await fetchJsonWithTimeout<{ rates?: { IDR?: number } }>(
      'https://open.er-api.com/v6/latest/USD'
    );
    const rate = Number(data?.rates?.IDR);
    if (Number.isFinite(rate) && rate >= 5_000 && rate <= 100_000) {
      return rate;
    }
  } catch {
    // Try secondary public endpoint below
  }

  // Secondary fallback: jsDelivr fawazahmed0 currency API
  const secondary = await fetchJsonWithTimeout<{ usd?: { idr?: number } }>(
    'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json'
  );
  const rate = Number(secondary?.usd?.idr);
  if (Number.isFinite(rate) && rate >= 5_000 && rate <= 100_000) {
    return rate;
  }
  throw new Error('Data kurs USD/IDR tidak valid');
}

/**
 * Fetches live spot gold price in USD/troy oz and USD/IDR exchange rate,
 * computes per-gram IDR using Math.round((xauUsd / 31.1034768) * usdToIdr)
 * rounded to the nearest Rp1.000, and safely falls back to the last stored
 * Supabase value if offline or if upstream APIs fail.
 */
export async function fetchLiveGoldPriceIDR(
  fallbackPricePerGram: number
): Promise<LiveGoldPriceResult> {
  const nowIso = new Date().toISOString();
  const safeFallback =
    Number.isFinite(fallbackPricePerGram) && fallbackPricePerGram >= 500_000
      ? Math.round(fallbackPricePerGram)
      : 1_550_000;

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      ok: false,
      pricePerGramIdr: safeFallback,
      sourceLabel: LIVE_GOLD_SOURCE_LABEL,
      fetchedAt: nowIso,
      usedFallback: true,
      errorMessage: 'Perangkat sedang offline — menggunakan harga emas terakhir tersimpan.',
    };
  }

  try {
    const [xauUsd, usdToIdr] = await Promise.all([fetchSpotXauUsd(), fetchUsdToIdrRate()]);
    const rawPerGram = Math.round((xauUsd / TROY_OUNCE_IN_GRAMS) * usdToIdr);
    const roundedPerGram = Math.round(rawPerGram / 1000) * 1000;

    if (!Number.isFinite(roundedPerGram) || roundedPerGram < 500_000 || roundedPerGram > 20_000_000) {
      throw new Error('Hasil konversi harga emas berada di luar batas wajar.');
    }

    return {
      ok: true,
      pricePerGramIdr: roundedPerGram,
      xauUsd,
      usdToIdr,
      sourceLabel: LIVE_GOLD_SOURCE_LABEL,
      fetchedAt: nowIso,
      usedFallback: false,
    };
  } catch (err) {
    return {
      ok: false,
      pricePerGramIdr: safeFallback,
      sourceLabel: LIVE_GOLD_SOURCE_LABEL,
      fetchedAt: nowIso,
      usedFallback: true,
      errorMessage:
        err instanceof Error
          ? `Gagal mengambil kurs emas terkini (${err.message}). Menggunakan harga terakhir tersimpan.`
          : 'Gagal mengambil kurs emas terkini. Menggunakan harga terakhir tersimpan.',
    };
  }
}

export function getJakartaDateKey(iso?: string): string {
  const dt = iso ? new Date(iso) : new Date();
  const safe = Number.isFinite(dt.getTime()) ? dt : new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(safe);
  const y = parts.find((p) => p.type === 'year')?.value || '2026';
  const m = parts.find((p) => p.type === 'month')?.value || '01';
  const d = parts.find((p) => p.type === 'day')?.value || '01';
  return `${y}-${m}-${d}`;
}

export function isSameJakartaDay(isoA?: string, isoB?: string): boolean {
  if (!isoA) return false;
  return getJakartaDateKey(isoA) === getJakartaDateKey(isoB);
}

/**
 * Formats ISO timestamp into Indonesian WIB display, e.g. "09-12-2026 16:15 WIB"
 */
export function formatGoldUpdatedWIB(iso?: string): string {
  if (!iso) return '-';
  const dt = new Date(iso);
  if (!Number.isFinite(dt.getTime())) return '-';
  const parts = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(dt);
  const dd = parts.find((p) => p.type === 'day')?.value || '01';
  const mm = parts.find((p) => p.type === 'month')?.value || '01';
  const yyyy = parts.find((p) => p.type === 'year')?.value || '2026';
  const hh = parts.find((p) => p.type === 'hour')?.value || '00';
  const min = parts.find((p) => p.type === 'minute')?.value || '00';
  return `${dd}-${mm}-${yyyy} ${hh}:${min} WIB`;
}

export const ZISWAF_SETTINGS_BROADCAST_CHANNEL = 'cendekia-nusantara-ziswaf-settings';

export function broadcastZiswafSettingsUpdated(): void {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel(ZISWAF_SETTINGS_BROADCAST_CHANNEL);
      bc.postMessage({ type: 'settings-updated', at: Date.now() });
      bc.close();
    }
  } catch {
    // Ignore unsupported BroadcastChannel environments
  }
  try {
    window.localStorage.setItem('mj_ziswaf_settings_ping', String(Date.now()));
  } catch {
    // Ignore storage quota / privacy restrictions
  }
}
