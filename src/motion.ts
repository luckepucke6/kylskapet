import { useReducedMotion as useMotionReduced } from 'motion/react';

export const duration = {
  instant: 0.1,
  fast: 0.15,
  base: 0.25,
  back: 0.32,
  slow: 0.4,
  count: 0.6,
};

export const stagger = 0.035;

type Bezier = [number, number, number, number];

export const ease: Record<'out' | 'inOut' | 'in' | 'spring', Bezier> = {
  out: [0.22, 1, 0.36, 1],
  inOut: [0.65, 0, 0.35, 1],
  in: [0.55, 0, 1, 0.45],
  spring: [0.34, 1.56, 0.64, 1],
};

// Ger alltid ett boolean: motion returnerar null vid första render, så läs matchMedia direkt.
export function useReducedMotion(): boolean {
  const value = useMotionReduced();
  if (value !== null) return value;
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

export function enter(i: number, reduced = false, delay = 0) {
  return {
    initial: reduced ? { opacity: 0 } : { opacity: 0, y: 8 },
    animate: reduced ? { opacity: 1 } : { opacity: 1, y: 0 },
    transition: {
      duration: duration.base,
      ease: ease.out,
      delay: Math.min(i, 8) * stagger + delay,
    },
  };
}
