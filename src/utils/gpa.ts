import type { CourseGrade, SemesterRecord } from '@/types';

export interface GpaResult {
  gpa: number;
  totalCredits: number;
  totalWeightedPoints: number;
}

export interface TargetGpaPrediction {
  feasible: boolean;
  requiredGpa: number;
  maxPossibleCgpa: number;
  message: string;
}

export function calculateGPA(courses: CourseGrade[]): GpaResult {
  let totalCredits = 0;
  let totalWeightedPoints = 0;

  for (const course of courses) {
    const credits = Number.isFinite(course.credits) && course.credits > 0 ? course.credits : 0;
    const points = Number.isFinite(course.gradePoints) && course.gradePoints >= 0 ? course.gradePoints : 0;
    if (credits > 0) {
      totalCredits += credits;
      totalWeightedPoints += credits * points;
    }
  }

  if (totalCredits === 0) {
    return { gpa: 0, totalCredits: 0, totalWeightedPoints: 0 };
  }

  return {
    gpa: Number((totalWeightedPoints / totalCredits).toFixed(4)),
    totalCredits: Number(totalCredits.toFixed(2)),
    totalWeightedPoints: Number(totalWeightedPoints.toFixed(4)),
  };
}

/**
 * Calculates cumulative CGPA from total weighted grade points and total credits,
 * never as a simple average of semester GPAs.
 */
export function calculateCGPA(semesters: SemesterRecord[]): GpaResult {
  const allCourses = semesters.flatMap((sem) => sem.courses);
  return calculateGPA(allCourses);
}

export function calculateRequiredFutureGPA(
  currentWeightedPoints: number,
  currentCredits: number,
  upcomingCredits: number,
  targetCgpa: number,
  maxScalePoints: number,
): TargetGpaPrediction {
  if (upcomingCredits <= 0) {
    const currentCgpa = currentCredits > 0 ? currentWeightedPoints / currentCredits : 0;
    return {
      feasible: currentCgpa >= targetCgpa,
      requiredGpa: 0,
      maxPossibleCgpa: Number(currentCgpa.toFixed(2)),
      message: 'Enter positive upcoming credits to compute the required future GPA.',
    };
  }

  const totalFutureCredits = Math.max(0, currentCredits) + upcomingCredits;
  const requiredTotalPoints = targetCgpa * totalFutureCredits;
  const neededPoints = requiredTotalPoints - Math.max(0, currentWeightedPoints);
  const requiredGpa = neededPoints / upcomingCredits;
  const maxPossibleCgpa =
    (Math.max(0, currentWeightedPoints) + upcomingCredits * maxScalePoints) / totalFutureCredits;

  if (requiredGpa > maxScalePoints + 1e-6) {
    return {
      feasible: false,
      requiredGpa: Number(requiredGpa.toFixed(2)),
      maxPossibleCgpa: Number(maxPossibleCgpa.toFixed(2)),
      message: `Target ${targetCgpa.toFixed(2)} is mathematically impossible with ${upcomingCredits} remaining credits (requires ${requiredGpa.toFixed(2)} on a ${maxScalePoints} scale; maximum achievable is ${maxPossibleCgpa.toFixed(2)}).`,
    };
  }

  if (requiredGpa <= 0) {
    return {
      feasible: true,
      requiredGpa: 0,
      maxPossibleCgpa: Number(maxPossibleCgpa.toFixed(2)),
      message: `You have already secured enough grade points for a ${targetCgpa.toFixed(2)} CGPA.`,
    };
  }

  return {
    feasible: true,
    requiredGpa: Number(requiredGpa.toFixed(2)),
    maxPossibleCgpa: Number(maxPossibleCgpa.toFixed(2)),
    message: `You need an average GPA of ${requiredGpa.toFixed(2)} across your next ${upcomingCredits} credits.`,
  };
}

export function convertCgpaToPercentage(
  cgpa: number,
  rule: 'multiply-9.5' | 'multiply-10' | 'subtract-0.5-x10' | 'multiply-25',
): number {
  if (!Number.isFinite(cgpa) || cgpa <= 0) return 0;
  switch (rule) {
    case 'multiply-9.5':
      return Number(Math.min(100, cgpa * 9.5).toFixed(2));
    case 'multiply-10':
      return Number(Math.min(100, cgpa * 10).toFixed(2));
    case 'subtract-0.5-x10':
      return Number(Math.max(0, Math.min(100, (cgpa - 0.5) * 10)).toFixed(2));
    case 'multiply-25':
      return Number(Math.min(100, cgpa * 25).toFixed(2));
  }
}
