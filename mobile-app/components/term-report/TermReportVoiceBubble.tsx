import React, { useEffect, useRef, useState } from 'react';
import { Square, Volume2 } from 'lucide-react';
import '../record/RecordCards.css';
import { createVoicePlaybackController } from '../../utils/recordVoicePlayback';
import type { TermReportVoiceAttachment } from '../../../shared/termReportMessagesStore';

export interface TermReportVoiceBubbleProps {
  voice: TermReportVoiceAttachment;
  /** 当未保存原始音频文件或浏览器不支持该编码时的语音朗读/时长降级文本 */
  transcript?: string;
  /** A4 打印静态模式 */
  a4Mode?: boolean;
  labelPrefix?: string;
}

/**
 * 期末报告留言「原始语音」播放胶囊：
 * - 复用记录页 .tm-rec-voice-btn 样式与进度条动效；
 * - 优先播放真实录制的原始音频 Data URL；若无原始音频流则通过通用朗读控制器演示播放与进度条。
 */
const TermReportVoiceBubble: React.FC<TermReportVoiceBubbleProps> = ({
  voice,
  transcript,
  a4Mode = false,
  labelPrefix = '原始语音',
}) => {
  const durationSeconds = Math.max(1, Math.round(voice.durationSeconds));
  const durationMs = durationSeconds * 1000;
  const [isPlaying, setIsPlaying] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const controllerRef = useRef(createVoicePlaybackController());

  const stopPlayback = () => {
    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    controllerRef.current.stop();
    setIsPlaying(false);
  };

  useEffect(() => () => stopPlayback(), [voice.audioDataUrl, durationSeconds]);

  if (a4Mode) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--tm-border-subtle,#DCE3EC)] bg-[var(--tm-bg-surface-soft,#F7F9FB)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--tm-text-secondary,#646E7A)]">
        <Volume2 className="h-3 w-3" aria-hidden="true" />
        <span>{labelPrefix} {durationSeconds}&quot;</span>
      </span>
    );
  }

  const startSynthesisFallback = () => {
    controllerRef.current.start({
      text: transcript,
      durationMs,
      rate: 0.98,
      onEnd: () => setIsPlaying(false),
    });
  };

  const handleToggle = () => {
    if (isPlaying) {
      stopPlayback();
      return;
    }

    setIsPlaying(true);

    if (voice.audioDataUrl && typeof Audio !== 'undefined') {
      try {
        const audio = new Audio(voice.audioDataUrl);
        audioRef.current = audio;
        audio.onended = () => {
          audioRef.current = null;
          setIsPlaying(false);
        };
        audio.onerror = () => {
          audioRef.current = null;
          startSynthesisFallback();
        };
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            audioRef.current = null;
            startSynthesisFallback();
          });
        }
        return;
      } catch {
        audioRef.current = null;
      }
    }

    startSynthesisFallback();
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-pressed={isPlaying}
      aria-label={isPlaying ? `停止播放${labelPrefix}，时长${durationSeconds}秒` : `播放${labelPrefix}，时长${durationSeconds}秒`}
      style={isPlaying ? ({ '--tm-voice-duration': `${durationMs}ms` } as React.CSSProperties) : undefined}
      className={`tm-rec-voice-btn min-h-[28px] !px-3 !text-[12px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${
        isPlaying ? 'tm-rec-voice-btn--playing' : ''
      }`}
    >
      {isPlaying && <span className="tm-rec-voice-progress" aria-hidden="true" />}
      <span className="tm-rec-voice-btn-content">
        <span className="tm-rec-voice-icon" aria-hidden="true">
          {isPlaying ? <Square className="h-[10px] w-[10px] fill-current" /> : <Volume2 className="h-[12px] w-[12px]" />}
        </span>
        <span>{durationSeconds}&quot;</span>
      </span>
    </button>
  );
};

export default TermReportVoiceBubble;
