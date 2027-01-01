import { jsPDF } from 'jspdf';
import {
  LOG_RATING_LABELS,
  formatShortDate,
  type FilmLog,
  type KlippioProject,
  type PdfExportConfig,
} from '../types/klippio';
import { getEffectiveClipDate } from './logFilterSort';

interface SpecRow {
  label: string;
  value: string;
}

interface FontAssets {
  comfortaaLight: string;
  plexSansBold: string;
  plexMonoRegular: string;
  plexMonoBold: string;
}

let cachedFontsPromise: Promise<FontAssets> | null = null;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

async function fetchFontBase64(path: string): Promise<string> {
  const res = await fetch(path);
  if (!res.ok) {
    throw new Error(`Could not load font ${path} (${res.status})`);
  }
  const buf = await res.arrayBuffer();
  return arrayBufferToBase64(buf);
}

function loadKlippioPdfFonts(): Promise<FontAssets> {
  if (!cachedFontsPromise) {
    cachedFontsPromise = Promise.all([
      fetchFontBase64('/fonts/Comfortaa-Light.ttf'),
      fetchFontBase64('/fonts/IBMPlexSans-Bold.ttf'),
      fetchFontBase64('/fonts/IBMPlexMono-Regular.ttf'),
      fetchFontBase64('/fonts/IBMPlexMono-Bold.ttf'),
    ])
      .then(([comfortaaLight, plexSansBold, plexMonoRegular, plexMonoBold]) => ({
        comfortaaLight,
        plexSansBold,
        plexMonoRegular,
        plexMonoBold,
      }))
      .catch((err) => {
        cachedFontsPromise = null;
        throw err;
      });
  }
  return cachedFontsPromise;
}

function sanitizeFilenameSegment(raw: string): string {
  return raw
    .trim()
    .replace(/[/\\:*?"<>|]/g, '')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export function buildPdfFilename(project: KlippioProject): string {
  const safeName = sanitizeFilenameSegment(project.name) || 'Klippio';
  const cleanYear = /^\d{4}$/.test(project.year.trim()) ? project.year.trim() : '';
  return cleanYear ? `${safeName}_${cleanYear}_Film-Log.pdf` : `${safeName}_Film-Log.pdf`;
}

function nonEmptySpecs(rows: SpecRow[]): SpecRow[] {
  return rows.filter((row) => row.value.trim().length > 0);
}

function fitSingleLine(doc: jsPDF, text: string, maxWidth: number): string {
  if (doc.getTextWidth(text) <= maxWidth) return text;
  const ellipsis = '…';
  let trimmed = text;
  while (trimmed.length > 1 && doc.getTextWidth(trimmed + ellipsis) > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return trimmed + ellipsis;
}

export async function downloadFilmLogPdf(
  project: KlippioProject,
  logs: FilmLog[],
  config: PdfExportConfig,
): Promise<string> {
  const fonts = await loadKlippioPdfFonts();

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  // Embed Klippio's exact fonts (full Unicode / Swedish å, ä, ö support)
  doc.addFileToVFS('Comfortaa-Light.ttf', fonts.comfortaaLight);
  doc.addFont('Comfortaa-Light.ttf', 'Comfortaa', 'normal');
  doc.addFileToVFS('IBMPlexSans-Bold.ttf', fonts.plexSansBold);
  doc.addFont('IBMPlexSans-Bold.ttf', 'IBMPlexSans', 'bold');
  doc.addFileToVFS('IBMPlexMono-Regular.ttf', fonts.plexMonoRegular);
  doc.addFont('IBMPlexMono-Regular.ttf', 'IBMPlexMono', 'normal');
  doc.addFileToVFS('IBMPlexMono-Bold.ttf', fonts.plexMonoBold);
  doc.addFont('IBMPlexMono-Bold.ttf', 'IBMPlexMono', 'bold');

  const pageW = 297;
  const pageH = 210;
  const marginX = 14;
  const marginTop = 13;
  const bottomLimit = pageH - 14;
  const contentW = pageW - marginX * 2;

  const INK_PRIMARY = '#141222';
  const INK_SECONDARY = '#302C44';
  const INK_MUTED = '#5B5675';
  const ACCENT_BRAND = '#5B4CE0';
  const ACCENT_FAV = '#9A402A';
  const RULE_STRONG = '#D4D0E2';
  const RULE_LIGHT = '#E3E0EC';
  const PILL_BORDER = '#B9B4CC';

  const logsById = new Map(logs.map((log) => [log.id, log]));
  const exportLogs = config.selectedLogIds
    .map((id) => logsById.get(id))
    .filter((log): log is FilmLog => log !== undefined);
  const { sections } = config;

  let cursorY = marginTop;

  const ensureSpace = (neededMm: number) => {
    if (cursorY + neededMm > bottomLimit && cursorY > marginTop + 2) {
      doc.addPage('a4', 'landscape');
      cursorY = marginTop;
    }
  };

  // ---------------------------------------------------------------------------
  // 1. Document Header
  // ---------------------------------------------------------------------------
  const rightMetaW = 58;
  const leftTitleMaxW = contentW - rightMetaW - 6;

  // Brand wordmark
  doc.setFont('Comfortaa', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(ACCENT_BRAND);
  doc.text('Klippio', marginX, cursorY + 3.5);

  // Right-side export metadata
  const exportDate = formatShortDate(new Date().toISOString());
  const rightX = pageW - marginX;
  doc.setFont('IBMPlexMono', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(INK_PRIMARY);
  doc.text(
    `${exportLogs.length} ${exportLogs.length === 1 ? 'film log' : 'film logs'}`,
    rightX,
    cursorY + 3.5,
    { align: 'right' },
  );

  doc.setFont('IBMPlexMono', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(INK_MUTED);
  doc.text(`Exported ${exportDate}`, rightX, cursorY + 8, { align: 'right' });
  doc.text(
    config.mode === 'detailed' ? 'Detailed report' : 'Custom selection',
    rightX,
    cursorY + 12,
    { align: 'right' },
  );

  // Project Title (+ Year)
  cursorY += 10.5;
  doc.setFont('IBMPlexSans', 'bold');
  doc.setFontSize(17.5);
  doc.setTextColor(INK_PRIMARY);
  const headerTitle = project.year.trim()
    ? `${project.name} (${project.year.trim()})`
    : project.name;
  const titleLines: string[] = doc.splitTextToSize(headerTitle, leftTitleMaxW);
  doc.text(titleLines, marginX, cursorY);
  cursorY += titleLines.length * 6.8;

  // Project description
  if (sections.projectInfo && project.description.trim()) {
    doc.setFont('IBMPlexMono', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(INK_MUTED);
    const descLines: string[] = doc.splitTextToSize(project.description.trim(), leftTitleMaxW);
    doc.text(descLines, marginX, cursorY);
    cursorY += descLines.length * 3.9;
  }

  cursorY = Math.max(cursorY + 2.5, marginTop + 15.5);
  doc.setDrawColor(RULE_STRONG);
  doc.setLineWidth(0.35);
  doc.line(marginX, cursorY, pageW - marginX, cursorY);
  cursorY += 5;

  // ---------------------------------------------------------------------------
  // 2. Project Base Info (Crew & General Technical Setup)
  // ---------------------------------------------------------------------------
  const filledRoles = project.roles.filter((r) => r.role.trim() || r.name.trim());
  const generalProjectSpecs = nonEmptySpecs([
    { label: 'Camera', value: project.generalTech.camera },
    { label: 'Lens', value: project.generalTech.lens },
    { label: 'Picture profile', value: project.generalTech.pictureProfile },
    { label: 'Project settings', value: project.generalTech.projectSettings },
    { label: 'Audio setup', value: project.generalTech.audioSetup },
  ]);
  const projTechNotes = project.generalTech.notes.trim();

  if (
    sections.projectInfo &&
    (filledRoles.length > 0 || generalProjectSpecs.length > 0 || projTechNotes.length > 0)
  ) {
    const startY = cursorY;
    const hasCrew = filledRoles.length > 0;
    const hasTech = generalProjectSpecs.length > 0 || projTechNotes.length > 0;

    let crewEndY = startY;
    let techEndY = startY;

    if (hasCrew) {
      const crewColW = hasTech ? contentW * 0.34 : contentW;
      doc.setFont('IBMPlexSans', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(INK_MUTED);
      doc.text('CREW & ROLES', marginX, crewEndY);
      crewEndY += 4.2;

      doc.setFontSize(8);
      for (const r of filledRoles) {
        const roleLabel = `${r.role.trim() || 'Role'}: `;
        const personName = r.name.trim() || '—';
        doc.setFont('IBMPlexMono', 'normal');
        doc.setTextColor(INK_MUTED);
        const labelW = doc.getTextWidth(roleLabel);
        doc.text(roleLabel, marginX, crewEndY);

        doc.setTextColor(INK_PRIMARY);
        const valText = fitSingleLine(doc, personName, Math.max(20, crewColW - labelW - 2));
        doc.text(valText, marginX + labelW, crewEndY);
        crewEndY += 3.9;
      }
    }

    if (hasTech) {
      const techX = hasCrew ? marginX + contentW * 0.37 : marginX;
      const techW = hasCrew ? contentW * 0.63 : contentW;
      doc.setFont('IBMPlexSans', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(INK_MUTED);
      doc.text('GENERAL TECHNICAL SETUP', techX, techEndY);
      techEndY += 4.2;

      if (generalProjectSpecs.length > 0) {
        const subColGap = 6;
        const subColW = (techW - subColGap) / 2;
        doc.setFontSize(8);
        for (let i = 0; i < generalProjectSpecs.length; i += 2) {
          const leftSpec = generalProjectSpecs[i];
          const rightSpec = generalProjectSpecs[i + 1];

          const drawPair = (spec: SpecRow, x: number) => {
            const lbl = `${spec.label}: `;
            doc.setFont('IBMPlexMono', 'normal');
            doc.setTextColor(INK_MUTED);
            const lw = doc.getTextWidth(lbl);
            doc.text(lbl, x, techEndY);
            doc.setTextColor(INK_PRIMARY);
            doc.text(fitSingleLine(doc, spec.value, Math.max(15, subColW - lw - 1)), x + lw, techEndY);
          };

          drawPair(leftSpec, techX);
          if (rightSpec) {
            drawPair(rightSpec, techX + subColW + subColGap);
          }
          techEndY += 3.9;
        }
      }

      if (projTechNotes) {
        techEndY += 0.8;
        doc.setFont('IBMPlexMono', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(INK_SECONDARY);
        const noteLines: string[] = doc.splitTextToSize(projTechNotes, techW);
        doc.text(noteLines, techX, techEndY);
        techEndY += noteLines.length * 3.8;
      }
    }

    cursorY = Math.max(crewEndY, techEndY) + 2.5;
    doc.setDrawColor(RULE_STRONG);
    doc.setLineWidth(0.35);
    doc.line(marginX, cursorY, pageW - marginX, cursorY);
    cursorY += 5.5;
  }

  // ---------------------------------------------------------------------------
  // 3. Film Logs List
  // ---------------------------------------------------------------------------
  const indentX = marginX + 8;
  const indentW = contentW - 8;

  for (let index = 0; index < exportLogs.length; index += 1) {
    const log = exportLogs[index];
    const displayTitle = log.title.trim() || log.filename.trim() || 'Untitled clip';
    const showFilenameSub =
      log.filename.trim().length > 0 && log.filename.trim() !== displayTitle;
    const effectiveDate = getEffectiveClipDate(log);
    const hasMetaLine = Boolean(effectiveDate || log.people.length > 0);
    const hasNotes = sections.notes && log.notes.trim().length > 0;

    const generalSpecs = sections.generalTech
      ? nonEmptySpecs([
          { label: 'Format', value: log.tech.format },
          { label: 'Duration', value: log.tech.duration },
          { label: 'File size', value: log.tech.fileSize },
          { label: 'Overall bitrate', value: log.tech.overallBitrate },
          { label: 'Recorded', value: log.tech.recordedDate },
        ])
      : [];

    const videoSpecs = sections.videoTech
      ? nonEmptySpecs([
          { label: 'Resolution', value: log.tech.resolution },
          { label: 'Frame rate', value: log.tech.fps },
          { label: 'Codec', value: log.tech.videoCodec },
          { label: 'Bitrate', value: log.tech.videoBitrate },
          { label: 'Color profile', value: log.tech.colorProfile },
          { label: 'Bit depth', value: log.tech.bitDepth },
          { label: 'Aspect ratio', value: log.tech.aspectRatio },
        ])
      : [];

    const audioSpecs = sections.audioTech
      ? nonEmptySpecs([
          { label: 'Codec', value: log.tech.audioCodec },
          { label: 'Channels', value: log.tech.audioChannels },
          { label: 'Sample rate', value: log.tech.sampleRate },
          { label: 'Bitrate', value: log.tech.audioBitrate },
          { label: 'Bit depth', value: log.tech.audioBitDepth },
        ])
      : [];

    const activeTechColumns = [
      generalSpecs.length > 0 ? { title: 'GENERAL', rows: generalSpecs } : null,
      videoSpecs.length > 0 ? { title: 'VIDEO', rows: videoSpecs } : null,
      audioSpecs.length > 0 ? { title: 'AUDIO', rows: audioSpecs } : null,
    ].filter((col): col is { title: string; rows: SpecRow[] } => col !== null);

    // Pre-calculate height to avoid awkward splits across pages
    doc.setFont('IBMPlexMono', 'normal');
    doc.setFontSize(8.5);
    const noteLines: string[] = hasNotes ? doc.splitTextToSize(log.notes.trim(), indentW) : [];
    const maxTechRows = activeTechColumns.reduce((max, c) => Math.max(max, c.rows.length), 0);

    const estimatedHeaderH = 6.5 + (hasMetaLine ? 4.5 : 0);
    const estimatedNotesH = noteLines.length > 0 ? Math.min(noteLines.length, 10) * 4.0 + 2.5 : 0;
    const estimatedTechH = activeTechColumns.length > 0 ? 4.5 + maxTechRows * 3.7 + 2 : 0;
    const totalEstimatedH = estimatedHeaderH + estimatedNotesH + estimatedTechH + 4;

    if (totalEstimatedH <= bottomLimit - marginTop) {
      ensureSpace(totalEstimatedH);
    } else {
      ensureSpace(24);
    }

    // Clip Row Header
    const rowY = cursorY;

    // Index number
    doc.setFont('IBMPlexMono', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(INK_MUTED);
    doc.text(String(index + 1).padStart(2, '0'), marginX, rowY);

    // Right side: Rating pill + Favorite
    let rightReservedW = 0;
    if (sections.rating) {
      const ratingLabel = LOG_RATING_LABELS[log.rating];
      doc.setFont('IBMPlexMono', 'bold');
      doc.setFontSize(7.5);
      const pillPadX = 2.8;
      const pillW = doc.getTextWidth(ratingLabel) + pillPadX * 2;
      const pillH = 4.6;
      const pillX = pageW - marginX - pillW;
      const pillY = rowY - 3.4;

      doc.setDrawColor(PILL_BORDER);
      doc.setLineWidth(0.28);
      doc.roundedRect(pillX, pillY, pillW, pillH, 2.2, 2.2, 'S');
      doc.setTextColor(INK_PRIMARY);
      doc.text(ratingLabel, pillX + pillPadX, rowY - 0.2);

      rightReservedW = pillW + 3;

      if (log.favorite) {
        const favLabel = 'Favorite';
        const favW = doc.getTextWidth(favLabel);
        const favX = pillX - favW - 3.5;
        doc.setTextColor(ACCENT_FAV);
        doc.text(favLabel, favX, rowY - 0.2);
        rightReservedW += favW + 6;
      }
    }

    // Clip Title & optional Filename
    const availableTitleW = indentW - rightReservedW - 3;
    doc.setFont('IBMPlexSans', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(INK_PRIMARY);
    const titleFit = fitSingleLine(doc, displayTitle, availableTitleW);
    doc.text(titleFit, indentX, rowY);

    if (showFilenameSub) {
      const titleW = doc.getTextWidth(titleFit);
      const remainingW = availableTitleW - titleW - 2.5;
      if (remainingW > 22) {
        doc.setFont('IBMPlexMono', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(INK_MUTED);
        const fileSub = fitSingleLine(doc, `(${log.filename.trim()})`, remainingW);
        doc.text(fileSub, indentX + titleW + 2.5, rowY);
      }
    }

    cursorY += 4.6;

    // Date & People metadata line
    if (hasMetaLine) {
      let metaX = indentX;
      doc.setFontSize(8);
      if (effectiveDate) {
        doc.setFont('IBMPlexMono', 'normal');
        doc.setTextColor(INK_MUTED);
        const dateLbl = 'Date: ';
        doc.text(dateLbl, metaX, cursorY);
        metaX += doc.getTextWidth(dateLbl);

        doc.setTextColor(INK_SECONDARY);
        doc.text(effectiveDate, metaX, cursorY);
        metaX += doc.getTextWidth(effectiveDate) + 6;
      }
      if (log.people.length > 0) {
        doc.setFont('IBMPlexMono', 'normal');
        doc.setTextColor(INK_MUTED);
        const peopleLbl = 'People: ';
        doc.text(peopleLbl, metaX, cursorY);
        metaX += doc.getTextWidth(peopleLbl);

        doc.setTextColor(INK_SECONDARY);
        const peopleMaxW = Math.max(25, pageW - marginX - metaX);
        const peopleLines: string[] = doc.splitTextToSize(log.people.join(', '), peopleMaxW);
        doc.text(peopleLines, metaX, cursorY);
        cursorY += (peopleLines.length - 1) * 3.8;
      }
      cursorY += 4.4;
    }

    // Notes (supports graceful multi-page wrapping for very long notes)
    if (noteLines.length > 0) {
      doc.setFont('IBMPlexMono', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(INK_PRIMARY);
      for (const line of noteLines) {
        ensureSpace(4.5);
        doc.text(line, indentX, cursorY);
        cursorY += 4.0;
      }
      cursorY += 1.6;
    }

    // Technical Specifications Grid
    if (activeTechColumns.length > 0) {
      const techBlockH = 4.2 + maxTechRows * 3.7;
      ensureSpace(techBlockH);

      const colGap = 7;
      const colCount = activeTechColumns.length;
      const colW = (indentW - colGap * (colCount - 1)) / colCount;
      const techStartY = cursorY + 0.5;

      for (let c = 0; c < colCount; c += 1) {
        const col = activeTechColumns[c];
        const colX = indentX + c * (colW + colGap);
        let y = techStartY;

        doc.setFont('IBMPlexSans', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(INK_MUTED);
        doc.text(col.title, colX, y);
        y += 3.8;

        doc.setFont('IBMPlexMono', 'normal');
        doc.setFontSize(7.6);
        for (const spec of col.rows) {
          doc.setTextColor(INK_MUTED);
          const labelW = doc.getTextWidth(spec.label);
          doc.text(spec.label, colX, y);

          doc.setTextColor(INK_PRIMARY);
          const valMaxW = Math.max(18, colW - labelW - 3);
          const valText = fitSingleLine(doc, spec.value, valMaxW);
          doc.text(valText, colX + colW, y, { align: 'right' });
          y += 3.65;
        }
      }

      cursorY = techStartY + 3.8 + maxTechRows * 3.65;
    }

    // Separator between clips
    if (index < exportLogs.length - 1) {
      cursorY += 1.5;
      doc.setDrawColor(RULE_LIGHT);
      doc.setLineWidth(0.25);
      doc.line(marginX, cursorY, pageW - marginX, cursorY);
      cursorY += 5.2;
    }
  }

  // ---------------------------------------------------------------------------
  // 4. Subtle Page Footer on Every Page
  // ---------------------------------------------------------------------------
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setFont('IBMPlexMono', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(INK_MUTED);
    const footerLeft = project.year.trim()
      ? `Klippio · ${project.name} (${project.year.trim()})`
      : `Klippio · ${project.name}`;
    doc.text(fitSingleLine(doc, footerLeft, contentW - 30), marginX, pageH - 6.5);
    doc.text(`Page ${p} / ${totalPages}`, pageW - marginX, pageH - 6.5, { align: 'right' });
  }

  const filename = buildPdfFilename(project);
  doc.save(filename);
  return filename;
}
