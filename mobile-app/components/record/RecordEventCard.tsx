import React, { useId, useState } from 'react';
import {
    AlertCircle,
    ArrowLeftRight,
    ChevronRight,
    Image as ImageIcon,
    Loader2,
    MoreHorizontal,
    Plus,
    UserX,
    X,
} from 'lucide-react';
import {
    resolveRecordTags,
    type SchoolRecordTag,
} from '../../../shared/recordTags';
import { RecordTagBadge } from './RecordTagBadge';
import { ImagePreview } from '../../../components/media/ImageGallery';
import {
    formatScoreValue,
    formatTargetFullLabel,
    getRecordEventStudents,
    getRecordTargetKind,
    resolveEventTone,
    type RecordScoreItem,
    type RecordTarget,
    type RecordTargetKind,
    type TeacherRecordEvent,
} from '../../domain/teacherRecordLogModel';
import RecordIndicatorPath from './RecordIndicatorPath';
import './RecordCards.css';

interface RecordEventCardProps {
    event: TeacherRecordEvent;
    eventIndex: number;
    scope: 'student' | 'class';
    formatClassReferences?: (value: string) => string;
    onEditTargets: (event: TeacherRecordEvent, targetKind?: RecordTargetKind) => void;
    onViewAllStudents?: (event: TeacherRecordEvent) => void;
    onAddStudents?: (event: TeacherRecordEvent) => void;
    onQuickSwapStudent?: (event: TeacherRecordEvent, student: RecordTarget) => void;
    onQuickRemoveStudent?: (event: TeacherRecordEvent, student: RecordTarget) => void;
    onViewAllGroups?: (event: TeacherRecordEvent) => void;
    onQuickSwapGroup?: (event: TeacherRecordEvent, group: RecordTarget) => void;
    onQuickRemoveGroup?: (event: TeacherRecordEvent, group: RecordTarget) => void;
    onSetGroupOnly?: (event: TeacherRecordEvent) => void;
    onEditScores: (event: TeacherRecordEvent, focusScoreIndex?: number) => void;
    onQuickRemoveScore?: (event: TeacherRecordEvent, scoreIndex: number, scoreItem: RecordScoreItem) => void;
    onEditComment: (event: TeacherRecordEvent) => void;
    onEditDate: (event: TeacherRecordEvent) => void;
    onEditPhotos: (event: TeacherRecordEvent) => void;
    onRemovePhoto?: (event: TeacherRecordEvent, photoIndex: number) => void;
    availableTags?: readonly SchoolRecordTag[];
    onEditTags?: (event: TeacherRecordEvent) => void;
    onOpenEventActions: (event: TeacherRecordEvent) => void;
}

const MAX_EVENT_PHOTOS = 6;

/**
 * 方案 1 · 透光玻璃 S 标子事件卡片：
 * - 左上角：透光磨砂玻璃 S 曲线角标（统一显示「事件 1」「事件 2」）；
 * - 右上角：仅 2 个轻图标（📷 补图 + ··· 本事件更多操作），释放下方全字段右箭头 › 0 偏差垂直对齐；
 * - 主体双列网格统一 12px/500（仅分数 14px/700 无「分」字），顺序：时间 → 对象（学生行内 ⇄/× 快改或小组双排/班级）→ 得分 → 评语 → 可选配图。
 */
const RecordEventCard: React.FC<RecordEventCardProps> = ({
    event,
    eventIndex,
    scope,
    formatClassReferences,
    onEditTargets,
    onViewAllStudents,
    onAddStudents,
    onQuickSwapStudent,
    onQuickRemoveStudent,
    onViewAllGroups,
    onQuickSwapGroup,
    onQuickRemoveGroup,
    onSetGroupOnly,
    onEditScores,
    onQuickRemoveScore,
    onEditComment,
    onEditDate,
    onEditPhotos,
    onRemovePhoto,
    availableTags,
    onEditTags,
    onOpenEventActions,
}) => {
    const [previewPhotoIndex, setPreviewPhotoIndex] = useState<number | null>(null);
    const rimGradientId = useId();

    const tone = resolveEventTone(event);
    const hasTargets = event.targets.length > 0;
    const visualTone = !hasTargets ? 'unmatched' : tone;
    const eventPhotos = event.photos ?? [];
    const resolvedTags = availableTags?.length ? resolveRecordTags(event.tagIds, availableTags) : [];
    const showTagRow = scope === 'student' && resolvedTags.length > 0;
    const kind = getRecordTargetKind(event, scope);
    const isGroup = kind === 'group';
    const entityLabel = isGroup ? '小组' : kind === 'class' ? '班级' : '学生';
    const groupTargetsList = isGroup ? event.targets.filter(target => target.group) : [];
    const groupStudents = isGroup ? getRecordEventStudents(event) : [];

    const renderStudentQuickRows = (
        students: readonly RecordTarget[],
        targetKindForEdit: RecordTargetKind = 'student',
    ) => {
        const shown = students.length > 3 ? students.slice(0, 2) : students;
        const canRemove = students.length > 1;
        return (
            <div className="tm-rec-stu-list">
                {shown.map(student => {
                    const fullLabel = formatTargetFullLabel(student, formatClassReferences);
                    const handleSwapClick = () => (
                        onQuickSwapStudent
                            ? onQuickSwapStudent(event, student)
                            : onEditTargets(event, targetKindForEdit)
                    );
                    return (
                        <div key={`${student.id}-${student.name}`} className="tm-rec-stu-item">
                            <button
                                type="button"
                                onClick={handleSwapClick}
                                aria-label={`替换学生：${fullLabel}`}
                                className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                            >
                                <span className="tm-rec-stu-name-btn">{fullLabel}</span>
                                <span className="tm-rec-micro-op shrink-0" aria-hidden="true">
                                    <ArrowLeftRight className="h-3 w-3" />
                                </span>
                            </button>
                            {canRemove && onQuickRemoveStudent && (
                                <button
                                    type="button"
                                    onClick={() => onQuickRemoveStudent(event, student)}
                                    aria-label={`移除学生：${student.name}`}
                                    title="移除"
                                    className="tm-rec-micro-op shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                >
                                    <X className="h-[11px] w-[11px]" aria-hidden="true" />
                                </button>
                            )}
                        </div>
                    );
                })}
                {students.length > 3 && (
                    <button
                        type="button"
                        onClick={() => (
                            onViewAllStudents
                                ? onViewAllStudents(event)
                                : onEditTargets(event, targetKindForEdit)
                        )}
                        aria-label={`查看并管理全部 ${students.length} 名学生`}
                        className="tm-rec-more-bar focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                    >
                        <span>等共{students.length}名学生</span>
                        <ChevronRight className="tm-rec-row-chev h-[11px] w-[11px]" aria-hidden="true" />
                    </button>
                )}
            </div>
        );
    };

    /** 小组事件下的同步成员展示：只允许从本小组成员中勾选/移除/不选，禁止替换成组外学生 */
    const renderGroupMemberRows = (students: readonly RecordTarget[]) => {
        const shown = students.length > 3 ? students.slice(0, 2) : students;
        const openMemberSync = () => (
            onViewAllStudents
                ? onViewAllStudents(event)
                : onEditTargets(event, 'student')
        );
        return (
            <div className="tm-rec-stu-list">
                {shown.map(student => {
                    const fullLabel = formatTargetFullLabel(student, formatClassReferences);
                    return (
                        <div key={`${student.id}-${student.name}`} className="tm-rec-stu-item">
                            <button
                                type="button"
                                onClick={openMemberSync}
                                aria-label={`调整同步小组成员：${fullLabel}`}
                                className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                            >
                                <span className="tm-rec-stu-name-btn">{fullLabel}</span>
                            </button>
                            {onQuickRemoveStudent && (
                                <button
                                    type="button"
                                    onClick={() => onQuickRemoveStudent(event, student)}
                                    aria-label={`取消同步给学生：${student.name}`}
                                    title="取消同步"
                                    className="tm-rec-micro-op shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                >
                                    <X className="h-[11px] w-[11px]" aria-hidden="true" />
                                </button>
                            )}
                        </div>
                    );
                })}
                <button
                    type="button"
                    onClick={openMemberSync}
                    aria-label={students.length > 3 ? `调整同步加分的 ${students.length} 名小组成员` : '调整同步加分小组成员'}
                    className="tm-rec-more-bar focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                >
                    <span>{students.length > 3 ? `等共${students.length}名学生` : '调整同步成员'}</span>
                    <ChevronRight className="tm-rec-row-chev h-[11px] w-[11px]" aria-hidden="true" />
                </button>
            </div>
        );
    };

    const renderGroupQuickRows = (groups: readonly RecordTarget[]) => {
        const shown = groups.length > 3 ? groups.slice(0, 2) : groups;
        const canRemove = groups.length > 1;
        return (
            <div className="tm-rec-stu-list">
                {shown.map(groupTarget => {
                    const groupLabel = [
                        formatTargetFullLabel(groupTarget, formatClassReferences),
                        groupTarget.group?.planName,
                    ].filter(Boolean).join(' · ');
                    const handleSwapClick = () => (
                        onQuickSwapGroup
                            ? onQuickSwapGroup(event, groupTarget)
                            : onEditTargets(event, 'group')
                    );
                    return (
                        <div key={`${groupTarget.id}-${groupTarget.group?.planId ?? ''}`} className="tm-rec-stu-item">
                            <button
                                type="button"
                                onClick={handleSwapClick}
                                aria-label={`替换小组：${groupLabel}`}
                                className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                            >
                                <span className="tm-rec-stu-name-btn">{groupLabel}</span>
                                <span className="tm-rec-micro-op shrink-0" aria-hidden="true">
                                    <ArrowLeftRight className="h-3 w-3" />
                                </span>
                            </button>
                            {canRemove && onQuickRemoveGroup && (
                                <button
                                    type="button"
                                    onClick={() => onQuickRemoveGroup(event, groupTarget)}
                                    aria-label={`移除小组：${groupTarget.name}`}
                                    title="移除"
                                    className="tm-rec-micro-op shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                >
                                    <X className="h-[11px] w-[11px]" aria-hidden="true" />
                                </button>
                            )}
                        </div>
                    );
                })}
                {groups.length > 3 && (
                    <button
                        type="button"
                        onClick={() => (
                            onViewAllGroups
                                ? onViewAllGroups(event)
                                : onEditTargets(event, 'group')
                        )}
                        aria-label={`查看并管理全部 ${groups.length} 个小组`}
                        className="tm-rec-more-bar focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                    >
                        <span>等共{groups.length}个小组</span>
                        <ChevronRight className="tm-rec-row-chev h-[11px] w-[11px]" aria-hidden="true" />
                    </button>
                )}
            </div>
        );
    };

    const renderTargetRows = () => {
        if (!hasTargets) {
            return (
                <div className="tm-rec-kv-row">
                    <span data-record-target-kind={kind} className="tm-rec-kv-label">
                        {entityLabel}
                    </span>
                    <button
                        type="button"
                        onClick={() => (kind === 'student' && onAddStudents ? onAddStudents(event) : onEditTargets(event))}
                        aria-label={`未匹配到${entityLabel}，点击选择`}
                        className="tm-rec-kv-val tm-rec-kv-val--center text-[var(--tm-record-unmatched-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                    >
                        <span className="tm-rec-kv-val-txt inline-flex items-center gap-1">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>未匹配到{entityLabel}，点此选择</span>
                        </span>
                        <ChevronRight className="tm-rec-row-chev h-[11px] w-[11px]" aria-hidden="true" />
                    </button>
                </div>
            );
        }

        if (isGroup) {
            return (
                <>
                    <div className="tm-rec-kv-row">
                        <span data-record-target-kind="group" className="tm-rec-kv-label">
                            小组
                        </span>
                        {renderGroupQuickRows(groupTargetsList)}
                    </div>
                    <div className="tm-rec-kv-row">
                        <span data-record-target-kind="student" className="tm-rec-kv-label">
                            学生
                        </span>
                        {groupStudents.length > 0 ? (
                            renderGroupMemberRows(groupStudents)
                        ) : (
                            <button
                                type="button"
                                onClick={() => (onViewAllStudents ? onViewAllStudents(event) : onEditTargets(event, 'student'))}
                                aria-label="开启同步计入小组内学生"
                                className="tm-rec-kv-val tm-rec-kv-val--center tm-rec-kv-val--muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                            >
                                <span className="tm-rec-kv-val-txt">未同步计入学生个人</span>
                                <ChevronRight className="tm-rec-row-chev h-[11px] w-[11px]" aria-hidden="true" />
                            </button>
                        )}
                    </div>
                </>
            );
        }

        if (kind === 'class') {
            const classSummary = event.targets
                .map(target => formatTargetFullLabel(target, formatClassReferences))
                .join('，');
            return (
                <div className="tm-rec-kv-row">
                    <span data-record-target-kind="class" className="tm-rec-kv-label">
                        班级
                    </span>
                    <button
                        type="button"
                        onClick={() => onEditTargets(event, 'class')}
                        aria-label={`修改评价班级：${classSummary}`}
                        className="tm-rec-kv-val tm-rec-kv-val--center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                    >
                        <span className="tm-rec-kv-val-txt">{classSummary}</span>
                        <ChevronRight className="tm-rec-row-chev h-[11px] w-[11px]" aria-hidden="true" />
                    </button>
                </div>
            );
        }

        return (
            <div className="tm-rec-kv-row">
                <span data-record-target-kind="student" className="tm-rec-kv-label">
                    学生
                </span>
                {renderStudentQuickRows(event.targets, 'student')}
            </div>
        );
    };

    if (!hasTargets) {
        if (event.reanalyzing) {
            return (
                <article
                    data-record-event-card
                    data-event-tone="unmatched"
                    aria-busy="true"
                    className="rounded-[var(--tm-record-event-radius,14px)] bg-[var(--tm-bg-surface)] px-3.5 py-3 [box-shadow:var(--tm-record-event-shadow)]"
                >
                    <div role="status" aria-live="polite" className="flex items-center gap-2 text-[var(--tm-brand-primary-strong)]">
                        <Loader2 className="h-4 w-4 shrink-0 motion-safe:animate-spin" aria-hidden="true" />
                        <span className="text-[12px] font-semibold">正在匹配指标与评语…</span>
                    </div>
                </article>
            );
        }

        const snippet = event.eventDescription?.trim();
        return (
            <article
                data-record-event-card
                data-event-tone="unmatched"
                data-record-unmatched-block
                className="rounded-[var(--tm-record-event-radius,14px)] px-3.5 py-3 [background:var(--tm-record-unmatched-surface)] [box-shadow:var(--tm-record-event-shadow),inset_0_1px_0_rgba(255,255,255,0.85)]"
            >
                <div className="flex items-start gap-2">
                    <span
                        className="mt-0.5 inline-flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-[rgba(184,79,4,0.10)] text-[var(--tm-record-unmatched-text)]"
                        aria-hidden="true"
                    >
                        <UserX className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-semibold leading-[19px] text-[var(--tm-record-unmatched-text)]">
                            事件 {eventIndex + 1} · 未匹配到{entityLabel}
                        </p>
                        <p className="mt-0.5 text-[12px] font-medium leading-[18px] text-[var(--tm-text-secondary)]">
                            {snippet ? `「${snippet}」` : ''}选定{entityLabel}后将自动匹配指标与评语。
                        </p>
                    </div>
                </div>
                <div className="mt-2.5">
                    <button
                        type="button"
                        onClick={() => onEditTargets(event)}
                        aria-label={`选择${entityLabel}并继续识别`}
                        className="inline-flex h-[34px] w-full items-center justify-center rounded-[var(--tm-radius-control-compact,8px)] bg-[var(--tm-brand-primary)] px-3.5 text-[12px] font-semibold text-[var(--tm-brand-primary-foreground)] transition-colors active:bg-[var(--tm-brand-primary-active)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                    >
                        选择{entityLabel}并继续
                    </button>
                </div>
            </article>
        );
    }

    return (
        <article
            data-record-event-card
            data-event-tone={visualTone}
            aria-busy={event.reanalyzing || undefined}
            className="tm-rec-evt-card"
        >
            {/* 透光磨砂玻璃 S 曲线角标（单卡与多卡均显示「事件 1」「事件 2」） */}
            <div className="tm-rec-glass-emitter" aria-hidden="true">
                <div className="tm-rec-glass-core" />
                <div className="tm-rec-glass-bloom" />
            </div>
            <div className="tm-rec-glass-veil" aria-hidden="true" />
            <svg
                className="tm-rec-glass-rim"
                width="82"
                height="29"
                viewBox="0 0 82 29"
                fill="none"
                aria-hidden="true"
            >
                <defs>
                    <linearGradient id={rimGradientId} x1="0" y1="26" x2="80" y2="0.5" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
                        <stop offset="14%" stopColor="#FFFFFF" stopOpacity="0.72" />
                        <stop offset="72%" stopColor="#FFFFFF" stopOpacity="0.90" />
                        <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.92" />
                    </linearGradient>
                </defs>
                <path
                    d="M0 28 C0 23.8 3.2 21 8 21 H50 C64 21 66 0.5 80 0.5"
                    stroke={`url(#${rimGradientId})`}
                    strokeWidth="1"
                    strokeLinecap="round"
                />
            </svg>
            <span className="tm-rec-glass-label" data-record-event-badge>
                事件 {eventIndex + 1}
            </span>

            {/* 单事件局部重分析加载遮罩 */}
            {event.reanalyzing && (
                <div
                    role="status"
                    aria-live="polite"
                    className="absolute inset-0 z-10 flex items-center justify-center gap-2 rounded-[var(--tm-record-event-radius,14px)] bg-white/78 backdrop-blur-sm"
                >
                    <Loader2 className="h-4 w-4 shrink-0 text-[var(--tm-brand-primary-strong)] motion-safe:animate-spin" aria-hidden="true" />
                    <span className="text-[12px] font-semibold text-[var(--tm-brand-primary-strong)]">
                        正在重新分析本事件…
                    </span>
                </div>
            )}

            {/* 顶边带右侧 2 个轻图标（📷 补图 + ··· 更多操作） */}
            <div className="tm-rec-evt-top-ops">
                <button
                    type="button"
                    onClick={() => onEditPhotos(event)}
                    aria-label={eventPhotos.length > 0 ? `管理现场照片（已传${eventPhotos.length}张）` : '补充现场照片'}
                    title="补充照片"
                    className="tm-rec-evt-icon-btn focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                >
                    <ImageIcon className="h-[16px] w-[16px]" aria-hidden="true" />
                </button>
                <button
                    type="button"
                    onClick={() => onOpenEventActions(event)}
                    aria-label="本事件更多操作"
                    title="更多操作"
                    className="tm-rec-evt-icon-btn focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                >
                    <MoreHorizontal className="h-[15px] w-[15px]" aria-hidden="true" />
                </button>
            </div>

            {/* 激光级左右对齐内容本体 */}
            <div className="tm-rec-evt-body">
                <div className="tm-rec-kv-list">
                    {/* 1. 时间（无补录标，点选直改日期） */}
                    <div className="tm-rec-kv-row">
                        <span className="tm-rec-kv-label">时间</span>
                        <button
                            type="button"
                            onClick={() => onEditDate(event)}
                            aria-label={`修改发生时间，当前${event.occurredDate}`}
                            className="tm-rec-kv-val tm-rec-kv-val--center tm-numeral focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                        >
                            <span className="tm-rec-kv-val-txt">{event.occurredDate}</span>
                            <ChevronRight className="tm-rec-row-chev h-[11px] w-[11px]" aria-hidden="true" />
                        </button>
                    </div>

                    {/* 2. 对象（学生 / 小组+学生 / 班级） */}
                    {renderTargetRows()}

                    {/* 3. 得分（同色系满宽指标条，支持多指标，分数 14px/700 无「分」字） */}
                    <div className="tm-rec-kv-row tm-rec-kv-row--score">
                        <span className="tm-rec-kv-label">得分</span>
                        <div className="tm-rec-ind-stack">
                            {event.scores.length > 0 ? (
                                event.scores.map((item, idx) => {
                                    const canRemoveScore = event.scores.length > 1;
                                    return (
                                        <div key={item.id} className="tm-rec-ind-bar">
                                            <button
                                                type="button"
                                                onClick={() => onEditScores(event, idx)}
                                                aria-label={`修改指标与分值：${item.label}，${formatScoreValue(item.value)}`}
                                                className="flex min-w-0 flex-1 items-center justify-between gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                            >
                                                <RecordIndicatorPath label={item.label} />
                                                <span className="tm-rec-ind-right">
                                                    <span
                                                        className={`tm-numeral tm-rec-ind-val ${
                                                            item.value < 0
                                                                ? 'tm-rec-ind-val--neg'
                                                                : item.value > 0
                                                                    ? 'tm-rec-ind-val--pos'
                                                                    : 'tm-rec-ind-val--zero'
                                                        }`}
                                                    >
                                                        {formatScoreValue(item.value)}
                                                    </span>
                                                    <ChevronRight className="tm-rec-row-chev h-[11px] w-[11px]" aria-hidden="true" />
                                                </span>
                                            </button>
                                            {canRemoveScore && onQuickRemoveScore && (
                                                <button
                                                    type="button"
                                                    onClick={() => onQuickRemoveScore(event, idx, item)}
                                                    aria-label={`移除指标：${item.label}`}
                                                    title="移除"
                                                    className="tm-rec-micro-op shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                                >
                                                    <X className="h-[11px] w-[11px]" aria-hidden="true" />
                                                </button>
                                            )}
                                        </div>
                                    );
                                })
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => onEditScores(event, 0)}
                                    className="tm-rec-ind-bar focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                >
                                    <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--tm-text-secondary)]">
                                        <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                        <span>添加指标与分值</span>
                                    </span>
                                    <ChevronRight className="tm-rec-row-chev h-[11px] w-[11px]" aria-hidden="true" />
                                </button>
                            )}
                        </div>
                    </div>

                    {/* 4. 评语（位于最下方，12px/500 统一排版） */}
                    <div className="tm-rec-kv-row">
                        <span className="tm-rec-kv-label">评语</span>
                        <button
                            type="button"
                            onClick={() => onEditComment(event)}
                            aria-label={event.aiSummary ? `修改AI评语：${event.aiSummary}` : '补充评价评语'}
                            className={`tm-rec-kv-val focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${
                                event.aiSummary ? '' : 'tm-rec-kv-val--muted'
                            }`}
                        >
                            <span className="tm-rec-kv-val-txt">
                                {event.aiSummary || '点此补充评语…'}
                            </span>
                            <ChevronRight className="tm-rec-row-chev h-[11px] w-[11px]" aria-hidden="true" />
                        </button>
                    </div>

                    {/* 5. 配图（无图零占位，有图纯展示，点图全屏预览并支持预览内删除） */}
                    {eventPhotos.length > 0 && (
                        <div className="tm-rec-kv-row">
                            <span className="tm-rec-kv-label">配图</span>
                            <div className="tm-rec-proof-row">
                                <div
                                    className="tm-rec-proof-grid"
                                    role="group"
                                    aria-label={`事件配图，共${eventPhotos.length}张`}
                                >
                                    {eventPhotos.slice(0, MAX_EVENT_PHOTOS).map((photo, idx) => (
                                        <button
                                            key={photo.id}
                                            type="button"
                                            onClick={() => setPreviewPhotoIndex(idx)}
                                            aria-label={`预览事件配图 ${idx + 1}${photo.label ? `：${photo.label}` : ''}`}
                                            className="tm-rec-proof-thumb focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                        >
                                            <img
                                                src={photo.url}
                                                alt={photo.label || `事件配图 ${idx + 1}`}
                                                className="h-full w-full object-cover"
                                            />
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* 6. 已打上的记录标签（未打标时不占行；打标入口收起在右上角「··· 更多操作」中） */}
                    {showTagRow && (
                        <div className="tm-rec-kv-row">
                            <span className="tm-rec-kv-label">标签</span>
                            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                                {resolvedTags.map(tag => (
                                    onEditTags ? (
                                        <button
                                            key={tag.id}
                                            type="button"
                                            onClick={() => onEditTags(event)}
                                            aria-label={`编辑标签，当前已选${tag.name}`}
                                            className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                        >
                                            <RecordTagBadge tag={tag} size="xs" />
                                        </button>
                                    ) : (
                                        <RecordTagBadge key={tag.id} tag={tag} size="xs" />
                                    )
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {previewPhotoIndex !== null && (
                <ImagePreview
                    images={eventPhotos.map(item => item.url)}
                    initialIndex={previewPhotoIndex}
                    label="事件配图预览"
                    portalRootId="teacher-mobile-overlay-root"
                    topInset="max(var(--mini-program-status-bar-height, 0px), env(safe-area-inset-top, 0px))"
                    onRemove={onRemovePhoto ? idx => {
                        onRemovePhoto(event, idx);
                        if (eventPhotos.length <= 1) {
                            setPreviewPhotoIndex(null);
                        }
                    } : undefined}
                    onClose={() => setPreviewPhotoIndex(null)}
                />
            )}
        </article>
    );
};

export default RecordEventCard;
