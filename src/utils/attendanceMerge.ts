import type { AttendanceRecord, AttendanceStatus, DayAttendanceEntry } from '../types/school.ts';

function getEntryTimestampMs(entry?: DayAttendanceEntry): number {
  if (!entry || typeof entry !== 'object') return 0;
  const ms = entry.updatedAtMs;
  return typeof ms === 'number' && Number.isFinite(ms) && ms > 0 ? ms : 0;
}

function isRecordedStatus(status?: AttendanceStatus): boolean {
  return Boolean(status && status !== 'Belum Absen');
}

export function recomputeMonthlySummaryFromWeeklyLog(
  weeklyLog?: Record<string, DayAttendanceEntry>,
  fallback?: AttendanceRecord['monthlySummary']
): AttendanceRecord['monthlySummary'] {
  if (!weeklyLog || typeof weeklyLog !== 'object') {
    return fallback || { hadir: 0, sakit: 0, izin: 0, alpa: 0 };
  }
  const entries = Object.values(weeklyLog);
  if (entries.length === 0) {
    return fallback || { hadir: 0, sakit: 0, izin: 0, alpa: 0 };
  }
  let hadir = 0;
  let sakit = 0;
  let izin = 0;
  let alpa = 0;
  for (const entry of entries) {
    if (!entry) continue;
    if (entry.status === 'Hadir') hadir += 1;
    else if (entry.status === 'Sakit') sakit += 1;
    else if (entry.status === 'Izin') izin += 1;
    else if (entry.status === 'Alpa') alpa += 1;
  }
  return { hadir, sakit, izin, alpa };
}

function pickPreferredDayEntry(
  primary?: DayAttendanceEntry,
  secondary?: DayAttendanceEntry
): { entry: DayAttendanceEntry; tookSecondary: boolean } | null {
  if (!primary && !secondary) return null;
  if (!primary && secondary) return { entry: secondary, tookSecondary: true };
  if (primary && !secondary) return { entry: primary, tookSecondary: false };

  const pri = primary!;
  const sec = secondary!;
  const priMs = getEntryTimestampMs(pri);
  const secMs = getEntryTimestampMs(sec);

  if (secMs > priMs) {
    return { entry: sec, tookSecondary: true };
  }
  if (priMs > secMs) {
    return { entry: pri, tookSecondary: false };
  }

  // Same or missing timestamp: never let unrecorded "Belum Absen" wipe an actual recorded status
  if (!isRecordedStatus(pri.status) && isRecordedStatus(sec.status)) {
    return { entry: sec, tookSecondary: true };
  }

  // Preserve pickup details if both are Hadir at equal timestamp and secondary has pickup info
  if (
    pri.status === 'Hadir' &&
    sec.status === 'Hadir' &&
    !pri.pickupTime &&
    sec.pickupTime
  ) {
    return {
      entry: {
        ...pri,
        arrivalTime: pri.arrivalTime || sec.arrivalTime,
        pickupTime: sec.pickupTime,
        pickupBy: pri.pickupBy || sec.pickupBy,
      },
      tookSecondary: true,
    };
  }

  return { entry: pri, tookSecondary: false };
}

function getEffectiveWeeklyLog(rec: AttendanceRecord): Record<string, DayAttendanceEntry> {
  const log: Record<string, DayAttendanceEntry> =
    rec.weeklyLog && typeof rec.weeklyLog === 'object' ? { ...rec.weeklyLog } : {};
  if (rec.date && !log[rec.date] && isRecordedStatus(rec.status)) {
    log[rec.date] = {
      status: rec.status,
      arrivalTime: rec.arrivalTime,
      pickupTime: rec.pickupTime,
      pickupBy: rec.pickupBy,
      note: rec.note,
    };
  }
  return log;
}

export function mergeSingleAttendanceRecord(
  primary: AttendanceRecord,
  secondary: AttendanceRecord
): { merged: AttendanceRecord; changedFromPrimary: boolean } {
  const priLog = getEffectiveWeeklyLog(primary);
  const secLog = getEffectiveWeeklyLog(secondary);
  const allDates = new Set<string>([...Object.keys(priLog), ...Object.keys(secLog)]);

  const mergedLog: Record<string, DayAttendanceEntry> = {};
  let changedFromPrimary = false;

  for (const date of allDates) {
    const picked = pickPreferredDayEntry(priLog[date], secLog[date]);
    if (!picked) continue;
    mergedLog[date] = picked.entry;
    if (picked.tookSecondary) {
      changedFromPrimary = true;
    }
  }

  const resolvedUnit = primary.unit || secondary.unit;
  const resolvedId = primary.id || secondary.id || `att-${primary.studentId || secondary.studentId}`;
  const resolvedStudentId = primary.studentId || secondary.studentId;

  // Keep top-level date/status synced with either primary.date or the latest recorded date
  const baseDate = primary.date || secondary.date || '';
  const baseEntry = baseDate ? mergedLog[baseDate] : undefined;
  const topStatus = baseEntry?.status ?? primary.status ?? secondary.status ?? 'Belum Absen';
  const topArrival = baseEntry ? baseEntry.arrivalTime : primary.arrivalTime;
  const topPickupTime = baseEntry ? baseEntry.pickupTime : primary.pickupTime;
  const topPickupBy = baseEntry ? baseEntry.pickupBy : primary.pickupBy;
  const topNote = baseEntry ? baseEntry.note : primary.note;

  if (
    !changedFromPrimary &&
    topStatus === primary.status &&
    resolvedUnit === primary.unit &&
    resolvedId === primary.id
  ) {
    return { merged: primary, changedFromPrimary: false };
  }

  const nextSummary = recomputeMonthlySummaryFromWeeklyLog(mergedLog, primary.monthlySummary);

  return {
    merged: {
      ...primary,
      id: resolvedId,
      unit: resolvedUnit,
      studentId: resolvedStudentId,
      date: baseDate,
      status: topStatus,
      arrivalTime: topArrival,
      pickupTime: topPickupTime,
      pickupBy: topPickupBy,
      note: topNote,
      weeklyLog: mergedLog,
      monthlySummary: nextSummary,
    },
    changedFromPrimary: true,
  };
}

export function dedupeAttendanceRecords(records: AttendanceRecord[]): AttendanceRecord[] {
  if (!Array.isArray(records) || records.length <= 1) {
    return Array.isArray(records) ? records : [];
  }
  const byKey = new Map<string, AttendanceRecord>();
  const order: string[] = [];

  for (const rec of records) {
    if (!rec || typeof rec !== 'object') continue;
    const key = String(rec.studentId || rec.id || '').trim();
    if (!key) continue;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, rec);
      order.push(key);
    } else {
      const { merged } = mergeSingleAttendanceRecord(existing, rec);
      byKey.set(key, merged);
    }
  }

  return order.map((k) => byKey.get(k)!);
}

export function mergeAttendanceArrays(
  primaryArr: AttendanceRecord[],
  secondaryArr: AttendanceRecord[],
  explicitDeletedSet?: Set<string>
): { merged: AttendanceRecord[]; changedCount: number } {
  const cleanPrimary = dedupeAttendanceRecords(Array.isArray(primaryArr) ? primaryArr : []);
  const cleanSecondary = dedupeAttendanceRecords(Array.isArray(secondaryArr) ? secondaryArr : []);

  if (cleanSecondary.length === 0) {
    return { merged: cleanPrimary, changedCount: 0 };
  }

  const secondaryByKey = new Map<string, AttendanceRecord>();
  for (const rec of cleanSecondary) {
    const key = String(rec.studentId || rec.id || '').trim();
    if (key) secondaryByKey.set(key, rec);
  }

  const seenKeys = new Set<string>();
  let changedCount = 0;

  const mergedList: AttendanceRecord[] = cleanPrimary.map((pri) => {
    const key = String(pri.studentId || pri.id || '').trim();
    if (key) seenKeys.add(key);
    const sec = key ? secondaryByKey.get(key) : undefined;
    if (!sec) return pri;
    const { merged, changedFromPrimary } = mergeSingleAttendanceRecord(pri, sec);
    if (changedFromPrimary) {
      changedCount += 1;
    }
    return merged;
  });

  for (const sec of cleanSecondary) {
    const key = String(sec.studentId || sec.id || '').trim();
    if (!key || seenKeys.has(key)) continue;
    if (explicitDeletedSet?.has(key) || (sec.id && explicitDeletedSet?.has(sec.id))) {
      continue;
    }
    mergedList.push(sec);
    seenKeys.add(key);
    changedCount += 1;
  }

  return {
    merged: changedCount > 0 ? mergedList : cleanPrimary,
    changedCount,
  };
}
