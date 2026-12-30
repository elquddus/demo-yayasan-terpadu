import {
  BillItem,
  DigitalReceipt,
  Student,
  UnitFilterMode,
} from '../types/school';
import { parseTimestampToSortableISO } from './formatters';
import { resolveReceiptUnit } from './receiptPdf';
import { matchesUnitFilter, resolveRecordUnit } from './unitConfig';

export const DELETED_RECEIPT_SENTINEL = '__DELETED__';

export function isValidReceiptNo(receiptNo?: string | null): boolean {
  const trimmed = String(receiptNo || '').trim();
  return Boolean(trimmed) && trimmed !== DELETED_RECEIPT_SENTINEL;
}

/**
 * Resolve an existing DigitalReceipt for one or more paid bills,
 * or synthesize a complete DigitalReceipt fallback if older paid bills
 * predate explicit receipt storage.
 */
export function resolveDigitalReceiptForBills(
  sourceBills: BillItem[],
  receipts: DigitalReceipt[],
  students: Student[]
): DigitalReceipt | null {
  const paidBills = sourceBills.filter(
    (b) => b.status === 'Lunas' && b.receiptNo?.trim() !== DELETED_RECEIPT_SENTINEL
  );
  if (paidBills.length === 0) return null;

  const receiptNos = new Set(
    paidBills
      .map((b) => b.receiptNo?.trim())
      .filter((v): v is string => isValidReceiptNo(v))
  );
  const billIds = new Set(paidBills.map((b) => b.id));

  // 1. Prefer exact receiptNo match
  if (receiptNos.size > 0) {
    const byNo = receipts.find(
      (r) => isValidReceiptNo(r.receiptNo) && receiptNos.has(r.receiptNo.trim())
    );
    if (byNo) return byNo;
  }

  // 2. Fallback to matching any billId inside stored receipts
  const byBill = receipts.find(
    (r) =>
      isValidReceiptNo(r.receiptNo) &&
      r.items.some((item) => billIds.has(item.billId))
  );
  if (byBill) return byBill;

  // 3. Synthesize a consistent official DigitalReceipt from the paid bills
  const first = paidBills[0];
  const student = students.find((s) => s.id === first.studentId);
  const unit = resolveRecordUnit({
    unit: first.unit || student?.unit,
    classGroup: student?.classGroup,
    category: first.category,
  });

  const receiptNo =
    (isValidReceiptNo(first.receiptNo) ? first.receiptNo!.trim() : '') ||
    `KWT-${unit}-${first.id.replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase()}`;

  const totalAmount = paidBills.reduce((sum, b) => sum + b.amount, 0);
  const paymentMethod =
    first.paymentMethod ||
    (first.transferProofImage
      ? 'Transfer Bank Mandiri'
      : 'Bayar Cash / Tunai di Kantor');

  return {
    receiptNo,
    studentId: first.studentId,
    unit,
    studentName: student?.name ?? 'Siswa / Santri',
    parentName: student?.parentName || first.transferSenderName || '-',
    classGroup: student?.classGroup ?? (unit === 'TPA' ? 'Halaqah Pagi' : 'RA A1'),
    paidAt: first.paidAt || first.submittedAt || first.dueDate || '-',
    paymentMethod,
    totalAmount,
    items: paidBills.map((b) => ({
      billId: b.id,
      title: b.title,
      category: b.category,
      amount: b.amount,
    })),
  };
}

/**
 * Build a complete, unit-scoped, newest-first list of DigitalReceipts for Bendahara.
 * Combines stored `receipts` with synthesized receipts for any legacy `Lunas` bills
 * that do not yet have a matching entry in `receipts`.
 */
export function buildUnifiedUnitReceipts(
  receipts: DigitalReceipt[],
  bills: BillItem[],
  students: Student[],
  activeUnitFilter: UnitFilterMode
): DigitalReceipt[] {
  const result: DigitalReceipt[] = [];
  const seenReceiptNos = new Set<string>();
  const coveredBillIds = new Set<string>();

  for (const r of receipts) {
    if (!isValidReceiptNo(r.receiptNo)) continue;
    const unit = resolveReceiptUnit(r, students);
    if (!matchesUnitFilter(unit, activeUnitFilter)) continue;

    const normalizedNo = r.receiptNo.trim();
    if (seenReceiptNos.has(normalizedNo)) continue;
    seenReceiptNos.add(normalizedNo);
    r.items.forEach((item) => coveredBillIds.add(item.billId));

    result.push({
      ...r,
      unit,
    });
  }

  // Group uncovered Lunas bills by receiptNo (or studentId + paidAt)
  const fallbackGroups = new Map<string, BillItem[]>();
  for (const b of bills) {
    if (b.status !== 'Lunas') continue;
    if (b.receiptNo?.trim() === DELETED_RECEIPT_SENTINEL) continue;
    if (coveredBillIds.has(b.id)) continue;
    if (isValidReceiptNo(b.receiptNo) && seenReceiptNos.has(b.receiptNo!.trim())) continue;

    const stu = students.find((s) => s.id === b.studentId);
    const unit = resolveRecordUnit({
      unit: b.unit || stu?.unit,
      classGroup: stu?.classGroup,
      category: b.category,
    });
    if (!matchesUnitFilter(unit, activeUnitFilter)) continue;

    const key = isValidReceiptNo(b.receiptNo)
      ? `no:${b.receiptNo!.trim()}`
      : `paid:${b.studentId}:${b.paidAt || b.month || b.id}`;
    const existing = fallbackGroups.get(key) ?? [];
    existing.push(b);
    fallbackGroups.set(key, existing);
  }

  for (const groupBills of fallbackGroups.values()) {
    const synth = resolveDigitalReceiptForBills(groupBills, [], students);
    if (synth && !seenReceiptNos.has(synth.receiptNo.trim())) {
      seenReceiptNos.add(synth.receiptNo.trim());
      result.push(synth);
    }
  }

  return result.sort((a, b) => {
    const sortA = parseTimestampToSortableISO(a.paidAt);
    const sortB = parseTimestampToSortableISO(b.paidAt);
    if (sortB !== sortA) return sortB.localeCompare(sortA);
    return b.receiptNo.localeCompare(a.receiptNo);
  });
}
