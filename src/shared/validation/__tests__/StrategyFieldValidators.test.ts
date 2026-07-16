import { describe, it, expect } from 'vitest';
import {
  validateStrategySpecificFields,
  validateCornersFields,
  validatePerimeterFields,
  validateGridFields,
  validateCapsuleFields,
  validateCustomFields,
} from '../StrategyFieldValidators';

describe('StrategyFieldValidators', () => {
  describe('validateCornersFields', () => {
    it('passes when cornerMargin is a non-negative number', () => {
      expect(validateCornersFields({ cornerMargin: 0 })).toEqual([]);
      expect(validateCornersFields({ cornerMargin: 30 })).toEqual([]);
    });

    it('passes when cornerMargin is absent', () => {
      expect(validateCornersFields({})).toEqual([]);
    });

    it('reports cornerMargin for a negative value', () => {
      expect(validateCornersFields({ cornerMargin: -1 })).toEqual([
        'screwPlacement.cornerMargin must be a non-negative number',
      ]);
    });
  });

  describe('validatePerimeterFields', () => {
    it('passes for valid points and margin', () => {
      expect(validatePerimeterFields({ perimeterPoints: 8, perimeterMargin: 30 })).toEqual([]);
    });

    it('reports perimeterPoints for a non-positive value', () => {
      expect(validatePerimeterFields({ perimeterPoints: 0 })).toEqual([
        'screwPlacement.perimeterPoints must be a positive number',
      ]);
    });

    it('reports perimeterMargin for a negative value', () => {
      expect(validatePerimeterFields({ perimeterMargin: -5 })).toEqual([
        'screwPlacement.perimeterMargin must be a non-negative number',
      ]);
    });

    it('reports both errors when both fields are invalid', () => {
      const errors = validatePerimeterFields({ perimeterPoints: 0, perimeterMargin: -1 });
      expect(errors).toHaveLength(2);
    });
  });

  describe('validateGridFields', () => {
    it('passes for a positive gridSpacing', () => {
      expect(validateGridFields({ gridSpacing: 40 })).toEqual([]);
    });

    it('reports gridSpacing for a non-positive value', () => {
      expect(validateGridFields({ gridSpacing: 0 })).toEqual([
        'screwPlacement.gridSpacing must be a positive number',
      ]);
    });
  });

  describe('validateCapsuleFields', () => {
    it('reports capsuleEndMargin for a negative value', () => {
      expect(validateCapsuleFields({ capsuleEndMargin: -1 })).toEqual([
        'screwPlacement.capsuleEndMargin must be a non-negative number',
      ]);
    });
  });

  describe('validateCustomFields', () => {
    it('passes when customPositions is absent', () => {
      expect(validateCustomFields({})).toEqual([]);
    });

    it('reports when customPositions is not an array', () => {
      expect(validateCustomFields({ customPositions: 'nope' })).toEqual([
        'screwPlacement.customPositions must be an array',
      ]);
    });

    it('reports each non-object entry by index', () => {
      const errors = validateCustomFields({ customPositions: [42, 'x'] });
      expect(errors).toEqual([
        'screwPlacement.customPositions[0] must be an object',
        'screwPlacement.customPositions[1] must be an object',
      ]);
    });

    it('reports a missing position object and a non-number priority', () => {
      const errors = validateCustomFields({
        customPositions: [{ priority: 'high' }],
      });
      expect(errors).toContain('screwPlacement.customPositions[0].position must be an object with x and y');
      expect(errors).toContain('screwPlacement.customPositions[0].priority must be a number');
    });

    it('passes for a well-formed customPositions array', () => {
      expect(
        validateCustomFields({
          customPositions: [{ position: { x: 0, y: 0 }, priority: 1 }],
        }),
      ).toEqual([]);
    });
  });

  describe('validateStrategySpecificFields (dispatcher)', () => {
    it('routes to the corners validator', () => {
      expect(validateStrategySpecificFields('corners', { cornerMargin: -1 })).toEqual([
        'screwPlacement.cornerMargin must be a non-negative number',
      ]);
    });

    it('routes to the grid validator', () => {
      expect(validateStrategySpecificFields('grid', { gridSpacing: 0 })).toEqual([
        'screwPlacement.gridSpacing must be a positive number',
      ]);
    });

    it('yields no errors for an unknown strategy', () => {
      expect(validateStrategySpecificFields('unknown', { anything: -1 })).toEqual([]);
    });

    it('yields no errors for a known strategy with valid fields', () => {
      expect(validateStrategySpecificFields('capsule', { capsuleEndMargin: 5 })).toEqual([]);
    });
  });
});
