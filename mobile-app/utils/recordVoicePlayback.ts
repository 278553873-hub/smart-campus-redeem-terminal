export interface VoicePlaybackStartOptions {
    text?: string;
    durationMs: number;
    rate?: number;
    lang?: string;
    onEnd: () => void;
}

export interface VoicePlaybackController {
    start: (options: VoicePlaybackStartOptions) => number;
    stop: () => void;
    getActiveToken: () => number;
}

/**
 * 统一的轻量语音播放控制器（兼容 Chrome / Safari Web Speech API 时序问题）：
 * 1. 每次播放分配递增 token，彻底隔绝旧 utterance 的延迟 onend / onerror 误杀新一次播放；
 * 2. 避免同步 cancel() 紧跟 speak() 被浏览器吞掉语音；
 * 3. 持有当前 utterance 引用，避免浏览器提前垃圾回收导致状态异常；
 * 4. 语音合成触发 onerror 时不提前中断，交由 durationMs 计时器完成视觉进度。
 */
export const createVoicePlaybackController = (): VoicePlaybackController => {
    let activeToken = 0;
    let endTimer: ReturnType<typeof setTimeout> | null = null;
    let speakTimer: ReturnType<typeof setTimeout> | null = null;
    let activeUtterance: SpeechSynthesisUtterance | null = null;

    const clearTimers = () => {
        if (endTimer !== null) {
            clearTimeout(endTimer);
            endTimer = null;
        }
        if (speakTimer !== null) {
            clearTimeout(speakTimer);
            speakTimer = null;
        }
    };

    const detachUtterance = () => {
        if (activeUtterance) {
            activeUtterance.onend = null;
            activeUtterance.onerror = null;
            activeUtterance = null;
        }
    };

    const stop = () => {
        activeToken += 1;
        clearTimers();
        detachUtterance();

        if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis) {
            try {
                if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
                    window.speechSynthesis.cancel();
                }
            } catch {
                // 静默忽略不支持 cancel 的宿主环境
            }
        }
    };

    const start = ({
        text,
        durationMs,
        rate = 1,
        lang = 'zh-CN',
        onEnd,
    }: VoicePlaybackStartOptions): number => {
        clearTimers();
        detachUtterance();

        const token = activeToken + 1;
        activeToken = token;

        const safeDurationMs = Math.max(1000, durationMs);
        const finishIfCurrent = (cancelSpeech: boolean) => {
            if (activeToken !== token) return;
            clearTimers();
            detachUtterance();
            if (cancelSpeech && typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis) {
                try {
                    if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
                        window.speechSynthesis.cancel();
                    }
                } catch {
                    // 静默忽略
                }
            }
            onEnd();
        };

        endTimer = setTimeout(() => finishIfCurrent(true), safeDurationMs);

        const canSpeak = typeof window !== 'undefined'
            && 'speechSynthesis' in window
            && Boolean(window.speechSynthesis)
            && typeof SpeechSynthesisUtterance !== 'undefined'
            && Boolean(text?.trim());

        if (canSpeak && text) {
            const synth = window.speechSynthesis;
            const needsCancel = Boolean(synth.speaking || synth.pending);

            const triggerSpeak = () => {
                if (activeToken !== token) return;
                try {
                    if (synth.paused) {
                        synth.resume();
                    }
                    const utterance = new SpeechSynthesisUtterance(text);
                    utterance.lang = lang;
                    utterance.rate = rate;
                    utterance.onend = () => finishIfCurrent(false);
                    utterance.onerror = () => {
                        // 静默回退至计时器自然走完，不因为语音合成报错或 cancel 中断进度条
                    };
                    activeUtterance = utterance;
                    synth.speak(utterance);
                } catch {
                    // 静默回退至计时结束
                }
            };

            if (needsCancel) {
                try {
                    synth.cancel();
                } catch {
                    // 静默忽略
                }
                speakTimer = setTimeout(triggerSpeak, 40);
            } else {
                triggerSpeak();
            }
        }

        return token;
    };

    return {
        start,
        stop,
        getActiveToken: () => activeToken,
    };
};
