import assert from 'node:assert/strict';
import { createVoicePlaybackController } from './recordVoicePlayback.ts';

class MockSpeechSynthesisUtterance {
    constructor(text) {
        this.text = text;
        this.lang = '';
        this.rate = 1;
        this.onend = null;
        this.onerror = null;
    }
}

const spoken = [];
let cancelCount = 0;

const mockSynth = {
    speaking: false,
    pending: false,
    paused: false,
    cancel() {
        cancelCount += 1;
        this.speaking = false;
        this.pending = false;
    },
    resume() {
        this.paused = false;
    },
    speak(utterance) {
        this.speaking = true;
        spoken.push(utterance);
    },
};

globalThis.window = { speechSynthesis: mockSynth };
globalThis.SpeechSynthesisUtterance = MockSpeechSynthesisUtterance;

const controller = createVoicePlaybackController();

// 1. 首次完整播放结束（onend）后，再次点击应能正常重新播放
let endCount = 0;
const token1 = controller.start({
    text: '张三今天主动帮同学讲题',
    durationMs: 4000,
    onEnd: () => {
        endCount += 1;
    },
});
assert.equal(spoken.length, 1);
assert.equal(cancelCount, 0);

// 模拟第 1 次自然播放完成
mockSynth.speaking = false;
spoken[0].onend();
assert.equal(endCount, 1);

// 第 2 次点击重新播放
const token2 = controller.start({
    text: '张三今天主动帮同学讲题',
    durationMs: 4000,
    onEnd: () => {
        endCount += 1;
    },
});
assert.ok(token2 > token1);
assert.equal(spoken.length, 2);
assert.equal(cancelCount, 0, '上次已自然播完时，二次播放不应多余调用 cancel()');

// 2. 第 1 次如果延迟触发旧 onerror/onend，不得影响第 2 次播放
spoken[0].onerror?.();
spoken[0].onend?.();
assert.equal(endCount, 1, '旧播放的延迟回调不得误杀新一次播放');

// 3. 第 2 次播放触发浏览器 onerror 时，不应提前中断视觉进度
spoken[1].onerror?.();
assert.equal(endCount, 1, '语音合成报错时应回退到计时器，不立即清空播放态');

// 第 2 次正常结束
mockSynth.speaking = false;
spoken[1].onend();
assert.equal(endCount, 2);

controller.stop();
console.log('recordVoicePlayback tests passed');
