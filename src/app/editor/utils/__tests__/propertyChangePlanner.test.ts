import { describe, it, expect } from 'vitest';
import { planPropertyChange, type DimensionsLike } from '../propertyChangePlanner';

const range = (min: number, max: number) => ({ min, max });

describe('planPropertyChange — dimensions.type → fixed (collapse ranges)', () => {
  it('emits the rounded average for each range field, then the type change', () => {
    const dimensions: DimensionsLike = {
      type: 'random',
      radius: range(10, 30), // avg 20
      width: range(20, 40), // avg 30
      height: range(10, 50), // avg 30
      scale: range(1, 3), // avg 2 -> toFixed(1) -> 2
    };

    const plan = planPropertyChange('dimensions.type', 'fixed', dimensions);

    expect(plan).toEqual([
      { path: 'dimensions.radius', value: 20 },
      { path: 'dimensions.width', value: 30 },
      { path: 'dimensions.height', value: 30 },
      { path: 'dimensions.scale', value: 2 },
      { path: 'dimensions.type', value: 'fixed' },
    ]);
  });

  it('rounds scale to one decimal place (not integer)', () => {
    const plan = planPropertyChange('dimensions.type', 'fixed', { scale: range(1, 4) });
    expect(plan).toEqual([
      { path: 'dimensions.scale', value: 2.5 },
      { path: 'dimensions.type', value: 'fixed' },
    ]);
  });

  it('skips scalar (non-range) fields when collapsing to fixed', () => {
    const plan = planPropertyChange('dimensions.type', 'fixed', { radius: 20, width: range(20, 40) });
    expect(plan).toEqual([
      { path: 'dimensions.width', value: 30 },
      { path: 'dimensions.type', value: 'fixed' },
    ]);
  });

  it('still emits the type change when dimensions is undefined', () => {
    expect(planPropertyChange('dimensions.type', 'fixed', undefined)).toEqual([
      { path: 'dimensions.type', value: 'fixed' },
    ]);
  });
});

describe('planPropertyChange — dimensions.type → random (expand scalars)', () => {
  it('emits a min/max range for each scalar field, then the type change', () => {
    const dimensions: DimensionsLike = {
      radius: 20, // -> {16, 24}
      width: 30, // -> {24, 36}
      height: 30, // -> {24, 36}
      scale: 2, // -> {1.6, 2.4}
    };

    const plan = planPropertyChange('dimensions.type', 'random', dimensions);

    expect(plan).toEqual([
      { path: 'dimensions.radius', value: range(16, 24) },
      { path: 'dimensions.width', value: range(24, 36) },
      { path: 'dimensions.height', value: range(24, 36) },
      { path: 'dimensions.scale', value: range(1.6, 2.4) },
      { path: 'dimensions.type', value: 'random' },
    ]);
  });

  it('clamps radius min to >=5 and width/height min to >=10', () => {
    const plan = planPropertyChange('dimensions.type', 'random', { radius: 4, width: 8, height: 8 });
    expect(plan).toEqual([
      { path: 'dimensions.radius', value: range(5, 5) }, // max(5, round(3.2))=5, round(4.8)=5
      { path: 'dimensions.width', value: range(10, 10) }, // max(10, round(6.4))=10, round(9.6)=10
      { path: 'dimensions.height', value: range(10, 10) },
      { path: 'dimensions.type', value: 'random' },
    ]);
  });

  it('skips range (non-scalar) fields when expanding to random', () => {
    const plan = planPropertyChange('dimensions.type', 'random', { radius: range(10, 30), scale: 2 });
    expect(plan).toEqual([
      { path: 'dimensions.scale', value: range(1.6, 2.4) },
      { path: 'dimensions.type', value: 'random' },
    ]);
  });
});

describe('planPropertyChange — fixed-mode .min/.max rewrite', () => {
  it('rewrites a .min edit to the base dimension path and stops (no fall-through)', () => {
    const plan = planPropertyChange('dimensions.width.min', 42, { type: 'fixed', width: 30 });
    expect(plan).toEqual([{ path: 'dimensions.width', value: 42 }]);
  });

  it('rewrites a .max edit to the base dimension path', () => {
    const plan = planPropertyChange('dimensions.radius.max', 99, { type: 'fixed', radius: 20 });
    expect(plan).toEqual([{ path: 'dimensions.radius', value: 99 }]);
  });

  it('does NOT rewrite when not in fixed mode (falls through)', () => {
    const plan = planPropertyChange('dimensions.width.min', 42, { type: 'random', width: range(10, 30) });
    expect(plan).toEqual([{ path: 'dimensions.width.min', value: 42 }]);
  });
});

describe('planPropertyChange — plain fall-through', () => {
  it('emits a single edit for an unrelated path', () => {
    expect(planPropertyChange('name', 'My Shape', { type: 'fixed' })).toEqual([
      { path: 'name', value: 'My Shape' },
    ]);
  });

  it('falls through when dimensions.type is edited to an unknown value', () => {
    expect(planPropertyChange('dimensions.type', 'bogus', { type: 'fixed' })).toEqual([
      { path: 'dimensions.type', value: 'bogus' },
    ]);
  });

  it('falls through for a non-.min/.max path even in fixed mode', () => {
    expect(planPropertyChange('dimensions.sides', 6, { type: 'fixed' })).toEqual([
      { path: 'dimensions.sides', value: 6 },
    ]);
  });
});
