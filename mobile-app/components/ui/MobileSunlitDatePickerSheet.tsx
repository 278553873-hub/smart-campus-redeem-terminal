import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { teacherMobileYellowSheetVariables } from "../../styles/teacherMobileYellowTheme";
import MobileBottomSheet from "./MobileBottomSheet";
import MobileSunlitSheetHeader from "./MobileSunlitSheetHeader";
import {
  calendarCells,
  dateAllowed,
  isCalendarDate,
  localToday,
  shiftDate,
} from "./mobileDatePickerModel";
import type { MobilePeriodOption, MobilePeriodType } from "./MobilePeriodPicker";

type SunlitDatePickerBaseProps = {
  open: boolean;
  title?: string;
  onClose: () => void;
  sheetClassName?: string;
};

export type MobileSunlitDatePickerSheetProps =
  | (SunlitDatePickerBaseProps & {
      mode: "single";
      value: string;
      min?: string;
      max?: string;
      onConfirm: (date: string) => void;
    })
  | (SunlitDatePickerBaseProps & {
      mode: MobilePeriodType;
      value: string;
      periods: MobilePeriodOption[];
      currentPeriodId?: string;
      onConfirm: (id: string) => void;
    });

const WEEKDAYS = ["一", "二", "三", "四", "五", "六", "日"] as const;
const SWIPE_THRESHOLD_PX = 44;

const parseDate = (value: string) => {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
};

const monthKey = (date: Date) => date.getFullYear() * 12 + date.getMonth();

const addMonths = (date: Date, offset: number) =>
  new Date(date.getFullYear(), date.getMonth() + offset, 1);

const formatWeekRange = (period: MobilePeriodOption) => {
  const start = parseDate(period.startDate);
  const end = parseDate(period.endDate);
  return `${start.getMonth() + 1}月${start.getDate()}日–${end.getMonth() + 1}月${end.getDate()}日`;
};

const getSchoolYearStart = (period: MobilePeriodOption) =>
  period.schoolYear ?? parseDate(period.startDate).getFullYear();

const monthValue = (year: number, month: number) =>
  `${year}-${String(month).padStart(2, "0")}`;

function useHorizontalSwipe(
  onSwipeLeft: () => void,
  onSwipeRight: () => void,
) {
  const startRef = useRef<{ x: number; y: number } | null>(null);
  return {
    onTouchStart: (event: React.TouchEvent) => {
      const touch = event.touches[0];
      if (!touch) return;
      startRef.current = { x: touch.clientX, y: touch.clientY };
    },
    onTouchEnd: (event: React.TouchEvent) => {
      const start = startRef.current;
      startRef.current = null;
      const touch = event.changedTouches[0];
      if (!start || !touch) return;
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (Math.abs(dx) < SWIPE_THRESHOLD_PX || Math.abs(dx) < Math.abs(dy) * 1.35) {
        return;
      }
      if (dx < 0) onSwipeLeft();
      else onSwipeRight();
    },
  };
}

/**
 * 晨光晴金新体系公共日期与周期选择底部弹层：
 * - 对齐 20px 光学纵轴，标题左侧附快捷回跳胶囊（远离关闭钮），中间对称大热区左右翻页并支持横滑切换；
 * - 按日/按周/按月/按学期均点选即生效，学期不写死月份区间。
 */
const MobileSunlitDatePickerSheet: React.FC<
  MobileSunlitDatePickerSheetProps
> = (props) => {
  const { open, mode, onClose, sheetClassName = "" } = props;
  const today = localToday();

  const defaultTitle =
    mode === "single"
      ? "选择日期"
      : mode === "week"
        ? "选择周"
        : mode === "month"
          ? "选择月份"
          : "选择学期";
  const title = props.title ?? defaultTitle;

  const sortedPeriods = useMemo(() => {
    if (props.mode === "single") return [];
    return props.periods
      .filter((period) => period.type === props.mode)
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
  }, [props]);

  const shortcut = useMemo(() => {
    if (props.mode === "single") {
      const lower = isCalendarDate(props.min ?? "") ? props.min! : "1900-01-01";
      const upper = isCalendarDate(props.max ?? "") ? props.max! : "2100-12-31";
      if (!dateAllowed(today, lower, upper)) return undefined;
      return {
        label: "今天",
        disabled: props.value === today,
        onClick: () => {
          props.onConfirm(today);
          onClose();
        },
      };
    }
    if (!props.currentPeriodId) return undefined;
    const current = sortedPeriods.find(
      (item) => item.id === props.currentPeriodId,
    );
    if (!current) return undefined;
    const label =
      props.mode === "week"
        ? "本周"
        : props.mode === "month"
          ? "本月"
          : "本学期";
    return {
      label,
      disabled: current.id === props.value,
      onClick: () => {
        props.onConfirm(current.id);
        onClose();
      },
    };
  }, [onClose, props, sortedPeriods, today]);

  return (
    <MobileBottomSheet
      open={open}
      title={title}
      onClose={onClose}
      showHandle={false}
      contentInset="none"
      flushContentBottom
      sheetClassName={`tm-gold-sheet ${sheetClassName}`.trim()}
      themeVariables={teacherMobileYellowSheetVariables as React.CSSProperties}
      header={
        <MobileSunlitSheetHeader
          title={title}
          titleExtra={
            shortcut ? (
              <button
                type="button"
                disabled={shortcut.disabled}
                onClick={shortcut.onClick}
                className="tm-gold-picker-shortcut"
              >
                <span>{shortcut.label}</span>
              </button>
            ) : undefined
          }
          onClose={onClose}
        />
      }
    >
      <div className="tm-gold-picker tm-bottom-action-safe-area">
        {props.mode === "single" ? (
          <SunlitDayCalendar
            key={`${props.value}-${open}`}
            value={props.value}
            min={props.min}
            max={props.max}
            today={today}
            onSelect={(date) => {
              props.onConfirm(date);
              onClose();
            }}
          />
        ) : (
          <SunlitPeriodGrid
            key={`${props.mode}-${props.value}-${open}`}
            mode={props.mode}
            periods={sortedPeriods}
            selectedPeriodId={props.value}
            onSelect={(periodId) => {
              props.onConfirm(periodId);
              onClose();
            }}
          />
        )}
      </div>
    </MobileBottomSheet>
  );
};

interface SymmetricNavProps {
  heading: React.ReactNode;
  previousLabel: string;
  nextLabel: string;
  canGoPrevious: boolean;
  canGoNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
}

const SymmetricPickerNav: React.FC<SymmetricNavProps> = ({
  heading,
  previousLabel,
  nextLabel,
  canGoPrevious,
  canGoNext,
  onPrevious,
  onNext,
}) => (
  <div className="tm-gold-picker-nav">
    <button
      type="button"
      aria-label={previousLabel}
      disabled={!canGoPrevious}
      onClick={onPrevious}
      className="tm-gold-picker-step"
    >
      <span>
        <ChevronLeft className="h-[18px] w-[18px]" strokeWidth={2.2} />
      </span>
    </button>
    {heading}
    <button
      type="button"
      aria-label={nextLabel}
      disabled={!canGoNext}
      onClick={onNext}
      className="tm-gold-picker-step"
    >
      <span>
        <ChevronRight className="h-[18px] w-[18px]" strokeWidth={2.2} />
      </span>
    </button>
  </div>
);

interface SunlitDayCalendarProps {
  value: string;
  min?: string;
  max?: string;
  today: string;
  onSelect: (date: string) => void;
}

const SunlitDayCalendar: React.FC<SunlitDayCalendarProps> = ({
  value,
  min,
  max,
  today,
  onSelect,
}) => {
  const lower = isCalendarDate(min ?? "") ? min! : "1900-01-01";
  const upper = isCalendarDate(max ?? "") ? max! : "2100-12-31";
  const clamp = (date: string) =>
    date < lower ? lower : date > upper ? upper : date;
  const initial = clamp(isCalendarDate(value) ? value : today);
  const [visibleMonth, setVisibleMonth] = useState(initial.slice(0, 7));
  const [pickingMonth, setPickingMonth] = useState(false);
  const [focusDate, setFocusDate] = useState(initial);
  const buttonsRef = useRef(new Map<string, HTMLButtonElement>());

  const [year, monthNumber] = visibleMonth.split("-").map(Number);
  const lowerMonth = lower.slice(0, 7);
  const upperMonth = upper.slice(0, 7);
  const lowerYear = Number(lower.slice(0, 4));
  const upperYear = Number(upper.slice(0, 4));
  const previousMonth = monthValue(
    monthNumber === 1 ? year - 1 : year,
    monthNumber === 1 ? 12 : monthNumber - 1,
  );
  const nextMonth = monthValue(
    monthNumber === 12 ? year + 1 : year,
    monthNumber === 12 ? 1 : monthNumber + 1,
  );

  const canGoPrev = pickingMonth
    ? year > lowerYear
    : previousMonth >= lowerMonth;
  const canGoNext = pickingMonth
    ? year < upperYear
    : nextMonth <= upperMonth;

  const goMonth = (targetMonth: string) => {
    const bounded =
      targetMonth < lowerMonth
        ? lowerMonth
        : targetMonth > upperMonth
          ? upperMonth
          : targetMonth;
    setVisibleMonth(bounded);
    setFocusDate(clamp(`${bounded}-01`));
  };

  const stepPrevious = () => {
    if (!canGoPrev) return;
    if (pickingMonth) goMonth(monthValue(year - 1, monthNumber));
    else goMonth(previousMonth);
  };

  const stepNext = () => {
    if (!canGoNext) return;
    if (pickingMonth) goMonth(monthValue(year + 1, monthNumber));
    else goMonth(nextMonth);
  };

  const swipeHandlers = useHorizontalSwipe(stepNext, stepPrevious);

  const handleKeyDown = (event: React.KeyboardEvent, date: string) => {
    const offsets: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
    };
    let target: string;
    if (event.key in offsets) {
      target = shiftDate(date, offsets[event.key]);
    } else if (event.key === "Home" || event.key === "End") {
      const weekday = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
      target = shiftDate(date, event.key === "Home" ? -weekday : 6 - weekday);
    } else {
      return;
    }
    event.preventDefault();
    target = clamp(target);
    setFocusDate(target);
    setVisibleMonth(target.slice(0, 7));
    requestAnimationFrame(() => buttonsRef.current.get(target)?.focus());
  };

  if (lower > upper) {
    return (
      <p
        role="status"
        className="px-5 py-8 text-center text-[14px] font-medium text-[var(--tm-text-secondary)]"
      >
        暂无可选日期
      </p>
    );
  }

  return (
    <div {...swipeHandlers}>
      <SymmetricPickerNav
        previousLabel={pickingMonth ? "上一年" : "上个月"}
        nextLabel={pickingMonth ? "下一年" : "下个月"}
        canGoPrevious={canGoPrev}
        canGoNext={canGoNext}
        onPrevious={stepPrevious}
        onNext={stepNext}
        heading={
          <button
            type="button"
            onClick={() => setPickingMonth((current) => !current)}
            aria-expanded={pickingMonth}
            aria-label={pickingMonth ? "返回日历视图" : "快速切换年月"}
            className="tm-gold-picker-nav-heading"
          >
            <span>
              {pickingMonth ? `${year}年` : `${year}年${monthNumber}月`}
            </span>
            <ChevronDown
              aria-hidden="true"
              className={`tm-gold-picker-nav-caret h-4 w-4 ${pickingMonth ? "is-open" : ""}`}
              strokeWidth={2.2}
            />
          </button>
        }
      />

      {pickingMonth ? (
        <div className="tm-gold-picker-grid-wrap">
          <div
            className="tm-gold-picker-grid tm-gold-picker-grid--3"
            role="group"
            aria-label={`${year}年月份快速切换`}
          >
            {Array.from({ length: 12 }, (_, index) => {
              const target = monthValue(year, index + 1);
              const disabled = target < lowerMonth || target > upperMonth;
              const selected = target === visibleMonth;
              return (
                <button
                  key={target}
                  type="button"
                  disabled={disabled}
                  aria-pressed={selected}
                  onClick={() => {
                    goMonth(target);
                    setPickingMonth(false);
                  }}
                  className={`tm-gold-picker-cell tm-gold-picker-cell--month ${selected ? "is-selected" : ""}`}
                >
                  {index + 1}月
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="tm-gold-picker-calendar">
          <div className="tm-gold-picker-weekdays" aria-hidden="true">
            {WEEKDAYS.map((day) => (
              <span key={day} className="tm-gold-picker-weekday">
                {day}
              </span>
            ))}
          </div>
          <div
            className="tm-gold-picker-days"
            role="group"
            aria-label={`${year}年${monthNumber}月日历`}
          >
            {calendarCells(visibleMonth).map((date) => {
              const inMonth = date.slice(0, 7) === visibleMonth;
              const disabled = !dateAllowed(date, lower, upper) || !inMonth;
              const isSelected = inMonth && date === value;
              const isToday = inMonth && date === today;
              return (
                <button
                  key={date}
                  ref={(node) => {
                    if (node) buttonsRef.current.set(date, node);
                    else buttonsRef.current.delete(date);
                  }}
                  type="button"
                  disabled={disabled}
                  tabIndex={!disabled && date === focusDate ? 0 : -1}
                  aria-label={`${date.replaceAll("-", "/")}${isToday ? " 今天" : ""}`}
                  aria-pressed={isSelected}
                  aria-current={isToday ? "date" : undefined}
                  onKeyDown={(event) => handleKeyDown(event, date)}
                  onFocus={() => setFocusDate(date)}
                  onClick={() => onSelect(date)}
                  className={`tm-gold-picker-day-btn ${isSelected ? "is-selected" : ""} ${isToday ? "is-today" : ""} ${!inMonth ? "is-outside" : ""}`}
                >
                  <span className="tm-gold-picker-day-pill">
                    <span>{Number(date.slice(-2))}</span>
                    {isToday && !isSelected && (
                      <span className="tm-gold-picker-today-tag" aria-hidden="true">
                        今天
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

interface SunlitPeriodGridProps {
  mode: MobilePeriodType;
  periods: MobilePeriodOption[];
  selectedPeriodId: string;
  onSelect: (periodId: string) => void;
}

const SunlitPeriodGrid: React.FC<SunlitPeriodGridProps> = ({
  mode,
  periods,
  selectedPeriodId,
  onSelect,
}) => {
  const selectedPeriod =
    periods.find((item) => item.id === selectedPeriodId) ??
    periods[periods.length - 1];
  const selectedEndDate = selectedPeriod
    ? parseDate(selectedPeriod.endDate)
    : new Date();

  const [visibleMonth, setVisibleMonth] = useState(
    () => new Date(selectedEndDate.getFullYear(), selectedEndDate.getMonth(), 1),
  );
  const [visibleYear, setVisibleYear] = useState(() =>
    selectedEndDate.getFullYear(),
  );
  const [visibleSchoolYear, setVisibleSchoolYear] = useState(() =>
    selectedPeriod
      ? getSchoolYearStart(selectedPeriod)
      : selectedEndDate.getFullYear(),
  );

  useEffect(() => {
    if (!selectedPeriod) return;
    const endDate = parseDate(selectedPeriod.endDate);
    setVisibleMonth(new Date(endDate.getFullYear(), endDate.getMonth(), 1));
    setVisibleYear(endDate.getFullYear());
    setVisibleSchoolYear(getSchoolYearStart(selectedPeriod));
  }, [selectedPeriod?.id]);

  const firstDate = periods[0] ? parseDate(periods[0].startDate) : visibleMonth;
  const lastDate = periods[periods.length - 1]
    ? parseDate(periods[periods.length - 1].endDate)
    : visibleMonth;
  const schoolYears = useMemo(
    () => periods.map(getSchoolYearStart),
    [periods],
  );

  const canGoPrev =
    mode === "week"
      ? monthKey(visibleMonth) > monthKey(firstDate)
      : mode === "month"
        ? visibleYear > firstDate.getFullYear()
        : schoolYears.length > 0 && visibleSchoolYear > Math.min(...schoolYears);

  const canGoNext =
    mode === "week"
      ? monthKey(visibleMonth) < monthKey(lastDate)
      : mode === "month"
        ? visibleYear < lastDate.getFullYear()
        : schoolYears.length > 0 && visibleSchoolYear < Math.max(...schoolYears);

  const stepPrevious = () => {
    if (!canGoPrev) return;
    if (mode === "week") setVisibleMonth((cur) => addMonths(cur, -1));
    else if (mode === "month") setVisibleYear((cur) => cur - 1);
    else setVisibleSchoolYear((cur) => cur - 1);
  };

  const stepNext = () => {
    if (!canGoNext) return;
    if (mode === "week") setVisibleMonth((cur) => addMonths(cur, 1));
    else if (mode === "month") setVisibleYear((cur) => cur + 1);
    else setVisibleSchoolYear((cur) => cur + 1);
  };

  const swipeHandlers = useHorizontalSwipe(stepNext, stepPrevious);

  if (periods.length === 0) {
    return (
      <p
        role="status"
        className="px-5 py-8 text-center text-[14px] font-medium text-[var(--tm-text-secondary)]"
      >
        暂无可选周期
      </p>
    );
  }

  if (mode === "week") {
    const monthStart = new Date(
      visibleMonth.getFullYear(),
      visibleMonth.getMonth(),
      1,
    );
    const monthEnd = new Date(
      visibleMonth.getFullYear(),
      visibleMonth.getMonth() + 1,
      0,
    );
    const visiblePeriods = periods.filter(
      (period) =>
        parseDate(period.startDate) <= monthEnd &&
        parseDate(period.endDate) >= monthStart,
    );

    return (
      <div {...swipeHandlers}>
        <SymmetricPickerNav
          previousLabel="上个月"
          nextLabel="下个月"
          canGoPrevious={canGoPrev}
          canGoNext={canGoNext}
          onPrevious={stepPrevious}
          onNext={stepNext}
          heading={
            <span className="tm-gold-picker-nav-heading">
              {visibleMonth.getFullYear()}年{visibleMonth.getMonth() + 1}月
            </span>
          }
        />

        <div className="tm-gold-picker-grid-wrap">
          <div
            className="tm-gold-picker-grid tm-gold-picker-grid--2"
            role="group"
            aria-label="周期范围"
          >
            {visiblePeriods.map((period) => {
              const selected = period.id === selectedPeriodId;
              return (
                <button
                  key={period.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onSelect(period.id)}
                  className={`tm-gold-picker-cell tm-gold-picker-cell--week ${selected ? "is-selected" : ""}`}
                >
                  <span>{formatWeekRange(period)}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (mode === "month") {
    return (
      <div {...swipeHandlers}>
        <SymmetricPickerNav
          previousLabel="上一年"
          nextLabel="下一年"
          canGoPrevious={canGoPrev}
          canGoNext={canGoNext}
          onPrevious={stepPrevious}
          onNext={stepNext}
          heading={
            <span className="tm-gold-picker-nav-heading">{visibleYear}年</span>
          }
        />

        <div className="tm-gold-picker-grid-wrap">
          <div
            className="tm-gold-picker-grid tm-gold-picker-grid--3"
            role="group"
            aria-label="月份"
          >
            {Array.from({ length: 12 }, (_, monthIndex) => {
              const period = periods.find(
                (item) =>
                  parseDate(item.startDate).getFullYear() === visibleYear &&
                  parseDate(item.startDate).getMonth() === monthIndex,
              );
              const selected = period?.id === selectedPeriodId;
              return (
                <button
                  key={monthIndex}
                  type="button"
                  disabled={!period}
                  aria-pressed={Boolean(selected)}
                  onClick={() => period && onSelect(period.id)}
                  className={`tm-gold-picker-cell tm-gold-picker-cell--month ${selected ? "is-selected" : ""}`}
                >
                  {monthIndex + 1}月
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  const termPeriods = periods.filter(
    (period) => getSchoolYearStart(period) === visibleSchoolYear,
  );

  return (
    <div {...swipeHandlers}>
      <SymmetricPickerNav
        previousLabel="上一学年"
        nextLabel="下一学年"
        canGoPrevious={canGoPrev}
        canGoNext={canGoNext}
        onPrevious={stepPrevious}
        onNext={stepNext}
        heading={
          <span className="tm-gold-picker-nav-heading">
            {visibleSchoolYear}-{visibleSchoolYear + 1}学年
          </span>
        }
      />

      <div className="tm-gold-picker-grid-wrap">
        <div
          className="tm-gold-picker-grid tm-gold-picker-grid--2"
          role="group"
          aria-label="学期"
        >
          {["第一学期", "第二学期"].map((label) => {
            const period = termPeriods.find((item) =>
              item.label.includes(label),
            );
            const selected = period?.id === selectedPeriodId;
            return (
              <button
                key={label}
                type="button"
                disabled={!period}
                aria-pressed={Boolean(selected)}
                onClick={() => period && onSelect(period.id)}
                className={`tm-gold-picker-cell tm-gold-picker-cell--term ${selected ? "is-selected" : ""}`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default MobileSunlitDatePickerSheet;
