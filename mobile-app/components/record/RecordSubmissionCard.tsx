import React, { useEffect, useState } from 'react';
import { AlertCircle, FileText, Loader2, MoreHorizontal, Pause, Play, RefreshCw, SquarePen } from 'lucide-react';
import { ImageGallery, ImagePreview } from '../../../components/media/ImageGallery';
import {
    formatAudioSeconds,
    formatCompactCardTime,
    formatTargetFullLabel,
    getRecordEvents,
    type TeacherRecordEvent,
    type RecordTargetKind,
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
            <ImageGallery images={images} label="记录照片" className="mb-2" onSelect={setPreviewIndex} />
            {previewIndex !== null && (
                <ImagePreview
                    images={images}
                    initialIndex={previewIndex}
                    label="记录照片预览"
                    portalRootId="teacher-mobile-overlay-root"
                    topInset="max(var(--mini-program-status-bar-height, 0px), env(safe-area-inset-top, 0px))"
                    onClose={() => setPreviewIndex(null)}
                />
            )}
        </>
    );
};

/**
 * 紧凑型教师评价提交卡片：
 * - 顶栏对称清爽：左侧自然中文日期时间（11月30日 09:21）+ 多事件计数；右侧唯一父级「···」；
 * - 语音播放融合进原文轻条左侧（[▶ 3"] + 转写原文），消除顶栏右侧胶囊拥挤与割裂感；
 * - 整体紧凑提效，一屏可浏览 2–3 张记录卡。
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

    return (
        <section
            data-record-submission-card
            data-record-status={log.status}
            className="relative rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface)] px-3.5 py-2.5 [box-shadow:var(--tm-shadow-card)]"
        >
            {/* 1. 对称紧凑顶栏：中文日期时间（+多事件提示）｜ 唯一父级「···」 */}
            <div className="mb-1.5 flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5">
                    <time className="text-[length:var(--tm-font-size-meta)] font-medium tabular-nums text-[var(--tm-text-secondary)]">
                        {formatCompactCardTime(log.time)}
                    </time>
                    {log.status === 'done' && events.length > 1 && (
                        <span className="text-[length:var(--tm-font-size-meta)] font-medium tabular-nums text-[var(--tm-text-tertiary)]">
                            · {events.length}个事件
                        </span>
                    )}
                </div>

                {log.status !== 'processing' ? (
                    <button
                        type="button"
                        onClick={() => onOpenParentActions(log)}
                        aria-label="评价操作"
                        className="-my-3 -mr-2.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--tm-text-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                    >
                        <MoreHorizontal className="h-[18px] w-[18px]" aria-hidden="true" />
                    </button>
                ) : (
                    <button
                        type="button"
                        onClick={() => onCancelProcessing(log)}
                        className="-my-3 -mr-2 inline-flex min-h-11 shrink-0 items-center px-2 text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                    >
                        取消
                    </button>
                )}
            </div>

            {/* 2. 照片与语音/原文一体化轻量条（语音播放与转写原文自然合一） */}
            {log.photos && log.photos.length > 0 && <RecordPhotoGallery photos={log.photos} />}

            {log.type !== 'file' && (displayContent || log.type === 'voice') && (
                <div className="mb-2 rounded-[8px] bg-[var(--tm-record-raw-bg)] px-2.5 py-2">
                    <div className="flex items-start gap-2">
                        {log.type === 'voice' && (
                            <button
                                type="button"
                                onClick={() => onToggleAudio(log)}
                                aria-pressed={isPlayingAudio}
                                aria-label={isPlayingAudio ? '暂停原始语音' : `播放原始语音，时长${formatAudioSeconds(log.audioDuration)}`}
                                className="-my-2.5 -ml-1.5 inline-flex min-h-11 shrink-0 items-center px-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                            >
                                <span
                                    className={`inline-flex h-[22px] items-center gap-1 rounded-full px-2 text-[length:var(--tm-font-size-badge)] font-semibold tabular-nums transition-colors [transition-duration:var(--tm-duration-fast)] ${
                                        isPlayingAudio
                                            ? 'bg-[var(--tm-brand-primary)] text-[var(--tm-brand-primary-foreground)]'
                                            : 'bg-[var(--tm-brand-primary-soft-strong)] text-[var(--tm-brand-primary-strong)]'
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
                        {displayContent && (
                            hasLongRawText ? (
                                <button
                                    type="button"
                                    onClick={() => setRawExpanded(current => !current)}
                                    aria-expanded={rawExpanded}
                                    className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                >
                                    <p className={`text-[length:var(--tm-font-size-compact)] font-medium leading-[1.45] text-[var(--tm-text-primary)] ${rawExpanded ? '' : 'line-clamp-2'}`}>
                                        {displayContent}
                                    </p>
                                </button>
                            ) : (
                                <p className="min-w-0 flex-1 text-[length:var(--tm-font-size-compact)] font-medium leading-[1.45] text-[var(--tm-text-primary)]">
                                    {displayContent}
                                </p>
                            )
                        )}
                    </div>
                </div>
            )}

            {isPhotoOnly && log.students && log.students.length > 0 && (
                <p className="flex items-baseline gap-2.5 text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-secondary)]">
                    <span className="shrink-0" data-record-target-kind={log.scope}>{log.scope === 'class' ? '记录班级' : '记录学生'}</span>
                    <span>{log.students.map(target => formatTargetFullLabel(target, formatClassReferences)).join('、')}</span>
                </p>
            )}

            {/* 3A. 识别中状态（保留原文 + 晴空冷灰骨架） */}
            {log.status === 'processing' && (
                <div
                    role="status"
                    aria-live="polite"
                    className="rounded-[10px] bg-[var(--tm-bg-surface-soft)] px-3 py-2.5"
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

            {/* 3B. 识别失败状态 */}
            {log.status === 'failed' && (
                <div
                    role="alert"
                    className="relative rounded-[10px] bg-[var(--tm-record-unmatched-bg)] py-2.5 pl-3 pr-2.5"
                >
                    <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 left-0 w-[3px] rounded-l-[10px] bg-[var(--tm-record-unmatched-border)]"
                    />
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
                            className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-[var(--tm-radius-control-compact)] bg-white px-3 text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                        >
                            <SquarePen className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>手动补充</span>
                        </button>
                    </div>
                </div>
            )}

            {/* 3C. 文件记录卡 */}
            {log.status === 'done' && log.type === 'file' && (
                <div className="space-y-2">
                    <div className="flex items-center gap-2.5 rounded-[8px] bg-[var(--tm-record-raw-bg)] p-2.5">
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
                        <div className="relative rounded-[10px] bg-[var(--tm-record-tag-bg)] py-2 pl-3 pr-2.5">
                            <span
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-y-0 left-0 w-[3px] rounded-l-[10px] bg-[var(--tm-brand-primary)]"
                            />
                            <p className="text-[length:var(--tm-font-size-compact)] font-medium leading-[1.45] text-[var(--tm-text-primary)]">
                                {log.aiSummary}
                            </p>
                        </div>
                    )}
                </div>
            )}

            {/* 3D. 识别完成：逐字段可改的拆分事件列表 */}
            {log.status === 'done' && log.type !== 'file' && events.length > 0 && (
                <div className="space-y-2">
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
