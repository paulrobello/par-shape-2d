/**
 * Pure helpers backing {@link FormField}.
 *
 * Extracted so the value-coercion and the shared select/text-input styling
 * (whose many `error`/`disabled` ternaries drove FormField to cognitive
 * complexity 21) live outside the component body and are unit-testable.
 */

import type { CSSProperties } from 'react';
import type { EditorTheme } from '@/editor/utils/theme';
import type { FormFieldType } from './propertyFieldDescriptors';

/**
 * Coerces a raw input-string value into the typed value for a field.
 *
 * Numbers parse (NaN falls back to 0), booleans read the checkbox's `checked`,
 * everything else passes through as the raw string.
 */
export function coerceFieldValue(rawValue: string, type: FormFieldType, checked: boolean): unknown {
  if (type === 'number') {
    const parsed = parseFloat(rawValue);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  if (type === 'boolean') return checked;
  return rawValue;
}

type InputCursor = 'pointer' | 'text';

/** Shared style for the select and text/number `<input>` variants. */
export function buildInputBoxStyle(
  theme: EditorTheme,
  error: string | undefined,
  disabled: boolean | undefined,
  cursor: InputCursor,
): CSSProperties {
  return {
    width: '100%',
    padding: '6px',
    border: `1px solid ${error ? theme.status.error : theme.input.border}`,
    borderRadius: '4px',
    fontSize: '12px',
    color: disabled ? theme.text.disabled : theme.input.text,
    backgroundColor: disabled ? theme.background.secondary : theme.input.background,
    cursor: disabled ? 'not-allowed' : cursor,
    opacity: disabled ? 0.6 : 1,
  };
}
