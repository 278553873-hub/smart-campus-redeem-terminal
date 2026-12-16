import React, { useEffect, useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import MobileBottomSheet from '../ui/MobileBottomSheet';
import MobileSunlitSheetHeader from '../ui/MobileSunlitSheetHeader';
import { mobileSheetActionClass } from '../ui/mobileSheetActionStyles';
import { recordHomePageVariables } from '../../styles/teacherMobileTokens';
import {
    getGroupMembersFromTargets,
    type RecordTarget,
} from '../../domain/teacherRecordLogModel';

const sunlitSheetTheme = recordHomePageVariables as React.CSSProperties;

export interface RecordGroupMemberSyncSheetProps {
    open: boolean;
    groups: readonly RecordTarget[];
    selectedStudents: readonly RecordTarget[];
    studentPool?: readonly RecordTarget[];
    formatClassReferences?: (value: string) => string;
    onClose: () => void;
    onConfirm: (nextSelectedStudents: RecordTarget[]) => void;
}

const RecordGroupMemberSyncSheet: React.FC<RecordGroupMemberSyncSheetProps> = ({
    open,
    groups,
    selectedStudents,
    studentPool = [],
    formatClassReferences,
    onClose,
    onConfirm,
}) => {
    const allGroupMembers = useMemo(
        () => getGroupMembersFromTargets(groups, studentPool),
        [groups, studentPool],
    );

    const [selectedIds, setSelectedIds] = useState<string[]>([]);

    useEffect(() => {
        if (!open) return;
        const memberIdSet = new Set(allGroupMembers.map(member => member.id));
        setSelectedIds(
            selectedStudents
                .map(student => student.id)
                .filter(id => memberIdSet.has(id)),
        );
    }, [open, allGroupMembers, selectedStudents]);

    const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
    const allSelected = allGroupMembers.length > 0 && selectedIds.length === allGroupMembers.length;
    const noneSelected = selectedIds.length === 0;

    const toggleMember = (memberId: string) => {
        setSelectedIds(prev => (
            prev.includes(memberId)
                ? prev.filter(id => id !== memberId)
                : [...prev, memberId]
        ));
    };

    const handleSelectAll = () => {
        setSelectedIds(allGroupMembers.map(member => member.id));
    };

    const handleClearAll = () => {
        setSelectedIds([]);
    };

    const handleSave = () => {
        const nextStudents = allGroupMembers.filter(member => selectedSet.has(member.id));
        onConfirm(nextStudents);
    };

    const groupSections = useMemo(() => {
        if (groups.length <= 1) {
            return [{ key: groups[0]?.id ?? 'single', title: '', members: allGroupMembers }];
        }
        const memberById = new Map(allGroupMembers.map(member => [member.id, member]));
        return groups.map(groupTarget => {
            const ids = groupTarget.group?.memberIds ?? [];
            const members = ids
                .map(id => memberById.get(id))
                .filter((item): item is RecordTarget => Boolean(item));
            const classLabel = groupTarget.className
                ? (formatClassReferences ? formatClassReferences(groupTarget.className) : groupTarget.className)
                : '';
            const title = [groupTarget.name, classLabel].filter(Boolean).join(' · ');
            return {
                key: `${groupTarget.id}-${groupTarget.group?.planId ?? ''}`,
                title,
                members,
            };
        });
    }, [groups, allGroupMembers, formatClassReferences]);

    return (
        <MobileBottomSheet
            open={open}
            title="选择成员"
            size="tall"
            showHandle={false}
            contentInset="none"
            contentLayout="fill"
            flushContentBottom
            sheetClassName="tm-gold-sheet"
            themeVariables={sunlitSheetTheme}
            header={(
                <MobileSunlitSheetHeader
                    title="选择成员"
                    onClose={onClose}
                />
            )}
            subHeader={(
                <div className="flex items-center justify-between gap-2 bg-[var(--tm-bg-surface)] px-[var(--tm-space-4)] pb-[var(--tm-space-3)] pt-[var(--tm-space-1)]">
                    <span className="text-[length:var(--tm-font-size-meta)] font-semibold text-[var(--tm-text-secondary)]">
                        已选 <span className="tm-numeral text-[var(--tm-text-primary)]">{selectedIds.length}</span>/{allGroupMembers.length}
                    </span>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            disabled={allSelected}
                            onClick={handleSelectAll}
                            className="inline-flex h-7 items-center rounded-full bg-[var(--tm-bg-surface-soft)] px-3 text-[length:var(--tm-font-size-meta)] font-semibold text-[var(--tm-brand-primary-strong)] disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                        >
                            全选
                        </button>
                        <button
                            type="button"
                            disabled={noneSelected}
                            onClick={handleClearAll}
                            className="inline-flex h-7 items-center rounded-full bg-[var(--tm-bg-surface-soft)] px-3 text-[length:var(--tm-font-size-meta)] font-semibold text-[var(--tm-text-secondary)] disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                        >
                            清空
                        </button>
                    </div>
                </div>
            )}
            footer={(
                <div className="grid grid-cols-2 gap-3">
                    <button
                        type="button"
                        onClick={onClose}
                        className={`${mobileSheetActionClass} flex items-center justify-center bg-[var(--tm-bg-surface-soft)] font-medium text-[var(--tm-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]`}
                    >
                        取消
                    </button>
                    <button
                        type="button"
                        onClick={handleSave}
                        className={`${mobileSheetActionClass} flex items-center justify-center bg-[var(--tm-brand-primary)] font-semibold text-[var(--tm-brand-primary-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]`}
                    >
                        {noneSelected ? '确定（仅小组）' : `确定（${selectedIds.length}）`}
                    </button>
                </div>
            )}
            onClose={onClose}
        >
            <div
                data-record-group-member-sync-body
                className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-[var(--tm-space-4)] pb-6 pt-0 space-y-[var(--tm-space-3)] no-scrollbar"
            >
                {allGroupMembers.length > 0 ? (
                    groupSections.map(section => (
                        <div key={section.key} className="space-y-[var(--tm-space-2)]">
                            {section.title && (
                                <p className="pt-1 text-[length:var(--tm-font-size-meta)] font-semibold text-[var(--tm-text-secondary)]">
                                    {section.title}
                                </p>
                            )}
                            {section.members.map(member => {
                                const checked = selectedSet.has(member.id);
                                const classLabel = member.className
                                    ? (formatClassReferences ? formatClassReferences(member.className) : member.className)
                                    : '';
                                return (
                                    <button
                                        key={`${section.key}-${member.id}`}
                                        type="button"
                                        aria-pressed={checked}
                                        onClick={() => toggleMember(member.id)}
                                        aria-label={checked ? `取消同步给 ${member.name}` : `同步给 ${member.name}`}
                                        className={`flex min-h-[48px] w-full items-center justify-between gap-[var(--tm-space-3)] rounded-[10px] border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${
                                            checked
                                                ? 'border-[var(--tm-gold-sheet-option-active-border,#F2B807)] bg-[var(--tm-gold-sheet-option-active-bg,#FFFDF2)]'
                                                : 'border-transparent bg-[var(--tm-bg-surface-soft)]'
                                        }`}
                                    >
                                        <div className="flex min-w-0 flex-1 items-baseline gap-[var(--tm-space-2)]">
                                            <span className="shrink-0 text-[length:var(--tm-font-size-body)] font-semibold leading-5 text-[var(--tm-text-primary)]">
                                                {member.name}
                                            </span>
                                            {classLabel && (
                                                <span className="min-w-0 truncate text-[length:var(--tm-font-size-meta)] font-medium leading-4 text-[var(--tm-text-secondary)]">
                                                    {classLabel}
                                                </span>
                                            )}
                                        </div>
                                        <span
                                            aria-hidden="true"
                                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                                                checked
                                                    ? 'border-[var(--tm-brand-primary)] bg-[var(--tm-brand-primary)] text-[var(--tm-brand-primary-foreground)]'
                                                    : 'border-[var(--tm-border-control)] bg-[var(--tm-bg-surface)] text-transparent'
                                            }`}
                                        >
                                            <Check className="h-3 w-3" strokeWidth={3} />
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    ))
                ) : (
                    <div className="py-12 text-center text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-tertiary)]">
                        当前小组暂无成员
                    </div>
                )}
            </div>
        </MobileBottomSheet>
    );
};

export default RecordGroupMemberSyncSheet;
