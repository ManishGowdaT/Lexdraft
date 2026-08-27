import React, { useState, useEffect } from 'react';

interface NumericInputProps {
  value: number | string;
  onChange: (val: number | '') => void;
  className?: string;
  placeholder?: string;
  min?: number;
  max?: number;
  onFocus?: () => void;
  onClick?: () => void;
}

export const NumericInput: React.FC<NumericInputProps> = ({
  value,
  onChange,
  className,
  placeholder,
  min,
  max,
  onFocus,
  onClick
}) => {
  // Local string state preserves empty inputs and formatting details (e.g., decimals) during typing
  const [localValue, setLocalValue] = useState<string>(
    value === undefined || value === null || value === '' ? '' : String(value)
  );

  // Synchronize local value with incoming value prop updates (such as preset autofills)
  useEffect(() => {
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
      if (!isNaN(num)) {
        onChange(num);
      }
    }
  };

  const handleBlur = () => {
    if (localValue === '') {
      onChange('');
    } else {
      const num = Number(localValue);
      if (!isNaN(num)) {
        setLocalValue(String(num));
        onChange(num);
      } else {
        setLocalValue('');
        onChange('');
      }
    }
  };

  return (
    <input
      type="number"
      value={localValue}
      onChange={handleChange}
      onBlur={handleBlur}
      onFocus={onFocus}
      onClick={onClick}
      placeholder={placeholder}
      min={min}
      max={max}
      className={className}
    />
  );
};
