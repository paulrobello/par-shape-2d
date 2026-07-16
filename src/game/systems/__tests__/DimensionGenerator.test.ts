import { describe, it, expect } from 'vitest';
import { generateDimensions, DimensionRng } from '../DimensionGenerator';
import { ShapeDefinition } from '@/types/shapes';
import { UI_CONSTANTS } from '@/shared/utils/Constants';

/**
 * Characterization tests for DimensionGenerator (QA-003). The strategies were
 * extracted verbatim from ShapeFactory.generateDimensions; these pin the exact
 * output for every branch with a scripted RNG so the math is locked before/after
 * any future edit.
 *
 * `fakeRng` returns scripted `randomBetween` values in call order and a fixed
 * `random()` (used only by the capsule screw-count path).
 */
function fakeRng(betweenValues: number[], randomValue = 0.5): DimensionRng {
  let i = 0;
  return {
    randomBetween: () => {
      const v = betweenValues[i] ?? betweenValues[betweenValues.length - 1] ?? 0;
      i += 1;
      return v;
    },
    random: () => randomValue,
  };
}

function makeDefinition(
  overrides: Partial<ShapeDefinition> & Pick<ShapeDefinition, 'category' | 'id' | 'dimensions'>,
): ShapeDefinition {
  return {
    name: overrides.id,
    enabled: true,
    physics: { type: 'rectangle' },
    rendering: { type: 'primitive' },
    screwPlacement: { strategy: 'corners' },
    visual: {},
    behavior: {},
    ...overrides,
  };
}

describe('DimensionGenerator', () => {
  describe('basic / rectangle', () => {
    it('uses the tall orientation when aspectRatio < 1 (width from baseSize, height scaled)', () => {
      const def = makeDefinition({
        category: 'basic',
        id: 'rectangle',
        dimensions: { type: 'random', aspectRatio: { min: 0.5, max: 1.5 }, width: { min: 50, max: 150 } },
      });
      // aspectRatio=0.5 (<1), baseSize=50 -> width=50, height=round(50*0.5)=25.
      expect(generateDimensions(def, 0, fakeRng([0.5, 50]))).toEqual({ width: 50, height: 25 });
    });

    it('uses the wide orientation when aspectRatio >= 1 (height from baseSize, width divided)', () => {
      const def = makeDefinition({
        category: 'basic',
        id: 'rectangle',
        dimensions: { type: 'random', aspectRatio: { min: 1, max: 3 }, width: { min: 50, max: 150 } },
      });
      // aspectRatio=2 (>=1), baseSize=100 -> width=round(100/2)=50, height=100.
      expect(generateDimensions(def, 0, fakeRng([2, 100]))).toEqual({ width: 50, height: 100 });
    });

    it('returns null for an unknown basic id', () => {
      const def = makeDefinition({ category: 'basic', id: 'mystery', dimensions: { type: 'fixed' } });
      expect(generateDimensions(def, 0, fakeRng([]))).toBeNull();
    });
  });

  describe('basic / circle', () => {
    it('picks a radius from the range and applies the reduction', () => {
      const def = makeDefinition({
        category: 'basic',
        id: 'circle',
        dimensions: { type: 'random', radius: { min: 20, max: 60 } },
      });
      // radius=40 at full size.
      expect(generateDimensions(def, 0, fakeRng([40]))).toEqual({ radius: 40 });
      // sizeReduction 0.5 -> reduction 0.5 -> radius 20.
      expect(generateDimensions(def, 0.5, fakeRng([40]))).toEqual({ radius: 20 });
    });
  });

  describe('polygon', () => {
    it('regular polygon: radius from range, sides carried through, reduction applied', () => {
      const def = makeDefinition({
        category: 'polygon',
        id: 'hexagon',
        dimensions: { type: 'random', radius: { min: 30, max: 70 }, sides: 6 },
      });
      expect(generateDimensions(def, 0, fakeRng([50]))).toEqual({ radius: 50, sides: 6 });
      // sizeReduction 0.2 -> reduction 0.8 -> 50*0.8=40.
      expect(generateDimensions(def, 0.2, fakeRng([50]))).toEqual({ radius: 40, sides: 6 });
    });

    it('irregular polygon without aspectRatio: width/height from ranges', () => {
      const def = makeDefinition({
        category: 'polygon',
        id: 'rect-poly',
        dimensions: { type: 'random', width: { min: 40, max: 120 }, height: { min: 30, max: 90 } },
      });
      // width=100, height=60; no aspectRatio -> unchanged.
      expect(generateDimensions(def, 0, fakeRng([100, 60]))).toEqual({ width: 100, height: 60, sides: undefined });
    });

    it('aspectRatio: reduces width when currentRatio > target and new width is in range', () => {
      const def = makeDefinition({
        category: 'polygon',
        id: 'rect-poly',
        dimensions: {
          type: 'random',
          width: { min: 40, max: 200 },
          height: { min: 30, max: 200 },
          aspectRatio: { min: 1, max: 1 },
        },
      });
      // width=100, height=50 (ratio 2.0); target=1.0 -> newWidth=50*1.0=50 (in range) -> width=50.
      expect(generateDimensions(def, 0, fakeRng([100, 50, 1.0]))).toEqual({ width: 50, height: 50, sides: undefined });
    });

    it('aspectRatio: reduces height when currentRatio < target and new height is in range', () => {
      const def = makeDefinition({
        category: 'polygon',
        id: 'rect-poly',
        dimensions: {
          type: 'random',
          width: { min: 10, max: 200 },
          height: { min: 10, max: 200 },
          aspectRatio: { min: 2, max: 2 },
        },
      });
      // width=50, height=100 (ratio 0.5); target=2.0 -> newHeight=50/2.0=25 (in range) -> height=25.
      expect(generateDimensions(def, 0, fakeRng([50, 100, 2.0]))).toEqual({ width: 50, height: 25, sides: undefined });
    });

    it('throws when a polygon has neither radius nor width/height', () => {
      const def = makeDefinition({ category: 'polygon', id: 'bad', dimensions: { type: 'fixed' } });
      expect(() => generateDimensions(def, 0, fakeRng([]))).toThrow(
        'Polygon shape bad must have either radius or width/height defined',
      );
    });
  });

  describe('path', () => {
    it('uses a numeric scale directly', () => {
      const def = makeDefinition({ category: 'path', id: 'arrow', dimensions: { type: 'fixed', scale: 2, path: 'M0 0' } });
      expect(generateDimensions(def, 0, fakeRng([]))).toEqual({ path: 'M0 0', scale: 2 });
    });

    it('picks a scale from a range', () => {
      const def = makeDefinition({ category: 'path', id: 'arrow', dimensions: { type: 'random', scale: { min: 1, max: 3 }, path: 'M0 0' } });
      expect(generateDimensions(def, 0, fakeRng([2]))).toEqual({ path: 'M0 0', scale: 2 });
    });

    it('defaults scale to 1.0 when unspecified, then applies reduction', () => {
      const def = makeDefinition({ category: 'path', id: 'arrow', dimensions: { type: 'fixed', path: 'M0 0' } });
      // default 1.0 * reduction 0.5 = 0.5.
      expect(generateDimensions(def, 0.5, fakeRng([]))).toEqual({ path: 'M0 0', scale: 0.5 });
    });
  });

  describe('composite / capsule', () => {
    const r = UI_CONSTANTS.screws.radius;

    it('derives width from a 4-screw layout (random 0.5) and clamps width >= height', () => {
      const def = makeDefinition({ category: 'composite', id: 'capsule', dimensions: { type: 'fixed', height: 20 } });
      // random 0.5 -> screwCount = floor(0.5*4)+2 = 4; width = 4*(2r) + 3*5 = 8r+15.
      const width = 4 * (r * 2) + 3 * 5;
      const expectedWidth = Math.max(Math.round(width), 20);
      expect(generateDimensions(def, 0, fakeRng([], 0.5))).toEqual({ width: expectedWidth, height: 20 });
    });

    it('produces a 2-screw layout when random is 0', () => {
      const def = makeDefinition({ category: 'composite', id: 'capsule', dimensions: { type: 'fixed', height: 20 } });
      // random 0.0 -> screwCount = floor(0)+2 = 2; width = 2*(2r) + 1*5 = 4r+5.
      const width = 2 * (r * 2) + 1 * 5;
      const expectedWidth = Math.max(Math.round(width), 20);
      expect(generateDimensions(def, 0, fakeRng([], 0.0))).toEqual({ width: expectedWidth, height: 20 });
    });

    it('produces a 5-screw layout when random is near 1', () => {
      const def = makeDefinition({ category: 'composite', id: 'capsule', dimensions: { type: 'fixed', height: 20 } });
      // random 0.99 -> screwCount = floor(3.96)+2 = 5; width = 5*(2r) + 4*5 = 10r+20.
      const width = 5 * (r * 2) + 4 * 5;
      const expectedWidth = Math.max(Math.round(width), 20);
      expect(generateDimensions(def, 0, fakeRng([], 0.99))).toEqual({ width: expectedWidth, height: 20 });
    });

    it('returns null for an unknown composite id', () => {
      const def = makeDefinition({ category: 'composite', id: 'mystery', dimensions: { type: 'fixed' } });
      expect(generateDimensions(def, 0, fakeRng([]))).toBeNull();
    });
  });
});
