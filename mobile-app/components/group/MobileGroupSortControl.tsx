import React, { useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { GROUP_SORT_LABELS, GROUP_SORT_OPTIONS, type GroupSort } from '../../../shared/groupListSort';
import { classDetailYellowSheetVariables } from '../../styles/teacherMobileYellowTheme';
import MobileBottomSheet from '../ui/MobileBottomSheet';
import MobileSunlitSheetHeader from '../ui/MobileSunlitSheetHeader';

interface MobileGroupSortControlProps {
  value: GroupSort;
  disabled: boolean;
  onChange: (sort: GroupSort) => void;
}

const MobileGroupSortControl: React.FC<MobileGroupSortControlProps> = ({ value, disabled, onChange }) => {
  const [open, setOpen] = useState(false);
  const closeSheet = () => setOpen(false);

  return (
    <>
      <button
        type="button"
        aria-label={`小组排序，当前${GROUP_SORT_LABELS[value]}`}
        aria-haspopup="dialog"
        aria-expanded={open && !disabled}
        disabled={disabled}
        onClick={() => setOpen(true)}
        className="flex min-h-[var(--tm-size-touch)] items-center gap-1 rounded-[var(--tm-radius-control-compact)] px-1 text-[length:var(--tm-font-size-meta)] text-[var(--tm-text-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] disabled:opacity-50"
      >
        {GROUP_SORT_LABELS[value]}
        <ChevronDown aria-hidden="true" className="h-3 w-3" />
      </button>
      <MobileBottomSheet
        open={open && !disabled}
        title="小组排序"
        header={<MobileSunlitSheetHeader title="小组排序" onClose={closeSheet} />}
        onClose={closeSheet}
        contentInset="none"
        sheetClassName="tm-gold-sheet"
        showHandle={false}
        themeVariables={classDetailYellowSheetVariables as React.CSSProperties}
      >
        <div role="group" aria-label="排序方式" className="tm-gold-sheet-body space-y-1 pb-4">
          {GROUP_SORT_OPTIONS.map(option => (
            <button
              type="button"
              key={option.value}
              aria-pressed={value === option.value}
              onClick={() => {
                onChange(option.value);
                closeSheet();
              }}
              className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-[var(--tm-radius-control-compact)] px-2 text-left text-[length:var(--tm-font-size-body)] text-[var(--tm-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] active:bg-[var(--tm-bg-surface-soft)] ${value === option.value ? 'font-semibold' : 'font-medium'}`}
            >
              {option.label}
              {value === option.value && <Check aria-hidden="true" className="h-5 w-5 text-[var(--tm-text-primary)]" />}
            </button>
          ))}
        </div>
      </MobileBottomSheet>
    </>
  );
};

export default MobileGroupSortControl;
