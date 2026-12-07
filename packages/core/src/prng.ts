export interface Rng {
  /** Returns a float uniformly distributed in [0, 1). */
  next(): number;
}

/**
 * Deterministic 32-bit Mulberry32 PRNG suitable for unit tests and 100k+ Monte Carlo runs.
 */
export function createMulberry32(seed: number): Rng {
  let state = seed >>> 0;
  return {
    next(): number {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
  };
}

/**
 * Default runtime PRNG backed by Math.random().
 */
export const defaultRng: Rng = {
  next: () => Math.random(),
};

/** Pick a uniform integer in [0, maxExclusive). */
export function rngInt(rng: Rng, maxExclusive: number): number {
  if (maxExclusive <= 1) return 0;
  return Math.min(maxExclusive - 1, Math.floor(rng.next() * maxExclusive));
}

/** Pick one uniform element from a non-empty readonly array. */
export function rngPick<T>(rng: Rng, items: readonly T[]): T {
  if (items.length === 0) {
    throw new Error("rngPick called on empty array");
  }
  const idx = rngInt(rng, items.length);
  return items[idx]!;
}

/** Fisher-Yates shuffle returning a new array without mutating input. */
export function rngShuffle<T>(rng: Rng, items: readonly T[]): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = rngInt(rng, i + 1);
    const tmp = out[i]!;
    out[i] = out[j]!;
    out[j] = tmp;
  }
  return out;
}
