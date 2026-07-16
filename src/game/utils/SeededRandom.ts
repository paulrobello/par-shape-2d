/**
 * Deterministic PRNG (mulberry32) plus a process-wide "active level" RNG scope.
 *
 * Level generation calls `levelRandom()` instead of `Math.random()` so a given
 * level number always produces the identical layout (deterministic per-level
 * generation). When no level RNG is active — i.e. outside generation —
 * `levelRandom()` falls back to `Math.random()`, so runtime randomness is
 * unaffected.
 *
 * Generation that affects layout MUST route every random value through
 * `levelRandom()`; any stray `Math.random()` in the generation path will make
 * the level non-reproducible.
 */
export class SeededRandom {
  private state: number;

  constructor(seed: number) {
    // mulberry32; avoid the all-zero state.
    this.state = (seed >>> 0) || 0x9e3779b9;
  }

  /** Next float in [0, 1). */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) | 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
}

let activeLevelRng: SeededRandom | null = null;

/** Activate a seeded RNG for the duration of level generation. */
export function beginLevelRng(seed: number): void {
  activeLevelRng = new SeededRandom(seed);
}

/** Deactivate the seeded RNG. Call in a `finally` after generation completes. */
export function endLevelRng(): void {
  activeLevelRng = null;
}

/**
 * Deterministic during level generation (uses the active seeded RNG); otherwise
 * `Math.random()`. Generation code MUST use this for any value that affects the
 * layout.
 */
export function levelRandom(): number {
  return activeLevelRng ? activeLevelRng.next() : Math.random();
}
