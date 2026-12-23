import React from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import MobileBottomSheet from './MobileBottomSheet';

export interface MobileConfirmSheetNotice {
  title?: string;
  message: string;
  tone?: 'apricot' | 'negative' | 'neutral';
}

interface MobileConfirmSheetProps {
  open: boolean;
  shape?: 'default' | 'subtle';
  title: string;
  description?: React.ReactNode;
  checklist?: readonly string[];
  notice?: MobileConfirmSheetNotice;
  children?: React.ReactNode;
  errorMessage?: string;
  confirmLabel: string;
  confirmDisabled?: boolean;
  cancelLabel?: string;
  tone?: 'primary' | 'danger' | 'danger-soft';
  sheetClassName?: string;
  themeVariables?: React.CSSProperties;
  header?: React.ReactNode;
  showHandle?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

const NOTICE_TONE_CLASSES: Record<NonNullable<MobileConfirmSheetNotice['tone']>, { container: string; text: string }> = {
  apricot: {
    container: 'border-[var(--tm-accent-apricot-soft-strong)] bg-[var(--tm-accent-apricot-soft)]',
    text: 'text-[var(--tm-accent-apricot-strong)]',
  },
  negative: {
    container: 'border-[var(--tm-status-negative-border)] bg-[var(--tm-status-negative-soft)]',
    text: 'text-[var(--tm-status-negative-strong)]',
  },
  neutral: {
    container: 'border-[var(--tm-border-subtle)] bg-[var(--tm-bg-surface-soft)]',
    text: 'text-[var(--tm-text-secondary)]',
  },
};

const buttonBase = 'inline-flex h-[var(--tm-sheet-action-height)] items-center justify-center px-4 text-[length:var(--tm-sheet-action-font-size)] leading-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]';

const MobileConfirmSheet: React.FC<MobileConfirmSheetProps> = ({
  open,
  title,
  description,
  checklist,
  notice,
  children,
  errorMessage,
  confirmLabel,
  confirmDisabled = false,
  cancelLabel = '取消',
  shape = 'default',
  tone = 'primary',
  sheetClassName,
  themeVariables,
  header,
  showHandle,
  onConfirm,
  onClose,
}) => {
  const isSunlitSheet = Boolean(sheetClassName?.includes('tm-gold-sheet'));
  const noticeToneStyle = NOTICE_TONE_CLASSES[notice?.tone ?? 'apricot'];
  const hasChecklist = Boolean(checklist && checklist.length > 0);

  return (
    <MobileBottomSheet
      open={open}
      title={title}
      header={header}
      showHandle={showHandle}
      contentInset={isSunlitSheet ? 'none' : 'standard'}
      sheetClassName={sheetClassName}
      themeVariables={themeVariables}
      onClose={onClose}
    >
      <div className={isSunlitSheet ? 'tm-gold-sheet-body pb-5' : undefined}>
        {description ? (
          <p className="text-pretty text-[length:var(--tm-font-size-body)] font-medium leading-6 text-[var(--tm-text-secondary)]">{description}</p>
        ) : null}
        {hasChecklist && checklist ? (
          <ul
            aria-label="确认核对要点"
            className={`space-y-2 rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface-soft)] px-3.5 py-3 ${description ? 'mt-3' : ''}`}
          >
            {checklist.map(item => (
              <li
                key={item}
                className="flex items-start gap-2 text-[length:var(--tm-font-size-compact)] font-medium leading-5 text-[var(--tm-text-primary)]"
              >
                <CheckCircle2
                  size={15}
                  strokeWidth={2.1}
                  className="mt-0.5 shrink-0 text-[var(--tm-accent-sky-graphic)]"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {notice ? (
          <div
            role="note"
            className={`flex items-start gap-2 rounded-[var(--tm-radius-control-compact)] border px-3 py-2.5 ${noticeToneStyle.container} ${description || hasChecklist ? 'mt-2.5' : ''}`}
          >
            <AlertCircle
              size={15}
              strokeWidth={2.1}
              className={`mt-0.5 shrink-0 ${noticeToneStyle.text}`}
              aria-hidden="true"
            />
            <div className={`min-w-0 text-[length:var(--tm-font-size-meta)] font-medium leading-5 ${noticeToneStyle.text}`}>
              {notice.title ? <div className="font-semibold">{notice.title}</div> : null}
              <div>{notice.message}</div>
            </div>
          </div>
        ) : null}
        {children}
        {errorMessage && <p role="alert" className="mt-3 text-[length:var(--tm-font-size-compact)] leading-5 text-[var(--tm-status-negative-strong)]">{errorMessage}</p>}
        <div className={`grid grid-cols-2 ${shape === 'subtle' ? 'mt-4 gap-2.5' : 'mt-5 gap-3'}`}>
          <button
            type="button"
            onClick={onClose}
            className={`${buttonBase} ${shape === 'subtle' ? 'rounded-[var(--tm-radius-control-compact)]' : 'rounded-[var(--tm-radius-control)]'} font-medium ${isSunlitSheet ? 'bg-[var(--tm-gold-sheet-secondary-btn-bg,var(--tm-bg-surface-soft))] text-[var(--tm-text-primary)] active:bg-[var(--tm-gold-sheet-secondary-btn-pressed-bg,var(--tm-bg-surface-muted))]' : 'border border-[var(--tm-border-control)] bg-[var(--tm-bg-surface)] text-[var(--tm-text-secondary)]'}`}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={confirmDisabled}
            className={`${buttonBase} ${shape === 'subtle' ? 'rounded-[var(--tm-radius-control-compact)]' : 'rounded-[var(--tm-radius-control)]'} font-semibold transition-colors [transition-duration:var(--tm-duration-fast)] disabled:opacity-60 ${tone === 'danger' ? 'bg-[var(--tm-status-negative)] text-[var(--tm-text-inverse)] active:bg-[var(--tm-status-negative-pressed)]' : tone === 'danger-soft' ? 'bg-[var(--tm-status-negative-soft)] text-[var(--tm-status-negative-strong)] active:bg-[var(--tm-status-negative-border)]' : 'bg-[var(--tm-brand-primary)] text-[var(--tm-brand-primary-foreground,var(--tm-text-inverse))] active:bg-[var(--tm-brand-primary-pressed)]'}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </MobileBottomSheet>
  );
};

export default MobileConfirmSheet;
