import { describe, it, expect } from 'vitest';
import {
  PropertyValidationRule,
  checkRequired,
  checkType,
  checkNumberRange,
  checkEnum,
  checkPattern,
  checkCustom,
  validatePropertyRule,
} from '../PropertyRuleValidators';

const r = (overrides: Partial<PropertyValidationRule> = {}): PropertyValidationRule => overrides;

describe('PropertyRuleValidators', () => {
  describe('checkRequired', () => {
    it('flags a missing value when required', () => {
      expect(checkRequired(r({ required: true }), undefined)).toBe('This field is required');
      expect(checkRequired(r({ required: true }), null)).toBe('This field is required');
    });

    it('flags an empty string when required', () => {
      expect(checkRequired(r({ required: true }), '')).toBe('This field is required');
    });

    it('passes when required and a value is present', () => {
      expect(checkRequired(r({ required: true }), 'x')).toBeUndefined();
      expect(checkRequired(r({ required: true }), 0)).toBeUndefined();
    });

    it('passes when not required, even if missing', () => {
      expect(checkRequired(r({}), undefined)).toBeUndefined();
    });
  });

  describe('checkType', () => {
    it('reports a type mismatch', () => {
      expect(checkType(r({ type: 'string' }), 5)).toBe('Expected string, got number');
    });

    it('classifies arrays as array, not object', () => {
      expect(checkType(r({ type: 'array' }), [1, 2])).toBeUndefined();
      expect(checkType(r({ type: 'object' }), [1, 2])).toBe('Expected object, got array');
    });

    it('skips the check for null or undefined values', () => {
      expect(checkType(r({ type: 'string' }), null)).toBeUndefined();
      expect(checkType(r({ type: 'string' }), undefined)).toBeUndefined();
    });
  });

  describe('checkNumberRange', () => {
    it('enforces min and max', () => {
      expect(checkNumberRange(r({ type: 'number', min: 0 }), -1)).toBe('Value must be at least 0');
      expect(checkNumberRange(r({ type: 'number', max: 10 }), 11)).toBe('Value must be at most 10');
    });

    it('passes for in-range values', () => {
      expect(checkNumberRange(r({ type: 'number', min: 0, max: 10 }), 5)).toBeUndefined();
    });

    it('does not apply to non-number values', () => {
      expect(checkNumberRange(r({ type: 'number', min: 0 }), '5')).toBeUndefined();
    });
  });

  describe('checkEnum', () => {
    it('rejects values outside the allowed list', () => {
      expect(checkEnum(r({ enum: ['a', 'b'] }), 'c')).toBe('Value must be one of: a, b');
    });

    it('passes for a member and when no enum is set', () => {
      expect(checkEnum(r({ enum: ['a', 'b'] }), 'a')).toBeUndefined();
      expect(checkEnum(r({}), 'a')).toBeUndefined();
    });
  });

  describe('checkPattern', () => {
    it('rejects non-matching strings', () => {
      expect(checkPattern(r({ pattern: /^\d+$/ }), 'abc')).toBe('Invalid format');
    });

    it('passes matching strings and skips non-strings', () => {
      expect(checkPattern(r({ pattern: /^\d+$/ }), '123')).toBeUndefined();
      expect(checkPattern(r({ pattern: /^\d+$/ }), 123)).toBeUndefined();
    });
  });

  describe('checkCustom', () => {
    it('surfaces the custom validator error', () => {
      expect(checkCustom(r({ custom: () => 'bad' }), 1)).toBe('bad');
    });

    it('treats a null custom result as valid', () => {
      expect(checkCustom(r({ custom: () => null }), 1)).toBeUndefined();
    });

    it('skips when no custom validator is set', () => {
      expect(checkCustom(r({}), 1)).toBeUndefined();
    });
  });

  describe('validatePropertyRule (pipeline)', () => {
    it('returns undefined when every check passes', () => {
      expect(
        validatePropertyRule(r({ required: true, type: 'number', min: 0, max: 10 }), 5),
      ).toBeUndefined();
    });

    it('reports the first failing check (required before type)', () => {
      expect(validatePropertyRule(r({ required: true, type: 'string' }), undefined)).toBe(
        'This field is required',
      );
    });

    it('reports type before range', () => {
      expect(validatePropertyRule(r({ type: 'number', min: 0 }), 'not a number')).toBe(
        'Expected number, got string',
      );
    });

    it('reports range when type matches but value is out of bounds', () => {
      expect(validatePropertyRule(r({ type: 'number', min: 0, max: 10 }), -1)).toBe(
        'Value must be at least 0',
      );
    });
  });
});
