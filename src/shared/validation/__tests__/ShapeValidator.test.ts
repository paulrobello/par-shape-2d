import { describe, it, expect } from 'vitest';
import { ShapeValidator } from '@/shared/validation/ShapeValidator';

/**
 * Characterization tests for ShapeValidator.validateShapeDefinition's public
 * contract: structural rejection, required-field enforcement, enum validation,
 * and default application.
 */

const validShape = {
  id: 'test-shape',
  name: 'Test Shape',
  category: 'basic',
  dimensions: { type: 'fixed', reductionFactor: 0.2 },
  physics: { type: 'rectangle' },
  rendering: { type: 'primitive' },
  screwPlacement: { strategy: 'corners' },
};

describe('ShapeValidator.validateShapeDefinition', () => {
  it('rejects non-object input with a clear error', () => {
    const result = ShapeValidator.validateShapeDefinition(null);
    expect(result.isValid).toBe(false);
    expect(result.errors[0]).toMatch(/must be an object/i);
  });

  it('rejects an empty object, reporting the missing core fields', () => {
    const result = ShapeValidator.validateShapeDefinition({});
    expect(result.isValid).toBe(false);
    expect(result.errors.some((e) => e.includes('"id"'))).toBe(true);
    expect(result.errors.some((e) => e.includes('"name"'))).toBe(true);
    expect(result.errors.some((e) => e.includes('"category"'))).toBe(true);
  });

  it('accepts a complete, well-formed shape definition', () => {
    const result = ShapeValidator.validateShapeDefinition(validShape);
    expect(result.isValid).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('rejects an invalid category enum value', () => {
    const result = ShapeValidator.validateShapeDefinition({ ...validShape, category: 'not-a-category' });
    expect(result.isValid).toBe(false);
    expect(result.errors.some((e) => e.includes('"category"'))).toBe(true);
  });

  it('rejects an invalid dimensions.type enum value', () => {
    const result = ShapeValidator.validateShapeDefinition({
      ...validShape,
      dimensions: { type: 'bogus' },
    });
    expect(result.isValid).toBe(false);
    expect(result.errors.some((e) => e.includes('dimensions.type'))).toBe(true);
  });

  it('applies documented defaults when optional fields are omitted', () => {
    const minimal = {
      id: 's',
      name: 'S',
      category: 'basic',
      dimensions: { type: 'fixed' },
      physics: { type: 'rectangle' },
      rendering: { type: 'primitive' },
      screwPlacement: { strategy: 'corners' },
    };
    const result = ShapeValidator.validateShapeDefinition(minimal);
    expect(result.isValid).toBe(true);
    expect(result.appliedDefaults).toContain('screwPlacement.minSeparation');
    expect(result.appliedDefaults).toContain('dimensions.reductionFactor');
  });
});
