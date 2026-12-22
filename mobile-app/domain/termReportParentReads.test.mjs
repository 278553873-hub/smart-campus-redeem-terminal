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

const memoryStorage = new Map();
globalThis.window = {
  localStorage: {
    getItem: key => (memoryStorage.has(key) ? memoryStorage.get(key) : null),
    setItem: (key, value) => { memoryStorage.set(key, String(value)); },
    removeItem: key => { memoryStorage.delete(key); },
    clear: () => { memoryStorage.clear(); },
  },
};

const {
  buildStudentTermReportReadSummary,
  formatStudentTermReportReadSummaryText,
  formatTermReportGuardianLabel,
  formatTermReportStickyBarLabel,
  getGuardianReadKey,
  resolveClassTermReportStickyBarState,
  summarizeClassTermReportProgress,
} = await loadModule('./termReportParentReads.ts');

const {
  ensureDemoClassTermReportShowcaseBatch,
  loadStudentTermReportReadRecords,
  loadTermReportStickyDismissed,
  recordTermReportParentRead,
  saveTermReportStickyDismissed,
  subscribeTermReportParentReads,
} = await loadModule('../services/termReportParentReadStore.ts');

// 1. 家长称呼格式化规则：默认“家长”一律展示手机号后4位；爸爸/妈妈等直接展示称呼
assert.equal(
  formatTermReportGuardianLabel({ phone: '13800002688', relation: '家长' }, [{ phone: '13800002688', relation: '家长' }]),
  '家长(2688)',
  '单个默认“家长”也必须展示手机号后4位',
);
assert.equal(
  formatTermReportGuardianLabel({ phone: '13800001001', relation: '爸爸' }, [
    { phone: '13800001001', relation: '爸爸' },
    { phone: '13900002002', relation: '妈妈' },
  ]),
  '爸爸',
  '具体关系不重复时不追加尾号',
);
assert.equal(
  formatTermReportGuardianLabel(
    { phone: '13900005109', relation: '其他', relationOther: '亲戚' },
    [
      { phone: '13800002688', relation: '其他', relationOther: '亲戚' },
      { phone: '13900005109', relation: '其他', relationOther: '亲戚' },
    ],
  ),
  '亲戚(5109)',
  '同称呼冲突时自动补手机号后4位区分',
);

// 2. 家长修改关系称呼后保留历史查看次数（按手机号主键延续）
const phoneContactBefore = { phone: '13800002688', relation: '家长' };
recordTermReportParentRead({
  spaceId: 'school-1',
  studentId: 'stu-1',
  contact: phoneContactBefore,
  readAt: '2026-12-18T09:00:00+08:00',
});
recordTermReportParentRead({
  spaceId: 'school-1',
  studentId: 'stu-1',
  contact: phoneContactBefore,
  readAt: '2026-12-18T10:00:00+08:00',
});

const studentBeforeRename = {
  id: 'stu-1',
  name: '张梓童',
  gender: 'female',
  grade: '一年级',
  class: '2026级一班',
  guardianContacts: [
    phoneContactBefore,
    { phone: '13900005109', relation: '爸爸' },
  ],
};
const recordsAfterRead = loadStudentTermReportReadRecords({ spaceId: 'school-1', studentId: 'stu-1' });
const summaryBeforeRename = buildStudentTermReportReadSummary({
  student: studentBeforeRename,
  isPendingConfirmation: false,
  recordsByGuardianKey: recordsAfterRead,
});
assert.equal(summaryBeforeRename.status, 'pushed_read');
assert.equal(summaryBeforeRename.guardians[0].label, '家长(2688)');
assert.equal(summaryBeforeRename.guardians[0].readCount, 2);
assert.equal(summaryBeforeRename.guardians[1].label, '爸爸');
assert.equal(summaryBeforeRename.guardians[1].readCount, 0);

// 家长把关系从“家长”改成了“妈妈”
const studentAfterRename = {
  ...studentBeforeRename,
  guardianContacts: [
    { phone: '13800002688', relation: '妈妈' },
    { phone: '13900005109', relation: '爸爸' },
  ],
};
const summaryAfterRename = buildStudentTermReportReadSummary({
  student: studentAfterRename,
  isPendingConfirmation: false,
  recordsByGuardianKey: recordsAfterRead,
});
assert.equal(summaryAfterRename.guardians[0].label, '妈妈');
assert.equal(summaryAfterRename.guardians[0].readCount, 2, '改称呼后必须完整保留既有查看次数');
assert.equal(getGuardianReadKey(phoneContactBefore), getGuardianReadKey({ phone: '138-0000-2688', relation: '妈妈' }));

// 3. 未绑定家长学生独立标识，不混入家长未看
const unboundSummary = buildStudentTermReportReadSummary({
  student: {
    id: 'stu-unbound',
    name: '未绑同学',
    gender: 'male',
    grade: '一年级',
    class: '2026级一班',
    guardianContacts: [],
  },
  isPendingConfirmation: false,
});
assert.equal(unboundSummary.status, 'pushed_unbound');
assert.equal(formatStudentTermReportReadSummaryText(unboundSummary), '未绑定家长');

// 4. 班级汇总与吸顶提醒条出现/消失状态机
const classStudents = [
  studentAfterRename,
  { id: 'stu-unbound', name: '未绑同学', gender: 'male', grade: '一年级', class: '2026级一班', guardianContacts: [] },
  { id: 'stu-unread', name: '李四', gender: 'male', grade: '一年级', class: '2026级一班', guardianContacts: [{ phone: '13700009999', relation: '爸爸' }] },
  { id: 'stu-pending', name: '王五', gender: 'female', grade: '一年级', class: '2026级一班', guardianContacts: [{ phone: '13600008888', relation: '妈妈' }] },
  { id: 'stu-left', name: '离校生', gender: 'male', grade: '一年级', class: '2026级一班', status: 'left', guardianContacts: [] },
];
const progress = summarizeClassTermReportProgress({
  students: classStudents,
  isStudentPendingConfirmation: id => id === 'stu-pending',
  getStudentReadRecords: id => (id === 'stu-1' ? recordsAfterRead : {}),
});
assert.equal(progress.totalActiveCount, 4, '离校生不计入统计');
assert.equal(progress.pendingCount, 1);
assert.equal(progress.pushedCount, 3);
assert.equal(progress.readStudentCount, 1);
assert.equal(progress.unreadStudentCount, 1);
assert.equal(progress.unboundStudentCount, 1);
assert.match(formatTermReportStickyBarLabel(progress), /1 人待确认 · 1\/4 已看/);

// 未全部确认完时，即使传入 dismissedAfterCompletion=true 也不允许消失
const barDuringReview = resolveClassTermReportStickyBarState({
  termReportGenerated: true,
  isStudentView: true,
  isLoading: false,
  isSelectionMode: false,
  dismissedAfterCompletion: true,
  progress,
});
assert.equal(barDuringReview.visible, true);
assert.equal(barDuringReview.phase, 'review_and_track');
assert.equal(barDuringReview.canDismiss, false);

// 全部确认后转为 tracking 态，突出已看进度并允许手动收起
const allConfirmedProgress = { totalActiveCount: 53, pendingCount: 0, pushedCount: 53, readStudentCount: 38, allRead: false };
assert.equal(formatTermReportStickyBarLabel(allConfirmedProgress), '期末报告 38/53 已看');

const barTracking = resolveClassTermReportStickyBarState({
  termReportGenerated: true,
  isStudentView: true,
  isLoading: false,
  isSelectionMode: false,
  dismissedAfterCompletion: false,
  progress: allConfirmedProgress,
});
assert.equal(barTracking.visible, true);
assert.equal(barTracking.phase, 'tracking');
assert.equal(barTracking.canDismiss, true);

saveTermReportStickyDismissed({ spaceId: 'school-1', classId: 'c1' }, true);
assert.equal(loadTermReportStickyDismissed({ spaceId: 'school-1', classId: 'c1' }), true);
const barDismissed = resolveClassTermReportStickyBarState({
  termReportGenerated: true,
  isStudentView: true,
  isLoading: false,
  isSelectionMode: false,
  dismissedAfterCompletion: true,
  progress: allConfirmedProgress,
});
assert.equal(barDismissed.visible, false);

// 多选、骨架加载、非报告期均自动隐藏
assert.equal(
  resolveClassTermReportStickyBarState({
    termReportGenerated: false,
    isStudentView: true,
    isLoading: false,
    isSelectionMode: false,
    dismissedAfterCompletion: false,
    progress: allConfirmedProgress,
  }).visible,
  false,
);
assert.equal(
  resolveClassTermReportStickyBarState({
    termReportGenerated: true,
    isStudentView: true,
    isLoading: false,
    isSelectionMode: true,
    dismissedAfterCompletion: false,
    progress,
  }).visible,
  false,
);

// 批量演示数据初始化只触发 1 次监听回调，并支持 c_2025_4 等常规班级编号
let readNotifyCount = 0;
const unsubscribeReads = subscribeTermReportParentReads(() => {
  readNotifyCount += 1;
});
const makeBatchStudents = prefix => Array.from({ length: 10 }, (_, idx) => ({
  id: `${prefix}_s${idx + 1}`,
  studentNo: String(idx + 1).padStart(2, '0'),
  name: `学生${idx + 1}`,
  gender: idx % 2 === 0 ? 'male' : 'female',
  avatar: '',
  points: 100,
  status: 'active',
  guardianContacts: [{ phone: `1380000${String(1000 + idx)}`, relation: '家长' }],
}));

ensureDemoClassTermReportShowcaseBatch([
  { spaceId: 'school-batch', classId: 'c_2026_1', students: makeBatchStudents('2026_1') },
  { spaceId: 'school-batch', classId: 'c_2025_4', students: makeBatchStudents('2025_4') },
]);
assert.equal(readNotifyCount, 1, '首次批量初始化多个演示班级只应触发 1 次订阅通知');

ensureDemoClassTermReportShowcaseBatch([
  { spaceId: 'school-batch', classId: 'c_2026_1', students: makeBatchStudents('2026_1') },
  { spaceId: 'school-batch', classId: 'c_2025_4', students: makeBatchStudents('2025_4') },
]);
assert.equal(readNotifyCount, 1, '重复执行批量初始化应直接命中缓存且不触发冗余通知');
unsubscribeReads();

console.log('termReportParentReads assertions passed');
