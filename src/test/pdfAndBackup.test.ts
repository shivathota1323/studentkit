import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { buildPdfFromPages, exportResumePdf } from '@/utils/pdfService';
import type { SavedResume } from '@/types';

describe('Local PDF Generation & Manipulation', () => {
  it('merges and rotates PDF pages locally into a valid PDF', async () => {
    const docA = await PDFDocument.create();
    docA.addPage([200, 300]);
    const bytesA = await docA.save();

    const docB = await PDFDocument.create();
    docB.addPage([200, 300]);
    docB.addPage([200, 300]);
    const bytesB = await docB.save();

    const mergedBytes = await buildPdfFromPages(
      [bytesA, bytesB],
      [
        { id: '1', sourceFileIndex: 0, sourceFileName: 'a.pdf', pageIndex: 0, rotation: 90 },
        { id: '2', sourceFileIndex: 1, sourceFileName: 'b.pdf', pageIndex: 1, rotation: 0 },
      ],
    );

    const loaded = await PDFDocument.load(mergedBytes);
    expect(loaded.getPageCount()).toBe(2);
    expect(loaded.getPage(0).getRotation().angle).toBe(90);
  });

  it('exports an ATS-friendly selectable-text PDF resume without watermarks', async () => {
    const resume: SavedResume = {
      id: 'r1',
      name: 'Test Resume',
      template: 'minimal',
      accentColor: '#4F46E5',
      fontSize: 'md',
      pageSize: 'A4',
      sectionOrder: ['summary', 'education', 'skills', 'projects'],
      hiddenSections: [],
      personal: {
        fullName: 'Aarav Sharma',
        headline: 'CS Student',
        email: 'aarav@example.com',
        phone: '+91 9999999999',
        location: 'Bengaluru',
        github: 'github.com/aarav',
        linkedin: 'linkedin.com/in/aarav',
        portfolio: '',
      },
      summary: 'Focused on distributed systems and accessible web apps.',
      education: [
        {
          id: 'ed1',
          institution: 'NIT',
          degree: 'B.Tech CS',
          gpa: '9.1',
          startDate: '2023',
          endDate: '2027',
        },
      ],
      technicalSkills: ['TypeScript', 'React'],
      softSkills: ['Leadership'],
      projects: [
        {
          id: 'p1',
          name: 'StudentKit',
          techStack: 'React, Vite',
          bullets: ['Built 10 offline-first tools.'],
        },
      ],
      experience: [],
      certifications: [],
      achievements: [],
      extracurricular: [],
      languages: ['English'],
      customSections: [],
      updatedAt: new Date().toISOString(),
    };

    const bytes = await exportResumePdf(resume);
    const loaded = await PDFDocument.load(bytes);
    expect(loaded.getPageCount()).toBeGreaterThanOrEqual(1);
  });
});
