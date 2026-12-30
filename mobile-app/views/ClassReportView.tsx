import { ReportEvaluationRecordsPage } from '../components/report/ReportEvaluationRecords';
import { buildClassReportEvaluationRecords, getClassReportRecordRange, type ClassReportEvaluationRecord } from '../domain/classReportEvaluationRecords';
import type { SharedEvaluationRecordsFilterState } from '../domain/sharedEvaluationRecordsFilter';
import type { SharedEvaluationRecordsPagePayload } from './SharedEvaluationRecordsPageView';
import MobilePressHelp from '../components/ui/MobilePressHelp';
import { ReportSortableColumnButton } from '../components/report/ReportSortableColumnButton';
import { classReportColorPreviewStyle } from '../styles/teacherMobileTokens';
import ReportSectionLayout from '../components/report/ReportSectionLayout';
import type { ClassReportCoverageTagPreviewMode, ClassReportOutlineItem } from '../../shared/classReportOutline';
import MobileDatePickerSheet, { type MobileDateRange } from '../components/ui/MobileDatePickerSheet';
import { currentTermToDateRange, localToday } from '../components/ui/mobileDatePickerModel';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    CalendarRange,
    CheckCircle2,
    ChevronRight,
    PencilLine,
    Tag,
} from 'lucide-react';
import './ClassReportView.css';
import MobileRankingBadge from '../components/ui/MobileRankingBadge';
import CompactSegmentedControl from '../components/ui/CompactSegmentedControl';
import MobileBottomSheet from '../components/ui/MobileBottomSheet';
import ClassReportIndicatorDrilldown, {
    type ClassReportIndicatorDrilldownMode,
} from '../components/report/ClassReportIndicatorDrilldown';
import {
    ClassReportGradientBarChart,
    ClassReportRoundedDonutChart,
    type ClassReportEducationChartItem,
    type ClassReportScoreMetricKey,
} from '../components/report/ClassReportEducationCharts';
import ReportDateRangeTabs from '../components/report/ReportDateRangeTabs';
import {
    getRecordDistributionOverview,
} from '../domain/classReportChartSummary';
import {
    buildStudentCoverageRows,
    buildTaggedStudentCoverageRows,
    sortStudentCoverageRows,
    type StudentCoverageRow,
    type StudentCoverageSortDirection,
    type StudentCoverageSortKey,
} from '../domain/classStudentCoverage';
import { collectFilterableRecordTags, RECORD_TAGS_FEATURE_ENABLED } from '../../shared/recordTags';
import { useSchoolRecordTagConfig } from '../hooks/useSchoolRecordTagConfig';
import {
    formatReportSourceEvaluationCount,
    formatReportSourceEvaluationCountAria,
    getReportEvaluationCount,
    getPeriodForDays,
    getReportSourceRecordCount,
    getReportSourceOptions,
    getValidDaysInRange,
    resolveReportSourceKey,
    type ReportPeriodKey,
    type ReportSourceKey,
    type ReportTimeRange,
} from '../domain/classReportSource';
import { classReportIndicatorDemoPaths } from '../data/classReportIndicatorDemo';
import { buildClassReportIndicatorTreeFromRecords } from '../domain/classReportIndicatorTree';
import { ClassInfo, Student } from '../types';

interface ClassReportViewProps {
    onDetailPageChange?: (page: { title: string; onBack: () => void } | null) => void;
    onOpenEvaluationRecordsPage?: (payload: SharedEvaluationRecordsPagePayload<ClassReportEvaluationRecord>) => void;
    outline?: ClassReportOutlineItem[];
    coverageTagPreviewMode?: ClassReportCoverageTagPreviewMode;
    classInfo: ClassInfo;
    students: Student[];
    currentTeacherId?: string;
    currentTeacherName: string;
    canEditOtherTeachersEvaluationRecords?: boolean;
    extraStudentRecords?: readonly ClassReportEvaluationRecord[];
    onUpdateEvaluationRecord?: (record: ClassReportEvaluationRecord) => void;
    onDeleteEvaluationRecord?: (recordId: string) => void;
    onSelectStudent: (student: Student) => void;
}

type TimeRange = ReportTimeRange;
type EducationKey = 'all' | string;
type RankingMode = 'net' | 'praise' | 'progress';
type CoverageFilterMode = 'all' | 'missing';

const timeRangeTabs: { key: TimeRange; label: string }[] = [
    { key: 'day', label: '今日' },
    { key: 'week', label: '本周' },
    { key: 'month', label: '本月' },
    { key: 'semester', label: '本学期' },
    { key: 'custom', label: '自定义' },
];

interface ReportSectionProps {
    id: string;
    title: string;
    children: React.ReactNode;
    action?: React.ReactNode;
    titleAccessory?: React.ReactNode;
}

const ReportSection = ({ id, title, children, action, titleAccessory }: ReportSectionProps) => (
    <section aria-labelledby={id} className="class-report-card">
        <div className="mb-[var(--tm-report-card-content-gap)] flex min-h-7 items-center justify-between gap-2">
            <div className="flex min-w-0 items-center">
                <h2 id={id} className="class-report-section-title">
                    {title}
                </h2>
                {titleAccessory}
            </div>
            {action}
        </div>
        {children}
    </section>
);

const formatRankNumber = (rank: number) => (rank < 10 ? `0${rank}` : String(rank));

const formatCustomRangeLabel = (start: string, end: string) => {
    const [startYear, startMonth, startDay] = start.split('-').map(Number);
    const [endYear, endMonth, endDay] = end.split('-').map(Number);
    const endYearLabel = startYear === endYear ? '' : `${endYear}年`;
    return `${startYear}年${startMonth}月${startDay}日 至 ${endYearLabel}${endMonth}月${endDay}日`;
};

const reportOverviewHints = {
    evaluationCount: '发起评价的次数。无论评价对象是1人还是多人，评价1次算1次。示例：全班50人积极参与体育锻炼，只记为1次评价。',
    recordCount: '评价后生成的成长记录数。1名学生算1次。示例：全班50人积极参与体育锻炼，记为50条记录。',
} as const;

const OverviewMetricUnit = ({
    label,
    value,
    unit,
    hint,
}: {
    label: string;
    value: number | string;
    unit: string;
    hint?: string;
}) => (
    <div className="flex min-w-0 items-center justify-between gap-1 px-1">
        <span className="flex min-w-0 items-center">
            <span className="whitespace-nowrap text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)]">
                {label}
            </span>
            {hint && (
                <MobilePressHelp
                    variant="icon"
                    size="compact"
                    label={label}
                    title={`${label}定义`}
                    ariaLabel={`查看${label}定义`}
                    description={hint}
                />
            )}
        </span>
        <span className="inline-flex shrink-0 items-baseline gap-0.5">
            <strong className="tm-numeral text-[20px] font-bold leading-none text-[var(--tm-text-primary)]">
                {value}
            </strong>
            <span className="text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-tertiary)]">
                {unit}
            </span>
        </span>
    </div>
);

interface StudentCoverageListProps {
    rows: StudentCoverageRow[];
    sortKey: StudentCoverageSortKey;
    direction: StudentCoverageSortDirection;
    onSort: (sortKey: StudentCoverageSortKey) => void;
    onSelectRow: (row: StudentCoverageRow) => void;
}

interface AttentionStudentRow {
    student: Student;
    deductCount: number;
    deductScore: number;
}

const DimensionLightChipRow = ({
    value,
    items,
    onChange,
    ariaLabel,
}: {
    value: EducationKey;
    items: readonly { id: EducationKey; label: string }[];
    onChange: (next: EducationKey) => void;
    ariaLabel: string;
}) => (
    <div
        role="tablist"
        aria-label={ariaLabel}
        className="class-report-tag-filter-row no-scrollbar"
    >
        {items.map(item => {
            const selected = value === item.id;
            return (
                <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => onChange(item.id)}
                    className="class-report-tag-filter-btn"
                >
                    <span className="class-report-tag-chip">
                        <span>{item.label}</span>
                    </span>
                </button>
            );
        })}
    </div>
);

const AttentionStudentList = ({
    rows,
    onSelectStudent,
}: {
    rows: AttentionStudentRow[];
    onSelectStudent: (student: Student) => void;
}) => (
    <div>
        <div
            className="class-report-coverage-head grid-cols-[32px_minmax(0,1fr)_68px_64px]"
            aria-label="需要关注学生列表表头"
        >
            <span role="columnheader" className="text-center">排名</span>
            <span role="columnheader" className="pl-1.5 text-left">学生姓名</span>
            <span role="columnheader" className="pr-1.5 text-right">待改进</span>
            <span role="columnheader" className="pr-1.5 text-right">扣分</span>
        </div>
        <ol className="class-report-attention-list">
            {rows.map(row => {
                const rank = rows.findIndex(other => other.deductScore === row.deductScore) + 1;
                const isTopThree = rank <= 3;
                return (
                    <li
                        key={row.student.id}
                        className={isTopThree ? 'class-report-attention-row--top' : 'class-report-attention-row--rest'}
                    >
                        <button
                            type="button"
                            onClick={() => onSelectStudent(row.student)}
                            aria-label={`第${rank}名，${row.student.name}，待改进${row.deductCount}条，扣${row.deductScore}分，查看待改进记录明细`}
                            className="class-report-attention-row"
                        >
                            <span
                                aria-hidden="true"
                                className={`tm-numeral text-center text-[length:var(--tm-font-size-compact)] font-bold tabular-nums ${
                                    isTopThree
                                        ? 'text-[var(--tm-chart-negative-text)]'
                                        : 'text-[var(--tm-text-tertiary)]'
                                }`}
                            >
                                {formatRankNumber(rank)}
                            </span>
                            <span
                                className={`truncate pl-1.5 text-[length:var(--tm-font-size-body)] text-[var(--tm-text-primary)] ${
                                    isTopThree ? 'font-semibold' : 'font-medium'
                                }`}
                            >
                                {row.student.name}
                            </span>
                            <span className="pr-1.5 text-right">
                                <span className="tm-numeral text-[14px] font-semibold tabular-nums text-[var(--tm-text-secondary)]">
                                    {row.deductCount}
                                </span>
                                <span className="ml-0.5 text-[length:var(--tm-font-size-badge)] font-medium text-[var(--tm-text-tertiary)]">
                                    条
                                </span>
                            </span>
                            <span className="tm-numeral pr-1.5 text-right text-[15px] font-bold tabular-nums text-[var(--tm-chart-negative-text)]">
                                -{row.deductScore}
                            </span>
                        </button>
                    </li>
                );
            })}
        </ol>
    </div>
);

interface ScoreRankingRow {
    student: Student;
    plus: number;
    net: number;
    progress: number;
    recordCount: number;
}

const ScoreRankingList = ({ rows, rankingMode, onSelectRow }: {
    rows: ScoreRankingRow[];
    rankingMode: RankingMode;
    onSelectRow: (row: ScoreRankingRow) => void;
}) => {
    const getScore = (row: ScoreRankingRow) => (
        rankingMode === 'net'
            ? row.net
            : rankingMode === 'praise'
                ? row.plus
                : row.progress
    );
    return (
        <ol className="class-report-rank-list">
            {rows.map(row => {
                const score = getScore(row);
                const rank = rows.findIndex(other => getScore(other) === score) + 1;
                const isTopThree = rank <= 3;
                const tierClass = rank === 1
                    ? 'class-report-rank-row--gold'
                    : isTopThree
                        ? 'class-report-rank-row--podium'
                        : 'class-report-rank-row--regular';
                const scoreColorClass = score < 0
                    ? 'text-[var(--tm-chart-negative-text)]'
                    : rankingMode === 'praise' && score > 0
                        ? 'text-[var(--tm-chart-positive-text)]'
                        : 'text-[var(--tm-text-primary)]';
                return (
                    <li key={row.student.id}>
                        <button
                            type="button"
                            onClick={() => onSelectRow(row)}
                            className={`class-report-rank-row ${tierClass}`}
                        >
                            <span className="inline-flex h-full w-7 items-center justify-center">
                                {isTopThree ? (
                                    <MobileRankingBadge rank={rank} size="standard" />
                                ) : (
                                    <span
                                        aria-label={`第${rank}名`}
                                        className="tm-numeral text-[length:var(--tm-font-size-compact)] font-bold tabular-nums text-[var(--tm-text-tertiary)]"
                                    >
                                        {formatRankNumber(rank)}
                                    </span>
                                )}
                            </span>
                            <span className={`truncate text-[length:var(--tm-font-size-body)] text-[var(--tm-text-primary)] ${
                                isTopThree ? 'font-semibold' : 'font-medium'
                            }`}>
                                {row.student.name}
                            </span>
                            <span className={`tm-numeral shrink-0 text-[15px] font-bold tabular-nums ${scoreColorClass}`}>
                                {score > 0 ? `+${score}` : score}
                            </span>
                        </button>
                    </li>
                );
            })}
        </ol>
    );
};

const coverageSortColumns: { key: StudentCoverageSortKey; label: string }[] = [
    { key: 'evaluationCount', label: '记录条数' },
    { key: 'teacherCount', label: '评价老师数' },
];

const CoverageFilterSegment = ({
    mode,
    onChange,
    coveredCount,
    totalCount,
    ariaLabel = '学生覆盖筛选范围',
    className = '',
}: {
    mode: CoverageFilterMode;
    onChange: (next: CoverageFilterMode) => void;
    coveredCount: number;
    totalCount: number;
    ariaLabel?: string;
    className?: string;
}) => {
    const safeTotal = Math.max(0, totalCount);
    const uncoveredCount = Math.max(0, safeTotal - coveredCount);
    const isFull = safeTotal > 0 && uncoveredCount === 0;
    const level: 'positive' | 'negative' = isFull ? 'positive' : 'negative';

    return (
        <CompactSegmentedControl<CoverageFilterMode>
            shape="pill"
            density="small"
            sizing="content"
            motion="sliding"
            value={mode}
            onChange={onChange}
            ariaLabel={ariaLabel}
            className={className}
            items={[
                {
                    value: 'all',
                    label: '全部',
                },
                {
                    value: 'missing',
                    label: (
                        <span className="class-report-coverage-tab-label">
                            <span>{isFull ? '已全覆盖' : '未覆盖'}</span>
                            <span
                                aria-label={`未覆盖${uncoveredCount}人，共${safeTotal}人`}
                                className={`class-report-coverage-tab-count class-report-coverage-tab-count--${level} tm-numeral tabular-nums`}
                            >
                                {uncoveredCount}
                            </span>
                        </span>
                    ),
                },
            ]}
        />
    );
};

const StudentCoverageList = ({
    rows,
    sortKey,
    direction,
    onSort,
    onSelectRow,
}: StudentCoverageListProps) => {
    const missingTextClass = 'text-[var(--tm-chart-negative-text)]';

    return (
        <div>
            <div
                className="class-report-coverage-head grid-cols-[minmax(0,1fr)_var(--tm-report-coverage-evaluation-column)_var(--tm-report-coverage-teacher-column)]"
                aria-label="学生覆盖排序"
            >
                <span role="columnheader" className="pl-2 text-left">学生姓名</span>
                {coverageSortColumns.map(column => {
                    const selected = sortKey === column.key;
                    const ariaSort = selected ? (direction === 'asc' ? 'ascending' : 'descending') : 'none';
                    const nextDirection = selected && direction === 'asc' ? '从多到少' : '从少到多';
                    return (
                        <span
                            key={column.key}
                            role="columnheader"
                            aria-sort={ariaSort}
                            className="flex items-center justify-end pr-1"
                        >
                            <ReportSortableColumnButton
                                label={column.label}
                                direction={selected ? (direction === 'asc' ? 'ascending' : 'descending') : undefined}
                                align="right"
                                onClick={() => onSort(column.key)}
                                ariaLabel={selected
                                    ? `${column.label}，当前${direction === 'asc' ? '从少到多' : '从多到少'}，点击切换为${nextDirection}`
                                    : `按${column.label}从少到多排序`}
                            />
                        </span>
                    );
                })}
            </div>
            <ul className="class-report-coverage-list">
                {rows.map(row => {
                    const evaluationMissing = row.evaluationCount === 0;
                    const teacherMissing = row.teacherCount === 0;
                    return (
                        <li
                            key={row.student.id}
                            className={evaluationMissing
                                ? 'class-report-coverage-item--missing'
                                : 'class-report-coverage-item--covered'}
                        >
                            <div className="grid min-h-[45px] grid-cols-[minmax(0,1fr)_var(--tm-report-coverage-evaluation-column)_var(--tm-report-coverage-teacher-column)] items-center px-1.5">
                                <button
                                    type="button"
                                    onClick={() => onSelectRow(row)}
                                    aria-label={evaluationMissing
                                        ? `${row.student.name}，当前0条记录，查看学生详情`
                                        : `查看${row.student.name}的${row.evaluationCount}条评价明细`}
                                    className="flex min-h-[45px] min-w-0 items-center gap-1.5 rounded-[var(--tm-radius-control-compact)] pl-1 text-left text-[length:var(--tm-font-size-body)] text-[var(--tm-text-primary)] transition-opacity active:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)]"
                                >
                                    {evaluationMissing && (
                                        <span
                                            aria-hidden="true"
                                            className="class-report-coverage-edge-bar"
                                        />
                                    )}
                                    <span className={`truncate ${evaluationMissing ? 'font-semibold' : 'font-medium'}`}>
                                        {row.student.name}
                                    </span>
                                </button>
                                <span
                                    aria-label={`${row.evaluationCount}条记录`}
                                    className={`tm-numeral flex h-[var(--tm-report-coverage-value-height)] items-center justify-end pr-2.5 text-[15px] font-bold tabular-nums ${
                                        evaluationMissing ? missingTextClass : 'text-[var(--tm-text-primary)]'
                                    }`}
                                >
                                    {row.evaluationCount}
                                </span>
                                <span
                                    aria-label={`${row.teacherCount}位老师评价`}
                                    className={`tm-numeral flex h-[var(--tm-report-coverage-value-height)] items-center justify-end pr-2.5 text-[15px] font-bold tabular-nums ${
                                        teacherMissing ? missingTextClass : 'text-[var(--tm-text-primary)]'
                                    }`}
                                >
                                    {row.teacherCount}
                                </span>
                            </div>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
};

const ClassReportView: React.FC<ClassReportViewProps> = ({
    outline,
    coverageTagPreviewMode = 'without-tags',
    onDetailPageChange,
    onOpenEvaluationRecordsPage,
    classInfo,
    students,
    currentTeacherId = 'mine',
    currentTeacherName,
    canEditOtherTeachersEvaluationRecords = false,
    extraStudentRecords = [],
    onUpdateEvaluationRecord,
    onDeleteEvaluationRecord,
    onSelectStudent,
}) => {
    const { tags: schoolRecordTags } = useSchoolRecordTagConfig();
    const [reportSourceKey, setReportSourceKey] = useState<ReportSourceKey>('all');
    const [timeRange, setTimeRange] = useState<TimeRange>('week');
    const [customRange, setCustomRange] = useState({ start: '', end: '' });
    const [appliedCustomRange, setAppliedCustomRange] = useState<{ start: string; end: string; days: number } | null>(null);
    const [showCustomDatePicker, setShowCustomDatePicker] = useState(false);
    const [educationChartMode, setEducationChartMode] = useState<ClassReportIndicatorDrilldownMode>('score');
    const [educationScoreMetric, setEducationScoreMetric] = useState<ClassReportScoreMetricKey>('netScore');
    const [rankingMode, setRankingMode] = useState<RankingMode>('net');
    const [rankingEducation, setRankingEducation] = useState<EducationKey>('all');
    const [activeEducation, setActiveEducation] = useState<EducationKey>('all');
    const [showAllRanking, setShowAllRanking] = useState(false);
    const [showAllAttention, setShowAllAttention] = useState(false);
    const [showAllEvaluationRecords, setShowAllEvaluationRecords] = useState(false);
    const [inlineRecordsExtraFilter, setInlineRecordsExtraFilter] = useState<Partial<SharedEvaluationRecordsFilterState>>({});
    const [inlineRecordsNonce, setInlineRecordsNonce] = useState(0);
    const [localRecordOverrides, setLocalRecordOverrides] = useState<Record<string, ClassReportEvaluationRecord>>({});
    const [localDeletedRecordIds, setLocalDeletedRecordIds] = useState<ReadonlySet<string>>(() => new Set());
    const [coverageSortKey, setCoverageSortKey] = useState<StudentCoverageSortKey>('evaluationCount');
    const [coverageSortDirection, setCoverageSortDirection] = useState<StudentCoverageSortDirection>('asc');
    const [coverageTagFilter, setCoverageTagFilter] = useState<string>('all');
    const [coverageFilterMode, setCoverageFilterMode] = useState<CoverageFilterMode>('all');
    const [showAllCoverage, setShowAllCoverage] = useState(false);
    const [indicatorDrilldown, setIndicatorDrilldown] = useState<{
        mode: ClassReportIndicatorDrilldownMode;
        initialPath: string[];
    } | null>(null);
    const [lastIndicatorRootByMode, setLastIndicatorRootByMode] = useState<Record<ClassReportIndicatorDrilldownMode, string | null>>({
        score: null,
        event: null,
    });
    const [resolvedReportPeriod, setResolvedReportPeriod] = useState<ReportPeriodKey>('week');
    const [isReportScrolled, setIsReportScrolled] = useState(false);
    const sourceScrollerRef = useRef<HTMLDivElement>(null);
    const drillNonceRef = useRef(0);

    const totalStudents = students.length || classInfo.studentCount;
    const periodMultiplier: Record<Exclude<TimeRange, 'custom'>, number> = {
        day: 0.2,
        week: 1,
        month: 4,
        semester: 18,
    };
    const selectedPeriodMultiplier = timeRange === 'custom'
        ? appliedCustomRange == null
            ? periodMultiplier[resolvedReportPeriod]
            : Math.max(0.2, appliedCustomRange.days / 7)
        : periodMultiplier[timeRange];
    const currentPeriodRecordCount = Math.max(0, Math.round(447 * selectedPeriodMultiplier));
    const reportSourceOptions = useMemo(
        () => getReportSourceOptions(resolvedReportPeriod).map(source => ({
            ...source,
            recordCount: getReportSourceRecordCount(source, currentPeriodRecordCount),
        })),
        [currentPeriodRecordCount, resolvedReportPeriod],
    );
    const activeReportSource = reportSourceOptions.find(source => source.key === reportSourceKey) ?? reportSourceOptions[0];

    const reportBudget = useMemo(() => {
        const dataMultiplier = selectedPeriodMultiplier * activeReportSource.recordShare;
        const targetTotalRecords = activeReportSource.key === 'all'
            ? currentPeriodRecordCount
            : activeReportSource.recordCount;
        const targetPositiveRecords = Math.round(targetTotalRecords * 0.84);
        const coverageBase = activeReportSource.key === 'all'
            ? Math.min(1, 0.5 + selectedPeriodMultiplier * 0.14 + 0.32)
            : targetTotalRecords === 0
                ? 0
                : Math.min(0.82, 0.38 + selectedPeriodMultiplier * 0.12 + activeReportSource.recordShare * 0.5);
        const coveredStudents = Math.min(totalStudents, Math.round(totalStudents * coverageBase));
        const previousRecords = Math.max(0, Math.round(targetTotalRecords * 0.78));

        return {
            targetTotalRecords,
            targetPositiveRecords,
            coveredStudents,
            previousRecords,
            dataMultiplier,
        };
    }, [activeReportSource, currentPeriodRecordCount, selectedPeriodMultiplier, totalStudents]);

    const baseStudentCoverageRows = useMemo(() => buildStudentCoverageRows({
        students,
        coveredStudentCount: reportBudget.coveredStudents,
        totalEvaluationCount: reportBudget.targetTotalRecords,
        maxTeacherCount: reportSourceKey === 'all'
            ? Math.min(8, Math.max(1, Math.round(3 + Math.log2(Math.max(1, reportBudget.dataMultiplier)))))
            : 1,
    }), [reportBudget.coveredStudents, reportBudget.dataMultiplier, reportBudget.targetTotalRecords, reportSourceKey, students]);

    const evaluationRecords = useMemo(() => {
        const today = localToday();
        const range = timeRange === 'custom' && appliedCustomRange
            ? appliedCustomRange
            : getClassReportRecordRange(resolvedReportPeriod, today);
        const sources = reportSourceKey === 'all' ? reportSourceOptions.filter(source => source.key !== 'all' && source.recordCount > 0) : [activeReportSource];
        const generated = buildClassReportEvaluationRecords({
            classId: classInfo.id,
            className: classInfo.gradeLevel ? classInfo.name : undefined,
            studentCounts: baseStudentCoverageRows,
            count: reportBudget.targetTotalRecords,
            positiveCount: reportBudget.targetPositiveRecords,
            paths: classReportIndicatorDemoPaths,
            teachers: sources.map(source => ({ id: source.key, name: source.key === 'mine' ? currentTeacherName : source.label })),
            start: range.start,
            end: range.end,
        });
        const studentById = new Map(students.map(student => [student.id, student]));
        const liveRecords = extraStudentRecords
            .filter(record => {
                if (!studentById.has(record.studentId)) return false;
                const date = record.evaluation_date.slice(0, 10);
                if (date && (date < range.start || date > range.end)) return false;
                if (reportSourceKey === 'mine' && record.teacherName !== currentTeacherName) return false;
                if (reportSourceKey !== 'all' && reportSourceKey !== 'mine' && record.teacherName !== activeReportSource.label) return false;
                return true;
            })
            .map(record => {
                const stu = studentById.get(record.studentId);
                return {
                    ...record,
                    studentNo: record.studentNo || stu?.studentNo,
                    studentAvatar: record.studentAvatar || stu?.avatar,
                    studentGender: record.studentGender || stu?.gender,
                    className: record.className || (classInfo.gradeLevel ? classInfo.name : stu?.class),
                };
            });
        const combined = liveRecords.length > 0 ? [...liveRecords, ...generated] : generated;
        return combined
            .filter(record => !localDeletedRecordIds.has(record.id))
            .map(record => localRecordOverrides[record.id] ?? record);
    }, [timeRange, appliedCustomRange, resolvedReportPeriod, reportSourceKey, reportSourceOptions, activeReportSource, classInfo.id, classInfo.gradeLevel, classInfo.name, baseStudentCoverageRows, reportBudget.targetTotalRecords, reportBudget.targetPositiveRecords, currentTeacherName, extraStudentRecords, students, localDeletedRecordIds, localRecordOverrides]);

    // 全页所有统计指标（正负构成、三级指标树、得分排行、需要关注）统一基于 evaluationRecords 单源聚合，确保点击穿透评价明细时条数分值 100% 一致
    const reportData = useMemo(() => {
        const totalRecords = evaluationRecords.length;
        let negativeRecords = 0;
        evaluationRecords.forEach(record => {
            const rawScore = Number.isFinite(record.scoreChange) ? record.scoreChange : 0;
            if (record.isBad || rawScore < 0) negativeRecords += 1;
        });
        const positiveRecords = Math.max(0, totalRecords - negativeRecords);
        const evaluationCount = getReportEvaluationCount(totalRecords);
        const indicatorTree = buildClassReportIndicatorTreeFromRecords(
            classReportIndicatorDemoPaths,
            evaluationRecords,
        );
        const chartItems: ClassReportEducationChartItem[] = indicatorTree.map(node => ({
            id: node.id,
            label: node.label,
            eventCount: node.metrics.eventCount,
            addScore: node.metrics.addScore,
            deductScore: node.metrics.deductScore,
            netScore: node.metrics.netScore,
            hasChildren: node.children.length > 0,
        }));

        return {
            totalRecords,
            evaluationCount,
            positiveRecords,
            negativeRecords,
            indicatorTree,
            chartItems,
        };
    }, [evaluationRecords]);

    const recordDistributionOverview = useMemo(() => getRecordDistributionOverview({
        positive: reportData.positiveRecords,
        negative: reportData.negativeRecords,
    }), [reportData.negativeRecords, reportData.positiveRecords]);

    const educationDimensionOptions = useMemo(
        () => [
            { id: 'all' as EducationKey, label: '全部' },
            ...reportData.indicatorTree.map(item => ({ id: item.id as EducationKey, label: item.label })),
        ],
        [reportData.indicatorTree],
    );
    const effectiveRankingEducation: EducationKey = rankingEducation !== 'all'
        && reportData.indicatorTree.some(item => item.id === rankingEducation)
        ? rankingEducation
        : 'all';
    const effectiveAttentionEducation: EducationKey = activeEducation !== 'all'
        && reportData.indicatorTree.some(item => item.id === activeEducation)
        ? activeEducation
        : 'all';
    const activeRankingEducationName = effectiveRankingEducation === 'all'
        ? null
        : reportData.indicatorTree.find(item => item.id === effectiveRankingEducation)?.label ?? null;
    const activeAttentionEducationName = effectiveAttentionEducation === 'all'
        ? null
        : reportData.indicatorTree.find(item => item.id === effectiveAttentionEducation)?.label ?? null;

    const rankingRows = useMemo<ScoreRankingRow[]>(() => {
        if (!students.length) return [];
        const previousPeriodRatio = reportData.totalRecords > 0
            ? Math.min(1.15, reportBudget.previousRecords / reportData.totalRecords)
            : 0;
        const dimIndex = effectiveRankingEducation === 'all'
            ? -1
            : reportData.indicatorTree.findIndex(item => item.id === effectiveRankingEducation);

        const bucketByStudent = new Map<string, { plus: number; minus: number; recordCount: number }>();
        evaluationRecords.forEach(record => {
            const matchesRoot = !activeRankingEducationName || record.indicatorPath?.[0] === activeRankingEducationName;
            let recordMatched = false;
            let addDelta = 0;
            let deductDelta = 0;

            if (matchesRoot) {
                recordMatched = true;
                const rawScore = Number.isFinite(record.scoreChange) ? record.scoreChange : 0;
                if (record.isBad || rawScore < 0) {
                    deductDelta += Math.abs(rawScore);
                } else if (rawScore > 0) {
                    addDelta += rawScore;
                }
            }

            record.additionalIndicatorScores?.forEach(extra => {
                if (activeRankingEducationName && extra.indicatorPath?.[0] !== activeRankingEducationName) return;
                recordMatched = true;
                const extraScore = Number.isFinite(extra.scoreChange) ? extra.scoreChange : 0;
                if (extraScore < 0) {
                    deductDelta += Math.abs(extraScore);
                } else if (extraScore > 0) {
                    addDelta += extraScore;
                }
            });

            if (!recordMatched) return;
            const prev = bucketByStudent.get(record.studentId) ?? { plus: 0, minus: 0, recordCount: 0 };
            bucketByStudent.set(record.studentId, {
                plus: prev.plus + addDelta,
                minus: prev.minus + deductDelta,
                recordCount: prev.recordCount + 1,
            });
        });

        const rows = students.map((student, index) => {
            const bucket = bucketByStudent.get(student.id) ?? { plus: 0, minus: 0, recordCount: 0 };
            const net = bucket.plus - bucket.minus;
            const progressJitter = reportData.totalRecords > 0
                ? (((index * 3 + Math.max(0, dimIndex + 1) * 5) % 7) - 3)
                : 0;
            const previousNet = reportData.totalRecords > 0
                ? Math.round(net * previousPeriodRatio) - progressJitter
                : 0;
            return {
                student,
                plus: bucket.plus,
                net,
                progress: net - previousNet,
                recordCount: bucket.recordCount,
            };
        });

        return rows.sort((a, b) => {
            if (rankingMode === 'praise') return b.plus - a.plus || b.net - a.net;
            if (rankingMode === 'progress') return b.progress - a.progress || b.net - a.net;
            return b.net - a.net || b.plus - a.plus;
        });
    }, [activeRankingEducationName, effectiveRankingEducation, evaluationRecords, rankingMode, reportBudget.previousRecords, reportData.indicatorTree, reportData.totalRecords, students]);
    const visibleRankingRows = rankingRows.slice(0, 10);

    const attentionRows = useMemo<AttentionStudentRow[]>(() => {
        if (!students.length) return [];
        const studentById = new Map(students.map(stu => [stu.id, stu]));
        const deductByStudent = new Map<string, { count: number; score: number }>();

        evaluationRecords.forEach(record => {
            if (!studentById.has(record.studentId)) return;
            if (activeAttentionEducationName && record.indicatorPath?.[0] !== activeAttentionEducationName) return;
            const rawScore = Number.isFinite(record.scoreChange) ? record.scoreChange : 0;
            if (!record.isBad && rawScore >= 0) return;
            const prev = deductByStudent.get(record.studentId) ?? { count: 0, score: 0 };
            deductByStudent.set(record.studentId, {
                count: prev.count + 1,
                score: prev.score + Math.max(1, Math.abs(rawScore)),
            });
        });

        return Array.from(deductByStudent.entries())
            .map(([studentId, stats]) => ({
                student: studentById.get(studentId)!,
                deductCount: stats.count,
                deductScore: stats.score,
            }))
            .filter(row => row.deductCount > 0 && row.deductScore > 0)
            .sort((a, b) => b.deductScore - a.deductScore || b.deductCount - a.deductCount);
    }, [activeAttentionEducationName, evaluationRecords, students]);
    const visibleAttentionRows = attentionRows.slice(0, 10);

    const openIndicatorDrilldown = useCallback((
        mode: ClassReportIndicatorDrilldownMode,
        selectedLabel?: string,
    ) => {
        const selectedNode = selectedLabel
            ? reportData.indicatorTree.find(node => node.label === selectedLabel)
            : reportData.indicatorTree.find(node => node.id === lastIndicatorRootByMode[mode])
                ?? reportData.indicatorTree[0];
        if (!selectedNode) return;

        setLastIndicatorRootByMode(current => ({ ...current, [mode]: selectedNode.id }));
        setIndicatorDrilldown({ mode, initialPath: [selectedNode.id] });
    }, [lastIndicatorRootByMode, reportData.indicatorTree]);

    // 供独立公共评价明细页自由切换全学期 / 全老师筛选的数据集（保留当前周期记录同源一致，并补齐学期内其余周期与全部老师数据）
    const fullTermSharedRecords = useMemo(() => {
        const today = localToday();
        const semesterRange = getClassReportRecordRange('semester', today);
        const currentRange = timeRange === 'custom' && appliedCustomRange
            ? appliedCustomRange
            : getClassReportRecordRange(resolvedReportPeriod, today);
        const semesterMultiplier = periodMultiplier.semester;
        const semesterTotalCount = Math.max(reportData.totalRecords, Math.round(447 * semesterMultiplier));
        const semesterSources = getReportSourceOptions('semester').filter(source => source.key !== 'all');
        const semesterCoverageRows = buildStudentCoverageRows({
            students,
            coveredStudentCount: Math.min(totalStudents, Math.max(reportBudget.coveredStudents, Math.round(totalStudents * 0.96))),
            totalEvaluationCount: semesterTotalCount,
            maxTeacherCount: Math.min(8, Math.max(3, semesterSources.length)),
        });
        const semesterGenerated = buildClassReportEvaluationRecords({
            classId: classInfo.id,
            className: classInfo.gradeLevel ? classInfo.name : undefined,
            studentCounts: semesterCoverageRows,
            count: semesterTotalCount,
            positiveCount: Math.round(semesterTotalCount * 0.84),
            paths: classReportIndicatorDemoPaths,
            teachers: semesterSources.map(source => ({ id: source.key, name: source.key === 'mine' ? currentTeacherName : source.label })),
            start: semesterRange.start,
            end: semesterRange.end,
        });
        const studentById = new Map(students.map(student => [student.id, student]));
        const allLiveForStudents = extraStudentRecords
            .filter(record => studentById.has(record.studentId))
            .map(record => {
                const stu = studentById.get(record.studentId);
                return {
                    ...record,
                    studentNo: record.studentNo || stu?.studentNo,
                    studentAvatar: record.studentAvatar || stu?.avatar,
                    studentGender: record.studentGender || stu?.gender,
                    className: record.className || (classInfo.gradeLevel ? classInfo.name : stu?.class),
                };
            });
        const currentIds = new Set(evaluationRecords.map(item => item.id));
        const outsideGenerated = semesterGenerated.filter(record => {
            if (currentIds.has(record.id)) return false;
            const date = record.evaluation_date.slice(0, 10);
            const inCurrentDateRange = date >= currentRange.start && date <= currentRange.end;
            if (!inCurrentDateRange) return true;
            if (reportSourceKey === 'all') return false;
            const matchesActiveSource = reportSourceKey === 'mine'
                ? record.teacherId === 'mine' || record.teacherName === currentTeacherName
                : record.teacherId === reportSourceKey || record.teacherName === activeReportSource.label;
            return !matchesActiveSource;
        });
        const extraLiveOutside = allLiveForStudents.filter(record => !currentIds.has(record.id));
        return [...evaluationRecords, ...extraLiveOutside, ...outsideGenerated]
            .filter(record => !localDeletedRecordIds.has(record.id))
            .map(record => localRecordOverrides[record.id] ?? record);
    }, [activeReportSource.label, appliedCustomRange, classInfo.gradeLevel, classInfo.id, classInfo.name, currentTeacherName, evaluationRecords, extraStudentRecords, localDeletedRecordIds, localRecordOverrides, reportBudget.coveredStudents, reportData.totalRecords, reportSourceKey, resolvedReportPeriod, students, timeRange, totalStudents]);

    const filterableRecordTags = useMemo(() => {
        const usedIds = new Set<string>();
        evaluationRecords.forEach(record => {
            (record.tagIds ?? []).forEach(id => usedIds.add(id));
        });
        return collectFilterableRecordTags(schoolRecordTags, usedIds);
    }, [evaluationRecords, schoolRecordTags]);
    const visibleFilterableRecordTags = useMemo(
        () => (!RECORD_TAGS_FEATURE_ENABLED || coverageTagPreviewMode === 'without-tags' ? [] : filterableRecordTags),
        [coverageTagPreviewMode, filterableRecordTags],
    );
    const effectiveCoverageTag = coverageTagFilter !== 'all' && visibleFilterableRecordTags.some(tag => tag.id === coverageTagFilter)
        ? coverageTagFilter
        : 'all';
    const actualAllCoverageRows = useMemo(() => {
        const countsByStudent = new Map<string, { count: number; teachers: Set<string> }>();
        evaluationRecords.forEach(record => {
            let bucket = countsByStudent.get(record.studentId);
            if (!bucket) {
                bucket = { count: 0, teachers: new Set<string>() };
                countsByStudent.set(record.studentId, bucket);
            }
            bucket.count += 1;
            bucket.teachers.add(record.teacherId || record.teacherName);
        });
        return students.map(student => {
            const bucket = countsByStudent.get(student.id);
            return {
                student,
                evaluationCount: bucket?.count ?? 0,
                teacherCount: bucket?.teachers.size ?? 0,
            };
        });
    }, [evaluationRecords, students]);
    const studentCoverageRows = useMemo(() => (
        effectiveCoverageTag === 'all'
            ? actualAllCoverageRows
            : buildTaggedStudentCoverageRows(students, evaluationRecords, effectiveCoverageTag)
    ), [actualAllCoverageRows, effectiveCoverageTag, evaluationRecords, students]);
    const sortedCoverageRows = useMemo(() => sortStudentCoverageRows(
        studentCoverageRows,
        coverageSortKey,
        coverageSortDirection,
    ), [coverageSortDirection, coverageSortKey, studentCoverageRows]);
    const filteredCoverageRows = useMemo(() => (
        coverageFilterMode === 'missing'
            ? sortedCoverageRows.filter(row => row.evaluationCount === 0)
            : sortedCoverageRows
    ), [coverageFilterMode, sortedCoverageRows]);
    const visibleCoverageRows = filteredCoverageRows.slice(0, 10);
    const isCrossClassTeam = useMemo(() => {
        if (classInfo.gradeLevel) return false;
        const distinctClasses = new Set(students.map(stu => stu.class).filter(Boolean));
        return distinctClasses.size > 1;
    }, [classInfo.gradeLevel, students]);
    const activeCoverageTagName = effectiveCoverageTag === 'all'
        ? null
        : visibleFilterableRecordTags.find(tag => tag.id === effectiveCoverageTag)?.name ?? null;

    const handleUpdateReportRecord = useCallback((updated: ClassReportEvaluationRecord) => {
        setLocalRecordOverrides(current => ({ ...current, [updated.id]: updated }));
        onUpdateEvaluationRecord?.(updated);
    }, [onUpdateEvaluationRecord]);

    const handleDeleteReportRecord = useCallback((recordId: string) => {
        setLocalDeletedRecordIds(current => {
            const next = new Set(current);
            next.add(recordId);
            return next;
        });
        onDeleteEvaluationRecord?.(recordId);
    }, [onDeleteEvaluationRecord]);

    const handleSelectStudentById = useCallback((studentId: string) => {
        const matched = students.find(item => item.id === studentId);
        if (matched) onSelectStudent(matched);
    }, [onSelectStudent, students]);

    const buildSharedInitialFilter = useCallback((): Partial<SharedEvaluationRecordsFilterState> => {
        const initialAuthorId = reportSourceKey === 'all'
            ? 'all'
            : reportSourceKey === 'mine'
                ? 'school:mine'
                : `school:${reportSourceKey}`;
        return {
            timeMode: timeRange === 'custom' && appliedCustomRange
                ? 'custom'
                : resolvedReportPeriod,
            customRange: timeRange === 'custom' && appliedCustomRange
                ? { start: appliedCustomRange.start, end: appliedCustomRange.end }
                : null,
            authorId: initialAuthorId,
        };
    }, [appliedCustomRange, reportSourceKey, resolvedReportPeriod, timeRange]);

    const openEvaluationRecordsWithFilter = useCallback((
        extraFilter?: Partial<SharedEvaluationRecordsFilterState>,
    ) => {
        drillNonceRef.current += 1;
        const initialFilter: Partial<SharedEvaluationRecordsFilterState> = {
            ...buildSharedInitialFilter(),
            ...extraFilter,
        };
        const resetKey = `${classInfo.id}:${reportSourceKey}:${timeRange}:${appliedCustomRange?.start ?? ''}:${appliedCustomRange?.end ?? ''}:${drillNonceRef.current}`;
        if (onOpenEvaluationRecordsPage) {
            onOpenEvaluationRecordsPage({
                title: '评价明细',
                records: fullTermSharedRecords,
                initialFilter,
                filterResetKey: resetKey,
                rosterStudents: students,
                showClassBadge: isCrossClassTeam,
                canEditRecords: true,
                canEditOtherTeachersRecords: canEditOtherTeachersEvaluationRecords,
                canDeleteRecords: true,
                onUpdateRecord: handleUpdateReportRecord,
                onDeleteRecord: handleDeleteReportRecord,
                onSelectStudent: handleSelectStudentById,
            });
            return;
        }
        setInlineRecordsExtraFilter(extraFilter ?? {});
        setInlineRecordsNonce(drillNonceRef.current);
        setShowAllEvaluationRecords(true);
    }, [appliedCustomRange?.end, appliedCustomRange?.start, buildSharedInitialFilter, canEditOtherTeachersEvaluationRecords, classInfo.id, fullTermSharedRecords, handleDeleteReportRecord, handleSelectStudentById, handleUpdateReportRecord, isCrossClassTeam, onOpenEvaluationRecordsPage, reportSourceKey, students, timeRange]);

    const handleSelectRankingRow = useCallback((row: ScoreRankingRow) => {
        if (row.recordCount <= 0) {
            onSelectStudent(row.student);
            return;
        }
        openEvaluationRecordsWithFilter({
            studentIds: [row.student.id],
            ...(activeRankingEducationName ? { indicatorPath: [activeRankingEducationName] } : {}),
            ...(rankingMode === 'praise' ? { result: 'praise' } : {}),
        });
    }, [activeRankingEducationName, onSelectStudent, openEvaluationRecordsWithFilter, rankingMode]);

    const handleSelectAttentionStudent = useCallback((student: Student) => {
        openEvaluationRecordsWithFilter({
            studentIds: [student.id],
            result: 'improve',
            ...(activeAttentionEducationName ? { indicatorPath: [activeAttentionEducationName] } : {}),
        });
    }, [activeAttentionEducationName, openEvaluationRecordsWithFilter]);

    const handleSelectCoverageRow = useCallback((row: StudentCoverageRow) => {
        if (row.evaluationCount <= 0) {
            onSelectStudent(row.student);
            return;
        }
        openEvaluationRecordsWithFilter({
            studentIds: [row.student.id],
            ...(effectiveCoverageTag !== 'all' ? { tagId: effectiveCoverageTag } : {}),
        });
    }, [effectiveCoverageTag, onSelectStudent, openEvaluationRecordsWithFilter]);

    const evaluationDetailActive = showAllEvaluationRecords;
    const closeEvaluationDetail = useCallback(() => {
        setShowAllEvaluationRecords(false);
    }, []);
    useEffect(() => {
        onDetailPageChange?.(evaluationDetailActive ? {
            title: '评价明细', onBack: closeEvaluationDetail,
        } : null);
        return () => onDetailPageChange?.(null);
    }, [evaluationDetailActive, closeEvaluationDetail, onDetailPageChange]);

    const baseCoveredStudentCount = actualAllCoverageRows.filter(row => row.evaluationCount > 0).length;
    const overviewCoveragePercent = totalStudents > 0
        ? Math.min(100, Math.round((baseCoveredStudentCount / totalStudents) * 100))
        : 0;
    const coveredStudentCount = studentCoverageRows.filter(row => row.evaluationCount > 0).length;
    const uncoveredStudentCount = Math.max(0, totalStudents - coveredStudentCount);

    const handleCoverageSort = (nextSortKey: StudentCoverageSortKey) => {
        if (nextSortKey === coverageSortKey) {
            setCoverageSortDirection(current => current === 'asc' ? 'desc' : 'asc');
            return;
        }
        setCoverageSortKey(nextSortKey);
        setCoverageSortDirection('asc');
    };

    const centerSourceAfterPeriodChange = (sourceKey: ReportSourceKey) => {
        requestAnimationFrame(() => {
            const sourceScroller = sourceScrollerRef.current;
            const sourceButton = sourceScroller?.querySelector<HTMLElement>(`[data-report-source-key="${sourceKey}"]`);
            if (!sourceScroller || !sourceButton) return;
            const centeredLeft = sourceButton.offsetLeft - (sourceScroller.clientWidth - sourceButton.offsetWidth) / 2;
            sourceScroller.scrollTo({ left: Math.max(0, centeredLeft), behavior: 'smooth' });
        });
    };

    const applyReportPeriod = (nextPeriod: ReportPeriodKey) => {
        const nextSourceOptions = getReportSourceOptions(nextPeriod);
        const nextSourceKey = resolveReportSourceKey(nextSourceOptions, reportSourceKey);
        setResolvedReportPeriod(nextPeriod);
        if (nextSourceKey !== reportSourceKey) setReportSourceKey(nextSourceKey);
        centerSourceAfterPeriodChange(nextSourceKey);
    };

    const openCustomDatePicker = () => {
        setShowCustomDatePicker(true);
    };

    const handleTimeRangeChange = (nextTimeRange: TimeRange) => {
        if (nextTimeRange === 'custom') {
            openCustomDatePicker();
            return;
        }
        setTimeRange(nextTimeRange);
        applyReportPeriod(nextTimeRange);
    };

    const applyCustomRange = (draftCustomRange: MobileDateRange) => {
        const nextDays = getValidDaysInRange(draftCustomRange.start, draftCustomRange.end);
        if (nextDays == null) return;
        setCustomRange(draftCustomRange);
        setAppliedCustomRange({ ...draftCustomRange, days: nextDays });
        setTimeRange('custom');
        applyReportPeriod(getPeriodForDays(nextDays));
        setShowCustomDatePicker(false);
    };

    const appliedPeriodKey = timeRange === 'custom' && appliedCustomRange != null
        ? `custom-${appliedCustomRange.start}-${appliedCustomRange.end}`
        : resolvedReportPeriod;
    const reportKey = `${reportSourceKey}-${appliedPeriodKey}`;

    return (
        <div style={classReportColorPreviewStyle} className="class-report-screen relative flex h-full min-h-0 flex-col overflow-hidden text-[var(--tm-text-primary)]">
            <div className="flex h-full min-h-0 flex-col" style={{ display: evaluationDetailActive ? 'none' : undefined }}>
                <header className={`class-report-header-sticky z-30 shrink-0 ${isReportScrolled ? 'is-pinned' : ''}`}>
                    <ReportDateRangeTabs
                        value={timeRange}
                        items={timeRangeTabs.map(item => ({ value: item.key, label: item.label }))}
                        onChange={handleTimeRangeChange}
                        ariaLabel="报告时间范围"
                        className="class-report-date-tabs"
                    />
                    {timeRange === 'custom' && appliedCustomRange && (
                        <div className="class-report-custom-range-wrap">
                            <div
                                aria-label={`当前自定义日期范围：${appliedCustomRange.start}至${appliedCustomRange.end}`}
                                className="class-report-custom-range"
                            >
                                <div className="flex min-w-0 items-center gap-1.5">
                                    <CalendarRange aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[var(--tm-text-secondary)]" />
                                    <span className="shrink-0 text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)]">
                                        自定义时间：
                                    </span>
                                    <strong className="truncate text-[length:var(--tm-font-size-meta)] font-semibold tabular-nums text-[var(--tm-text-primary)]">
                                        {formatCustomRangeLabel(appliedCustomRange.start, appliedCustomRange.end)}
                                    </strong>
                                </div>
                                <button
                                    type="button"
                                    onClick={openCustomDatePicker}
                                    aria-label={`当前自定义日期范围：${appliedCustomRange.start}至${appliedCustomRange.end}，修改日期`}
                                    aria-haspopup="dialog"
                                    className="class-report-custom-edit-btn"
                                >
                                    <PencilLine aria-hidden="true" className="h-3.5 w-3.5" />
                                    <span>修改</span>
                                </button>
                            </div>
                        </div>
                    )}
                    <div
                        ref={sourceScrollerRef}
                        className="overflow-x-auto no-scrollbar"
                        role="tablist"
                        aria-label="当前日期范围的数据来源"
                    >
                        <div className="class-report-source-row">
                            {reportSourceOptions.map(item => {
                                const selected = reportSourceKey === item.key;
                                const isTeacherSource = item.key !== 'all';
                                const evaluationCount = getReportEvaluationCount(item.recordCount);
                                const displayedEvaluationCount = formatReportSourceEvaluationCount(evaluationCount);
                                const accessibleEvaluationCount = formatReportSourceEvaluationCountAria(evaluationCount);

                                return (
                                    <button
                                        key={item.key}
                                        type="button"
                                        role="tab"
                                        aria-selected={selected}
                                        aria-controls="class-report-content"
                                        aria-label={item.key === 'all'
                                            ? item.label
                                            : item.key === 'mine'
                                                ? `我的记录，${currentTeacherName}，${accessibleEvaluationCount}`
                                                : `${item.label}，${accessibleEvaluationCount}`}
                                        data-report-source-key={item.key}
                                        onClick={() => setReportSourceKey(item.key)}
                                        className="class-report-source-tab"
                                    >
                                        <span className="class-report-source-pill">
                                            {item.label}
                                            {isTeacherSource && (
                                                <span className="class-report-source-count">
                                                    ({displayedEvaluationCount})
                                                </span>
                                            )}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </header>

                <div
                    className="min-h-0 flex-1 overflow-y-auto pb-8 no-scrollbar"
                    onScroll={event => {
                        const scrolled = event.currentTarget.scrollTop > 0;
                        setIsReportScrolled(current => (current === scrolled ? current : scrolled));
                    }}
                >
                    <div
                        id="class-report-content"
                        className="space-y-[var(--tm-layout-card-gap)] px-[var(--tm-report-page-inline)] pt-[var(--tm-space-3)]"
                    >
                        <ReportSectionLayout outline={outline}>
                            {/* 1. 概况（A1 极简两层同构：上排「覆盖学生 % | 表扬占比 %」双主微卡 + 下排「评价次数 | 记录条数」总量底栏） */}
                            <ReportSection
                                id="class-report-overview-title"
                                title="概况"
                            >
                                <div className="grid grid-cols-2 gap-2.5">
                                    <div className="class-report-overview-tile">
                                        <div className="text-[length:var(--tm-font-size-meta)] font-medium leading-tight text-[var(--tm-text-secondary)]">
                                            覆盖学生
                                        </div>
                                        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-1 gap-y-0.5">
                                            <span className="inline-flex shrink-0 items-baseline gap-0.5">
                                                <strong className="tm-numeral text-[26px] font-bold leading-none text-[var(--tm-text-primary)]">
                                                    {overviewCoveragePercent}
                                                </strong>
                                                <span className="text-[length:var(--tm-font-size-meta)] font-semibold text-[var(--tm-text-secondary)]">
                                                    %
                                                </span>
                                            </span>
                                            <span className="tm-numeral shrink-0 text-[length:var(--tm-font-size-badge)] font-medium leading-none tabular-nums text-[var(--tm-text-tertiary)]">
                                                {baseCoveredStudentCount}/{totalStudents}人
                                            </span>
                                        </div>
                                        <div
                                            className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[var(--tm-bg-surface-muted)]"
                                            aria-label={`覆盖学生进度${overviewCoveragePercent}%`}
                                        >
                                            <div
                                                className="class-report-overview-bar--gold h-full rounded-full transition-[width] [transition-duration:var(--tm-duration-standard)] motion-reduce:transition-none"
                                                style={{ width: `${overviewCoveragePercent}%` }}
                                            />
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => openEvaluationRecordsWithFilter({ result: 'praise' })}
                                        aria-label={`表扬占比${recordDistributionOverview.positivePercentage}%，共${reportData.positiveRecords}条，点击查看表扬记录明细`}
                                        className="class-report-overview-tile class-report-overview-tile--interactive"
                                    >
                                        <div className="text-[length:var(--tm-font-size-meta)] font-medium leading-tight text-[var(--tm-text-secondary)]">
                                            表扬占比
                                        </div>
                                        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-1 gap-y-0.5">
                                            <span className="inline-flex shrink-0 items-baseline gap-0.5">
                                                <strong className="tm-numeral text-[26px] font-bold leading-none text-[var(--tm-text-primary)]">
                                                    {recordDistributionOverview.positivePercentage}
                                                </strong>
                                                <span className="text-[length:var(--tm-font-size-meta)] font-semibold text-[var(--tm-text-secondary)]">
                                                    %
                                                </span>
                                            </span>
                                            <span className="tm-numeral shrink-0 text-[length:var(--tm-font-size-badge)] font-medium leading-none tabular-nums text-[var(--tm-text-tertiary)]">
                                                {reportData.positiveRecords}条
                                            </span>
                                        </div>
                                        <div
                                            className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--tm-bg-surface-muted)]"
                                            aria-hidden="true"
                                        >
                                            <div
                                                className="class-report-overview-bar--positive h-full rounded-full transition-[width] [transition-duration:var(--tm-duration-standard)] motion-reduce:transition-none"
                                                style={{ width: `${recordDistributionOverview.positivePercentage}%` }}
                                            />
                                        </div>
                                    </button>
                                </div>

                                <div className="class-report-overview-footer gap-3">
                                    <OverviewMetricUnit
                                        label="评价次数"
                                        value={reportData.evaluationCount}
                                        unit="次"
                                        hint={reportOverviewHints.evaluationCount}
                                    />
                                    <span aria-hidden="true" className="class-report-overview-divider" />
                                    <OverviewMetricUnit
                                        label="记录条数"
                                        value={reportData.totalRecords}
                                        unit="条"
                                        hint={reportOverviewHints.recordCount}
                                    />
                                </div>
                            </ReportSection>

                            {/* 2. 五育分布（单层紧凑「得分 | 占比」切图：得分默认渐变总分柱图，占比直出外圈引线标签；点击图元或底部入口下钻二、三级指标） */}
                            <ReportSection
                                id="education-distribution-title"
                                title="五育分布"
                                action={(
                                    <CompactSegmentedControl<ClassReportIndicatorDrilldownMode>
                                        shape="pill"
                                        density="small"
                                        sizing="content"
                                        motion="sliding"
                                        value={educationChartMode}
                                        onChange={setEducationChartMode}
                                        ariaLabel="五育分布视图切换"
                                        className="-my-2 -mr-0.5"
                                        items={[
                                            { value: 'score', label: '得分' },
                                            { value: 'event', label: '占比' },
                                        ]}
                                    />
                                )}
                            >
                                {educationChartMode === 'score' ? (
                                    <ClassReportGradientBarChart
                                        ariaLabel={`${reportData.chartItems.map(item => item.label).join('、')}的总分对比`}
                                        items={reportData.chartItems}
                                        metric="netScore"
                                        showMetricControls={false}
                                        optionKey={`scores-${reportKey}-netScore`}
                                        onItemSelect={item => openIndicatorDrilldown('score', item.label)}
                                    />
                                ) : (
                                    <ClassReportRoundedDonutChart
                                        ariaLabel={`五育评价事件占比：${reportData.chartItems.map(item => `${item.label}${item.eventCount}条`).join('；')}`}
                                        items={reportData.chartItems}
                                        optionKey={`events-${reportKey}`}
                                        onItemSelect={item => openIndicatorDrilldown('event', item.label)}
                                        itemActionLabel={item => `下钻查看${item.label}二级与三级指标`}
                                    />
                                )}

                                {reportData.indicatorTree.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={() => openIndicatorDrilldown(educationChartMode)}
                                        aria-haspopup="dialog"
                                        aria-label="查看五育二级和三级指标明细"
                                        className="class-report-footer-link mt-1"
                                    >
                                        <span>查看指标明细</span>
                                        <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--tm-text-tertiary)]" strokeWidth={2.2} />
                                    </button>
                                )}
                            </ReportSection>

                            {/* 3. 得分排行（正向表彰主场 + 单一五育表扬标兵评选，点击穿透学生本期对应评价明细） */}
                            <ReportSection
                                id="ranking-title"
                                title="得分排行"
                                titleAccessory={(
                                    <MobilePressHelp
                                        variant="icon"
                                        size="compact"
                                        label="得分排行说明"
                                        title="得分排行与进步幅度说明"
                                        ariaLabel="查看得分排行与进步幅度说明"
                                        description="总分＝当前时间与维度范围内的加分－扣分；表扬＝累计表扬加分（不抵消扣分，可用于评选各维度表扬标兵）；进步幅度＝本期总分－上期总分，均按从高到低排序。"
                                    />
                                )}
                            >
                                <div>
                                    <DimensionLightChipRow
                                        value={effectiveRankingEducation}
                                        items={educationDimensionOptions}
                                        onChange={setRankingEducation}
                                        ariaLabel="得分排行维度"
                                    />
                                    <CompactSegmentedControl
                                        shape="pill"
                                        density="default"
                                        fullWidth
                                        motion="sliding"
                                        value={rankingMode}
                                        items={[
                                            { value: 'net', label: '总分' },
                                            { value: 'praise', label: '表扬' },
                                            { value: 'progress', label: '进步幅度' },
                                        ]}
                                        onChange={setRankingMode}
                                        ariaLabel="得分排行类型"
                                        className="mb-3"
                                    />
                                    <ScoreRankingList
                                        rows={visibleRankingRows}
                                        rankingMode={rankingMode}
                                        onSelectRow={handleSelectRankingRow}
                                    />
                                    {rankingRows.length > 10 && (
                                        <button
                                            type="button"
                                            onClick={() => setShowAllRanking(true)}
                                            aria-haspopup="dialog"
                                            className="class-report-footer-link mt-1"
                                        >
                                            <span>{`查看全部${rankingRows.length}名学生`}</span>
                                            <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--tm-text-tertiary)]" strokeWidth={2.2} />
                                        </button>
                                    )}
                                </div>
                            </ReportSection>

                            {/* 4. 需要关注（专职负向预警跟进，点击学生直达其本期对应待改进记录证据） */}
                            <ReportSection
                                id="attention-students-title"
                                title="需要关注"
                                titleAccessory={(
                                    <MobilePressHelp
                                        variant="icon"
                                        size="compact"
                                        label="需要关注说明"
                                        title="需要关注学生说明"
                                        ariaLabel="查看需要关注学生说明"
                                        description="仅列出当前时间与维度范围内有待改进（扣分）记录的学生，按累计扣分从高到低排列；点击学生可直接查看对应的待改进记录明细。"
                                    />
                                )}
                            >
                                <div>
                                    <DimensionLightChipRow
                                        value={effectiveAttentionEducation}
                                        items={educationDimensionOptions}
                                        onChange={setActiveEducation}
                                        ariaLabel="需要关注维度"
                                    />
                                    {attentionRows.length === 0 ? (
                                        <div className="class-report-coverage-empty-ok" role="status">
                                            <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0" strokeWidth={2.2} />
                                            <span>
                                                {activeAttentionEducationName
                                                    ? `当前「${activeAttentionEducationName}」维度下暂无待改进记录`
                                                    : '当前范围内暂无待改进记录'}
                                            </span>
                                        </div>
                                    ) : (
                                        <>
                                            <AttentionStudentList
                                                rows={visibleAttentionRows}
                                                onSelectStudent={handleSelectAttentionStudent}
                                            />
                                            {attentionRows.length > 10 && (
                                                <button
                                                    type="button"
                                                    onClick={() => setShowAllAttention(true)}
                                                    aria-haspopup="dialog"
                                                    className="class-report-footer-link mt-1"
                                                >
                                                    <span>{`查看全部${attentionRows.length}名待改进学生`}</span>
                                                    <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--tm-text-tertiary)]" strokeWidth={2.2} />
                                                </button>
                                            )}
                                        </>
                                    )}
                                </div>
                            </ReportSection>

                            {/* 5. 学生覆盖情况（漏评补评自查，已覆盖学生点击看明细、0条未覆盖学生点击进主页） */}
                            <ReportSection
                                id="student-coverage-title"
                                title="学生覆盖情况"
                                action={visibleFilterableRecordTags.length === 0 ? (
                                    <CoverageFilterSegment
                                        mode={coverageFilterMode}
                                        onChange={setCoverageFilterMode}
                                        coveredCount={coveredStudentCount}
                                        totalCount={totalStudents}
                                        className="-my-2 -mr-0.5"
                                    />
                                ) : undefined}
                            >
                                {visibleFilterableRecordTags.length > 0 && (
                                    <>
                                        <div
                                            role="tablist"
                                            aria-label="按记录标签筛选学生覆盖情况"
                                            className="class-report-tag-filter-row no-scrollbar"
                                        >
                                            {[
                                                { id: 'all', name: '全部', isTag: false },
                                                ...visibleFilterableRecordTags.map(tag => ({ id: tag.id, name: tag.name, isTag: true })),
                                            ].map(item => {
                                                const selected = effectiveCoverageTag === item.id;
                                                return (
                                                    <button
                                                        key={item.id}
                                                        type="button"
                                                        role="tab"
                                                        aria-selected={selected}
                                                        onClick={() => setCoverageTagFilter(item.id)}
                                                        className="class-report-tag-filter-btn"
                                                    >
                                                        <span className="class-report-tag-chip">
                                                            {item.isTag && (
                                                                <Tag aria-hidden="true" className="class-report-tag-chip-icon" strokeWidth={2.1} />
                                                            )}
                                                            <span>{item.name}</span>
                                                        </span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                        <div className="mb-1.5 flex items-center">
                                            <CoverageFilterSegment
                                                mode={coverageFilterMode}
                                                onChange={setCoverageFilterMode}
                                                coveredCount={coveredStudentCount}
                                                totalCount={totalStudents}
                                                className="-my-1.5"
                                            />
                                        </div>
                                    </>
                                )}
                                {coverageFilterMode === 'missing' && uncoveredStudentCount === 0 ? (
                                    <div className="class-report-coverage-empty-ok" role="status">
                                        <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0" strokeWidth={2.2} />
                                        <span>当前范围内 {totalStudents} 名学生均已有评价记录</span>
                                    </div>
                                ) : (
                                    <>
                                        <StudentCoverageList
                                            rows={visibleCoverageRows}
                                            sortKey={coverageSortKey}
                                            direction={coverageSortDirection}
                                            onSort={handleCoverageSort}
                                            onSelectRow={handleSelectCoverageRow}
                                        />
                                        {filteredCoverageRows.length > 10 && (
                                            <button
                                                type="button"
                                                onClick={() => setShowAllCoverage(true)}
                                                className="class-report-footer-link mt-1"
                                            >
                                                <span>查看全部{filteredCoverageRows.length}名学生</span>
                                                <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--tm-text-tertiary)]" strokeWidth={2.2} />
                                            </button>
                                        )}
                                    </>
                                )}
                            </ReportSection>
                        </ReportSectionLayout>

                        {evaluationRecords.length > 0 && (
                            <button
                                type="button"
                                onClick={() => openEvaluationRecordsWithFilter()}
                                className="class-report-bottom-records-btn"
                            >
                                <span>查看全部 {evaluationRecords.length} 条评价明细</span>
                                <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--tm-text-tertiary)]" strokeWidth={2.2} />
                            </button>
                        )}
                    </div>
                </div>

                <MobileDatePickerSheet
                    shape="subtle"
                    open={showCustomDatePicker}
                    mode="range"
                    value={customRange}
                    currentTerm={currentTermToDateRange(localToday())}
                    onConfirm={applyCustomRange}
                    onClose={() => setShowCustomDatePicker(false)}
                    sheetClassName="tm-gold-sheet class-report-sheet"
                />

                <ClassReportIndicatorDrilldown
                    colorStyle={classReportColorPreviewStyle}
                    open={indicatorDrilldown != null}
                    mode={indicatorDrilldown?.mode ?? educationChartMode}
                    scoreMetric={educationScoreMetric}
                    roots={reportData.indicatorTree}
                    initialPath={indicatorDrilldown?.initialPath}
                    onClose={() => setIndicatorDrilldown(null)}
                    onModeChange={nextMode => {
                        setEducationChartMode(nextMode);
                        setIndicatorDrilldown(current => (current ? { ...current, mode: nextMode } : current));
                    }}
                    onScoreMetricChange={setEducationScoreMetric}
                    onRootChange={rootId => setLastIndicatorRootByMode(current => ({
                        ...current,
                        [indicatorDrilldown?.mode ?? educationChartMode]: rootId,
                    }))}
                    onInspectRecords={(indicatorLabels, resultFilter) => {
                        setIndicatorDrilldown(null);
                        openEvaluationRecordsWithFilter({
                            indicatorPath: indicatorLabels,
                            ...(resultFilter ? { result: resultFilter } : {}),
                        });
                    }}
                />

                <MobileBottomSheet
                    open={showAllRanking}
                    title={activeRankingEducationName ? `全部得分排行 · ${activeRankingEducationName}` : '全部得分排行'}
                    onClose={() => setShowAllRanking(false)}
                    sheetClassName="tm-gold-sheet class-report-sheet"
                >
                    <div style={classReportColorPreviewStyle}>
                        <DimensionLightChipRow
                            value={effectiveRankingEducation}
                            items={educationDimensionOptions}
                            onChange={setRankingEducation}
                            ariaLabel="完整得分排行维度"
                        />
                        <CompactSegmentedControl
                            shape="pill"
                            density="default"
                            fullWidth
                            motion="sliding"
                            value={rankingMode}
                            items={[
                                { value: 'net', label: '总分' },
                                { value: 'praise', label: '表扬' },
                                { value: 'progress', label: '进步幅度' },
                            ]}
                            onChange={setRankingMode}
                            ariaLabel="完整得分排行类型"
                            className="mb-3"
                        />
                        <ScoreRankingList
                            rows={rankingRows}
                            rankingMode={rankingMode}
                            onSelectRow={row => {
                                setShowAllRanking(false);
                                handleSelectRankingRow(row);
                            }}
                        />
                    </div>
                </MobileBottomSheet>

                <MobileBottomSheet
                    open={showAllAttention}
                    title={activeAttentionEducationName ? `全部需要关注 · ${activeAttentionEducationName}` : '全部需要关注'}
                    onClose={() => setShowAllAttention(false)}
                    sheetClassName="tm-gold-sheet class-report-sheet"
                >
                    <div style={classReportColorPreviewStyle}>
                        <DimensionLightChipRow
                            value={effectiveAttentionEducation}
                            items={educationDimensionOptions}
                            onChange={setActiveEducation}
                            ariaLabel="完整需要关注维度"
                        />
                        {attentionRows.length === 0 ? (
                            <div className="class-report-coverage-empty-ok" role="status">
                                <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0" strokeWidth={2.2} />
                                <span>
                                    {activeAttentionEducationName
                                        ? `当前「${activeAttentionEducationName}」维度下暂无待改进记录`
                                        : '当前范围内暂无待改进记录'}
                                </span>
                            </div>
                        ) : (
                            <AttentionStudentList
                                rows={attentionRows}
                                onSelectStudent={student => {
                                    setShowAllAttention(false);
                                    handleSelectAttentionStudent(student);
                                }}
                            />
                        )}
                    </div>
                </MobileBottomSheet>

                <MobileBottomSheet
                    open={showAllCoverage}
                    title={activeCoverageTagName ? `全部学生覆盖情况 · ${activeCoverageTagName}` : '全部学生覆盖情况'}
                    onClose={() => setShowAllCoverage(false)}
                    sheetClassName="tm-gold-sheet class-report-sheet"
                >
                    <div style={classReportColorPreviewStyle}>
                        <div className="mb-2 flex items-center">
                            <CoverageFilterSegment
                                mode={coverageFilterMode}
                                onChange={setCoverageFilterMode}
                                coveredCount={coveredStudentCount}
                                totalCount={totalStudents}
                                ariaLabel="完整学生覆盖筛选范围"
                                className="-my-1.5"
                            />
                        </div>
                        {coverageFilterMode === 'missing' && uncoveredStudentCount === 0 ? (
                            <div className="class-report-coverage-empty-ok" role="status">
                                <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0" strokeWidth={2.2} />
                                <span>当前范围内 {totalStudents} 名学生均已有评价记录</span>
                            </div>
                        ) : (
                            <StudentCoverageList
                                rows={filteredCoverageRows}
                                sortKey={coverageSortKey}
                                direction={coverageSortDirection}
                                onSort={handleCoverageSort}
                                onSelectRow={row => {
                                    setShowAllCoverage(false);
                                    handleSelectCoverageRow(row);
                                }}
                            />
                        )}
                    </div>
                </MobileBottomSheet>
            </div>

            {evaluationDetailActive && (
                <div className="flex min-h-0 flex-1 flex-col">
                    {!onDetailPageChange && (
                        <button
                            type="button"
                            onClick={closeEvaluationDetail}
                            className="min-h-[var(--tm-size-touch)] shrink-0 px-4 text-left text-[var(--tm-text-primary)]"
                        >
                            返回
                        </button>
                    )}
                    <div className="min-h-0 flex-1">
                        <ReportEvaluationRecordsPage
                            records={fullTermSharedRecords}
                            initialFilter={{ ...buildSharedInitialFilter(), ...inlineRecordsExtraFilter }}
                            filterResetKey={`${classInfo.id}:${reportSourceKey}:${timeRange}:${inlineRecordsNonce}`}
                            rosterStudents={students}
                            currentTeacherId={currentTeacherId}
                            currentTeacherName={currentTeacherName}
                            canEditOtherTeachersRecords={canEditOtherTeachersEvaluationRecords}
                            canDeleteRecords
                            onUpdateRecord={handleUpdateReportRecord}
                            onDeleteRecord={handleDeleteReportRecord}
                            onSelectStudent={handleSelectStudentById}
                        />
                    </div>
                </div>
            )}
        </div>
    );
};

export default ClassReportView;
