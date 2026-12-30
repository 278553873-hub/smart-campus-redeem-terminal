import React from 'react';

interface MobileQuoteNoteProps {
  ariaLabel: string;
  summary: React.ReactNode;
  supplement?: React.ReactNode;
  className?: string;
  iconClassName?: string;
}

const MobileQuoteNote: React.FC<MobileQuoteNoteProps> = ({
  ariaLabel,
  summary,
  supplement,
  className = '',
  iconClassName,
}) => (
  <div
    role="note"
    aria-label={ariaLabel}
    className={`flex items-start gap-2.5 rounded-[var(--tm-radius-inner)] bg-[var(--tm-bg-surface-soft)] px-3.5 py-2.5 ${className}`}
  >
    <span
      aria-hidden="true"
      className={`mt-0.5 w-[3px] shrink-0 self-stretch rounded-full ${
        iconClassName ? `bg-current ${iconClassName}` : 'bg-[var(--tm-brand-primary-pressed)]'
      }`}
    />
    <div className="min-w-0 flex-1">
      <p className="text-pretty text-[length:var(--tm-font-size-compact)] font-semibold leading-5 text-[var(--tm-text-primary)]">{summary}</p>
      {supplement && (
        <p className="mt-0.5 text-pretty text-[length:var(--tm-font-size-meta)] font-medium leading-5 text-[var(--tm-text-secondary)]">{supplement}</p>
      )}
    </div>
  </div>
);

export default MobileQuoteNote;
