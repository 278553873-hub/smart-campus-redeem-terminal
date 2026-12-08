import MobileDatePickerSheet from '../components/ui/MobileDatePickerSheet';
import { currentTermToDateRange, localToday } from '../components/ui/mobileDatePickerModel';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { EChartsCoreOption, EChartsType } from 'echarts/core';
import {
    CalendarRange,
    ChevronRight,
    PencilLine,
} from 'lucide-react';

import {
    leaderReportSkyVariables,
    leaderReportSunlitChartPalette,
    teacherBrandCssVariables,
} from '../styles/teacherMobileTokens';
import {
    buildEventDistributionDisplay,
    resolveScoreBarAxis,
    resolveScoreBarVisual,
    SCORE_BAR_VISIBLE_ITEM_COUNT,
} from '../domain/leaderReportCharts';
import {
    getLeaderReportSnapshot,
    leaderReportPeriods,
    rate,
    type LeaderReportClassCoverage,
    type LeaderReportDateRange,
    type LeaderReportGradeCoverage,
    type LeaderReportFiveEducationStat,
    type LeaderReportIndicatorGroupUsage,
    type LeaderReportIndicatorSecondUsage,
    type LeaderReportIndicatorThirdUsage,
    type LeaderReportPeriod,
    type LeaderReportSnapshot,
    type LeaderReportTeacherScoreSummary,
    type LeaderReportTeacherUsage,
} from '../services/leaderReportService';
import ReportDateRangeTabs from '../components/report/ReportDateRangeTabs';
import LeaderReportExportSheet from '../components/report/LeaderReportExportSheet';
import {
    ReportSortableColumnButton,
    toggleReportSort,
    type ReportSortState,
} from '../components/report/ReportSortableColumnButton';
import TeacherUsageRankingSheet, {
    DEFAULT_TEACHER_USAGE_SORT,
    sortTeacherUsageList,
    type TeacherUsageSortKey,
    type TeacherUsageSortState,
} from '../components/report/TeacherUsageRankingSheet';
import IndividualEvaluationRateHelp from '../components/report/IndividualEvaluationRateHelp';
import CompactSegmentedControl from '../components/ui/CompactSegmentedControl';
import MobileBottomSheet from '../components/ui/MobileBottomSheet';
import MobileFloatingExportButton from '../components/ui/MobileFloatingExportButton';
import MobilePressHelp from '../components/ui/MobilePressHelp';
import type { LeaderReportExportPayload, LeaderReportExportSections } from '../domain/leaderReportExport';
import MobileRankingBadge from '../components/ui/MobileRankingBadge';
import MobilePageHeader from '../components/ui/MobilePageHeader';
import MobileSunlitSheetHeader from '../components/ui/MobileSunlitSheetHeader';
import TextSelectionControl from '../components/ui/TextSelectionControl';
import { getTeacherClassDisplayName, getTeacherSchoolGradeOptions, type TeacherSpaceOption } from '../domain/teacherSpaceAccess';
import './LeaderReportView.css';

type ReportTab = 'teacher' | 'event';
type ScoreRankingSort = 'net' | 'plus' | 'minus';
type ScoreRankingSortState = ReportSortState<ScoreRankingSort>;
type EventDistributionMetric = 'positive' | 'negative' | 'total';
type FiveEducationChartValueKey = 'plusScore' | 'minusScore' | 'netScore' | 'score' | 'eventCount';
type IndicatorUsageLevel = 'second' | 'third';
type IndicatorUsageSort = 'asc' | 'desc';
type IndicatorGroupFilter = LeaderReportFiveEducationStat['key'];
interface LeaderReportViewProps {
    onBack: () => void;
    currentSpace: TeacherSpaceOption;
}

type PercentageLevel = 'low' | 'medium' | 'high';

const reportCardClassName = 'leader-report-card';
const REPORT_CHART_FONT_FAMILY = '"PingFang SC", "HarmonyOS Sans SC", "MiSans", "OPPO Sans", "vivo Sans", "Noto Sans CJK SC", "Microsoft YaHei", system-ui, sans-serif';
const reportSectionActionClassName = '-my-2 -mr-1 flex min-h-[var(--tm-size-touch)] shrink-0 items-center gap-0.5 rounded-[var(--tm-radius-control-compact)] px-1 whitespace-nowrap text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-brand-primary-strong)] transition-colors active:text-[var(--tm-focus-ring)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]';
const leaderReportRootStyle = {
    ...teacherBrandCssVariables,
    ...leaderReportSkyVariables,
} as React.CSSProperties;
const leaderReportSheetStyle = {
    ...teacherBrandCssVariables,
    ...leaderReportSkyVariables,
} as React.CSSProperties;

const ReportSectionAction = ({
    label,
    onClick,
}: {
    label: string;
    onClick: () => void;
}) => (
    <button type="button" onClick={onClick} className={reportSectionActionClassName}>
        <span>{label}</span>
        <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0" strokeWidth={2.25} />
    </button>
);
const coveragePercentageToneMap: Record<PercentageLevel, { bar: string; text: string; shell: string }> = {
    low: {
        bar: 'bg-[var(--tm-chart-percentage-low)]',
        text: 'text-[var(--tm-chart-percentage-low-text)]',
        shell: 'bg-[var(--tm-chart-percentage-low-soft)]',
    },
    medium: {
        bar: 'bg-[var(--tm-chart-percentage-medium)]',
        text: 'text-[var(--tm-chart-percentage-medium-text)]',
        shell: 'bg-[var(--tm-chart-percentage-medium-soft)]',
    },
    high: {
        bar: 'bg-[var(--tm-chart-percentage-high)]',
        text: 'text-[var(--tm-chart-percentage-high-text)]',
        shell: 'bg-[var(--tm-chart-percentage-high-soft)]',
    },
} as const;
const getPercentageLevel = (percent: number): PercentageLevel => (
    percent >= 80 ? 'high' : percent >= 60 ? 'medium' : 'low'
);
const getCoveragePercentageTone = (percent: number) => coveragePercentageToneMap[getPercentageLevel(percent)];
const getCoverageChartColor = (percent: number) => leaderReportSunlitChartPalette.percentage[getPercentageLevel(percent)].fill;
const getCoverageChartTextColor = (percent: number) => leaderReportSunlitChartPalette.percentage[getPercentageLevel(percent)].text;

const reportTypeTabs: { value: ReportTab; label: string }[] = [
    { value: 'teacher', label: '教师使用情况' },
    { value: 'event', label: '五育并举进展' },
];

const leaderReportDateTabs: { value: LeaderReportPeriod; label: string }[] = [
    ...leaderReportPeriods.map(period => ({ value: period.key, label: period.label })),
    { value: 'custom', label: '自定义' },
];

const getActivePeriodLabel = (period: LeaderReportPeriod, range: LeaderReportDateRange | null) => {
    if (period === 'custom') return range ? `${range.startDate} 至 ${range.endDate}` : '自定义';
    return leaderReportPeriods.find(item => item.key === period)?.label ?? '';
};

const useAnimatedNumber = (targetValue: number, duration = 650, replayKey?: string) => {
    const target = Number.isFinite(targetValue) ? targetValue : 0;
    const [displayedNumber, setDisplayedNumber] = useState(0);

    useEffect(() => {
        let frameId = 0;
        let startTime: number | null = null;

        const step = (timestamp: number) => {
            if (startTime === null) startTime = timestamp;
            const progress = Math.min((timestamp - startTime) / duration, 1);
            const easedProgress = 1 - Math.pow(1 - progress, 3);
            setDisplayedNumber(Math.round(target * easedProgress));

            if (progress < 1) {
                frameId = requestAnimationFrame(step);
            }
        };

        setDisplayedNumber(0);
        frameId = requestAnimationFrame(step);

        return () => cancelAnimationFrame(frameId);
    }, [duration, replayKey, target]);

    return displayedNumber;
};

const useAnimatedProgress = (replayKey: string, duration = 650) => {
    const [progress, setProgress] = useState(0);

    useEffect(() => {
        let frameId = 0;
        let startTime: number | null = null;

        const step = (timestamp: number) => {
            if (startTime === null) startTime = timestamp;
            const rawProgress = Math.min((timestamp - startTime) / duration, 1);
            const easedProgress = 1 - Math.pow(1 - rawProgress, 3);
            setProgress(easedProgress);

            if (rawProgress < 1) {
                frameId = requestAnimationFrame(step);
            }
        };

        setProgress(0);
        frameId = requestAnimationFrame(step);

        return () => cancelAnimationFrame(frameId);
    }, [duration, replayKey]);

    return progress;
};

const useAnimatedPercent = (targetPercent: number, duration = 650, replayKey?: string) => (
    useAnimatedNumber(Math.max(0, Math.min(100, targetPercent)), duration, replayKey)
);

const AnimatedNumber = ({ value, replayKey }: { value: number; replayKey?: string }) => (
    <>{useAnimatedNumber(value, 650, replayKey)}</>
);

const AnimatedFraction = ({ fraction, replayKey }: { fraction: string; replayKey?: string }) => {
    const [numerator, denominator] = fraction.split('/').map(part => part.trim());
    return (
        <>
            <AnimatedNumber value={Number(numerator)} replayKey={replayKey} /> / {denominator}
        </>
    );
};

const MetricUnit = ({
    label,
    percent,
    fraction,
    value,
    unit,
    tone,
    animationKey,
}: {
    label: string;
    percent?: number;
    fraction?: string;
    value?: string;
    unit?: string;
    tone: 'brand' | 'secondary' | 'reward' | 'data';
    animationKey?: string;
}) => {
    const theme = {
        brand: {
            tile: 'leader-report-overview-tile leader-report-overview-tile--gold',
            dot: 'bg-[var(--tm-leader-overview-gold-dot)]',
            bar: 'leader-report-metric-bar--gold',
            track: 'bg-[var(--tm-leader-overview-gold-track)]',
        },
        secondary: {
            tile: 'leader-report-overview-tile leader-report-overview-tile--sky',
            dot: 'bg-[var(--tm-leader-overview-sky-dot)]',
            bar: 'leader-report-metric-bar--sky',
            track: 'bg-[var(--tm-leader-overview-sky-track)]',
        },
        reward: {
            tile: '',
            dot: 'bg-[var(--tm-leader-overview-gold-dot)]',
            bar: 'leader-report-metric-bar--gold',
            track: 'bg-[var(--tm-leader-overview-gold-track)]',
        },
        data: {
            tile: '',
            dot: 'bg-[var(--tm-leader-overview-sky-dot)]',
            bar: 'leader-report-metric-bar--sky',
            track: 'bg-[var(--tm-leader-overview-sky-track)]',
        },
    }[tone];
    const showProgress = percent !== undefined;
    const safePercent = Math.max(0, Math.min(100, percent ?? 0));
    const displayedPercent = useAnimatedPercent(safePercent, 650, animationKey);
    const numberReplayKey = showProgress ? animationKey : `${animationKey ?? label}-value`;

    if (!showProgress) {
        return (
            <div className="flex min-w-0 items-baseline justify-between gap-2 px-1">
                <span className="truncate text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)]">
                    {label}
                </span>
                <span className="inline-flex shrink-0 items-baseline gap-0.5">
                    <strong className="tm-numeral text-[20px] font-bold leading-none tracking-normal text-[var(--tm-text-primary)]">
                        <AnimatedNumber value={Number(value ?? 0)} replayKey={numberReplayKey} />
                    </strong>
                    {unit && (
                        <span className="text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-tertiary)]">{unit}</span>
                    )}
                </span>
            </div>
        );
    }

    return (
        <div className={theme.tile}>
            <div className="flex items-center gap-1.5 text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-primary)]">
                <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${theme.dot}`} />
                <span className="whitespace-nowrap">{label}</span>
            </div>
            <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-1 gap-y-0.5">
                <div className="flex shrink-0 items-baseline gap-0.5">
                    <strong className="tm-numeral text-3xl font-bold leading-none tracking-normal text-[var(--tm-text-primary)]">
                        {displayedPercent}
                    </strong>
                    <span className="text-[length:var(--tm-font-size-meta)] font-semibold text-[var(--tm-text-secondary)]">%</span>
                </div>
                {fraction && (
                    <span className="shrink-0 text-right text-[length:var(--tm-font-size-badge)] font-medium leading-none tabular-nums text-[var(--tm-text-tertiary)]">
                        <AnimatedFraction fraction={fraction} replayKey={`${animationKey ?? label}-fraction`} />
                    </span>
                )}
            </div>
            <div className={`mt-2 h-1.5 overflow-hidden rounded-full ${theme.track}`} aria-label={`${label}进度${displayedPercent}%`}>
                <div className={`h-full rounded-full ${theme.bar}`} style={{ width: `${displayedPercent}%` }} />
            </div>
        </div>
    );
};

const OverviewCard = ({ snapshot, animationKey }: { snapshot: LeaderReportSnapshot | null; animationKey: string }) => (
    <section className={reportCardClassName} aria-label="数据总览">
        <div className="grid grid-cols-2 gap-2.5">
            <MetricUnit label="使用教师" percent={snapshot?.summary.teacherPercent ?? 0} fraction={`${snapshot?.summary.activeTeachers ?? 0} / ${snapshot?.summary.totalTeachers ?? 0}`} tone="brand" animationKey={`${animationKey}-teacher`} />
            <MetricUnit label="覆盖学生" percent={snapshot?.summary.studentPercent ?? 0} fraction={`${snapshot?.summary.totalCoveredStudents ?? 0} / ${snapshot?.summary.totalStudents ?? 0}`} tone="secondary" animationKey={`${animationKey}-student`} />
        </div>
        <div className="leader-report-overview-footer gap-3">
            <MetricUnit label="评价次数" value={`${snapshot?.summary.totalRecords ?? 0}`} unit="次" tone="reward" animationKey={`${animationKey}-records`} />
            <span aria-hidden="true" className="leader-report-overview-divider" />
            <MetricUnit label="评价条数" value={`${snapshot?.summary.totalEvaluationCount ?? 0}`} unit="条" tone="data" animationKey={`${animationKey}-evaluation-count`} />
        </div>
    </section>
);

interface TeacherRowProps {
    teacher: LeaderReportTeacherUsage;
    rank?: number;
    showAward?: boolean;
    highlightColumn?: TeacherUsageSortKey;
}

const teacherUsageHeaderColumns = [
    { key: 'name', label: '老师', sortable: false },
    { key: 'individualEvaluationRate', label: '个评率', sortable: true },
    { key: 'records', label: '评价次数', sortable: true },
    { key: 'evaluationCount', label: '评价条数', sortable: true },
] as const;

const TeacherUsageRankingHeader = ({
    sort,
    onSortChange,
}: {
    sort: TeacherUsageSortState;
    onSortChange: (next: TeacherUsageSortState) => void;
}) => (
    <div className="leader-report-table-head grid-cols-[minmax(0,1fr)_82px_66px_66px] gap-1.5">
        {teacherUsageHeaderColumns.map(column => {
            if (!column.sortable) {
                return <span key={column.key} className="text-left">{column.label}</span>;
            }
            const direction = sort.key === column.key ? sort.direction : undefined;
            return (
                <div key={column.key} className="flex items-center justify-end">
                    <ReportSortableColumnButton
                        label={column.label}
                        direction={direction}
                        helpSlot={
                            column.key === 'individualEvaluationRate' ? (
                                <IndividualEvaluationRateHelp
                                    variant="icon"
                                    size="compact"
                                    themeVariables={leaderReportSheetStyle}
                                />
                            ) : undefined
                        }
                        onClick={() => onSortChange(toggleReportSort(sort, column.key))}
                    />
                </div>
            );
        })}
    </div>
);

const TeacherRankBadge = ({ rank }: { rank?: number }) => {
    return rank ? <MobileRankingBadge rank={rank} size="compact" showOtherRanks={false} /> : null;
};

const getRankRowSurfaceClass = (rank?: number) => {
    if (rank === 1) return 'leader-report-rank-row--gold';
    if (rank === 2 || rank === 3) return 'leader-report-rank-row--podium';
    return '';
};

const TeacherRow: React.FC<TeacherRowProps> = ({
    teacher,
    rank,
    showAward,
    highlightColumn = 'records',
}) => {
    const podiumRank = showAward ? rank : undefined;
    const isTopThree = Boolean(podiumRank && podiumRank <= 3);
    const isFirst = podiumRank === 1;
    return (
        <div className={`leader-report-rank-row ${getRankRowSurfaceClass(podiumRank)} grid grid-cols-[minmax(0,1fr)_82px_66px_66px] items-center gap-1.5`}>
            <div className="flex min-w-0 items-center gap-1.5">
                <span className={`truncate text-[length:var(--tm-font-size-body)] text-[var(--tm-text-primary)] ${isTopThree ? 'font-semibold' : 'font-medium'}`}>{teacher.name}</span>
                {showAward && <TeacherRankBadge rank={rank} />}
            </div>
            <div className={`tm-numeral text-right text-[14px] font-bold ${isFirst && highlightColumn === 'individualEvaluationRate' ? 'text-[var(--tm-brand-reward-strong)]' : 'text-[var(--tm-text-secondary)]'}`}>{teacher.individualEvaluationRate ?? 0}%</div>
            <div className={`tm-numeral text-right text-[14px] font-bold ${isFirst && highlightColumn === 'records' ? 'text-[var(--tm-brand-reward-strong)]' : 'text-[var(--tm-text-primary)]'}`}>{teacher.records}</div>
            <div className={`tm-numeral text-right text-[14px] font-bold ${isFirst && highlightColumn === 'evaluationCount' ? 'text-[var(--tm-brand-reward-strong)]' : 'text-[var(--tm-text-secondary)]'}`}>{teacher.evaluationCount}</div>
        </div>
    );
};

const scoreSortTabs: { key: ScoreRankingSort; label: string }[] = [
    { key: 'plus', label: '表扬' },
    { key: 'minus', label: '待改进' },
    { key: 'net', label: '总分' },
];

const fiveEducationScoreTabs: { key: ScoreRankingSort; label: string }[] = [
    { key: 'plus', label: '表扬' },
    { key: 'minus', label: '待改进' },
    { key: 'net', label: '总分' },
];

const eventDistributionTabs: { key: EventDistributionMetric; label: string }[] = [
    { key: 'positive', label: '正向' },
    { key: 'negative', label: '负向' },
    { key: 'total', label: '合计' },
];

const eventDistributionMetricLabelMap: Record<EventDistributionMetric, string> = {
    positive: '正向事件',
    negative: '负向事件',
    total: '合计事件',
};

const indicatorLevelTabs: { key: IndicatorUsageLevel; label: string }[] = [
    { key: 'second', label: '二级指标' },
    { key: 'third', label: '三级指标' },
];

const indicatorSortTabs: { key: IndicatorUsageSort; label: string }[] = [
    { key: 'asc', label: '低到高' },
    { key: 'desc', label: '高到低' },
];

const fiveEducationScoreValueKeyMap: Record<ScoreRankingSort, FiveEducationChartValueKey> = {
    plus: 'plusScore',
    minus: 'minusScore',
    net: 'netScore',
};

const formatPlusScore = (value: number) => `+${value}`;
const formatMinusScore = (value: number) => value === 0 ? '0' : `-${value}`;
const formatNetScore = (value: number) => value > 0 ? `+${value}` : `${value}`;
const netScoreTone = (value: number) => value > 0
    ? 'text-[var(--tm-chart-positive-text)]'
    : value < 0
        ? 'text-[var(--tm-chart-negative-text)]'
        : 'text-[var(--tm-text-secondary)]';

const toDateInputValue = (date: Date) => {
    const year = date.getFullYear();
    const month = `${date.getMonth() + 1}`.padStart(2, '0');
    const day = `${date.getDate()}`.padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const getTodayValue = () => toDateInputValue(new Date());

const getDateRangeTime = (dateValue: string) => {
    const time = new Date(`${dateValue}T00:00:00`).getTime();
    return Number.isFinite(time) ? time : NaN;
};

const getPresetDateRange = (period: Exclude<LeaderReportPeriod, 'custom'>): LeaderReportDateRange => {
    const today = new Date();
    const endDate = toDateInputValue(today);
    const start = new Date(today);

    if (period === 'today') return { startDate: endDate, endDate };
    if (period === 'week') {
        const day = today.getDay() || 7;
        start.setDate(today.getDate() - day + 1);
        return { startDate: toDateInputValue(start), endDate };
    }
    if (period === 'month') {
        start.setDate(1);
        return { startDate: toDateInputValue(start), endDate };
    }

    const month = today.getMonth();
    const termStart = month >= 7
        ? new Date(today.getFullYear(), 8, 1)
        : month <= 1
            ? new Date(today.getFullYear() - 1, 8, 1)
            : new Date(today.getFullYear(), 1, 1);
    return { startDate: toDateInputValue(termStart), endDate };
};

const getDateRangeError = (range: LeaderReportDateRange) => {
    if (!range.startDate || !range.endDate) return '请选择开始日期和结束日期';
    const startTime = getDateRangeTime(range.startDate);
    const endTime = getDateRangeTime(range.endDate);
    const todayTime = getDateRangeTime(getTodayValue());
    if (!Number.isFinite(startTime) || !Number.isFinite(endTime)) return '日期格式不正确';
    if (startTime > endTime) return '开始日期不能晚于结束日期';
    if (endTime > todayTime) return '不能选择未来日期';
    return '';
};

const getIndicatorCount = (item: LeaderReportIndicatorThirdUsage, period: LeaderReportPeriod) => {
    if (period === 'today') return Math.round(item.weekCount * 0.18);
    if (period === 'custom') return item.weekCount;
    if (period === 'week') return item.weekCount;
    if (period === 'month') return item.monthCount;
    return item.termCount;
};

const countIndicatorChildren = (groups: LeaderReportIndicatorGroupUsage[]) => groups.reduce((sum, group) => (
    sum + group.children.reduce((secondSum, second) => secondSum + second.children.length, 0)
), 0);

const getIndicatorUsageSummary = (groups: LeaderReportIndicatorGroupUsage[], period: LeaderReportPeriod) => {
    const counters = { total: 0, covered: 0, uncovered: 0 };
    groups.forEach(group => {
        group.children.forEach(second => {
            second.children.forEach(third => {
                const covered = getIndicatorCount(third, period) > 0;
                counters.total += 1;
                counters[covered ? 'covered' : 'uncovered'] += 1;
            });
        });
    });
    return {
        ...counters,
        coverageRate: counters.total > 0 ? Math.round((counters.covered / counters.total) * 100) : 0,
    };
};

const getIndicatorSecondUsageSummary = (groups: LeaderReportIndicatorGroupUsage[], period: LeaderReportPeriod) => {
    const counters = { total: 0, covered: 0, uncovered: 0 };
    groups.forEach(group => {
        group.children.forEach(second => {
            const covered = second.children.some(third => getIndicatorCount(third, period) > 0);
            counters.total += 1;
            counters[covered ? 'covered' : 'uncovered'] += 1;
        });
    });
    return {
        ...counters,
        coverageRate: counters.total > 0 ? Math.round((counters.covered / counters.total) * 100) : 0,
    };
};

interface IndicatorUsageListItem {
    id: string;
    name: string;
    path: string;
    count: number;
    coverage?: string;
}

const getIndicatorUsageItems = (
    groups: LeaderReportIndicatorGroupUsage[],
    period: LeaderReportPeriod,
    level: IndicatorUsageLevel,
    sort: IndicatorUsageSort,
    groupFilter: IndicatorGroupFilter,
): IndicatorUsageListItem[] => {
    const filteredGroups = groups.filter(group => group.id === groupFilter);
    const items = filteredGroups.flatMap(group => group.children.flatMap(second => {
        if (level === 'second') {
            const count = second.children.reduce((sum, child) => sum + getIndicatorCount(child, period), 0);
            const coveredChildren = second.children.filter(child => getIndicatorCount(child, period) > 0).length;
            return [{
                id: second.id,
                name: second.name,
                path: `${group.name}-${second.name}`,
                count,
            }];
        }

        return second.children.map(third => ({
            id: third.id,
            name: third.name,
            path: `${group.name}-${second.name}-${third.name}`,
            count: getIndicatorCount(third, period),
        }));
    }));

    return items.sort((a, b) => {
        const countDiff = sort === 'asc' ? a.count - b.count : b.count - a.count;
        if (countDiff !== 0) return countDiff;
        return a.path.localeCompare(b.path, 'zh-Hans-CN') || a.name.localeCompare(b.name, 'zh-Hans-CN');
    });
};

const IndicatorUsageRow = ({ item }: { item: IndicatorUsageListItem }) => (
    <div className="flex min-h-[44px] items-center justify-between gap-3 rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-bg-surface-soft)] px-3 py-2">
        <div className="min-w-0 truncate text-[length:var(--tm-font-size-body)] font-medium text-[var(--tm-text-primary)]">{item.path}</div>
        <div className={`tm-numeral w-14 shrink-0 text-right text-[length:var(--tm-font-size-card-title)] font-bold ${item.count > 0 ? 'text-[var(--tm-text-primary)]' : 'text-[var(--tm-text-disabled)]'}`}>{item.count}</div>
    </div>
);

const getSortedTeacherScores = (items: LeaderReportTeacherScoreSummary[], sort: ScoreRankingSortState) => {
    const sortValue = (item: LeaderReportTeacherScoreSummary) => {
        if (sort.key === 'plus') return item.plusScore;
        if (sort.key === 'minus') return item.minusScore;
        return item.netScore;
    };
    const dir = sort.direction === 'descending' ? -1 : 1;

    return [...items].sort((a, b) => {
        const diff = sortValue(a) - sortValue(b);
        if (diff !== 0) return diff * dir;
        return b.plusScore - a.plusScore || a.teacherName.localeCompare(b.teacherName, 'zh-Hans-CN');
    });
};

const shouldShowScoreRankingAward = (sort: ScoreRankingSortState) => (
    sort.direction === 'descending' && sort.key !== 'minus'
);

const SegmentedTabs = <T extends string>({
    value,
    onChange,
    tabs,
    ariaLabel = '切换维度',
    fullWidth = false,
}: {
    value: T;
    onChange: (value: T) => void;
    tabs: { key: T; label: string }[];
    ariaLabel?: string;
    fullWidth?: boolean;
}) => (
    <CompactSegmentedControl
        className="leader-report-seg-pill"
        value={value}
        items={tabs.map(tab => ({ value: tab.key, label: tab.label }))}
        onChange={onChange}
        ariaLabel={ariaLabel}
        fullWidth={fullWidth}
        sizing={fullWidth ? 'equal' : 'content'}
        density="small"
        shape="pill"
        motion="sliding"
    />
);

const ScoreSortTabs = ({
    value,
    onChange,
    tabs = scoreSortTabs,
    ariaLabel = '赋分排序方式',
    fullWidth = false,
}: {
    value: ScoreRankingSort;
    onChange: (value: ScoreRankingSort) => void;
    tabs?: { key: ScoreRankingSort; label: string }[];
    ariaLabel?: string;
    fullWidth?: boolean;
}) => <SegmentedTabs value={value} onChange={onChange} tabs={tabs} ariaLabel={ariaLabel} fullWidth={fullWidth} />;

const EventDistributionTabs = ({
    value,
    onChange,
}: {
    value: EventDistributionMetric;
    onChange: (value: EventDistributionMetric) => void;
}) => <SegmentedTabs value={value} onChange={onChange} tabs={eventDistributionTabs} ariaLabel="五育事件分布维度" />;

const teacherScoreHeaderColumns = [
    { key: 'teacher', label: '老师', sortable: false },
    { key: 'plus', label: '表扬', sortable: true },
    { key: 'minus', label: '待改进', sortable: true },
    { key: 'net', label: '总分', sortable: true },
] as const;

const TeacherScoreRankingHeader = ({
    sort,
    onSortChange,
    className = '',
}: {
    sort: ScoreRankingSortState;
    onSortChange: (next: ScoreRankingSortState) => void;
    className?: string;
}) => (
    <div className={`leader-report-table-head grid-cols-[minmax(0,1fr)_64px_68px_64px] gap-1.5 ${className}`.trim()}>
        {teacherScoreHeaderColumns.map(column => {
            if (!column.sortable) {
                return <span key={column.key} className="text-left">{column.label}</span>;
            }
            const direction = sort.key === column.key ? sort.direction : undefined;
            return (
                <div key={column.key} className="flex justify-end">
                    <ReportSortableColumnButton
                        label={column.label}
                        direction={direction}
                        onClick={() => onSortChange(toggleReportSort(sort, column.key))}
                    />
                </div>
            );
        })}
    </div>
);

const TeacherScoreRow: React.FC<{ item: LeaderReportTeacherScoreSummary; rank?: number }> = ({ item, rank }) => {
    const isTopThree = Boolean(rank && rank <= 3);
    return (
        <div className={`leader-report-rank-row ${getRankRowSurfaceClass(rank)} grid grid-cols-[minmax(0,1fr)_64px_68px_64px] items-center gap-1.5`}>
            <div className="flex min-w-0 items-center gap-1.5">
                <span className={`truncate text-[length:var(--tm-font-size-body)] text-[var(--tm-text-primary)] ${isTopThree ? 'font-semibold' : 'font-medium'}`}>{item.teacherName}</span>
                <TeacherRankBadge rank={rank} />
            </div>
            <div className="tm-numeral text-right text-[14px] font-bold text-[var(--tm-chart-positive-text)]">{formatPlusScore(item.plusScore)}</div>
            <div className="tm-numeral text-right text-[14px] font-bold text-[var(--tm-chart-negative-text)]">{formatMinusScore(item.minusScore)}</div>
            <div className={`tm-numeral text-right text-[14px] font-bold ${netScoreTone(item.netScore)}`}>{formatNetScore(item.netScore)}</div>
        </div>
    );
};

const TeacherScoreRankingCard = ({
    items,
    sort,
    onSortChange,
    onViewAll,
}: {
    items: LeaderReportTeacherScoreSummary[];
    sort: ScoreRankingSortState;
    onSortChange: (value: ScoreRankingSortState) => void;
    onViewAll: () => void;
}) => {
    const visibleItems = getSortedTeacherScores(items, sort).slice(0, 10);
    const showAward = shouldShowScoreRankingAward(sort);

    return (
        <section className={reportCardClassName}>
            <div className="mb-1 flex items-center justify-between gap-3">
                <h2 className="leader-report-section-title">教师赋分排行榜</h2>
                <ReportSectionAction label="查看全部" onClick={onViewAll} />
            </div>
            <TeacherScoreRankingHeader sort={sort} onSortChange={onSortChange} />
            <div className="leader-report-rank-list">
                {visibleItems.map((item, index) => <TeacherScoreRow key={item.teacherId} item={item} rank={showAward ? index + 1 : undefined} />)}
            </div>
        </section>
    );
};

type EChartsRuntime = typeof import('echarts/core');

let reportChartsRuntimePromise: Promise<EChartsRuntime> | null = null;

const loadReportChartsRuntime = async () => {
    if (!reportChartsRuntimePromise) {
        reportChartsRuntimePromise = Promise.all([
            import('echarts/core'),
            import('echarts/charts'),
            import('echarts/components'),
            import('echarts/renderers'),
        ]).then(([echartsCore, charts, components, renderers]) => {
            echartsCore.use([
                charts.BarChart,
                charts.PieChart,
                components.GridComponent,
                components.TooltipComponent,
                renderers.CanvasRenderer,
            ]);
            return echartsCore;
        });
    }

    return reportChartsRuntimePromise;
};

const getDefaultCoverageGradeId = (grades: LeaderReportGradeCoverage[]) => {
    if (!grades.length) return null;
    return grades[0].id;
};

const getDisplayGradeCoverages = (
    grades: LeaderReportGradeCoverage[],
    currentSpace: TeacherSpaceOption,
): LeaderReportGradeCoverage[] => {
    const gradeLabels = getTeacherSchoolGradeOptions(currentSpace);
    if (!gradeLabels) return grades;

    return gradeLabels.map((label, index) => {
        const existingGrade = grades[index];
        if (existingGrade) {
            return {
                ...existingGrade,
                name: label,
                classes: existingGrade.classes.map(classInfo => ({
                    ...classInfo,
                    name: getTeacherClassDisplayName({ name: classInfo.name, gradeLevel: label }, currentSpace),
                })),
            };
        }
        return {
            id: `grade-${index + 1}`,
            name: label,
            shortName: label.replace('年级', '').replace('高', ''),
            covered: 0,
            total: 0,
            evaluationRecords: 0,
            classes: [],
        };
    });
};

const getEvaluationRecordsAxis = (values: number[]) => {
    const maxValue = Math.max(0, ...values);
    if (maxValue <= 0) return { max: 10, interval: 2 };

    const roughInterval = maxValue / 4;
    const magnitude = Math.pow(10, Math.floor(Math.log10(roughInterval)));
    const normalized = roughInterval / magnitude;
    const step = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
    const interval = step * magnitude;

    return {
        max: Math.ceil(maxValue / interval) * interval,
        interval,
    };
};

const SCORE_BAR_ITEM_WIDTH = 52;
const SCORE_BAR_AXIS_WIDTH = 42;

const toZeroBarDatum = (datum: unknown) => {
    if (typeof datum === 'number') return 0;
    if (datum && typeof datum === 'object' && 'value' in datum) {
        return { ...datum, value: 0 };
    }
    return datum;
};

const buildZeroStartBarOption = (option: EChartsCoreOption): EChartsCoreOption => ({
    ...option,
    animationDuration: 0,
    animationDurationUpdate: 0,
    series: Array.isArray(option.series)
        ? option.series.map(series => (
            series && typeof series === 'object' && 'type' in series && series.type === 'bar' && Array.isArray(series.data)
                ? { ...series, data: series.data.map(toZeroBarDatum) }
                : series
        ))
        : option.series,
});

const animateBarChartFromZero = (
    chart: EChartsType,
    option: EChartsCoreOption,
    afterAnimationStart?: () => void,
) => {
    chart.setOption(buildZeroStartBarOption(option), true);
    requestAnimationFrame(() => {
        requestAnimationFrame(() => {
            chart.setOption(option, false);
            afterAnimationStart?.();
        });
    });
};

const setBarChartOptionWithReplay = (
    chart: EChartsType,
    option: EChartsCoreOption,
    animationKey: string,
    lastAnimationKeyRef: React.MutableRefObject<string | null>,
    afterAnimationStart?: () => void,
) => {
    if (lastAnimationKeyRef.current !== animationKey) {
        lastAnimationKeyRef.current = animationKey;
        animateBarChartFromZero(chart, option, afterAnimationStart);
        return;
    }

    chart.setOption(option, false);
    afterAnimationStart?.();
};

const observeReportChartSize = (chart: EChartsType, element: HTMLElement) => {
    let resizeFrame: number | null = null;
    const requestResize = () => {
        if (resizeFrame !== null) cancelAnimationFrame(resizeFrame);
        resizeFrame = requestAnimationFrame(() => {
            resizeFrame = null;
            if (!chart.isDisposed()) chart.resize();
        });
    };
    const resizeObserver = new ResizeObserver(requestResize);
    resizeObserver.observe(element);
    requestResize();

    return () => {
        resizeObserver.disconnect();
        if (resizeFrame !== null) cancelAnimationFrame(resizeFrame);
    };
};

const FiveEducationBarChart = ({
    title,
    valueKey,
    data,
    toolbar,
    animationKey,
}: {
    title: string;
    valueKey: FiveEducationChartValueKey;
    data: LeaderReportFiveEducationStat[];
    toolbar?: React.ReactNode;
    animationKey: string;
}) => {
    const chartRef = useRef<HTMLDivElement | null>(null);
    const chartInstanceRef = useRef<EChartsType | null>(null);
    const chartCoreRef = useRef<typeof import('echarts/core') | null>(null);
    const lastAnimationKeyRef = useRef<string | null>(null);
    const [chartReady, setChartReady] = useState(false);

    useEffect(() => {
        if (!chartRef.current) return;

        let disposed = false;
        let resizeObserver: ResizeObserver | null = null;

        const loadChart = async () => {
            const echartsCore = await loadReportChartsRuntime();
            if (disposed || !chartRef.current) return;

            const chart = echartsCore.init(chartRef.current, undefined, { renderer: 'canvas' });
            chartCoreRef.current = echartsCore;
            chartInstanceRef.current = chart;
            setChartReady(true);

            const handleResize = () => chart.resize();
            resizeObserver = new ResizeObserver(handleResize);
            resizeObserver.observe(chartRef.current);
            requestAnimationFrame(handleResize);
        };

        loadChart();

        return () => {
            disposed = true;
            resizeObserver?.disconnect();
            chartInstanceRef.current?.dispose();
            chartInstanceRef.current = null;
            chartCoreRef.current = null;
        };
    }, []);

    useEffect(() => {
        const chart = chartInstanceRef.current;
        const echartsCore = chartCoreRef.current;
        if (!chart || !echartsCore) return;

        const getChartValue = (item: LeaderReportFiveEducationStat) => {
            const value = item[valueKey];
            if (valueKey === 'minusScore') return value === 0 ? 0 : -Math.abs(value);
            return value;
        };
        const values = data.map(getChartValue);
        const allowsNegativeValue = valueKey === 'score' || valueKey === 'netScore' || valueKey === 'minusScore';
        const scoreAxis = resolveScoreBarAxis(values, allowsNegativeValue);
        const formatDisplayValue = (value: number | undefined) => {
            if (typeof value !== 'number') return '';
            return `${value}`;
        };
        const option: EChartsCoreOption = {
            backgroundColor: 'transparent',
            textStyle: { fontFamily: REPORT_CHART_FONT_FAMILY },
            animationDuration: 650,
            animationEasing: 'cubicOut',
            animationDurationUpdate: 650,
            animationEasingUpdate: 'cubicOut',
            grid: { left: 32, right: 8, top: 28, bottom: 28, containLabel: false },
            tooltip: { show: false },
            xAxis: {
                type: 'category',
                position: 'bottom',
                data: data.map(item => item.name),
                axisLine: { show: false, onZero: false },
                axisTick: { show: false },
                axisLabel: {
                    color: leaderReportSunlitChartPalette.axisText,
                    fontSize: 11,
                    fontWeight: 500,
                    interval: 0,
                    margin: 10,
                    hideOverlap: false,
                    formatter: (label: string) => (label.length > 4 ? `${label.slice(0, 4)}…` : label),
                },
            },
            yAxis: {
                type: 'value',
                min: scoreAxis.min,
                max: scoreAxis.max,
                interval: scoreAxis.interval,
                axisLabel: { color: leaderReportSunlitChartPalette.axisText, fontSize: 10, fontWeight: 500, margin: 6 },
                axisLine: { show: false },
                axisTick: { show: false },
                splitLine: { lineStyle: { color: leaderReportSunlitChartPalette.gridLine, type: 'dashed' } },
            },
            series: [
                {
                    type: 'bar',
                    data: data.map(item => {
                        const value = getChartValue(item);
                        const visual = resolveScoreBarVisual(valueKey, value);
                        return {
                            value,
                            label: {
                                show: true,
                                position: value < 0 ? 'bottom' : 'top',
                                formatter: (params: { value?: number }) => formatDisplayValue(params.value),
                                color: visual.labelColor,
                                fontSize: 11,
                                fontWeight: 700,
                                valueAnimation: true,
                                precision: 0,
                                distance: 5,
                            },
                            itemStyle: {
                                color: new echartsCore.graphic.LinearGradient(0, 0, 0, 1, [
                                    { offset: 0, color: visual.startColor },
                                    { offset: 1, color: visual.endColor },
                                ]),
                                borderRadius: value >= 0 ? [9, 9, 3, 3] : [3, 3, 9, 9],
                            },
                        };
                    }),
                    barWidth: 18,
                    silent: true,
                    emphasis: { disabled: true },
                },
            ],
        };

        setBarChartOptionWithReplay(chart, option, animationKey, lastAnimationKeyRef);
    }, [animationKey, chartReady, data, valueKey]);

    const scrollable = data.length > SCORE_BAR_VISIBLE_ITEM_COUNT;

    return (
        <div className={reportCardClassName}>
            <div className="flex items-center justify-between gap-2">
                <h2 className="leader-report-section-title">{title}</h2>
                {toolbar && <div className="shrink-0">{toolbar}</div>}
            </div>
            <div className="mt-1 rounded-[var(--tm-radius-card-compact)] px-1 pb-1 pt-1">
                <div
                    role={scrollable ? 'region' : undefined}
                    aria-label={scrollable ? `${title}，可左右滑动查看全部指标` : undefined}
                    tabIndex={scrollable ? 0 : undefined}
                    className={scrollable ? 'overflow-x-auto overscroll-x-contain no-scrollbar' : undefined}
                >
                    <div
                        ref={chartRef}
                        className="h-52 min-w-full"
                        style={{
                            width: scrollable ? `${SCORE_BAR_AXIS_WIDTH + data.length * SCORE_BAR_ITEM_WIDTH}px` : '100%',
                        }}
                    />
                </div>
                {!chartReady && (
                    <div className="-mt-52 flex h-52 items-center justify-center text-[length:var(--tm-font-size-meta)] text-[var(--tm-text-secondary)]">图表加载中...</div>
                )}
            </div>
        </div>
    );
};

const FiveEducationDonutChart = ({
    title,
    metric,
    data,
    toolbar,
    animationKey,
}: {
    title: string;
    metric: EventDistributionMetric;
    data: LeaderReportFiveEducationStat[];
    toolbar?: React.ReactNode;
    animationKey: string;
}) => {
    const cardRef = useRef<HTMLDivElement | null>(null);
    const chartRef = useRef<HTMLDivElement | null>(null);
    const chartInstanceRef = useRef<EChartsType | null>(null);
    const chartCoreRef = useRef<typeof import('echarts/core') | null>(null);
    const [chartReady, setChartReady] = useState(false);
    const [selectedDonutKey, setSelectedDonutKey] = useState<string | null>(null);
    const selectedDonutKeyRef = useRef<string | null>(null);
    const metricLabel = eventDistributionMetricLabelMap[metric];
    const distribution = useMemo(() => buildEventDistributionDisplay(
        data.map(item => {
            const value = metric === 'positive'
                ? item.positiveEventCount
                : metric === 'negative'
                    ? item.negativeEventCount
                    : item.eventCount;
            return { key: item.key, name: item.name, value };
        }),
    ), [data, metric]);
    const chartItems = useMemo(() => distribution.donutSlices, [distribution]);
    const legendItems = useMemo(() => distribution.legendItems, [distribution]);
    const hasGrayGroup = distribution.hasGrayGroup;
    const sliceBorderWidth = hasGrayGroup ? 2 : 3;
    const sliceBorderRadius = hasGrayGroup ? 6 : 8;
    const sliceMinAngle = hasGrayGroup ? 6 : 8;
    const totalEvents = distribution.total;
    const displayedTotalEvents = useAnimatedNumber(totalEvents, 650, animationKey);
    const buildDonutSeriesData = useCallback((activeKey: string | null) => {
        if (totalEvents <= 0) {
            return [{
                name: '暂无数据',
                value: 1,
                itemStyle: {
                    color: leaderReportSunlitChartPalette.emptyDonut,
                    borderColor: leaderReportSunlitChartPalette.donutBorder,
                    borderWidth: sliceBorderWidth,
                },
            }];
        }
        return chartItems.map(item => ({
            name: item.name,
            value: item.value,
            itemStyle: {
                color: activeKey === item.key ? item.activeColor : item.color,
                borderColor: leaderReportSunlitChartPalette.donutBorder,
                borderWidth: sliceBorderWidth,
                borderRadius: sliceBorderRadius,
            },
        }));
    }, [chartItems, sliceBorderRadius, sliceBorderWidth, totalEvents]);
    const syncGraySliceHighlight = useCallback((activeKey: string | null) => {
        if (!hasGrayGroup) return;
        const chart = chartInstanceRef.current;
        if (!chart) return;
        chart.setOption({ animation: false, series: [{ data: buildDonutSeriesData(activeKey) }] }, false);
    }, [buildDonutSeriesData, hasGrayGroup]);
    const hideDonutTip = useCallback(() => {
        const hadSelection = selectedDonutKeyRef.current !== null;
        selectedDonutKeyRef.current = null;
        if (hadSelection) {
            syncGraySliceHighlight(null);
        }
        chartInstanceRef.current?.dispatchAction({ type: 'hideTip' });
        setSelectedDonutKey(null);
    }, [syncGraySliceHighlight]);
    const showDonutTip = useCallback((key: string, sliceIndex?: number) => {
        const chart = chartInstanceRef.current;
        if (!chart) return;
        const resolvedIndex = typeof sliceIndex === 'number'
            ? sliceIndex
            : chartItems.findIndex(item => item.key === key);
        if (resolvedIndex < 0) return;
        selectedDonutKeyRef.current = key;
        syncGraySliceHighlight(key);
        chart.dispatchAction({ type: 'showTip', seriesIndex: 0, dataIndex: resolvedIndex });
    }, [chartItems, syncGraySliceHighlight]);

    useEffect(() => {
        setSelectedDonutKey(current => {
            const exists = legendItems.some(item => item.key === current)
                || chartItems.some(item => item.key === current);
            if (!exists) {
                selectedDonutKeyRef.current = null;
                return null;
            }
            return current;
        });
    }, [chartItems, legendItems]);

    useEffect(() => {
        selectedDonutKeyRef.current = null;
        chartInstanceRef.current?.dispatchAction({ type: 'hideTip' });
        setSelectedDonutKey(null);
    }, [animationKey, metric]);

    useEffect(() => {
        if (!selectedDonutKey) return;
        const handlePointerDown = (event: PointerEvent) => {
            const target = event.target as Node | null;
            const isInsideInteractive = Boolean(
                target && (
                    chartRef.current?.contains(target)
                    || (target instanceof Element && target.closest('.leader-report-donut-legend'))
                ),
            );
            if (isInsideInteractive) return;
            hideDonutTip();
        };
        window.addEventListener('pointerdown', handlePointerDown, true);
        window.addEventListener('scroll', hideDonutTip, true);
        return () => {
            window.removeEventListener('pointerdown', handlePointerDown, true);
            window.removeEventListener('scroll', hideDonutTip, true);
        };
    }, [hideDonutTip, selectedDonutKey]);

    useEffect(() => {
        if (!chartRef.current) return;

        let disposed = false;
        let resizeObserver: ResizeObserver | null = null;

        const loadChart = async () => {
            const echartsCore = await loadReportChartsRuntime();
            if (disposed || !chartRef.current) return;

            const chart = echartsCore.init(chartRef.current, undefined, { renderer: 'canvas' });
            chartCoreRef.current = echartsCore;
            chartInstanceRef.current = chart;
            setChartReady(true);

            const handleResize = () => chart.resize();
            resizeObserver = new ResizeObserver(handleResize);
            resizeObserver.observe(chartRef.current);
            requestAnimationFrame(handleResize);
        };

        loadChart();

        return () => {
            disposed = true;
            resizeObserver?.disconnect();
            chartInstanceRef.current?.dispose();
            chartInstanceRef.current = null;
            chartCoreRef.current = null;
        };
    }, []);

    useEffect(() => {
        const chart = chartInstanceRef.current;
        if (!chart) return;

        const hasData = totalEvents > 0;
        const option: EChartsCoreOption = {
            backgroundColor: 'transparent',
            textStyle: { fontFamily: REPORT_CHART_FONT_FAMILY },
            animation: true,
            animationDuration: 650,
            animationEasing: 'cubicOut',
            animationDurationUpdate: 650,
            animationEasingUpdate: 'cubicOut',
            tooltip: {
                show: true,
                trigger: 'item',
                triggerOn: 'click',
                alwaysShowContent: false,
                confine: true,
                backgroundColor: leaderReportSunlitChartPalette.tooltipBg,
                borderWidth: 0,
                borderRadius: 12,
                padding: [8, 10],
                textStyle: { color: leaderReportSunlitChartPalette.tooltipText, fontSize: 12 },
                formatter: (params: unknown) => {
                    const itemIndex = (params as { dataIndex?: number })?.dataIndex;
                    if (typeof itemIndex !== 'number') return '';
                    const slice = chartItems[itemIndex];
                    if (!slice || !hasData) return '';
                    const percent = totalEvents > 0 ? Math.round((slice.value / totalEvents) * 100) : 0;
                    return `${slice.name}<br/>${metricLabel}：${slice.value}次<br/>占比：${percent}%`;
                },
            },
            series: [
                {
                    type: 'pie',
                    radius: ['58%', '78%'],
                    center: ['50%', '50%'],
                    avoidLabelOverlap: true,
                    minAngle: hasData ? sliceMinAngle : 360,
                    label: { show: false },
                    labelLine: { show: false },
                    data: buildDonutSeriesData(selectedDonutKeyRef.current),
                    emphasis: { disabled: true },
                },
            ],
        };

        chart.setOption(option, false);
        if (!selectedDonutKeyRef.current) {
            chart.dispatchAction({ type: 'hideTip' });
        }

        const handleClick = (params: { dataIndex?: number; name?: string }) => {
            const clickedIndex = typeof params.dataIndex === 'number'
                ? params.dataIndex
                : chartItems.findIndex(item => item.name === params.name);
            const clicked = clickedIndex >= 0 ? chartItems[clickedIndex] : undefined;
            if (!clicked) return;
            if (selectedDonutKeyRef.current === clicked.key) {
                hideDonutTip();
                return;
            }
            selectedDonutKeyRef.current = clicked.key;
            setSelectedDonutKey(clicked.key);
            showDonutTip(clicked.key, clickedIndex);
        };

        const zr = chart.getZr();
        const handleBlankClick = (event: { target?: unknown }) => {
            if (!event.target) {
                hideDonutTip();
            }
        };

        chart.off('click');
        chart.on('click', handleClick);
        zr.off('click', handleBlankClick);
        zr.on('click', handleBlankClick);

        return () => {
            chart.off('click', handleClick);
            zr.off('click', handleBlankClick);
        };
    }, [animationKey, chartItems, chartReady, buildDonutSeriesData, hideDonutTip, metricLabel, showDonutTip, sliceMinAngle, totalEvents]);

    return (
        <div ref={cardRef} className={reportCardClassName}>
            <div className="flex items-center justify-between gap-2">
                <h2 className="leader-report-section-title">{title}</h2>
                {toolbar && <div className="shrink-0">{toolbar}</div>}
            </div>
            <div className="mt-1 rounded-[var(--tm-radius-card-compact)] px-1 pb-1 pt-1">
                <div className="relative h-56 w-full">
                    <div ref={chartRef} className="h-56 w-full" />
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                        <div className="text-[length:var(--tm-font-size-badge)] font-semibold leading-tight text-[var(--tm-text-secondary)]">{metricLabel}</div>
                        <div className="tm-numeral mt-1 text-[28px] font-bold leading-none tracking-normal text-[var(--tm-text-primary)]">{displayedTotalEvents}</div>
                        <div className="mt-1 text-[length:var(--tm-font-size-badge)] font-medium leading-tight text-[var(--tm-text-secondary)]">次</div>
                    </div>
                    {!chartReady && (
                        <div className="absolute inset-0 flex items-center justify-center text-[length:var(--tm-font-size-meta)] text-[var(--tm-text-secondary)]">图表加载中...</div>
                    )}
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                    {legendItems.map(item => (
                        <button
                            key={item.key}
                            type="button"
                            onClick={() => {
                                if (selectedDonutKey === item.key) {
                                    hideDonutTip();
                                    return;
                                }
                                selectedDonutKeyRef.current = item.key;
                                setSelectedDonutKey(item.key);
                                showDonutTip(item.key, item.sliceIndex);
                            }}
                            aria-label={`查看${item.name}事件占比`}
                            className={`leader-report-donut-legend flex min-h-[42px] min-w-0 items-center justify-between gap-2 rounded-[var(--tm-radius-control-compact)] px-3 py-2 text-left text-[length:var(--tm-font-size-compact)] active:bg-[var(--tm-bg-surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${selectedDonutKey === item.key ? 'is-selected' : 'bg-[var(--tm-bg-surface-soft)]'}`}
                        >
                            <div className="flex min-w-0 items-center gap-2">
                                <span
                                    className="h-2.5 w-2.5 shrink-0 rounded-full transition-colors"
                                    style={{ backgroundColor: selectedDonutKey === item.key ? item.activeColor : item.color }}
                                />
                                <span className="truncate font-medium text-[var(--tm-text-secondary)]">{item.name}</span>
                            </div>
                            <span className="tm-numeral shrink-0 text-[14px] font-bold text-[var(--tm-text-primary)]">
                                <AnimatedNumber value={item.value} replayKey={`${animationKey}-${item.key}`} />
                            </span>
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
};

const IndicatorUsageSummaryCard = ({
    groups,
    period,
    onViewAll,
}: {
    groups: LeaderReportIndicatorGroupUsage[];
    period: LeaderReportPeriod;
    onViewAll: () => void;
}) => {
    const secondSummary = getIndicatorSecondUsageSummary(groups, period);
    const thirdSummary = getIndicatorUsageSummary(groups, period);
    const coverageItems = [
        {
            key: 'second',
            label: '二级指标覆盖率',
            coverageRate: secondSummary.coverageRate,
            uncovered: secondSummary.uncovered,
        },
        {
            key: 'third',
            label: '三级指标覆盖率',
            coverageRate: thirdSummary.coverageRate,
            uncovered: thirdSummary.uncovered,
        },
    ] as const;

    return (
        <section className={reportCardClassName}>
            <div className="flex items-center justify-between gap-3">
                <h2 className="leader-report-section-title">指标使用情况</h2>
                <ReportSectionAction label="查看明细" onClick={onViewAll} />
            </div>
            <div className="mt-[var(--tm-report-card-content-gap)] space-y-3 rounded-[var(--tm-radius-card-compact)]">
                {coverageItems.map(item => (
                    <React.Fragment key={item.key}>
                        <IndicatorCoverageChartRow item={item} />
                    </React.Fragment>
                ))}
            </div>
        </section>
    );
};

const IndicatorCoverageChartRow = ({
    item,
}: {
    item: {
        label: string;
        coverageRate: number;
        uncovered: number;
    };
}) => {
    const tone = getCoveragePercentageTone(item.coverageRate);

    return (
        <div className={`rounded-[var(--tm-radius-card-compact)] p-3.5 ${tone.shell}`}>
            <div className="flex items-start justify-between gap-3">
                <div>
                    <div className={`text-[length:var(--tm-font-size-compact)] font-semibold ${tone.text}`}>{item.label}</div>
                    <div className={`mt-1 text-[length:var(--tm-font-size-meta)] font-medium ${tone.text}`}>未覆盖 {item.uncovered}</div>
                </div>
                <div className={`shrink-0 tabular-nums ${tone.text}`}>
                    <span className="tm-numeral text-2xl font-bold leading-none">{item.coverageRate}</span>
                    <span className="ml-0.5 text-[length:var(--tm-font-size-body)] font-semibold">%</span>
                </div>
            </div>
            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-[var(--tm-chart-grid)]" aria-label={`${item.label}${item.coverageRate}%`}>
                <div className={`h-full rounded-full ${tone.bar} transition-all duration-700 ease-out`} style={{ width: `${item.coverageRate}%` }} />
            </div>
            <div className="mt-2 flex justify-between text-[length:var(--tm-font-size-badge)] font-medium tabular-nums text-[var(--tm-text-secondary)]">
                <span>0%</span>
                <span>50%</span>
                <span>100%</span>
            </div>
        </div>
    );
};

const IndicatorUsageSheet = ({
    groups,
    period,
    periodLabel,
    level,
    groupFilter,
    onLevelChange,
    onGroupFilterChange,
    onClose,
}: {
    groups: LeaderReportIndicatorGroupUsage[];
    period: LeaderReportPeriod;
    periodLabel: string;
    level: IndicatorUsageLevel;
    groupFilter: IndicatorGroupFilter;
    onLevelChange: (value: IndicatorUsageLevel) => void;
    onGroupFilterChange: (value: IndicatorGroupFilter) => void;
    onClose: () => void;
}) => {
    const activeGroupId = groups.some(group => group.id === groupFilter)
        ? groupFilter
        : (groups[0]?.id ?? '');
    const visibleGroups = groups.filter(group => group.id === activeGroupId);

    return (
        <MobileBottomSheet
            open
            title="指标使用情况"
            onClose={onClose}
            size="tall"
            showHandle={false}
            contentInset="none"
            contentLayout="fill"
            flushContentBottom
            sheetClassName="tm-gold-sheet leader-report-sheet"
            themeVariables={leaderReportSheetStyle}
            header={
                <MobileSunlitSheetHeader
                    title="指标使用情况"
                    subtitle={`统计时间：${periodLabel}`}
                    onClose={onClose}
                />
            }
        >
            <div className="flex min-h-0 flex-1 flex-col">
                <div className="tm-gold-sheet-toolbar shrink-0">
                    <SegmentedTabs
                        value={level}
                        onChange={onLevelChange}
                        tabs={indicatorLevelTabs}
                        ariaLabel="指标层级"
                    />
                </div>
                <div className="leader-report-sheet-filters shrink-0 no-scrollbar" role="tablist" aria-label="五育分类筛选">
                    {groups.map(group => {
                        const selected = activeGroupId === group.id;
                        return (
                            <button
                                key={group.id}
                                type="button"
                                role="tab"
                                aria-selected={selected}
                                onClick={() => onGroupFilterChange(group.id)}
                                className={`leader-report-pill ${selected ? 'is-selected' : ''}`}
                            >
                                <span>{group.name}</span>
                            </button>
                        );
                    })}
                </div>
                <div className="tm-bottom-action-safe-area no-scrollbar min-h-0 flex-1 space-y-3 overflow-y-auto bg-[var(--tm-bg-surface-soft)] px-5 pt-3">
                    {visibleGroups.map(group => {
                        const secondItems = group.children
                            .map(second => ({
                                ...second,
                                count: second.children.reduce((sum, child) => sum + getIndicatorCount(child, period), 0),
                            }))
                            .sort((a, b) => a.count - b.count || a.name.localeCompare(b.name, 'zh-Hans-CN'));

                        return level === 'second' ? (
                            <section key={group.id} className="space-y-2">
                                {secondItems.map(second => (
                                    <div key={second.id} className="flex min-h-[44px] items-center justify-between gap-3 rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-bg-surface)] px-3.5 py-2.5">
                                        <div className="min-w-0 truncate text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-text-primary)]">{second.name}</div>
                                        <div className={`tm-numeral w-14 shrink-0 text-right text-[length:var(--tm-font-size-card-title)] font-bold ${second.count > 0 ? 'text-[var(--tm-text-primary)]' : 'text-[var(--tm-text-disabled)]'}`}>{second.count}</div>
                                    </div>
                                ))}
                            </section>
                        ) : (
                            <div key={group.id} className="space-y-3">
                                {secondItems.map(second => {
                                    const thirdItems = second.children
                                        .map(third => ({ ...third, count: getIndicatorCount(third, period) }))
                                        .sort((a, b) => a.count - b.count || a.name.localeCompare(b.name, 'zh-Hans-CN'));
                                    return (
                                        <section key={second.id} className="space-y-2">
                                            <div className="flex items-center gap-2 px-1">
                                                <span className="h-4 w-1 rounded-full" style={{ background: 'var(--tm-domain-accent-bar)' }} />
                                                <div className="text-[length:var(--tm-font-size-form-group-label)] font-semibold text-[var(--tm-text-primary)]">{second.name}</div>
                                            </div>
                                            <div className="space-y-1.5">
                                                {thirdItems.map(third => (
                                                    <div key={third.id} className="flex min-h-[44px] items-center justify-between gap-3 rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-bg-surface)] px-3.5 py-2">
                                                        <div className="min-w-0 truncate text-[length:var(--tm-font-size-body)] font-medium text-[var(--tm-text-primary)]">{third.name}</div>
                                                        <div className={`tm-numeral w-14 shrink-0 text-right text-[length:var(--tm-font-size-card-title)] font-bold ${third.count > 0 ? 'text-[var(--tm-text-primary)]' : 'text-[var(--tm-text-disabled)]'}`}>{third.count}</div>
                                                    </div>
                                                ))}
                                            </div>
                                        </section>
                                    );
                                })}
                            </div>
                        );
                    })}
                </div>
            </div>
        </MobileBottomSheet>
    );
};

const GRADE_CHART_VISIBLE_ITEM_COUNT = 6;
const GRADE_CHART_ITEM_WIDTH = 46;
const GRADE_CHART_AXIS_WIDTH = 34;

const GradeChartViewport = ({
    chartRef,
    gradeCount,
    chartReady,
    label,
}: {
    chartRef: React.RefObject<HTMLDivElement | null>;
    gradeCount: number;
    chartReady: boolean;
    label: string;
}) => {
    const scrollable = gradeCount > GRADE_CHART_VISIBLE_ITEM_COUNT;

    return (
        <div className="rounded-[var(--tm-radius-card-compact)] pb-1 pt-1">
            <div
                role="region"
                aria-label={scrollable ? `${label}，可左右滑动查看全部年级` : label}
                tabIndex={scrollable ? 0 : undefined}
                className="overflow-x-auto overscroll-x-contain no-scrollbar"
            >
                <div
                    ref={chartRef}
                    className="h-52 min-w-full"
                    style={{
                        width: scrollable ? `${GRADE_CHART_AXIS_WIDTH + gradeCount * GRADE_CHART_ITEM_WIDTH}px` : '100%',
                    }}
                />
            </div>
            {!chartReady && (
                <div className="pointer-events-none -mt-52 flex h-52 items-center justify-center text-[length:var(--tm-font-size-meta)] text-[var(--tm-text-secondary)]">图表加载中...</div>
            )}
        </div>
    );
};

const GradeCoverageChart = ({
    grades,
    selectedGradeId,
    onSelect,
    tooltipEnabled = true,
    animationKey,
}: {
    grades: LeaderReportGradeCoverage[];
    selectedGradeId: string | null;
    onSelect: (gradeId: string) => void;
    tooltipEnabled?: boolean;
    animationKey: string;
}) => {
    const chartRef = useRef<HTMLDivElement | null>(null);
    const chartInstanceRef = useRef<EChartsType | null>(null);
    const chartCoreRef = useRef<typeof import('echarts/core') | null>(null);
    const lastAnimationKeyRef = useRef<string | null>(null);
    const [chartReady, setChartReady] = useState(false);

    useEffect(() => {
        if (!chartRef.current) return;

        let disposed = false;
        let stopObservingResize: (() => void) | null = null;

        const loadChart = async () => {
            const echartsCore = await loadReportChartsRuntime();

            if (disposed || !chartRef.current) return;

            const chart = echartsCore.init(chartRef.current, undefined, { renderer: 'canvas' });
            chartCoreRef.current = echartsCore;
            chartInstanceRef.current = chart;
            setChartReady(true);

            stopObservingResize = observeReportChartSize(chart, chartRef.current);

        };

        loadChart();

        return () => {
            disposed = true;
            stopObservingResize?.();
            chartInstanceRef.current?.dispose();
            chartInstanceRef.current = null;
            chartCoreRef.current = null;
        };
    }, []);

    useEffect(() => {
        const chart = chartInstanceRef.current;
        const echartsCore = chartCoreRef.current;
        if (!chart || !echartsCore) return;

        const option: EChartsCoreOption = {
            backgroundColor: 'transparent',
            textStyle: { fontFamily: REPORT_CHART_FONT_FAMILY },
            animationDuration: 650,
            animationEasing: 'cubicOut',
            animationDurationUpdate: 650,
            animationEasingUpdate: 'cubicOut',
            grid: { left: 30, right: 4, top: 28, bottom: 28, containLabel: false },
            tooltip: {
                show: tooltipEnabled,
                trigger: 'axis',
                triggerOn: 'click',
                alwaysShowContent: false,
                axisPointer: { type: 'shadow', shadowStyle: { color: leaderReportSunlitChartPalette.hoverShadow } },
                confine: true,
                backgroundColor: leaderReportSunlitChartPalette.tooltipBg,
                borderWidth: 0,
                borderRadius: 12,
                padding: [8, 10],
                textStyle: { color: leaderReportSunlitChartPalette.tooltipText, fontSize: 12 },
                formatter: (params: unknown) => {
                    const first = Array.isArray(params) ? params[0] as { dataIndex?: number; value?: number } : params as { dataIndex?: number; value?: number };
                    if (typeof first?.dataIndex !== 'number') return '';
                    const grade = grades[first.dataIndex];
                    if (!grade) return '';
                    return `${grade.name}<br/>覆盖率：${first.value}%<br/>覆盖学生：${grade.covered}/${grade.total}`;
                },
            },
            xAxis: {
                type: 'category',
                data: grades.map(grade => grade.name),
                axisLine: { show: false },
                axisTick: { show: false },
                axisLabel: {
                    color: leaderReportSunlitChartPalette.axisText,
                    fontSize: 11,
                    fontWeight: 500,
                    interval: 0,
                    margin: 10,
                    formatter: (value: string) => value,
                },
            },
            yAxis: {
                type: 'value',
                min: 0,
                max: 100,
                interval: 25,
                axisLabel: {
                    color: leaderReportSunlitChartPalette.axisText,
                    fontSize: 10,
                    fontWeight: 500,
                    formatter: '{value}%',
                },
                axisLine: { show: false },
                axisTick: { show: false },
                splitLine: { lineStyle: { color: leaderReportSunlitChartPalette.gridLine, type: 'dashed' } },
            },
            series: [
                {
                    type: 'bar',
                    data: grades.map(grade => {
                        const percent = rate(grade.covered, grade.total);
                        const baseColor = getCoverageChartColor(percent);
                        const textColor = getCoverageChartTextColor(percent);
                        return {
                            value: percent,
                            itemStyle: {
                                color: new echartsCore.graphic.LinearGradient(0, 0, 0, 1, [
                                    { offset: 0, color: baseColor },
                                    { offset: 1, color: `${baseColor}cc` },
                                ]),
                                borderRadius: [8, 8, 3, 3],
                                opacity: 0.96,
                            },
                            label: {
                                show: true,
                                position: 'top',
                                formatter: '{c}%',
                                color: textColor,
                                fontSize: 11,
                                fontWeight: 700,
                                valueAnimation: true,
                                precision: 0,
                                distance: 5,
                            },
                        };
                    }),
                    barWidth: 16,
                    barGap: '32%',
                    emphasis: { disabled: true },
                },
            ],
        };

        setBarChartOptionWithReplay(chart, option, animationKey, lastAnimationKeyRef, () => {
            if (!tooltipEnabled) {
                chart.dispatchAction({ type: 'hideTip' });
            }
        });

        const handleClick = (params: { dataIndex?: number }) => {
            if (typeof params.dataIndex !== 'number') return;
            const grade = grades[params.dataIndex];
            if (!grade) return;
            onSelect(grade.id);
            if (tooltipEnabled) {
                chart.dispatchAction({ type: 'showTip', seriesIndex: 0, dataIndex: params.dataIndex });
            }
        };

        chart.off('click');
        chart.on('click', handleClick);

        return () => {
            chart.off('click', handleClick);
        };
    }, [animationKey, chartReady, grades, onSelect, selectedGradeId, tooltipEnabled]);

    return (
        <GradeChartViewport
            chartRef={chartRef}
            gradeCount={grades.length}
            chartReady={chartReady}
            label="年级覆盖率图表"
        />
    );
};

const ClassCoverageRow: React.FC<{ item: LeaderReportClassCoverage }> = ({ item }) => {
    const percent = rate(item.covered, item.total);
    const tone = getCoveragePercentageTone(percent);

    return (
        <div className="rounded-[var(--tm-radius-card-compact)] bg-white/80 p-3">
            <div className="flex items-center justify-between gap-3">
                <div className="text-[15px] font-medium text-[var(--tm-text-primary)]">{item.name}</div>
                <div className="text-sm font-semibold text-[var(--tm-text-secondary)]">{percent}%</div>
            </div>
            <div className="mt-1.5 flex items-center gap-3">
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[var(--tm-bg-surface-muted)]">
                    <div className={`h-full rounded-full ${tone.bar}`} style={{ width: `${percent}%` }} />
                </div>
                <div className="w-14 text-right text-xs text-[var(--tm-text-secondary)]">{item.covered}/{item.total}</div>
            </div>
        </div>
    );
};

const GradeEvaluationRecordsChart = ({
    grades,
    selectedGradeId,
    onSelect,
    tooltipEnabled = true,
    animationKey,
}: {
    grades: LeaderReportGradeCoverage[];
    selectedGradeId: string | null;
    onSelect: (gradeId: string) => void;
    tooltipEnabled?: boolean;
    animationKey: string;
}) => {
    const chartRef = useRef<HTMLDivElement | null>(null);
    const chartInstanceRef = useRef<EChartsType | null>(null);
    const chartCoreRef = useRef<typeof import('echarts/core') | null>(null);
    const lastAnimationKeyRef = useRef<string | null>(null);
    const [chartReady, setChartReady] = useState(false);

    useEffect(() => {
        if (!chartRef.current) return;

        let disposed = false;
        let stopObservingResize: (() => void) | null = null;

        const loadChart = async () => {
            const echartsCore = await loadReportChartsRuntime();

            if (disposed || !chartRef.current) return;

            const chart = echartsCore.init(chartRef.current, undefined, { renderer: 'canvas' });
            chartCoreRef.current = echartsCore;
            chartInstanceRef.current = chart;
            setChartReady(true);

            stopObservingResize = observeReportChartSize(chart, chartRef.current);

        };

        loadChart();

        return () => {
            disposed = true;
            stopObservingResize?.();
            chartInstanceRef.current?.dispose();
            chartInstanceRef.current = null;
            chartCoreRef.current = null;
        };
    }, []);

    useEffect(() => {
        const chart = chartInstanceRef.current;
        const echartsCore = chartCoreRef.current;
        if (!chart || !echartsCore) return;

        const evaluationAxis = getEvaluationRecordsAxis(grades.map(grade => grade.evaluationRecords));

        const option: EChartsCoreOption = {
            backgroundColor: 'transparent',
            textStyle: { fontFamily: REPORT_CHART_FONT_FAMILY },
            animationDuration: 650,
            animationEasing: 'cubicOut',
            animationDurationUpdate: 650,
            animationEasingUpdate: 'cubicOut',
            grid: { left: 30, right: 4, top: 28, bottom: 28, containLabel: false },
            tooltip: {
                show: tooltipEnabled,
                trigger: 'axis',
                triggerOn: 'click',
                alwaysShowContent: false,
                axisPointer: { type: 'shadow', shadowStyle: { color: leaderReportSunlitChartPalette.hoverShadow } },
                confine: true,
                backgroundColor: leaderReportSunlitChartPalette.tooltipBg,
                borderWidth: 0,
                borderRadius: 12,
                padding: [8, 10],
                textStyle: { color: leaderReportSunlitChartPalette.tooltipText, fontSize: 12 },
                formatter: (params: unknown) => {
                    const first = Array.isArray(params) ? params[0] as { dataIndex?: number } : params as { dataIndex?: number };
                    if (typeof first?.dataIndex !== 'number') return '';
                    const grade = grades[first.dataIndex];
                    if (!grade) return '';
                    return `${grade.name}<br/>评价记录：${grade.evaluationRecords}条`;
                },
            },
            xAxis: {
                type: 'category',
                data: grades.map(grade => grade.name),
                axisLine: { show: false },
                axisTick: { show: false },
                axisLabel: {
                    color: leaderReportSunlitChartPalette.axisText,
                    fontSize: 11,
                    fontWeight: 500,
                    interval: 0,
                    margin: 10,
                },
            },
            yAxis: {
                type: 'value',
                min: 0,
                max: evaluationAxis.max,
                interval: evaluationAxis.interval,
                axisLabel: {
                    color: leaderReportSunlitChartPalette.axisText,
                    fontSize: 10,
                    fontWeight: 500,
                    formatter: '{value}',
                },
                axisLine: { show: false },
                axisTick: { show: false },
                splitLine: { lineStyle: { color: leaderReportSunlitChartPalette.gridLine, type: 'dashed' } },
            },
            series: [
                {
                    type: 'bar',
                    data: grades.map(grade => ({
                        value: grade.evaluationRecords,
                        itemStyle: {
                            color: new echartsCore.graphic.LinearGradient(0, 0, 0, 1, [
                                { offset: 0, color: leaderReportSunlitChartPalette.dataDefaultStart },
                                { offset: 1, color: leaderReportSunlitChartPalette.dataDefaultEnd },
                            ]),
                            borderRadius: [8, 8, 3, 3],
                            opacity: 0.96,
                        },
                        label: {
                            show: true,
                            position: 'top',
                            formatter: '{c}条',
                            color: leaderReportSunlitChartPalette.dataDefaultText,
                            fontSize: 11,
                            fontWeight: 700,
                            valueAnimation: true,
                            precision: 0,
                            distance: 5,
                        },
                    })),
                    barWidth: 16,
                    barGap: '32%',
                    emphasis: { disabled: true },
                },
            ],
        };

        setBarChartOptionWithReplay(chart, option, animationKey, lastAnimationKeyRef, () => {
            if (!tooltipEnabled) {
                chart.dispatchAction({ type: 'hideTip' });
            }
        });

        const handleClick = (params: { dataIndex?: number }) => {
            if (typeof params.dataIndex !== 'number') return;
            const grade = grades[params.dataIndex];
            if (!grade) return;
            onSelect(grade.id);
            if (tooltipEnabled) {
                chart.dispatchAction({ type: 'showTip', seriesIndex: 0, dataIndex: params.dataIndex });
            }
        };

        chart.off('click');
        chart.on('click', handleClick);

        return () => {
            chart.off('click', handleClick);
        };
    }, [animationKey, chartReady, grades, onSelect, selectedGradeId, tooltipEnabled]);

    return (
        <GradeChartViewport
            chartRef={chartRef}
            gradeCount={grades.length}
            chartReady={chartReady}
            label="年级评价数图表"
        />
    );
};

const getClassShortName = (name: string) => {
    const match = name.match(/(\d+班)$/);
    return match ? match[1] : name;
};

const getClassOrder = (name: string) => {
    const match = name.match(/(\d+)班$/);
    return match ? Number(match[1]) : Number.MAX_SAFE_INTEGER;
};

const ClassCoverageChart = ({ classes, animationKey }: { classes: LeaderReportClassCoverage[]; animationKey: string }) => {
    const chartRef = useRef<HTMLDivElement | null>(null);
    const chartInstanceRef = useRef<EChartsType | null>(null);
    const chartCoreRef = useRef<typeof import('echarts/core') | null>(null);
    const lastAnimationKeyRef = useRef<string | null>(null);
    const [chartReady, setChartReady] = useState(false);
    const sortedClasses = useMemo(() => (
        [...classes].sort((a, b) => getClassOrder(a.name) - getClassOrder(b.name) || a.name.localeCompare(b.name, 'zh-Hans-CN'))
    ), [classes]);
    const dataAnimationKey = `${animationKey}-${sortedClasses.map(item => `${item.id}:${item.covered}/${item.total}`).join('|')}`;
    const displayedProgress = useAnimatedProgress(dataAnimationKey);
    const shouldScroll = sortedClasses.length > 6;
    const chartWidth = shouldScroll ? sortedClasses.length * 34 : 320;

    useEffect(() => {
        if (!chartRef.current) return;

        let disposed = false;
        let resizeObserver: ResizeObserver | null = null;

        const loadChart = async () => {
            const echartsCore = await loadReportChartsRuntime();
            if (disposed || !chartRef.current) return;

            const chart = echartsCore.init(chartRef.current, undefined, { renderer: 'canvas' });
            chartCoreRef.current = echartsCore;
            chartInstanceRef.current = chart;
            setChartReady(true);

            const handleResize = () => chart.resize();
            resizeObserver = new ResizeObserver(handleResize);
            resizeObserver.observe(chartRef.current);
            requestAnimationFrame(handleResize);
        };

        loadChart();

        return () => {
            disposed = true;
            resizeObserver?.disconnect();
            chartInstanceRef.current?.dispose();
            chartInstanceRef.current = null;
            chartCoreRef.current = null;
        };
    }, []);

    useEffect(() => {
        const chart = chartInstanceRef.current;
        const echartsCore = chartCoreRef.current;
        if (!chart || !echartsCore) return;

        const option: EChartsCoreOption = {
            backgroundColor: 'transparent',
            textStyle: { fontFamily: REPORT_CHART_FONT_FAMILY },
            animationDuration: 650,
            animationEasing: 'cubicOut',
            animationDurationUpdate: 650,
            animationEasingUpdate: 'cubicOut',
            grid: { left: 34, right: 10, top: 28, bottom: 28, containLabel: false },
            tooltip: {
                trigger: 'axis',
                triggerOn: 'click',
                alwaysShowContent: false,
                axisPointer: { type: 'shadow', shadowStyle: { color: leaderReportSunlitChartPalette.hoverShadow } },
                confine: true,
                backgroundColor: leaderReportSunlitChartPalette.tooltipBg,
                borderWidth: 0,
                borderRadius: 12,
                padding: [8, 10],
                textStyle: { color: leaderReportSunlitChartPalette.tooltipText, fontSize: 12 },
                formatter: (params: unknown) => {
                    const first = Array.isArray(params) ? params[0] as { dataIndex?: number; value?: number } : params as { dataIndex?: number; value?: number };
                    if (typeof first?.dataIndex !== 'number') return '';
                    const item = sortedClasses[first.dataIndex];
                    if (!item) return '';
                    return `${item.name}<br/>覆盖率：${first.value}%<br/>覆盖学生：${item.covered}/${item.total}`;
                },
            },
            xAxis: {
                type: 'category',
                data: sortedClasses.map(item => getClassShortName(item.name)),
                axisLine: { show: false },
                axisTick: { show: false },
                axisLabel: { color: leaderReportSunlitChartPalette.axisText, fontSize: 11, fontWeight: 500, interval: 0, margin: 10 },
            },
            yAxis: {
                type: 'value',
                min: 0,
                max: 100,
                interval: 25,
                axisLabel: { color: leaderReportSunlitChartPalette.axisText, fontSize: 10, fontWeight: 500, formatter: '{value}%' },
                axisLine: { show: false },
                axisTick: { show: false },
                splitLine: { lineStyle: { color: leaderReportSunlitChartPalette.gridLine, type: 'dashed' } },
            },
            series: [
                {
                    type: 'bar',
                    data: sortedClasses.map(item => {
                        const percent = Math.round(rate(item.covered, item.total) * displayedProgress);
                        const baseColor = getCoverageChartColor(rate(item.covered, item.total));
                        const textColor = getCoverageChartTextColor(rate(item.covered, item.total));
                        return {
                            value: percent,
                            itemStyle: {
                                color: new echartsCore.graphic.LinearGradient(0, 0, 0, 1, [
                                    { offset: 0, color: baseColor },
                                    { offset: 1, color: `${baseColor}cc` },
                                ]),
                                borderRadius: [9, 9, 3, 3],
                            },
                            label: {
                                show: true,
                                position: 'top',
                                formatter: '{c}%',
                                color: textColor,
                                fontSize: 11,
                                fontWeight: 700,
                                valueAnimation: true,
                                precision: 0,
                                distance: 5,
                            },
                        };
                    }),
                    barWidth: 18,
                    barCategoryGap: '8%',
                    animation: false,
                    emphasis: { disabled: true },
                },
            ],
        };

        setBarChartOptionWithReplay(chart, option, dataAnimationKey, lastAnimationKeyRef);

        const handleClick = (params: { dataIndex?: number }) => {
            if (typeof params.dataIndex !== 'number') return;
            chart.dispatchAction({ type: 'showTip', seriesIndex: 0, dataIndex: params.dataIndex });
        };

        chart.off('click');
        chart.on('click', handleClick);

        return () => {
            chart.off('click', handleClick);
        };
    }, [dataAnimationKey, displayedProgress, chartReady, sortedClasses]);

    return (
        <div className={`rounded-[var(--tm-radius-card-compact)] px-2 pb-2 pt-3 ${shouldScroll ? 'overflow-x-auto no-scrollbar' : 'overflow-hidden'}`}>
            <div ref={chartRef} className="h-56" style={{ width: shouldScroll ? `${chartWidth}px` : '100%' }} />
            {!chartReady && (
                <div className="flex h-56 items-center justify-center text-[length:var(--tm-font-size-meta)] text-[var(--tm-text-secondary)]">图表加载中...</div>
            )}
        </div>
    );
};

const ClassEvaluationRecordsChart = ({ classes, animationKey }: { classes: LeaderReportClassCoverage[]; animationKey: string }) => {
    const chartRef = useRef<HTMLDivElement | null>(null);
    const chartInstanceRef = useRef<EChartsType | null>(null);
    const chartCoreRef = useRef<typeof import('echarts/core') | null>(null);
    const lastAnimationKeyRef = useRef<string | null>(null);
    const [chartReady, setChartReady] = useState(false);
    const sortedClasses = useMemo(() => (
        [...classes].sort((a, b) => getClassOrder(a.name) - getClassOrder(b.name) || a.name.localeCompare(b.name, 'zh-Hans-CN'))
    ), [classes]);
    const dataAnimationKey = `${animationKey}-${sortedClasses.map(item => `${item.id}:${item.evaluationRecords}`).join('|')}`;
    const displayedProgress = useAnimatedProgress(dataAnimationKey);
    const shouldScroll = sortedClasses.length > 6;
    const chartWidth = shouldScroll ? sortedClasses.length * 34 : 320;

    useEffect(() => {
        if (!chartRef.current) return;

        let disposed = false;
        let resizeObserver: ResizeObserver | null = null;

        const loadChart = async () => {
            const echartsCore = await loadReportChartsRuntime();
            if (disposed || !chartRef.current) return;

            const chart = echartsCore.init(chartRef.current, undefined, { renderer: 'canvas' });
            chartCoreRef.current = echartsCore;
            chartInstanceRef.current = chart;
            setChartReady(true);

            const handleResize = () => chart.resize();
            resizeObserver = new ResizeObserver(handleResize);
            resizeObserver.observe(chartRef.current);
            requestAnimationFrame(handleResize);
        };

        loadChart();

        return () => {
            disposed = true;
            resizeObserver?.disconnect();
            chartInstanceRef.current?.dispose();
            chartInstanceRef.current = null;
            chartCoreRef.current = null;
        };
    }, []);

    useEffect(() => {
        const chart = chartInstanceRef.current;
        const echartsCore = chartCoreRef.current;
        if (!chart || !echartsCore) return;

        const evaluationAxis = getEvaluationRecordsAxis(sortedClasses.map(item => item.evaluationRecords));

        const option: EChartsCoreOption = {
            backgroundColor: 'transparent',
            textStyle: { fontFamily: REPORT_CHART_FONT_FAMILY },
            animationDuration: 650,
            animationEasing: 'cubicOut',
            animationDurationUpdate: 650,
            animationEasingUpdate: 'cubicOut',
            grid: { left: 34, right: 10, top: 28, bottom: 28, containLabel: false },
            tooltip: {
                trigger: 'axis',
                triggerOn: 'click',
                alwaysShowContent: false,
                axisPointer: { type: 'shadow', shadowStyle: { color: leaderReportSunlitChartPalette.hoverShadow } },
                confine: true,
                backgroundColor: leaderReportSunlitChartPalette.tooltipBg,
                borderWidth: 0,
                borderRadius: 12,
                padding: [8, 10],
                textStyle: { color: leaderReportSunlitChartPalette.tooltipText, fontSize: 12 },
                formatter: (params: unknown) => {
                    const first = Array.isArray(params) ? params[0] as { dataIndex?: number } : params as { dataIndex?: number };
                    if (typeof first?.dataIndex !== 'number') return '';
                    const item = sortedClasses[first.dataIndex];
                    if (!item) return '';
                    return `${item.name}<br/>评价记录：${item.evaluationRecords}条`;
                },
            },
            xAxis: {
                type: 'category',
                data: sortedClasses.map(item => getClassShortName(item.name)),
                axisLine: { show: false },
                axisTick: { show: false },
                axisLabel: { color: leaderReportSunlitChartPalette.axisText, fontSize: 11, fontWeight: 500, interval: 0, margin: 10 },
            },
            yAxis: {
                type: 'value',
                min: 0,
                max: evaluationAxis.max,
                interval: evaluationAxis.interval,
                axisLabel: { color: leaderReportSunlitChartPalette.axisText, fontSize: 10, fontWeight: 500, formatter: '{value}' },
                axisLine: { show: false },
                axisTick: { show: false },
                splitLine: { lineStyle: { color: leaderReportSunlitChartPalette.gridLine, type: 'dashed' } },
            },
            series: [
                {
                    type: 'bar',
                    data: sortedClasses.map(item => ({
                        value: item.evaluationRecords * displayedProgress,
                        itemStyle: {
                            color: new echartsCore.graphic.LinearGradient(0, 0, 0, 1, [
                                { offset: 0, color: leaderReportSunlitChartPalette.dataDefaultStart },
                                { offset: 1, color: leaderReportSunlitChartPalette.dataDefaultEnd },
                            ]),
                            borderRadius: [9, 9, 3, 3],
                        },
                        label: {
                            show: true,
                            position: 'top',
                            formatter: (params: { value?: number }) => `${Math.round(Number(params.value ?? 0))}条`,
                            color: leaderReportSunlitChartPalette.dataDefaultText,
                            fontSize: 11,
                            fontWeight: 700,
                            valueAnimation: true,
                            precision: 0,
                            distance: 5,
                        },
                    })),
                    barWidth: 18,
                    barCategoryGap: '8%',
                    animation: false,
                    emphasis: { disabled: true },
                },
            ],
        };

        setBarChartOptionWithReplay(chart, option, dataAnimationKey, lastAnimationKeyRef);

        const handleClick = (params: { dataIndex?: number }) => {
            if (typeof params.dataIndex !== 'number') return;
            chart.dispatchAction({ type: 'showTip', seriesIndex: 0, dataIndex: params.dataIndex });
        };

        chart.off('click');
        chart.on('click', handleClick);

        return () => {
            chart.off('click', handleClick);
        };
    }, [dataAnimationKey, displayedProgress, chartReady, sortedClasses]);

    return (
        <div className={`rounded-[var(--tm-radius-card-compact)] px-2 pb-2 pt-3 ${shouldScroll ? 'overflow-x-auto no-scrollbar' : 'overflow-hidden'}`}>
            <div ref={chartRef} className="h-56" style={{ width: shouldScroll ? `${chartWidth}px` : '100%' }} />
            {!chartReady && (
                <div className="flex h-56 items-center justify-center text-[length:var(--tm-font-size-meta)] text-[var(--tm-text-secondary)]">图表加载中...</div>
            )}
        </div>
    );
};

const LeaderReportView: React.FC<LeaderReportViewProps> = ({ onBack, currentSpace }) => {
    const [activeReportTab, setActiveReportTab] = useState<ReportTab>('teacher');
    const [activePeriod, setActivePeriod] = useState<LeaderReportPeriod>('week');
    const [teacherUsageSort, setTeacherUsageSort] = useState<TeacherUsageSortState>(DEFAULT_TEACHER_USAGE_SORT);
    const [scoreRankingSort, setScoreRankingSort] = useState<ScoreRankingSortState>({ key: 'plus', direction: 'descending' });
    const [fiveEducationScoreMetric, setFiveEducationScoreMetric] = useState<ScoreRankingSort>('net');
    const [eventDistributionMetric, setEventDistributionMetric] = useState<EventDistributionMetric>('total');
    const [showFullUsageRanking, setShowFullUsageRanking] = useState(false);
    const [showFullScoreRanking, setShowFullScoreRanking] = useState(false);
    const [showIndicatorUsageSheet, setShowIndicatorUsageSheet] = useState(false);
    const [indicatorUsageLevel, setIndicatorUsageLevel] = useState<IndicatorUsageLevel>('third');
    const [indicatorGroupFilter, setIndicatorGroupFilter] = useState<IndicatorGroupFilter>('');
    const [selectedGradeId, setSelectedGradeId] = useState<string | null>(null);
    const [showClassCoverageSheet, setShowClassCoverageSheet] = useState(false);
    const [selectedEvaluationGradeId, setSelectedEvaluationGradeId] = useState<string | null>(null);
    const [showClassEvaluationRecordsSheet, setShowClassEvaluationRecordsSheet] = useState(false);
    const [showCustomDateSheet, setShowCustomDateSheet] = useState(false);
    const [draftDateRange, setDraftDateRange] = useState<LeaderReportDateRange>(() => getPresetDateRange('week'));
    const [confirmedDateRange, setConfirmedDateRange] = useState<LeaderReportDateRange | null>(null);
    const [snapshot, setSnapshot] = useState<LeaderReportSnapshot | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isFilterPinned, setIsFilterPinned] = useState(false);
    const [showExportSheet, setShowExportSheet] = useState(false);
    const periodQuery = activePeriod === 'custom' && confirmedDateRange
        ? { period: 'custom' as const, ...confirmedDateRange }
        : { period: activePeriod === 'custom' ? 'week' as const : activePeriod };
    const displayGradeCoverages = useMemo(
        () => getDisplayGradeCoverages(snapshot?.gradeCoverages ?? [], currentSpace),
        [currentSpace, snapshot?.gradeCoverages],
    );
    useEffect(() => {
        let disposed = false;
        setIsLoading(true);

        getLeaderReportSnapshot(periodQuery)
            .then(data => {
                if (disposed) return;
                setSnapshot(data);
                setSelectedGradeId(current => (
                    getDisplayGradeCoverages(data.gradeCoverages, currentSpace).some(grade => grade.id === current)
                        ? current
                        : getDefaultCoverageGradeId(getDisplayGradeCoverages(data.gradeCoverages, currentSpace))
                ));
                setSelectedEvaluationGradeId(current => (
                    getDisplayGradeCoverages(data.gradeCoverages, currentSpace).some(grade => grade.id === current)
                        ? current
                        : getDefaultCoverageGradeId(getDisplayGradeCoverages(data.gradeCoverages, currentSpace))
                ));
                setIndicatorGroupFilter(current => (
                    data.indicatorUsage.some(group => group.id === current)
                        ? current
                        : (data.indicatorUsage[0]?.id ?? '')
                ));
            })
            .finally(() => {
                if (!disposed) setIsLoading(false);
            });

        return () => {
            disposed = true;
        };
    }, [currentSpace, periodQuery.period, 'startDate' in periodQuery ? periodQuery.startDate : '', 'endDate' in periodQuery ? periodQuery.endDate : '']);

    const sortedTeacherUsage = useMemo(
        () => (snapshot ? sortTeacherUsageList(snapshot.teachers, teacherUsageSort) : []),
        [snapshot, teacherUsageSort],
    );
    const showUsageAward = teacherUsageSort.direction === 'descending';
    const fullScoreRanking = useMemo(
        () => (snapshot ? getSortedTeacherScores(snapshot.teacherScoreSummaries, scoreRankingSort) : []),
        [snapshot, scoreRankingSort],
    );
    const showFullScoreAward = shouldShowScoreRankingAward(scoreRankingSort);
    const selectedGrade = displayGradeCoverages.find(grade => grade.id === selectedGradeId)
        ?? displayGradeCoverages.find(grade => grade.id === getDefaultCoverageGradeId(displayGradeCoverages))
        ?? null;
    const selectedEvaluationGrade = displayGradeCoverages.find(grade => grade.id === selectedEvaluationGradeId)
        ?? displayGradeCoverages.find(grade => grade.id === getDefaultCoverageGradeId(displayGradeCoverages))
        ?? null;
    const reportAnimationKey = `${activeReportTab}-${activePeriod}-${isLoading ? 'loading' : 'ready'}`;

    const openClassCoverageSheet = (gradeId?: string) => {
        if (!displayGradeCoverages.length) return;
        const fallbackGradeId = getDefaultCoverageGradeId(displayGradeCoverages);
        const fallbackGrade = displayGradeCoverages.find(grade => grade.id === fallbackGradeId) ?? displayGradeCoverages[0];
        setSelectedGradeId(gradeId ?? selectedGradeId ?? fallbackGrade.id);
        setShowClassCoverageSheet(true);
    };
    const openClassEvaluationRecordsSheet = (gradeId?: string) => {
        if (!displayGradeCoverages.length) return;
        const fallbackGradeId = getDefaultCoverageGradeId(displayGradeCoverages);
        const fallbackGrade = displayGradeCoverages.find(grade => grade.id === fallbackGradeId) ?? displayGradeCoverages[0];
        setSelectedEvaluationGradeId(gradeId ?? selectedEvaluationGradeId ?? fallbackGrade.id);
        setShowClassEvaluationRecordsSheet(true);
    };
    const handlePresetPeriodChange = (period: Exclude<LeaderReportPeriod, 'custom'>) => {
        setActivePeriod(period);
    };
    const openCustomDateSheet = () => {
        setDraftDateRange(confirmedDateRange ?? getPresetDateRange(activePeriod === 'custom' ? 'week' : activePeriod));
        setShowCustomDateSheet(true);
    };
    const handleReportPeriodChange = (period: LeaderReportPeriod) => {
        if (period === 'custom') {
            if (confirmedDateRange) {
                setActivePeriod('custom');
                return;
            }
            openCustomDateSheet();
            return;
        }
        handlePresetPeriodChange(period);
    };
    const applyCustomDateRange = (range: LeaderReportDateRange) => {
        if (getDateRangeError(range)) return;
        setConfirmedDateRange(range);
        setActivePeriod('custom');
        setShowCustomDateSheet(false);
    };
    const handleReportScroll = useCallback((event: React.UIEvent<HTMLDivElement>) => {
        const nextPinned = event.currentTarget.scrollTop > 4;
        setIsFilterPinned(current => (current === nextPinned ? current : nextPinned));
    }, []);
    const activePeriodLabel = getActivePeriodLabel(activePeriod, confirmedDateRange);
    const buildExportPayload = (sections: LeaderReportExportSections): LeaderReportExportPayload => {
        if (!snapshot) {
            throw new Error('报表数据尚未加载完成');
        }
        return {
            schoolName: currentSpace.title,
            period: activePeriod,
            periodLabel: activePeriodLabel,
            exportDate: getTodayValue(),
            snapshot,
            gradeCoverages: displayGradeCoverages,
            sections,
        };
    };

    return (
        <div
            className="leader-report-screen relative flex h-full min-h-0 flex-col overflow-hidden bg-[var(--tm-page-plain-content-bg)] text-[var(--tm-text-primary)]"
            data-color-theme="yellow"
            data-accent-theme="sky"
            style={leaderReportRootStyle}
        >
            <div className="leader-report-header-shell">
                <MobilePageHeader title="学生评价报表" onBack={onBack} tone="transparent" />
                <TextSelectionControl value={activeReportTab} items={reportTypeTabs} onChange={setActiveReportTab} ariaLabel="学生评价报表类型" variant="page" className="leader-report-tabs" />
            </div>

            <div className={`leader-report-date-sticky relative z-30 shrink-0 motion-reduce:duration-0 ${isFilterPinned ? 'is-pinned' : ''}`}>
                <ReportDateRangeTabs
                    value={activePeriod}
                    items={leaderReportDateTabs}
                    onChange={handleReportPeriodChange}
                    ariaLabel="学生评价报表时间范围"
                    className="leader-report-date-tabs"
                />
                {activePeriod === 'custom' && confirmedDateRange && (
                    <div className="leader-report-custom-range-wrap">
                        <div
                            aria-label={`当前自定义日期范围：${confirmedDateRange.startDate}至${confirmedDateRange.endDate}`}
                            className="leader-report-custom-range"
                        >
                            <div className="flex min-w-0 items-center gap-1.5">
                                <CalendarRange aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[var(--tm-brand-primary-strong)]" />
                                <span className="shrink-0 text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)]">
                                    自定义时间：
                                </span>
                                <strong className="truncate text-[length:var(--tm-font-size-meta)] font-semibold tabular-nums text-[var(--tm-text-primary)]">
                                    {confirmedDateRange.startDate} 至 {confirmedDateRange.endDate}
                                </strong>
                            </div>
                            <button
                                type="button"
                                onClick={openCustomDateSheet}
                                aria-label="修改自定义日期范围"
                                className="leader-report-custom-edit-btn"
                            >
                                <PencilLine aria-hidden="true" className="h-3.5 w-3.5" />
                                <span>修改</span>
                            </button>
                        </div>
                    </div>
                )}
            </div>

            <div className="relative z-10 min-h-0 flex-1 overflow-y-auto overscroll-y-contain pb-8 no-scrollbar leader-report-scroll" onScroll={handleReportScroll}>
                <div className="space-y-[var(--tm-space-3)] px-[var(--tm-report-page-inline)] pt-[var(--tm-space-3)]">
                    {isLoading && (
                        <div className="leader-report-card px-4 py-3 text-center text-[length:var(--tm-font-size-meta)] text-[var(--tm-text-secondary)]">数据加载中...</div>
                    )}
                    {activeReportTab === 'teacher' ? (
                    <>
                <OverviewCard snapshot={snapshot} animationKey={`${reportAnimationKey}-overview`} />

                <section className={reportCardClassName}>
                    <div className="mb-1 flex items-center justify-between gap-3">
                        <h2 className="leader-report-section-title">年级覆盖率</h2>
                        <ReportSectionAction label="查看明细" onClick={() => openClassCoverageSheet()} />
                    </div>
                    <GradeCoverageChart
                        grades={displayGradeCoverages}
                        selectedGradeId={selectedGrade?.id ?? selectedGradeId}
                        onSelect={setSelectedGradeId}
                        tooltipEnabled={!showClassCoverageSheet}
                        animationKey={`${reportAnimationKey}-grade-coverage`}
                    />
                </section>

                <section className={reportCardClassName}>
                    <div className="mb-1 flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center">
                            <h2 className="leader-report-section-title">年级评价数</h2>
                            <MobilePressHelp
                                variant="icon"
                                label="年级评价数统计口径"
                                title="年级评价数统计口径"
                                ariaLabel="查看年级评价数统计口径"
                                description="按学生明细记录统计，即如果老师记录“2023级1班全体同学积极参加运动会”，且2023级1班有30名学生。那么评价数是30。"
                                themeVariables={leaderReportSheetStyle}
                            />
                        </div>
                        <ReportSectionAction label="查看明细" onClick={() => openClassEvaluationRecordsSheet()} />
                    </div>
                    <GradeEvaluationRecordsChart
                        grades={displayGradeCoverages}
                        selectedGradeId={selectedEvaluationGrade?.id ?? selectedEvaluationGradeId}
                        onSelect={setSelectedEvaluationGradeId}
                        tooltipEnabled={!showClassEvaluationRecordsSheet}
                        animationKey={`${reportAnimationKey}-grade-evaluation-records`}
                    />
                </section>


                <section className={reportCardClassName}>
                    <div className="mb-1 flex items-center justify-between gap-3">
                        <h2 className="leader-report-section-title">教师使用排行榜</h2>
                        <ReportSectionAction label="查看全部" onClick={() => setShowFullUsageRanking(true)} />
                    </div>
                    <TeacherUsageRankingHeader sort={teacherUsageSort} onSortChange={setTeacherUsageSort} />
                    <div className="leader-report-rank-list">
                        {sortedTeacherUsage.slice(0, 10).map((teacher, index) => (
                            <TeacherRow
                                key={teacher.id}
                                teacher={teacher}
                                rank={showUsageAward ? index + 1 : undefined}
                                showAward={showUsageAward}
                                highlightColumn={teacherUsageSort.key}
                            />
                        ))}
                    </div>
                </section>

                <TeacherScoreRankingCard
                    items={snapshot?.teacherScoreSummaries ?? []}
                    sort={scoreRankingSort}
                    onSortChange={setScoreRankingSort}
                    onViewAll={() => setShowFullScoreRanking(true)}
                />


                    </>
                ) : (
                    <section className="space-y-[var(--tm-space-3)]">
                        <FiveEducationBarChart
                            title="五育得分对比图"
                            valueKey={fiveEducationScoreValueKeyMap[fiveEducationScoreMetric]}
                            data={snapshot?.fiveEducationStats ?? []}
                            animationKey={`${reportAnimationKey}-five-education-${fiveEducationScoreMetric}`}
                            toolbar={
                                <ScoreSortTabs
                                    value={fiveEducationScoreMetric}
                                    onChange={setFiveEducationScoreMetric}
                                    tabs={fiveEducationScoreTabs}
                                    ariaLabel="五育得分对比维度"
                                />
                            }
                        />
                        <FiveEducationDonutChart
                            title="五育事件分布图"
                            metric={eventDistributionMetric}
                            data={snapshot?.fiveEducationStats ?? []}
                            animationKey={`${reportAnimationKey}-event-donut-${eventDistributionMetric}`}
                            toolbar={
                                <EventDistributionTabs
                                    value={eventDistributionMetric}
                                    onChange={setEventDistributionMetric}
                                />
                            }
                        />
                        <IndicatorUsageSummaryCard
                            groups={snapshot?.indicatorUsage ?? []}
                            period={activePeriod}
                            onViewAll={() => setShowIndicatorUsageSheet(true)}
                        />
                    </section>
                )}
                </div>
            </div>

            <MobileDatePickerSheet
                shape="subtle"
                sheetClassName="tm-gold-sheet leader-report-sheet"
                themeVariables={leaderReportSheetStyle}
                open={showCustomDateSheet}
                mode="range"
                value={{ start: draftDateRange.startDate, end: draftDateRange.endDate }}
                currentTerm={currentTermToDateRange(localToday())}
                max={getTodayValue()}
                validate={range => getDateRangeError({ startDate: range.start, endDate: range.end })}
                onConfirm={range => applyCustomDateRange({ startDate: range.start, endDate: range.end })}
                onClose={() => setShowCustomDateSheet(false)}
            />

            <MobileBottomSheet
                open={Boolean(showClassCoverageSheet && selectedGrade && snapshot)}
                title="覆盖率明细"
                onClose={() => setShowClassCoverageSheet(false)}
                showHandle={false}
                contentInset="none"
                flushContentBottom
                sheetClassName="tm-gold-sheet leader-report-sheet"
                themeVariables={leaderReportSheetStyle}
                header={
                    <MobileSunlitSheetHeader
                        title="覆盖率明细"
                        subtitle={`统计时间：${getActivePeriodLabel(activePeriod, confirmedDateRange)}`}
                        onClose={() => setShowClassCoverageSheet(false)}
                    />
                }
            >
                {selectedGrade && snapshot && (
                    <>
                        <div className="leader-report-sheet-filters sticky top-0 z-10 no-scrollbar" role="tablist" aria-label="选择年级">
                            {displayGradeCoverages.map(grade => {
                                const selected = selectedGradeId === grade.id;
                                return (
                                    <button
                                        key={grade.id}
                                        type="button"
                                        role="tab"
                                        aria-selected={selected}
                                        onClick={() => setSelectedGradeId(grade.id)}
                                        className={`leader-report-pill ${selected ? 'is-selected' : ''}`}
                                    >
                                        <span>{grade.name}</span>
                                    </button>
                                );
                            })}
                        </div>
                        <div className="tm-bottom-action-safe-area px-5 pt-3">
                            <div className="mb-1 flex items-center justify-between">
                                <div className="text-[length:var(--tm-font-size-card-title)] font-semibold text-[var(--tm-text-primary)]">{selectedGrade.name}班级覆盖率</div>
                                <div className="text-right">
                                    <span className={`tm-numeral text-xl font-bold leading-none ${getCoveragePercentageTone(rate(selectedGrade.covered, selectedGrade.total)).text}`}>
                                        <AnimatedNumber value={rate(selectedGrade.covered, selectedGrade.total)} replayKey={`${selectedGrade.id}-${selectedGrade.covered}/${selectedGrade.total}-summary`} />%
                                    </span>
                                </div>
                            </div>
                            <ClassCoverageChart classes={selectedGrade.classes} animationKey={`${selectedGrade.id}-${selectedGrade.covered}/${selectedGrade.total}`} />
                        </div>
                    </>
                )}
            </MobileBottomSheet>

            <MobileBottomSheet
                open={Boolean(showClassEvaluationRecordsSheet && selectedEvaluationGrade && snapshot)}
                title="评价数明细"
                onClose={() => setShowClassEvaluationRecordsSheet(false)}
                showHandle={false}
                contentInset="none"
                flushContentBottom
                sheetClassName="tm-gold-sheet leader-report-sheet"
                themeVariables={leaderReportSheetStyle}
                header={
                    <MobileSunlitSheetHeader
                        title="评价数明细"
                        subtitle={`统计时间：${getActivePeriodLabel(activePeriod, confirmedDateRange)}`}
                        onClose={() => setShowClassEvaluationRecordsSheet(false)}
                    />
                }
            >
                {selectedEvaluationGrade && snapshot && (
                    <>
                        <div className="leader-report-sheet-filters sticky top-0 z-10 no-scrollbar" role="tablist" aria-label="选择年级">
                            {displayGradeCoverages.map(grade => {
                                const selected = selectedEvaluationGradeId === grade.id;
                                return (
                                    <button
                                        key={grade.id}
                                        type="button"
                                        role="tab"
                                        aria-selected={selected}
                                        onClick={() => setSelectedEvaluationGradeId(grade.id)}
                                        className={`leader-report-pill ${selected ? 'is-selected' : ''}`}
                                    >
                                        <span>{grade.name}</span>
                                    </button>
                                );
                            })}
                        </div>
                        <div className="tm-bottom-action-safe-area px-5 pt-3">
                            <div className="mb-1 flex items-center justify-between">
                                <div className="text-[length:var(--tm-font-size-card-title)] font-semibold text-[var(--tm-text-primary)]">{selectedEvaluationGrade.name}班级评价数</div>
                                <div className="text-right text-[var(--tm-chart-data-default-text)]">
                                    <span className="tm-numeral text-xl font-bold leading-none">
                                        <AnimatedNumber value={selectedEvaluationGrade.evaluationRecords} replayKey={`${selectedEvaluationGrade.id}-${selectedEvaluationGrade.evaluationRecords}-summary`} />
                                    </span>
                                    <span className="ml-0.5 text-[length:var(--tm-font-size-meta)] font-semibold">条</span>
                                </div>
                            </div>
                            <ClassEvaluationRecordsChart classes={selectedEvaluationGrade.classes} animationKey={`${selectedEvaluationGrade.id}-${selectedEvaluationGrade.evaluationRecords}`} />
                        </div>
                    </>
                )}
            </MobileBottomSheet>

            <MobileBottomSheet
                open={showFullScoreRanking}
                title="教师赋分排行榜"
                onClose={() => setShowFullScoreRanking(false)}
                size="tall"
                showHandle={false}
                contentInset="none"
                contentLayout="fill"
                flushContentBottom
                sheetClassName="tm-gold-sheet leader-report-sheet"
                themeVariables={leaderReportSheetStyle}
                header={
                    <MobileSunlitSheetHeader
                        title="教师赋分排行榜"
                        subtitle={`统计时间：${getActivePeriodLabel(activePeriod, confirmedDateRange)}`}
                        onClose={() => setShowFullScoreRanking(false)}
                    />
                }
            >
                <div className="flex min-h-0 flex-1 flex-col">
                    <div className="shrink-0 bg-[var(--tm-bg-surface)] px-5 pt-1">
                        <TeacherScoreRankingHeader sort={scoreRankingSort} onSortChange={setScoreRankingSort} className="mb-0" />
                    </div>
                    <div className="tm-bottom-action-safe-area no-scrollbar min-h-0 flex-1 overflow-y-auto px-5 pt-2">
                        <div className="leader-report-rank-list">
                            {fullScoreRanking.map((item, index) => <TeacherScoreRow key={item.teacherId} item={item} rank={showFullScoreAward ? index + 1 : undefined} />)}
                        </div>
                    </div>
                </div>
            </MobileBottomSheet>

            {showIndicatorUsageSheet && snapshot && (
                <IndicatorUsageSheet
                    groups={snapshot.indicatorUsage}
                    period={activePeriod}
                    periodLabel={getActivePeriodLabel(activePeriod, confirmedDateRange)}
                    level={indicatorUsageLevel}
                    groupFilter={indicatorGroupFilter}
                    onLevelChange={setIndicatorUsageLevel}
                    onGroupFilterChange={setIndicatorGroupFilter}
                    onClose={() => setShowIndicatorUsageSheet(false)}
                />
            )}

            {showFullUsageRanking && (
                <TeacherUsageRankingSheet
                    sunlit
                    sheetClassName="tm-gold-sheet leader-report-sheet"
                    themeVariables={leaderReportSheetStyle}
                    sort={teacherUsageSort}
                    teachers={sortedTeacherUsage}
                    periodLabel={activePeriodLabel}
                    onSortChange={setTeacherUsageSort}
                    onClose={() => setShowFullUsageRanking(false)}
                />
            )}

            {snapshot && (
                <MobileFloatingExportButton
                    onClick={() => setShowExportSheet(true)}
                    ariaLabel="导出学生评价报表"
                    ariaHasPopup="dialog"
                    className="leader-report-export-fab"
                />
            )}

            {snapshot && (
                <LeaderReportExportSheet
                    open={showExportSheet}
                    activeTab={activeReportTab}
                    periodLabel={activePeriodLabel}
                    buildPayload={buildExportPayload}
                    onClose={() => setShowExportSheet(false)}
                />
            )}
        </div>
    );
};

export default LeaderReportView;
