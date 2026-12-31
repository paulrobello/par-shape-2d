import { describe, expect, it } from 'vitest';
import { colorSequence, levelProfile, planScrews } from './Progression';
import { MAX_LEVEL } from '../saves/checkpoint';

describe('level curve', () => {
  it('stays within each band through the last saved level', () => {
    const bands = [
      [3, 3, 4, 5, 30, 50], [10, 5, 6, 6, 55, 80], [20, 7, 8, 7, 80, 110],
      [40, 9, 10, 8, 105, 140], [75, 11, 12, 9, 130, 165], [MAX_LEVEL, 12, 15, 9, 150, 200],
    ];
    for (let level = 1; level <= MAX_LEVEL; level++) {
      const [, minLayers, maxLayers, colors, low, high] = bands.find(([end]) => level <= end)!;
      const profile = levelProfile(level);
      expect(profile.layers).toBeGreaterThanOrEqual(minLayers);
      expect(profile.layers).toBeLessThanOrEqual(maxLayers);
      expect(profile.target).toBeGreaterThanOrEqual(low);
      expect(profile.target).toBeLessThanOrEqual(high);
      expect(profile.colors).toBe(colors);
      const sequence = colorSequence(level, profile.target);
      expect(new Set(sequence).size).toBe(colors);
      expect(sequence.length).toBe(profile.target);
      expect(profile.kind === 'challenge').toBe(level % 10 === 0);
      expect(profile.kind === 'recovery').toBe(level > 10 && level % 10 === 1);
    }
  });

  it('allocates complete opening matches before spreading the rest', () => {
    for (const level of [1, 2, 3, 11, 21, 81, 991]) {
      const opening = colorSequence(level, levelProfile(level).target).slice(0, level <= 3 ? 6 : 9);
      expect(new Set(opening).size).toBe(opening.length / 3);
      for (const color of new Set(opening)) expect(opening.filter(c => c === color)).toHaveLength(3);
    }
  });

  it('replays the same legal anchors and never forces extra screws onto small plates', () => {
    const slots = Array.from({ length: 18 }, (_, x) => [{ x, y: 0 }, { x, y: 50 }]);
    const plan = planScrews(1, slots);
    expect(plan).toEqual(planScrews(1, slots));
    expect(plan.flat()).toHaveLength(33);
    expect(plan.every(row => row.length > 0)).toBe(true);
    const limited = planScrews(1, slots.map(row => row.slice(0, 1)));
    expect(limited.flat().map(item => item.position)).toEqual(slots.map(row => row[0]));
  });
});
