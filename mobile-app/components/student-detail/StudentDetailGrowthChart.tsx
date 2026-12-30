import React, { useId, useMemo, useState } from 'react';
import type { TeacherIndicatorLevelOne } from '../../data/teacherIndicatorCatalog';
import {
    formatStudentGrowthScore,
    getStudentGrowthTrend,
    getStudentIndicatorTotalScore,
    hasConfiguredIndicatorBaseScore,
    type StudentGrowthPeriod,
} from '../../domain/studentDetailGrowth';
import type { ScoreItem } from '../../types';
import type { StudentEvaluationRecord } from '../../views/student-evaluation/types';
import { TeacherReportLineChart, type TeacherReportLineSeries } from '../report/TeacherReportChart';
import CompactSegmentedControl from '../ui/CompactSegmentedControl';
import MobilePressHelp from '../ui/MobilePressHelp';
import type { StudentTermOption } from './StudentTermSelector';
import { getStudentGrowthAxisRange } from './studentDetailGrowthAxis';
import './StudentDetailGrowthChart.css';

interface StudentDetailGrowthChartProps {
    indicators: readonly TeacherIndicatorLevelOne[];
    scores: readonly ScoreItem[];
    records: readonly StudentEvaluationRecord[];
    term: StudentTermOption;
    totalScore: number;
    includeBaseScore?: boolean;
    onIncludeBaseScoreChange?: (includeBaseScore: boolean) => void;
}

const PERIOD_OPTIONS = [
    { value: 'week', label: '按周' },
    { value: 'month', label: '按月' },
] satisfies ReadonlyArray<{ value: StudentGrowthPeriod; label: string }>;

const SCORE_MODE_HELP_DESCRIPTION =
    '开启“含基础分”时，总分 = 各指标基础分 + 本学期净得分（与家长端展示一致）；关闭后总分仅统计本学期实际加减分，不影响家长端显示。';

export default function StudentDetailGrowthChart({
    indicators,
    scores,
    records,
    term,
    totalScore,
    includeBaseScore = true,
    onIncludeBaseScoreChange,
}: StudentDetailGrowthChartProps) {
    const titleId = useId();
    const [period, setPeriod] = useState<StudentGrowthPeriod>('week');
    const [selectedIndicatorId, setSelectedIndicatorId] = useState<string>();

    const hasBaseScore = useMemo(() => hasConfiguredIndicatorBaseScore(indicators), [indicators]);
    const effectiveIncludeBaseScore = hasBaseScore && includeBaseScore;
    const indicator = indicators.find(item => item.id === selectedIndicatorId) ?? indicators[0];

    const { categories, series } = useMemo(() => {
        const trend = indicator
            ? getStudentGrowthTrend({ records, indicator, scores, term, period, includeBaseScore: effectiveIncludeBaseScore })
            : [];
        const series: TeacherReportLineSeries[] = indicator && trend.length
            ? [{ name: indicator.name, values: trend.map(point => point.value), color: 'reward' }]
            : [];
        return { categories: trend.map(point => point.label), series };
    }, [records, indicator, scores, term, period, effectiveIncludeBaseScore]);
    const chartSummary = series[0]?.values.map((value, index) => `${categories[index]} ${value} 分`).join('，');
    const axisRange = series[0] ? getStudentGrowthAxisRange(series[0].values) : undefined;
    const summaryValueText = formatStudentGrowthScore(totalScore);
    const isCompactShortSet = indicators.length <= 5
        && indicators.every(item => Array.from(item.name.trim()).length <= 2);

    return (
        <section className="student-detail-growth" aria-labelledby={titleId}>
            <div className="student-detail-growth-header">
                <div className="student-detail-growth-title-row">
                    <h2 id={titleId} className="student-detail-growth-title">五育成长曲线</h2>
                    <CompactSegmentedControl<StudentGrowthPeriod>
                        className="student-detail-growth-period teacher-mobile-gold-period"
                        value={period}
                        items={PERIOD_OPTIONS}
                        onChange={setPeriod}
                        ariaLabel="成长曲线统计周期"
                        semantics="group"
                        density="compact"
                        shape="pill"
                        motion="sliding"
                        fullWidth
                    />
                </div>
                <div className="student-detail-growth-summary-row">
                    <div className="student-detail-growth-total-group">
                        <p className="student-detail-growth-total">
                            总分 <strong>{summaryValueText}</strong>
                        </p>
                        {hasBaseScore && (
                            <MobilePressHelp
                                label="计分口径说明"
                                title="计分口径说明"
                                description={SCORE_MODE_HELP_DESCRIPTION}
                                variant="icon"
                                size="compact"
                                ariaLabel="查看总分与基础分计分口径说明"
                            />
                        )}
                    </div>
                    {hasBaseScore && onIncludeBaseScoreChange && (
                        <button
                            type="button"
                            role="switch"
                            aria-checked={effectiveIncludeBaseScore}
                            aria-label="含基础分，切换五育总分是否包含基础分"
                            className="student-detail-growth-base-toggle"
                            onClick={() => onIncludeBaseScoreChange(!effectiveIncludeBaseScore)}
                        >
                            <span className="student-detail-growth-base-label">含基础分</span>
                            <span className="student-detail-growth-base-track" aria-hidden="true">
                                <span className="student-detail-growth-base-thumb" />
                            </span>
                        </button>
                    )}
                </div>
            </div>
            {indicators.length > 0 && (
                <div
                    className="student-detail-growth-indicators"
                    data-density={isCompactShortSet ? 'compact' : 'standard'}
                    role="group"
                    aria-label="成长曲线一级指标"
                >
                    {indicators.map(item => {
                        const total = Number(
                            getStudentIndicatorTotalScore(scores, item, { includeBaseScore: effectiveIncludeBaseScore }).toFixed(10),
                        );
                        const scoreText = formatStudentGrowthScore(total);
                        return (
                            <button
                                key={item.id}
                                type="button"
                                className="student-detail-growth-indicator"
                                aria-label={`${item.name} ${scoreText} 分`}
                                aria-pressed={item.id === indicator?.id}
                                title={`${item.name} ${scoreText}分`}
                                onClick={() => setSelectedIndicatorId(item.id)}
                            >
                                <span className="student-detail-growth-indicator-pill">
                                    <span className="student-detail-growth-indicator-name">{item.name}</span>
                                    <span className="student-detail-growth-indicator-score">{scoreText}</span>
                                </span>
                            </button>
                        );
                    })}
                </div>
            )}
            {indicator && series.length > 0 ? (
                <TeacherReportLineChart
                    ariaLabel={`${indicator.name}${period === 'week' ? '按周' : '按月'}${effectiveIncludeBaseScore ? '含基础分' : '不含基础分'}累计积分，${chartSummary}`}
                    className="student-detail-growth-plot"
                    categories={categories}
                    series={series}
                    optionKey={`${term.value}:${period}:${indicator.id}:${effectiveIncludeBaseScore ? 'base' : 'net'}`}
                    valueLabelSuffix=" 分"
                    highlightLastValue
                    {...axisRange}
                />
            ) : (
                <p className="student-detail-growth-empty" role="status">{indicator ? `暂无${indicator.name}积分记录` : '暂无积分记录'}</p>
            )}
        </section>
    );
}
