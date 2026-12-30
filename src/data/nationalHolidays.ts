import { AcademicCalendarEvent } from '../types/school';

export type NationalHolidayKind = 'Libur Nasional' | 'Cuti Bersama';

export interface NationalHolidayItem {
  id: string;
  date: string; // YYYY-MM-DD
  name: string;
  kind: NationalHolidayKind;
}

/**
 * Daftar Hari Libur Nasional & Cuti Bersama Republik Indonesia (SKB 3 Menteri)
 * untuk Tahun 2025, 2026, dan 2027.
 */
export const NATIONAL_HOLIDAYS_ID: NationalHolidayItem[] = [
  // ===================== 2025 =====================
  { id: 'nat-2025-01-01', date: '2025-01-01', name: 'Tahun Baru 2025 Masehi', kind: 'Libur Nasional' },
  { id: 'nat-2025-01-27', date: '2025-01-27', name: 'Isra Mikraj Nabi Muhammad SAW', kind: 'Libur Nasional' },
  { id: 'nat-2025-01-28', date: '2025-01-28', name: 'Cuti Bersama Tahun Baru Imlek 2576', kind: 'Cuti Bersama' },
  { id: 'nat-2025-01-29', date: '2025-01-29', name: 'Tahun Baru Imlek 2576 Kongzili', kind: 'Libur Nasional' },
  { id: 'nat-2025-03-28', date: '2025-03-28', name: 'Cuti Bersama Hari Suci Nyepi', kind: 'Cuti Bersama' },
  { id: 'nat-2025-03-29', date: '2025-03-29', name: 'Hari Suci Nyepi (Tahun Baru Saka 1947)', kind: 'Libur Nasional' },
  { id: 'nat-2025-03-31', date: '2025-03-31', name: 'Hari Raya Idulfitri 1446 H (Hari 1)', kind: 'Libur Nasional' },
  { id: 'nat-2025-04-01', date: '2025-04-01', name: 'Hari Raya Idulfitri 1446 H (Hari 2)', kind: 'Libur Nasional' },
  { id: 'nat-2025-04-02', date: '2025-04-02', name: 'Cuti Bersama Idulfitri 1446 H', kind: 'Cuti Bersama' },
  { id: 'nat-2025-04-03', date: '2025-04-03', name: 'Cuti Bersama Idulfitri 1446 H', kind: 'Cuti Bersama' },
  { id: 'nat-2025-04-04', date: '2025-04-04', name: 'Cuti Bersama Idulfitri 1446 H', kind: 'Cuti Bersama' },
  { id: 'nat-2025-04-07', date: '2025-04-07', name: 'Cuti Bersama Idulfitri 1446 H', kind: 'Cuti Bersama' },
  { id: 'nat-2025-04-18', date: '2025-04-18', name: 'Wafat Yesus Kristus', kind: 'Libur Nasional' },
  { id: 'nat-2025-04-20', date: '2025-04-20', name: 'Kebangkitan Yesus Kristus (Paskah)', kind: 'Libur Nasional' },
  { id: 'nat-2025-05-01', date: '2025-05-01', name: 'Hari Buruh Internasional', kind: 'Libur Nasional' },
  { id: 'nat-2025-05-12', date: '2025-05-12', name: 'Hari Raya Waisak 2569 BE', kind: 'Libur Nasional' },
  { id: 'nat-2025-05-13', date: '2025-05-13', name: 'Cuti Bersama Hari Raya Waisak', kind: 'Cuti Bersama' },
  { id: 'nat-2025-05-29', date: '2025-05-29', name: 'Kenaikan Yesus Kristus', kind: 'Libur Nasional' },
  { id: 'nat-2025-05-30', date: '2025-05-30', name: 'Cuti Bersama Kenaikan Yesus Kristus', kind: 'Cuti Bersama' },
  { id: 'nat-2025-06-01', date: '2025-06-01', name: 'Hari Lahir Pancasila', kind: 'Libur Nasional' },
  { id: 'nat-2025-06-06', date: '2025-06-06', name: 'Hari Raya Iduladha 1446 H', kind: 'Libur Nasional' },
  { id: 'nat-2025-06-09', date: '2025-06-09', name: 'Cuti Bersama Iduladha 1446 H', kind: 'Cuti Bersama' },
  { id: 'nat-2025-06-27', date: '2025-06-27', name: '1 Muharam Tahun Baru Islam 1447 H', kind: 'Libur Nasional' },
  { id: 'nat-2025-08-17', date: '2025-08-17', name: 'Proklamasi Kemerdekaan RI', kind: 'Libur Nasional' },
  { id: 'nat-2025-09-05', date: '2025-09-05', name: 'Maulid Nabi Muhammad SAW', kind: 'Libur Nasional' },
  { id: 'nat-2025-12-25', date: '2025-12-25', name: 'Kelahiran Yesus Kristus (Natal)', kind: 'Libur Nasional' },
  { id: 'nat-2025-12-26', date: '2025-12-26', name: 'Cuti Bersama Natal', kind: 'Cuti Bersama' },

  // ===================== 2026 =====================
  { id: 'nat-2026-01-01', date: '2026-01-01', name: 'Tahun Baru 2026 Masehi', kind: 'Libur Nasional' },
  { id: 'nat-2026-01-16', date: '2026-01-16', name: 'Isra Mikraj Nabi Muhammad SAW', kind: 'Libur Nasional' },
  { id: 'nat-2026-02-16', date: '2026-02-16', name: 'Cuti Bersama Tahun Baru Imlek 2577', kind: 'Cuti Bersama' },
  { id: 'nat-2026-02-17', date: '2026-02-17', name: 'Tahun Baru Imlek 2577 Kongzili', kind: 'Libur Nasional' },
  { id: 'nat-2026-03-18', date: '2026-03-18', name: 'Cuti Bersama Hari Suci Nyepi', kind: 'Cuti Bersama' },
  { id: 'nat-2026-03-19', date: '2026-03-19', name: 'Hari Suci Nyepi (Tahun Baru Saka 1948)', kind: 'Libur Nasional' },
  { id: 'nat-2026-03-20', date: '2026-03-20', name: 'Cuti Bersama Idulfitri 1447 H', kind: 'Cuti Bersama' },
  { id: 'nat-2026-03-21', date: '2026-03-21', name: 'Hari Raya Idulfitri 1447 H (Hari 1)', kind: 'Libur Nasional' },
  { id: 'nat-2026-03-22', date: '2026-03-22', name: 'Hari Raya Idulfitri 1447 H (Hari 2)', kind: 'Libur Nasional' },
  { id: 'nat-2026-03-23', date: '2026-03-23', name: 'Cuti Bersama Idulfitri 1447 H', kind: 'Cuti Bersama' },
  { id: 'nat-2026-03-24', date: '2026-03-24', name: 'Cuti Bersama Idulfitri 1447 H', kind: 'Cuti Bersama' },
  { id: 'nat-2026-04-03', date: '2026-04-03', name: 'Wafat Yesus Kristus', kind: 'Libur Nasional' },
  { id: 'nat-2026-04-05', date: '2026-04-05', name: 'Kebangkitan Yesus Kristus (Paskah)', kind: 'Libur Nasional' },
  { id: 'nat-2026-05-01', date: '2026-05-01', name: 'Hari Buruh Internasional', kind: 'Libur Nasional' },
  { id: 'nat-2026-05-14', date: '2026-05-14', name: 'Kenaikan Yesus Kristus', kind: 'Libur Nasional' },
  { id: 'nat-2026-05-15', date: '2026-05-15', name: 'Cuti Bersama Kenaikan Yesus Kristus', kind: 'Cuti Bersama' },
  { id: 'nat-2026-05-27', date: '2026-05-27', name: 'Hari Raya Iduladha 1447 H', kind: 'Libur Nasional' },
  { id: 'nat-2026-05-28', date: '2026-05-28', name: 'Cuti Bersama Iduladha 1447 H', kind: 'Cuti Bersama' },
  { id: 'nat-2026-05-31', date: '2026-05-31', name: 'Hari Raya Waisak 2570 BE', kind: 'Libur Nasional' },
  { id: 'nat-2026-06-01', date: '2026-06-01', name: 'Hari Lahir Pancasila', kind: 'Libur Nasional' },
  { id: 'nat-2026-06-16', date: '2026-06-16', name: '1 Muharam Tahun Baru Islam 1448 H', kind: 'Libur Nasional' },
  { id: 'nat-2026-08-17', date: '2026-08-17', name: 'Proklamasi Kemerdekaan RI', kind: 'Libur Nasional' },
  { id: 'nat-2026-08-25', date: '2026-08-25', name: 'Maulid Nabi Muhammad SAW', kind: 'Libur Nasional' },
  { id: 'nat-2026-12-24', date: '2026-12-24', name: 'Cuti Bersama Natal', kind: 'Cuti Bersama' },
  { id: 'nat-2026-12-25', date: '2026-12-25', name: 'Kelahiran Yesus Kristus (Natal)', kind: 'Libur Nasional' },

  // ===================== 2027 =====================
  { id: 'nat-2027-01-01', date: '2027-01-01', name: 'Tahun Baru 2027 Masehi', kind: 'Libur Nasional' },
  { id: 'nat-2027-01-05', date: '2027-01-05', name: 'Isra Mikraj Nabi Muhammad SAW', kind: 'Libur Nasional' },
  { id: 'nat-2027-02-05', date: '2027-02-05', name: 'Cuti Bersama Tahun Baru Imlek 2578', kind: 'Cuti Bersama' },
  { id: 'nat-2027-02-06', date: '2027-02-06', name: 'Tahun Baru Imlek 2578 Kongzili', kind: 'Libur Nasional' },
  { id: 'nat-2027-03-08', date: '2027-03-08', name: 'Hari Suci Nyepi (Tahun Baru Saka 1949)', kind: 'Libur Nasional' },
  { id: 'nat-2027-03-09', date: '2027-03-09', name: 'Cuti Bersama Idulfitri 1448 H', kind: 'Cuti Bersama' },
  { id: 'nat-2027-03-10', date: '2027-03-10', name: 'Hari Raya Idulfitri 1448 H (Hari 1)', kind: 'Libur Nasional' },
  { id: 'nat-2027-03-11', date: '2027-03-11', name: 'Hari Raya Idulfitri 1448 H (Hari 2)', kind: 'Libur Nasional' },
  { id: 'nat-2027-03-12', date: '2027-03-12', name: 'Cuti Bersama Idulfitri 1448 H', kind: 'Cuti Bersama' },
  { id: 'nat-2027-03-15', date: '2027-03-15', name: 'Cuti Bersama Idulfitri 1448 H', kind: 'Cuti Bersama' },
  { id: 'nat-2027-03-25', date: '2027-03-25', name: 'Cuti Bersama Wafat Yesus Kristus', kind: 'Cuti Bersama' },
  { id: 'nat-2027-03-26', date: '2027-03-26', name: 'Wafat Yesus Kristus', kind: 'Libur Nasional' },
  { id: 'nat-2027-03-28', date: '2027-03-28', name: 'Kebangkitan Yesus Kristus (Paskah)', kind: 'Libur Nasional' },
  { id: 'nat-2027-05-01', date: '2027-05-01', name: 'Hari Buruh Internasional', kind: 'Libur Nasional' },
  { id: 'nat-2027-05-06', date: '2027-05-06', name: 'Kenaikan Yesus Kristus', kind: 'Libur Nasional' },
  { id: 'nat-2027-05-17', date: '2027-05-17', name: 'Hari Raya Iduladha 1448 H', kind: 'Libur Nasional' },
  { id: 'nat-2027-05-18', date: '2027-05-18', name: 'Cuti Bersama Iduladha 1448 H', kind: 'Cuti Bersama' },
  { id: 'nat-2027-05-19', date: '2027-05-19', name: 'Cuti Bersama Hari Raya Waisak', kind: 'Cuti Bersama' },
  { id: 'nat-2027-05-20', date: '2027-05-20', name: 'Hari Raya Waisak 2571 BE', kind: 'Libur Nasional' },
  { id: 'nat-2027-06-01', date: '2027-06-01', name: 'Hari Lahir Pancasila', kind: 'Libur Nasional' },
  { id: 'nat-2027-06-06', date: '2027-06-06', name: '1 Muharam Tahun Baru Islam 1449 H', kind: 'Libur Nasional' },
  { id: 'nat-2027-08-15', date: '2027-08-15', name: 'Maulid Nabi Muhammad SAW', kind: 'Libur Nasional' },
  { id: 'nat-2027-08-17', date: '2027-08-17', name: 'Proklamasi Kemerdekaan RI', kind: 'Libur Nasional' },
  { id: 'nat-2027-12-24', date: '2027-12-24', name: 'Cuti Bersama Natal', kind: 'Cuti Bersama' },
  { id: 'nat-2027-12-25', date: '2027-12-25', name: 'Kelahiran Yesus Kristus (Natal)', kind: 'Libur Nasional' },
];

export function isNationalHolidayEventId(id: string): boolean {
  return typeof id === 'string' && id.startsWith('nat-');
}

export function nationalHolidayToCalendarEvent(
  item: NationalHolidayItem
): AcademicCalendarEvent {
  const [yearNum, monthNum] = item.date.split('-').map(Number);
  const academicYear =
    monthNum >= 7 ? `${yearNum}/${yearNum + 1}` : `${yearNum - 1}/${yearNum}`;
  const semester: 'Ganjil' | 'Genap' = monthNum >= 7 ? 'Ganjil' : 'Genap';

  return {
    id: item.id,
    unit: 'ALL',
    title: item.name,
    description:
      item.kind === 'Cuti Bersama'
        ? 'Cuti Bersama resmi berdasarkan SKB 3 Menteri Republik Indonesia.'
        : 'Hari Libur Nasional resmi berdasarkan SKB 3 Menteri Republik Indonesia.',
    startDate: item.date,
    endDate: item.date,
    category: 'Libur & Tanggal Merah',
    academicYear,
    semester,
    target: 'Semua Warga Sekolah',
    isHoliday: true,
    createdBy: item.kind,
    createdAt: `${yearNum}-01-01T00:00:00.000Z`,
  };
}

export const NATIONAL_HOLIDAY_EVENTS: AcademicCalendarEvent[] = NATIONAL_HOLIDAYS_ID.map(
  nationalHolidayToCalendarEvent
);

const NATIONAL_HOLIDAY_BY_DATE = new Map<string, NationalHolidayItem>(
  NATIONAL_HOLIDAYS_ID.map((item) => [item.date, item])
);

const NATIONAL_HOLIDAY_EVENT_BY_ID = new Map<string, AcademicCalendarEvent>(
  NATIONAL_HOLIDAY_EVENTS.map((ev) => [ev.id, ev])
);

export function getNationalHolidayByDate(isoDate: string): NationalHolidayItem | undefined {
  return NATIONAL_HOLIDAY_BY_DATE.get(isoDate);
}

export function getNationalHolidayCalendarEventById(
  id: string
): AcademicCalendarEvent | undefined {
  return NATIONAL_HOLIDAY_EVENT_BY_ID.get(id);
}

export function getNationalHolidaysForMonth(
  year: number,
  month1Based: number
): NationalHolidayItem[] {
  const prefix = `${year}-${String(month1Based).padStart(2, '0')}-`;
  return NATIONAL_HOLIDAYS_ID.filter((item) => item.date.startsWith(prefix));
}

/**
 * Menggabungkan agenda kustom sekolah dengan Hari Libur Nasional Indonesia
 * tanpa menduplikasi tanggal merah yang sudah dibuat manual oleh Admin.
 */
export function mergeWithNationalHolidays(
  customEvents: AcademicCalendarEvent[]
): AcademicCalendarEvent[] {
  const existingIds = new Set(customEvents.map((ev) => ev.id));
  const customHolidays = customEvents.filter(
    (ev) => ev.isHoliday || ev.category === 'Libur & Tanggal Merah'
  );

  const merged: AcademicCalendarEvent[] = [...customEvents];

  for (const natEv of NATIONAL_HOLIDAY_EVENTS) {
    if (existingIds.has(natEv.id)) continue;
    const natTitleNorm = natEv.title.toLowerCase();
    const duplicatedByCustom = customHolidays.some((c) => {
      if (natEv.startDate < c.startDate || natEv.startDate > (c.endDate || c.startDate)) {
        return false;
      }
      const cTitleNorm = c.title.toLowerCase();
      return (
        cTitleNorm === natTitleNorm ||
        cTitleNorm.includes(natTitleNorm) ||
        natTitleNorm.includes(cTitleNorm)
      );
    });
    if (!duplicatedByCustom) {
      merged.push(natEv);
    }
  }

  return merged;
}
