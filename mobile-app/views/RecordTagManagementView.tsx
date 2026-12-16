import React, { useMemo, useState } from 'react';
import {
    ArrowDown,
    ArrowUp,
    Check,
    Pencil,
    Plus,
    Sparkles,
    Tag,
    X,
} from 'lucide-react';
import {
    RECORD_TAG_COLOR_OPTIONS,
    RECORD_TAG_NAME_MAX_LENGTH,
    getRecordTagColorStyle,
    isDuplicateTagName,
    moveRecordTagOrder,
    normalizeTagName,
    sortSchoolRecordTags,
    type RecordTagColorKey,
    type SchoolRecordTag,
    type SchoolRecordTagConfig,
} from '../../shared/recordTags';
import MobileBottomSheet from '../components/ui/MobileBottomSheet';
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
    onChangeConfig: (next: SchoolRecordTagConfig) => void;
    onNotify?: (message: string) => void;
}

interface TagEditorState {
    mode: 'create' | 'edit';
    tagId?: string;
    name: string;
    color: RecordTagColorKey;
}

/**
 * 学校级「记录标签」基础配置页（轻量化首版）：
 * - 维护标签名称、预设色、启用/停用状态与排序；
 * - 停用标签不再供新记录选择，历史记录保留显示与筛选；
 * - 支持为不同学校单独配置 AI 助理（班主任助理/校长助理）的标签相关推荐问题。
 */
export const RecordTagManagementView: React.FC<RecordTagManagementViewProps> = ({
    config,
    onChangeConfig,
    onNotify,
}) => {
    const [editor, setEditor] = useState<TagEditorState | null>(null);
    const [editorError, setEditorError] = useState('');
    const [questionScope, setQuestionScope] = useState<'headteacher' | 'principal'>('headteacher');
    const [newQuestionText, setNewQuestionText] = useState('');

    const sortedTags = useMemo(() => sortSchoolRecordTags(config.tags), [config.tags]);
    const enabledCount = useMemo(
        () => sortedTags.filter(tag => tag.status === 'enabled').length,
        [sortedTags],
    );

    const openCreateSheet = () => {
        const nextColor = RECORD_TAG_COLOR_OPTIONS[sortedTags.length % RECORD_TAG_COLOR_OPTIONS.length]?.key ?? 'gold';
        setEditor({ mode: 'create', name: '', color: nextColor });
        setEditorError('');
    };

    const openEditSheet = (tag: SchoolRecordTag) => {
        setEditor({ mode: 'edit', tagId: tag.id, name: tag.name, color: tag.color });
        setEditorError('');
    };

    const handleSaveTag = () => {
        if (!editor) return;
        const cleanedName = normalizeTagName(editor.name);
        if (!cleanedName) {
            setEditorError('请输入标签名称（1–8 个字）');
            return;
        }
        if (isDuplicateTagName(config.tags, cleanedName, editor.tagId)) {
            setEditorError('已存在同名标签，请换一个名称');
            return;
        }

        if (editor.mode === 'create') {
            const nextTag: SchoolRecordTag = {
                id: `tag_${Date.now().toString(36)}`,
                name: cleanedName,
                color: editor.color,
                status: 'enabled',
                sortOrder: sortedTags.length + 1,
            };
            onChangeConfig({
                ...config,
                tags: [...sortedTags, nextTag],
            });
            onNotify?.(`已新建标签「${cleanedName}」`);
        } else {
            onChangeConfig({
                ...config,
                tags: sortedTags.map(tag => (
                    tag.id === editor.tagId
                        ? { ...tag, name: cleanedName, color: editor.color }
                        : tag
                )),
            });
            onNotify?.(`已更新标签「${cleanedName}」`);
        }
        setEditor(null);
        setEditorError('');
    };

    const handleToggleStatus = (tag: SchoolRecordTag, enabled: boolean) => {
        const nextStatus = enabled ? 'enabled' : 'disabled';
        onChangeConfig({
            ...config,
            tags: sortedTags.map(item => (
                item.id === tag.id ? { ...item, status: nextStatus } : item
            )),
        });
        onNotify?.(enabled ? `已启用「${tag.name}」` : `已停用「${tag.name}」（历史记录仍保留展示）`);
    };

    const handleMove = (tagId: string, direction: 'up' | 'down') => {
        onChangeConfig({
            ...config,
            tags: moveRecordTagOrder(sortedTags, tagId, direction),
        });
    };

    const currentQuestions = config.assistantSuggestedQuestions[questionScope];

    const handleAddQuestion = () => {
        const trimmed = newQuestionText.trim();
        if (!trimmed) return;
        if (currentQuestions.includes(trimmed)) {
            onNotify?.('该推荐问题已存在');
            return;
        }
        onChangeConfig({
            ...config,
            assistantSuggestedQuestions: {
                ...config.assistantSuggestedQuestions,
                [questionScope]: [...currentQuestions, trimmed].slice(0, 6),
            },
        });
        setNewQuestionText('');
        onNotify?.('已添加到本校 AI 助理推荐问题');
    };

    const handleRemoveQuestion = (question: string) => {
        onChangeConfig({
            ...config,
            assistantSuggestedQuestions: {
                ...config.assistantSuggestedQuestions,
                [questionScope]: currentQuestions.filter(item => item !== question),
            },
        });
    };

    return (
        <>
            <FeaturePageBody
                spacing="compact"
                footer={(
                    <MobileFormActionBar
                        type="button"
                        label="新建记录标签"
                        onClick={openCreateSheet}
                    />
                )}
            >
                <FeaturePanel variant="form" className="p-4">
                    <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                            <h2 className="text-[15px] font-bold text-[var(--tm-text-primary)]">
                                学校记录标签
                            </h2>
                            <p className="mt-1 text-[12px] font-medium leading-[18px] text-[var(--tm-text-secondary)]">
                                老师录入后手动多选打标（AI 不自动打标）；停用后仅隐藏新增选项，历史记录完整保留。
                            </p>
                        </div>
                        <span className="shrink-0 rounded-full bg-[var(--tm-bg-surface-soft)] px-2.5 py-1 text-[12px] font-semibold tabular-nums text-[var(--tm-text-secondary)]">
                            启用 {enabledCount}/{sortedTags.length}
                        </span>
                    </div>

                    {sortedTags.length === 0 ? (
                        <div className="mt-4 flex flex-col items-center rounded-[var(--tm-radius-control)] bg-[var(--tm-bg-surface-soft)] px-4 py-8 text-center">
                            <Tag className="h-6 w-6 text-[var(--tm-text-tertiary)]" aria-hidden="true" />
                            <p className="mt-2 text-[14px] font-semibold text-[var(--tm-text-primary)]">暂未配置记录标签</p>
                            <p className="mt-1 text-[12px] font-medium text-[var(--tm-text-secondary)]">
                                未启用任何标签时，教师端将自动隐藏打标入口
                            </p>
                        </div>
                    ) : (
                        <ul className="mt-3 divide-y divide-[var(--tm-border-subtle)]" aria-label="学校记录标签列表">
                            {sortedTags.map((tag, index) => {
                                const palette = getRecordTagColorStyle(tag.color);
                                const isEnabled = tag.status === 'enabled';
                                return (
                                    <li
                                        key={tag.id}
                                        className="flex min-h-[60px] items-center justify-between gap-2 py-2.5"
                                    >
                                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                                            <span
                                                style={{
                                                    backgroundColor: isEnabled ? palette.softBg : 'var(--tm-bg-surface-soft)',
                                                    color: isEnabled ? palette.text : 'var(--tm-text-secondary)',
                                                    borderColor: isEnabled ? palette.border : 'var(--tm-border-subtle)',
                                                }}
                                                className="inline-flex h-7 max-w-[140px] items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold"
                                            >
                                                <span
                                                    className="h-2 w-2 shrink-0 rounded-full"
                                                    style={{ backgroundColor: isEnabled ? palette.dot : 'var(--tm-text-disabled)' }}
                                                    aria-hidden="true"
                                                />
                                                <span className="truncate">{tag.name}</span>
                                            </span>
                                            {!isEnabled && (
                                                <span className="shrink-0 text-[11px] font-medium text-[var(--tm-text-tertiary)]">
                                                    已停用
                                                </span>
                                            )}
                                        </div>

                                        <div className="flex shrink-0 items-center gap-1">
                                            <button
                                                type="button"
                                                onClick={() => handleMove(tag.id, 'up')}
                                                disabled={index === 0}
                                                aria-label={`上移「${tag.name}」`}
                                                className="flex h-9 w-8 items-center justify-center rounded-[var(--tm-radius-control-compact)] text-[var(--tm-text-secondary)] active:bg-[var(--tm-bg-surface-soft)] disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                            >
                                                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleMove(tag.id, 'down')}
                                                disabled={index === sortedTags.length - 1}
                                                aria-label={`下移「${tag.name}」`}
                                                className="flex h-9 w-8 items-center justify-center rounded-[var(--tm-radius-control-compact)] text-[var(--tm-text-secondary)] active:bg-[var(--tm-bg-surface-soft)] disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                            >
                                                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => openEditSheet(tag)}
                                                aria-label={`编辑「${tag.name}」`}
                                                className="flex h-9 w-8 items-center justify-center rounded-[var(--tm-radius-control-compact)] text-[var(--tm-text-secondary)] active:bg-[var(--tm-bg-surface-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                            >
                                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                            </button>
                                            <div className="pl-1">
                                                <SwitchControl
                                                    checked={isEnabled}
                                                    onChange={checked => handleToggleStatus(tag, checked)}
                                                    label={`启用或停用「${tag.name}」`}
                                                />
                                            </div>
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </FeaturePanel>

                {/* 分校 AI 助理推荐问题配置 */}
                <FeaturePanel variant="form" className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                            <h2 className="flex items-center gap-1.5 text-[15px] font-bold text-[var(--tm-text-primary)]">
                                <Sparkles className="h-4 w-4 text-[var(--tm-brand-primary-strong)]" aria-hidden="true" />
                                <span>AI 助理推荐问题</span>
                            </h2>
                            <p className="mt-1 text-[12px] font-medium leading-[18px] text-[var(--tm-text-secondary)]">
                                可按学校定制输入框上方的推荐问题，方便老师一键查标签记录与学生覆盖情况。
                            </p>
                        </div>
                    </div>

                    <div className="inline-flex rounded-full bg-[var(--tm-bg-surface-soft)] p-0.5" role="tablist" aria-label="推荐问题归属助理">
                        {(
                            [
                                { id: 'headteacher', label: '班主任助理' },
                                { id: 'principal', label: '校长助理' },
                            ] as const
                        ).map(tab => {
                            const active = questionScope === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    type="button"
                                    role="tab"
                                    aria-selected={active}
                                    onClick={() => setQuestionScope(tab.id)}
                                    className={`h-7 rounded-full px-3 text-[12px] transition-colors ${
                                        active
                                            ? 'bg-[var(--tm-bg-surface)] font-semibold text-[var(--tm-brand-primary-strong)] shadow-xs'
                                            : 'font-medium text-[var(--tm-text-secondary)]'
                                    }`}
                                >
                                    {tab.label}
                                </button>
                            );
                        })}
                    </div>

                    {currentQuestions.length > 0 ? (
                        <ul className="space-y-2">
                            {currentQuestions.map(question => (
                                <li
                                    key={question}
                                    className="flex items-center justify-between gap-2 rounded-[var(--tm-radius-control)] bg-[var(--tm-bg-surface-soft)] px-3 py-2"
                                >
                                    <span className="min-w-0 flex-1 text-[13px] font-medium leading-5 text-[var(--tm-text-primary)]">
                                        {question}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => handleRemoveQuestion(question)}
                                        aria-label={`移除推荐问题：${question}`}
                                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--tm-text-tertiary)] active:bg-[var(--tm-bg-surface-muted)]"
                                    >
                                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                                    </button>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="rounded-[var(--tm-radius-control)] bg-[var(--tm-bg-surface-soft)] px-3 py-3 text-[12px] font-medium text-[var(--tm-text-secondary)]">
                            未配置自定义问题，将展示系统默认推荐问题。
                        </p>
                    )}

                    <div className="flex items-center gap-2 pt-1">
                        <input
                            type="text"
                            value={newQuestionText}
                            onChange={event => setNewQuestionText(event.target.value)}
                            onKeyDown={event => {
                                if (event.key === 'Enter') {
                                    event.preventDefault();
                                    handleAddQuestion();
                                }
                            }}
                            maxLength={40}
                            placeholder={questionScope === 'headteacher'
                                ? '例：本月还有哪些学生没有「典型事件」记录？'
                                : '例：本月各班「典型事件」的学生覆盖情况？'}
                            className="h-10 min-w-0 flex-1 rounded-[var(--tm-radius-control)] border border-[var(--tm-input-border)] bg-[var(--tm-input-bg)] px-3 text-[13px] font-medium text-[var(--tm-text-primary)] placeholder:text-[var(--tm-text-tertiary)] focus:outline-none"
                        />
                        <button
                            type="button"
                            onClick={handleAddQuestion}
                            disabled={!newQuestionText.trim()}
                            className="inline-flex h-10 shrink-0 items-center gap-1 rounded-[var(--tm-radius-control)] bg-[var(--tm-brand-primary)] px-3 text-[13px] font-semibold text-[var(--tm-brand-primary-foreground)] disabled:bg-[var(--tm-bg-surface-muted)] disabled:text-[var(--tm-text-disabled)]"
                        >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>添加</span>
                        </button>
                    </div>
                </FeaturePanel>
            </FeaturePageBody>

            <MobileBottomSheet
                open={Boolean(editor)}
                title={editor?.mode === 'edit' ? '编辑记录标签' : '新建记录标签'}
                showHandle={false}
                contentInset="none"
                sheetClassName="tm-gold-sheet"
                themeVariables={sunlitSheetTheme}
                header={(
                    <MobileSunlitSheetHeader
                        title={editor?.mode === 'edit' ? '编辑记录标签' : '新建记录标签'}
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
                                placeholder="例如：典型事件、家校共育"
                                className="mt-2 h-11 w-full rounded-[var(--tm-radius-control)] border border-[var(--tm-input-border)] bg-[var(--tm-input-bg)] px-3.5 text-[14px] font-medium text-[var(--tm-text-primary)] placeholder:text-[var(--tm-text-tertiary)] focus:outline-none"
                            />
                            {editorError && (
                                <p className="mt-1.5 text-[12px] font-medium text-[var(--tm-danger-text)]">
                                    {editorError}
                                </p>
                            )}
                        </div>

                        <div>
                            <p className="text-[13px] font-semibold text-[var(--tm-text-primary)]">标签颜色</p>
                            <div className="mt-2.5 flex flex-wrap gap-2">
                                {RECORD_TAG_COLOR_OPTIONS.map(option => {
                                    const selected = editor.color === option.key;
                                    return (
                                        <button
                                            key={option.key}
                                            type="button"
                                            onClick={() => setEditor(current => (current ? { ...current, color: option.key } : current))}
                                            style={{
                                                backgroundColor: selected ? option.activeBg : option.softBg,
                                                color: selected ? option.activeText : option.text,
                                                borderColor: selected ? 'transparent' : option.border,
                                            }}
                                            className="inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-[12px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                        >
                                            {selected ? (
                                                <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
                                            ) : (
                                                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: option.dot }} aria-hidden="true" />
                                            )}
                                            <span>{option.label}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                )}
            </MobileBottomSheet>
        </>
    );
};

export default RecordTagManagementView;
