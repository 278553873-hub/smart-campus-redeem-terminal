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
assert.equal(resolveReportVisibilityPresentation(defaultImaging).badgeLabel, '未推送');
assert.equal(resolveReportVisibilityPresentation(defaultImaging).actionLabel, '推送给家长');
assert.equal(resolveReportVisibilityPresentation(defaultImaging).actionEmphasis, 'primary');

const defaultTerm = getDefaultStudentReportVisibility('term');
assert.equal(defaultTerm.visibleToParent, false);
assert.equal(isTermReportPendingConfirmation(defaultTerm), true);
assert.equal(resolveReportVisibilityPresentation(defaultTerm, { kind: 'term' }).badgeLabel, '待确认');
assert.equal(resolveReportVisibilityPresentation(defaultTerm, { kind: 'term' }).badgeTone, 'pending');
assert.equal(resolveReportVisibilityPresentation(defaultTerm, { kind: 'term' }).actionLabel, '确认并推送给家长');
assert.equal(resolveReportVisibilityPresentation(defaultTerm, { kind: 'term' }).actionEmphasis, 'primary');

const defaultPendingMonthly = getDefaultStudentReportVisibility('monthly', { generatedAt: '2026-11-01' });
assert.equal(defaultPendingMonthly.visibleToParent, true);
assert.equal(resolveReportVisibilityPresentation(defaultPendingMonthly).badgeLabel, '11月5日推送');
assert.equal(resolveReportVisibilityPresentation(defaultPendingMonthly).badgeTone, 'pending');
assert.equal(resolveReportVisibilityPresentation(defaultPendingMonthly).actionLabel, '11月5日推送 · 取消');
assert.equal(resolveReportVisibilityPresentation(defaultPendingMonthly).actionEmphasis, 'secondary');

const defaultPushedMonthly = getDefaultStudentReportVisibility('monthly', { generatedAt: '2026-10-01' });
assert.equal(defaultPushedMonthly.visibleToParent, true);
assert.equal(defaultPushedMonthly.hasEverBeenPushed, true);
assert.equal(resolveReportVisibilityPresentation(defaultPushedMonthly).badgeLabel, '已推送');
assert.equal(resolveReportVisibilityPresentation(defaultPushedMonthly).actionLabel, '已推送 · 撤回');
assert.equal(resolveReportVisibilityPresentation(defaultPushedMonthly).actionEmphasis, 'secondary');

// 2. 张三开启初成像推送，李四不受影响；随后张三关闭收回，再重开不重复打扰
const zhangsanTarget = {
  spaceId: 'school-1',
  studentId: 'stu-zhangsan',
  reportId: 'student-initial-imaging-2026-fall',
  kind: 'imaging',
  generatedAt: '2026-09-20',
};
const lisiTarget = {
  spaceId: 'school-1',
  studentId: 'stu-lisi',
  reportId: 'student-initial-imaging-2026-fall',
  kind: 'imaging',
  generatedAt: '2026-09-20',
};

assert.notEqual(
  buildStudentReportVisibilityKey(zhangsanTarget.spaceId, zhangsanTarget.studentId, zhangsanTarget.reportId),
  buildStudentReportVisibilityKey(lisiTarget.spaceId, lisiTarget.studentId, lisiTarget.reportId),
);

let notifyCount = 0;
const unsubscribe = subscribeStudentReportVisibility(() => { notifyCount += 1; });

const zhangsanInit = loadStudentReportVisibility(zhangsanTarget);
assert.equal(zhangsanInit.visibleToParent, false);

// 张三开启推送
const pushOutcome = applyStudentReportVisibilityToggle(zhangsanInit, true, '2026-12-07T10:00:00.000Z');
assert.equal(pushOutcome.toastMessage, '已推送');
saveStudentReportVisibility(zhangsanTarget, pushOutcome.nextState);
assert.equal(notifyCount, 1);

const zhangsanAfterPush = loadStudentReportVisibility(zhangsanTarget);
const lisiAfterZhangsanPush = loadStudentReportVisibility(lisiTarget);
assert.equal(zhangsanAfterPush.visibleToParent, true);
assert.equal(resolveReportVisibilityPresentation(zhangsanAfterPush).badgeLabel, '已推送');
assert.equal(lisiAfterZhangsanPush.visibleToParent, false);
assert.equal(resolveReportVisibilityPresentation(lisiAfterZhangsanPush).badgeLabel, '未推送');

// 张三一键撤回
const hideOutcome = applyStudentReportVisibilityToggle(zhangsanAfterPush, false, '2026-12-07T10:05:00.000Z');
assert.equal(hideOutcome.toastMessage, '已撤回');
saveStudentReportVisibility(zhangsanTarget, hideOutcome.nextState);

const zhangsanAfterHide = loadStudentReportVisibility(zhangsanTarget);
assert.equal(zhangsanAfterHide.visibleToParent, false);
assert.equal(zhangsanAfterHide.hasEverBeenPushed, true);
assert.equal(resolveReportVisibilityPresentation(zhangsanAfterHide).badgeLabel, '未推送');

// 张三撤回后再次一键开启：重新推送
const reopenOutcome = applyStudentReportVisibilityToggle(zhangsanAfterHide, true);
assert.equal(reopenOutcome.toastMessage, '已推送');

// 3. 月报 1–5 号缓冲期：关闭取消自动推送 → 重开恢复自动推送
const cancelAutoOutcome = applyStudentReportVisibilityToggle(defaultPendingMonthly, false);
assert.equal(cancelAutoOutcome.nextState.visibleToParent, false);
assert.equal(cancelAutoOutcome.nextState.hasEverBeenPushed, false);
assert.equal(resolveReportVisibilityPresentation(cancelAutoOutcome.nextState).badgeLabel, '未推送');
assert.equal(resolveReportVisibilityPresentation(cancelAutoOutcome.nextState).summaryText, '未推送');

const restoreAutoOutcome = applyStudentReportVisibilityToggle(cancelAutoOutcome.nextState, true);
assert.equal(restoreAutoOutcome.nextState.visibleToParent, true);
assert.equal(resolveReportVisibilityPresentation(restoreAutoOutcome.nextState).badgeLabel, '11月5日推送');

// 4. 期末报告连续审核：优先切到下一位未推送学生，环绕查找；全部已推送时按顺序切下一位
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
console.log('studentReportVisibility assertions passed');
