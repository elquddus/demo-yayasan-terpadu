import type {
  AcademicCalendarEvent,
  ClassGroup,
  PersistedState,
  SchoolUnit,
  UserRole,
} from '../types/school.ts';
import { resolveRecordUnit } from './unitConfig.ts';

export type AttendanceReminderSlotId =
  | 'RA-0800'
  | 'RA-1100'
  | 'TPA-0800'
  | 'TPA-1600';

export interface AttendanceReminderSlot {
  slotId: AttendanceReminderSlotId;
  unit: SchoolUnit;
  hourWib: number;
  minuteWib: number;
  windowMinutes: number;
  timeLabel: string;
  sessionLabel: 'Pagi' | 'Siang' | 'Sore';
}

export const ATTENDANCE_REMINDER_SLOTS: readonly AttendanceReminderSlot[] = [
  {
    slotId: 'RA-0800',
    unit: 'RA',
    hourWib: 8,
    minuteWib: 0,
    windowMinutes: 120,
    timeLabel: '08.00 WIB',
    sessionLabel: 'Pagi',
  },
  {
    slotId: 'RA-1100',
    unit: 'RA',
    hourWib: 11,
    minuteWib: 0,
    windowMinutes: 120,
    timeLabel: '11.00 WIB',
    sessionLabel: 'Siang',
  },
  {
    slotId: 'TPA-0800',
    unit: 'TPA',
    hourWib: 8,
    minuteWib: 0,
    windowMinutes: 120,
    timeLabel: '08.00 WIB',
    sessionLabel: 'Pagi',
  },
  {
    slotId: 'TPA-1600',
    unit: 'TPA',
    hourWib: 16,
    minuteWib: 0,
    windowMinutes: 120,
    timeLabel: '16.00 WIB',
    sessionLabel: 'Sore',
  },
] as const;

export interface WIBClockParts {
  dateIso: string; // YYYY-MM-DD in Asia/Jakarta (WIB)
  hour: number;
  minute: number;
  minutesOfDay: number;
  isWeekday: boolean; // Senin - Jumat
}

export function getWIBClockParts(now: Date = new Date()): WIBClockParts {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      weekday: 'short',
      hour12: false,
    }).formatToParts(now);

    const year = parts.find((p) => p.type === 'year')?.value || '2026';
    const month = parts.find((p) => p.type === 'month')?.value || '01';
    const day = parts.find((p) => p.type === 'day')?.value || '01';
    const rawHour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
    const hour = rawHour === 24 ? 0 : rawHour;
    const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
    const weekday = parts.find((p) => p.type === 'weekday')?.value || 'Mon';
    const isWeekday = weekday !== 'Sat' && weekday !== 'Sun';

    return {
      dateIso: `${year}-${month}-${day}`,
      hour,
      minute,
      minutesOfDay: hour * 60 + minute,
      isWeekday,
    };
  } catch {
    // Fallback manual UTC+7 (WIB)
    const wibMs = now.getTime() + 7 * 60 * 60 * 1000;
    const wib = new Date(wibMs);
    const yyyy = wib.getUTCFullYear();
    const mm = String(wib.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(wib.getUTCDate()).padStart(2, '0');
    const hour = wib.getUTCHours();
    const minute = wib.getUTCMinutes();
    const dow = wib.getUTCDay();
    return {
      dateIso: `${yyyy}-${mm}-${dd}`,
      hour,
      minute,
      minutesOfDay: hour * 60 + minute,
      isWeekday: dow >= 1 && dow <= 5,
    };
  }
}

export function isUnitHolidayOnDate(
  calendar: AcademicCalendarEvent[] | undefined,
  dateIso: string,
  unit: SchoolUnit
): boolean {
  if (!Array.isArray(calendar) || calendar.length === 0) return false;
  return calendar.some((ev) => {
    const isHoliday = Boolean(ev.isHoliday || ev.category === 'Libur & Tanggal Merah');
    if (!isHoliday) return false;
    if (dateIso < ev.startDate || dateIso > ev.endDate) return false;
    const evUnit = ev.unit || 'ALL';
    if (evUnit !== 'ALL' && evUnit !== unit) return false;
    return ev.target === 'Semua Warga Sekolah' || ev.target === 'Guru & Staf';
  });
}

export interface DueAttendanceReminderPayload {
  id: string;
  slotId: AttendanceReminderSlotId;
  dateIso: string;
  unit: SchoolUnit;
  title: string;
  body: string;
  category: 'absensi';
  targetRoles: UserRole[];
  targetClassGroups: ClassGroup[];
  actorName: string;
}

export function buildDueAttendanceReminderNotifications(
  state: Pick<PersistedState, 'students' | 'attendance' | 'academicCalendar'>,
  now: Date = new Date()
): DueAttendanceReminderPayload[] {
  const clock = getWIBClockParts(now);
  if (!clock.isWeekday) return [];

  const results: DueAttendanceReminderPayload[] = [];
  const students = Array.isArray(state.students) ? state.students : [];
  const attendance = Array.isArray(state.attendance) ? state.attendance : [];
  const calendar = Array.isArray(state.academicCalendar) ? state.academicCalendar : [];

  const attendanceByStudentId = new Map(attendance.map((rec) => [rec.studentId, rec]));

  for (const slot of ATTENDANCE_REMINDER_SLOTS) {
    const startMinutes = slot.hourWib * 60 + slot.minuteWib;
    const endMinutes = startMinutes + slot.windowMinutes;
    if (clock.minutesOfDay < startMinutes || clock.minutesOfDay >= endMinutes) {
      continue;
    }

    if (isUnitHolidayOnDate(calendar, clock.dateIso, slot.unit)) {
      continue;
    }

    const unitStudents = students.filter(
      (s) => !s.archived && s.status !== 'Nonaktif' && resolveRecordUnit(s) === slot.unit
    );
    const totalStudents = unitStudents.length;
    let unmarkedCount = 0;
    const unmarkedGroups = new Set<string>();

    for (const stu of unitStudents) {
      const rec = attendanceByStudentId.get(stu.id);
      const status = rec?.weeklyLog?.[clock.dateIso]?.status ?? 'Belum Absen';
      if (status === 'Belum Absen') {
        unmarkedCount += 1;
        unmarkedGroups.add(stu.classGroup);
      }
    }

    let title = '';
    let body = '';

    if (slot.slotId === 'RA-0800') {
      title = `Pengingat Absensi Pagi Unit RA (${slot.timeLabel})`;
      body =
        unmarkedCount > 0
          ? `Assalamu'alaikum seluruh Guru RA & Admin. Saatnya mengisi absensi kehadiran siswa Unit RA hari ini (${unmarkedCount} dari ${totalStudents} siswa di ${unmarkedGroups.size} kelas belum diabsen).`
          : `Assalamu'alaikum seluruh Guru RA & Admin. Pengingat jadwal absensi pagi Unit RA pukul ${slot.timeLabel}. Mohon pastikan seluruh kehadiran siswa hari ini telah tercatat lengkap.`;
    } else if (slot.slotId === 'RA-1100') {
      title = `Pengingat Cek Absensi Unit RA (${slot.timeLabel})`;
      body =
        unmarkedCount > 0
          ? `Pengingat pukul ${slot.timeLabel} untuk seluruh Guru RA & Admin: masih terdapat ${unmarkedCount} dari ${totalStudents} siswa Unit RA (${unmarkedGroups.size} kelas) yang belum terabsen hari ini. Mohon segera dilengkapi sebelum jam pulang.`
          : `Pengingat pukul ${slot.timeLabel} untuk seluruh Guru RA & Admin: mohon cek kembali kelengkapan rekap absensi siswa Unit RA hari ini sebelum jam pulang.`;
    } else if (slot.slotId === 'TPA-0800') {
      title = `Pengingat Absensi Pagi Unit TPA (${slot.timeLabel})`;
      body =
        unmarkedCount > 0
          ? `Assalamu'alaikum seluruh Guru/Ustadz TPA & Admin. Saatnya mengisi absensi santri Unit TPA sesi pagi hari ini (${unmarkedCount} dari ${totalStudents} santri di ${unmarkedGroups.size} halaqoh belum diabsen).`
          : `Assalamu'alaikum seluruh Guru/Ustadz TPA & Admin. Pengingat jadwal absensi pagi Unit TPA pukul ${slot.timeLabel}. Mohon pastikan kehadiran santri halaqoh pagi tercatat lengkap.`;
    } else {
      title = `Pengingat Absensi Sore Unit TPA (${slot.timeLabel})`;
      body =
        unmarkedCount > 0
          ? `Assalamu'alaikum seluruh Guru/Ustadz TPA & Admin. Pengingat pukul ${slot.timeLabel}: masih terdapat ${unmarkedCount} dari ${totalStudents} santri Unit TPA (${unmarkedGroups.size} halaqoh) yang belum terabsen hari ini. Mohon segera dilengkapi.`
          : `Assalamu'alaikum seluruh Guru/Ustadz TPA & Admin. Pengingat jadwal absensi sore Unit TPA pukul ${slot.timeLabel}. Mohon pastikan seluruh kehadiran santri hari ini telah tercatat lengkap.`;
    }

    results.push({
      id: `notif-absen-auto-${clock.dateIso}-${slot.slotId}`,
      slotId: slot.slotId,
      dateIso: clock.dateIso,
      unit: slot.unit,
      title,
      body,
      category: 'absensi',
      targetRoles: ['guru', 'admin'],
      targetClassGroups: [],
      actorName: 'Pengingat Otomatis Absensi',
    });
  }

  return results;
}
