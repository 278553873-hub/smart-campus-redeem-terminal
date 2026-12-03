import React, { useEffect, useMemo, useRef, useState } from 'react';
import MobileBottomSheet from './MobileBottomSheet';
import MobileDateRangePicker from './MobileDateRangePicker';
import MobileMonthWheel from './MobileMonthWheel';
import MobileSunlitSheetHeader from './MobileSunlitSheetHeader';
import TextSelectionControl from './TextSelectionControl';
import { mobileSheetActionClass } from './mobileSheetActionStyles';
import { calendarMonthOptions, calendarMonthRange, dateRangePresets, isCalendarDate, localToday, rangeError, type MobileDateRange, type MobileDateRangeSelectionMode } from './mobileDatePickerModel';
import type { MobileDateRangeSheetProps } from './mobileDatePickerTypes';

const selectionModes = [
  { value: 'month', label: '选择月份' },
  { value: 'range', label: '选择时间段' },
] as const;

const availableMonth = (candidate: string, months: ReadonlyArray<string>) => {
  if (!months.length) return '';
  return months.includes(candidate) ? candidate : candidate < months[0] ? months[0] : months[months.length - 1];
};

/** 两种查询输入共用一个弹层；各自维护草稿，只在确认时输出日期范围。 */
export default function MobileDateRangeSheet(props: MobileDateRangeSheetProps) {
  const { open, value, min, max, onClose, quickResetAction } = props;
  const isSunlitSheet = Boolean(props.sheetClassName?.includes('tm-gold-sheet'));
  const months = useMemo(() => calendarMonthOptions(min, max), [min, max]);
  const committedMode = useRef(props.defaultSelectionMode ?? 'month');
  const [selectionMode, setSelectionMode] = useState<MobileDateRangeSelectionMode>(committedMode.current);
  const [rangeDraft, setRangeDraft] = useState<MobileDateRange>({ ...value });
  const [monthDraft, setMonthDraft] = useState(() => availableMonth((isCalendarDate(value.start) ? value.start : localToday()).slice(0, 7), months));
  const [session, setSession] = useState(0);
  const [settling, setSettling] = useState(false);
  useEffect(() => {
    if (!open) return;
    if (props.defaultSelectionMode) {
      committedMode.current = props.defaultSelectionMode;
    }
    setSelectionMode(committedMode.current);
    setRangeDraft({ ...value });
    const candidate = (isCalendarDate(value.start) ? value.start : localToday()).slice(0, 7);
    setMonthDraft(availableMonth(candidate, months));
    setSession(current => current + 1);
    setSettling(false);
    // 每次打开恢复已确认的模式和值；父页面重渲染不覆盖当前草稿。
  }, [open]);
  const presets = props.showPresets === false ? [] : props.presets ?? dateRangePresets(localToday(), props.currentTerm, min, max);
  const selectedMonth = availableMonth(monthDraft, months);
  const draft = selectionMode === 'month' ? calendarMonthRange(selectedMonth, min, max) : rangeDraft;
  const error = rangeError(draft, min, max) || props.validate?.(draft) || '';
  const complete = () => {
    if (error || settling) return;
    committedMode.current = selectionMode;
    props.onConfirm({ ...draft }, selectionMode);
    onClose();
  };
  const selectMode = (mode: MobileDateRangeSelectionMode) => {
    setSelectionMode(mode);
    setSettling(false);
  };
  const focus = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]';
  const confirmAppearance = error
    ? 'bg-[var(--tm-input-disabled-bg)] text-[var(--tm-input-disabled-text)]'
    : `bg-[var(--tm-brand-primary)] text-[var(--tm-brand-primary-foreground)] active:bg-[var(--tm-brand-primary-pressed,var(--tm-brand-primary))] ${settling ? 'opacity-[0.85]' : 'opacity-100'}`;
  const footer = (
    <div className={`tm-date-range-actions grid grid-cols-2 ${isSunlitSheet ? 'gap-2.5' : 'gap-[var(--tm-space-4)]'}`}>
      <button
        type="button"
        onClick={onClose}
        className={`${mobileSheetActionClass} flex items-center justify-center bg-[var(--tm-gold-sheet-secondary-btn-bg,var(--tm-bg-surface-soft))] active:bg-[var(--tm-gold-sheet-secondary-btn-pressed-bg,var(--tm-bg-surface-muted))] font-medium text-[var(--tm-text-primary)] ${focus}`}
      >
        取消
      </button>
      <button
        type="button"
        disabled={Boolean(error) || settling}
        onClick={complete}
        className={`${mobileSheetActionClass} flex items-center justify-center font-semibold ${confirmAppearance} transition-[opacity,background-color] [transition-duration:var(--tm-duration-fast)] motion-reduce:transition-none ${focus}`}
      >
        {props.confirmLabel ?? '确定'}
      </button>
    </div>
  );

  const sunlitHeader = isSunlitSheet ? (
    <MobileSunlitSheetHeader
      title={props.title ?? '选择日期'}
      closeAriaLabel={`关闭${props.title ?? '选择日期'}`}
      onClose={onClose}
      titleContent={(
        <div
          role="tablist"
          aria-label="日期选择方式"
          className="flex items-center gap-5"
        >
          {selectionModes.map((item, index) => {
            const active = selectionMode === item.value;
            return (
              <button
                key={item.value}
                type="button"
                role="tab"
                aria-selected={active}
                tabIndex={active ? 0 : -1}
                onClick={() => selectMode(item.value)}
                onKeyDown={event => {
                  const next = event.key === 'ArrowRight'
                    ? (index + 1) % selectionModes.length
                    : event.key === 'ArrowLeft'
                      ? (index - 1 + selectionModes.length) % selectionModes.length
                      : event.key === 'Home'
                        ? 0
                        : event.key === 'End'
                          ? selectionModes.length - 1
                          : undefined;
                  if (next === undefined) return;
                  event.preventDefault();
                  selectMode(selectionModes[next].value);
                  event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('button')[next]?.focus();
                }}
                className={`relative -mt-1.5 flex min-h-[36px] items-start rounded-md pt-1.5 pb-2 text-[16px] leading-[22px] whitespace-nowrap transition-colors ${focus} ${
                  active
                    ? 'font-semibold text-[var(--tm-text-primary)]'
                    : 'font-medium text-[var(--tm-text-tertiary)]'
                }`}
              >
                <span>{item.label}</span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-1/2 h-[2.5px] w-5 -translate-x-1/2 rounded-full bg-[var(--tm-domain-accent,var(--tm-brand-primary))]"
                  />
                )}
              </button>
            );
          })}
        </div>
      )}
      rightAction={quickResetAction ? (
        <button
          type="button"
          className="tm-gold-picker-shortcut tm-gold-sheet-close mr-0.5"
          onClick={() => {
            quickResetAction.onClick();
            onClose();
          }}
        >
          <span>{quickResetAction.label}</span>
        </button>
      ) : undefined}
    />
  ) : undefined;

  return (
    <MobileBottomSheet
      open={open}
      title={props.title ?? '选择日期'}
      onClose={onClose}
      showHandle={false}
      contentInset="none"
      flushContentBottom
      footerSpacing={isSunlitSheet ? 'standard' : 'section'}
      footer={footer}
      header={sunlitHeader}
      sheetClassName={props.sheetClassName}
      themeVariables={props.themeVariables}
      titleContent={isSunlitSheet ? undefined : (
        <div className="relative top-[var(--tm-space-2)] flex h-full items-center pl-[var(--tm-space-2)]">
          <TextSelectionControl value={selectionMode} items={selectionModes} onChange={selectMode} ariaLabel="日期选择方式" variant="underline" size="section" static />
        </div>
      )}
    >
      <div
        className={`tm-date-filter-content ${isSunlitSheet ? 'pt-2 pb-0.5' : 'pt-[var(--tm-space-3)]'} text-[length:var(--tm-font-size-body)] font-medium leading-5`}
        data-presets={presets.length > 0}
        data-selection-mode={selectionMode}
        role="tabpanel"
        aria-label={selectionMode === 'month' ? '选择月份' : '选择时间段'}
      >
        {selectionMode === 'month' ? (
          <>
            <MobileMonthWheel key={session} value={selectedMonth} months={months} onSelect={setMonthDraft} onSettlingChange={setSettling} />
            {selectedMonth && error && <p role="status" className="px-[var(--tm-sheet-inline)] pt-3 text-center text-[var(--tm-text-secondary)]">{error}</p>}
          </>
        ) : (
          <MobileDateRangePicker
            key={session}
            value={rangeDraft}
            onChange={setRangeDraft}
            settling={settling}
            onSettlingChange={setSettling}
            presets={presets}
            min={min}
            max={max}
            error={error}
            validate={props.validate}
            sunlit={isSunlitSheet}
          />
        )}
      </div>
    </MobileBottomSheet>
  );
}
