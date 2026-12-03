import React, { useId, useState } from 'react';
import MobileDateWheel from './MobileDateWheel';
import { localToday, rangeError, setRangeEndpoint, type MobileDateRange, type MobileDateRangePreset } from './mobileDatePickerModel';

interface Props {
  value: MobileDateRange;
  onChange: (value: MobileDateRange) => void;
  presets: ReadonlyArray<MobileDateRangePreset>;
  min?: string;
  max?: string;
  error: string;
  settling?: boolean;
  onSettlingChange?: (settling: boolean) => void;
  validate?: (value: MobileDateRange) => string;
  sunlit?: boolean;
}

/** 起止日期切换，共用一组日期滚轮。 */
export default function MobileDateRangePicker({ value, onChange, presets, min, max, error, settling, onSettlingChange, validate, sunlit = false }: Props) {
  const [activeField, setActiveField] = useState<keyof MobileDateRange>('start');
  const [position, setPosition] = useState(0);
  const errorId = useId();
  const activate = (field: keyof MobileDateRange) => {
    setActiveField(field);
    setPosition(p => p + 1);
    if (!value[field]) {
      const candidate = value.start || localToday();
      const initial = min && candidate < min ? min : max && candidate > max ? max : candidate;
      onChange(setRangeEndpoint(value, field, initial));
    }
  };
  const chooseDay = (date: string) => onChange(setRangeEndpoint(value, activeField, date));
  const lower = activeField === 'end' && value.start ? (min && min > value.start ? min : value.start) : min;
  const currentDate = value[activeField] || value.start;
  const focus = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]';
  const message = value.start && value.end ? error : '';
  const announcement = !value.start ? '请选择开始日期' : !value.end ? '请选择结束日期' : `正在选择${activeField === 'start' ? '开始' : '结束'}日期`;
  const usePresetGrid = presets.length >= 4;

  return <>
    <div className="px-[var(--tm-sheet-inline)]">
      {presets.length > 0 && (
        <div
          className={usePresetGrid ? 'mb-2 grid gap-1.5' : 'mb-2 flex flex-wrap gap-2'}
          style={usePresetGrid ? { gridTemplateColumns: `repeat(${presets.length}, minmax(0, 1fr))` } : undefined}
          role="group"
          aria-label="快捷日期范围"
        >
          {presets.map(preset => {
            const selected = value.start === preset.value.start && value.end === preset.value.end;
            const disabled = Boolean(rangeError(preset.value, min, max) || validate?.(preset.value));
            return (
              <button
                key={preset.label}
                type="button"
                aria-pressed={selected}
                disabled={disabled}
                onClick={() => {
                  onChange({ ...preset.value });
                  setActiveField('start');
                  setPosition(p => p + 1);
                }}
                className={`group -my-1 flex min-h-[var(--tm-size-touch)] min-w-0 items-center bg-transparent text-[length:var(--tm-gold-pill-font-size,var(--tm-font-size-meta))] leading-none ${focus} ${sunlit ? 'rounded-[var(--tm-gold-pill-radius,999px)]' : 'rounded-[var(--tm-selection-pill-radius)]'}`}
              >
                <span
                  className={sunlit
                    ? `flex h-[var(--tm-date-shortcut-height,28px)] ${usePresetGrid ? 'w-full px-1' : 'px-3.5'} items-center justify-center whitespace-nowrap rounded-[var(--tm-gold-pill-radius,999px)] transition-[background-color,color,opacity] [transition-duration:var(--tm-duration-fast)] ${
                      selected
                        ? 'bg-[var(--tm-gold-pill-active-bg,#FFCE26)] font-semibold text-[var(--tm-gold-pill-active-text,#4A2B04)]'
                        : 'bg-[var(--tm-gold-pill-card-inactive-bg,#F3F6FA)] font-medium text-[var(--tm-gold-pill-card-inactive-text,#4D5661)] group-active:opacity-80'
                    } group-disabled:bg-[var(--tm-bg-surface-soft)] group-disabled:text-[var(--tm-text-disabled)] group-disabled:opacity-55`
                    : `flex h-[var(--tm-date-shortcut-height)] w-full items-center justify-center whitespace-nowrap rounded-[var(--tm-selection-pill-radius)] border px-1 text-[length:var(--tm-font-size-body)] ${
                      selected
                        ? 'border-[var(--tm-gold-sheet-option-active-border,var(--tm-brand-primary))] bg-[var(--tm-brand-primary-soft)] font-semibold text-[var(--tm-brand-primary-strong)]'
                        : 'border-[var(--tm-border-subtle)] bg-transparent text-[var(--tm-text-secondary)]'
                    } group-disabled:border-[var(--tm-border-subtle)] group-disabled:bg-transparent group-disabled:text-[var(--tm-text-disabled)]`
                  }
                >
                  {preset.label}
                </span>
              </button>
            );
          })}
        </div>
      )}
      <div className="mb-2 grid grid-cols-[minmax(0,1fr)_22px_minmax(0,1fr)] items-end gap-1.5" role="group" aria-label="编辑日期范围">
        {(['start', 'end'] as const).map((field, index) => {
          const active = activeField === field;
          const hasValue = Boolean(value[field]);
          const boxTone = sunlit
            ? active
              ? 'bg-[var(--tm-brand-primary-soft-strong,#FFF5C8)] font-semibold text-[var(--tm-brand-primary-strong,#9E5D00)]'
              : hasValue
                ? 'bg-[var(--tm-gold-sheet-secondary-btn-bg,#F3F6FA)] font-medium text-[var(--tm-text-primary)]'
                : 'bg-[var(--tm-gold-sheet-secondary-btn-bg,#F3F6FA)] font-normal text-[var(--tm-text-tertiary)]'
            : !hasValue
              ? 'bg-[var(--tm-bg-surface-soft)] text-[var(--tm-text-tertiary)]'
              : active
                ? 'border border-[var(--tm-gold-sheet-option-active-border,transparent)] bg-[var(--tm-brand-primary-soft)] font-semibold text-[var(--tm-brand-primary-strong)]'
                : 'bg-[var(--tm-bg-surface-soft)] text-[var(--tm-text-primary)]';

          return (
            <React.Fragment key={field}>
              {index === 1 && (
                <span className={`flex h-[var(--tm-date-row-height)] ${sunlit ? 'text-[12px] font-medium' : 'text-[length:var(--tm-font-size-body)]'} items-center justify-center text-[var(--tm-text-secondary)]`}>
                  至
                </span>
              )}
              <div className="min-w-0 space-y-1">
                <span className={`block text-center ${sunlit ? 'text-[12px] leading-4 font-medium' : 'text-[length:var(--tm-font-size-body)] leading-5'} text-[var(--tm-text-secondary)]`}>
                  {field === 'start' ? '开始日期' : '结束日期'}
                </span>
                <button
                  type="button"
                  disabled={settling}
                  aria-label={field === 'start' ? '选择开始时间' : '选择结束时间'}
                  aria-pressed={active}
                  aria-describedby={message || !hasValue ? errorId : undefined}
                  onClick={() => activate(field)}
                  className={`flex h-[var(--tm-date-row-height)] ${sunlit ? 'rounded-[var(--tm-gold-sheet-control-radius,8px)] px-2 text-[14px]' : 'rounded-[var(--tm-date-control-radius)] px-1 text-[length:var(--tm-font-size-body)]'} w-full min-w-0 items-center justify-center whitespace-nowrap leading-5 tabular-nums transition-colors [transition-duration:var(--tm-duration-fast)] ${focus} ${boxTone}`}
                >
                  {hasValue ? value[field].replace(/^(\d{4})-(\d{2})-(\d{2})$/, (_, year, month, day) => `${year}年${Number(month)}月${Number(day)}日`) : '轻触选择日期'}
                </button>
              </div>
            </React.Fragment>
          );
        })}
      </div>
      <p id={errorId} role="status" className={message ? 'mb-3 text-center text-[12.5px] leading-5 text-[var(--tm-status-negative-strong,var(--tm-text-secondary))]' : 'sr-only'}>{message || announcement}</p>
    </div>
    <MobileDateWheel key={`${position}-${activeField}`} value={currentDate} min={lower} max={max} onSelect={chooseDay} onSettlingChange={onSettlingChange} />
  </>;
}
