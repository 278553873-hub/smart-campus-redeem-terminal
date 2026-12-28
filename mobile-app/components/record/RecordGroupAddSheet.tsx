import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import MobileBottomSheet from '../ui/MobileBottomSheet';
import MobileClassCascadePicker from '../ui/MobileClassCascadePicker';
import MobileFilterDropdown from '../ui/MobileFilterDropdown';
import MobileSearchInput from '../ui/MobileSearchInput';
import MobileSunlitSheetHeader from '../ui/MobileSunlitSheetHeader';
import { mobileSheetActionClass } from '../ui/mobileSheetActionStyles';
import { recordHomePageVariables } from '../../styles/teacherMobileTokens';
import {
    isSameGroupTarget,
    type RecordTarget,
} from '../../domain/teacherRecordLogModel';
import type { TeacherSpaceOption } from '../../domain/teacherSpaceAccess';
import type { ClassInfo } from '../../types';
import {
    buildGroupCascadeData,
    formatGroupMembersPreview,
    normalizeGroupClassKey,
} from './RecordGroupSwapSheet';

const sunlitSheetTheme = recordHomePageVariables as React.CSSProperties;

export interface RecordGroupAddSheetProps {
    open: boolean;
    existingTargets: readonly RecordTarget[];
    candidates: readonly RecordTarget[];
    classes?: readonly ClassInfo[];
    currentSpace?: TeacherSpaceOption;
    formatClassReferences?: (value: string) => string;
    onClose: () => void;
    onConfirm: (addedGroups: RecordTarget[]) => void;
}

interface GroupAddViewModelOptions {
    existingTargets: readonly RecordTarget[];
    candidates: readonly RecordTarget[];
    classes?: readonly ClassInfo[];
    currentSpace?: TeacherSpaceOption;
    formatClassReferences?: (value: string) => string;
    resetKey?: string;
    enabled?: boolean;
}

export const useGroupAddViewModel = ({
    existingTargets,
    candidates,
    classes = [],
    currentSpace,
    formatClassReferences,
    resetKey,
    enabled = true,
}: GroupAddViewModelOptions) => {
    const [query, setQuery] = useState('');
    const [selectedGroups, setSelectedGroups] = useState<RecordTarget[]>([]);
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

    const anchorGroup = useMemo(
        () => existingTargets.find(item => item.group),
        [existingTargets],
    );

    const defaultClassSelection = useMemo(() => {
        if (anchorGroup?.className) {
            const preferredKey = normalizeGroupClassKey(anchorGroup.className);
            const matched = flatCascadeClasses.find(
                classInfo => normalizeGroupClassKey(classInfo.name) === preferredKey
                    || normalizeGroupClassKey(getDisplayClassLabel(classInfo)) === preferredKey,
            );
            if (matched) return matched;
        }
        return flatCascadeClasses[0] ?? null;
    }, [anchorGroup, flatCascadeClasses, getDisplayClassLabel]);

    useEffect(() => {
        if (!resetKey) return;
        setQuery('');
        setSelectedGroups([]);
        setCascadeOpen(false);
        const targetClass = defaultClassSelection;
        setSelectedClassId(targetClass?.id ?? '');
        const ownerGroup = targetClass
            ? cascadeGroups.find(group => group.classes.some(cls => cls.id === targetClass.id))
            : cascadeGroups[0];
        setActiveGrade(ownerGroup?.gradeLabel ?? '');
        const plans = getClassPlanBuckets(targetClass);
        const preferredPlan = anchorGroup?.group?.planId
            ? plans.find(plan => plan.planId === anchorGroup.group?.planId || plan.planName === anchorGroup.group?.planName)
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

    const toggleCandidate = (candidate: RecordTarget) => {
        setSelectedGroups(prev => {
            const exists = prev.some(item => isSameGroupTarget(item, candidate));
            return exists
                ? prev.filter(item => !isSameGroupTarget(item, candidate))
                : [...prev, candidate];
        });
    };

    const canSwitchClass = flatCascadeClasses.length > 1;
    const activeFilterLabel = activeClassInfo ? getDisplayClassLabel(activeClassInfo) : '';

    const renderCandidateRow = (candidate: RecordTarget, showClassAndPlan: boolean) => {
        const alreadyInEvent = existingTargets.some(item => item.group && isSameGroupTarget(item, candidate));
        const selected = !alreadyInEvent && selectedGroups.some(item => isSameGroupTarget(item, candidate));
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
                disabled={alreadyInEvent}
                aria-pressed={!alreadyInEvent ? selected : undefined}
                onClick={() => !alreadyInEvent && toggleCandidate(candidate)}
                aria-label={
                    alreadyInEvent
                        ? `${candidate.name}，已添加`
                        : selected
                            ? `取消勾选 ${candidate.name}`
                            : `勾选追加 ${candidate.name}`
                }
                className={`flex min-h-[52px] w-full items-center justify-between gap-[var(--tm-space-3)] rounded-[10px] border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${
                    alreadyInEvent
                        ? 'border-transparent bg-[var(--tm-bg-surface-soft)] opacity-65'
                        : selected
                            ? 'border-[var(--tm-gold-sheet-option-active-border,#F2B807)] bg-[var(--tm-gold-sheet-option-active-bg,#FFFDF2)]'
                            : 'border-transparent bg-[var(--tm-bg-surface-soft)]'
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

                {alreadyInEvent ? (
                    <span className="inline-flex h-7 shrink-0 items-center justify-center rounded-full bg-[var(--tm-bg-surface-muted)] px-2.5 text-[length:var(--tm-font-size-badge)] font-medium text-[var(--tm-text-tertiary)]">
                        已添加
                    </span>
                ) : (
                    <span
                        aria-hidden="true"
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                            selected
                                ? 'border-[var(--tm-brand-primary)] bg-[var(--tm-brand-primary)] text-[var(--tm-brand-primary-foreground)]'
                                : 'border-[var(--tm-border-control)] bg-[var(--tm-bg-surface)] text-transparent'
                        }`}
                    >
                        <Check className="h-3 w-3" strokeWidth={3} />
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

    const renderBody = () => (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden" data-record-group-add-body>
            {isSearching ? (
                <section
                    aria-label="小组搜索结果"
                    className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-[var(--tm-space-4)] pb-6 pt-0 space-y-[var(--tm-space-2)] no-scrollbar"
                >
                    {searchResults.length > 0 ? (
                        searchResults.map(candidate => renderCandidateRow(candidate, true))
                    ) : (
                        <div className="flex flex-col items-center px-[var(--tm-space-4)] py-12 text-center">
                            <p className="text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-tertiary)]">
                                无匹配结果
                            </p>
                        </div>
                    )}
                </section>
            ) : (
                <section
                    aria-label="按班级与分组方案追加小组"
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
                                activePlan.groups.map(candidate => renderCandidateRow(candidate, false))
                            ) : (
                                <div className="flex flex-col items-center px-[var(--tm-space-4)] py-12 text-center">
                                    <p className="text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-tertiary)]">
                                        暂无可选小组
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

    const renderFooter = ({
        onCancel,
        onConfirm,
        cancelLabel = '取消',
    }: {
        onCancel: () => void;
        onConfirm: (addedGroups: RecordTarget[]) => void;
        cancelLabel?: string;
    }) => (
        <div className="grid grid-cols-2 gap-3">
            <button
                type="button"
                onClick={onCancel}
                className={`${mobileSheetActionClass} flex items-center justify-center bg-[var(--tm-bg-surface-soft)] font-medium text-[var(--tm-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]`}
            >
                {cancelLabel}
            </button>
            <button
                type="button"
                disabled={selectedGroups.length === 0}
                onClick={() => selectedGroups.length > 0 && onConfirm(selectedGroups)}
                className={`${mobileSheetActionClass} flex items-center justify-center bg-[var(--tm-brand-primary)] font-semibold text-[var(--tm-brand-primary-foreground)] [font-variant-numeric:tabular-nums] disabled:bg-[var(--tm-input-disabled-bg)] disabled:text-[var(--tm-input-disabled-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]`}
            >
                {selectedGroups.length > 0 ? `确定（${selectedGroups.length}个小组）` : '确定'}
            </button>
        </div>
    );

    return { selectedGroups, renderSubHeader, renderBody, renderFooter };
};

const RecordGroupAddSheet: React.FC<RecordGroupAddSheetProps> = ({
    open,
    existingTargets,
    candidates,
    classes,
    currentSpace,
    formatClassReferences,
    onClose,
    onConfirm,
}) => {
    const [sessionKey, setSessionKey] = useState(0);

    useEffect(() => {
        if (open) setSessionKey(prev => prev + 1);
    }, [open]);

    const { renderSubHeader, renderBody, renderFooter } = useGroupAddViewModel({
        existingTargets,
        candidates,
        classes,
        currentSpace,
        formatClassReferences,
        resetKey: open ? `add_grp_${sessionKey}` : undefined,
        enabled: open,
    });

    return (
        <MobileBottomSheet
            open={open}
            title="追加小组"
            size="tall"
            showHandle={false}
            contentInset="none"
            contentLayout="fill"
            flushContentBottom
            sheetClassName="tm-gold-sheet"
            themeVariables={sunlitSheetTheme}
            header={(
                <MobileSunlitSheetHeader
                    title="追加小组"
                    onClose={onClose}
                />
            )}
            subHeader={open ? renderSubHeader() : undefined}
            footer={open ? renderFooter({ onCancel: onClose, onConfirm }) : undefined}
            onClose={onClose}
        >
            {open ? renderBody() : null}
        </MobileBottomSheet>
    );
};

export default RecordGroupAddSheet;
