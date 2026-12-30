import {
  AcademicCalendarEvent,
  ClassGroup,
  SchoolUnit,
  Student,
  UnitFilterMode,
} from '../types/school';
import {
  ALL_CLASS_GROUPS,
  matchesUnitFilter,
  resolveRecordUnit,
} from './unitConfig';
import { isSchoolWeekday } from './formatters';
import { mergeWithNationalHolidays } from '../data/nationalHolidays';

export interface CalendarViewerScope {
  role?:
    | 'admin'
    | 'kepala_tpa'
    | 'pembina'
    | 'bendahara'
    | 'bendahara_ra'
    | 'bendahara_tpa'
    | 'guru'
    | 'wali';
  unit?: UnitFilterMode;
  classGroups?: ClassGroup[];
}

export function isHolidayCalendarEvent(ev: AcademicCalendarEvent): boolean {
  return Boolean(ev.isHoliday || ev.category === 'Libur & Tanggal Merah');
}

/**
 * Matches a calendar target (including session-level TPA targets like
 * "Halaqah Pagi" / "Halaqah Siang" / "Halaqah Sore") against a classGroup.
 */
export function targetMatchesClassGroup(
  target: string,
  classGroup: string
): boolean {
  if (!target || !classGroup) return false;
  if (target === classGroup) return true;
  const tLow = target.toLowerCase().trim();
  const cLow = classGroup.toLowerCase().trim();
  if (tLow === cLow) return true;

  // Match session-level TPA targets against all 17 specific Halaqoh groups
  if (tLow === 'halaqah pagi' || tLow === 'halaqoh pagi') {
    return cLow.includes('(pagi)') || cLow.includes('pagi');
  }
  if (tLow === 'halaqah siang' || tLow === 'halaqoh siang') {
    return cLow.includes('(siang)') || cLow.includes('siang');
  }
  if (tLow === 'halaqah sore' || tLow === 'halaqoh sore') {
    return cLow.includes('(sore)') || cLow.includes('sore');
  }
  return false;
}

export function matchesCalendarEventScope(
  ev: AcademicCalendarEvent,
  scope: CalendarViewerScope = {}
): boolean {
  const unitFilter: UnitFilterMode = scope.unit ?? 'ALL';
  if (!matchesUnitFilter(ev.unit, unitFilter)) {
    return false;
  }

  const role = scope.role ?? 'admin';
  if (
    role === 'admin' ||
    role === 'kepala_tpa' ||
    role === 'pembina' ||
    role === 'bendahara' ||
    role === 'bendahara_ra' ||
    role === 'bendahara_tpa'
  ) {
    return true;
  }

  const classGroups = scope.classGroups ?? [];
  const isClassSpecificTarget =
    (ALL_CLASS_GROUPS as readonly string[]).includes(ev.target) ||
    ev.target === 'Halaqah Pagi' ||
    ev.target === 'Halaqah Siang' ||
    ev.target === 'Halaqah Sore';

  if (role === 'wali') {
    if (ev.target === 'Guru & Staf') return false;
    if (isClassSpecificTarget && classGroups.length > 0) {
      return classGroups.some((cg) => targetMatchesClassGroup(ev.target, cg));
    }
    return true;
  }

  if (role === 'guru') {
    if (isClassSpecificTarget && classGroups.length > 0) {
      return classGroups.some((cg) => targetMatchesClassGroup(ev.target, cg));
    }
    return true;
  }

  return true;
}

export function doesCalendarEventApplyToStudent(
  ev: AcademicCalendarEvent,
  student: Student
): boolean {
  const stuUnit: SchoolUnit = resolveRecordUnit(student);
  if (!matchesUnitFilter(ev.unit, stuUnit)) return false;
  if (ev.target === 'Guru & Staf') return false;
  if (ev.target === 'Semua Warga Sekolah' || ev.target === 'Wali Murid') {
    return true;
  }
  return targetMatchesClassGroup(ev.target, student.classGroup);
}

export function getCalendarEventsForDate(
  events: AcademicCalendarEvent[],
  isoDate: string,
  scope: CalendarViewerScope = {}
): AcademicCalendarEvent[] {
  if (!isoDate) return [];
  return mergeWithNationalHolidays(events)
    .filter(
      (ev) =>
        isoDate >= ev.startDate &&
        isoDate <= (ev.endDate || ev.startDate) &&
        matchesCalendarEventScope(ev, scope)
    )
    .sort((a, b) => {
      const aHol = isHolidayCalendarEvent(a) ? 0 : 1;
      const bHol = isHolidayCalendarEvent(b) ? 0 : 1;
      return aHol - bHol || a.startDate.localeCompare(b.startDate);
    });
}

export function getHolidayEventForDate(
  events: AcademicCalendarEvent[],
  isoDate: string,
  scope: CalendarViewerScope = {}
): AcademicCalendarEvent | null {
  const dayEvents = getCalendarEventsForDate(events, isoDate, scope);
  return dayEvents.find((ev) => isHolidayCalendarEvent(ev)) || null;
}

export function getUpcomingCalendarEvents(
  events: AcademicCalendarEvent[],
  todayIso: string,
  scope: CalendarViewerScope = {},
  maxCount = 3
): AcademicCalendarEvent[] {
  return mergeWithNationalHolidays(events)
    .filter(
      (ev) =>
        (ev.endDate || ev.startDate) >= todayIso &&
        matchesCalendarEventScope(ev, scope)
    )
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .slice(0, maxCount);
}

export function getWeekdayDatesInRange(
  startIso: string,
  endIso: string,
  maxDays = 60
): string[] {
  const [sy, sm, sd] = startIso.split('-').map(Number);
  const [ey, em, ed] = (endIso || startIso).split('-').map(Number);
  if (!sy || !sm || !sd || !ey || !em || !ed) return [];

  const startMs = Date.UTC(sy, sm - 1, sd);
  const endMs = Date.UTC(ey, em - 1, ed);
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs < startMs) {
    return [];
  }

  const dates: string[] = [];
  for (let curMs = startMs; curMs <= endMs && dates.length < maxDays; curMs += 86_400_000) {
    const dt = new Date(curMs);
    const iso = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
      dt.getUTCDate()
    ).padStart(2, '0')}`;
    if (isSchoolWeekday(iso)) {
      dates.push(iso);
    }
  }
  return dates;
}

export function getCalendarUnitBadgeMeta(unit?: UnitFilterMode): {
  label: string;
  className: string;
} {
  if (unit === 'TPA') {
    return {
      label: 'Unit TPA',
      className: 'bg-[#EAF7F6] text-[#0F766E] border-[#B5E0DC]',
    };
  }
  if (unit === 'RA') {
    return {
      label: 'Unit RA',
      className: 'bg-[#EEF3FA] text-[#1B3B6F] border-[#C9D8EE]',
    };
  }
  return {
    label: 'Semua Unit',
    className: 'bg-[#F4EFE0] text-[#0B5E58] border-[#DFD2AE]',
  };
}
