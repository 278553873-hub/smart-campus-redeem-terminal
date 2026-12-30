import React, { useEffect, useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import MobileBottomSheet from '../ui/MobileBottomSheet';
import MobileSearchInput from '../ui/MobileSearchInput';
import MobileSunlitSheetHeader from '../ui/MobileSunlitSheetHeader';
import { mobileSheetActionClass } from '../ui/mobileSheetActionStyles';
import { recordHomePageVariables } from '../../styles/teacherMobileTokens';
import type { RecordTarget } from '../../domain/teacherRecordLogModel';
import type { TeacherSpaceOption } from '../../domain/teacherSpaceAccess';
import type { ClassInfo } from '../../types';
import {
    buildClassGradeBuckets,
    inferClassGradeLabel,
    isSameClassTarget,
} from './RecordClassSwapSheet';

const sunlitSheetTheme = recordHomePageVariables as React.CSSProperties;

export interface RecordClassAddSheetProps {
    open: boolean;
    existingTargets: readonly RecordTarget[];
    candidates: readonly RecordTarget[];
    classes?: readonly ClassInfo[];
    currentSpace?: TeacherSpaceOption;
    formatClassReferences?: (value: string) => string;
    onClose: () => void;
    onConfirm: (addedClasses: RecordTarget[]) => void;
}

interface ClassAddViewModelOptions {
    existingTargets: readonly RecordTarget[];
    candidates: readonly RecordTarget[];
    classes?: readonly ClassInfo[];
    currentSpace?: TeacherSpaceOption;
    formatClassReferences?: (value: string) => string;
    resetKey?: string;
    enabled?: boolean;
}

export const useClassAddViewModel = ({
    existingTargets,
    candidates,
    classes = [],
    currentSpace,
    formatClassReferences,
    resetKey,
    enabled = true,
}: ClassAddViewModelOptions) => {
    const [query, setQuery] = useState('');
    const [selectedClasses, setSelectedClasses] = useState<RecordTarget[]>([]);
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
                getDisplayName: (target: RecordTarget) => target.name,
            }),
        [enabled, candidates, classes, currentSpace, formatClassReferences],
    );

    const defaultGrade = useMemo(() => {
        const firstExisting = existingTargets[0];
        if (firstExisting) {
            const matched = getGradeForTarget(firstExisting);
            if (gradeBuckets.some(bucket => bucket.gradeLabel === matched)) {
                return matched;
            }
        }
        return gradeBuckets[0]?.gradeLabel ?? '';
    }, [existingTargets, gradeBuckets, getGradeForTarget]);

    useEffect(() => {
        if (!resetKey) return;
        setQuery('');
        setSelectedClasses([]);
        setActiveGrade(defaultGrade);
    }, [resetKey, defaultGrade]);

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

    const toggleCandidate = (candidate: RecordTarget) => {
        setSelectedClasses(prev => (
            prev.some(item => isSameClassTarget(item, candidate))
                ? prev.filter(item => !isSameClassTarget(item, candidate))
                : [...prev, candidate]
        ));
    };

    const renderCandidateRow = (candidate: RecordTarget, showGradeLabel: boolean) => {
        const displayName = getDisplayName(candidate);
        const gradeLabel = getGradeForTarget(candidate);
        const alreadyInEvent = existingTargets.some(item => isSameClassTarget(item, candidate));
        const selected = !alreadyInEvent && selectedClasses.some(item => isSameClassTarget(item, candidate));
        const showInlineGrade = showGradeLabel && gradeLabel && gradeLabel !== '其他年级' && !displayName.includes(gradeLabel);

        return (
            <button
                key={`${candidate.id}-${displayName}`}
                type="button"
                disabled={alreadyInEvent}
                aria-pressed={!alreadyInEvent ? selected : undefined}
                onClick={() => !alreadyInEvent && toggleCandidate(candidate)}
                aria-label={
                    alreadyInEvent
                        ? `${displayName}，已添加`
                        : selected
                            ? `取消勾选 ${displayName}`
                            : `勾选追加 ${displayName}`
                }
                className={`flex min-h-[48px] w-full items-center justify-between gap-[var(--tm-space-3)] rounded-[10px] border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${
                    alreadyInEvent
                        ? 'border-transparent bg-[var(--tm-bg-surface-soft)] opacity-65'
                        : selected
                            ? 'border-[var(--tm-gold-sheet-option-active-border,#F2B807)] bg-[var(--tm-gold-sheet-option-active-bg,#FFFDF2)]'
                            : 'border-transparent bg-[var(--tm-bg-surface-soft)]'
                }`}
            >
                <div className="flex min-w-0 flex-1 items-baseline gap-[var(--tm-space-2)]">
                    <span className="truncate text-[length:var(--tm-font-size-body)] font-semibold leading-5 text-[var(--tm-text-primary)]">
                        {displayName}
                    </span>
                    {showInlineGrade && (
                        <span className="shrink-0 text-[length:var(--tm-font-size-meta)] font-medium leading-4 text-[var(--tm-text-secondary)]">
                            {gradeLabel}
                        </span>
                    )}
                </div>

                {alreadyInEvent ? (
                    <span className="shrink-0 whitespace-nowrap text-[length:var(--tm-font-size-meta)] font-medium leading-4 text-[var(--tm-text-tertiary)]">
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
                placeholder="搜索年级或班级名称"
                aria-label="搜索年级或班级名称"
                density="compact"
                appearance="filled"
                fillTone="soft"
            />
        </div>
    );

    const hasMultipleGrades = gradeBuckets.length > 1;

    const renderBody = () => (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden" data-record-class-add-body>
            {isSearching ? (
                <section
                    aria-label="班级搜索结果"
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
                    aria-label="按年级追加班级"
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
                                renderCandidateRow(candidate, false),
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

    const renderFooter = ({
        onCancel,
        onConfirm,
        cancelLabel = '取消',
    }: {
        onCancel: () => void;
        onConfirm: (addedClasses: RecordTarget[]) => void;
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
                disabled={selectedClasses.length === 0}
                onClick={() => selectedClasses.length > 0 && onConfirm(selectedClasses)}
                className={`${mobileSheetActionClass} flex items-center justify-center bg-[var(--tm-brand-primary)] font-semibold text-[var(--tm-brand-primary-foreground)] [font-variant-numeric:tabular-nums] disabled:bg-[var(--tm-input-disabled-bg)] disabled:text-[var(--tm-input-disabled-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]`}
            >
                {selectedClasses.length > 0 ? `确定（${selectedClasses.length}个班级）` : '确定'}
            </button>
        </div>
    );

    return { selectedClasses, renderSubHeader, renderBody, renderFooter };
};

/**
 * 独立「追加班级 / 选择班级」多选弹窗（与「替换班级 · 按年级选」同构）：
 * - 顶部胶囊搜索框（搜索年级或班级名称）；
 * - 下方左右分栏（左年级导航不显示数量 + 右班级列表圆圈多选），事件内已有班级置灰标「已添加」；
 * - 底部确认按钮实时展示累计跨年级已选数量「确定（N个班级）」。
 */
const RecordClassAddSheet: React.FC<RecordClassAddSheetProps> = ({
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

    const { renderSubHeader, renderBody, renderFooter } = useClassAddViewModel({
        existingTargets,
        candidates,
        classes,
        currentSpace,
        formatClassReferences,
        resetKey: open ? `add-classes-${sessionKey}` : undefined,
        enabled: open,
    });

    const title = existingTargets.length === 0 ? '选择班级' : '追加班级';

    return (
        <MobileBottomSheet
            open={open}
            title={title}
            size="tall"
            showHandle={false}
            contentInset="none"
            contentLayout="fill"
            flushContentBottom
            sheetClassName="tm-gold-sheet"
            themeVariables={sunlitSheetTheme}
            header={(
                <MobileSunlitSheetHeader
                    title={title}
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

export default RecordClassAddSheet;
