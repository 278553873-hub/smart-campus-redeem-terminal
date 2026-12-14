import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
    Camera,
    Check,
    ImagePlus,
    ListPlus,
    Minus,
    Plus,
    RefreshCw,
    Search,
    SquarePen,
    Trash2,
    UserPlus,
    Users,
    X,
} from 'lucide-react';
import { ImagePreview } from '../../../components/media/ImageGallery';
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
    RECORD_PROOF_SAMPLE_PHOTOS,
    type RecordEventPhoto,
    type RecordScoreItem,
    type RecordTarget,
    type TeacherRecordEvent,
    type TeacherRecordLog,
} from '../../domain/teacherRecordLogModel';
import RecordIndicatorPath from './RecordIndicatorPath';

const sunlitSheetTheme = recordHomePageVariables as React.CSSProperties;
const MAX_EVENT_PHOTOS = 6;
const QUICK_SCORE_MAGNITUDES = [0, 0.5, 1, 2, 3, 5] as const;
const SCORE_DIRECTION_ITEMS = [
    { value: 'positive' as const, label: '加分' },
    { value: 'negative' as const, label: '扣分' },
];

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

/* ============================================================================
 * 1. 父级「原始录入操作」抽屉（严格收敛为 3 项：修改文案并重新分析 / 直接重新分析 / 删除本次录入）
 * ========================================================================== */

interface RecordParentActionSheetProps {
    log: TeacherRecordLog | null;
    eventCount: number;
    onClose: () => void;
    onEditRawAndReanalyze: (log: TeacherRecordLog) => void;
    onReanalyze: (log: TeacherRecordLog) => void;
    onDeleteSubmission: (log: TeacherRecordLog) => void;
}

export const RecordParentActionSheet: React.FC<RecordParentActionSheetProps> = ({
    log,
    eventCount,
    onClose,
    onEditRawAndReanalyze,
    onReanalyze,
    onDeleteSubmission,
}) => {
    const canAnalyze = Boolean(log && log.type !== 'file');
    const actions = log
        ? [
            ...(canAnalyze
                ? [
                    {
                        id: 'edit-reanalyze',
                        label: '修改文案并重新分析',
                        icon: SquarePen,
                        danger: false,
                        onSelect: () => onEditRawAndReanalyze(log),
                    },
                    {
                        id: 'reanalyze',
                        label: '直接重新分析',
                        icon: RefreshCw,
                        danger: false,
                        onSelect: () => onReanalyze(log),
                    },
                ]
                : []),
            {
                id: 'delete',
                label: '删除本次录入',
                icon: Trash2,
                danger: true,
                onSelect: () => onDeleteSubmission(log),
            },
        ]
        : [];

    return (
        <MobileBottomSheet
            open={Boolean(log)}
            title="原始录入操作"
            showHandle={false}
            contentInset="none"
            sheetClassName="tm-gold-sheet"
            themeVariables={sunlitSheetTheme}
            header={(
                <MobileSunlitSheetHeader
                    title="原始录入操作"
                    subtitle={
                        eventCount > 1
                            ? `针对整段原始录入执行操作（共包含 ${eventCount} 个拆分事件）`
                            : '仅针对原始录入重新识别或整条删除'
                    }
                    onClose={onClose}
                />
            )}
            onClose={onClose}
        >
            <div className="tm-gold-sheet-body pb-4">
                <div className="divide-y divide-[var(--tm-border-subtle)]">
                    {actions.map(action => {
                        const Icon = action.icon;
                        return (
                            <button
                                key={action.id}
                                type="button"
                                onClick={() => {
                                    onClose();
                                    action.onSelect();
                                }}
                                className="flex min-h-[54px] w-full items-center gap-3.5 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)]"
                            >
                                <span
                                    aria-hidden="true"
                                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] ${
                                        action.danger
                                            ? 'bg-[var(--tm-status-negative-soft)] text-[var(--tm-action-icon-danger)]'
                                            : 'bg-[var(--tm-bg-surface-soft)] text-[var(--tm-action-icon-neutral)]'
                                    }`}
                                >
                                    <Icon className="h-[18px] w-[18px]" strokeWidth={2} />
                                </span>
                                <span
                                    className={`text-[length:var(--tm-font-size-card-title)] font-semibold ${
                                        action.danger
                                            ? 'text-[var(--tm-status-negative)]'
                                            : 'text-[var(--tm-text-primary)]'
                                    }`}
                                >
                                    {action.label}
                                </span>
                            </button>
                        );
                    })}
                </div>
            </div>
        </MobileBottomSheet>
    );
};

/* ============================================================================
 * 2. 父级「修改文案并重新分析」抽屉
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
            title="修改文案并重新分析"
            showHandle={false}
            contentInset="none"
            sheetClassName="tm-gold-sheet"
            themeVariables={sunlitSheetTheme}
            header={(
                <MobileSunlitSheetHeader
                    title="修改文案并重新分析"
                    subtitle="修改原始录入后将重新拆分事件并识别对象、评语与指标分值"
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
                        保存并重新分析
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
                    原始录入文案
                </label>
                <textarea
                    id={textareaId}
                    rows={4}
                    value={draft}
                    onChange={event => setDraft(event.target.value)}
                    placeholder="请输入评价描述，例如：赵小美积极帮助同学，值得表扬"
                    className="w-full resize-none rounded-[var(--tm-radius-control-compact)] border border-[var(--tm-input-border)] bg-[var(--tm-input-bg,#FFFFFF)] p-3 text-[length:var(--tm-font-size-body)] font-medium leading-6 text-[var(--tm-text-primary)] outline-none placeholder:text-[var(--tm-input-placeholder)] focus:border-[var(--tm-input-focus-border)]"
                />
                <p className="mt-2 text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)]">
                    支持一段话同时描述多名学生或多种表现，AI 会自动纠偏并拆分为独立事件。
                </p>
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
    const isMultiSelect = !isSwapMode && (groupMode || allowEmpty || multiMode);

    useEffect(() => {
        if (!open) return;
        setDraftTargets(isSwapMode && swapTarget ? [swapTarget] : [...targets]);
        setMultiMode(!isSwapMode && scope === 'student' && targets.length > 1);
        setQuery('');
    }, [open, targets, scope, isSwapMode, swapTarget]);

    const entityLabel = groupMode ? '小组' : scope === 'class' ? '班级' : '学生';
    const unit = groupMode ? '组' : '人';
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
        if (!isMultiSelect || scope === 'class') {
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
        : groupMode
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

    return (
        <MobileBottomSheet
            open={open}
            title={`修改记录${entityLabel}`}
            size="tall"
            showHandle={false}
            contentInset="none"
            sheetClassName="tm-gold-sheet"
            themeVariables={sunlitSheetTheme}
            header={(
                <MobileSunlitSheetHeader
                    title={
                        isSwapMode
                            ? '快速替换学生'
                            : isMultiSelect
                                ? `涉及${entityLabel}（${draftTargets.length}${unit}）`
                                : `修改记录${entityLabel}`
                    }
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
                        className={`${mobileSheetActionClass} flex items-center justify-center bg-[var(--tm-brand-primary)] font-semibold text-[var(--tm-brand-primary-foreground)] disabled:bg-[var(--tm-input-disabled-bg)] disabled:text-[var(--tm-input-disabled-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]`}
                    >
                        保存（{draftTargets.length}{unit}）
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
                            未找到匹配的{entityLabel}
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
    onSave,
}: Omit<RecordScoreEditSheetProps, 'onClose'>) => {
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
    const canDelete = mode === 'edit' && scores.length > 1;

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

    const handleDeleteClick = () => {
        if (!canDelete) return;
        onSave(scores.filter((_, idx) => idx !== safeIdx));
    };

    const title = mode === 'add' ? '追加指标' : '修改指标';

    const renderBody = () => (
        <div className="tm-gold-sheet-body space-y-4 pb-4 pt-1" data-record-score-editor-body>
            <div className="space-y-2">
                <div className="flex min-h-9 items-center justify-between gap-2 rounded-[10px] bg-[var(--tm-bg-surface-soft)] px-3 py-1.5">
                    <RecordIndicatorPath label={currentLabel} className="min-w-0 flex-1" />
                    <span
                        data-score-live-preview
                        className={`tm-numeral shrink-0 text-[length:var(--tm-font-size-card-title)] font-bold ${
                            signedValue === null || signedValue === 0
                                ? 'text-[var(--tm-text-secondary)]'
                                : signedValue < 0
                                    ? 'text-[var(--tm-record-negative-text)]'
                                    : 'text-[var(--tm-record-positive-text)]'
                        }`}
                    >
                        {signedValue === null ? '—' : formatScoreValue(signedValue)}
                    </span>
                </div>
                <EvaluationIndicatorCascadePicker
                    value={cascadeSelection}
                    options={cascadeOptions}
                    onChange={handleCascadeChange}
                />
            </div>

            <div className="space-y-2.5 rounded-[12px] bg-[var(--tm-bg-surface-soft)] p-3">
                <div className="flex items-center gap-2.5">
                    <CompactSegmentedControl
                        value={direction}
                        items={SCORE_DIRECTION_ITEMS}
                        onChange={setDirection}
                        ariaLabel="加分或扣分"
                        shape="subtle"
                        density="compact"
                        motion="sliding"
                        className="w-[124px] shrink-0"
                    />
                    <div className="relative flex min-w-0 flex-1 items-center">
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
                            className="tm-numeral h-10 w-full rounded-[8px] border border-[var(--tm-border-subtle)] bg-[var(--tm-bg-surface)] pl-3 pr-8 text-[16px] font-bold text-[var(--tm-text-primary)] outline-none placeholder:text-[var(--tm-input-placeholder)] focus:border-[var(--tm-border-control)]"
                        />
                        <span
                            aria-hidden="true"
                            className="pointer-events-none absolute right-3 text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-tertiary)]"
                        >
                            分
                        </span>
                    </div>
                </div>

                <div className="grid grid-cols-6 gap-1.5" role="group" aria-label="快捷分值">
                    {QUICK_SCORE_MAGNITUDES.map(preset => {
                        const active = parsedMagnitude !== null && parsedMagnitude === preset;
                        return (
                            <button
                                key={preset}
                                type="button"
                                aria-pressed={active}
                                onClick={() => setMagnitudeText(String(preset))}
                                className={`tm-numeral flex h-9 items-center justify-center rounded-[8px] text-[length:var(--tm-font-size-compact)] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${
                                    active
                                        ? 'bg-[var(--tm-brand-primary)] text-[var(--tm-brand-primary-foreground)]'
                                        : 'bg-[var(--tm-bg-surface)] text-[var(--tm-text-primary)]'
                                }`}
                            >
                                {preset}
                            </button>
                        );
                    })}
                </div>
            </div>
        </div>
    );

    const renderFooter = () => (
        canDelete ? (
            <div className="grid grid-cols-[104px_1fr] gap-2.5">
                <button
                    type="button"
                    onClick={handleDeleteClick}
                    className={`${mobileSheetActionClass} flex items-center justify-center bg-[var(--tm-bg-surface-soft)] font-semibold text-[var(--tm-status-negative)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]`}
                >
                    删除
                </button>
                <button
                    type="button"
                    disabled={!canSave}
                    onClick={handleSaveClick}
                    className={`${mobileSheetActionClass} flex items-center justify-center bg-[var(--tm-brand-primary)] font-semibold text-[var(--tm-brand-primary-foreground)] disabled:bg-[var(--tm-input-disabled-bg)] disabled:text-[var(--tm-input-disabled-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]`}
                >
                    保存
                </button>
            </div>
        ) : (
            <button
                type="button"
                disabled={!canSave}
                onClick={handleSaveClick}
                className={`${mobileSheetActionClass} flex w-full items-center justify-center bg-[var(--tm-brand-primary)] font-semibold text-[var(--tm-brand-primary-foreground)] disabled:bg-[var(--tm-input-disabled-bg)] disabled:text-[var(--tm-input-disabled-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]`}
            >
                {mode === 'add' ? '确认追加' : '保存'}
            </button>
        )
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
        onSave,
    });
    return (
        <div className="tm-gold-sheet flex flex-col bg-[var(--tm-bg-surface)]" style={sunlitSheetTheme}>
            <MobileSunlitSheetHeader title={title} onClose={onClose} />
            {renderBody()}
            <div className="px-[var(--tm-space-4)] pb-4 pt-2">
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
        onSave,
    });

    return (
        <MobileBottomSheet
            open={open}
            title={title}
            size="tall"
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
    editedByTeacher,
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
                    subtitle="可按教学需要微调展示给学生与家长的评语"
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
                        保存评语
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
                <p className="mt-2 text-[length:var(--tm-font-size-badge)] font-medium text-[var(--tm-text-tertiary)]">
                    {editedByTeacher ? '内容由AI生成，已由教师修改' : '内容由AI生成，保存修改后将标注“已由教师修改”'}
                </p>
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
    eventSummary,
    onClose,
    onSave,
}) => {
    const [draftPhotos, setDraftPhotos] = useState<RecordEventPhoto[]>([]);
    const [previewIndex, setPreviewIndex] = useState<number | null>(null);
    const cameraInputRef = useRef<HTMLInputElement>(null);
    const albumInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (open) {
            setDraftPhotos([...photos]);
            setPreviewIndex(null);
        }
    }, [open, photos]);

    const remaining = Math.max(0, MAX_EVENT_PHOTOS - draftPhotos.length);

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
        setDraftPhotos(prev => [...prev, ...added]);
    };

    const handleAddSample = (sample: (typeof RECORD_PROOF_SAMPLE_PHOTOS)[number]) => {
        if (remaining <= 0) return;
        setDraftPhotos(prev => [
            ...prev,
            {
                id: `${sample.id}_${Date.now()}`,
                url: sample.url,
                label: sample.label,
            },
        ]);
    };

    const handleRemovePhoto = (id: string) => {
        setDraftPhotos(prev => prev.filter(item => item.id !== id));
    };

    return (
        <>
            <MobileBottomSheet
                open={open}
                title="补充图片证明"
                showHandle={false}
                contentInset="none"
                sheetClassName="tm-gold-sheet"
                themeVariables={sunlitSheetTheme}
                header={(
                    <MobileSunlitSheetHeader
                        title={`图片证明（${draftPhotos.length}/${MAX_EVENT_PHOTOS}）`}
                        subtitle={eventSummary || '为当前拆分事件补充现场照片或奖状证明'}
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
                            onClick={() => onSave(draftPhotos)}
                            className={`${mobileSheetActionClass} flex items-center justify-center bg-[var(--tm-brand-primary)] font-semibold text-[var(--tm-brand-primary-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]`}
                        >
                            保存图片证明
                        </button>
                    </div>
                )}
                onClose={onClose}
            >
                <div className="tm-gold-sheet-body space-y-4 pb-2">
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

                    {/* 已附图片缩略图网格 */}
                    {draftPhotos.length > 0 ? (
                        <div className="grid grid-cols-3 gap-2.5">
                            {draftPhotos.map((photo, idx) => (
                                <div key={photo.id} className="relative aspect-square overflow-hidden rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-bg-surface-soft)]">
                                    <button
                                        type="button"
                                        onClick={() => setPreviewIndex(idx)}
                                        aria-label={`预览图片 ${idx + 1}`}
                                        className="h-full w-full"
                                    >
                                        <img
                                            src={photo.url}
                                            alt={photo.label || `图片证明 ${idx + 1}`}
                                            className="h-full w-full object-cover"
                                        />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleRemovePhoto(photo.id)}
                                        aria-label={`移除图片 ${idx + 1}`}
                                        className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white"
                                    >
                                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface-soft)] px-4 py-5 text-center">
                            <p className="text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-secondary)]">
                                暂未添加图片证明，可拍照、从相册上传或选用下方现场示例
                            </p>
                        </div>
                    )}

                    {/* 拍照 / 相册双操作 */}
                    <div className="grid grid-cols-2 gap-2.5">
                        <button
                            type="button"
                            disabled={remaining <= 0}
                            onClick={() => cameraInputRef.current?.click()}
                            className="flex min-h-11 items-center justify-center gap-2 rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-bg-surface-soft)] px-3 text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-text-primary)] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                        >
                            <Camera className="h-4 w-4 text-[var(--tm-brand-primary-strong)]" aria-hidden="true" />
                            <span>拍照补图</span>
                        </button>
                        <button
                            type="button"
                            disabled={remaining <= 0}
                            onClick={() => albumInputRef.current?.click()}
                            className="flex min-h-11 items-center justify-center gap-2 rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-bg-surface-soft)] px-3 text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-text-primary)] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                        >
                            <ImagePlus className="h-4 w-4 text-[var(--tm-brand-primary-strong)]" aria-hidden="true" />
                            <span>相册选择</span>
                        </button>
                    </div>

                    {/* 演示快捷示例图 */}
                    <div>
                        <p className="mb-2 text-[length:var(--tm-font-size-meta)] font-semibold text-[var(--tm-text-secondary)]">
                            演示快速补图
                        </p>
                        <div className="grid grid-cols-4 gap-2">
                            {RECORD_PROOF_SAMPLE_PHOTOS.map(sample => (
                                <button
                                    key={sample.id}
                                    type="button"
                                    disabled={remaining <= 0}
                                    onClick={() => handleAddSample(sample)}
                                    className="flex flex-col items-center gap-1 rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-bg-surface-soft)] p-1.5 text-center disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                >
                                    <img
                                        src={sample.url}
                                        alt=""
                                        aria-hidden="true"
                                        className="h-12 w-full rounded-[6px] object-cover"
                                    />
                                    <span className="text-[length:var(--tm-font-size-badge)] font-medium text-[var(--tm-text-secondary)]">
                                        {sample.label}
                                    </span>
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            </MobileBottomSheet>

            {previewIndex !== null && (
                <ImagePreview
                    images={draftPhotos.map(item => item.url)}
                    initialIndex={previewIndex}
                    label="图片证明预览"
                    portalRootId="teacher-mobile-overlay-root"
                    topInset="max(var(--mini-program-status-bar-height, 0px), env(safe-area-inset-top, 0px))"
                    onClose={() => setPreviewIndex(null)}
                />
            )}
        </>
    );
};

/* ============================================================================
 * 8. 单条事件「更多操作 ⋮」精简分组抽屉
 *    - 顶部快捷追加区：追加学生 / 追加小组（小组事件）/ 追加指标；
 *    - 下方分组列表：修改描述重分析 / 重新分析 / 删除事件（外层卡片已有 📷 入口，不再重复放补图）。
 * ========================================================================== */

interface RecordEventActionSheetProps {
    open: boolean;
    event: TeacherRecordEvent | null;
    scope: 'student' | 'class';
    isGroupEvent?: boolean;
    onClose: () => void;
    onAddStudents?: () => void;
    onAddGroups?: () => void;
    onAddIndicator: () => void;
    onEditDescriptionAndReanalyze: () => void;
    onReanalyzeEvent: () => void;
    onDeleteEvent: () => void;
}

export const RecordEventActionContent: React.FC<Omit<RecordEventActionSheetProps, 'open' | 'event'>> = ({
    scope,
    isGroupEvent = false,
    onClose,
    onAddStudents,
    onAddGroups,
    onAddIndicator,
    onEditDescriptionAndReanalyze,
    onReanalyzeEvent,
    onDeleteEvent,
}) => {
    const quickAddActions = [
        ...(scope === 'student' && isGroupEvent && onAddGroups
            ? [{ id: 'add-groups', label: '追加小组', icon: Users, onSelect: onAddGroups }]
            : []),
        ...(scope === 'student' && onAddStudents
            ? [{ id: 'add-students', label: '追加学生', icon: UserPlus, onSelect: onAddStudents }]
            : []),
        { id: 'add-indicator', label: '追加指标', icon: ListPlus, onSelect: onAddIndicator },
    ];

    const listActions = [
        {
            id: 'edit-desc-reanalyze',
            label: '修改描述重分析',
            icon: SquarePen,
            danger: false,
            onSelect: onEditDescriptionAndReanalyze,
        },
        {
            id: 'reanalyze-event',
            label: '重新分析',
            icon: RefreshCw,
            danger: false,
            onSelect: onReanalyzeEvent,
        },
        {
            id: 'delete-event',
            label: '删除事件',
            icon: Trash2,
            danger: true,
            onSelect: onDeleteEvent,
        },
    ];

    const quickAddColsClass = quickAddActions.length >= 3
        ? 'grid-cols-3 gap-2'
        : quickAddActions.length === 2
            ? 'grid-cols-2 gap-2.5'
            : 'grid-cols-1';

    return (
        <div className="tm-gold-sheet-body space-y-3 pb-5 pt-1" data-record-event-action-body>
            <div className={`grid ${quickAddColsClass}`} data-event-quick-add-grid>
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
                            className="flex h-12 items-center justify-center gap-2 rounded-[10px] bg-[var(--tm-bg-surface-soft)] px-3 text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                        >
                            <Icon className="h-4 w-4 shrink-0 text-[var(--tm-text-secondary)]" strokeWidth={2} aria-hidden="true" />
                            <span className="truncate">{action.label}</span>
                        </button>
                    );
                })}
            </div>

            <div className="overflow-hidden rounded-[12px] bg-[var(--tm-bg-surface-soft)] divide-y divide-[var(--tm-border-subtle)]">
                {listActions.map(action => {
                    const Icon = action.icon;
                    return (
                        <button
                            key={action.id}
                            type="button"
                            onClick={() => {
                                onClose();
                                action.onSelect();
                            }}
                            className="flex min-h-[48px] w-full items-center gap-3 px-4 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)]"
                        >
                            <Icon
                                className={`h-4 w-4 shrink-0 ${
                                    action.danger
                                        ? 'text-[var(--tm-action-icon-danger)]'
                                        : 'text-[var(--tm-text-secondary)]'
                                }`}
                                strokeWidth={2}
                                aria-hidden="true"
                            />
                            <span
                                className={`text-[length:var(--tm-font-size-body)] font-semibold ${
                                    action.danger
                                        ? 'text-[var(--tm-status-negative)]'
                                        : 'text-[var(--tm-text-primary)]'
                                }`}
                            >
                                {action.label}
                            </span>
                        </button>
                    );
                })}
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
    onAddIndicator,
    onEditDescriptionAndReanalyze,
    onReanalyzeEvent,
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
            onAddIndicator={onAddIndicator}
            onEditDescriptionAndReanalyze={onEditDescriptionAndReanalyze}
            onReanalyzeEvent={onReanalyzeEvent}
            onDeleteEvent={onDeleteEvent}
        />
    </MobileBottomSheet>
);
