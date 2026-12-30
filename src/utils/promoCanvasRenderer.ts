export type PromoVersion = 'wali' | 'guru';

export const PROMO_WIDTH = 1080;
export const PROMO_HEIGHT = 1920;
export const PROMO_DURATION_SEC = 60;

export interface PromoSceneMeta {
  id: number;
  label: string;
  startSec: number;
  endSec: number;
}

export const PROMO_SCENES: Record<PromoVersion, readonly PromoSceneMeta[]> = {
  wali: [
    { id: 1, label: 'Pembuka', startSec: 0, endSec: 6 },
    { id: 2, label: 'Info Anak', startSec: 6, endSec: 13 },
    { id: 3, label: 'Kehadiran', startSec: 13, endSec: 20 },
    { id: 4, label: 'Kartu QR', startSec: 20, endSec: 27 },
    { id: 5, label: 'Tabungan RA', startSec: 27, endSec: 34 },
    { id: 6, label: 'ZISWAF & Zakat', startSec: 34, endSec: 44 },
    { id: 7, label: 'Info & PPDB', startSec: 44, endSec: 52 },
    { id: 8, label: 'Penutup', startSec: 52, endSec: 60 },
  ],
  guru: [
    { id: 1, label: 'Pembuka', startSec: 0, endSec: 6 },
    { id: 2, label: 'Presensi GPS', startSec: 6, endSec: 15 },
    { id: 3, label: 'Absensi Kelas', startSec: 15, endSec: 24 },
    { id: 4, label: 'Scan QR', startSec: 24, endSec: 33 },
    { id: 5, label: 'Tabungan RA', startSec: 33, endSec: 42 },
    { id: 6, label: 'Kalender', startSec: 42, endSec: 51 },
    { id: 7, label: 'Penutup', startSec: 51, endSec: 60 },
  ],
};

export interface PromoRenderAssets {
  logoImage: HTMLImageElement | null;
}

// =====================================================================
// SMOOTH EASING & CANVAS DRAWING HELPERS
// =====================================================================

function clamp01(v: number): number {
  if (v <= 0) return 0;
  if (v >= 1) return 1;
  return v;
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function easeOutQuart(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 4);
}

function easeOutBack(t: number): number {
  const x = clamp01(t);
  const c1 = 1.4;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function easeInOutSine(t: number): number {
  const x = clamp01(t);
  return -(Math.cos(Math.PI * x) - 1) / 2;
}

function sceneEnvelope(
  timeSec: number,
  startSec: number,
  endSec: number,
  fadeIn = 0.75,
  fadeOut = 0.75
): { alpha: number; localSec: number; progress: number } {
  const localSec = timeSec - startSec;
  const duration = Math.max(0.01, endSec - startSec);
  const progress = clamp01(localSec / duration);
  if (timeSec < startSec || timeSec > endSec) {
    return { alpha: 0, localSec, progress };
  }
  const inAlpha =
    startSec === 0 ? easeOutCubic(localSec / 0.6) : easeInOutSine(localSec / fadeIn);
  const outAlpha =
    endSec >= PROMO_DURATION_SEC
      ? 1
      : easeInOutSine((endSec - timeSec) / fadeOut);
  return { alpha: Math.min(inAlpha, outAlpha), localSec, progress };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  anchorX: number,
  startY: number,
  maxWidth: number,
  lineHeight: number,
  align: CanvasTextAlign = 'center'
): number {
  ctx.textAlign = align;
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  lines.forEach((line, idx) => {
    ctx.fillText(line, anchorX, startY + idx * lineHeight);
  });
  return startY + lines.length * lineHeight;
}

function drawLogoBadge(
  ctx: CanvasRenderingContext2D,
  logoImage: HTMLImageElement | null,
  cx: number,
  cy: number,
  size: number,
  accentColor: string
): void {
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.24)';
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 12;

  drawRoundedRect(ctx, cx - size / 2, cy - size / 2, size, size, size * 0.24);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = accentColor;
  ctx.stroke();

  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  if (logoImage && logoImage.complete && logoImage.naturalWidth > 0) {
    const pad = size * 0.1;
    const drawSize = size - pad * 2;
    ctx.save();
    drawRoundedRect(ctx, cx - drawSize / 2, cy - drawSize / 2, drawSize, drawSize, size * 0.18);
    ctx.clip();
    ctx.drawImage(logoImage, cx - drawSize / 2, cy - drawSize / 2, drawSize, drawSize);
    ctx.restore();
  } else {
    ctx.fillStyle = accentColor;
    ctx.font = `800 ${Math.round(size * 0.36)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MJ', cx, cy + 2);
  }
  ctx.restore();
}

function drawDecorativeBackground(
  ctx: CanvasRenderingContext2D,
  version: PromoVersion,
  timeSec: number
): void {
  const isWali = version === 'wali';
  const grad = ctx.createLinearGradient(0, 0, PROMO_WIDTH, PROMO_HEIGHT);
  if (isWali) {
    grad.addColorStop(0, '#0C4A6E');
    grad.addColorStop(0.48, '#0284C7');
    grad.addColorStop(1, '#0F766E');
  } else {
    grad.addColorStop(0, '#064E3B');
    grad.addColorStop(0.48, '#0D9488');
    grad.addColorStop(1, '#0369A1');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, PROMO_WIDTH, PROMO_HEIGHT);

  // Calm drifting ambient light orbs
  const orb1X = PROMO_WIDTH * (0.2 + 0.06 * Math.sin(timeSec * 0.24));
  const orb1Y = PROMO_HEIGHT * (0.16 + 0.03 * Math.cos(timeSec * 0.2));
  const g1 = ctx.createRadialGradient(orb1X, orb1Y, 40, orb1X, orb1Y, 540);
  g1.addColorStop(0, isWali ? 'rgba(125, 211, 252, 0.28)' : 'rgba(94, 234, 212, 0.26)');
  g1.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, PROMO_WIDTH, PROMO_HEIGHT);

  const orb2X = PROMO_WIDTH * (0.82 + 0.05 * Math.cos(timeSec * 0.22));
  const orb2Y = PROMO_HEIGHT * (0.8 + 0.04 * Math.sin(timeSec * 0.19));
  const g2 = ctx.createRadialGradient(orb2X, orb2Y, 30, orb2X, orb2Y, 580);
  g2.addColorStop(0, 'rgba(253, 224, 71, 0.14)');
  g2.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, PROMO_WIDTH, PROMO_HEIGHT);

  // Subtle slow-drifting geometric diamond motif
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 2;
  const step = 190;
  const shiftY = (timeSec * 8) % step;
  for (let x = -step; x <= PROMO_WIDTH + step; x += step) {
    for (let y = -step; y <= PROMO_HEIGHT + step; y += step) {
      const cy = y + shiftY;
      ctx.beginPath();
      ctx.moveTo(x, cy - 40);
      ctx.lineTo(x + 40, cy);
      ctx.lineTo(x, cy + 40);
      ctx.lineTo(x - 40, cy);
      ctx.closePath();
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawTopBrandHeader(
  ctx: CanvasRenderingContext2D,
  version: PromoVersion,
  logoImage: HTMLImageElement | null,
  alpha: number
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  drawRoundedRect(ctx, 72, 68, PROMO_WIDTH - 144, 104, 28);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.stroke();

  drawLogoBadge(
    ctx,
    logoImage,
    132,
    120,
    68,
    version === 'wali' ? '#38BDF8' : '#2DD4BF'
  );

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('YAYASAN CENDEKIA NUSANTARA', 186, 105);

  ctx.fillStyle = 'rgba(224, 242, 254, 0.92)';
  ctx.font = '600 22px "DM Sans", sans-serif';
  ctx.fillText(
    version === 'wali'
      ? 'Portal Wali Murid & Santri · RA & TPA'
      : 'Portal Dewan Guru · RA & TPA Cendekia Nusantara',
    186,
    138
  );

  ctx.restore();
}

function drawSectionHeading(
  ctx: CanvasRenderingContext2D,
  kicker: string,
  headline: string,
  subline: string,
  localSec: number,
  accentPillBg: string
): void {
  const enter = easeOutQuart(localSec / 0.95);
  const slide = (1 - enter) * 34;
  const yBase = 224 + slide;

  ctx.save();
  ctx.globalAlpha = clamp01(localSec / 0.65);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Step / Kicker badge
  ctx.font = '700 25px "Plus Jakarta Sans", sans-serif';
  const kw = ctx.measureText(kicker).width + 52;
  drawRoundedRect(ctx, PROMO_WIDTH / 2 - kw / 2, yBase, kw, 50, 25);
  ctx.fillStyle = accentPillBg;
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(kicker, PROMO_WIDTH / 2, yBase + 26);

  // Main Headline (large, high contrast, mobile-readable)
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 56px "Plus Jakarta Sans", sans-serif';
  const nextY = drawWrappedText(ctx, headline, PROMO_WIDTH / 2, yBase + 106, 930, 70, 'center');

  // Subtitle
  ctx.fillStyle = 'rgba(241, 245, 249, 0.94)';
  ctx.font = '500 30px "DM Sans", sans-serif';
  drawWrappedText(ctx, subline, PROMO_WIDTH / 2, nextY + 14, 900, 42, 'center');

  ctx.restore();
}

function drawPhoneFrame(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  title: string,
  subtitle: string,
  accentHex: string
): { contentX: number; contentY: number; contentW: number; contentH: number } {
  ctx.save();
  ctx.shadowColor = 'rgba(2, 6, 23, 0.34)';
  ctx.shadowBlur = 52;
  ctx.shadowOffsetY = 22;

  // Outer phone chassis
  drawRoundedRect(ctx, x, y, w, h, 64);
  ctx.fillStyle = '#0F172A';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.stroke();

  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Inner viewport
  const pad = 18;
  drawRoundedRect(ctx, x + pad, y + pad, w - pad * 2, h - pad * 2, 48);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();

  // App header inside phone
  drawRoundedRect(ctx, x + pad, y + pad, w - pad * 2, 146, 48);
  ctx.fillStyle = accentHex;
  ctx.fill();
  ctx.fillRect(x + pad, y + pad + 94, w - pad * 2, 52);

  // Dynamic Island pill
  drawRoundedRect(ctx, x + w / 2 - 74, y + 32, 148, 26, 13);
  ctx.fillStyle = '#0F172A';
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.font = '600 22px "DM Sans", sans-serif';
  ctx.fillText(subtitle, x + 52, y + 94);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 32px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(title, x + 52, y + 130);

  ctx.restore();

  return {
    contentX: x + 46,
    contentY: y + 188,
    contentW: w - 92,
    contentH: h - 224,
  };
}

function drawCheckCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  bgColor: string,
  checkColor = '#FFFFFF'
): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = bgColor;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx - r * 0.36, cy + r * 0.02);
  ctx.lineTo(cx - r * 0.08, cy + r * 0.3);
  ctx.lineTo(cx + r * 0.4, cy - r * 0.28);
  ctx.strokeStyle = checkColor;
  ctx.lineWidth = Math.max(4, r * 0.2);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

function drawQrCodeGraphic(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  seed: number
): void {
  ctx.save();
  drawRoundedRect(ctx, x, y, size, size, 16);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.stroke();

  const pad = Math.max(10, Math.round(size * 0.075));
  const cells = 11;
  const cell = (size - pad * 2) / cells;
  ctx.fillStyle = '#0F172A';

  const isFinder = (r: number, c: number) =>
    (r < 3 && c < 3) || (r < 3 && c >= cells - 3) || (r >= cells - 3 && c < 3);

  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      let filled = false;
      if (isFinder(r, c)) {
        const lr = r >= cells - 3 ? r - (cells - 3) : r;
        const lc = c >= cells - 3 ? c - (cells - 3) : c;
        filled = lr === 0 || lr === 2 || lc === 0 || lc === 2 || (lr === 1 && lc === 1);
      } else {
        const hash = ((r * 31 + c * 17 + seed * 13) ^ (r * c * 7)) % 11;
        filled = hash < 5;
      }
      if (filled) {
        ctx.fillRect(
          x + pad + c * cell + 1,
          y + pad + r * cell + 1,
          Math.max(2, cell - 2),
          Math.max(2, cell - 2)
        );
      }
    }
  }
  ctx.restore();
}

// =====================================================================
// VERSI 1: WALI MURID (60 DETIK · 7 ADEGAN)
// =====================================================================

// 1. Pembuka (0 - 6 detik)
function renderWaliOpening(
  ctx: CanvasRenderingContext2D,
  localSec: number,
  assets: PromoRenderAssets
): void {
  const scale = 0.78 + 0.22 * easeOutBack(localSec / 1.1);
  const breathe = 1 + 0.025 * Math.sin(localSec * 2.2);
  const cy = 620;

  ctx.save();
  for (let i = 0; i < 3; i++) {
    const p = (localSec * 0.28 + i * 0.33) % 1;
    const ringScale = 1 + p * 0.85;
    const ringAlpha = (1 - p) * 0.28;
    ctx.beginPath();
    ctx.arc(PROMO_WIDTH / 2, cy, 175 * ringScale, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255, 255, 255, ${ringAlpha.toFixed(3)})`;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  ctx.translate(PROMO_WIDTH / 2, cy);
  ctx.scale(scale * breathe, scale * breathe);
  drawLogoBadge(ctx, assets.logoImage, 0, 0, 300, '#7DD3FC');
  ctx.restore();

  const textAlpha = easeOutCubic((localSec - 0.5) / 0.9);
  const slide = (1 - textAlpha) * 44;

  ctx.save();
  ctx.globalAlpha = textAlpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Badge "RA • TPA • ZISWAF"
  const badgeText = 'Unit RA • Unit TPA • ZISWAF';
  ctx.font = '800 30px "Plus Jakarta Sans", sans-serif';
  const bw = ctx.measureText(badgeText).width + 72;
  drawRoundedRect(ctx, PROMO_WIDTH / 2 - bw / 2, 872 + slide, bw, 64, 32);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#FEF08A';
  ctx.fillText(badgeText, PROMO_WIDTH / 2, 905 + slide);

  // Main Title
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 72px "Plus Jakarta Sans", sans-serif';
  const nextY = drawWrappedText(
    ctx,
    'YAYASAN CENDEKIA NUSANTARA',
    PROMO_WIDTH / 2,
    1034 + slide,
    940,
    88,
    'center'
  );

  // Subtitle
  ctx.fillStyle = 'rgba(224, 242, 254, 0.96)';
  ctx.font = '600 37px "DM Sans", sans-serif';
  drawWrappedText(
    ctx,
    'Pantau Sekolah, Mengaji & Salurkan ZISWAF Cukup dari HP',
    PROMO_WIDTH / 2,
    nextY + 34 + slide,
    890,
    54,
    'center'
  );

  // Gentle footer caption
  const footAlpha = easeOutCubic((localSec - 1.5) / 0.9);
  ctx.globalAlpha = footAlpha;
  drawRoundedRect(ctx, 185, 1460, PROMO_WIDTH - 370, 80, 24);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Portal Resmi Wali Murid & Santri', PROMO_WIDTH / 2, 1502);
  ctx.restore();
}

// 2. Adegan 1 - Semua Info Anak Terhubung (6 - 15 detik)
function renderWaliScene1Connected(
  ctx: CanvasRenderingContext2D,
  localSec: number
): void {
  drawSectionHeading(
    ctx,
    'SATU AKUN TERHUBUNG',
    'Semua info anak dalam satu akun',
    'Kakak-adik di Unit RA & TPA terhubung praktis',
    localSec,
    'rgba(14, 165, 233, 0.5)'
  );

  const phoneSlide = (1 - easeOutQuart(localSec / 1.0)) * 96;
  const phone = drawPhoneFrame(
    ctx,
    120,
    588 + phoneSlide,
    840,
    1168,
    'Profil & Tagihan Anak',
    'Akun Wali · Terhubung RA & TPA',
    '#0284C7'
  );

  // Child Switcher Chips (Kakak TPA & Adik RA)
  const c0Alpha = easeOutCubic((localSec - 0.45) / 0.75);
  ctx.save();
  ctx.globalAlpha = c0Alpha;
  const tabW = (phone.contentW - 20) / 2;
  const highlightSecond = localSec >= 3.2;

  // Chip 1: Adik RA
  drawRoundedRect(ctx, phone.contentX, phone.contentY, tabW, 130, 24);
  ctx.fillStyle = !highlightSecond ? '#E0F2FE' : '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = !highlightSecond ? '#0284C7' : '#CBD5E1';
  ctx.lineWidth = !highlightSecond ? 4 : 2.5;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#0284C7';
  ctx.font = '800 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('UNIT RA · KELOMPOK A', phone.contentX + 24, phone.contentY + 42);
  ctx.fillStyle = '#0F172A';
  ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Aisyah Rahma', phone.contentX + 24, phone.contentY + 86);

  // Chip 2: Kakak TPA
  const x2 = phone.contentX + tabW + 20;
  drawRoundedRect(ctx, x2, phone.contentY, tabW, 130, 24);
  ctx.fillStyle = highlightSecond ? '#D1FAE5' : '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = highlightSecond ? '#059669' : '#CBD5E1';
  ctx.lineWidth = highlightSecond ? 4 : 2.5;
  ctx.stroke();

  ctx.fillStyle = '#047857';
  ctx.font = '800 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('UNIT TPA · IQRO 4', x2 + 24, phone.contentY + 42);
  ctx.fillStyle = '#0F172A';
  ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Muhammad Farhan', x2 + 24, phone.contentY + 86);
  ctx.restore();

  // Rincian SPP RA Card
  const c1Alpha = easeOutCubic((localSec - 1.2) / 0.8);
  const c1Slide = (1 - c1Alpha) * 34;
  ctx.save();
  ctx.globalAlpha = c1Alpha;
  const y1 = phone.contentY + 160 + c1Slide;
  drawRoundedRect(ctx, phone.contentX, y1, phone.contentW, 250, 26);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#BAE6FD';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0369A1';
  ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('RINCIAN SPP UNIT RA · BULAN INI', phone.contentX + 30, y1 + 46);

  ctx.fillStyle = '#0F172A';
  ctx.font = '800 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('SPP Bulanan RA Cendekia Nusantara', phone.contentX + 30, y1 + 98);

  ctx.fillStyle = '#0284C7';
  ctx.font = '800 40px "JetBrains Mono", monospace';
  ctx.fillText('Rp 150.000', phone.contentX + 30, y1 + 158);

  // LUNAS badge
  drawRoundedRect(ctx, phone.contentX + phone.contentW - 190, y1 + 132, 160, 50, 14);
  ctx.fillStyle = '#D1FAE5';
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#047857';
  ctx.font = '800 23px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('LUNAS ✓', phone.contentX + phone.contentW - 110, y1 + 158);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748B';
  ctx.font = '500 22px "DM Sans", sans-serif';
  ctx.fillText('Kwitansi Digital Resmi · Terverifikasi Bendahara', phone.contentX + 30, y1 + 214);
  ctx.restore();

  // Rincian Infaq TPA Card
  const c2Alpha = easeOutCubic((localSec - 2.4) / 0.85);
  const c2Slide = (1 - c2Alpha) * 34;
  ctx.save();
  ctx.globalAlpha = c2Alpha;
  const y2 = phone.contentY + 440 + c2Slide;
  drawRoundedRect(ctx, phone.contentX, y2, phone.contentW, 250, 26);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#A7F3D0';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#047857';
  ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('RINCIAN INFAQ / SYAHRIAH UNIT TPA', phone.contentX + 30, y2 + 46);

  ctx.fillStyle = '#0F172A';
  ctx.font = '800 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Syahriah Mengaji TPA Cendekia Nusantara', phone.contentX + 30, y2 + 98);

  ctx.fillStyle = '#059669';
  ctx.font = '800 40px "JetBrains Mono", monospace';
  ctx.fillText('Rp 50.000', phone.contentX + 30, y2 + 158);

  drawRoundedRect(ctx, phone.contentX + phone.contentW - 190, y2 + 132, 160, 50, 14);
  ctx.fillStyle = '#D1FAE5';
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#047857';
  ctx.font = '800 23px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('LUNAS ✓', phone.contentX + phone.contentW - 110, y2 + 158);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748B';
  ctx.font = '500 22px "DM Sans", sans-serif';
  ctx.fillText('Riwayat pembayaran rapi · Tanpa simpan kertas kuitansi', phone.contentX + 30, y2 + 214);
  ctx.restore();

  // Bottom Status Bar inside Phone
  const c3Alpha = easeOutCubic((localSec - 3.0) / 0.75);
  ctx.save();
  ctx.globalAlpha = c3Alpha;
  const y3 = phone.contentY + 720;
  drawRoundedRect(ctx, phone.contentX, y3, phone.contentW, 138, 24);
  ctx.fillStyle = '#F0F9FF';
  ctx.fill();
  ctx.strokeStyle = '#7DD3FC';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  drawCheckCircle(ctx, phone.contentX + 58, y3 + 69, 30, '#0284C7');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0C4A6E';
  ctx.font = '800 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Login Praktis Nomor WA + PIN 6 Digit', phone.contentX + 108, y3 + 52);
  ctx.fillStyle = '#0369A1';
  ctx.font = '500 22px "DM Sans", sans-serif';
  ctx.fillText('Ganti profil anak RA & TPA cukup sekali sentuh', phone.contentX + 108, y3 + 88);
  ctx.restore();
}

// 3. Adegan 2 - Pantau Kehadiran Setiap Hari (15 - 24 detik)
function renderWaliScene2Attendance(
  ctx: CanvasRenderingContext2D,
  localSec: number
): void {
  drawSectionHeading(
    ctx,
    'KEHADIRAN REAL-TIME',
    'Pantau kehadiran anak setiap hari',
    'Update otomatis saat anak masuk kelas RA maupun mengaji TPA',
    localSec,
    'rgba(16, 185, 129, 0.5)'
  );

  const phoneSlide = (1 - easeOutQuart(localSec / 1.0)) * 96;
  const phone = drawPhoneFrame(
    ctx,
    120,
    588 + phoneSlide,
    840,
    1168,
    'Kehadiran Harian',
    'Update Real-Time dari Kelas',
    '#0F766E'
  );

  // Hero "Hadir Hari Ini" Card
  const c1Alpha = easeOutCubic((localSec - 0.5) / 0.8);
  const pulse = 1 + 0.025 * Math.sin(localSec * 3.0);
  ctx.save();
  ctx.globalAlpha = c1Alpha;
  drawRoundedRect(ctx, phone.contentX, phone.contentY, phone.contentW, 250, 28);
  ctx.fillStyle = '#ECFDF5';
  ctx.fill();
  ctx.strokeStyle = '#6EE7B7';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  ctx.save();
  ctx.translate(phone.contentX + 76, phone.contentY + 125);
  ctx.scale(pulse, pulse);
  drawCheckCircle(ctx, 0, 0, 44, '#10B981');
  ctx.restore();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#047857';
  ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('STATUS KEHADIRAN TERBARU', phone.contentX + 148, phone.contentY + 66);

  ctx.fillStyle = '#0F172A';
  ctx.font = '800 42px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Hadir Hari Ini', phone.contentX + 148, phone.contentY + 124);

  ctx.fillStyle = '#334155';
  ctx.font = '600 24px "JetBrains Mono", monospace';
  ctx.fillText('07:30 WIB · RA Kelompok A', phone.contentX + 148, phone.contentY + 174);
  ctx.fillStyle = '#059669';
  ctx.font = '600 22px "DM Sans", sans-serif';
  ctx.fillText('Mengaji TPA Sore · Hadir (16:05 WIB)', phone.contentX + 148, phone.contentY + 212);
  ctx.restore();

  // Monthly Attendance Recap Cards
  const c2Alpha = easeOutCubic((localSec - 1.6) / 0.85);
  ctx.save();
  ctx.globalAlpha = c2Alpha;
  const y2 = phone.contentY + 282;
  drawRoundedRect(ctx, phone.contentX, y2, phone.contentW, 240, 28);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F172A';
  ctx.font = '800 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Rekap Absensi Bulanan', phone.contentX + 32, y2 + 48);

  const stats = [
    { label: 'Hadir', value: Math.round(20 * easeOutCubic((localSec - 1.8) / 1.4)), bg: '#ECFDF5', fg: '#047857' },
    { label: 'Izin', value: 1, bg: '#EFF6FF', fg: '#1D4ED8' },
    { label: 'Sakit', value: 0, bg: '#FFFBEB', fg: '#B45309' },
  ];
  const sw = (phone.contentW - 104) / 3;
  stats.forEach((st, idx) => {
    const sx = phone.contentX + 32 + idx * (sw + 20);
    drawRoundedRect(ctx, sx, y2 + 88, sw, 122, 20);
    ctx.fillStyle = st.bg;
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = st.fg;
    ctx.font = '800 46px "JetBrains Mono", monospace';
    ctx.fillText(String(st.value), sx + sw / 2, y2 + 138);
    ctx.font = '700 22px "DM Sans", sans-serif';
    ctx.fillText(st.label, sx + sw / 2, y2 + 184);
  });
  ctx.restore();

  // Weekly log inside phone
  const c3Alpha = easeOutCubic((localSec - 3.0) / 0.85);
  ctx.save();
  ctx.globalAlpha = c3Alpha;
  const y3 = phone.contentY + 554;
  drawRoundedRect(ctx, phone.contentX, y3, phone.contentW, 304, 28);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0284C7';
  ctx.font = '800 23px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('RIWAYAT MINGGU INI (SENIN – JUM’AT)', phone.contentX + 32, y3 + 48);

  const days = [
    { day: 'Senin', desc: 'Hadir Kelas RA & Mengaji TPA', status: 'Hadir' },
    { day: 'Selasa', desc: 'Hadir Kelas RA & Mengaji TPA', status: 'Hadir' },
    { day: 'Rabu', desc: 'Hadir Kelas RA & Mengaji TPA', status: 'Hadir' },
  ];
  days.forEach((d, idx) => {
    const dy = y3 + 104 + idx * 66;
    const rowAlpha = easeOutCubic((localSec - 3.3 - idx * 0.45) / 0.6);
    ctx.save();
    ctx.globalAlpha = rowAlpha;
    drawCheckCircle(ctx, phone.contentX + 50, dy, 18, '#10B981');
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(d.day, phone.contentX + 86, dy);
    ctx.fillStyle = '#64748B';
    ctx.font = '500 22px "DM Sans", sans-serif';
    ctx.fillText(d.desc, phone.contentX + 196, dy);
    ctx.restore();
  });
  ctx.restore();
}

// 4. Adegan 3 - Kartu Murid RA & Kartu Santri TPA (24 - 33 detik)
function renderWaliScene3DigitalCard(
  ctx: CanvasRenderingContext2D,
  localSec: number,
  assets: PromoRenderAssets
): void {
  drawSectionHeading(
    ctx,
    'KARTU DIGITAL 2 SISI',
    'Kartu Digital & QR Code Resmi',
    'Kartu Murid untuk RA & Kartu Santri untuk TPA siap unduh',
    localSec,
    'rgba(2, 132, 199, 0.55)'
  );

  const phoneSlide = (1 - easeOutQuart(localSec / 1.0)) * 96;
  const phone = drawPhoneFrame(
    ctx,
    120,
    588 + phoneSlide,
    840,
    1168,
    'Kartu Digital 2 Sisi',
    'Depan & Belakang · Siap Unduh PNG',
    '#0284C7'
  );

  // Smooth horizontal flip animation on the main featured card across 7 seconds
  // 0..2.2s: Front side (Kartu Murid RA), 2.2..3.0s: Flip to Back, 3.0..4.5s: Back side, 4.5..5.3s: Flip back to Front (Kartu Santri TPA)
  let scaleX = 1;
  let faceMode: 'ra-front' | 'back' | 'tpa-front' = 'ra-front';
  if (localSec >= 2.2 && localSec < 3.0) {
    const p = (localSec - 2.2) / 0.8;
    scaleX = Math.max(0.04, Math.abs(Math.cos(p * Math.PI)));
    faceMode = p < 0.5 ? 'ra-front' : 'back';
  } else if (localSec >= 3.0 && localSec < 4.5) {
    scaleX = 1;
    faceMode = 'back';
  } else if (localSec >= 4.5 && localSec < 5.3) {
    const p = (localSec - 4.5) / 0.8;
    scaleX = Math.max(0.04, Math.abs(Math.cos(p * Math.PI)));
    faceMode = p < 0.5 ? 'back' : 'tpa-front';
  } else if (localSec >= 5.3) {
    scaleX = 1;
    faceMode = 'tpa-front';
  }

  const cardW = phone.contentW;
  const cardH = 468;
  const cardCenterX = phone.contentX + cardW / 2;
  const cardTopY = phone.contentY + 24;

  // Draw 3D-style flipping ID Card
  ctx.save();
  ctx.translate(cardCenterX, cardTopY + cardH / 2);
  ctx.scale(scaleX, 1);

  const lx = -cardW / 2;
  const ty = -cardH / 2;

  ctx.shadowColor = 'rgba(15, 23, 42, 0.24)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 14;

  drawRoundedRect(ctx, lx, ty, cardW, cardH, 32);
  const cardGrad = ctx.createLinearGradient(lx, ty, lx + cardW, ty + cardH);
  if (faceMode === 'tpa-front') {
    cardGrad.addColorStop(0, '#0F766E');
    cardGrad.addColorStop(1, '#10B981');
  } else {
    cardGrad.addColorStop(0, '#0284C7');
    cardGrad.addColorStop(1, '#38BDF8');
  }
  ctx.fillStyle = cardGrad;
  ctx.fill();
  ctx.shadowColor = 'transparent';

  drawRoundedRect(ctx, lx + 20, ty + 116, cardW - 40, cardH - 136, 22);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  if (faceMode === 'back') {
    // BACK SIDE OF ID CARD
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('SISI BELAKANG · TATA TERTIB & KONTAK', 0, ty + 62);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#0369A1';
    ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('YAYASAN CENDEKIA NUSANTARA', lx + 48, ty + 158);
    ctx.fillStyle = '#475569';
    ctx.font = '500 21px "DM Sans", sans-serif';
    ctx.fillText('Jl. Pendidikan Nusantara No. 10, Kota Harmoni', lx + 48, ty + 194);
    ctx.fillText('Admin Sekolah: 0812-3456-7890 (RA) · 0812-3456-7890 (TPA)', lx + 48, ty + 226);

    ctx.fillStyle = '#0F172A';
    ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Tata Tertib Murid / Santri:', lx + 48, ty + 278);

    ctx.fillStyle = '#334155';
    ctx.font = '500 21px "DM Sans", sans-serif';
    ctx.fillText('1. Hadir tepat waktu & berpakaian sopan rapi.', lx + 48, ty + 318);
    ctx.fillText('2. Menjaga adab kepada guru, orang tua & teman.', lx + 48, ty + 354);
    ctx.fillText('3. Membawa / menunjukkan kartu QR saat diperlukan.', lx + 48, ty + 390);
  } else {
    // FRONT SIDE (RA or TPA)
    const isTpa = faceMode === 'tpa-front';
    drawLogoBadge(ctx, assets.logoImage, lx + 68, ty + 60, 68, '#E0F2FE');
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(isTpa ? 'TPA CENDEKIA NUSANTARA' : 'RA CENDEKIA NUSANTARA', lx + 118, ty + 46);
    ctx.fillStyle = '#E0F2FE';
    ctx.font = '700 20px "DM Sans", sans-serif';
    ctx.fillText(
      isTpa ? 'KARTU SANTRI · SISI DEPAN' : 'KARTU MURID · SISI DEPAN',
      lx + 118,
      ty + 78
    );

    ctx.fillStyle = isTpa ? '#047857' : '#0284C7';
    ctx.font = '700 19px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(isTpa ? 'NAMA SANTRI' : 'NAMA MURID', lx + 46, ty + 162);

    ctx.fillStyle = '#0F172A';
    ctx.font = '800 32px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(isTpa ? 'Muhammad Farhan' : 'Aisyah Putri Rahma', lx + 46, ty + 204);

    ctx.fillStyle = '#475569';
    ctx.font = '600 21px "DM Sans", sans-serif';
    ctx.fillText(
      isTpa ? 'Nomor Induk Santri: TPA-2026-042' : 'Nomor Induk Murid: RA-2026-018',
      lx + 46,
      ty + 258
    );
    ctx.fillText(
      isTpa ? 'Jilid / Kelas: Iqro 4 · TA 2026/2027' : 'Kelompok: RA Kelompok A · TA 2026/2027',
      lx + 46,
      ty + 294
    );

    drawRoundedRect(ctx, lx + 46, ty + 338, 370, 52, 14);
    ctx.fillStyle = isTpa ? '#D1FAE5' : '#E0F2FE';
    ctx.fill();
    ctx.fillStyle = isTpa ? '#065F46' : '#0369A1';
    ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      isTpa ? 'QR Unik Santri · Infaq TPA' : 'QR Unik Murid · Tabungan & SPP',
      lx + 64,
      ty + 365
    );

    drawQrCodeGraphic(ctx, lx + cardW - 238, ty + 162, 192, isTpa ? 9 : 4);
  }
  ctx.restore();

  // Interactive Action Buttons Preview below the card inside Phone
  const btnY = cardTopY + cardH + 40;
  const halfW = (phone.contentW - 20) / 2;
  drawRoundedRect(ctx, phone.contentX, btnY, halfW, 84, 20);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Balik Kartu (2 Sisi)', phone.contentX + halfW / 2, btnY + 43);

  drawRoundedRect(ctx, phone.contentX + halfW + 20, btnY, halfW, 84, 20);
  ctx.fillStyle = '#0284C7';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Unduh Kartu (PNG)', phone.contentX + halfW + 20 + halfW / 2, btnY + 43);

  // Unit difference clarity note
  const noteY = btnY + 114;
  drawRoundedRect(ctx, phone.contentX, noteY, phone.contentW, 194, 24);
  ctx.fillStyle = '#F0F9FF';
  ctx.fill();
  ctx.strokeStyle = '#BAE6FD';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0369A1';
  ctx.font = '800 23px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('OTOMATIS MENYESUAIKAN UNIT', phone.contentX + 30, noteY + 46);
  ctx.fillStyle = '#334155';
  ctx.font = '500 23px "DM Sans", sans-serif';
  ctx.fillText('• Unit RA: Kartu Murid (Nomor Induk Murid & Kelompok)', phone.contentX + 30, noteY + 94);
  ctx.fillText('• Unit TPA: Kartu Santri (Nomor Induk Santri & Jilid/Kelas)', phone.contentX + 30, noteY + 136);
}

// 5. Adegan 4 - Tabungan Murid RA Transparan (33 - 42 detik)
function renderWaliScene4Savings(
  ctx: CanvasRenderingContext2D,
  localSec: number
): void {
  drawSectionHeading(
    ctx,
    'KHUSUS UNIT RA · TRANSPARAN',
    'Tabungan murid RA tercatat transparan',
    'Riwayat setoran masuk rapi dan mudah dipantau kapan saja',
    localSec,
    'rgba(14, 165, 233, 0.55)'
  );

  const phoneSlide = (1 - easeOutQuart(localSec / 1.0)) * 96;
  const phone = drawPhoneFrame(
    ctx,
    120,
    588 + phoneSlide,
    840,
    1168,
    'Tabungan Murid RA',
    'Saldo & Mutasi Setoran Real-Time',
    '#0284C7'
  );

  // Saldo Hero Card with calm rolling counter
  const countProgress = easeOutQuart((localSec - 0.5) / 2.2);
  const currentSaldo = Math.round(475000 * countProgress);
  const formattedSaldo = `Rp ${currentSaldo.toLocaleString('id-ID')}`;

  ctx.save();
  drawRoundedRect(ctx, phone.contentX, phone.contentY, phone.contentW, 270, 28);
  const sGrad = ctx.createLinearGradient(
    phone.contentX,
    phone.contentY,
    phone.contentX + phone.contentW,
    phone.contentY + 270
  );
  sGrad.addColorStop(0, '#0284C7');
  sGrad.addColorStop(1, '#0EA5E9');
  ctx.fillStyle = sGrad;
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#E0F2FE';
  ctx.font = '700 23px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('TOTAL SALDO TABUNGAN · RA KELOMPOK A', phone.contentX + 34, phone.contentY + 56);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 60px "JetBrains Mono", monospace';
  ctx.fillText(formattedSaldo, phone.contentX + 34, phone.contentY + 136);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.font = '500 24px "DM Sans", sans-serif';
  ctx.fillText('Aisyah Putri Rahma · Tercatat otomatis setiap setoran', phone.contentX + 34, phone.contentY + 212);
  ctx.restore();

  // Mutasi Setoran Terbaru (+Rp 25.000 highlighted)
  const mutY = phone.contentY + 306;
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#0F172A';
  ctx.font = '800 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Mutasi Setoran Terbaru', phone.contentX + 8, mutY + 20);

  const txList = [
    { title: 'Setoran Tabungan Harian', meta: 'Hari Ini · 08:10 WIB · Terverifikasi', amount: '+Rp 25.000', highlight: true },
    { title: 'Setoran Tabungan Harian', meta: 'Kemarin · 08:05 WIB · Terverifikasi', amount: '+Rp 20.000', highlight: false },
    { title: 'Setoran Tabungan Harian', meta: 'Senin · 07:55 WIB · Terverifikasi', amount: '+Rp 25.000', highlight: false },
  ];

  txList.forEach((tx, idx) => {
    const t = easeOutCubic((localSec - 1.5 - idx * 0.75) / 0.8);
    const ty = mutY + 62 + idx * 164 + (1 - t) * 32;
    ctx.save();
    ctx.globalAlpha = t;
    drawRoundedRect(ctx, phone.contentX, ty, phone.contentW, 140, 24);
    ctx.fillStyle = tx.highlight ? '#ECFDF5' : '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = tx.highlight ? '#34D399' : '#E2E8F0';
    ctx.lineWidth = tx.highlight ? 3.5 : 2.5;
    ctx.stroke();

    drawCheckCircle(ctx, phone.contentX + 54, ty + 70, 26, tx.highlight ? '#10B981' : '#38BDF8');

    ctx.textAlign = 'left';
    ctx.fillStyle = '#0F172A';
    ctx.font = '800 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(tx.title, phone.contentX + 98, ty + 52);

    ctx.fillStyle = '#64748B';
    ctx.font = '500 22px "DM Sans", sans-serif';
    ctx.fillText(tx.meta, phone.contentX + 98, ty + 92);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#047857';
    ctx.font = '800 32px "JetBrains Mono", monospace';
    ctx.fillText(tx.amount, phone.contentX + phone.contentW - 28, ty + 70);
    ctx.restore();
  });
  ctx.restore();
}

// 6. Adegan 5 - ZISWAF, Kampanye Program Donasi & Kalkulator Zakat (34 - 44 detik)
function renderWaliSceneZiswaf(
  ctx: CanvasRenderingContext2D,
  localSec: number
): void {
  drawSectionHeading(
    ctx,
    'FITUR BARU · ZISWAF & KALKULATOR ZAKAT',
    'Salurkan Zakat, Infak, Sedekah & Wakaf',
    'Kampanye donasi, donatur tetap & kalkulator zakat dalam satu portal',
    localSec,
    'rgba(11, 94, 88, 0.72)'
  );

  const phoneSlide = (1 - easeOutQuart(localSec / 0.95)) * 96;
  const phone = drawPhoneFrame(
    ctx,
    120,
    588 + phoneSlide,
    840,
    1168,
    'ZISWAF & Program Donasi',
    'Yayasan Cendekia Nusantara · Transparan',
    '#0B5E58'
  );

  // Subtle Warm Cream backdrop inside phone content area (#F9F7F2)
  ctx.save();
  drawRoundedRect(
    ctx,
    phone.contentX - 10,
    phone.contentY - 10,
    phone.contentW + 20,
    890,
    26
  );
  ctx.fillStyle = '#F9F7F2';
  ctx.fill();
  ctx.restore();

  // Card 1: Kampanye Program Donasi Aktif + Progress Bar & Donatur Tetap
  const t1 = easeOutCubic((localSec - 0.35) / 0.75);
  const s1Slide = (1 - t1) * 32;
  ctx.save();
  ctx.globalAlpha = t1;
  const y1 = phone.contentY + s1Slide;
  drawRoundedRect(ctx, phone.contentX, y1, phone.contentW, 304, 26);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#D5DFD9';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Top Campaign Category Chips
  const catChips = [
    { label: 'Donatur Tetap', bg: '#E7F1EC', fg: '#0B5E58' },
    { label: 'Sedekah Jumat', bg: '#FFF1E8', fg: '#C2571A' },
    { label: 'Wakaf Sarana', bg: '#EBF0FA', fg: '#112D57' },
  ];
  let chipX = phone.contentX + 24;
  catChips.forEach((chip) => {
    ctx.font = '800 18px "Plus Jakarta Sans", sans-serif';
    const cw = ctx.measureText(chip.label).width + 30;
    drawRoundedRect(ctx, chipX, y1 + 22, cw, 38, 12);
    ctx.fillStyle = chip.bg;
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = chip.fg;
    ctx.fillText(chip.label, chipX + cw / 2, y1 + 42);
    chipX += cw + 12;
  });

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#0B5E58';
  ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Pengadaan Sarana & Fasilitas Belajar', phone.contentX + 26, y1 + 94);

  // Animated progress bar (0 -> 74%)
  const progFill = 0.74 * easeOutQuart((localSec - 0.85) / 1.9);
  const barX = phone.contentX + 26;
  const barY = y1 + 128;
  const barW = phone.contentW - 52;
  drawRoundedRect(ctx, barX, barY, barW, 20, 10);
  ctx.fillStyle = '#E6ECE8';
  ctx.fill();
  if (progFill > 0.01) {
    drawRoundedRect(ctx, barX, barY, Math.max(24, barW * progFill), 20, 10);
    const barGrad = ctx.createLinearGradient(barX, barY, barX + barW, barY);
    barGrad.addColorStop(0, '#0B5E58');
    barGrad.addColorStop(1, '#D96B27');
    ctx.fillStyle = barGrad;
    ctx.fill();
  }

  const shownCollected = Math.round(18500000 * (progFill / 0.74));
  ctx.fillStyle = '#0B5E58';
  ctx.font = '800 24px "JetBrains Mono", monospace';
  ctx.fillText(`Rp ${shownCollected.toLocaleString('id-ID')}`, barX, y1 + 174);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#64748B';
  ctx.font = '700 21px "DM Sans", sans-serif';
  ctx.fillText('74% · 42 Donatur · Target Rp 25 Jt', barX + barW, y1 + 174);

  // Quick Nominal Chips Row
  const nominals = ['Rp10rb', 'Rp20rb', 'Rp50rb', 'Rp100rb'];
  const nw = (barW - 36) / 4;
  nominals.forEach((nom, idx) => {
    const nx = barX + idx * (nw + 12);
    const ny = y1 + 214;
    const isPicked = idx === 2 && localSec >= 1.9;
    drawRoundedRect(ctx, nx, ny, nw, 62, 16);
    ctx.fillStyle = isPicked ? '#D96B27' : '#F9F7F2';
    ctx.fill();
    ctx.strokeStyle = isPicked ? '#D96B27' : '#CBD5E1';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = isPicked ? '#FFFFFF' : '#0B5E58';
    ctx.font = '800 22px "JetBrains Mono", monospace';
    ctx.fillText(nom, nx + nw / 2, ny + 32);
  });
  ctx.restore();

  // Card 2: Kalkulator Zakat Otomatis (Acuan Nisab 85g Emas)
  const t2 = easeOutCubic((localSec - 2.0) / 0.8);
  const s2Slide = (1 - t2) * 32;
  ctx.save();
  ctx.globalAlpha = t2;
  const y2 = phone.contentY + 332 + s2Slide;
  drawRoundedRect(ctx, phone.contentX, y2, phone.contentW, 276, 26);
  const zGrad = ctx.createLinearGradient(phone.contentX, y2, phone.contentX + phone.contentW, y2 + 276);
  zGrad.addColorStop(0, '#112D57');
  zGrad.addColorStop(1, '#0B5E58');
  ctx.fillStyle = zGrad;
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FCD34D';
  ctx.font = '800 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('KALKULATOR ZAKAT OTOMATIS · NISAB 85 GRAM EMAS', phone.contentX + 28, y2 + 42);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 30px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Zakat Penghasilan, Maal (2,5%) & Fitrah', phone.contentX + 28, y2 + 88);

  ctx.fillStyle = 'rgba(241, 245, 249, 0.9)';
  ctx.font = '500 21px "DM Sans", sans-serif';
  ctx.fillText('Harga emas per gram tersinkronisasi real-time · Siap hitung & setor', phone.contentX + 28, y2 + 128);

  // Result strip + Terracotta CTA Button
  drawRoundedRect(ctx, phone.contentX + 28, y2 + 162, 340, 84, 18);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#E2E8F0';
  ctx.font = '600 18px "DM Sans", sans-serif';
  ctx.fillText('ZAKAT PROFESI (2,5%)', phone.contentX + 46, y2 + 188);
  ctx.fillStyle = '#FEF08A';
  ctx.font = '800 30px "JetBrains Mono", monospace';
  ctx.fillText('Rp 250.000', phone.contentX + 46, y2 + 224);

  const ctaPulse = localSec >= 3.2 ? 1 + 0.025 * Math.sin((localSec - 3.2) * 4) : 1;
  const ctaX = phone.contentX + 388;
  const ctaW = phone.contentW - 416;
  ctx.save();
  ctx.translate(ctaX + ctaW / 2, y2 + 204);
  ctx.scale(ctaPulse, ctaPulse);
  drawRoundedRect(ctx, -ctaW / 2, -42, ctaW, 84, 18);
  ctx.fillStyle = '#D96B27';
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 23px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Salurkan Sekarang →', 0, 2);
  ctx.restore();
  ctx.restore();

  // Card 3: 3 Metode Pembayaran + Privasi Hamba Allah + Bukti Setor ZISWAF
  const t3 = easeOutCubic((localSec - 3.8) / 0.85);
  const s3Slide = (1 - t3) * 32;
  ctx.save();
  ctx.globalAlpha = t3;
  const y3 = phone.contentY + 634 + s3Slide;
  drawRoundedRect(ctx, phone.contentX, y3, phone.contentW, 234, 26);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#D5DFD9';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#112D57';
  ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('3 METODE PENYALURAN RESMI & BUKTI SETOR', phone.contentX + 26, y3 + 40);

  const methods = [
    { label: 'Tunai Kantor', sub: 'Bendahara / TU', bg: '#F1F5F9', fg: '#1E293B' },
    { label: 'Bank Mandiri', sub: 'Salin Rek & Bukti', bg: '#EBF0FA', fg: '#112D57' },
    { label: 'QRIS Yayasan', sub: 'Simpan & Scan', bg: '#E7F1EC', fg: '#0B5E58' },
  ];
  const mw = (phone.contentW - 76) / 3;
  methods.forEach((m, idx) => {
    const mx = phone.contentX + 26 + idx * (mw + 12);
    drawRoundedRect(ctx, mx, y3 + 72, mw, 86, 16);
    ctx.fillStyle = m.bg;
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = m.fg;
    ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(m.label, mx + mw / 2, y3 + 104);
    ctx.fillStyle = '#475569';
    ctx.font = '600 17px "DM Sans", sans-serif';
    ctx.fillText(m.sub, mx + mw / 2, y3 + 134);
  });

  // Bottom trust & receipt strip
  drawRoundedRect(ctx, phone.contentX + 26, y3 + 174, phone.contentW - 52, 44, 12);
  ctx.fillStyle = '#ECFDF5';
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0B5E58';
  ctx.font = '700 19px "DM Sans", sans-serif';
  ctx.fillText(
    '✓ Opsi Hamba Allah  •  ✓ Dana Zakat Terpisah (8 Asnaf)  •  ✓ Bukti Setor PDF',
    phone.contentX + phone.contentW / 2,
    y3 + 197
  );
  ctx.restore();
}

// 7. Adegan 6 - Info Kegiatan, Kalender & PPDB Online (44 - 52 detik)
function renderWaliScene5CalendarPpdb(
  ctx: CanvasRenderingContext2D,
  localSec: number
): void {
  drawSectionHeading(
    ctx,
    'INFORMASI & PPDB ONLINE',
    'Info sekolah & daftar PPDB tanpa antre',
    'Pengumuman, kalender akademik, hingga pendaftaran siswa baru online',
    localSec,
    'rgba(13, 148, 136, 0.55)'
  );

  const phoneSlide = (1 - easeOutQuart(localSec / 1.0)) * 96;
  const phone = drawPhoneFrame(
    ctx,
    120,
    588 + phoneSlide,
    840,
    1168,
    'Kalender & PPDB Online',
    'Agenda Resmi & Pendaftaran 2027/2028',
    '#0D9488'
  );

  // Card 1: Kalender Akademik
  const t1 = easeOutCubic((localSec - 0.5) / 0.8);
  ctx.save();
  ctx.globalAlpha = t1;
  drawRoundedRect(ctx, phone.contentX, phone.contentY, phone.contentW, 246, 26);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#BAE6FD';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#0284C7';
  ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('KALENDER AKADEMIK · RA & TPA', phone.contentX + 30, phone.contentY + 44);

  const events = [
    { date: '18', mon: 'MEI', title: 'Manasik Haji Cilik RA Cendekia Nusantara', color: '#0284C7' },
    { date: '24', mon: 'MEI', title: 'Tasmi’ & Ujian Hafalan Santri TPA', color: '#059669' },
  ];
  events.forEach((ev, idx) => {
    const ey = phone.contentY + 84 + idx * 78;
    drawRoundedRect(ctx, phone.contentX + 30, ey, 68, 62, 14);
    ctx.fillStyle = ev.color;
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 24px "JetBrains Mono", monospace';
    ctx.fillText(ev.date, phone.contentX + 64, ey + 24);
    ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(ev.mon, phone.contentX + 64, ey + 46);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 24px "DM Sans", sans-serif';
    ctx.fillText(ev.title, phone.contentX + 116, ey + 32);
  });
  ctx.restore();

  // Card 2: Pengumuman Sekolah
  const t2 = easeOutCubic((localSec - 1.8) / 0.85);
  ctx.save();
  ctx.globalAlpha = t2;
  const y2 = phone.contentY + 276;
  drawRoundedRect(ctx, phone.contentX, y2, phone.contentW, 210, 26);
  ctx.fillStyle = '#FFFBEB';
  ctx.fill();
  ctx.strokeStyle = '#FCD34D';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#B45309';
  ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('PENGUMUMAN RESMI SEKOLAH', phone.contentX + 30, y2 + 46);

  ctx.fillStyle = '#0F172A';
  ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Pembagian Raport & Libur Semester', phone.contentX + 30, y2 + 96);

  ctx.fillStyle = '#475569';
  ctx.font = '500 23px "DM Sans", sans-serif';
  drawWrappedText(
    ctx,
    'Informasi kegiatan dan himbauan yayasan langsung tampil rapi tanpa tenggelam di grup chat.',
    phone.contentX + 30,
    y2 + 138,
    phone.contentW - 60,
    32,
    'left'
  );
  ctx.restore();

  // Card 3: Pendaftaran PPDB 2027/2028 Online
  const t3 = easeOutCubic((localSec - 3.2) / 0.9);
  ctx.save();
  ctx.globalAlpha = t3;
  const y3 = phone.contentY + 518;
  drawRoundedRect(ctx, phone.contentX, y3, phone.contentW, 336, 28);
  const pGrad = ctx.createLinearGradient(phone.contentX, y3, phone.contentX + phone.contentW, y3 + 336);
  pGrad.addColorStop(0, '#0284C7');
  pGrad.addColorStop(1, '#059669');
  ctx.fillStyle = pGrad;
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#FEF08A';
  ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('PPDB ONLINE · TAHUN AJARAN 2027/2028', phone.contentX + 32, y3 + 52);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Daftar Murid RA & Santri TPA', phone.contentX + 32, y3 + 104);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.font = '500 24px "DM Sans", sans-serif';
  ctx.fillText('• Unit RA: Kelompok PG (Playgroup), A & B', phone.contentX + 32, y3 + 160);
  ctx.fillText('• Unit TPA: Program Mengaji & Tahfidz Al-Qur’an', phone.contentX + 32, y3 + 198);

  drawRoundedRect(ctx, phone.contentX + 32, y3 + 242, phone.contentW - 64, 66, 18);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0369A1';
  ctx.font = '800 25px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Isi Formulir & Cek Status di /ppdb →', phone.contentX + phone.contentW / 2, y3 + 276);
  ctx.restore();
}

// 7. Penutup / Call to Action Wali Murid (51 - 60 detik)
function renderWaliClosing(
  ctx: CanvasRenderingContext2D,
  localSec: number,
  assets: PromoRenderAssets
): void {
  const enter = easeOutBack(localSec / 1.0);
  const cy = 480;

  ctx.save();
  ctx.translate(PROMO_WIDTH / 2, cy);
  ctx.scale(enter, enter);
  drawLogoBadge(ctx, assets.logoImage, 0, 0, 270, '#7DD3FC');
  ctx.restore();

  const textAlpha = easeOutCubic((localSec - 0.5) / 0.85);
  ctx.save();
  ctx.globalAlpha = textAlpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Unit Icons Row (RA, TPA & ZISWAF)
  const units = ['RA Cendekia Nusantara', 'TPA Cendekia Nusantara', 'ZISWAF & Zakat'];
  const uw = 286;
  const uGap = 20;
  const uStartX = (PROMO_WIDTH - (uw * 3 + uGap * 2)) / 2;
  units.forEach((label, idx) => {
    const ux = uStartX + idx * (uw + uGap);
    drawRoundedRect(ctx, ux, 670, uw, 68, 22);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#FEF08A';
    ctx.font = '800 23px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(label, ux + uw / 2, 706);
  });

  // Main Call to Action Headline
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 60px "Plus Jakarta Sans", sans-serif';
  const nextY = drawWrappedText(
    ctx,
    'Masuk Portal Wali Murid, ZISWAF & PPDB 2027/2028',
    PROMO_WIDTH / 2,
    838,
    930,
    78,
    'center'
  );

  ctx.fillStyle = 'rgba(224, 242, 254, 0.94)';
  ctx.font = '500 29px "DM Sans", sans-serif';
  drawWrappedText(
    ctx,
    'Yayasan Cendekia Nusantara · Jl. Pendidikan Nusantara No. 10, Kel. Cendekia, Kota Harmoni, 12345',
    PROMO_WIDTH / 2,
    nextY + 26,
    880,
    42,
    'center'
  );

  // Pulsing CTA Pill
  const ctaPulse = 1 + 0.02 * Math.sin(localSec * 3.4);
  ctx.save();
  ctx.translate(PROMO_WIDTH / 2, 1218);
  ctx.scale(ctaPulse, ctaPulse);
  drawRoundedRect(ctx, -380, -56, 760, 112, 56);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.fillStyle = '#0369A1';
  ctx.font = '800 32px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Daftar PPDB & Masuk Portal Wali Sekarang', 0, 2);
  ctx.restore();

  // Social Media Follow Box
  const socAlpha = easeOutCubic((localSec - 1.4) / 0.85);
  ctx.globalAlpha = socAlpha;
  drawRoundedRect(ctx, 106, 1348, PROMO_WIDTH - 212, 314, 36);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 30px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Follow Us On Social Media: @CendekiaNusantara', PROMO_WIDTH / 2, 1418);

  const socials = [
    { name: 'Instagram', handle: '@CendekiaNusantara', bg: '#E1306C' },
    { name: 'TikTok', handle: '@CendekiaNusantara', bg: '#0F172A' },
    { name: 'YouTube', handle: 'Cendekia Nusantara', bg: '#DC2626' },
  ];
  const sw = 256;
  const sGap = 24;
  const sStartX = (PROMO_WIDTH - (sw * 3 + sGap * 2)) / 2;

  socials.forEach((soc, idx) => {
    const sx = sStartX + idx * (sw + sGap);
    const sy = 1484;
    drawRoundedRect(ctx, sx, sy, sw, 124, 22);
    ctx.fillStyle = soc.bg;
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(soc.name, sx + sw / 2, sy + 46);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.font = '500 18px "DM Sans", sans-serif';
    ctx.fillText(soc.handle, sx + sw / 2, sy + 86);
  });

  ctx.restore();
}

// =====================================================================
// VERSI 2: DEWAN GURU (60 DETIK · 7 ADEGAN)
// =====================================================================

// 1. Pembuka Guru (0 - 6 detik)
function renderGuruOpening(
  ctx: CanvasRenderingContext2D,
  localSec: number,
  assets: PromoRenderAssets
): void {
  const scale = 0.78 + 0.22 * easeOutBack(localSec / 1.1);
  const breathe = 1 + 0.025 * Math.sin(localSec * 2.2);
  const cy = 620;

  ctx.save();
  for (let i = 0; i < 3; i++) {
    const p = (localSec * 0.28 + i * 0.33) % 1;
    const ringScale = 1 + p * 0.85;
    const ringAlpha = (1 - p) * 0.28;
    ctx.beginPath();
    ctx.arc(PROMO_WIDTH / 2, cy, 175 * ringScale, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255, 255, 255, ${ringAlpha.toFixed(3)})`;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  ctx.translate(PROMO_WIDTH / 2, cy);
  ctx.scale(scale * breathe, scale * breathe);
  drawLogoBadge(ctx, assets.logoImage, 0, 0, 300, '#5EEAD4');
  ctx.restore();

  const textAlpha = easeOutCubic((localSec - 0.5) / 0.9);
  const slide = (1 - textAlpha) * 44;

  ctx.save();
  ctx.globalAlpha = textAlpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const badgeText = 'DEWAN GURU RA & USTADZ/AH TPA';
  ctx.font = '800 27px "Plus Jakarta Sans", sans-serif';
  const bw = ctx.measureText(badgeText).width + 68;
  drawRoundedRect(ctx, PROMO_WIDTH / 2 - bw / 2, 872 + slide, bw, 62, 31);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#FEF08A';
  ctx.fillText(badgeText, PROMO_WIDTH / 2, 904 + slide);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 68px "Plus Jakarta Sans", sans-serif';
  const nextY = drawWrappedText(
    ctx,
    'PORTAL GURU CENDEKIA NUSANTARA',
    PROMO_WIDTH / 2,
    1034 + slide,
    940,
    84,
    'center'
  );

  ctx.fillStyle = 'rgba(224, 242, 254, 0.96)';
  ctx.font = '600 38px "DM Sans", sans-serif';
  drawWrappedText(
    ctx,
    'Administrasi Kelas Lebih Cepat, Mengajar Lebih Fokus',
    PROMO_WIDTH / 2,
    nextY + 34 + slide,
    880,
    54,
    'center'
  );

  const footAlpha = easeOutCubic((localSec - 1.5) / 0.9);
  ctx.globalAlpha = footAlpha;
  drawRoundedRect(ctx, 196, 1460, PROMO_WIDTH - 392, 80, 24);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('RA Cendekia Nusantara • TPA Cendekia Nusantara', PROMO_WIDTH / 2, 1502);
  ctx.restore();
}

// 2. Adegan 1 Guru - Presensi Harian Sekali Ketuk (6 - 15 detik)
function renderGuruScene1CheckIn(
  ctx: CanvasRenderingContext2D,
  localSec: number
): void {
  drawSectionHeading(
    ctx,
    'PRESENSI GURU GPS',
    'Presensi harian cukup sekali ketuk',
    'Check-in otomatis dengan validasi lokasi area sekolah',
    localSec,
    'rgba(13, 148, 136, 0.55)'
  );

  const phoneSlide = (1 - easeOutQuart(localSec / 1.0)) * 96;
  const phone = drawPhoneFrame(
    ctx,
    120,
    588 + phoneSlide,
    840,
    1168,
    'Presensi Saya',
    'Check-in Harian Dewan Guru',
    '#0F766E'
  );

  // Pulsing GPS Radar
  const radarCx = phone.contentX + phone.contentW / 2;
  const radarCy = phone.contentY + 138;
  ctx.save();
  for (let i = 0; i < 3; i++) {
    const p = (localSec * 0.45 + i * 0.33) % 1;
    ctx.beginPath();
    ctx.arc(radarCx, radarCy, 46 + p * 84, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(16, 185, 129, ${(1 - p) * 0.55})`;
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(radarCx, radarCy, 48, 0, Math.PI * 2);
  ctx.fillStyle = '#10B981';
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('GPS', radarCx, radarCy + 2);
  ctx.restore();

  // Location & Time readout
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#047857';
  ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Lokasi Valid · Area Yayasan Cendekia Nusantara', radarCx, phone.contentY + 266);
  ctx.fillStyle = '#64748B';
  ctx.font = '600 24px "JetBrains Mono", monospace';
  ctx.fillText('07:15 WIB · Status: Tepat Waktu', radarCx, phone.contentY + 308);
  ctx.restore();

  // Large "Absen Masuk Hari Ini" Button -> Smoothly transforms to "Sudah Absen Hari Ini" at localSec >= 3.2
  const checkedIn = localSec >= 3.2;
  const btnScale = checkedIn
    ? 0.96 + 0.04 * easeOutBack((localSec - 3.2) / 0.65)
    : 1 + 0.015 * Math.sin(localSec * 3.5);
  ctx.save();
  ctx.translate(radarCx, phone.contentY + 424);
  ctx.scale(btnScale, btnScale);
  drawRoundedRect(ctx, -320, -64, 640, 128, 30);
  ctx.fillStyle = checkedIn ? '#059669' : '#0284C7';
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    checkedIn ? 'Sudah Absen Hari Ini ✓' : 'Absen Masuk Hari Ini',
    0,
    checkedIn ? -12 : 2
  );
  if (checkedIn) {
    ctx.fillStyle = '#D1FAE5';
    ctx.font = '600 23px "JetBrains Mono", monospace';
    ctx.fillText('Tercatat Tepat Waktu · 07:15 WIB', 0, 28);
  }
  ctx.restore();

  // Monthly Teacher Attendance Recap Card
  const sumAlpha = easeOutCubic((localSec - 3.8) / 0.85);
  ctx.save();
  ctx.globalAlpha = sumAlpha;
  const sy = phone.contentY + 556;
  drawRoundedRect(ctx, phone.contentX, sy, phone.contentW, 274, 28);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F172A';
  ctx.font = '800 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Riwayat Kehadiran Bulan Berjalan', phone.contentX + 32, sy + 52);

  const stats = [
    { label: 'Hadir', val: '21', bg: '#ECFDF5', fg: '#047857' },
    { label: 'Izin', val: '1', bg: '#EFF6FF', fg: '#1D4ED8' },
    { label: 'Sakit', val: '0', bg: '#FFFBEB', fg: '#B45309' },
  ];
  const sw = (phone.contentW - 104) / 3;
  stats.forEach((st, idx) => {
    const sx = phone.contentX + 32 + idx * (sw + 20);
    drawRoundedRect(ctx, sx, sy + 96, sw, 140, 22);
    ctx.fillStyle = st.bg;
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = st.fg;
    ctx.font = '800 48px "JetBrains Mono", monospace';
    ctx.fillText(st.val, sx + sw / 2, sy + 150);
    ctx.font = '700 22px "DM Sans", sans-serif';
    ctx.fillText(st.label, sx + sw / 2, sy + 200);
  });
  ctx.restore();
}

// 3. Adegan 2 Guru - Absensi Kelas Harian Praktis (15 - 24 detik)
function renderGuruScene2ClassAttendance(
  ctx: CanvasRenderingContext2D,
  localSec: number
): void {
  drawSectionHeading(
    ctx,
    'ABSENSI KELAS PRAKTIS',
    'Rekap kehadiran murid & santri lebih cepat',
    'Input Hadir, Sakit, atau Izin langsung dari HP di kelas',
    localSec,
    'rgba(2, 132, 199, 0.55)'
  );

  const phoneSlide = (1 - easeOutQuart(localSec / 1.0)) * 96;
  const phone = drawPhoneFrame(
    ctx,
    120,
    588 + phoneSlide,
    840,
    1168,
    'Absensi Harian Kelas',
    'Unit RA & Unit TPA · Sinkron Otomatis',
    '#0284C7'
  );

  const students = [
    { name: 'Aisyah Putri Rahma', group: 'RA Kelompok A', status: 'Hadir' as const, reveal: 0.7 },
    { name: 'Muhammad Farhan', group: 'TPA Iqro 4', status: 'Hadir' as const, reveal: 1.7 },
    { name: 'Zahra Aliyah', group: 'RA Kelompok B', status: 'Izin' as const, reveal: 2.7 },
    { name: 'Ahmad Raihan', group: 'TPA Al-Qur’an', status: 'Sakit' as const, reveal: 3.7 },
  ];

  students.forEach((stu, idx) => {
    const t = easeOutCubic((localSec - stu.reveal) / 0.75);
    const ry = phone.contentY + idx * 176 + (1 - t) * 30;
    ctx.save();
    ctx.globalAlpha = t;
    drawRoundedRect(ctx, phone.contentX, ry, phone.contentW, 152, 24);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#0F172A';
    ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(stu.name, phone.contentX + 28, ry + 48);

    ctx.fillStyle = '#64748B';
    ctx.font = '600 21px "DM Sans", sans-serif';
    ctx.fillText(stu.group, phone.contentX + 28, ry + 84);

    // Interactive H / S / I status buttons
    const opts: Array<{ key: 'Hadir' | 'Sakit' | 'Izin'; label: string; activeBg: string }> = [
      { key: 'Hadir', label: 'Hadir', activeBg: '#10B981' },
      { key: 'Sakit', label: 'Sakit', activeBg: '#F59E0B' },
      { key: 'Izin', label: 'Izin', activeBg: '#0284C7' },
    ];
    const bw = 114;
    const gap = 12;
    const startX = phone.contentX + phone.contentW - (bw * 3 + gap * 2) - 24;
    opts.forEach((opt, oIdx) => {
      const active = opt.key === stu.status;
      const bx = startX + oIdx * (bw + gap);
      drawRoundedRect(ctx, bx, ry + 48, bw, 56, 14);
      ctx.fillStyle = active ? opt.activeBg : '#F1F5F9';
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.fillStyle = active ? '#FFFFFF' : '#64748B';
      ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(opt.label, bx + bw / 2, ry + 77);
    });
    ctx.restore();
  });

  // Sync Confirmation Footer inside Phone
  const syncAlpha = easeOutCubic((localSec - 4.8) / 0.8);
  ctx.save();
  ctx.globalAlpha = syncAlpha;
  const sy = phone.contentY + 724;
  drawRoundedRect(ctx, phone.contentX, sy, phone.contentW, 130, 24);
  ctx.fillStyle = '#ECFDF5';
  ctx.fill();
  ctx.strokeStyle = '#6EE7B7';
  ctx.lineWidth = 3;
  ctx.stroke();

  drawCheckCircle(ctx, phone.contentX + 56, sy + 65, 28, '#059669');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#065F46';
  ctx.font = '800 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Tersinkron Otomatis ke Laporan & Wali', phone.contentX + 104, sy + 48);
  ctx.fillStyle = '#047857';
  ctx.font = '500 22px "DM Sans", sans-serif';
  ctx.fillText('Rekap bulanan kelas siap unduh Excel kapan saja', phone.contentX + 104, sy + 86);
  ctx.restore();
}

// 4. Adegan 3 Guru - Scan QR Kartu Murid & Santri (24 - 33 detik)
function renderGuruScene3ScanQr(
  ctx: CanvasRenderingContext2D,
  localSec: number
): void {
  drawSectionHeading(
    ctx,
    'SCAN QR INSTAN',
    'Scan QR Kartu Murid & Santri',
    'Pindai kartu dengan kamera HP untuk akses profil & presensi instan',
    localSec,
    'rgba(16, 185, 129, 0.55)'
  );

  const phoneSlide = (1 - easeOutQuart(localSec / 1.0)) * 96;
  const phone = drawPhoneFrame(
    ctx,
    120,
    588 + phoneSlide,
    840,
    1168,
    'Scan QR Kamera HP',
    'Kartu Murid RA & Kartu Santri TPA',
    '#0F766E'
  );

  // Camera Viewfinder
  const boxX = phone.contentX + 36;
  const boxY = phone.contentY + 18;
  const boxW = phone.contentW - 72;
  const boxH = 440;

  ctx.save();
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 32);
  ctx.fillStyle = '#0F172A';
  ctx.fill();

  // QR target switching cleanly between RA (0..4.5s) and TPA (4.5..9s)
  const showTpa = localSec >= 4.6;
  drawQrCodeGraphic(ctx, boxX + boxW / 2 - 118, boxY + boxH / 2 - 118, 236, showTpa ? 9 : 4);

  // Corner brackets
  const cornerLen = 44;
  ctx.strokeStyle = '#34D399';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  const corners = [
    [boxX + 36, boxY + 36, 1, 1],
    [boxX + boxW - 36, boxY + 36, -1, 1],
    [boxX + 36, boxY + boxH - 36, 1, -1],
    [boxX + boxW - 36, boxY + boxH - 36, -1, -1],
  ];
  corners.forEach(([cx, cy, dx, dy]) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * cornerLen);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * cornerLen, cy);
    ctx.stroke();
  });

  // Calm scanning laser sweep
  const scanOsc = 0.5 - 0.5 * Math.cos(localSec * 2.4);
  const laserY = boxY + 56 + scanOsc * (boxH - 112);
  const laserGrad = ctx.createLinearGradient(boxX + 36, laserY, boxX + boxW - 36, laserY);
  laserGrad.addColorStop(0, 'rgba(52, 211, 153, 0)');
  laserGrad.addColorStop(0.5, 'rgba(52, 211, 153, 0.95)');
  laserGrad.addColorStop(1, 'rgba(52, 211, 153, 0)');
  ctx.fillStyle = laserGrad;
  ctx.fillRect(boxX + 36, laserY - 4, boxW - 72, 8);
  ctx.restore();

  // Detected Profile & Instant Attendance Card
  const cardAlpha = easeOutCubic((localSec - 1.4) / 0.8);
  ctx.save();
  ctx.globalAlpha = cardAlpha;
  const cy = boxY + boxH + 40;
  drawRoundedRect(ctx, phone.contentX, cy, phone.contentW, 336, 28);
  ctx.fillStyle = '#ECFDF5';
  ctx.fill();
  ctx.strokeStyle = '#6EE7B7';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  drawCheckCircle(ctx, phone.contentX + 66, cy + 92, 36, '#10B981');
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#047857';
  ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    showTpa ? 'KARTU SANTRI TPA TERDETEKSI' : 'KARTU MURID RA TERDETEKSI',
    phone.contentX + 122,
    cy + 62
  );

  ctx.fillStyle = '#0F172A';
  ctx.font = '800 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    showTpa ? 'Muhammad Farhan · Iqro 4' : 'Aisyah Putri Rahma · RA A',
    phone.contentX + 122,
    cy + 112
  );

  ctx.fillStyle = '#334155';
  ctx.font = '600 23px "DM Sans", sans-serif';
  ctx.fillText(
    showTpa
      ? 'Presensi mengaji TPA langsung tercatat otomatis.'
      : 'Presensi kelas RA & akses cepat tabungan langsung terbuka.',
    phone.contentX + 32,
    cy + 184
  );

  drawRoundedRect(ctx, phone.contentX + 32, cy + 230, phone.contentW - 64, 72, 18);
  ctx.fillStyle = '#059669';
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 25px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Presensi Instan Tercatat ✓', phone.contentX + phone.contentW / 2, cy + 267);
  ctx.restore();
}

// 5. Adegan 4 Guru - Input Tabungan RA & Infaq Rapi (33 - 42 detik)
function renderGuruScene4SavingsInput(
  ctx: CanvasRenderingContext2D,
  localSec: number
): void {
  drawSectionHeading(
    ctx,
    'TABUNGAN RA DIGITAL',
    'Catat tabungan RA tanpa buku manual',
    'Setoran murid RA langsung masuk ke riwayat akun wali murid',
    localSec,
    'rgba(14, 165, 233, 0.55)'
  );

  const phoneSlide = (1 - easeOutQuart(localSec / 1.0)) * 96;
  const phone = drawPhoneFrame(
    ctx,
    120,
    588 + phoneSlide,
    840,
    1168,
    'Input Tabungan RA',
    'Khusus Unit RA · Langsung Terverifikasi',
    '#0284C7'
  );

  // Input Form Card
  ctx.save();
  drawRoundedRect(ctx, phone.contentX, phone.contentY, phone.contentW, 500, 28);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#64748B';
  ctx.font = '700 21px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('NAMA MURID (UNIT RA)', phone.contentX + 32, phone.contentY + 52);

  drawRoundedRect(ctx, phone.contentX + 32, phone.contentY + 80, phone.contentW - 64, 76, 18);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#0F172A';
  ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Aisyah Putri Rahma · RA Kelompok A', phone.contentX + 56, phone.contentY + 119);

  ctx.fillStyle = '#64748B';
  ctx.font = '700 21px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('NOMINAL SETORAN TABUNGAN', phone.contentX + 32, phone.contentY + 200);

  drawRoundedRect(ctx, phone.contentX + 32, phone.contentY + 228, phone.contentW - 64, 88, 18);
  ctx.fillStyle = '#F0F9FF';
  ctx.fill();
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 3;
  ctx.stroke();

  const amountVal = Math.round(25000 * easeOutCubic((localSec - 0.8) / 1.4));
  ctx.fillStyle = '#0369A1';
  ctx.font = '800 40px "JetBrains Mono", monospace';
  ctx.fillText(`+Rp ${amountVal.toLocaleString('id-ID')}`, phone.contentX + 56, phone.contentY + 274);

  // Submit Button transforms into Saved State at localSec >= 3.2
  const saved = localSec >= 3.2;
  drawRoundedRect(ctx, phone.contentX + 32, phone.contentY + 356, phone.contentW - 64, 96, 22);
  ctx.fillStyle = saved ? '#059669' : '#0284C7';
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    saved ? 'Setoran Tersimpan & Terverifikasi ✓' : 'Simpan Setoran Tabungan RA',
    phone.contentX + phone.contentW / 2,
    phone.contentY + 405
  );
  ctx.restore();

  // Live Sync to Parent Portal Card
  const syncAlpha = easeOutCubic((localSec - 3.6) / 0.85);
  ctx.save();
  ctx.globalAlpha = syncAlpha;
  const sy = phone.contentY + 536;
  drawRoundedRect(ctx, phone.contentX, sy, phone.contentW, 300, 28);
  ctx.fillStyle = '#ECFDF5';
  ctx.fill();
  ctx.strokeStyle = '#6EE7B7';
  ctx.lineWidth = 3;
  ctx.stroke();

  drawCheckCircle(ctx, phone.contentX + 64, sy + 88, 34, '#10B981');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#047857';
  ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('OTOMATIS MASUK AKUN WALI MURID', phone.contentX + 118, sy + 64);

  ctx.fillStyle = '#0F172A';
  ctx.font = '800 32px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Saldo Baru: Rp 475.000', phone.contentX + 118, sy + 112);

  ctx.fillStyle = '#334155';
  ctx.font = '500 24px "DM Sans", sans-serif';
  drawWrappedText(
    ctx,
    'Tanpa rekap ulang di buku manual. Orang tua langsung menerima riwayat setoran terbaru dan bendahara menerima laporan rapi.',
    phone.contentX + 32,
    sy + 180,
    phone.contentW - 64,
    36,
    'left'
  );
  ctx.restore();
}

// 6. Adegan 5 Guru - Kalender Akademik & Pengumuman Terpadu (42 - 51 detik)
function renderGuruScene5Calendar(
  ctx: CanvasRenderingContext2D,
  localSec: number
): void {
  drawSectionHeading(
    ctx,
    'AGENDA & INFO YAYASAN',
    'Semua agenda sekolah dalam satu genggaman',
    'Kalender akademik, jadwal kegiatan, dan info resmi yayasan',
    localSec,
    'rgba(13, 148, 136, 0.55)'
  );

  const phoneSlide = (1 - easeOutQuart(localSec / 1.0)) * 96;
  const phone = drawPhoneFrame(
    ctx,
    120,
    588 + phoneSlide,
    840,
    1168,
    'Kalender & Info Guru',
    'Agenda Terpadu RA & TPA',
    '#0D9488'
  );

  // Kalender Akademik Card
  const t1 = easeOutCubic((localSec - 0.5) / 0.8);
  ctx.save();
  ctx.globalAlpha = t1;
  drawRoundedRect(ctx, phone.contentX, phone.contentY, phone.contentW, 380, 28);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#99F6E4';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#0F766E';
  ctx.font = '800 23px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('KALENDER AKADEMIK YAYASAN', phone.contentX + 30, phone.contentY + 48);

  const items = [
    { d: '12', m: 'MEI', title: 'Rapat Koordinasi Dewan Guru RA & TPA', tag: 'Yayasan', col: '#0284C7' },
    { d: '18', m: 'MEI', title: 'Manasik Haji Cilik Unit RA', tag: 'Unit RA', col: '#0EA5E9' },
    { d: '24', m: 'MEI', title: 'Evaluasi Hafalan & Iqro Unit TPA', tag: 'Unit TPA', col: '#059669' },
  ];
  items.forEach((it, idx) => {
    const iy = phone.contentY + 94 + idx * 90;
    const itemAlpha = easeOutCubic((localSec - 0.9 - idx * 0.55) / 0.65);
    ctx.save();
    ctx.globalAlpha = itemAlpha;
    drawRoundedRect(ctx, phone.contentX + 30, iy, 70, 68, 16);
    ctx.fillStyle = it.col;
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 26px "JetBrains Mono", monospace';
    ctx.fillText(it.d, phone.contentX + 65, iy + 26);
    ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(it.m, phone.contentX + 65, iy + 50);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(it.title, phone.contentX + 118, iy + 24);
    ctx.fillStyle = '#64748B';
    ctx.font = '600 20px "DM Sans", sans-serif';
    ctx.fillText(`Agenda Resmi · ${it.tag}`, phone.contentX + 118, iy + 52);
    ctx.restore();
  });
  ctx.restore();

  // Papan Pengumuman Internal Guru
  const t2 = easeOutCubic((localSec - 2.8) / 0.85);
  ctx.save();
  ctx.globalAlpha = t2;
  const y2 = phone.contentY + 414;
  drawRoundedRect(ctx, phone.contentX, y2, phone.contentW, 410, 28);
  ctx.fillStyle = '#F0FDFA';
  ctx.fill();
  ctx.strokeStyle = '#5EEAD4';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F766E';
  ctx.font = '800 23px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('PAPAN PENGUMUMAN INTERNAL GURU', phone.contentX + 32, y2 + 52);

  drawRoundedRect(ctx, phone.contentX + 32, y2 + 92, phone.contentW - 64, 134, 20);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.fillStyle = '#0F172A';
  ctx.font = '800 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Persiapan Penerimaan Siswa Baru (PPDB)', phone.contentX + 56, y2 + 136);
  ctx.fillStyle = '#475569';
  ctx.font = '500 22px "DM Sans", sans-serif';
  ctx.fillText('Jadwal piket & koordinasi panitia RA & TPA tersedia.', phone.contentX + 56, y2 + 178);

  drawRoundedRect(ctx, phone.contentX + 32, y2 + 246, phone.contentW - 64, 134, 20);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.fillStyle = '#0F172A';
  ctx.font = '800 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Batas Input Jurnal & Penilaian Bulanan', phone.contentX + 56, y2 + 290);
  ctx.fillStyle = '#475569';
  ctx.font = '500 22px "DM Sans", sans-serif';
  ctx.fillText('Rekap absensi guru & siswa otomatis tersusun rapi.', phone.contentX + 56, y2 + 332);
  ctx.restore();
}

// 7. Penutup / Call to Action Guru (51 - 60 detik)
function renderGuruClosing(
  ctx: CanvasRenderingContext2D,
  localSec: number,
  assets: PromoRenderAssets
): void {
  const enter = easeOutBack(localSec / 1.0);
  const cy = 510;

  ctx.save();
  ctx.translate(PROMO_WIDTH / 2, cy);
  ctx.scale(enter, enter);
  drawLogoBadge(ctx, assets.logoImage, 0, 0, 280, '#5EEAD4');
  ctx.restore();

  const textAlpha = easeOutCubic((localSec - 0.5) / 0.85);
  ctx.save();
  ctx.globalAlpha = textAlpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Unit Pill Row
  const unitBadges = ['RA Cendekia Nusantara', 'TPA Cendekia Nusantara'];
  const bw = 400;
  const gap = 30;
  const startX = (PROMO_WIDTH - (bw * 2 + gap)) / 2;
  unitBadges.forEach((label, idx) => {
    const bx = startX + idx * (bw + gap);
    drawRoundedRect(ctx, bx, 712, bw, 70, 22);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#FEF08A';
    ctx.font = '800 27px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(label, bx + bw / 2, 748);
  });

  // Main Headline
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 66px "Plus Jakarta Sans", sans-serif';
  const nextY = drawWrappedText(
    ctx,
    'Digitalisasi Pendidikan Cendekia Nusantara',
    PROMO_WIDTH / 2,
    884,
    920,
    84,
    'center'
  );

  // Subheadline CTA
  ctx.fillStyle = 'rgba(224, 242, 254, 0.96)';
  ctx.font = '600 36px "DM Sans", sans-serif';
  drawWrappedText(
    ctx,
    'Masuk Portal Guru Sekarang — Mudah, Rapi, Terintegrasi',
    PROMO_WIDTH / 2,
    nextY + 34,
    880,
    52,
    'center'
  );

  // Pulsing CTA Button
  const ctaPulse = 1 + 0.02 * Math.sin(localSec * 3.4);
  ctx.save();
  ctx.translate(PROMO_WIDTH / 2, 1300);
  ctx.scale(ctaPulse, ctaPulse);
  drawRoundedRect(ctx, -370, -58, 740, 116, 58);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.fillStyle = '#0F766E';
  ctx.font = '800 33px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Login Guru dengan WA & PIN 6 Digit', 0, 2);
  ctx.restore();

  // Official Footer Address
  const footAlpha = easeOutCubic((localSec - 1.5) / 0.85);
  ctx.globalAlpha = footAlpha;
  drawRoundedRect(ctx, 118, 1446, PROMO_WIDTH - 236, 178, 30);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.13)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Yayasan Cendekia Nusantara', PROMO_WIDTH / 2, 1502);
  ctx.fillStyle = 'rgba(224, 242, 254, 0.9)';
  ctx.font = '500 24px "DM Sans", sans-serif';
  ctx.fillText('Jl. Pendidikan Nusantara No. 10, Kel. Cendekia, Kota Harmoni, 12345', PROMO_WIDTH / 2, 1550);
  ctx.fillStyle = '#FEF08A';
  ctx.font = '700 23px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Follow Us On Social Media: @CendekiaNusantara', PROMO_WIDTH / 2, 1592);

  ctx.restore();
}

// =====================================================================
// MASTER FRAME RENDERER (1080x1920 — 9:16 VERTICAL — 60 DETIK PENUH)
// =====================================================================

export function drawPromoFrame(
  ctx: CanvasRenderingContext2D,
  version: PromoVersion,
  rawTimeSec: number,
  assets: PromoRenderAssets
): void {
  const timeSec = Math.max(0, Math.min(PROMO_DURATION_SEC, rawTimeSec));

  ctx.save();
  const scaleX = ctx.canvas.width / PROMO_WIDTH;
  const scaleY = ctx.canvas.height / PROMO_HEIGHT;
  ctx.scale(scaleX, scaleY);

  drawDecorativeBackground(ctx, version, timeSec);

  const scenes = PROMO_SCENES[version];

  // Persistent compact top brand header during feature scenes (between Opening and Closing)
  const closingStartSec = scenes[scenes.length - 1].startSec;
  const headerFadeEnd = closingStartSec + 0.4;
  const headerAlpha =
    timeSec >= 5.6 && timeSec <= headerFadeEnd
      ? Math.min(
          easeInOutSine((timeSec - 5.6) / 0.75),
          easeInOutSine((headerFadeEnd - timeSec) / 0.75)
        )
      : 0;
  drawTopBrandHeader(ctx, version, assets.logoImage, headerAlpha);

  if (version === 'wali') {
    const waliRenderers: Array<(localSec: number) => void> = [
      (localSec) => renderWaliOpening(ctx, localSec, assets),
      (localSec) => renderWaliScene1Connected(ctx, localSec),
      (localSec) => renderWaliScene2Attendance(ctx, localSec),
      (localSec) => renderWaliScene3DigitalCard(ctx, localSec, assets),
      (localSec) => renderWaliScene4Savings(ctx, localSec),
      (localSec) => renderWaliSceneZiswaf(ctx, localSec),
      (localSec) => renderWaliScene5CalendarPpdb(ctx, localSec),
      (localSec) => renderWaliClosing(ctx, localSec, assets),
    ];

    scenes.forEach((scene, idx) => {
      const env = sceneEnvelope(timeSec, scene.startSec, scene.endSec);
      const renderFn = waliRenderers[idx];
      if (env.alpha > 0.01 && renderFn) {
        ctx.save();
        ctx.globalAlpha = env.alpha;
        renderFn(env.localSec);
        ctx.restore();
      }
    });
  } else {
    const guruRenderers: Array<(localSec: number) => void> = [
      (localSec) => renderGuruOpening(ctx, localSec, assets),
      (localSec) => renderGuruScene1CheckIn(ctx, localSec),
      (localSec) => renderGuruScene2ClassAttendance(ctx, localSec),
      (localSec) => renderGuruScene3ScanQr(ctx, localSec),
      (localSec) => renderGuruScene4SavingsInput(ctx, localSec),
      (localSec) => renderGuruScene5Calendar(ctx, localSec),
      (localSec) => renderGuruClosing(ctx, localSec, assets),
    ];

    scenes.forEach((scene, idx) => {
      const env = sceneEnvelope(timeSec, scene.startSec, scene.endSec);
      const renderFn = guruRenderers[idx];
      if (env.alpha > 0.01 && renderFn) {
        ctx.save();
        ctx.globalAlpha = env.alpha;
        renderFn(env.localSec);
        ctx.restore();
      }
    });
  }

  // Subtle bottom hairline progress bar across the full 60 seconds
  const totalProgress = clamp01(timeSec / PROMO_DURATION_SEC);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fillRect(0, PROMO_HEIGHT - 12, PROMO_WIDTH, 12);
  ctx.fillStyle = '#FEF08A';
  ctx.fillRect(0, PROMO_HEIGHT - 12, PROMO_WIDTH * totalProgress, 12);

  ctx.restore();
}
