import { ImageGallery, ImagePreview } from '../../../components/media/ImageGallery';
import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, History, LockKeyhole, Pause, Pencil, Play, Sparkles } from 'lucide-react';
import { teacherIndicatorCatalogs } from '../../data/teacherIndicatorCatalog';
import { normalizeRecordIndicatorPath } from '../../components/student-detail/studentDetailTimelineFilter';
import { phoneText } from '../../styles/teacherMobileTokens';
import type { StudentEvaluationRecord } from './types';

interface EvaluationRecordDetailViewProps {
  record: StudentEvaluationRecord;
  canEdit: boolean;
  onBack: () => void;
  onEdit: () => void;
}

interface EvaluationRecordDetailContentProps {
  record: StudentEvaluationRecord;
}

interface EvaluationOriginalRecordSectionProps {
  record: StudentEvaluationRecord;
  compact?: boolean;
  onSelectImage?: (index: number) => void;
}

const WAVE_BAR_HEIGHTS = [6, 11, 8, 12] as const;

const formatRevisionTime = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date).replaceAll('/', '-');
};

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
 * 原始记录只读展示区（详情查看与编辑态共用）：
 * - 录音记录支持点击播放/暂停原声（语音朗读演示 + 计时兜底），并完整展示转写文案；
 * - 严格只读，不可编辑原始记录。
 */
export const EvaluationOriginalRecordSection: React.FC<EvaluationOriginalRecordSectionProps> = ({
  record,
  compact = false,
  onSelectImage,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const timerRef = useRef<number | null>(null);
  const isVoice = record.sourceType === 'voice';
  const durationLabel = record.audioDuration || '00:12';
  const transcriptText = (isVoice ? record.audioTranscript : undefined) || record.description;

  const stopPlayback = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlaying(false);
  };

  useEffect(() => () => stopPlayback(), [record.id]);

  const togglePlayback = () => {
    if (isPlaying) {
      stopPlayback();
      return;
    }
    stopPlayback();
    setIsPlaying(true);

    const hasSpeech = typeof window !== 'undefined'
      && 'speechSynthesis' in window
      && typeof SpeechSynthesisUtterance !== 'undefined'
      && Boolean(transcriptText);

    if (hasSpeech) {
      const utterance = new SpeechSynthesisUtterance(transcriptText);
      utterance.lang = 'zh-CN';
      utterance.rate = 0.96;
      utterance.onend = () => stopPlayback();
      utterance.onerror = () => stopPlayback();
      window.speechSynthesis.speak(utterance);
      timerRef.current = window.setTimeout(stopPlayback, Math.max(parseDurationMs(durationLabel), 12000));
    } else {
      timerRef.current = window.setTimeout(stopPlayback, parseDurationMs(durationLabel));
    }
  };

  return (
    <section
      aria-label="原始记录"
      className={`rounded-[var(--tm-radius-card-compact)] border border-[var(--tm-border-subtle)] bg-[var(--tm-record-raw-bg,var(--tm-bg-surface-soft))] ${compact ? 'px-3.5 py-3' : 'p-3.5'}`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <LockKeyhole className="h-3.5 w-3.5 shrink-0 text-[var(--tm-text-tertiary)]" aria-hidden="true" />
          <h3 className="text-[13px] font-semibold text-[var(--tm-text-primary)]">原始记录</h3>
          {isVoice && (
            <span className="rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-bg-surface)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--tm-text-tertiary)]">
              语音转写
            </span>
          )}
        </div>

        {isVoice && (
          <button
            type="button"
            onClick={togglePlayback}
            aria-pressed={isPlaying}
            aria-label={isPlaying ? '暂停原始录音' : `播放原始录音，时长${durationLabel}`}
            className="-my-2 -mr-1 inline-flex h-11 shrink-0 items-center px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
          >
            <span
              className={`inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-semibold tabular-nums transition-colors [transition-duration:var(--tm-duration-fast)] ${
                isPlaying
                  ? 'bg-[var(--tm-record-audio-active-bg,var(--tm-brand-primary-soft-strong))] text-[var(--tm-record-audio-active-text,var(--tm-brand-primary-strong))]'
                  : 'bg-[var(--tm-bg-surface)] text-[var(--tm-record-audio-text,var(--tm-text-primary))]'
              }`}
            >
              {isPlaying ? (
                <Pause className="h-3 w-3 fill-current" aria-hidden="true" />
              ) : (
                <Play className="h-3 w-3 fill-current" aria-hidden="true" />
              )}
              <span className="flex items-center gap-[2px]" aria-hidden="true">
                {WAVE_BAR_HEIGHTS.map((height, index) => (
                  <i
                    key={index}
                    className={`w-[2px] rounded-full bg-current ${isPlaying ? 'motion-safe:animate-pulse' : 'opacity-70'}`}
                    style={{ height }}
                  />
                ))}
              </span>
              <span>{durationLabel}</span>
            </span>
          </button>
        )}
      </div>

      {transcriptText && (
        <p className={`${compact ? 'mt-2 text-[13px] leading-5' : 'mt-2.5 text-[14px] leading-6'} whitespace-pre-wrap break-words text-[var(--tm-text-secondary)]`}>
          {transcriptText}
        </p>
      )}

      {!compact && !!record.images?.length && onSelectImage && (
        <ImageGallery images={record.images} label="原始记录图片" className="mt-3" onSelect={onSelectImage} />
      )}

      {!compact && record.auditReason && (
        <p className="mt-2.5 border-t border-[var(--tm-border-subtle)] pt-2.5 text-[12px] leading-5 text-[var(--tm-text-tertiary)]">
          {record.auditReason}
        </p>
      )}
    </section>
  );
};

export const EvaluationRecordDetailContent: React.FC<EvaluationRecordDetailContentProps> = ({ record }) => {
  const [preview, setPreview] = useState<number | null>(null);
  const isParent = record.source === 'parent';
  const authorLabel = isParent
    ? (record.guardianRelation?.trim() || record.teacherName?.trim() || '家长')
    : record.teacherName;
  const isNegative = record.isBad || record.scoreChange < 0;
  const revisions = [...(record.revisions ?? [])].reverse();
  const timeMatch = record.timestamp?.match(/\b(\d{2}:\d{2})/);
  const detailDateTime = timeMatch ? `${record.evaluation_date} ${timeMatch[1]}` : record.evaluation_date;
  const normalizedIndicatorPath = !isParent
    ? normalizeRecordIndicatorPath(record.indicatorPath, teacherIndicatorCatalogs.student.levels)
    : [];

  return (
    <div className="space-y-3.5">
      {preview !== null && (
        <ImagePreview
          portalRootId="teacher-mobile-overlay-root"
          images={record.images ?? []}
          initialIndex={preview}
          topInset="max(var(--mini-program-status-bar-height, 0px), env(safe-area-inset-top, 0px))"
          onClose={() => setPreview(null)}
        />
      )}

      {/* 1. 核心评价信息：评价人、时间、分值 / 家庭标识、三级指标与 AI 评语 */}
      <article className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-[14px] font-semibold text-[var(--tm-text-primary)]">{authorLabel}</p>
            <p className="mt-0.5 text-[12px] font-medium tabular-nums text-[var(--tm-text-tertiary)]">{detailDateTime}</p>
          </div>
          {isParent ? (
            <span className="inline-flex shrink-0 items-center rounded-full bg-[var(--tm-accent-sky-soft,var(--tm-bg-surface-soft))] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--tm-accent-sky-strong,var(--tm-text-secondary))]">
              家庭
            </span>
          ) : (
            <span
              className={`tm-numeral inline-flex shrink-0 items-center justify-center rounded-full px-3 py-1 text-[16px] font-bold leading-none tabular-nums ${
                isNegative
                  ? 'bg-[var(--tm-record-negative-bg)] text-[var(--tm-record-negative-text)]'
                  : 'bg-[var(--tm-record-positive-bg)] text-[var(--tm-record-positive-text)]'
              }`}
              aria-label={`${record.scoreChange > 0 ? '加' : '扣'}${Math.abs(record.scoreChange)}分`}
            >
              {record.scoreChange > 0 ? `+${record.scoreChange}` : record.scoreChange}
            </span>
          )}
        </div>

        {isParent ? (
          <>
            {(record.aiComment || record.description) && (
              <p className="whitespace-pre-wrap break-words text-[14px] leading-6 text-[var(--tm-text-primary)]">
                {record.aiComment || record.description}
              </p>
            )}
            {!!record.images?.length && (
              <ImageGallery images={record.images} label="家庭记录图片" className="mt-2" onSelect={setPreview} />
            )}
          </>
        ) : (
          <>
            {normalizedIndicatorPath.length > 0 && (
              <div className="flex items-baseline gap-2 rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-bg-surface-soft)] px-3 py-2">
                <span className="shrink-0 text-[12px] font-medium text-[var(--tm-text-tertiary)]">评价指标</span>
                <p className="min-w-0 flex-1 text-[12.5px] leading-5 text-[var(--tm-text-secondary)]">
                  {normalizedIndicatorPath.map((segment, index) => {
                    const isLeaf = index === normalizedIndicatorPath.length - 1;
                    return (
                      <React.Fragment key={`${segment}-${index}`}>
                        {index > 0 && <span className="mx-1 opacity-55" aria-hidden="true">/</span>}
                        <span className={isLeaf ? 'font-semibold text-[var(--tm-text-primary)]' : undefined}>
                          {segment}
                        </span>
                      </React.Fragment>
                    );
                  })}
                </p>
              </div>
            )}

            {record.aiComment && (
              <section
                aria-label="AI 评语"
                className="rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-brand-primary-soft)] px-3.5 py-3"
              >
                <div className="flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--tm-brand-primary-strong)]" aria-hidden="true" />
                  <h3 className="text-[12px] font-semibold text-[var(--tm-brand-primary-strong)]">AI 评语</h3>
                </div>
                <p className="mt-1.5 whitespace-pre-wrap break-words text-[14px] leading-6 text-[var(--tm-text-primary)]">
                  {record.aiComment}
                </p>
              </section>
            )}
          </>
        )}
      </article>

      {/* 2. 原始记录（录音支持试听 + 转写文案，严格只读） */}
      {!isParent && (
        <EvaluationOriginalRecordSection record={record} onSelectImage={setPreview} />
      )}

      {/* 3. 修改留痕 */}
      {!isParent && revisions.length > 0 && (
        <section aria-label="修改记录" className="border-t border-[var(--tm-border-subtle)] pt-3">
          <div className="flex items-center gap-1.5">
            <History className="h-3.5 w-3.5 text-[var(--tm-text-tertiary)]" aria-hidden="true" />
            <h3 className="text-[13px] font-semibold text-[var(--tm-text-primary)]">修改记录</h3>
          </div>
          <div className="mt-2.5 divide-y divide-[var(--tm-border-subtle)]">
            {revisions.map(revision => (
              <div key={revision.id} className="py-2.5 first:pt-0 last:pb-0">
                <p className="text-[12px] font-medium tabular-nums text-[var(--tm-text-primary)]">
                  {revision.editedByTeacherName} · {formatRevisionTime(revision.editedAt)}
                </p>
                <p className="mt-1 text-[12px] leading-5 text-[var(--tm-text-secondary)]">
                  {revision.reason || '更新本人评价'}
                </p>
              </div>
            ))}
          </div>
        </section>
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
