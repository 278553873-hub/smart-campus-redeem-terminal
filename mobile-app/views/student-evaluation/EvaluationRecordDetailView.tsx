import { ImageGallery, ImagePreview } from '../../../components/media/ImageGallery';
import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pencil, Plus, Volume2, X } from 'lucide-react';
import { resolveRecordTags, type SchoolRecordTag } from '../../../shared/recordTags';
import { RecordTagBadge } from '../../components/record/RecordTagBadge';
import { useSchoolRecordTagConfig } from '../../hooks/useSchoolRecordTagConfig';
import { teacherIndicatorCatalogs } from '../../data/teacherIndicatorCatalog';
import {
  formatAudioSeconds,
  formatScoreValue,
  parseAudioDurationSeconds,
} from '../../domain/teacherRecordLogModel';
import { normalizeRecordIndicatorPath } from '../../components/student-detail/studentDetailTimelineFilter';
import { phoneText, recordHomePageVariables } from '../../styles/teacherMobileTokens';
import '../../components/record/RecordCards.css';
import { createVoicePlaybackController } from '../../utils/recordVoicePlayback';
import { getStudentEvaluationIndicatorScores, type StudentEvaluationRecord } from './types';

interface EvaluationRecordDetailViewProps {
  record: StudentEvaluationRecord;
  canEdit: boolean;
  onBack: () => void;
  onEdit: () => void;
}

export interface EvaluationRecordDetailContentProps {
  record: StudentEvaluationRecord;
  canEdit?: boolean;
  onEditDate?: () => void;
  onEditScore?: (scoreIndex: number) => void;
  onRemoveScore?: (scoreIndex: number) => void;
  onAddScore?: () => void;
  onEditComment?: () => void;
  availableTags?: readonly SchoolRecordTag[];
  onEditTags?: () => void;
}

interface EvaluationOriginalRecordSectionProps {
  record: StudentEvaluationRecord;
  authorLabel?: string;
  recordedTimeLabel?: string;
  isParent?: boolean;
  compact?: boolean;
  onSelectImage?: (index: number) => void;
}

const parseDurationMs = (duration?: string): number => {
  if (!duration) return 6000;
  const parts = duration.split(':').map(Number);
  if (parts.length === 2 && parts.every(Number.isFinite)) {
    return Math.max(2000, (parts[0] * 60 + parts[1]) * 1000);
  }
  const numeric = Number.parseFloat(duration);
  return Number.isFinite(numeric) && numeric > 0 ? Math.max(2000, numeric * 1000) : 6000;
};

/**
 * 原始记录灰色只读卡片（对齐记录页顶部弱层级溯源区）：
 * - 统一承载记录人、记录时间、语音播放胶囊（有语音时）、原始文字/转写与配图；
 * - 严格只读，不可编辑原始记录。
 */
export const EvaluationOriginalRecordSection: React.FC<EvaluationOriginalRecordSectionProps> = ({
  record,
  authorLabel,
  recordedTimeLabel,
  isParent = false,
  compact = false,
  onSelectImage,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const voicePlaybackRef = useRef(createVoicePlaybackController());
  const isVoice = record.sourceType === 'voice';
  const durationLabel = record.audioDuration || '00:12';
  const durationSeconds = parseAudioDurationSeconds(durationLabel);
  const playbackDurationMs = Math.max(2000, durationSeconds * 1000);
  const voiceSecondsLabel = formatAudioSeconds(durationLabel);
  const transcriptText = (isVoice ? record.audioTranscript : undefined) || record.description || (isParent ? record.aiComment : '');

  const stopPlayback = () => {
    voicePlaybackRef.current.stop();
    setIsPlaying(false);
  };

  useEffect(() => () => stopPlayback(), [record.id]);

  const togglePlayback = () => {
    if (isPlaying) {
      stopPlayback();
      return;
    }

    setIsPlaying(true);
    voicePlaybackRef.current.start({
      text: transcriptText,
      durationMs: playbackDurationMs,
      rate: 0.96,
      onEnd: () => setIsPlaying(false),
    });
  };

  return (
    <section
      aria-label="原始记录"
      className={`rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface-soft)] ${compact ? 'px-3.5 py-2.5' : 'px-3.5 py-3'}`}
    >
      {/* 原始记录元信息：记录人 + 记录时间（以及家庭标记） */}
      {(authorLabel || recordedTimeLabel) && (
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            {authorLabel && (
              <span className="truncate text-[12px] font-semibold text-[var(--tm-text-primary)]">
                {authorLabel}
              </span>
            )}
            {isParent && (
              <span className="inline-flex shrink-0 items-center rounded-full bg-[var(--tm-accent-sky-soft,var(--tm-bg-surface))] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--tm-accent-sky-strong,var(--tm-text-secondary))]">
                家庭
              </span>
            )}
          </div>
          {recordedTimeLabel && (
            <time className="shrink-0 text-[11px] font-medium tabular-nums text-[var(--tm-text-tertiary)]">
              {recordedTimeLabel}
            </time>
          )}
        </div>
      )}

      {/* 语音播放胶囊（直接复用记录页 .tm-rec-voice-btn 样式与进度动效） */}
      {isVoice && (
        <div className={authorLabel || recordedTimeLabel ? 'mt-2' : ''}>
          <button
            type="button"
            onClick={togglePlayback}
            aria-pressed={isPlaying}
            aria-label={isPlaying ? `暂停原始录音，时长${durationSeconds}秒` : `播放原始录音，时长${durationSeconds}秒`}
            style={isPlaying ? ({ '--tm-voice-duration': `${playbackDurationMs}ms` } as React.CSSProperties) : undefined}
            className={`tm-rec-voice-btn focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${
              isPlaying ? 'tm-rec-voice-btn--playing' : ''
            }`}
          >
            {isPlaying && <span className="tm-rec-voice-progress" aria-hidden="true" />}
            <span className="tm-rec-voice-btn-content">
              <span className="tm-rec-voice-icon" aria-hidden="true">
                <Volume2 className="h-[10px] w-[10px]" />
              </span>
              <span>{voiceSecondsLabel}</span>
            </span>
          </button>
        </div>
      )}

      {/* 原始记录正文 */}
      {transcriptText && (
        <p className={`${(authorLabel || recordedTimeLabel || isVoice) ? 'mt-2' : ''} whitespace-pre-wrap break-words text-[13px] font-medium leading-[1.55] text-[var(--tm-text-secondary)]`}>
          {transcriptText}
        </p>
      )}

      {/* 原始记录配图 */}
      {!compact && !!record.images?.length && onSelectImage && (
        <ImageGallery images={record.images} label={isParent ? '家庭记录图片' : '原始记录图片'} className="mt-2.5" onSelect={onSelectImage} />
      )}
    </section>
  );
};

export const EvaluationRecordDetailContent: React.FC<EvaluationRecordDetailContentProps> = ({
  record,
  canEdit = false,
  onEditDate,
  onEditScore,
  onRemoveScore,
  onAddScore,
  onEditComment,
  availableTags,
  onEditTags,
}) => {
  const { tags: storeTags } = useSchoolRecordTagConfig();
  const effectiveTags = availableTags ?? storeTags;
  const resolvedTags = resolveRecordTags(record.tagIds, effectiveTags);
  const [preview, setPreview] = useState<number | null>(null);
  const isParent = record.source === 'parent';
  const editable = canEdit && !isParent;
  const authorLabel = isParent
    ? (record.guardianRelation?.trim() || record.teacherName?.trim() || '家长')
    : record.teacherName;
  const timeMatch = record.timestamp?.match(/\b(\d{2}:\d{2})/);
  const detailDateTime = timeMatch ? `${record.evaluation_date} ${timeMatch[1]}` : record.evaluation_date;
  const indicatorScores = !isParent
    ? getStudentEvaluationIndicatorScores(record)
      .map(entry => ({
        indicatorPath: normalizeRecordIndicatorPath(entry.indicatorPath, teacherIndicatorCatalogs.student.levels),
        scoreChange: entry.scoreChange,
      }))
      .filter(entry => entry.indicatorPath.length > 0)
    : [];
  const canRemoveScore = editable && Boolean(onRemoveScore) && indicatorScores.length > 1;
  const focusClass = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]';

  return (
    <div className="space-y-4" style={recordHomePageVariables as React.CSSProperties}>
      {preview !== null && (
        <ImagePreview
          portalRootId="teacher-mobile-overlay-root"
          images={record.images ?? []}
          initialIndex={preview}
          topInset="max(var(--mini-program-status-bar-height, 0px), env(safe-area-inset-top, 0px))"
          onClose={() => setPreview(null)}
        />
      )}

      {isParent ? (
        <article className="space-y-3">
          <div className="rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface-soft)] px-3.5 py-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="truncate text-[12px] font-semibold text-[var(--tm-text-primary)]">{authorLabel}</span>
                <span className="inline-flex shrink-0 items-center rounded-full bg-[var(--tm-accent-sky-soft,var(--tm-bg-surface))] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--tm-accent-sky-strong,var(--tm-text-secondary))]">
                  家庭
                </span>
              </div>
              <time className="shrink-0 text-[11px] font-medium tabular-nums text-[var(--tm-text-tertiary)]">
                {detailDateTime}
              </time>
            </div>
            {(record.aiComment || record.description) && (
              <p className="mt-2 whitespace-pre-wrap break-words text-[13px] font-medium leading-[1.55] text-[var(--tm-text-primary)]">
                {record.aiComment || record.description}
              </p>
            )}
            {!!record.images?.length && (
              <ImageGallery images={record.images} label="家庭记录图片" className="mt-2.5" onSelect={setPreview} />
            )}
          </div>
        </article>
      ) : (
        <>
          {/* 1. 原始记录灰色卡片：原始记录 + 记录人 + 记录时间 + 语音播放 + 配图 */}
          <EvaluationOriginalRecordSection
            record={record}
            authorLabel={authorLabel}
            recordedTimeLabel={detailDateTime}
            onSelectImage={setPreview}
          />

          {/* 2. 发生日期 / 指标 / 评语：对齐记录页纵向双列排布 */}
          <div className="flex flex-col gap-3.5 px-0.5">
          {/* 2.1 时间（发生日期） */}
          <div className="grid grid-cols-[36px_minmax(0,1fr)] items-center gap-x-3">
            <span className="text-[12px] font-medium leading-5 text-[var(--tm-text-tertiary)]">时间</span>
            {editable && onEditDate ? (
              <button
                type="button"
                onClick={onEditDate}
                aria-label={`修改发生时间，当前${record.evaluation_date}`}
                className={`flex min-h-[32px] w-full items-center justify-between gap-2 rounded-[var(--tm-radius-control-compact)] text-left text-[13px] font-medium tabular-nums text-[var(--tm-text-primary)] active:bg-[var(--tm-bg-surface-soft)] ${focusClass}`}
              >
                <span className="tm-numeral">{record.evaluation_date}</span>
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--tm-text-tertiary)]" aria-hidden="true" />
              </button>
            ) : (
              <span className="tm-numeral text-[13px] font-medium tabular-nums text-[var(--tm-text-primary)]">
                {record.evaluation_date}
              </span>
            )}
          </div>

          {/* 2.2 指标与分值 */}
          {(indicatorScores.length > 0 || (editable && onAddScore)) && (
            <div className="grid grid-cols-[36px_minmax(0,1fr)] items-start gap-x-3">
              <span className="pt-2 text-[12px] font-medium leading-5 text-[var(--tm-text-tertiary)]">指标</span>
              <div className="flex min-w-0 flex-col gap-1.5">
                {indicatorScores.map(({ indicatorPath, scoreChange }, index) => {
                  const scoreText = formatScoreValue(scoreChange);
                  const scoreToneClass = scoreChange < 0
                    ? 'text-[var(--tm-record-negative-text)]'
                    : scoreChange > 0
                      ? 'text-[var(--tm-record-positive-text)]'
                      : 'text-[var(--tm-text-secondary)]';
                  const barToneClass = scoreChange < 0
                    ? 'bg-[var(--tm-record-negative-bar-bg,var(--tm-bg-surface-soft))]'
                    : scoreChange > 0
                      ? 'bg-[var(--tm-record-positive-bar-bg,var(--tm-bg-surface-soft))]'
                      : 'bg-[var(--tm-bg-surface-soft)]';
                  const pathLabel = indicatorPath.join(' / ');

                  return (
                    <div
                      key={`${pathLabel}-${index}`}
                      className={`flex min-h-[38px] items-center gap-1.5 rounded-[var(--tm-radius-control-compact)] px-2.5 py-2 ${barToneClass}`}
                    >
                      {editable && onEditScore ? (
                        <button
                          type="button"
                          onClick={() => onEditScore(index)}
                          aria-label={`修改指标与分值：${pathLabel}，${scoreText}分`}
                          className={`flex min-w-0 flex-1 items-center justify-between gap-2 text-left ${focusClass}`}
                        >
                          <span className="min-w-0 flex-1 text-[12.5px] leading-[1.45] text-[var(--tm-text-secondary)]">
                            {indicatorPath.map((segment, segIdx) => {
                              const isLeaf = segIdx === indicatorPath.length - 1;
                              return (
                                <React.Fragment key={`${segment}-${segIdx}`}>
                                  {segIdx > 0 && <span className="mx-1 opacity-55" aria-hidden="true">/</span>}
                                  <span className={isLeaf ? 'font-semibold text-[var(--tm-text-primary)]' : undefined}>
                                    {segment}
                                  </span>
                                </React.Fragment>
                              );
                            })}
                          </span>
                          <span className="flex shrink-0 items-center gap-1">
                            <span className={`tm-numeral text-[14px] font-bold leading-none tabular-nums ${scoreToneClass}`}>
                              {scoreText}
                            </span>
                            <ChevronRight className="h-3.5 w-3.5 text-[var(--tm-text-tertiary)]" aria-hidden="true" />
                          </span>
                        </button>
                      ) : (
                        <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
                          <span className="min-w-0 flex-1 text-[12.5px] leading-[1.45] text-[var(--tm-text-secondary)]">
                            {indicatorPath.map((segment, segIdx) => {
                              const isLeaf = segIdx === indicatorPath.length - 1;
                              return (
                                <React.Fragment key={`${segment}-${segIdx}`}>
                                  {segIdx > 0 && <span className="mx-1 opacity-55" aria-hidden="true">/</span>}
                                  <span className={isLeaf ? 'font-semibold text-[var(--tm-text-primary)]' : undefined}>
                                    {segment}
                                  </span>
                                </React.Fragment>
                              );
                            })}
                          </span>
                          <span className={`tm-numeral shrink-0 text-[14px] font-bold leading-none tabular-nums ${scoreToneClass}`}>
                            {scoreText}
                          </span>
                        </div>
                      )}

                      {canRemoveScore && (
                        <button
                          type="button"
                          onClick={() => onRemoveScore?.(index)}
                          aria-label={`移除指标：${pathLabel}`}
                          className={`-mr-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] bg-[var(--tm-record-micro-op-bg,var(--tm-bg-surface))] text-[var(--tm-record-micro-op-text,var(--tm-text-tertiary))] ${focusClass}`}
                        >
                          <X className="h-3 w-3" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  );
                })}

                {editable && onAddScore && (
                  <button
                    type="button"
                    onClick={onAddScore}
                    className={`flex h-9 w-full items-center justify-center gap-1 rounded-[var(--tm-radius-control-compact)] border border-dashed border-[var(--tm-border-control)] bg-transparent text-[12px] font-semibold text-[var(--tm-text-secondary)] active:bg-[var(--tm-bg-surface-soft)] ${focusClass}`}
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>追加指标</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* 2.3 评语 */}
          {(Boolean(record.aiComment?.trim()) || (editable && onEditComment)) && (
            <div className="grid grid-cols-[36px_minmax(0,1fr)] items-start gap-x-3">
              <span className="pt-0.5 text-[12px] font-medium leading-5 text-[var(--tm-text-tertiary)]">评语</span>
              {editable && onEditComment ? (
                <button
                  type="button"
                  onClick={onEditComment}
                  aria-label={record.aiComment?.trim() ? '修改评语' : '补充评语'}
                  className={`flex min-h-[28px] w-full items-start justify-between gap-2 rounded-[var(--tm-radius-control-compact)] text-left text-[13px] font-medium leading-[1.55] active:bg-[var(--tm-bg-surface-soft)] ${
                    record.aiComment?.trim() ? 'text-[var(--tm-text-primary)]' : 'text-[var(--tm-text-tertiary)]'
                  } ${focusClass}`}
                >
                  <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">
                    {record.aiComment?.trim() || '点此补充评语…'}
                  </span>
                  <ChevronRight className="mt-1 h-3.5 w-3.5 shrink-0 text-[var(--tm-text-tertiary)]" aria-hidden="true" />
                </button>
              ) : (
                <p className="whitespace-pre-wrap break-words text-[13px] font-medium leading-[1.55] text-[var(--tm-text-primary)]">
                  {record.aiComment}
                </p>
              )}
            </div>
          )}

          {/* 2.4 已打上的记录标签（未打标时不占行；打标入口收起在标题栏操作图标中） */}
          {resolvedTags.length > 0 && (
            <div className="grid grid-cols-[36px_minmax(0,1fr)] items-start gap-x-3">
              <span className="pt-0.5 text-[12px] font-medium leading-5 text-[var(--tm-text-tertiary)]">标签</span>
              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                {resolvedTags.map(tag => (
                  editable && onEditTags ? (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={onEditTags}
                      aria-label={`编辑标签：${tag.name}`}
                      className={`rounded-full ${focusClass}`}
                    >
                      <RecordTagBadge tag={tag} size="sm" />
                    </button>
                  ) : (
                    <RecordTagBadge key={tag.id} tag={tag} size="sm" />
                  )
                ))}
              </div>
            </div>
          )}
          </div>
        </>
      )}
    </div>
  );
};

const EvaluationRecordDetailView: React.FC<EvaluationRecordDetailViewProps> = ({ record, canEdit, onBack, onEdit }) => (
  <div className="relative flex h-full min-h-0 flex-col overflow-hidden bg-transparent font-sans">
    <header className="flex h-11 shrink-0 items-center justify-between border-b border-[var(--tm-border-subtle)] bg-[var(--tm-bg-surface-glass)] px-4 backdrop-blur-md">
      <button type="button" onClick={onBack} aria-label="返回评价记录" className="-ml-2 flex h-11 w-11 items-center justify-center rounded-full text-[var(--tm-text-secondary)] active:bg-[var(--tm-bg-surface-soft)]">
        <ChevronLeft className="h-5 w-5" />
      </button>
      <h1 className={`${phoneText.navTitle} text-[var(--tm-text-primary)]`}>评价详情</h1>
      {canEdit ? (
        <button type="button" onClick={onEdit} aria-label="修改评价" className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full text-[var(--tm-brand-primary-strong)] active:bg-[var(--tm-brand-primary-soft)]">
          <Pencil className="h-4 w-4" />
        </button>
      ) : <div className="h-11 w-11" aria-hidden="true" />}
    </header>
    <main className="min-h-0 flex-1 overflow-y-auto px-4 pb-10 pt-4 no-scrollbar">
      <div className="rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface)] p-4 [box-shadow:var(--tm-shadow-card)]">
        <EvaluationRecordDetailContent record={record} />
      </div>
    </main>
  </div>
);

export default EvaluationRecordDetailView;
