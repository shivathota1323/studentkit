import type { SavedResume, SemesterRecord } from '@/types';
import { calculateCGPA, calculateGPA } from './gpa';

export interface PdfPageItem {
  id: string;
  sourceFileIndex: number;
  sourceFileName: string;
  pageIndex: number; // 0-based
  rotation: 0 | 90 | 180 | 270;
  previewDataUrl?: string;
}

const MAX_PDF_FILE_BYTES = 80 * 1024 * 1024; // 80 MB safety guard for browser memory

export async function inspectPdfFile(file: File): Promise<{
  pageCount: number;
  bytes: Uint8Array;
  previews: string[];
}> {
  if (file.size > MAX_PDF_FILE_BYTES) {
    throw new Error(`"${file.name}" exceeds the 80 MB browser safety limit.`);
  }
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  const { PDFDocument } = await import('pdf-lib');
  let doc;
  try {
    doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (/encrypt/i.test(msg)) {
      throw new Error(`"${file.name}" is password-protected/encrypted. Unlock it before processing.`);
    }
    throw new Error(`"${file.name}" appears corrupted or is not a valid PDF.`);
  }

  const pageCount = doc.getPageCount();
  const previews: string[] = [];

  try {
    const pdfjs = await import('pdfjs-dist');
    const workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
    pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;

    const loadingTask = pdfjs.getDocument({ data: bytes.slice() });
    const pdf = await loadingTask.promise;
    const previewLimit = Math.min(pageCount, 24);
    for (let i = 1; i <= previewLimit; i += 1) {
      const page = await pdf.getPage(i);
      const viewport = page.getViewport({ scale: 0.35 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = canvas.getContext('2d');
      if (ctx) {
        await page.render({ canvasContext: ctx, viewport }).promise;
        previews.push(canvas.toDataURL('image/jpeg', 0.72));
      }
      page.cleanup();
    }
    await pdf.destroy();
  } catch {
    // Previews are optional; pdf-lib manipulation still works even if worker preview fails
  }

  return { pageCount, bytes, previews };
}

export async function buildPdfFromPages(
  sourceBuffers: Uint8Array[],
  pages: PdfPageItem[],
): Promise<Uint8Array> {
  const { PDFDocument, degrees } = await import('pdf-lib');
  const outDoc = await PDFDocument.create();
  const loadedDocs = await Promise.all(sourceBuffers.map((b) => PDFDocument.load(b)));

  for (const item of pages) {
    const srcDoc = loadedDocs[item.sourceFileIndex];
    if (!srcDoc) continue;
    const [copied] = await outDoc.copyPages(srcDoc, [item.pageIndex]);
    if (item.rotation !== 0) {
      const currentRot = copied.getRotation().angle;
      copied.setRotation(degrees((currentRot + item.rotation) % 360));
    }
    outDoc.addPage(copied);
  }

  return outDoc.save();
}

export async function splitPdfIntoRanges(
  sourceBytes: Uint8Array,
  ranges: number[][],
): Promise<Uint8Array[]> {
  const { PDFDocument } = await import('pdf-lib');
  const srcDoc = await PDFDocument.load(sourceBytes);
  const outputs: Uint8Array[] = [];

  for (const indices of ranges) {
    const valid = indices.filter((idx) => idx >= 0 && idx < srcDoc.getPageCount());
    if (valid.length === 0) continue;
    const outDoc = await PDFDocument.create();
    const copied = await outDoc.copyPages(srcDoc, valid);
    copied.forEach((p) => outDoc.addPage(p));
    outputs.push(await outDoc.save());
  }
  return outputs;
}

export async function imagesToPdf(files: File[]): Promise<Uint8Array> {
  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.create();

  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const lower = file.name.toLowerCase();
    let img;
    if (lower.endsWith('.png') || file.type === 'image/png') {
      img = await doc.embedPng(bytes);
    } else if (lower.endsWith('.jpg') || lower.endsWith('.jpeg') || file.type === 'image/jpeg') {
      img = await doc.embedJpg(bytes);
    } else {
      throw new Error(`Unsupported image format: ${file.name}. Use JPG or PNG.`);
    }
    const page = doc.addPage([img.width, img.height]);
    page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
  }

  return doc.save();
}

export async function exportCgpaSummaryPdf(
  studentName: string,
  institution: string,
  semesters: SemesterRecord[],
): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  let page = doc.addPage([595.28, 841.89]);
  let y = 790;
  const cgpa = calculateCGPA(semesters);

  page.drawText('StudentKit — Academic Grade Summary', {
    x: 48,
    y,
    size: 18,
    font: bold,
    color: rgb(0.18, 0.2, 0.55),
  });
  y -= 24;
  page.drawText(`Student: ${studentName || 'Student'}${institution ? ` | ${institution}` : ''}`, {
    x: 48,
    y,
    size: 11,
    font,
    color: rgb(0.2, 0.25, 0.35),
  });
  y -= 18;
  page.drawText(`Cumulative GPA: ${cgpa.gpa.toFixed(2)} | Total Credits: ${cgpa.totalCredits}`, {
    x: 48,
    y,
    size: 12,
    font: bold,
    color: rgb(0.05, 0.4, 0.35),
  });
  y -= 28;

  for (const sem of semesters) {
    if (y < 90) {
      page = doc.addPage([595.28, 841.89]);
      y = 790;
    }
    const sgpa = calculateGPA(sem.courses);
    page.drawText(`${sem.name} — SGPA: ${sgpa.gpa.toFixed(2)} (${sgpa.totalCredits} credits)`, {
      x: 48,
      y,
      size: 12,
      font: bold,
      color: rgb(0.1, 0.12, 0.2),
    });
    y -= 16;

    for (const c of sem.courses) {
      if (y < 60) {
        page = doc.addPage([595.28, 841.89]);
        y = 790;
      }
      page.drawText(`• ${c.name} — ${c.credits} cr — Grade: ${c.letterGrade || c.gradePoints} (${c.gradePoints})`, {
        x: 62,
        y,
        size: 10,
        font,
        color: rgb(0.22, 0.26, 0.33),
      });
      y -= 14;
    }
    y -= 10;
  }

  return doc.save();
}

function wrapLines(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if (!current) {
      current = w;
    } else if (current.length + 1 + w.length <= maxChars) {
      current += ` ${w}`;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Generates an ATS-friendly, selectable-text PDF resume without watermarks.
 */
export async function exportResumePdf(resume: SavedResume): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const pageSize: [number, number] =
    resume.pageSize === 'LETTER' ? [612, 792] : [595.28, 841.89];
  const margin = 44;
  const maxWidthChars = resume.fontSize === 'lg' ? 78 : resume.fontSize === 'sm' ? 96 : 86;
  const bodySize = resume.fontSize === 'lg' ? 10.5 : resume.fontSize === 'sm' ? 9 : 9.8;

  let page = doc.addPage(pageSize);
  let y = pageSize[1] - margin;

  const ensureSpace = (needed: number) => {
    if (y - needed < margin) {
      page = doc.addPage(pageSize);
      y = pageSize[1] - margin;
    }
  };

  const drawHeading = (title: string) => {
    ensureSpace(26);
    y -= 8;
    page.drawText(title.toUpperCase(), {
      x: margin,
      y,
      size: 10.5,
      font: bold,
      color: rgb(0.2, 0.24, 0.65),
    });
    y -= 5;
    page.drawLine({
      start: { x: margin, y },
      end: { x: pageSize[0] - margin, y },
      thickness: 0.75,
      color: rgb(0.8, 0.84, 0.9),
    });
    y -= 13;
  };

  const drawParagraph = (text: string, indent = 0, isBold = false) => {
    for (const line of wrapLines(text, maxWidthChars - Math.floor(indent / 5))) {
      ensureSpace(14);
      page.drawText(line, {
        x: margin + indent,
        y,
        size: bodySize,
        font: isBold ? bold : font,
        color: rgb(0.1, 0.13, 0.2),
      });
      y -= bodySize + 4;
    }
  };

  // Header
  page.drawText(resume.personal.fullName || 'Your Name', {
    x: margin,
    y,
    size: 20,
    font: bold,
    color: rgb(0.06, 0.09, 0.16),
  });
  y -= 18;
  if (resume.personal.headline) {
    page.drawText(resume.personal.headline, {
      x: margin,
      y,
      size: 11,
      font,
      color: rgb(0.25, 0.3, 0.42),
    });
    y -= 15;
  }

  const contactBits = [
    resume.personal.email,
    resume.personal.phone,
    resume.personal.location,
    resume.personal.github,
    resume.personal.linkedin,
    resume.personal.portfolio,
  ].filter(Boolean);
  if (contactBits.length > 0) {
    drawParagraph(contactBits.join('  •  '));
  }

  const hidden = new Set(resume.hiddenSections);

  for (const key of resume.sectionOrder) {
    if (hidden.has(key)) continue;

    if (key === 'summary' && resume.summary.trim()) {
      drawHeading('Summary');
      drawParagraph(resume.summary);
    } else if (key === 'education' && resume.education.length > 0) {
      drawHeading('Education');
      for (const ed of resume.education) {
        drawParagraph(`${ed.degree} — ${ed.institution} (${ed.startDate} – ${ed.endDate})`, 0, true);
        if (ed.gpa) drawParagraph(`GPA: ${ed.gpa}`, 8);
        if (ed.details) drawParagraph(ed.details, 8);
      }
    } else if (key === 'skills' && (resume.technicalSkills.length > 0 || resume.softSkills.length > 0)) {
      drawHeading('Skills');
      if (resume.technicalSkills.length > 0) {
        drawParagraph(`Technical: ${resume.technicalSkills.join(', ')}`);
      }
      if (resume.softSkills.length > 0) {
        drawParagraph(`Soft Skills: ${resume.softSkills.join(', ')}`);
      }
    } else if (key === 'projects' && resume.projects.length > 0) {
      drawHeading('Projects');
      for (const p of resume.projects) {
        drawParagraph(`${p.name}${p.techStack ? ` | ${p.techStack}` : ''}${p.link ? ` (${p.link})` : ''}`, 0, true);
        for (const b of p.bullets.filter(Boolean)) drawParagraph(`• ${b}`, 10);
      }
    } else if (key === 'experience' && resume.experience.length > 0) {
      drawHeading('Experience');
      for (const ex of resume.experience) {
        drawParagraph(`${ex.title} — ${ex.organization} (${ex.startDate} – ${ex.endDate})`, 0, true);
        for (const b of ex.bullets.filter(Boolean)) drawParagraph(`• ${b}`, 10);
      }
    } else if (key === 'certifications' && resume.certifications.length > 0) {
      drawHeading('Certifications');
      for (const c of resume.certifications.filter(Boolean)) drawParagraph(`• ${c}`, 6);
    } else if (key === 'achievements' && resume.achievements.length > 0) {
      drawHeading('Achievements');
      for (const a of resume.achievements.filter(Boolean)) drawParagraph(`• ${a}`, 6);
    } else if (key === 'extracurricular' && resume.extracurricular.length > 0) {
      drawHeading('Extracurricular Activities');
      for (const e of resume.extracurricular.filter(Boolean)) drawParagraph(`• ${e}`, 6);
    } else if (key === 'languages' && resume.languages.length > 0) {
      drawHeading('Languages');
      drawParagraph(resume.languages.join(', '));
    } else if (key === 'custom' && resume.customSections.length > 0) {
      for (const cs of resume.customSections) {
        if (!cs.title.trim() || cs.items.length === 0) continue;
        drawHeading(cs.title);
        for (const item of cs.items.filter(Boolean)) drawParagraph(`• ${item}`, 6);
      }
    }
  }

  return doc.save();
}
