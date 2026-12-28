import React, { useMemo, useState } from 'react';
import {
    Pencil,
    Tag,
    Trash2,
} from 'lucide-react';
import {
    RECORD_TAG_NAME_MAX_LENGTH,
    isDuplicateTagName,
    normalizeTagName,
    sortSchoolRecordTags,
    type SchoolRecordTag,
    type SchoolRecordTagConfig,
} from '../../shared/recordTags';
import MobileBottomSheet from '../components/ui/MobileBottomSheet';
import MobileConfirmSheet from '../components/ui/MobileConfirmSheet';
import MobileFormActionBar from '../components/ui/MobileFormActionBar';
import MobileSunlitSheetHeader from '../components/ui/MobileSunlitSheetHeader';
import { recordHomePageVariables } from '../styles/teacherMobileTokens';
import {
    FeaturePageBody,
    FeaturePanel,
    SwitchControl,
} from './MeFeatureViews';

const sunlitSheetTheme = recordHomePageVariables as React.CSSProperties;

interface RecordTagManagementViewProps {
    config: SchoolRecordTagConfig;
    usedTagIds?: ReadonlySet<string>;
    onChangeConfig: (next: SchoolRecordTagConfig) => void;
    onNotify?: (message: string) => void;
}

interface TagEditorState {
    mode: 'create' | 'edit';
    tagId?: string;
    name: string;
}

/**
 * 学校记录标签管理（极简版）：
 * - 展示当前已有标签；
 * - 支持开启/隐藏、新建/编辑；
 * - 未被使用过的标签支持删除。
 */
export const RecordTagManagementView: React.FC<RecordTagManagementViewProps> = ({
    config,
    usedTagIds,
    onChangeConfig,
    onNotify,
}) => {
    const [editor, setEditor] = useState<TagEditorState | null>(null);
    const [editorError, setEditorError] = useState('');
    const [pendingDeleteTag, setPendingDeleteTag] = useState<SchoolRecordTag | null>(null);

    const tags = useMemo(() => sortSchoolRecordTags(config.tags), [config.tags]);

    const openCreateSheet = () => {
        setEditor({ mode: 'create', name: '' });
        setEditorError('');
    };

    const openEditSheet = (tag: SchoolRecordTag) => {
        setEditor({ mode: 'edit', tagId: tag.id, name: tag.name });
        setEditorError('');
    };

    const handleSaveTag = () => {
        if (!editor) return;
        const cleanedName = normalizeTagName(editor.name);
        if (!cleanedName) {
            setEditorError('请输入标签名称');
            return;
        }
        if (isDuplicateTagName(config.tags, cleanedName, editor.tagId)) {
            setEditorError('标签名称已存在');
            return;
        }

        if (editor.mode === 'create') {
            const nextTag: SchoolRecordTag = {
                id: `tag_${Date.now().toString(36)}`,
                name: cleanedName,
                color: 'gold',
                status: 'enabled',
                sortOrder: tags.length + 1,
            };
            onChangeConfig({
                ...config,
                tags: [...tags, nextTag],
            });
            onNotify?.(`已新建「${cleanedName}」`);
        } else {
            onChangeConfig({
                ...config,
                tags: tags.map(tag => (
                    tag.id === editor.tagId
                        ? { ...tag, name: cleanedName }
                        : tag
                )),
            });
            onNotify?.(`已更新「${cleanedName}」`);
        }
        setEditor(null);
        setEditorError('');
    };

    const handleToggleStatus = (tag: SchoolRecordTag, enabled: boolean) => {
        onChangeConfig({
            ...config,
            tags: tags.map(item => (
                item.id === tag.id ? { ...item, status: enabled ? 'enabled' : 'disabled' } : item
            )),
        });
        onNotify?.(enabled ? `已开启「${tag.name}」` : `已隐藏「${tag.name}」`);
    };

    const handleConfirmDelete = () => {
        if (!pendingDeleteTag) return;
        const deletedName = pendingDeleteTag.name;
        onChangeConfig({
            ...config,
            tags: tags
                .filter(tag => tag.id !== pendingDeleteTag.id)
                .map((tag, idx) => ({ ...tag, sortOrder: idx + 1 })),
        });
        setPendingDeleteTag(null);
        onNotify?.(`已删除「${deletedName}」`);
    };

    return (
        <>
            <FeaturePageBody
                spacing="compact"
                footer={(
                    <MobileFormActionBar
                        type="button"
                        label="新建标签"
                        onClick={openCreateSheet}
                    />
                )}
            >
                <FeaturePanel variant="form" className="px-4 py-2">
                    {tags.length === 0 ? (
                        <div className="flex flex-col items-center py-10 text-center">
                            <Tag className="h-6 w-6 text-[var(--tm-text-tertiary)]" aria-hidden="true" />
                            <p className="mt-2 text-[14px] font-semibold text-[var(--tm-text-primary)]">暂无记录标签</p>
                        </div>
                    ) : (
                        <ul className="divide-y divide-[var(--tm-border-subtle)]" aria-label="记录标签列表">
                            {tags.map(tag => {
                                const isEnabled = tag.status === 'enabled';
                                const canDelete = !(usedTagIds?.has(tag.id) ?? false);
                                return (
                                    <li
                                        key={tag.id}
                                        className="flex min-h-[58px] items-center justify-between gap-2 py-2"
                                    >
                                        <div className="flex min-w-0 flex-1 items-center gap-2">
                                            <span
                                                className={`inline-flex h-7 max-w-[180px] items-center gap-1.5 rounded-[4px] border border-[var(--tm-border-subtle)] bg-[var(--tm-bg-surface-soft)] px-2.5 text-[13px] font-medium ${
                                                    isEnabled
                                                        ? 'text-[var(--tm-text-primary)]'
                                                        : 'border-dashed text-[var(--tm-text-tertiary)] opacity-80'
                                                }`}
                                            >
                                                <Tag
                                                    className={`h-3.5 w-3.5 shrink-0 ${
                                                        isEnabled ? 'text-[var(--tm-text-secondary)]' : 'text-[var(--tm-text-disabled)]'
                                                    }`}
                                                    aria-hidden="true"
                                                />
                                                <span className="truncate">{tag.name}</span>
                                            </span>
                                            {!isEnabled && (
                                                <span className="shrink-0 text-[11px] font-medium text-[var(--tm-text-tertiary)]">
                                                    已隐藏
                                                </span>
                                            )}
                                        </div>

                                        <div className="flex shrink-0 items-center gap-1">
                                            <button
                                                type="button"
                                                onClick={() => openEditSheet(tag)}
                                                aria-label={`编辑「${tag.name}」`}
                                                className="flex h-9 w-9 items-center justify-center rounded-[var(--tm-radius-control-compact)] text-[var(--tm-action-icon-neutral)] active:bg-[var(--tm-bg-surface-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                            >
                                                <Pencil className="h-4 w-4" aria-hidden="true" />
                                            </button>
                                            {canDelete && (
                                                <button
                                                    type="button"
                                                    onClick={() => setPendingDeleteTag(tag)}
                                                    aria-label={`删除「${tag.name}」`}
                                                    className="flex h-9 w-9 items-center justify-center rounded-[var(--tm-radius-control-compact)] text-[var(--tm-action-icon-danger)] active:bg-[var(--tm-record-negative-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                                >
                                                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                                                </button>
                                            )}
                                            <div className="pl-1">
                                                <SwitchControl
                                                    checked={isEnabled}
                                                    onChange={checked => handleToggleStatus(tag, checked)}
                                                    label={`开启或隐藏「${tag.name}」`}
                                                />
                                            </div>
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </FeaturePanel>
            </FeaturePageBody>

            <MobileBottomSheet
                open={Boolean(editor)}
                title={editor?.mode === 'edit' ? '编辑标签' : '新建标签'}
                showHandle={false}
                contentInset="none"
                sheetClassName="tm-gold-sheet"
                themeVariables={sunlitSheetTheme}
                header={(
                    <MobileSunlitSheetHeader
                        title={editor?.mode === 'edit' ? '编辑标签' : '新建标签'}
                        onClose={() => setEditor(null)}
                    />
                )}
                footer={(
                    <div className="px-4 pb-3 pt-2">
                        <button
                            type="button"
                            onClick={handleSaveTag}
                            className="h-11 w-full rounded-[var(--tm-radius-control)] bg-[var(--tm-brand-primary)] text-[15px] font-semibold text-[var(--tm-brand-primary-foreground)] transition-colors active:bg-[var(--tm-brand-primary-active)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                        >
                            保存
                        </button>
                    </div>
                )}
                onClose={() => setEditor(null)}
            >
                {editor && (
                    <div className="space-y-4 px-4 pb-4 pt-3">
                        <div>
                            <div className="flex items-center justify-between">
                                <label htmlFor="record-tag-name-input" className="text-[13px] font-semibold text-[var(--tm-text-primary)]">
                                    标签名称
                                </label>
                                <span className="text-[12px] font-medium tabular-nums text-[var(--tm-text-tertiary)]">
                                    {normalizeTagName(editor.name).length}/{RECORD_TAG_NAME_MAX_LENGTH}
                                </span>
                            </div>
                            <input
                                id="record-tag-name-input"
                                type="text"
                                value={editor.name}
                                maxLength={RECORD_TAG_NAME_MAX_LENGTH}
                                onChange={event => {
                                    setEditor(current => (current ? { ...current, name: event.target.value } : current));
                                    setEditorError('');
                                }}
                                placeholder="例如：典型事件"
                                className="mt-2 h-11 w-full rounded-[var(--tm-radius-control)] border border-[var(--tm-input-border)] bg-[var(--tm-input-bg)] px-3.5 text-[14px] font-medium text-[var(--tm-text-primary)] placeholder:text-[var(--tm-text-tertiary)] focus:outline-none"
                            />
                            {editorError && (
                                <p className="mt-1.5 text-[12px] font-medium text-[var(--tm-danger-text)]">
                                    {editorError}
                                </p>
                            )}
                        </div>
                    </div>
                )}
            </MobileBottomSheet>

            <MobileConfirmSheet
                open={Boolean(pendingDeleteTag)}
                shape="subtle"
                showHandle={false}
                sheetClassName="tm-gold-sheet"
                title="删除标签"
                header={(
                    <MobileSunlitSheetHeader
                        title="删除标签"
                        onClose={() => setPendingDeleteTag(null)}
                    />
                )}
                description={pendingDeleteTag ? `确认删除「${pendingDeleteTag.name}」？` : ''}
                cancelLabel="取消"
                confirmLabel="删除"
                tone="danger-soft"
                onConfirm={handleConfirmDelete}
                onClose={() => setPendingDeleteTag(null)}
            />
        </>
    );
};

export default RecordTagManagementView;
