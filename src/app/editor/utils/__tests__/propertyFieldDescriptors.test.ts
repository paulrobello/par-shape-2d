import { describe, it, expect } from 'vitest';
import type { ShapeDefinition } from '@/types/shapes';
import {
  getNestedValue,
  describeDimensionFields,
  describeScrewPlacementFields,
  describeBasicFields,
  describePhysicsFields,
  describeRenderingFields,
  describeVisualFields,
  describeBehaviorFields,
} from '../propertyFieldDescriptors';

type Dimensions = ShapeDefinition['dimensions'];
type ScrewPlacement = ShapeDefinition['screwPlacement'];

describe('getNestedValue', () => {
  it('reads a dotted path', () => {
    expect(getNestedValue({ a: { b: { c: 5 } } }, 'a.b.c')).toBe(5);
  });

  it('returns undefined for a missing path', () => {
    expect(getNestedValue({ a: 1 }, 'a.b')).toBeUndefined();
  });

  it('returns undefined for null/array intermediates', () => {
    expect(getNestedValue({ a: [1, 2] }, 'a.b')).toBeUndefined();
  });
});

describe('describeDimensionFields', () => {
  it('emits the Type select plus one field per dimension in fixed mode', () => {
    const dims: Dimensions = { type: 'fixed', width: 30, height: 40, radius: 20, scale: 2 };
    const fields = describeDimensionFields(dims);

    expect(fields.map((f) => f.label)).toEqual(['Type', 'Width', 'Height', 'Radius', 'Scale']);
    expect(fields[1]).toMatchObject({ path: 'dimensions.width', value: 30, type: 'number', min: 10, max: 1000 });
    expect(fields[3]).toMatchObject({ path: 'dimensions.radius', value: 20, min: 5, max: 500 });
    expect(fields[4]).toMatchObject({ path: 'dimensions.scale', value: 2, min: 0.1, max: 5.0, step: 0.1 });
  });

  it('emits a Min/Max pair per dimension in random mode', () => {
    const dims: Dimensions = {
      type: 'random',
      width: { min: 20, max: 40 },
      radius: { min: 5, max: 15 },
    };
    const fields = describeDimensionFields(dims);

    expect(fields.map((f) => f.label)).toEqual(['Type', 'Width Min', 'Width Max', 'Radius Min', 'Radius Max']);
    expect(fields[1]).toMatchObject({ path: 'dimensions.width.min', value: 20 });
    expect(fields[2]).toMatchObject({ path: 'dimensions.width.max', value: 40 });
  });

  it('in fixed mode reads the range min when the dimension is not a scalar', () => {
    const dims: Dimensions = { type: 'fixed', width: { min: 25, max: 35 } };
    const fields = describeDimensionFields(dims);
    expect(fields[1]).toMatchObject({ label: 'Width', path: 'dimensions.width', value: 25 });
  });

  it('disables width/height inputs when a radius is set', () => {
    const dims: Dimensions = { type: 'fixed', width: 30, height: 40, radius: 20 };
    const fields = describeDimensionFields(dims);
    const width = fields.find((f) => f.path === 'dimensions.width')!;
    const radius = fields.find((f) => f.path === 'dimensions.radius')!;
    expect(width.disabled).toBe(true);
    expect(radius.disabled).toBeUndefined();
  });

  it('never disables width/height when no radius is set', () => {
    const dims: Dimensions = { type: 'fixed', width: 30, height: 40 };
    expect(describeDimensionFields(dims).find((f) => f.path === 'dimensions.width')!.disabled).toBe(false);
  });

  it('includes Sides only when set', () => {
    expect(describeDimensionFields({ type: 'fixed', sides: 6 }).find((f) => f.label === 'Sides')).toBeTruthy();
    expect(describeDimensionFields({ type: 'fixed' }).find((f) => f.label === 'Sides')).toBeFalsy();
  });

  it('skips dimensions that are not present', () => {
    const fields = describeDimensionFields({ type: 'fixed', radius: 20 });
    expect(fields.map((f) => f.label)).toEqual(['Type', 'Radius']);
  });

  it('returns only the Type select when dimensions is undefined', () => {
    expect(describeDimensionFields(undefined)).toEqual([
      { label: 'Type', path: 'dimensions.type', value: undefined, type: 'select', options: ['fixed', 'random'] },
    ]);
  });
});

describe('describeScrewPlacementFields', () => {
  it('emits the Strategy select and Min Separation always', () => {
    const fields = describeScrewPlacementFields({ strategy: 'corners' });
    expect(fields[0]).toMatchObject({ label: 'Strategy', type: 'select', path: 'screwPlacement.strategy' });
    expect(fields[fields.length - 1]).toMatchObject({ label: 'Min Separation', path: 'screwPlacement.minSeparation' });
  });

  it('corners strategy adds Corner Margin', () => {
    const placement: ScrewPlacement = { strategy: 'corners', cornerMargin: 12 };
    expect(describeScrewPlacementFields(placement).map((f) => f.label)).toEqual([
      'Strategy',
      'Corner Margin',
      'Min Separation',
    ]);
  });

  it('perimeter strategy adds Perimeter Points and Margin', () => {
    const placement: ScrewPlacement = { strategy: 'perimeter', perimeterPoints: 8, perimeterMargin: 10 };
    expect(describeScrewPlacementFields(placement).map((f) => f.label)).toEqual([
      'Strategy',
      'Perimeter Points',
      'Perimeter Margin',
      'Min Separation',
    ]);
  });

  it('grid strategy adds Grid Spacing', () => {
    const placement: ScrewPlacement = { strategy: 'grid', gridSpacing: 40 };
    expect(describeScrewPlacementFields(placement).map((f) => f.label)).toEqual(['Strategy', 'Grid Spacing', 'Min Separation']);
  });

  it('capsule strategy adds Capsule End Margin', () => {
    const placement: ScrewPlacement = { strategy: 'capsule', capsuleEndMargin: 15 };
    expect(describeScrewPlacementFields(placement).map((f) => f.label)).toEqual([
      'Strategy',
      'Capsule End Margin',
      'Min Separation',
    ]);
  });

  it('custom strategy adds no strategy fields (note is rendered by the component)', () => {
    expect(describeScrewPlacementFields({ strategy: 'custom' }).map((f) => f.label)).toEqual([
      'Strategy',
      'Min Separation',
    ]);
  });
});

function makeShape(overrides: Partial<ShapeDefinition> = {}): ShapeDefinition {
  return {
    id: 'shape-1',
    name: 'Test',
    category: 'basic',
    enabled: true,
    dimensions: { type: 'fixed' },
    physics: { type: 'rectangle' },
    rendering: { type: 'primitive' },
    screwPlacement: { strategy: 'corners' },
    visual: {},
    behavior: {},
    ...overrides,
  };
}

describe('describeBasicFields', () => {
  it('emits id, name, category, enabled with typed values', () => {
    const fields = describeBasicFields(makeShape({ id: 'x', name: 'N', category: 'path', enabled: false }));
    expect(fields.map((f) => f.label)).toEqual(['ID', 'Name', 'Category', 'Enabled']);
    expect(fields[0]).toMatchObject({ path: 'id', value: 'x', type: 'text' });
    expect(fields[2]).toMatchObject({ path: 'category', value: 'path', type: 'select' });
    expect(fields[3]).toMatchObject({ path: 'enabled', value: false, type: 'boolean' });
  });
});

describe('describePhysicsFields', () => {
  it('emits Type and Decomposition', () => {
    const fields = describePhysicsFields({ type: 'circle', decomposition: true });
    expect(fields.map((f) => f.label)).toEqual(['Type', 'Decomposition']);
    expect(fields[0]).toMatchObject({ path: 'physics.type', value: 'circle', type: 'select' });
    expect(fields[1]).toMatchObject({ path: 'physics.decomposition', value: true, type: 'boolean' });
  });
});

describe('describeRenderingFields', () => {
  it('emits Type and Preserve Original Vertices', () => {
    const fields = describeRenderingFields({ type: 'path', preserveOriginalVertices: true });
    expect(fields.map((f) => f.label)).toEqual(['Type', 'Preserve Original Vertices']);
    expect(fields[1]).toMatchObject({ path: 'rendering.preserveOriginalVertices', value: true, type: 'boolean' });
  });
});

describe('describeVisualFields', () => {
  it('emits Supports Holes', () => {
    expect(describeVisualFields({ supportsHoles: true })).toEqual([
      { label: 'Supports Holes', path: 'visual.supportsHoles', value: true, type: 'boolean' },
    ]);
  });
});

describe('describeBehaviorFields', () => {
  it('emits the three behavior fields with the inertia multiplier bounds', () => {
    const fields = describeBehaviorFields({
      allowSingleScrew: true,
      singleScrewDynamic: false,
      rotationalInertiaMultiplier: 2.5,
    });
    expect(fields.map((f) => f.label)).toEqual([
      'Allow Single Screw',
      'Single Screw Dynamic',
      'Rotational Inertia Multiplier',
    ]);
    expect(fields[2]).toMatchObject({
      path: 'behavior.rotationalInertiaMultiplier',
      value: 2.5,
      type: 'number',
      min: 1,
      max: 10,
      step: 0.1,
    });
  });
});
