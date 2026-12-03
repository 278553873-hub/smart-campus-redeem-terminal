import React, { useId, useState } from 'react';

interface BaseFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  helperText?: string;
  hardMax: number;
  required?: boolean;
  externalError?: string;
  enterKeyHint?: React.HTMLAttributes<HTMLInputElement>['enterKeyHint'];
}

export const PortraitTextInputField: React.FC<BaseFieldProps> = ({
  label,
  value,
  onChange,
  placeholder,
  helperText,
  hardMax,
  required = false,
  externalError,
  enterKeyHint = 'done',
}) => {
  const id = useId();
  const [touched, setTouched] = useState(false);
  const length = value.trim().length;

  const localError = touched && required && length === 0
    ? `请填写${label}`
    : length > hardMax
      ? `不能超过 ${hardMax} 个字符`
      : '';
  const error = externalError || localError;

  const describedBy = [
    helperText ? `${id}-help` : '',
    error ? `${id}-error` : '',
  ].filter(Boolean).join(' ') || undefined;

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-semibold text-[var(--tm-text-primary)]">
        {label}
        {required && <span className="ml-0.5 text-[var(--tm-status-negative)]" aria-hidden="true">*</span>}
      </label>
      <div className="tm-portrait-input-wrap">
        <input
          id={id}
          type="text"
          value={value}
          required={required}
          maxLength={hardMax + 20}
          placeholder={placeholder}
          enterKeyHint={enterKeyHint}
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={describedBy}
          onBlur={() => setTouched(true)}
          onChange={event => onChange(event.target.value)}
          className="tm-portrait-field-input"
        />
        <span
          aria-hidden="true"
          className={`tm-portrait-counter tm-portrait-counter--input ${error ? 'tm-portrait-counter--error' : ''}`}
        >
          {length}/{hardMax}
        </span>
      </div>
      {helperText && !error && (
        <p id={`${id}-help`} className="text-xs leading-5 text-[var(--tm-text-secondary)]">
          {helperText}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs font-medium leading-5 text-[var(--tm-status-negative-strong)]">
          {error}
        </p>
      )}
    </div>
  );
};

interface TextareaFieldProps extends Omit<BaseFieldProps, 'enterKeyHint'> {
  rows?: number;
}

export const PortraitTextareaField: React.FC<TextareaFieldProps> = ({
  label,
  value,
  onChange,
  placeholder,
  helperText,
  hardMax,
  required = false,
  externalError,
  rows = 3,
}) => {
  const id = useId();
  const [touched, setTouched] = useState(false);
  const length = value.trim().length;

  const localError = touched && required && length === 0
    ? `请填写${label}`
    : length > hardMax
      ? `不能超过 ${hardMax} 个字符`
      : '';
  const error = externalError || localError;

  const describedBy = [
    helperText ? `${id}-help` : '',
    error ? `${id}-error` : '',
  ].filter(Boolean).join(' ') || undefined;

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-semibold text-[var(--tm-text-primary)]">
        {label}
        {required && <span className="ml-0.5 text-[var(--tm-status-negative)]" aria-hidden="true">*</span>}
      </label>
      <div className="tm-portrait-input-wrap">
        <textarea
          id={id}
          rows={rows}
          value={value}
          required={required}
          maxLength={hardMax + 40}
          placeholder={placeholder}
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={describedBy}
          onBlur={() => setTouched(true)}
          onChange={event => onChange(event.target.value)}
          className="tm-portrait-field-textarea"
        />
        <span
          aria-hidden="true"
          className={`tm-portrait-counter tm-portrait-counter--textarea ${error ? 'tm-portrait-counter--error' : ''}`}
        >
          {length}/{hardMax}
        </span>
      </div>
      {helperText && !error && (
        <p id={`${id}-help`} className="text-xs leading-5 text-[var(--tm-text-secondary)]">
          {helperText}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs font-medium leading-5 text-[var(--tm-status-negative-strong)]">
          {error}
        </p>
      )}
    </div>
  );
};
