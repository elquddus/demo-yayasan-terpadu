import type { SavingsTransaction, Student } from '../types/school';

/**
 * Determines whether a savings transaction has already been applied to a student's
 * active savings balance (`mandatorySavingsBalance` / `dailySavingsBalance`).
 */
export function isSavingsTxAppliedToBalance(tx: SavingsTransaction): boolean {
  if (!tx) return false;
  if (tx.validationStatus === 'Tervalidasi') return true;
  if (
    tx.validationStatus === 'Menunggu Validasi' &&
    tx.balanceApplied !== false &&
    !(tx.recordedBy || '').startsWith('Wali Murid')
  ) {
    return true;
  }
  return false;
}

/**
 * Computes authoritative per-student savings balances directly from the
 * `savingsTx` ledger (only counting applied/validated transactions).
 */
export function computeStudentSavingsBalancesFromTx(
  savingsTx: SavingsTransaction[]
): Map<string, { mandatory: number; daily: number }> {
  const map = new Map<string, { mandatory: number; daily: number }>();
  if (!Array.isArray(savingsTx)) return map;

  for (const tx of savingsTx) {
    if (!tx?.studentId || !isSavingsTxAppliedToBalance(tx)) continue;
    const amt = Number(tx.amount) || 0;
    if (amt <= 0) continue;
    const delta = tx.direction === 'Keluar' ? -amt : amt;
    const cur = map.get(tx.studentId) ?? { mandatory: 0, daily: 0 };
    if (tx.savingsType === 'Tabungan Wajib') {
      cur.mandatory += delta;
    } else {
      cur.daily += delta;
    }
    map.set(tx.studentId, cur);
  }

  for (const cur of map.values()) {
    cur.mandatory = Math.max(0, Math.round(cur.mandatory));
    cur.daily = Math.max(0, Math.round(cur.daily));
  }
  return map;
}

/**
 * Reconciles `mandatorySavingsBalance` and `dailySavingsBalance` on every student
 * against the authoritative `savingsTx` ledger so cached student balances never
 * drift out of sync with transaction history.
 */
export function reconcileStudentsSavingsFromTx(
  students: Student[],
  savingsTx: SavingsTransaction[]
): { students: Student[]; changed: boolean } {
  if (!Array.isArray(students) || students.length === 0) {
    return { students, changed: false };
  }
  const balanceMap = computeStudentSavingsBalancesFromTx(savingsTx);
  let changed = false;
  const next = students.map((s) => {
    const expected = balanceMap.get(s.id) ?? { mandatory: 0, daily: 0 };
    const curMand = Math.round(Number(s.mandatorySavingsBalance) || 0);
    const curDaily = Math.round(Number(s.dailySavingsBalance) || 0);
    if (curMand === expected.mandatory && curDaily === expected.daily) {
      return s;
    }
    changed = true;
    return {
      ...s,
      mandatorySavingsBalance: expected.mandatory,
      dailySavingsBalance: expected.daily,
    };
  });
  return { students: changed ? next : students, changed };
}
