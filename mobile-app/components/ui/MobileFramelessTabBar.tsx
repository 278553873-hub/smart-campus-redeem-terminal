import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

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
 * 无框顶栏页签（纯白悬浮胶囊版）：
 * - 零外框轨道、零底部横线，自然融入任意学校主题渐变背景，避免与微信右上角胶囊产生视觉拥挤；
 * - 选中项背后以单一滑动纯白胶囊（32px 高、全圆角 + 极轻冷灰浮起阴影）承托，与页面纯白卡片同质同源，在任意主题背景上均干净通透；
 * - 按钮宽度由 15px/600 隐藏占位层锁定，切换时相邻页签零位移、零重排，滑动胶囊沿 X 轴平滑移动并自适应宽度；
 * - 保留 44px 触控热区高度，遵循减少动态效果与键盘焦点规范。
 */
const MobileFramelessTabBar = <TValue extends string,>({
  value,
  items,
  onChange,
  ariaLabel,
  className = '',
  semantics = 'tabs',
}: MobileFramelessTabBarProps<TValue>) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const hasMeasuredRef = useRef(false);
  const [indicatorState, setIndicatorState] = useState<{ x: number; width: number; ready: boolean; animate: boolean }>({
    x: 0,
    width: 0,
    ready: false,
    animate: false,
  });

  const selectedIndex = Math.max(0, items.findIndex(item => item.value === value));

  const measureIndicator = useCallback((shouldAnimate: boolean) => {
    const activeButton = buttonRefs.current[selectedIndex];
    if (!activeButton) return;
    const nextX = activeButton.offsetLeft;
    const nextWidth = activeButton.offsetWidth;
    setIndicatorState(prev => {
      if (
        prev.ready
        && Math.abs(prev.x - nextX) < 0.5
        && Math.abs(prev.width - nextWidth) < 0.5
        && prev.animate === shouldAnimate
      ) {
        return prev;
      }
      return { x: nextX, width: nextWidth, ready: true, animate: shouldAnimate };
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
      className={`relative inline-flex h-[var(--mini-program-title-bar-height,44px)] items-center gap-1 ${className}`.trim()}
      role={semantics === 'tabs' ? 'tablist' : 'group'}
      aria-label={ariaLabel}
    >
      {/* 单一横向滑动轻透白胶囊 */}
      <span
        data-frameless-tab-indicator
        aria-hidden="true"
        className={`pointer-events-none absolute left-0 top-[7px] z-0 h-[30px] rounded-full will-change-[transform,width] [background:var(--tm-record-tab-indicator,var(--tm-frameless-tab-indicator,rgba(255,255,255,0.78)))] [box-shadow:var(--tm-record-tab-indicator-shadow,var(--tm-frameless-tab-indicator-shadow,0_1px_4px_rgba(38,45,52,0.05)))] motion-reduce:transition-none ${
          indicatorState.animate
            ? 'transition-[transform,width,opacity] [transition-duration:240ms] [transition-timing-function:cubic-bezier(0.22,1,0.36,1)]'
            : ''
        } ${indicatorState.ready ? 'opacity-100' : 'opacity-0'}`}
        style={{
          width: `${indicatorState.width}px`,
          transform: `translate3d(${indicatorState.x}px, 0, 0)`,
        }}
      />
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
            className="relative z-10 flex h-[var(--tm-size-touch,44px)] shrink-0 items-center justify-center rounded-full px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
          >
            {/* 固定 15px/600 不可见占位，确保切换时相邻页签零位移、零重排 */}
            <span
              aria-hidden="true"
              className="invisible select-none text-[15px] font-semibold leading-[1.2]"
            >
              {item.label}
            </span>
            {/* 视觉层：同字号平滑切换字重与文字色，无缩放抖动 */}
            <span
              className={`pointer-events-none absolute inset-0 flex items-center justify-center whitespace-nowrap text-[15px] leading-[1.2] transition-[color,opacity] [transition-duration:200ms] [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                selected
                  ? 'font-semibold text-[var(--tm-record-tab-active-text,var(--tm-frameless-tab-active-text,var(--tm-text-primary)))]'
                  : 'font-medium text-[var(--tm-record-tab-inactive-text,var(--tm-frameless-tab-inactive-text,var(--tm-text-secondary)))]'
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
