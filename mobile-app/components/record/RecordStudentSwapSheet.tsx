import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, ChevronDown, ChevronRight } from 'lucide-react';
import CompactSegmentedControl from '../ui/CompactSegmentedControl';
import MobileBottomSheet from '../ui/MobileBottomSheet';
import MobileClassCascadePicker, { type MobileClassCascadeGroup } from '../ui/MobileClassCascadePicker';
import MobileFilterDropdown from '../ui/MobileFilterDropdown';
import MobileSearchInput from '../ui/MobileSearchInput';
import MobileSunlitSheetHeader from '../ui/MobileSunlitSheetHeader';
import { recordHomePageVariables } from '../../styles/teacherMobileTokens';
import {
    buildAiSwapRecommendations,
    dedupeStudentTargets,
    formatTargetFullLabel,
    groupStudentsByClass,
    parseTargetDisplay,
    type RecordTarget,
} from '../../domain/teacherRecordLogModel';
import { getTeacherClassDisplayName, type TeacherSpaceOption } from '../../domain/teacherSpaceAccess';
import type { ClassInfo } from '../../types';

const sunlitSheetTheme = recordHomePageVariables as React.CSSProperties;

type SwapTab = 'ai' | 'class';
type MatchPercentageLevel = 'high' | 'medium' | 'low';

const SWAP_TAB_ITEMS = [
    { value: 'ai' as const, label: 'AI 推荐' },
    { value: 'class' as const, label: '按班级选' },
];

const getMatchPercentageLevel = (percent: number): MatchPercentageLevel => (
    percent >= 80 ? 'high' : percent >= 60 ? 'medium' : 'low'
);

const MATCH_PERCENTAGE_TONE_CLASS: Record<MatchPercentageLevel, string> = {
    high: 'bg-[var(--tm-chart-percentage-high-soft)] text-[var(--tm-chart-percentage-high-text)]',
    medium: 'bg-[var(--tm-chart-percentage-medium-soft)] text-[var(--tm-chart-percentage-medium-text)]',
    low: 'bg-[var(--tm-chart-percentage-low-soft)] text-[var(--tm-chart-percentage-low-text)]',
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

const YEAR_TO_GRADE_LABEL: Record<string, string> = {
    '2026': '一年级',
    '2025': '二年级',
    '2024': '三年级',
    '2023': '四年级',
    '2022': '五年级',
    '2021': '六年级',
};

const normalizeClassKey = (value: string): string => value
    .trim()
    .replace(/^[小初高]/, '')
    .replace(/(一|二|三|四|五|六|七|八|九|十)班$/, (_, cn: string) => `${CN_CLASS_NUM_MAP[cn]}班`);

const inferGradeLabelFromClassName = (className: string): string => {
    const yearMatch = className.match(/(20\d{2})级/);
    if (yearMatch && YEAR_TO_GRADE_LABEL[yearMatch[1]]) {
        return YEAR_TO_GRADE_LABEL[yearMatch[1]];
    }
    const cnGradeMatch = className.match(/([一二三四五六七八九]年级|高[一二三]|[大小中]班)/);
    if (cnGradeMatch) return cnGradeMatch[1];
    return '全部班级';
};

export interface RecordStudentSwapSheetProps {
    open: boolean;
    swapTarget: RecordTarget | null;
    existingTargets: readonly RecordTarget[];
    candidates: readonly RecordTarget[];
    classes?: readonly ClassInfo[];
    currentSpace?: TeacherSpaceOption;
    formatClassReferences?: (value: string) => string;
    onClose: () => void;
    onSelect: (nextStudent: RecordTarget) => void;
}

const isSameStudent = (left: RecordTarget, right: RecordTarget): boolean => {
    if (left.id === right.id) return true;
    const leftParsed = parseTargetDisplay(left);
    const rightParsed = parseTargetDisplay(right);
    return leftParsed.primary === rightParsed.primary
        && normalizeClassKey(leftParsed.secondary?.replace(/[()]/g, '') ?? '')
            === normalizeClassKey(rightParsed.secondary?.replace(/[()]/g, '') ?? '');
};

interface StudentSwapContentProps {
    swapTarget: RecordTarget | null;
    existingTargets: readonly RecordTarget[];
    candidates: readonly RecordTarget[];
    classes?: readonly ClassInfo[];
    currentSpace?: TeacherSpaceOption;
    formatClassReferences?: (value: string) => string;
    initialTab?: SwapTab;
    initialCascadeOpen?: boolean;
    initialQuery?: string;
    onSelect: (nextStudent: RecordTarget) => void;
    resetKey?: string;
    enabled?: boolean;
}

export const useStudentSwapViewModel = ({
    swapTarget,
    existingTargets,
    candidates,
    classes = [],
    currentSpace,
    formatClassReferences,
    initialTab = 'ai',
    initialCascadeOpen = false,
    initialQuery = '',
    resetKey,
    enabled = true,
}: Omit<StudentSwapContentProps, 'onSelect'>) => {
    const [activeTab, setActiveTab] = useState<SwapTab>(initialTab);
    const [query, setQuery] = useState(initialQuery);
    const [selectedClassId, setSelectedClassId] = useState('');
    const [activeGrade, setActiveGrade] = useState('');
    const [cascadeOpen, setCascadeOpen] = useState(initialCascadeOpen);
    const filterTriggerRef = useRef<HTMLButtonElement | null>(null);
    const cascadeDropdownId = useId();

    const getDisplayClassLabel = (classInfo: ClassInfo): string => (
        currentSpace
            ? getTeacherClassDisplayName(classInfo, currentSpace)
            : formatClassReferences
                ? formatClassReferences(classInfo.name)
                : classInfo.name
    );

    const preferredClassKey = useMemo(() => {
        if (!enabled || !swapTarget) return '';
        const parsed = parseTargetDisplay(swapTarget, formatClassReferences);
        const rawClass = swapTarget.className ?? parsed.secondary?.replace(/[()]/g, '') ?? '';
        return normalizeClassKey(rawClass);
    }, [enabled, swapTarget, formatClassReferences]);

    // 仅使用当前教师有数据范围权限的学生候选集
    const authorizedPool = useMemo(() => {
        if (!enabled) return [];
        return dedupeStudentTargets(candidates);
    }, [enabled, candidates]);

    const recommendations = useMemo(() => {
        if (!enabled || !swapTarget) return [];
        return buildAiSwapRecommendations({
            currentTarget: swapTarget,
            pool: authorizedPool,
            existingTargets,
            limit: 10,
        });
    }, [enabled, swapTarget, authorizedPool, existingTargets]);

    // 构造「年级 -> 班级」级联分组（优先使用当前权限下真实 ClassInfo 列表）
    const cascadeGroups = useMemo<MobileClassCascadeGroup[]>(() => {
        if (!enabled) return [];
        if (classes.length > 0) {
            const byGrade = new Map<string, ClassInfo[]>();
            for (const classInfo of classes) {
                const grade = classInfo.gradeLevel || inferGradeLabelFromClassName(classInfo.name);
                const bucket = byGrade.get(grade);
                if (bucket) {
                    bucket.push(classInfo);
                } else {
                    byGrade.set(grade, [classInfo]);
                }
            }
            return Array.from(byGrade.entries()).map(([gradeLabel, gradeClasses]) => ({
                gradeLabel,
                classes: gradeClasses,
            }));
        }

        const fallbackGroups = groupStudentsByClass(authorizedPool, undefined, formatClassReferences);
        const byGrade = new Map<string, ClassInfo[]>();
        for (const group of fallbackGroups) {
            const grade = inferGradeLabelFromClassName(group.className);
            const syntheticClass: ClassInfo = {
                id: `swap_cls_${normalizeClassKey(group.className)}`,
                name: group.className,
                gradeLevel: grade,
                studentCount: group.students.length,
                tags: [],
            };
            const bucket = byGrade.get(grade);
            if (bucket) {
                bucket.push(syntheticClass);
            } else {
                byGrade.set(grade, [syntheticClass]);
            }
        }
        return Array.from(byGrade.entries()).map(([gradeLabel, gradeClasses]) => ({
            gradeLabel,
            classes: gradeClasses,
        }));
    }, [enabled, classes, authorizedPool, formatClassReferences]);

    const flatCascadeClasses = useMemo(
        () => cascadeGroups.flatMap(group => group.classes),
        [cascadeGroups],
    );

    const studentsByClassKey = useMemo(() => {
        const map = new Map<string, RecordTarget[]>();
        if (!enabled) return map;
        for (const student of authorizedPool) {
            const parsed = parseTargetDisplay(student, formatClassReferences);
            const rawClass = student.className ?? parsed.secondary?.replace(/[()]/g, '') ?? '';
            const key = normalizeClassKey(rawClass);
            const bucket = map.get(key);
            if (bucket) {
                bucket.push(student);
            } else {
                map.set(key, [student]);
            }
        }
        return map;
    }, [enabled, authorizedPool, formatClassReferences]);

    const defaultClassSelection = useMemo(() => {
        if (preferredClassKey) {
            const matched = flatCascadeClasses.find(
                classInfo => normalizeClassKey(classInfo.name) === preferredClassKey
                    || normalizeClassKey(getDisplayClassLabel(classInfo)) === preferredClassKey,
            );
            if (matched) return matched;
        }
        return flatCascadeClasses[0] ?? null;
    }, [preferredClassKey, flatCascadeClasses]);

    useEffect(() => {
        if (!resetKey) return;
        setActiveTab(initialTab);
        setQuery(initialQuery);
        setCascadeOpen(initialCascadeOpen);
        const targetClass = defaultClassSelection;
        setSelectedClassId(targetClass?.id ?? '');
        const ownerGroup = targetClass
            ? cascadeGroups.find(group => group.classes.some(cls => cls.id === targetClass.id))
            : cascadeGroups[0];
        setActiveGrade(ownerGroup?.gradeLabel ?? '');
    }, [resetKey, initialTab, initialCascadeOpen, initialQuery]);

    const activeClassInfo = useMemo(() => (
        flatCascadeClasses.find(cls => cls.id === selectedClassId) ?? defaultClassSelection
    ), [flatCascadeClasses, selectedClassId, defaultClassSelection]);

    const effectiveGrade = useMemo(() => {
        if (cascadeGroups.some(group => group.gradeLabel === activeGrade)) return activeGrade;
        if (activeClassInfo) {
            const matchedGroup = cascadeGroups.find(
                group => group.classes.some(cls => cls.id === activeClassInfo.id),
            );
            if (matchedGroup) return matchedGroup.gradeLabel;
        }
        return cascadeGroups[0]?.gradeLabel ?? '';
    }, [cascadeGroups, activeGrade, activeClassInfo]);

    const activeClassStudents = useMemo(() => {
        if (!enabled || !activeClassInfo) return [];
        const byRaw = studentsByClassKey.get(normalizeClassKey(activeClassInfo.name));
        if (byRaw && byRaw.length > 0) return byRaw;
        return studentsByClassKey.get(normalizeClassKey(getDisplayClassLabel(activeClassInfo))) ?? [];
    }, [enabled, activeClassInfo, studentsByClassKey]);

    const trimmedQuery = query.trim().toLowerCase();
    const isSearching = trimmedQuery.length > 0;

    // 仅按学生姓名在当前权限范围内匹配
    const searchResults = useMemo(() => {
        if (!enabled || !isSearching) return [];
        const matched: RecordTarget[] = [];
        for (const candidate of authorizedPool) {
            const parsed = parseTargetDisplay(candidate, formatClassReferences);
            if (parsed.primary.toLowerCase().includes(trimmedQuery)) {
                matched.push(candidate);
                if (matched.length >= 60) break;
            }
        }
        return matched;
    }, [enabled, isSearching, authorizedPool, trimmedQuery, formatClassReferences]);

    const getStudentMeta = (candidate: RecordTarget) => {
        const parsed = parseTargetDisplay(candidate, formatClassReferences);
        const classLabel = (
            candidate.className
                ? (formatClassReferences ? formatClassReferences(candidate.className) : candidate.className)
                : parsed.secondary?.replace(/[()]/g, '') ?? ''
        ).trim();
        const isCurrent = Boolean(swapTarget && isSameStudent(candidate, swapTarget));
        const alreadyInEvent = !isCurrent && existingTargets.some(
            item => !item.group && isSameStudent(item, candidate),
        );
        return { primary: parsed.primary, classLabel, isCurrent, alreadyInEvent };
    };

    const renderStudentRow = ({
        candidate,
        onSelect,
        matchPercent,
        showClassName = true,
    }: {
        candidate: RecordTarget;
        onSelect: (nextStudent: RecordTarget) => void;
        matchPercent?: number;
        showClassName?: boolean;
    }) => {
        const { primary, classLabel, isCurrent, alreadyInEvent } = getStudentMeta(candidate);
        const disabled = isCurrent || alreadyInEvent;
        const matchLevel = typeof matchPercent === 'number' ? getMatchPercentageLevel(matchPercent) : null;
        return (
            <button
                key={`${candidate.id}-${primary}-${classLabel}`}
                type="button"
                disabled={disabled}
                onClick={() => onSelect(candidate)}
                aria-label={
                    isCurrent
                        ? `${primary}（当前学生）`
                        : alreadyInEvent
                            ? `${primary}，已在本事件名单中`
                            : typeof matchPercent === 'number'
                                ? `替换为 ${primary}（${classLabel}），匹配度 ${matchPercent}%`
                                : `替换为 ${primary}${classLabel ? `（${classLabel}）` : ''}`
                }
                className={`flex min-h-[48px] w-full items-center justify-between gap-[var(--tm-space-3)] rounded-[10px] bg-[var(--tm-bg-surface-soft)] px-3.5 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${
                    disabled ? 'opacity-65' : ''
                }`}
            >
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex min-w-0 items-baseline gap-[var(--tm-space-2)]">
                        <span className="shrink-0 text-[length:var(--tm-font-size-body)] font-semibold leading-5 text-[var(--tm-text-primary)]">
                            {primary}
                        </span>
                        {showClassName && classLabel && (
                            <span className="min-w-0 truncate text-[length:var(--tm-font-size-meta)] font-medium leading-4 text-[var(--tm-text-secondary)]">
                                {classLabel}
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

                {isCurrent ? (
                    <span className="inline-flex h-7 shrink-0 items-center justify-center rounded-full bg-[var(--tm-bg-surface-muted)] px-2.5 text-[length:var(--tm-font-size-badge)] font-semibold text-[var(--tm-text-secondary)]">
                        当前
                    </span>
                ) : alreadyInEvent ? (
                    <span className="inline-flex h-7 shrink-0 items-center justify-center rounded-full bg-[var(--tm-bg-surface-muted)] px-2.5 text-[length:var(--tm-font-size-badge)] font-medium text-[var(--tm-text-tertiary)]">
                        已在本事件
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

    // 宽幅弹窗下使用标准 44px 高度分段滑块（36px 丝滑纯白滑块 + 14px 字体），上下精确保持 12px（--tm-space-3）对称间距。
    const renderSubHeader = () => (
        <div className="bg-[var(--tm-bg-surface)] px-[var(--tm-space-4)] pb-[var(--tm-space-3)] pt-[var(--tm-space-1)]">
            <MobileSearchInput
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder="搜索学生姓名"
                aria-label="搜索学生姓名"
                density="compact"
                appearance="filled"
                fillTone="soft"
            />

            {!isSearching && (
                <div className="mt-[var(--tm-space-3)]">
                    <CompactSegmentedControl
                        value={activeTab}
                        items={SWAP_TAB_ITEMS}
                        onChange={nextTab => {
                            setActiveTab(nextTab);
                            if (nextTab === 'ai') setCascadeOpen(false);
                        }}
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

    const canSwitchClass = flatCascadeClasses.length > 1;
    const activeFilterLabel = activeClassInfo ? getDisplayClassLabel(activeClassInfo) : '';

    const renderBody = (onSelect: (nextStudent: RecordTarget) => void) => (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden" data-record-student-swap-body>
            {isSearching ? (
                <section
                    aria-label="搜索结果"
                    data-swap-panel="search"
                    className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-[var(--tm-space-4)] pb-6 pt-0 space-y-[var(--tm-space-2)] no-scrollbar"
                >
                    {searchResults.length > 0 ? (
                        searchResults.map(candidate => renderStudentRow({ candidate, onSelect }))
                    ) : (
                        <div className="flex flex-col items-center px-[var(--tm-space-4)] py-12 text-center">
                            <p className="text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-tertiary)]">
                                未找到匹配学生
                            </p>
                            <button
                                type="button"
                                onClick={() => {
                                    setQuery('');
                                    setActiveTab('class');
                                }}
                                className="mt-[var(--tm-space-4)] inline-flex h-9 items-center gap-[var(--tm-space-1)] rounded-full bg-[var(--tm-bg-surface-soft)] px-[var(--tm-space-4)] text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                            >
                                <span>按班级查找</span>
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
                    {recommendations.map(({ target: candidate, matchPercent }) =>
                        renderStudentRow({ candidate, onSelect, matchPercent }),
                    )}
                </section>
            ) : (
                <section aria-label="按班级选" data-swap-panel="class" className="flex min-h-0 flex-1 flex-col overflow-hidden">
                    {activeClassInfo && (
                        <div className="flex shrink-0 items-center bg-[var(--tm-bg-surface)] px-[var(--tm-space-4)] pb-[var(--tm-space-3)] pt-0">
                            <button
                                ref={filterTriggerRef}
                                type="button"
                                disabled={!canSwitchClass}
                                aria-expanded={canSwitchClass ? cascadeOpen : undefined}
                                aria-controls={canSwitchClass ? cascadeDropdownId : undefined}
                                aria-label={canSwitchClass ? `切换班级，当前 ${activeFilterLabel}` : activeFilterLabel}
                                onClick={() => canSwitchClass && setCascadeOpen(prev => !prev)}
                                className={`inline-flex h-8 max-w-full items-center gap-[var(--tm-space-1)] rounded-full px-[var(--tm-space-3)] text-[length:var(--tm-font-size-compact)] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${
                                    cascadeOpen
                                        ? 'bg-[var(--tm-brand-primary-soft-strong)] text-[var(--tm-brand-primary-foreground)]'
                                        : 'bg-[var(--tm-bg-surface-soft)] text-[var(--tm-text-primary)]'
                                }`}
                            >
                                <span className="truncate">{activeFilterLabel}</span>
                                {canSwitchClass && (
                                    <ChevronDown
                                        aria-hidden="true"
                                        className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${
                                            cascadeOpen
                                                ? 'rotate-180 text-[var(--tm-brand-primary-foreground)]'
                                                : 'text-[var(--tm-text-tertiary)]'
                                        }`}
                                    />
                                )}
                            </button>
                        </div>
                    )}

                    <div className="relative min-h-0 flex-1 overflow-hidden">
                        <div className="h-full overflow-y-auto overscroll-contain px-[var(--tm-space-4)] pb-6 pt-0 space-y-[var(--tm-space-2)] no-scrollbar">
                            {activeClassStudents.length > 0 ? (
                                activeClassStudents.map(candidate =>
                                    renderStudentRow({ candidate, onSelect, showClassName: false }),
                                )
                            ) : (
                                <div className="py-12 text-center text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-tertiary)]">
                                    当前班级暂无可选学生
                                </div>
                            )}
                        </div>

                        {canSwitchClass && (
                            <MobileFilterDropdown
                                open={cascadeOpen}
                                id={cascadeDropdownId}
                                label="按年级和班级选择"
                                triggerRef={filterTriggerRef}
                                onClose={() => setCascadeOpen(false)}
                                panelClassName="rounded-b-[16px] overflow-hidden [box-shadow:var(--tm-shadow-sheet)]"
                            >
                                <div
                                    data-swap-class-cascade
                                    className="relative h-[288px] bg-[var(--tm-bg-surface)]"
                                >
                                    <MobileClassCascadePicker
                                        groups={cascadeGroups}
                                        activeGrade={effectiveGrade}
                                        onActiveGradeChange={setActiveGrade}
                                        selectionMode="single"
                                        selectedClassId={activeClassInfo?.id ?? ''}
                                        getClassLabel={getDisplayClassLabel}
                                        onSelectClass={nextClassId => {
                                            setSelectedClassId(nextClassId);
                                            setCascadeOpen(false);
                                        }}
                                        ariaLabel="按年级和班级选择"
                                    />
                                    <div
                                        aria-hidden="true"
                                        className="pointer-events-none absolute bottom-0 left-0 h-5 w-[110px] bg-gradient-to-t from-[var(--tm-bg-surface-muted)] to-transparent"
                                    />
                                    <div
                                        aria-hidden="true"
                                        className="pointer-events-none absolute bottom-0 left-[110px] right-0 h-5 bg-gradient-to-t from-[var(--tm-bg-surface)] to-transparent"
                                    />
                                </div>
                                <div className="grid h-3 shrink-0 grid-cols-[110px_1fr]" aria-hidden="true">
                                    <span className="bg-[var(--tm-bg-surface-muted)]" />
                                    <span className="bg-[var(--tm-bg-surface)]" />
                                </div>
                            </MobileFilterDropdown>
                        )}
                    </div>
                </section>
            )}
        </div>
    );

    return { renderSubHeader, renderBody };
};

export const RecordStudentSwapContent: React.FC<StudentSwapContentProps & { onClose?: () => void }> = ({
    swapTarget,
    existingTargets,
    candidates,
    classes,
    currentSpace,
    formatClassReferences,
    initialTab = 'ai',
    initialCascadeOpen = false,
    initialQuery = '',
    onSelect,
    onClose,
}) => {
    const { renderSubHeader, renderBody } = useStudentSwapViewModel({
        swapTarget,
        existingTargets,
        candidates,
        classes,
        currentSpace,
        formatClassReferences,
        initialTab,
        initialCascadeOpen,
        initialQuery,
    });

    return (
        <div className="tm-gold-sheet flex h-[560px] flex-col overflow-hidden" style={sunlitSheetTheme}>
            <MobileSunlitSheetHeader
                title="替换学生"
                subtitle={swapTarget ? `当前：${formatTargetFullLabel(swapTarget, formatClassReferences)}` : undefined}
                onClose={onClose ?? (() => undefined)}
            />
            {renderSubHeader()}
            {renderBody(onSelect)}
        </div>
    );
};

/**
 * 方案 A · 替换学生精炼弹窗（单弹窗一屏直达，统一长条列表 + 吸顶遮罩级联筛选）：
 * - 吸顶区：当前锚点 + 姓名搜索框 + 规范丝滑滑块「AI 推荐 / 按班级选」（上下对称 12px 视觉间距）；
 * - 「AI 推荐」：左侧第 1 行姓名与班级、第 2 行「匹配度 XX%」（复用学评报表三档色阶），右侧轻量化 ⇄ 图标微按钮；
 * - 「按班级选」：吸顶无边框筛选条 + 浮动遮罩两级级联选择器（MobileFilterDropdown + MobileClassCascadePicker）+ 统一长条学生列表。
 */
const RecordStudentSwapSheet: React.FC<RecordStudentSwapSheetProps> = ({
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
    const { renderSubHeader, renderBody } = useStudentSwapViewModel({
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
            title="替换学生"
            size="tall"
            showHandle={false}
            contentInset="none"
            contentLayout="fill"
            flushContentBottom
            sheetClassName="tm-gold-sheet"
            themeVariables={sunlitSheetTheme}
            header={(
                <MobileSunlitSheetHeader
                    title="替换学生"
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

export default RecordStudentSwapSheet;
