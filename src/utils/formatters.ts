export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatNumberID(num: number): string {
  return new Intl.NumberFormat('id-ID').format(num);
}

export function parseLocalISO(dateStr: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) {
    const parsed = new Date(dateStr);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const date = new Date(y, m - 1, d);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatLocalISO(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function getLocalTodayISO(): string {
  return formatLocalISO(new Date());
}

const ID_MONTH_LOOKUP: Record<string, number> = {
  jan: 1,
  januari: 1,
  feb: 2,
  februari: 2,
  mar: 3,
  maret: 3,
  apr: 4,
  april: 4,
  mei: 5,
  may: 5,
  jun: 6,
  juni: 6,
  jul: 7,
  juli: 7,
  agu: 8,
  agt: 8,
  agustus: 8,
  aug: 8,
  sep: 9,
  sept: 9,
  september: 9,
  okt: 10,
  oktober: 10,
  oct: 10,
  nov: 11,
  november: 11,
  des: 12,
  desember: 12,
  dec: 12,
};

function pad2(num: number): string {
  return String(num).padStart(2, '0');
}

function getJakartaDateTimeParts(date: Date): {
  day: string;
  month: string;
  year: string;
  hour: string;
  minute: string;
} {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Jakarta',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(date);
    const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
    const hourRaw = get('hour');
    return {
      day: get('day') || pad2(date.getDate()),
      month: get('month') || pad2(date.getMonth() + 1),
      year: get('year') || String(date.getFullYear()),
      hour: hourRaw === '24' ? '00' : hourRaw || pad2(date.getHours()),
      minute: get('minute') || pad2(date.getMinutes()),
    };
  } catch {
    return {
      day: pad2(date.getDate()),
      month: pad2(date.getMonth() + 1),
      year: String(date.getFullYear()),
      hour: pad2(date.getHours()),
      minute: pad2(date.getMinutes()),
    };
  }
}

function normalizeTimeSuffix(rawTime: string): string {
  const cleaned = rawTime.replace(/^[\s,·•-]+/, '').trim();
  if (!cleaned) return '';
  const hhmm = /^(\d{1,2})[:.](\d{2})(?::\d{2})?(?:\s*(WIB|WITA|WIT))?$/i.exec(cleaned);
  if (hhmm) {
    const tz = hhmm[3] ? hhmm[3].toUpperCase() : 'WIB';
    return `${pad2(Number(hhmm[1]))}:${hhmm[2]} ${tz}`;
  }
  return cleaned;
}

/**
 * Format tanggal ke standar hari - bulan - tahun (DD-MM-YYYY), mis. "02-12-2026".
 * Mendukung ISO YYYY-MM-DD, DD-MM-YYYY, DD/MM/YYYY, ISO timestamp, Date, epoch ms, dan tanggal teks Indonesia.
 */
export function formatDateDMY(value?: string | number | Date | null): string {
  if (value === null || value === undefined) return '-';
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return '-';
    return `${pad2(value.getDate())}-${pad2(value.getMonth() + 1)}-${value.getFullYear()}`;
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return '-';
    const p = getJakartaDateTimeParts(new Date(value));
    return `${p.day}-${p.month}-${p.year}`;
  }

  const raw = String(value).trim();
  if (!raw || raw === '-') return raw || '-';

  // ISO date-time with T (e.g. 2026-12-02T08:05:24.000Z)
  if (/^\d{4}-\d{2}-\d{2}T/.test(raw)) {
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) {
      const p = getJakartaDateTimeParts(parsed);
      return `${p.day}-${p.month}-${p.year}`;
    }
  }

  // Starts with YYYY-MM-DD or YYYY/MM/DD
  const ymd = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})\b/.exec(raw);
  if (ymd) {
    return `${pad2(Number(ymd[3]))}-${pad2(Number(ymd[2]))}-${ymd[1]}`;
  }

  // Starts with DD-MM-YYYY or DD/MM/YYYY
  const dmy = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})\b/.exec(raw);
  if (dmy) {
    return `${pad2(Number(dmy[1]))}-${pad2(Number(dmy[2]))}-${dmy[3]}`;
  }

  // Indonesian text date: "15 Nov 2026" / "2 Desember 2026"
  const textMatch = /^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})\b/.exec(raw);
  if (textMatch) {
    const monthNum = ID_MONTH_LOOKUP[textMatch[2].toLowerCase()];
    if (monthNum) {
      return `${pad2(Number(textMatch[1]))}-${pad2(monthNum)}-${textMatch[3]}`;
    }
  }

  const fallback = parseLocalISO(raw);
  if (fallback) {
    return `${pad2(fallback.getDate())}-${pad2(fallback.getMonth() + 1)}-${fallback.getFullYear()}`;
  }

  return raw;
}

/**
 * Format timestamp (tanggal + jam) ke standar hari - bulan - tahun (DD-MM-YYYY HH:mm WIB).
 * Jika hanya berisi tanggal, mengembalikan DD-MM-YYYY. Jika hanya berisi jam (mis. "08:15 WIB"), mempertahankan jamnya.
 */
export function formatDateTimeDMY(value?: string | number | Date | null): string {
  if (value === null || value === undefined) return '-';
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return '-';
    const p = getJakartaDateTimeParts(value);
    return `${p.day}-${p.month}-${p.year} ${p.hour}:${p.minute} WIB`;
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return '-';
    const p = getJakartaDateTimeParts(new Date(value));
    return `${p.day}-${p.month}-${p.year} ${p.hour}:${p.minute} WIB`;
  }

  const raw = String(value).trim();
  if (!raw || raw === '-') return raw || '-';

  // Time-only string (e.g. "08:15 WIB")
  if (/^\d{1,2}[:.]\d{2}(?:\s*(?:WIB|WITA|WIT))?$/i.test(raw)) {
    return normalizeTimeSuffix(raw);
  }

  // ISO date-time with T (e.g. 2026-12-02T08:05:24.000Z)
  if (/^\d{4}-\d{2}-\d{2}T/.test(raw)) {
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) {
      const p = getJakartaDateTimeParts(parsed);
      return `${p.day}-${p.month}-${p.year} ${p.hour}:${p.minute} WIB`;
    }
  }

  // Starts with YYYY-MM-DD or YYYY/MM/DD + optional time
  const ymd = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(.*)$/.exec(raw);
  if (ymd) {
    const datePart = `${pad2(Number(ymd[3]))}-${pad2(Number(ymd[2]))}-${ymd[1]}`;
    const timePart = normalizeTimeSuffix(ymd[4]);
    return timePart ? `${datePart} ${timePart}` : datePart;
  }

  // Starts with DD-MM-YYYY or DD/MM/YYYY + optional time
  const dmy = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(.*)$/.exec(raw);
  if (dmy) {
    const datePart = `${pad2(Number(dmy[1]))}-${pad2(Number(dmy[2]))}-${dmy[3]}`;
    const timePart = normalizeTimeSuffix(dmy[4]);
    return timePart ? `${datePart} ${timePart}` : datePart;
  }

  // Indonesian text date + optional time: "15 Nov 2026, 09:15 WIB"
  const textMatch = /^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})(.*)$/.exec(raw);
  if (textMatch) {
    const monthNum = ID_MONTH_LOOKUP[textMatch[2].toLowerCase()];
    if (monthNum) {
      const datePart = `${pad2(Number(textMatch[1]))}-${pad2(monthNum)}-${textMatch[3]}`;
      const timePart = normalizeTimeSuffix(textMatch[4]);
      return timePart ? `${datePart} ${timePart}` : datePart;
    }
  }

  return formatDateDMY(raw);
}

/**
 * Mengubah berbagai format timestamp (YYYY-MM-DD, DD-MM-YYYY, ISO) menjadi kunci sortir YYYY-MM-DD HH:mm.
 */
export function parseTimestampToSortableISO(raw?: string | null): string {
  const str = String(raw || '').trim();
  if (!str) return '0000-00-00 00:00';

  if (/^\d{4}-\d{2}-\d{2}T/.test(str)) {
    const parsed = new Date(str);
    if (!Number.isNaN(parsed.getTime())) {
      const p = getJakartaDateTimeParts(parsed);
      return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
    }
  }

  const ymd = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[\s,·•-]+(\d{1,2})[:.](\d{2}))?/.exec(str);
  if (ymd) {
    const hh = ymd[4] ? pad2(Number(ymd[4])) : '00';
    const mm = ymd[5] || '00';
    return `${ymd[1]}-${pad2(Number(ymd[2]))}-${pad2(Number(ymd[3]))} ${hh}:${mm}`;
  }

  const dmy = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:[\s,·•-]+(\d{1,2})[:.](\d{2}))?/.exec(str);
  if (dmy) {
    const hh = dmy[4] ? pad2(Number(dmy[4])) : '00';
    const mm = dmy[5] || '00';
    return `${dmy[3]}-${pad2(Number(dmy[2]))}-${pad2(Number(dmy[1]))} ${hh}:${mm}`;
  }

  const textMatch = /^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})(?:[\s,·•-]+(\d{1,2})[:.](\d{2}))?/.exec(str);
  if (textMatch) {
    const monthNum = ID_MONTH_LOOKUP[textMatch[2].toLowerCase()];
    if (monthNum) {
      const hh = textMatch[4] ? pad2(Number(textMatch[4])) : '00';
      const mm = textMatch[5] || '00';
      return `${textMatch[3]}-${pad2(monthNum)}-${pad2(Number(textMatch[1]))} ${hh}:${mm}`;
    }
  }

  return '0000-00-00 00:00';
}

export function formatDateID(dateStr: string): string {
  if (!dateStr) return '';
  return formatDateDMY(dateStr);
}

const HIJRI_MONTHS_ID = [
  'Muharram',
  'Safar',
  'Rabiul Awal',
  'Rabiul Akhir',
  'Jumadil Awal',
  'Jumadil Akhir',
  'Rajab',
  'Syaban',
  'Ramadan',
  'Syawal',
  'Zulkaidah',
  'Zulhijah',
];

function gregorianToHijriFallback(date: Date): { day: number; month: number; year: number } {
  // Tabular Islamic calendar conversion (Kuwaiti algorithm)
  const jd =
    Math.floor((1461 * (date.getFullYear() + 4800 + Math.floor((date.getMonth() + 1 - 14) / 12))) / 4) +
    Math.floor((367 * (date.getMonth() + 1 - 2 - 12 * Math.floor((date.getMonth() + 1 - 14) / 12))) / 12) -
    Math.floor((3 * Math.floor((date.getFullYear() + 4900 + Math.floor((date.getMonth() + 1 - 14) / 12)) / 100)) / 4) +
    date.getDate() -
    32075;
  const l = jd - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  const l2 = l - 10631 * n + 354;
  const j =
    Math.floor((10985 - l2) / 5316) * Math.floor((50 * l2) / 17719) +
    Math.floor(l2 / 5670) * Math.floor((43 * l2) / 15238);
  const l3 =
    l2 -
    Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
    Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
    29;
  const month = Math.floor((24 * l3) / 709);
  const day = l3 - Math.floor((709 * month) / 24);
  const year = 30 * n + j - 30;
  return { day, month, year };
}

const HIJRI_SHORT_MONTHS_ID = [
  'Muh',
  'Saf',
  'R.Aw',
  'R.Ak',
  'J.Aw',
  'J.Ak',
  'Raj',
  'Sya',
  'Ram',
  'Syw',
  'Zulq',
  'Zulh',
];

export interface HijriDateParts {
  day: number;
  month: number;
  monthName: string;
  shortMonthName: string;
  year: number;
  formatted: string;
}

export function getHijriDateParts(dateStr: string): HijriDateParts | null {
  const date = parseLocalISO(dateStr);
  if (!date) return null;

  const locales = [
    'en-u-ca-islamic-umalqura',
    'en-u-ca-islamic-civil',
    'en-u-ca-islamic',
  ];

  for (const locale of locales) {
    try {
      const parts = new Intl.DateTimeFormat(locale, {
        day: 'numeric',
        month: 'numeric',
        year: 'numeric',
      }).formatToParts(date);

      const dayNum = Number(parts.find((p) => p.type === 'day')?.value);
      const monthNum = Number(parts.find((p) => p.type === 'month')?.value);
      const yearNum = Number(parts.find((p) => p.type === 'year')?.value);

      if (
        Number.isFinite(dayNum) &&
        Number.isFinite(monthNum) &&
        monthNum >= 1 &&
        monthNum <= 12 &&
        Number.isFinite(yearNum) &&
        yearNum >= 1300 &&
        yearNum < 1700
      ) {
        const monthName = HIJRI_MONTHS_ID[monthNum - 1] ?? '';
        const shortMonthName = HIJRI_SHORT_MONTHS_ID[monthNum - 1] ?? monthName.slice(0, 3);
        return {
          day: dayNum,
          month: monthNum,
          monthName,
          shortMonthName,
          year: yearNum,
          formatted: `${dayNum} ${monthName} ${yearNum} H`,
        };
      }
    } catch {
      // Try next calendar locale
    }
  }

  const fb = gregorianToHijriFallback(date);
  const monthName = HIJRI_MONTHS_ID[fb.month - 1] ?? '';
  const shortMonthName = HIJRI_SHORT_MONTHS_ID[fb.month - 1] ?? monthName.slice(0, 3);
  if (!monthName) return null;
  return {
    day: fb.day,
    month: fb.month,
    monthName,
    shortMonthName,
    year: fb.year,
    formatted: `${fb.day} ${monthName} ${fb.year} H`,
  };
}

export function formatHijriDateID(dateStr: string): string {
  return getHijriDateParts(dateStr)?.formatted ?? '';
}

export function formatHijriMonthRangeID(year: number, month: number): string {
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const startIso = `${year}-${String(month).padStart(2, '0')}-01`;
  const endIso = `${year}-${String(month).padStart(2, '0')}-${String(daysInMonth).padStart(2, '0')}`;
  const start = getHijriDateParts(startIso);
  const end = getHijriDateParts(endIso);
  if (!start || !end) return start?.formatted || end?.formatted || '';
  if (start.month === end.month && start.year === end.year) {
    return `${start.monthName} ${start.year} H`;
  }
  if (start.year === end.year) {
    return `${start.monthName} – ${end.monthName} ${end.year} H`;
  }
  return `${start.monthName} ${start.year} H – ${end.monthName} ${end.year} H`;
}

export function formatShortDateID(dateStr: string): string {
  if (!dateStr) return '';
  return formatDateDMY(dateStr);
}

export function getCurrentTimeWIB(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm} WIB`;
}

export function getTodayISO(): string {
  return getLocalTodayISO();
}

export function generateReceiptNumber(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `KW-MJ/${y}${m}/${rand}`;
}

export function isSchoolWeekday(dateStr: string): boolean {
  const date = parseLocalISO(dateStr);
  if (!date) return true;
  const day = date.getDay();
  return day >= 1 && day <= 5;
}

export function getWeekdayNameID(dateStr: string): string {
  const date = parseLocalISO(dateStr);
  if (!date) return '';
  const names = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  return names[date.getDay()] ?? '';
}

export interface SchoolWeekdayItem {
  date: string;
  dayName: string;
  shortDay: string;
  label: string;
}

export function getSchoolWeekdaysForDate(
  anchorIso: string,
  weekOffset: number = 0
): SchoolWeekdayItem[] {
  const base = parseLocalISO(anchorIso) ?? new Date();
  const dow = base.getDay(); // 0=Sun, 1=Mon ... 6=Sat
  const diffToMonday = (dow === 0 ? -6 : 1 - dow) + weekOffset * 7;
  const monday = new Date(base.getFullYear(), base.getMonth(), base.getDate() + diffToMonday);

  const dayMeta = [
    { dayName: 'Senin', shortDay: 'Sen' },
    { dayName: 'Selasa', shortDay: 'Sel' },
    { dayName: 'Rabu', shortDay: 'Rab' },
    { dayName: 'Kamis', shortDay: 'Kam' },
    { dayName: 'Jumat', shortDay: 'Jum' },
  ];

  return dayMeta.map((meta, idx) => {
    const dt = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx);
    const iso = formatLocalISO(dt);
    const dmyDate = formatDateDMY(dt);
    return {
      date: iso,
      dayName: meta.dayName,
      shortDay: meta.shortDay,
      label: `${meta.shortDay}, ${dmyDate}`,
    };
  });
}

export function getDefaultSchoolDayISO(todayIso: string): string {
  if (isSchoolWeekday(todayIso)) return todayIso;
  const weekdays = getSchoolWeekdaysForDate(todayIso, 0);
  return weekdays[4].date; // Jumat pekan aktif saat akhir pekan
}

export function normalizeWhatsAppPhone(rawPhone: string): string {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('62')) return `0${digits.slice(2)}`;
  if (digits.startsWith('8')) return `0${digits}`;
  return digits;
}

export function formatClassGroupLabel(classGroup?: string | null): string {
  if (!classGroup) return '';
  if (classGroup === 'RA B1') return 'RA B1-Mekkah';
  if (classGroup === 'RA B2') return 'RA B2-Madinah';
  return classGroup;
}


