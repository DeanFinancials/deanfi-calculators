/**
 * Seeded random numbers shared by the Monte Carlo simulations (Financial
 * Goals and Safe Withdrawal Rate calculators).
 *
 * Public entry points run inside withSeededRandom, so the same inputs always
 * give the same result (no jitter between re-renders). Outside it, random()
 * falls back to Math.random.
 */

/** Current random source */
let current: () => number = Math.random;

/**
 * Seed base for per-run random streams (set while a seeded entry point runs).
 * Each run gets its own stream derived from this base and its run number, so
 * run i sees the same market path whatever the cashflow inputs are (common
 * random numbers): changing a withdrawal or contribution can only move results
 * in the expected direction, never reshuffle the markets.
 */
let runSeedBase: number | undefined;

/** Next random number in [0, 1) from the current source */
export function random(): number {
  return current();
}

/** Small, fast seeded PRNG (mulberry32) returning values in [0, 1) */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a hash of a string, used to derive a seed from the inputs */
function hashString(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** True while a seeded entry point is running */
export function isSeeded(): boolean {
  return runSeedBase !== undefined;
}

/**
 * Switch to the seeded stream for one simulation run. Call at the start of
 * each run while seeded (common random numbers).
 */
export function startRunStream(runId: number): void {
  current = mulberry32(((runSeedBase ?? 0) + Math.imul(runId + 1, 0x9E3779B1)) >>> 0);
}

/**
 * Run fn with seeded random streams. The seed comes from `seedSource`, which
 * callers limit to inputs that change the structure of the draws (model, run
 * count, years), not cashflows; an explicit `seed` overrides it.
 */
export function withSeededRandom<T>(seedSource: unknown, seed: number | undefined, fn: () => T): T {
  const previousRandom = current;
  const previousBase = runSeedBase;
  runSeedBase = seed ?? hashString(JSON.stringify(seedSource));
  current = mulberry32(runSeedBase);
  try {
    return fn();
  } finally {
    current = previousRandom;
    runSeedBase = previousBase;
  }
}
