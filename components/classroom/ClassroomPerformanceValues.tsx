import React from 'react';

interface ClassroomPerformanceSummary {
  praiseCount: number;
  criticismCount: number;
  praiseScore: number;
  criticismScore: number;
}

interface ClassroomPerformanceValuesProps {
  summary: ClassroomPerformanceSummary;
  ariaLabelPrefix?: string;
  showPraise?: boolean;
  showCriticism?: boolean;
  fontSize?: number;
  itemHeight?: number;
  itemMinWidth?: number;
  gap?: number;
  orientation?: 'horizontal' | 'vertical';
  className?: string;
}

export const formatScore = (score: number) => Number.isInteger(score) ? String(score) : score.toFixed(2).replace(/\.?0+$/, '');
const formatSignedScore = (score: number, sign: '+' | '-') => score === 0 ? '0' : `${sign}${formatScore(score)}`;

const ClassroomPerformanceValues: React.FC<ClassroomPerformanceValuesProps> = ({
  summary,
  ariaLabelPrefix = '',
  showPraise = true,
  showCriticism = true,
  fontSize = 11,
  itemHeight = 18,
  itemMinWidth = 24,
  gap = 8,
  orientation = 'horizontal',
  className = '',
}) => {
  const visibleValueLabels = [
    showPraise ? `累计表扬${summary.praiseScore}分` : '',
    showCriticism ? `累计待改进${summary.criticismScore}分` : '',
  ].filter(Boolean);

  if (visibleValueLabels.length === 0) return null;

  return (
    <span
      className={`flex shrink-0 items-center justify-center font-sans font-bold tabular-nums ${orientation === 'vertical' ? 'flex-col' : ''} ${className}`}
      style={{
        height: orientation === 'vertical'
          ? itemHeight * visibleValueLabels.length + gap * Math.max(0, visibleValueLabels.length - 1)
          : itemHeight,
        gap,
        fontSize,
      }}
    >
      <span className="sr-only">{`${ariaLabelPrefix}${visibleValueLabels.join('，')}`}</span>
      {showPraise && (
        <span
          aria-hidden="true"
          className="flex items-center justify-center rounded-md bg-emerald-50 px-1 text-emerald-700"
          style={{ height: itemHeight, minWidth: itemMinWidth }}
        >
          <span className="block w-fit [text-box-trim:trim-both] [text-box-edge:cap_alphabetic]">{formatSignedScore(summary.praiseScore, '+')}</span>
        </span>
      )}
      {showCriticism && (
        <span
          aria-hidden="true"
          className="flex items-center justify-center rounded-md bg-rose-50 px-1 text-rose-700"
          style={{ height: itemHeight, minWidth: itemMinWidth }}
        >
          <span className="block w-fit [text-box-trim:trim-both] [text-box-edge:cap_alphabetic]">{formatSignedScore(summary.criticismScore, '-')}</span>
        </span>
      )}
    </span>
  );
};

export default ClassroomPerformanceValues;
