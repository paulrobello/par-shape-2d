import { describe, it, expect, afterEach } from 'vitest';
import { SeededRandom, beginLevelRng, endLevelRng, levelRandom } from '../SeededRandom';

// Ensure no level RNG leaks between tests: an active RNG would make other
// tests' `levelRandom()` calls deterministic instead of Math.random-backed.
afterEach(() => {
  endLevelRng();
});

describe('SeededRandom', () => {
  it('produces an identical sequence for the same seed', () => {
    const a = new SeededRandom(42);
    const b = new SeededRandom(42);
    const seqA: number[] = [];
    const seqB: number[] = [];
    for (let i = 0; i < 100; i++) {
      seqA.push(a.next());
      seqB.push(b.next());
    }
    expect(seqB).toEqual(seqA);
  });

  it('produces different sequences for different seeds', () => {
    const a = new SeededRandom(1);
    const b = new SeededRandom(2);
    const seqA: number[] = [];
    const seqB: number[] = [];
    for (let i = 0; i < 100; i++) {
      seqA.push(a.next());
      seqB.push(b.next());
    }
    expect(seqB).not.toEqual(seqA);
  });

  it('returns values in [0, 1)', () => {
    const rng = new SeededRandom(1234);
    for (let i = 0; i < 1000; i++) {
      const v = rng.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe('levelRandom scope wiring', () => {
  it('returns a value in [0, 1) when no level RNG is active', () => {
    endLevelRng(); // ensure inactive
    const v = levelRandom();
    expect(v).toBeGreaterThanOrEqual(0);
    expect(v).toBeLessThan(1);
  });

  it('is deterministic while a level RNG is active', () => {
    beginLevelRng(99);
    const first: number[] = [];
    for (let i = 0; i < 50; i++) first.push(levelRandom());

    endLevelRng();
    beginLevelRng(99);
    const second: number[] = [];
    for (let i = 0; i < 50; i++) second.push(levelRandom());
    endLevelRng();

    expect(second).toEqual(first);
  });

  it('restores Math.random fallback behavior after endLevelRng', () => {
    beginLevelRng(7);
    expect(levelRandom()).toBeGreaterThanOrEqual(0);
    endLevelRng();
    // After end, levelRandom() must still work (falls back to Math.random).
    const v = levelRandom();
    expect(v).toBeGreaterThanOrEqual(0);
    expect(v).toBeLessThan(1);
  });

  it('beginLevelRng(n) sequence equals new SeededRandom(n) sequence', () => {
    const directRng = new SeededRandom(5);
    const directSeq: number[] = [];
    for (let i = 0; i < 50; i++) directSeq.push(directRng.next());

    beginLevelRng(5);
    const scopedSeq: number[] = [];
    for (let i = 0; i < 50; i++) scopedSeq.push(levelRandom());
    endLevelRng();

    expect(scopedSeq).toEqual(directSeq);
  });
});
