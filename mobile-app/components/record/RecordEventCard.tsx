import React, { useId, useState } from 'react';
import {
    ArrowLeftRight,
    ChevronRight,
    ImagePlus,
    MoreHorizontal,
    Plus,
    Tag,
    X,
} from 'lucide-react';
import {
    RECORD_TAGS_FEATURE_ENABLED,
    resolveRecordTags,
    type SchoolRecordTag,
} from '../../../shared/recordTags';
import { ImagePreview } from '../../../components/media/ImageGallery';
import {
    formatScoreValue,
    formatTargetFullLabel,
    getGroupMembersFromTargets,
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
    totalEvents?: number;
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
    onViewAllClasses?: (event: TeacherRecordEvent) => void;
    onQuickSwapClass?: (event: TeacherRecordEvent, classTarget: RecordTarget) => void;
    onQuickRemoveClass?: (event: TeacherRecordEvent, classTarget: RecordTarget) => void;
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
 * - 左上角：透光磨砂玻璃 S 曲线角标（单条记录显示「记录」，多条记录显示「记录 1」「记录 2」）；
 * - 右上角：仅 2 个轻图标（📷 补图 + ··· 本条记录更多操作），释放下方全字段右箭头 › 0 偏差垂直对齐；
 * - 顶部主视觉区：3px 同色柔光竖标引文式全宽评语（13px/600，面向家长对外呈现，老师第一眼重点确认）；
 * - 下方双列队列统一 12px/500（仅分数 14px/700 无「分」字），顺序：时间 → 对象（学生/小组+组员/班级）→ 得分 → 可选配图 → 可选标签。
 */
const RecordEventCard: React.FC<RecordEventCardProps> = ({
    event,
    eventIndex,
    totalEvents = 1,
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
    onViewAllClasses,
    onQuickSwapClass,
    onQuickRemoveClass,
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
    const isSingleEvent = totalEvents <= 1;
    const eventBadgeLabel = isSingleEvent ? '记录' : `记录 ${eventIndex + 1}`;

    const tone = resolveEventTone(event);
    const visualTone = tone;
    const eventPhotos = event.photos ?? [];
    const resolvedTags = RECORD_TAGS_FEATURE_ENABLED && availableTags?.length ? resolveRecordTags(event.tagIds, availableTags) : [];
    const showTagRow = scope === 'student' && resolvedTags.length > 0;
    const kind = getRecordTargetKind(event, scope);
    const isGroup = kind === 'group';
    const entityLabel = isGroup ? '小组' : kind === 'class' ? '班级' : '学生';
    const groupTargetsList = isGroup ? event.targets.filter(target => target.group) : [];
    const groupStudents = isGroup ? getRecordEventStudents(event) : [];
    const allGroupMembers = isGroup ? getGroupMembersFromTargets(groupTargetsList) : [];
    const groupMemberIdSet = new Set(allGroupMembers.map(member => member.id));
    const totalGroupMemberCount = allGroupMembers.length > 0 ? allGroupMembers.length : groupStudents.length;
    const syncedGroupMemberCount = allGroupMembers.length > 0
        ? groupStudents.filter(student => groupMemberIdSet.has(student.id)).length
        : groupStudents.length;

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

    const renderGroupQuickRows = (groups: readonly RecordTarget[]) => {
        const shown = groups.length > 3 ? groups.slice(0, 2) : groups;
        const canRemove = groups.length > 1;
        return (
            <div className="tm-rec-stu-list">
                {shown.map(groupTarget => {
                    const groupTitle = formatTargetFullLabel(groupTarget, formatClassReferences);
                    const planName = groupTarget.group?.planName?.trim() || '';
                    const groupAriaLabel = [groupTitle, planName].filter(Boolean).join(' · ');
                    const handleSwapClick = () => (
                        onQuickSwapGroup
                            ? onQuickSwapGroup(event, groupTarget)
                            : onEditTargets(event, 'group')
                    );
                    return (
                        <div key={`${groupTarget.id}-${groupTarget.group?.planId ?? ''}`} className="tm-rec-stu-item tm-rec-stu-item--group">
                            <button
                                type="button"
                                onClick={handleSwapClick}
                                aria-label={`替换小组：${groupAriaLabel}`}
                                className="flex min-w-0 flex-1 items-start justify-between gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                            >
                                <span className="tm-rec-grp-text">
                                    <span className="tm-rec-grp-title">{groupTitle}</span>
                                    {planName && (
                                        <span className="tm-rec-grp-plan">{planName}</span>
                                    )}
                                </span>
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

    const renderClassQuickRows = (classes: readonly RecordTarget[]) => {
        const shown = classes.length > 3 ? classes.slice(0, 2) : classes;
        const canRemove = classes.length > 1;
        return (
            <div className="tm-rec-stu-list">
                {shown.map(classTarget => {
                    const fullLabel = formatTargetFullLabel(classTarget, formatClassReferences);
                    const handleSwapClick = () => (
                        onQuickSwapClass
                            ? onQuickSwapClass(event, classTarget)
                            : onEditTargets(event, 'class')
                    );
                    return (
                        <div key={`${classTarget.id}-${classTarget.name}`} className="tm-rec-stu-item">
                            <button
                                type="button"
                                onClick={handleSwapClick}
                                aria-label={`替换班级：${fullLabel}`}
                                className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                            >
                                <span className="tm-rec-stu-name-btn">{fullLabel}</span>
                                <span className="tm-rec-micro-op shrink-0" aria-hidden="true">
                                    <ArrowLeftRight className="h-3 w-3" />
                                </span>
                            </button>
                            {canRemove && onQuickRemoveClass && (
                                <button
                                    type="button"
                                    onClick={() => onQuickRemoveClass(event, classTarget)}
                                    aria-label={`移除班级：${fullLabel}`}
                                    title="移除"
                                    className="tm-rec-micro-op shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                >
                                    <X className="h-[11px] w-[11px]" aria-hidden="true" />
                                </button>
                            )}
                        </div>
                    );
                })}
                {classes.length > 3 && (
                    <button
                        type="button"
                        onClick={() => (onViewAllClasses ? onViewAllClasses(event) : onEditTargets(event, 'class'))}
                        aria-label={`查看并管理全部 ${classes.length} 个班级`}
                        className="tm-rec-more-bar focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                    >
                        <span>等共{classes.length}个班级</span>
                        <ChevronRight className="tm-rec-row-chev h-[11px] w-[11px]" aria-hidden="true" />
                    </button>
                )}
            </div>
        );
    };

    const renderTargetRows = () => {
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
                        <button
                            type="button"
                            onClick={() => (onViewAllStudents ? onViewAllStudents(event) : onEditTargets(event, 'student'))}
                            aria-label={`选择计分组员，当前组员（${syncedGroupMemberCount}/${totalGroupMemberCount}）`}
                            className={`tm-rec-kv-val tm-rec-kv-val--center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${
                                syncedGroupMemberCount === 0 ? 'tm-rec-kv-val--muted' : ''
                            }`}
                        >
                            <span className="tm-rec-kv-val-txt [font-variant-numeric:tabular-nums]">
                                {`组员（${syncedGroupMemberCount}/${totalGroupMemberCount}）`}
                            </span>
                            <ChevronRight className="tm-rec-row-chev h-[11px] w-[11px]" aria-hidden="true" />
                        </button>
                    </div>
                </>
            );
        }

        if (kind === 'class') {
            return (
                <div className="tm-rec-kv-row">
                    <span data-record-target-kind="class" className="tm-rec-kv-label">
                        班级
                    </span>
                    {renderClassQuickRows(event.targets)}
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

    const rimSvgWidth = isSingleEvent ? 72 : 82;
    const rimEndX = isSingleEvent ? 70 : 80;
    const rimPath = isSingleEvent
        ? 'M0 28 C0 23.8 3.2 21 8 21 H40 C54 21 56 0.5 70 0.5'
        : 'M0 28 C0 23.8 3.2 21 8 21 H50 C64 21 66 0.5 80 0.5';

    return (
        <article
            data-record-event-card
            data-event-tone={visualTone}
            data-single-event={isSingleEvent ? 'true' : undefined}
            aria-busy={event.reanalyzing || undefined}
            className="tm-rec-evt-card"
        >
            {/* 透光磨砂玻璃 S 曲线角标（单条记录显示「记录」，多条记录显示「记录 1」「记录 2」） */}
            <div className="tm-rec-glass-emitter" aria-hidden="true">
                <div className="tm-rec-glass-core" />
                <div className="tm-rec-glass-bloom" />
            </div>
            <div className="tm-rec-glass-veil" aria-hidden="true" />
            <svg
                className="tm-rec-glass-rim"
                width={rimSvgWidth}
                height="29"
                viewBox={`0 0 ${rimSvgWidth} 29`}
                fill="none"
                aria-hidden="true"
            >
                <defs>
                    <linearGradient id={rimGradientId} x1="0" y1="26" x2={rimEndX} y2="0.5" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
                        <stop offset="14%" stopColor="#FFFFFF" stopOpacity="0.72" />
                        <stop offset="72%" stopColor="#FFFFFF" stopOpacity="0.90" />
                        <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.92" />
                    </linearGradient>
                </defs>
                <path
                    d={rimPath}
                    stroke={`url(#${rimGradientId})`}
                    strokeWidth="1"
                    strokeLinecap="round"
                />
            </svg>
            <span className="tm-rec-glass-label" data-record-event-badge>
                {eventBadgeLabel}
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
                        正在重新分析本条记录…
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
                    <ImagePlus className="h-[16px] w-[16px]" aria-hidden="true" />
                </button>
                <button
                    type="button"
                    onClick={() => onOpenEventActions(event)}
                    aria-label="本条记录更多操作"
                    title="更多操作"
                    className="tm-rec-evt-icon-btn focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                >
                    <MoreHorizontal className="h-[15px] w-[15px]" aria-hidden="true" />
                </button>
            </div>

            {/* 顶部引文式核心评语主视觉区（含可选轻量记录标签） + 下方激光级左右对齐属性队列 */}
            <div className="tm-rec-evt-body">
                <div data-record-top-comment className="tm-rec-top-header">
                    <span className="tm-rec-top-comment-bar" aria-hidden="true" />
                    <div className="tm-rec-top-col">
                        <button
                            type="button"
                            onClick={() => onEditComment(event)}
                            aria-label={event.aiSummary ? `修改AI评语：${event.aiSummary}` : '补充评价评语'}
                            className={`tm-rec-top-comment focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${
                                event.aiSummary ? '' : 'tm-rec-top-comment--muted'
                            }`}
                        >
                            <span className="tm-rec-top-comment-txt">
                                {event.aiSummary || '点此补充评语…'}
                            </span>
                            <span className="tm-rec-top-comment-chev" aria-hidden="true">
                                <ChevronRight className="tm-rec-row-chev h-[11px] w-[11px]" />
                            </span>
                        </button>

                        {showTagRow && (
                            onEditTags ? (
                                <button
                                    type="button"
                                    data-record-event-tags
                                    onClick={() => onEditTags(event)}
                                    aria-label={`编辑标签，当前已选：${resolvedTags.map(tag => tag.name).join('、')}`}
                                    className="tm-rec-top-tags focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                >
                                    {resolvedTags.map(tag => (
                                        <span
                                            key={tag.id}
                                            data-record-tag-badge={tag.id}
                                            className={`tm-rec-tag-chip ${tag.status === 'disabled' ? 'tm-rec-tag-chip--disabled' : ''}`}
                                        >
                                            <Tag className="tm-rec-tag-chip-icon" aria-hidden="true" />
                                            <span>{tag.name}</span>
                                        </span>
                                    ))}
                                </button>
                            ) : (
                                <div
                                    data-record-event-tags
                                    className="tm-rec-top-tags"
                                    aria-label={`已选标签：${resolvedTags.map(tag => tag.name).join('、')}`}
                                >
                                    {resolvedTags.map(tag => (
                                        <span
                                            key={tag.id}
                                            data-record-tag-badge={tag.id}
                                            className={`tm-rec-tag-chip ${tag.status === 'disabled' ? 'tm-rec-tag-chip--disabled' : ''}`}
                                        >
                                            <Tag className="tm-rec-tag-chip-icon" aria-hidden="true" />
                                            <span>{tag.name}</span>
                                        </span>
                                    ))}
                                </div>
                            )
                        )}
                    </div>
                </div>

                <div className="tm-rec-kv-list">
                    {/* 1. 时间（无补录标，点选直改日期） */}
                    <div className="tm-rec-kv-row">
                        <span className="tm-rec-kv-label">时间</span>
                        <button
                            type="button"
                            onClick={() => onEditDate(event)}
                            aria-label={`修改发生时间，当前${event.occurredDate}`}
                            className="tm-rec-kv-val tm-rec-kv-val--center tm-rec-date-val focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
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
                                        <div
                                            key={item.id}
                                            className={`tm-rec-ind-bar ${
                                                canRemoveScore && onQuickRemoveScore ? 'tm-rec-ind-bar--removable' : ''
                                            }`}
                                        >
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

                    {/* 4. 配图（无图零占位，有图纯展示，点图全屏预览并支持预览内删除） */}
                    {eventPhotos.length > 0 && (
                        <div className="tm-rec-kv-row">
                            <span className="tm-rec-kv-label">配图</span>
                            <div className="tm-rec-proof-row">
                                <div
                                    className="tm-rec-proof-grid"
                                    role="group"
                                    aria-label={`记录配图，共${eventPhotos.length}张`}
                                >
                                    {eventPhotos.slice(0, MAX_EVENT_PHOTOS).map((photo, idx) => (
                                        <button
                                            key={photo.id}
                                            type="button"
                                            onClick={() => setPreviewPhotoIndex(idx)}
                                            aria-label={`预览记录配图 ${idx + 1}${photo.label ? `：${photo.label}` : ''}`}
                                            className="tm-rec-proof-thumb focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                        >
                                            <img
                                                src={photo.url}
                                                alt={photo.label || `记录配图 ${idx + 1}`}
                                                className="h-full w-full object-cover"
                                            />
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {previewPhotoIndex !== null && (
                <ImagePreview
                    images={eventPhotos.map(item => item.url)}
                    initialIndex={previewPhotoIndex}
                    label="记录配图预览"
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
