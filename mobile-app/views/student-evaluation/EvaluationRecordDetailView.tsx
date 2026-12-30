import { ImageGallery, ImagePreview } from '../../../components/media/ImageGallery';
import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Pencil, Plus, Tag, Trash2, X } from 'lucide-react';
import {
  getEnabledRecordTags,
  RECORD_TAGS_FEATURE_ENABLED,
  resolveRecordTags,
  type SchoolRecordTag,
} from '../../../shared/recordTags';
import RecordIndicatorPath from '../../components/record/RecordIndicatorPath';
import { RecordTagBadge } from '../../components/record/RecordTagBadge';
import RecordVoiceWaveIcon from '../../components/record/RecordVoiceWaveIcon';
import { useSchoolRecordTagConfig } from '../../hooks/useSchoolRecordTagConfig';
import { teacherIndicatorCatalogs, type TeacherIndicatorLevelOne } from '../../data/teacherIndicatorCatalog';
import {
  formatAudioSeconds,
  formatScoreValue,
  parseAudioDurationSeconds,
} from '../../domain/teacherRecordLogModel';
import { normalizeRecordIndicatorPath } from '../../components/student-detail/studentDetailTimelineFilter';
import { phoneText, recordHomePageVariables } from '../../styles/teacherMobileTokens';
import '../../components/record/RecordCards.css';
import { createVoicePlaybackController } from '../../utils/recordVoicePlayback';
import { mobileSheetActionClass } from '../../components/ui/mobileSheetActionStyles';
import { getStudentEvaluationIndicatorScores, type StudentEvaluationRecord } from './types';

const MAX_RECORD_PHOTOS = 6;

interface EvaluationRecordDetailViewProps {
  record: StudentEvaluationRecord;
  canEdit: boolean;
  onBack: () => void;
  onEdit: () => void;
}

export interface EvaluationRecordDetailContentProps {
  record: StudentEvaluationRecord;
  /** 是否处于编辑态（默认展示态；编辑态下字段可直接点改，逐项立即生效，无保存按钮） */
  editable?: boolean;
  /** 展示态下提供「编辑评价」入口（仅有编辑权限时传入） */
  onStartEdit?: () => void;
  studentSlot?: React.ReactNode;
  catalogLevels?: readonly TeacherIndicatorLevelOne[];
  availableTags?: readonly SchoolRecordTag[];
  deleteDescription?: string;
  onSaveComment?: (nextComment: string) => void;
  onEditTags?: () => void;
  onEditDate?: () => void;
  onEditScore?: (scoreIndex: number) => void;
  onRemoveScore?: (scoreIndex: number) => void;
  onAddScore?: () => void;
  onAddPhotos?: (photoUrls: string[]) => void;
  onRemovePhoto?: (photoIndex: number) => void;
  onDelete?: () => void;
}

interface EvaluationOriginalRecordSectionProps {
  record: StudentEvaluationRecord;
  recordedTimeLabel?: string;
  defaultExpanded?: boolean;
}

export const resolveEvaluationOccurrenceAndDateTime = (
  record: Pick<StudentEvaluationRecord, 'evaluation_date' | 'timestamp'>,
) => {
  const occurrenceDateOnly = record.evaluation_date?.slice(0, 10) || record.evaluation_date;
  const timeMatch = record.timestamp?.match(/\b(\d{2}:\d{2})/) ?? record.evaluation_date?.match(/\b(\d{2}:\d{2})/);
  const detailDateTime = timeMatch ? `${occurrenceDateOnly} ${timeMatch[1]}` : occurrenceDateOnly;
  return { occurrenceDateOnly, detailDateTime };
};

/**
 * 渐进披露原始录入折叠条（沉底降权展示，严格只读）：
 * - 默认收起为 36px 轻巧单行条，不抢占评价结果主视觉；
 * - 若含语音记录，折叠条内直接提供行内语音播放胶囊，支持一键收听原声；
 * - 点击「查看原文 / 收起」展开录入精确时间与当时的原始口述或文字记录。
 */
export const EvaluationOriginalRecordSection: React.FC<EvaluationOriginalRecordSectionProps> = ({
  record,
  recordedTimeLabel,
  defaultExpanded = false,
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [isPlaying, setIsPlaying] = useState(false);
  const voicePlaybackRef = useRef(createVoicePlaybackController());

  const isVoice = record.sourceType === 'voice';
  const durationLabel = record.audioDuration || '00:12';
  const durationSeconds = parseAudioDurationSeconds(durationLabel);
  const playbackDurationMs = Math.max(2000, durationSeconds * 1000);
  const voiceSecondsLabel = formatAudioSeconds(durationLabel);
  const transcriptText = (isVoice ? record.audioTranscript : undefined) || record.description || '';

  const stopPlayback = () => {
    voicePlaybackRef.current.stop();
    setIsPlaying(false);
  };

  useEffect(() => {
    setExpanded(defaultExpanded);
    return () => stopPlayback();
  }, [defaultExpanded, record.id]);

  const togglePlayback = (event: React.MouseEvent) => {
    event.stopPropagation();
    if (isPlaying) {
      stopPlayback();
      return;
    }

    setIsPlaying(true);
    voicePlaybackRef.current.start({
      text: transcriptText || record.aiComment || '',
      durationMs: playbackDurationMs,
      rate: 0.96,
      onEnd: () => setIsPlaying(false),
    });
  };

  if (!transcriptText && !isVoice && !recordedTimeLabel) {
    return null;
  }

  const canExpand = Boolean(transcriptText || recordedTimeLabel);
  const focusClass = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]';

  return (
    <section
      aria-label="原始记录"
      className="overflow-hidden rounded-[10px] border border-[var(--tm-border-subtle)] bg-[var(--tm-bg-page)]"
    >
      <div
        role={canExpand ? 'button' : undefined}
        tabIndex={canExpand ? 0 : undefined}
        aria-expanded={canExpand ? expanded : undefined}
        onClick={canExpand ? () => setExpanded(current => !current) : undefined}
        onKeyDown={canExpand ? event => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            setExpanded(current => !current);
          }
        } : undefined}
        className={`flex min-h-[36px] items-center justify-between gap-2 px-3 py-1.5 ${
          canExpand ? `cursor-pointer select-none active:bg-[var(--tm-bg-surface-soft)] ${focusClass}` : ''
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className="text-[12px] font-medium text-[var(--tm-text-secondary)]">
            原始录入
          </span>
          {isVoice && (
            <button
              type="button"
              onClick={togglePlayback}
              aria-pressed={isPlaying}
              aria-label={isPlaying ? `暂停原始录音，时长${durationSeconds}秒` : `播放原始录音，时长${durationSeconds}秒`}
              className={`tm-rec-voice-btn ${focusClass} ${
                isPlaying ? 'tm-rec-voice-btn--playing' : ''
              }`}
            >
              <span className="tm-rec-voice-btn-content">
                <span className="tm-rec-voice-icon" aria-hidden="true">
                  <RecordVoiceWaveIcon />
                </span>
                <span>{voiceSecondsLabel}</span>
              </span>
            </button>
          )}
        </div>

        {canExpand && (
          <span className="inline-flex shrink-0 items-center gap-0.5 text-[11.5px] font-medium text-[var(--tm-text-tertiary)]">
            <span>{expanded ? '收起' : '查看原文'}</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform [transition-duration:var(--tm-duration-fast)] ${
                expanded ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </span>
        )}
      </div>

      {canExpand && expanded && (
        <div className="space-y-1 border-t border-[var(--tm-border-subtle)] px-3 pb-2.5 pt-1.5">
          {recordedTimeLabel && (
            <div className="tm-numeral text-[11px] font-medium tabular-nums text-[var(--tm-text-tertiary)]">
              录入时间：{recordedTimeLabel}
            </div>
          )}
          {transcriptText && (
            <p className="whitespace-pre-wrap break-words text-[12.5px] font-medium leading-[1.55] text-[var(--tm-text-secondary)]">
              {transcriptText}
            </p>
          )}
        </div>
      )}
    </section>
  );
};

/**
 * 评价详情统一内容视图（默认展示态；点「编辑评价」进入编辑态，编辑态与记录页同一心智：直接点改、逐项立即生效、无保存按钮）：
 * - 视觉规格与记录页 RecordEventCard 统一：3px 渐变竖条 + AI 评语；时间 →（多人页含学生）→ 得分 → 配图 → 评价人；
 *   得分条 32px 高、4px 圆角、5px 间距，一、二、三级指标复用 RecordIndicatorPath 同字号同字重同颜色；
 * - 评语原位改为输入框，失焦即保存；配图「+」直接调起系统拍照 / 相册，角标「×」直接删除；
 * - 删除按钮沉底，尺寸与公共弹窗按钮一致（44px），点击后原位展开「取消 / 确认删除」，不再叠加确认弹窗。
 */
export const EvaluationRecordDetailContent: React.FC<EvaluationRecordDetailContentProps> = ({
  record,
  editable = false,
  onStartEdit,
  studentSlot,
  catalogLevels = teacherIndicatorCatalogs.student.levels,
  availableTags,
  deleteDescription = '删除后，该条评价将被移除，相关积分与统计同步更新。',
  onSaveComment,
  onEditTags,
  onEditDate,
  onEditScore,
  onRemoveScore,
  onAddScore,
  onAddPhotos,
  onRemovePhoto,
  onDelete,
}) => {
  const { tags: storeTags } = useSchoolRecordTagConfig();
  const effectiveTags = RECORD_TAGS_FEATURE_ENABLED ? (availableTags ?? storeTags) : [];
  const resolvedTags = RECORD_TAGS_FEATURE_ENABLED ? resolveRecordTags(record.tagIds, effectiveTags) : [];
  const [preview, setPreview] = useState<number | null>(null);
  const [commentDraft, setCommentDraft] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setCommentDraft(null);
    setConfirmingDelete(false);
  }, [record.id]);

  const isParent = record.source === 'parent';
  const canEdit = editable && !isParent;
  const authorLabel = isParent
    ? (record.guardianRelation?.trim() || record.teacherName?.trim() || '家长')
    : record.teacherName?.trim();
  const { occurrenceDateOnly, detailDateTime } = resolveEvaluationOccurrenceAndDateTime(record);

  const indicatorScores = !isParent
    ? getStudentEvaluationIndicatorScores(record)
      .map(entry => ({
        indicatorPath: normalizeRecordIndicatorPath(entry.indicatorPath, catalogLevels),
        scoreChange: entry.scoreChange,
      }))
      .filter(entry => entry.indicatorPath.length > 0)
    : [];
  const totalScoreChange = indicatorScores.length > 0
    ? indicatorScores.reduce((sum, entry) => sum + entry.scoreChange, 0)
    : record.scoreChange;
  const isNegativeTone = totalScoreChange < 0 || Boolean(record.isBad && totalScoreChange <= 0);
  const isPositiveTone = !isNegativeTone && totalScoreChange > 0;
  const quoteBarToneClass = isNegativeTone
    ? '[background:var(--tm-record-negative-quote-bar)]'
    : isPositiveTone
      ? '[background:var(--tm-record-positive-quote-bar)]'
      : '[background:var(--tm-record-quote-bar)]';

  const commentText = record.aiComment?.trim() || (!canEdit ? record.description?.trim() : '') || '';
  const recordImages = record.images ?? [];
  const hasPhotos = recordImages.length > 0;
  const canEditTags = RECORD_TAGS_FEATURE_ENABLED && canEdit && Boolean(
    onEditTags && (getEnabledRecordTags(effectiveTags).length > 0 || resolvedTags.length > 0),
  );
  const canRemoveScore = canEdit && Boolean(onRemoveScore) && indicatorScores.length > 1;
  const focusClass = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]';
  const rowChevronClass = 'h-[11px] w-[11px] shrink-0 text-[var(--tm-record-row-chev)]';
  const labelClass = 'text-[12px] font-medium leading-[22px] text-[var(--tm-text-tertiary)]';
  const valueClass = 'text-[12px] font-medium leading-[22px] text-[var(--tm-record-body-text,var(--tm-text-primary))]';

  const commitCommentDraft = () => {
    if (commentDraft === null) return;
    const next = commentDraft.trim();
    if (next !== (record.aiComment?.trim() ?? '')) {
      onSaveComment?.(next);
    }
    setCommentDraft(null);
  };

  const handlePhotoFiles = (files: FileList | null) => {
    if (!files || files.length === 0 || !onAddPhotos) return;
    const remaining = Math.max(0, MAX_RECORD_PHOTOS - recordImages.length);
    const urls = Array.from(files).slice(0, remaining).map(file => URL.createObjectURL(file));
    if (urls.length > 0) onAddPhotos(urls);
  };

  const tagBadges = resolvedTags.map(tag => <RecordTagBadge key={tag.id} tag={tag} size="xs" />);

  return (
    <div className="space-y-3.5" style={recordHomePageVariables as React.CSSProperties}>
      {preview !== null && (
        <ImagePreview
          portalRootId="teacher-mobile-overlay-root"
          images={recordImages}
          initialIndex={preview}
          topInset="max(var(--mini-program-status-bar-height, 0px), env(safe-area-inset-top, 0px))"
          onRemove={canEdit && onRemovePhoto ? removeIdx => {
            onRemovePhoto(removeIdx);
            if (recordImages.length <= 1) setPreview(null);
          } : undefined}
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
          {studentSlot && (
            <div className="grid grid-cols-[42px_minmax(0,1fr)] items-center gap-x-3 px-0.5">
              <span className={labelClass}>学生</span>
              <div className="min-w-0">{studentSlot}</div>
            </div>
          )}
        </article>
      ) : (
        <>
          {/* 1. 顶部主视觉：3px 竖向渐变条 + AI 评语（可编辑时原位变输入框，失焦即保存）+ 轻量标签 */}
          {(Boolean(commentText) || resolvedTags.length > 0 || canEdit) && (
            <div className="flex items-stretch gap-2 px-1.5 pt-0.5" data-evaluation-detail-comment aria-label="评语">
              <span className={`my-0.5 w-[3px] shrink-0 rounded-full ${quoteBarToneClass}`} aria-hidden="true" />
              <div className="flex min-w-0 flex-1 flex-col gap-[7px]">
                {canEdit && onSaveComment && commentDraft !== null ? (
                  <textarea
                    autoFocus
                    rows={3}
                    value={commentDraft}
                    onChange={event => setCommentDraft(event.target.value)}
                    onBlur={commitCommentDraft}
                    aria-label="评价评语，离开输入框自动保存"
                    placeholder="请输入评价评语"
                    className="w-full resize-none rounded-[var(--tm-radius-control-compact)] border border-[var(--tm-input-focus-border)] bg-[var(--tm-bg-surface)] px-2.5 py-2 text-[13px] font-semibold leading-[21px] text-[var(--tm-record-body-text,var(--tm-text-primary))] outline-none placeholder:font-medium placeholder:text-[var(--tm-input-placeholder)]"
                  />
                ) : canEdit && onSaveComment ? (
                  <button
                    type="button"
                    onClick={() => setCommentDraft(record.aiComment ?? '')}
                    aria-label={commentText ? `修改评语：${commentText}` : '补充评价评语'}
                    className={`flex w-full items-center justify-between gap-2.5 rounded-[4px] text-left active:opacity-75 ${focusClass}`}
                  >
                    <span className={`min-w-0 flex-1 whitespace-pre-wrap break-words text-[13px] leading-[21px] ${
                      commentText
                        ? 'font-semibold text-[var(--tm-record-body-text,var(--tm-text-primary))]'
                        : 'font-medium text-[var(--tm-text-tertiary)]'
                    }`}>
                      {commentText || '点此补充评语…'}
                    </span>
                    <ChevronRight className={rowChevronClass} aria-hidden="true" />
                  </button>
                ) : commentText ? (
                  <p className="whitespace-pre-wrap break-words text-[13px] font-semibold leading-[21px] text-[var(--tm-record-body-text,var(--tm-text-primary))]">
                    {commentText}
                  </p>
                ) : null}

                {canEditTags ? (
                  <button
                    type="button"
                    onClick={onEditTags}
                    aria-label={resolvedTags.length > 0 ? `修改标签，当前已选：${resolvedTags.map(tag => tag.name).join('、')}` : '打标签'}
                    className={`flex w-fit max-w-full flex-wrap items-center gap-[5px] rounded-[4px] text-left active:opacity-75 ${focusClass}`}
                  >
                    {tagBadges}
                    {resolvedTags.length === 0 && (
                      <span className="inline-flex h-5 items-center gap-1 rounded-[4px] bg-[var(--tm-bg-surface-soft)] px-1.5 text-[11px] font-medium leading-none text-[var(--tm-text-secondary)]">
                        <Tag className="h-2.5 w-2.5 shrink-0 text-[var(--tm-text-tertiary)]" aria-hidden="true" />
                        <span>打标签</span>
                      </span>
                    )}
                    <ChevronRight className={rowChevronClass} aria-hidden="true" />
                  </button>
                ) : resolvedTags.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-[5px]" aria-label={`已选标签：${resolvedTags.map(tag => tag.name).join('、')}`}>
                    {tagBadges}
                  </div>
                ) : null}
              </div>
            </div>
          )}

          {/* 2. 双列属性队列（与记录页顺序一致：时间 → 学生[多人页] → 得分 → 配图 → 评价人） */}
          <div className="flex flex-col gap-2 px-1.5">
            <div className="grid grid-cols-[42px_minmax(0,1fr)] items-center gap-x-3">
              <span className={labelClass}>时间</span>
              {canEdit && onEditDate ? (
                <button
                  type="button"
                  onClick={onEditDate}
                  aria-label={`修改发生时间，当前${occurrenceDateOnly}`}
                  className={`flex min-h-[22px] w-full items-center justify-between gap-2 rounded-[4px] text-left active:opacity-75 ${focusClass}`}
                >
                  <span className={`tm-numeral tabular-nums ${valueClass}`}>{occurrenceDateOnly}</span>
                  <ChevronRight className={rowChevronClass} aria-hidden="true" />
                </button>
              ) : (
                <span className={`tm-numeral tabular-nums ${valueClass}`}>{occurrenceDateOnly}</span>
              )}
            </div>

            {studentSlot && (
              <div className="grid grid-cols-[42px_minmax(0,1fr)] items-center gap-x-3">
                <span className={labelClass}>学生</span>
                <div className="min-w-0">{studentSlot}</div>
              </div>
            )}

            {/* 得分：对齐记录页 .tm-rec-ind-bar（32px 高 + 4px 圆角 + 左右微扩 5px 同轴齐边） */}
            {(indicatorScores.length > 0 || (canEdit && onAddScore)) && (
              <div className="grid grid-cols-[42px_minmax(0,1fr)] items-start gap-x-3">
                <span className="flex h-8 items-center text-[12px] font-medium leading-none text-[var(--tm-text-tertiary)]">得分</span>
                <div className="flex min-w-0 flex-col gap-[5px]">
                  {indicatorScores.map(({ indicatorPath, scoreChange }, index) => {
                    const scoreText = formatScoreValue(scoreChange);
                    const scoreToneClass = scoreChange < 0
                      ? 'text-[var(--tm-record-negative-chip-text)]'
                      : scoreChange > 0
                        ? 'text-[var(--tm-record-positive-chip-text)]'
                        : 'text-[var(--tm-text-secondary)]';
                    const barToneClass = scoreChange < 0
                      ? 'bg-[var(--tm-record-negative-bar-bg)]'
                      : scoreChange > 0
                        ? 'bg-[var(--tm-record-positive-bar-bg)]'
                        : 'bg-[var(--tm-record-neutral-bar-bg)]';
                    const joinedLabel = indicatorPath.join('-');

                    return (
                      <div
                        key={`${joinedLabel}-${index}`}
                        className={`-mx-[5px] flex min-h-[32px] w-[calc(100%+10px)] items-center justify-between gap-1.5 rounded-[4px] ${
                          canRemoveScore ? 'p-[5px]' : 'py-[7px] pl-[5px] pr-2.5'
                        } ${barToneClass}`}
                      >
                        {canEdit && onEditScore ? (
                          <button
                            type="button"
                            onClick={() => onEditScore(index)}
                            aria-label={`修改指标与分值：${joinedLabel}，${scoreText}`}
                            className={`flex min-w-0 flex-1 items-center justify-between gap-2.5 text-left active:opacity-75 ${focusClass}`}
                          >
                            <RecordIndicatorPath label={joinedLabel} />
                            <span className="inline-flex shrink-0 items-center gap-[5px]">
                              <span className={`tm-numeral text-[14px] font-bold leading-none tabular-nums ${scoreToneClass}`}>{scoreText}</span>
                              <ChevronRight className={rowChevronClass} aria-hidden="true" />
                            </span>
                          </button>
                        ) : (
                          <>
                            <RecordIndicatorPath label={joinedLabel} />
                            <span className={`tm-numeral shrink-0 text-[14px] font-bold leading-none tabular-nums ${scoreToneClass}`}>{scoreText}</span>
                          </>
                        )}
                        {canRemoveScore && (
                          <button
                            type="button"
                            onClick={() => onRemoveScore?.(index)}
                            aria-label={`移除指标：${joinedLabel}`}
                            title="移除"
                            className={`tm-rec-micro-op shrink-0 ${focusClass}`}
                          >
                            <X className="h-[11px] w-[11px]" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    );
                  })}

                  {canEdit && onAddScore && (
                    <button
                      type="button"
                      onClick={onAddScore}
                      className={`-mx-[5px] flex min-h-[32px] w-[calc(100%+10px)] items-center justify-between gap-2 rounded-[4px] bg-[var(--tm-bg-surface-soft)] py-[7px] pl-[5px] pr-2.5 text-left text-[12px] font-medium leading-[18px] text-[var(--tm-text-secondary)] active:bg-[var(--tm-bg-surface-muted)] ${focusClass}`}
                    >
                      <span className="inline-flex items-center gap-1">
                        <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>追加指标</span>
                      </span>
                      <ChevronRight className={rowChevronClass} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* 配图：无图且无权限时零占位；「+」直接调起系统拍照 / 相册，「×」直接删除 */}
            {(hasPhotos || (canEdit && onAddPhotos)) && (
              <div className="grid grid-cols-[42px_minmax(0,1fr)] items-start gap-x-3">
                <span className="flex h-[22px] items-center text-[12px] font-medium leading-none text-[var(--tm-text-tertiary)]">配图</span>
                <div className="flex flex-wrap gap-[6px] pt-0.5" role="group" aria-label={`事件配图，共${recordImages.length}张`}>
                  {recordImages.slice(0, MAX_RECORD_PHOTOS).map((imageUrl, idx) => (
                    <div key={`${imageUrl}-${idx}`} className="relative h-12 w-12 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPreview(idx)}
                        aria-label={`预览第${idx + 1}张配图`}
                        className={`h-full w-full overflow-hidden rounded-[8px] bg-[var(--tm-bg-surface-soft)] ${focusClass}`}
                      >
                        <img src={imageUrl} alt={`评价配图 ${idx + 1}`} className="h-full w-full object-cover" />
                      </button>
                      {canEdit && onRemovePhoto && (
                        <button
                          type="button"
                          onClick={() => onRemovePhoto(idx)}
                          aria-label={`删除第${idx + 1}张配图`}
                          className={`absolute -right-1.5 -top-1.5 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-[var(--tm-mask)] text-[var(--tm-text-inverse)] [box-shadow:var(--tm-shadow-control)] ${focusClass}`}
                        >
                          <X className="h-2.5 w-2.5" strokeWidth={2.6} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  ))}
                  {canEdit && onAddPhotos && recordImages.length < MAX_RECORD_PHOTOS && (
                    <>
                      <input
                        ref={photoInputRef}
                        type="file"
                        accept="image/*"
                        multiple
                        className="sr-only"
                        tabIndex={-1}
                        aria-hidden="true"
                        onChange={event => {
                          handlePhotoFiles(event.target.files);
                          event.target.value = '';
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => photoInputRef.current?.click()}
                        aria-label="拍照或从相册添加配图"
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-[8px] bg-[var(--tm-bg-surface-soft)] text-[var(--tm-text-tertiary)] active:bg-[var(--tm-bg-surface-muted)] ${focusClass}`}
                      >
                        <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}

            {authorLabel && (
              <div className="grid grid-cols-[42px_minmax(0,1fr)] items-center gap-x-3">
                <span className={labelClass}>评价人</span>
                <span className={`truncate ${valueClass}`}>{authorLabel}</span>
              </div>
            )}
          </div>

          {/* 3. 展示态：原始录入（默认折叠）+ 沉底「编辑评价」入口；编辑态聚焦修改，不展示原始录入 */}
          {!canEdit && (
            <div className="pt-0.5">
              <EvaluationOriginalRecordSection record={record} recordedTimeLabel={detailDateTime} />
            </div>
          )}
          {!canEdit && onStartEdit && (
            <div className="pt-1">
              <button
                type="button"
                onClick={onStartEdit}
                className={`${mobileSheetActionClass} flex w-full items-center justify-center gap-1.5 bg-[var(--tm-bg-surface-soft)] font-medium text-[var(--tm-text-primary)] active:bg-[var(--tm-bg-surface-muted)] ${focusClass}`}
              >
                <Pencil className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>编辑评价</span>
              </button>
            </div>
          )}

          {/* 4. 删除：与公共弹窗按钮同尺寸（44px / 8px 圆角 / 15px），原位二次确认，不叠加弹窗 */}
          {canEdit && onDelete && (
            <div className="pt-1" data-evaluation-detail-delete>
              {confirmingDelete ? (
                <div role="group" aria-label="确认删除评价">
                  <p className="mb-2.5 text-center text-[12px] font-medium leading-[18px] text-[var(--tm-text-secondary)]">
                    {deleteDescription}
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      autoFocus
                      onClick={() => setConfirmingDelete(false)}
                      className={`${mobileSheetActionClass} flex items-center justify-center bg-[var(--tm-bg-surface-soft)] font-medium text-[var(--tm-text-primary)] active:bg-[var(--tm-bg-surface-muted)] ${focusClass}`}
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      onClick={onDelete}
                      className={`${mobileSheetActionClass} flex items-center justify-center bg-[var(--tm-status-negative-soft)] font-semibold text-[var(--tm-status-negative-strong)] active:bg-[var(--tm-status-negative-border)] ${focusClass}`}
                    >
                      确认删除
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(true)}
                  className={`${mobileSheetActionClass} flex w-full items-center justify-center gap-1.5 bg-[var(--tm-status-negative-soft)] font-semibold text-[var(--tm-status-negative-strong)] active:bg-[var(--tm-status-negative-border)] ${focusClass}`}
                >
                  <Trash2 className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                  <span>删除评价</span>
                </button>
              )}
            </div>
          )}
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
        <button type="button" onClick={onEdit} aria-label="修改评价" className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full text-[var(--tm-text-secondary)] active:bg-[var(--tm-bg-surface-soft)]">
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
