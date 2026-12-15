import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns';
import type { Exam, StudyTask, SyllabusTopic, TimetableSlot } from '@/types';

export interface ScheduleResult {
  scheduledTasks: StudyTask[];
  insufficientTimeWarning: string | null;
  unscheduledTaskIds: string[];
}

const PRIORITY_WEIGHT = { high: 3, medium: 2, low: 1 } as const;

/**
 * Distributes unfinished study tasks across upcoming days respecting
 * deadlines, priorities, class timetable hours, and available daily study capacity.
 */
export function scheduleStudyTasks(
  tasks: StudyTask[],
  timetable: TimetableSlot[],
  availableMinutesPerDay: number,
  startDate = new Date(),
): ScheduleResult {
  const pending = tasks
    .filter((t) => !t.completed)
    .slice()
    .sort((a, b) => {
      if (a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate);
      return PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
    });

  const dayLoadMinutes = new Map<string, number>();
  const unscheduledTaskIds: string[] = [];
  const updatedMap = new Map<string, StudyTask>();

  const horizonDays = 30;
  const startKey = format(startDate, 'yyyy-MM-dd');

  const getClassBusyHours = (dateObj: Date): Set<number> => {
    const dow = dateObj.getDay();
    const busy = new Set<number>();
    for (const slot of timetable) {
      if (slot.dayOfWeek === dow) {
        const startH = Number(slot.startTime.split(':')[0]);
        const endH = Number(slot.endTime.split(':')[0]);
        for (let h = startH; h <= endH; h += 1) busy.add(h);
      }
    }
    return busy;
  };

  for (const task of pending) {
    const duration = Math.max(15, task.estimatedMinutes || 30);
    const due = task.dueDate >= startKey ? task.dueDate : startKey;
    const daysUntilDue = Math.max(0, Math.min(horizonDays, differenceInCalendarDays(parseISO(due), startDate)));

    let placed = false;
    for (let offset = 0; offset <= daysUntilDue; offset += 1) {
      const candidateDate = addDays(startDate, offset);
      const dateKey = format(candidateDate, 'yyyy-MM-dd');
      const used = dayLoadMinutes.get(dateKey) ?? 0;
      if (used + duration <= availableMinutesPerDay) {
        dayLoadMinutes.set(dateKey, used + duration);
        const busyHours = getClassBusyHours(candidateDate);
        let startHour = 17;
        for (const h of [9, 10, 11, 14, 15, 16, 17, 18, 19, 20, 21]) {
          if (!busyHours.has(h)) {
            startHour = h;
            break;
          }
        }
        updatedMap.set(task.id, {
          ...task,
          scheduledDate: dateKey,
          scheduledStartHour: startHour,
          updatedAt: new Date().toISOString(),
        });
        placed = true;
        break;
      }
    }

    if (!placed) {
      unscheduledTaskIds.push(task.id);
      updatedMap.set(task.id, {
        ...task,
        scheduledDate: due,
        scheduledStartHour: 20,
        updatedAt: new Date().toISOString(),
      });
    }
  }

  const scheduledTasks = tasks.map((t) => updatedMap.get(t.id) ?? t);
  const insufficientTimeWarning =
    unscheduledTaskIds.length > 0
      ? `${unscheduledTaskIds.length} ${unscheduledTaskIds.length === 1 ? 'task exceeds' : 'tasks exceed'} your available study hours before ${unscheduledTaskIds.length === 1 ? 'its' : 'their'} deadline. Consider increasing daily study hours or extending deadlines.`
      : null;

  return { scheduledTasks, insufficientTimeWarning, unscheduledTaskIds };
}

export interface RevisionPlanConfig {
  exam: Exam;
  availableHoursPerDay: number;
  preferredDaysOfWeek: number[]; // 0..6
  currentPrepPercent: number;
  startDate?: Date;
}

export interface PlannedRevisionTask {
  tempId: string;
  title: string;
  topicId?: string;
  date: string;
  estimatedMinutes: number;
  priority: 'high' | 'medium' | 'low';
  kind: 'topic' | 'revision';
}

const DIFFICULTY_WEIGHT = { hard: 3, medium: 2, easy: 1 } as const;

export function generateRevisionPlan(config: RevisionPlanConfig): {
  items: PlannedRevisionTask[];
  warning: string | null;
} {
  const start = config.startDate ?? new Date();
  const examDate = new Date(config.exam.examDateTime);
  const daysTotal = differenceInCalendarDays(examDate, start);

  if (daysTotal <= 0) {
    return {
      items: [],
      warning: 'Exam date has already passed or is today. Focus on rapid high-priority review.',
    };
  }

  const unfinishedTopics: SyllabusTopic[] = config.exam.topics
    .filter((t) => !t.completed)
    .slice()
    .sort((a, b) => DIFFICULTY_WEIGHT[b.difficulty] - DIFFICULTY_WEIGHT[a.difficulty]);

  const preferredSet = new Set(
    config.preferredDaysOfWeek.length > 0 ? config.preferredDaysOfWeek : [0, 1, 2, 3, 4, 5, 6],
  );

  // Build available study dates before exam day (reserve last day before exam for final revision)
  const studyDates: string[] = [];
  for (let d = 0; d < daysTotal; d += 1) {
    const dt = addDays(start, d);
    if (preferredSet.has(dt.getDay())) {
      studyDates.push(format(dt, 'yyyy-MM-dd'));
    }
  }
  if (studyDates.length === 0) {
    for (let d = 0; d < daysTotal; d += 1) {
      studyDates.push(format(addDays(start, d), 'yyyy-MM-dd'));
    }
  }

  const items: PlannedRevisionTask[] = [];
  const dailyCapacityMin = Math.max(30, Math.round(config.availableHoursPerDay * 60));
  const prepFactor = Math.max(0.35, 1 - Math.min(90, Math.max(0, config.currentPrepPercent)) / 130);

  const topicDates = studyDates.length > 1 ? studyDates.slice(0, -1) : studyDates;
  let dayIdx = 0;
  let dayUsedMin = 0;

  for (const topic of unfinishedTopics) {
    const estMinutes = Math.max(30, Math.round((topic.estimatedHours || 1.5) * 60 * prepFactor));
    if (dayUsedMin + estMinutes > dailyCapacityMin && dayIdx < topicDates.length - 1) {
      dayIdx += 1;
      dayUsedMin = 0;
    }
    const targetDate = topicDates[dayIdx] ?? studyDates[0];
    dayUsedMin += estMinutes;

    items.push({
      tempId: `rev-${config.exam.id}-${topic.id}`,
      title: `[${config.exam.name}] Study: ${topic.title}`,
      topicId: topic.id,
      date: targetDate,
      estimatedMinutes: estMinutes,
      priority: topic.difficulty === 'hard' ? 'high' : topic.difficulty === 'medium' ? 'medium' : 'low',
      kind: 'topic',
    });
  }

  // Always add a final pre-exam revision session on the last available study day
  const finalDay = studyDates[studyDates.length - 1];
  items.push({
    tempId: `rev-${config.exam.id}-final`,
    title: `[${config.exam.name}] Final Mock & Formula Revision`,
    date: finalDay,
    estimatedMinutes: Math.min(120, dailyCapacityMin),
    priority: 'high',
    kind: 'revision',
  });

  const totalNeededMin = items.reduce((sum, i) => sum + i.estimatedMinutes, 0);
  const totalAvailableMin = studyDates.length * dailyCapacityMin;
  const warning =
    totalNeededMin > totalAvailableMin
      ? `Total estimated revision (${Math.round(totalNeededMin / 60)}h) exceeds your ${Math.round(totalAvailableMin / 60)}h capacity before the exam. Topics were packed into available days.`
      : null;

  return { items, warning };
}

export function getExamCountdownParts(examDateTimeIso: string, now = new Date()): {
  isPast: boolean;
  days: number;
  hours: number;
  minutes: number;
  label: string;
} {
  const target = new Date(examDateTimeIso).getTime();
  const diffMs = target - now.getTime();
  if (!Number.isFinite(target) || diffMs <= 0) {
    return { isPast: true, days: 0, hours: 0, minutes: 0, label: 'Completed / Past' };
  }
  const totalMinutes = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  return {
    isPast: false,
    days,
    hours,
    minutes,
    label: days > 0 ? `${days}d ${hours}h` : `${hours}h ${minutes}m`,
  };
}

export function exportTasksToICS(tasks: StudyTask[]): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//StudentKit//Study Planner//EN',
    'CALSCALE:GREGORIAN',
  ];

  for (const task of tasks) {
    const dateStr = (task.scheduledDate || task.dueDate).replace(/-/g, '');
    const startHour = String(task.scheduledStartHour ?? 18).padStart(2, '0');
    const durationMin = Math.max(15, task.estimatedMinutes || 30);
    const endTotalMin = (task.scheduledStartHour ?? 18) * 60 + durationMin;
    const endHour = String(Math.min(23, Math.floor(endTotalMin / 60))).padStart(2, '0');
    const endMin = String(endTotalMin % 60).padStart(2, '0');

    lines.push(
      'BEGIN:VEVENT',
      `UID:${task.id}@studentkit.local`,
      `DTSTAMP:${format(new Date(), "yyyyMMdd'T'HHmmss'Z'")}`,
      `DTSTART:${dateStr}T${startHour}0000`,
      `DTEND:${dateStr}T${endHour}${endMin}00`,
      `SUMMARY:${task.title.replace(/[\r\n,;]/g, ' ')}`,
      `DESCRIPTION:${(task.description || `Priority: ${task.priority}`).replace(/[\r\n,;]/g, ' ')}`,
      'END:VEVENT',
    );
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
