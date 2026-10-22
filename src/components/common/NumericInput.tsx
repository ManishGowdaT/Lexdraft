import React, { useState, useEffect, useRef, useId } from 'react';

interface NumericInputProps {
  value: number | string;
  onChange: (val: number | '') => void;
  className?: string;
  placeholder?: string;
  min?: number;
  max?: number;
  onFocus?: () => void;
  onClick?: () => void;
  id?: string;
}

export const NumericInput: React.FC<NumericInputProps> = ({
  value,
  onChange,
  className,
  placeholder,
  min,
  max,
  onFocus,
  onClick,
  id
}) => {
  // Local string state preserves empty inputs and formatting details (e.g., decimals) during typing
  const [localValue, setLocalValue] = useState<string>(
    value === undefined || value === null || value === '' ? '' : String(value)
  );
  const [touched, setTouched] = useState(false);
  const invalidEdit = useRef(false);
  const errorId = useId();
  const formatValid = localValue === '' || /^-?(?:\d+(?:\.\d+)?|\.\d+)$/.test(localValue) && Number.isFinite(Number(localValue));
  const error = !formatValid ? 'Enter a valid number using digits only.' : localValue !== '' && min !== undefined && Number(localValue) < min ? `Enter a value of ${min} or greater.` : localValue !== '' && max !== undefined && Number(localValue) > max ? `Enter a value of ${max} or less.` : '';

  // Synchronize local value with incoming value prop updates (such as preset autofills)
  useEffect(() => {
    if (invalidEdit.current && typeof value === 'number' && Number.isNaN(value)) return;
    invalidEdit.current = false;
    const numericProp = value === '' || value === undefined || value === null ? '' : Number(value);
    const numericLocal = localValue === '' ? '' : Number(localValue);
    
    if (numericProp !== numericLocal) {
      setLocalValue(value === '' || value === undefined || value === null ? '' : String(value));
    }
  }, [value]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let raw = e.target.value;

    // Regex check: strip leading zeros (e.g., "01" -> "1"), but allow "0" and "0." for decimals
    if (/^0[0-9]+/.test(raw)) {
      raw = raw.replace(/^0+/, '');
      if (raw === '') raw = '0';
    }

    setLocalValue(raw);

    if (raw === '') {
      onChange('');
    } else {
      const num = Number(raw);
      if (/^-?(?:\d+(?:\.\d+)?|\.\d+)$/.test(raw) && Number.isFinite(num)) {
        invalidEdit.current = false;
        onChange(num);
      } else { invalidEdit.current = true; onChange(Number.NaN); }
    }
  };

  const handleBlur = () => {
    setTouched(true);
    if (!formatValid) return; // Keep the exact invalid text for correction.
    if (localValue === '') {
      onChange('');
    } else {
      const num = Number(localValue);
      if (!isNaN(num)) {
        setLocalValue(String(num));
        onChange(num);
      }
    }
  };

  return (
    <><input
      id={id}
      type="text"
      inputMode="decimal"
      aria-invalid={touched && !!error || undefined}
      aria-describedby={touched && error ? errorId : undefined}
      value={localValue}
      onChange={handleChange}
      onBlur={handleBlur}
      onFocus={onFocus}
      onClick={onClick}
      placeholder={placeholder}
      min={min}
      max={max}
      className={className}
    />{touched && error && <span id={errorId} role="alert" className="mt-1 block text-xs text-rose-700 dark:text-rose-300">{error}</span>}</>
  );
};
