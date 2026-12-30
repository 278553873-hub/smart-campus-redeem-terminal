import React from 'react';
import type {
    RecordDistributionComparisonRow,
    RecordDistributionOverview,
} from '../../domain/classReportChartSummary';

interface RecordDistributionComparisonProps {
    overview: RecordDistributionOverview;
    positiveCount?: number;
    negativeCount?: number;
}

interface RecordDistributionDetailsProps {
    rows: RecordDistributionComparisonRow[];
}

const toneTextClasses: Record<RecordDistributionComparisonRow['tone'], string> = {
    positive: 'text-[var(--tm-chart-positive-text)]',
    negative: 'text-[var(--tm-chart-negative-text)]',
};

const RecordDistributionComparison: React.FC<RecordDistributionComparisonProps> = ({
    overview,
    positiveCount,
    negativeCount,
}) => {
    const hasCounts = typeof positiveCount === 'number' && typeof negativeCount === 'number';
    const hasRatio = overview.positivePercentage > 0 || overview.negativePercentage > 0;

    return (
        <div>
            <div className="grid grid-cols-2 gap-2.5">
                <div
                    className="rounded-[var(--tm-radius-inner)] px-3 py-2.5"
                    style={{
                        background: 'linear-gradient(180deg, var(--tm-chart-positive-soft) 0%, color-mix(in oklab, var(--tm-chart-positive-soft) 45%, var(--tm-bg-surface)) 100%)',
                    }}
                >
                    <div className="flex items-center justify-between gap-1.5">
                        <span className="flex items-center gap-1.5 text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-primary)]">
                            <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-[var(--tm-chart-positive)]" />
                            正向
                        </span>
                        <span className="tm-numeral text-[length:var(--tm-font-size-compact)] font-semibold tabular-nums text-[var(--tm-chart-positive-text)]">
                            {overview.positivePercentage}%
                        </span>
                    </div>
                    {hasCounts && (
                        <p className="mt-2 flex items-baseline gap-1">
                            <strong className="tm-numeral text-[22px] font-bold leading-none text-[var(--tm-text-primary)]">
                                {positiveCount}
                            </strong>
                            <span className="text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)]">条</span>
                        </p>
                    )}
                </div>

                <div
                    className="rounded-[var(--tm-radius-inner)] px-3 py-2.5"
                    style={{
                        background: 'linear-gradient(180deg, var(--tm-chart-negative-soft) 0%, color-mix(in oklab, var(--tm-chart-negative-soft) 45%, var(--tm-bg-surface)) 100%)',
                    }}
                >
                    <div className="flex items-center justify-between gap-1.5">
                        <span className="flex items-center gap-1.5 text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-primary)]">
                            <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-[var(--tm-chart-negative)]" />
                            负向
                        </span>
                        <span className="tm-numeral text-[length:var(--tm-font-size-compact)] font-semibold tabular-nums text-[var(--tm-chart-negative-text)]">
                            {overview.negativePercentage}%
                        </span>
                    </div>
                    {hasCounts && (
                        <p className="mt-2 flex items-baseline gap-1">
                            <strong className="tm-numeral text-[22px] font-bold leading-none text-[var(--tm-text-primary)]">
                                {negativeCount}
                            </strong>
                            <span className="text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)]">条</span>
                        </p>
                    )}
                </div>
            </div>

            <div
                role="img"
                aria-label={`本周期正向事件占${overview.positivePercentage}%，负向事件占${overview.negativePercentage}%`}
                className="mt-3"
            >
                <div className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-[var(--tm-bg-surface-muted)]" aria-hidden="true">
                    {hasRatio && overview.positivePercentage > 0 && (
                        <span
                            className="h-full rounded-full transition-[width] [transition-duration:var(--tm-duration-standard)] motion-reduce:transition-none"
                            style={{
                                width: `${overview.positivePercentage}%`,
                                background: 'linear-gradient(90deg, var(--tm-chart-positive) 0%, var(--tm-chart-positive-light) 100%)',
                            }}
                        />
                    )}
                    {hasRatio && overview.negativePercentage > 0 && (
                        <span
                            className="h-full rounded-full transition-[width] [transition-duration:var(--tm-duration-standard)] motion-reduce:transition-none"
                            style={{
                                width: `${overview.negativePercentage}%`,
                                background: 'linear-gradient(90deg, var(--tm-chart-negative-light) 0%, var(--tm-chart-negative) 100%)',
                            }}
                        />
                    )}
                </div>
            </div>
        </div>
    );
};

export const RecordDistributionDetails: React.FC<RecordDistributionDetailsProps> = ({ rows }) => (
    <table className="w-full table-fixed border-collapse" aria-label="本周期与年级平均的评价记录数量对比">
        <caption className="sr-only">评价记录数量对比，单位为条</caption>
        <colgroup>
            <col className="w-[34%]" />
            <col className="w-[33%]" />
            <col className="w-[33%]" />
        </colgroup>
        <thead>
            <tr className="text-[length:var(--tm-font-size-meta)] text-[var(--tm-text-secondary)]">
                <th scope="col" className="px-1 pb-2.5 text-left tm-font-regular">事件类型</th>
                <th scope="col" className="px-1 pb-2.5 text-center font-semibold text-[var(--tm-text-primary)]">本周期</th>
                <th scope="col" className="whitespace-nowrap px-1 pb-2.5 text-center tm-font-regular">年级平均</th>
            </tr>
        </thead>
        <tbody className="border-t border-[var(--tm-border-subtle)]">
            {rows.map((row, index) => (
                <tr key={row.key} className={index > 0 ? 'border-t border-[var(--tm-border-subtle)]' : undefined}>
                    <th
                        scope="row"
                        className={`whitespace-nowrap px-1 py-4 text-left text-[length:var(--tm-font-size-body)] font-medium ${toneTextClasses[row.tone]}`}
                    >
                        {row.label}
                    </th>
                    <td className="tm-numeral whitespace-nowrap px-1 py-4 text-center text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-text-primary)]">
                        {row.current}条
                    </td>
                    <td className="tm-numeral whitespace-nowrap px-1 py-4 text-center text-[length:var(--tm-font-size-body)] tm-font-regular text-[var(--tm-text-secondary)]">
                        {row.gradeAverage}条
                    </td>
                </tr>
            ))}
        </tbody>
    </table>
);

export default RecordDistributionComparison;
