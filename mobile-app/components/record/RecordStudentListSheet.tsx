import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, ChevronLeft, Plus, X } from 'lucide-react';
import MobileBottomSheet from '../ui/MobileBottomSheet';
import MobileSearchInput from '../ui/MobileSearchInput';
import MobileSunlitSheetHeader from '../ui/MobileSunlitSheetHeader';
import { mobileSheetActionClass } from '../ui/mobileSheetActionStyles';
import { recordHomePageVariables } from '../../styles/teacherMobileTokens';
import {
    formatTargetFullLabel,
    parseTargetDisplay,
    type RecordTarget,
} from '../../domain/teacherRecordLogModel';
import type { TeacherSpaceOption } from '../../domain/teacherSpaceAccess';
import type { ClassInfo } from '../../types';
import { useStudentAddViewModel } from './RecordStudentAddSheet';
import { useStudentSwapViewModel } from './RecordStudentSwapSheet';

const sunlitSheetTheme = recordHomePageVariables as React.CSSProperties;

type ListSheetMode = 'list' | 'swap' | 'add';

export interface RecordStudentListSheetProps {
    open: boolean;
    students: readonly RecordTarget[];
    candidates: readonly RecordTarget[];
    classes?: readonly ClassInfo[];
    currentSpace?: TeacherSpaceOption;
    formatClassReferences?: (value: string) => string;
    allowEmpty?: boolean;
    groupMembers?: readonly RecordTarget[];
    onSetGroupOnly?: () => void;
    onSyncAllGroupMembers?: () => void;
    onClose: () => void;
    onSwapStudent: (currentStudent: RecordTarget, nextStudent: RecordTarget, onConfirmed?: () => void) => void;
    onAddStudents?: (addedStudents: RecordTarget[]) => void;
    onRemoveStudent?: (student: RecordTarget) => void;
}

interface StudentListContentProps {
    students: readonly RecordTarget[];
    candidates: readonly RecordTarget[];
    classes?: readonly ClassInfo[];
    currentSpace?: TeacherSpaceOption;
    formatClassReferences?: (value: string) => string;
    allowEmpty?: boolean;
    groupMembers?: readonly RecordTarget[];
    onSetGroupOnly?: () => void;
    onSyncAllGroupMembers?: () => void;
    initialQuery?: string;
    initialSwapTarget?: RecordTarget | null;
    initialMode?: ListSheetMode;
    onClose: () => void;
    onSwapStudent: (currentStudent: RecordTarget, nextStudent: RecordTarget, onConfirmed?: () => void) => void;
    onAddStudents?: (addedStudents: RecordTarget[]) => void;
    onRemoveStudent?: (student: RecordTarget) => void;
    resetKey?: string;
    enabled?: boolean;
}

const useStudentListSheetModel = ({
    students,
    candidates,
    classes,
    currentSpace,
    formatClassReferences,
    allowEmpty = false,
    groupMembers,
    onSetGroupOnly,
    onSyncAllGroupMembers,
    initialQuery = '',
    initialSwapTarget = null,
    initialMode,
    onClose,
    onSwapStudent,
    onAddStudents,
    onRemoveStudent,
    resetKey,
    enabled = true,
}: StudentListContentProps) => {
    const resolvedInitialMode: ListSheetMode = initialMode ?? (initialSwapTarget ? 'swap' : 'list');
    const [mode, setMode] = useState<ListSheetMode>(resolvedInitialMode);
    const [query, setQuery] = useState(initialQuery);
    const [activeSwapTarget, setActiveSwapTarget] = useState<RecordTarget | null>(initialSwapTarget);
    const [addSessionCounter, setAddSessionCounter] = useState(0);

    useEffect(() => {
        if (!resetKey) return;
        setMode(resolvedInitialMode);
        setQuery(initialQuery);
        setActiveSwapTarget(initialSwapTarget);
    }, [resetKey, resolvedInitialMode, initialQuery, initialSwapTarget]);

    const showListSearch = students.length > 6;
    const trimmedQuery = query.trim().toLowerCase();

    const filteredStudents = useMemo(() => {
        if (!enabled) return [];
        if (!trimmedQuery) return students;
        return students.filter(student => {
            const parsed = parseTargetDisplay(student, formatClassReferences);
            return parsed.primary.toLowerCase().includes(trimmedQuery);
        });
    }, [enabled, students, trimmedQuery, formatClassReferences]);

    const isSwapping = mode === 'swap' && Boolean(activeSwapTarget);
    const isAdding = mode === 'add';
    const swapResetKey = isSwapping ? `${activeSwapTarget?.id ?? ''}:${activeSwapTarget?.name ?? ''}` : undefined;
    const swapViewModel = useStudentSwapViewModel({
        swapTarget: activeSwapTarget,
        existingTargets: students,
        candidates,
        classes,
        currentSpace,
        formatClassReferences,
        resetKey: swapResetKey,
        enabled: enabled && isSwapping,
    });

    const addViewModel = useStudentAddViewModel({
        existingTargets: students,
        candidates,
        preferredGroupMembers: groupMembers,
        classes,
        currentSpace,
        formatClassReferences,
        resetKey: isAdding ? `add_${addSessionCounter}` : undefined,
        enabled: enabled && isAdding,
    });

    const handleCompleteSwap = (nextStudent: RecordTarget) => {
        if (!activeSwapTarget) return;
        onSwapStudent(activeSwapTarget, nextStudent, () => {
            setActiveSwapTarget(null);
            setMode('list');
        });
    };

    const handleCompleteAdd = (addedStudents: RecordTarget[]) => {
        onAddStudents?.(addedStudents);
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
                aria-label="返回全部学生"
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
                    title="替换学生"
                    subtitle={`当前：${formatTargetFullLabel(activeSwapTarget, formatClassReferences)}`}
                    titleContent={renderBackTitle('替换学生')}
                    onClose={onClose}
                />
            );
        }

        if (isAdding) {
            return (
                <MobileSunlitSheetHeader
                    title="追加学生"
                    titleContent={renderBackTitle('追加学生')}
                    onClose={onClose}
                />
            );
        }

        return (
            <MobileSunlitSheetHeader
                title={`全部学生（${students.length}）`}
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
                    placeholder="搜索学生姓名"
                    aria-label="搜索名单内学生姓名"
                    density="compact"
                    appearance="filled"
                    fillTone="soft"
                />
            </div>
        );
    };

    const canRemove = (allowEmpty ? students.length >= 1 : students.length > 1) && Boolean(onRemoveStudent);

    const renderBody = () => {
        if (isSwapping) return swapViewModel.renderBody(handleCompleteSwap);
        if (isAdding) return addViewModel.renderBody();

        return (
            <div
                data-record-student-list-body
                className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-[var(--tm-space-4)] pb-6 pt-0 space-y-[var(--tm-space-2)] no-scrollbar"
            >
                {allowEmpty && students.length > 0 && onSetGroupOnly && (
                    <div className="mb-1 flex items-center justify-between gap-2 rounded-[10px] bg-[var(--tm-bg-surface-soft)] px-3.5 py-2.5">
                        <span className="text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)]">
                            默认同步计入以下学生个人分
                        </span>
                        <button
                            type="button"
                            onClick={onSetGroupOnly}
                            className="shrink-0 rounded-full bg-[var(--tm-bg-surface)] px-2.5 py-1 text-[length:var(--tm-font-size-meta)] font-semibold text-[var(--tm-brand-primary-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                        >
                            仅给小组加分
                        </button>
                    </div>
                )}
                {filteredStudents.length > 0 ? (
                    filteredStudents.map(student => {
                        const parsed = parseTargetDisplay(student, formatClassReferences);
                        const classLabel = (
                            student.className
                                ? (formatClassReferences ? formatClassReferences(student.className) : student.className)
                                : parsed.secondary?.replace(/[()]/g, '') ?? ''
                        ).trim();
                        const fullLabel = formatTargetFullLabel(student, formatClassReferences);

                        return (
                            <div
                                key={`${student.id}-${parsed.primary}-${classLabel}`}
                                data-student-list-row
                                className="flex min-h-[48px] w-full items-center gap-[var(--tm-space-2)] rounded-[10px] bg-[var(--tm-bg-surface-soft)] pl-3.5 pr-2 py-2"
                            >
                                <button
                                    type="button"
                                    onClick={() => {
                                        setActiveSwapTarget(student);
                                        setMode('swap');
                                    }}
                                    aria-label={`替换学生：${fullLabel}`}
                                    className="flex min-w-0 flex-1 items-center justify-between gap-[var(--tm-space-3)] py-0.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                >
                                    <div className="flex min-w-0 flex-1 items-baseline gap-[var(--tm-space-2)]">
                                        <span className="shrink-0 text-[length:var(--tm-font-size-body)] font-semibold leading-5 text-[var(--tm-text-primary)]">
                                            {parsed.primary}
                                        </span>
                                        {classLabel && (
                                            <span className="min-w-0 truncate text-[length:var(--tm-font-size-meta)] font-medium leading-4 text-[var(--tm-text-secondary)]">
                                                {classLabel}
                                            </span>
                                        )}
                                    </div>
                                    <span
                                        data-student-list-swap-icon
                                        aria-hidden="true"
                                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center text-[var(--tm-text-tertiary)]"
                                    >
                                        <ArrowLeftRight className="h-4 w-4" strokeWidth={1.85} />
                                    </span>
                                </button>

                                {canRemove && onRemoveStudent && (
                                    <button
                                        type="button"
                                        onClick={() => onRemoveStudent(student)}
                                        aria-label={`移除学生：${parsed.primary}`}
                                        title="移除"
                                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--tm-text-tertiary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                    >
                                        <X className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
                                    </button>
                                )}
                            </div>
                        );
                    })
                ) : students.length === 0 && allowEmpty ? (
                    <div className="flex flex-col items-center px-[var(--tm-space-4)] py-10 text-center">
                        <p className="text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-secondary)]">
                            当前仅给小组加分，未同步计入学生个人
                        </p>
                        <p className="mt-1 text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-tertiary)]">
                            可一键同步全部组员，或点击下方“追加学生”只勾选部分学生
                        </p>
                        {onSyncAllGroupMembers && (groupMembers?.length ?? 0) > 0 && (
                            <button
                                type="button"
                                onClick={onSyncAllGroupMembers}
                                className="mt-4 inline-flex h-9 items-center justify-center rounded-full bg-[var(--tm-bg-surface-soft)] px-4 text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-brand-primary-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                            >
                                同步全部组员（{groupMembers?.length}人）
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="py-12 text-center text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-tertiary)]">
                        无匹配结果
                    </div>
                )}
            </div>
        );
    };

    const renderFooter = () => {
        if (isAdding) {
            return addViewModel.renderFooter({
                onCancel: () => setMode('list'),
                onConfirm: handleCompleteAdd,
                cancelLabel: '返回',
            });
        }
        if (isSwapping || !onAddStudents) return undefined;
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
                <span>追加学生</span>
            </button>
        );
    };

    return {
        isSwapping,
        isAdding,
        renderHeader,
        renderSubHeader,
        renderBody,
        renderFooter,
    };
};

export const RecordStudentListContent: React.FC<StudentListContentProps> = props => {
    const { renderHeader, renderSubHeader, renderBody, renderFooter } = useStudentListSheetModel(props);
    const footer = renderFooter();
    return (
        <div className="tm-gold-sheet flex h-[560px] flex-col overflow-hidden" style={sunlitSheetTheme}>
            {renderHeader()}
            {renderSubHeader()}
            {renderBody()}
            {footer && (
                <div className="shrink-0 bg-[var(--tm-bg-surface)] px-[var(--tm-space-4)] py-3">
                    {footer}
                </div>
            )}
        </div>
    );
};

/**
 * 多人完整学生名单弹窗（点击卡片「等共N名学生 ›」唤起）：
 * - 展示本次事件全部学生（超过 6 人自动提供名单内姓名搜索），支持整行点击直入同弹窗内「替换学生」视图；
 * - 底部提供「追加学生」主按钮，点击在同弹窗内切入「追加学生」多选视图，确认后自动返回并刷新名单。
 */
const RecordStudentListSheet: React.FC<RecordStudentListSheetProps> = ({
    open,
    students,
    candidates,
    classes,
    currentSpace,
    formatClassReferences,
    allowEmpty,
    groupMembers,
    onSetGroupOnly,
    onSyncAllGroupMembers,
    onClose,
    onSwapStudent,
    onAddStudents,
    onRemoveStudent,
}) => {
    const resetKey = open ? 'open' : undefined;
    const { isSwapping, isAdding, renderHeader, renderSubHeader, renderBody, renderFooter } = useStudentListSheetModel({
        students,
        candidates,
        classes,
        currentSpace,
        formatClassReferences,
        allowEmpty,
        groupMembers,
        onSetGroupOnly,
        onSyncAllGroupMembers,
        onClose,
        onSwapStudent,
        onAddStudents,
        onRemoveStudent,
        resetKey,
        enabled: open,
    });

    return (
        <MobileBottomSheet
            open={open}
            title={isSwapping ? '替换学生' : isAdding ? '追加学生' : `全部学生（${students.length}）`}
            size="tall"
            showHandle={false}
            contentInset="none"
            contentLayout="fill"
            flushContentBottom
            sheetClassName="tm-gold-sheet"
            themeVariables={sunlitSheetTheme}
            header={open ? renderHeader() : undefined}
            subHeader={open ? renderSubHeader() : undefined}
            footer={open ? renderFooter() : undefined}
            onClose={onClose}
        >
            {open ? renderBody() : null}
        </MobileBottomSheet>
    );
};

export default RecordStudentListSheet;
