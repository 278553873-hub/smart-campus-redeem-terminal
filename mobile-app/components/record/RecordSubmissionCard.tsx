import React, { useEffect, useRef, useState } from 'react';
import {
    ChevronDown,
    FileText,
    Loader2,
    MoreHorizontal,
} from 'lucide-react';
import { ImageGallery, ImagePreview } from '../../../components/media/ImageGallery';
import {
    formatAudioSeconds,
    formatTargetFullLabel,
    getRecordEvents,
    parseAudioDurationSeconds,
    type RecordScoreItem,
    type RecordTarget,
    type RecordTargetKind,
    type TeacherRecordEvent,
    type TeacherRecordLog,
} from '../../domain/teacherRecordLogModel';
import RecordEventCard from './RecordEventCard';
import RecordExceptionCard from './RecordExceptionCard';
import RecordVoiceWaveIcon from './RecordVoiceWaveIcon';
import type { SchoolRecordTag } from '../../../shared/recordTags';
import './RecordCards.css';

interface RecordSubmissionCardProps {
    log: TeacherRecordLog;
    isPlayingAudio: boolean;
    audioPlaybackDurationMs?: number;
    formatClassReferences?: (value: string) => string;
    onToggleAudio: (log: TeacherRecordLog) => void;
    onOpenParentActions: (log: TeacherRecordLog) => void;
    onEditEventTargets: (log: TeacherRecordLog, event: TeacherRecordEvent, targetKind?: RecordTargetKind) => void;
    onViewAllEventStudents?: (log: TeacherRecordLog, event: TeacherRecordEvent) => void;
    onAddEventStudents?: (log: TeacherRecordLog, event: TeacherRecordEvent) => void;
    onQuickSwapStudent?: (log: TeacherRecordLog, event: TeacherRecordEvent, student: RecordTarget) => void;
    onQuickRemoveStudent?: (log: TeacherRecordLog, event: TeacherRecordEvent, student: RecordTarget) => void;
    onViewAllEventGroups?: (log: TeacherRecordLog, event: TeacherRecordEvent) => void;
    onQuickSwapGroup?: (log: TeacherRecordLog, event: TeacherRecordEvent, group: RecordTarget) => void;
    onQuickRemoveGroup?: (log: TeacherRecordLog, event: TeacherRecordEvent, group: RecordTarget) => void;
    onViewAllEventClasses?: (log: TeacherRecordLog, event: TeacherRecordEvent) => void;
    onQuickSwapClass?: (log: TeacherRecordLog, event: TeacherRecordEvent, classTarget: RecordTarget) => void;
    onQuickRemoveClass?: (log: TeacherRecordLog, event: TeacherRecordEvent, classTarget: RecordTarget) => void;
    onSetGroupOnly?: (log: TeacherRecordLog, event: TeacherRecordEvent) => void;
    onEditEventScores: (log: TeacherRecordLog, event: TeacherRecordEvent, focusScoreIndex?: number) => void;
    onQuickRemoveScore?: (log: TeacherRecordLog, event: TeacherRecordEvent, scoreIndex: number, scoreItem: RecordScoreItem) => void;
    onEditEventComment: (log: TeacherRecordLog, event: TeacherRecordEvent) => void;
    onEditEventDate: (log: TeacherRecordLog, event: TeacherRecordEvent) => void;
    onEditEventPhotos: (log: TeacherRecordLog, event: TeacherRecordEvent) => void;
    onRemoveEventPhoto?: (log: TeacherRecordLog, event: TeacherRecordEvent, photoIndex: number) => void;
    availableTags?: readonly SchoolRecordTag[];
    onEditEventTags?: (log: TeacherRecordLog, event: TeacherRecordEvent) => void;
    onOpenEventActions: (log: TeacherRecordLog, event: TeacherRecordEvent) => void;
    onReanalyze: (log: TeacherRecordLog) => void;
    onEditRawText?: (log: TeacherRecordLog) => void;
    onManualCompleteFailed?: (log: TeacherRecordLog) => void;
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
 * 方案 1 · 晶透玻璃母卡片：
 * - 外壳为纯白高光描边的晶透磨砂玻璃容器，顶部弱层级呈现原始语音/文案与时间，超过 2 行自然淡出折叠并配「展开 / 收起」；
 * - 下方四周缩进 8px 完整包裹窄子卡，多事件子卡间拉开 8px 晶透玻璃间距，总分归属一目了然。
 */
const RecordSubmissionCard: React.FC<RecordSubmissionCardProps> = ({
    log,
    isPlayingAudio,
    formatClassReferences,
    onToggleAudio,
    onOpenParentActions,
    onEditEventTargets,
    onViewAllEventStudents,
    onAddEventStudents,
    onQuickSwapStudent,
    onQuickRemoveStudent,
    onViewAllEventGroups,
    onQuickSwapGroup,
    onQuickRemoveGroup,
    onViewAllEventClasses,
    onQuickSwapClass,
    onQuickRemoveClass,
    onSetGroupOnly,
    onEditEventScores,
    onQuickRemoveScore,
    onEditEventComment,
    onEditEventDate,
    onEditEventPhotos,
    onRemoveEventPhoto,
    availableTags,
    onEditEventTags,
    onOpenEventActions,
    onReanalyze,
    onCancelProcessing,
}) => {
    const [rawExpanded, setRawExpanded] = useState(false);
    const [isOverflowing, setIsOverflowing] = useState(false);
    const rawTextRef = useRef<HTMLParagraphElement | null>(null);

    const displayContent = formatClassReferences ? formatClassReferences(log.content) : log.content;
    const events = getRecordEvents(log);
    const validEvents = events.filter(event => event.targets.length > 0);
    const isPhotoOnly = Boolean(log.photos?.length) && !displayContent && events.length === 0 && log.status === 'done';
    const isZeroValidDoneFallback =
        log.status === 'done'
        && log.type !== 'file'
        && !isPhotoOnly
        && events.length > 0
        && validEvents.length === 0;
    const isExceptionState = log.status === 'failed' || isZeroValidDoneFallback;
    const effectiveFailureKind = log.status === 'failed'
        ? (log.failureKind ?? 'network')
        : 'unmatched';
    const unmatchedEntityLabel = events[0]?.targetKind === 'group'
        ? '小组'
        : log.scope === 'class'
        ? '班级'
        : '学生';
    const hasRawSection = log.type !== 'file' && Boolean(displayContent || log.type === 'voice' || log.photos?.length);
    const isVoice = log.type === 'voice';
    const isCollapsible = isOverflowing;

    useEffect(() => {
        const el = rawTextRef.current;
        if (!el) return;
        const measure = () => {
            // 行高 19px，两行总高 38px；仅当真实渲染高度超过两行（> 42px）或被 2 行截断时才展示展开按钮
            const exceedsTwoLines = el.scrollHeight > 42 || el.scrollHeight > el.clientHeight + 2;
            setIsOverflowing(prev => (prev === exceedsTwoLines ? prev : exceedsTwoLines));
        };
        measure();
        if (typeof ResizeObserver !== 'undefined') {
            const observer = new ResizeObserver(measure);
            observer.observe(el);
            return () => observer.disconnect();
        }
        return undefined;
    }, [displayContent]);

    const renderParentActionControl = () => (
        log.status !== 'processing' ? (
            <button
                type="button"
                onClick={() => onOpenParentActions(log)}
                aria-label="原始录入操作"
                className="tm-rec-raw-more focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
            >
                <MoreHorizontal className="h-[15px] w-[15px]" aria-hidden="true" />
            </button>
        ) : (
            <button
                type="button"
                onClick={() => onCancelProcessing(log)}
                className="inline-flex h-6 shrink-0 items-center px-1.5 text-[11px] font-medium text-[var(--tm-text-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
            >
                取消
            </button>
        )
    );

    return (
        <section
            data-record-submission-card
            data-record-status={log.status}
            className="tm-rec-card"
        >
            {/* 1. 原始录入弱层级溯源区 */}
            {hasRawSection ? (
                <div data-record-raw-box className="tm-rec-raw-box">
                    {log.photos && log.photos.length > 0 && <RecordPhotoGallery photos={log.photos} />}

                    <div className="tm-rec-raw-head">
                        <div className="tm-rec-raw-head-meta">
                            <time className="tm-rec-raw-time">{log.time}</time>
                            {isVoice && (
                                <button
                                    type="button"
                                    onClick={() => onToggleAudio(log)}
                                    aria-pressed={isPlayingAudio}
                                    aria-label={isPlayingAudio ? `停止语音，时长${parseAudioDurationSeconds(log.audioDuration)}秒` : `播放语音，时长${parseAudioDurationSeconds(log.audioDuration)}秒`}
                                    className={`tm-rec-voice-btn focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${
                                        isPlayingAudio ? 'tm-rec-voice-btn--playing' : ''
                                    }`}
                                >
                                    <span className="tm-rec-voice-btn-content">
                                        <span className="tm-rec-voice-icon" aria-hidden="true">
                                            <RecordVoiceWaveIcon />
                                        </span>
                                        <span>{formatAudioSeconds(log.audioDuration)}</span>
                                    </span>
                                </button>
                            )}
                        </div>

                        {renderParentActionControl()}
                    </div>

                    {displayContent ? (
                        isCollapsible ? (
                            <div
                                role="button"
                                tabIndex={0}
                                aria-expanded={rawExpanded}
                                onClick={() => setRawExpanded(current => !current)}
                                onKeyDown={e => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        setRawExpanded(current => !current);
                                    }
                                }}
                                className={`tm-rec-raw-text-wrap tm-rec-raw-text-wrap--collapsible focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${
                                    rawExpanded ? '' : 'tm-rec-raw-text-wrap--collapsed'
                                }`}
                            >
                                <p ref={rawTextRef} className="tm-rec-raw-text">
                                    {displayContent}
                                </p>
                            </div>
                        ) : (
                            <div className="tm-rec-raw-text-wrap">
                                <p ref={rawTextRef} className="tm-rec-raw-text">
                                    {displayContent}
                                </p>
                            </div>
                        )
                    ) : (
                        <span className="text-[12px] font-medium text-[var(--tm-record-raw-meta)]">
                            图片录入
                        </span>
                    )}

                    {isCollapsible && (
                        <div className="tm-rec-raw-foot">
                            <button
                                type="button"
                                onClick={() => setRawExpanded(current => !current)}
                                aria-expanded={rawExpanded}
                                className={`tm-rec-expand-btn focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${
                                    rawExpanded ? 'tm-rec-expand-btn--expanded' : ''
                                }`}
                            >
                                <span>{rawExpanded ? '收起' : '展开'}</span>
                                <ChevronDown className="tm-rec-expand-icon h-[11px] w-[11px]" aria-hidden="true" />
                            </button>
                        </div>
                    )}
                </div>
            ) : (
                <div className="tm-rec-raw-box">
                    <div className="tm-rec-raw-head mb-0">
                        <time className="tm-rec-raw-time">{log.time}</time>
                        {renderParentActionControl()}
                    </div>
                </div>
            )}

            {isPhotoOnly && log.students && log.students.length > 0 && (
                <div className="px-[15px] pb-3">
                    <p className="flex items-baseline gap-2.5 text-[12px] font-medium text-[var(--tm-text-secondary)]">
                        <span className="shrink-0" data-record-target-kind={log.scope}>
                            {log.scope === 'class' ? '班级' : '学生'}
                        </span>
                        <span>{log.students.map(target => formatTargetFullLabel(target, formatClassReferences)).join('、')}</span>
                    </p>
                </div>
            )}

            {/* 2A. 识别中状态 */}
            {log.status === 'processing' && (
                <div className="tm-rec-events">
                    <div
                        role="status"
                        aria-live="polite"
                        className="rounded-[var(--tm-record-event-radius,14px)] bg-[var(--tm-bg-surface)] px-3.5 py-3 [box-shadow:var(--tm-record-event-shadow)]"
                    >
                        <div className="mb-2 flex items-center gap-2 text-[var(--tm-brand-primary-strong)]">
                            <Loader2 className="h-4 w-4 shrink-0 motion-safe:animate-spin" aria-hidden="true" />
                            <span className="text-[12px] font-semibold">
                                AI 正在识别并拆分记录…
                            </span>
                        </div>
                        <div className="space-y-1.5" aria-hidden="true">
                            <div className="h-2.5 w-3/4 rounded-full bg-[var(--tm-bg-surface-muted)] motion-safe:animate-pulse" />
                            <div className="h-2.5 w-1/2 rounded-full bg-[var(--tm-bg-surface-muted)] motion-safe:animate-pulse" />
                        </div>
                    </div>
                </div>
            )}

            {/* 2B. 母卡级统一异常/阻断轻卡片（只要识别出 ≥1 个有效事件即视为成功；仅当整条 0 个有效事件时展示唯一报错卡片） */}
            {isExceptionState && (
                <div className="tm-rec-events">
                    {effectiveFailureKind === 'incomplete' ? (
                        <RecordExceptionCard
                            exceptionKind="incomplete"
                            title="未识别到具体表现"
                            description={log.errorMessage || '缺少评价对象或具体表现，请核对后重试'}
                            onRetry={() => onReanalyze(log)}
                        />
                    ) : effectiveFailureKind === 'unmatched' ? (
                        <RecordExceptionCard
                            exceptionKind="unmatched"
                            title={`未匹配到${unmatchedEntityLabel}`}
                            description={
                                log.errorMessage
                                || (unmatchedEntityLabel === '学生'
                                    ? '未在花名册中找到对应学生，请核对后重试'
                                    : `未找到对应${unmatchedEntityLabel}，请核对后重试`)
                            }
                            onRetry={() => onReanalyze(log)}
                        />
                    ) : (
                        <RecordExceptionCard
                            exceptionKind="network"
                            title="识别未完成"
                            description={log.errorMessage || '网络波动导致识别中断，请稍后重试'}
                            onRetry={() => onReanalyze(log)}
                        />
                    )}
                </div>
            )}

            {/* 2C. 文件记录卡 */}
            {log.status === 'done' && log.type === 'file' && (
                <div className="tm-rec-events">
                    <div className="rounded-[var(--tm-record-event-radius,14px)] bg-[var(--tm-bg-surface)] p-3 [box-shadow:var(--tm-record-event-shadow)]">
                        <div className="flex items-center gap-2.5">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-brand-primary-soft-strong)] text-[var(--tm-brand-primary-strong)]">
                                <FileText className="h-4.5 w-4.5" aria-hidden="true" />
                            </div>
                            <div className="min-w-0 flex-1">
                                <div className="truncate text-[13px] font-semibold text-[var(--tm-text-primary)]">
                                    {displayContent}
                                </div>
                                <div className="text-[11px] font-medium text-[var(--tm-text-secondary)]">
                                    文件记录
                                </div>
                            </div>
                        </div>
                        {log.aiSummary && (
                            <p className="mt-2.5 text-[12px] font-medium leading-[20px] text-[var(--tm-text-primary)]">
                                {log.aiSummary}
                            </p>
                        )}
                    </div>
                </div>
            )}

            {/* 2D. 识别完成：仅展示识别成功的有效事件子卡（绝不混排未识别/未匹配残片） */}
            {!isExceptionState && log.status === 'done' && log.type !== 'file' && validEvents.length > 0 && (
                <div className="tm-rec-events" data-record-events-list>
                    {validEvents.map((event, index) => (
                        <RecordEventCard
                            key={event.id}
                            event={event}
                            eventIndex={index}
                            totalEvents={validEvents.length}
                            scope={log.scope}
                            formatClassReferences={formatClassReferences}
                            onEditTargets={(targetEvent, targetKind) => onEditEventTargets(log, targetEvent, targetKind)}
                            onViewAllStudents={
                                onViewAllEventStudents
                                    ? targetEvent => onViewAllEventStudents(log, targetEvent)
                                    : undefined
                            }
                            onAddStudents={
                                onAddEventStudents
                                    ? targetEvent => onAddEventStudents(log, targetEvent)
                                    : undefined
                            }
                            onQuickSwapStudent={
                                onQuickSwapStudent
                                    ? (targetEvent, student) => onQuickSwapStudent(log, targetEvent, student)
                                    : undefined
                            }
                            onQuickRemoveStudent={
                                onQuickRemoveStudent
                                    ? (targetEvent, student) => onQuickRemoveStudent(log, targetEvent, student)
                                    : undefined
                            }
                            onViewAllGroups={
                                onViewAllEventGroups
                                    ? targetEvent => onViewAllEventGroups(log, targetEvent)
                                    : undefined
                            }
                            onQuickSwapGroup={
                                onQuickSwapGroup
                                    ? (targetEvent, group) => onQuickSwapGroup(log, targetEvent, group)
                                    : undefined
                            }
                            onQuickRemoveGroup={
                                onQuickRemoveGroup
                                    ? (targetEvent, group) => onQuickRemoveGroup(log, targetEvent, group)
                                    : undefined
                            }
                            onViewAllClasses={
                                onViewAllEventClasses
                                    ? targetEvent => onViewAllEventClasses(log, targetEvent)
                                    : undefined
                            }
                            onQuickSwapClass={
                                onQuickSwapClass
                                    ? (targetEvent, classTarget) => onQuickSwapClass(log, targetEvent, classTarget)
                                    : undefined
                            }
                            onQuickRemoveClass={
                                onQuickRemoveClass
                                    ? (targetEvent, classTarget) => onQuickRemoveClass(log, targetEvent, classTarget)
                                    : undefined
                            }
                            onSetGroupOnly={
                                onSetGroupOnly
                                    ? targetEvent => onSetGroupOnly(log, targetEvent)
                                    : undefined
                            }
                            onEditScores={(targetEvent, focusScoreIndex) => onEditEventScores(log, targetEvent, focusScoreIndex)}
                            onQuickRemoveScore={
                                onQuickRemoveScore
                                    ? (targetEvent, scoreIndex, scoreItem) => onQuickRemoveScore(log, targetEvent, scoreIndex, scoreItem)
                                    : undefined
                            }
                            onEditComment={targetEvent => onEditEventComment(log, targetEvent)}
                            onEditDate={targetEvent => onEditEventDate(log, targetEvent)}
                            onEditPhotos={targetEvent => onEditEventPhotos(log, targetEvent)}
                            onRemovePhoto={
                                onRemoveEventPhoto
                                    ? (targetEvent, photoIndex) => onRemoveEventPhoto(log, targetEvent, photoIndex)
                                    : undefined
                            }
                            availableTags={availableTags}
                            onEditTags={
                                onEditEventTags
                                    ? targetEvent => onEditEventTags(log, targetEvent)
                                    : undefined
                            }
                            onOpenEventActions={targetEvent => onOpenEventActions(log, targetEvent)}
                        />
                    ))}
                </div>
            )}
        </section>
    );
};

export default RecordSubmissionCard;
