import QRCode from 'qrcode';
import { SCHOOL_INFO } from '../data/initialData';
import {
  DEFAULT_OFFICIAL_QRIS_IMAGE_PATH,
  type ZiswafSettings,
  type ZiswafTransaction,
} from '../types/ziswaf';
import { formatDateTimeDMY, formatRupiah } from './formatters';

const FOUNDATION_LOGO_PATH = '/logo-cendekia.jpg';

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.length > 0 ? lines : ['-'];
}

function triggerDownloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Generates an official-style Bank Mandiri QRIS poster image for Yayasan Cendekia Nusantara
 * (or downloads the Bendahara-uploaded official QRIS image directly if present).
 */
export async function renderQrisPosterDataUrl(settings: ZiswafSettings): Promise<string> {
  return settings.qrisImageUrl || DEFAULT_OFFICIAL_QRIS_IMAGE_PATH;
}

export async function downloadQrisPosterImage(settings: ZiswafSettings): Promise<void> {
  const dataUrl = await renderQrisPosterDataUrl(settings);
  if (!dataUrl) return;
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  const ext = blob.type.includes('jpeg') ? 'jpg' : 'png';
  triggerDownloadBlob(blob, `QRIS-Yayasan-Cendekia-Nusantara-Mandiri.${ext}`);
}

/**
 * Generates an elegant official "Bukti Setor ZISWAF" certificate PNG for verified ('Lunas') transactions.
 */
export async function renderZiswafReceiptDataUrl(tx: ZiswafTransaction): Promise<string> {
  const width = 1200;
  const height = 1520;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const isZakat = tx.fundBucket === 'Dana Zakat' || tx.category === 'Zakat';

  // Background Warm Cream
  ctx.fillStyle = '#F9F7F2';
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative outer border
  drawRoundedRect(ctx, 36, 36, width - 72, height - 72, 32);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#C59B27';
  ctx.stroke();

  // Inner fine border
  drawRoundedRect(ctx, 50, 50, width - 100, height - 100, 24);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#E6E1D6';
  ctx.stroke();

  // Top Header Banner (Deep Emerald for Zakat / Deep Navy for Infak/Wakaf)
  ctx.save();
  drawRoundedRect(ctx, 52, 52, width - 104, 248, 22);
  ctx.clip();
  const grad = ctx.createLinearGradient(52, 52, width - 52, 300);
  if (isZakat) {
    grad.addColorStop(0, '#084743');
    grad.addColorStop(1, '#0B5E58');
  } else {
    grad.addColorStop(0, '#112D57');
    grad.addColorStop(1, '#1B3B6F');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(52, 52, width - 104, 248);

  // Gold bottom stripe
  ctx.fillStyle = '#C59B27';
  ctx.fillRect(52, 290, width - 104, 10);
  ctx.restore();

  // Foundation logo
  const logoImg = await loadImageSafe(FOUNDATION_LOGO_PATH);
  if (logoImg) {
    drawRoundedRect(ctx, 96, 98, 140, 140, 24);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.save();
    drawRoundedRect(ctx, 104, 106, 124, 124, 18);
    ctx.clip();
    ctx.drawImage(logoImg, 104, 106, 124, 124);
    ctx.restore();
  }

  // Header text
  ctx.textAlign = 'left';
  ctx.fillStyle = '#F5E7B8';
  ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('YAYASAN CENDEKIA NUSANTARA · RA & TPA', 266, 134);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 44px "Playfair Display", Georgia, serif';
  ctx.fillText('BUKTI SETOR ZISWAF RESMI', 266, 192);

  ctx.fillStyle = '#DCE8E0';
  ctx.font = '500 21px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(SCHOOL_INFO.address.slice(0, 76), 266, 236);

  // Receipt Meta Strip
  const metaY = 342;
  ctx.fillStyle = '#5A655E';
  ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Nomor Bukti Setor', 96, metaY);
  ctx.fillText('Tanggal Verifikasi', 640, metaY);

  ctx.fillStyle = '#0B5E58';
  ctx.font = '700 28px "JetBrains Mono", monospace';
  ctx.fillText(tx.receiptNo || tx.id.toUpperCase(), 96, metaY + 38);
  ctx.fillText(formatDateTimeDMY(tx.verifiedAt || tx.createdAt), 640, metaY + 38);

  // Divider
  ctx.strokeStyle = '#E6E1D6';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(96, 412);
  ctx.lineTo(width - 96, 412);
  ctx.stroke();

  // Nominal Highlight Card
  drawRoundedRect(ctx, 96, 444, width - 192, 168, 22);
  ctx.fillStyle = '#F9F7F2';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#DFD2AE';
  ctx.stroke();

  ctx.fillStyle = '#5A655E';
  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('NOMINAL PENYALURAN TERVERIFIKASI', 136, 492);

  ctx.fillStyle = isZakat ? '#0B5E58' : '#112D57';
  ctx.font = '700 58px "JetBrains Mono", monospace';
  ctx.fillText(formatRupiah(tx.amount), 136, 566);

  // Verified Badge Stamp
  drawRoundedRect(ctx, width - 350, 488, 218, 76, 16);
  ctx.fillStyle = '#EAF7F6';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#0F766E';
  ctx.stroke();
  ctx.fillStyle = '#0F766E';
  ctx.textAlign = 'center';
  ctx.font = '800 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('LUNAS · SAH', width - 241, 535);

  // Detail Rows
  ctx.textAlign = 'left';
  const rows: [string, string][] = [
    [
      'Nama Muzakki / Donatur',
      tx.isAnonymous ? 'Hamba Allah (Anonim)' : tx.displayDonorName,
    ],
    ['Wali dari Ananda', tx.studentName || '-'],
    [
      'Program / Kampanye',
      tx.zakatType ? `${tx.programTitle} — Zakat ${tx.zakatType}` : tx.programTitle,
    ],
    ['Kategori & Pos Dana', `${tx.category} (${tx.fundBucket})`],
    ['Metode Pembayaran', `${tx.paymentMethod} → ${tx.ledgerChannel}`],
    ['Catatan / Doa Donatur', tx.notes || 'Semoga menjadi amal jariyah yang penuh keberkahan.'],
  ];

  let curY = 676;
  for (const [label, value] of rows) {
    ctx.fillStyle = '#5A655E';
    ctx.font = '600 21px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(label, 96, curY);

    ctx.fillStyle = '#1A2E23';
    ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
    const wrapped = wrapTextLines(ctx, value, width - 480);
    wrapped.forEach((ln, idx) => {
      ctx.fillText(ln, 420, curY + idx * 32);
    });
    const rowHeight = Math.max(58, wrapped.length * 32 + 28);
    ctx.strokeStyle = '#EFECE3';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(96, curY + rowHeight - 26);
    ctx.lineTo(width - 96, curY + rowHeight - 26);
    ctx.stroke();
    curY += rowHeight;
  }

  // Fund Governance Note
  const noteY = Math.max(curY + 18, 1088);
  drawRoundedRect(ctx, 96, noteY, width - 192, 118, 18);
  ctx.fillStyle = isZakat ? '#EAF7F6' : '#EEF3FA';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = isZakat ? '#B5E0DC' : '#C9D8EE';
  ctx.stroke();

  ctx.fillStyle = isZakat ? '#0B5E58' : '#112D57';
  ctx.font = '700 21px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    isZakat
      ? 'Pembukuan Terpisah — Dana Zakat Khusus 8 Asnaf / Mustahik'
      : 'Pembukuan Terpisah — Dana Infak, Sedekah & Wakaf Yayasan',
    126,
    noteY + 42
  );
  ctx.fillStyle = '#4A554E';
  ctx.font = '500 19px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    'Ajarakallahu fima a’thaita wa baraka laka fima abqaita wa ja’alahu laka thahuran.',
    126,
    noteY + 80
  );

  // Signature Footer
  const sigY = noteY + 178;
  ctx.fillStyle = '#5A655E';
  ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Diverifikasi secara digital oleh:', 96, sigY);

  ctx.fillStyle = '#0B5E58';
  ctx.font = '700 26px "Playfair Display", Georgia, serif';
  ctx.fillText(tx.verifiedBy || SCHOOL_INFO.treasurerName, 96, sigY + 40);

  ctx.fillStyle = '#5A655E';
  ctx.font = '500 19px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Bendahara / Pengelola ZISWAF Yayasan Cendekia Nusantara', 96, sigY + 72);

  // Mini verification QR on bottom right
  const verifyQr = await QRCode.toDataURL(
    `VERIFIED-ZISWAF|${tx.receiptNo || tx.id}|${tx.amount}|${tx.verifiedAt || tx.createdAt}`,
    {
      width: 136,
      margin: 1,
      color: { dark: '#0B5E58', light: '#FFFFFF' },
    }
  );
  const qrImg = await loadImageSafe(verifyQr);
  if (qrImg) {
    ctx.drawImage(qrImg, width - 232, sigY - 34, 136, 136);
  }

  return canvas.toDataURL('image/png');
}

export async function downloadZiswafReceiptImage(tx: ZiswafTransaction): Promise<void> {
  const dataUrl = await renderZiswafReceiptDataUrl(tx);
  if (!dataUrl) return;
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  const safeNo = (tx.receiptNo || tx.id).replace(/[^a-zA-Z0-9_-]/g, '');
  triggerDownloadBlob(blob, `Bukti-Setor-ZISWAF-${safeNo}.png`);
}
