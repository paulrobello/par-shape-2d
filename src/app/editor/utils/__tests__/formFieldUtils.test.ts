import { describe, it, expect } from 'vitest';
import type { EditorTheme } from '@/editor/utils/theme';
import { coerceFieldValue, buildInputBoxStyle } from '../formFieldUtils';

const theme = {
  status: { error: '#f00' },
  input: { border: '#ccc', text: '#111', background: '#fff' },
  text: { disabled: '#aaa' },
  background: { secondary: '#eee' },
} as unknown as EditorTheme;

describe('coerceFieldValue', () => {
  it('parses a number string', () => {
    expect(coerceFieldValue('42', 'number', false)).toBe(42);
  });

  it('falls back to 0 for a non-numeric number field', () => {
    expect(coerceFieldValue('abc', 'number', false)).toBe(0);
  });

  it('reads the checkbox state for a boolean field', () => {
    expect(coerceFieldValue('on', 'boolean', true)).toBe(true);
    expect(coerceFieldValue('on', 'boolean', false)).toBe(false);
  });

  it('passes the raw string through for text/select fields', () => {
    expect(coerceFieldValue('hello', 'text', false)).toBe('hello');
    expect(coerceFieldValue('circle', 'select', false)).toBe('circle');
  });
});

describe('buildInputBoxStyle', () => {
  it('uses the error border color when error is set', () => {
    expect(buildInputBoxStyle(theme, 'bad', false, 'text').border).toBe('1px solid #f00');
  });

  it('uses the normal border color when there is no error', () => {
    expect(buildInputBoxStyle(theme, undefined, false, 'text').border).toBe('1px solid #ccc');
  });

  it('reflects the requested cursor when not disabled', () => {
    expect(buildInputBoxStyle(theme, undefined, false, 'pointer').cursor).toBe('pointer');
    expect(buildInputBoxStyle(theme, undefined, false, 'text').cursor).toBe('text');
  });

  it('overrides cursor and dims opacity when disabled', () => {
    const style = buildInputBoxStyle(theme, undefined, true, 'text');
    expect(style.cursor).toBe('not-allowed');
    expect(style.opacity).toBe(0.6);
    expect(style.color).toBe('#aaa');
    expect(style.backgroundColor).toBe('#eee');
  });
});
