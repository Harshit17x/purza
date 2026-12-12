/** Injected time and randomness, so tests and the sim are reproducible (CLAUDE.md §5). */

export interface Clock {
  now(): Date;
}

export const systemClock: Clock = { now: () => new Date() };

export const fixedClock = (iso: string): Clock => {
  const t = new Date(iso);
  return { now: () => new Date(t) };
};

/** Returns a float in [0, 1). */
export type Rng = () => number;

/** mulberry32: tiny, fast, seedable. Not for cryptography. */
export const seededRng = (seed: number): Rng => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
