import { useEffect } from 'react';

/**
 * MAX-3D scroll choreography.
 *
 * - `[data-s3d]` elements get `--s3d` refreshed every animation frame: a
 *   rotateX angle that sweeps from +amp (element entering at the bottom of
 *   the viewport) through 0 (dead centre) to -amp (leaving past the top).
 *   `.sk-tilt` composes this with the pointer tilt (`--rx`), while plain
 *   elements pick it up through the `:not(.sk-tilt)[data-s3d]` CSS rule.
 * - `[data-s3d-hero]` folds away as you leave the top of the page: rotateX,
 *   a downward translate, a scale-down and a fade driven by scrollY.
 *
 * The math lives in pure helpers so it can be unit-tested.
 */

/** 1 at the top of the viewport → 0 at the bottom (clamped). */
export function s3dProgress(centerY: number, vh: number): number {
  if (!Number.isFinite(vh) || vh <= 0 || !Number.isFinite(centerY)) return 0.5;
  const p = 1 - centerY / vh;
  return p < 0 ? 0 : p > 1 ? 1 : p;
}

/** RotateX degrees: +amp at the bottom edge, 0 dead centre, −amp at the top. */
export function s3dAngle(centerY: number, vh: number, amp = 5): number {
  return (0.5 - s3dProgress(centerY, vh)) * 2 * amp;
}

/** Hero fold amount 0..1 across the first `runway` pixels of scroll. */
export function s3dFold(scrollY: number, runway: number): number {
  if (!Number.isFinite(runway) || runway <= 0) return 0;
  const t = scrollY / runway;
  return t < 0 ? 0 : t > 1 ? 1 : t;
}

export function useFnScroll3d(): void {
  useEffect(() => {
    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    let raf = 0;

    const update = () => {
      raf = 0;
      const vh = window.innerHeight || 1;

      const tilts = document.querySelectorAll<HTMLElement>('[data-s3d]');
      for (const el of tilts) {
        const r = el.getBoundingClientRect();
        if (r.bottom < -240 || r.top > vh + 240) continue;
        const angle = s3dAngle(r.top + r.height / 2, vh);
        el.style.setProperty('--s3d', `${angle.toFixed(2)}deg`);
      }

      const hero = document.querySelector<HTMLElement>('[data-s3d-hero]');
      if (hero) {
        const t = s3dFold(window.scrollY, vh * 0.75);
        hero.style.setProperty('--s3d-h', (t * 18).toFixed(2));
        hero.style.setProperty('--s3d-hy', `${(t * 96).toFixed(1)}px`);
        hero.style.setProperty('--s3d-hs', (1 - t * 0.08).toFixed(3));
        hero.style.setProperty('--s3d-ho', (1 - t * 0.45).toFixed(3));
      }
    };

    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);
}
