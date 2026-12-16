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
import type { TeacherSpaceOption } from '../../domain/teacherSpaceAccess';
import type { ClassInfo } from '../../types';
import { useGroupAddViewModel } from './RecordGroupAddSheet';
import { formatGroupMembersPreview, useGroupSwapViewModel } from './RecordGroupSwapSheet';

const sunlitSheetTheme = recordHomePageVariables as React.CSSProperties;

type GroupListSheetMode = 'list' | 'swap' | 'add';

export interface RecordGroupListSheetProps {
    open: boolean;
    groups: readonly RecordTarget[];
    candidates: readonly RecordTarget[];
    classes?: readonly ClassInfo[];
    currentSpace?: TeacherSpaceOption;
    formatClassReferences?: (value: string) => string;
    onClose: () => void;
    onSwapGroup: (currentGroup: RecordTarget, nextGroup: RecordTarget, onConfirmed?: () => void) => void;
    onAddGroups?: (addedGroups: RecordTarget[]) => void;
    onRemoveGroup?: (group: RecordTarget) => void;
}

const RecordGroupListSheet: React.FC<RecordGroupListSheetProps> = ({
    open,
    groups,
    candidates,
    classes,
    currentSpace,
    formatClassReferences,
    onClose,
    onSwapGroup,
    onAddGroups,
    onRemoveGroup,
}) => {
    const [mode, setMode] = useState<GroupListSheetMode>('list');
    const [query, setQuery] = useState('');
    const [activeSwapTarget, setActiveSwapTarget] = useState<RecordTarget | null>(null);
    const [addSessionCounter, setAddSessionCounter] = useState(0);

    useEffect(() => {
        if (!open) return;
        setMode('list');
        setQuery('');
        setActiveSwapTarget(null);
    }, [open]);

    const showListSearch = groups.length > 6;
    const trimmedQuery = query.trim().toLowerCase();

    const filteredGroups = useMemo(() => {
        if (!open) return [];
        if (!trimmedQuery) return groups;
        return groups.filter(group => group.name.toLowerCase().includes(trimmedQuery));
    }, [open, groups, trimmedQuery]);

    const isSwapping = mode === 'swap' && Boolean(activeSwapTarget);
    const isAdding = mode === 'add';

    const swapViewModel = useGroupSwapViewModel({
        swapTarget: activeSwapTarget,
        existingTargets: groups,
        candidates,
        classes,
        currentSpace,
        formatClassReferences,
        resetKey: isSwapping ? `${activeSwapTarget?.id ?? ''}:${activeSwapTarget?.name ?? ''}` : undefined,
        enabled: open && isSwapping,
    });

    const addViewModel = useGroupAddViewModel({
        existingTargets: groups,
        candidates,
        classes,
        currentSpace,
        formatClassReferences,
        resetKey: isAdding ? `grp_add_${addSessionCounter}` : undefined,
        enabled: open && isAdding,
    });

    const handleCompleteSwap = (nextGroup: RecordTarget) => {
        if (!activeSwapTarget) return;
        onSwapGroup(activeSwapTarget, nextGroup, () => {
            setActiveSwapTarget(null);
            setMode('list');
        });
    };

    const handleCompleteAdd = (addedGroups: RecordTarget[]) => {
        onAddGroups?.(addedGroups);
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
                aria-label="返回全部小组"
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
                    title="替换小组"
                    subtitle={`当前：${[formatTargetFullLabel(activeSwapTarget, formatClassReferences), activeSwapTarget.group?.planName].filter(Boolean).join(' · ')}`}
                    titleContent={renderBackTitle('替换小组')}
                    onClose={onClose}
                />
            );
        }

        if (isAdding) {
            return (
                <MobileSunlitSheetHeader
                    title="追加小组"
                    titleContent={renderBackTitle('追加小组')}
                    onClose={onClose}
                />
            );
        }

        return (
            <MobileSunlitSheetHeader
                title={`全部小组（${groups.length}）`}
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
                    placeholder="搜索小组名称"
                    aria-label="搜索名单内小组名称"
                    density="compact"
                    appearance="filled"
                    fillTone="soft"
                />
            </div>
        );
    };

    const canRemove = groups.length > 1 && Boolean(onRemoveGroup);

    const renderBody = () => {
        if (isSwapping) return swapViewModel.renderBody(handleCompleteSwap);
        if (isAdding) return addViewModel.renderBody();

        return (
            <div
                data-record-group-list-body
                className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-[var(--tm-space-4)] pb-6 pt-0 space-y-[var(--tm-space-2)] no-scrollbar"
            >
                {filteredGroups.length > 0 ? (
                    filteredGroups.map(group => {
                        const classLabel = group.className
                            ? (formatClassReferences ? formatClassReferences(group.className) : group.className)
                            : '';
                        const meta = [classLabel, group.group?.planName].filter(Boolean).join(' · ');
                        const membersPreview = formatGroupMembersPreview(group);

                        return (
                            <div
                                key={`${group.id}-${group.group?.planId ?? ''}`}
                                data-group-list-row
                                className="flex min-h-[54px] w-full items-center gap-[var(--tm-space-2)] rounded-[10px] bg-[var(--tm-bg-surface-soft)] pl-3.5 pr-2 py-2"
                            >
                                <button
                                    type="button"
                                    onClick={() => {
                                        setActiveSwapTarget(group);
                                        setMode('swap');
                                    }}
                                    aria-label={`替换小组：${group.name}`}
                                    className="flex min-w-0 flex-1 items-center justify-between gap-[var(--tm-space-3)] py-0.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                >
                                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                                        <span className="truncate text-[length:var(--tm-font-size-body)] font-semibold leading-5 text-[var(--tm-text-primary)]">
                                            {group.name}
                                        </span>
                                        <span className="truncate text-[length:var(--tm-font-size-meta)] font-medium leading-4 text-[var(--tm-text-secondary)]">
                                            {[meta, membersPreview].filter(Boolean).join(' · ')}
                                        </span>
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
                                        onClick={() => onRemoveGroup?.(group)}
                                        aria-label={`移除小组：${group.name}`}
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
                            未找到匹配小组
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
        if (!onAddGroups) return undefined;

        return (
            <button
                type="button"
                onClick={() => {
                    setAddSessionCounter(prev => prev + 1);
                    setMode('add');
                }}
                className={`${mobileSheetActionClass} flex w-full items-center justify-center gap-1.5 bg-[var(--tm-brand-primary)] font-semibold text-[var(--tm-brand-primary-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]`}
            >
                <Plus className="h-4 w-4" strokeWidth={2.3} aria-hidden="true" />
                <span>追加小组</span>
            </button>
        );
    };

    return (
        <MobileBottomSheet
            open={open}
            title={isSwapping ? '替换小组' : isAdding ? '追加小组' : `全部小组（${groups.length}）`}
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

export default RecordGroupListSheet;
