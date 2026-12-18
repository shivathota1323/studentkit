import { describe, expect, it } from 'vitest';
import { s3dAngle, s3dFold, s3dProgress } from '@/utils/scroll3d';

describe('scroll3d math', () => {
  it('maps viewport position to 0..1 progress', () => {
    expect(s3dProgress(500, 1000)).toBeCloseTo(0.5);
    expect(s3dProgress(0, 1000)).toBe(1);
    expect(s3dProgress(1000, 1000)).toBe(0);
    expect(s3dProgress(1500, 1000)).toBe(0); // clamped below the fold
    expect(s3dProgress(-200, 1000)).toBe(1); // clamped above the viewport
  });

  it('guards invalid viewport heights', () => {
    expect(s3dProgress(100, 0)).toBe(0.5);
    expect(s3dProgress(100, -5)).toBe(0.5);
    expect(s3dProgress(Number.NaN, 1000)).toBe(0.5);
  });

  it('sweeps rotateX from +amp at the bottom to −amp at the top', () => {
    expect(s3dAngle(1000, 1000, 5)).toBeCloseTo(5);
    expect(s3dAngle(500, 1000, 5)).toBeCloseTo(0);
    expect(s3dAngle(0, 1000, 5)).toBeCloseTo(-5);
  });

  it('clamps the hero fold 0..1 across the runway', () => {
    expect(s3dFold(0, 850)).toBe(0);
    expect(s3dFold(425, 850)).toBeCloseTo(0.5);
    expect(s3dFold(5000, 850)).toBe(1);
    expect(s3dFold(-50, 850)).toBe(0);
    expect(s3dFold(100, 0)).toBe(0);
  });
});
