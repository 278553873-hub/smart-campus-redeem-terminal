import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, ChevronLeft, Plus, X } from 'lucide-react';
import MobileBottomSheet from '../ui/MobileBottomSheet';
import MobileSearchInput from '../ui/MobileSearchInput';
import MobileSunlitSheetHeader from '../ui/MobileSunlitSheetHeader';
import { mobileSheetActionClass } from '../ui/mobileSheetActionStyles';
import { recordHomePageVariables } from '../../styles/teacherMobileTokens';
import {
    formatTargetFullLabel,
    type RecordTarget,
} from '../../domain/teacherRecordLogModel';
import { getTeacherClassDisplayName, type TeacherSpaceOption } from '../../domain/teacherSpaceAccess';
import type { ClassInfo } from '../../types';
import { useClassAddViewModel } from './RecordClassAddSheet';
import {
    inferClassGradeLabel,
    normalizeClassKey,
    useClassSwapViewModel,
} from './RecordClassSwapSheet';

const sunlitSheetTheme = recordHomePageVariables as React.CSSProperties;

export interface RecordClassListSheetProps {
    open: boolean;
    selectedClasses: readonly RecordTarget[];
    candidates: readonly RecordTarget[];
    classes?: readonly ClassInfo[];
    currentSpace?: TeacherSpaceOption;
    formatClassReferences?: (value: string) => string;
    onClose: () => void;
    onSwapClass: (currentClass: RecordTarget, nextClass: RecordTarget, onConfirmed?: () => void) => void;
    onRemoveClass?: (targetClass: RecordTarget) => void;
    onAddClasses?: (addedClasses: RecordTarget[]) => void;
}

type ClassListMode = 'list' | 'swap' | 'add';

/**
 * 多班级事件完整管理弹窗（「全部班级（N）」，与「全部学生（N）」「全部小组（N）」完全对称）：
 * - 超过 6 个班级展示页内搜索框；
 * - 每行展示班级名与年级，点击行在同弹窗切入「替换班级」并配左上角 ‹ 返回；
 * - 右侧 × 触发移除班级二次确认（至少保留 1 个班级）；
 * - 底部通栏「+ 追加班级」在同弹窗切入「追加班级」多选视图。
 */
const RecordClassListSheet: React.FC<RecordClassListSheetProps> = ({
    open,
    selectedClasses,
    candidates,
    classes = [],
    currentSpace,
    formatClassReferences,
    onClose,
    onSwapClass,
    onRemoveClass,
    onAddClasses,
}) => {
    const [mode, setMode] = useState<ClassListMode>('list');
    const [query, setQuery] = useState('');
    const [activeSwapTarget, setActiveSwapTarget] = useState<RecordTarget | null>(null);
    const [addSessionCounter, setAddSessionCounter] = useState(0);

    useEffect(() => {
        if (!open) return;
        setMode('list');
        setQuery('');
        setActiveSwapTarget(null);
    }, [open]);

    const classInfoById = useMemo(() => {
        const map = new Map<string, ClassInfo>();
        for (const cls of classes) map.set(cls.id, cls);
        return map;
    }, [classes]);

    const classInfoByKey = useMemo(() => {
        const map = new Map<string, ClassInfo>();
        for (const cls of classes) {
            map.set(normalizeClassKey(cls.name), cls);
            if (currentSpace) {
                map.set(normalizeClassKey(getTeacherClassDisplayName(cls, currentSpace)), cls);
            }
        }
        return map;
    }, [classes, currentSpace]);

    const getGradeLabel = (target: RecordTarget): string => {
        const matched = classInfoById.get(target.id) ?? classInfoByKey.get(normalizeClassKey(target.name));
        return matched?.gradeLevel || inferClassGradeLabel(target.name);
    };

    const showListSearch = selectedClasses.length > 6;
    const trimmedQuery = query.trim().toLowerCase();

    const filteredClasses = useMemo(() => {
        if (!trimmedQuery) return selectedClasses;
        return selectedClasses.filter(cls => {
            const displayName = formatTargetFullLabel(cls, formatClassReferences).toLowerCase();
            const grade = getGradeLabel(cls).toLowerCase();
            return displayName.includes(trimmedQuery) || grade.includes(trimmedQuery);
        });
    }, [selectedClasses, trimmedQuery, formatClassReferences, classInfoById, classInfoByKey]);

    const isSwapping = mode === 'swap' && Boolean(activeSwapTarget);
    const isAdding = mode === 'add';

    const swapViewModel = useClassSwapViewModel({
        swapTarget: activeSwapTarget,
        existingTargets: selectedClasses,
        candidates,
        classes,
        currentSpace,
        formatClassReferences,
        resetKey: isSwapping ? `${activeSwapTarget?.id ?? ''}:${activeSwapTarget?.name ?? ''}` : undefined,
        enabled: open && isSwapping,
    });

    const addViewModel = useClassAddViewModel({
        existingTargets: selectedClasses,
        candidates,
        classes,
        currentSpace,
        formatClassReferences,
        resetKey: isAdding ? `list-add-classes-${addSessionCounter}` : undefined,
        enabled: open && isAdding,
    });

    const handleCompleteSwap = (nextClass: RecordTarget) => {
        if (!activeSwapTarget) return;
        onSwapClass(activeSwapTarget, nextClass, () => {
            setActiveSwapTarget(null);
            setMode('list');
        });
    };

    const handleCompleteAdd = (addedClasses: RecordTarget[]) => {
        onAddClasses?.(addedClasses);
        setMode('list');
    };

    const renderBackTitle = (label: string) => (
        <div className="flex items-center gap-1">
            <button
                type="button"
                onClick={() => {
                    setActiveSwapTarget(null);
                    setMode('list');
                }}
                aria-label="返回全部班级"
                className="-ml-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--tm-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
            >
                <ChevronLeft className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
            </button>
            <h2 className="tm-gold-sheet-title truncate">{label}</h2>
        </div>
    );

    const renderHeader = () => {
        if (isSwapping && activeSwapTarget) {
            return (
                <MobileSunlitSheetHeader
                    title="替换班级"
                    subtitle={`当前：${formatTargetFullLabel(activeSwapTarget, formatClassReferences)}`}
                    titleContent={renderBackTitle('替换班级')}
                    onClose={onClose}
                />
            );
        }

        if (isAdding) {
            return (
                <MobileSunlitSheetHeader
                    title="追加班级"
                    titleContent={renderBackTitle('追加班级')}
                    onClose={onClose}
                />
            );
        }

        return (
            <MobileSunlitSheetHeader
                title={`全部班级（${selectedClasses.length}）`}
                onClose={onClose}
            />
        );
    };

    const renderSubHeader = () => {
        if (isSwapping) return swapViewModel.renderSubHeader();
        if (isAdding) return addViewModel.renderSubHeader();
        if (!showListSearch) return undefined;
        return (
            <div className="bg-[var(--tm-bg-surface)] px-[var(--tm-space-4)] pb-[var(--tm-space-3)] pt-[var(--tm-space-1)]">
                <MobileSearchInput
                    value={query}
                    onChange={event => setQuery(event.target.value)}
                    placeholder="搜索年级或班级名称"
                    aria-label="搜索名单内班级"
                    density="compact"
                    appearance="filled"
                    fillTone="soft"
                />
            </div>
        );
    };

    const canRemove = selectedClasses.length > 1 && Boolean(onRemoveClass);

    const renderBody = () => {
        if (isSwapping) return swapViewModel.renderBody(handleCompleteSwap);
        if (isAdding) return addViewModel.renderBody();

        return (
            <div
                data-record-class-list-body
                className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-[var(--tm-space-4)] pb-6 pt-0 space-y-[var(--tm-space-2)] no-scrollbar"
            >
                {filteredClasses.length > 0 ? (
                    filteredClasses.map(cls => {
                        const displayName = formatTargetFullLabel(cls, formatClassReferences);
                        const gradeLabel = getGradeLabel(cls);
                        const showGrade = gradeLabel && gradeLabel !== '其他年级' && !displayName.includes(gradeLabel);

                        return (
                            <div
                                key={`${cls.id}-${displayName}`}
                                data-class-list-row
                                className="flex min-h-[48px] w-full items-center gap-[var(--tm-space-2)] rounded-[10px] bg-[var(--tm-bg-surface-soft)] pl-3.5 pr-2 py-2"
                            >
                                <button
                                    type="button"
                                    onClick={() => {
                                        setActiveSwapTarget(cls);
                                        setMode('swap');
                                    }}
                                    aria-label={`替换班级：${displayName}`}
                                    className="flex min-w-0 flex-1 items-center justify-between gap-[var(--tm-space-3)] py-0.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                >
                                    <div className="flex min-w-0 flex-1 items-baseline gap-[var(--tm-space-2)]">
                                        <span className="truncate text-[length:var(--tm-font-size-body)] font-semibold leading-5 text-[var(--tm-text-primary)]">
                                            {displayName}
                                        </span>
                                        {showGrade && (
                                            <span className="shrink-0 text-[length:var(--tm-font-size-meta)] font-medium leading-4 text-[var(--tm-text-secondary)]">
                                                {gradeLabel}
                                            </span>
                                        )}
                                    </div>
                                    <span
                                        aria-hidden="true"
                                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center text-[var(--tm-text-tertiary)]"
                                    >
                                        <ArrowLeftRight className="h-4 w-4" strokeWidth={1.85} />
                                    </span>
                                </button>

                                {canRemove && (
                                    <button
                                        type="button"
                                        onClick={() => onRemoveClass?.(cls)}
                                        aria-label={`移除班级：${displayName}`}
                                        title="移除"
                                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--tm-text-tertiary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                    >
                                        <X className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                                    </button>
                                )}
                            </div>
                        );
                    })
                ) : (
                    <div className="flex flex-col items-center px-[var(--tm-space-4)] py-12 text-center">
                        <p className="text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-tertiary)]">
                            无匹配结果
                        </p>
                    </div>
                )}
            </div>
        );
    };

    const renderFooter = () => {
        if (isSwapping) return undefined;
        if (isAdding) {
            return addViewModel.renderFooter({
                onCancel: () => setMode('list'),
                onConfirm: handleCompleteAdd,
                cancelLabel: '返回',
            });
        }
        if (!onAddClasses) return undefined;

        return (
            <button
                type="button"
                onClick={() => {
                    setAddSessionCounter(prev => prev + 1);
                    setMode('add');
                }}
                className={`${mobileSheetActionClass} flex w-full items-center justify-center gap-1.5 bg-[var(--tm-brand-primary)] font-semibold text-[var(--tm-brand-primary-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]`}
            >
                <Plus className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
                <span>追加班级</span>
            </button>
        );
    };

    const sheetTitle = isSwapping
        ? '替换班级'
        : isAdding
            ? '追加班级'
            : `全部班级（${selectedClasses.length}）`;

    return (
        <MobileBottomSheet
            open={open}
            title={sheetTitle}
            size="tall"
            showHandle={false}
            contentInset="none"
            contentLayout="fill"
            flushContentBottom
            sheetClassName="tm-gold-sheet"
            themeVariables={sunlitSheetTheme}
            header={renderHeader()}
            subHeader={open ? renderSubHeader() : undefined}
            footer={open ? renderFooter() : undefined}
            onClose={onClose}
        >
            {open ? renderBody() : null}
        </MobileBottomSheet>
    );
};

export default RecordClassListSheet;
