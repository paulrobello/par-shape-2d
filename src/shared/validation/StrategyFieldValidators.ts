/**
 * Strategy-specific screw-placement field validators (QA-003).
 *
 * Extracted verbatim from `ShapeValidator.validateStrategySpecificFields` (cc 23):
 * the `switch (strategy)` is now a strategy-keyed registry of pure validators,
 * each returning its error list. Output is value-identical to the original (same
 * TypeUtils checks, same error strings, same index reporting). Unknown strategies
 * contribute no errors, matching the original switch's lack of a default case.
 */
import { TypeUtils } from './TypeUtils';

/** A validator for one screw-placement strategy: returns the field errors found. */
export type StrategyFieldValidator = (screw: Record<string, unknown>) => string[];

/** `corners` strategy: `cornerMargin` must be a non-negative number when present. */
export function validateCornersFields(screw: Record<string, unknown>): string[] {
  const errors: string[] = [];
  if (screw.cornerMargin !== undefined && !TypeUtils.isNonNegativeNumber(screw.cornerMargin)) {
    errors.push('screwPlacement.cornerMargin must be a non-negative number');
  }
  return errors;
}

/** `perimeter` strategy: `perimeterPoints` positive, `perimeterMargin` non-negative. */
export function validatePerimeterFields(screw: Record<string, unknown>): string[] {
  const errors: string[] = [];
  if (screw.perimeterPoints !== undefined && !TypeUtils.isPositiveNumber(screw.perimeterPoints)) {
    errors.push('screwPlacement.perimeterPoints must be a positive number');
  }
  if (screw.perimeterMargin !== undefined && !TypeUtils.isNonNegativeNumber(screw.perimeterMargin)) {
    errors.push('screwPlacement.perimeterMargin must be a non-negative number');
  }
  return errors;
}

/** `grid` strategy: `gridSpacing` must be a positive number when present. */
export function validateGridFields(screw: Record<string, unknown>): string[] {
  const errors: string[] = [];
  if (screw.gridSpacing !== undefined && !TypeUtils.isPositiveNumber(screw.gridSpacing)) {
    errors.push('screwPlacement.gridSpacing must be a positive number');
  }
  return errors;
}

/** `capsule` strategy: `capsuleEndMargin` must be a non-negative number when present. */
export function validateCapsuleFields(screw: Record<string, unknown>): string[] {
  const errors: string[] = [];
  if (screw.capsuleEndMargin !== undefined && !TypeUtils.isNonNegativeNumber(screw.capsuleEndMargin)) {
    errors.push('screwPlacement.capsuleEndMargin must be a non-negative number');
  }
  return errors;
}

/** `custom` strategy: `customPositions` is an array of `{ position, priority? }`. */
export function validateCustomFields(screw: Record<string, unknown>): string[] {
  const errors: string[] = [];
  if (screw.customPositions !== undefined) {
    if (!TypeUtils.isArray(screw.customPositions)) {
      errors.push('screwPlacement.customPositions must be an array');
    } else {
      const positions = screw.customPositions as unknown[];
      for (let i = 0; i < positions.length; i++) {
        const pos = positions[i];
        if (!TypeUtils.isObject(pos)) {
          errors.push(`screwPlacement.customPositions[${i}] must be an object`);
          continue;
        }
        const posObj = pos as Record<string, unknown>;
        if (!TypeUtils.isObject(posObj.position)) {
          errors.push(`screwPlacement.customPositions[${i}].position must be an object with x and y`);
        }
        if (posObj.priority !== undefined && !TypeUtils.isNumber(posObj.priority)) {
          errors.push(`screwPlacement.customPositions[${i}].priority must be a number`);
        }
      }
    }
  }
  return errors;
}

/** Strategy -> validator registry. */
const STRATEGY_VALIDATORS: Record<string, StrategyFieldValidator> = {
  corners: validateCornersFields,
  perimeter: validatePerimeterFields,
  grid: validateGridFields,
  capsule: validateCapsuleFields,
  custom: validateCustomFields,
};

/**
 * Validate the strategy-specific fields of a screw-placement config. Dispatches
 * by strategy exactly as the original switch did; an unknown strategy yields no
 * errors.
 */
export function validateStrategySpecificFields(strategy: string, screw: Record<string, unknown>): string[] {
  const validator = STRATEGY_VALIDATORS[strategy];
  return validator ? validator(screw) : [];
}
