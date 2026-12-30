import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, ChevronRight } from 'lucide-react';
import CompactSegmentedControl from '../ui/CompactSegmentedControl';
import MobileBottomSheet from '../ui/MobileBottomSheet';
import MobileSearchInput from '../ui/MobileSearchInput';
import MobileSunlitSheetHeader from '../ui/MobileSunlitSheetHeader';
import { recordHomePageVariables } from '../../styles/teacherMobileTokens';
import {
    buildAiClassSwapRecommendations,
    formatTargetFullLabel,
    type RecordTarget,
} from '../../domain/teacherRecordLogModel';
import { getTeacherClassDisplayName, type TeacherSpaceOption } from '../../domain/teacherSpaceAccess';
import type { ClassInfo } from '../../types';

const sunlitSheetTheme = recordHomePageVariables as React.CSSProperties;

type ClassSwapTab = 'ai' | 'grade';
type MatchPercentageLevel = 'high' | 'medium' | 'low';

const CLASS_SWAP_TAB_ITEMS = [
    { value: 'ai' as const, label: 'AI 推荐' },
    { value: 'grade' as const, label: '按年级选' },
];

const getMatchPercentageLevel = (percent: number): MatchPercentageLevel => (
    percent >= 80 ? 'high' : percent >= 60 ? 'medium' : 'low'
);

const MATCH_PERCENTAGE_TONE_CLASS: Record<MatchPercentageLevel, string> = {
    high: 'bg-[var(--tm-chart-percentage-high-soft)] text-[var(--tm-chart-percentage-high-text)]',
    medium: 'bg-[var(--tm-chart-percentage-medium-soft)] text-[var(--tm-chart-percentage-medium-text)]',
    low: 'bg-[var(--tm-chart-percentage-low-soft)] text-[var(--tm-chart-percentage-low-text)]',
};

const YEAR_TO_GRADE_LABEL: Record<string, string> = {
    '2026': '一年级',
    '2025': '二年级',
    '2024': '三年级',
    '2023': '四年级',
    '2022': '五年级',
    '2021': '六年级',
};

const GRADE_ORDER: Record<string, number> = {
    一年级: 1,
    二年级: 2,
    三年级: 3,
    四年级: 4,
    五年级: 5,
    六年级: 6,
    七年级: 7,
    八年级: 8,
    九年级: 9,
    高一: 10,
    高二: 11,
    高三: 12,
};

const CN_CLASS_NUM_MAP: Record<string, string> = {
    一: '1',
    二: '2',
    三: '3',
    四: '4',
    五: '5',
    六: '6',
    七: '7',
    八: '8',
    九: '9',
    十: '10',
};

export const normalizeClassKey = (value: string): string => value
    .trim()
    .replace(/^[小初高]/, '')
    .replace(/(一|二|三|四|五|六|七|八|九|十)班$/, (_, cn: string) => `${CN_CLASS_NUM_MAP[cn]}班`);

export const inferClassGradeLabel = (className: string): string => {
    const yearMatch = className.match(/(20\d{2})级/);
    if (yearMatch && YEAR_TO_GRADE_LABEL[yearMatch[1]]) {
        return YEAR_TO_GRADE_LABEL[yearMatch[1]];
    }
    const cnGradeMatch = className.match(/([一二三四五六七八九]年级|高[一二三]|[大小中]班)/);
    if (cnGradeMatch) return cnGradeMatch[1];
    return '其他年级';
};

export const isSameClassTarget = (left: RecordTarget, right: RecordTarget): boolean => (
    left.id === right.id || normalizeClassKey(left.name) === normalizeClassKey(right.name)
);

export interface ClassGradeBucket {
    gradeLabel: string;
    items: Array<{ target: RecordTarget; gradeLabel: string }>;
}

export const buildClassGradeBuckets = ({
    candidates,
    classes = [],
    currentSpace,
    formatClassReferences,
}: {
    candidates: readonly RecordTarget[];
    classes?: readonly ClassInfo[];
    currentSpace?: TeacherSpaceOption;
    formatClassReferences?: (value: string) => string;
}) => {
    const classInfoById = new Map<string, ClassInfo>();
    const classInfoByKey = new Map<string, ClassInfo>();
    for (const cls of classes) {
        classInfoById.set(cls.id, cls);
        classInfoByKey.set(normalizeClassKey(cls.name), cls);
        if (currentSpace) {
            classInfoByKey.set(normalizeClassKey(getTeacherClassDisplayName(cls, currentSpace)), cls);
        }
    }

    const getGradeForTarget = (target: RecordTarget): string => {
        const matched = classInfoById.get(target.id) ?? classInfoByKey.get(normalizeClassKey(target.name));
        return matched?.gradeLevel || inferClassGradeLabel(target.name);
    };

    const getDisplayName = (target: RecordTarget): string => formatTargetFullLabel(target, formatClassReferences);

    const seen = new Set<string>();
    const pool: RecordTarget[] = [];
    for (const item of candidates) {
        const key = normalizeClassKey(item.name);
        if (!key || seen.has(key)) continue;
        seen.add(key);
        pool.push(item);
    }

    const map = new Map<string, Array<{ target: RecordTarget; gradeLabel: string }>>();
    for (const candidate of pool) {
        const gradeLabel = getGradeForTarget(candidate);
        const bucket = map.get(gradeLabel);
        const entry = { target: candidate, gradeLabel };
        if (bucket) bucket.push(entry);
        else map.set(gradeLabel, [entry]);
    }

    const gradeBuckets: ClassGradeBucket[] = Array.from(map.entries())
        .sort(([a], [b]) => {
            const orderA = GRADE_ORDER[a] ?? 99;
            const orderB = GRADE_ORDER[b] ?? 99;
            if (orderA !== orderB) return orderA - orderB;
            return a.localeCompare(b, 'zh-CN');
        })
        .map(([gradeLabel, items]) => ({
            gradeLabel,
            items: items.sort((left, right) =>
                normalizeClassKey(left.target.name).localeCompare(
                    normalizeClassKey(right.target.name),
                    'zh-CN',
                    { numeric: true },
                ),
            ),
        }));

    return { pool, gradeBuckets, getGradeForTarget, getDisplayName };
};

export interface RecordClassSwapSheetProps {
    open: boolean;
    swapTarget: RecordTarget | null;
    existingTargets: readonly RecordTarget[];
    candidates: readonly RecordTarget[];
    classes?: readonly ClassInfo[];
    currentSpace?: TeacherSpaceOption;
    formatClassReferences?: (value: string) => string;
    onClose: () => void;
    onSelect: (nextClass: RecordTarget) => void;
}

interface ClassSwapContentProps {
    swapTarget: RecordTarget | null;
    existingTargets: readonly RecordTarget[];
    candidates: readonly RecordTarget[];
    classes?: readonly ClassInfo[];
    currentSpace?: TeacherSpaceOption;
    formatClassReferences?: (value: string) => string;
    initialTab?: ClassSwapTab;
    initialQuery?: string;
    onSelect: (nextClass: RecordTarget) => void;
    resetKey?: string;
    enabled?: boolean;
}

export const useClassSwapViewModel = ({
    swapTarget,
    existingTargets,
    candidates,
    classes = [],
    currentSpace,
    formatClassReferences,
    initialTab = 'ai',
    initialQuery = '',
    resetKey,
    enabled = true,
}: Omit<ClassSwapContentProps, 'onSelect'>) => {
    const [activeTab, setActiveTab] = useState<ClassSwapTab>(initialTab);
    const [query, setQuery] = useState(initialQuery);
    const [activeGrade, setActiveGrade] = useState('');

    const {
        pool: authorizedPool,
        gradeBuckets,
        getGradeForTarget,
        getDisplayName,
    } = useMemo(
        () => (enabled
            ? buildClassGradeBuckets({ candidates, classes, currentSpace, formatClassReferences })
            : {
                pool: [],
                gradeBuckets: [],
                getGradeForTarget: (target: RecordTarget) => inferClassGradeLabel(target.name),
                getDisplayName: (target: RecordTarget) => formatTargetFullLabel(target, formatClassReferences),
            }),
        [enabled, candidates, classes, currentSpace, formatClassReferences],
    );

    const recommendations = useMemo(() => {
        if (!enabled || !swapTarget) return [];
        return buildAiClassSwapRecommendations({
            currentTarget: swapTarget,
            pool: authorizedPool,
            existingTargets,
            limit: 10,
        });
    }, [enabled, swapTarget, authorizedPool, existingTargets]);

    const defaultGrade = useMemo(() => {
        if (swapTarget) {
            const matchedGrade = getGradeForTarget(swapTarget);
            if (gradeBuckets.some(bucket => bucket.gradeLabel === matchedGrade)) {
                return matchedGrade;
            }
        }
        return gradeBuckets[0]?.gradeLabel ?? '';
    }, [swapTarget, gradeBuckets, getGradeForTarget]);

    useEffect(() => {
        if (!resetKey) return;
        setActiveTab(initialTab);
        setQuery(initialQuery);
        setActiveGrade(defaultGrade);
    }, [resetKey, initialTab, initialQuery, defaultGrade]);

    const effectiveGrade = useMemo(() => (
        gradeBuckets.some(bucket => bucket.gradeLabel === activeGrade) ? activeGrade : defaultGrade
    ), [gradeBuckets, activeGrade, defaultGrade]);

    const activeBucket = useMemo(
        () => gradeBuckets.find(bucket => bucket.gradeLabel === effectiveGrade) ?? gradeBuckets[0] ?? null,
        [gradeBuckets, effectiveGrade],
    );

    const trimmedQuery = query.trim().toLowerCase();
    const isSearching = trimmedQuery.length > 0;

    const searchResults = useMemo(() => {
        if (!enabled || !isSearching) return [];
        return authorizedPool.filter(candidate => {
            const displayName = getDisplayName(candidate).toLowerCase();
            const grade = getGradeForTarget(candidate).toLowerCase();
            return displayName.includes(trimmedQuery) || grade.includes(trimmedQuery);
        });
    }, [enabled, isSearching, authorizedPool, trimmedQuery, getDisplayName, getGradeForTarget]);

    const getClassMeta = (candidate: RecordTarget) => {
        const displayName = getDisplayName(candidate);
        const gradeLabel = getGradeForTarget(candidate);
        const isCurrent = Boolean(swapTarget && isSameClassTarget(candidate, swapTarget));
        const alreadyInEvent = !isCurrent && existingTargets.some(item => isSameClassTarget(item, candidate));
        return { displayName, gradeLabel, isCurrent, alreadyInEvent };
    };

    const renderClassRow = ({
        candidate,
        onSelect,
        matchPercent,
        showGradeLabel = true,
    }: {
        candidate: RecordTarget;
        onSelect: (nextClass: RecordTarget) => void;
        matchPercent?: number;
        showGradeLabel?: boolean;
    }) => {
        const { displayName, gradeLabel, isCurrent, alreadyInEvent } = getClassMeta(candidate);
        const disabled = isCurrent || alreadyInEvent;
        const matchLevel = typeof matchPercent === 'number' ? getMatchPercentageLevel(matchPercent) : null;
        const showInlineGrade = showGradeLabel && gradeLabel && gradeLabel !== '其他年级' && !displayName.includes(gradeLabel);

        return (
            <button
                key={`${candidate.id}-${displayName}`}
                type="button"
                disabled={disabled}
                onClick={() => onSelect(candidate)}
                aria-label={
                    disabled
                        ? `${displayName}，已添加`
                        : typeof matchPercent === 'number'
                            ? `替换为 ${displayName}，匹配度 ${matchPercent}%`
                            : `替换为 ${displayName}`
                }
                className={`flex min-h-[48px] w-full items-center justify-between gap-[var(--tm-space-3)] rounded-[10px] bg-[var(--tm-bg-surface-soft)] px-3.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${
                    disabled ? 'opacity-65' : 'active:bg-[var(--tm-bg-surface-muted)]'
                }`}
            >
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex min-w-0 items-baseline gap-[var(--tm-space-2)]">
                        <span className="truncate text-[length:var(--tm-font-size-body)] font-semibold leading-5 text-[var(--tm-text-primary)]">
                            {displayName}
                        </span>
                        {showInlineGrade && (
                            <span className="shrink-0 text-[length:var(--tm-font-size-meta)] font-medium leading-4 text-[var(--tm-text-secondary)]">
                                {gradeLabel}
                            </span>
                        )}
                    </div>
                    {typeof matchPercent === 'number' && matchLevel && (
                        <div>
                            <span
                                data-swap-match-percent
                                data-match-level={matchLevel}
                                className={`inline-flex h-5 items-center gap-1 rounded-full px-2 text-[length:var(--tm-font-size-badge)] font-semibold leading-none ${MATCH_PERCENTAGE_TONE_CLASS[matchLevel]}`}
                            >
                                <span>匹配度</span>
                                <span className="tm-numeral font-bold">{matchPercent}%</span>
                            </span>
                        </div>
                    )}
                </div>

                {disabled ? (
                    <span className="shrink-0 whitespace-nowrap text-[length:var(--tm-font-size-meta)] font-medium leading-4 text-[var(--tm-text-tertiary)]">
                        已添加
                    </span>
                ) : (
                    <span
                        data-swap-action-btn
                        aria-hidden="true"
                        className="inline-flex shrink-0 items-center justify-center text-[var(--tm-text-tertiary)]"
                    >
                        <ArrowLeftRight className="h-4 w-4" strokeWidth={1.85} />
                    </span>
                )}
            </button>
        );
    };

    const renderSubHeader = () => (
        <div className="bg-[var(--tm-bg-surface)] px-[var(--tm-space-4)] pb-[var(--tm-space-3)] pt-[var(--tm-space-1)]">
            <MobileSearchInput
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder="搜索年级或班级名称"
                aria-label="搜索年级或班级名称"
                density="compact"
                appearance="filled"
                fillTone="soft"
            />

            {!isSearching && (
                <div className="mt-[var(--tm-space-3)]">
                    <CompactSegmentedControl
                        value={activeTab}
                        items={CLASS_SWAP_TAB_ITEMS}
                        onChange={setActiveTab}
                        ariaLabel="查找方式"
                        shape="subtle"
                        density="default"
                        motion="sliding"
                        fullWidth
                    />
                </div>
            )}
        </div>
    );

    const hasMultipleGrades = gradeBuckets.length > 1;

    const renderBody = (onSelect: (nextClass: RecordTarget) => void) => (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden" data-record-class-swap-body>
            {isSearching ? (
                <section
                    aria-label="搜索结果"
                    data-swap-panel="search"
                    className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-[var(--tm-space-4)] pb-6 pt-0 space-y-[var(--tm-space-2)] no-scrollbar"
                >
                    {searchResults.length > 0 ? (
                        searchResults.map(candidate => renderClassRow({ candidate, onSelect }))
                    ) : (
                        <div className="flex flex-col items-center px-[var(--tm-space-4)] py-12 text-center">
                            <p className="text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-tertiary)]">
                                无匹配结果
                            </p>
                            <button
                                type="button"
                                onClick={() => {
                                    setQuery('');
                                    setActiveTab('grade');
                                }}
                                className="mt-[var(--tm-space-4)] inline-flex h-9 items-center gap-[var(--tm-space-1)] rounded-full bg-[var(--tm-bg-surface-soft)] px-[var(--tm-space-4)] text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                            >
                                <span>按年级查找</span>
                                <ChevronRight className="h-3.5 w-3.5 text-[var(--tm-text-secondary)]" aria-hidden="true" />
                            </button>
                        </div>
                    )}
                </section>
            ) : activeTab === 'ai' ? (
                <section
                    aria-label="AI 推荐"
                    data-swap-panel="ai"
                    className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-[var(--tm-space-4)] pb-6 pt-0 space-y-[var(--tm-space-2)] no-scrollbar"
                >
                    {recommendations.length > 0 ? (
                        recommendations.map(({ target: candidate, matchPercent }) =>
                            renderClassRow({ candidate, onSelect, matchPercent }),
                        )
                    ) : (
                        <div className="py-12 text-center text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-tertiary)]">
                            暂无可选班级
                        </div>
                    )}
                </section>
            ) : (
                <section
                    aria-label="按年级选"
                    data-swap-panel="grade"
                    className={`min-h-0 flex-1 overflow-hidden border-t border-[var(--tm-border-subtle)] ${
                        hasMultipleGrades ? 'grid grid-cols-[100px_minmax(0,1fr)]' : 'flex flex-col'
                    }`}
                >
                    {hasMultipleGrades && (
                        <nav
                            aria-label="选择年级"
                            className="min-h-0 overflow-y-auto overscroll-contain bg-[var(--tm-bg-surface-soft)] no-scrollbar"
                        >
                            {gradeBuckets.map(bucket => {
                                const isActive = bucket.gradeLabel === effectiveGrade;
                                return (
                                    <button
                                        key={bucket.gradeLabel}
                                        type="button"
                                        aria-pressed={isActive}
                                        onClick={() => setActiveGrade(bucket.gradeLabel)}
                                        className={`relative flex min-h-[48px] w-full items-center px-3.5 text-left text-[length:var(--tm-font-size-compact)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)] ${
                                            isActive
                                                ? 'bg-[var(--tm-bg-surface)] font-semibold text-[var(--tm-text-primary)] before:absolute before:left-0 before:top-1/2 before:h-5 before:w-[3px] before:-translate-y-1/2 before:rounded-r-full before:bg-[var(--tm-brand-primary)]'
                                                : 'font-medium text-[var(--tm-text-secondary)]'
                                        }`}
                                    >
                                        <span className="min-w-0 truncate">{bucket.gradeLabel}</span>
                                    </button>
                                );
                            })}
                        </nav>
                    )}

                    <div
                        aria-label={`${effectiveGrade || '全部年级'}班级列表`}
                        className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[var(--tm-bg-surface)] px-3.5 pb-6 pt-3 space-y-[var(--tm-space-2)] no-scrollbar"
                    >
                        {activeBucket && activeBucket.items.length > 0 ? (
                            activeBucket.items.map(({ target: candidate }) =>
                                renderClassRow({ candidate, onSelect, showGradeLabel: false }),
                            )
                        ) : (
                            <div className="py-12 text-center text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-tertiary)]">
                                暂无可选班级
                            </div>
                        )}
                    </div>
                </section>
            )}
        </div>
    );

    return { renderSubHeader, renderBody };
};

export const RecordClassSwapContent: React.FC<ClassSwapContentProps & { onClose?: () => void }> = ({
    swapTarget,
    existingTargets,
    candidates,
    classes,
    currentSpace,
    formatClassReferences,
    initialTab = 'ai',
    initialQuery = '',
    onSelect,
    onClose,
}) => {
    const { renderSubHeader, renderBody } = useClassSwapViewModel({
        swapTarget,
        existingTargets,
        candidates,
        classes,
        currentSpace,
        formatClassReferences,
        initialTab,
        initialQuery,
    });

    return (
        <div className="tm-gold-sheet flex h-[560px] flex-col overflow-hidden" style={sunlitSheetTheme}>
            <MobileSunlitSheetHeader
                title="替换班级"
                subtitle={swapTarget ? `当前：${formatTargetFullLabel(swapTarget, formatClassReferences)}` : undefined}
                onClose={onClose ?? (() => undefined)}
            />
            {renderSubHeader()}
            {renderBody(onSelect)}
        </div>
    );
};

/**
 * 替换班级弹窗（与「替换学生」同构，双页签「AI 推荐 / 按年级选」）：
 * - 「AI 推荐」：同年级相邻班号与跨年级同班号智能排序 + 三档色阶「匹配度 XX%」+ 轻量化 ⇄ 或「已添加」；
 * - 「按年级选」：左栏年级导航（晨光金竖标，默认锁定当前班级年级）+ 右栏班级直选列表，零多余弹层。
 */
const RecordClassSwapSheet: React.FC<RecordClassSwapSheetProps> = ({
    open,
    swapTarget,
    existingTargets,
    candidates,
    classes,
    currentSpace,
    formatClassReferences,
    onClose,
    onSelect,
}) => {
    const isSheetOpen = open && Boolean(swapTarget);
    const resetKey = isSheetOpen ? `${swapTarget?.id ?? ''}:${swapTarget?.name ?? ''}` : undefined;
    const { renderSubHeader, renderBody } = useClassSwapViewModel({
        swapTarget,
        existingTargets,
        candidates,
        classes,
        currentSpace,
        formatClassReferences,
        resetKey,
        enabled: isSheetOpen,
    });

    return (
        <MobileBottomSheet
            open={isSheetOpen}
            title="替换班级"
            size="tall"
            showHandle={false}
            contentInset="none"
            contentLayout="fill"
            flushContentBottom
            sheetClassName="tm-gold-sheet"
            themeVariables={sunlitSheetTheme}
            header={(
                <MobileSunlitSheetHeader
                    title="替换班级"
                    subtitle={swapTarget ? `当前：${formatTargetFullLabel(swapTarget, formatClassReferences)}` : undefined}
                    onClose={onClose}
                />
            )}
            subHeader={isSheetOpen ? renderSubHeader() : undefined}
            onClose={onClose}
        >
            {isSheetOpen ? renderBody(onSelect) : null}
        </MobileBottomSheet>
    );
};

export default RecordClassSwapSheet;
