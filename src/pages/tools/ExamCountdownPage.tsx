import React, { useEffect, useMemo, useState } from 'react';
import { CalendarPlus, Check, Clock, Plus, Sparkles, Trash2 } from 'lucide-react';
import { db } from '@/db/database';
import { useApp } from '@/context/AppContext';
import type { Exam, ExamImportance, StudyTask, Subject, SyllabusTopic } from '@/types';
import { generateRevisionPlan, getExamCountdownParts, type PlannedRevisionTask } from '@/utils/scheduler';
import { ToolMini3D } from '@/components/three/ToolMini3D';
import { EmptyState } from '@/components/common/CommonUI';

export const ExamCountdownPage: React.FC = () => {
  const { recordToolVisit, pushToast, confirm } = useApp();
  const [exams, setExams] = useState<Exam[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [nowTick, setNowTick] = useState(() => new Date());

  // Form state
  const [name, setName] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [dateTime, setDateTime] = useState(() => {
    const d = new Date(Date.now() + 7 * 86400000);
    return d.toISOString().slice(0, 16);
  });
  const [location, setLocation] = useState('');
  const [importance, setImportance] = useState<ExamImportance>('high');
  const [topicsInput, setTopicsInput] = useState('');

  // Revision planner preview state
  const [planExam, setPlanExam] = useState<Exam | null>(null);
  const [availHours, setAvailHours] = useState(3);
  const [prepPercent, setPrepPercent] = useState(20);
  const [preferredDays, setPreferredDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [previewPlan, setPreviewPlan] = useState<PlannedRevisionTask[]>([]);
  const [planWarning, setPlanWarning] = useState<string | null>(null);

  const loadData = async () => {
    const [e, s] = await Promise.all([db.exams.toArray(), db.subjects.toArray()]);
    setExams(e.sort((a, b) => a.examDateTime.localeCompare(b.examDateTime)));
    setSubjects(s);
  };

  useEffect(() => {
    void recordToolVisit('exams', 'Preparing for Exams');
    void loadData();
    const t = window.setInterval(() => setNowTick(new Date()), 30000);
    return () => window.clearInterval(t);
  }, [recordToolVisit]);

  const addExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const topics: SyllabusTopic[] = topicsInput
      .split(/\r?\n|,/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map((title) => ({
        id: crypto.randomUUID(),
        title,
        difficulty: 'medium',
        completed: false,
        estimatedHours: 1.5,
      }));

    const now = new Date().toISOString();
    await db.exams.put({
      id: crypto.randomUUID(),
      name: name.trim(),
      subjectId: subjectId || undefined,
      examDateTime: dateTime,
      location: location.trim() || undefined,
      importance,
      dailyStudyGoalMinutes: 90,
      topics,
      createdAt: now,
      updatedAt: now,
    });

    setName('');
    setLocation('');
    setTopicsInput('');
    await loadData();
    pushToast({ title: 'Exam added to countdown', variant: 'success' });
  };

  const toggleTopic = async (exam: Exam, topicId: string) => {
    const updated: Exam = {
      ...exam,
      topics: exam.topics.map((t) => (t.id === topicId ? { ...t, completed: !t.completed } : t)),
      updatedAt: new Date().toISOString(),
    };
    await db.exams.put(updated);
    await loadData();
  };

  const cycleTopicDifficulty = async (exam: Exam, topicId: string) => {
    const nextMap = { easy: 'medium', medium: 'hard', hard: 'easy' } as const;
    const updated: Exam = {
      ...exam,
      topics: exam.topics.map((t) =>
        t.id === topicId ? { ...t, difficulty: nextMap[t.difficulty] } : t,
      ),
      updatedAt: new Date().toISOString(),
    };
    await db.exams.put(updated);
    await loadData();
  };

  const deleteExam = async (exam: Exam) => {
    const ok = await confirm({
      title: `Delete "${exam.name}"?`,
      description: 'This will remove the exam and its syllabus topics.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    await db.exams.delete(exam.id);
    await loadData();
  };

  const openGenerator = (exam: Exam) => {
    setPlanExam(exam);
    const done = exam.topics.filter((t) => t.completed).length;
    const pct = exam.topics.length > 0 ? Math.round((done / exam.topics.length) * 100) : 0;
    setPrepPercent(pct);
    const res = generateRevisionPlan({
      exam,
      availableHoursPerDay: availHours,
      preferredDaysOfWeek: preferredDays,
      currentPrepPercent: pct,
    });
    setPreviewPlan(res.items);
    setPlanWarning(res.warning);
  };

  const regeneratePreview = () => {
    if (!planExam) return;
    const res = generateRevisionPlan({
      exam: planExam,
      availableHoursPerDay: availHours,
      preferredDaysOfWeek: preferredDays,
      currentPrepPercent: prepPercent,
    });
    setPreviewPlan(res.items);
    setPlanWarning(res.warning);
  };

  const applyPlanToPlanner = async () => {
    if (!planExam) return;
    // Duplicate-safe: remove previous auto-generated tasks for this exam before inserting
    await db.tasks.where('examId').equals(planExam.id).delete();
    const now = new Date().toISOString();
    const newTasks: StudyTask[] = previewPlan.map((item) => ({
      id: crypto.randomUUID(),
      title: item.title,
      subjectId: planExam.subjectId,
      priority: item.priority,
      dueDate: item.date,
      scheduledDate: item.date,
      estimatedMinutes: item.estimatedMinutes,
      completed: false,
      recurrence: 'none',
      subtasks: [],
      examId: planExam.id,
      createdAt: now,
      updatedAt: now,
    }));
    await db.tasks.bulkPut(newTasks);
    setPlanExam(null);
    pushToast({
      title: `Added ${newTasks.length} revision tasks to Study Planner`,
      variant: 'success',
    });
  };

  const upcoming = useMemo(
    () => exams.filter((e) => !getExamCountdownParts(e.examDateTime, nowTick).isPast),
    [exams, nowTick],
  );
  const completed = useMemo(
    () => exams.filter((e) => getExamCountdownParts(e.examDateTime, nowTick).isPast),
    [exams, nowTick],
  );

  const nextExam = upcoming[0];
  const nextCountdown = nextExam ? getExamCountdownParts(nextExam.examDateTime, nowTick) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">
            Exam Countdown & Revision Planner
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Track live countdowns, syllabus completion, and generate smart duplicate-safe revision schedules.
          </p>
        </div>
        <ToolMini3D
          toolId="exams"
          metricLabel={nextExam ? `Next: ${nextExam.name}` : 'Upcoming Exams'}
          metricValue={nextCountdown ? `${nextCountdown.label} left` : 'No upcoming exams'}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="sk-card p-5 lg:col-span-4">
          <h2 className="text-base font-bold">Add Exam</h2>
          <form onSubmit={addExam} className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Exam Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Operating Systems Final"
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm dark:border-slate-700"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-semibold">Subject</label>
                <select
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="">General</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Importance</label>
                <select
                  value={importance}
                  onChange={(e) => setImportance(e.target.value as ExamImportance)}
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="critical">Critical</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">Date & Time</label>
              <input
                required
                type="datetime-local"
                value={dateTime}
                onChange={(e) => setDateTime(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm dark:border-slate-700"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">Location / Hall (optional)</label>
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Room 304 / Online"
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm dark:border-slate-700"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">
                Syllabus Topics (one per line or comma-separated)
              </label>
              <textarea
                rows={4}
                value={topicsInput}
                onChange={(e) => setTopicsInput(e.target.value)}
                placeholder={'Process Scheduling\nDeadlocks\nVirtual Memory\nFile Systems'}
                className="w-full rounded-xl border border-slate-300 bg-transparent p-3 text-sm dark:border-slate-700"
              />
            </div>

            <button
              type="submit"
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 text-sm font-bold text-white hover:bg-sky-700"
            >
              <Plus className="h-4 w-4" /> Save Exam
            </button>
          </form>
        </section>

        <section className="space-y-4 lg:col-span-8">
          {upcoming.length === 0 ? (
            <EmptyState
              icon={<Clock className="h-7 w-7" />}
              title="No exams added yet"
              description="Add your first exam and syllabus topics to get a live countdown and daily revision schedule."
            />
          ) : (
            upcoming.map((exam) => {
              const cd = getExamCountdownParts(exam.examDateTime, nowTick);
              const done = exam.topics.filter((t) => t.completed).length;
              const pct = exam.topics.length > 0 ? Math.round((done / exam.topics.length) * 100) : 0;
              return (
                <div key={exam.id} className="sk-card p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-lg font-extrabold">{exam.name}</h3>
                        <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-sky-800 dark:bg-sky-950/60 dark:text-sky-300">
                          {exam.importance}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {new Date(exam.examDateTime).toLocaleString()}
                        {exam.location ? ` · ${exam.location}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="rounded-xl bg-slate-900 px-3.5 py-2 text-center text-white dark:bg-slate-800">
                        <p className="text-lg font-extrabold">{cd.label}</p>
                        <p className="text-[10px] text-slate-300">remaining</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openGenerator(exam)}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 text-xs font-bold text-white hover:bg-indigo-700"
                      >
                        <Sparkles className="h-3.5 w-3.5" /> Revision Plan
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteExam(exam)}
                        aria-label={`Delete ${exam.name}`}
                        className="flex min-h-10 min-w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {exam.topics.length > 0 && (
                    <div className="mt-4">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span>Syllabus Preparation</span>
                        <span>
                          {done}/{exam.topics.length} ({pct}%)
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                        <div className="h-full bg-sky-500 transition-all" style={{ width: `${pct}%` }} />
                      </div>
                      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                        {exam.topics.map((topic) => (
                          <li
                            key={topic.id}
                            className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-800"
                          >
                            <button
                              type="button"
                              onClick={() => void toggleTopic(exam, topic.id)}
                              className="flex items-center gap-2 text-left"
                            >
                              <span
                                className={`flex h-4 w-4 items-center justify-center rounded border ${
                                  topic.completed
                                    ? 'border-emerald-500 bg-emerald-500 text-white'
                                    : 'border-slate-400'
                                }`}
                              >
                                {topic.completed && <Check className="h-3 w-3" />}
                              </span>
                              <span className={topic.completed ? 'line-through opacity-55' : ''}>
                                {topic.title}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void cycleTopicDifficulty(exam, topic.id)}
                              className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase dark:bg-slate-800"
                            >
                              {topic.difficulty}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })
          )}

          {completed.length > 0 && (
            <div className="sk-card p-5">
              <h3 className="text-sm font-bold text-slate-500">Past / Completed Exams ({completed.length})</h3>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-500">
                {completed.map((e) => (
                  <li key={e.id} className="flex items-center justify-between">
                    <span>
                      {e.name} — {new Date(e.examDateTime).toLocaleDateString()}
                    </span>
                    <button
                      type="button"
                      onClick={() => void deleteExam(e)}
                      className="text-red-500 hover:underline"
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      {/* Revision Plan Preview Modal */}
      {planExam && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="sk-card max-h-[88dvh] w-full max-w-2xl overflow-y-auto p-6 shadow-2xl">
            <h2 className="text-lg font-bold">Smart Revision Plan — {planExam.name}</h2>
            <p className="mt-1 text-xs text-slate-500">
              Adjust your parameters, preview the daily schedule, and push directly to Study Planner (duplicate-safe).
            </p>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Study hours / day</label>
                <input
                  type="number"
                  min={0.5}
                  max={14}
                  step={0.5}
                  value={availHours}
                  onChange={(e) => setAvailHours(Number(e.target.value) || 2)}
                  className="min-h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Current Prep (%)</label>
                <input
                  type="number"
                  min={0}
                  max={95}
                  value={prepPercent}
                  onChange={(e) => setPrepPercent(Number(e.target.value) || 0)}
                  className="min-h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={regeneratePreview}
                  className="min-h-10 w-full rounded-xl border border-indigo-500 text-xs font-bold text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400"
                >
                  Recalculate Preview
                </button>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, idx) => {
                const active = preferredDays.includes(idx);
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() =>
                      setPreferredDays((prev) =>
                        active ? prev.filter((x) => x !== idx) : [...prev, idx],
                      )
                    }
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                      active ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800'
                    }`}
                  >
                    {d}
                  </button>
                );
              })}
            </div>

            {planWarning && (
              <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                {planWarning}
              </p>
            )}

            <div className="mt-4 space-y-2">
              {previewPlan.map((item, idx) => (
                <div
                  key={item.tempId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-2.5 text-xs dark:border-slate-800"
                >
                  <input
                    value={item.title}
                    onChange={(e) =>
                      setPreviewPlan((prev) =>
                        prev.map((p, i) => (i === idx ? { ...p, title: e.target.value } : p)),
                      )
                    }
                    className="min-w-48 flex-1 bg-transparent font-semibold outline-none"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      type="date"
                      value={item.date}
                      onChange={(e) =>
                        setPreviewPlan((prev) =>
                          prev.map((p, i) => (i === idx ? { ...p, date: e.target.value } : p)),
                        )
                      }
                      className="rounded-lg border border-slate-300 bg-transparent px-2 py-1 dark:border-slate-700"
                    />
                    <span className="w-14 text-right text-slate-500">{item.estimatedMinutes}m</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPlanExam(null)}
                className="min-h-10 rounded-xl border border-slate-300 px-4 text-xs font-semibold dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void applyPlanToPlanner()}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-xs font-bold text-white hover:bg-indigo-700"
              >
                <CalendarPlus className="h-4 w-4" /> Sync to Study Planner
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
