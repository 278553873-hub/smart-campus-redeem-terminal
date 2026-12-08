import React from 'react';
import type { LeaderReportTeacherUsage } from '../../services/leaderReportService';
import MobileBottomSheet from '../ui/MobileBottomSheet';
import MobileSunlitSheetHeader from '../ui/MobileSunlitSheetHeader';
import IndividualEvaluationRateHelp from './IndividualEvaluationRateHelp';
import MobileRankingBadge from '../ui/MobileRankingBadge';
import {
    ReportSortableColumnButton,
    toggleReportSort,
    type ReportSortState,
} from './ReportSortableColumnButton';
import { CalendarRange } from 'lucide-react';

export type TeacherUsageSortKey =
    | 'individualEvaluationRate'
    | 'records'
    | 'evaluationCount'
    | 'coveredStudents';

export type TeacherUsageSortState = ReportSortState<TeacherUsageSortKey>;

export const DEFAULT_TEACHER_USAGE_SORT: TeacherUsageSortState = {
    key: 'records',
    direction: 'descending',
};

const getTeacherUsageSortValue = (
    teacher: LeaderReportTeacherUsage,
    key: TeacherUsageSortKey,
) => {
    if (key === 'individualEvaluationRate') return teacher.individualEvaluationRate ?? 0;
    if (key === 'evaluationCount') return teacher.evaluationCount ?? teacher.records;
    if (key === 'coveredStudents') return teacher.coveredStudents;
    return teacher.records;
};

/**
 * 统一教师使用排行榜排序（供主卡片与完整弹窗复用）：
 * - 按当前排序列升/降序；同分按评价次数、评价条数、覆盖学生与姓名依次兜底。
 */
export const sortTeacherUsageList = (
    teachers: readonly LeaderReportTeacherUsage[],
    sort: TeacherUsageSortState,
): LeaderReportTeacherUsage[] => {
    const dir = sort.direction === 'descending' ? -1 : 1;
    return [...teachers].sort((a, b) => {
        const primary = getTeacherUsageSortValue(a, sort.key) - getTeacherUsageSortValue(b, sort.key);
        if (primary !== 0) return primary * dir;
        const recordsDiff = a.records - b.records;
        if (recordsDiff !== 0) return recordsDiff * dir;
        const evalDiff = (a.evaluationCount ?? a.records) - (b.evaluationCount ?? b.records);
        if (evalDiff !== 0) return evalDiff * dir;
        const coveredDiff = a.coveredStudents - b.coveredStudents;
        if (coveredDiff !== 0) return coveredDiff * dir;
        return a.name.localeCompare(b.name, 'zh-Hans-CN');
    });
};

// 列宽包含单元格内边距与排序三角；表头与数据由同一张原生表格统一分配宽度。
const columns = [
    { key: 'name', label: '老师', width: 94, sortable: false },
    { key: 'individualEvaluationRate', label: '个评率', width: 86, sortable: true },
    { key: 'records', label: '评价次数', width: 84, sortable: true },
    { key: 'evaluationCount', label: '评价条数', width: 84, sortable: true },
    { key: 'coveredStudents', label: '覆盖学生', width: 84, sortable: true },
    { key: 'lastUsedAt', label: '最近评价', width: 96, sortable: false },
] as const;

export default function TeacherUsageRankingSheet({
    sort,
    teachers,
    periodLabel,
    onSortChange,
    onClose,
    sunlit = false,
    sheetClassName,
    themeVariables,
}: {
    sort: TeacherUsageSortState;
    teachers: LeaderReportTeacherUsage[];
    periodLabel: string;
    onSortChange: (next: TeacherUsageSortState) => void;
    onClose: () => void;
    sunlit?: boolean;
    sheetClassName?: string;
    themeVariables?: React.CSSProperties;
}) {
    const mergedSheetClassName = [sunlit ? 'tm-gold-sheet leader-report-sheet' : '', sheetClassName ?? '']
        .filter(Boolean)
        .join(' ');
    const showAward = sort.direction === 'descending';

    const renderHeaderCell = (column: (typeof columns)[number]) => {
        if (!column.sortable) return column.label;
        const direction = sort.key === column.key ? sort.direction : undefined;
        return (
            <ReportSortableColumnButton
                label={column.label}
                direction={direction}
                helpSlot={
                    column.key === 'individualEvaluationRate' ? (
                        <IndividualEvaluationRateHelp
                            variant="icon"
                            size="compact"
                            themeVariables={themeVariables}
                        />
                    ) : undefined
                }
                onClick={() => onSortChange(toggleReportSort(sort, column.key))}
                className="justify-end"
            />
        );
    };

    return (
        <MobileBottomSheet
            open
            title="教师使用排行榜"
            onClose={onClose}
            size="tall"
            showHandle={!sunlit}
            contentInset="none"
            contentLayout={sunlit ? 'fill' : 'scroll'}
            flushContentBottom={sunlit}
            sheetClassName={mergedSheetClassName || undefined}
            themeVariables={themeVariables}
            header={
                sunlit ? (
                    <MobileSunlitSheetHeader
                        title="教师使用排行榜"
                        subtitle={`统计时间：${periodLabel}`}
                        onClose={onClose}
                    />
                ) : undefined
            }
        >
            {sunlit ? (
                <div className="flex min-h-0 flex-1 flex-col">
                    {/* 含吸顶表头的滚动容器严禁加 padding-top，表格以 -mt-1 抵消 border-spacing-y 顶部缝隙并向上同色封顶，杜绝滚过内容穿帮 */}
                    <div className="tm-bottom-action-safe-area no-scrollbar min-h-0 flex-1 overflow-auto">
                        <table
                            aria-label="教师使用排行榜，可左右滑动查看全部指标"
                            tabIndex={0}
                            className="mx-5 -mt-1 table-fixed border-separate border-spacing-x-0 border-spacing-y-1 text-[length:var(--tm-font-size-meta)] text-[var(--tm-text-secondary)] tabular-nums focus-visible:outline-[var(--tm-focus-ring)]"
                            style={{ width: 'calc(100% - 40px)', minWidth: columns.reduce((sum, column) => sum + column.width, 0) }}
                        >
                            <colgroup>{columns.map(column => <col key={column.key} style={{ width: column.width }} />)}</colgroup>
                            <thead>
                                <tr>{columns.map((column, index) => (
                                    <th
                                        key={column.key}
                                        scope="col"
                                        aria-sort={column.sortable && sort.key === column.key ? sort.direction : undefined}
                                        className={`sticky top-0 h-[34px] whitespace-nowrap border-b border-[var(--tm-gold-detail-divider)] bg-[var(--tm-bg-surface)] px-2 py-0 text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-tertiary)] ${index === 0 ? 'left-0 z-20 px-2.5 text-left [box-shadow:-20px_0_0_0_var(--tm-bg-surface),0_-8px_0_0_var(--tm-bg-surface)]' : 'z-10 text-right [box-shadow:0_-8px_0_0_var(--tm-bg-surface)]'}`}
                                    >
                                        {renderHeaderCell(column)}
                                    </th>
                                ))}</tr>
                            </thead>
                            <tbody>
                                {teachers.map((teacher, index) => {
                                    const isFirst = showAward && index === 0;
                                    const isPodium = showAward && (index === 1 || index === 2);
                                    const rowSurfaceClass = isFirst
                                        ? 'bg-[var(--tm-gold-rank-first-start)]'
                                        : isPodium
                                            ? 'bg-[var(--tm-gold-rank-podium-start)]'
                                            : 'bg-[var(--tm-bg-surface)]';
                                    return (
                                        <tr key={teacher.id}>
                                            {columns.map((column, columnIndex) => {
                                                if (column.key === 'name') return (
                                                    <th key={column.key} scope="row" className={`sticky left-0 z-[1] h-[46px] rounded-l-[10px] ${rowSurfaceClass} px-2.5 text-left text-[length:var(--tm-font-size-body)] text-[var(--tm-text-primary)] ${isFirst || isPodium ? 'font-semibold' : 'font-medium'}`}>
                                                        <span className="flex items-center gap-1.5">
                                                            <span className="min-w-0 break-words">{teacher.name}</span>
                                                            {showAward && index < 3 && <MobileRankingBadge rank={index + 1} size="compact" showOtherRanks={false} />}
                                                        </span>
                                                    </th>
                                                );
                                                const value = teacher[column.key];
                                                const isNumeralColumn = column.key !== 'lastUsedAt';
                                                const isHighlightNum = isFirst && column.key === sort.key;
                                                return (
                                                    <td
                                                        key={column.key}
                                                        className={`h-[46px] whitespace-nowrap ${rowSurfaceClass} px-2.5 text-right ${isNumeralColumn ? 'tm-numeral text-[14px] font-bold' : 'text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-tertiary)]'} ${isHighlightNum ? 'text-[var(--tm-brand-reward-strong)]' : isNumeralColumn ? 'text-[var(--tm-text-primary)]' : ''} ${columnIndex === columns.length - 1 ? 'rounded-r-[10px]' : ''}`}
                                                    >
                                                        {value == null ? '—' : column.key === 'individualEvaluationRate' ? `${value}%` : value}
                                                    </td>
                                                );
                                            })}
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            ) : (
                <>
                    <div className="sticky left-0 top-0 z-30 w-full bg-[var(--tm-bg-surface)] px-4 pb-2 pt-1">
                        <div className="flex h-6 min-w-0 items-center gap-1 text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)]">
                            <CalendarRange aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                            <span className="min-w-0 truncate tabular-nums">统计时间：{periodLabel}</span>
                        </div>
                    </div>
                    <table
                        aria-label="教师使用排行榜，可左右滑动查看全部指标"
                        tabIndex={0}
                        className="mx-4 table-fixed border-separate border-spacing-x-0 border-spacing-y-2 text-[length:var(--tm-font-size-meta)] text-[var(--tm-text-secondary)] tabular-nums focus-visible:outline-[var(--tm-focus-ring)]"
                        style={{ width: 'calc(100% - 32px)', minWidth: columns.reduce((sum, column) => sum + column.width, 0) }}
                    >
                        <colgroup>{columns.map(column => <col key={column.key} style={{ width: column.width }} />)}</colgroup>
                        <thead>
                            <tr>{columns.map((column, index) => (
                                <th
                                    key={column.key}
                                    scope="col"
                                    aria-sort={column.sortable && sort.key === column.key ? sort.direction : undefined}
                                    className={`sticky top-[36px] whitespace-nowrap bg-[var(--tm-bg-surface)] px-2.5 py-0 font-medium ${index === 0 ? 'left-0 z-20 px-3 text-left' : 'z-10 text-right'}`}
                                >
                                    {renderHeaderCell(column)}
                                </th>
                            ))}</tr>
                        </thead>
                        <tbody>
                            {teachers.map((teacher, index) => (
                                <tr key={teacher.id}>
                                    {columns.map((column, columnIndex) => {
                                        if (column.key === 'name') return (
                                            <th key={column.key} scope="row" className="sticky left-0 z-[1] rounded-l-[var(--tm-radius-control)] bg-[var(--tm-bg-surface-soft)] px-3 py-4 text-left font-medium text-[var(--tm-text-primary)]">
                                                <span className="flex items-center gap-1.5">
                                                    <span className="min-w-0 break-words text-[length:var(--tm-font-size-body)]">{teacher.name}</span>
                                                    {showAward && index < 3 && <MobileRankingBadge rank={index + 1} size="compact" showOtherRanks={false} />}
                                                </span>
                                            </th>
                                        );
                                        const value = teacher[column.key];
                                        return (
                                            <td
                                                key={column.key}
                                                className={`whitespace-nowrap bg-[var(--tm-bg-surface-soft)] px-3 py-4 text-right font-semibold text-[var(--tm-text-primary)] ${columnIndex === columns.length - 1 ? 'rounded-r-[var(--tm-radius-control)] font-normal text-[var(--tm-text-secondary)]' : ''}`}
                                            >
                                                {value == null ? '—' : column.key === 'individualEvaluationRate' ? `${value}%` : value}
                                            </td>
                                        );
                                    })}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </>
            )}
        </MobileBottomSheet>
    );
}
