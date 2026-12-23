import { useEffect } from 'react';

/**
 * Neo-Funk scroll reveal: adds `.fn-in` to every `.fn-reveal` element the
 * first time it enters the viewport, so cards rotate up from a 3D tilt.
 * Elements already on screen reveal immediately; reduced-motion users get
 * the final state without any transition.
 */
export function useFnReveal(): void {
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>('.fn-reveal'));
    if (els.length === 0) return;

    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reduced || typeof IntersectionObserver === 'undefined') {
      els.forEach((el) => el.classList.add('fn-in'));
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('fn-in');
            io.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.1, rootMargin: '0px 0px -30px 0px' },
    );

    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
}
