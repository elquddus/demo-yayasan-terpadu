const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

const MONTH_ALIAS_MAP: Record<string, number> = {
  jan: 1,
  januari: 1,
  january: 1,
  feb: 2,
  peb: 2,
  februari: 2,
  pebruari: 2,
  february: 2,
  mar: 3,
  maret: 3,
  march: 3,
  apr: 4,
  april: 4,
  mei: 5,
  may: 5,
  jun: 6,
  juni: 6,
  june: 6,
  jul: 7,
  juli: 7,
  july: 7,
  agu: 8,
  agt: 8,
  agus: 8,
  agust: 8,
  agustus: 8,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  okt: 10,
  oktober: 10,
  oct: 10,
  october: 10,
  nov: 11,
  nop: 11,
  november: 11,
  nopember: 11,
  des: 12,
  desember: 12,
  dec: 12,
  december: 12,
};

function toValidIsoDate(year: number, month: number, day: number): string {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return '';
  }
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return '';
  }
  const probe = new Date(year, month - 1, day);
  if (
    probe.getFullYear() !== year ||
    probe.getMonth() !== month - 1 ||
    probe.getDate() !== day
  ) {
    return '';
  }
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

export function parseDateSegmentToIso(rawDate: string): string {
  const clean = String(rawDate || '').trim();
  if (!clean) return '';

  // ISO format: YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(clean);
  if (isoMatch) {
    return toValidIsoDate(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));
  }

  // Numeric DMY format: DD-MM-YYYY or DD/MM/YYYY or DD.MM.YYYY
  const dmyMatch = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/.exec(clean);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    let year = Number(dmyMatch[3]);
    if (year < 100) {
      year += year >= 50 ? 1900 : 2000;
    }
    return toValidIsoDate(year, month, day);
  }

  // Named Indonesian/English month format: "15 Mei 2020" or "15-Mei-2020"
  const namedMatch = /^(\d{1,2})[\s.-]+([A-Za-z.]+)[\s,.-]+(\d{4})$/.exec(clean);
  if (namedMatch) {
    const day = Number(namedMatch[1]);
    const monthKey = namedMatch[2].replace(/\./g, '').toLowerCase();
    const year = Number(namedMatch[3]);
    const month = MONTH_ALIAS_MAP[monthKey];
    if (month) {
      return toValidIsoDate(year, month, day);
    }
  }

  return '';
}

export function parseBirthPlaceDate(raw?: string | null): {
  birthPlace: string;
  birthDateIso: string;
} {
  const clean = String(raw || '').trim();
  if (!clean) {
    return { birthPlace: '', birthDateIso: '' };
  }

  // Case 1: Comma-separated "Tempat, Tanggal" (use last comma in case city has sub-info)
  const commaIdx = clean.lastIndexOf(',');
  if (commaIdx !== -1) {
    const left = clean.slice(0, commaIdx).trim();
    const right = clean.slice(commaIdx + 1).trim();
    const parsedRight = parseDateSegmentToIso(right);
    if (parsedRight) {
      return { birthPlace: left, birthDateIso: parsedRight };
    }
  }

  // Case 2: Pure date without place
  const directIso = parseDateSegmentToIso(clean);
  if (directIso) {
    return { birthPlace: '', birthDateIso: directIso };
  }

  // Case 3: Space-separated without comma, e.g. "Jakarta 15 Mei 2020" or "Jakarta 15-05-2020"
  const trailingNamed = /^(.*?)\s+(\d{1,2}[\s.-]+[A-Za-z.]+[\s,.-]+\d{4})$/.exec(clean);
  if (trailingNamed) {
    const iso = parseDateSegmentToIso(trailingNamed[2]);
    if (iso) {
      return { birthPlace: trailingNamed[1].replace(/,+\s*$/, '').trim(), birthDateIso: iso };
    }
  }

  const trailingNumeric = /^(.*?)\s+(\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}|\d{4}[-/.]\d{1,2}[-/.]\d{1,2})$/.exec(
    clean
  );
  if (trailingNumeric) {
    const iso = parseDateSegmentToIso(trailingNumeric[2]);
    if (iso) {
      return { birthPlace: trailingNumeric[1].replace(/,+\s*$/, '').trim(), birthDateIso: iso };
    }
  }

  // Case 4: Place only (no parseable date yet)
  return { birthPlace: clean, birthDateIso: '' };
}

export function formatBirthDateID(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDate || '').trim());
  if (!match) return '';
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (monthIdx < 0 || monthIdx > 11 || day < 1 || day > 31) return '';
  return `${day} ${MONTH_NAMES_ID[monthIdx]} ${year}`;
}

export function formatBirthPlaceDate(birthPlace: string, birthDateIso: string): string {
  const place = String(birthPlace || '').replace(/,+$/g, '').trim();
  const formattedDate = formatBirthDateID(birthDateIso);
  if (place && formattedDate) {
    return `${place}, ${formattedDate}`;
  }
  if (formattedDate) {
    return formattedDate;
  }
  return place;
}
