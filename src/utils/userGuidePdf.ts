import { SCHOOL_INFO } from '../data/initialData';
import {
  RoleUserGuide,
  USER_GUIDE_GURU,
  USER_GUIDE_WALI,
  UserGuideRoleKey,
} from '../data/userGuideData';
import { formatDateID, getTodayISO } from './formatters';

export type UserGuidePdfScope = 'all' | UserGuideRoleKey;

type RgbColor = [number, number, number];

function toPdfAscii(input: string): string {
  return input
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2022/g, '-')
    .replace(/\u00B7/g, '|')
    .replace(/\u2192/g, '->')
    .normalize('NFKD')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapePdfText(input: string): string {
  return toPdfAscii(input)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapText(text: string, maxChars: number): string[] {
  const clean = toPdfAscii(text);
  if (!clean) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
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
      continue;
    }
    if (current.length + 1 + word.length <= maxChars) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      if (word.length <= maxChars) {
        current = word;
      } else {
        let rest = word;
        while (rest.length > maxChars) {
          lines.push(rest.slice(0, maxChars));
          rest = rest.slice(maxChars);
        }
        current = rest;
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

function estimateMaxChars(widthPt: number, fontSize: number, bold = false): number {
  const avgFactor = bold ? 0.56 : 0.51;
  return Math.max(16, Math.floor(widthPt / (fontSize * avgFactor)));
}

export function buildUserGuidePdfBlob(scope: UserGuidePdfScope = 'all'): Blob {
  const pageWidth = 595; // A4 portrait
  const pageHeight = 842;
  const marginX = 40;
  const contentWidth = pageWidth - marginX * 2;
  const bottomLimit = 58;
  const printDate = formatDateID(getTodayISO());

  const guides: RoleUserGuide[] =
    scope === 'guru'
      ? [USER_GUIDE_GURU]
      : scope === 'wali'
        ? [USER_GUIDE_WALI]
        : [USER_GUIDE_GURU, USER_GUIDE_WALI];

  const docTitle =
    scope === 'guru'
      ? 'PANDUAN PENGGUNA APLIKASI - PORTAL GURU, USTADZ & STAF'
      : scope === 'wali'
        ? 'PANDUAN PENGGUNA APLIKASI - PORTAL WALI MURID'
        : 'BUKU PANDUAN PENGGUNA APLIKASI - GURU, STAF & WALI MURID';

  const docSubtitle =
    scope === 'guru'
      ? 'Petunjuk Operasional Harian Guru RA, Pengajar TPA & Staf/Karyawan (Termasuk Presensi GPS)'
      : scope === 'wali'
        ? 'Petunjuk Orang Tua / Wali Siswa RA & Santri TPA (Termasuk ZISWAF & Kalkulator Zakat)'
        : 'Panduan Lengkap Guru RA, Ustadz/Ustadzah TPA, Staf & Wali Murid (Termasuk ZISWAF)';

  const pageStreams: string[] = [];
  let cmds: string[] = [];
  let cursorY = pageHeight - 40;

  const drawRect = (
    x: number,
    y: number,
    w: number,
    h: number,
    fillRgb?: RgbColor,
    strokeRgb?: RgbColor,
    lineWidth = 0.75
  ) => {
    const lw = `${lineWidth} w `;
    if (fillRgb && strokeRgb) {
      cmds.push(
        `${lw}${fillRgb[0]} ${fillRgb[1]} ${fillRgb[2]} rg ${strokeRgb[0]} ${strokeRgb[1]} ${strokeRgb[2]} RG ${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re B`
      );
    } else if (fillRgb) {
      cmds.push(
        `${fillRgb[0]} ${fillRgb[1]} ${fillRgb[2]} rg ${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re f`
      );
    } else if (strokeRgb) {
      cmds.push(
        `${lw}${strokeRgb[0]} ${strokeRgb[1]} ${strokeRgb[2]} RG ${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re S`
      );
    }
  };

  const drawLine = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    strokeRgb: RgbColor = [0.85, 0.89, 0.93],
    lineWidth = 0.75
  ) => {
    cmds.push(
      `${lineWidth} w ${strokeRgb[0]} ${strokeRgb[1]} ${strokeRgb[2]} RG ${x1.toFixed(1)} ${y1.toFixed(1)} m ${x2.toFixed(1)} ${y2.toFixed(1)} l S`
    );
  };

  const drawText = (
    text: string,
    x: number,
    y: number,
    size: number,
    bold = false,
    rgb: RgbColor = [0.09, 0.13, 0.2]
  ) => {
    const font = bold ? '/F2' : '/F1';
    cmds.push(
      `BT ${font} ${size} Tf ${rgb[0]} ${rgb[1]} ${rgb[2]} rg 1 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)} Tm (${escapePdfText(
        text
      )}) Tj ET`
    );
  };

  const startNewPage = (runningLabel: string) => {
    if (cmds.length > 0) {
      pageStreams.push(cmds.join('\n'));
    }
    cmds = [];
    // Subtle top running header
    drawText(
      `Portal Pendidikan Cendekia Nusantara  |  ${runningLabel}`,
      marginX,
      pageHeight - 34,
      8,
      true,
      [0.36, 0.44, 0.54]
    );
    drawLine(marginX, pageHeight - 42, pageWidth - marginX, pageHeight - 42, [0.86, 0.9, 0.94], 0.6);
    cursorY = pageHeight - 62;
  };

  const ensureSpace = (neededHeight: number, runningLabel: string) => {
    if (cursorY - neededHeight < bottomLimit) {
      startNewPage(runningLabel);
    }
  };

  // --- PAGE 1 COVER HEADER ---
  cmds = [];
  // Institutional Banner (Emerald #0B5E58 for Wali Murid ZISWAF theme, Teal for Guru/Combined)
  const coverBannerRgb: RgbColor =
    scope === 'wali' ? [0.094, 0.239, 0.169] : [0.05, 0.48, 0.46];
  drawRect(marginX, pageHeight - 132, contentWidth, 92, coverBannerRgb);
  drawRect(marginX, pageHeight - 135, contentWidth, 3, [0.773, 0.608, 0.153]);
  drawText(
    `${SCHOOL_INFO.foundation.toUpperCase()}  |  UNIT RA & UNIT TPA`,
    marginX + 18,
    pageHeight - 62,
    8.5,
    true,
    [0.86, 0.96, 0.92]
  );
  drawText(docTitle, marginX + 18, pageHeight - 84, 13.5, true, [1, 1, 1]);
  drawText(docSubtitle, marginX + 18, pageHeight - 103, 9.2, false, [0.92, 0.98, 0.95]);
  drawText(
    `Dicetak: ${printDate}  |  NSM ${SCHOOL_INFO.nsm}  |  NPSN ${SCHOOL_INFO.npsn}`,
    marginX + 18,
    pageHeight - 120,
    8,
    false,
    [0.82, 0.93, 0.89]
  );

  cursorY = pageHeight - 152;

  // Quick Overview & Table of Contents box
  const tocLines: string[] = [];
  guides.forEach((guide, gIdx) => {
    const partLabel = guides.length > 1 ? `BAGIAN ${gIdx === 0 ? 'A' : 'B'}: ` : '';
    tocLines.push(`${partLabel}${guide.title} (${guide.audience})`);
    guide.chapters.forEach((ch) => {
      tocLines.push(`   ${ch.number}. ${ch.title}`);
    });
  });

  const tocBoxHeight = 32 + tocLines.length * 13.5 + 10;
  drawRect(
    marginX,
    cursorY - tocBoxHeight,
    contentWidth,
    tocBoxHeight,
    [0.97, 0.985, 0.99],
    [0.84, 0.89, 0.93],
    0.75
  );
  drawText('DAFTAR ISI PANDUAN', marginX + 14, cursorY - 18, 9.5, true, [0.05, 0.42, 0.4]);
  let tocY = cursorY - 35;
  for (const line of tocLines) {
    const isPart = !line.startsWith('   ');
    drawText(
      line,
      marginX + (isPart ? 14 : 22),
      tocY,
      isPart ? 8.5 : 8,
      isPart,
      isPart ? [0.1, 0.16, 0.24] : [0.28, 0.35, 0.44]
    );
    tocY -= 13.5;
  }

  cursorY = cursorY - tocBoxHeight - 18;

  // Render each guide section
  guides.forEach((guide, guideIdx) => {
    const runningLabel = guide.title;
    if (guideIdx > 0) {
      startNewPage(runningLabel);
    } else {
      ensureSpace(95, runningLabel);
    }

    // Section Banner
    const sectionHeaderLines = wrapText(
      guide.subtitle,
      estimateMaxChars(contentWidth - 28, 8.5, false)
    );
    const bannerH = 44 + sectionHeaderLines.length * 12;
    ensureSpace(bannerH + 20, runningLabel);

    const isGuru = guide.key === 'guru';
    const bannerFill: RgbColor = isGuru ? [0.93, 0.98, 0.97] : [0.93, 0.965, 0.995];
    const bannerBorder: RgbColor = isGuru ? [0.64, 0.86, 0.83] : [0.68, 0.83, 0.95];
    const bannerAccent: RgbColor = isGuru ? [0.05, 0.46, 0.43] : [0.02, 0.38, 0.62];

    drawRect(marginX, cursorY - bannerH, contentWidth, bannerH, bannerFill, bannerBorder, 0.8);
    drawText(
      guides.length > 1
        ? `BAGIAN ${guideIdx === 0 ? 'A' : 'B'}  |  ${guide.audience.toUpperCase()}`
        : guide.audience.toUpperCase(),
      marginX + 14,
      cursorY - 16,
      8,
      true,
      bannerAccent
    );
    drawText(guide.title, marginX + 14, cursorY - 32, 11.5, true, [0.08, 0.12, 0.19]);
    let subY = cursorY - 46;
    for (const sl of sectionHeaderLines) {
      drawText(sl, marginX + 14, subY, 8.5, false, [0.26, 0.33, 0.42]);
      subY -= 12;
    }
    cursorY -= bannerH + 14;

    // Quick Highlights
    const hlLines: string[] = [];
    for (const h of guide.quickHighlights) {
      const wrapped = wrapText(`- ${h}`, estimateMaxChars(contentWidth - 24, 8.5, false));
      hlLines.push(...wrapped);
    }
    const hlBoxH = 26 + hlLines.length * 12 + 6;
    ensureSpace(hlBoxH + 12, runningLabel);
    drawRect(marginX, cursorY - hlBoxH, contentWidth, hlBoxH, [1, 1, 1], [0.87, 0.9, 0.94], 0.6);
    drawText('RINGKASAN FITUR UTAMA', marginX + 12, cursorY - 16, 8, true, [0.3, 0.37, 0.46]);
    let hlY = cursorY - 30;
    for (const line of hlLines) {
      drawText(line, marginX + 12, hlY, 8.5, false, [0.16, 0.22, 0.3]);
      hlY -= 12;
    }
    cursorY -= hlBoxH + 14;

    // Chapters
    for (const ch of guide.chapters) {
      const summaryLines = wrapText(ch.summary, estimateMaxChars(contentWidth - 8, 8.5, false));
      // Keep chapter heading + summary + at least first step together
      const firstStep = ch.steps[0];
      const firstStepLines = firstStep
        ? wrapText(firstStep.detail, estimateMaxChars(contentWidth - 24, 8.5, false))
        : [];
      const minChapterStartHeight = 32 + summaryLines.length * 12 + 18 + firstStepLines.length * 12 + 16;
      ensureSpace(minChapterStartHeight, runningLabel);

      // Chapter Heading Bar
      drawRect(marginX, cursorY - 22, contentWidth, 22, [0.95, 0.97, 0.99], [0.84, 0.89, 0.94], 0.6);
      const scopeSuffix = ch.unitScope ? `  [${ch.unitScope}]` : '';
      drawText(
        `BAB ${ch.number}. ${ch.title}${scopeSuffix}`,
        marginX + 10,
        cursorY - 14.5,
        9.5,
        true,
        [0.08, 0.14, 0.23]
      );
      cursorY -= 32;

      // Chapter Summary
      for (const line of summaryLines) {
        drawText(line, marginX + 4, cursorY, 8.5, false, [0.34, 0.41, 0.5]);
        cursorY -= 12;
      }
      cursorY -= 6;

      // Steps
      ch.steps.forEach((step, sIdx) => {
        const titleLines = wrapText(
          `${sIdx + 1}. ${step.title}`,
          estimateMaxChars(contentWidth - 18, 9, true)
        );
        const detailLines = wrapText(step.detail, estimateMaxChars(contentWidth - 24, 8.5, false));
        const stepH = titleLines.length * 12.5 + detailLines.length * 12 + 8;
        ensureSpace(stepH, runningLabel);

        for (const tl of titleLines) {
          drawText(tl, marginX + 8, cursorY, 9, true, [0.1, 0.15, 0.24]);
          cursorY -= 12.5;
        }
        for (const dl of detailLines) {
          drawText(dl, marginX + 18, cursorY, 8.5, false, [0.22, 0.28, 0.37]);
          cursorY -= 12;
        }
        cursorY -= 5;
      });

      // Chapter Tips (if any)
      if (ch.tips && ch.tips.length > 0) {
        const tipWrapped: string[] = [];
        for (const tip of ch.tips) {
          const lines = wrapText(`- ${tip}`, estimateMaxChars(contentWidth - 26, 8, false));
          tipWrapped.push(...lines);
        }
        const tipBoxH = 22 + tipWrapped.length * 11.5 + 6;
        ensureSpace(tipBoxH + 8, runningLabel);
        drawRect(
          marginX + 6,
          cursorY - tipBoxH + 6,
          contentWidth - 12,
          tipBoxH,
          [0.995, 0.98, 0.93],
          [0.94, 0.83, 0.56],
          0.6
        );
        drawText('CATATAN PENTING:', marginX + 16, cursorY - 9, 7.8, true, [0.58, 0.36, 0.04]);
        let ty = cursorY - 21;
        for (const tl of tipWrapped) {
          drawText(tl, marginX + 16, ty, 8, false, [0.42, 0.28, 0.06]);
          ty -= 11.5;
        }
        cursorY -= tipBoxH + 6;
      }

      cursorY -= 6;
    }

    // FAQ Section
    ensureSpace(80, runningLabel);
    drawRect(marginX, cursorY - 22, contentWidth, 22, [0.94, 0.96, 0.98], [0.82, 0.87, 0.92], 0.6);
    drawText(
      `TANYA JAWAB & SOLUSI CEPAT (${guide.shortLabel.toUpperCase()})`,
      marginX + 10,
      cursorY - 14.5,
      9,
      true,
      [0.09, 0.15, 0.24]
    );
    cursorY -= 34;

    guide.faqs.forEach((faq, fIdx) => {
      const qLines = wrapText(
        `T${fIdx + 1}: ${faq.question}`,
        estimateMaxChars(contentWidth - 12, 8.8, true)
      );
      const aLines = wrapText(`J: ${faq.answer}`, estimateMaxChars(contentWidth - 18, 8.4, false));
      const faqH = qLines.length * 12.5 + aLines.length * 12 + 10;
      ensureSpace(faqH, runningLabel);

      for (const ql of qLines) {
        drawText(ql, marginX + 6, cursorY, 8.8, true, [0.09, 0.14, 0.23]);
        cursorY -= 12.5;
      }
      for (const al of aLines) {
        drawText(al, marginX + 12, cursorY, 8.4, false, [0.25, 0.31, 0.4]);
        cursorY -= 12;
      }
      cursorY -= 6;
    });
  });

  // Finalize last page
  if (cmds.length > 0) {
    pageStreams.push(cmds.join('\n'));
  }

  // Stamp page numbers on every page footer
  const totalPages = pageStreams.length;
  const finalizedStreams = pageStreams.map((stream, idx) => {
    const pageNum = idx + 1;
    const footerCmds = [
      `0.6 w 0.86 0.9 0.94 RG ${marginX} 44 m ${pageWidth - marginX} 44 l S`,
      `BT /F1 7.5 Tf 0.45 0.51 0.6 rg 1 0 0 1 ${marginX} 30 Tm (${escapePdfText(
        `${SCHOOL_INFO.foundation} - Portal Pendidikan Cendekia Nusantara (Unit RA & TPA)`
      )}) Tj ET`,
      `BT /F2 7.5 Tf 0.35 0.42 0.52 rg 1 0 0 1 ${pageWidth - marginX - 72} 30 Tm (${escapePdfText(
        `Halaman ${pageNum} dari ${totalPages}`
      )}) Tj ET`,
    ];
    return `${stream}\n${footerCmds.join('\n')}`;
  });

  // Assemble valid PDF 1.4 document
  const encoder = new TextEncoder();
  const pageObjectIds: number[] = [];
  for (let p = 0; p < totalPages; p++) {
    pageObjectIds.push(5 + p * 2);
  }

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${totalPages} >>\nendobj\n`,
    '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
  ];

  finalizedStreams.forEach((stream, idx) => {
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

export function downloadUserGuidePdf(scope: UserGuidePdfScope = 'all'): string {
  const blob = buildUserGuidePdfBlob(scope);
  const url = URL.createObjectURL(blob);
  const filename =
    scope === 'guru'
      ? 'Panduan_Pengguna_Guru_Cendekia_Nusantara.pdf'
      : scope === 'wali'
        ? 'Panduan_Pengguna_Wali_Murid_Cendekia_Nusantara.pdf'
        : 'Panduan_Lengkap_Aplikasi_Guru_dan_Wali_Cendekia_Nusantara.pdf';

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
