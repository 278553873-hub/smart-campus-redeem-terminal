import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Mic, PencilLine, RotateCcw, Square, Trash2 } from 'lucide-react';
import {
  saveTermReportMessage,
  type TermReportMessageAuthor,
  type TermReportVoiceAttachment,
} from '../../../shared/termReportMessagesStore';
import {
  formatRecordingClock,
  type RecordedVoiceResult,
  useTermReportVoiceRecorder,
} from '../../hooks/useTermReportVoiceRecorder';
import TermReportVoiceBubble from './TermReportVoiceBubble';

const MAX_MESSAGE_LENGTH = 500;
const VOICE_MAX_SECONDS_LABEL = '01:00';
const WAVE_BAR_WEIGHTS = [0.42, 0.72, 1, 0.64, 0.9, 0.56, 0.86, 0.96, 0.6, 0.78, 0.48, 0.68];

export interface TermReportVoiceMessageContentProps {
  studentKey: string;
  period: string;
  author: TermReportMessageAuthor;
  title: string;
  content: string;
  updatedAt?: string;
  voice?: TermReportVoiceAttachment;
  editable?: boolean;
  a4Mode?: boolean;
  emptyPrompt: string;
  placeholder: string;
  signatureLabel?: string;
  isEditing: boolean;
  onStartEdit: () => void;
  onFinishEdit: () => void;
}

const mergeRecognizedTranscript = (
  previousDraft: string,
  recognizedText: string,
  hadExistingVoice: boolean,
): string => {
  const cleanedNew = recognizedText.trim();
  const cleanedPrev = previousDraft.trim();
  if (!cleanedNew) {
    return previousDraft;
  }
  if (!cleanedPrev || hadExistingVoice) {
    return cleanedNew.slice(0, MAX_MESSAGE_LENGTH);
  }
  return `${cleanedPrev}\n${cleanedNew}`.slice(0, MAX_MESSAGE_LENGTH);
};

export const TermReportVoiceMessageContent: React.FC<TermReportVoiceMessageContentProps> = ({
  studentKey,
  period,
  author,
  title,
  content,
  updatedAt,
  voice,
  editable = false,
  a4Mode = false,
  emptyPrompt,
  placeholder,
  signatureLabel,
  isEditing,
  onStartEdit,
  onFinishEdit,
}) => {
  const recorder = useTermReportVoiceRecorder();
  const [draft, setDraft] = useState('');
  const [draftVoice, setDraftVoice] = useState<TermReportVoiceAttachment | null>(null);
  const wasEditingRef = useRef(false);

  const hasText = content.trim().length > 0;
  const hasContent = hasText || Boolean(voice);
  const canEdit = editable && !a4Mode;

  const { cancelRecording, clearError } = recorder;
  const cancelRecordingRef = useRef(cancelRecording);
  const clearErrorRef = useRef(clearError);
  cancelRecordingRef.current = cancelRecording;
  clearErrorRef.current = clearError;

  useEffect(() => {
    if (!wasEditingRef.current && isEditing) {
      setDraft(content);
      setDraftVoice(voice ?? null);
    }
    if (wasEditingRef.current && !isEditing) {
      cancelRecordingRef.current();
      clearErrorRef.current();
      setDraft('');
      setDraftVoice(null);
    }
    wasEditingRef.current = isEditing;
  }, [isEditing, content, voice]);

  useEffect(() => {
    cancelRecordingRef.current();
    clearErrorRef.current();
  }, [studentKey, period, author]);

  const applyRecordedResult = (result: RecordedVoiceResult, hadExistingVoice: boolean) => {
    setDraftVoice(result.voice);
    setDraft(prev => mergeRecognizedTranscript(prev, result.transcript, hadExistingVoice));
  };

  const handleStartTyping = () => {
    if (!canEdit) return;
    setDraft(content);
    setDraftVoice(voice ?? null);
    recorder.clearError();
    onStartEdit();
  };

  const handleStartVoiceRecording = (hadExistingVoice = Boolean(draftVoice)) => {
    if (!canEdit) return;
    if (!isEditing) {
      setDraft(content);
      setDraftVoice(voice ?? null);
      onStartEdit();
    }
    void recorder.startRecording(result => {
      applyRecordedResult(result, hadExistingVoice);
    });
  };

  const handleCancelRecording = () => {
    recorder.cancelRecording();
    if (!hasContent && !draft.trim() && !draftVoice) {
      onFinishEdit();
    }
  };

  const handleSave = () => {
    const hasDraftText = draft.trim().length > 0;
    if (!hasDraftText && !draftVoice) {
      return;
    }
    saveTermReportMessage(studentKey, period, author, draft, undefined, {
      voice: draftVoice ?? null,
    });
    recorder.cancelRecording();
    recorder.clearError();
    onFinishEdit();
  };

  const handleCancelEdit = () => {
    recorder.cancelRecording();
    recorder.clearError();
    setDraft('');
    setDraftVoice(null);
    onFinishEdit();
  };

  const handleUseSampleVoice = () => {
    const sample = recorder.applySampleVoice(author);
    applyRecordedResult(sample, Boolean(draftVoice));
    recorder.clearError();
  };

  const canSave = draft.trim().length > 0 || Boolean(draftVoice);

  if (canEdit && isEditing) {
    const isRecordingNow = recorder.status === 'recording' || recorder.status === 'finishing';

    return (
      <div className="space-y-3 pt-0.5">
        {isRecordingNow ? (
          <div className="rounded-[var(--tm-radius-control-compact,8px)] border border-[var(--tm-brand-primary-strong,#9E5D00)]/30 bg-[var(--tm-brand-primary-soft,#FFF9E6)] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 text-[13px] font-semibold text-[var(--tm-text-primary,#262D34)]">
                <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[var(--tm-status-negative,#DC2626)]" aria-hidden="true" />
                <span>{recorder.status === 'finishing' ? '正在整理语音与文字…' : '正在录音'}</span>
              </div>
              <span className="text-[12px] font-semibold tabular-nums text-[var(--tm-brand-primary-strong,#9E5D00)]">
                {formatRecordingClock(recorder.elapsedSeconds)} / {VOICE_MAX_SECONDS_LABEL}
              </span>
            </div>

            <div className="my-2.5 flex h-7 items-center gap-1" aria-hidden="true">
              {WAVE_BAR_WEIGHTS.map((weight, index) => {
                const level = Math.max(0.18, Math.min(1, recorder.liveLevel * 1.35 * weight));
                return (
                  <span
                    key={index}
                    className="w-1 flex-1 rounded-full bg-[var(--tm-brand-primary-strong,#9E5D00)]/75 transition-all duration-100"
                    style={{ height: `${Math.round(level * 100)}%` }}
                  />
                );
              })}
            </div>

            <div className="rounded-[var(--tm-radius-control-compact,8px)] bg-[var(--tm-bg-surface,#FFFFFF)]/90 px-3 py-2 text-[12.5px] leading-relaxed text-[var(--tm-text-secondary,#475569)]">
              {recorder.liveTranscript.trim() ? (
                <p className="m-0 whitespace-pre-wrap break-words text-[var(--tm-text-primary,#262D34)]">
                  {recorder.liveTranscript}
                </p>
              ) : (
                <p className="m-0 text-[var(--tm-text-tertiary,#697380)]">
                  请对准麦克风说话，停止后可查看原始语音并编辑识别文字…
                </p>
              )}
            </div>

            <div className="mt-3 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleCancelRecording}
                disabled={recorder.status === 'finishing'}
                className="min-h-[34px] rounded-full border border-[var(--tm-border-control,#C3CCD6)] bg-[var(--tm-bg-surface,#FFFFFF)] px-3.5 text-[12.5px] font-semibold text-[var(--tm-text-secondary,#646E7A)] disabled:opacity-50"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => void recorder.stopRecording()}
                disabled={recorder.status === 'finishing'}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[var(--tm-brand-primary,#FFCE26)] px-4 text-[12.5px] font-semibold text-[var(--tm-brand-primary-foreground,#4A2B04)] disabled:opacity-60"
              >
                <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                <span>完成录音</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {recorder.errorMessage && (
              <div className="rounded-[var(--tm-radius-control-compact,8px)] border border-[var(--tm-status-negative,#DC2626)]/25 bg-[var(--tm-status-negative-soft,#FEF2F2)] p-3 text-[12.5px] leading-relaxed text-[var(--tm-status-negative-strong,#B91C1C)]">
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <p className="m-0 flex-1">{recorder.errorMessage}</p>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => recorder.clearError()}
                    className="min-h-[30px] rounded-full border border-[var(--tm-border-control,#C3CCD6)] bg-[var(--tm-bg-surface,#FFFFFF)] px-3 text-[12px] font-semibold text-[var(--tm-text-secondary,#475569)]"
                  >
                    改为打字留言
                  </button>
                  {recorder.micUnavailable && (
                    <button
                      type="button"
                      onClick={handleUseSampleVoice}
                      className="min-h-[30px] rounded-full bg-[var(--tm-brand-primary,#FFCE26)] px-3 text-[12px] font-semibold text-[var(--tm-brand-primary-foreground,#4A2B04)]"
                    >
                      使用示例语音体验
                    </button>
                  )}
                </div>
              </div>
            )}

            {draftVoice && (
              <div className="rounded-[var(--tm-radius-control-compact,8px)] border border-[var(--tm-border-subtle,#DCE3EC)] bg-[var(--tm-bg-surface-soft,#F7F9FB)] p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold text-[var(--tm-text-secondary,#475569)]">
                    原始语音
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleStartVoiceRecording(true)}
                      className="inline-flex min-h-[28px] items-center gap-1 rounded-full border border-[var(--tm-border-control,#C3CCD6)] bg-[var(--tm-bg-surface,#FFFFFF)] px-2.5 text-[11.5px] font-semibold text-[var(--tm-text-secondary,#475569)]"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      <span>重录</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDraftVoice(null)}
                      className="inline-flex min-h-[28px] items-center gap-1 rounded-full border border-[var(--tm-border-control,#C3CCD6)] bg-[var(--tm-bg-surface,#FFFFFF)] px-2.5 text-[11.5px] font-semibold text-[var(--tm-text-secondary,#475569)]"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      <span>删除语音</span>
                    </button>
                  </div>
                </div>
                <div className="mt-2">
                  <TermReportVoiceBubble voice={draftVoice} transcript={draft} />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[12px] font-semibold text-[var(--tm-text-secondary,#475569)]">
                  {draftVoice ? '语音转文字（可编辑）' : `输入${title}内容`}
                </label>
                {!draftVoice && (
                  <button
                    type="button"
                    onClick={() => handleStartVoiceRecording(false)}
                    className="inline-flex min-h-[28px] items-center gap-1 rounded-full border border-[var(--tm-border-control,#C3CCD6)] bg-[var(--tm-bg-surface,#FFFFFF)] px-2.5 text-[11.5px] font-semibold text-[var(--tm-text-primary,#262D34)]"
                  >
                    <Mic className="h-3.5 w-3.5 text-[var(--tm-brand-primary-strong,#9E5D00)]" aria-hidden="true" />
                    <span>语音录入</span>
                  </button>
                )}
              </div>

              <textarea
                value={draft}
                maxLength={MAX_MESSAGE_LENGTH}
                rows={4}
                placeholder={placeholder}
                aria-label={title}
                onChange={event => setDraft(event.target.value)}
                className="w-full resize-none rounded-[var(--tm-radius-control-compact,8px)] border border-[var(--tm-input-border,#C3CCD6)] bg-[var(--tm-bg-surface-soft,#F7F9FB)] p-3 text-[13.5px] leading-[1.65] text-[var(--tm-input-text,#262D34)] outline-none focus-visible:border-[var(--tm-input-focus-border,#F2B807)] focus-visible:bg-[var(--tm-bg-surface,#FFFFFF)]"
              />

              {draftVoice && !draft.trim() && (
                <p className="m-0 text-[11.5px] leading-relaxed text-[var(--tm-text-tertiary,#697380)]">
                  暂未识别出文字，可手动补充或直接保存原始语音。
                </p>
              )}
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] tabular-nums text-[var(--tm-text-tertiary,#697380)]">
                {draft.length}/{MAX_MESSAGE_LENGTH}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="min-h-[34px] rounded-full border border-[var(--tm-border-control,#C3CCD6)] bg-[var(--tm-bg-surface,#FFFFFF)] px-3.5 text-[12.5px] font-semibold text-[var(--tm-text-secondary,#646E7A)]"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={!canSave}
                  className="min-h-[34px] rounded-full bg-[var(--tm-brand-primary,#FFCE26)] px-3.5 text-[12.5px] font-semibold text-[var(--tm-brand-primary-foreground,#4A2B04)] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  保存留言
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    );
  }

  if (hasContent) {
    return (
      <div className="space-y-2.5">
        {voice && (
          <div className="space-y-1.5">
            <span className="block text-[11.5px] font-semibold text-[var(--tm-text-tertiary,#697380)]">
              原始语音
            </span>
            <TermReportVoiceBubble voice={voice} transcript={content} a4Mode={a4Mode} />
          </div>
        )}

        {hasText ? (
          <div className="space-y-1">
            {voice && (
              <span className="block text-[11.5px] font-semibold text-[var(--tm-text-tertiary,#697380)]">
                语音转写文字
              </span>
            )}
            <p className="m-0 whitespace-pre-wrap break-words text-[13.5px] leading-[1.7] text-[var(--tm-text-secondary,#475569)]">
              {content}
            </p>
          </div>
        ) : (
          <p className="m-0 text-[12.5px] leading-relaxed text-[var(--tm-text-tertiary,#697380)]">
            {canEdit ? '已留存原始语音，点击「编辑」可补充或修改文字。' : '已留存原始语音。'}
          </p>
        )}

        {updatedAt && (
          <p className="m-0 text-right text-[11.5px] tabular-nums text-[var(--tm-text-tertiary,#697380)]">
            {updatedAt} 留存
          </p>
        )}
      </div>
    );
  }

  if (a4Mode) {
    return (
      <div className="tm-sr-msg-a4-lines" aria-label={`${title}手写区`}>
        <span className="tm-sr-msg-a4-line" />
        <span className="tm-sr-msg-a4-line" />
        <span className="tm-sr-msg-a4-line" />
        <span className="tm-sr-msg-a4-line" />
        {signatureLabel && (
          <div className="tm-sr-msg-a4-sign">
            <span>{signatureLabel}：______________</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-[var(--tm-radius-control-compact,8px)] border border-dashed border-[var(--tm-border-subtle,#DCE3EC)] bg-[var(--tm-bg-surface-soft,#F7F9FB)] p-3.5">
      <p className="m-0 text-[13px] leading-relaxed text-[var(--tm-text-secondary,#646E7A)]">
        {emptyPrompt}
      </p>
      {canEdit && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleStartTyping}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[var(--tm-border-control,#C3CCD6)] bg-[var(--tm-bg-surface,#FFFFFF)] px-3.5 text-[12.5px] font-semibold text-[var(--tm-text-primary,#262D34)]"
          >
            <PencilLine className="h-3.5 w-3.5 text-[var(--tm-text-secondary,#646E7A)]" aria-hidden="true" />
            <span>打字留言</span>
          </button>
          <button
            type="button"
            onClick={() => handleStartVoiceRecording(false)}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[var(--tm-brand-primary,#FFCE26)] px-3.5 text-[12.5px] font-semibold text-[var(--tm-brand-primary-foreground,#4A2B04)]"
          >
            <Mic className="h-3.5 w-3.5" aria-hidden="true" />
            <span>语音留言</span>
          </button>
        </div>
      )}
    </div>
  );
};

export default TermReportVoiceMessageContent;
