import React, { useEffect, useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import { collectFilterableRecordTags, RECORD_TAGS_FEATURE_ENABLED } from '../../../shared/recordTags';
import { useSchoolRecordTagConfig } from '../../hooks/useSchoolRecordTagConfig';
import type { TeacherIndicatorLevelOne } from '../../data/teacherIndicatorCatalog';
import MobileBottomSheet from '../ui/MobileBottomSheet';
import MobileSunlitSheetHeader from '../ui/MobileSunlitSheetHeader';
import { getStudentEvaluationIndicatorScores, type StudentEvaluationRecord } from '../../views/student-evaluation/types';
import {
    buildCatalogIndicatorTree,
    buildSchoolResultCounts,
    buildScopedAuthors,
    DEFAULT_TIMELINE_FILTER,
    matchesRecordFilter,
    trimIndicatorPathToTree,
    type StudentTimelineFilterState,
    type TimelineFilterSummary,
    type TimelineIndicatorOption,
    type TimelineResultFilter,
    type TimelineTimeRange,
} from './studentDetailTimelineFilter';

interface StudentDetailTimelineFilterSheetProps {
    open: boolean;
    value: StudentTimelineFilterState;
    records: readonly StudentEvaluationRecord[];
    indicators: readonly TeacherIndicatorLevelOne[];
    weekRange: TimelineTimeRange | null;
    summary: TimelineFilterSummary;
    onApply: (next: StudentTimelineFilterState) => void;
    onClose: () => void;
}

type FilterDomain = 'school' | 'family';

const DOMAIN_ITEMS: ReadonlyArray<{ value: FilterDomain; label: string }> = [
    { value: 'school', label: '学校' },
    { value: 'family', label: '家庭' },
];

const RESULT_OPTIONS: ReadonlyArray<{ value: TimelineResultFilter; label: string }> = [
    { value: 'all', label: '全部' },
    { value: 'praise', label: '表扬' },
    { value: 'improve', label: '待改进' },
];

const resolveInitialDraft = (
    value: StudentTimelineFilterState,
    summary: TimelineFilterSummary,
): StudentTimelineFilterState => {
    const preferFamily = (summary.schoolCount === 0 && summary.familyCount > 0)
        || (value.type === 'family' && summary.familyCount > 0);
    if (preferFamily) {
        return {
            type: 'family',
            time: value.time,
            result: 'all',
            authorId: value.authorId.startsWith('family:') ? value.authorId : 'all',
            indicatorPath: [],
            tagId: 'all',
        };
    }
    return {
        type: 'school',
        time: value.time,
        result: value.result,
        authorId: value.authorId.startsWith('family:') ? 'all' : value.authorId,
        indicatorPath: value.indicatorPath,
        tagId: value.tagId ?? 'all',
    };
};

interface LevelThreeEntry {
    levelTwoLabel: string;
    label: string;
    count: number;
}

export default function StudentDetailTimelineFilterSheet({
    open,
    value,
    records,
    indicators,
    weekRange,
    summary,
    onApply,
    onClose,
}: StudentDetailTimelineFilterSheetProps) {
    const [draft, setDraft] = useState<StudentTimelineFilterState>(() => resolveInitialDraft(value, summary));
    const { tags: schoolTags } = useSchoolRecordTagConfig();

    useEffect(() => {
        if (open) {
            setDraft(resolveInitialDraft(value, summary));
        }
    }, [open, summary, value]);

    const hasBothDomains = summary.schoolCount > 0 && summary.familyCount > 0;
    const activeDomain: FilterDomain = draft.type === 'family' ? 'family' : 'school';
    // 时间条件由列表左侧全局「选择时间」统一控制，本抽屉所有计数与级联实时联动该时间范围
    const activeTime = value.time;

    // 第 1 层：评价人实时跟随外部全局时间范围联动
    const scopedAuthorGroup = useMemo(
        () => buildScopedAuthors(records, activeDomain, activeTime, weekRange),
        [activeDomain, activeTime, records, weekRange],
    );
    const validAuthorId = draft.authorId === 'all' || scopedAuthorGroup.authors.some(author => author.id === draft.authorId)
        ? draft.authorId
        : 'all';

    // 第 2 层：评价结果（全部 / 表扬 / 待改进）实时跟随全局时间 + 评价人联动
    const resultCounts = useMemo(
        () => buildSchoolResultCounts(records, validAuthorId, activeTime, weekRange),
        [activeTime, records, validAuthorId, weekRange],
    );

    // 第 2.5 层：记录标签计数与可选标签（含启用标签 + 历史已使用停用标签）
    const scopedTagData = useMemo(() => {
        if (activeDomain !== 'school') return { tags: [], counts: new Map<string, number>(), total: 0 };
        const baseRecords = records.filter(record => matchesRecordFilter(record, {
            type: 'school',
            time: activeTime,
            authorId: validAuthorId,
            result: draft.result,
            indicatorPath: [],
            tagId: 'all',
        }, indicators, weekRange));
        const counts = new Map<string, number>();
        const usedIds = new Set<string>();
        baseRecords.forEach(record => {
            (record.tagIds ?? []).forEach(id => {
                usedIds.add(id);
                counts.set(id, (counts.get(id) ?? 0) + 1);
            });
        });
        records.forEach(record => {
            (record.tagIds ?? []).forEach(id => usedIds.add(id));
        });
        return {
            tags: collectFilterableRecordTags(schoolTags, usedIds),
            counts,
            total: baseRecords.length,
        };
    }, [activeDomain, activeTime, draft.result, indicators, records, schoolTags, validAuthorId, weekRange]);

    const validTagId = activeDomain === 'school'
        && draft.tagId
        && draft.tagId !== 'all'
        && scopedTagData.tags.some(tag => tag.id === draft.tagId)
        ? draft.tagId
        : 'all';

    // 第 3 层：评价指标基于学校真实学生指标目录，并叠加全局时间 + 评价人 + 评价结果 + 记录标签下的实时计数（自动隐藏 0 条项）
    const scopedIndicatorRecords = useMemo(() => {
        if (activeDomain !== 'school') return [];
        return records.filter(record => matchesRecordFilter(record, {
            type: 'school',
            time: activeTime,
            authorId: validAuthorId,
            result: draft.result,
            tagId: validTagId,
            indicatorPath: [],
        }, indicators, weekRange) && getStudentEvaluationIndicatorScores(record).some(({ indicatorPath }) =>
            indicatorPath.some(label => label.trim()),
        ));
    }, [activeDomain, activeTime, draft.result, indicators, records, validAuthorId, validTagId, weekRange]);
    const scopedIndicatorTree = useMemo(
        () => buildCatalogIndicatorTree(scopedIndicatorRecords, indicators),
        [scopedIndicatorRecords, indicators],
    );

    const validIndicatorPath = useMemo(
        () => trimIndicatorPathToTree(draft.indicatorPath, scopedIndicatorTree),
        [draft.indicatorPath, scopedIndicatorTree],
    );

    const effectiveDraft = useMemo<StudentTimelineFilterState>(() => ({
        type: activeDomain,
        time: activeTime,
        result: activeDomain === 'school' ? draft.result : 'all',
        authorId: validAuthorId,
        tagId: validTagId,
        indicatorPath: activeDomain === 'school' ? validIndicatorPath : [],
    }), [activeDomain, activeTime, draft.result, validAuthorId, validIndicatorPath, validTagId]);

    const scopedIndicatorTotal = scopedIndicatorRecords.length;

    const selectedLevelOne = effectiveDraft.indicatorPath[0]
        ? scopedIndicatorTree.find(item => item.label === effectiveDraft.indicatorPath[0])
        : undefined;
    const levelTwoOptions = selectedLevelOne?.children ?? [];
    const selectedLevelTwo = effectiveDraft.indicatorPath[1]
        ? levelTwoOptions.find(item => item.label === effectiveDraft.indicatorPath[1])
        : undefined;

    // 右栏三级指标：选定二级时展示该二级下的三级；选「全部二级」时汇总该一级下全部三级，点击直达精准路径
    const rightColumnLevelThreeEntries = useMemo<LevelThreeEntry[]>(() => {
        if (!selectedLevelOne) return [];
        if (selectedLevelTwo) {
            return selectedLevelTwo.children.map(leaf => ({
                levelTwoLabel: selectedLevelTwo.label,
                label: leaf.label,
                count: leaf.count,
            }));
        }
        return selectedLevelOne.children.flatMap(l2 => (
            l2.children.map(leaf => ({
                levelTwoLabel: l2.label,
                label: leaf.label,
                count: leaf.count,
            }))
        ));
    }, [selectedLevelOne, selectedLevelTwo]);

    const matchedCount = useMemo(
        () => records.filter(record => matchesRecordFilter(record, effectiveDraft, indicators, weekRange)).length,
        [effectiveDraft, indicators, records, weekRange],
    );

    const switchDomain = (nextDomain: FilterDomain) => {
        if (nextDomain === activeDomain) return;
        setDraft({
            type: nextDomain,
            time: activeTime,
            result: 'all',
            authorId: 'all',
            tagId: 'all',
            indicatorPath: [],
        });
    };

    const selectAuthor = (authorId: string) => {
        setDraft(current => ({
            ...current,
            type: activeDomain,
            authorId: authorId === 'all' || validAuthorId === authorId ? 'all' : authorId,
        }));
    };

    const selectResult = (result: TimelineResultFilter) => {
        setDraft(current => ({
            ...current,
            type: 'school',
            result,
        }));
    };

    const selectTag = (tagId: string) => {
        setDraft(current => ({
            ...current,
            type: 'school',
            tagId: tagId === 'all' || validTagId === tagId ? 'all' : tagId,
        }));
    };

    const selectLevelOne = (label: string | null) => {
        setDraft(current => ({
            ...current,
            type: 'school',
            indicatorPath: label && effectiveDraft.indicatorPath[0] !== label ? [label] : [],
        }));
    };

    const selectLevelTwo = (label: string | null) => {
        if (!selectedLevelOne) return;
        setDraft(current => ({
            ...current,
            type: 'school',
            indicatorPath: label ? [selectedLevelOne.label, label] : [selectedLevelOne.label],
        }));
    };

    const selectLevelThree = (entry: LevelThreeEntry | null) => {
        if (!selectedLevelOne) return;
        setDraft(current => ({
            ...current,
            type: 'school',
            indicatorPath: entry
                ? [selectedLevelOne.label, entry.levelTwoLabel, entry.label]
                : selectedLevelTwo
                    ? [selectedLevelOne.label, selectedLevelTwo.label]
                    : [selectedLevelOne.label],
        }));
    };

    // 严格消费晨光晴金全圆角筛选胶囊令牌（--tm-gold-pill-*：999px 圆角、无描边、实色晴金 #FFCE26 选中）
    const pillButtonStyle = (active: boolean, dimmed = false): React.CSSProperties => ({
        backgroundColor: active
            ? 'var(--tm-gold-pill-active-bg, #FFCE26)'
            : 'var(--tm-gold-pill-card-inactive-bg, #F3F6FA)',
        color: active
            ? 'var(--tm-gold-pill-active-text, #4A2B04)'
            : 'var(--tm-gold-pill-card-inactive-text, #4D5661)',
        fontWeight: active ? 600 : 500,
        opacity: !active && dimmed ? 0.56 : 1,
    });

    const pillButtonClass = 'inline-flex h-8 items-center justify-center gap-1.5 rounded-[var(--tm-gold-pill-radius,999px)] px-3 text-[12.5px] leading-none whitespace-nowrap transition-[background-color,color,opacity] [transition-duration:var(--tm-duration-fast)] active:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]';

    return (
        <MobileBottomSheet
            open={open}
            title="筛选动态"
            sheetClassName="tm-gold-sheet"
            showHandle={false}
            contentInset="none"
            flushContentBottom
            header={(
                <MobileSunlitSheetHeader
                    title="筛选动态"
                    titleContent={hasBothDomains ? (
                        <div
                            role="tablist"
                            aria-label="按记录来源切换筛选范围"
                            className="flex items-center gap-5"
                        >
                            {DOMAIN_ITEMS.map(item => {
                                const active = activeDomain === item.value;
                                return (
                                    <button
                                        key={item.value}
                                        type="button"
                                        role="tab"
                                        aria-selected={active}
                                        onClick={() => switchDomain(item.value)}
                                        className={`relative -mt-1.5 flex min-h-[36px] items-start pt-1.5 pb-2 text-[16px] leading-[22px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] rounded-md ${
                                            active
                                                ? 'font-semibold text-[var(--tm-text-primary,#262D34)]'
                                                : 'font-medium text-[var(--tm-text-tertiary,#85909E)]'
                                        }`}
                                    >
                                        <span>{item.label}</span>
                                        {active && (
                                            <span
                                                aria-hidden="true"
                                                className="absolute bottom-0 left-1/2 h-[2.5px] w-5 -translate-x-1/2 rounded-full bg-[var(--tm-gold-pill-active-bg,#FFCE26)]"
                                            />
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    ) : undefined}
                    closeAriaLabel="关闭动态筛选"
                    onClose={onClose}
                />
            )}
            footer={(
                <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-2.5">
                    <button
                        type="button"
                        onClick={() => {
                            onApply({
                                ...DEFAULT_TIMELINE_FILTER,
                                time: activeTime,
                            });
                            onClose();
                        }}
                        className="flex h-[var(--tm-sheet-action-height,44px)] items-center justify-center rounded-[var(--tm-sheet-action-radius,8px)] bg-[var(--tm-gold-sheet-secondary-btn-bg,#F3F6FA)] text-[length:var(--tm-sheet-action-font-size,15px)] font-medium text-[var(--tm-text-primary)] active:bg-[var(--tm-gold-sheet-secondary-btn-pressed-bg,#EAEFF5)]"
                    >
                        重置
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            onApply(effectiveDraft);
                            onClose();
                        }}
                        className="flex h-[var(--tm-sheet-action-height,44px)] items-center justify-center rounded-[var(--tm-sheet-action-radius,8px)] bg-[var(--tm-gold-pill-active-bg,#FFCE26)] text-[length:var(--tm-sheet-action-font-size,15px)] font-semibold text-[var(--tm-gold-pill-active-text,#4A2B04)] active:bg-[var(--tm-gold-pill-pressed-bg,#F2B807)]"
                    >
                        查看结果（{matchedCount} 条）
                    </button>
                </div>
            )}
            onClose={onClose}
        >
            <div className="tm-gold-sheet-body pt-3 pb-2">
                {scopedAuthorGroup.total === 0 ? (
                    <p className="py-8 text-center text-[13px] font-medium text-[var(--tm-text-tertiary,#85909E)]">
                        当前所选时间范围内暂无{activeDomain === 'family' ? '家庭' : '学校'}评价记录
                    </p>
                ) : (
                    <div className="space-y-5">
                        {scopedAuthorGroup.authors.length > 0 && (
                            <section aria-label="评价人">
                                <h3 className="mb-2.5 text-[13px] font-bold text-[var(--tm-text-primary)]">评价人</h3>
                                <div className="flex flex-wrap gap-2">
                                    <button
                                        type="button"
                                        aria-pressed={effectiveDraft.authorId === 'all'}
                                        className={pillButtonClass}
                                        style={pillButtonStyle(effectiveDraft.authorId === 'all')}
                                        onClick={() => selectAuthor('all')}
                                    >
                                        <span>全部</span>
                                        <span className="text-[11px] opacity-70 tabular-nums">{scopedAuthorGroup.total}</span>
                                    </button>
                                    {scopedAuthorGroup.authors.map(author => {
                                        const active = effectiveDraft.authorId === author.id;
                                        return (
                                            <button
                                                key={author.id}
                                                type="button"
                                                aria-pressed={active}
                                                className={pillButtonClass}
                                                style={pillButtonStyle(active)}
                                                onClick={() => selectAuthor(author.id)}
                                            >
                                                <span>{author.name}</span>
                                                <span className="text-[11px] opacity-70 tabular-nums">{author.count}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </section>
                        )}

                        {activeDomain === 'school' && summary.schoolCount > 0 && (
                            <>
                                <section aria-label="评价结果">
                                    <h3 className="mb-2.5 text-[13px] font-bold text-[var(--tm-text-primary)]">评价结果</h3>
                                    <div className="flex flex-wrap gap-2">
                                        {RESULT_OPTIONS.map(option => {
                                            const active = effectiveDraft.result === option.value;
                                            const count = resultCounts[option.value];
                                            return (
                                                <button
                                                    key={option.value}
                                                    type="button"
                                                    aria-pressed={active}
                                                    className={pillButtonClass}
                                                    style={pillButtonStyle(active, option.value !== 'all' && count === 0)}
                                                    onClick={() => selectResult(option.value)}
                                                >
                                                    <span>{option.label}</span>
                                                    <span className="text-[11px] opacity-70 tabular-nums">{count}</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </section>

                                {RECORD_TAGS_FEATURE_ENABLED && scopedTagData.tags.length > 0 && (
                                    <section aria-label="记录标签">
                                        <h3 className="mb-2.5 text-[13px] font-bold text-[var(--tm-text-primary)]">记录标签</h3>
                                        <div className="flex flex-wrap gap-2">
                                            <button
                                                type="button"
                                                aria-pressed={effectiveDraft.tagId === 'all' || !effectiveDraft.tagId}
                                                className={pillButtonClass}
                                                style={pillButtonStyle(effectiveDraft.tagId === 'all' || !effectiveDraft.tagId)}
                                                onClick={() => selectTag('all')}
                                            >
                                                <span>全部</span>
                                                <span className="text-[11px] opacity-70 tabular-nums">{scopedTagData.total}</span>
                                            </button>
                                            {scopedTagData.tags.map(tag => {
                                                const active = effectiveDraft.tagId === tag.id;
                                                const count = scopedTagData.counts.get(tag.id) ?? 0;
                                                return (
                                                    <button
                                                        key={tag.id}
                                                        type="button"
                                                        aria-pressed={active}
                                                        className={pillButtonClass}
                                                        style={pillButtonStyle(active, count === 0)}
                                                        onClick={() => selectTag(tag.id)}
                                                    >
                                                        <span>{tag.name}</span>
                                                        <span className="text-[11px] opacity-70 tabular-nums">{count}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </section>
                                )}

                                {scopedIndicatorTree.length > 0 && (
                                    <section aria-label="评价指标">
                                        <h3 className="mb-2.5 text-[13px] font-bold text-[var(--tm-text-primary)]">评价指标</h3>

                                        {/* 真实学校一级指标全圆角胶囊（仅展示有数据项，顺序与五育成长曲线一致） */}
                                        <div className="flex flex-wrap gap-2" role="group" aria-label="一级指标">
                                            <button
                                                type="button"
                                                aria-pressed={effectiveDraft.indicatorPath.length === 0}
                                                className={pillButtonClass}
                                                style={pillButtonStyle(effectiveDraft.indicatorPath.length === 0)}
                                                onClick={() => selectLevelOne(null)}
                                            >
                                                <span>全部</span>
                                                <span className="text-[11px] opacity-70 tabular-nums">{scopedIndicatorTotal}</span>
                                            </button>
                                            {scopedIndicatorTree.map(node => {
                                                const active = effectiveDraft.indicatorPath[0] === node.label;
                                                return (
                                                    <button
                                                        key={node.label}
                                                        type="button"
                                                        aria-pressed={active}
                                                        className={pillButtonClass}
                                                        style={pillButtonStyle(active)}
                                                        onClick={() => selectLevelOne(node.label)}
                                                    >
                                                        <span>{node.label}</span>
                                                        <span className="text-[11px] opacity-70 tabular-nums">{node.count}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>

                                        {/* 选中一级指标后，平滑展开紧凑「左二级 / 右三级」双栏级联区（仅含有效数据项，自适应高度上限 196px） */}
                                        {selectedLevelOne && levelTwoOptions.length > 0 && (
                                            <div
                                                className="mt-3 grid max-h-[196px] grid-cols-[112px_minmax(0,1fr)] overflow-hidden rounded-[var(--tm-radius-card-compact,12px)] border border-[var(--tm-border-subtle,#EAEFF5)] bg-[var(--tm-bg-surface,#FFFFFF)]"
                                                role="group"
                                                aria-label={`${selectedLevelOne.label}二级与三级指标选择`}
                                            >
                                                <div className="overflow-y-auto bg-[var(--tm-bg-surface-soft,#F7F9FB)] no-scrollbar" aria-label="二级指标">
                                                    <button
                                                        type="button"
                                                        aria-pressed={!selectedLevelTwo}
                                                        onClick={() => selectLevelTwo(null)}
                                                        className={`relative flex min-h-[40px] w-full items-center justify-between gap-1 px-3 py-2 text-left text-[12.5px] transition-colors ${
                                                            !selectedLevelTwo
                                                                ? 'bg-[var(--tm-bg-surface,#FFFFFF)] font-semibold text-[var(--tm-gold-pill-active-text,#4A2B04)]'
                                                                : 'font-medium text-[var(--tm-text-secondary,#646E7A)]'
                                                        }`}
                                                    >
                                                        {!selectedLevelTwo && (
                                                            <span aria-hidden="true" className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-[var(--tm-gold-pill-active-bg,#FFCE26)]" />
                                                        )}
                                                        <span className="truncate">全部二级</span>
                                                        <span className="shrink-0 text-[11px] opacity-65 tabular-nums">{selectedLevelOne.count}</span>
                                                    </button>
                                                    {levelTwoOptions.map(l2 => {
                                                        const active = selectedLevelTwo?.label === l2.label;
                                                        return (
                                                            <button
                                                                key={l2.label}
                                                                type="button"
                                                                aria-pressed={active}
                                                                onClick={() => selectLevelTwo(l2.label)}
                                                                className={`relative flex min-h-[40px] w-full items-center justify-between gap-1 px-3 py-2 text-left text-[12.5px] transition-colors ${
                                                                    active
                                                                        ? 'bg-[var(--tm-bg-surface,#FFFFFF)] font-semibold text-[var(--tm-gold-pill-active-text,#4A2B04)]'
                                                                        : 'font-medium text-[var(--tm-text-secondary,#646E7A)]'
                                                                }`}
                                                            >
                                                                {active && (
                                                                    <span aria-hidden="true" className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-[var(--tm-gold-pill-active-bg,#FFCE26)]" />
                                                                )}
                                                                <span className="truncate">{l2.label}</span>
                                                                <span className="shrink-0 text-[11px] opacity-65 tabular-nums">{l2.count}</span>
                                                            </button>
                                                        );
                                                    })}
                                                </div>

                                                <div className="overflow-y-auto bg-[var(--tm-bg-surface,#FFFFFF)] p-1.5 no-scrollbar" aria-label="三级指标">
                                                    <button
                                                        type="button"
                                                        aria-pressed={effectiveDraft.indicatorPath.length < 3}
                                                        onClick={() => selectLevelThree(null)}
                                                        className={`flex min-h-[38px] w-full items-center justify-between gap-2 rounded-[var(--tm-radius-control-compact,8px)] px-2.5 py-1.5 text-left text-[12.5px] transition-colors ${
                                                            effectiveDraft.indicatorPath.length < 3
                                                                ? 'bg-[var(--tm-gold-sheet-option-active-bg,#FFFDF2)] font-semibold text-[var(--tm-brand-primary-strong,#9E5D00)]'
                                                                : 'font-medium text-[var(--tm-text-primary,#262D34)] active:bg-[var(--tm-bg-surface-soft,#F7F9FB)]'
                                                        }`}
                                                    >
                                                        <span className="truncate">
                                                            {selectedLevelTwo ? `全部${selectedLevelTwo.label}` : `全部${selectedLevelOne.label}`}
                                                        </span>
                                                        <span className="flex shrink-0 items-center gap-1.5">
                                                            <span className="text-[11px] opacity-65 tabular-nums">
                                                                {selectedLevelTwo ? selectedLevelTwo.count : selectedLevelOne.count}
                                                            </span>
                                                            {effectiveDraft.indicatorPath.length < 3 && (
                                                                <Check className="h-3.5 w-3.5 text-[var(--tm-brand-primary-strong,#9E5D00)]" strokeWidth={2.6} aria-hidden="true" />
                                                            )}
                                                        </span>
                                                    </button>

                                                    {rightColumnLevelThreeEntries.map(entry => {
                                                        const active = effectiveDraft.indicatorPath[1] === entry.levelTwoLabel
                                                            && effectiveDraft.indicatorPath[2] === entry.label;
                                                        return (
                                                            <button
                                                                key={`${entry.levelTwoLabel}-${entry.label}`}
                                                                type="button"
                                                                aria-pressed={active}
                                                                onClick={() => selectLevelThree(entry)}
                                                                className={`mt-0.5 flex min-h-[38px] w-full items-center justify-between gap-2 rounded-[var(--tm-radius-control-compact,8px)] px-2.5 py-1.5 text-left text-[12.5px] transition-colors ${
                                                                    active
                                                                        ? 'bg-[var(--tm-gold-sheet-option-active-bg,#FFFDF2)] font-semibold text-[var(--tm-brand-primary-strong,#9E5D00)]'
                                                                        : 'font-medium text-[var(--tm-text-primary,#262D34)] active:bg-[var(--tm-bg-surface-soft,#F7F9FB)]'
                                                                }`}
                                                            >
                                                                <span className="truncate">{entry.label}</span>
                                                                <span className="flex shrink-0 items-center gap-1.5">
                                                                    <span className="text-[11px] opacity-65 tabular-nums">{entry.count}</span>
                                                                    {active && (
                                                                        <Check className="h-3.5 w-3.5 text-[var(--tm-brand-primary-strong,#9E5D00)]" strokeWidth={2.6} aria-hidden="true" />
                                                                    )}
                                                                </span>
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        )}
                                    </section>
                                )}
                            </>
                        )}
                    </div>
                )}
            </div>
        </MobileBottomSheet>
    );
}
