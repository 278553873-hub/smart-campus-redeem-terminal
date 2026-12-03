import { useCallback, useEffect, useState, type RefObject } from 'react';

const edgeTolerance = 2;
const clearEdges = { hasOverflowAbove: false, hasOverflowBelow: false };

export function measureScrollEdges(scroller: HTMLElement, content?: HTMLElement | null, bottomBoundary?: HTMLElement | null) {
  if (!scroller.clientHeight) return clearEdges;

  const bounds = content || bottomBoundary ? scroller.getBoundingClientRect() : null;
  // 手机预览可能整体缩放，边界坐标要换算成与 scrollTop 相同的单位。
  const scale = bounds ? bounds.height / scroller.clientHeight || 1 : 1;
  const contentHeight = bounds && content
    ? scroller.scrollTop + (content.getBoundingClientRect().bottom - bounds.top) / scale
    : scroller.scrollHeight;
  const viewportHeight = bounds && bottomBoundary
    ? Math.max(0, Math.min(scroller.clientHeight, (bottomBoundary.getBoundingClientRect().top - bounds.top) / scale))
    : scroller.clientHeight;
  const offset = Math.max(0, scroller.scrollTop);
  const overflow = contentHeight - viewportHeight;
  return {
    // 末尾的避让留白会提供滚动空间，顶部应识别已经滑过的正文。
    hasOverflowAbove: scroller.scrollHeight - scroller.clientHeight > edgeTolerance && offset > edgeTolerance,
    hasOverflowBelow: overflow - offset > edgeTolerance,
  };
}

interface ScrollEdgesOptions {
  enabled?: boolean;
  contentRef?: RefObject<HTMLElement | null>;
  bottomBoundary?: HTMLElement | null;
  layoutKey?: unknown;
}

export function useScrollEdges(
  scrollRef: RefObject<HTMLElement | null>,
  { enabled = true, contentRef, bottomBoundary, layoutKey }: ScrollEdgesOptions = {},
) {
  const [edges, setEdges] = useState(clearEdges);
  const syncScrollEdges = useCallback(() => {
    const scroller = scrollRef.current;
    const next = enabled && scroller
      ? measureScrollEdges(scroller, contentRef?.current, bottomBoundary)
      : clearEdges;
    setEdges(current => (
      current.hasOverflowAbove === next.hasOverflowAbove && current.hasOverflowBelow === next.hasOverflowBelow
        ? current : next
    ));
  }, [scrollRef, enabled, contentRef, bottomBoundary]);

  useEffect(() => {
    const scroller = scrollRef.current;
    if (!enabled || !scroller) {
      syncScrollEdges();
      return undefined;
    }

    const frame = window.requestAnimationFrame(syncScrollEdges);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(syncScrollEdges);
    const content = contentRef?.current ?? scroller.firstElementChild;
    observer?.observe(scroller);
    if (content) observer?.observe(content);
    if (bottomBoundary) observer?.observe(bottomBoundary);
    return () => {
      window.cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [scrollRef, enabled, contentRef, bottomBoundary, layoutKey, syncScrollEdges]);

  return { ...edges, syncScrollEdges };
}
