import React from 'react';
import MobileBottomSheet from './MobileBottomSheet';

interface MobileConfirmSheetProps {
  open: boolean;
  shape?: 'default' | 'subtle';
  title: string;
  description: React.ReactNode;
  errorMessage?: string;
  confirmLabel: string;
  confirmDisabled?: boolean;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
  sheetClassName?: string;
  themeVariables?: React.CSSProperties;
  header?: React.ReactNode;
  showHandle?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

const buttonBase = 'inline-flex min-h-[52px] items-center justify-center px-4 text-[length:var(--tm-font-size-body)] font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-brand-primary)] focus-visible:ring-offset-2';

const MobileConfirmSheet: React.FC<MobileConfirmSheetProps> = ({
  open,
  title,
  description,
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
        <p className="text-pretty text-[length:var(--tm-font-size-body)] font-medium leading-6 text-[var(--tm-text-secondary)]">{description}</p>
        {errorMessage && <p role="alert" className="mt-3 text-[length:var(--tm-font-size-compact)] leading-5 text-[var(--tm-status-negative-strong)]">{errorMessage}</p>}
        <div className={`grid grid-cols-2 ${shape === 'subtle' ? 'mt-[var(--tm-layout-card-gap)] gap-[var(--tm-layout-card-gap)]' : 'mt-5 gap-3'}`}>
          <button type="button" onClick={onClose} className={`${buttonBase} ${shape === 'subtle' ? 'rounded-[var(--tm-radius-control-compact)]' : 'rounded-[var(--tm-radius-control)]'} border border-[var(--tm-border-control)] bg-[var(--tm-bg-surface)] text-[var(--tm-text-secondary)]`}>
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={confirmDisabled}
            className={`${buttonBase} ${shape === 'subtle' ? 'rounded-[var(--tm-radius-control-compact)]' : 'rounded-[var(--tm-radius-control)]'} disabled:opacity-60 ${tone === 'danger' ? 'bg-[var(--tm-status-negative)] text-[var(--tm-text-inverse)]' : 'bg-[var(--tm-brand-primary)] text-[var(--tm-brand-primary-foreground,var(--tm-text-inverse))] active:bg-[var(--tm-brand-primary-pressed)]'}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </MobileBottomSheet>
  );
};

export default MobileConfirmSheet;
