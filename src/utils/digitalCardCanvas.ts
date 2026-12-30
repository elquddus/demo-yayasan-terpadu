import QRCode from 'qrcode';
import { SCHOOL_INFO } from '../data/initialData';
import { SchoolUnit, Student, Teacher } from '../types/school';
import { formatClassGroupLabel } from './formatters';
import { resolveRecordUnit } from './unitConfig';

// Standard CR80 ID card dimensions: 85.6mm x 54.0mm at 300 DPI
export const ID_CARD_WIDTH_MM = 85.6;
export const ID_CARD_HEIGHT_MM = 54.0;
export const ID_CARD_CANVAS_W = 1011;
export const ID_CARD_CANVAS_H = 638;

export const CARD_QR_PREFIX = 'MJ-CARD:';
const SCHOOL_LOGO_URL = '/logo-cendekia.jpg';
export const TPA_CARD_LOGO_URL = '/logo-cendekia.jpg';

export interface DigitalCardMeta {
  unit: SchoolUnit;
  isTPA: boolean;
  cardTitle: 'KARTU MURID' | 'KARTU SANTRI';
  unitDisplayName: string;
  idLabel: 'Nomor Induk Murid' | 'Nomor Induk Santri';
  groupLabel: 'Kelompok' | 'Jilid / Kelas';
  groupValue: string;
  academicYear: string;
  qrPayload: string;
  rules: [string, string, string];
  supportsSavings: boolean;
}

export function buildCardQrPayload(studentId: string): string {
  return `${CARD_QR_PREFIX}${studentId}`;
}

/**
 * Extracts student ID or NIS from a scanned QR string.
 * Supports `MJ-CARD:<studentId>`, plain `<studentId>`, or plain `<nis>`.
 */
export function resolveStudentFromQrCode(rawText: string, students: Student[]): Student | null {
  const cleaned = String(rawText || '').trim();
  if (!cleaned) return null;

  let candidate = cleaned;
  if (candidate.toUpperCase().startsWith(CARD_QR_PREFIX)) {
    candidate = candidate.slice(CARD_QR_PREFIX.length).trim();
  } else if (candidate.includes('studentId=')) {
    try {
      const parsed = new URL(candidate);
      const qId = parsed.searchParams.get('studentId');
      if (qId) candidate = qId.trim();
    } catch {
      // keep raw
    }
  }

  if (!candidate) return null;

  const exactById = students.find((s) => s.id === candidate);
  if (exactById) return exactById;

  const lower = candidate.toLowerCase();
  const byIdCi = students.find((s) => s.id.toLowerCase() === lower);
  if (byIdCi) return byIdCi;

  const byNis = students.find((s) => s.nis && s.nis.trim().toLowerCase() === lower);
  if (byNis) return byNis;

  return null;
}

export function getDigitalCardMeta(student: Student): DigitalCardMeta {
  const unit = resolveRecordUnit(student);
  const isTPA = unit === 'TPA';
  const academicYear = student.academicYear || SCHOOL_INFO.academicYear;

  if (isTPA) {
    const mengajiPart = student.mengajiLevel
      ? `${student.mengajiLevel}${student.mengajiDetail ? ` (${student.mengajiDetail})` : ''}`
      : '';
    const groupValue = mengajiPart
      ? `${mengajiPart} · ${student.classGroup}`
      : student.classGroup;

    return {
      unit: 'TPA',
      isTPA: true,
      cardTitle: 'KARTU SANTRI',
      unitDisplayName: SCHOOL_INFO.tpaName,
      idLabel: 'Nomor Induk Santri',
      groupLabel: 'Jilid / Kelas',
      groupValue,
      academicYear,
      qrPayload: buildCardQrPayload(student.id),
      supportsSavings: false,
      rules: [
        'Kartu Santri wajib dibawa saat absensi mengaji dan pembayaran Infaq / Syahriah TPA.',
        "Hadir tepat waktu di halaqah serta menjaga adab terhadap Al-Qur'an, ustadz/ustadzah, dan sesama santri.",
        'Apabila kartu ini ditemukan, mohon mengembalikan ke Kantor Administrasi Yayasan Cendekia Nusantara.',
      ],
    };
  }

  return {
    unit: 'RA',
    isTPA: false,
    cardTitle: 'KARTU MURID',
    unitDisplayName: SCHOOL_INFO.raName,
    idLabel: 'Nomor Induk Murid',
    groupLabel: 'Kelompok',
    groupValue: formatClassGroupLabel(student.classGroup),
    academicYear,
    qrPayload: buildCardQrPayload(student.id),
    supportsSavings: true,
    rules: [
      'Kartu Murid wajib dibawa/ditunjukkan saat absensi harian, pembayaran SPP/Infaq, dan transaksi Tabungan.',
      'Menjaga kebersihan, kedisiplinan, serta akhlak mulia selama kegiatan belajar di RA Cendekia Nusantara.',
      'Apabila kartu ini ditemukan, mohon mengembalikan ke Kantor Administrasi Yayasan Cendekia Nusantara.',
    ],
  };
}

export const TPA_ADMIN_PHONE = '0812-3456-7890';

export function resolveAdminContactText(
  teachers: Teacher[] = [],
  unit: SchoolUnit = 'RA'
): string {
  if (unit === 'TPA') {
    return TPA_ADMIN_PHONE;
  }
  const adminTeacher = teachers.find(
    (t) =>
      t.status === 'Aktif' &&
      (t.classGroup === 'Admin' ||
        t.classGroup === 'Kepala RA' ||
        /admin|kepala/i.test(t.role)) &&
      t.phone &&
      t.phone.trim().length >= 8
  );
  if (adminTeacher?.phone) {
    return `${adminTeacher.phone.trim()} (Admin Sekolah)`;
  }
  return `${SCHOOL_INFO.treasurerWhatsapp} / ${SCHOOL_INFO.phone}`;
}

export async function generateQrDataUrl(
  payload: string,
  width = 260,
  darkColor = '#132B52'
): Promise<string> {
  return QRCode.toDataURL(payload, {
    width,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: {
      dark: darkColor,
      light: '#FFFFFF',
    },
  });
}

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return ['-'];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        const remaining = words.slice(i).join(' ');
        let clipped = remaining;
        while (clipped.length > 3 && ctx.measureText(`${clipped}…`).width > maxWidth) {
          clipped = clipped.slice(0, -1);
        }
        lines.push(clipped === remaining ? remaining : `${clipped}…`);
        return lines;
      }
    }
  }
  lines.push(current);
  return lines.slice(0, maxLines);
}

function getInitials(name: string): string {
  const parts = String(name || 'MJ').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
}

/**
 * Renders either the FRONT or BACK side of the CR80 Digital ID Card (85.6mm x 54mm)
 * directly in the browser on a 300-DPI Canvas in bright sky-blue institutional theme.
 */
export async function renderDigitalCardCanvas(
  student: Student,
  side: 'front' | 'back',
  options?: {
    adminContact?: string;
    schoolLogoUrl?: string;
  }
): Promise<HTMLCanvasElement> {
  const meta = getDigitalCardMeta(student);
  const canvas = document.createElement('canvas');
  canvas.width = ID_CARD_CANVAS_W;
  canvas.height = ID_CARD_CANVAS_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser tidak mendukung Canvas 2D untuk membuat kartu digital.');
  }

  const W = ID_CARD_CANVAS_W;
  const H = ID_CARD_CANVAS_H;

  // Clip rounded card outer frame
  ctx.save();
  roundRectPath(ctx, 0, 0, W, H, 34);
  ctx.clip();

  const palette = meta.isTPA
    ? {
        dark: '#0B4F4A',
        primary: '#0F766E',
        light: '#217A50',
        tint: '#EAF7F6',
        border: '#A3D8D3',
        softBorder: '#B5E0DC',
        circleA: 'rgba(15, 118, 110, 0.08)',
        circleB: 'rgba(197, 155, 39, 0.09)',
      }
    : {
        dark: '#132B52',
        primary: '#1B3B6F',
        light: '#234785',
        tint: '#EEF3FA',
        border: '#BBD0EC',
        softBorder: '#C9D8EE',
        circleA: 'rgba(27, 59, 111, 0.08)',
        circleB: 'rgba(197, 155, 39, 0.09)',
      };

  // Warm cream & subtle unit-tint base
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, '#FFFFFF');
  bgGrad.addColorStop(0.55, '#F9F7F2');
  bgGrad.addColorStop(1, palette.tint);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle geometric institutional accent shapes (bottom-right)
  ctx.fillStyle = palette.circleA;
  ctx.beginPath();
  ctx.arc(W - 40, H - 10, 210, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = palette.circleB;
  ctx.beginPath();
  ctx.arc(W - 220, H + 50, 175, 0, Math.PI * 2);
  ctx.fill();

  // Institutional Unit Header Banner
  const headerH = side === 'front' ? 168 : 132;
  const headerGrad = ctx.createLinearGradient(0, 0, W, headerH);
  headerGrad.addColorStop(0, palette.dark);
  headerGrad.addColorStop(0.55, palette.primary);
  headerGrad.addColorStop(1, palette.light);
  ctx.fillStyle = headerGrad;
  ctx.fillRect(0, 0, W, headerH);

  // Diagonal light band inside header
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.beginPath();
  ctx.moveTo(W - 310, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, headerH);
  ctx.lineTo(W - 210, headerH);
  ctx.closePath();
  ctx.fill();

  // Thin crisp soft-gold institutional rule under header
  ctx.fillStyle = '#C59B27';
  ctx.fillRect(0, headerH, W, 6);

  // Load school logo (Unit TPA strictly uses dedicated Cendekia Nusantara TPA logo)
  const resolvedLogoUrl = meta.isTPA
    ? TPA_CARD_LOGO_URL
    : options?.schoolLogoUrl || SCHOOL_LOGO_URL;
  const logoImg = await loadImageSafe(resolvedLogoUrl);

  if (side === 'front') {
    // Logo badge on top-left
    const logoBoxSize = 104;
    const logoX = 44;
    const logoY = 32;
    ctx.save();
    roundRectPath(ctx, logoX, logoY, logoBoxSize, logoBoxSize, 22);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(245, 231, 184, 0.7)';
    ctx.stroke();
    ctx.clip();
    if (logoImg) {
      ctx.drawImage(logoImg, logoX + 8, logoY + 8, logoBoxSize - 16, logoBoxSize - 16);
    } else {
      ctx.fillStyle = palette.primary;
      ctx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('MJ', logoX + logoBoxSize / 2, logoY + logoBoxSize / 2);
    }
    ctx.restore();

    // Header Kop Yayasan & Nama Unit
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#F5E7B8';
    ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('YAYASAN CENDEKIA NUSANTARA', 170, 68);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 36px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(meta.unitDisplayName.toUpperCase(), 170, 112);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.font = '600 19px "DM Sans", sans-serif';
    ctx.fillText(`Tahun Ajaran ${meta.academicYear}`, 170, 144);

    // Card Title Badge on Top-Right ("KARTU MURID" or "KARTU SANTRI")
    const titleW = 248;
    const titleH = 54;
    const titleX = W - titleW - 42;
    const titleY = 56;
    roundRectPath(ctx, titleX, titleY, titleW, titleH, 14);
    ctx.fillStyle = '#F9F7F2';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(197, 155, 39, 0.65)';
    ctx.stroke();
    ctx.fillStyle = palette.primary;
    ctx.font = '800 24px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(meta.cardTitle, titleX + titleW / 2, titleY + titleH / 2 + 1);

    // Left Photo Frame
    const photoX = 44;
    const photoY = 208;
    const photoW = 196;
    const photoH = 246;
    ctx.save();
    roundRectPath(ctx, photoX, photoY, photoW, photoH, 24);
    ctx.fillStyle = palette.tint;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = palette.border;
    ctx.stroke();
    ctx.clip();

    const stuImg = student.photoUrl ? await loadImageSafe(student.photoUrl) : null;
    if (stuImg) {
      // Object-cover centering
      const scale = Math.max(photoW / stuImg.width, photoH / stuImg.height);
      const drawW = stuImg.width * scale;
      const drawH = stuImg.height * scale;
      const dx = photoX + (photoW - drawW) / 2;
      const dy = photoY + (photoH - drawH) / 2;
      ctx.drawImage(stuImg, dx, dy, drawW, drawH);
    } else {
      ctx.fillStyle = palette.primary;
      ctx.font = '800 66px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(getInitials(student.name), photoX + photoW / 2, photoY + photoH / 2);
    }
    ctx.restore();

    // Unit indicator under photo
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = palette.primary;
    ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(meta.isTPA ? 'UNIT TPA' : 'UNIT RA', photoX + photoW / 2, photoY + photoH + 34);

    // Center Identity Fields
    const infoX = 272;
    const infoMaxW = 448;
    ctx.textAlign = 'left';

    // Nama Lengkap
    ctx.fillStyle = palette.primary;
    ctx.font = '700 17px "DM Sans", sans-serif';
    ctx.fillText('NAMA LENGKAP', infoX, 232);

    ctx.fillStyle = '#1A2E23';
    ctx.font = '800 32px "Plus Jakarta Sans", sans-serif';
    const nameLines = wrapCanvasText(ctx, student.name, infoMaxW, 2);
    let cursorY = 270;
    for (const line of nameLines) {
      ctx.fillText(line, infoX, cursorY);
      cursorY += 38;
    }

    // Subtle divider
    const divY = Math.max(316, cursorY - 12);
    ctx.fillStyle = '#E6E1D6';
    ctx.fillRect(infoX, divY, infoMaxW, 2);

    // Nomor Induk Murid / Santri
    const nisLabelY = divY + 34;
    ctx.fillStyle = '#5A655E';
    ctx.font = '600 17px "DM Sans", sans-serif';
    ctx.fillText(meta.idLabel, infoX, nisLabelY);

    ctx.fillStyle = '#1A2E23';
    ctx.font = '700 26px "JetBrains Mono", monospace';
    ctx.fillText(student.nis || '-', infoX, nisLabelY + 32);

    // Kelompok / Jilid & Kelas
    const groupLabelY = nisLabelY + 74;
    ctx.fillStyle = '#5A655E';
    ctx.font = '600 17px "DM Sans", sans-serif';
    ctx.fillText(meta.groupLabel, infoX, groupLabelY);

    ctx.fillStyle = palette.primary;
    ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
    const groupLines = wrapCanvasText(ctx, meta.groupValue, infoMaxW, 2);
    let gY = groupLabelY + 31;
    for (const gl of groupLines) {
      ctx.fillText(gl, infoX, gY);
      gY += 29;
    }

    // Right QR Code Box
    const qrBoxSize = 224;
    const qrX = W - qrBoxSize - 42;
    const qrY = 216;
    roundRectPath(ctx, qrX, qrY, qrBoxSize, qrBoxSize + 44, 22);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = palette.softBorder;
    ctx.stroke();

    const qrDataUrl = await generateQrDataUrl(meta.qrPayload, 220, palette.dark);
    const qrImg = await loadImageSafe(qrDataUrl);
    if (qrImg) {
      ctx.drawImage(qrImg, qrX + 14, qrY + 14, qrBoxSize - 28, qrBoxSize - 28);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = palette.primary;
    ctx.font = '700 16px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('SCAN QR PRESENSI', qrX + qrBoxSize / 2, qrY + qrBoxSize + 24);

    // Bottom Strip
    ctx.fillStyle = palette.primary;
    ctx.fillRect(0, H - 56, W, 56);
    ctx.fillStyle = 'rgba(197, 155, 39, 0.55)';
    ctx.fillRect(0, H - 56, W, 3);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.font = '600 17px "DM Sans", sans-serif';
    ctx.fillText(
      meta.isTPA
        ? 'Layanan Resmi: Absensi Mengaji & Infaq / Syahriah TPA'
        : 'Layanan Resmi: Absensi Harian · SPP / Infaq · Tabungan Murid',
      44,
      H - 22
    );
    ctx.fillStyle = '#F5E7B8';
    ctx.textAlign = 'right';
    ctx.font = '700 17px "JetBrains Mono", monospace';
    ctx.fillText(`T.A. ${meta.academicYear}`, W - 44, H - 22);
  } else {
    // BACK SIDE
    // Mini Logo + Header
    const logoBoxSize = 78;
    const logoX = 44;
    const logoY = 27;
    ctx.save();
    roundRectPath(ctx, logoX, logoY, logoBoxSize, logoBoxSize, 18);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.clip();
    if (logoImg) {
      ctx.drawImage(logoImg, logoX + 6, logoY + 6, logoBoxSize - 12, logoBoxSize - 12);
    }
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#F5E7B8';
    ctx.font = '800 30px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('YAYASAN CENDEKIA NUSANTARA', 142, 66);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.font = '600 20px "DM Sans", sans-serif';
    ctx.fillText(
      `${meta.cardTitle} — ${meta.unitDisplayName} (Sisi Belakang)`,
      142,
      100
    );

    // Tata Tertib Section
    ctx.fillStyle = palette.primary;
    ctx.font = '800 23px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      meta.isTPA ? 'TATA TERTIB SANTRI' : 'TATA TERTIB MURID',
      48,
      188
    );

    let ruleY = 230;
    meta.rules.forEach((rule, idx) => {
      // Number circle
      ctx.beginPath();
      ctx.arc(64, ruleY - 7, 16, 0, Math.PI * 2);
      ctx.fillStyle = palette.primary;
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 18px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(idx + 1), 64, ruleY - 6);

      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#1A2E23';
      ctx.font = '500 20px "DM Sans", sans-serif';
      const lines = wrapCanvasText(ctx, rule, W - 140, 2);
      for (const ln of lines) {
        ctx.fillText(ln, 96, ruleY);
        ruleY += 28;
      }
      ruleY += 16;
    });

    // Address & Contact Box
    const boxY = 442;
    roundRectPath(ctx, 44, boxY, W - 88, 130, 20);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = palette.softBorder;
    ctx.stroke();

    ctx.fillStyle = palette.primary;
    ctx.font = '700 17px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('ALAMAT YAYASAN & KONTAK ADMIN SEKOLAH', 68, boxY + 34);

    ctx.fillStyle = '#1A2E23';
    ctx.font = '600 19px "DM Sans", sans-serif';
    const addrLines = wrapCanvasText(ctx, SCHOOL_INFO.address, W - 136, 2);
    let aY = boxY + 66;
    for (const al of addrLines) {
      ctx.fillText(al, 68, aY);
      aY += 26;
    }

    const contact = meta.isTPA
      ? options?.adminContact || TPA_ADMIN_PHONE
      : options?.adminContact || `${SCHOOL_INFO.treasurerWhatsapp} / ${SCHOOL_INFO.phone}`;
    ctx.fillStyle = palette.dark;
    ctx.font = '700 19px "JetBrains Mono", monospace';
    ctx.fillText(`Kontak Admin: ${contact}`, 68, boxY + 114);

    // Bottom Strip
    ctx.fillStyle = palette.primary;
    ctx.fillRect(0, H - 46, W, 46);
    ctx.fillStyle = 'rgba(197, 155, 39, 0.55)';
    ctx.fillRect(0, H - 46, W, 3);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.font = '600 16px "DM Sans", sans-serif';
    ctx.fillText(
      `Portal Digital ${SCHOOL_INFO.name} · ${meta.idLabel}: ${student.nis}`,
      W / 2,
      H - 17
    );
  }

  // Outer hairline border
  ctx.restore();
  roundRectPath(ctx, 2, 2, W - 4, H - 4, 34);
  ctx.lineWidth = 4;
  ctx.strokeStyle = palette.border;
  ctx.stroke();

  return canvas;
}

/**
 * Downloads the digital ID card as a crisp high-resolution PNG directly from Canvas
 * (no server upload, no Supabase Storage writes, no Firestore writes).
 */
export async function downloadDigitalCardPng(
  student: Student,
  mode: 'front' | 'back' | 'both',
  options?: {
    adminContact?: string;
    schoolLogoUrl?: string;
  }
): Promise<string> {
  const meta = getDigitalCardMeta(student);
  const safeName = student.name
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
  const safeNis = (student.nis || student.id).replace(/[^a-zA-Z0-9_-]+/g, '');
  const prefix = meta.isTPA ? 'Kartu_Santri_TPA' : 'Kartu_Murid_RA';

  let finalCanvas: HTMLCanvasElement;
  let suffix = mode === 'front' ? 'Depan' : mode === 'back' ? 'Belakang' : 'Depan_Belakang';

  if (mode === 'both') {
    const [frontCanvas, backCanvas] = await Promise.all([
      renderDigitalCardCanvas(student, 'front', options),
      renderDigitalCardCanvas(student, 'back', options),
    ]);
    const pad = 48;
    const gap = 44;
    const combined = document.createElement('canvas');
    combined.width = ID_CARD_CANVAS_W + pad * 2;
    combined.height = ID_CARD_CANVAS_H * 2 + pad * 2 + gap;
    const ctx = combined.getContext('2d');
    if (!ctx) throw new Error('Canvas tidak tersedia.');
    ctx.fillStyle = '#F0F9FF';
    ctx.fillRect(0, 0, combined.width, combined.height);
    ctx.drawImage(frontCanvas, pad, pad);
    ctx.drawImage(backCanvas, pad, pad + ID_CARD_CANVAS_H + gap);
    finalCanvas = combined;
  } else {
    finalCanvas = await renderDigitalCardCanvas(student, mode, options);
  }

  const fileName = `${prefix}_${safeName}_${safeNis}_${suffix}.png`;
  const dataUrl = finalCanvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = fileName;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return fileName;
}

/**
 * Prints selected students' digital ID cards on A4 sheets via a clean hidden print iframe
 * (avoiding window.open), strictly separating "Kartu Murid RA" and "Kartu Santri TPA"
 * onto dedicated pages with exact CR80 physical dimensions (85.6mm x 54mm).
 */
export async function printBatchDigitalCardsA4(
  students: Student[],
  options: {
    includeBack: boolean;
    adminContact?: string;
    tpaAdminContact?: string;
    schoolLogoUrl?: string;
  }
): Promise<{ raCount: number; tpaCount: number }> {
  const raStudents = students.filter((s) => resolveRecordUnit(s) === 'RA');
  const tpaStudents = students.filter((s) => resolveRecordUnit(s) === 'TPA');

  const renderGroupCards = async (
    group: Student[],
    groupOptions: { includeBack: boolean; adminContact?: string; schoolLogoUrl?: string }
  ) => {
    const items: Array<{ name: string; frontUrl: string; backUrl?: string }> = [];
    for (const stu of group) {
      const frontCanvas = await renderDigitalCardCanvas(stu, 'front', groupOptions);
      const frontUrl = frontCanvas.toDataURL('image/png');
      let backUrl: string | undefined;
      if (groupOptions.includeBack) {
        const backCanvas = await renderDigitalCardCanvas(stu, 'back', groupOptions);
        backUrl = backCanvas.toDataURL('image/png');
      }
      items.push({ name: stu.name, frontUrl, backUrl });
    }
    return items;
  };

  const [raCards, tpaCards] = await Promise.all([
    renderGroupCards(raStudents, options),
    renderGroupCards(tpaStudents, {
      ...options,
      adminContact: options.tpaAdminContact || TPA_ADMIN_PHONE,
      schoolLogoUrl: TPA_CARD_LOGO_URL,
    }),
  ]);

  const buildSectionHtml = (
    title: string,
    subtitle: string,
    cards: Array<{ name: string; frontUrl: string; backUrl?: string }>,
    pageBreakBefore: boolean
  ) => {
    if (cards.length === 0) return '';
    // 4 pairs (Front+Back) per A4 page, or 8 fronts per A4 page
    const perPage = options.includeBack ? 4 : 8;
    const chunks: Array<typeof cards> = [];
    for (let i = 0; i < cards.length; i += perPage) {
      chunks.push(cards.slice(i, i + perPage));
    }

    return chunks
      .map((chunk, pageIdx) => {
        const needsBreak = pageBreakBefore || pageIdx > 0;
        const rowsHtml = options.includeBack
          ? chunk
              .map(
                (card) => `
              <div class="pair-row">
                <div class="card-slot"><img src="${card.frontUrl}" alt="Depan" /></div>
                <div class="card-slot"><img src="${card.backUrl}" alt="Belakang" /></div>
              </div>`
              )
              .join('')
          : `<div class="front-grid">${chunk
              .map(
                (card) =>
                  `<div class="card-slot"><img src="${card.frontUrl}" alt="Depan" /></div>`
              )
              .join('')}</div>`;

        return `
          <section class="a4-sheet ${needsBreak ? 'page-break' : ''}">
            <header class="sheet-header">
              <div>
                <strong>${title}</strong>
                <span> — ${subtitle}</span>
              </div>
              <div class="sheet-meta">Halaman ${pageIdx + 1} / ${chunks.length} · Ukuran Standar ID Card 85.6mm × 54mm</div>
            </header>
            <div class="cards-wrap">${rowsHtml}</div>
          </section>
        `;
      })
      .join('');
  };

  const raHtml = buildSectionHtml(
    'CETAK KARTU MURID — UNIT RA CENDEKIA NUSANTARA',
    `${raCards.length} Murid RA`,
    raCards,
    false
  );
  const tpaHtml = buildSectionHtml(
    'CETAK KARTU SANTRI — UNIT TPA CENDEKIA NUSANTARA',
    `${tpaCards.length} Santri TPA`,
    tpaCards,
    raCards.length > 0
  );

  const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Cetak Massal Kartu Digital Cendekia Nusantara (A4)</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 10mm;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif;
      color: #0f172a;
      background: #ffffff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .a4-sheet {
      width: 190mm;
      margin: 0 auto;
    }
    .page-break {
      page-break-before: always;
      break-before: page;
    }
    .sheet-header {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      border-bottom: 1.5px solid #0284c7;
      padding-bottom: 3mm;
      margin-bottom: 5mm;
      font-size: 9pt;
    }
    .sheet-header strong {
      color: #0369a1;
      font-size: 10pt;
    }
    .sheet-meta {
      color: #475569;
      font-size: 8pt;
    }
    .pair-row {
      display: flex;
      justify-content: center;
      gap: 6mm;
      margin-bottom: 5mm;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .front-grid {
      display: grid;
      grid-template-columns: repeat(2, 85.6mm);
      justify-content: center;
      gap: 5mm 6mm;
    }
    .card-slot {
      width: 85.6mm;
      height: 54mm;
      border: 0.35mm dashed #94a3b8;
      border-radius: 3mm;
      overflow: hidden;
      background: #ffffff;
    }
    .card-slot img {
      display: block;
      width: 85.6mm;
      height: 54mm;
      object-fit: cover;
    }
  </style>
</head>
<body>
  ${raHtml}
  ${tpaHtml}
</body>
</html>`;

  // Hidden print iframe (never uses window.open)
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    throw new Error('Gagal menyiapkan lembar cetak A4 di browser.');
  }

  doc.open();
  doc.write(html);
  doc.close();

  await new Promise<void>((resolve) => {
    window.setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        window.setTimeout(() => {
          if (iframe.parentNode) {
            iframe.parentNode.removeChild(iframe);
          }
        }, 1500);
        resolve();
      }
    }, 350);
  });

  return { raCount: raStudents.length, tpaCount: tpaStudents.length };
}
