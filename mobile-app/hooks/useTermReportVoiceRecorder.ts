import { useCallback, useEffect, useRef, useState } from 'react';
import { getMicrophoneLevel } from '../services/microphoneLevel';
import type { TermReportMessageAuthor, TermReportVoiceAttachment } from '../../shared/termReportMessagesStore';

export interface RecordedVoiceResult {
  voice: TermReportVoiceAttachment;
  transcript: string;
}

const MAX_RECORDING_SECONDS = 60;

const SAMPLE_VOICE_TEMPLATES: Readonly<Record<TermReportMessageAuthor, { durationSeconds: number; transcript: string }>> = {
  parent: {
    durationSeconds: 12,
    transcript: '这学期能看出你在学习安排和生活习惯上更自觉了，爸爸妈妈特别为你感到高兴，下学期继续保持这份踏实与热情！',
  },
  student: {
    durationSeconds: 9,
    transcript: '这学期我在课堂上更敢表达自己的想法了，下学期希望继续多看课外书，还要和同学们一起参加更多体育活动。',
  },
};

const pickSupportedAudioMimeType = (): string | undefined => {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined;
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  return candidates.find(type => MediaRecorder.isTypeSupported(type));
};

const blobToAudioDataUrl = (blob: Blob): Promise<string | undefined> =>
  new Promise(resolve => {
    if (!blob || blob.size === 0) {
      resolve(undefined);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      resolve(typeof reader.result === 'string' && reader.result.startsWith('data:audio/') ? reader.result : undefined);
    };
    reader.onerror = () => resolve(undefined);
    reader.readAsDataURL(blob);
  });

export const formatRecordingClock = (seconds: number): string => {
  const safe = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(safe / 60)).padStart(2, '0');
  const ss = String(safe % 60).padStart(2, '0');
  return `${mm}:${ss}`;
};

/**
 * 期末报告留言语音录制 Hook：
 * - 使用 MediaRecorder 捕获真实原始音频（Data URL），用于原始语音回放；
 * - 同步调用 Web Speech API 实时转写为可编辑文字；
 * - 若宿主机无麦克风/未授权，则明确提示并允许体验演示语音流程或改用打字。
 */
export function useTermReportVoiceRecorder() {
  const [status, setStatus] = useState<'idle' | 'recording' | 'finishing'>('idle');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [liveLevel, setLiveLevel] = useState(0);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [micUnavailable, setMicUnavailable] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<any>(null);
  const finalSegmentsRef = useRef<string[]>([]);
  const interimTextRef = useRef('');
  const startedAtRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const onCompleteRef = useRef<((result: RecordedVoiceResult) => void) | null>(null);
  const canceledRef = useRef(false);
  const recorderStoppedResolveRef = useRef<(() => void) | null>(null);
  const recognitionEndedResolveRef = useRef<(() => void) | null>(null);

  const cleanupHardware = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioContextRef.current) {
      if (audioContextRef.current.state !== 'closed') {
        void audioContextRef.current.close().catch(() => {});
      }
      audioContextRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.abort?.();
      } catch {
        // 忽略重复终止异常
      }
      recognitionRef.current = null;
    }
    recorderRef.current = null;
    setLiveLevel(0);
  }, []);

  useEffect(() => () => {
    canceledRef.current = true;
    cleanupHardware();
  }, [cleanupHardware]);

  const stopRecording = useCallback(async () => {
    if (status !== 'recording') return;
    setStatus('finishing');
    canceledRef.current = false;

    const durationSeconds = Math.max(
      1,
      Math.min(MAX_RECORDING_SECONDS, Math.round((Date.now() - startedAtRef.current) / 1000) || elapsedSeconds || 1),
    );

    const waitRecorderStop = recorderRef.current && recorderRef.current.state !== 'inactive'
      ? new Promise<void>(resolve => {
        recorderStoppedResolveRef.current = resolve;
        window.setTimeout(resolve, 600);
        try {
          recorderRef.current?.stop();
        } catch {
          resolve();
        }
      })
      : Promise.resolve();

    const waitRecognitionEnd = recognitionRef.current
      ? new Promise<void>(resolve => {
        recognitionEndedResolveRef.current = resolve;
        window.setTimeout(resolve, 450);
        try {
          recognitionRef.current?.stop();
        } catch {
          resolve();
        }
      })
      : Promise.resolve();

    await Promise.all([waitRecorderStop, waitRecognitionEnd]);

    if (canceledRef.current) {
      cleanupHardware();
      setStatus('idle');
      return;
    }

    const mimeType = recorderRef.current?.mimeType || 'audio/webm';
    const blob = chunksRef.current.length > 0 ? new Blob(chunksRef.current, { type: mimeType }) : null;
    const audioDataUrl = blob ? await blobToAudioDataUrl(blob) : undefined;
    const transcript = [...finalSegmentsRef.current, interimTextRef.current]
      .join('')
      .trim();

    cleanupHardware();
    setStatus('idle');
    setElapsedSeconds(0);
    setLiveTranscript('');

    onCompleteRef.current?.({
      voice: {
        ...(audioDataUrl ? { audioDataUrl } : {}),
        durationSeconds,
      },
      transcript,
    });
  }, [cleanupHardware, elapsedSeconds, status]);

  const cancelRecording = useCallback(() => {
    canceledRef.current = true;
    onCompleteRef.current = null;
    chunksRef.current = [];
    finalSegmentsRef.current = [];
    interimTextRef.current = '';
    cleanupHardware();
    setStatus('idle');
    setElapsedSeconds(0);
    setLiveTranscript('');
  }, [cleanupHardware]);

  const startRecording = useCallback(async (onComplete: (result: RecordedVoiceResult) => void) => {
    if (status !== 'idle') return false;
    setErrorMessage('');
    setMicUnavailable(false);
    canceledRef.current = false;
    onCompleteRef.current = onComplete;
    chunksRef.current = [];
    finalSegmentsRef.current = [];
    interimTextRef.current = '';
    setLiveTranscript('');
    setElapsedSeconds(0);

    if (typeof window === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setMicUnavailable(true);
      setErrorMessage('当前环境暂不支持实时麦克风录音，可直接打字留言或使用示例语音体验。');
      return false;
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch {
      setMicUnavailable(true);
      setErrorMessage('未获取到麦克风录音权限，可直接打字留言或使用示例语音体验。');
      return false;
    }

    if (canceledRef.current) {
      stream.getTracks().forEach(track => track.stop());
      return false;
    }

    streamRef.current = stream;

    try {
      const mimeType = pickSupportedAudioMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorder.ondataavailable = event => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };
      recorder.onstop = () => {
        recorderStoppedResolveRef.current?.();
        recorderStoppedResolveRef.current = null;
      };
      recorderRef.current = recorder;
      recorder.start(250);
    } catch {
      cleanupHardware();
      setMicUnavailable(true);
      setErrorMessage('浏览器音频录制启动失败，请直接打字或使用示例语音体验。');
      return false;
    }

    // 音量波形可视化采样
    try {
      const AudioContextCtor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioContextCtor) {
        const context = new AudioContextCtor();
        audioContextRef.current = context;
        void context.resume().catch(() => {});
        const source = context.createMediaStreamSource(stream);
        const analyser = context.createAnalyser();
        analyser.fftSize = 512;
        source.connect(analyser);
        const samples = new Float32Array(analyser.fftSize);
        let smooth = 0;
        const tick = () => {
          if (canceledRef.current || !audioContextRef.current) return;
          analyser.getFloatTimeDomainData(samples);
          const next = getMicrophoneLevel(samples);
          smooth += (next - smooth) * (next > smooth ? 0.6 : 0.25);
          setLiveLevel(smooth < 0.01 ? 0 : smooth);
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      }
    } catch {
      // 音量条采样降级时保持静态提示，不阻塞录音
    }

    // 同步开启中文实时语音转写（若当前浏览器支持 SpeechRecognition）
    const SpeechCtor = (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any }).SpeechRecognition
      ?? (window as unknown as { webkitSpeechRecognition?: any }).webkitSpeechRecognition;
    if (SpeechCtor) {
      try {
        const recognition = new SpeechCtor();
        recognition.lang = 'zh-CN';
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.onresult = (event: any) => {
          const finals: string[] = [];
          const interims: string[] = [];
          for (let i = 0; i < event.results.length; i += 1) {
            const segment = event.results[i];
            const text = segment?.[0]?.transcript ?? '';
            if (!text) continue;
            if (segment.isFinal) finals.push(text);
            else interims.push(text);
          }
          finalSegmentsRef.current = finals;
          interimTextRef.current = interims.join('');
          setLiveTranscript(`${finals.join('')}${interimTextRef.current}`.trim());
        };
        recognition.onerror = () => {
          // 浏览器无网络语音识别服务时仍保留真实录音文件
        };
        recognition.onend = () => {
          recognitionEndedResolveRef.current?.();
          recognitionEndedResolveRef.current = null;
        };
        recognitionRef.current = recognition;
        recognition.start();
      } catch {
        recognitionRef.current = null;
      }
    }

    startedAtRef.current = Date.now();
    setStatus('recording');
    timerRef.current = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - startedAtRef.current) / 1000);
      setElapsedSeconds(elapsed);
      if (elapsed >= MAX_RECORDING_SECONDS) {
        void stopRecording();
      }
    }, 250);

    return true;
  }, [cleanupHardware, status, stopRecording]);

  const applySampleVoice = useCallback((author: TermReportMessageAuthor): RecordedVoiceResult => {
    const sample = SAMPLE_VOICE_TEMPLATES[author];
    setErrorMessage('');
    setMicUnavailable(false);
    return {
      voice: { durationSeconds: sample.durationSeconds },
      transcript: sample.transcript,
    };
  }, []);

  return {
    status,
    elapsedSeconds,
    liveLevel,
    liveTranscript,
    errorMessage,
    micUnavailable,
    startRecording,
    stopRecording,
    cancelRecording,
    applySampleVoice,
    clearError: () => {
      setErrorMessage('');
      setMicUnavailable(false);
    },
  };
}
