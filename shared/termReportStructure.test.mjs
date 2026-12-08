import assert from 'node:assert/strict';
import {
  TERM_REPORT_CATEGORIES,
  groupTermReportModulesByCategory,
  reorderTermReportModuleWithinCategory,
} from './termReportStructure.ts';

assert.deepEqual(
  TERM_REPORT_CATEGORIES.map(item => [item.id, item.orderLabel, item.title]),
  [
    ['overview', '01', '成长概览'],
    ['imprints', '02', '成长印记'],
    ['guidance', '03', '综合评价与建议'],
  ],
  '期末报告应统一为三个核心分类',
);

const sampleModules = [
  { id: 'fiveEducationRadar', name: '五育雷达图', category: 'overview', enabled: true },
  { id: 'subjectGradeDistribution', name: '学科成绩分布', category: 'overview', enabled: true },
  { id: 'highlightMoments', name: '高光时刻', category: 'imprints', enabled: false },
  { id: 'overallEvaluation', name: '总体评价', category: 'guidance', enabled: true },
  { id: 'growthSuggestions', name: '成长建议', category: 'guidance', enabled: true },
  { id: 'parentChildActivityGuide', name: '亲子活动指南', category: 'guidance', enabled: true },
];

const grouped = groupTermReportModulesByCategory(sampleModules);
assert.equal(grouped.length, 3);
assert.equal(grouped[0].modules.length, 2);
assert.equal(grouped[0].enabledCount, 2);
assert.equal(grouped[1].modules.length, 1);
assert.equal(grouped[1].enabledCount, 0, '未启用任何板块的分类启用数应为 0，前端自动隐藏');
assert.equal(grouped[2].modules.length, 3);
assert.equal(grouped[2].enabledCount, 3);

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

console.log('termReportStructure 三分类共享模型测试通过');
