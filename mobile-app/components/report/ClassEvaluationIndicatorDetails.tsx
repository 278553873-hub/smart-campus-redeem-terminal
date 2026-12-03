import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import {
  formatClassReportClassName,
  type ClassReportClass,
  type ClassReportDirection,
  type ClassReportIndicator,
} from "../../domain/classEvaluationReport";

interface ClassEvaluationIndicatorDetailsProps {
  indicators: ClassReportIndicator[];
  dimensions: string[];
  classes: ClassReportClass[];
  direction: ClassReportDirection;
  directionLabel: string;
  onOpenRecords: (path: string) => void;
  onBeforeFilterChange?: () => void;
}

type SortKey = "amount" | "recordCount" | "classCount";
type SortOrder = "descending" | "ascending";

interface ClassGradeGroup {
  gradeKey: string;
  gradeOrder: number;
  classNames: string[];
}

interface IndicatorTableRow {
  id: string;
  dimensionName: string;
  categoryName: string;
  leafName: string;
  amount: number;
  recordCount: number;
  classCount: number;
  gradeGroups: ClassGradeGroup[];
  allClassNames: string[];
}

const SortArrows: React.FC = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 8 12"
    className="class-report-v2-sort-arrows h-2.5 w-2 shrink-0"
  >
    <path className="sort-arrow-up" d="M4 1L7 4.5H1L4 1Z" />
    <path className="sort-arrow-down" d="M4 11L1 7.5H7L4 11Z" />
  </svg>
);

const TableColumns: React.FC = () => (
  <colgroup>
    <col style={{ width: "104px" }} />
    <col style={{ width: "50px" }} />
    <col style={{ width: "62px" }} />
    <col style={{ width: "50px" }} />
    <col />
  </colgroup>
);

const ClassEvaluationIndicatorDetails: React.FC<
  ClassEvaluationIndicatorDetailsProps
> = ({
  indicators,
  dimensions,
  classes,
  direction,
  directionLabel,
  onOpenRecords,
  onBeforeFilterChange,
}) => {
  const captionId = useId();
  const headerScrollRef = useRef<HTMLDivElement>(null);
  const bodyScrollRef = useRef<HTMLDivElement>(null);
  const bodyTableRef = useRef<HTMLTableElement>(null);
  const syncingScrollRef = useRef<"header" | "body" | null>(null);
  const [tableWidth, setTableWidth] = useState<number>();
  const [scrolledX, setScrolledX] = useState(false);

  const positive = direction === "positive";
  const scoreLabel = "分数";
  const scoreColor = positive
    ? "text-[var(--tm-chart-positive-text)]"
    : "text-[var(--tm-chart-negative-text)]";

  const { classMap, gradeOrderMap } = useMemo(() => {
    const map = new Map<string, ClassReportClass>();
    const order = new Map<string, number>();
    classes.forEach((item) => {
      map.set(item.id, item);
      if (!order.has(item.gradeId)) order.set(item.gradeId, order.size);
    });
    return { classMap: map, gradeOrderMap: order };
  }, [classes]);

  // 严格只保留当前方向下有记录的一级指标，无记录的一级指标不展示。
  const populatedDimensions = useMemo(() => {
    const byName = new Map(indicators.map((item) => [item.name, item]));
    const ordered: ClassReportIndicator[] = [];
    for (const name of dimensions) {
      const node = byName.get(name);
      if (node && node.recordCount > 0) ordered.push(node);
    }
    for (const node of indicators) {
      if (node.recordCount > 0 && !ordered.some((item) => item.id === node.id)) {
        ordered.push(node);
      }
    }
    return ordered;
  }, [dimensions, indicators]);

  const [selectedDimension, setSelectedDimension] = useState<string>("all");
  const [sortKey, setSortKey] = useState<SortKey>("recordCount");
  const [sortOrder, setSortOrder] = useState<SortOrder>("descending");

  const effectiveSelected =
    selectedDimension === "all" ||
    populatedDimensions.some((item) => item.name === selectedDimension)
      ? selectedDimension
      : "all";

  const visibleDimensions =
    effectiveSelected === "all"
      ? populatedDimensions
      : populatedDimensions.filter((item) => item.name === effectiveSelected);

  const rows = useMemo<IndicatorTableRow[]>(() => {
    const collator = new Intl.Collator("zh-CN", {
      numeric: true,
      sensitivity: "base",
    });
    const list: IndicatorTableRow[] = [];
    for (const dimension of visibleDimensions) {
      for (const category of dimension.children) {
        for (const leaf of category.children) {
          if (leaf.recordCount <= 0) continue;
          const grouped = new Map<string, ClassGradeGroup>();
          for (const id of leaf.classIds) {
            const info = classMap.get(id);
            const displayName = formatClassReportClassName(info, id);
            const gradeKey = info?.gradeId ?? displayName;
            const gradeOrder = info
              ? (gradeOrderMap.get(info.gradeId) ?? 999)
              : 999;
            let group = grouped.get(gradeKey);
            if (!group) {
              group = { gradeKey, gradeOrder, classNames: [] };
              grouped.set(gradeKey, group);
            }
            if (!group.classNames.includes(displayName)) {
              group.classNames.push(displayName);
            }
          }
          const gradeGroups = Array.from(grouped.values())
            .sort(
              (a, b) =>
                a.gradeOrder - b.gradeOrder ||
                collator.compare(a.gradeKey, b.gradeKey),
            )
            .map((group) => ({
              ...group,
              classNames: [...group.classNames].sort((a, b) =>
                collator.compare(a, b),
              ),
            }));
          const allClassNames = gradeGroups.flatMap((group) => group.classNames);
          list.push({
            id: leaf.id,
            dimensionName: dimension.name,
            categoryName: category.name,
            leafName: leaf.name,
            amount: leaf.amount,
            recordCount: leaf.recordCount,
            classCount: allClassNames.length,
            gradeGroups,
            allClassNames,
          });
        }
      }
    }
    const factor = sortOrder === "ascending" ? 1 : -1;
    return list.sort(
      (a, b) =>
        factor * (a[sortKey] - b[sortKey]) ||
        b.recordCount - a.recordCount ||
        b.amount - a.amount ||
        collator.compare(a.leafName, b.leafName),
    );
  }, [classMap, gradeOrderMap, sortKey, sortOrder, visibleDimensions]);

  // 保持吸顶表头与全量表体列宽、横向滚动偏移严格一致
  useEffect(() => {
    const bodyTable = bodyTableRef.current;
    if (!bodyTable) return;
    const syncWidth = () => {
      const nextWidth = Math.max(
        bodyTable.scrollWidth,
        Math.ceil(bodyTable.getBoundingClientRect().width),
      );
      setTableWidth((current) => (current === nextWidth ? current : nextWidth));
    };
    syncWidth();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(syncWidth);
    observer.observe(bodyTable);
    return () => observer.disconnect();
  }, [rows]);

  const handleHorizontalScroll = (source: "header" | "body") => {
    if (syncingScrollRef.current && syncingScrollRef.current !== source) {
      return;
    }
    const from =
      source === "header" ? headerScrollRef.current : bodyScrollRef.current;
    const to =
      source === "header" ? bodyScrollRef.current : headerScrollRef.current;
    if (!from) return;
    const left = from.scrollLeft;
    if (to && Math.abs(to.scrollLeft - left) > 0.5) {
      syncingScrollRef.current = source;
      to.scrollLeft = left;
      requestAnimationFrame(() => {
        if (syncingScrollRef.current === source) {
          syncingScrollRef.current = null;
        }
      });
    }
    const nextScrolled = left > 2;
    if (nextScrolled !== scrolledX) setScrolledX(nextScrolled);
  };

  const toggleSort = (key: SortKey) => {
    onBeforeFilterChange?.();
    if (sortKey === key) {
      setSortOrder((current) =>
        current === "descending" ? "ascending" : "descending",
      );
      return;
    }
    setSortKey(key);
    setSortOrder("descending");
  };

  const selectDimension = (name: string) => {
    if (name === effectiveSelected) return;
    onBeforeFilterChange?.();
    setSelectedDimension(name);
  };

  if (!populatedDimensions.length) {
    return (
      <div className="py-12 text-center">
        <p className="text-[length:var(--tm-font-size-body)] font-medium text-[var(--tm-text-secondary)]">
          当前范围本周期暂无{directionLabel}记录
        </p>
      </div>
    );
  }

  const sortLabels: Record<SortKey, string> = {
    amount: scoreLabel,
    recordCount: "条数",
    classCount: "班数",
  };

  return (
    <div
      className="class-report-v2-details-content"
      data-scrolled-x={scrolledX || undefined}
    >
      <p role="status" className="sr-only">
        当前按{sortLabels[sortKey]}
        {sortOrder === "descending" ? "降序" : "升序"}排列，共 {rows.length}{" "}
        项指标
      </p>

      {/* 整页吸顶组合区：一级指标筛选 + 轻表头作为一个整体锁在“表扬/待改进”页签正下方，杜绝接缝与漏行 */}
      <div className="class-report-v2-table-header-sticky">
        <div
          className="class-report-v2-dim-filter flex gap-2 overflow-x-auto px-[var(--tm-report-page-inline)] no-scrollbar"
          role="tablist"
          aria-label="一级指标快速筛选"
        >
          <button
            type="button"
            role="tab"
            aria-selected={effectiveSelected === "all"}
            onClick={() => selectDimension("all")}
            className="class-report-v2-dim-pill"
          >
            <span>全部</span>
          </button>
          {populatedDimensions.map((dimension) => (
            <button
              key={dimension.id}
              type="button"
              role="tab"
              aria-selected={effectiveSelected === dimension.name}
              onClick={() => selectDimension(dimension.name)}
              className="class-report-v2-dim-pill"
            >
              <span>
                {dimension.name}
                <em className="class-report-v2-dim-pill-count tabular-nums">
                  {dimension.recordCount}条
                </em>
              </span>
            </button>
          ))}
        </div>

        <div
          ref={headerScrollRef}
          onScroll={() => handleHorizontalScroll("header")}
          className="class-report-v2-table-x-scroll no-scrollbar"
        >
          <table
            className="class-report-v2-compare-table class-report-v2-compare-table--head"
            style={tableWidth ? { width: `${tableWidth}px` } : undefined}
          >
            <TableColumns />
            <thead>
              <tr>
                <th scope="col" className="class-report-v2-col-indicator">
                  具体指标
                </th>
                <th
                  scope="col"
                  aria-sort={sortKey === "recordCount" ? sortOrder : undefined}
                  className="class-report-v2-col-count"
                >
                  <button
                    type="button"
                    onClick={() => toggleSort("recordCount")}
                    className="class-report-v2-sort-btn"
                  >
                    <span>条数</span>
                    <SortArrows />
                  </button>
                </th>
                <th
                  scope="col"
                  aria-sort={sortKey === "amount" ? sortOrder : undefined}
                  className="class-report-v2-col-metric"
                >
                  <button
                    type="button"
                    onClick={() => toggleSort("amount")}
                    className="class-report-v2-sort-btn"
                  >
                    <span>{scoreLabel}</span>
                    <SortArrows />
                  </button>
                </th>
                <th
                  scope="col"
                  aria-sort={sortKey === "classCount" ? sortOrder : undefined}
                  className="class-report-v2-col-class-count"
                >
                  <button
                    type="button"
                    onClick={() => toggleSort("classCount")}
                    className="class-report-v2-sort-btn"
                  >
                    <span>班数</span>
                    <SortArrows />
                  </button>
                </th>
                <th scope="col" className="class-report-v2-col-classes">
                  涉及班级
                </th>
              </tr>
            </thead>
          </table>
        </div>
      </div>

      {/* 全量展开的表体：无内部竖向滚动，随整个页面自由下滑，仅横向左右滑动且锁定首列 */}
      <div
        ref={bodyScrollRef}
        tabIndex={0}
        role="region"
        aria-labelledby={captionId}
        onScroll={() => handleHorizontalScroll("body")}
        className="class-report-v2-table-x-scroll no-scrollbar"
      >
        <table
          ref={bodyTableRef}
          className="class-report-v2-compare-table class-report-v2-compare-table--body"
        >
          <caption id={captionId} className="sr-only">
            一级指标{directionLabel}对比明细表，可左右滑动查看涉及班级
          </caption>
          <TableColumns />
          <thead className="sr-only">
            <tr>
              <th scope="col">具体指标</th>
              <th scope="col">条数</th>
              <th scope="col">{scoreLabel}</th>
              <th scope="col">班数</th>
              <th scope="col">涉及班级</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.id}
                onClick={(event) => {
                  if ((event.target as HTMLElement).closest("button")) return;
                  onOpenRecords(row.id);
                }}
                className="class-report-v2-table-row"
              >
                <th scope="row" className="class-report-v2-cell-indicator">
                  <button
                    type="button"
                    onClick={() => onOpenRecords(row.id)}
                    aria-label={`${row.dimensionName}，${row.categoryName}，${row.leafName}，${row.recordCount}条，${scoreLabel}${positive ? "+" : "−"}${row.amount}分，涉及${row.classCount}个班：${row.allClassNames.join("、")}，查看明细`}
                    className="class-report-v2-indicator-trigger"
                  >
                    <span className="class-report-v2-indicator-leaf">
                      {row.leafName}
                    </span>
                    <span className="class-report-v2-indicator-path">
                      {row.categoryName !== row.leafName
                        ? row.categoryName
                        : row.dimensionName}
                    </span>
                  </button>
                </th>
                <td className="class-report-v2-cell-num tm-numeral text-[15px] font-semibold text-[var(--tm-text-primary)]">
                  {row.recordCount}
                </td>
                <td className="class-report-v2-cell-num">
                  <strong className={`tm-numeral text-[15px] font-bold ${scoreColor}`}>
                    {positive ? "+" : "−"}
                    {row.amount}
                  </strong>
                </td>
                <td className="class-report-v2-cell-num tm-numeral text-[15px] font-semibold text-[var(--tm-text-primary)]">
                  {row.classCount}
                </td>
                <td className="class-report-v2-cell-classes">
                  <div className="class-report-v2-classes-trigger">
                    <span className="class-report-v2-grade-rows">
                      {row.gradeGroups.map((group) => (
                        <span
                          key={group.gradeKey}
                          className="class-report-v2-grade-row"
                        >
                          {group.classNames.map((className) => (
                            <span
                              key={className}
                              className="class-report-v2-class-tag"
                            >
                              {className}
                            </span>
                          ))}
                        </span>
                      ))}
                    </span>
                    <ChevronRight
                      aria-hidden="true"
                      className="h-3.5 w-3.5 shrink-0 text-[var(--tm-text-tertiary)]"
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ClassEvaluationIndicatorDetails;
