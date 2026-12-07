import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
    Camera,
    Check,
    Copy,
    Flag,
    ImagePlus,
    Minus,
    Plus,
    RefreshCw,
    Search,
    SquarePen,
    Trash2,
    X,
} from 'lucide-react';
import { ImagePreview } from '../../../components/media/ImageGallery';
import EvaluationIndicatorCascadePicker from '../evaluation/EvaluationIndicatorCascadePicker';
import MobileBottomSheet from '../ui/MobileBottomSheet';
import MobileSunlitSheetHeader from '../ui/MobileSunlitSheetHeader';
import { mobileSheetActionClass } from '../ui/mobileSheetActionStyles';
import { recordHomeYellowSheetVariables } from '../../styles/teacherMobileYellowTheme';
import {
    formatIndicatorPath,
    formatScoreValue,
    formatTargetFullLabel,
    getIndicatorCascadeOptions,
    getIndicatorTreePaths,
    normalizeIndicatorParts,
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

const sunlitSheetTheme = recordHomeYellowSheetVariables as React.CSSProperties;
const MAX_EVENT_PHOTOS = 6;
const SCORE_PRESETS = [-5, -3, -2, -1, 1, 2, 3, 5] as const;

/* ============================================================================
 * 1. 父级「评价操作」抽屉（5 项能力完整保留，中性图标 + 危险红删除）
 * ========================================================================== */

interface RecordParentActionSheetProps {
    log: TeacherRecordLog | null;
    eventCount: number;
    onClose: () => void;
    onEditRawAndReanalyze: (log: TeacherRecordLog) => void;
    onReanalyze: (log: TeacherRecordLog) => void;
    onCopyContent: (log: TeacherRecordLog) => void;
    onReport: (log: TeacherRecordLog) => void;
    onDeleteSubmission: (log: TeacherRecordLog) => void;
}

export const RecordParentActionSheet: React.FC<RecordParentActionSheetProps> = ({
    log,
    eventCount,
    onClose,
    onEditRawAndReanalyze,
    onReanalyze,
    onCopyContent,
    onReport,
    onDeleteSubmission,
}) => {
    const canAnalyze = Boolean(log && log.type !== 'file');
    const actions = log
        ? [
            ...(canAnalyze
                ? [
                    {
                        id: 'edit-reanalyze',
                        label: '编辑内容并重新分析',
                        icon: SquarePen,
                        danger: false,
                        onSelect: () => onEditRawAndReanalyze(log),
                    },
                    {
                        id: 'reanalyze',
                        label: '重新分析本次评价',
                        icon: RefreshCw,
                        danger: false,
                        onSelect: () => onReanalyze(log),
                    },
                ]
                : []),
            {
                id: 'copy',
                label: '复制评价内容',
                icon: Copy,
                danger: false,
                onSelect: () => onCopyContent(log),
            },
            {
                id: 'report',
                label: '举报',
                icon: Flag,
                danger: false,
                onSelect: () => onReport(log),
            },
            {
                id: 'delete',
                label: '删除本次评价',
                icon: Trash2,
                danger: true,
                onSelect: () => onDeleteSubmission(log),
            },
        ]
        : [];

    return (
        <MobileBottomSheet
            open={Boolean(log)}
            title="评价操作"
            showHandle={false}
            contentInset="none"
            sheetClassName="tm-gold-sheet"
            themeVariables={sunlitSheetTheme}
            header={(
                <MobileSunlitSheetHeader
                    title="评价操作"
                    subtitle={
                        eventCount > 1
                            ? `对本次评价提交及拆分的 ${eventCount} 个事件执行操作`
                            : '对本次评价提交执行的操作'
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
 * 2. 「编辑内容并重新分析」抽屉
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
            title="编辑评价内容"
            showHandle={false}
            contentInset="none"
            sheetClassName="tm-gold-sheet"
            themeVariables={sunlitSheetTheme}
            header={(
                <MobileSunlitSheetHeader
                    title="编辑内容并重新分析"
                    subtitle="修改原文后将重新识别对象、事件与分值"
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
                    原始记录内容
                </label>
                <textarea
                    id={textareaId}
                    rows={4}
                    value={draft}
                    onChange={event => setDraft(event.target.value)}
                    placeholder="请输入评价描述，例如：赵小美积极帮助同学，值得表扬"
                    className="w-full resize-none rounded-[var(--tm-radius-control-compact)] border border-[var(--tm-border-subtle)] bg-[var(--tm-record-raw-bg)] p-3 text-[length:var(--tm-font-size-body)] font-medium leading-6 text-[var(--tm-text-primary)] outline-none placeholder:text-[var(--tm-input-placeholder)] focus:border-[var(--tm-border-control)]"
                />
                <p className="mt-2 text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)]">
                    支持一句同时描述多名学生或多种表现，AI 会自动拆分为独立事件。
                </p>
            </div>
        </MobileBottomSheet>
    );
};

/* ============================================================================
 * 3. 「举报」轻量反馈抽屉
 * ========================================================================== */

const REPORT_REASONS = [
    'AI 识别对象或事件有误',
    '匹配指标或加扣分不合理',
    'AI 评语表述不当',
    '其他内容异常',
] as const;

interface RecordReportSheetProps {
    log: TeacherRecordLog | null;
    onClose: () => void;
    onSubmit: (log: TeacherRecordLog, reason: string, note: string) => void;
}

export const RecordReportSheet: React.FC<RecordReportSheetProps> = ({ log, onClose, onSubmit }) => {
    const [selectedReason, setSelectedReason] = useState<string>(REPORT_REASONS[0]);
    const [note, setNote] = useState('');
    const noteId = useId();

    useEffect(() => {
        if (log) {
            setSelectedReason(REPORT_REASONS[0]);
            setNote('');
        }
    }, [log]);

    return (
        <MobileBottomSheet
            open={Boolean(log)}
            title="举报异常内容"
            showHandle={false}
            contentInset="none"
            sheetClassName="tm-gold-sheet"
            themeVariables={sunlitSheetTheme}
            header={(
                <MobileSunlitSheetHeader
                    title="举报异常内容"
                    subtitle="你的反馈将用于持续优化 AI 识别准确性"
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
                        disabled={!log}
                        onClick={() => log && onSubmit(log, selectedReason, note.trim())}
                        className={`${mobileSheetActionClass} flex items-center justify-center bg-[var(--tm-brand-primary)] font-semibold text-[var(--tm-brand-primary-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]`}
                    >
                        提交反馈
                    </button>
                </div>
            )}
            onClose={onClose}
        >
            <div className="tm-gold-sheet-body space-y-3 pb-2">
                <div role="radiogroup" aria-label="举报原因" className="space-y-2">
                    {REPORT_REASONS.map(reason => {
                        const checked = selectedReason === reason;
                        return (
                            <button
                                key={reason}
                                type="button"
                                role="radio"
                                aria-checked={checked}
                                onClick={() => setSelectedReason(reason)}
                                className={`flex min-h-11 w-full items-center justify-between rounded-[var(--tm-radius-control-compact)] border px-3.5 py-2.5 text-left text-[length:var(--tm-font-size-body)] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${
                                    checked
                                        ? 'border-[var(--tm-gold-sheet-option-active-border,#F2B807)] bg-[var(--tm-gold-sheet-option-active-bg,#FFFDF2)] text-[var(--tm-text-primary)]'
                                        : 'border-[var(--tm-border-subtle)] bg-[var(--tm-bg-surface)] text-[var(--tm-text-primary)]'
                                }`}
                            >
                                <span>{reason}</span>
                                <span
                                    aria-hidden="true"
                                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                                        checked
                                            ? 'bg-[var(--tm-brand-primary)] text-[var(--tm-brand-primary-foreground)]'
                                            : 'border border-[var(--tm-border-control)] bg-white'
                                    }`}
                                >
                                    {checked && <Check className="h-3.5 w-3.5" strokeWidth={2.5} />}
                                </span>
                            </button>
                        );
                    })}
                </div>
                <div>
                    <label htmlFor={noteId} className="mb-1.5 block text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)]">
                        补充说明（选填）
                    </label>
                    <textarea
                        id={noteId}
                        rows={2}
                        value={note}
                        onChange={event => setNote(event.target.value)}
                        placeholder="可补充具体问题，方便进一步排查"
                        className="w-full resize-none rounded-[var(--tm-radius-control-compact)] border border-[var(--tm-border-subtle)] bg-[var(--tm-record-raw-bg)] px-3 py-2 text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-primary)] outline-none placeholder:text-[var(--tm-input-placeholder)] focus:border-[var(--tm-border-control)]"
                    />
                </div>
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
    allowEmpty = false,
    formatClassReferences,
    onClose,
    onSave,
}) => {
    const [draftTargets, setDraftTargets] = useState<RecordTarget[]>([]);
    const [multiMode, setMultiMode] = useState(false);
    const [query, setQuery] = useState('');
    const searchId = useId();
    const groupMode = scope === 'group';
    const isMultiSelect = groupMode || allowEmpty || multiMode;

    useEffect(() => {
        if (!open) return;
        setDraftTargets([...targets]);
        setMultiMode(scope === 'student' && targets.length > 1);
        setQuery('');
    }, [open, targets, scope]);

    const entityLabel = groupMode ? '小组' : scope === 'class' ? '班级' : '学生';
    const unit = groupMode ? '组' : '人';
    const primaryTarget = !groupMode && targets.length === 1 ? targets[0] : null;
    const sameTarget = (left: RecordTarget, right: RecordTarget) => left.id === right.id && (groupMode || left.name === right.name);

    const mergedPool = useMemo(() => {
        const list = [...targets, ...candidates];
        return list.filter(
            (item, index, arr) => arr.findIndex(other => other.id === item.id && (groupMode || other.name === item.name)) === index,
        );
    }, [targets, candidates, groupMode]);

    const { recommended, others } = useMemo(
        () => rankSwapCandidates(primaryTarget, mergedPool, query),
        [primaryTarget, mergedPool, query],
    );

    const isSelected = (candidate: RecordTarget) =>
        draftTargets.some(item => sameTarget(item, candidate));

    const handlePickCandidate = (candidate: RecordTarget) => {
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

    const subtitle = groupMode ? undefined : primaryTarget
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
                    title={isMultiSelect ? `涉及${entityLabel}（${draftTargets.length}${unit}）` : `修改记录${entityLabel}`}
                    subtitle={subtitle}
                    rightAction={scope === 'student' && !allowEmpty ? (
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
 * 5. 独立修改「指标与分值」抽屉（三级级联 + 快速分值/步进 + 支持添加多指标）
 * ========================================================================== */

interface RecordScoreEditSheetProps {
    open: boolean;
    scope: 'student' | 'class';
    scores: readonly RecordScoreItem[];
    focusScoreIndex?: number;
    onClose: () => void;
    onSave: (nextScores: RecordScoreItem[]) => void;
}

export const RecordScoreEditSheet: React.FC<RecordScoreEditSheetProps> = ({
    open,
    scope,
    scores,
    focusScoreIndex = 0,
    onClose,
    onSave,
}) => {
    const [draftScores, setDraftScores] = useState<RecordScoreItem[]>([]);
    const [activeScoreIndex, setActiveScoreIndex] = useState<number | null>(null);
    const [cascadeSelection, setCascadeSelection] = useState<[string, string, string]>(['', '', '']);

    const extraPaths = useMemo(() => draftScores.map(item => item.label), [draftScores]);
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
        const cloned = scores.map(item => ({ ...item }));
        setDraftScores(cloned);
        const safeIdx = Math.min(Math.max(0, focusScoreIndex), Math.max(0, cloned.length - 1));
        setActiveScoreIndex(cloned.length === 1 ? 0 : safeIdx);
        const initialParts = normalizeIndicatorParts(cloned[safeIdx]?.label ?? '');
        const fallback = getIndicatorTreePaths(scope, cloned.map(item => item.label))[0] ?? ['', '', ''];
        setCascadeSelection([
            initialParts[0] ?? fallback[0],
            initialParts[1] ?? fallback[1],
            initialParts[2] ?? fallback[2],
        ]);
    }, [open, scores, focusScoreIndex, scope]);

    const openCascadeForScore = (index: number) => {
        if (activeScoreIndex === index) {
            setActiveScoreIndex(null);
            return;
        }
        const parts = normalizeIndicatorParts(draftScores[index]?.label ?? '');
        const fallbackPath = indicatorTreePaths[0] ?? ['', '', ''];
        setCascadeSelection([
            parts[0] ?? fallbackPath[0],
            parts[1] ?? fallbackPath[1],
            parts[2] ?? fallbackPath[2],
        ]);
        setActiveScoreIndex(index);
    };

    const handleCascadeChange = (depth: number, value: string) => {
        if (activeScoreIndex === null) return;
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
        if (nextPath[0] && nextPath[1] && nextPath[2]) {
            const formatted = formatIndicatorPath(nextPath);
            setDraftScores(prev => prev.map((item, idx) => idx === activeScoreIndex ? { ...item, label: formatted } : item));
        }
    };

    const handleScoreValueChange = (index: number, nextValue: number) => {
        if (nextValue === 0) return;
        setDraftScores(prev => prev.map((item, idx) => idx === index ? { ...item, value: nextValue } : item));
    };

    const handleAddIndicator = () => {
        const defaultPath = indicatorTreePaths[0];
        if (!defaultPath) return;
        const newItem: RecordScoreItem = {
            id: `score_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            label: formatIndicatorPath(defaultPath),
            value: 1,
        };
        setDraftScores(prev => {
            const next = [...prev, newItem];
            setActiveScoreIndex(next.length - 1);
            setCascadeSelection([defaultPath[0], defaultPath[1], defaultPath[2]]);
            return next;
        });
    };

    const handleRemoveIndicator = (index: number) => {
        if (draftScores.length <= 1) return;
        setDraftScores(prev => prev.filter((_, idx) => idx !== index));
        setActiveScoreIndex(null);
    };

    return (
        <MobileBottomSheet
            open={open}
            title="修改指标与分值"
            size="tall"
            showHandle={false}
            contentInset="none"
            sheetClassName="tm-gold-sheet"
            themeVariables={sunlitSheetTheme}
            header={(
                <MobileSunlitSheetHeader
                    title="修改指标与分值"
                    subtitle="支持三级级联切换指标、增删指标与加扣分调整"
                    rightAction={(
                        <button
                            type="button"
                            onClick={handleAddIndicator}
                            className="inline-flex min-h-11 items-center gap-0.5 px-2 text-[length:var(--tm-font-size-meta)] font-semibold text-[var(--tm-brand-primary-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                        >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>加指标</span>
                        </button>
                    )}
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
                        disabled={draftScores.length === 0}
                        onClick={() => onSave(draftScores)}
                        className={`${mobileSheetActionClass} flex items-center justify-center bg-[var(--tm-brand-primary)] font-semibold text-[var(--tm-brand-primary-foreground)] disabled:bg-[var(--tm-input-disabled-bg)] disabled:text-[var(--tm-input-disabled-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]`}
                    >
                        保存修改
                    </button>
                </div>
            )}
            onClose={onClose}
        >
            <div className="tm-gold-sheet-body space-y-3 pb-4">
                {draftScores.map((scoreItem, index) => {
                    const isPickerOpen = activeScoreIndex === index;
                    const isNeg = scoreItem.value < 0;
                    return (
                        <div
                            key={scoreItem.id}
                            className="space-y-2.5 rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface-soft)] p-3"
                        >
                            <div className="flex items-center justify-between gap-2">
                                <button
                                    type="button"
                                    onClick={() => openCascadeForScore(index)}
                                    aria-expanded={isPickerOpen}
                                    className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 rounded-[var(--tm-radius-control-compact)] bg-white px-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                >
                                    <RecordIndicatorPath label={scoreItem.label} className="min-w-0 flex-1" />
                                    <span className="shrink-0 text-[length:var(--tm-font-size-meta)] font-semibold text-[var(--tm-brand-primary-strong)]">
                                        {isPickerOpen ? '收起' : '切换'}
                                    </span>
                                </button>
                                {draftScores.length > 1 && (
                                    <button
                                        type="button"
                                        onClick={() => handleRemoveIndicator(index)}
                                        aria-label={`移除第${index + 1}条指标`}
                                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--tm-radius-control-compact)] bg-white text-[var(--tm-status-negative)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                    >
                                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                                    </button>
                                )}
                            </div>

                            {isPickerOpen && (
                                <EvaluationIndicatorCascadePicker
                                    value={cascadeSelection}
                                    options={cascadeOptions}
                                    onChange={handleCascadeChange}
                                />
                            )}

                            <div className="flex items-center justify-between gap-2">
                                <div className="grid flex-1 grid-cols-4 gap-1.5">
                                    {SCORE_PRESETS.map(preset => {
                                        const active = scoreItem.value === preset;
                                        const presetNeg = preset < 0;
                                        return (
                                            <button
                                                key={preset}
                                                type="button"
                                                aria-pressed={active}
                                                onClick={() => handleScoreValueChange(index, preset)}
                                                className={`tm-numeral flex min-h-11 items-center justify-center rounded-[var(--tm-radius-control-compact)] text-[length:var(--tm-font-size-compact)] font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${
                                                    active
                                                        ? presetNeg
                                                            ? 'bg-[var(--tm-record-negative-text)] text-white'
                                                            : 'bg-[var(--tm-record-positive-text)] text-white'
                                                        : presetNeg
                                                            ? 'bg-white text-[var(--tm-record-negative-text)]'
                                                            : 'bg-white text-[var(--tm-record-positive-text)]'
                                                }`}
                                            >
                                                {formatScoreValue(preset)}
                                            </button>
                                        );
                                    })}
                                </div>
                                <div className="flex shrink-0 items-center gap-1 rounded-[var(--tm-radius-control-compact)] bg-white p-1">
                                    <button
                                        type="button"
                                        aria-label="分值减1"
                                        onClick={() => handleScoreValueChange(index, scoreItem.value === 1 ? -1 : scoreItem.value - 1)}
                                        className="flex h-11 w-9 items-center justify-center rounded-[6px] bg-[var(--tm-bg-surface-soft)] text-[var(--tm-text-primary)]"
                                    >
                                        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                                    </button>
                                    <span
                                        className={`tm-numeral min-w-[30px] text-center text-[length:var(--tm-font-size-card-title)] font-bold ${
                                            isNeg ? 'text-[var(--tm-record-negative-text)]' : 'text-[var(--tm-record-positive-text)]'
                                        }`}
                                    >
                                        {formatScoreValue(scoreItem.value)}
                                    </span>
                                    <button
                                        type="button"
                                        aria-label="分值加1"
                                        onClick={() => handleScoreValueChange(index, scoreItem.value === -1 ? 1 : scoreItem.value + 1)}
                                        className="flex h-11 w-9 items-center justify-center rounded-[6px] bg-[var(--tm-bg-surface-soft)] text-[var(--tm-text-primary)]"
                                    >
                                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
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
                    className="w-full resize-none rounded-[var(--tm-radius-control-compact)] border border-[var(--tm-border-subtle)] bg-[var(--tm-record-raw-bg)] p-3 text-[length:var(--tm-font-size-body)] font-medium leading-6 text-[var(--tm-text-primary)] outline-none placeholder:text-[var(--tm-input-placeholder)] focus:border-[var(--tm-border-control)]"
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
 * 8. 单条拆分事件「事件操作 ⋮」轻量抽屉（补充图片证明 / 删除该事件）
 * ========================================================================== */

interface RecordEventActionSheetProps {
    open: boolean;
    event: TeacherRecordEvent | null;
    isOnlyEvent: boolean;
    onClose: () => void;
    onEditPhotos: () => void;
    onDeleteEvent: () => void;
}

export const RecordEventActionSheet: React.FC<RecordEventActionSheetProps> = ({
    open,
    event,
    isOnlyEvent,
    onClose,
    onEditPhotos,
    onDeleteEvent,
}) => {
    const photoCount = event?.photos?.length ?? 0;
    return (
        <MobileBottomSheet
            open={open && Boolean(event)}
            title="事件操作"
            showHandle={false}
            contentInset="none"
            sheetClassName="tm-gold-sheet"
            themeVariables={sunlitSheetTheme}
            header={(
                <MobileSunlitSheetHeader
                    title="事件操作"
                    subtitle="直接点击卡片内的评语、时间、对象或分值即可单独修改"
                    onClose={onClose}
                />
            )}
            onClose={onClose}
        >
            <div className="tm-gold-sheet-body pb-4">
                <div className="divide-y divide-[var(--tm-border-subtle)]">
                    <button
                        type="button"
                        onClick={() => {
                            onClose();
                            onEditPhotos();
                        }}
                        className="flex min-h-[54px] w-full items-center gap-3.5 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)]"
                    >
                        <span
                            aria-hidden="true"
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--tm-bg-surface-soft)] text-[var(--tm-action-icon-neutral)]"
                        >
                            <Camera className="h-[18px] w-[18px]" strokeWidth={2} />
                        </span>
                        <span className="text-[length:var(--tm-font-size-card-title)] font-semibold text-[var(--tm-text-primary)]">
                            {photoCount > 0 ? `管理图片证明（已传 ${photoCount} 张）` : '补充图片证明'}
                        </span>
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            onClose();
                            onDeleteEvent();
                        }}
                        className="flex min-h-[54px] w-full items-center gap-3.5 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)]"
                    >
                        <span
                            aria-hidden="true"
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--tm-status-negative-soft)] text-[var(--tm-action-icon-danger)]"
                        >
                            <Trash2 className="h-[18px] w-[18px]" strokeWidth={2} />
                        </span>
                        <span className="text-[length:var(--tm-font-size-card-title)] font-semibold text-[var(--tm-status-negative)]">
                            {isOnlyEvent ? '删除这条评价记录' : '删除该拆分事件'}
                        </span>
                    </button>
                </div>
            </div>
        </MobileBottomSheet>
    );
};
