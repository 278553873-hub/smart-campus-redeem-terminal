import React, { useState } from 'react';
import {
    AlertCircle,
    ArrowLeftRight,
    CalendarDays,
    ChevronDown,
    ChevronRight,
    Loader2,
    MoreVertical,
    Pencil,
    Plus,
} from 'lucide-react';
import { ImagePreview } from '../../../components/media/ImageGallery';
import {
    formatScoreValue,
    formatTargetFullLabel,
    getRecordEventStudents,
    getRecordTargetKind,
    isBackdatedEvent,
    parseTargetDisplay,
    resolveEventTone,
    type RecordTargetKind,
    type TeacherRecordEvent,
} from '../../domain/teacherRecordLogModel';
import RecordIndicatorPath from './RecordIndicatorPath';

interface RecordEventCardProps {
    event: TeacherRecordEvent;
    scope: 'student' | 'class';
    submissionTime: string;
    formatClassReferences?: (value: string) => string;
    onEditTargets: (event: TeacherRecordEvent, targetKind?: RecordTargetKind) => void;
    onEditScores: (event: TeacherRecordEvent, focusScoreIndex?: number) => void;
    onEditComment: (event: TeacherRecordEvent) => void;
    onEditDate: (event: TeacherRecordEvent) => void;
    onEditPhotos: (event: TeacherRecordEvent) => void;
    onOpenEventActions: (event: TeacherRecordEvent) => void;
}

const MAX_EVENT_PHOTOS = 6;

/**
 * 晨光玻璃体系 · 拆分事件结果卡片：
 * - 正向采用春芽柔绿渐变玻璃底、负向采用珊瑚柔粉渐变玻璃底，多事件一眼区分块数与加扣分类型；
 * - 顶部：AI 评语（句末附轻量编辑笔暗示可点改）+ 右上角子事件专属「⋮」（修改事件描述并重分析 / 单独重分析 / 补充图片 / 删除本事件）；
 * - 左列统一 4 字对齐标签（发生时间 / 记录对象 / 详细分数 / 事件配图），右列全部采用浮层半透明白玻璃可交互胶囊；
 * - 支持单事件匹配多个指标并逐行清晰展示加扣分；未配图时零冗余占位，已配图时底部直接展示缩略图与续传入口。
 */
const RecordEventCard: React.FC<RecordEventCardProps> = ({
    event,
    scope,
    submissionTime,
    formatClassReferences,
    onEditTargets,
    onEditScores,
    onEditComment,
    onEditDate,
    onEditPhotos,
    onOpenEventActions,
}) => {
    const [previewPhotoIndex, setPreviewPhotoIndex] = useState<number | null>(null);

    const tone = resolveEventTone(event);
    const hasTargets = event.targets.length > 0;
    const isBackdated = isBackdatedEvent(submissionTime, event.occurredDate);
    const eventPhotos = event.photos ?? [];
    const kind = getRecordTargetKind(event, scope);
    const isGroup = kind === 'group';
    const entityLabel = isGroup ? '小组' : kind === 'class' ? '班级' : '学生';
    const targetLabel = isGroup ? '评价小组' : `记录${entityLabel}`;
    const groupStudents = isGroup ? getRecordEventStudents(event) : [];
    const targetUnit = isGroup ? '组' : kind === 'class' ? '班' : '人';

    const surfaceClass = !hasTargets
        ? 'border border-[var(--tm-record-unmatched-card-border)] [background:var(--tm-record-unmatched-surface)] [box-shadow:var(--tm-record-card-highlight)]'
        : tone === 'negative'
            ? 'border border-[var(--tm-record-negative-card-border)] [background:var(--tm-record-negative-surface)] [box-shadow:var(--tm-record-card-highlight)]'
            : tone === 'positive'
                ? 'border border-[var(--tm-record-positive-card-border)] [background:var(--tm-record-positive-surface)] [box-shadow:var(--tm-record-card-highlight)]'
                : 'border border-[var(--tm-border-subtle)] bg-[var(--tm-bg-surface-soft)]';

    const targetChipClass = !hasTargets
        ? 'border border-[var(--tm-record-unmatched-chip-border)] bg-[var(--tm-record-unmatched-chip-bg)] text-[var(--tm-record-unmatched-chip-text)] [box-shadow:var(--tm-record-field-glass-shadow)]'
        : tone === 'negative'
            ? 'border border-[var(--tm-record-negative-chip-border)] bg-[var(--tm-record-negative-chip-bg)] text-[var(--tm-record-negative-chip-text)] [box-shadow:var(--tm-record-field-glass-shadow)]'
            : tone === 'positive'
                ? 'border border-[var(--tm-record-positive-chip-border)] bg-[var(--tm-record-positive-chip-bg)] text-[var(--tm-record-positive-chip-text)] [box-shadow:var(--tm-record-field-glass-shadow)]'
                : 'border border-[var(--tm-record-field-glass-border)] bg-[var(--tm-record-field-glass-bg)] text-[var(--tm-text-primary)] [box-shadow:var(--tm-record-field-glass-shadow)]';

    const scoreRowGlassClass = tone === 'negative'
        ? 'border border-[var(--tm-record-negative-chip-border)] bg-[var(--tm-record-negative-chip-bg)] [box-shadow:var(--tm-record-field-glass-shadow)]'
        : tone === 'positive'
            ? 'border border-[var(--tm-record-positive-chip-border)] bg-[var(--tm-record-positive-chip-bg)] [box-shadow:var(--tm-record-field-glass-shadow)]'
            : 'border border-[var(--tm-record-field-glass-border)] bg-[var(--tm-record-field-glass-bg)] [box-shadow:var(--tm-record-field-glass-shadow)]';

    const glassNeutralChipClass = 'border border-[var(--tm-record-field-glass-border)] bg-[var(--tm-record-field-glass-bg)] [box-shadow:var(--tm-record-field-glass-shadow)]';

    const displayedTargets = isGroup ? event.targets.filter(target => target.group) : event.targets;
    const visibleTargets = displayedTargets.slice(0, 2);
    const remainingTargets = displayedTargets.slice(2);
    const remainingCount = remainingTargets.length;
    const remainingGroups = remainingTargets.filter(target => target.group).length;
    const remainingLabel = isGroup
        ? [remainingGroups > 0 ? `+${remainingGroups}组` : '', remainingCount > remainingGroups ? `+${remainingCount - remainingGroups}人` : ''].filter(Boolean).join(' ')
        : `+${remainingCount}${targetUnit}`;
    const parsedVisible = visibleTargets.map(target => ({
        target,
        ...parseTargetDisplay(target, formatClassReferences),
    }));
    const sharedClassSuffix = !isGroup && parsedVisible.length === 2
        && parsedVisible[0].secondary
        && parsedVisible[0].secondary === parsedVisible[1].secondary
        ? parsedVisible[0].secondary
        : null;

    const targetDisplaySummary = hasTargets
        ? sharedClassSuffix
            ? `${parsedVisible.map(item => item.primary).join('、')}${sharedClassSuffix}`
            : visibleTargets.map(item => [formatTargetFullLabel(item, formatClassReferences), item.group?.planName].filter(Boolean).join('，')).join('、')
        : '';

    return (
        <article
            data-record-event-card
            data-event-tone={!hasTargets ? 'unmatched' : tone}
            aria-busy={event.reanalyzing || undefined}
            className={`relative rounded-[12px] px-3 py-2.5 ${surfaceClass}`}
        >
            {/* 单事件局部重分析加载遮罩（不影响同卡其他子事件） */}
            {event.reanalyzing && (
                <div
                    role="status"
                    aria-live="polite"
                    className="absolute inset-0 z-10 flex items-center justify-center gap-2 rounded-[12px] bg-white/78 backdrop-blur-sm"
                >
                    <Loader2 className="h-4 w-4 shrink-0 text-[var(--tm-brand-primary-strong)] motion-safe:animate-spin" aria-hidden="true" />
                    <span className="text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-brand-primary-strong)]">
                        正在重新分析本事件…
                    </span>
                </div>
            )}

            {/* 1. 顶部 AI 评语（句末附轻量编辑笔，点此直改评语） + 右上角子事件专属 ⋮ */}
            <div className="mb-2 flex items-start justify-between gap-1.5">
                <button
                    type="button"
                    onClick={() => onEditComment(event)}
                    aria-label={event.aiSummary ? `修改AI评语：${event.aiSummary}` : '补充评价评语'}
                    className="min-w-0 flex-1 rounded-[6px] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                >
                    <p className="line-clamp-2 text-[length:var(--tm-font-size-body)] font-semibold leading-[1.48] text-[var(--tm-text-primary)]">
                        <span>{event.aiSummary || '点此补充评语…'}</span>
                        <Pencil
                            className="ml-1.5 inline-block h-3 w-3 align-[-1px] text-[var(--tm-text-tertiary)]"
                            aria-hidden="true"
                        />
                    </p>
                </button>

                <button
                    type="button"
                    onClick={() => onOpenEventActions(event)}
                    aria-label="子事件操作"
                    className="-mr-2.5 -mt-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--tm-text-tertiary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                >
                    <MoreVertical className="h-4 w-4" aria-hidden="true" />
                </button>
            </div>

            {/* 2. 左列 4 字对齐标签 + 右列浮层白玻璃可编辑胶囊网格 */}
            <div className="grid grid-cols-[max-content_minmax(0,1fr)] items-center gap-x-2.5 gap-y-1.5">
                {/* 字段 1：发生时间（白玻璃胶囊 + 日历图标 + 下拉小箭头，一眼看出可点击修改） */}
                <span className="text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)]">
                    发生时间
                </span>
                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    <button
                        type="button"
                        onClick={() => onEditDate(event)}
                        aria-label={`修改发生时间，当前${event.occurredDate}`}
                        className={`inline-flex min-h-[28px] min-w-0 items-center gap-1.5 rounded-[7px] px-2.5 py-0.5 text-left text-[length:var(--tm-font-size-compact)] font-semibold tabular-nums text-[var(--tm-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${glassNeutralChipClass}`}
                    >
                        <CalendarDays className="h-3.5 w-3.5 shrink-0 text-[var(--tm-text-tertiary)]" aria-hidden="true" />
                        <span>{event.occurredDate}</span>
                        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--tm-text-tertiary)]" aria-hidden="true" />
                    </button>

                    {isBackdated && (
                        <span className="inline-flex h-[20px] items-center rounded-[5px] bg-white/85 px-1.5 text-[length:var(--tm-font-size-badge)] font-semibold text-[var(--tm-text-secondary)]">
                            补录
                        </span>
                    )}
                    {event.editedByTeacher && (
                        <span className="inline-flex h-[20px] items-center rounded-[5px] bg-white/85 px-1.5 text-[length:var(--tm-font-size-badge)] font-medium text-[var(--tm-text-tertiary)]">
                            已修改
                        </span>
                    )}
                </div>

                {/* 字段 2：记录对象（浮层语义玻璃胶囊 + 内聚换人图标 ⇄） */}
                <span data-record-target-kind={kind} className="text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)]">
                    {targetLabel}
                </span>
                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    {!hasTargets ? (
                        <button
                            type="button"
                            onClick={() => onEditTargets(event)}
                            aria-label={`未匹配到${entityLabel}，点击选择`}
                            className={`inline-flex min-h-[28px] items-center gap-1 rounded-[7px] px-2.5 py-0.5 text-[length:var(--tm-font-size-compact)] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${targetChipClass}`}
                        >
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>未匹配到{entityLabel}，点此选择</span>
                        </button>
                    ) : (
                        <>
                            <button
                                type="button"
                                onClick={() => onEditTargets(event)}
                                aria-label={`修改记录${entityLabel}：${targetDisplaySummary}${remainingCount > 0 ? `，${remainingLabel}` : ''}`}
                                className={`inline-flex min-h-[28px] max-w-full items-center gap-1.5 rounded-[7px] px-2.5 py-0.5 text-left text-[length:var(--tm-font-size-compact)] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${targetChipClass}`}
                            >
                                {isGroup ? (
                                    <span className="grid min-w-0 gap-y-1 py-0.5">
                                        {visibleTargets.map(target => (
                                            <span key={target.id} className="min-w-0 break-words">
                                                <span className="block">{formatTargetFullLabel(target, formatClassReferences)}</span>
                                                {target.group && <span className="block text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)]">{target.group.planName}</span>}
                                            </span>
                                        ))}
                                    </span>
                                ) : (
                                    <span className="truncate">{targetDisplaySummary}</span>
                                )}
                                {!isGroup && (
                                    <ArrowLeftRight className="h-3 w-3 shrink-0 opacity-75" aria-hidden="true" />
                                )}
                            </button>

                            {remainingCount > 0 && (
                                <button
                                    type="button"
                                    onClick={() => onEditTargets(event)}
                                    aria-label={`查看全部记录${entityLabel}`}
                                    className={`inline-flex min-h-[28px] items-center gap-0.5 rounded-[7px] px-2 text-[length:var(--tm-font-size-meta)] font-semibold tabular-nums text-[var(--tm-text-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${glassNeutralChipClass}`}
                                >
                                    <span>{remainingLabel}</span>
                                    <ChevronRight className="h-3 w-3 shrink-0 text-[var(--tm-text-tertiary)]" aria-hidden="true" />
                                </button>
                            )}
                        </>
                    )}
                </div>

                {isGroup && (
                    <>
                        <span data-record-target-kind="student" className="text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)]">
                            评价学生
                        </span>
                        <button
                            type="button"
                            onClick={() => onEditTargets(event, 'student')}
                            className={`min-w-0 justify-self-start rounded-[7px] px-2.5 py-1 text-left text-[length:var(--tm-font-size-compact)] font-semibold ${targetChipClass}`}
                        >
                            {groupStudents.length ? groupStudents.slice(0, 3).map(student => student.name).join('、') : '添加学生'}
                            {groupStudents.length > 3 && ` +${groupStudents.length - 3}人`}
                        </button>
                    </>
                )}

                {/* 字段 3：详细分数（支持单事件多条跨维度指标纵向排列，右侧正负分值 + › 可编辑暗示） */}
                <span className="self-start pt-1.5 text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)]">
                    详细分数
                </span>
                <div className="min-w-0 space-y-1.5">
                    {event.scores.length > 0 ? (
                        event.scores.map((item, idx) => (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => onEditScores(event, idx)}
                                aria-label={`修改指标与分值：${item.label}，${formatScoreValue(item.value)}分`}
                                className={`grid min-h-[32px] w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-[8px] px-2.5 py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${scoreRowGlassClass}`}
                            >
                                <RecordIndicatorPath label={item.label} />
                                <span className="inline-flex shrink-0 items-center gap-0.5">
                                    <span
                                        className={`tm-numeral text-[14px] font-bold leading-none ${
                                            item.value < 0
                                                ? 'text-[var(--tm-record-negative-chip-text)]'
                                                : item.value > 0
                                                    ? 'text-[var(--tm-record-positive-chip-text)]'
                                                    : 'text-[var(--tm-text-primary)]'
                                        }`}
                                    >
                                        {formatScoreValue(item.value)}
                                        <span className="ml-0.5 text-[length:var(--tm-font-size-badge)] font-semibold">分</span>
                                    </span>
                                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--tm-text-tertiary)]" aria-hidden="true" />
                                </span>
                            </button>
                        ))
                    ) : (
                        <button
                            type="button"
                            onClick={() => onEditScores(event, 0)}
                            className={`inline-flex min-h-[28px] items-center gap-1 rounded-[7px] px-2.5 py-0.5 text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${glassNeutralChipClass}`}
                        >
                            <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>添加指标与分值</span>
                        </button>
                    )}
                </div>

                {/* 字段 4：事件配图（无图时收拢在右上角 ⋮ 零干扰；已配图时显式呈现缩略图与续传 +） */}
                {eventPhotos.length > 0 && (
                    <>
                        <span className="self-start pt-1.5 text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)]">
                            事件配图
                        </span>
                        <div
                            className="flex flex-wrap items-center gap-1.5"
                            role="group"
                            aria-label={`事件配图，共${eventPhotos.length}张`}
                        >
                            {eventPhotos.map((photo, idx) => (
                                <button
                                    key={photo.id}
                                    type="button"
                                    onClick={() => setPreviewPhotoIndex(idx)}
                                    aria-label={`预览事件配图 ${idx + 1}${photo.label ? `：${photo.label}` : ''}`}
                                    className="h-11 w-11 shrink-0 overflow-hidden rounded-[8px] border border-white/90 bg-white [box-shadow:var(--tm-record-field-glass-shadow)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                >
                                    <img
                                        src={photo.url}
                                        alt={photo.label || `事件配图 ${idx + 1}`}
                                        className="h-full w-full object-cover"
                                    />
                                </button>
                            ))}
                            {eventPhotos.length < MAX_EVENT_PHOTOS && (
                                <button
                                    type="button"
                                    onClick={() => onEditPhotos(event)}
                                    aria-label="继续补充事件图片"
                                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[8px] border border-dashed border-[var(--tm-border-control)] bg-[var(--tm-record-field-glass-bg)] text-[var(--tm-text-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                >
                                    <Plus className="h-4 w-4" aria-hidden="true" />
                                </button>
                            )}
                        </div>
                    </>
                )}
            </div>

            {previewPhotoIndex !== null && (
                <ImagePreview
                    images={eventPhotos.map(item => item.url)}
                    initialIndex={previewPhotoIndex}
                    label="事件图片预览"
                    portalRootId="teacher-mobile-overlay-root"
                    topInset="max(var(--mini-program-status-bar-height, 0px), env(safe-area-inset-top, 0px))"
                    onClose={() => setPreviewPhotoIndex(null)}
                />
            )}
        </article>
    );
};

export default RecordEventCard;
