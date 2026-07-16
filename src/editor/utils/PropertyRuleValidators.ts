/**
 * Property rule validators (QA-003).
 *
 * Extracted verbatim from `PropertyManager.validateProperty` (cc 24): the six
 * sequential checks (required / type / number-range / enum / pattern / custom)
 * are now pure functions returning the error message or `undefined`. The
 * pipeline runs them in the original order and reports the first failure, so
 * output is value-identical to the original early-return chain.
 */

/** A single validation rule for one property path. */
export interface PropertyValidationRule {
  required?: boolean;
  type?: 'string' | 'number' | 'boolean' | 'object' | 'array';
  min?: number;
  max?: number;
  enum?: unknown[];
  pattern?: RegExp;
  custom?: (value: unknown) => string | null; // Returns error message or null if valid
}

/** Required check: a required field must be a non-empty value. */
export function checkRequired(rule: PropertyValidationRule, value: unknown): string | undefined {
  if (rule.required && (value === undefined || value === null || value === '')) {
    return 'This field is required';
  }
  return undefined;
}

/** Type check: when typed, the runtime type (arrays as 'array') must match. */
export function checkType(rule: PropertyValidationRule, value: unknown): string | undefined {
  if (value !== undefined && value !== null && rule.type) {
    const actualType = Array.isArray(value) ? 'array' : typeof value;
    if (actualType !== rule.type) {
      return `Expected ${rule.type}, got ${actualType}`;
    }
  }
  return undefined;
}

/** Number range check: only applies to number-typed rules with a number value. */
export function checkNumberRange(rule: PropertyValidationRule, value: unknown): string | undefined {
  if (rule.type === 'number' && typeof value === 'number') {
    if (rule.min !== undefined && value < rule.min) {
      return `Value must be at least ${rule.min}`;
    }
    if (rule.max !== undefined && value > rule.max) {
      return `Value must be at most ${rule.max}`;
    }
  }
  return undefined;
}

/** Enum check: the value must be a member of the allowed list. */
export function checkEnum(rule: PropertyValidationRule, value: unknown): string | undefined {
  if (rule.enum && !rule.enum.includes(value)) {
    return `Value must be one of: ${rule.enum.join(', ')}`;
  }
  return undefined;
}

/** Pattern check: string values must match the configured regex. */
export function checkPattern(rule: PropertyValidationRule, value: unknown): string | undefined {
  if (rule.pattern && typeof value === 'string' && !rule.pattern.test(value)) {
    return 'Invalid format';
  }
  return undefined;
}

/** Custom check: defers to the rule's custom validator (truthy = error). */
export function checkCustom(rule: PropertyValidationRule, value: unknown): string | undefined {
  if (rule.custom) {
    const customError = rule.custom(value);
    if (customError) {
      return customError;
    }
  }
  return undefined;
}

/**
 * Run all checks in order, returning the first failure's message (or
 * `undefined` when every check passes).
 */
export function validatePropertyRule(rule: PropertyValidationRule, value: unknown): string | undefined {
  return (
    checkRequired(rule, value) ??
    checkType(rule, value) ??
    checkNumberRange(rule, value) ??
    checkEnum(rule, value) ??
    checkPattern(rule, value) ??
    checkCustom(rule, value)
  );
}
