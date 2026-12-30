import React from 'react';
import './CompactSegmentedControl.css';

export interface CompactSegmentedControlItem<TValue extends string> {
  value: TValue;
  label: React.ReactNode;
  weight?: number;
  activeTextClassName?: string;
}

interface CompactSegmentedControlProps<TValue extends string> {
  value: TValue;
  items: ReadonlyArray<CompactSegmentedControlItem<TValue>>;
  onChange: (value: TValue) => void;
  ariaLabel: string;
  fullWidth?: boolean;
  sizing?: 'equal' | 'content';
  className?: string;
  semantics?: 'tabs' | 'group';
  density?: 'default' | 'compact' | 'small';
  motion?: 'static' | 'sliding';
  variant?: 'default' | 'settings';
  shape?: 'default' | 'subtle' | 'pill';
  disabled?: boolean;
}

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? React.useLayoutEffect : React.useEffect;

const CompactSegmentedControl = <TValue extends string,>({
  value,
  items,
  onChange,
  ariaLabel,
  fullWidth = false,
  sizing = 'equal',
  className = '',
  semantics = 'tabs',
  density = 'default',
  motion = 'static',
  variant = 'default',
  shape = 'default',
  disabled = false,
}: CompactSegmentedControlProps<TValue>) => {
  const contentSizing = sizing === 'content';
  const rootRef = React.useRef<HTMLDivElement>(null);
  const [indicator, setIndicator] = React.useState<{ width: number; left: number } | null>(null);
  useIsomorphicLayoutEffect(() => {
    if (!contentSizing) return;
    const root = rootRef.current;
    if (!root) return;
    const measure = () => {
      const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('button'));
      const button = buttons[items.findIndex(item => item.value === value)];
      if (!button) return;
      // 使用缩放补偿后的亚像素布局坐标，消除安卓多倍屏整数取整偏差，同时兼容手机预览壳缩放。
      const rootRect = root.getBoundingClientRect();
      const buttonRect = button.getBoundingClientRect();
      const scale = root.offsetWidth > 0 && rootRect.width > 0 ? rootRect.width / root.offsetWidth : 1;
      const width = buttonRect.width > 0 ? buttonRect.width / scale : button.offsetWidth;
      const left = rootRect.width > 0 ? (buttonRect.left - rootRect.left) / scale : button.offsetLeft;
      setIndicator(current => (
        current && Math.abs(current.width - width) < 0.1 && Math.abs(current.left - left) < 0.1
          ? current
          : { width, left }
      ));
    };
    measure();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    observer?.observe(root);
    let disposed = false;
    if (typeof document !== 'undefined' && 'fonts' in document && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!disposed) measure();
      });
    }
    return () => {
      disposed = true;
      observer?.disconnect();
    };
  }, [contentSizing, value, items]);
  const selectedIndex = Math.max(0, items.findIndex(item => item.value === value));
  const totalWeight = items.reduce((sum, item) => sum + (item.weight ?? 1), 0);
  const selectedWeight = items[selectedIndex]?.weight ?? 1;
  const precedingWeight = items.slice(0, selectedIndex).reduce((sum, item) => sum + (item.weight ?? 1), 0);
  const settingsVariant = variant === 'settings';
  const small = !settingsVariant && density === 'small';
  const insetTrack = small || (!settingsVariant && density === 'compact');
  const subtleShape = shape === 'subtle';
  const trackRadiusStyle = subtleShape ? { borderRadius: 'var(--tm-form-control-radius)' } : undefined;
  const activeRadiusStyle = subtleShape ? {
    borderRadius: insetTrack
      ? 'var(--tm-form-segment-compact-active-radius)'
      : 'var(--tm-form-segment-active-radius)',
  } : undefined;
  const effectiveMotion = settingsVariant ? 'sliding' : motion;
  const settingsWidth = settingsVariant
    ? items.length > 0
      ? `calc(var(--tm-selection-segment-settings-item-width) * ${items.length})`
      : undefined
    : undefined;
  const trackHeightClass = small
    ? 'h-[var(--tm-selection-segment-small-track-height)]'
    : insetTrack
      ? 'h-[var(--tm-selection-segment-compact-track-height)]'
      : 'h-[var(--tm-selection-touch-height)]';
  const activeHeightClass = small
    ? 'h-[var(--tm-selection-segment-small-active-height)]'
    : insetTrack
      ? 'h-[var(--tm-selection-segment-compact-active-height)]'
      : 'h-[var(--tm-selection-segment-visible-height)]';
  const fontSizeClass = small
    ? 'text-[length:var(--tm-selection-segment-small-font-size)]'
    : insetTrack
      ? 'text-[length:var(--tm-selection-segment-compact-font-size)]'
      : 'text-[length:var(--tm-font-size-body)]';
  const motionInsetClass = insetTrack
    ? 'px-[var(--tm-selection-segment-compact-inset)]'
    : 'px-[var(--tm-space-1)]';

  return (
    <div
      ref={rootRef}
      data-sizing={sizing}
      data-density={density}
      className={`${fullWidth ? 'grid w-full' : 'inline-grid'} relative h-[var(--tm-selection-touch-height)] items-center ${fontSizeClass} ${contentSizing ? motionInsetClass : ''} ${shape === 'pill' ? 'mobile-segmented-control--pill' : ''} ${className}`}
      style={{
        gridTemplateColumns: contentSizing ? `repeat(${items.length}, max-content)` : items.map(item => `minmax(0, ${item.weight ?? 1}fr)`).join(' '),
        width: contentSizing ? 'max-content' : fullWidth ? undefined : settingsWidth,
      }}
      role={semantics === 'tabs' ? 'tablist' : 'group'}
      aria-label={ariaLabel}
    >
      <span
        aria-hidden="true"
        style={trackRadiusStyle}
        className={`pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 ${trackHeightClass} bg-[var(--tm-selection-segment-track-bg)] ${insetTrack ? 'rounded-[var(--tm-selection-segment-compact-track-radius)]' : 'rounded-[var(--tm-selection-segment-track-radius)]'}`}
      />
      {effectiveMotion === 'sliding' && (
        <span
          aria-hidden="true"
          data-sliding-indicator-track
          className="pointer-events-none absolute inset-x-0 top-1/2 z-[1] -translate-y-1/2"
        >
          <span
            data-sliding-indicator
            className={`block ${contentSizing ? 'transition-[transform,width]' : 'transition-transform'} [transition-duration:var(--tm-selection-segment-slide-duration)] [transition-timing-function:var(--tm-selection-segment-slide-easing)] [backface-visibility:hidden] motion-reduce:transition-none ${activeHeightClass}`}
            style={{
              width: contentSizing && indicator ? indicator.width : `${100 * selectedWeight / Math.max(totalWeight, 1)}%`,
              transform: contentSizing && indicator ? `translate3d(${indicator.left}px, 0, 0)` : `translate3d(${100 * precedingWeight / selectedWeight}%, 0, 0)`,
            }}
          >
            <span
              style={activeRadiusStyle}
              className={`block h-full bg-[var(--tm-selection-segment-active-bg)] [box-shadow:var(--tm-selection-segment-active-shadow)] ${contentSizing ? 'rounded-[var(--tm-selection-segment-active-radius)]' : insetTrack ? 'mx-[var(--tm-selection-segment-compact-inset)] rounded-[var(--tm-selection-segment-compact-active-radius)]' : 'mx-[var(--tm-space-1)] rounded-[var(--tm-selection-segment-active-radius)]'}`}
            />
          </span>
        </span>
      )}
      {items.map(item => {
        const selected = item.value === value;
        const activeTextClass = item.activeTextClassName ?? 'text-[var(--tm-selection-segment-active-text)]';
        const selectedClass = effectiveMotion === 'sliding'
          ? (selected ? activeTextClass : 'text-[var(--tm-selection-segment-inactive-text)]')
          : (selected
            ? `bg-[var(--tm-selection-segment-active-bg)] ${activeTextClass} [box-shadow:var(--tm-selection-segment-active-shadow)]`
            : 'text-[var(--tm-selection-segment-inactive-text)]');

        return (
          <button
            key={item.value}
            type="button"
            role={semantics === 'tabs' ? 'tab' : undefined}
            aria-selected={semantics === 'tabs' ? selected : undefined}
            aria-pressed={semantics === 'group' ? selected : undefined}
            disabled={disabled}
            onClick={() => !disabled && onChange(item.value)}
            className={`${fullWidth || settingsVariant ? 'min-w-0' : small ? 'min-w-[var(--tm-size-touch)]' : 'min-w-[72px]'} relative z-10 flex min-h-[var(--tm-selection-touch-height)] items-center justify-center font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)] ${disabled ? 'cursor-not-allowed opacity-75' : ''} ${contentSizing ? 'px-0' : effectiveMotion === 'sliding' ? motionInsetClass : (insetTrack ? 'px-[var(--tm-selection-segment-compact-inset)] py-0' : 'p-[var(--tm-space-1)]')}`}
          >
            <span style={activeRadiusStyle} className={`relative z-10 flex w-full items-center justify-center whitespace-nowrap tabular-nums ${contentSizing ? 'px-[var(--tm-space-3)]' : settingsVariant ? 'px-[var(--tm-space-1)]' : 'px-[var(--tm-space-1)]'} [transition-duration:var(--tm-duration-fast)] motion-reduce:transition-none ${insetTrack ? 'rounded-[var(--tm-selection-segment-compact-active-radius)]' : 'rounded-[var(--tm-radius-control)]'} ${effectiveMotion === 'sliding' ? 'transition-colors [transform:translateZ(0)] [backface-visibility:hidden]' : 'transition-[background-color,color,box-shadow]'} ${activeHeightClass} ${selectedClass}`}>
              {item.label}
            </span>
          </button>
        );
      })}
    </div>
  );
};

export default CompactSegmentedControl;
