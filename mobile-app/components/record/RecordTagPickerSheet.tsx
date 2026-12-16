import React, { useEffect, useMemo, useState } from 'react';
import { Check, Tag } from 'lucide-react';
import {
    getEnabledRecordTags,
    getRecordTagColorStyle,
    normalizeRecordTagIds,
    sortSchoolRecordTags,
    toggleRecordTagId,
    type SchoolRecordTag,
} from '../../../shared/recordTags';
import MobileBottomSheet from '../ui/MobileBottomSheet';
import MobileSunlitSheetHeader from '../ui/MobileSunlitSheetHeader';
import { recordHomePageVariables } from '../../styles/teacherMobileTokens';

const sunlitSheetTheme = recordHomePageVariables as React.CSSProperties;

interface RecordTagPickerSheetProps {
    open: boolean;
    allTags: readonly SchoolRecordTag[];
    selectedTagIds: readonly string[];
    onConfirm: (nextTagIds: string[]) => void;
    onClose: () => void;
    title?: string;
}

interface RecordTagPickerContentProps {
    allTags: readonly SchoolRecordTag[];
    draftIds: readonly string[];
    onToggle: (tagId: string) => void;
}

export const RecordTagPickerContent: React.FC<RecordTagPickerContentProps> = ({
    allTags,
    draftIds,
    onToggle,
}) => {
    const enabledTags = useMemo(() => getEnabledRecordTags(allTags), [allTags]);
    const disabledSelectedTags = useMemo(() => {
        const selectedSet = new Set(draftIds);
        return sortSchoolRecordTags(allTags).filter(tag => tag.status === 'disabled' && selectedSet.has(tag.id));
    }, [allTags, draftIds]);

    return (
        <div className="px-4 pb-4 pt-3">
            {enabledTags.length === 0 && disabledSelectedTags.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--tm-bg-surface-soft)] text-[var(--tm-text-tertiary)]">
                        <Tag className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <p className="mt-2.5 text-[14px] font-semibold text-[var(--tm-text-primary)]">暂无可用标签</p>
                    <p className="mt-1 text-[12px] font-medium text-[var(--tm-text-secondary)]">
                        请在「我的 → 记录标签」中启用或新建学校标签
                    </p>
                </div>
            ) : (
                <div className="space-y-4">
                    <p className="text-[12px] font-medium text-[var(--tm-text-secondary)]">
                        可多选标签，手动标记后将同步用于班级报告与 AI 助理查询
                    </p>

                    {enabledTags.length > 0 && (
                        <div className="flex flex-wrap gap-2.5" role="group" aria-label="学校可用记录标签">
                            {enabledTags.map(tag => {
                                const active = draftIds.includes(tag.id);
                                const palette = getRecordTagColorStyle(tag.color);
                                return (
                                    <button
                                        key={tag.id}
                                        type="button"
                                        role="checkbox"
                                        aria-checked={active}
                                        onClick={() => onToggle(tag.id)}
                                        style={active
                                            ? {
                                                backgroundColor: palette.activeBg,
                                                color: palette.activeText,
                                                borderColor: 'transparent',
                                            }
                                            : {
                                                backgroundColor: 'var(--tm-bg-surface-soft, #F3F6FA)',
                                                color: 'var(--tm-text-primary, #262D34)',
                                                borderColor: 'transparent',
                                            }}
                                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold transition-colors active:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                    >
                                        {active ? (
                                            <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} aria-hidden="true" />
                                        ) : (
                                            <span
                                                className="h-2 w-2 shrink-0 rounded-full"
                                                style={{ backgroundColor: palette.dot }}
                                                aria-hidden="true"
                                            />
                                        )}
                                        <span>{tag.name}</span>
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    {disabledSelectedTags.length > 0 && (
                        <div className="space-y-2 border-t border-[var(--tm-border-subtle)] pt-3">
                            <p className="text-[12px] font-medium text-[var(--tm-text-tertiary)]">
                                历史已选（学校已停用，点按可取消）
                            </p>
                            <div className="flex flex-wrap gap-2">
                                {disabledSelectedTags.map(tag => (
                                    <button
                                        key={tag.id}
                                        type="button"
                                        role="checkbox"
                                        aria-checked={true}
                                        onClick={() => onToggle(tag.id)}
                                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[var(--tm-bg-surface-soft)] px-3 text-[12px] font-semibold text-[var(--tm-text-secondary)] active:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                    >
                                        <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                                        <span>{tag.name}</span>
                                        <span className="text-[11px] font-medium text-[var(--tm-text-tertiary)]">已停用</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

/**
 * 轻量多选记录标签抽屉：
 * - 零拦截、无必填表单，点选即切换，支持多选；
 * - 仅展示启用中的标签；若历史记录已带某已停用标签，保留展示允许取消。
 */
const RecordTagPickerSheet: React.FC<RecordTagPickerSheetProps> = ({
    open,
    allTags,
    selectedTagIds,
    onConfirm,
    onClose,
    title = '选择记录标签',
}) => {
    const [draftIds, setDraftIds] = useState<string[]>(() => normalizeRecordTagIds(selectedTagIds, allTags));

    useEffect(() => {
        if (open) {
            setDraftIds(normalizeRecordTagIds(selectedTagIds, allTags));
        }
    }, [open, selectedTagIds, allTags]);

    const handleToggle = (tagId: string) => {
        setDraftIds(current => toggleRecordTagId(current, tagId));
    };

    const handleSave = () => {
        onConfirm(normalizeRecordTagIds(draftIds, allTags));
        onClose();
    };

    const selectedCount = draftIds.length;

    return (
        <MobileBottomSheet
            open={open}
            title={title}
            showHandle={false}
            contentInset="none"
            sheetClassName="tm-gold-sheet"
            themeVariables={sunlitSheetTheme}
            header={(
                <MobileSunlitSheetHeader
                    title={title}
                    onClose={onClose}
                />
            )}
            footer={(
                <div className="flex items-center gap-2.5 px-4 pb-3 pt-2">
                    <button
                        type="button"
                        onClick={() => setDraftIds([])}
                        disabled={selectedCount === 0}
                        className="h-11 min-w-[84px] rounded-[var(--tm-radius-control)] bg-[var(--tm-bg-surface-soft)] px-4 text-[14px] font-semibold text-[var(--tm-text-primary)] transition-colors active:opacity-80 disabled:bg-[var(--tm-bg-surface-muted)] disabled:text-[var(--tm-text-disabled)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                    >
                        清空
                    </button>
                    <button
                        type="button"
                        onClick={handleSave}
                        className="h-11 flex-1 rounded-[var(--tm-radius-control)] bg-[var(--tm-brand-primary)] px-4 text-[15px] font-semibold text-[var(--tm-brand-primary-foreground)] transition-colors active:bg-[var(--tm-brand-primary-active)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                    >
                        {selectedCount > 0 ? `确定（已选 ${selectedCount}）` : '确定'}
                    </button>
                </div>
            )}
            onClose={onClose}
        >
            <RecordTagPickerContent
                allTags={allTags}
                draftIds={draftIds}
                onToggle={handleToggle}
            />
        </MobileBottomSheet>
    );
};

export default RecordTagPickerSheet;
