'use client';

import React, { useCallback } from 'react';
import type { EditorTheme } from '@/editor/utils/theme';
import { coerceFieldValue, buildInputBoxStyle } from '@/app/editor/utils/formFieldUtils';

export interface FormFieldProps {
  label: string;
  path: string;
  value: unknown;
  type: 'text' | 'number' | 'boolean' | 'select';
  options?: string[];
  min?: number;
  max?: number;
  step?: number;
  onChange: (path: string, value: unknown) => void;
  error?: string;
  disabled?: boolean;
  theme: EditorTheme;
}

/** Renders a single labeled editor property input (text/number/boolean/select). */
export const FormField: React.FC<FormFieldProps> = ({
  label,
  path,
  value,
  type,
  options,
  min,
  max,
  step,
  onChange,
  error,
  disabled,
  theme
}) => {
  const handleChange = useCallback((event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    onChange(path, coerceFieldValue(event.target.value, type, (event.target as HTMLInputElement).checked));
  }, [path, type, onChange]);

  return (
    <div style={{ marginBottom: '12px' }}>
      <label style={{
        display: 'block',
        fontSize: '12px',
        fontWeight: 'bold',
        marginBottom: '4px',
        color: error ? theme.status.error : theme.text.secondary
      }}>
        {label}
      </label>

      {type === 'select' ? (
        <select
          value={String(value || '')}
          onChange={handleChange}
          disabled={disabled}
          style={buildInputBoxStyle(theme, error, disabled, 'pointer')}
        >
          {options?.map(option => (
            <option key={String(option)} value={String(option)}>{String(option)}</option>
          ))}
        </select>
      ) : type === 'boolean' ? (
        <input
          type="checkbox"
          checked={Boolean(value) || false}
          onChange={handleChange}
          disabled={disabled}
          style={{
            marginTop: '4px',
            cursor: disabled ? 'not-allowed' : 'pointer',
            opacity: disabled ? 0.6 : 1,
          }}
        />
      ) : (
        <input
          type={type}
          value={String(value || '')}
          min={min}
          max={max}
          step={step}
          onChange={handleChange}
          disabled={disabled}
          style={buildInputBoxStyle(theme, error, disabled, 'text')}
        />
      )}

      {error && (
        <div style={{
          fontSize: '11px',
          color: theme.status.error,
          marginTop: '2px'
        }}>
          {error}
        </div>
      )}
    </div>
  );
};
