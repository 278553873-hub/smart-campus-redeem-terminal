import React, { useState } from 'react';
import { AlertCircle, ArrowLeftRight, Camera, MoreVertical, Plus } from 'lucide-react';
import { ImagePreview } from '../../../components/media/ImageGallery';
import {
    formatScoreValue,
    formatTargetFullLabel,
    getRecordTargetKind,
    getRecordEventStudents,
    type RecordTargetKind,
    isBackdatedEvent,
    parseTargetDisplay,
    resolveEventTone,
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
 * 基于开发版清晰结构化字段网格精修的拆分事件卡：
 * - 顶部：AI 评语（点此直改评语）+ 右上轻量 ⋮ 事件操作（补图 / 删除本事件，避免与对象 [⇄] 贴脸误触）；
 * - 左列显示时间、对象类型、分值与证明，右列对齐对应的可点字段块；
 * - 每一项均支持点哪改哪：点时间直出日历、点对象/[⇄]直出近音换人或多选、点分值条直出三级级联与分值、点补图传图片证明。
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
        ? 'bg-[var(--tm-record-unmatched-bg)]'
        : tone === 'negative'
            ? 'bg-[var(--tm-record-negative-bg)]'
            : tone === 'positive'
                ? 'bg-[var(--tm-record-positive-bg)]'
                : 'bg-[var(--tm-bg-surface-soft)]';

    const chipClass = !hasTargets
        ? 'bg-[var(--tm-record-unmatched-chip-bg)] text-[var(--tm-record-unmatched-chip-text)]'
        : tone === 'negative'
            ? 'bg-[var(--tm-record-negative-chip-bg)] text-[var(--tm-record-negative-chip-text)]'
            : tone === 'positive'
                ? 'bg-[var(--tm-record-positive-chip-bg)] text-[var(--tm-record-positive-chip-text)]'
                : 'bg-white text-[var(--tm-text-primary)]';

    const scoreChipBgClass = tone === 'negative'
        ? 'bg-[var(--tm-record-negative-chip-bg)]'
        : tone === 'positive'
            ? 'bg-[var(--tm-record-positive-chip-bg)]'
            : 'bg-white';

    const scoreChipTextClass = tone === 'negative'
        ? 'text-[var(--tm-record-negative-chip-text)]'
        : tone === 'positive'
            ? 'text-[var(--tm-record-positive-chip-text)]'
            : 'text-[var(--tm-text-primary)]';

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
            className={`relative rounded-[10px] px-3 py-2.5 ${surfaceClass}`}
        >
            {/* 1. 顶部 AI 评语（点此直改评语） + 右上事件操作 ⋮ */}
            <div className="mb-2 flex items-start justify-between gap-2">
                <button
                    type="button"
                    onClick={() => onEditComment(event)}
                    aria-label={event.aiSummary ? `修改评语：${event.aiSummary}` : '补充评价评语'}
                    className="min-w-0 flex-1 rounded-[6px] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                >
                    <p className="line-clamp-2 text-[length:var(--tm-font-size-body)] font-semibold leading-[1.45] text-[var(--tm-text-primary)]">
                        {event.aiSummary || '点此补充评语…'}
                    </p>
                </button>

                <button
                    type="button"
                    onClick={() => onOpenEventActions(event)}
                    aria-label="事件操作"
                    className="-mr-2.5 -mt-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--tm-text-tertiary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                >
                    <MoreVertical className="h-4 w-4" aria-hidden="true" />
                </button>
            </div>

            {/* 2. 清晰左列短标签 + 右列可点击字段块网格 */}
            <div className="grid grid-cols-[max-content_minmax(0,1fr)] items-center gap-x-2.5 gap-y-1.5">
                {/* 字段 1：时间（无图时右侧紧贴轻量「补图」入口，零垂直浪费） */}
                <span className="text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)]">
                    时间
                </span>
                <div className="flex min-w-0 items-center justify-between gap-2">
                    <button
                        type="button"
                        onClick={() => onEditDate(event)}
                        aria-label={`修改发生时间，当前${event.occurredDate}`}
                        className="-ml-1 inline-flex min-h-[26px] min-w-0 items-center gap-1.5 rounded-[6px] px-1 text-left text-[length:var(--tm-font-size-compact)] font-semibold tabular-nums text-[var(--tm-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                    >
                        <span>{event.occurredDate}</span>
                        {isBackdated && (
                            <span className="inline-flex h-[18px] items-center rounded-[4px] bg-[var(--tm-brand-primary-soft-strong)] px-1.5 text-[length:var(--tm-font-size-badge)] font-semibold text-[var(--tm-brand-primary-strong)]">
                                补录
                            </span>
                        )}
                        {event.editedByTeacher && (
                            <span className="inline-flex h-[18px] items-center rounded-[4px] bg-white/85 px-1.5 text-[length:var(--tm-font-size-badge)] font-medium text-[var(--tm-text-secondary)]">
                                已修改
                            </span>
                        )}
                    </button>

                    {eventPhotos.length === 0 && (
                        <button
                            type="button"
                            onClick={() => onEditPhotos(event)}
                            aria-label="为该事件补充图片证明"
                            className="-my-2 -mr-1 inline-flex min-h-10 shrink-0 items-center px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                        >
                            <span className="inline-flex h-[22px] items-center gap-1 rounded-full bg-white/85 px-2 text-[length:var(--tm-font-size-badge)] font-medium text-[var(--tm-text-secondary)]">
                                <Camera className="h-3 w-3 shrink-0" aria-hidden="true" />
                                <span>补图</span>
                            </span>
                        </button>
                    )}
                </div>

                {/* 字段 2：对象（清晰柔和色块 + 轻量快捷换人 [⇄]，移除紧贴的删除桶防误触） */}
                <span data-record-target-kind={kind} className="text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)]">
                    {targetLabel}
                </span>
                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    {!hasTargets ? (
                        <button
                            type="button"
                            onClick={() => onEditTargets(event)}
                            aria-label={`未匹配到${entityLabel}，点击选择`}
                            className={`inline-flex min-h-[28px] items-center gap-1 rounded-[7px] px-2.5 py-0.5 text-[length:var(--tm-font-size-compact)] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${chipClass}`}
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
                                className={`inline-flex min-h-[28px] max-w-full items-center rounded-[7px] px-2.5 py-0.5 text-left text-[length:var(--tm-font-size-compact)] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${chipClass}`}
                            >
                                {isGroup ? (
                                    <span className="grid min-w-0 gap-y-1 py-1">
                                        {visibleTargets.map(target => (
                                            <span key={target.id} className="min-w-0 break-words">
                                                <span className="block">{formatTargetFullLabel(target, formatClassReferences)}</span>
                                                {target.group && <span className="block text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)]">{target.group.planName}</span>}
                                            </span>
                                        ))}
                                    </span>
                                ) : <span className="truncate">{targetDisplaySummary}</span>}
                            </button>

                            {remainingCount > 0 && (
                                <button
                                    type="button"
                                    onClick={() => onEditTargets(event)}
                                    aria-label={`查看全部记录${entityLabel}`}
                                    className="inline-flex min-h-[28px] items-center rounded-[7px] bg-white/90 px-2 text-[length:var(--tm-font-size-meta)] font-semibold tabular-nums text-[var(--tm-text-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                >
                                    {remainingLabel}
                                </button>
                            )}

                            {!isGroup && <button
                                type="button"
                                onClick={() => onEditTargets(event)}
                                aria-label={`替换或调整${entityLabel}`}
                                className="-my-2 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                            >
                                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90 text-[var(--tm-record-swap-text)]">
                                    <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                                </span>
                            </button>}
                        </>
                    )}
                </div>

                {isGroup && (
                    <>
                        <span data-record-target-kind="student" className="text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)]">评价学生</span>
                        <button type="button" onClick={() => onEditTargets(event, 'student')}
                            className={`min-w-0 justify-self-start rounded-[7px] px-2.5 py-1 text-left text-[length:var(--tm-font-size-compact)] font-semibold ${chipClass}`}>
                            {groupStudents.length ? groupStudents.slice(0, 3).map(student => student.name).join('、') : '添加学生'}
                            {groupStudents.length > 3 && ` +${groupStudents.length - 3}人`}
                        </button>
                    </>
                )}

                {/* 字段 3：分值（整行柔和指标分值条：左三级路径保真不截断，右原生数字分值） */}
                <span className="self-start pt-1.5 text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)]">
                    分值
                </span>
                <div className="min-w-0 space-y-1">
                    {event.scores.map((item, idx) => (
                        <button
                            key={item.id}
                            type="button"
                            onClick={() => onEditScores(event, idx)}
                            aria-label={`修改指标与分值：${item.label}，${formatScoreValue(item.value)}分`}
                            className={`grid min-h-[30px] w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-[8px] px-2.5 py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${scoreChipBgClass}`}
                        >
                            <RecordIndicatorPath label={item.label} />
                            <span
                                className={`tm-numeral shrink-0 text-[14px] font-bold leading-none ${
                                    item.value < 0
                                        ? 'text-[var(--tm-record-negative-chip-text)]'
                                        : item.value > 0
                                            ? 'text-[var(--tm-record-positive-chip-text)]'
                                            : scoreChipTextClass
                                }`}
                            >
                                {formatScoreValue(item.value)}
                                <span className="ml-0.5 text-[length:var(--tm-font-size-badge)] font-semibold">分</span>
                            </span>
                        </button>
                    ))}
                </div>

                {/* 字段 4：证明（已补图时显式呈现证明字段行，缩略图点击预览，+ 继续补图） */}
                {eventPhotos.length > 0 && (
                    <>
                        <span className="self-start pt-1 text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)]">
                            证明
                        </span>
                        <div
                            className="flex flex-wrap items-center gap-1.5"
                            role="group"
                            aria-label={`图片证明，共${eventPhotos.length}张`}
                        >
                            {eventPhotos.map((photo, idx) => (
                                <button
                                    key={photo.id}
                                    type="button"
                                    onClick={() => setPreviewPhotoIndex(idx)}
                                    aria-label={`预览图片证明 ${idx + 1}${photo.label ? `：${photo.label}` : ''}`}
                                    className="h-9 w-9 shrink-0 overflow-hidden rounded-[6px] bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                >
                                    <img
                                        src={photo.url}
                                        alt={photo.label || `图片证明 ${idx + 1}`}
                                        className="h-full w-full object-cover"
                                    />
                                </button>
                            ))}
                            {eventPhotos.length < MAX_EVENT_PHOTOS && (
                                <button
                                    type="button"
                                    onClick={() => onEditPhotos(event)}
                                    aria-label="继续补充图片证明"
                                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] border border-dashed border-[var(--tm-border-control)] bg-white/80 text-[var(--tm-text-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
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
                    label="事件图片证明预览"
                    portalRootId="teacher-mobile-overlay-root"
                    topInset="max(var(--mini-program-status-bar-height, 0px), env(safe-area-inset-top, 0px))"
                    onClose={() => setPreviewPhotoIndex(null)}
                />
            )}
        </article>
    );
};

export default RecordEventCard;
