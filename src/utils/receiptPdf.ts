import { SCHOOL_INFO } from '../data/initialData';
import { DigitalReceipt, SchoolUnit, Student } from '../types/school';
import {
  formatClassGroupLabel,
  formatDateID,
  formatDateTimeDMY,
  formatRupiah,
  parseTimestampToSortableISO,
} from './formatters';
import { isTPAClassGroup, resolveRecordUnit } from './unitConfig';

export const RECEIPT_LOGO_URL = '/logo-cendekia.jpg';

export interface EmbeddedJpegAsset {
  bytes: Uint8Array;
  width: number;
  height: number;
}

type RgbTuple = [number, number, number];

let cachedLogoAsset: EmbeddedJpegAsset | null | undefined = undefined;
let logoLoadPromise: Promise<EmbeddedJpegAsset | null> | null = null;

export function preloadReceiptLogo(): Promise<EmbeddedJpegAsset | null> {
  if (cachedLogoAsset !== undefined) {
    return Promise.resolve(cachedLogoAsset);
  }
  if (logoLoadPromise) return logoLoadPromise;

  logoLoadPromise = (async () => {
    try {
      if (typeof window === 'undefined') return null;

      // Render via offscreen canvas to produce a crisp, lightweight baseline RGB JPEG
      const asset = await new Promise<EmbeddedJpegAsset | null>((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          try {
            const targetW = 300;
            const aspect =
              img.naturalWidth > 0 ? img.naturalHeight / img.naturalWidth : 1435 / 1600;
            const targetH = Math.max(1, Math.round(targetW * aspect));
            const canvas = document.createElement('canvas');
            canvas.width = targetW;
            canvas.height = targetH;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              resolve(null);
              return;
            }
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, targetW, targetH);
            ctx.drawImage(img, 0, 0, targetW, targetH);
            canvas.toBlob(
              async (blob) => {
                if (!blob) {
                  resolve(null);
                  return;
                }
                const buf = await blob.arrayBuffer();
                resolve({
                  bytes: new Uint8Array(buf),
                  width: targetW,
                  height: targetH,
                });
              },
              'image/jpeg',
              0.94
            );
          } catch {
            resolve(null);
          }
        };
        img.onerror = () => resolve(null);
        img.src = RECEIPT_LOGO_URL;
      });

      if (asset) {
        cachedLogoAsset = asset;
        return asset;
      }

      // Fallback: fetch original baseline JPEG directly
      const res = await fetch(RECEIPT_LOGO_URL);
      if (!res.ok) {
        cachedLogoAsset = null;
        return null;
      }
      const buf = await res.arrayBuffer();
      const fallbackAsset: EmbeddedJpegAsset = {
        bytes: new Uint8Array(buf),
        width: 1600,
        height: 1435,
      };
      cachedLogoAsset = fallbackAsset;
      return fallbackAsset;
    } catch {
      cachedLogoAsset = null;
      return null;
    } finally {
      logoLoadPromise = null;
    }
  })();

  return logoLoadPromise;
}

function concatUint8Arrays(parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const total = parts.reduce((sum, p) => sum + p.length, 0);
  const out = new Uint8Array(new ArrayBuffer(total));
  let pos = 0;
  for (const p of parts) {
    out.set(p, pos);
    pos += p.length;
  }
  return out;
}

export function resolveReceiptUnit(
  receipt: DigitalReceipt,
  students?: Pick<Student, 'id' | 'unit' | 'classGroup'>[]
): SchoolUnit {
  if (receipt.unit === 'TPA' || receipt.unit === 'RA') return receipt.unit;
  if (isTPAClassGroup(receipt.classGroup)) return 'TPA';
  if (
    receipt.items.some(
      (item) =>
        item.category === 'Syahriah TPA' ||
        item.title.toLowerCase().includes('tpa') ||
        item.title.toLowerCase().includes('syahriah')
    )
  ) {
    return 'TPA';
  }
  const matchedStudent = students?.find((s) => s.id === receipt.studentId);
  if (matchedStudent) return resolveRecordUnit(matchedStudent);
  return 'RA';
}

const TERBILANG_SATUAN = [
  '',
  'Satu',
  'Dua',
  'Tiga',
  'Empat',
  'Lima',
  'Enam',
  'Tujuh',
  'Delapan',
  'Sembilan',
  'Sepuluh',
  'Sebelas',
];

function terbilangNumber(n: number): string {
  const val = Math.floor(Math.abs(n));
  if (val < 12) return TERBILANG_SATUAN[val];
  if (val < 20) return `${terbilangNumber(val - 10)} Belas`;
  if (val < 100) {
    const rest = val % 10;
    return `${terbilangNumber(Math.floor(val / 10))} Puluh${rest ? ` ${terbilangNumber(rest)}` : ''}`;
  }
  if (val < 200) {
    const rest = val - 100;
    return `Seratus${rest ? ` ${terbilangNumber(rest)}` : ''}`;
  }
  if (val < 1000) {
    const rest = val % 100;
    return `${terbilangNumber(Math.floor(val / 100))} Ratus${rest ? ` ${terbilangNumber(rest)}` : ''}`;
  }
  if (val < 2000) {
    const rest = val - 1000;
    return `Seribu${rest ? ` ${terbilangNumber(rest)}` : ''}`;
  }
  if (val < 1_000_000) {
    const rest = val % 1000;
    return `${terbilangNumber(Math.floor(val / 1000))} Ribu${rest ? ` ${terbilangNumber(rest)}` : ''}`;
  }
  if (val < 1_000_000_000) {
    const rest = val % 1_000_000;
    return `${terbilangNumber(Math.floor(val / 1_000_000))} Juta${rest ? ` ${terbilangNumber(rest)}` : ''}`;
  }
  const rest = val % 1_000_000_000;
  return `${terbilangNumber(Math.floor(val / 1_000_000_000))} Miliar${rest ? ` ${terbilangNumber(rest)}` : ''}`;
}

export function formatTerbilangRupiah(amount: number): string {
  const rounded = Math.round(Number(amount) || 0);
  if (rounded <= 0) return 'Nol Rupiah';
  return `${terbilangNumber(rounded).replace(/\s+/g, ' ').trim()} Rupiah`;
}

function normalizePdfAscii(input: string): string {
  return input
    .replace(/·/g, '|')
    .replace(/[–—]/g, '-')
    .normalize('NFKD')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapePdfText(input: string): string {
  const ascii = normalizePdfAscii(input);
  return ascii
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

/**
 * Accurate proportional width approximation for PDF Type1 Helvetica / Helvetica-Bold
 * (in points) so right-alignment, centering, and line-wrapping never collide.
 */
function estimateHelveticaWidth(
  text: string,
  size: number,
  style: 'regular' | 'bold' | 'italic' = 'regular'
): number {
  const clean = normalizePdfAscii(text);
  let units = 0;
  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    if (ch === ' ') {
      units += 0.28;
    } else if ('iljtI1.,:;|!\'`'.includes(ch)) {
      units += 0.28;
    } else if ('fr()-/[]'.includes(ch)) {
      units += 0.35;
    } else if ('abcdeghknopqsuvxyz023456789?'.includes(ch)) {
      units += 0.56;
    } else if ('mwMW@%'.includes(ch)) {
      units += 0.84;
    } else if (ch >= 'A' && ch <= 'Z') {
      units += 0.69;
    } else {
      units += 0.56;
    }
  }
  const weightFactor = style === 'bold' ? 1.055 : 1.0;
  return units * size * weightFactor;
}

function wrapTextToWidth(
  text: string,
  maxWidth: number,
  size: number,
  style: 'regular' | 'bold' | 'italic' = 'regular'
): string[] {
  const clean = normalizePdfAscii(text);
  if (!clean) return ['-'];

  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  const pushLongWord = (word: string) => {
    let chunk = '';
    for (const ch of word) {
      if (
        chunk &&
        estimateHelveticaWidth(chunk + ch, size, style) > maxWidth
      ) {
        lines.push(chunk);
        chunk = ch;
      } else {
        chunk += ch;
      }
    }
    if (chunk) {
      current = chunk;
    }
  };

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (estimateHelveticaWidth(candidate, size, style) <= maxWidth) {
      current = candidate;
    } else if (!current) {
      pushLongWord(word);
    } else {
      lines.push(current);
      if (estimateHelveticaWidth(word, size, style) <= maxWidth) {
        current = word;
      } else {
        current = '';
        pushLongWord(word);
      }
    }
  }

  if (current) lines.push(current);
  return lines.length > 0 ? lines : ['-'];
}

const FULL_MONTH_NAMES_ID = [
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
];

function formatSignatureDateID(paidAt: string): string {
  const sortable = parseTimestampToSortableISO(paidAt);
  if (sortable && !sortable.startsWith('0000')) {
    const year = Number(sortable.slice(0, 4));
    const monthIdx = Number(sortable.slice(5, 7)) - 1;
    const day = Number(sortable.slice(8, 10));
    if (
      Number.isFinite(year) &&
      monthIdx >= 0 &&
      monthIdx < 12 &&
      Number.isFinite(day) &&
      day >= 1 &&
      day <= 31
    ) {
      return `${day} ${FULL_MONTH_NAMES_ID[monthIdx]} ${year}`;
    }
    return formatDateID(sortable.slice(0, 10));
  }
  return formatDateTimeDMY(paidAt);
}

export function buildReceiptPdfBlob(
  receipt: DigitalReceipt,
  resolvedUnit?: SchoolUnit,
  logoAsset?: EmbeddedJpegAsset | null
): Blob {
  const unit = resolvedUnit ?? resolveReceiptUnit(receipt);
  const unitHeaderLabel =
    unit === 'TPA' ? 'Unit TPA Cendekia Nusantara' : 'Unit RA Cendekia Nusantara';
  const studentFieldLabel = unit === 'TPA' ? 'Nama Santri' : 'Nama Murid';
  const groupFieldLabel = unit === 'TPA' ? 'Halaqah' : 'Kelas / Kelompok';
  const treasurerRoleLabel =
    unit === 'TPA' ? 'Bendahara Unit TPA' : 'Bendahara Unit RA';

  // Exact unit brand palette matching unitTheme.ts (Unit RA = Navy #1B3B6F, Unit TPA = Emerald #0F766E)
  const primaryRgb: RgbTuple =
    unit === 'TPA' ? [0.106, 0.420, 0.275] : [0.106, 0.231, 0.435]; // #0F766E (TPA) / #1B3B6F (RA)
  const headerSubRgb1: RgbTuple =
    unit === 'TPA' ? [0.859, 0.957, 0.906] : [0.863, 0.914, 0.980];
  const headerSubRgb2: RgbTuple =
    unit === 'TPA' ? [0.757, 0.914, 0.835] : [0.765, 0.843, 0.957];
  const goldAccentRgb: RgbTuple = [0.773, 0.608, 0.153]; // #C59B27 Heritage Gold
  const softAccentBg: RgbTuple =
    unit === 'TPA' ? [0.925, 0.969, 0.945] : [0.933, 0.953, 0.980]; // #EAF7F6 (TPA) / #EEF3FA (RA)
  const accentBorderRgb: RgbTuple =
    unit === 'TPA' ? [0.145, 0.510, 0.341] : [0.220, 0.376, 0.631]; // #258257 (TPA) / #3860A1 (RA)
  const inkRgb: RgbTuple = [0.059, 0.090, 0.165]; // #0F172A
  const bodyRgb: RgbTuple = [0.200, 0.255, 0.333]; // #334155
  const mutedRgb: RgbTuple = [0.392, 0.455, 0.545]; // #64748B
  const subtleSurfaceRgb: RgbTuple = [0.973, 0.980, 0.988]; // #F8FAFC
  const tableHeaderBg: RgbTuple = [0.945, 0.961, 0.976]; // #F1F5F9
  const hairlineRgb: RgbTuple = [0.847, 0.878, 0.914]; // #D8E0E9
  const dividerLightRgb: RgbTuple = [0.902, 0.922, 0.945]; // #E6EBF1
  const verifiedGreenRgb: RgbTuple = [0.106, 0.420, 0.275]; // #0F766E

  const pageWidth = 595;
  const pageHeight = 842;
  const frameX = 34;
  const frameW = pageWidth - frameX * 2; // 527pt
  const innerPadX = 22;
  const contentX = frameX + innerPadX; // 56pt
  const contentW = frameW - innerPadX * 2; // 483pt
  const contentRightX = contentX + contentW; // 539pt

  const cmds: string[] = [];

  const n = (v: number) => v.toFixed(2);

  const roundedRectPath = (
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    topOnly = false
  ) => {
    const rad = Math.min(r, w / 2, h / 2);
    const k = rad * 0.55228475;
    if (topOnly) {
      return [
        `${n(x)} ${n(y)} m`,
        `${n(x + w)} ${n(y)} l`,
        `${n(x + w)} ${n(y + h - rad)} l`,
        `${n(x + w)} ${n(y + h - rad + k)} ${n(x + w - rad + k)} ${n(y + h)} ${n(x + w - rad)} ${n(y + h)} c`,
        `${n(x + rad)} ${n(y + h)} l`,
        `${n(x + rad - k)} ${n(y + h)} ${n(x)} ${n(y + h - rad + k)} ${n(x)} ${n(y + h - rad)} c`,
        'h',
      ].join(' ');
    }
    return [
      `${n(x + rad)} ${n(y)} m`,
      `${n(x + w - rad)} ${n(y)} l`,
      `${n(x + w - rad + k)} ${n(y)} ${n(x + w)} ${n(y + rad - k)} ${n(x + w)} ${n(y + rad)} c`,
      `${n(x + w)} ${n(y + h - rad)} l`,
      `${n(x + w)} ${n(y + h - rad + k)} ${n(x + w - rad + k)} ${n(y + h)} ${n(x + w - rad)} ${n(y + h)} c`,
      `${n(x + rad)} ${n(y + h)} l`,
      `${n(x + rad - k)} ${n(y + h)} ${n(x)} ${n(y + h - rad + k)} ${n(x)} ${n(y + h - rad)} c`,
      `${n(x)} ${n(y + rad)} l`,
      `${n(x)} ${n(y + rad - k)} ${n(x + rad - k)} ${n(y)} ${n(x + rad)} ${n(y)} c`,
      'h',
    ].join(' ');
  };

  const drawRoundedRect = (
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    fillRgb?: RgbTuple,
    strokeRgb?: RgbTuple,
    lineWidth = 0.85,
    topOnly = false
  ) => {
    const path = roundedRectPath(x, y, w, h, r, topOnly);
    if (fillRgb && strokeRgb) {
      cmds.push(
        `q ${lineWidth} w ${fillRgb[0]} ${fillRgb[1]} ${fillRgb[2]} rg ${strokeRgb[0]} ${strokeRgb[1]} ${strokeRgb[2]} RG ${path} B Q`
      );
    } else if (fillRgb) {
      cmds.push(`q ${fillRgb[0]} ${fillRgb[1]} ${fillRgb[2]} rg ${path} f Q`);
    } else if (strokeRgb) {
      cmds.push(
        `q ${lineWidth} w ${strokeRgb[0]} ${strokeRgb[1]} ${strokeRgb[2]} RG ${path} S Q`
      );
    }
  };

  const drawRect = (
    x: number,
    y: number,
    w: number,
    h: number,
    fillRgb?: RgbTuple,
    strokeRgb?: RgbTuple,
    lineWidth = 0.75
  ) => {
    if (fillRgb && strokeRgb) {
      cmds.push(
        `q ${lineWidth} w ${fillRgb[0]} ${fillRgb[1]} ${fillRgb[2]} rg ${strokeRgb[0]} ${strokeRgb[1]} ${strokeRgb[2]} RG ${n(x)} ${n(y)} ${n(w)} ${n(h)} re B Q`
      );
    } else if (fillRgb) {
      cmds.push(
        `q ${fillRgb[0]} ${fillRgb[1]} ${fillRgb[2]} rg ${n(x)} ${n(y)} ${n(w)} ${n(h)} re f Q`
      );
    } else if (strokeRgb) {
      cmds.push(
        `q ${lineWidth} w ${strokeRgb[0]} ${strokeRgb[1]} ${strokeRgb[2]} RG ${n(x)} ${n(y)} ${n(w)} ${n(h)} re S Q`
      );
    }
  };

  const drawCircle = (
    cx: number,
    cy: number,
    r: number,
    fillRgb?: RgbTuple,
    strokeRgb?: RgbTuple,
    lineWidth = 1.0,
    dashed = false
  ) => {
    const k = r * 0.55228475;
    const path = [
      `${n(cx)} ${n(cy + r)} m`,
      `${n(cx + k)} ${n(cy + r)} ${n(cx + r)} ${n(cy + k)} ${n(cx + r)} ${n(cy)} c`,
      `${n(cx + r)} ${n(cy - k)} ${n(cx + k)} ${n(cy - r)} ${n(cx)} ${n(cy - r)} c`,
      `${n(cx - k)} ${n(cy - r)} ${n(cx - r)} ${n(cy - k)} ${n(cx - r)} ${n(cy)} c`,
      `${n(cx - r)} ${n(cy + k)} ${n(cx - k)} ${n(cy + r)} ${n(cx)} ${n(cy + r)} c`,
      'h',
    ].join(' ');
    const dashCmd = dashed ? '[2.5 2] 0 d ' : '';
    if (fillRgb && strokeRgb) {
      cmds.push(
        `q ${lineWidth} w ${dashCmd}${fillRgb[0]} ${fillRgb[1]} ${fillRgb[2]} rg ${strokeRgb[0]} ${strokeRgb[1]} ${strokeRgb[2]} RG ${path} B Q`
      );
    } else if (fillRgb) {
      cmds.push(`q ${fillRgb[0]} ${fillRgb[1]} ${fillRgb[2]} rg ${path} f Q`);
    } else if (strokeRgb) {
      cmds.push(
        `q ${lineWidth} w ${dashCmd}${strokeRgb[0]} ${strokeRgb[1]} ${strokeRgb[2]} RG ${path} S Q`
      );
    }
  };

  const drawLine = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    rgb: RgbTuple = hairlineRgb,
    lineWidth = 0.75,
    dashed = false
  ) => {
    const dashCmd = dashed ? '[3 2.5] 0 d ' : '';
    cmds.push(
      `q ${rgb[0]} ${rgb[1]} ${rgb[2]} RG ${lineWidth} w ${dashCmd}${n(x1)} ${n(y1)} m ${n(x2)} ${n(y2)} l S Q`
    );
  };

  const drawText = (
    text: string,
    x: number,
    y: number,
    size: number,
    style: 'regular' | 'bold' | 'italic' = 'regular',
    rgb: RgbTuple = inkRgb
  ) => {
    const font = style === 'bold' ? '/F2' : style === 'italic' ? '/F3' : '/F1';
    cmds.push(
      `BT ${font} ${size} Tf ${rgb[0]} ${rgb[1]} ${rgb[2]} rg 1 0 0 1 ${n(x)} ${n(y)} Tm (${escapePdfText(
        text
      )}) Tj ET`
    );
  };

  const drawTextRight = (
    text: string,
    rightX: number,
    y: number,
    size: number,
    style: 'regular' | 'bold' | 'italic' = 'regular',
    rgb: RgbTuple = inkRgb
  ) => {
    const w = estimateHelveticaWidth(text, size, style);
    drawText(text, rightX - w, y, size, style, rgb);
  };

  const drawTextCenter = (
    text: string,
    centerX: number,
    y: number,
    size: number,
    style: 'regular' | 'bold' | 'italic' = 'regular',
    rgb: RgbTuple = inkRgb
  ) => {
    const w = estimateHelveticaWidth(text, size, style);
    drawText(text, centerX - w / 2, y, size, style, rgb);
  };

  // =========================================================================
  // PRE-COMPUTE DYNAMIC LAYOUT METRICS SO OUTER FRAME FITS CLEANLY & NEVER CLIPS
  // =========================================================================
  const topY = pageHeight - 34; // 808
  const headerH = 98;
  const headerBottomY = topY - headerH; // 710
  const goldBarH = 3.2;
  const addressBarH = 26;
  const addressBottomY = headerBottomY - goldBarH - addressBarH;

  // Metadata 2-column layout (strictly isolated left & right columns — zero overlap!)
  const metaPadX = 14;
  const metaPadTop = 14;
  const metaPadBottom = 12;
  const metaColGap = 18;
  const metaColW = (contentW - metaPadX * 2 - metaColGap) / 2; // ~218.5pt each
  const leftLabelW = 78;
  const leftValW = metaColW - leftLabelW; // ~140.5pt
  const rightLabelW = 76;
  const rightValW = metaColW - rightLabelW; // ~142.5pt

  const leftMetaRows = [
    {
      label: studentFieldLabel,
      lines: wrapTextToWidth(receipt.studentName || '-', leftValW, 9.5, 'bold'),
      bold: true,
      color: inkRgb,
    },
    {
      label: groupFieldLabel,
      lines: wrapTextToWidth(
        formatClassGroupLabel(receipt.classGroup) || '-',
        leftValW,
        9.2,
        'regular'
      ),
      bold: false,
      color: bodyRgb,
    },
    {
      label: 'Orang Tua / Wali',
      lines: wrapTextToWidth(receipt.parentName || '-', leftValW, 9.2, 'regular'),
      bold: false,
      color: bodyRgb,
    },
  ];

  const rightMetaRows = [
    {
      label: 'No. Kuitansi',
      lines: wrapTextToWidth(receipt.receiptNo, rightValW, 9.5, 'bold'),
      bold: true,
      color: primaryRgb,
    },
    {
      label: 'Tanggal Bayar',
      lines: wrapTextToWidth(
        formatDateTimeDMY(receipt.paidAt),
        rightValW,
        9.2,
        'bold'
      ),
      bold: true,
      color: inkRgb,
    },
    {
      label: 'Metode Bayar',
      lines: wrapTextToWidth(receipt.paymentMethod, rightValW, 9.2, 'regular'),
      bold: false,
      color: bodyRgb,
    },
    {
      label: 'Status',
      lines: ['LUNAS TERVERIFIKASI'],
      bold: true,
      color: verifiedGreenRgb,
    },
  ];

  const calcMetaColumnHeight = (rows: { lines: string[] }[]) =>
    rows.reduce((sum, r) => sum + Math.max(1, r.lines.length) * 12.5 + 6, 0);

  const metaBodyH = Math.max(
    calcMetaColumnHeight(leftMetaRows),
    calcMetaColumnHeight(rightMetaRows)
  );
  const metaHeaderTitleH = 16;
  const metaBoxH = metaPadTop + metaHeaderTitleH + metaBodyH + metaPadBottom;

  // Table row pre-calculation
  const colNoW = 32;
  const colCatW = 104;
  const colAmtW = 104;
  const colDescW = contentW - colNoW - colCatW - colAmtW; // 243pt

  const preparedItems = receipt.items.map((item, idx) => {
    const catLines = wrapTextToWidth(item.category, colCatW - 12, 8.8, 'bold');
    const titleLines = wrapTextToWidth(item.title, colDescW - 14, 9.2, 'regular');
    const lineCount = Math.max(catLines.length, titleLines.length);
    const rowH = Math.max(28, lineCount * 13 + 14);
    return {
      index: idx + 1,
      item,
      catLines,
      titleLines,
      rowH,
    };
  });
  const tableHeaderH = 26;
  const tableBodyH = preparedItems.reduce((sum, r) => sum + r.rowH, 0);
  const totalTableH = tableHeaderH + tableBodyH;

  // Terbilang wrapping inside Total box
  const terbilangText = `Terbilang: ${formatTerbilangRupiah(receipt.totalAmount)}`;
  const totalAmountStr = formatRupiah(receipt.totalAmount);
  const totalAmtWidth = estimateHelveticaWidth(totalAmountStr, 15.5, 'bold');
  const terbilangMaxW = Math.max(200, contentW - totalAmtWidth - 52);
  const terbilangLines = wrapTextToWidth(terbilangText, terbilangMaxW, 8.5, 'italic');
  const totalBoxH = Math.max(54, 30 + terbilangLines.length * 11.5 + 12);

  // Optional Treasurer Note box height (preserve explicit line breaks)
  const cleanReceiptNote = (receipt.note || '').trim();
  const noteLines = cleanReceiptNote
    ? cleanReceiptNote
        .split(/\r?\n/)
        .flatMap((para) => {
          const trimmed = para.trim();
          return trimmed
            ? wrapTextToWidth(trimmed, contentW - 28, 8.6, 'regular')
            : [''];
        })
    : [];
  const noteBoxH = noteLines.length > 0 ? Math.max(42, 26 + noteLines.length * 12 + 10) : 0;
  const noteSectionGap = noteBoxH > 0 ? 12 : 0;

  // Verification & signature row height
  const signSectionH = 126;
  const footerBandH = 30;

  // Compute total receipt height so the outer container frames everything tightly with clean rhythm
  const contentStartY = addressBottomY - 16;
  const computedBottomY =
    contentStartY -
    metaBoxH -
    22 - // section heading gap
    totalTableH -
    16 - // gap before total box
    totalBoxH -
    noteSectionGap -
    noteBoxH -
    18 - // gap before verification & signature
    signSectionH -
    18 - // clean balanced gap before footer
    footerBandH;

  // Frame fits the exact content height cleanly with no awkward dead void
  const frameBottomY = Math.max(36, computedBottomY);
  const frameH = topY - frameBottomY;

  // =========================================================================
  // 1. OUTER INSTITUTIONAL RECEIPT FRAME
  // =========================================================================
  drawRoundedRect(frameX, frameBottomY, frameW, frameH, 10, [1, 1, 1], hairlineRgb, 1.0);

  // =========================================================================
  // 2. HEADER / KOP LEMBAGA BANNER
  // =========================================================================
  drawRoundedRect(frameX, headerBottomY, frameW, headerH, 10, primaryRgb, undefined, 0, true);
  // Heritage Gold bottom accent rule
  drawRect(frameX, headerBottomY - goldBarH, frameW, goldBarH, goldAccentRgb);

  const hasLogo = Boolean(logoAsset && logoAsset.bytes.length > 0);
  if (hasLogo && logoAsset) {
    const boxSize = 66;
    const boxX = contentX;
    const boxY = headerBottomY + (headerH - boxSize) / 2;
    drawRoundedRect(boxX, boxY, boxSize, boxSize, 8, [1, 1, 1], goldAccentRgb, 1.1);

    const maxImgW = 54;
    const maxImgH = 54;
    const imgAspect = logoAsset.width / Math.max(1, logoAsset.height);
    let drawW = maxImgW;
    let drawH = drawW / imgAspect;
    if (drawH > maxImgH) {
      drawH = maxImgH;
      drawW = drawH * imgAspect;
    }
    const imgX = boxX + (boxSize - drawW) / 2;
    const imgY = boxY + (boxSize - drawH) / 2;
    cmds.push(
      `q ${n(drawW)} 0 0 ${n(drawH)} ${n(imgX)} ${n(imgY)} cm /Im1 Do Q`
    );
  }

  const headerTextX = hasLogo ? contentX + 80 : contentX;
  drawText(
    SCHOOL_INFO.name.toUpperCase(),
    headerTextX,
    topY - 30,
    9.2,
    'bold',
    [0.976, 0.886, 0.620] // Soft gold tint
  );
  drawText(
    unitHeaderLabel.toUpperCase(),
    headerTextX,
    topY - 50,
    14.5,
    'bold',
    [1, 1, 1]
  );
  drawText(
    `NSM ${SCHOOL_INFO.nsm}  |  NPSN ${SCHOOL_INFO.npsn}`,
    headerTextX,
    topY - 68,
    8.3,
    'regular',
    headerSubRgb1
  );
  drawText(
    `Tahun Ajaran ${SCHOOL_INFO.academicYear}`,
    headerTextX,
    topY - 82,
    8.0,
    'regular',
    headerSubRgb2
  );

  // Top-right clean "KUITANSI RESMI" document badge inside header
  const tagW = 114;
  const tagH = 44;
  const tagX = contentRightX - tagW;
  const tagY = headerBottomY + (headerH - tagH) / 2;
  drawRoundedRect(
    tagX,
    tagY,
    tagW,
    tagH,
    6,
    [1, 1, 1],
    goldAccentRgb,
    1.0
  );
  drawTextCenter('KUITANSI RESMI', tagX + tagW / 2, tagY + 26, 8.8, 'bold', primaryRgb);
  drawLine(tagX + 12, tagY + 20, tagX + tagW - 12, tagY + 20, dividerLightRgb, 0.7);
  drawTextCenter('STATUS: LUNAS', tagX + tagW / 2, tagY + 8, 8.2, 'bold', verifiedGreenRgb);

  // =========================================================================
  // 3. ADDRESS STRIP
  // =========================================================================
  drawRect(frameX + 1, addressBottomY, frameW - 2, addressBarH, subtleSurfaceRgb);
  drawLine(frameX, addressBottomY, frameX + frameW, addressBottomY, dividerLightRgb, 0.8);
  drawTextCenter(
    SCHOOL_INFO.address,
    pageWidth / 2,
    addressBottomY + 9.5,
    8.2,
    'regular',
    mutedRgb
  );

  // =========================================================================
  // 4. TWO-COLUMN STRUCTURED METADATA CARD (ZERO COLLISION)
  // =========================================================================
  let cursorY = contentStartY;
  const metaBottomY = cursorY - metaBoxH;
  drawRoundedRect(
    contentX,
    metaBottomY,
    contentW,
    metaBoxH,
    7,
    subtleSurfaceRgb,
    dividerLightRgb,
    0.85
  );

  const leftColX = contentX + metaPadX;
  const midDividerX = contentX + contentW / 2;
  const rightColX = midDividerX + metaColGap / 2;

  // Vertical hairline divider between Left & Right metadata columns
  drawLine(
    midDividerX,
    metaBottomY + 10,
    midDividerX,
    cursorY - 10,
    dividerLightRgb,
    0.8
  );

  // Column mini-headers
  const metaHeaderY = cursorY - metaPadTop - 3;
  drawText(
    unit === 'TPA' ? 'DATA SANTRI' : 'DATA MURID',
    leftColX,
    metaHeaderY,
    7.6,
    'bold',
    primaryRgb
  );
  drawText('DETAIL TRANSAKSI', rightColX, metaHeaderY, 7.6, 'bold', primaryRgb);

  // Render Left Column Rows
  let leftY = metaHeaderY - 17;
  for (const row of leftMetaRows) {
    drawText(row.label, leftColX, leftY, 8.5, 'regular', mutedRgb);
    drawText(':', leftColX + leftLabelW - 8, leftY, 8.5, 'regular', mutedRgb);
    row.lines.forEach((line, idx) => {
      drawText(
        line,
        leftColX + leftLabelW,
        leftY - idx * 12.5,
        row.bold ? 9.5 : 9.1,
        row.bold ? 'bold' : 'regular',
        row.color
      );
    });
    leftY -= Math.max(1, row.lines.length) * 12.5 + 6;
  }

  // Render Right Column Rows
  let rightY = metaHeaderY - 17;
  for (const row of rightMetaRows) {
    drawText(row.label, rightColX, rightY, 8.5, 'regular', mutedRgb);
    drawText(':', rightColX + rightLabelW - 8, rightY, 8.5, 'regular', mutedRgb);
    row.lines.forEach((line, idx) => {
      drawText(
        line,
        rightColX + rightLabelW,
        rightY - idx * 12.5,
        row.bold ? 9.3 : 9.1,
        row.bold ? 'bold' : 'regular',
        row.color
      );
    });
    rightY -= Math.max(1, row.lines.length) * 12.5 + 6;
  }

  // =========================================================================
  // 5. ITEMIZED PAYMENT TABLE
  // =========================================================================
  cursorY = metaBottomY - 20;
  drawText('Rincian Pembayaran', contentX, cursorY, 10, 'bold', inkRgb);
  drawTextRight(
    `${receipt.items.length} Item Tagihan`,
    contentRightX,
    cursorY,
    8.5,
    'regular',
    mutedRgb
  );

  cursorY -= 8;
  const tableTopY = cursorY;
  const tableBottomY = tableTopY - totalTableH;

  // Table Header Bar
  const headerBarY = tableTopY - tableHeaderH;
  drawRoundedRect(
    contentX,
    headerBarY,
    contentW,
    tableHeaderH,
    6,
    tableHeaderBg,
    undefined,
    0,
    true
  );

  const colNoX = contentX;
  const colCatX = colNoX + colNoW;
  const colDescX = colCatX + colCatW;

  const thTextY = headerBarY + 9.5;
  drawTextCenter('No', colNoX + colNoW / 2, thTextY, 8.5, 'bold', bodyRgb);
  drawText('Pos Kategori', colCatX + 6, thTextY, 8.5, 'bold', bodyRgb);
  drawText('Rincian Tagihan', colDescX + 6, thTextY, 8.5, 'bold', bodyRgb);
  drawTextRight('Nominal', contentRightX - 12, thTextY, 8.5, 'bold', bodyRgb);

  // Table Rows
  let rowTopY = headerBarY;
  preparedItems.forEach((entry, idx) => {
    const rowBottomY = rowTopY - entry.rowH;
    const isAlt = idx % 2 === 1;
    if (isAlt) {
      drawRect(contentX, rowBottomY, contentW, entry.rowH, [0.988, 0.992, 0.996]);
    }
    // Top border of each row
    drawLine(contentX, rowTopY, contentRightX, rowTopY, dividerLightRgb, 0.75);

    const firstBaselineY = rowTopY - 17;
    drawTextCenter(String(entry.index), colNoX + colNoW / 2, firstBaselineY, 9.2, 'regular', mutedRgb);

    entry.catLines.forEach((line, lIdx) => {
      drawText(
        line,
        colCatX + 6,
        firstBaselineY - lIdx * 13,
        8.8,
        'bold',
        primaryRgb
      );
    });

    entry.titleLines.forEach((line, lIdx) => {
      drawText(
        line,
        colDescX + 6,
        firstBaselineY - lIdx * 13,
        9.2,
        'regular',
        inkRgb
      );
    });

    drawTextRight(
      formatRupiah(entry.item.amount),
      contentRightX - 12,
      firstBaselineY,
      9.4,
      'bold',
      inkRgb
    );

    rowTopY = rowBottomY;
  });

  // Crisp outer rounded border around the full table
  drawRoundedRect(contentX, tableBottomY, contentW, totalTableH, 6, undefined, hairlineRgb, 0.85);

  // =========================================================================
  // 6. TOTAL PEMBAYARAN & TERBILANG HIGHLIGHT BOX
  // =========================================================================
  const totalBoxTopY = tableBottomY - 14;
  const totalBoxBottomY = totalBoxTopY - totalBoxH;
  drawRoundedRect(
    contentX,
    totalBoxBottomY,
    contentW,
    totalBoxH,
    7,
    softAccentBg,
    accentBorderRgb,
    1.1
  );

  drawText(
    'TOTAL PEMBAYARAN',
    contentX + 14,
    totalBoxTopY - 20,
    9.5,
    'bold',
    primaryRgb
  );
  terbilangLines.forEach((line, idx) => {
    drawText(
      line,
      contentX + 14,
      totalBoxTopY - 35 - idx * 11.5,
      8.5,
      'italic',
      bodyRgb
    );
  });

  drawTextRight(
    totalAmountStr,
    contentRightX - 14,
    totalBoxBottomY + totalBoxH / 2 - 5,
    15.5,
    'bold',
    primaryRgb
  );

  // =========================================================================
  // 6B. OPTIONAL TREASURER NOTE FOR WALI MURID
  // =========================================================================
  let afterTotalBottomY = totalBoxBottomY;
  if (noteLines.length > 0 && noteBoxH > 0) {
    const noteBoxTopY = totalBoxBottomY - noteSectionGap;
    const noteBoxBottomY = noteBoxTopY - noteBoxH;
    drawRoundedRect(
      contentX,
      noteBoxBottomY,
      contentW,
      noteBoxH,
      7,
      [1.0, 0.985, 0.945],
      [0.91, 0.81, 0.56],
      0.95
    );
    drawText(
      'CATATAN BENDAHARA',
      contentX + 14,
      noteBoxTopY - 16,
      8.0,
      'bold',
      [0.62, 0.41, 0.08]
    );
    let ny = noteBoxTopY - 30;
    noteLines.forEach((line) => {
      drawText(line, contentX + 14, ny, 8.6, 'regular', inkRgb);
      ny -= 12;
    });
    afterTotalBottomY = noteBoxBottomY;
  }

  // =========================================================================
  // 7. DIGITAL VERIFICATION NOTICE (LEFT) + TREASURER SEAL & SIGN-OFF (RIGHT)
  // =========================================================================
  const signTopY = afterTotalBottomY - 18;
  const signBottomY = signTopY - signSectionH;

  // Left: Official Verification Info Card
  const verifyW = 286;
  drawRoundedRect(
    contentX,
    signBottomY,
    verifyW,
    signSectionH,
    7,
    subtleSurfaceRgb,
    dividerLightRgb,
    0.85
  );

  drawText(
    'VERIFIKASI DOKUMEN DIGITAL',
    contentX + 14,
    signTopY - 20,
    8.2,
    'bold',
    primaryRgb
  );
  drawLine(
    contentX + 14,
    signTopY - 26,
    contentX + verifyW - 14,
    signTopY - 26,
    dividerLightRgb,
    0.7
  );

  const verifyLines1 = wrapTextToWidth(
    `Pembayaran telah diterima dan tercatat secara resmi dalam sistem pembukuan ${unitHeaderLabel}.`,
    verifyW - 28,
    8.4,
    'regular'
  );
  let vy = signTopY - 41;
  verifyLines1.forEach((line) => {
    drawText(line, contentX + 14, vy, 8.4, 'regular', bodyRgb);
    vy -= 12;
  });

  vy -= 4;
  const verifyLines2 = wrapTextToWidth(
    'Kuitansi digital ini diterbitkan otomatis dan sah sebagai bukti pembayaran resmi tanpa memerlukan tanda tangan basah.',
    verifyW - 28,
    8.1,
    'italic'
  );
  verifyLines2.forEach((line) => {
    drawText(line, contentX + 14, vy, 8.1, 'italic', mutedRgb);
    vy -= 11.5;
  });

  // Right: Treasurer Sign-Off & Geometric "LUNAS" Digital Seal
  const stampBoxX = contentX + verifyW + 14;
  const stampBoxW = contentW - verifyW - 14; // 183pt
  const stampCenterX = stampBoxX + stampBoxW / 2;

  drawRoundedRect(
    stampBoxX,
    signBottomY,
    stampBoxW,
    signSectionH,
    7,
    [1, 1, 1],
    dividerLightRgb,
    0.85
  );

  drawTextCenter(
    `Jakarta, ${formatSignatureDateID(receipt.paidAt)}`,
    stampCenterX,
    signTopY - 19,
    8.2,
    'regular',
    mutedRgb
  );
  drawTextCenter(
    treasurerRoleLabel,
    stampCenterX,
    signTopY - 31,
    8.8,
    'bold',
    inkRgb
  );

  // Official geometric vector digital seal (concentric rings + LUNAS stamp with generous inner padding)
  const sealCy = signBottomY + 57;
  drawCircle(stampCenterX, sealCy, 27, softAccentBg, verifiedGreenRgb, 1.3);
  drawCircle(stampCenterX, sealCy, 22.8, undefined, verifiedGreenRgb, 0.7, true);
  drawTextCenter('LUNAS', stampCenterX, sealCy + 2.5, 9.5, 'bold', verifiedGreenRgb);
  drawTextCenter('TERVERIFIKASI', stampCenterX, sealCy - 7.5, 4.9, 'bold', primaryRgb);

  drawLine(
    stampBoxX + 24,
    signBottomY + 22,
    stampBoxX + stampBoxW - 24,
    signBottomY + 22,
    hairlineRgb,
    0.8
  );
  drawTextCenter(
    SCHOOL_INFO.name,
    stampCenterX,
    signBottomY + 10,
    8.2,
    'bold',
    bodyRgb
  );

  // =========================================================================
  // 8. CLEAN INSTITUTIONAL FOOTER BAND (ANCHORED AT BOTTOM OF FRAME)
  // =========================================================================
  const footerLineY = frameBottomY + footerBandH;
  drawLine(frameX, footerLineY, frameX + frameW, footerLineY, dividerLightRgb, 0.8);
  drawText(
    `Dicetak dari Sistem Informasi ${unitHeaderLabel} (${SCHOOL_INFO.name})`,
    contentX,
    frameBottomY + 11.5,
    7.8,
    'regular',
    mutedRgb
  );
  drawTextRight(
    `Ref: ${receipt.receiptNo}`,
    contentRightX,
    frameBottomY + 11.5,
    7.8,
    'bold',
    mutedRgb
  );

  // =========================================================================
  // ASSEMBLE PDF 1.4 BINARY STREAM
  // =========================================================================
  const streamContent = cmds.join('\n');
  const encoder = new TextEncoder();
  const streamBytes = encoder.encode(streamContent);

  const pageResources = hasLogo
    ? '/Font << /F1 5 0 R /F2 6 0 R /F3 7 0 R >> /XObject << /Im1 8 0 R >>'
    : '/Font << /F1 5 0 R /F2 6 0 R /F3 7 0 R >>';

  const objectBytesList: Uint8Array[] = [
    encoder.encode('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n'),
    encoder.encode('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n'),
    encoder.encode(
      `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Contents 4 0 R /Resources << ${pageResources} >> >>\nendobj\n`
    ),
    concatUint8Arrays([
      encoder.encode(`4 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n`),
      streamBytes,
      encoder.encode('\nendstream\nendobj\n'),
    ]),
    encoder.encode('5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n'),
    encoder.encode(
      '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n'
    ),
    encoder.encode(
      '7 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique >>\nendobj\n'
    ),
  ];

  if (hasLogo && logoAsset) {
    objectBytesList.push(
      concatUint8Arrays([
        encoder.encode(
          `8 0 obj\n<< /Type /XObject /Subtype /Image /Width ${logoAsset.width} /Height ${logoAsset.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${logoAsset.bytes.length} >>\nstream\n`
        ),
        logoAsset.bytes,
        encoder.encode('\nendstream\nendobj\n'),
      ])
    );
  }

  const headerBytes = new Uint8Array([
    ...encoder.encode('%PDF-1.4\n'),
    0x25,
    0xe2,
    0xe3,
    0xcf,
    0xd3,
    0x0a,
  ]);

  let offset = headerBytes.length;
  const offsets: number[] = [0];

  for (const objBytes of objectBytesList) {
    offsets.push(offset);
    offset += objBytes.length;
  }

  let xref = `xref\n0 ${objectBytesList.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objectBytesList.length; i++) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }

  const trailer = `trailer\n<< /Size ${objectBytesList.length + 1} /Root 1 0 R >>\nstartxref\n${offset}\n%%EOF`;
  const pdfBytes = concatUint8Arrays([
    headerBytes,
    ...objectBytesList,
    encoder.encode(xref + trailer),
  ]);

  return new Blob([pdfBytes], { type: 'application/pdf' });
}

export async function downloadReceiptPdf(
  receipt: DigitalReceipt,
  resolvedUnit?: SchoolUnit
): Promise<string> {
  const logoAsset = await preloadReceiptLogo();
  const blob = buildReceiptPdfBlob(receipt, resolvedUnit, logoAsset);
  const url = URL.createObjectURL(blob);
  const safeNo = receipt.receiptNo.replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `Kuitansi_${safeNo}.pdf`;

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return filename;
}
