import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

async function loadModule(relativePath) {
  const { outputFiles } = await build({
    entryPoints: [fileURLToPath(new URL(relativePath, import.meta.url))],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'esm',
  });
  return import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
}

const {
  applyStudentReportVisibilityToggle,
  getDefaultStudentReportVisibility,
  isTermReportPendingConfirmation,
  pickNextTermReportReviewStudent,
  resolveReportVisibilityPresentation,
  resolveTermReportHasSubjectSection,
} = await loadModule('./studentReportVisibility.ts');

const {
  buildStudentReportVisibilityKey,
  loadStudentReportVisibility,
  saveStudentReportVisibility,
  subscribeStudentReportVisibility,
} = await loadModule('../services/studentReportVisibilityStore.ts');

// 模拟浏览器 localStorage
const memoryStorage = new Map();
globalThis.window = {
  localStorage: {
    getItem: key => (memoryStorage.has(key) ? memoryStorage.get(key) : null),
    setItem: (key, value) => { memoryStorage.set(key, String(value)); },
    removeItem: key => { memoryStorage.delete(key); },
    clear: () => { memoryStorage.clear(); },
  },
};

// 1. 默认状态校验
const defaultImaging = getDefaultStudentReportVisibility('imaging');
assert.equal(defaultImaging.visibleToParent, false);
const imagingPresentation = resolveReportVisibilityPresentation(defaultImaging, { kind: 'imaging' });
assert.equal(imagingPresentation.supportsParentPushAction, false, '初成像不展示推送给家长按钮');
assert.equal(imagingPresentation.isScheduledPending, false);

const defaultTerm = getDefaultStudentReportVisibility('term');
assert.equal(defaultTerm.visibleToParent, false);
assert.equal(isTermReportPendingConfirmation(defaultTerm), true);
const termPendingPresentation = resolveReportVisibilityPresentation(defaultTerm, { kind: 'term' });
assert.equal(termPendingPresentation.badgeLabel, '待确认');
assert.equal(termPendingPresentation.badgeTone, 'pending');
assert.equal(termPendingPresentation.actionLabel, '确认并推送给家长');
assert.equal(termPendingPresentation.actionEmphasis, 'primary');
assert.equal(termPendingPresentation.supportsParentPushAction, true);

const defaultRecentMonthly = getDefaultStudentReportVisibility('monthly', { generatedAt: '2026-11-01' });
assert.equal(defaultRecentMonthly.visibleToParent, true);
assert.equal(defaultRecentMonthly.scheduledPushDate, undefined, '月度报告不再展示定时缓冲日期');
const monthlyPresentation = resolveReportVisibilityPresentation(defaultRecentMonthly, { kind: 'monthly' });
assert.equal(monthlyPresentation.badgeLabel, '已推送');
assert.equal(monthlyPresentation.isScheduledPending, false);
assert.equal(monthlyPresentation.supportsParentPushAction, false, '月度报告不展示推送/取消按钮');

const defaultHistoryMonthly = getDefaultStudentReportVisibility('monthly', { generatedAt: '2026-10-01' });
assert.equal(defaultHistoryMonthly.visibleToParent, true);
assert.equal(defaultHistoryMonthly.hasEverBeenPushed, true);
const historyMonthlyPresentation = resolveReportVisibilityPresentation(defaultHistoryMonthly, { kind: 'monthly' });
assert.equal(historyMonthlyPresentation.badgeLabel, '已推送');
assert.equal(historyMonthlyPresentation.supportsParentPushAction, false);

// 2. 期末报告单向确认推送：张三确认推送后不再展示取消/撤回，且李四不受影响
const zhangsanTermTarget = {
  spaceId: 'school-1',
  studentId: 'stu-zhangsan',
  reportId: 'term-report',
  kind: 'term',
  generatedAt: '2026-11-30',
};
const lisiTermTarget = {
  spaceId: 'school-1',
  studentId: 'stu-lisi',
  reportId: 'term-report',
  kind: 'term',
  generatedAt: '2026-11-30',
};

assert.notEqual(
  buildStudentReportVisibilityKey(zhangsanTermTarget.spaceId, zhangsanTermTarget.studentId, zhangsanTermTarget.reportId),
  buildStudentReportVisibilityKey(lisiTermTarget.spaceId, lisiTermTarget.studentId, lisiTermTarget.reportId),
);

let notifyCount = 0;
const unsubscribe = subscribeStudentReportVisibility(() => { notifyCount += 1; });

const zhangsanInit = loadStudentReportVisibility(zhangsanTermTarget);
assert.equal(zhangsanInit.visibleToParent, false);

const pushOutcome = applyStudentReportVisibilityToggle(zhangsanInit, true, '2026-12-07T10:00:00.000Z');
assert.equal(pushOutcome.toastMessage, '已推送');
saveStudentReportVisibility(zhangsanTermTarget, pushOutcome.nextState);
assert.equal(notifyCount, 1);

const zhangsanAfterPush = loadStudentReportVisibility(zhangsanTermTarget);
const lisiAfterZhangsanPush = loadStudentReportVisibility(lisiTermTarget);
assert.equal(zhangsanAfterPush.visibleToParent, true);
const zhangsanPushedPresentation = resolveReportVisibilityPresentation(zhangsanAfterPush, { kind: 'term' });
assert.equal(zhangsanPushedPresentation.badgeLabel, '已推送');
assert.equal(zhangsanPushedPresentation.supportsParentPushAction, false, '期末报告已推送后不再提供撤回/取消按钮');
assert.equal(lisiAfterZhangsanPush.visibleToParent, false);
assert.equal(resolveReportVisibilityPresentation(lisiAfterZhangsanPush, { kind: 'term' }).badgeLabel, '待确认');

// 3. 期末报告连续审核：优先切到下一位未推送学生，环绕查找；全部已推送时按顺序切下一位
const roster = [
  { id: 's1', name: '张三' },
  { id: 's2', name: '李四' },
  { id: 's3', name: '王五' },
];
const pushedIds = new Set(['s2']);
const nextUnpushed = pickNextTermReportReviewStudent({
  students: roster,
  currentStudentId: 's1',
  isStudentUnpushed: id => !pushedIds.has(id),
});
assert.equal(nextUnpushed?.student.id, 's3', '应跳过已推送的李四，优先切到未推送的王五');
assert.equal(nextUnpushed?.isPendingUnpushed, true);

pushedIds.add('s3');
const wrapToFirstUnpushed = pickNextTermReportReviewStudent({
  students: roster,
  currentStudentId: 's3',
  isStudentUnpushed: id => !pushedIds.has(id),
});
assert.equal(wrapToFirstUnpushed?.student.id, 's1', '末尾应环绕回到排在前面未推送的张三');
assert.equal(wrapToFirstUnpushed?.isPendingUnpushed, true);

pushedIds.add('s1');
const fallbackSequential = pickNextTermReportReviewStudent({
  students: roster,
  currentStudentId: 's1',
  isStudentUnpushed: id => !pushedIds.has(id),
});
assert.equal(fallbackSequential?.student.id, 's2', '全班都已推送时仍支持按顺序查看下一位');
assert.equal(fallbackSequential?.isPendingUnpushed, false);

assert.equal(
  pickNextTermReportReviewStudent({
    students: [{ id: 's1', name: '张三' }],
    currentStudentId: 's1',
    isStudentUnpushed: () => true,
  }),
  null,
);

unsubscribe();

// 4. 报告命名与导出文件名规则校验
const {
  buildStudentReportExportFileName,
  formatMonthlyReportTitle,
  formatStudentReportDisplayTitle,
} = await loadModule('./studentReportNaming.ts');

assert.equal(formatStudentReportDisplayTitle('imaging'), '初成像');
assert.equal(formatStudentReportDisplayTitle('term'), '期末报告');
assert.equal(
  formatMonthlyReportTitle({ title: '2026年12月-成长报告', date: '2026-12' }),
  '月度报告（2026年12月）',
);
assert.equal(
  buildStudentReportExportFileName({
    studentName: '张三',
    reportTitle: '月度报告（2026年12月）',
    kind: 'monthly',
    generatedDate: '2027-01-01',
  }),
  '张三_月度报告（2026年12月）',
);
assert.equal(
  buildStudentReportExportFileName({
    studentName: '张三',
    reportTitle: '期末报告',
    kind: 'term',
    generatedDate: '2026-12-30',
  }),
  '张三_期末报告_2026-12-30',
);
assert.equal(
  buildStudentReportExportFileName({
    studentName: '张三',
    reportTitle: '初成像',
    kind: 'imaging',
    generatedDate: '2026-10-30',
  }),
  '张三_初成像_2026-10-30',
);

// 5. 各报告版本是否展示学科成绩核对提示
assert.equal(resolveTermReportHasSubjectSection({ isCaotangVersion: true }), true, '草堂小学定制版包含学科学习与等级评定，应提示核对学科成绩');
assert.equal(resolveTermReportHasSubjectSection({ isChuandaVersion: true }), false, '川大附小定制版隐藏学科成绩，不应提示核对学科成绩');
assert.equal(resolveTermReportHasSubjectSection({}), true, '标准默认版包含学科学习板块');
assert.equal(resolveTermReportHasSubjectSection({ isSubjectResultsHidden: true }), false, '显式隐藏 subject-results 时不提示核对学科成绩');
assert.equal(
  resolveTermReportHasSubjectSection({ useConfiguredStandardReport: true, isConfiguredSubjectModuleEnabled: true }),
  true,
);
assert.equal(
  resolveTermReportHasSubjectSection({ useConfiguredStandardReport: true, isConfiguredSubjectModuleEnabled: false }),
  false,
);

console.log('studentReportVisibility assertions passed');
