import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Copy, Download, Eye, EyeOff, Plus, Printer, Trash2 } from 'lucide-react';
import { db } from '@/db/database';
import { useApp } from '@/context/AppContext';
import type { ResumePageSize, ResumeSectionKey, ResumeTemplateId, SavedResume } from '@/types';
import { exportResumePdf } from '@/utils/pdfService';
import { downloadPdfBytes } from '@/utils/backup';
import { ToolMini3D } from '@/components/three/ToolMini3D';

function createBlankResume(name = 'Software Engineering Intern Resume'): SavedResume {
  return {
    id: crypto.randomUUID(),
    name,
    template: 'minimal',
    accentColor: '#2563EB',
    fontSize: 'md',
    pageSize: 'A4',
    sectionOrder: [
      'summary',
      'education',
      'skills',
      'projects',
      'experience',
      'certifications',
      'achievements',
      'extracurricular',
      'languages',
      'custom',
    ],
    hiddenSections: [],
    personal: {
      fullName: '',
      headline: 'Computer Science Undergraduate',
      email: '',
      phone: '',
      location: '',
      github: '',
      linkedin: '',
      portfolio: '',
    },
    summary: '',
    education: [
      {
        id: crypto.randomUUID(),
        institution: '',
        degree: 'B.Tech in Computer Science',
        gpa: '',
        startDate: '2023',
        endDate: '2027',
        details: '',
      },
    ],
    technicalSkills: ['TypeScript', 'React', 'Python'],
    softSkills: ['Team Collaboration', 'Problem Solving'],
    projects: [
      {
        id: crypto.randomUUID(),
        name: 'Sample Project',
        techStack: 'React, TypeScript, IndexedDB',
        link: '',
        bullets: ['Built an offline-first student dashboard with automated test coverage.'],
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
}

export const ResumeBuilderPage: React.FC = () => {
  const { recordToolVisit, pushToast } = useApp();
  const [resumes, setResumes] = useState<SavedResume[]>([]);
  const [active, setActive] = useState<SavedResume | null>(null);

  useEffect(() => {
    void recordToolVisit('resume', 'Building Resume');
    db.resumes.toArray().then(async (list) => {
      if (list.length === 0) {
        const initial = createBlankResume();
        await db.resumes.put(initial);
        setResumes([initial]);
        setActive(initial);
      } else {
        setResumes(list);
        setActive(list[0]);
      }
    });
  }, [recordToolVisit]);

  const saveActive = async (next: SavedResume) => {
    const updated = { ...next, updatedAt: new Date().toISOString() };
    setActive(updated);
    setResumes((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    await db.resumes.put(updated);
  };

  const duplicateResume = async () => {
    if (!active) return;
    const copy: SavedResume = {
      ...active,
      id: crypto.randomUUID(),
      name: `${active.name} (Copy)`,
      updatedAt: new Date().toISOString(),
    };
    await db.resumes.put(copy);
    setResumes((prev) => [...prev, copy]);
    setActive(copy);
    pushToast({ title: 'Resume duplicated', variant: 'success' });
  };

  const createNewResume = async () => {
    const created = createBlankResume(`Resume ${resumes.length + 1}`);
    await db.resumes.put(created);
    setResumes((prev) => [...prev, created]);
    setActive(created);
  };

  const deleteCurrent = async () => {
    if (!active || resumes.length <= 1) return;
    await db.resumes.delete(active.id);
    const remaining = resumes.filter((r) => r.id !== active.id);
    setResumes(remaining);
    setActive(remaining[0]);
  };

  const handleExportPdf = async () => {
    if (!active) return;
    const bytes = await exportResumePdf(active);
    const fileName = `${(active.personal.fullName || active.name || 'resume').replace(/\s+/g, '_')}.pdf`;
    downloadPdfBytes(fileName, bytes);
    pushToast({ title: 'ATS-friendly selectable-text PDF exported', variant: 'success' });
  };

  const moveSection = (key: ResumeSectionKey, dir: -1 | 1) => {
    if (!active) return;
    const idx = active.sectionOrder.indexOf(key);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= active.sectionOrder.length) return;
    const nextOrder = active.sectionOrder.slice();
    [nextOrder[idx], nextOrder[target]] = [nextOrder[target], nextOrder[idx]];
    void saveActive({ ...active, sectionOrder: nextOrder });
  };

  const toggleSectionVisibility = (key: ResumeSectionKey) => {
    if (!active) return;
    const isHidden = active.hiddenSections.includes(key);
    const hiddenSections = isHidden
      ? active.hiddenSections.filter((s) => s !== key)
      : [...active.hiddenSections, key];
    void saveActive({ ...active, hiddenSections });
  };

  if (!active) return null;

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Professional Resume Builder</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            3 ATS-friendly templates, live preview, section ordering, and watermark-free selectable-text PDF export.
          </p>
        </div>
        <ToolMini3D
          toolId="resume"
          metricLabel="Saved Resumes"
          metricValue={`${resumes.length} · ${active.template}`}
        />
      </div>

      {/* Top Controls */}
      <section className="no-print sk-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={active.id}
            onChange={(e) => setActive(resumes.find((r) => r.id === e.target.value) ?? active)}
            className="min-h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold dark:border-slate-700 dark:bg-slate-900"
          >
            {resumes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => void createNewResume()}
            className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-300 px-3 text-xs font-semibold dark:border-slate-700"
          >
            <Plus className="h-3.5 w-3.5" /> New
          </button>
          <button
            type="button"
            onClick={() => void duplicateResume()}
            className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-300 px-3 text-xs font-semibold dark:border-slate-700"
          >
            <Copy className="h-3.5 w-3.5" /> Duplicate
          </button>
          {resumes.length > 1 && (
            <button
              type="button"
              onClick={() => void deleteCurrent()}
              aria-label="Delete current resume"
              className="flex min-h-10 min-w-10 items-center justify-center rounded-xl text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={active.template}
            onChange={(e) => void saveActive({ ...active, template: e.target.value as ResumeTemplateId })}
            className="min-h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="minimal">Minimal Professional</option>
            <option value="modern-academic">Modern Academic</option>
            <option value="clean-single">Clean Single-Column</option>
          </select>
          <select
            value={active.pageSize}
            onChange={(e) => void saveActive({ ...active, pageSize: e.target.value as ResumePageSize })}
            className="min-h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="A4">A4</option>
            <option value="LETTER">Letter</option>
          </select>
          <input
            type="color"
            value={active.accentColor}
            onChange={(e) => void saveActive({ ...active, accentColor: e.target.value })}
            aria-label="Accent color"
            className="h-10 w-10 cursor-pointer rounded-xl border border-slate-300 bg-transparent p-1 dark:border-slate-700"
          />
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-300 px-3 text-xs font-semibold dark:border-slate-700"
          >
            <Printer className="h-3.5 w-3.5" /> Print
          </button>
          <button
            type="button"
            onClick={() => void handleExportPdf()}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-xs font-bold text-white hover:bg-blue-700"
          >
            <Download className="h-4 w-4" /> Download PDF
          </button>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Editor Column */}
        <section className="no-print space-y-4 lg:col-span-6">
          <div className="sk-card space-y-3 p-5">
            <h2 className="text-sm font-bold">Personal & Links</h2>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <input
                value={active.personal.fullName}
                onChange={(e) =>
                  void saveActive({ ...active, personal: { ...active.personal, fullName: e.target.value } })
                }
                placeholder="Full Name"
                className="min-h-10 rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700"
              />
              <input
                value={active.personal.headline}
                onChange={(e) =>
                  void saveActive({ ...active, personal: { ...active.personal, headline: e.target.value } })
                }
                placeholder="Headline (e.g., CS Student)"
                className="min-h-10 rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700"
              />
              <input
                value={active.personal.email}
                onChange={(e) =>
                  void saveActive({ ...active, personal: { ...active.personal, email: e.target.value } })
                }
                placeholder="Email"
                className="min-h-10 rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700"
              />
              <input
                value={active.personal.phone}
                onChange={(e) =>
                  void saveActive({ ...active, personal: { ...active.personal, phone: e.target.value } })
                }
                placeholder="Phone"
                className="min-h-10 rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700"
              />
              <input
                value={active.personal.github}
                onChange={(e) =>
                  void saveActive({ ...active, personal: { ...active.personal, github: e.target.value } })
                }
                placeholder="github.com/username"
                className="min-h-10 rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700"
              />
              <input
                value={active.personal.linkedin}
                onChange={(e) =>
                  void saveActive({ ...active, personal: { ...active.personal, linkedin: e.target.value } })
                }
                placeholder="linkedin.com/in/username"
                className="min-h-10 rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700"
              />
            </div>
            <textarea
              rows={2}
              value={active.summary}
              onChange={(e) => void saveActive({ ...active, summary: e.target.value })}
              placeholder="Professional summary..."
              className="w-full rounded-xl border border-slate-300 bg-transparent p-3 text-sm dark:border-slate-700"
            />
          </div>

          <div className="sk-card space-y-3 p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">Education</h2>
              <button
                type="button"
                onClick={() =>
                  void saveActive({
                    ...active,
                    education: [
                      ...active.education,
                      { id: crypto.randomUUID(), institution: '', degree: '', startDate: '', endDate: '' },
                    ],
                  })
                }
                className="text-xs font-bold text-blue-600"
              >
                + Add Education
              </button>
            </div>
            {active.education.map((ed, idx) => (
              <div key={ed.id} className="grid gap-2 rounded-xl border border-slate-200 p-3 dark:border-slate-800 sm:grid-cols-2">
                <input
                  value={ed.institution}
                  onChange={(e) =>
                    void saveActive({
                      ...active,
                      education: active.education.map((item, i) =>
                        i === idx ? { ...item, institution: e.target.value } : item,
                      ),
                    })
                  }
                  placeholder="University / College"
                  className="min-h-9 rounded-lg border border-slate-300 bg-transparent px-2.5 text-xs dark:border-slate-700"
                />
                <input
                  value={ed.degree}
                  onChange={(e) =>
                    void saveActive({
                      ...active,
                      education: active.education.map((item, i) =>
                        i === idx ? { ...item, degree: e.target.value } : item,
                      ),
                    })
                  }
                  placeholder="Degree / Major"
                  className="min-h-9 rounded-lg border border-slate-300 bg-transparent px-2.5 text-xs dark:border-slate-700"
                />
                <input
                  value={ed.gpa || ''}
                  onChange={(e) =>
                    void saveActive({
                      ...active,
                      education: active.education.map((item, i) =>
                        i === idx ? { ...item, gpa: e.target.value } : item,
                      ),
                    })
                  }
                  placeholder="CGPA (e.g., 8.8/10)"
                  className="min-h-9 rounded-lg border border-slate-300 bg-transparent px-2.5 text-xs dark:border-slate-700"
                />
                <div className="flex gap-2">
                  <input
                    value={ed.startDate}
                    onChange={(e) =>
                      void saveActive({
                        ...active,
                        education: active.education.map((item, i) =>
                          i === idx ? { ...item, startDate: e.target.value } : item,
                        ),
                      })
                    }
                    placeholder="Start"
                    className="min-h-9 w-1/2 rounded-lg border border-slate-300 bg-transparent px-2 text-xs dark:border-slate-700"
                  />
                  <input
                    value={ed.endDate}
                    onChange={(e) =>
                      void saveActive({
                        ...active,
                        education: active.education.map((item, i) =>
                          i === idx ? { ...item, endDate: e.target.value } : item,
                        ),
                      })
                    }
                    placeholder="End"
                    className="min-h-9 w-1/2 rounded-lg border border-slate-300 bg-transparent px-2 text-xs dark:border-slate-700"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="sk-card space-y-3 p-5">
            <h2 className="text-sm font-bold">Skills (comma-separated)</h2>
            <input
              value={active.technicalSkills.join(', ')}
              onChange={(e) =>
                void saveActive({
                  ...active,
                  technicalSkills: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                })
              }
              placeholder="Technical skills"
              className="min-h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-xs dark:border-slate-700"
            />
            <input
              value={active.softSkills.join(', ')}
              onChange={(e) =>
                void saveActive({
                  ...active,
                  softSkills: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                })
              }
              placeholder="Soft skills"
              className="min-h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-xs dark:border-slate-700"
            />
          </div>

          <div className="sk-card space-y-3 p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">Projects & Internships</h2>
              <button
                type="button"
                onClick={() =>
                  void saveActive({
                    ...active,
                    projects: [
                      ...active.projects,
                      { id: crypto.randomUUID(), name: '', techStack: '', bullets: [''] },
                    ],
                  })
                }
                className="text-xs font-bold text-blue-600"
              >
                + Add Project
              </button>
            </div>
            {active.projects.map((p, idx) => (
              <div key={p.id} className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    value={p.name}
                    onChange={(e) =>
                      void saveActive({
                        ...active,
                        projects: active.projects.map((item, i) =>
                          i === idx ? { ...item, name: e.target.value } : item,
                        ),
                      })
                    }
                    placeholder="Project Name"
                    className="min-h-9 rounded-lg border border-slate-300 bg-transparent px-2.5 text-xs dark:border-slate-700"
                  />
                  <input
                    value={p.techStack}
                    onChange={(e) =>
                      void saveActive({
                        ...active,
                        projects: active.projects.map((item, i) =>
                          i === idx ? { ...item, techStack: e.target.value } : item,
                        ),
                      })
                    }
                    placeholder="Tech Stack"
                    className="min-h-9 rounded-lg border border-slate-300 bg-transparent px-2.5 text-xs dark:border-slate-700"
                  />
                </div>
                <textarea
                  rows={2}
                  value={p.bullets.join('\n')}
                  onChange={(e) =>
                    void saveActive({
                      ...active,
                      projects: active.projects.map((item, i) =>
                        i === idx ? { ...item, bullets: e.target.value.split('\n') } : item,
                      ),
                    })
                  }
                  placeholder="Bullet points (one per line)"
                  className="w-full rounded-lg border border-slate-300 bg-transparent p-2 text-xs dark:border-slate-700"
                />
              </div>
            ))}
          </div>

          <div className="sk-card p-5">
            <h2 className="text-sm font-bold">Section Order & Visibility</h2>
            <div className="mt-3 space-y-1.5">
              {active.sectionOrder.map((key, idx) => {
                const hidden = active.hiddenSections.includes(key);
                return (
                  <div
                    key={key}
                    className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-800"
                  >
                    <span className={`font-semibold capitalize ${hidden ? 'opacity-45 line-through' : ''}`}>
                      {key}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => toggleSectionVisibility(key)}
                        aria-label={`Toggle ${key} visibility`}
                        className="p-1 text-slate-500"
                      >
                        {hidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSection(key, -1)}
                        disabled={idx === 0}
                        aria-label={`Move ${key} up`}
                        className="p-1 disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSection(key, 1)}
                        disabled={idx === active.sectionOrder.length - 1}
                        aria-label={`Move ${key} down`}
                        className="p-1 disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Live Preview Column */}
        <section className="lg:col-span-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-slate-900 shadow-xl">
            <div
              className={
                active.template === 'modern-academic'
                  ? 'border-l-4 pl-4'
                  : active.template === 'clean-single'
                    ? 'text-center'
                    : ''
              }
              style={{ borderColor: active.accentColor }}
            >
              <h2 className="text-2xl font-extrabold">{active.personal.fullName || 'Your Name'}</h2>
              <p className="text-sm font-medium text-slate-600">{active.personal.headline}</p>
              <p className="mt-1 text-xs text-slate-500">
                {[
                  active.personal.email,
                  active.personal.phone,
                  active.personal.github,
                  active.personal.linkedin,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>

            <div className="mt-5 space-y-4 text-xs leading-relaxed">
              {active.sectionOrder
                .filter((k) => !active.hiddenSections.includes(k))
                .map((key) => {
                  if (key === 'summary' && active.summary.trim()) {
                    return (
                      <div key={key}>
                        <h3 className="border-b pb-1 font-bold uppercase" style={{ color: active.accentColor }}>
                          Summary
                        </h3>
                        <p className="mt-1.5">{active.summary}</p>
                      </div>
                    );
                  }
                  if (key === 'education' && active.education.length > 0) {
                    return (
                      <div key={key}>
                        <h3 className="border-b pb-1 font-bold uppercase" style={{ color: active.accentColor }}>
                          Education
                        </h3>
                        {active.education.map((ed) => (
                          <div key={ed.id} className="mt-1.5 flex justify-between">
                            <div>
                              <p className="font-bold">{ed.degree || 'Degree'}</p>
                              <p className="text-slate-600">{ed.institution}</p>
                            </div>
                            <div className="text-right text-slate-500">
                              <p>
                                {ed.startDate} – {ed.endDate}
                              </p>
                              {ed.gpa && <p>GPA: {ed.gpa}</p>}
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  }
                  if (key === 'skills' && (active.technicalSkills.length > 0 || active.softSkills.length > 0)) {
                    return (
                      <div key={key}>
                        <h3 className="border-b pb-1 font-bold uppercase" style={{ color: active.accentColor }}>
                          Skills
                        </h3>
                        {active.technicalSkills.length > 0 && (
                          <p className="mt-1.5">
                            <strong>Technical:</strong> {active.technicalSkills.join(', ')}
                          </p>
                        )}
                        {active.softSkills.length > 0 && (
                          <p>
                            <strong>Soft Skills:</strong> {active.softSkills.join(', ')}
                          </p>
                        )}
                      </div>
                    );
                  }
                  if (key === 'projects' && active.projects.length > 0) {
                    return (
                      <div key={key}>
                        <h3 className="border-b pb-1 font-bold uppercase" style={{ color: active.accentColor }}>
                          Projects
                        </h3>
                        {active.projects.map((p) => (
                          <div key={p.id} className="mt-1.5">
                            <p className="font-bold">
                              {p.name || 'Project'} {p.techStack ? `| ${p.techStack}` : ''}
                            </p>
                            <ul className="list-disc pl-4">
                              {p.bullets.filter(Boolean).map((b, i) => (
                                <li key={i}>{b}</li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    );
                  }
                  return null;
                })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
