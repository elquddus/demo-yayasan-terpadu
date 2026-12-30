import { SCHOOL_INFO } from '../data/initialData';
import type { NotulenRapatRecord } from '../types/notulen';
import { formatDateID, getWeekdayNameID } from './formatters';

function escapePdfText(input: string): string {
  const ascii = input
    .normalize('NFKD')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[^\x20-\x7E]/g, ' ');
  return ascii
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapText(text: string, maxChars: number): string[] {
  const paragraphs = String(text || '').replace(/\r\n/g, '\n').split('\n');
  const lines: string[] = [];
  for (const para of paragraphs) {
    const trimmed = para.trimEnd();
    if (!trimmed) {
      lines.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = '';
    for (const word of words) {
      if (!current) {
        if (word.length <= maxChars) {
          current = word;
        } else {
          for (let i = 0; i < word.length; i += maxChars) {
            lines.push(word.slice(i, i + maxChars));
          }
        }
      } else if (current.length + 1 + word.length <= maxChars) {
        current = `${current} ${word}`;
      } else {
        lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

export function buildNotulenPdfBlob(notulen: NotulenRapatRecord): Blob {
  const pageWidth = 595;
  const pageHeight = 842;
  const marginX = 46;
  const contentWidth = pageWidth - marginX * 2;
  const pageStreams: string[] = [];
  let cmds: string[] = [];
  let cursorY = pageHeight - 48;
  let pageNum = 1;

  const drawRect = (
    x: number,
    y: number,
    w: number,
    h: number,
    fillRgb?: [number, number, number],
    strokeRgb?: [number, number, number]
  ) => {
    if (fillRgb && strokeRgb) {
      cmds.push(
        `${fillRgb[0]} ${fillRgb[1]} ${fillRgb[2]} rg ${strokeRgb[0]} ${strokeRgb[1]} ${strokeRgb[2]} RG 0.6 w ${x} ${y} ${w} ${h} re B`
      );
    } else if (fillRgb) {
      cmds.push(`${fillRgb[0]} ${fillRgb[1]} ${fillRgb[2]} rg ${x} ${y} ${w} ${h} re f`);
    } else if (strokeRgb) {
      cmds.push(`${strokeRgb[0]} ${strokeRgb[1]} ${strokeRgb[2]} RG 0.6 w ${x} ${y} ${w} ${h} re S`);
    }
  };

  const drawLine = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    width = 0.8,
    rgb: [number, number, number] = [0.1, 0.14, 0.2]
  ) => {
    cmds.push(`${rgb[0]} ${rgb[1]} ${rgb[2]} RG ${width} w ${x1} ${y1} m ${x2} ${y2} l S`);
  };

  const drawText = (
    text: string,
    x: number,
    y: number,
    size: number,
    bold = false,
    rgb: [number, number, number] = [0.06, 0.09, 0.16]
  ) => {
    const font = bold ? '/F2' : '/F1';
    cmds.push(
      `BT ${font} ${size} Tf ${rgb[0]} ${rgb[1]} ${rgb[2]} rg 1 0 0 1 ${x} ${y} Tm (${escapePdfText(
        text
      )}) Tj ET`
    );
  };

  const drawCenteredText = (
    text: string,
    y: number,
    size: number,
    bold = false,
    rgb: [number, number, number] = [0.06, 0.09, 0.16]
  ) => {
    const approxWidth = text.length * size * (bold ? 0.54 : 0.49);
    const x = Math.max(marginX, (pageWidth - approxWidth) / 2);
    drawText(text, x, y, size, bold, rgb);
  };

  const startNewPage = () => {
    pageStreams.push(cmds.join('\n'));
    cmds = [];
    pageNum += 1;
    drawText(
      `NOTULEN RAPAT ${notulen.nomorNotulen} — ${SCHOOL_INFO.name} (Hal. ${pageNum})`,
      marginX,
      pageHeight - 38,
      8.5,
      true,
      [0.35, 0.42, 0.52]
    );
    drawLine(marginX, pageHeight - 44, pageWidth - marginX, pageHeight - 44, 0.5, [0.8, 0.85, 0.9]);
    cursorY = pageHeight - 66;
  };

  const ensureSpace = (neededHeight: number) => {
    if (cursorY - neededHeight < 58) {
      startNewPage();
    }
  };

  // Official Kop Surat Yayasan Cendekia Nusantara
  drawCenteredText(SCHOOL_INFO.name.toUpperCase(), cursorY, 15, true, [0.04, 0.14, 0.24]);
  cursorY -= 15;
  drawCenteredText(
    'UNIT RAUDHATUL ATHFAL (RA) & TAMAN PENDIDIKAN AL-QURAN (TPA)',
    cursorY,
    9,
    true,
    [0.24, 0.31, 0.4]
  );
  cursorY -= 12;
  drawCenteredText(SCHOOL_INFO.address, cursorY, 8, false, [0.35, 0.42, 0.52]);
  cursorY -= 11;
  drawCenteredText(
    `Telp. 0812-3456-7890  |  NSM: ${SCHOOL_INFO.nsm}  |  NPSN: ${SCHOOL_INFO.npsn}`,
    cursorY,
    8,
    false,
    [0.35, 0.42, 0.52]
  );
  cursorY -= 10;
  drawLine(marginX, cursorY, pageWidth - marginX, cursorY, 2.0, [0.06, 0.38, 0.24]);
  drawLine(marginX, cursorY - 3.5, pageWidth - marginX, cursorY - 3.5, 0.7, [0.06, 0.38, 0.24]);
  cursorY -= 24;

  // Document Title
  drawCenteredText('NOTULEN RAPAT RESMI', cursorY, 13, true, [0.06, 0.09, 0.16]);
  cursorY -= 14;
  drawCenteredText(`Nomor: ${notulen.nomorNotulen}`, cursorY, 9.5, true, [0.18, 0.25, 0.35]);
  cursorY -= 22;

  // Meeting Info Table
  const dayLabel = getWeekdayNameID(notulen.tanggalRapat);
  const dateLabel = `${dayLabel}, ${formatDateID(notulen.tanggalRapat)}`;
  const metaRows: Array<[string, string]> = [
    ['Agenda / Judul Rapat', notulen.judulRapat],
    ['Kategori Rapat', notulen.kategoriRapat],
    ['Hari / Tanggal', dateLabel],
    ['Waktu Pelaksanaan', `${notulen.jamMulai} - ${notulen.jamSelesai} WIB`],
    ['Tempat / Lokasi', notulen.tempatRapat],
    ['Pimpinan Rapat', notulen.pimpinanRapat],
    ['Notulis', notulen.namaNotulis],
  ];

  const col1W = 138;
  for (const [label, value] of metaRows) {
    const wrappedVal = wrapText(value, 58);
    const rowH = Math.max(19, wrappedVal.length * 12 + 8);
    ensureSpace(rowH + 4);
    drawRect(marginX, cursorY - rowH + 13, col1W, rowH, [0.96, 0.97, 0.99], [0.82, 0.86, 0.91]);
    drawRect(
      marginX + col1W,
      cursorY - rowH + 13,
      contentWidth - col1W,
      rowH,
      [1, 1, 1],
      [0.82, 0.86, 0.91]
    );
    drawText(label, marginX + 8, cursorY, 8.8, true, [0.22, 0.29, 0.38]);
    wrappedVal.forEach((ln, idx) => {
      drawText(ln, marginX + col1W + 8, cursorY - idx * 12, 8.8, idx === 0 && label === 'Agenda / Judul Rapat');
    });
    cursorY -= rowH;
  }

  cursorY -= 14;

  // Section Helper
  const drawSectionHeading = (title: string) => {
    ensureSpace(26);
    drawRect(marginX, cursorY - 5, contentWidth, 19, [0.93, 0.97, 0.95], [0.76, 0.86, 0.81]);
    drawText(title, marginX + 8, cursorY + 1, 9.5, true, [0.06, 0.35, 0.22]);
    cursorY -= 22;
  };

  // A. Daftar Hadir Peserta
  drawSectionHeading('A. DAFTAR HADIR PESERTA RAPAT');
  const totalAttendees = notulen.pesertaHadir.length;
  if (totalAttendees === 0 && !notulen.pesertaTamu) {
    drawText('Tidak ada daftar peserta yang dicatat.', marginX + 6, cursorY, 9, false, [0.4, 0.45, 0.52]);
    cursorY -= 16;
  } else {
    notulen.pesertaHadir.forEach((att, idx) => {
      ensureSpace(15);
      const unitStr = att.unit === 'Yayasan' ? 'Yayasan' : `Unit ${att.unit}`;
      const line = `${idx + 1}. ${att.name}  (${att.roleLabel} - ${unitStr})`;
      drawText(line.slice(0, 92), marginX + 6, cursorY, 8.8, false);
      cursorY -= 13.5;
    });
    if (notulen.pesertaTamu) {
      ensureSpace(26);
      cursorY -= 3;
      drawText('Peserta Tamu / Tambahan:', marginX + 6, cursorY, 8.8, true, [0.22, 0.29, 0.38]);
      cursorY -= 13;
      for (const ln of wrapText(notulen.pesertaTamu, 86)) {
        ensureSpace(14);
        drawText(ln, marginX + 12, cursorY, 8.8, false);
        cursorY -= 13;
      }
    }
  }
  cursorY -= 8;

  // B. Pembahasan Rapat
  drawSectionHeading('B. RINGKASAN PEMBAHASAN RAPAT');
  const pembahasanLines = wrapText(notulen.pembahasan || '-', 88);
  for (const ln of pembahasanLines) {
    ensureSpace(14);
    if (ln) {
      drawText(ln, marginX + 6, cursorY, 9, false);
    }
    cursorY -= ln ? 13.5 : 8;
  }
  cursorY -= 10;

  // C. Keputusan Final
  drawSectionHeading('C. KEPUTUSAN FINAL RAPAT');
  const keputusanLines = wrapText(notulen.keputusan || '-', 88);
  for (const ln of keputusanLines) {
    ensureSpace(14);
    if (ln) {
      drawText(ln, marginX + 6, cursorY, 9, false);
    }
    cursorY -= ln ? 13.5 : 8;
  }
  cursorY -= 10;

  // D. Tindak Lanjut & PIC
  if (notulen.tindakLanjut.length > 0) {
    drawSectionHeading('D. TINDAK LANJUT & PENANGGUNG JAWAB (PIC)');
    ensureSpace(24);
    const noW = 28;
    const picW = 145;
    const dueW = 86;
    const taskW = contentWidth - noW - picW - dueW;

    drawRect(marginX, cursorY - 6, contentWidth, 19, [0.95, 0.96, 0.98], [0.8, 0.84, 0.9]);
    drawText('No', marginX + 7, cursorY, 8.5, true, [0.22, 0.29, 0.38]);
    drawText('Tugas / Tindak Lanjut', marginX + noW + 6, cursorY, 8.5, true, [0.22, 0.29, 0.38]);
    drawText('PIC / Penanggung Jawab', marginX + noW + taskW + 6, cursorY, 8.5, true, [0.22, 0.29, 0.38]);
    drawText('Target', marginX + noW + taskW + picW + 6, cursorY, 8.5, true, [0.22, 0.29, 0.38]);
    cursorY -= 19;

    notulen.tindakLanjut.forEach((item, idx) => {
      const taskLines = wrapText(item.tugas, 42);
      const picLines = wrapText(item.pic, 22);
      const maxLines = Math.max(taskLines.length, picLines.length, 1);
      const rowH = maxLines * 12 + 8;
      ensureSpace(rowH + 4);

      drawRect(marginX, cursorY - rowH + 13, noW, rowH, [1, 1, 1], [0.84, 0.87, 0.91]);
      drawRect(marginX + noW, cursorY - rowH + 13, taskW, rowH, [1, 1, 1], [0.84, 0.87, 0.91]);
      drawRect(marginX + noW + taskW, cursorY - rowH + 13, picW, rowH, [1, 1, 1], [0.84, 0.87, 0.91]);
      drawRect(marginX + noW + taskW + picW, cursorY - rowH + 13, dueW, rowH, [1, 1, 1], [0.84, 0.87, 0.91]);

      drawText(String(idx + 1), marginX + 8, cursorY, 8.5, false);
      taskLines.forEach((ln, i) => {
        drawText(ln, marginX + noW + 6, cursorY - i * 12, 8.5, false);
      });
      picLines.forEach((ln, i) => {
        drawText(ln, marginX + noW + taskW + 6, cursorY - i * 12, 8.5, false);
      });
      drawText(
        (item.tenggat || '-').slice(0, 14),
        marginX + noW + taskW + picW + 6,
        cursorY,
        8.5,
        false
      );
      cursorY -= rowH;
    });
    cursorY -= 12;
  }

  // Signature Block
  ensureSpace(108);
  cursorY -= 12;
  drawText(`Jakarta, ${formatDateID(notulen.tanggalRapat)}`, pageWidth - marginX - 175, cursorY, 9, false);
  cursorY -= 18;

  const leftSigX = marginX + 24;
  const rightSigX = pageWidth - marginX - 175;
  drawText('Mengetahui,', leftSigX, cursorY, 9, false);
  drawText('Dicatat oleh,', rightSigX, cursorY, 9, false);
  cursorY -= 13;
  drawText('Pimpinan Rapat', leftSigX, cursorY, 9.2, true);
  drawText('Notulis', rightSigX, cursorY, 9.2, true);
  cursorY -= 54;
  drawLine(leftSigX, cursorY + 12, leftSigX + 150, cursorY + 12, 0.6, [0.3, 0.36, 0.44]);
  drawLine(rightSigX, cursorY + 12, rightSigX + 150, cursorY + 12, 0.6, [0.3, 0.36, 0.44]);
  drawText(notulen.pimpinanRapat.slice(0, 32), leftSigX, cursorY, 9.2, true);
  drawText(notulen.namaNotulis.slice(0, 32), rightSigX, cursorY, 9.2, true);

  pageStreams.push(cmds.join('\n'));

  // Build valid PDF 1.4 binary document (zero external dependencies)
  const objects: string[] = [];
  objects.push('1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj');
  const pageObjStart = 5;
  const kidsRefs = pageStreams.map((_, i) => `${pageObjStart + i * 2} 0 R`).join(' ');
  objects.push(`2 0 obj << /Type /Pages /Kids [${kidsRefs}] /Count ${pageStreams.length} >> endobj`);
  objects.push('3 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj');
  objects.push('4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj');

  pageStreams.forEach((stream, i) => {
    const pageObjId = pageObjStart + i * 2;
    const contentObjId = pageObjId + 1;
    const byteLen = new TextEncoder().encode(stream).length;
    objects.push(
      `${pageObjId} 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjId} 0 R >> endobj`
    );
    objects.push(
      `${contentObjId} 0 obj << /Length ${byteLen} >> stream\n${stream}\nendstream endobj`
    );
  });

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(new TextEncoder().encode(pdf).length);
    pdf += `${obj}\n`;
  }
  const xrefOffset = new TextEncoder().encode(pdf).length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return new Blob([pdf], { type: 'application/pdf' });
}

export function downloadNotulenPdf(notulen: NotulenRapatRecord): string {
  const blob = buildNotulenPdfBlob(notulen);
  const safeNo = notulen.nomorNotulen.replace(/[^a-zA-Z0-9_-]+/g, '_');
  const filename = `Notulen_Rapat_${safeNo}.pdf`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  return filename;
}
