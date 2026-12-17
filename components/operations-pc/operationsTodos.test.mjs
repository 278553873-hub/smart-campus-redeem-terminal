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
  getOperationsTodoSummary,
  isPendingTodoStatus,
  updateFeedbackStatus,
  updateTermReportApplicationStatus,
} = model;

assert.equal(isPendingTodoStatus('未处理'), true);
assert.equal(isPendingTodoStatus('处理中'), true);
assert.equal(isPendingTodoStatus('已处理'), false, '已处理代表已完结，不计入待办');

const seed = createOperationsTodos();
const initialSummary = getOperationsTodoSummary(seed);
assert.deepEqual(initialSummary.feedback, { pending: 5, unprocessed: 3, processing: 2 }, '建议反馈仅统计未处理与处理中');
assert.deepEqual(initialSummary.termReport, { pending: 3, unprocessed: 2, processing: 1 }, '期末报告申请仅统计未处理与处理中');
assert.equal(initialSummary.totalPending, 8);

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

const afterTermTriggered = updateTermReportApplicationStatus(seed, 'TR-2026-004', '处理中');
assert.deepEqual(
  getOperationsTodoSummary(afterTermTriggered).termReport,
  { pending: 3, unprocessed: 1, processing: 2 },
  '触发期末报告生成后从「未处理」转为「处理中」，仍属于持续跟进待办',
);

const afterTermDone = updateTermReportApplicationStatus(afterTermTriggered, 'TR-2026-004', '已处理');
assert.deepEqual(
  getOperationsTodoSummary(afterTermDone).termReport,
  { pending: 2, unprocessed: 1, processing: 1 },
  '期末报告标记为已处理后移出待办',
);

console.log('✅ 运营待办模型验证通过：建议反馈与期末报告申请口径与状态流转正确');
