import assert from 'node:assert/strict';
import {
  TERM_REPORT_CATEGORIES,
  groupTermReportModulesByCategory,
  reorderTermReportModuleWithinCategory,
} from './termReportStructure.ts';
import {
  hasTermReportMessageContent,
  readTermReportMessages,
  readTermReportMessagesWithFallback,
  saveTermReportMessage,
} from './termReportMessagesStore.ts';

assert.deepEqual(
  TERM_REPORT_CATEGORIES.map(item => [item.id, item.orderLabel, item.title]),
  [
    ['overview', '01', '成长概览'],
    ['imprints', '02', '成长印记'],
    ['guidance', '03', '成长寄语'],
  ],
  '期末报告应统一为三个核心分类（成长留言已并入成长寄语）',
);

const sampleModules = [
  { id: 'fiveEducationRadar', name: '五育雷达图', category: 'overview', enabled: true },
  { id: 'subjectGradeDistribution', name: '学科成绩分布', category: 'overview', enabled: true },
  { id: 'highlightMoments', name: '高光时刻', category: 'imprints', enabled: false },
  { id: 'growthSuggestions', name: '成长建议', category: 'guidance', enabled: true },
  { id: 'parentChildActivityGuide', name: '家校共育', category: 'guidance', enabled: true },
  { id: 'overallEvaluation', name: '老师眼中的你', category: 'guidance', enabled: true },
  { id: 'parentMessage', name: '家长对我说', category: 'guidance', enabled: true },
  { id: 'studentMessage', name: '我对自己说', category: 'guidance', enabled: true },
];

const grouped = groupTermReportModulesByCategory(sampleModules);
assert.equal(grouped.length, 3);
assert.equal(grouped[0].modules.length, 2);
assert.equal(grouped[0].enabledCount, 2);
assert.equal(grouped[1].modules.length, 1);
assert.equal(grouped[1].enabledCount, 0, '未启用任何板块的分类启用数应为 0，前端自动隐藏');
assert.equal(grouped[2].modules.length, 5);
assert.equal(grouped[2].enabledCount, 5);

// 同分类内允许排序（含将老师眼中的你、家长对我说、我对自己说自由重排）
const reorderedSame = reorderTermReportModuleWithinCategory(
  sampleModules,
  'parentChildActivityGuide',
  'growthSuggestions',
);
assert.deepEqual(
  reorderedSame.filter(item => item.category === 'guidance').map(item => item.id),
  ['parentChildActivityGuide', 'growthSuggestions', 'overallEvaluation', 'parentMessage', 'studentMessage'],
  '同一分类内应支持拖拽调序',
);

// 跨分类拖拽自动拦截，不破坏分类归属
const reorderedCross = reorderTermReportModuleWithinCategory(
  sampleModules,
  'growthSuggestions',
  'fiveEducationRadar',
);
assert.deepEqual(
  reorderedCross.map(item => item.id),
  sampleModules.map(item => item.id),
  '跨分类拖拽不应打乱板块顺序或拆碎分类',
);

// 成长留言默认空内容，支持家长与学生分别录入并保留
const emptyMsg = readTermReportMessages('stu-test-1', '2025-2026下学期');
assert.equal(emptyMsg.parentMessage, '');
assert.equal(emptyMsg.studentMessage, '');
assert.equal(emptyMsg.parentVoice, undefined);
assert.equal(emptyMsg.studentVoice, undefined);
assert.equal(hasTermReportMessageContent(emptyMsg, 'parent'), false);

saveTermReportMessage('stu-test-1', '2025-2026下学期', 'parent', '这学期进步很大，继续加油！', new Date('2026-12-14T10:05:00Z'));
saveTermReportMessage('stu-test-1', '2025-2026下学期', 'student', '我希望下学期跑步更快。', new Date('2026-12-14T10:06:00Z'));
const savedMsg = readTermReportMessages('stu-test-1', '2025-2026下学期');
assert.equal(savedMsg.parentMessage, '这学期进步很大，继续加油！');
assert.equal(savedMsg.studentMessage, '我希望下学期跑步更快。');
assert.equal(savedMsg.parentUpdatedAt, '2026-12-14 18:05');

// 语音留言存储、仅编辑转写文字时保留原始语音、以及清除语音附件
saveTermReportMessage(
  'stu-voice-1',
  '2025-2026下学期',
  'parent',
  '孩子这学期早睡习惯养得特别好',
  new Date('2026-12-15T08:00:00Z'),
  { voice: { audioDataUrl: 'data:audio/webm;base64,QUFB', durationSeconds: 12, recordedAt: '2026-12-15 16:00' } },
);
const voiceSaved = readTermReportMessages('stu-voice-1', '2025-2026下学期');
assert.equal(voiceSaved.parentVoice?.durationSeconds, 12);
assert.equal(voiceSaved.parentVoice?.audioDataUrl, 'data:audio/webm;base64,QUFB');
assert.equal(hasTermReportMessageContent(voiceSaved, 'parent'), true);

// 修改语音转写文字且未传入 voice: null 时，原始语音必须继续保留
saveTermReportMessage(
  'stu-voice-1',
  '2025-2026下学期',
  'parent',
  '孩子这学期早睡习惯养得特别好，下学期继续保持！',
  new Date('2026-12-15T08:05:00Z'),
);
const editedTranscriptOnly = readTermReportMessages('stu-voice-1', '2025-2026下学期');
assert.equal(editedTranscriptOnly.parentMessage, '孩子这学期早睡习惯养得特别好，下学期继续保持！');
assert.equal(editedTranscriptOnly.parentVoice?.durationSeconds, 12);

// 纯语音无文字内容也视为有效留言，显式传 { voice: null } 时清除语音
saveTermReportMessage(
  'stu-voice-1',
  '2025-2026下学期',
  'student',
  '',
  new Date('2026-12-15T08:10:00Z'),
  {
    voice: { durationSeconds: 8 },
    images: ['data:image/jpeg;base64,/9j/STUDENT1', 'data:image/png;base64,iVBORSTUDENT2'],
  },
);
const fallbackVoiceEntry = readTermReportMessagesWithFallback(['stu-voice-missing', 'stu-voice-1'], '2025-2026下学期');
assert.equal(fallbackVoiceEntry.studentVoice?.durationSeconds, 8);
assert.deepEqual(fallbackVoiceEntry.studentImages, ['data:image/jpeg;base64,/9j/STUDENT1', 'data:image/png;base64,iVBORSTUDENT2']);
assert.equal(hasTermReportMessageContent(fallbackVoiceEntry, 'student'), true);

// 仅更新图片（或删除语音时传 voice: null）互不覆盖
saveTermReportMessage(
  'stu-voice-1',
  '2025-2026下学期',
  'parent',
  editedTranscriptOnly.parentMessage,
  new Date('2026-12-15T08:15:00Z'),
  { voice: null, images: ['data:image/jpeg;base64,/9j/PARENT1'] },
);
const parentAfterVoiceDelete = readTermReportMessages('stu-voice-1', '2025-2026下学期');
assert.equal(parentAfterVoiceDelete.parentVoice, undefined);
assert.deepEqual(parentAfterVoiceDelete.parentImages, ['data:image/jpeg;base64,/9j/PARENT1']);

// 纯图片无文字无语音也视为有效留言
saveTermReportMessage('stu-img-only', '2025-2026下学期', 'student', '', new Date('2026-12-15T09:00:00Z'), {
  images: ['data:image/jpeg;base64,/9j/ONLYIMG'],
});
assert.equal(hasTermReportMessageContent(readTermReportMessages('stu-img-only', '2025-2026下学期'), 'student'), true);

console.log('✅ termReportStructure 四分类模型与成长留言（文字+语音+图片）存储测试通过');
