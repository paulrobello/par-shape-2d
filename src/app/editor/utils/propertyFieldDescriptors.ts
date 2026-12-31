/**
 * Pure field descriptors for PropertyPanel's conditional sections.
 *
 * The Dimensions (fixed-vs-random branching across width/height/radius/scale)
 * and Screw Placement (per-strategy fields) sections drove PropertyPanel's
 * render to cognitive complexity 37 via repeated inline ternaries. This module
 * turns that branching into pure descriptor functions returning the ordered
 * list of fields to render; the component maps them to `<FormField>`. Mirrors
 * the ShapePathDescriptor pattern from QA-003.
 */

import type { ShapeDefinition } from '@/types/shapes';

export type FormFieldType = 'text' | 'number' | 'boolean' | 'select';

export interface PropertyFieldDescriptor {
  label: string;
  path: string;
  value: unknown;
  type: FormFieldType;
  options?: string[];
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
}

type Dimensions = ShapeDefinition['dimensions'];
type ScrewPlacement = ShapeDefinition['screwPlacement'];

/** Reads a dotted path from an object, returning undefined when missing. */
export function getNestedValue(obj: unknown, path: string): unknown {
  return path.split('.').reduce((current: unknown, key) => {
    if (current && typeof current === 'object' && !Array.isArray(current)) {
      return (current as Record<string, unknown>)[key];
    }
    return undefined;
  }, obj);
}

interface DimensionFieldConfig {
  field: 'width' | 'height' | 'radius' | 'scale';
  label: string;
  min: number;
  max: number;
  step?: number;
  /** Width/height inputs disable when a radius is set. */
  disabledByRadius: boolean;
}

const DIMENSION_FIELDS: DimensionFieldConfig[] = [
  { field: 'width', label: 'Width', min: 10, max: 1000, disabledByRadius: true },
  { field: 'height', label: 'Height', min: 10, max: 1000, disabledByRadius: true },
  { field: 'radius', label: 'Radius', min: 5, max: 500, disabledByRadius: false },
  { field: 'scale', label: 'Scale', min: 0.1, max: 5.0, step: 0.1, disabledByRadius: false },
];

const DIMENSION_TYPE_OPTIONS = ['fixed', 'random'];

/**
 * Describes the Dimensions section fields for a shape.
 *
 * In `fixed` mode each present dimension is a single number input (preferring
 * a scalar value, falling back to the range's min). In `random` mode each
 * becomes a Min/Max pair. `sides` appears only when set.
 */
export function describeDimensionFields(dimensions: Dimensions | undefined): PropertyFieldDescriptor[] {
  const fields: PropertyFieldDescriptor[] = [
    {
      label: 'Type',
      path: 'dimensions.type',
      value: dimensions?.type,
      type: 'select',
      options: DIMENSION_TYPE_OPTIONS,
    },
  ];

  for (const cfg of DIMENSION_FIELDS) {
    const raw = dimensions?.[cfg.field];
    if (raw === undefined) continue;

    const disabled = cfg.disabledByRadius ? Boolean(dimensions?.radius) : undefined;
    const base = { min: cfg.min, max: cfg.max, step: cfg.step, disabled };

    if (dimensions?.type === 'fixed') {
      fields.push({
        label: cfg.label,
        path: `dimensions.${cfg.field}`,
        value: typeof raw === 'number' ? raw : getNestedValue(raw, 'min'),
        type: 'number',
        ...base,
      });
    } else {
      fields.push({
        label: `${cfg.label} Min`,
        path: `dimensions.${cfg.field}.min`,
        value: getNestedValue(raw, 'min'),
        type: 'number',
        ...base,
      });
      fields.push({
        label: `${cfg.label} Max`,
        path: `dimensions.${cfg.field}.max`,
        value: getNestedValue(raw, 'max'),
        type: 'number',
        ...base,
      });
    }
  }

  if (dimensions?.sides) {
    fields.push({
      label: 'Sides',
      path: 'dimensions.sides',
      value: dimensions.sides,
      type: 'number',
      min: 3,
      max: 12,
    });
  }

  return fields;
}

interface ScrewStrategyFieldConfig {
  label: string;
  path: string;
  min: number;
  max: number;
}

const SCREW_STRATEGY_FIELDS: Partial<Record<ScrewPlacement['strategy'], ScrewStrategyFieldConfig[]>> = {
  corners: [{ label: 'Corner Margin', path: 'screwPlacement.cornerMargin', min: 5, max: 100 }],
  perimeter: [
    { label: 'Perimeter Points', path: 'screwPlacement.perimeterPoints', min: 3, max: 20 },
    { label: 'Perimeter Margin', path: 'screwPlacement.perimeterMargin', min: 5, max: 50 },
  ],
  grid: [{ label: 'Grid Spacing', path: 'screwPlacement.gridSpacing', min: 20, max: 100 }],
  capsule: [{ label: 'Capsule End Margin', path: 'screwPlacement.capsuleEndMargin', min: 5, max: 50 }],
  // 'custom' renders a canvas-click note instead of fields (handled in the component).
};

const SCREW_STRATEGY_OPTIONS = ['corners', 'perimeter', 'grid', 'custom', 'capsule'];

/** Describes the Screw Placement section fields for a shape's strategy. */
export function describeScrewPlacementFields(screwPlacement: ScrewPlacement | undefined): PropertyFieldDescriptor[] {
  const fields: PropertyFieldDescriptor[] = [
    {
      label: 'Strategy',
      path: 'screwPlacement.strategy',
      value: screwPlacement?.strategy,
      type: 'select',
      options: SCREW_STRATEGY_OPTIONS,
    },
  ];

  const strategyFields = (screwPlacement?.strategy && SCREW_STRATEGY_FIELDS[screwPlacement.strategy]) ?? [];
  for (const cfg of strategyFields) {
    fields.push({
      label: cfg.label,
      path: cfg.path,
      value: getNestedValue(screwPlacement, cfg.path.replace('screwPlacement.', '')),
      type: 'number',
      min: cfg.min,
      max: cfg.max,
    });
  }

  fields.push({
    label: 'Min Separation',
    path: 'screwPlacement.minSeparation',
    value: screwPlacement?.minSeparation,
    type: 'number',
    min: 20,
    max: 200,
  });

  return fields;
}

const CATEGORY_OPTIONS = ['basic', 'polygon', 'path', 'composite'];
const PHYSICS_TYPE_OPTIONS = ['rectangle', 'circle', 'polygon', 'fromVertices', 'composite'];
const RENDERING_TYPE_OPTIONS = ['primitive', 'path', 'composite'];

/** Describes the Basic section fields (id, name, category, enabled). */
export function describeBasicFields(shape: ShapeDefinition): PropertyFieldDescriptor[] {
  return [
    { label: 'ID', path: 'id', value: shape.id, type: 'text' },
    { label: 'Name', path: 'name', value: shape.name, type: 'text' },
    { label: 'Category', path: 'category', value: shape.category, type: 'select', options: CATEGORY_OPTIONS },
    { label: 'Enabled', path: 'enabled', value: shape.enabled, type: 'boolean' },
  ];
}

/** Describes the Physics section fields. */
export function describePhysicsFields(physics: ShapeDefinition['physics']): PropertyFieldDescriptor[] {
  return [
    { label: 'Type', path: 'physics.type', value: physics.type, type: 'select', options: PHYSICS_TYPE_OPTIONS },
    { label: 'Decomposition', path: 'physics.decomposition', value: physics.decomposition, type: 'boolean' },
  ];
}

/** Describes the Rendering section fields. */
export function describeRenderingFields(rendering: ShapeDefinition['rendering']): PropertyFieldDescriptor[] {
  return [
    { label: 'Type', path: 'rendering.type', value: rendering.type, type: 'select', options: RENDERING_TYPE_OPTIONS },
    { label: 'Preserve Original Vertices', path: 'rendering.preserveOriginalVertices', value: rendering.preserveOriginalVertices, type: 'boolean' },
  ];
}

/** Describes the Visual section fields. */
export function describeVisualFields(visual: ShapeDefinition['visual']): PropertyFieldDescriptor[] {
  return [{ label: 'Supports Holes', path: 'visual.supportsHoles', value: visual.supportsHoles, type: 'boolean' }];
}

/** Describes the Behavior section fields. */
export function describeBehaviorFields(behavior: ShapeDefinition['behavior']): PropertyFieldDescriptor[] {
  return [
    { label: 'Allow Single Screw', path: 'behavior.allowSingleScrew', value: behavior.allowSingleScrew, type: 'boolean' },
    { label: 'Single Screw Dynamic', path: 'behavior.singleScrewDynamic', value: behavior.singleScrewDynamic, type: 'boolean' },
    {
      label: 'Rotational Inertia Multiplier',
      path: 'behavior.rotationalInertiaMultiplier',
      value: behavior.rotationalInertiaMultiplier,
      type: 'number',
      min: 1,
      max: 10,
      step: 0.1,
    },
  ];
}
