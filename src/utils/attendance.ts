export interface AttendanceCalculation {
  present: number;
  absent: number;
  total: number;
  targetPercent: number;
  currentPercent: number;
  status: 'healthy' | 'warning' | 'critical' | 'empty';
  classesNeeded: number;
  safeToMiss: number;
  impossibleTarget: boolean;
  message: string;
}

const EPSILON = 1e-9;

/**
 * Computes exact attendance metrics and safe-bunk / recovery guidance.
 * Formulas:
 * - Classes needed when below target: ceil((R*T - P) / (1 - R))
 * - Classes safely missable when at/above target: floor(P/R - T)
 */
export function calculateAttendanceStats(
  presentRaw: number,
  totalRaw: number,
  targetPercentRaw = 75,
): AttendanceCalculation {
  const targetPercent = Math.min(100, Math.max(1, Number.isFinite(targetPercentRaw) ? targetPercentRaw : 75));
  const total = Math.max(0, Math.floor(Number.isFinite(totalRaw) ? totalRaw : 0));
  const present = Math.min(total, Math.max(0, Math.floor(Number.isFinite(presentRaw) ? presentRaw : 0)));
  const absent = Math.max(0, total - present);

  if (total === 0) {
    return {
      present: 0,
      absent: 0,
      total: 0,
      targetPercent,
      currentPercent: 0,
      status: 'empty',
      classesNeeded: 0,
      safeToMiss: 0,
      impossibleTarget: false,
      message: 'No classes recorded yet. Mark Present or Absent to start tracking.',
    };
  }

  const currentPercent = Number(((present / total) * 100).toFixed(2));
  const R = targetPercent / 100;

  // Handle 100% target explicitly to avoid division by zero in (1 - R)
  if (targetPercent >= 100) {
    if (present === total) {
      return {
        present,
        absent,
        total,
        targetPercent: 100,
        currentPercent: 100,
        status: 'healthy',
        classesNeeded: 0,
        safeToMiss: 0,
        impossibleTarget: false,
        message: 'You are at 100%. You cannot miss any classes to maintain 100%.',
      };
    }
    return {
      present,
      absent,
      total,
      targetPercent: 100,
      currentPercent,
      status: 'critical',
      classesNeeded: 0,
      safeToMiss: 0,
      impossibleTarget: true,
      message: '100% attendance is mathematically unreachable once an absence is recorded.',
    };
  }

  const ratio = present / total;
  const isAtOrAbove = ratio + EPSILON >= R;

  if (isAtOrAbove) {
    const safeToMiss = Math.max(0, Math.floor(present / R - total + EPSILON));
    const status = safeToMiss === 0 ? 'warning' : 'healthy';
    const message =
      safeToMiss > 0
        ? `You can miss ${safeToMiss} more ${safeToMiss === 1 ? 'class' : 'classes'} and remain at ${targetPercent}%.`
        : `You are right on the ${targetPercent}% target. Attend your next class to build a buffer.`;
    return {
      present,
      absent,
      total,
      targetPercent,
      currentPercent,
      status,
      classesNeeded: 0,
      safeToMiss,
      impossibleTarget: false,
      message,
    };
  }

  const rawNeeded = (R * total - present) / (1 - R);
  const classesNeeded = Math.max(1, Math.ceil(rawNeeded - EPSILON));
  const status = currentPercent < targetPercent - 10 ? 'critical' : 'warning';
  return {
    present,
    absent,
    total,
    targetPercent,
    currentPercent,
    status,
    classesNeeded,
    safeToMiss: 0,
    impossibleTarget: false,
    message: `You need to attend the next ${classesNeeded} ${classesNeeded === 1 ? 'class' : 'classes'} to reach ${targetPercent}%.`,
  };
}

export function simulateAttendanceWhatIf(
  present: number,
  total: number,
  addPresent: number,
  addAbsent: number,
  targetPercent = 75,
): AttendanceCalculation {
  const nextPresent = Math.max(0, present + Math.max(0, Math.floor(addPresent)));
  const nextTotal = Math.max(nextPresent, total + Math.max(0, Math.floor(addPresent)) + Math.max(0, Math.floor(addAbsent)));
  return calculateAttendanceStats(nextPresent, nextTotal, targetPercent);
}
