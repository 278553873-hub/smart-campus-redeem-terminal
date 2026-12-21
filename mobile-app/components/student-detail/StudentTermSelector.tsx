import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import StudentTimeRangeSelector from './StudentTimeRangeSelector';
import StudentTermPickerSheet, { formatCompactStudentTermLabel } from './StudentTermPickerSheet';
import type { StudentTermOption } from '../../domain/studentTerms';
export type { StudentTermOption } from '../../domain/studentTerms';

interface StudentTermSelectorProps {
  value: string;
  options: StudentTermOption[];
  onChange: (value: string) => void;
  ariaLabel?: string;
  variant?: 'default' | 'glass' | 'sunlit-bar';
  trailingMeta?: React.ReactNode;
  pickerThemeVariables?: React.CSSProperties;
}

const StudentTermSelector: React.FC<StudentTermSelectorProps> = ({
  value,
  options,
  onChange,
  ariaLabel = '选择学期',
  variant = 'default',
  trailingMeta,
  pickerThemeVariables,
}) => {
  const [sheetOpen, setSheetOpen] = useState(false);

  if (variant === 'sunlit-bar') {
    const activeOption = options.find(option => option.value === value) ?? options[0];
    const displayLabel = activeOption ? formatCompactStudentTermLabel(activeOption) : '';

    return (
      <>
        <div className="flex min-h-[var(--tm-size-touch)] items-center justify-between gap-[var(--tm-space-2)]">
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            aria-label={`${ariaLabel}，当前${displayLabel}`}
            aria-haspopup="dialog"
            aria-expanded={sheetOpen}
            className="-ml-[var(--tm-space-1)] inline-flex min-h-[var(--tm-size-touch)] min-w-0 items-center gap-[var(--tm-space-1)] rounded-[var(--tm-radius-control-compact)] px-[var(--tm-space-1)] text-left text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-primary)] transition-opacity active:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] motion-reduce:transition-none"
          >
            <span className="min-w-0 truncate">{displayLabel}</span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-75" strokeWidth={2.2} aria-hidden="true" />
          </button>
          {trailingMeta && (
            <div className="shrink-0 text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)]">
              {trailingMeta}
            </div>
          )}
        </div>
        <StudentTermPickerSheet
          open={sheetOpen}
          value={value}
          options={options}
          onSelect={onChange}
          onClose={() => setSheetOpen(false)}
          radioGroupAriaLabel={ariaLabel}
          themeVariables={pickerThemeVariables}
        />
      </>
    );
  }

  return (
    <StudentTimeRangeSelector
      shape={variant === 'glass' ? 'glass' : 'subtle'}
      value={value}
      options={[...options]
        .sort((left, right) => left.startDate.localeCompare(right.startDate))
        .map(option => ({
          value: option.value,
          label: variant === 'glass' ? option.label.replace(/\s+/g, '') : `${option.label}${option.isCurrent ? '（本学期）' : ''}`,
        }))}
      onChange={onChange}
      ariaLabel={ariaLabel}
    />
  );
};

export default StudentTermSelector;
