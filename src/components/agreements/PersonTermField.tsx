import React, { useState } from 'react';
import type { PersonTermOption } from '../../config/agreements/personFieldOptions';

interface PersonTermFieldProps {
  id: string;
  value: string;
  options: readonly PersonTermOption[];
  onChange: (value: string) => void;
  onFocus?: () => void;
  className: string;
  disabled?: boolean;
  required?: boolean;
  invalid?: boolean;
  maxLength?: number;
  customLabel?: string;
}

const CUSTOM = '__person_term_custom__';

/** A select with a separate custom text route, storing only the chosen text value. */
export const PersonTermField: React.FC<PersonTermFieldProps> = ({
  id,
  value,
  options,
  onChange,
  onFocus,
  className,
  disabled = false,
  required = false,
  invalid = false,
  maxLength,
  customLabel = 'Other / Custom',
}) => {
  const knownValue = options.some(option => option.value === value);
  const [customMode, setCustomMode] = useState(() => Boolean(value) && !knownValue);
  const selected = customMode || (Boolean(value) && !knownValue) ? CUSTOM : value;

  return <div className="space-y-2">
    <select
      id={id}
      value={selected}
      onFocus={onFocus}
      onChange={event => {
        if (event.target.value === CUSTOM) {
          setCustomMode(true);
          return;
        }
        setCustomMode(false);
        onChange(event.target.value);
      }}
      className={className}
      disabled={disabled}
      required={required}
      aria-invalid={invalid}
      aria-label={customMode ? `${id} preset or custom value` : id}
    >
      <option value="">Select...</option>
      {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
      <option value={CUSTOM}>{customLabel}</option>
    </select>
    {selected === CUSTOM && <input
      type="text"
      value={value}
      onFocus={onFocus}
      onChange={event => onChange(event.target.value)}
      className={className}
      disabled={disabled}
      required={required}
      maxLength={maxLength}
      aria-invalid={invalid}
      aria-label={`${id} custom value`}
      placeholder="Enter exact wording"
    />}
  </div>;
};
