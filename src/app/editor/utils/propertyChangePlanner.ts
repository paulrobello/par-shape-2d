/**
 * Pure planner for PropertyPanel's dimension-type property changes.
 *
 * `handlePropertyChange` previously interleaved four concerns — collapsing a
 * random range to its average when switching to `fixed`, expanding a fixed
 * scalar to a min/max range when switching to `random`, rewriting a `.min`/
 * `.max` edit to its base dimension path, and the plain fall-through — which
 * pushed it to cognitive complexity 37. This module captures that decision
 * logic as a pure function returning the ordered list of `{ path, value }`
 * emits the handler should fire, so it is unit-testable and the handler
 * becomes a thin emitter.
 */

export interface DimensionRange {
  min: number;
  max: number;
}

export type DimensionFieldValue = DimensionRange | number;

/** Narrow slice of `ShapeDefinition['dimensions']` that the planner reads. */
export interface DimensionsLike {
  type?: 'fixed' | 'random';
  width?: DimensionFieldValue;
  height?: DimensionFieldValue;
  radius?: DimensionFieldValue;
  scale?: DimensionFieldValue;
}

export interface PropertyChangeEmit {
  path: string;
  value: unknown;
}

/** Dimension fields synced on a fixed↔random transition, in emit order. */
const SYNCED_DIMENSION_FIELDS = ['radius', 'width', 'height', 'scale'] as const;
type SyncedField = (typeof SYNCED_DIMENSION_FIELDS)[number];

function collapseRangeToFixed(field: SyncedField, range: DimensionRange): number {
  const avg = (range.min + range.max) / 2;
  return field === 'scale' ? Number(avg.toFixed(1)) : Math.round(avg);
}

function expandScalarToRandom(field: SyncedField, value: number): DimensionRange {
  switch (field) {
    case 'radius':
      return { min: Math.max(5, Math.round(value * 0.8)), max: Math.round(value * 1.2) };
    case 'width':
    case 'height':
      return { min: Math.max(10, Math.round(value * 0.8)), max: Math.round(value * 1.2) };
    case 'scale':
      return {
        min: Math.max(0.1, Number((value * 0.8).toFixed(1))),
        max: Number((value * 1.2).toFixed(1)),
      };
  }
}

/**
 * Returns the ordered `{ path, value }` emits for a PropertyPanel field edit.
 *
 * - `dimensions.type` → `fixed`: emit the average for every range field, then
 *   the type change itself (fall-through).
 * - `dimensions.type` → `random`: emit a min/max range for every scalar field,
 *   then the type change itself (fall-through).
 * - any `.min`/`.max` edit while in `fixed` mode: rewrite to the base path and
 *   stop (no fall-through).
 * - otherwise: a single emit of the edited `{ path, value }`.
 */
export function planPropertyChange(
  path: string,
  value: unknown,
  dimensions: DimensionsLike | undefined,
): PropertyChangeEmit[] {
  if (path === 'dimensions.type' && (value === 'fixed' || value === 'random')) {
    const emits: PropertyChangeEmit[] = [];
    if (dimensions) {
      for (const field of SYNCED_DIMENSION_FIELDS) {
        const current = dimensions[field];
        if (value === 'fixed' && typeof current === 'object') {
          emits.push({ path: `dimensions.${field}`, value: collapseRangeToFixed(field, current) });
        } else if (value === 'random' && typeof current === 'number') {
          emits.push({ path: `dimensions.${field}`, value: expandScalarToRandom(field, current) });
        }
      }
    }
    emits.push({ path, value });
    return emits;
  }

  // Fixed-mode .min/.max edits rewrite to the base dimension path and stop.
  if (dimensions?.type === 'fixed' && (path.includes('.min') || path.includes('.max'))) {
    return [{ path: path.replace(/\.(min|max)$/, ''), value }];
  }

  return [{ path, value }];
}
