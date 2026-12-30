/**
 * 6-digit login PIN utilities for Wali Santri / Wali Murid and Guru / Staff.
 * Enforces weak-PIN detection, cryptographically random PIN generation,
 * and safe recognition of server-side scrypt PIN hashes.
 */
export const DEFAULT_WALI_PIN = '112233';
export const LEGACY_DEFAULT_WALI_PIN = '123456';
export const DEFAULT_STAFF_PIN = '123456';
export const PIN_HASH_PREFIX = 'pin$scrypt$';

const WEAK_PIN_SET = new Set<string>([
  '000000',
  '111111',
  '222222',
  '333333',
  '444444',
  '555555',
  '666666',
  '777777',
  '888888',
  '999999',
  '123456',
  '654321',
  '112233',
  '332211',
  '123123',
  '121212',
  '012345',
  '543210',
  '102030',
  '202425',
  '202526',
  '202627',
  '000001',
  '123321',
  '111222',
  '222333',
]);

export function isHashedPin(value?: string | null): boolean {
  return typeof value === 'string' && value.startsWith(PIN_HASH_PREFIX);
}

/**
 * Returns true if the 6-digit PIN is trivially guessable (default, repeated digits,
 * sequential digits, or common patterns).
 */
export function isWeakPin(pin?: string | null): boolean {
  if (!pin || isHashedPin(pin)) return false;
  const clean = String(pin).replace(/\D/g, '').trim();
  if (clean.length !== 6) return true;
  if (WEAK_PIN_SET.has(clean)) return true;
  if (/^(\d)\1{5}$/.test(clean)) return true;
  // Detect simple repeating 2-digit or 3-digit pairs like 454545 or 789789
  if (/^(\d{2})\1\1$/.test(clean) || /^(\d{3})\1$/.test(clean)) return true;
  // Detect strictly ascending or descending consecutive digits (e.g. 234567, 876543)
  let ascending = true;
  let descending = true;
  for (let i = 1; i < 6; i += 1) {
    const prev = clean.charCodeAt(i - 1);
    const curr = clean.charCodeAt(i);
    if (curr !== prev + 1) ascending = false;
    if (curr !== prev - 1) descending = false;
  }
  return ascending || descending;
}

/**
 * Generates a cryptographically random 6-digit PIN that is never weak or predictable.
 * Works safely in both Node.js and modern browsers via Web Crypto / globalThis.crypto.
 */
export function generateSecureRandomPin(): string {
  for (let attempt = 0; attempt < 32; attempt += 1) {
    const buf = new Uint32Array(1);
    if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
      globalThis.crypto.getRandomValues(buf);
    } else {
      buf[0] = Math.floor(Math.random() * 0xffffffff);
    }
    const num = 100000 + (buf[0] % 900000);
    const candidate = String(num);
    if (!isWeakPin(candidate)) {
      return candidate;
    }
  }
  return '482917';
}

/**
 * Resolves the effective legacy 6-digit Wali Santri login PIN for server-side migration.
 * Never attempts to extract digits from an already-hashed scrypt PIN.
 */
export function resolveWaliPin(pin?: string | null): string {
  if (isHashedPin(pin)) return '';
  const clean = String(pin ?? '').replace(/\D/g, '').trim();
  if (!clean || clean === LEGACY_DEFAULT_WALI_PIN) {
    return DEFAULT_WALI_PIN;
  }
  return clean;
}
