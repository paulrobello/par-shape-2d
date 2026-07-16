import { describe, it, expect } from 'vitest';
import { getButtonClasses } from '../ButtonStyles';

/**
 * QA-003 characterization for getButtonClasses. Locks the exact Tailwind
 * classes each variant/size/state produces BEFORE refactoring the repetitive
 * switch-on-variant blocks into a registry. The registry refactor must keep
 * every assertion here passing — and crucially must keep class names as full
 * literal strings (Tailwind's JIT only detects literal classes).
 */
describe('QA-003: getButtonClasses variant/size/state classes', () => {
  describe('color variants (default medium, enabled)', () => {
    it('primary', () => {
      const c = getButtonClasses({ variant: 'primary' });
      expect(c).toContain('bg-blue-600');
      expect(c).toContain('text-white');
      expect(c).toContain('hover:bg-blue-700');
      expect(c).toContain('shadow-blue-200');
    });

    it('secondary', () => {
      const c = getButtonClasses({ variant: 'secondary' });
      expect(c).toContain('bg-gray-600');
      expect(c).toContain('hover:bg-gray-700');
    });

    it('success', () => {
      const c = getButtonClasses({ variant: 'success' });
      expect(c).toContain('bg-green-600');
      expect(c).toContain('hover:bg-green-700');
    });

    it('danger', () => {
      const c = getButtonClasses({ variant: 'danger' });
      expect(c).toContain('bg-red-600');
      expect(c).toContain('hover:bg-red-700');
    });

    it('warning (note: yellow-500 base, gray-900 text)', () => {
      const c = getButtonClasses({ variant: 'warning' });
      expect(c).toContain('bg-yellow-500');
      expect(c).toContain('text-gray-900');
      expect(c).toContain('hover:bg-yellow-600');
    });

    it('info', () => {
      const c = getButtonClasses({ variant: 'info' });
      expect(c).toContain('bg-cyan-600');
      expect(c).toContain('hover:bg-cyan-700');
    });
  });

  describe('disabled overrides the variant color', () => {
    it('primary + disabled -> grayed, no blue base, opacity + not-allowed', () => {
      const c = getButtonClasses({ variant: 'primary', disabled: true });
      expect(c).toContain('bg-gray-300');
      expect(c).toContain('text-gray-500');
      expect(c).toContain('opacity-60');
      expect(c).toContain('cursor-not-allowed');
      expect(c).not.toContain('bg-blue-600');
      // hover/active color classes are dropped when disabled
      expect(c).not.toContain('hover:bg-blue-700');
    });
  });

  describe('sizes', () => {
    it('small', () => {
      expect(getButtonClasses({ size: 'small' })).toContain('px-3 py-1.5 text-xs');
    });
    it('medium (default)', () => {
      expect(getButtonClasses({})).toContain('px-4 py-2 text-sm');
    });
    it('large', () => {
      expect(getButtonClasses({ size: 'large' })).toContain('px-5 py-3 text-base');
    });
  });

  describe('state flags', () => {
    it('active (enabled) -> pressed translate + shadow', () => {
      const c = getButtonClasses({ active: true });
      expect(c).toContain('translate-y-0.5');
      expect(c).toContain('shadow-md');
    });

    it('active is ignored when disabled', () => {
      const c = getButtonClasses({ active: true, disabled: true });
      expect(c).not.toContain('translate-y-0.5');
    });

    it('fullWidth -> w-full', () => {
      expect(getButtonClasses({ fullWidth: true })).toContain('w-full');
    });
  });

  describe('base classes always present', () => {
    it('layout + transition classes are included regardless of options', () => {
      const c = getButtonClasses({ variant: 'danger', size: 'large' });
      expect(c).toContain('inline-flex items-center justify-center gap-1.5');
      expect(c).toContain('transition-all duration-200 ease-out');
      expect(c).toContain('cursor-pointer');
    });
  });
});
