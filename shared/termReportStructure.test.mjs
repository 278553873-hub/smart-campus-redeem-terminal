import assert from 'node:assert/strict';
import {
  TERM_REPORT_CATEGORIES,
  groupTermReportModulesByCategory,
  reorderTermReportModuleWithinCategory,
} from './termReportStructure.ts';
import {
  readTermReportMessages,
  saveTermReportMessage,
} from './termReportMessagesStore.ts';

assert.deepEqual(
  TERM_REPORT_CATEGORIES.map(item => [item.id, item.orderLabel, item.title]),
  [
    ['overview', '01', '成长概览'],
    ['imprints', '02', '成长印记'],
    ['guidance', '03', '成长寄语'],
    ['messages', '04', '成长留言'],
  ],
  '期末报告应统一为四个核心分类',
);

const sampleModules = [
  { id: 'fiveEducationRadar', name: '五育雷达图', category: 'overview', enabled: true },
  { id: 'subjectGradeDistribution', name: '学科成绩分布', category: 'overview', enabled: true },
  { id: 'highlightMoments', name: '高光时刻', category: 'imprints', enabled: false },
  { id: 'overallEvaluation', name: '总体评价', category: 'guidance', enabled: true },
  { id: 'growthSuggestions', name: '成长建议', category: 'guidance', enabled: true },
  { id: 'parentChildActivityGuide', name: '亲子活动指南', category: 'guidance', enabled: true },
  { id: 'parentMessage', name: '家长留言', category: 'messages', enabled: true },
  { id: 'studentMessage', name: '学生留言', category: 'messages', enabled: true },
];

const grouped = groupTermReportModulesByCategory(sampleModules);
assert.equal(grouped.length, 4);
assert.equal(grouped[0].modules.length, 2);
assert.equal(grouped[0].enabledCount, 2);
assert.equal(grouped[1].modules.length, 1);
assert.equal(grouped[1].enabledCount, 0, '未启用任何板块的分类启用数应为 0，前端自动隐藏');
assert.equal(grouped[2].modules.length, 3);
assert.equal(grouped[2].enabledCount, 3);
assert.equal(grouped[3].modules.length, 2);
assert.equal(grouped[3].enabledCount, 2);

// 同分类内允许排序
const reorderedSame = reorderTermReportModuleWithinCategory(
  sampleModules,
  'parentChildActivityGuide',
  'overallEvaluation',
);
assert.deepEqual(
  reorderedSame.filter(item => item.category === 'guidance').map(item => item.id),
  ['parentChildActivityGuide', 'overallEvaluation', 'growthSuggestions'],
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
saveTermReportMessage('stu-test-1', '2025-2026下学期', 'parent', '这学期进步很大，继续加油！', new Date('2026-12-14T10:05:00Z'));
saveTermReportMessage('stu-test-1', '2025-2026下学期', 'student', '我希望下学期跑步更快。', new Date('2026-12-14T10:06:00Z'));
const savedMsg = readTermReportMessages('stu-test-1', '2025-2026下学期');
assert.equal(savedMsg.parentMessage, '这学期进步很大，继续加油！');
assert.equal(savedMsg.studentMessage, '我希望下学期跑步更快。');
assert.equal(savedMsg.parentUpdatedAt, '2026-12-14 18:05');

console.log('✅ termReportStructure 四分类模型与成长留言存储测试通过');
