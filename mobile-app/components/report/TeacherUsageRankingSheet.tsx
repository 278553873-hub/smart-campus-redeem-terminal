import React from 'react';
import type { LeaderReportTeacherUsage } from '../../services/leaderReportService';
import MobileBottomSheet from '../ui/MobileBottomSheet';
import MobileSunlitSheetHeader from '../ui/MobileSunlitSheetHeader';
import CompactSegmentedControl from '../ui/CompactSegmentedControl';
import IndividualEvaluationRateHelp from './IndividualEvaluationRateHelp';
import MobileRankingBadge from '../ui/MobileRankingBadge';
import { CalendarRange } from 'lucide-react';

type RankingType = 'active' | 'low';

// 列宽包含单元格内边距；表头与数据由同一张原生表格统一分配宽度。
const columns = [
    { key: 'name', label: '老师', width: 124 },
    { key: 'individualEvaluationRate', label: '个评率', width: 84 },
    { key: 'records', label: '评价次数', width: 72 },
    { key: 'evaluationCount', label: '评价条数', width: 72 },
    { key: 'coveredStudents', label: '覆盖学生', width: 72 },
    { key: 'lastUsedAt', label: '最近评价', width: 100 },
] as const;

export default function TeacherUsageRankingSheet({
    rankingType,
    teachers,
    periodLabel,
    onRankingTypeChange,
    onClose,
    sunlit = false,
    sheetClassName,
    themeVariables,
}: {
    rankingType: RankingType;
    teachers: LeaderReportTeacherUsage[];
    periodLabel: string;
    onRankingTypeChange: (value: RankingType) => void;
    onClose: () => void;
    sunlit?: boolean;
    sheetClassName?: string;
    themeVariables?: React.CSSProperties;
}) {
    const mergedSheetClassName = [sunlit ? 'tm-gold-sheet leader-report-sheet' : '', sheetClassName ?? '']
        .filter(Boolean)
        .join(' ');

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
                    <div className="tm-gold-sheet-toolbar shrink-0 pb-1">
                        <CompactSegmentedControl
                            className="leader-report-seg-pill"
                            shape="pill"
                            density="small"
                            sizing="content"
                            motion="sliding"
                            value={rankingType}
                            items={[{ value: 'active', label: '积极使用' }, { value: 'low', label: '使用较少' }]}
                            onChange={onRankingTypeChange}
                            ariaLabel="教师使用榜单排序"
                        />
                    </div>
                    <div className="tm-bottom-action-safe-area no-scrollbar min-h-0 flex-1 overflow-auto">
                        <table
                            aria-label="教师使用排行榜，可左右滑动查看全部指标"
                            tabIndex={0}
                            className="mx-5 table-fixed border-separate border-spacing-x-0 border-spacing-y-1 text-[length:var(--tm-font-size-meta)] text-[var(--tm-text-secondary)] tabular-nums focus-visible:outline-[var(--tm-focus-ring)]"
                            style={{ width: 'calc(100% - 40px)', minWidth: columns.reduce((sum, column) => sum + column.width, 0) }}
                        >
                            <colgroup>{columns.map(column => <col key={column.key} style={{ width: column.width }} />)}</colgroup>
                            <thead>
                                <tr>{columns.map((column, index) => (
                                    <th key={column.key} scope="col" className={`sticky top-0 h-[30px] whitespace-nowrap border-b border-[var(--tm-gold-detail-divider)] bg-[var(--tm-bg-surface)] px-2.5 py-0 text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-tertiary)] ${index === 0 ? 'left-0 z-20 text-left' : 'z-10 text-right'}`}>
                                        {column.key === 'individualEvaluationRate' ? <IndividualEvaluationRateHelp themeVariables={themeVariables} /> : column.label}
                                    </th>
                                ))}</tr>
                            </thead>
                            <tbody>
                                {teachers.map((teacher, index) => {
                                    const isActiveRanking = rankingType === 'active';
                                    const isFirst = isActiveRanking && index === 0;
                                    const isPodium = isActiveRanking && (index === 1 || index === 2);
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
                                                            {isActiveRanking && index < 3 && <MobileRankingBadge rank={index + 1} size="compact" showOtherRanks={false} />}
                                                        </span>
                                                    </th>
                                                );
                                                const value = teacher[column.key];
                                                const isNumeralColumn = column.key !== 'lastUsedAt';
                                                const isHighlightNum = isFirst && (column.key === 'records' || column.key === 'evaluationCount');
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
                        <CompactSegmentedControl
                            shape="subtle"
                            value={rankingType}
                            items={[{ value: 'active', label: '积极使用' }, { value: 'low', label: '使用较少' }]}
                            onChange={onRankingTypeChange}
                            ariaLabel="教师使用榜单排序"
                            fullWidth
                        />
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
                                <th key={column.key} scope="col" className={`sticky top-[80px] whitespace-nowrap bg-[var(--tm-bg-surface)] px-3 py-0 font-medium ${index === 0 ? 'left-0 z-20 text-left' : 'z-10 text-right'}`}>
                                    {column.key === 'individualEvaluationRate' ? <IndividualEvaluationRateHelp /> : column.label}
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
                                                    {rankingType === 'active' && index < 3 && <MobileRankingBadge rank={index + 1} size="compact" showOtherRanks={false} />}
                                                </span>
                                            </th>
                                        );
                                        const value = teacher[column.key];
                                        return (
                                            <td key={column.key} className={`whitespace-nowrap bg-[var(--tm-bg-surface-soft)] px-3 py-4 text-right font-semibold ${columnIndex === columns.length - 1 ? 'rounded-r-[var(--tm-radius-control)]' : ''}`}>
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
