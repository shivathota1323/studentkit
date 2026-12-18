import React from 'react';

const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Pointer-driven 3D tilt + spotlight glow for cards.
 * Attach `onMouseMove` / `onMouseLeave` to any element using `.sk-tilt`.
 * CSS reads --rx / --ry (perspective rotation) and --mx / --my (glow origin).
 */
export function createTiltHandlers(maxDeg = 7) {
  const onMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    if (prefersReducedMotion()) return;
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / Math.max(1, rect.width);
    const py = (e.clientY - rect.top) / Math.max(1, rect.height);
    el.style.setProperty('--ry', `${((px - 0.5) * 2 * maxDeg).toFixed(2)}deg`);
    el.style.setProperty('--rx', `${((0.5 - py) * 2 * maxDeg).toFixed(2)}deg`);
    el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
  };

  const onMouseLeave = (e: React.MouseEvent<HTMLElement>) => {
    const el = e.currentTarget;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
  };

  return { onMouseMove, onMouseLeave } satisfies React.HTMLAttributes<HTMLElement>;
}
