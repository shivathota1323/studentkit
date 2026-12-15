import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  addDays,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import {
  AlertTriangle,
  Calendar as CalendarIcon,
  Check,
  Download,
  Play,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { SUBJECT_COLORS } from '@/constants/tools';
import { db, deleteSubjectSafely } from '@/db/database';
import { useApp } from '@/context/AppContext';
import type { StudyTask, Subject, Subtask, TaskPriority, TaskRecurrence, TimetableSlot } from '@/types';
import { exportTasksToICS, scheduleStudyTasks } from '@/utils/scheduler';
import { downloadTextFile } from '@/utils/backup';
import { ToolMini3D } from '@/components/three/ToolMini3D';
import { EmptyState } from '@/components/common/CommonUI';
import { playSubtleTone } from '@/utils/sound';

type PlannerView = 'daily' | 'weekly' | 'monthly' | 'timetable';

export const StudyPlannerPage: React.FC = () => {
  const { preferences, updatePrefs, recordToolVisit, pushToast, confirm, startTimer } = useApp();
  const navigate = useNavigate();

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [timetable, setTimetable] = useState<TimetableSlot[]>([]);
  const [view, setView] = useState<PlannerView>('daily');
  const [selectedDate, setSelectedDate] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [search, setSearch] = useState('');
  const [filterPriority, setFilterPriority] = useState<'all' | TaskPriority>('all');
  const [showCompleted, setShowCompleted] = useState(true);
  const [scheduleWarning, setScheduleWarning] = useState<string | null>(null);

  // New subject form
  const [newSubName, setNewSubName] = useState('');
  const [newSubColor, setNewSubColor] = useState(SUBJECT_COLORS[0]);

  // New task form
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskSubjectId, setTaskSubjectId] = useState('');
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('medium');
  const [taskDueDate, setTaskDueDate] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [taskEstMin, setTaskEstMin] = useState(45);
  const [taskRecurrence, setTaskRecurrence] = useState<TaskRecurrence>('none');
  const [subtaskDraft, setSubtaskDraft] = useState('');

  // Timetable form
  const [ttSubjectId, setTtSubjectId] = useState('');
  const [ttTitle, setTtTitle] = useState('');
  const [ttDay, setTtDay] = useState(1);
  const [ttStart, setTtStart] = useState('09:00');
  const [ttEnd, setTtEnd] = useState('10:00');

  const loadAll = async () => {
    const [s, t, tt] = await Promise.all([
      db.subjects.toArray(),
      db.tasks.toArray(),
      db.timetable.toArray(),
    ]);
    setSubjects(s);
    setTasks(t);
    setTimetable(tt);
  };

  useEffect(() => {
    void recordToolVisit('planner', 'Managing Study Planner');
    void loadAll();
  }, [recordToolVisit]);

  const todayKey = format(new Date(), 'yyyy-MM-dd');

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks
      .filter((t) => {
        if (!showCompleted && t.completed) return false;
        if (filterPriority !== 'all' && t.priority !== filterPriority) return false;
        if (q && !t.title.toLowerCase().includes(q) && !(t.description || '').toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return Number(a.completed) - Number(b.completed);
        return a.dueDate.localeCompare(b.dueDate);
      });
  }, [tasks, showCompleted, filterPriority, search]);

  const completedCount = tasks.filter((t) => t.completed).length;
  const completionPct = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  const addSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubName.trim()) return;
    const now = new Date().toISOString();
    const subject: Subject = {
      id: crypto.randomUUID(),
      name: newSubName.trim(),
      color: newSubColor,
      targetAttendance: preferences.defaultAttendanceTarget,
      createdAt: now,
      updatedAt: now,
    };
    await db.subjects.put(subject);
    setNewSubName('');
    await loadAll();
    pushToast({ title: `Added subject "${subject.name}"`, variant: 'success' });
  };

  const handleDeleteSubject = async (sub: Subject) => {
    const ok = await confirm({
      title: `Delete "${sub.name}"?`,
      description: 'Tasks and exams linked to this subject will remain intact without a subject tag.',
      confirmLabel: 'Delete Subject',
      destructive: true,
    });
    if (!ok) return;
    await deleteSubjectSafely(sub.id);
    await loadAll();
    pushToast({ title: `Deleted subject "${sub.name}"`, variant: 'info' });
  };

  const addTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    const now = new Date().toISOString();
    const subtasks: Subtask[] = subtaskDraft
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((title) => ({ id: crypto.randomUUID(), title, completed: false }));

    const task: StudyTask = {
      id: crypto.randomUUID(),
      title: taskTitle.trim(),
      description: taskDesc.trim() || undefined,
      subjectId: taskSubjectId || undefined,
      priority: taskPriority,
      dueDate: taskDueDate,
      scheduledDate: taskDueDate,
      estimatedMinutes: Math.max(10, Number(taskEstMin) || 30),
      completed: false,
      recurrence: taskRecurrence,
      subtasks,
      createdAt: now,
      updatedAt: now,
    };
    await db.tasks.put(task);
    setTaskTitle('');
    setTaskDesc('');
    setSubtaskDraft('');
    await loadAll();
    pushToast({ title: 'Study task created', variant: 'success' });
  };

  const toggleTaskComplete = async (task: StudyTask) => {
    const now = new Date().toISOString();
    const nextCompleted = !task.completed;
    await db.tasks.put({
      ...task,
      completed: nextCompleted,
      completedAt: nextCompleted ? now : undefined,
      updatedAt: now,
    });

    // Spawn next recurrence instance when completing a recurring task
    if (nextCompleted && task.recurrence !== 'none') {
      const nextDate = format(
        addDays(new Date(task.dueDate), task.recurrence === 'daily' ? 1 : 7),
        'yyyy-MM-dd',
      );
      await db.tasks.put({
        ...task,
        id: crypto.randomUUID(),
        dueDate: nextDate,
        scheduledDate: nextDate,
        completed: false,
        completedAt: undefined,
        subtasks: task.subtasks.map((s) => ({ ...s, completed: false })),
        createdAt: now,
        updatedAt: now,
      });
    }

    if (nextCompleted && preferences.soundEnabled) {
      playSubtleTone('complete', preferences.soundVolume);
    }
    await loadAll();
  };

  const toggleSubtask = async (task: StudyTask, subtaskId: string) => {
    const updated: StudyTask = {
      ...task,
      subtasks: task.subtasks.map((s) =>
        s.id === subtaskId ? { ...s, completed: !s.completed } : s,
      ),
      updatedAt: new Date().toISOString(),
    };
    await db.tasks.put(updated);
    await loadAll();
  };

  const deleteTask = async (task: StudyTask) => {
    await db.tasks.delete(task.id);
    await loadAll();
    pushToast({
      title: `Deleted "${task.title}"`,
      variant: 'info',
      undoAction: async () => {
        await db.tasks.put(task);
        await loadAll();
      },
    });
  };

  const handleSmartSchedule = async () => {
    const res = scheduleStudyTasks(
      tasks,
      timetable,
      Math.max(30, preferences.availableStudyHoursPerDay * 60),
    );
    await db.tasks.bulkPut(res.scheduledTasks);
    setScheduleWarning(res.insufficientTimeWarning);
    await loadAll();
    pushToast({
      title: 'Tasks scheduled into available slots',
      variant: res.insufficientTimeWarning ? 'warning' : 'success',
    });
  };

  const handleRescheduleOverdue = async () => {
    const overdue = tasks.filter((t) => !t.completed && t.dueDate < todayKey);
    if (overdue.length === 0) {
      pushToast({ title: 'No overdue tasks to reschedule', variant: 'info' });
      return;
    }
    const updated = overdue.map((t) => ({
      ...t,
      scheduledDate: todayKey,
      dueDate: todayKey,
      updatedAt: new Date().toISOString(),
    }));
    await db.tasks.bulkPut(updated);
    await loadAll();
    pushToast({ title: `Rescheduled ${updated.length} overdue tasks to today`, variant: 'success' });
  };

  const addTimetableSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ttTitle.trim() && !ttSubjectId) return;
    const sub = subjects.find((s) => s.id === ttSubjectId);
    await db.timetable.put({
      id: crypto.randomUUID(),
      subjectId: ttSubjectId,
      title: ttTitle.trim() || sub?.name || 'Class',
      dayOfWeek: ttDay,
      startTime: ttStart,
      endTime: ttEnd,
    });
    setTtTitle('');
    await loadAll();
  };

  const weekDays = useMemo(() => {
    const start = startOfWeek(new Date(selectedDate), { weekStartsOn: preferences.weekStartsOn });
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, [selectedDate, preferences.weekStartsOn]);

  const monthDays = useMemo(() => {
    const cur = new Date(selectedDate);
    return eachDayOfInterval({
      start: startOfWeek(startOfMonth(cur), { weekStartsOn: preferences.weekStartsOn }),
      end: endOfWeek(endOfMonth(cur), { weekStartsOn: preferences.weekStartsOn }),
    });
  }, [selectedDate, preferences.weekStartsOn]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Smart Study Planner</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Subjects, timetable, deadlines, smart time-slot scheduling, and ICS calendar export.
          </p>
        </div>
        <ToolMini3D
          toolId="planner"
          metricLabel="Task Completion"
          metricValue={`${completedCount} / ${tasks.length} tasks (${completionPct}%)`}
          progressPercent={completionPct}
        />
      </div>

      {scheduleWarning && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <span>{scheduleWarning}</span>
        </div>
      )}

      {/* Shared Subjects Bar */}
      <section className="sk-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold">Shared Subjects (Synced across Planner, Exams, Focus & Attendance)</h2>
          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="avail-hrs" className="font-medium text-slate-500">
              Daily study hours:
            </label>
            <input
              id="avail-hrs"
              type="number"
              min={1}
              max={16}
              value={preferences.availableStudyHoursPerDay}
              onChange={(e) =>
                void updatePrefs({ availableStudyHoursPerDay: Math.max(1, Number(e.target.value) || 4) })
              }
              className="w-16 rounded-lg border border-slate-300 bg-transparent px-2 py-1 text-center font-bold dark:border-slate-700"
            />
          </div>
        </div>

        <form onSubmit={addSubject} className="mt-3 flex flex-wrap items-center gap-2">
          <input
            value={newSubName}
            onChange={(e) => setNewSubName(e.target.value)}
            placeholder="New subject (e.g., Linear Algebra)"
            className="min-h-11 flex-1 rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm dark:border-slate-700"
          />
          <div className="flex items-center gap-1">
            {SUBJECT_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Select color ${c}`}
                onClick={() => setNewSubColor(c)}
                className={`h-7 w-7 rounded-full border-2 ${
                  newSubColor === c ? 'border-slate-900 dark:border-white scale-110' : 'border-transparent'
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
          <button
            type="submit"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-xs font-bold text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" /> Add Subject
          </button>
        </form>

        {subjects.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {subjects.map((sub) => (
              <span
                key={sub.id}
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-3 py-1 text-xs font-semibold dark:border-slate-800"
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: sub.color }} />
                {sub.name}
                <button
                  type="button"
                  onClick={() => void handleDeleteSubject(sub)}
                  aria-label={`Delete subject ${sub.name}`}
                  className="text-slate-400 hover:text-red-500"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Add Task Form */}
        <section className="sk-card p-5 lg:col-span-4">
          <h2 className="text-base font-bold">Add Study Task</h2>
          <form onSubmit={addTask} className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Title</label>
              <input
                required
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="Revise Chapter 4 notes"
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm dark:border-slate-700"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-semibold">Subject</label>
                <select
                  value={taskSubjectId}
                  onChange={(e) => setTaskSubjectId(e.target.value)}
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
                <label className="mb-1 block text-xs font-semibold">Priority</label>
                <select
                  value={taskPriority}
                  onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-semibold">Due Date</label>
                <input
                  type="date"
                  value={taskDueDate}
                  onChange={(e) => setTaskDueDate(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Est. Minutes</label>
                <input
                  type="number"
                  min={10}
                  max={480}
                  value={taskEstMin}
                  onChange={(e) => setTaskEstMin(Number(e.target.value))}
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">Recurrence</label>
              <select
                value={taskRecurrence}
                onChange={(e) => setTaskRecurrence(e.target.value as TaskRecurrence)}
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="none">One-time</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">Subtasks (comma-separated)</label>
              <input
                value={subtaskDraft}
                onChange={(e) => setSubtaskDraft(e.target.value)}
                placeholder="Read summary, Solve 10 problems"
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">Notes</label>
              <textarea
                rows={2}
                value={taskDesc}
                onChange={(e) => setTaskDesc(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-transparent p-2.5 text-sm dark:border-slate-700"
              />
            </div>

            <button
              type="submit"
              className="min-h-11 w-full rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white hover:bg-indigo-700"
            >
              Add Task
            </button>
          </form>
        </section>

        {/* Views & Task List */}
        <section className="space-y-4 lg:col-span-8">
          <div className="sk-card flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex flex-wrap gap-1.5">
              {(['daily', 'weekly', 'monthly', 'timetable'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setView(v)}
                  className={`min-h-10 rounded-xl px-3.5 text-xs font-bold capitalize ${
                    view === v
                      ? 'bg-indigo-600 text-white'
                      : 'border border-slate-200 hover:bg-slate-100 dark:border-slate-800 dark:hover:bg-slate-800'
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleSmartSchedule()}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-teal-600 px-3 text-xs font-bold text-white hover:bg-teal-700"
              >
                <Sparkles className="h-3.5 w-3.5" /> Auto-Schedule
              </button>
              <button
                type="button"
                onClick={() => void handleRescheduleOverdue()}
                className="min-h-10 rounded-xl border border-slate-200 px-3 text-xs font-semibold hover:bg-slate-100 dark:border-slate-800 dark:hover:bg-slate-800"
              >
                Reschedule Overdue
              </button>
              <button
                type="button"
                onClick={() => downloadTextFile('studentkit-schedule.ics', exportTasksToICS(tasks), 'text/calendar')}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-semibold hover:bg-slate-100 dark:border-slate-800 dark:hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" /> Export ICS
              </button>
            </div>
          </div>

          {/* Search & Filters */}
          {view !== 'timetable' && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search tasks..."
                className="min-h-10 flex-1 rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm dark:border-slate-700"
              />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="min-h-10 rounded-xl border border-slate-300 bg-transparent px-3 text-xs dark:border-slate-700"
              />
              <select
                value={filterPriority}
                onChange={(e) => setFilterPriority(e.target.value as 'all' | TaskPriority)}
                className="min-h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="all">All Priorities</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
              <label className="flex items-center gap-1.5 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={showCompleted}
                  onChange={(e) => setShowCompleted(e.target.checked)}
                />
                Show completed
              </label>
            </div>
          )}

          {view === 'daily' && (
            <div className="space-y-3">
              {filteredTasks.length === 0 ? (
                <EmptyState
                  icon={<CalendarIcon className="h-7 w-7" />}
                  title="No study tasks yet"
                  description="Add a task on the left or generate a revision plan from Exam Countdown."
                />
              ) : (
                filteredTasks.map((task) => {
                  const sub = subjects.find((s) => s.id === task.subjectId);
                  const isOverdue = !task.completed && task.dueDate < todayKey;
                  return (
                    <div key={task.id} className="sk-card p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-3">
                          <button
                            type="button"
                            onClick={() => void toggleTaskComplete(task)}
                            aria-label={task.completed ? 'Mark incomplete' : 'Mark complete'}
                            className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 ${
                              task.completed
                                ? 'border-emerald-500 bg-emerald-500 text-white'
                                : 'border-slate-300 dark:border-slate-600'
                            }`}
                          >
                            {task.completed && <Check className="h-3.5 w-3.5" />}
                          </button>
                          <div className="min-w-0">
                            <p className={`text-sm font-bold ${task.completed ? 'line-through opacity-55' : ''}`}>
                              {task.title}
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                              {sub && (
                                <span
                                  className="rounded-full px-2 py-0.5 font-semibold text-white"
                                  style={{ backgroundColor: sub.color }}
                                >
                                  {sub.name}
                                </span>
                              )}
                              <span
                                className={`rounded-md px-2 py-0.5 font-semibold ${
                                  isOverdue
                                    ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                                }`}
                              >
                                {isOverdue ? `Overdue (${task.dueDate})` : `Due ${task.dueDate}`}
                              </span>
                              <span className="text-slate-500">{task.estimatedMinutes} min</span>
                              <span className="uppercase text-slate-400">{task.priority}</span>
                            </div>
                            {task.description && (
                              <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">{task.description}</p>
                            )}
                            {task.subtasks.length > 0 && (
                              <ul className="mt-2 space-y-1">
                                {task.subtasks.map((st) => (
                                  <li key={st.id} className="flex items-center gap-2 text-xs">
                                    <input
                                      type="checkbox"
                                      checked={st.completed}
                                      onChange={() => void toggleSubtask(task, st.id)}
                                    />
                                    <span className={st.completed ? 'line-through opacity-60' : ''}>
                                      {st.title}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          {!task.completed && (
                            <button
                              type="button"
                              onClick={() => {
                                startTimer({
                                  mode: 'focus',
                                  durationMinutes: Math.min(90, Math.max(15, task.estimatedMinutes)),
                                  subjectId: task.subjectId,
                                  taskId: task.id,
                                });
                                navigate('/tools/focus');
                              }}
                              title="Start focus session for this task"
                              className="flex min-h-9 items-center gap-1 rounded-lg bg-emerald-50 px-2.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300"
                            >
                              <Play className="h-3.5 w-3.5" /> Focus
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void deleteTask(task)}
                            aria-label={`Delete task ${task.title}`}
                            className="flex min-h-9 min-w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {view === 'weekly' && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
              {weekDays.map((day) => {
                const key = format(day, 'yyyy-MM-dd');
                const dayTasks = filteredTasks.filter((t) => (t.scheduledDate || t.dueDate) === key);
                return (
                  <div key={key} className="sk-card p-3">
                    <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                      {format(day, 'EEE d')}
                    </p>
                    <div className="mt-2 space-y-1.5">
                      {dayTasks.length === 0 ? (
                        <p className="text-[11px] text-slate-400">Free</p>
                      ) : (
                        dayTasks.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => void toggleTaskComplete(t)}
                            className={`w-full rounded-lg border p-2 text-left text-xs ${
                              t.completed
                                ? 'border-emerald-200 bg-emerald-50/50 line-through opacity-60 dark:border-emerald-900 dark:bg-emerald-950/30'
                                : 'border-slate-200 dark:border-slate-800'
                            }`}
                          >
                            <p className="font-semibold">{t.title}</p>
                            <p className="text-[10px] text-slate-500">{t.estimatedMinutes}m</p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {view === 'monthly' && (
            <div className="sk-card p-4">
              <p className="mb-3 text-sm font-bold">{format(new Date(selectedDate), 'MMMM yyyy')}</p>
              <div className="grid grid-cols-7 gap-1.5 text-center text-xs">
                {monthDays.map((day) => {
                  const key = format(day, 'yyyy-MM-dd');
                  const count = filteredTasks.filter((t) => (t.scheduledDate || t.dueDate) === key).length;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setSelectedDate(key);
                        setView('daily');
                      }}
                      className={`min-h-14 rounded-xl border p-1.5 text-left transition ${
                        key === selectedDate
                          ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/50'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <span className="text-[11px] font-bold">{format(day, 'd')}</span>
                      {count > 0 && (
                        <span className="mt-1 block rounded bg-indigo-600 px-1 py-0.5 text-[10px] font-bold text-white">
                          {count} task{count > 1 ? 's' : ''}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {view === 'timetable' && (
            <div className="sk-card space-y-4 p-5">
              <h2 className="text-base font-bold">Weekly Class Timetable</h2>
              <form onSubmit={addTimetableSlot} className="grid gap-2.5 sm:grid-cols-5">
                <select
                  value={ttSubjectId}
                  onChange={(e) => setTtSubjectId(e.target.value)}
                  className="min-h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="">Select subject</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <input
                  value={ttTitle}
                  onChange={(e) => setTtTitle(e.target.value)}
                  placeholder="Lecture / Lab name"
                  className="min-h-10 rounded-xl border border-slate-300 bg-transparent px-3 text-xs dark:border-slate-700"
                />
                <select
                  value={ttDay}
                  onChange={(e) => setTtDay(Number(e.target.value))}
                  className="min-h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, idx) => (
                    <option key={d} value={idx}>
                      {d}
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-1">
                  <input
                    type="time"
                    value={ttStart}
                    onChange={(e) => setTtStart(e.target.value)}
                    className="min-h-10 w-full rounded-xl border border-slate-300 bg-transparent px-2 text-xs dark:border-slate-700"
                  />
                  <input
                    type="time"
                    value={ttEnd}
                    onChange={(e) => setTtEnd(e.target.value)}
                    className="min-h-10 w-full rounded-xl border border-slate-300 bg-transparent px-2 text-xs dark:border-slate-700"
                  />
                </div>
                <button
                  type="submit"
                  className="min-h-10 rounded-xl bg-indigo-600 px-3 text-xs font-bold text-white"
                >
                  Add Class
                </button>
              </form>

              {timetable.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Add your class schedule so Auto-Schedule avoids overlapping study sessions with lectures.
                </p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {timetable.map((slot) => (
                    <div
                      key={slot.id}
                      className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800"
                    >
                      <div>
                        <p className="font-bold">{slot.title}</p>
                        <p className="text-slate-500">
                          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][slot.dayOfWeek]} · {slot.startTime}–
                          {slot.endTime}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await db.timetable.delete(slot.id);
                          await loadAll();
                        }}
                        className="text-slate-400 hover:text-red-500"
                        aria-label="Remove class"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
