import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, ChevronDown, ChevronRight } from 'lucide-react';
import MobileBottomSheet from '../ui/MobileBottomSheet';
import MobileClassCascadePicker, { type MobileClassCascadeGroup } from '../ui/MobileClassCascadePicker';
import MobileFilterDropdown from '../ui/MobileFilterDropdown';
import MobileSearchInput from '../ui/MobileSearchInput';
import MobileSunlitSheetHeader from '../ui/MobileSunlitSheetHeader';
import { recordHomePageVariables } from '../../styles/teacherMobileTokens';
import {
    dedupeGroupTargets,
    formatTargetFullLabel,
    isSameGroupTarget,
    type RecordTarget,
} from '../../domain/teacherRecordLogModel';
import { getTeacherClassDisplayName, type TeacherSpaceOption } from '../../domain/teacherSpaceAccess';
import type { ClassInfo } from '../../types';

const sunlitSheetTheme = recordHomePageVariables as React.CSSProperties;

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

export const normalizeGroupClassKey = (value: string): string => value
    .trim()
    .replace(/^[小初高]/, '')
    .replace(/(一|二|三|四|五|六|七|八|九|十)班$/, (_, cn: string) => `${CN_CLASS_NUM_MAP[cn]}班`);

export const inferGroupGradeLabel = (className: string): string => {
    const yearMatch = className.match(/(20\d{2})级/);
    if (yearMatch && YEAR_TO_GRADE_LABEL[yearMatch[1]]) {
        return YEAR_TO_GRADE_LABEL[yearMatch[1]];
    }
    const cnGradeMatch = className.match(/([一二三四五六七八九]年级|高[一二三]|[大小中]班)/);
    if (cnGradeMatch) return cnGradeMatch[1];
    return '全部班级';
};

export const formatGroupMembersPreview = (target: RecordTarget): string => {
    const members = target.group?.members ?? [];
    const total = target.group?.memberIds.length ?? members.length;
    if (members.length === 0) return total > 0 ? `${total}人` : '';
    const preview = members.slice(0, 3).map(item => item.name).join('、');
    return members.length > 3 ? `${preview} 等${total}人` : `${preview}（${total}人）`;
};

export interface GroupPlanBucket {
    planId: string;
    planName: string;
    groups: RecordTarget[];
}

export const buildGroupCascadeData = ({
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
    const pool = dedupeGroupTargets(candidates);
    const getDisplayClassLabel = (classInfo: ClassInfo): string => (
        currentSpace
            ? getTeacherClassDisplayName(classInfo, currentSpace)
            : formatClassReferences
                ? formatClassReferences(classInfo.name)
                : classInfo.name
    );

    const groupsByClassKey = new Map<string, RecordTarget[]>();
    const classNameByKey = new Map<string, string>();
    for (const candidate of pool) {
        const rawClass = (candidate.className ?? '').trim();
        const key = normalizeGroupClassKey(rawClass || candidate.group?.classId || '全部班级');
        if (!classNameByKey.has(key)) {
            classNameByKey.set(key, rawClass || '全部班级');
        }
        const bucket = groupsByClassKey.get(key);
        if (bucket) {
            bucket.push(candidate);
        } else {
            groupsByClassKey.set(key, [candidate]);
        }
    }

    const byGrade = new Map<string, ClassInfo[]>();
    const addedClassKeys = new Set<string>();
    const appendClassInfo = (classInfo: ClassInfo) => {
        const key = normalizeGroupClassKey(classInfo.name);
        if (addedClassKeys.has(key)) return;
        addedClassKeys.add(key);
        const grade = classInfo.gradeLevel || inferGroupGradeLabel(classInfo.name);
        const bucket = byGrade.get(grade);
        if (bucket) {
            bucket.push(classInfo);
        } else {
            byGrade.set(grade, [classInfo]);
        }
    };

    for (const classInfo of classes) {
        const keyByRaw = normalizeGroupClassKey(classInfo.name);
        const keyByDisplay = normalizeGroupClassKey(getDisplayClassLabel(classInfo));
        if (groupsByClassKey.has(keyByRaw) || groupsByClassKey.has(keyByDisplay)) {
            appendClassInfo(classInfo);
        }
    }
    for (const [key, rawClassName] of classNameByKey.entries()) {
        if (!addedClassKeys.has(key)) {
            appendClassInfo({
                id: `grp_cls_${key}`,
                name: rawClassName,
                gradeLevel: inferGroupGradeLabel(rawClassName),
                studentCount: groupsByClassKey.get(key)?.length ?? 0,
                tags: [],
            });
        }
    }

    const cascadeGroups: MobileClassCascadeGroup[] = Array.from(byGrade.entries()).map(([gradeLabel, gradeClasses]) => ({
        gradeLabel,
        classes: gradeClasses,
    }));
    const flatCascadeClasses = cascadeGroups.flatMap(item => item.classes);

    const getClassGroups = (classInfo: ClassInfo | null): RecordTarget[] => {
        if (!classInfo) return [];
        const byRaw = groupsByClassKey.get(normalizeGroupClassKey(classInfo.name));
        if (byRaw && byRaw.length > 0) return byRaw;
        return groupsByClassKey.get(normalizeGroupClassKey(getDisplayClassLabel(classInfo))) ?? [];
    };

    const getClassPlanBuckets = (classInfo: ClassInfo | null): GroupPlanBucket[] => {
        const list = getClassGroups(classInfo);
        const planMap = new Map<string, GroupPlanBucket>();
        for (const item of list) {
            const planId = item.group?.planId || item.group?.planName || 'default_plan';
            const planName = item.group?.planName || '默认分组';
            const bucket = planMap.get(planId);
            if (bucket) {
                bucket.groups.push(item);
            } else {
                planMap.set(planId, { planId, planName, groups: [item] });
            }
        }
        return Array.from(planMap.values());
    };

    return {
        pool,
        cascadeGroups,
        flatCascadeClasses,
        getDisplayClassLabel,
        getClassPlanBuckets,
    };
};

export interface RecordGroupSwapSheetProps {
    open: boolean;
    swapTarget: RecordTarget | null;
    existingTargets: readonly RecordTarget[];
    candidates: readonly RecordTarget[];
    classes?: readonly ClassInfo[];
    currentSpace?: TeacherSpaceOption;
    formatClassReferences?: (value: string) => string;
    onClose: () => void;
    onSelect: (nextGroup: RecordTarget) => void;
}

interface GroupSwapViewModelOptions {
    swapTarget: RecordTarget | null;
    existingTargets: readonly RecordTarget[];
    candidates: readonly RecordTarget[];
    classes?: readonly ClassInfo[];
    currentSpace?: TeacherSpaceOption;
    formatClassReferences?: (value: string) => string;
    resetKey?: string;
    enabled?: boolean;
}

export const useGroupSwapViewModel = ({
    swapTarget,
    existingTargets,
    candidates,
    classes = [],
    currentSpace,
    formatClassReferences,
    resetKey,
    enabled = true,
}: GroupSwapViewModelOptions) => {
    const [query, setQuery] = useState('');
    const [selectedClassId, setSelectedClassId] = useState('');
    const [selectedPlanId, setSelectedPlanId] = useState('');
    const [activeGrade, setActiveGrade] = useState('');
    const [cascadeOpen, setCascadeOpen] = useState(false);
    const filterTriggerRef = useRef<HTMLButtonElement | null>(null);
    const cascadeDropdownId = useId();

    const {
        pool,
        cascadeGroups,
        flatCascadeClasses,
        getDisplayClassLabel,
        getClassPlanBuckets,
    } = useMemo(
        () => (enabled
            ? buildGroupCascadeData({ candidates, classes, currentSpace, formatClassReferences })
            : {
                pool: [],
                cascadeGroups: [],
                flatCascadeClasses: [],
                getDisplayClassLabel: (cls: ClassInfo) => cls.name,
                getClassPlanBuckets: () => [],
            }),
        [enabled, candidates, classes, currentSpace, formatClassReferences],
    );

    const defaultClassSelection = useMemo(() => {
        if (swapTarget?.className) {
            const preferredKey = normalizeGroupClassKey(swapTarget.className);
            const matched = flatCascadeClasses.find(
                classInfo => normalizeGroupClassKey(classInfo.name) === preferredKey
                    || normalizeGroupClassKey(getDisplayClassLabel(classInfo)) === preferredKey,
            );
            if (matched) return matched;
        }
        return flatCascadeClasses[0] ?? null;
    }, [swapTarget, flatCascadeClasses, getDisplayClassLabel]);

    useEffect(() => {
        if (!resetKey) return;
        setQuery('');
        setCascadeOpen(false);
        const targetClass = defaultClassSelection;
        setSelectedClassId(targetClass?.id ?? '');
        const ownerGroup = targetClass
            ? cascadeGroups.find(group => group.classes.some(cls => cls.id === targetClass.id))
            : cascadeGroups[0];
        setActiveGrade(ownerGroup?.gradeLabel ?? '');
        const plans = getClassPlanBuckets(targetClass);
        const preferredPlan = swapTarget?.group?.planId
            ? plans.find(plan => plan.planId === swapTarget.group?.planId || plan.planName === swapTarget.group?.planName)
            : null;
        setSelectedPlanId(preferredPlan?.planId ?? plans[0]?.planId ?? '');
    }, [resetKey]);

    const activeClassInfo = useMemo(
        () => flatCascadeClasses.find(cls => cls.id === selectedClassId) ?? defaultClassSelection,
        [flatCascadeClasses, selectedClassId, defaultClassSelection],
    );

    const activePlanBuckets = useMemo(
        () => getClassPlanBuckets(activeClassInfo),
        [activeClassInfo, getClassPlanBuckets],
    );

    const activePlan = useMemo(
        () => activePlanBuckets.find(plan => plan.planId === selectedPlanId) ?? activePlanBuckets[0] ?? null,
        [activePlanBuckets, selectedPlanId],
    );

    const effectiveGrade = useMemo(() => {
        if (cascadeGroups.some(group => group.gradeLabel === activeGrade)) return activeGrade;
        if (activeClassInfo) {
            const matchedGroup = cascadeGroups.find(group => group.classes.some(cls => cls.id === activeClassInfo.id));
            if (matchedGroup) return matchedGroup.gradeLabel;
        }
        return cascadeGroups[0]?.gradeLabel ?? '';
    }, [cascadeGroups, activeGrade, activeClassInfo]);

    const trimmedQuery = query.trim().toLowerCase();
    const isSearching = trimmedQuery.length > 0;

    const searchResults = useMemo(() => {
        if (!enabled || !isSearching) return [];
        return pool
            .filter(candidate => candidate.name.toLowerCase().includes(trimmedQuery))
            .slice(0, 60);
    }, [enabled, isSearching, pool, trimmedQuery]);

    const canSwitchClass = flatCascadeClasses.length > 1;
    const activeFilterLabel = activeClassInfo ? getDisplayClassLabel(activeClassInfo) : '';

    const renderGroupRow = ({
        candidate,
        onSelect,
        showClassAndPlan = false,
    }: {
        candidate: RecordTarget;
        onSelect: (nextGroup: RecordTarget) => void;
        showClassAndPlan?: boolean;
    }) => {
        const isCurrent = Boolean(swapTarget && isSameGroupTarget(candidate, swapTarget));
        const alreadyInEvent = !isCurrent && existingTargets.some(
            item => item.group && isSameGroupTarget(item, candidate),
        );
        const disabled = isCurrent || alreadyInEvent;
        const classLabel = candidate.className
            ? (formatClassReferences ? formatClassReferences(candidate.className) : candidate.className)
            : '';
        const metaLine = showClassAndPlan
            ? [classLabel, candidate.group?.planName].filter(Boolean).join(' · ')
            : formatGroupMembersPreview(candidate);

        return (
            <button
                key={`${candidate.id}-${candidate.group?.planId ?? ''}`}
                type="button"
                disabled={disabled}
                onClick={() => onSelect(candidate)}
                aria-label={
                    isCurrent
                        ? `${candidate.name}（当前小组）`
                        : alreadyInEvent
                            ? `${candidate.name}，已在本事件名单中`
                            : `替换为 ${candidate.name}`
                }
                className={`flex min-h-[52px] w-full items-center justify-between gap-[var(--tm-space-3)] rounded-[10px] bg-[var(--tm-bg-surface-soft)] px-3.5 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${
                    disabled ? 'opacity-65' : ''
                }`}
            >
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <div className="flex min-w-0 items-baseline gap-[var(--tm-space-2)]">
                        <span className="truncate text-[length:var(--tm-font-size-body)] font-semibold leading-5 text-[var(--tm-text-primary)]">
                            {candidate.name}
                        </span>
                        {showClassAndPlan && candidate.group && (
                            <span className="shrink-0 text-[length:var(--tm-font-size-badge)] font-medium text-[var(--tm-text-tertiary)]">
                                {candidate.group.memberIds.length}人
                            </span>
                        )}
                    </div>
                    {metaLine && (
                        <span className="truncate text-[length:var(--tm-font-size-meta)] font-medium leading-4 text-[var(--tm-text-secondary)]">
                            {metaLine}
                        </span>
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
                    <span aria-hidden="true" className="inline-flex shrink-0 items-center justify-center text-[var(--tm-text-tertiary)]">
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
                placeholder="搜索小组名称"
                aria-label="搜索小组名称"
                density="compact"
                appearance="filled"
                fillTone="soft"
            />
        </div>
    );

    const renderBody = (onSelect: (nextGroup: RecordTarget) => void) => (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden" data-record-group-swap-body>
            {isSearching ? (
                <section
                    aria-label="小组搜索结果"
                    className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-[var(--tm-space-4)] pb-6 pt-0 space-y-[var(--tm-space-2)] no-scrollbar"
                >
                    {searchResults.length > 0 ? (
                        searchResults.map(candidate => renderGroupRow({ candidate, onSelect, showClassAndPlan: true }))
                    ) : (
                        <div className="flex flex-col items-center px-[var(--tm-space-4)] py-12 text-center">
                            <p className="text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-tertiary)]">
                                未找到匹配小组
                            </p>
                            <button
                                type="button"
                                onClick={() => setQuery('')}
                                className="mt-[var(--tm-space-4)] inline-flex h-9 items-center gap-[var(--tm-space-1)] rounded-full bg-[var(--tm-bg-surface-soft)] px-[var(--tm-space-4)] text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                            >
                                <span>按班级和分组方案查找</span>
                                <ChevronRight className="h-3.5 w-3.5 text-[var(--tm-text-secondary)]" aria-hidden="true" />
                            </button>
                        </div>
                    )}
                </section>
            ) : (
                <section
                    aria-label="按班级与分组方案选择小组"
                    className="relative flex min-h-0 flex-1 flex-col overflow-hidden"
                >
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

                    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
                        {activePlanBuckets.length > 1 ? (
                            <div className="shrink-0 bg-[var(--tm-bg-surface)] px-[var(--tm-space-4)] pb-[var(--tm-space-2)]">
                                <div className="flex items-center gap-2 overflow-x-auto pb-0.5 no-scrollbar" role="tablist" aria-label="分组方案">
                                    {activePlanBuckets.map(plan => {
                                        const isActive = plan.planId === activePlan?.planId;
                                        return (
                                            <button
                                                key={plan.planId}
                                                type="button"
                                                role="tab"
                                                aria-selected={isActive}
                                                onClick={() => setSelectedPlanId(plan.planId)}
                                                className={`inline-flex h-8 shrink-0 items-center rounded-full px-3 text-[length:var(--tm-font-size-meta)] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${
                                                    isActive
                                                        ? 'bg-[var(--tm-brand-primary)] text-[var(--tm-brand-primary-foreground)]'
                                                        : 'bg-[var(--tm-bg-surface-soft)] text-[var(--tm-text-secondary)]'
                                                }`}
                                            >
                                                {plan.planName}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        ) : activePlan ? (
                            <div className="shrink-0 bg-[var(--tm-bg-surface)] px-[var(--tm-space-4)] pb-[var(--tm-space-2)]">
                                <p className="text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)]">
                                    {activePlan.planName}
                                </p>
                            </div>
                        ) : null}

                        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-[var(--tm-space-4)] pb-6 pt-1 space-y-[var(--tm-space-2)] no-scrollbar">
                            {activePlan && activePlan.groups.length > 0 ? (
                                activePlan.groups.map(candidate => renderGroupRow({ candidate, onSelect }))
                            ) : (
                                <div className="flex flex-col items-center px-[var(--tm-space-4)] py-12 text-center">
                                    <p className="text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-tertiary)]">
                                        该班级暂无可用分组方案
                                    </p>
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
                                <div className="relative h-[288px] bg-[var(--tm-bg-surface)]">
                                    <MobileClassCascadePicker
                                        groups={cascadeGroups}
                                        activeGrade={effectiveGrade}
                                        onActiveGradeChange={setActiveGrade}
                                        selectionMode="single"
                                        selectedClassId={activeClassInfo?.id ?? ''}
                                        getClassLabel={getDisplayClassLabel}
                                        onSelectClass={nextClassId => {
                                            setSelectedClassId(nextClassId);
                                            const matchedClass = flatCascadeClasses.find(cls => cls.id === nextClassId) ?? null;
                                            const nextPlans = getClassPlanBuckets(matchedClass);
                                            setSelectedPlanId(nextPlans[0]?.planId ?? '');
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

const RecordGroupSwapSheet: React.FC<RecordGroupSwapSheetProps> = ({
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
    const resetKey = open ? `${swapTarget?.id ?? ''}:${swapTarget?.name ?? ''}` : undefined;
    const { renderSubHeader, renderBody } = useGroupSwapViewModel({
        swapTarget,
        existingTargets,
        candidates,
        classes,
        currentSpace,
        formatClassReferences,
        resetKey,
        enabled: open,
    });

    const subtitle = swapTarget
        ? `当前：${[formatTargetFullLabel(swapTarget, formatClassReferences), swapTarget.group?.planName].filter(Boolean).join(' · ')}`
        : undefined;

    return (
        <MobileBottomSheet
            open={open && Boolean(swapTarget)}
            title="替换小组"
            size="tall"
            showHandle={false}
            contentInset="none"
            contentLayout="fill"
            flushContentBottom
            sheetClassName="tm-gold-sheet"
            themeVariables={sunlitSheetTheme}
            header={(
                <MobileSunlitSheetHeader
                    title="替换小组"
                    subtitle={subtitle}
                    onClose={onClose}
                />
            )}
            subHeader={open ? renderSubHeader() : undefined}
            onClose={onClose}
        >
            {open ? renderBody(onSelect) : null}
        </MobileBottomSheet>
    );
};

export default RecordGroupSwapSheet;
