import { SCHOOL_INFO } from '../data/initialData';
import { BillItem, Student } from '../types/school';
import { formatClassGroupLabel, formatDateID, formatRupiah, getTodayISO } from './formatters';

function escapePdfText(input: string): string {
  const ascii = input
    .normalize('NFKD')
    .replace(/[^\x20-\x7E]/g, ' ');
  return ascii
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function truncateText(text: string, maxChars: number): string {
  const clean = text.trim();
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, Math.max(0, maxChars - 3))}...`;
}

export function buildUnpaidBillsPdfBlob(
  bills: BillItem[],
  students: Student[],
  categoryLabel: string
): Blob {
  const pageWidth = 595;
  const pageHeight = 842;
  const marginX = 36;
  const contentWidth = pageWidth - marginX * 2;
  const studentMap = new Map(students.map((s) => [s.id, s]));
  const totalAmount = bills.reduce((sum, b) => sum + b.amount, 0);
  const printDate = formatDateID(getTodayISO());

  const pageStreams: string[] = [];
  let cmds: string[] = [];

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
        `${fillRgb[0]} ${fillRgb[1]} ${fillRgb[2]} rg ${strokeRgb[0]} ${strokeRgb[1]} ${strokeRgb[2]} RG ${x} ${y} ${w} ${h} re B`
      );
    } else if (fillRgb) {
      cmds.push(`${fillRgb[0]} ${fillRgb[1]} ${fillRgb[2]} rg ${x} ${y} ${w} ${h} re f`);
    } else if (strokeRgb) {
      cmds.push(`${strokeRgb[0]} ${strokeRgb[1]} ${strokeRgb[2]} RG ${x} ${y} ${w} ${h} re S`);
    }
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

  const drawTableHeader = (y: number) => {
    drawRect(
      marginX,
      y - 7,
      contentWidth,
      22,
      [0.94, 0.97, 1],
      [0.82, 0.88, 0.94]
    );
    drawText('No', marginX + 6, y, 8, true, [0.24, 0.3, 0.39]);
    drawText('Santri & Kelas', marginX + 28, y, 8, true, [0.24, 0.3, 0.39]);
    drawText('Pos & Tagihan', marginX + 165, y, 8, true, [0.24, 0.3, 0.39]);
    drawText('Tempo', marginX + 325, y, 8, true, [0.24, 0.3, 0.39]);
    drawText('Status', marginX + 392, y, 8, true, [0.24, 0.3, 0.39]);
    drawText('Nominal', marginX + 462, y, 8, true, [0.24, 0.3, 0.39]);
    return y - 22;
  };

  const startFirstPage = () => {
    cmds = [];
    // Header Banner
    drawRect(marginX, pageHeight - 110, contentWidth, 74, [0.055, 0.647, 0.914]);
    drawText(SCHOOL_INFO.foundation.toUpperCase(), marginX + 16, pageHeight - 56, 9, true, [
      0.88,
      0.96,
      1,
    ]);
    drawText(SCHOOL_INFO.name.toUpperCase(), marginX + 16, pageHeight - 74, 14, true, [
      1,
      1,
      1,
    ]);
    drawText(
      `LAPORAN TAGIHAN BELUM LUNAS  |  NSM ${SCHOOL_INFO.nsm}  |  NPSN ${SCHOOL_INFO.npsn}`,
      marginX + 16,
      pageHeight - 94,
      8.5,
      false,
      [0.92, 0.97, 1]
    );

    let y = pageHeight - 128;
    drawText(
      `Filter Pos: ${categoryLabel}   |   Tanggal Cetak: ${printDate}   |   Jumlah Item: ${bills.length}`,
      marginX,
      y,
      8.5,
      false,
      [0.35, 0.42, 0.52]
    );

    y -= 20;
    drawRect(
      marginX,
      y - 7,
      contentWidth,
      24,
      [1, 0.97, 0.92],
      [0.96, 0.78, 0.42]
    );
    drawText('TOTAL TAGIHAN BELUM LUNAS:', marginX + 12, y, 9, true, [0.57, 0.32, 0.04]);
    drawText(formatRupiah(totalAmount), marginX + 415, y, 10, true, [0.7, 0.33, 0.03]);

    y -= 28;
    return drawTableHeader(y);
  };

  const startContinuationPage = (pageNum: number) => {
    pageStreams.push(cmds.join('\n'));
    cmds = [];
    drawText(
      `${SCHOOL_INFO.name} - Lanjutan Daftar Tagihan Belum Lunas (Hal. ${pageNum})`,
      marginX,
      pageHeight - 42,
      9,
      true,
      [0.24, 0.3, 0.39]
    );
    return drawTableHeader(pageHeight - 66);
  };

  let cursorY = startFirstPage();
  let pageCount = 1;

  bills.forEach((b, idx) => {
    if (cursorY < 86) {
      pageCount += 1;
      cursorY = startContinuationPage(pageCount);
    }

    const stu = studentMap.get(b.studentId);
    const rowHeight = 26;
    const isAlt = idx % 2 === 1;

    drawRect(
      marginX,
      cursorY - rowHeight + 15,
      contentWidth,
      rowHeight,
      isAlt ? [0.985, 0.99, 0.996] : [1, 1, 1],
      [0.9, 0.92, 0.95]
    );

    const stuLabel = truncateText(
      `${stu?.name ?? 'Santri'} (${formatClassGroupLabel(stu?.classGroup) || '-'})`,
      27
    );
    const billLabel = truncateText(`${b.category}: ${b.title}`, 31);
    const statusLabel =
      b.status === 'Menunggu Verifikasi Bendahara'
        ? 'Verif. Transfer'
        : b.status === 'Bayar Tunai di Kantor (Menunggu Pelunasan)'
        ? 'Tunai Kantor'
        : 'Belum Lunas';
    const statusColor: [number, number, number] =
      b.status === 'Menunggu Verifikasi Bendahara'
        ? [0.68, 0.42, 0.02]
        : b.status === 'Bayar Tunai di Kantor (Menunggu Pelunasan)'
        ? [0.01, 0.45, 0.72]
        : [0.75, 0.38, 0.04];

    drawText(String(idx + 1), marginX + 6, cursorY, 8, false);
    drawText(stuLabel, marginX + 28, cursorY, 8, true);
    drawText(billLabel, marginX + 165, cursorY, 8, false);
    drawText(formatDateID(b.dueDate), marginX + 325, cursorY, 7.5, false, [0.38, 0.44, 0.54]);
    drawText(statusLabel, marginX + 392, cursorY, 7.5, true, statusColor);
    drawText(formatRupiah(b.amount), marginX + 462, cursorY, 8, true);

    cursorY -= rowHeight;
  });

  if (bills.length === 0) {
    const rowHeight = 26;
    drawRect(
      marginX,
      cursorY - rowHeight + 15,
      contentWidth,
      rowHeight,
      [0.97, 0.99, 0.98],
      [0.85, 0.91, 0.88]
    );
    drawText(
      'Seluruh tagihan pada filter ini berstatus Lunas (0 tunggakan).',
      marginX + 12,
      cursorY,
      8.5,
      true,
      [0.11, 0.42, 0.27]
    );
    cursorY -= rowHeight;
  }

  if (cursorY < 70) {
    pageCount += 1;
    cursorY = startContinuationPage(pageCount);
  }

  cursorY -= 8;
  drawRect(
    marginX,
    cursorY - 8,
    contentWidth,
    26,
    [0.94, 0.98, 1],
    [0.6, 0.83, 0.96]
  );
  drawText(
    `TOTAL KESELURUHAN (${bills.length} TAGIHAN)`,
    marginX + 12,
    cursorY,
    9,
    true,
    [0.05, 0.29, 0.44]
  );
  drawText(formatRupiah(totalAmount), marginX + 445, cursorY, 9.5, true, [0.05, 0.29, 0.44]);

  cursorY -= 24;
  drawText(
    `Dicetak dari Sistem Informasi Keuangan ${SCHOOL_INFO.name} (${SCHOOL_INFO.foundation})`,
    marginX,
    cursorY,
    7.5,
    false,
    [0.45, 0.51, 0.6]
  );

  pageStreams.push(cmds.join('\n'));

  const encoder = new TextEncoder();
  const pageCountTotal = pageStreams.length;
  const pageObjectIds: number[] = [];

  for (let p = 0; p < pageCountTotal; p++) {
    pageObjectIds.push(5 + p * 2);
  }

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageCountTotal} >>\nendobj\n`,
    '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
  ];

  pageStreams.forEach((stream, idx) => {
    const pageId = 5 + idx * 2;
    const contentId = pageId + 1;
    const byteLen = encoder.encode(stream).length;
    objects.push(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Contents ${contentId} 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> >>\nendobj\n`
    );
    objects.push(
      `${contentId} 0 obj\n<< /Length ${byteLen} >>\nstream\n${stream}\nendstream\nendobj\n`
    );
  });

  const header = '%PDF-1.4\n';
  let offset = encoder.encode(header).length;
  const offsets: number[] = [0];

  for (const obj of objects) {
    offsets.push(offset);
    offset += encoder.encode(obj).length;
  }

  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }

  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${offset}\n%%EOF`;
  const pdfString = header + objects.join('') + xref + trailer;

  return new Blob([encoder.encode(pdfString)], { type: 'application/pdf' });
}

export function downloadUnpaidBillsPdf(
  bills: BillItem[],
  students: Student[],
  categoryLabel: string
): string {
  const blob = buildUnpaidBillsPdfBlob(bills, students, categoryLabel);
  const url = URL.createObjectURL(blob);
  const safeCat = categoryLabel.replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `Tagihan_Belum_Lunas_RA_Cendekia_Nusantara_${safeCat}.pdf`;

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

export interface TablePdfColumn {
  header: string;
  width: number;
  align?: 'left' | 'center' | 'right';
}

export interface TablePdfOptions {
  title: string;
  subtitle: string;
  columns: TablePdfColumn[];
  rows: (string | number)[][];
  summaryLabel?: string;
  summaryValue?: string;
  filename: string;
}

export function buildTableReportPdfBlob(options: TablePdfOptions): Blob {
  const pageWidth = 595;
  const pageHeight = 842;
  const marginX = 36;
  const contentWidth = pageWidth - marginX * 2;
  const printDate = formatDateID(getTodayISO());

  const pageStreams: string[] = [];
  let cmds: string[] = [];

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
        `${fillRgb[0]} ${fillRgb[1]} ${fillRgb[2]} rg ${strokeRgb[0]} ${strokeRgb[1]} ${strokeRgb[2]} RG ${x} ${y} ${w} ${h} re B`
      );
    } else if (fillRgb) {
      cmds.push(`${fillRgb[0]} ${fillRgb[1]} ${fillRgb[2]} rg ${x} ${y} ${w} ${h} re f`);
    } else if (strokeRgb) {
      cmds.push(`${strokeRgb[0]} ${strokeRgb[1]} ${strokeRgb[2]} RG ${x} ${y} ${w} ${h} re S`);
    }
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

  const drawAlignedText = (
    text: string,
    colX: number,
    colWidth: number,
    y: number,
    size: number,
    bold: boolean,
    align: 'left' | 'center' | 'right' = 'left',
    rgb: [number, number, number] = [0.06, 0.09, 0.16]
  ) => {
    const maxChars = Math.max(4, Math.floor((colWidth - 8) / (size * 0.52)));
    const clipped = truncateText(text, maxChars);
    const approxWidth = clipped.length * size * 0.52;
    if (align === 'right') {
      const x = Math.max(colX + 4, colX + colWidth - 6 - approxWidth);
      drawText(clipped, x, y, size, bold, rgb);
    } else if (align === 'center') {
      const x = Math.max(colX + 2, colX + (colWidth - approxWidth) / 2);
      drawText(clipped, x, y, size, bold, rgb);
    } else {
      drawText(clipped, colX + 5, y, size, bold, rgb);
    }
  };

  const drawTableHeader = (y: number) => {
    drawRect(marginX, y - 7, contentWidth, 22, [0.94, 0.97, 1], [0.82, 0.88, 0.94]);
    let x = marginX;
    options.columns.forEach((col) => {
      drawAlignedText(
        col.header,
        x,
        col.width,
        y,
        7.8,
        true,
        col.align ?? 'left',
        [0.24, 0.3, 0.39]
      );
      x += col.width;
    });
    return y - 22;
  };

  const startFirstPage = () => {
    cmds = [];
    drawRect(marginX, pageHeight - 110, contentWidth, 74, [0.055, 0.647, 0.914]);
    drawText(SCHOOL_INFO.foundation.toUpperCase(), marginX + 16, pageHeight - 56, 9, true, [
      0.88,
      0.96,
      1,
    ]);
    drawText(SCHOOL_INFO.name.toUpperCase(), marginX + 16, pageHeight - 74, 14, true, [
      1,
      1,
      1,
    ]);
    drawText(
      `${options.title.toUpperCase()}  |  NSM ${SCHOOL_INFO.nsm}  |  NPSN ${SCHOOL_INFO.npsn}`,
      marginX + 16,
      pageHeight - 94,
      8.5,
      false,
      [0.92, 0.97, 1]
    );

    let y = pageHeight - 128;
    drawText(
      `${options.subtitle}   |   Dicetak: ${printDate}   |   Jumlah Baris: ${options.rows.length}`,
      marginX,
      y,
      8.2,
      false,
      [0.35, 0.42, 0.52]
    );

    if (options.summaryLabel && options.summaryValue) {
      y -= 20;
      drawRect(marginX, y - 7, contentWidth, 24, [0.94, 0.99, 0.98], [0.55, 0.85, 0.8]);
      drawText(options.summaryLabel, marginX + 12, y, 8.8, true, [0.05, 0.38, 0.34]);
      drawAlignedText(
        options.summaryValue,
        marginX + contentWidth - 180,
        172,
        y,
        9.5,
        true,
        'right',
        [0.05, 0.38, 0.34]
      );
      y -= 26;
    } else {
      y -= 18;
    }

    return drawTableHeader(y);
  };

  const startContinuationPage = (pageNum: number) => {
    pageStreams.push(cmds.join('\n'));
    cmds = [];
    drawText(
      `${SCHOOL_INFO.name} - ${options.title} (Hal. ${pageNum})`,
      marginX,
      pageHeight - 42,
      9,
      true,
      [0.24, 0.3, 0.39]
    );
    return drawTableHeader(pageHeight - 66);
  };

  let cursorY = startFirstPage();
  let pageCount = 1;

  options.rows.forEach((row, idx) => {
    if (cursorY < 80) {
      pageCount += 1;
      cursorY = startContinuationPage(pageCount);
    }

    const rowHeight = 24;
    const isAlt = idx % 2 === 1;
    drawRect(
      marginX,
      cursorY - rowHeight + 14,
      contentWidth,
      rowHeight,
      isAlt ? [0.985, 0.99, 0.996] : [1, 1, 1],
      [0.9, 0.92, 0.95]
    );

    let x = marginX;
    options.columns.forEach((col, cIdx) => {
      const val = row[cIdx] !== undefined && row[cIdx] !== null ? String(row[cIdx]) : '-';
      drawAlignedText(
        val,
        x,
        col.width,
        cursorY,
        7.8,
        cIdx === 1 || cIdx === options.columns.length - 1,
        col.align ?? 'left'
      );
      x += col.width;
    });

    cursorY -= rowHeight;
  });

  if (cursorY < 64) {
    pageCount += 1;
    cursorY = startContinuationPage(pageCount);
  }

  cursorY -= 10;
  drawText(
    `Dokumen laporan resmi ${SCHOOL_INFO.name} (${SCHOOL_INFO.foundation}) - ${SCHOOL_INFO.address}`,
    marginX,
    cursorY,
    7.3,
    false,
    [0.45, 0.51, 0.6]
  );

  pageStreams.push(cmds.join('\n'));

  const encoder = new TextEncoder();
  const pageCountTotal = pageStreams.length;
  const pageObjectIds: number[] = [];
  for (let p = 0; p < pageCountTotal; p++) {
    pageObjectIds.push(5 + p * 2);
  }

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageCountTotal} >>\nendobj\n`,
    '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
  ];

  pageStreams.forEach((stream, idx) => {
    const pageId = 5 + idx * 2;
    const contentId = pageId + 1;
    const byteLen = encoder.encode(stream).length;
    objects.push(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Contents ${contentId} 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> >>\nendobj\n`
    );
    objects.push(
      `${contentId} 0 obj\n<< /Length ${byteLen} >>\nstream\n${stream}\nendstream\nendobj\n`
    );
  });

  const header = '%PDF-1.4\n';
  let offset = encoder.encode(header).length;
  const offsets: number[] = [0];

  for (const obj of objects) {
    offsets.push(offset);
    offset += encoder.encode(obj).length;
  }

  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }

  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${offset}\n%%EOF`;
  const pdfString = header + objects.join('') + xref + trailer;

  return new Blob([encoder.encode(pdfString)], { type: 'application/pdf' });
}

export function downloadTableReportPdf(options: TablePdfOptions): string {
  const blob = buildTableReportPdfBlob(options);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = options.filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return options.filename;
}
