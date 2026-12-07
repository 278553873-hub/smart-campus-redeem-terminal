import assert from 'node:assert/strict';
import { countsTowardsGroupScore, createDemoGroupPerformanceSummary, summarizeGroupPerformance } from './groupPerformance.ts';

const records = [
  { groupId: 'writing-1', scoreChange: 3 },
  { groupId: 'writing-1', scoreChange: -1 },
  { groupId: 'reading-1', scoreChange: 5 },
];

assert.deepEqual(summarizeGroupPerformance(records, 'writing-1'), {
  netScore: 2,
  praiseCount: 1,
  criticismCount: 1,
  praiseScore: 3,
  criticismScore: 1,
});
assert.deepEqual(summarizeGroupPerformance(records, 'reading-1'), {
  netScore: 5,
  praiseCount: 1,
  criticismCount: 0,
  praiseScore: 5,
  criticismScore: 0,
});
assert.deepEqual(
  createDemoGroupPerformanceSummary('writing-1'),
  createDemoGroupPerformanceSummary('writing-1'),
  '演示数据应只由小组 ID 稳定派生。',
);

console.log('小组原始评价事件汇总校验通过。');

const now = new Date('2026-09-01T00:15:00+08:00');
const resetAt = '2026-09-01T00:05:00+08:00';
assert.equal(countsTowardsGroupScore('2026-08-31', '2026-08-31T23:59:00+08:00', undefined, now), false);
assert.equal(countsTowardsGroupScore('2026-09-01', '2026-09-01T00:02:00+08:00', resetAt, now), false);
assert.equal(countsTowardsGroupScore('2026-09-01', '2026-09-01T00:10:00+08:00', resetAt, now), true);
