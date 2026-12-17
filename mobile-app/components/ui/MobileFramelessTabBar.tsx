import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const SMILE_INDICATOR_WIDTH = 22;
const SMILE_INDICATOR_HEIGHT = 7;

export interface MobileFramelessTabItem<TValue extends string> {
  value: TValue;
  label: React.ReactNode;
}

interface MobileFramelessTabBarProps<TValue extends string> {
  value: TValue;
  items: ReadonlyArray<MobileFramelessTabItem<TValue>>;
  onChange: (value: TValue) => void;
  ariaLabel: string;
  className?: string;
  semantics?: 'tabs' | 'group';
}

/**
 * 无框大字顶栏页签（底部微笑弧线版）：
 * - 去按钮化、零外框轨道、零胶囊底色，自然融入任意学校主题渐变背景，避免与微信右上角胶囊产生视觉拥挤；
 * - 选中态以 20px/700 深墨主字突出主次层级，未选态以 16px/500 柔和灰轻盈退后，文字沿底部基准线自然齐平；
 * - 选中文字下方居中配一条 22×7px 晨光晴金渐变 SVG 短微笑弧线，切换时沿 X 轴平滑滑动；
 * - 按钮宽度由 20px/700 隐藏占位层锁定，切换时相邻页签零位移、零重排，且保持 ≥44×44px 触控热区。
 */
const MobileFramelessTabBar = <TValue extends string,>({
  value,
  items,
  onChange,
  ariaLabel,
  className = '',
  semantics = 'tabs',
}: MobileFramelessTabBarProps<TValue>) => {
  const gradientId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const hasMeasuredRef = useRef(false);
  const [indicatorState, setIndicatorState] = useState<{ centerX: number; ready: boolean; animate: boolean }>({
    centerX: 0,
    ready: false,
    animate: false,
  });

  const selectedIndex = Math.max(0, items.findIndex(item => item.value === value));

  const measureIndicator = useCallback((shouldAnimate: boolean) => {
    const activeButton = buttonRefs.current[selectedIndex];
    if (!activeButton) return;
    const nextCenterX = activeButton.offsetLeft + activeButton.offsetWidth / 2;
    setIndicatorState(prev => {
      if (
        prev.ready
        && Math.abs(prev.centerX - nextCenterX) < 0.5
        && prev.animate === shouldAnimate
      ) {
        return prev;
      }
      return { centerX: nextCenterX, ready: true, animate: shouldAnimate };
    });
  }, [selectedIndex]);

  useIsomorphicLayoutEffect(() => {
    const shouldAnimate = hasMeasuredRef.current;
    measureIndicator(shouldAnimate);
    hasMeasuredRef.current = true;
  }, [measureIndicator, items.length]);

  useIsomorphicLayoutEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => measureIndicator(false);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [measureIndicator]);

  return (
    <div
      ref={containerRef}
      data-frameless-tab-bar
      className={`relative inline-flex h-[var(--mini-program-title-bar-height,44px)] items-center gap-5 ${className}`.trim()}
      role={semantics === 'tabs' ? 'tablist' : 'group'}
      aria-label={ariaLabel}
    >
      {/* 单一横向滑动晨光晴金短微笑弧线 */}
      <span
        data-frameless-tab-indicator
        aria-hidden="true"
        className={`pointer-events-none absolute left-0 bottom-[2px] z-0 flex items-center justify-center will-change-transform motion-reduce:transition-none ${
          indicatorState.animate
            ? 'transition-[transform,opacity] [transition-duration:240ms] [transition-timing-function:cubic-bezier(0.22,1,0.36,1)]'
            : ''
        } ${indicatorState.ready ? 'opacity-100' : 'opacity-0'}`}
        style={{
          width: `${SMILE_INDICATOR_WIDTH}px`,
          height: `${SMILE_INDICATOR_HEIGHT}px`,
          transform: `translate3d(${indicatorState.centerX - SMILE_INDICATOR_WIDTH / 2}px, 0, 0)`,
          filter: 'var(--tm-record-tab-indicator-shadow, var(--tm-frameless-tab-indicator-shadow, drop-shadow(0 1px 3px rgba(242, 184, 7, 0.32))))',
        }}
      >
        <svg
          width={SMILE_INDICATOR_WIDTH}
          height={SMILE_INDICATOR_HEIGHT}
          viewBox="0 0 22 7"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={gradientId} x1="2" y1="2" x2="20" y2="5" gradientUnits="userSpaceOnUse">
              <stop
                offset="0%"
                stopColor="var(--tm-record-tab-indicator-start, var(--tm-frameless-tab-indicator-start, #FFCE26))"
              />
              <stop
                offset="100%"
                stopColor="var(--tm-record-tab-indicator-end, var(--tm-frameless-tab-indicator-end, #F2B807))"
              />
            </linearGradient>
          </defs>
          <path
            d="M3 2Q11 6.5 19 2"
            stroke={`url(#${gradientId})`}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </svg>
      </span>
      {items.map((item, index) => {
        const selected = item.value === value;
        return (
          <button
            key={item.value}
            ref={el => {
              buttonRefs.current[index] = el;
            }}
            type="button"
            role={semantics === 'tabs' ? 'tab' : undefined}
            aria-selected={semantics === 'tabs' ? selected : undefined}
            aria-pressed={semantics === 'group' ? selected : undefined}
            onClick={() => onChange(item.value)}
            className="relative z-10 flex h-[var(--tm-size-touch,44px)] min-w-[44px] shrink-0 items-end justify-center rounded-[var(--tm-radius-control-compact,8px)] pb-[11px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
          >
            {/* 固定 20px/700 不可见占位，确保切换时相邻页签零位移、零重排 */}
            <span
              aria-hidden="true"
              className="invisible select-none whitespace-nowrap text-[20px] font-bold leading-[1.2]"
            >
              {item.label}
            </span>
            {/* 视觉层：沿统一底部基线对齐，大字选中 / 小字未选平滑切换 */}
            <span
              className={`pointer-events-none absolute inset-x-0 bottom-[11px] flex items-end justify-center whitespace-nowrap leading-[1.2] transition-[color,font-size,opacity] [transition-duration:200ms] [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                selected
                  ? 'text-[20px] font-bold text-[var(--tm-record-tab-active-text,var(--tm-frameless-tab-active-text,var(--tm-text-primary)))]'
                  : 'text-[16px] font-medium text-[var(--tm-record-tab-inactive-text,var(--tm-frameless-tab-inactive-text,var(--tm-text-secondary)))]'
              }`}
            >
              {item.label}
            </span>
          </button>
        );
      })}
    </div>
  );
};

export default MobileFramelessTabBar;
