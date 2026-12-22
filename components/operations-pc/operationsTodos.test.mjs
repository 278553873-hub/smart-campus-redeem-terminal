import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const entryPoint = fileURLToPath(new URL('./operationsTodos.ts', import.meta.url));
const bundled = await build({
  entryPoints: [entryPoint],
  bundle: true,
  write: false,
  format: 'esm',
  target: 'es2022',
});
const model = await import(`data:text/javascript;base64,${Buffer.from(bundled.outputFiles[0].text).toString('base64')}`);
const {
  createOperationsTodos,
  deleteFeedbackRecord,
  deriveTermReportStatus,
  getOperationsTodoSummary,
  isPendingTodoStatus,
  updateFeedbackStatus,
  updateTermReportGeneratedCount,
} = model;

assert.equal(isPendingTodoStatus('未处理'), true);
assert.equal(isPendingTodoStatus('处理中'), true);
assert.equal(isPendingTodoStatus('已处理'), false, '已处理代表已完结，不计入待办');

assert.equal(deriveTermReportStatus(0, 100), '未处理');
assert.equal(deriveTermReportStatus(1, 100), '处理中');
assert.equal(deriveTermReportStatus(99, 100), '处理中');
assert.equal(deriveTermReportStatus(100, 100), '已处理');

const seed = createOperationsTodos();
const personalItems = seed.termReportApplications.filter(item => item.edition === '个人版');
assert.equal(personalItems.length, 3, '默认演示数据应包含 3 条个人版期末报告申请');

const initialSummary = getOperationsTodoSummary(seed);
assert.deepEqual(initialSummary.feedback, { pending: 5, unprocessed: 3, processing: 2 }, '建议反馈仅统计未处理与处理中');
assert.deepEqual(initialSummary.termReport, { pending: 5, unprocessed: 3, processing: 2 }, '期末报告申请仅统计未处理与处理中');
assert.equal(initialSummary.totalPending, 10);

const afterFeedbackDone = updateFeedbackStatus(seed, 40, '已处理');
assert.deepEqual(
  getOperationsTodoSummary(afterFeedbackDone).feedback,
  { pending: 4, unprocessed: 2, processing: 2 },
  '反馈标记为已处理后自动移出待办',
);

const afterFeedbackDeleted = deleteFeedbackRecord(afterFeedbackDone, 38);
assert.deepEqual(
  getOperationsTodoSummary(afterFeedbackDeleted).feedback,
  { pending: 3, unprocessed: 2, processing: 1 },
  '删除处理中的反馈后待办同步减少',
);

const afterTermPartial = updateTermReportGeneratedCount(seed, 'TR-2026-004', 520);
assert.equal(
  afterTermPartial.termReportApplications.find(item => item.id === 'TR-2026-004')?.status,
  '处理中',
  '报告开始生成且未达到在读学生人数时，自动变为「处理中」',
);
assert.deepEqual(
  getOperationsTodoSummary(afterTermPartial).termReport,
  { pending: 5, unprocessed: 2, processing: 3 },
  '进入「处理中」后仍属于待办',
);

const afterTermDone = updateTermReportGeneratedCount(afterTermPartial, 'TR-2026-004', 1620);
assert.equal(
  afterTermDone.termReportApplications.find(item => item.id === 'TR-2026-004')?.status,
  '已处理',
  '当已生成报告数等于在读学生人数时，自动变为「已处理」',
);
assert.deepEqual(
  getOperationsTodoSummary(afterTermDone).termReport,
  { pending: 4, unprocessed: 2, processing: 2 },
  '期末报告全部生成完成后自动移出待办',
);

console.log('✅ 运营待办模型验证通过：报告数/在读学生数自动状态流转与个人版模拟数据正确');
