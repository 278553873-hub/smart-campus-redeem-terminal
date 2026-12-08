import React, { useEffect, useState } from 'react';
import { AlertCircle, FileText, Loader2, MoreHorizontal, Pause, Play, RefreshCw, SquarePen } from 'lucide-react';
import { ImageGallery, ImagePreview } from '../../../components/media/ImageGallery';
import {
    formatAudioSeconds,
    formatCompactCardTime,
    formatTargetFullLabel,
    getRecordEvents,
    type RecordTargetKind,
    type TeacherRecordEvent,
    type TeacherRecordLog,
} from '../../domain/teacherRecordLogModel';
import RecordEventCard from './RecordEventCard';

interface RecordSubmissionCardProps {
    log: TeacherRecordLog;
    isPlayingAudio: boolean;
    formatClassReferences?: (value: string) => string;
    onToggleAudio: (log: TeacherRecordLog) => void;
    onOpenParentActions: (log: TeacherRecordLog) => void;
    onEditEventTargets: (log: TeacherRecordLog, event: TeacherRecordEvent, targetKind?: RecordTargetKind) => void;
    onEditEventScores: (log: TeacherRecordLog, event: TeacherRecordEvent, focusScoreIndex?: number) => void;
    onEditEventComment: (log: TeacherRecordLog, event: TeacherRecordEvent) => void;
    onEditEventDate: (log: TeacherRecordLog, event: TeacherRecordEvent) => void;
    onEditEventPhotos: (log: TeacherRecordLog, event: TeacherRecordEvent) => void;
    onOpenEventActions: (log: TeacherRecordLog, event: TeacherRecordEvent) => void;
    onReanalyze: (log: TeacherRecordLog) => void;
    onManualCompleteFailed: (log: TeacherRecordLog) => void;
    onCancelProcessing: (log: TeacherRecordLog) => void;
}

const RecordPhotoGallery: React.FC<{ photos: File[] }> = ({ photos }) => {
    const [images, setImages] = useState<string[]>([]);
    const [previewIndex, setPreviewIndex] = useState<number | null>(null);

    useEffect(() => {
        const urls = photos.map(photo => URL.createObjectURL(photo));
        setImages(urls);
        return () => urls.forEach(url => URL.revokeObjectURL(url));
    }, [photos]);

    return (
        <>
            <ImageGallery images={images} label="原始录入照片" className="mb-1.5" onSelect={setPreviewIndex} />
            {previewIndex !== null && (
                <ImagePreview
                    images={images}
                    initialIndex={previewIndex}
                    label="原始录入照片预览"
                    portalRootId="teacher-mobile-overlay-root"
                    topInset="max(var(--mini-program-status-bar-height, 0px), env(safe-area-inset-top, 0px))"
                    onClose={() => setPreviewIndex(null)}
                />
            )}
        </>
    );
};

/**
 * 晨光微透白玻璃评价卡片：
 * - 顶部收拢为清晰的冷灰底「原始录入溯源区」（零冗余前缀文案，次级灰字弱化视觉层级，右上角「···」明确仅管原始录入 3 项操作）；
 * - 下方重点突出 AI 拆分出的正/负柔光玻璃子事件色块，一眼区分事件数量与加扣分极性。
 */
const RecordSubmissionCard: React.FC<RecordSubmissionCardProps> = ({
    log,
    isPlayingAudio,
    formatClassReferences,
    onToggleAudio,
    onOpenParentActions,
    onEditEventTargets,
    onEditEventScores,
    onEditEventComment,
    onEditEventDate,
    onEditEventPhotos,
    onOpenEventActions,
    onReanalyze,
    onManualCompleteFailed,
    onCancelProcessing,
}) => {
    const [rawExpanded, setRawExpanded] = useState(false);
    const displayContent = formatClassReferences ? formatClassReferences(log.content) : log.content;
    const events = getRecordEvents(log);
    const hasLongRawText = displayContent.length > 46;
    const isPhotoOnly = Boolean(log.photos?.length) && !displayContent && events.length === 0 && log.status === 'done';
    const hasRawSection = log.type !== 'file' && Boolean(displayContent || log.type === 'voice' || log.photos?.length);

    const renderParentActionControl = () => (
        log.status !== 'processing' ? (
            <button
                type="button"
                onClick={() => onOpenParentActions(log)}
                aria-label="原始录入操作"
                className="-mr-2 -mt-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--tm-raw-action-color,var(--tm-text-tertiary))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
            >
                <MoreHorizontal className="h-[17px] w-[17px]" aria-hidden="true" />
            </button>
        ) : (
            <button
                type="button"
                onClick={() => onCancelProcessing(log)}
                className="-mr-1.5 -mt-2 inline-flex min-h-10 shrink-0 items-center px-2 text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
            >
                取消
            </button>
        )
    );

    return (
        <section
            data-record-submission-card
            data-record-status={log.status}
            className="relative rounded-[var(--tm-radius-inner)] border border-[var(--tm-record-card-border)] p-3 backdrop-blur-md [background:var(--tm-record-card-surface)] [box-shadow:var(--tm-record-card-shadow)]"
        >
            {/* 1. 原始录入灰底溯源区（清晰灰底、弱化文字层级、收拢语音秒数/原文/时间与原始录入「···」） */}
            {hasRawSection ? (
                <div
                    data-record-raw-box
                    className="mb-2.5 rounded-[10px] border border-[var(--tm-record-raw-border)] bg-[var(--tm-record-raw-bg)] px-2.5 py-2"
                >
                    {log.photos && log.photos.length > 0 && <RecordPhotoGallery photos={log.photos} />}

                    <div className="flex items-start justify-between gap-1.5">
                        <div className="flex min-w-0 flex-1 items-start gap-2">
                            {log.type === 'voice' && (
                                <button
                                    type="button"
                                    onClick={() => onToggleAudio(log)}
                                    aria-pressed={isPlayingAudio}
                                    aria-label={isPlayingAudio ? '暂停语音' : `播放语音，时长${formatAudioSeconds(log.audioDuration)}`}
                                    className="-my-2.5 -ml-1.5 inline-flex min-h-11 shrink-0 items-center px-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                >
                                    <span
                                        className={`inline-flex h-[22px] items-center gap-1 rounded-full px-2 text-[length:var(--tm-font-size-badge)] font-semibold tabular-nums transition-colors [transition-duration:var(--tm-duration-fast)] ${
                                            isPlayingAudio
                                                ? 'bg-[var(--tm-record-audio-active-bg)] text-[var(--tm-record-audio-active-text)]'
                                                : 'border border-[var(--tm-record-audio-border)] bg-[var(--tm-record-audio-bg)] text-[var(--tm-record-audio-text)]'
                                        }`}
                                    >
                                        {isPlayingAudio ? (
                                            <Pause className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                                        ) : (
                                            <Play className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                                        )}
                                        <span>{formatAudioSeconds(log.audioDuration)}</span>
                                    </span>
                                </button>
                            )}

                            {displayContent ? (
                                hasLongRawText ? (
                                    <button
                                        type="button"
                                        onClick={() => setRawExpanded(current => !current)}
                                        aria-expanded={rawExpanded}
                                        className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                    >
                                        <p className={`text-[length:var(--tm-font-size-compact)] tm-font-regular leading-[1.48] text-[var(--tm-record-raw-text)] ${rawExpanded ? '' : 'line-clamp-2'}`}>
                                            {displayContent}
                                        </p>
                                    </button>
                                ) : (
                                    <p className="min-w-0 flex-1 text-[length:var(--tm-font-size-compact)] tm-font-regular leading-[1.48] text-[var(--tm-record-raw-text)]">
                                        {displayContent}
                                    </p>
                                )
                            ) : (
                                <span className="pt-0.5 text-[length:var(--tm-font-size-meta)] tm-font-regular text-[var(--tm-record-raw-meta)]">
                                    图片录入
                                </span>
                            )}
                        </div>

                        {renderParentActionControl()}
                    </div>

                    <div className="mt-1 flex items-center gap-1.5 text-[11px] font-medium tabular-nums text-[var(--tm-record-raw-meta)]">
                        <time>{formatCompactCardTime(log.time)}</time>
                        {log.status === 'done' && events.length > 1 && (
                            <span>· {events.length}个事件</span>
                        )}
                    </div>
                </div>
            ) : (
                <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1.5 text-[length:var(--tm-font-size-meta)] font-medium tabular-nums text-[var(--tm-text-tertiary)]">
                        <time>{formatCompactCardTime(log.time)}</time>
                        {log.status === 'done' && events.length > 1 && (
                            <span>· {events.length}个事件</span>
                        )}
                    </div>
                    {renderParentActionControl()}
                </div>
            )}

            {isPhotoOnly && log.students && log.students.length > 0 && (
                <p className="flex items-baseline gap-2.5 text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-secondary)]">
                    <span className="shrink-0" data-record-target-kind={log.scope}>{log.scope === 'class' ? '记录班级' : '记录学生'}</span>
                    <span>{log.students.map(target => formatTargetFullLabel(target, formatClassReferences)).join('、')}</span>
                </p>
            )}

            {/* 2A. 识别中状态（保留原文 + 晴空冷灰骨架） */}
            {log.status === 'processing' && (
                <div
                    role="status"
                    aria-live="polite"
                    className="rounded-[12px] bg-[var(--tm-bg-surface-soft)] px-3 py-2.5"
                >
                    <div className="mb-2 flex items-center gap-2 text-[var(--tm-brand-primary-strong)]">
                        <Loader2 className="h-4 w-4 shrink-0 motion-safe:animate-spin" aria-hidden="true" />
                        <span className="text-[length:var(--tm-font-size-compact)] font-semibold">
                            AI 正在识别并拆分事件…
                        </span>
                    </div>
                    <div className="space-y-1.5" aria-hidden="true">
                        <div className="h-2.5 w-3/4 rounded-full bg-[var(--tm-bg-surface-muted)] motion-safe:animate-pulse" />
                        <div className="h-2.5 w-1/2 rounded-full bg-[var(--tm-bg-surface-muted)] motion-safe:animate-pulse" />
                    </div>
                </div>
            )}

            {/* 2B. 识别失败状态 */}
            {log.status === 'failed' && (
                <div
                    role="alert"
                    className="relative rounded-[12px] border border-[var(--tm-record-unmatched-card-border)] px-3 py-2.5 [background:var(--tm-record-unmatched-surface)] [box-shadow:var(--tm-record-card-highlight)]"
                >
                    <div className="flex items-start gap-2">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--tm-record-unmatched-text)]" aria-hidden="true" />
                        <div className="min-w-0 flex-1">
                            <p className="text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-record-unmatched-text)]">
                                识别未完成
                            </p>
                            <p className="mt-0.5 text-[length:var(--tm-font-size-meta)] font-medium leading-5 text-[var(--tm-text-secondary)]">
                                {log.errorMessage || '未能解析出有效评价事件，可重新分析或手动补充。'}
                            </p>
                        </div>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => onReanalyze(log)}
                            className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-brand-primary)] px-3 text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-brand-primary-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                        >
                            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>重新分析</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => onManualCompleteFailed(log)}
                            className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-[var(--tm-radius-control-compact)] border border-[var(--tm-record-field-glass-border)] bg-[var(--tm-record-field-glass-bg)] px-3 text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                        >
                            <SquarePen className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>手动补充</span>
                        </button>
                    </div>
                </div>
            )}

            {/* 2C. 文件记录卡 */}
            {log.status === 'done' && log.type === 'file' && (
                <div className="space-y-2">
                    <div className="flex items-center gap-2.5 rounded-[10px] border border-[var(--tm-record-raw-border)] bg-[var(--tm-record-raw-bg)] p-2.5">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-brand-primary-soft-strong)] text-[var(--tm-brand-primary-strong)]">
                            <FileText className="h-4.5 w-4.5" aria-hidden="true" />
                        </div>
                        <div className="min-w-0 flex-1">
                            <div className="truncate text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-text-primary)]">
                                {displayContent}
                            </div>
                            <div className="text-[length:var(--tm-font-size-badge)] font-medium text-[var(--tm-text-secondary)]">
                                文件记录
                            </div>
                        </div>
                    </div>
                    {log.aiSummary && (
                        <div className="rounded-[12px] border border-[var(--tm-brand-primary-soft-strong)] bg-[var(--tm-record-tag-bg)] px-3 py-2.5">
                            <p className="text-[length:var(--tm-font-size-compact)] font-medium leading-[1.48] text-[var(--tm-text-primary)]">
                                {log.aiSummary}
                            </p>
                        </div>
                    )}
                </div>
            )}

            {/* 2D. 识别完成：高辨识度正/负柔光玻璃事件卡列表 */}
            {log.status === 'done' && log.type !== 'file' && events.length > 0 && (
                <div className="space-y-2.5">
                    {events.map(event => (
                        <RecordEventCard
                            key={event.id}
                            event={event}
                            scope={log.scope}
                            submissionTime={log.time}
                            formatClassReferences={formatClassReferences}
                            onEditTargets={(targetEvent, targetKind) => onEditEventTargets(log, targetEvent, targetKind)}
                            onEditScores={(targetEvent, focusScoreIndex) => onEditEventScores(log, targetEvent, focusScoreIndex)}
                            onEditComment={targetEvent => onEditEventComment(log, targetEvent)}
                            onEditDate={targetEvent => onEditEventDate(log, targetEvent)}
                            onEditPhotos={targetEvent => onEditEventPhotos(log, targetEvent)}
                            onOpenEventActions={targetEvent => onOpenEventActions(log, targetEvent)}
                        />
                    ))}
                </div>
            )}
        </section>
    );
};

export default RecordSubmissionCard;
