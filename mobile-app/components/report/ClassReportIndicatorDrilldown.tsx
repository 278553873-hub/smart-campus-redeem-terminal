import React, { useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import type { ClassReportIndicatorNode } from '../../domain/classReportIndicatorTree';
import type { SharedResultFilter } from '../../domain/sharedEvaluationRecordsFilter';
import MobileBottomSheet from '../ui/MobileBottomSheet';
import type { ClassReportScoreMetricKey } from './ClassReportEducationCharts';

export type ClassReportIndicatorDrilldownMode = 'score' | 'event';

interface ClassReportIndicatorDrilldownProps {
  colorStyle?: React.CSSProperties;
  open: boolean;
  mode: ClassReportIndicatorDrilldownMode;
  scoreMetric?: ClassReportScoreMetricKey;
  roots: ClassReportIndicatorNode[];
  initialPath?: string[];
  onClose: () => void;
  onModeChange?: (next: ClassReportIndicatorDrilldownMode) => void;
  onScoreMetricChange?: (next: ClassReportScoreMetricKey) => void;
  onRootChange?: (rootId: string) => void;
  onInspectRecords?: (indicatorLabels: string[], resultFilter?: SharedResultFilter) => void;
}

const formatSignedScore = (value: number) => (value > 0 ? `+${value}` : `${value}`);

const getScoreToneClass = (value: number) => {
  if (value > 0) return 'text-[var(--tm-chart-positive-text)]';
  if (value < 0) return 'text-[var(--tm-chart-negative-text)]';
  return 'text-[var(--tm-text-tertiary)]';
};

/**
 * 五育指标明细弹窗（清晰 3 层结构化清单）：
 * - 第 1 层：顶部一级指标圆胶囊切换（崇德 / 求知 / 健体 / 尚美 / 勤劳）；
 * - 第 2 层：当前一育汇总轻条（记录总条数、表扬/待改进/总分 + 一键查看全部记录）；
 * - 第 3 层：按「二级指标分组 → 三级指标行」平铺展开，点击任意二级或三级指标直接穿透对应「评价明细」。
 */
const ClassReportIndicatorDrilldown: React.FC<ClassReportIndicatorDrilldownProps> = ({
  colorStyle,
  open,
  roots,
  initialPath = [],
  onClose,
  onRootChange,
  onInspectRecords,
}) => {
  const [selectedRootId, setSelectedRootId] = useState<string>(initialPath[0] ?? roots[0]?.id ?? '');

  useEffect(() => {
    if (open) {
      setSelectedRootId(initialPath[0] ?? roots[0]?.id ?? '');
    }
  }, [initialPath, open, roots]);

  const activeRoot = roots.find(root => root.id === selectedRootId) ?? roots[0] ?? null;
  const levelTwoNodes = activeRoot?.children ?? [];

  const handleSelectRoot = (root: ClassReportIndicatorNode) => {
    setSelectedRootId(root.id);
    onRootChange?.(root.id);
  };

  const handleInspectPath = (labels: string[]) => {
    onInspectRecords?.(labels);
  };

  return (
    <MobileBottomSheet
      open={open}
      title="五育指标明细"
      size="tall"
      onClose={onClose}
      sheetClassName="tm-gold-sheet class-report-sheet"
    >
      <div style={colorStyle} className="space-y-3 pb-4">
        {/* 1. 顶部唯一层级切换：一级指标圆胶囊 */}
        <nav
          aria-label="一级指标切换"
          className="-mt-1 flex min-h-[var(--tm-size-touch)] items-center gap-2 overflow-x-auto whitespace-nowrap no-scrollbar"
        >
          {roots.map(root => {
            const selected = activeRoot?.id === root.id;
            return (
              <button
                key={root.id}
                type="button"
                onClick={() => handleSelectRoot(root)}
                aria-pressed={selected}
                className="flex min-h-[var(--tm-size-touch)] shrink-0 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
              >
                <span
                  className={`inline-flex h-[var(--tm-gold-pill-height,28px)] items-center rounded-full px-[var(--tm-gold-pill-inline-padding,12px)] text-[length:var(--tm-font-size-meta)] leading-none transition-[background-color,color] [transition-duration:var(--tm-duration-fast)] ${
                    selected
                      ? 'bg-[var(--tm-brand-primary)] font-semibold text-[var(--tm-brand-primary-foreground)] active:bg-[var(--tm-brand-primary-pressed)]'
                      : 'bg-[var(--tm-bg-surface-soft)] font-medium text-[var(--tm-text-secondary)] active:bg-[var(--tm-bg-surface-muted)]'
                  }`}
                >
                  {root.label}
                </span>
              </button>
            );
          })}
        </nav>

        {/* 2. 当前一育轻汇总条 + 一键查看全部评价记录 */}
        {activeRoot && (
          <div className="flex items-center justify-between gap-2 rounded-[var(--tm-radius-control)] bg-[var(--tm-bg-page)] px-3 py-2.5">
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 text-[length:var(--tm-font-size-compact)]">
                <span className="font-semibold text-[var(--tm-text-primary)]">
                  共 <span className="tm-numeral font-bold tabular-nums">{activeRoot.metrics.eventCount}</span> 条
                </span>
                <span className="text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)]">
                  总分{' '}
                  <strong className={`tm-numeral font-bold tabular-nums ${getScoreToneClass(activeRoot.metrics.netScore)}`}>
                    {formatSignedScore(activeRoot.metrics.netScore)}
                  </strong>
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[length:var(--tm-font-size-badge)] font-medium text-[var(--tm-text-tertiary)]">
                <span>
                  表扬{' '}
                  <span className="tm-numeral font-semibold tabular-nums text-[var(--tm-chart-positive-text)]">
                    +{activeRoot.metrics.addScore}
                  </span>
                </span>
                <span>
                  待改进{' '}
                  <span className="tm-numeral font-semibold tabular-nums text-[var(--tm-chart-negative-text)]">
                    {activeRoot.metrics.deductScore > 0 ? `-${activeRoot.metrics.deductScore}` : '0'}
                  </span>
                </span>
              </div>
            </div>

            {onInspectRecords && activeRoot.metrics.eventCount > 0 && (
              <button
                type="button"
                onClick={() => handleInspectPath([activeRoot.label])}
                aria-label={`查看${activeRoot.label}全部${activeRoot.metrics.eventCount}条评价明细`}
                className="-mr-1 inline-flex min-h-[var(--tm-size-touch)] shrink-0 items-center gap-0.5 rounded-[var(--tm-radius-control-compact)] px-1.5 text-[length:var(--tm-font-size-meta)] font-semibold text-[var(--tm-text-secondary)] active:text-[var(--tm-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
              >
                <span>全部记录</span>
                <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[var(--tm-text-tertiary)]" strokeWidth={2.2} />
              </button>
            )}
          </div>
        )}

        {/* 3. 二级分组 → 三级明细平铺清单（点击直达评价明细） */}
        {!activeRoot || activeRoot.metrics.eventCount === 0 || levelTwoNodes.length === 0 ? (
          <div className="rounded-[var(--tm-radius-control)] bg-[var(--tm-bg-page)] px-4 py-8 text-center text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-tertiary)]">
            {activeRoot ? `当前范围内「${activeRoot.label}」暂无评价记录` : '当前范围内暂无五育指标数据'}
          </div>
        ) : (
          <div aria-label={`${activeRoot.label}二级与三级指标明细`} className="space-y-3">
            {levelTwoNodes.map(levelTwo => {
              const levelThreeNodes = levelTwo.children;
              const hasLevelThree = levelThreeNodes.length > 0;
              const levelTwoPath = [activeRoot.label, levelTwo.label];

              return (
                <section
                  key={levelTwo.id}
                  aria-label={levelTwo.label}
                  className="overflow-hidden rounded-[var(--tm-radius-inner)] border border-[var(--tm-border-subtle)] bg-[var(--tm-bg-surface)]"
                >
                  {/* 二级指标分组头 */}
                  <button
                    type="button"
                    disabled={!onInspectRecords || levelTwo.metrics.eventCount === 0}
                    onClick={() => handleInspectPath(levelTwoPath)}
                    aria-label={`查看${activeRoot.label}${levelTwo.label}的${levelTwo.metrics.eventCount}条评价明细`}
                    className="flex min-h-[40px] w-full items-center justify-between gap-2 bg-[var(--tm-bg-page)] px-3 py-2 text-left transition-colors active:bg-[var(--tm-bg-surface-muted)] disabled:cursor-default disabled:active:bg-[var(--tm-bg-page)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)]"
                  >
                    <span className="truncate text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-primary)]">
                      {levelTwo.label}
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-2">
                      <span className="tm-numeral text-[length:var(--tm-font-size-meta)] font-medium tabular-nums text-[var(--tm-text-tertiary)]">
                        {levelTwo.metrics.eventCount}条
                      </span>
                      <span className={`tm-numeral min-w-[34px] text-right text-[length:var(--tm-font-size-compact)] font-bold tabular-nums ${getScoreToneClass(levelTwo.metrics.netScore)}`}>
                        {formatSignedScore(levelTwo.metrics.netScore)}
                      </span>
                      {onInspectRecords && levelTwo.metrics.eventCount > 0 && (
                        <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[var(--tm-text-tertiary)]" strokeWidth={2.2} />
                      )}
                    </span>
                  </button>

                  {/* 三级指标直出列表 */}
                  {hasLevelThree && (
                    <ul className="divide-y divide-[var(--tm-border-subtle)]">
                      {levelThreeNodes.map(levelThree => {
                        const leafDisabled = !onInspectRecords || levelThree.metrics.eventCount === 0;
                        return (
                          <li key={levelThree.id}>
                            <button
                              type="button"
                              disabled={leafDisabled}
                              onClick={() => handleInspectPath([...levelTwoPath, levelThree.label])}
                              aria-label={`查看${levelThree.label}的${levelThree.metrics.eventCount}条评价明细`}
                              className="flex min-h-[var(--tm-size-touch)] w-full items-center justify-between gap-2 px-3 py-2 text-left transition-colors active:bg-[var(--tm-bg-surface-soft)] disabled:cursor-default disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)]"
                            >
                              <span className="min-w-0 truncate text-[length:var(--tm-font-size-body)] font-medium text-[var(--tm-text-primary)]">
                                {levelThree.label}
                              </span>
                              <span className="inline-flex shrink-0 items-center gap-2">
                                <span className="tm-numeral min-w-[40px] text-right text-[length:var(--tm-font-size-meta)] font-medium tabular-nums text-[var(--tm-text-tertiary)]">
                                  {levelThree.metrics.eventCount}条
                                </span>
                                <span className={`tm-numeral min-w-[34px] text-right text-[14px] font-bold tabular-nums ${getScoreToneClass(levelThree.metrics.netScore)}`}>
                                  {formatSignedScore(levelThree.metrics.netScore)}
                                </span>
                                {!leafDisabled && (
                                  <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[var(--tm-text-tertiary)]" strokeWidth={2.2} />
                                )}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>
    </MobileBottomSheet>
  );
};

export default ClassReportIndicatorDrilldown;
