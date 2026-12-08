import { mobileSheetActionClass } from './mobileSheetActionStyles';
import React, { useEffect, useState } from 'react';
import './MobileDatePickerSheet.css';
import MobileBottomSheet from './MobileBottomSheet';
import MobileDateCalendar from './MobileDateCalendar';
import MobileMonthWheel from './MobileMonthWheel';
import MobileDateRangeSheet from './MobileDateRangeSheet';
import MobilePeriodPicker, { type MobilePeriodOption, periodTypeLabels } from './MobilePeriodPicker';
import { dateAllowed, localToday, type MobileDateRange } from './mobileDatePickerModel';
import type { MobileDatePickerSheetProps, MobileFixedDatePickerSheetProps } from './mobileDatePickerTypes';

export type { MobileDateRange, MobilePeriodOption };
export type { MobileDatePickerSheetProps } from './mobileDatePickerTypes';
export type { MobileDateRangeSelectionMode } from './mobileDatePickerModel';

/** 日期与月份滚轮先暂存再确认；周期网格点击即生效。 */
export default function MobileDatePickerSheet(props: MobileDatePickerSheetProps) {
  return props.mode === 'range' ? <MobileDateRangeSheet {...props} /> : <MobileFixedDatePickerSheet {...props} />;
}

function MobileFixedDatePickerSheet(props: MobileFixedDatePickerSheetProps) {
  const { open, mode, onClose, shape = 'default' } = props;
  const [draft, setDraft] = useState<MobileDateRange>({ start: props.value, end: props.value });
  const [session, setSession] = useState(0);
  const [settling, setSettling] = useState(false);
  useEffect(() => {
    if (!open) return;
    setDraft({ start: props.value, end: props.value });
    setSession(current => current + 1);
    setSettling(false);
    // 只在重新打开或切换类型时重置草稿；父页面重渲染不覆盖正在选择的日期。
  }, [open, mode]);
  const isMonthWheel = props.mode === 'month' && props.monthSelection === 'wheel';
  const isPeriod = (mode === 'week' || mode === 'month' || mode === 'term') && !isMonthWheel;
  const months = 'periods' in props ? props.periods.filter(period => period.type === 'month').sort((a, b) => a.startDate.localeCompare(b.startDate)) : [];
  const selectedMonth = months.find(period => period.id === draft.start) ?? months.find(period => period.id === props.value) ?? months[0];
  const title = props.title ?? (mode === 'single' ? '选择日期' : `选择${periodTypeLabels[mode]}`);
  const min = 'min' in props ? props.min : undefined;
  const max = 'max' in props ? props.max : undefined;
  const error = isMonthWheel ? (months.some(period => period.id === draft.start) ? '' : '请选择可用月份')
    : dateAllowed(draft.start, min, max) ? '' : '请选择可用日期';
  const complete = () => {
    if (error || settling) return;
    if (props.mode === 'single' || (props.mode === 'month' && props.monthSelection === 'wheel')) props.onConfirm(draft.start);
    onClose();
  };
  const currentPeriod = 'periods' in props ? props.periods.find(period => period.id === props.currentPeriodId && period.type === mode) : undefined;
  const control = `min-h-[var(--tm-size-touch)] ${shape === 'subtle' ? 'rounded-[var(--tm-radius-control-compact)]' : 'rounded-[var(--tm-radius-control)]'} px-3 text-[length:var(--tm-font-size-body)] leading-5 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]`;
  const confirmAppearance = error
    ? 'bg-[var(--tm-input-disabled-bg)] text-[var(--tm-input-disabled-text)]'
    : `bg-[var(--tm-brand-primary)] text-[var(--tm-brand-primary-foreground)] ${settling ? 'opacity-[0.85]' : 'opacity-100'}`;
  const confirmButton = (
    <button type="button" disabled={Boolean(error) || settling} onClick={complete} className={`${mobileSheetActionClass} flex w-full items-center justify-center ${confirmAppearance} font-semibold transition-opacity [transition-duration:var(--tm-duration-fast)] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]`}>
      {props.confirmLabel ?? (isMonthWheel ? '确定' : '完成')}
    </button>
  );
  const footer = isPeriod ? undefined : isMonthWheel ? (
    <div className={`tm-date-range-actions grid grid-cols-2 ${shape === 'subtle' ? 'gap-[var(--tm-layout-card-gap)]' : 'gap-[var(--tm-space-4)]'}`}>
      <button type="button" onClick={onClose} className={`${mobileSheetActionClass} flex items-center justify-center bg-[var(--tm-bg-surface-soft)] font-medium text-[var(--tm-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]`}>取消</button>
      {confirmButton}
    </div>
  ) : confirmButton;
  return (
    <MobileBottomSheet open={open} title={title} onClose={onClose} showHandle={false} contentInset="none" footer={footer} sheetClassName={props.sheetClassName} themeVariables={props.themeVariables} headerAction={!isMonthWheel && currentPeriod && 'periods' in props ? {
      label: mode === 'week' ? '本周' : mode === 'month' ? '本月' : '本学期',
      onClick: () => { props.onConfirm(currentPeriod.id); onClose(); },
    } : undefined}>
      <div className="pt-[var(--tm-sheet-content-gap)] text-[length:var(--tm-font-size-body)] font-medium leading-5">
        {isMonthWheel ? (
          <MobileMonthWheel key={session} value={selectedMonth?.startDate.slice(0, 7) ?? ''} months={months.map(period => period.startDate.slice(0, 7))} onSelect={month => {
            const period = months.find(option => option.startDate.startsWith(`${month}-`));
            if (period) setDraft({ start: period.id, end: period.id });
          }} onSettlingChange={setSettling} />
        ) : 'periods' in props ? (
          <div className="px-[var(--tm-sheet-inline)]"><MobilePeriodPicker shape={shape} key={`${mode}-${open}`} periods={props.periods.filter(period => period.type === mode)} selectedPeriodId={props.value} onSelect={id => { props.onConfirm(id); onClose(); }} /></div>
        ) : (
          <>
            <div className="px-[var(--tm-sheet-inline)] pb-[var(--tm-space-3)]">
              <div className="flex min-h-11 items-center justify-between gap-3 text-[length:var(--tm-font-size-body)] font-medium" aria-live="polite">
                <span>{draft.start || '请选择日期'}</span>
                {mode === 'single' && props.showTodayButton !== false && <button type="button" disabled={!dateAllowed(localToday(), min, max)} onClick={() => { const today = localToday(); setDraft({ start: today, end: today }); setSession(s => s + 1); }} className={`${control} text-[var(--tm-brand-primary-strong)] disabled:text-[var(--tm-text-disabled)]`}>今天</button>}
              </div>
            </div>
            <MobileDateCalendar shape={shape} key={session} value={draft} min={min} max={max} onSelect={date => setDraft({ start: date, end: date })} />
          </>
        )}
      </div>
    </MobileBottomSheet>
  );
}
