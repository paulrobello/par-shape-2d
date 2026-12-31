'use client';

import React, { useCallback, useId, useState } from 'react';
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
  const inputId = useId();
  const [draftValue, setDraftValue] = useState(String(value ?? ''));
  const [isEditing, setIsEditing] = useState(false);

  const handleChange = useCallback((event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const rawValue = event.target.value;
    setDraftValue(rawValue);
    if (type !== 'number') {
      onChange(path, coerceFieldValue(rawValue, type, (event.target as HTMLInputElement).checked));
    }
  }, [path, type, onChange]);

  const commitNumber = useCallback(() => {
    if (type !== 'number' || draftValue.trim() === '') { setIsEditing(false); return; }
    const parsed = Number(draftValue);
    if (Number.isFinite(parsed)) {
      const clamped = Math.max(min ?? -Infinity, Math.min(max ?? Infinity, parsed));
      const number = path === 'dimensions.sides' || path === 'screwPlacement.perimeterPoints' ? Math.round(clamped) : clamped;
      if (number !== value) onChange(path, number);
    }
    setIsEditing(false);
  }, [draftValue, min, max, onChange, path, type, value]);

  return (
    <div className="inspector-field">
      <label className="inspector-field__label" htmlFor={inputId} style={{ color: error ? theme.status.error : undefined }}>
        {label}
      </label>

      {type === 'select' ? (
        <select
          id={inputId}
          value={String(value || '')}
          onChange={handleChange}
          disabled={disabled}
          className="inspector-field__control"
          style={buildInputBoxStyle(theme, error, disabled, 'pointer')}
        >
          {options?.map(option => (
            <option key={String(option)} value={String(option)}>{String(option)}</option>
          ))}
        </select>
      ) : type === 'boolean' ? (
        <input
          id={inputId}
          type="checkbox"
          checked={Boolean(value) || false}
          onChange={handleChange}
          disabled={disabled}
          className="inspector-field__checkbox"
          aria-label={label}
          style={{ cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.6 : 1 }}
        />
      ) : (
        <input
          id={inputId}
          type={type}
          value={isEditing ? draftValue : String(value ?? '')}
          min={min}
          max={max}
          step={step}
          onChange={handleChange}
          onFocus={() => {
            if (type === 'number') {
              setDraftValue(String(value ?? ''));
              setIsEditing(true);
            }
          }}
          onBlur={commitNumber}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur();
          }}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          inputMode={type === 'number' ? 'decimal' : undefined}
          className="inspector-field__control"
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
