import React from 'react';
import type { GroupPerformanceSummary } from '../../domain/groupPerformance';

interface GroupPerformanceMetaProps {
  summary: GroupPerformanceSummary;
  className?: string;
  showNetScore?: boolean;
  showPraise?: boolean;
  showCriticism?: boolean;
}

const formatScore = (score: number) => (
  Number.isInteger(score) ? String(score) : score.toFixed(2).replace(/\.?0+$/, '')
);

const formatSignedScore = (score: number, sign: '+' | '-') => (
  score === 0 ? '0' : `${sign}${formatScore(score)}`
);

const GroupPerformanceMeta: React.FC<GroupPerformanceMetaProps> = ({
  summary,
  className = '',
  showNetScore = false,
  showPraise = false,
  showCriticism = false,
}) => {
  const hasDetail = showPraise || showCriticism;
  if (!showNetScore && !hasDetail) return null;

  const normalizedNetScore = Number.isFinite(summary.netScore) ? summary.netScore : 0;
  const netScoreColorClass = normalizedNetScore < 0
    ? 'text-[var(--tm-student-criticism)]'
    : normalizedNetScore === 0
      ? 'text-[var(--tm-text-tertiary)]'
      : 'text-[var(--tm-text-primary)]';
  const praiseChipToneClass = summary.praiseScore > 0
    ? 'bg-[var(--tm-student-praise-soft)] text-[var(--tm-student-praise)]'
    : 'bg-[var(--tm-bg-surface-muted)] text-[var(--tm-text-tertiary)]';
  const criticismChipToneClass = summary.criticismScore > 0
    ? 'bg-[var(--tm-student-criticism-soft)] text-[var(--tm-student-criticism)]'
    : 'bg-[var(--tm-bg-surface-muted)] text-[var(--tm-text-tertiary)]';

  const visibleValueLabel = [
    showNetScore ? `总分${formatScore(normalizedNetScore)}分` : '',
    showPraise ? `累计表扬${formatScore(summary.praiseScore)}分` : '',
    showCriticism ? `累计待改进${formatScore(summary.criticismScore)}分` : '',
  ].filter(Boolean).join('，');

  // 情况 1：净得分 + 明细（上方无底大字净得分+小号“分”，下方轻底微色片加减明细，两行严格右对齐）
  if (showNetScore && hasDetail) {
    return (
      <span
        aria-label={`小组${visibleValueLabel}`}
        className={`flex shrink-0 flex-col items-end justify-center text-right ${className}`}
      >
        <span aria-hidden="true" className="inline-flex items-baseline justify-end">
          <span className={`tm-numeral text-[19px] font-bold leading-[22px] tracking-[-0.01em] ${netScoreColorClass}`}>
            {formatScore(normalizedNetScore)}
          </span>
          <span className="ml-0.5 text-[11px] font-medium leading-none text-[var(--tm-text-secondary)]">分</span>
        </span>
        <span
          aria-hidden="true"
          className="mt-1 flex items-center justify-end gap-1"
        >
          {showPraise && (
            <span className={`tm-numeral inline-flex h-[16px] min-w-[24px] items-center justify-center rounded-[4px] px-1.5 text-[11px] font-bold leading-none ${praiseChipToneClass}`}>
              {formatSignedScore(summary.praiseScore, '+')}
            </span>
          )}
          {showCriticism && (
            <span className={`tm-numeral inline-flex h-[16px] min-w-[24px] items-center justify-center rounded-[4px] px-1.5 text-[11px] font-bold leading-none ${criticismChipToneClass}`}>
              {formatSignedScore(summary.criticismScore, '-')}
            </span>
          )}
        </span>
      </span>
    );
  }

  // 情况 2：仅开净得分（单行垂直居中大号结果数值 + 小号“分”消除人数歧义）
  if (showNetScore) {
    return (
      <span
        aria-label={`小组${visibleValueLabel}`}
        className={`flex shrink-0 items-center justify-end text-right ${className}`}
      >
        <span aria-hidden="true" className="inline-flex items-baseline justify-end">
          <span className={`tm-numeral text-[20px] font-bold leading-none tracking-[-0.01em] ${netScoreColorClass}`}>
            {formatScore(normalizedNetScore)}
          </span>
          <span className="ml-0.5 text-[11px] font-medium leading-none text-[var(--tm-text-secondary)]">分</span>
        </span>
      </span>
    );
  }

  // 情况 3：仅开表扬 + 待改进（两行柔底微色片竖排右对齐）
  if (showPraise && showCriticism) {
    return (
      <span
        aria-label={`小组${visibleValueLabel}`}
        className={`flex shrink-0 flex-col items-end justify-center gap-1 text-right ${className}`}
      >
        <span
          aria-hidden="true"
          className={`tm-numeral inline-flex h-[18px] min-w-[30px] items-center justify-center rounded-[5px] px-1.5 text-[11px] font-bold leading-none ${praiseChipToneClass}`}
        >
          {formatSignedScore(summary.praiseScore, '+')}
        </span>
        <span
          aria-hidden="true"
          className={`tm-numeral inline-flex h-[18px] min-w-[30px] items-center justify-center rounded-[5px] px-1.5 text-[11px] font-bold leading-none ${criticismChipToneClass}`}
        >
          {formatSignedScore(summary.criticismScore, '-')}
        </span>
      </span>
    );
  }

  // 情况 4：仅开表扬或仅开待改进单项（单枚柔底微色片垂直居中适度放大）
  return (
    <span
      aria-label={`小组${visibleValueLabel}`}
      className={`flex shrink-0 items-center justify-end text-right ${className}`}
    >
      {showPraise && (
        <span
          aria-hidden="true"
          className={`tm-numeral inline-flex h-[22px] min-w-[36px] items-center justify-center rounded-[6px] px-2 text-[12px] font-bold leading-none ${praiseChipToneClass}`}
        >
          {formatSignedScore(summary.praiseScore, '+')}
        </span>
      )}
      {showCriticism && (
        <span
          aria-hidden="true"
          className={`tm-numeral inline-flex h-[22px] min-w-[36px] items-center justify-center rounded-[6px] px-2 text-[12px] font-bold leading-none ${criticismChipToneClass}`}
        >
          {formatSignedScore(summary.criticismScore, '-')}
        </span>
      )}
    </span>
  );
};

export default GroupPerformanceMeta;
