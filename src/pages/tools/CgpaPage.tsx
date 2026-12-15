import React, { useEffect, useMemo, useState } from 'react';
import { Download, Plus, Target, Trash2 } from 'lucide-react';
import { db } from '@/db/database';
import { useApp } from '@/context/AppContext';
import type { CourseGrade, GradingSystemScale, SemesterRecord } from '@/types';
import {
  calculateCGPA,
  calculateGPA,
  calculateRequiredFutureGPA,
  convertCgpaToPercentage,
} from '@/utils/gpa';
import { exportCgpaSummaryPdf } from '@/utils/pdfService';
import { downloadPdfBytes } from '@/utils/backup';
import { ToolMini3D } from '@/components/three/ToolMini3D';
import { AccessibleBarChart, EmptyState } from '@/components/common/CommonUI';

export const CgpaPage: React.FC = () => {
  const { preferences, updatePrefs, recordToolVisit, pushToast } = useApp();
  const [semesters, setSemesters] = useState<SemesterRecord[]>([]);
  const [targetCgpa, setTargetCgpa] = useState(8.5);
  const [upcomingCredits, setUpcomingCredits] = useState(20);

  const loadSemesters = async () => {
    const list = await db.semesters.toArray();
    setSemesters(list.sort((a, b) => a.order - b.order));
  };

  useEffect(() => {
    void recordToolVisit('cgpa', 'Calculating CGPA');
    void loadSemesters();
  }, [recordToolVisit]);

  const maxScalePoints = useMemo(() => {
    if (preferences.gradingSystem === '4-point') return 4.0;
    return Math.max(...preferences.gradeScale.map((g) => g.points), 10);
  }, [preferences.gradingSystem, preferences.gradeScale]);

  const cgpa = useMemo(() => calculateCGPA(semesters), [semesters]);

  const targetPrediction = useMemo(
    () =>
      calculateRequiredFutureGPA(
        cgpa.totalWeightedPoints,
        cgpa.totalCredits,
        upcomingCredits,
        targetCgpa,
        maxScalePoints,
      ),
    [cgpa, upcomingCredits, targetCgpa, maxScalePoints],
  );

  const addSemester = async () => {
    const nextOrder = semesters.length + 1;
    const sem: SemesterRecord = {
      id: crypto.randomUUID(),
      name: `Semester ${nextOrder}`,
      order: nextOrder,
      courses: [
        {
          id: crypto.randomUUID(),
          name: 'Course 1',
          credits: 3,
          letterGrade: preferences.gradeScale[0]?.letter || 'A',
          gradePoints: preferences.gradeScale[1]?.points ?? 9,
        },
      ],
      createdAt: new Date().toISOString(),
    };
    await db.semesters.put(sem);
    await loadSemesters();
  };

  const addCourse = async (sem: SemesterRecord) => {
    const updated: SemesterRecord = {
      ...sem,
      courses: [
        ...sem.courses,
        {
          id: crypto.randomUUID(),
          name: `Course ${sem.courses.length + 1}`,
          credits: 3,
          letterGrade: preferences.gradeScale[1]?.letter,
          gradePoints: preferences.gradeScale[1]?.points ?? 8,
        },
      ],
    };
    await db.semesters.put(updated);
    await loadSemesters();
  };

  const updateCourse = async (sem: SemesterRecord, courseId: string, patch: Partial<CourseGrade>) => {
    const updated: SemesterRecord = {
      ...sem,
      courses: sem.courses.map((c) => (c.id === courseId ? { ...c, ...patch } : c)),
    };
    await db.semesters.put(updated);
    await loadSemesters();
  };

  const removeCourse = async (sem: SemesterRecord, courseId: string) => {
    const updated: SemesterRecord = {
      ...sem,
      courses: sem.courses.filter((c) => c.id !== courseId),
    };
    await db.semesters.put(updated);
    await loadSemesters();
  };

  const deleteSemester = async (semId: string) => {
    await db.semesters.delete(semId);
    await loadSemesters();
  };

  const handleExportPdf = async () => {
    const bytes = await exportCgpaSummaryPdf(
      preferences.studentName,
      preferences.institution,
      semesters,
    );
    downloadPdfBytes('studentkit-academic-summary.pdf', bytes);
    pushToast({ title: 'Academic summary PDF downloaded', variant: 'success' });
  };

  const chartData = semesters.map((sem) => ({
    label: sem.name.replace('Semester ', 'S'),
    value: Number(calculateGPA(sem.courses).gpa.toFixed(2)),
    color: '#6366F1',
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">GPA & CGPA Calculator</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Credit-weighted SGPA & cumulative CGPA with custom scales, target prediction, and PDF export.
          </p>
        </div>
        <ToolMini3D
          toolId="cgpa"
          metricLabel="Cumulative CGPA"
          metricValue={
            cgpa.totalCredits > 0
              ? `${cgpa.gpa.toFixed(2)} (${cgpa.totalCredits} cr)`
              : 'Add courses'
          }
          progressPercent={Math.round((cgpa.gpa / maxScalePoints) * 100)}
        />
      </div>

      {/* Controls & Grading System */}
      <section className="sk-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="font-semibold">
            Grading Scale:
            <select
              value={preferences.gradingSystem}
              onChange={(e) =>
                void updatePrefs({ gradingSystem: e.target.value as GradingSystemScale })
              }
              className="ml-2 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="10-point">10-Point Scale</option>
              <option value="4-point">4-Point Scale</option>
              <option value="custom">Custom Scale</option>
            </select>
          </label>

          <label className="font-semibold">
            % Conversion:
            <select
              value={preferences.percentageOffsetRule}
              onChange={(e) =>
                void updatePrefs({
                  percentageOffsetRule: e.target.value as typeof preferences.percentageOffsetRule,
                })
              }
              className="ml-2 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="multiply-9.5">CGPA × 9.5 (CBSE/UGC common)</option>
              <option value="multiply-10">CGPA × 10</option>
              <option value="subtract-0.5-x10">(CGPA − 0.5) × 10</option>
              <option value="multiply-25">GPA × 25 (4.0 scale)</option>
            </select>
          </label>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void addSemester()}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-xs font-bold text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" /> Add Semester
          </button>
          <button
            type="button"
            onClick={() => void handleExportPdf()}
            disabled={semesters.length === 0}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-300 px-4 text-xs font-semibold hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700"
          >
            <Download className="h-4 w-4" /> Export PDF
          </button>
        </div>
      </section>

      {/* Summary & Target Predictor */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="sk-card p-5 lg:col-span-5">
          <p className="text-xs font-semibold text-slate-500 uppercase">Academic Summary</p>
          <div className="mt-3 flex items-baseline gap-4">
            <span className="text-4xl font-extrabold text-indigo-600 dark:text-indigo-400">
              {cgpa.gpa.toFixed(2)}
            </span>
            <span className="text-sm text-slate-500">
              / {maxScalePoints.toFixed(1)} · ~
              {convertCgpaToPercentage(cgpa.gpa, preferences.percentageOffsetRule)}%
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Total Credits: <strong>{cgpa.totalCredits}</strong> · Weighted Points:{' '}
            <strong>{cgpa.totalWeightedPoints.toFixed(2)}</strong>
          </p>

          {chartData.length > 0 && (
            <div className="mt-5">
              <AccessibleBarChart data={chartData} height={110} />
            </div>
          )}
        </div>

        <div className="sk-card p-5 lg:col-span-7">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <Target className="h-4 w-4 text-indigo-500" />
            Target CGPA Predictor
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Desired CGPA</label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={maxScalePoints}
                value={targetCgpa}
                onChange={(e) => setTargetCgpa(Number(e.target.value))}
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Remaining Credits</label>
              <input
                type="number"
                min={1}
                value={upcomingCredits}
                onChange={(e) => setUpcomingCredits(Number(e.target.value))}
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700"
              />
            </div>
          </div>
          <div
            className={`mt-4 rounded-xl p-3.5 text-sm font-medium ${
              targetPrediction.feasible
                ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'
                : 'bg-red-50 text-red-900 dark:bg-red-950/40 dark:text-red-200'
            }`}
          >
            {targetPrediction.message}
          </div>
        </div>
      </div>

      {/* Semesters List */}
      {semesters.length === 0 ? (
        <EmptyState
          icon={<Plus className="h-7 w-7" />}
          title="No semesters added yet"
          description="Add your first semester to compute credit-weighted SGPA and cumulative CGPA."
          actionLabel="Add Semester 1"
          onAction={() => void addSemester()}
        />
      ) : (
        <div className="space-y-4">
          {semesters.map((sem) => {
            const sgpa = calculateGPA(sem.courses);
            return (
              <section key={sem.id} className="sk-card p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <input
                      value={sem.name}
                      onChange={async (e) => {
                        await db.semesters.put({ ...sem, name: e.target.value });
                        await loadSemesters();
                      }}
                      className="text-base font-extrabold bg-transparent outline-none"
                    />
                    <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                      SGPA: {sgpa.gpa.toFixed(2)} ({sgpa.totalCredits} cr)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void addCourse(sem)}
                      className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-slate-200 px-3 text-xs font-semibold hover:bg-slate-100 dark:border-slate-800"
                    >
                      <Plus className="h-3.5 w-3.5" /> Course
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteSemester(sem.id)}
                      aria-label={`Delete ${sem.name}`}
                      className="text-slate-400 hover:text-red-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 space-y-2">
                  {sem.courses.map((course) => (
                    <div key={course.id} className="grid items-center gap-2 sm:grid-cols-12">
                      <input
                        value={course.name}
                        onChange={(e) => void updateCourse(sem, course.id, { name: e.target.value })}
                        placeholder="Course name"
                        className="min-h-10 rounded-xl border border-slate-200 bg-transparent px-3 text-sm dark:border-slate-800 sm:col-span-5"
                      />
                      <input
                        type="number"
                        step="0.5"
                        min={0}
                        value={course.credits}
                        onChange={(e) =>
                          void updateCourse(sem, course.id, { credits: Number(e.target.value) || 0 })
                        }
                        aria-label="Credits"
                        className="min-h-10 rounded-xl border border-slate-200 bg-transparent px-3 text-sm dark:border-slate-800 sm:col-span-2"
                      />
                      <select
                        value={course.letterGrade || ''}
                        onChange={(e) => {
                          const found = preferences.gradeScale.find((g) => g.letter === e.target.value);
                          void updateCourse(sem, course.id, {
                            letterGrade: e.target.value,
                            gradePoints: found ? found.points : course.gradePoints,
                          });
                        }}
                        className="min-h-10 rounded-xl border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-800 dark:bg-slate-900 sm:col-span-2"
                      >
                        <option value="">Custom</option>
                        {preferences.gradeScale.map((g) => (
                          <option key={g.letter} value={g.letter}>
                            {g.letter} ({g.points})
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        step="0.1"
                        min={0}
                        max={maxScalePoints}
                        value={course.gradePoints}
                        onChange={(e) =>
                          void updateCourse(sem, course.id, {
                            gradePoints: Number(e.target.value) || 0,
                            letterGrade: '',
                          })
                        }
                        aria-label="Grade points"
                        className="min-h-10 rounded-xl border border-slate-200 bg-transparent px-3 text-sm dark:border-slate-800 sm:col-span-2"
                      />
                      <button
                        type="button"
                        onClick={() => void removeCourse(sem, course.id)}
                        aria-label="Remove course"
                        className="flex min-h-10 items-center justify-center rounded-xl text-slate-400 hover:text-red-500 sm:col-span-1"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};
