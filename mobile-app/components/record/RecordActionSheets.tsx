import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
    Building2,
    Camera,
    Check,
    ChevronRight,
    Copy,
    Image as ImageIcon,
    ListPlus,
    Minus,
    Plus,
    RefreshCw,
    Search,
    SquarePen,
    Tag,
    Trash2,
    UserPlus,
    Users,
    X,
} from 'lucide-react';
import EvaluationIndicatorCascadePicker from '../evaluation/EvaluationIndicatorCascadePicker';
import CompactSegmentedControl from '../ui/CompactSegmentedControl';
import MobileBottomSheet from '../ui/MobileBottomSheet';
import MobileSunlitSheetHeader from '../ui/MobileSunlitSheetHeader';
import { mobileSheetActionClass } from '../ui/mobileSheetActionStyles';
import { recordHomePageVariables } from '../../styles/teacherMobileTokens';
import {
    formatIndicatorPath,
    formatScoreValue,
    formatTargetFullLabel,
    getIndicatorCascadeOptions,
    getIndicatorTreePaths,
    normalizeIndicatorParts,
    normalizeScoreValue,
    parseTargetDisplay,
    rankSwapCandidates,
    type RecordEventPhoto,
    type RecordScoreItem,
    type RecordTarget,
    type TeacherRecordEvent,
    type TeacherRecordLog,
} from '../../domain/teacherRecordLogModel';
import RecordIndicatorPath from './RecordIndicatorPath';
import './RecordCards.css';

const sunlitSheetTheme = recordHomePageVariables as React.CSSProperties;
const MAX_EVENT_PHOTOS = 6;

const sanitizeDecimalInput = (raw: string): string => {
    const cleaned = raw.replace(/[^\d.]/g, '');
    const firstDot = cleaned.indexOf('.');
    if (firstDot === -1) return cleaned.slice(0, 3);
    const integerPart = cleaned.slice(0, firstDot).slice(0, 3);
    const decimalPart = cleaned.slice(firstDot + 1).replace(/\./g, '').slice(0, 2);
    return `${integerPart || '0'}.${decimalPart}`;
};

const parseDecimalMagnitude = (raw: string): number | null => {
    const trimmed = raw.trim();
    if (!trimmed || trimmed === '.') return null;
    const num = Number(trimmed);
    if (!Number.isFinite(num) || num < 0) return null;
    return normalizeScoreValue(num);
};

export { default as RecordStudentSwapSheet } from './RecordStudentSwapSheet';
export type { RecordStudentSwapSheetProps } from './RecordStudentSwapSheet';
export { default as RecordStudentAddSheet } from './RecordStudentAddSheet';
export type { RecordStudentAddSheetProps } from './RecordStudentAddSheet';
export { default as RecordStudentListSheet } from './RecordStudentListSheet';
export type { RecordStudentListSheetProps } from './RecordStudentListSheet';
export { default as RecordGroupSwapSheet } from './RecordGroupSwapSheet';
export type { RecordGroupSwapSheetProps } from './RecordGroupSwapSheet';
export { default as RecordGroupAddSheet } from './RecordGroupAddSheet';
export type { RecordGroupAddSheetProps } from './RecordGroupAddSheet';
export { default as RecordGroupListSheet } from './RecordGroupListSheet';
export type { RecordGroupListSheetProps } from './RecordGroupListSheet';
export { default as RecordGroupMemberSyncSheet } from './RecordGroupMemberSyncSheet';
export type { RecordGroupMemberSyncSheetProps } from './RecordGroupMemberSyncSheet';

/* ============================================================================
 * 1. 父级「原始录入」更多操作抽屉（编辑内容 / 重新分析 / 复制评价内容 / 删除）
 * ========================================================================== */

interface RecordParentActionSheetProps {
    log: TeacherRecordLog | null;
    eventCount?: number;
    onClose: () => void;
    onEditRawAndReanalyze: (log: TeacherRecordLog) => void;
    onReanalyze: (log: TeacherRecordLog) => void;
    onCopyContent?: (log: TeacherRecordLog) => void;
    onDeleteSubmission: (log: TeacherRecordLog) => void;
}

export const RecordParentActionSheet: React.FC<RecordParentActionSheetProps> = ({
    log,
    onClose,
    onEditRawAndReanalyze,
    onReanalyze,
    onCopyContent,
    onDeleteSubmission,
}) => {
    const canAnalyze = Boolean(log && log.type !== 'file');
    const canCopy = Boolean(log && log.content.trim() && onCopyContent);
    const regularActions = log
        ? [
            ...(canAnalyze
                ? [
                    {
                        id: 'edit-reanalyze',
                        label: '编辑内容',
                        icon: SquarePen,
                        showChevron: true,
                        onSelect: () => onEditRawAndReanalyze(log),
                    },
                    {
                        id: 'reanalyze',
                        label: '重新分析',
                        icon: RefreshCw,
                        showChevron: false,
                        onSelect: () => onReanalyze(log),
                    },
                ]
                : []),
            ...(canCopy
                ? [
                    {
                        id: 'copy-content',
                        label: '复制评价内容',
                        icon: Copy,
                        showChevron: false,
                        onSelect: () => onCopyContent?.(log),
                    },
                ]
                : []),
        ]
        : [];

    return (
        <MobileBottomSheet
            open={Boolean(log)}
            title="更多操作"
            showHandle={false}
            contentInset="none"
            sheetClassName="tm-gold-sheet"
            themeVariables={sunlitSheetTheme}
            header={(
                <MobileSunlitSheetHeader
                    title="更多操作"
                    onClose={onClose}
                />
            )}
            onClose={onClose}
        >
            <div className="tm-rec-action-sheet-body" data-record-parent-action-body>
                <div className="tm-rec-action-list">
                    {regularActions.map(action => {
                        const Icon = action.icon;
                        return (
                            <button
                                key={action.id}
                                type="button"
                                onClick={() => {
                                    onClose();
                                    action.onSelect();
                                }}
                                className="tm-rec-action-row focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                            >
                                <Icon
                                    aria-hidden="true"
                                    className="h-[17px] w-[17px] shrink-0 text-[var(--tm-action-icon-neutral)]"
                                    strokeWidth={1.9}
                                />
                                <span className="min-w-0 flex-1 text-[length:var(--tm-font-size-body)] font-medium leading-5 text-[var(--tm-text-primary)]">
                                    {action.label}
                                </span>
                                {action.showChevron && (
                                    <ChevronRight
                                        aria-hidden="true"
                                        className="h-[15px] w-[15px] shrink-0 text-[var(--tm-record-row-chev)]"
                                    />
                                )}
                            </button>
                        );
                    })}

                    {log && (
                        <button
                            type="button"
                            onClick={() => {
                                onClose();
                                onDeleteSubmission(log);
                            }}
                            className="tm-rec-action-row tm-rec-action-row--danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                        >
                            <Trash2
                                className="h-[17px] w-[17px] shrink-0 text-[var(--tm-action-icon-danger)]"
                                strokeWidth={1.9}
                                aria-hidden="true"
                            />
                            <span className="min-w-0 flex-1 text-[length:var(--tm-font-size-body)] font-medium leading-5 text-[var(--tm-status-negative)]">
                                删除记录
                            </span>
                        </button>
                    )}
                </div>
            </div>
        </MobileBottomSheet>
    );
};

/* ============================================================================
 * 2. 父级「编辑内容」抽屉（保存后自动重新分析）
 * ========================================================================== */

interface RecordRawContentEditSheetProps {
    log: TeacherRecordLog | null;
    onClose: () => void;
    onConfirm: (log: TeacherRecordLog, nextContent: string) => void;
}

export const RecordRawContentEditSheet: React.FC<RecordRawContentEditSheetProps> = ({
    log,
    onClose,
    onConfirm,
}) => {
    const [draft, setDraft] = useState('');
    const textareaId = useId();

    useEffect(() => {
        if (log) setDraft(log.content);
    }, [log]);

    const trimmed = draft.trim();

    return (
        <MobileBottomSheet
            open={Boolean(log)}
            title="编辑内容"
            showHandle={false}
            contentInset="none"
            sheetClassName="tm-gold-sheet"
            themeVariables={sunlitSheetTheme}
            header={(
                <MobileSunlitSheetHeader
                    title="编辑内容"
                    onClose={onClose}
                />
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
                        disabled={!trimmed || !log}
                        onClick={() => log && trimmed && onConfirm(log, trimmed)}
                        className={`${mobileSheetActionClass} flex items-center justify-center bg-[var(--tm-brand-primary)] font-semibold text-[var(--tm-brand-primary-foreground)] disabled:bg-[var(--tm-input-disabled-bg)] disabled:text-[var(--tm-input-disabled-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]`}
                    >
                        保存并分析
                    </button>
                </div>
            )}
            onClose={onClose}
        >
            <div className="tm-gold-sheet-body pb-2">
                <label htmlFor={textareaId} className="sr-only">
                    评价内容
                </label>
                <textarea
                    id={textareaId}
                    rows={4}
                    value={draft}
                    onChange={event => setDraft(event.target.value)}
                    placeholder="请输入评价内容"
                    className="w-full resize-none rounded-[var(--tm-radius-control-compact)] border border-[var(--tm-input-border)] bg-[var(--tm-input-bg,#FFFFFF)] p-3 text-[length:var(--tm-font-size-body)] font-medium leading-6 text-[var(--tm-text-primary)] outline-none placeholder:text-[var(--tm-input-placeholder)] focus:border-[var(--tm-input-focus-border)]"
                />
            </div>
        </MobileBottomSheet>
    );
};

/* ============================================================================
 * 3. 子事件「修改事件描述并重分析」抽屉（编辑 AI 纠偏拆分后的本事件描述，仅重跑该事件）
 * ========================================================================== */

interface RecordEventDescriptionEditSheetProps {
    open: boolean;
    event: TeacherRecordEvent | null;
    fallbackContent?: string;
    onClose: () => void;
    onConfirm: (nextDescription: string) => void;
}

export const RecordEventDescriptionEditSheet: React.FC<RecordEventDescriptionEditSheetProps> = ({
    open,
    event,
    fallbackContent = '',
    onClose,
    onConfirm,
}) => {
    const [draft, setDraft] = useState('');
    const textareaId = useId();

    useEffect(() => {
        if (open && event) {
            setDraft(event.eventDescription || fallbackContent || event.aiSummary);
        }
    }, [open, event, fallbackContent]);

    const trimmed = draft.trim();

    return (
        <MobileBottomSheet
            open={open && Boolean(event)}
            title="修改事件描述"
            showHandle={false}
            contentInset="none"
            sheetClassName="tm-gold-sheet"
            themeVariables={sunlitSheetTheme}
            header={(
                <MobileSunlitSheetHeader
                    title="修改事件描述"
                    subtitle="当前为 AI 纠偏并拆分出的单事件描述，保存后仅重新分析本事件"
                    onClose={onClose}
                />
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
                        disabled={!trimmed}
                        onClick={() => trimmed && onConfirm(trimmed)}
                        className={`${mobileSheetActionClass} flex items-center justify-center bg-[var(--tm-brand-primary)] font-semibold text-[var(--tm-brand-primary-foreground)] disabled:bg-[var(--tm-input-disabled-bg)] disabled:text-[var(--tm-input-disabled-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]`}
                    >
                        保存并重分析
                    </button>
                </div>
            )}
            onClose={onClose}
        >
            <div className="tm-gold-sheet-body pb-2">
                <label
                    htmlFor={textareaId}
                    className="mb-2 block text-[length:var(--tm-font-size-form-group-label)] font-semibold text-[var(--tm-text-primary)]"
                >
                    本事件描述
                </label>
                <textarea
                    id={textareaId}
                    rows={4}
                    value={draft}
                    onChange={e => setDraft(e.target.value)}
                    placeholder="请输入该子事件的事实描述，例如：张子轩在科学课独立改良电路并向同学演示"
                    className="w-full resize-none rounded-[var(--tm-radius-control-compact)] border border-[var(--tm-input-border)] bg-[var(--tm-input-bg,#FFFFFF)] p-3 text-[length:var(--tm-font-size-body)] font-medium leading-6 text-[var(--tm-text-primary)] outline-none placeholder:text-[var(--tm-input-placeholder)] focus:border-[var(--tm-input-focus-border)]"
                />
                <p className="mt-2 text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)]">
                    修改后将单独重新识别本事件的对象、AI 评语与多维指标分值，不影响同次录入的其他事件。
                </p>
            </div>
        </MobileBottomSheet>
    );
};

/* ============================================================================
 * 4. 独立修改「记录对象」抽屉（单人支持近音推荐一步直换，亦可切多选增删多人）
 * ========================================================================== */

interface RecordTargetEditSheetProps {
    open: boolean;
    scope: 'student' | 'class' | 'group';
    targets: readonly RecordTarget[];
    candidates: readonly RecordTarget[];
    swapTarget?: RecordTarget | null;
    allowEmpty?: boolean;
    multiSelect?: boolean;
    formatClassReferences?: (value: string) => string;
    onClose: () => void;
    onSave: (nextTargets: RecordTarget[]) => void;
}

export const RecordTargetEditSheet: React.FC<RecordTargetEditSheetProps> = ({
    open,
    scope,
    targets,
    candidates,
    swapTarget = null,
    allowEmpty = false,
    multiSelect = false,
    formatClassReferences,
    onClose,
    onSave,
}) => {
    const [draftTargets, setDraftTargets] = useState<RecordTarget[]>([]);
    const [multiMode, setMultiMode] = useState(false);
    const [query, setQuery] = useState('');
    const searchId = useId();
    const isSwapMode = Boolean(swapTarget);
    const groupMode = scope === 'group' && !isSwapMode;
    const isMultiSelect = !isSwapMode && (groupMode || allowEmpty || multiSelect || multiMode);

    useEffect(() => {
        if (!open) return;
        setDraftTargets(isSwapMode && swapTarget ? [swapTarget] : [...targets]);
        setMultiMode(!isSwapMode && ((scope === 'student' && targets.length > 1) || multiSelect));
        setQuery('');
    }, [open, targets, scope, isSwapMode, swapTarget, multiSelect]);

    const entityLabel = groupMode ? '小组' : scope === 'class' ? '班级' : '学生';
    const unit = groupMode ? '组' : scope === 'class' ? '班' : '人';
    const primaryTarget = isSwapMode
        ? swapTarget
        : !groupMode && targets.length === 1
            ? targets[0]
            : null;
    const sameTarget = (left: RecordTarget, right: RecordTarget) => left.id === right.id && (groupMode || left.name === right.name);

    const mergedPool = useMemo(() => {
        if (!open) return [];
        const seen = new Set<string>();
        const result: RecordTarget[] = [];
        for (const item of [...targets, ...candidates]) {
            const key = groupMode ? item.id : `${item.id}\u0000${item.name}`;
            if (seen.has(key)) continue;
            seen.add(key);
            result.push(item);
        }
        return result;
    }, [open, targets, candidates, groupMode]);

    const { recommended, others } = useMemo(
        () => (open ? rankSwapCandidates(primaryTarget, mergedPool, query) : { recommended: [], others: [] }),
        [open, primaryTarget, mergedPool, query],
    );

    const isSelected = (candidate: RecordTarget) =>
        draftTargets.some(item => sameTarget(item, candidate));

    const handlePickCandidate = (candidate: RecordTarget) => {
        if (isSwapMode && swapTarget) {
            // 行内 ⇄ 单人快换：仅替换被点选的这 1 位学生，保留同事件其余学生并去重
            const replaced = targets.map(item => (sameTarget(item, swapTarget) ? candidate : item));
            const deduped = replaced.filter(
                (item, index, arr) => arr.findIndex(other => sameTarget(other, item)) === index,
            );
            onSave(deduped);
            return;
        }
        if (!isMultiSelect) {
            // 单人快换或班级单选：点选一步立即完成，极致减负
            onSave([candidate]);
            return;
        }
        setDraftTargets(prev => {
            const exists = prev.some(item => sameTarget(item, candidate));
            return exists
                ? prev.filter(item => !sameTarget(item, candidate))
                : [...prev, candidate];
        });
    };

    const subtitle = isSwapMode && swapTarget
        ? `当前：${formatTargetFullLabel(swapTarget, formatClassReferences)}，点选立即替换`
        : groupMode || (scope === 'class' && multiSelect)
            ? undefined
            : primaryTarget
                ? `当前识别：${formatTargetFullLabel(primaryTarget, formatClassReferences)}`
                : targets.length > 1
                    ? `当前已选 ${targets.length} 名学生，可直接勾选增删`
                    : `请选择本次事件对应的${entityLabel}`;

    const renderCandidateRow = (candidate: RecordTarget, highlightRecommended = false) => {
        const { primary, secondary } = parseTargetDisplay(candidate, formatClassReferences);
        const selected = isSelected(candidate);
        return (
            <button
                key={`${candidate.id}-${candidate.name}-${candidate.className ?? ''}`}
                type="button"
                aria-pressed={selected}
                onClick={() => handlePickCandidate(candidate)}
                className={`flex min-h-12 w-full items-center justify-between gap-2 rounded-[var(--tm-radius-card-compact)] border px-3.5 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${
                    selected
                        ? 'border-[var(--tm-gold-sheet-option-active-border,#F2B807)] bg-[var(--tm-gold-sheet-option-active-bg,#FFFDF2)]'
                        : 'border-transparent bg-[var(--tm-bg-surface-soft)]'
                }`}
            >
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                    <span className="text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-text-primary)]">
                        {groupMode ? formatTargetFullLabel(candidate, formatClassReferences) : primary}
                    </span>
                    {(candidate.group?.planName || (!groupMode && secondary)) && (
                        <span className="text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)]">
                            {candidate.group?.planName || secondary}
                        </span>
                    )}
                    {highlightRecommended && (
                        <span className="inline-flex h-5 items-center rounded-[4px] bg-[var(--tm-brand-primary-soft-strong)] px-1.5 text-[length:var(--tm-font-size-badge)] font-semibold text-[var(--tm-brand-primary-strong)]">
                            近音推荐
                        </span>
                    )}
                </div>
                {isMultiSelect ? (
                    <span
                        aria-hidden="true"
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                            selected
                                ? 'bg-[var(--tm-brand-primary)] text-[var(--tm-brand-primary-foreground)]'
                                : 'border border-[var(--tm-border-control)] bg-white'
                        }`}
                    >
                        {selected && <Check className="h-3.5 w-3.5" strokeWidth={2.5} />}
                    </span>
                ) : selected ? (
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--tm-brand-primary)] text-[var(--tm-brand-primary-foreground)]">
                        <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
                    </span>
                ) : (
                    <span className="shrink-0 text-[length:var(--tm-font-size-meta)] font-semibold text-[var(--tm-brand-primary-strong)]">
                        选用
                    </span>
                )}
            </button>
        );
    };

    const sheetTitle = isSwapMode
        ? '替换学生'
        : isMultiSelect
            ? (targets.length === 0 ? `选择${entityLabel}` : `追加${entityLabel}`)
            : (targets.length === 0 ? `选择${entityLabel}` : `替换${entityLabel}`);
    const countNoun = scope === 'class' ? '班级' : scope === 'group' ? '小组' : '';

    return (
        <MobileBottomSheet
            open={open}
            title={sheetTitle}
            size="tall"
            showHandle={false}
            contentInset="none"
            sheetClassName="tm-gold-sheet"
            themeVariables={sunlitSheetTheme}
            header={(
                <MobileSunlitSheetHeader
                    title={sheetTitle}
                    subtitle={subtitle}
                    rightAction={!isSwapMode && scope === 'student' && !allowEmpty ? (
                        <button
                            type="button"
                            onClick={() => setMultiMode(prev => !prev)}
                            className="inline-flex min-h-11 items-center px-2 text-[length:var(--tm-font-size-meta)] font-semibold text-[var(--tm-brand-primary-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                        >
                            {multiMode ? '单人快换' : '多人调整'}
                        </button>
                    ) : undefined}
                    onClose={onClose}
                />
            )}
            footer={isMultiSelect ? (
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
                        disabled={!groupMode && !allowEmpty && draftTargets.length === 0}
                        onClick={() => onSave(draftTargets)}
                        className={`${mobileSheetActionClass} flex items-center justify-center bg-[var(--tm-brand-primary)] font-semibold text-[var(--tm-brand-primary-foreground)] [font-variant-numeric:tabular-nums] disabled:bg-[var(--tm-input-disabled-bg)] disabled:text-[var(--tm-input-disabled-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]`}
                    >
                        {draftTargets.length > 0 ? `确定（${draftTargets.length}${unit}${countNoun}）` : '确定'}
                    </button>
                </div>
            ) : undefined}
            onClose={onClose}
        >
            <div className="tm-gold-sheet-body space-y-3 pb-6">
                <div className="relative">
                    <label htmlFor={searchId} className="sr-only">搜索{entityLabel}</label>
                    <Search
                        aria-hidden="true"
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--tm-text-tertiary)]"
                    />
                    <input
                        id={searchId}
                        type="search"
                        value={query}
                        onChange={e => setQuery(e.target.value)}
                        placeholder={groupMode ? '搜索小组、班级或方案' : scope === 'class' ? '搜索年级或班级名称' : '搜索学生姓名或班级'}
                        className="h-11 w-full rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-bg-surface-soft)] pl-9 pr-9 text-[length:var(--tm-font-size-body)] font-medium text-[var(--tm-text-primary)] outline-none placeholder:text-[var(--tm-input-placeholder)] focus:ring-2 focus:ring-[var(--tm-focus-ring)]"
                    />
                    {query && (
                        <button
                            type="button"
                            onClick={() => setQuery('')}
                            aria-label="清空搜索"
                            className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center text-[var(--tm-text-tertiary)]"
                        >
                            <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                    )}
                </div>

                {recommended.length > 0 && (
                    <section aria-label="近音与同姓推荐">
                        <h3 className="mb-2 text-[length:var(--tm-font-size-meta)] font-semibold text-[var(--tm-text-secondary)]">
                            近音与同姓推荐
                        </h3>
                        <div className="space-y-2">
                            {recommended.map(candidate => renderCandidateRow(candidate, true))}
                        </div>
                    </section>
                )}

                <section aria-label={`全部${entityLabel}`}>
                    <h3 className="mb-2 text-[length:var(--tm-font-size-meta)] font-semibold text-[var(--tm-text-secondary)]">
                        {recommended.length > 0 ? `更多${entityLabel}` : `全部${entityLabel}`}
                    </h3>
                    {others.length > 0 ? (
                        <div className="space-y-2">
                            {others.map(candidate => renderCandidateRow(candidate, false))}
                        </div>
                    ) : (
                        <p className="py-8 text-center text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-secondary)]">
                            无匹配结果
                        </p>
                    )}
                </section>
            </div>
        </MobileBottomSheet>
    );
};

/* ============================================================================
 * 5. 单条聚焦「修改指标 / 追加指标」抽屉（三级级联直出 + 加/扣分切换 + 自由小数/0分输入）
 * ========================================================================== */

interface RecordScoreEditSheetProps {
    open: boolean;
    mode?: 'edit' | 'add';
    scope: 'student' | 'class';
    scores: readonly RecordScoreItem[];
    focusScoreIndex?: number;
    onClose: () => void;
    onSave: (nextScores: RecordScoreItem[]) => void;
}

const useRecordScoreEditorModel = ({
    open,
    mode = 'edit',
    scope,
    scores,
    focusScoreIndex = 0,
    onClose,
    onSave,
}: RecordScoreEditSheetProps) => {
    const safeIdx = Math.min(Math.max(0, focusScoreIndex), Math.max(0, scores.length - 1));
    const editingItem = mode === 'edit' ? (scores[safeIdx] ?? null) : null;

    const resolveInitialState = () => {
        const treePaths = getIndicatorTreePaths(scope, scores.map(item => item.label));
        if (mode === 'add') {
            const usedLevelOnes = new Set(scores.map(item => normalizeIndicatorParts(item.label)[0]));
            const existingLabels = new Set(scores.map(item => formatIndicatorPath(normalizeIndicatorParts(item.label))));
            const distinctPath = treePaths.find(path => !usedLevelOnes.has(path[0]))
                ?? treePaths.find(path => !existingLabels.has(formatIndicatorPath(path)))
                ?? treePaths[0]
                ?? ['', '', ''];
            const defaultDirection: 'positive' | 'negative' = (scores[0]?.value ?? 1) < 0 ? 'negative' : 'positive';
            return {
                path: [distinctPath[0], distinctPath[1], distinctPath[2]] as [string, string, string],
                direction: defaultDirection,
                magnitudeText: '1',
            };
        }
        const initialParts = normalizeIndicatorParts(editingItem?.label ?? '');
        const fallback = treePaths[0] ?? ['', '', ''];
        const rawValue = normalizeScoreValue(editingItem?.value ?? 1);
        return {
            path: [
                initialParts[0] ?? fallback[0],
                initialParts[1] ?? fallback[1],
                initialParts[2] ?? fallback[2],
            ] as [string, string, string],
            direction: (rawValue < 0 ? 'negative' : 'positive') as 'positive' | 'negative',
            magnitudeText: String(Math.abs(rawValue)),
        };
    };

    const initial = resolveInitialState();
    const [cascadeSelection, setCascadeSelection] = useState<[string, string, string]>(initial.path);
    const [direction, setDirection] = useState<'positive' | 'negative'>(initial.direction);
    const [magnitudeText, setMagnitudeText] = useState<string>(initial.magnitudeText);
    const scoreInputId = useId();

    const extraPaths = useMemo(() => {
        const currentPath = formatIndicatorPath(cascadeSelection);
        return currentPath ? [...scores.map(item => item.label), currentPath] : scores.map(item => item.label);
    }, [scores, cascadeSelection]);

    const indicatorTreePaths = useMemo(
        () => getIndicatorTreePaths(scope, extraPaths),
        [scope, extraPaths],
    );

    const cascadeOptions = useMemo(
        () => getIndicatorCascadeOptions(indicatorTreePaths, cascadeSelection),
        [indicatorTreePaths, cascadeSelection],
    );

    useEffect(() => {
        if (!open) return;
        const next = resolveInitialState();
        setCascadeSelection(next.path);
        setDirection(next.direction);
        setMagnitudeText(next.magnitudeText);
    }, [open, mode, scope, scores, focusScoreIndex]);

    const handleCascadeChange = (depth: number, value: string) => {
        const nextPath: [string, string, string] = [...cascadeSelection] as [string, string, string];
        nextPath[depth] = value;

        if (depth === 0) {
            const levelTwos = Array.from(new Set(indicatorTreePaths.filter(p => p[0] === value).map(p => p[1])));
            const nextL2 = levelTwos[0] ?? '';
            const levelThrees = Array.from(new Set(indicatorTreePaths.filter(p => p[0] === value && p[1] === nextL2).map(p => p[2])));
            nextPath[1] = nextL2;
            nextPath[2] = levelThrees[0] ?? '';
        } else if (depth === 1) {
            const levelThrees = Array.from(new Set(indicatorTreePaths.filter(p => p[0] === nextPath[0] && p[1] === value).map(p => p[2])));
            nextPath[2] = levelThrees[0] ?? '';
        }

        setCascadeSelection(nextPath);
    };

    const parsedMagnitude = parseDecimalMagnitude(magnitudeText);
    const signedValue = parsedMagnitude === null
        ? null
        : parsedMagnitude === 0
            ? 0
            : direction === 'negative'
                ? normalizeScoreValue(-parsedMagnitude)
                : parsedMagnitude;
    const currentLabel = formatIndicatorPath(cascadeSelection);
    const canSave = Boolean(currentLabel) && signedValue !== null;

    const handleSaveClick = () => {
        if (!canSave || signedValue === null) return;
        if (mode === 'add') {
            const newItem: RecordScoreItem = {
                id: `score_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                label: currentLabel,
                value: signedValue,
            };
            onSave([...scores, newItem]);
            return;
        }
        if (scores.length === 0) {
            onSave([{
                id: `score_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                label: currentLabel,
                value: signedValue,
            }]);
            return;
        }
        onSave(scores.map((item, idx) => idx === safeIdx ? {
            ...item,
            label: currentLabel,
            value: signedValue,
        } : item));
    };

    const handleStepMagnitude = (delta: number) => {
        const base = parsedMagnitude ?? 0;
        if (delta > 0) {
            if (base >= 5) return;
            const next = normalizeScoreValue(Math.min(5, base + delta));
            setMagnitudeText(String(next));
            return;
        }
        if (base > 5) {
            setMagnitudeText('5');
            return;
        }
        const next = normalizeScoreValue(Math.max(0, base + delta));
        setMagnitudeText(String(next));
    };

    const isZeroScore = parsedMagnitude === 0;
    const title = mode === 'add' ? '追加指标' : '修改指标';

    const renderBody = () => (
        <div
            className="flex min-h-0 flex-1 flex-col gap-3 px-[var(--tm-space-4)] pb-3 pt-1"
            data-record-score-editor-body
        >
            <div className="min-h-0 flex-1">
                <EvaluationIndicatorCascadePicker
                    layout="proportional"
                    value={cascadeSelection}
                    options={cascadeOptions}
                    onChange={handleCascadeChange}
                />
            </div>

            <div className="flex shrink-0 items-center justify-between gap-3 pt-0.5">
                <CompactSegmentedControl
                    value={direction}
                    items={[
                        {
                            value: 'positive' as const,
                            label: '加分',
                            activeTextClassName: isZeroScore ? 'text-[var(--tm-text-primary)]' : 'text-[var(--tm-record-positive-text)]',
                        },
                        {
                            value: 'negative' as const,
                            label: '扣分',
                            activeTextClassName: isZeroScore ? 'text-[var(--tm-text-primary)]' : 'text-[var(--tm-record-negative-text)]',
                        },
                    ]}
                    onChange={setDirection}
                    ariaLabel="加分或扣分"
                    semantics="group"
                    shape="subtle"
                    density="compact"
                    motion="sliding"
                    fullWidth
                    className="max-w-[132px] shrink-0"
                />

                <div className="flex min-w-0 flex-1 items-center justify-end gap-1.5">
                    <button
                        type="button"
                        aria-label="分值减1"
                        disabled={(parsedMagnitude ?? 0) <= 0}
                        onClick={() => handleStepMagnitude(-1)}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-[var(--tm-bg-surface-soft)] text-[var(--tm-text-primary)] disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                    >
                        <Minus className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                    </button>
                    <div className="flex min-w-0 flex-1 max-w-[88px] items-center">
                        <label htmlFor={scoreInputId} className="sr-only">输入分值（支持0和小数）</label>
                        <input
                            id={scoreInputId}
                            data-score-decimal-input
                            type="text"
                            inputMode="decimal"
                            value={magnitudeText}
                            onChange={event => setMagnitudeText(sanitizeDecimalInput(event.target.value))}
                            placeholder="0"
                            aria-label="输入分值"
                            className={`tm-numeral h-9 w-full rounded-[8px] border border-[var(--tm-input-border)] bg-[var(--tm-input-bg,#FFFFFF)] px-2 text-center text-[15px] font-bold outline-none placeholder:text-[var(--tm-input-placeholder)] focus:border-[var(--tm-border-control)] ${
                                isZeroScore || signedValue === null
                                    ? 'text-[var(--tm-text-primary)]'
                                    : direction === 'negative'
                                        ? 'text-[var(--tm-record-negative-text)]'
                                        : 'text-[var(--tm-record-positive-text)]'
                            }`}
                        />
                    </div>
                    <button
                        type="button"
                        aria-label="分值加1"
                        disabled={(parsedMagnitude ?? 0) >= 5}
                        onClick={() => handleStepMagnitude(1)}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-[var(--tm-bg-surface-soft)] text-[var(--tm-text-primary)] disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                    >
                        <Plus className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                    </button>
                </div>
            </div>
        </div>
    );

    const renderFooter = () => (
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
                disabled={!canSave}
                onClick={handleSaveClick}
                className={`${mobileSheetActionClass} flex items-center justify-center bg-[var(--tm-brand-primary)] font-semibold text-[var(--tm-brand-primary-foreground)] disabled:bg-[var(--tm-input-disabled-bg)] disabled:text-[var(--tm-input-disabled-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]`}
            >
                确定
            </button>
        </div>
    );

    return { title, renderBody, renderFooter };
};

export const RecordScoreEditContent: React.FC<Omit<RecordScoreEditSheetProps, 'open'>> = ({
    mode = 'edit',
    scope,
    scores,
    focusScoreIndex = 0,
    onClose,
    onSave,
}) => {
    const { title, renderBody, renderFooter } = useRecordScoreEditorModel({
        open: true,
        mode,
        scope,
        scores,
        focusScoreIndex,
        onClose,
        onSave,
    });
    return (
        <div className="tm-gold-sheet flex h-[560px] flex-col overflow-hidden bg-[var(--tm-bg-surface)]" style={sunlitSheetTheme}>
            <MobileSunlitSheetHeader title={title} onClose={onClose} />
            {renderBody()}
            <div className="shrink-0 px-[var(--tm-space-4)] pb-4 pt-2">
                {renderFooter()}
            </div>
        </div>
    );
};

export const RecordScoreEditSheet: React.FC<RecordScoreEditSheetProps> = ({
    open,
    mode = 'edit',
    scope,
    scores,
    focusScoreIndex = 0,
    onClose,
    onSave,
}) => {
    const { title, renderBody, renderFooter } = useRecordScoreEditorModel({
        open,
        mode,
        scope,
        scores,
        focusScoreIndex,
        onClose,
        onSave,
    });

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
            footer={renderFooter()}
            onClose={onClose}
        >
            {renderBody()}
        </MobileBottomSheet>
    );
};

/* ============================================================================
 * 6. 独立修改「AI 评语」抽屉
 * ========================================================================== */

interface RecordCommentEditSheetProps {
    open: boolean;
    comment: string;
    editedByTeacher?: boolean;
    onClose: () => void;
    onSave: (nextComment: string) => void;
}

export const RecordCommentEditSheet: React.FC<RecordCommentEditSheetProps> = ({
    open,
    comment,
    onClose,
    onSave,
}) => {
    const [draft, setDraft] = useState('');
    const commentId = useId();

    useEffect(() => {
        if (open) setDraft(comment);
    }, [open, comment]);

    return (
        <MobileBottomSheet
            open={open}
            title="修改评语"
            showHandle={false}
            contentInset="none"
            sheetClassName="tm-gold-sheet"
            themeVariables={sunlitSheetTheme}
            header={(
                <MobileSunlitSheetHeader
                    title="修改评语"
                    onClose={onClose}
                />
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
                        onClick={() => onSave(draft.trim())}
                        className={`${mobileSheetActionClass} flex items-center justify-center bg-[var(--tm-brand-primary)] font-semibold text-[var(--tm-brand-primary-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]`}
                    >
                        确定
                    </button>
                </div>
            )}
            onClose={onClose}
        >
            <div className="tm-gold-sheet-body pb-2">
                <label htmlFor={commentId} className="sr-only">评价评语</label>
                <textarea
                    id={commentId}
                    rows={4}
                    value={draft}
                    onChange={e => setDraft(e.target.value)}
                    placeholder="请输入评价评语"
                    className="w-full resize-none rounded-[var(--tm-radius-control-compact)] border border-[var(--tm-input-border)] bg-[var(--tm-input-bg,#FFFFFF)] p-3 text-[length:var(--tm-font-size-body)] font-medium leading-6 text-[var(--tm-text-primary)] outline-none placeholder:text-[var(--tm-input-placeholder)] focus:border-[var(--tm-input-focus-border)]"
                />
            </div>
        </MobileBottomSheet>
    );
};

/* ============================================================================
 * 7. 独立「事件补图 / 图片证明」抽屉（拍照、相册多选、示例快选、预览与移除）
 * ========================================================================== */

interface RecordEventPhotosSheetProps {
    open: boolean;
    photos: readonly RecordEventPhoto[];
    eventSummary?: string;
    onClose: () => void;
    onSave: (nextPhotos: RecordEventPhoto[]) => void;
}

export const RecordEventPhotosSheet: React.FC<RecordEventPhotosSheetProps> = ({
    open,
    photos,
    onClose,
    onSave,
}) => {
    const cameraInputRef = useRef<HTMLInputElement>(null);
    const albumInputRef = useRef<HTMLInputElement>(null);

    const remaining = Math.max(0, MAX_EVENT_PHOTOS - photos.length);

    const handleFilesSelected = (files: FileList | null) => {
        if (!files || files.length === 0 || remaining <= 0) return;
        const added: RecordEventPhoto[] = Array.from(files)
            .slice(0, remaining)
            .map((file, idx) => ({
                id: `upload_${Date.now()}_${idx}`,
                url: URL.createObjectURL(file),
                label: file.name.replace(/\.[^.]+$/, ''),
                isObjectUrl: true,
            }));
        onSave([...photos, ...added]);
        onClose();
    };

    return (
        <MobileBottomSheet
            open={open}
            title="添加图片"
            showHandle={false}
            contentInset="none"
            sheetClassName="tm-gold-sheet"
            themeVariables={sunlitSheetTheme}
            header={(
                <MobileSunlitSheetHeader
                    title="添加图片"
                    onClose={onClose}
                />
            )}
            onClose={onClose}
        >
            <div className="tm-rec-action-sheet-body">
                <input
                    ref={cameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="sr-only"
                    onChange={e => {
                        handleFilesSelected(e.target.files);
                        e.target.value = '';
                    }}
                />
                <input
                    ref={albumInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="sr-only"
                    onChange={e => {
                        handleFilesSelected(e.target.files);
                        e.target.value = '';
                    }}
                />

                <div className="tm-rec-action-list">
                    <button
                        type="button"
                        disabled={remaining <= 0}
                        onClick={() => cameraInputRef.current?.click()}
                        className="tm-rec-action-row disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                    >
                        <Camera
                            aria-hidden="true"
                            className="h-[17px] w-[17px] shrink-0 text-[var(--tm-action-icon-neutral)]"
                            strokeWidth={1.9}
                        />
                        <span className="min-w-0 flex-1 text-[length:var(--tm-font-size-body)] font-medium leading-5 text-[var(--tm-text-primary)]">
                            拍照
                        </span>
                    </button>
                    <button
                        type="button"
                        disabled={remaining <= 0}
                        onClick={() => albumInputRef.current?.click()}
                        className="tm-rec-action-row disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                    >
                        <ImageIcon
                            aria-hidden="true"
                            className="h-[17px] w-[17px] shrink-0 text-[var(--tm-action-icon-neutral)]"
                            strokeWidth={1.9}
                        />
                        <span className="min-w-0 flex-1 text-[length:var(--tm-font-size-body)] font-medium leading-5 text-[var(--tm-text-primary)]">
                            相册
                        </span>
                    </button>
                </div>
            </div>
        </MobileBottomSheet>
    );
};

/* ============================================================================
 * 8. 单条子事件「更多操作」抽屉（仅修改子事件卡片内容：追加对象 / 追加指标 / 删除事件）
 * ========================================================================== */

interface RecordEventActionSheetProps {
    open: boolean;
    event: TeacherRecordEvent | null;
    scope: 'student' | 'class';
    isGroupEvent?: boolean;
    onClose: () => void;
    onAddStudents?: () => void;
    onAddGroups?: () => void;
    onAddClasses?: () => void;
    onAddIndicator: () => void;
    onEditTags?: () => void;
    selectedTagCount?: number;
    onDeleteEvent: () => void;
}

export const RecordEventActionContent: React.FC<Omit<RecordEventActionSheetProps, 'open' | 'event'>> = ({
    scope,
    isGroupEvent = false,
    onClose,
    onAddStudents,
    onAddGroups,
    onAddClasses,
    onAddIndicator,
    onEditTags,
    selectedTagCount = 0,
    onDeleteEvent,
}) => {
    const quickAddActions = [
        ...(scope === 'student' && isGroupEvent && onAddGroups
            ? [{ id: 'add-groups', label: '追加小组', icon: Users, onSelect: onAddGroups }]
            : []),
        ...(scope === 'student' && !isGroupEvent && onAddStudents
            ? [{ id: 'add-students', label: '追加学生', icon: UserPlus, onSelect: onAddStudents }]
            : []),
        ...(scope === 'class' && onAddClasses
            ? [{ id: 'add-classes', label: '追加班级', icon: Building2, onSelect: onAddClasses }]
            : []),
        { id: 'add-indicator', label: '追加指标', icon: ListPlus, onSelect: onAddIndicator },
        ...(scope === 'student' && onEditTags
            ? [{
                id: 'edit-tags',
                label: '打标签',
                icon: Tag,
                onSelect: onEditTags,
            }]
            : []),
    ];

    return (
        <div className="tm-rec-action-sheet-body" data-record-event-action-body>
            <div className="tm-rec-action-list" data-event-action-list>
                {quickAddActions.map(action => {
                    const Icon = action.icon;
                    return (
                        <button
                            key={action.id}
                            type="button"
                            onClick={() => {
                                onClose();
                                action.onSelect();
                            }}
                            className="tm-rec-action-row focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                        >
                            <Icon
                                aria-hidden="true"
                                className="h-[17px] w-[17px] shrink-0 text-[var(--tm-action-icon-neutral)]"
                                strokeWidth={1.9}
                            />
                            <span className="min-w-0 flex-1 text-[length:var(--tm-font-size-body)] font-medium leading-5 text-[var(--tm-text-primary)]">
                                {action.label}
                            </span>
                        </button>
                    );
                })}

                <button
                    type="button"
                    onClick={() => {
                        onClose();
                        onDeleteEvent();
                    }}
                    className="tm-rec-action-row tm-rec-action-row--danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                >
                    <Trash2
                        className="h-[17px] w-[17px] shrink-0 text-[var(--tm-action-icon-danger)]"
                        strokeWidth={1.9}
                        aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1 text-[length:var(--tm-font-size-body)] font-medium leading-5 text-[var(--tm-status-negative)]">
                        删除事件
                    </span>
                </button>
            </div>
        </div>
    );
};

export const RecordEventActionSheet: React.FC<RecordEventActionSheetProps> = ({
    open,
    event,
    scope,
    isGroupEvent = false,
    onClose,
    onAddStudents,
    onAddGroups,
    onAddClasses,
    onAddIndicator,
    onEditTags,
    selectedTagCount,
    onDeleteEvent,
}) => (
    <MobileBottomSheet
        open={open && Boolean(event)}
        title="更多操作"
        showHandle={false}
        contentInset="none"
        sheetClassName="tm-gold-sheet"
        themeVariables={sunlitSheetTheme}
        header={(
            <MobileSunlitSheetHeader
                title="更多操作"
                onClose={onClose}
            />
        )}
        onClose={onClose}
    >
        <RecordEventActionContent
            scope={scope}
            isGroupEvent={isGroupEvent}
            onClose={onClose}
            onAddStudents={onAddStudents}
            onAddGroups={onAddGroups}
            onAddClasses={onAddClasses}
            onAddIndicator={onAddIndicator}
            onEditTags={onEditTags}
            selectedTagCount={selectedTagCount}
            onDeleteEvent={onDeleteEvent}
        />
    </MobileBottomSheet>
);
