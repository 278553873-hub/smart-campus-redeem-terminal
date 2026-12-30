import React, { useRef } from 'react';
import { X } from 'lucide-react';
import { useScrollEdges } from '../../mobile-app/hooks/useScrollEdges';

export type MobileSheetTitleSpacing = 'standard' | 'inset';

interface MobileBottomSheetProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  size?: 'content' | 'tall' | 'full';
  contentInset?: 'standard' | 'compact' | 'none';
  contentTone?: 'surface' | 'plain';
  footer?: React.ReactNode;
  footerLeading?: React.ReactNode;
  footerDivider?: boolean;
  footerTone?: 'glass' | 'plain' | 'floating';
  footerSpacing?: 'standard' | 'section';
  footerSafeArea?: 'viewport' | 'device';
  header?: React.ReactNode;
  subHeader?: React.ReactNode;
  titleContent?: React.ReactNode;
  titleSpacing?: MobileSheetTitleSpacing;
  headerAction?: {
    label: string;
    onClick: () => void;
    disabled?: boolean;
  };
  showHandle?: boolean;
  flushContentBottom?: boolean;
  contentLayout?: 'scroll' | 'fill';
  sheetClassName?: string;
  themeVariables?: React.CSSProperties;
}

/**
 * PRD 展示专用内联 BottomSheet：
 * 复用线上 MobileBottomSheet 的真实 DOM 结构、样式类与 Design Tokens，
 * 取消 createPortal 与整屏固定遮罩，以真实 375px 手机原始比例原地渲染，支持完整交互。
 */
const InlineBottomSheet: React.FC<MobileBottomSheetProps> = ({
  open,
  title,
  onClose,
  children,
  size = 'content',
  contentInset = 'standard',
  contentTone = 'surface',
  footer,
  footerLeading,
  footerDivider = false,
  footerTone = 'glass',
  footerSpacing = 'standard',
  footerSafeArea = 'device',
  header,
  subHeader,
  titleContent,
  titleSpacing = 'standard',
  headerAction,
  showHandle = true,
  flushContentBottom = false,
  contentLayout = 'scroll',
  sheetClassName = '',
  themeVariables,
}) => {
  const contentRef = useRef<HTMLDivElement>(null);
  const { hasOverflowAbove, hasOverflowBelow, syncScrollEdges } = useScrollEdges(contentRef, {
    enabled: open && contentLayout === 'scroll',
    layoutKey: children,
  });

  if (!open) return null;

  const footerBottomPadding = footerSafeArea === 'device'
    ? 'pb-[var(--tm-space-4)]'
    : 'pb-[var(--tm-space-4)]';
  const showHeaderElevation = contentLayout === 'scroll' && hasOverflowAbove;
  const showFooterElevation = Boolean(footer) && footerTone === 'glass' && contentLayout === 'scroll' && hasOverflowBelow;
  const heightClass = size === 'full'
    ? 'prd-sheet-surface--full'
    : size === 'tall'
      ? 'prd-sheet-surface--tall'
      : 'prd-sheet-surface--content';

  return (
    <div className="prd-sheet-frame">
      <section
        role="region"
        aria-label={title}
        style={themeVariables}
        className={`prd-sheet-surface relative z-10 flex w-full flex-col overflow-hidden rounded-t-[var(--tm-radius-sheet)] bg-[var(--tm-bg-surface)] [box-shadow:var(--tm-shadow-sheet)] ${heightClass} ${sheetClassName}`}
      >
        <div
          data-header-elevated={showHeaderElevation ? 'true' : 'false'}
          className="tm-scroll-header-edge relative z-20 shrink-0 bg-[var(--tm-bg-surface)]"
        >
          {showHandle && <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-[var(--tm-border-subtle)]" aria-hidden="true" />}
          {header ?? (
            <header className="relative flex h-[var(--tm-sheet-header-height)] shrink-0 items-center justify-between px-[var(--tm-sheet-inline)]">
              {titleContent ? (
                <div className="min-w-0 flex-1 self-stretch">{titleContent}</div>
              ) : (
                <h2 className={`min-w-0 flex-1 truncate text-[length:var(--tm-font-size-section-title)] leading-6 font-semibold text-[var(--tm-text-primary)] ${titleSpacing === 'inset' ? 'px-[var(--tm-space-2)]' : ''}`}>{title}</h2>
              )}
              <div className="-mr-2 flex shrink-0 items-center">
                {headerAction && (
                  <button
                    type="button"
                    onClick={headerAction.onClick}
                    disabled={headerAction.disabled}
                    className="group flex h-[var(--tm-size-touch)] min-w-[var(--tm-size-touch)] items-center justify-center px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                  >
                    <span className="flex h-7 items-center justify-center rounded-[8px] border border-[var(--tm-brand-primary)] px-[var(--tm-space-2)] text-[length:var(--tm-font-size-meta)] font-semibold text-[var(--tm-brand-primary-strong)]">
                      {headerAction.label}
                    </span>
                  </button>
                )}
                <button type="button" onClick={onClose} className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--tm-text-secondary)]" aria-label={`关闭${title}`}>
                  <X className="h-5 w-5" />
                </button>
              </div>
            </header>
          )}
          {subHeader}
        </div>
        <div
          ref={contentRef}
          onScroll={syncScrollEdges}
          className={`relative z-0 isolate min-h-0 flex-1 ${contentLayout === 'fill' ? 'flex flex-col overflow-hidden' : 'overflow-y-auto'} overscroll-contain [clip-path:inset(0)] no-scrollbar ${contentTone === 'plain' ? 'bg-[var(--tm-page-plain-content-bg)]' : 'bg-[var(--tm-bg-surface)]'} ${contentInset === 'none' ? '' : contentInset === 'compact' ? 'px-3' : 'px-[var(--tm-space-4)]'} ${flushContentBottom ? 'pb-0' : footerTone === 'floating' && footer ? 'pb-24' : footer ? 'pb-[var(--tm-space-4)]' : footerBottomPadding}`}
        >
          {children}
        </div>
        {footerLeading && <div className="relative z-20 shrink-0 bg-[var(--tm-bg-surface)]">{footerLeading}</div>}
        {footer && (
          footerTone === 'floating' ? (
            <footer
              data-footer-elevated="false"
              className={`pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-transparent px-3 ${footerBottomPadding} pt-0`}
            >
              <div className="pointer-events-auto">{footer}</div>
            </footer>
          ) : (
            <footer
              data-footer-elevated={showFooterElevation ? 'true' : 'false'}
              className={`relative z-20 shrink-0 ${footerTone === 'plain' ? 'bg-[var(--tm-page-plain-content-bg)]' : 'bg-[var(--tm-bg-surface-glass)]'} px-[var(--tm-sheet-inline)] ${footerBottomPadding} ${footerSpacing === 'section' ? 'pt-[var(--tm-sheet-section-footer-gap)]' : 'pt-[var(--tm-sheet-footer-gap)]'} ${footerDivider ? 'border-solid border-[var(--tm-border-subtle)] [border-top-width:var(--tm-sheet-footer-divider-width)]' : ''} transition-shadow [transition-duration:var(--tm-duration-fast)] motion-reduce:transition-none ${showFooterElevation ? '[box-shadow:var(--tm-sheet-footer-scroll-shadow)]' : ''}`}
            >
              {footer}
            </footer>
          )
        )}
      </section>
    </div>
  );
};

export default InlineBottomSheet;
