import React from "react";
import "./ReportSortableColumnButton.css";

export type ReportSortDirection = "descending" | "ascending";

export interface ReportSortState<K extends string> {
  key: K;
  direction: ReportSortDirection;
}

/**
 * 统一报表列头排序切换逻辑：点击新列默认降序（从高到低），再次点击当前列切换升/降序。
 */
export function toggleReportSort<K extends string>(
  current: ReportSortState<K>,
  nextKey: K,
): ReportSortState<K> {
  if (current.key === nextKey) {
    return {
      key: nextKey,
      direction: current.direction === "descending" ? "ascending" : "descending",
    };
  }
  return { key: nextKey, direction: "descending" };
}

export const ReportSortArrows: React.FC<{
  direction?: ReportSortDirection;
  className?: string;
}> = ({ direction, className = "" }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 8 12"
    data-sort-direction={direction}
    className={`tm-report-sort-arrows h-2.5 w-2 shrink-0 ${className}`.trim()}
  >
    <path className="sort-arrow-up" d="M4 1L7 4.5H1L4 1Z" />
    <path className="sort-arrow-down" d="M4 11L1 7.5H7L4 11Z" />
  </svg>
);

export interface ReportSortableColumnButtonProps {
  label: string;
  direction?: ReportSortDirection;
  onClick: () => void;
  align?: "right" | "left" | "center";
  /** 可选口径问号图标：严格渲染在文案右侧、排序双三角左侧（文案 + ? + ▲▼），且独立于排序按钮不嵌套。 */
  helpSlot?: React.ReactNode;
  className?: string;
  ariaLabel?: string;
}

/**
 * 通用报表表头上下双三角排序按钮：
 * - 自动消费当前页面的主题对比色令牌（班评晨光琥珀 / 学评晴空澄蓝）；
 * - 供班级评价报表、学生评价报表主卡及完整弹窗榜单统一复用。
 */
export const ReportSortableColumnButton: React.FC<
  ReportSortableColumnButtonProps
> = ({
  label,
  direction,
  onClick,
  align = "right",
  helpSlot,
  className = "",
  ariaLabel,
}) => {
  const statusText =
    direction === "descending"
      ? "当前降序，点击切换升序"
      : direction === "ascending"
        ? "当前升序，点击切换降序"
        : "点击按该列降序排列";
  const resolvedAriaLabel = ariaLabel ?? `${label}，${statusText}`;

  if (helpSlot) {
    return (
      <span
        className={`tm-report-sort-group tm-report-sort-btn--${align} ${className}`.trim()}
      >
        <button
          type="button"
          onClick={onClick}
          data-sort-direction={direction}
          aria-label={resolvedAriaLabel}
          className="tm-report-sort-btn tm-report-sort-btn--label"
        >
          <span>{label}</span>
        </button>
        {helpSlot}
        <button
          type="button"
          onClick={onClick}
          tabIndex={-1}
          aria-hidden="true"
          data-sort-direction={direction}
          className="tm-report-sort-btn tm-report-sort-btn--arrows-only"
        >
          <ReportSortArrows direction={direction} />
        </button>
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      data-sort-direction={direction}
      aria-label={resolvedAriaLabel}
      className={`tm-report-sort-btn tm-report-sort-btn--${align} ${className}`.trim()}
    >
      <span>{label}</span>
      <ReportSortArrows direction={direction} />
    </button>
  );
};
