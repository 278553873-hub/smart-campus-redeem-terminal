import React, { useId } from "react";
import { ChevronRight, CircleHelp, Info } from "lucide-react";
import {
  formatClassReportScore,
  type ClassReportRankingBasis,
} from "../../domain/classEvaluationReport";
import CompactSegmentedControl from "../ui/CompactSegmentedControl";
import MobileRankingBadge from "../ui/MobileRankingBadge";

export type ClassEvaluationRankingDisplayMode = "score" | "deduction";

export interface ClassEvaluationRankingItem {
  id: string;
  name: string;
  rank: number;
  score: number;
  deduction: number;
}

interface ClassEvaluationRankingModeToggleProps {
  value: ClassEvaluationRankingDisplayMode;
  rankingBasis?: ClassReportRankingBasis;
  onChange: (value: ClassEvaluationRankingDisplayMode) => void;
  ariaLabel?: string;
}

export const ClassEvaluationRankingModeToggle: React.FC<
  ClassEvaluationRankingModeToggleProps
> = ({ value, rankingBasis = "assessed", onChange, ariaLabel }) => {
  const scoreLabel = rankingBasis === "net_flow" ? "净得分" : "总分";
  const options: ReadonlyArray<{
    value: ClassEvaluationRankingDisplayMode;
    label: string;
  }> = [
    { value: "score", label: scoreLabel },
    { value: "deduction", label: "扣分" },
  ];
  return (
    <CompactSegmentedControl<ClassEvaluationRankingDisplayMode>
      className="class-report-v2-rank-mode-toggle"
      value={value}
      items={options}
      onChange={onChange}
      ariaLabel={ariaLabel ?? `排行榜切换${scoreLabel}或扣分`}
      semantics="tabs"
      density="small"
      shape="pill"
      motion="sliding"
    />
  );
};

interface ClassEvaluationRankingRowsProps {
  items: ReadonlyArray<ClassEvaluationRankingItem>;
  ariaLabel: string;
  displayMode?: ClassEvaluationRankingDisplayMode;
  rankingBasis?: ClassReportRankingBasis;
  density?: "card" | "sheet";
  emptyText?: string;
}

const formatRankNumber = (rank: number) =>
  rank < 10 ? `0${rank}` : String(rank);

const getRowTierClass = (rank: number) => {
  if (rank === 1) return "class-report-v2-rank-row--gold";
  if (rank === 2) return "class-report-v2-rank-row--silver";
  if (rank === 3) return "class-report-v2-rank-row--bronze";
  return "class-report-v2-rank-row--regular";
};

export const ClassEvaluationRankingRows: React.FC<
  ClassEvaluationRankingRowsProps
> = ({
  items,
  ariaLabel,
  displayMode = "score",
  rankingBasis = "assessed",
  density = "card",
  emptyText = "当前范围本周期暂无班级排名",
}) => {
  if (!items.length) {
    return (
      <p className="py-10 text-center text-[length:var(--tm-font-size-body)] font-medium text-[var(--tm-text-secondary)]">
        {emptyText}
      </p>
    );
  }

  return (
    <div
      role="list"
      aria-label={ariaLabel}
      className={`class-report-v2-rank-list ${density === "sheet" ? "class-report-v2-rank-list--sheet" : ""}`}
    >
      {items.map((item) => {
        const showDeduction = displayMode === "deduction";
        const isTopThree = item.rank <= 3;
        const showMedal = !showDeduction && isTopThree;
        const hasDeduction = item.deduction > 0;
        const emphasizeRow = showMedal || (showDeduction && isTopThree && hasDeduction);

        return (
          <div
            key={item.id}
            role="listitem"
            className={`class-report-v2-rank-row ${showMedal ? getRowTierClass(item.rank) : "class-report-v2-rank-row--regular"}`}
          >
            <span className="class-report-v2-rank-slot">
              {showMedal ? (
                <MobileRankingBadge rank={item.rank} size="standard" />
              ) : (
                <span
                  aria-label={`第${item.rank}名`}
                  className={`tm-numeral text-[length:var(--tm-font-size-compact)] font-bold ${emphasizeRow ? "text-[var(--tm-text-primary)]" : "text-[var(--tm-text-secondary)]"}`}
                >
                  {formatRankNumber(item.rank)}
                </span>
              )}
            </span>
            <span
              className={`min-w-0 truncate text-[length:var(--tm-font-size-body)] ${emphasizeRow ? "font-semibold text-[var(--tm-text-primary)]" : "font-medium text-[var(--tm-text-primary)]"}`}
            >
              {item.name}
            </span>
            <span className="shrink-0 text-right tabular-nums">
              {showDeduction ? (
                <>
                  <span className="mr-0.5 text-[11px] font-medium text-[var(--tm-text-secondary)]">
                    扣
                  </span>
                  <strong
                    className={`tm-numeral text-[16px] font-bold ${
                      hasDeduction
                        ? "text-[var(--tm-chart-negative-text)]"
                        : "text-[var(--tm-text-primary)]"
                    }`}
                  >
                    {item.deduction}
                  </strong>
                  <span className="ml-0.5 text-[11px] font-medium text-[var(--tm-text-secondary)]">
                    分
                  </span>
                </>
              ) : (
                <>
                  <strong
                    className={`tm-numeral text-[16px] font-bold ${item.rank === 1 ? "class-report-v2-rank-score--first" : "text-[var(--tm-text-primary)]"}`}
                  >
                    {formatClassReportScore(item.score, rankingBasis)}
                  </strong>
                  <span className="ml-0.5 text-[11px] font-medium text-[var(--tm-text-secondary)]">
                    分
                  </span>
                </>
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
};

interface ClassEvaluationRankingCardProps {
  items: ReadonlyArray<ClassEvaluationRankingItem>;
  cycleLabel: string;
  periodUnitLabel: string;
  rankingBasis: ClassReportRankingBasis;
  displayMode: ClassEvaluationRankingDisplayMode;
  onDisplayModeChange: (value: ClassEvaluationRankingDisplayMode) => void;
  onOpenDetail: () => void;
  onOpenRules?: () => void;
}

const ClassEvaluationRankingCard: React.FC<ClassEvaluationRankingCardProps> = ({
  items,
  cycleLabel,
  periodUnitLabel,
  rankingBasis,
  displayMode,
  onDisplayModeChange,
  onOpenDetail,
  onOpenRules,
}) => {
  const titleId = useId();
  const scoreLabel = rankingBasis === "net_flow" ? "净得分" : "总分";
  const noteText =
    rankingBasis === "assessed"
      ? `当前学校设置按${cycleLabel}考核，各指标达到分数上下限后不再增减，超出后的评价仍会记入下方明细。`
      : `当前学校设置按${cycleLabel}考核，按${periodUnitLabel}排行按净得分统计，不计基础分，不受考核上下限约束。`;

  return (
    <section
      aria-labelledby={titleId}
      className="class-report-v2-card class-report-v2-ranking-card"
    >
      <div className="class-report-v2-card-header">
        <h2 id={titleId} className="class-report-v2-section-title">
          班级排行榜
        </h2>
        <button
          type="button"
          onClick={onOpenDetail}
          aria-label="查看班级排行榜完整榜单"
          className="class-report-v2-ranking-more-btn -mr-1 inline-flex min-h-[var(--tm-size-touch)] shrink-0 items-center gap-0.5 pl-2 pr-1 text-[length:var(--tm-font-size-compact)] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-gold-period-focus-ring)]"
        >
          <span>完整榜单</span>
          <ChevronRight
            aria-hidden="true"
            className="h-4 w-4"
            strokeWidth={2.2}
          />
        </button>
      </div>
      <div className="class-report-v2-ranking-toolbar">
        <ClassEvaluationRankingModeToggle
          value={displayMode}
          rankingBasis={rankingBasis}
          onChange={onDisplayModeChange}
          ariaLabel={`排行榜切换${scoreLabel}或扣分`}
        />
        {onOpenRules && (
          <button
            type="button"
            onClick={onOpenRules}
            aria-label="查看计分规则说明"
            className="class-report-v2-rules-trigger"
          >
            <CircleHelp
              aria-hidden="true"
              className="h-3.5 w-3.5 shrink-0"
              strokeWidth={2}
            />
            <span>规则说明</span>
          </button>
        )}
      </div>
      <ClassEvaluationRankingRows
        items={items}
        ariaLabel="班级排行榜"
        displayMode={displayMode}
        rankingBasis={rankingBasis}
        density="card"
      />
      <div className="mt-3 border-t border-[var(--tm-border-subtle)] pt-2.5">
        <p className="class-report-v2-ranking-note flex items-start gap-1.5 text-[length:var(--tm-font-size-badge)] leading-4 [text-wrap:pretty]">
          <Info
            aria-hidden="true"
            className="mt-[2px] h-3 w-3 shrink-0"
            strokeWidth={2}
          />
          <span>{noteText}</span>
        </p>
      </div>
    </section>
  );
};

export default ClassEvaluationRankingCard;
