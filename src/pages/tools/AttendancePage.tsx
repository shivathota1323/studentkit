import React, { useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import { Check, Plus, RotateCcw, Sliders, X } from 'lucide-react';
import { SUBJECT_COLORS } from '@/constants/tools';
import { db } from '@/db/database';
import { useApp } from '@/context/AppContext';
import type { AttendanceRecord, AttendanceSubjectStats, Subject } from '@/types';
import { calculateAttendanceStats, simulateAttendanceWhatIf } from '@/utils/attendance';
import { ToolMini3D } from '@/components/three/ToolMini3D';
import { EmptyState, ProgressRing } from '@/components/common/CommonUI';

export const AttendancePage: React.FC = () => {
  const { preferences, recordToolVisit, pushToast } = useApp();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [stats, setStats] = useState<AttendanceSubjectStats[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);

  // Quick add subject
  const [subName, setSubName] = useState('');
  const [initAttended, setInitAttended] = useState(0);
  const [initTotal, setInitTotal] = useState(0);
  const [targetPct, setTargetPct] = useState(preferences.defaultAttendanceTarget);

  // What-if simulator
  const [whatIfSubjectId, setWhatIfSubjectId] = useState('');
  const [simPresent, setSimPresent] = useState(2);
  const [simAbsent, setSimAbsent] = useState(1);

  const loadAll = async () => {
    const [s, st, rec] = await Promise.all([
      db.subjects.toArray(),
      db.attendanceStats.toArray(),
      db.attendanceRecords.toArray(),
    ]);
    setSubjects(s);
    setStats(st);
    setRecords(rec.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    if (!whatIfSubjectId && s[0]) setWhatIfSubjectId(s[0].id);
  };

  useEffect(() => {
    void recordToolVisit('attendance', 'Checking Attendance');
    Promise.all([
      db.subjects.toArray(),
      db.attendanceStats.toArray(),
      db.attendanceRecords.toArray(),
    ]).then(([s, st, rec]) => {
      setSubjects(s);
      setStats(st);
      setRecords(rec.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      if (s[0]) setWhatIfSubjectId((prev) => prev || s[0].id);
    });
  }, [recordToolVisit]);

  const addSubjectWithAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subName.trim()) return;
    const total = Math.max(0, Math.floor(initTotal));
    const attended = Math.min(total, Math.max(0, Math.floor(initAttended)));
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    await db.subjects.put({
      id,
      name: subName.trim(),
      color: SUBJECT_COLORS[subjects.length % SUBJECT_COLORS.length],
      targetAttendance: targetPct,
      createdAt: now,
      updatedAt: now,
    });
    await db.attendanceStats.put({
      subjectId: id,
      attended,
      absent: total - attended,
      total,
      targetPercent: targetPct,
    });
    setSubName('');
    setInitAttended(0);
    setInitTotal(0);
    await loadAll();
    pushToast({ title: `Added "${subName.trim()}" to Attendance`, variant: 'success' });
  };

  const markClass = async (subjectId: string, status: 'present' | 'absent') => {
    const existing = stats.find((s) => s.subjectId === subjectId) ?? {
      subjectId,
      attended: 0,
      absent: 0,
      total: 0,
      targetPercent: preferences.defaultAttendanceTarget,
    };

    const next: AttendanceSubjectStats = {
      ...existing,
      attended: existing.attended + (status === 'present' ? 1 : 0),
      absent: existing.absent + (status === 'absent' ? 1 : 0),
      total: existing.total + 1,
    };
    const rec: AttendanceRecord = {
      id: crypto.randomUUID(),
      subjectId,
      date: format(new Date(), 'yyyy-MM-dd'),
      status,
      createdAt: new Date().toISOString(),
    };
    await db.attendanceStats.put(next);
    await db.attendanceRecords.put(rec);
    await loadAll();
  };

  const undoLastForSubject = async (subjectId: string) => {
    const latest = records.find((r) => r.subjectId === subjectId);
    if (!latest) return;
    const existing = stats.find((s) => s.subjectId === subjectId);
    if (!existing || existing.total <= 0) return;

    await db.attendanceRecords.delete(latest.id);
    await db.attendanceStats.put({
      ...existing,
      attended: Math.max(0, existing.attended - (latest.status === 'present' ? 1 : 0)),
      absent: Math.max(0, existing.absent - (latest.status === 'absent' ? 1 : 0)),
      total: Math.max(0, existing.total - 1),
    });
    await loadAll();
    pushToast({ title: 'Undid last attendance entry', variant: 'info' });
  };

  const updateDirectCounts = async (
    subjectId: string,
    attendedRaw: number,
    totalRaw: number,
    targetRaw: number,
  ) => {
    const total = Math.max(0, Math.floor(totalRaw));
    const attended = Math.min(total, Math.max(0, Math.floor(attendedRaw)));
    await db.attendanceStats.put({
      subjectId,
      attended,
      absent: total - attended,
      total,
      targetPercent: Math.min(100, Math.max(1, targetRaw || 75)),
    });
    await loadAll();
  };

  const overall = useMemo(() => {
    const totalPresent = stats.reduce((s, a) => s + a.attended, 0);
    const totalClasses = stats.reduce((s, a) => s + a.total, 0);
    return calculateAttendanceStats(totalPresent, totalClasses, preferences.defaultAttendanceTarget);
  }, [stats, preferences.defaultAttendanceTarget]);

  const whatIfSubjectStat = stats.find((s) => s.subjectId === whatIfSubjectId);
  const whatIfResult = whatIfSubjectStat
    ? simulateAttendanceWhatIf(
        whatIfSubjectStat.attended,
        whatIfSubjectStat.total,
        simPresent,
        simAbsent,
        whatIfSubjectStat.targetPercent,
      )
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Attendance Calculator</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Exact safe-bunk and recovery formulas per subject with one-tap Present/Absent tracking.
          </p>
        </div>
        <ToolMini3D
          toolId="attendance"
          metricLabel="Overall Attendance"
          metricValue={overall.total > 0 ? `${overall.currentPercent}% (${overall.present}/${overall.total})` : 'No classes logged'}
          progressPercent={overall.currentPercent}
        />
      </div>

      {/* Add Subject Form */}
      <section className="sk-card p-5">
        <h2 className="text-sm font-bold">Add Subject to Track</h2>
        <form onSubmit={addSubjectWithAttendance} className="mt-3 grid gap-3 sm:grid-cols-5">
          <input
            required
            value={subName}
            onChange={(e) => setSubName(e.target.value)}
            placeholder="Subject name (e.g., Physics)"
            className="min-h-11 rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm dark:border-slate-700 sm:col-span-2"
          />
          <div>
            <input
              type="number"
              min={0}
              value={initAttended}
              onChange={(e) => setInitAttended(Number(e.target.value))}
              placeholder="Attended"
              aria-label="Initial attended classes"
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700"
            />
          </div>
          <div>
            <input
              type="number"
              min={0}
              value={initTotal}
              onChange={(e) => setInitTotal(Number(e.target.value))}
              placeholder="Total"
              aria-label="Initial total classes"
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700"
            />
          </div>
          <div className="flex gap-2">
            <input
              type="number"
              min={1}
              max={100}
              value={targetPct}
              onChange={(e) => setTargetPct(Number(e.target.value))}
              aria-label="Target percentage"
              className="min-h-11 w-20 rounded-xl border border-slate-300 bg-transparent px-2 text-center text-sm dark:border-slate-700"
            />
            <button
              type="submit"
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-1 rounded-xl bg-teal-600 px-3 text-xs font-bold text-white hover:bg-teal-700"
            >
              <Plus className="h-4 w-4" /> Add
            </button>
          </div>
        </form>
      </section>

      {subjects.length === 0 ? (
        <EmptyState
          icon={<Check className="h-7 w-7" />}
          title="No subjects tracked yet"
          description="Add a subject above (or in Study Planner) to start calculating safe bunks and recovery classes."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {subjects.map((sub) => {
            const st = stats.find((s) => s.subjectId === sub.id) ?? {
              subjectId: sub.id,
              attended: 0,
              absent: 0,
              total: 0,
              targetPercent: sub.targetAttendance || preferences.defaultAttendanceTarget,
            };
            const calc = calculateAttendanceStats(st.attended, st.total, st.targetPercent);
            const ringColor =
              calc.status === 'critical'
                ? '#DC2626'
                : calc.status === 'warning'
                  ? '#D97706'
                  : '#14B8A6';

            return (
              <div key={sub.id} className="sk-card p-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="h-3 w-3 rounded-full" style={{ backgroundColor: sub.color }} />
                      <h3 className="truncate text-base font-extrabold">{sub.name}</h3>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Attended <strong>{calc.present}</strong> / <strong>{calc.total}</strong> · Target{' '}
                      <strong>{calc.targetPercent}%</strong>
                    </p>
                    <p
                      className={`mt-2 text-sm font-semibold ${
                        calc.status === 'critical'
                          ? 'text-red-600 dark:text-red-400'
                          : calc.status === 'warning'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-teal-700 dark:text-teal-300'
                      }`}
                    >
                      {calc.message}
                    </p>
                  </div>
                  <ProgressRing
                    percent={calc.currentPercent}
                    size={84}
                    strokeWidth={8}
                    color={ringColor}
                    label={`${calc.currentPercent}%`}
                  />
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void markClass(sub.id, 'present')}
                    className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <Check className="h-4 w-4" /> Present
                  </button>
                  <button
                    type="button"
                    onClick={() => void markClass(sub.id, 'absent')}
                    className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3 text-xs font-bold text-white hover:bg-rose-700"
                  >
                    <X className="h-4 w-4" /> Absent
                  </button>
                  <button
                    type="button"
                    onClick={() => void undoLastForSubject(sub.id)}
                    aria-label={`Undo last attendance entry for ${sub.name}`}
                    className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-200 px-3 text-xs font-semibold hover:bg-slate-100 dark:border-slate-800 dark:hover:bg-slate-800"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Undo
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-200 pt-3 text-xs dark:border-slate-800">
                  <label className="block">
                    <span className="text-[10px] text-slate-400">Present</span>
                    <input
                      type="number"
                      min={0}
                      max={st.total}
                      value={st.attended}
                      onChange={(e) =>
                        void updateDirectCounts(sub.id, Number(e.target.value), st.total, st.targetPercent)
                      }
                      className="mt-0.5 w-full rounded-lg border border-slate-200 bg-transparent px-2 py-1 font-semibold dark:border-slate-800"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] text-slate-400">Total</span>
                    <input
                      type="number"
                      min={st.attended}
                      value={st.total}
                      onChange={(e) =>
                        void updateDirectCounts(sub.id, st.attended, Number(e.target.value), st.targetPercent)
                      }
                      className="mt-0.5 w-full rounded-lg border border-slate-200 bg-transparent px-2 py-1 font-semibold dark:border-slate-800"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] text-slate-400">Target %</span>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={st.targetPercent}
                      onChange={(e) =>
                        void updateDirectCounts(sub.id, st.attended, st.total, Number(e.target.value))
                      }
                      className="mt-0.5 w-full rounded-lg border border-slate-200 bg-transparent px-2 py-1 font-semibold dark:border-slate-800"
                    />
                  </label>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* What-If Simulator */}
      {subjects.length > 0 && (
        <section className="sk-card p-5">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <Sliders className="h-4 w-4 text-teal-500" />
            Attendance What-If Predictor
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Subject</label>
              <select
                value={whatIfSubjectId}
                onChange={(e) => setWhatIfSubjectId(e.target.value)}
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Upcoming classes attended</label>
              <input
                type="number"
                min={0}
                value={simPresent}
                onChange={(e) => setSimPresent(Number(e.target.value))}
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Upcoming classes missed</label>
              <input
                type="number"
                min={0}
                value={simAbsent}
                onChange={(e) => setSimAbsent(Number(e.target.value))}
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700"
              />
            </div>
          </div>
          {whatIfResult && (
            <p className="mt-3 rounded-xl bg-slate-100 p-3 text-sm font-medium dark:bg-slate-900">
              Projected: <strong>{whatIfResult.currentPercent}%</strong> ({whatIfResult.present}/
              {whatIfResult.total}) — {whatIfResult.message}
            </p>
          )}
        </section>
      )}
    </div>
  );
};
