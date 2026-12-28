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
  buildTermReportIdForTerm,
  formatStudentTermReportReadSummaryText,
  formatTermReportGuardianLabel,
  formatTermReportStickyBarLabel,
  getGuardianReadKey,
  isWithinTermReportTrackingWindow,
  resolveClassTermReportStickyBarState,
  resolveTermReportMeCornerBadge,
  summarizeClassTermReportProgress,
  summarizeSchoolTermReportOverview,
} = await loadModule('./termReportParentReads.ts');

const {
  ensureDemoClassTermReportShowcaseBatch,
  loadClassTermReportProgressForTerm,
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
assert.equal(formatTermReportStickyBarLabel(progress), '有 1 人的期末报告待确认');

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
assert.equal(barDuringReview.phase, 'review_only');
assert.equal(barDuringReview.canDismiss, false);
assert.equal(formatTermReportStickyBarLabel(progress), '有 1 人的期末报告待确认');

// 全部确认后自动隐藏，不再展示提醒条
const allConfirmedProgress = { totalActiveCount: 53, pendingCount: 0, pushedCount: 53, readStudentCount: 38, allRead: false };
assert.equal(formatTermReportStickyBarLabel(allConfirmedProgress), '');

const barAllConfirmed = resolveClassTermReportStickyBarState({
  termReportGenerated: true,
  isStudentView: true,
  isLoading: false,
  isSelectionMode: false,
  dismissedAfterCompletion: false,
  progress: allConfirmedProgress,
});
assert.equal(barAllConfirmed.visible, false);
assert.equal(barAllConfirmed.phase, 'hidden');

saveTermReportStickyDismissed({ spaceId: 'school-1', classId: 'c1' }, true);
assert.equal(loadTermReportStickyDismissed({ spaceId: 'school-1', classId: 'c1' }), true);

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

// 5. 60 天追踪窗口与自动消失规则
assert.equal(
  isWithinTermReportTrackingWindow({ publishedAt: '2026-11-30', now: '2026-11-30' }),
  true,
  '发布当日应处于 60 天追踪窗口内',
);
assert.equal(
  isWithinTermReportTrackingWindow({ publishedAt: '2026-11-30', now: '2027-01-29T00:00:00+08:00' }),
  true,
  '发布满 60 天当天仍应保留吸顶条',
);
assert.equal(
  isWithinTermReportTrackingWindow({ publishedAt: '2026-11-30', now: '2027-01-30T00:00:00+08:00' }),
  false,
  '发布超过 60 天应自动退出吸顶追踪窗口',
);
assert.equal(
  resolveClassTermReportStickyBarState({
    termReportGenerated: true,
    isStudentView: true,
    isLoading: false,
    isSelectionMode: false,
    withinTrackingWindow: false,
    dismissedAfterCompletion: false,
    progress: allConfirmedProgress,
  }).visible,
  false,
  '全班确认完毕且超过发布 60 天后应自动隐藏吸顶条',
);
assert.equal(
  resolveClassTermReportStickyBarState({
    termReportGenerated: true,
    isStudentView: true,
    isLoading: false,
    isSelectionMode: false,
    withinTrackingWindow: false,
    dismissedAfterCompletion: false,
    progress,
  }).visible,
  true,
  '仍有未确认学生时不应因超时而隐藏吸顶提醒条',
);

// 6. 历史学期独立 reportId 与按学期读取进度（历史学期待确认恒为 0）
assert.equal(buildTermReportIdForTerm('2026-fall'), 'term-report');
assert.equal(buildTermReportIdForTerm('2025-spring'), 'term-report:2025-spring');

const historicalTerm = {
  value: '2025-spring',
  label: '2025-2026学年下学期',
  startDate: '2026-02-24',
  endDate: '2026-07-10',
  isCurrent: false,
};
const historicalStudents = makeBatchStudents('hist_2025');
const historicalProgress = loadClassTermReportProgressForTerm({
  spaceId: 'school-batch',
  classId: 'c_2026_1',
  students: historicalStudents,
  termOption: historicalTerm,
});
assert.equal(historicalProgress.pendingCount, 0, '历史学期期末报告不应再出现待确认状态');
assert.equal(historicalProgress.totalActiveCount, 10);
assert.ok(historicalProgress.readStudentCount > 0, '历史学期应有可展示的家长查看记录');

// 7. 校领导全校聚合与排序（待审班级置顶，其余按阅读率由低到高）
const mockClasses = [
  { id: 'c_a', name: '一班', classCode: '100001', gradeLevel: '一年级', studentCount: 10, tags: [] },
  { id: 'c_b', name: '二班', classCode: '100002', gradeLevel: '一年级', studentCount: 10, tags: [] },
  { id: 'c_c', name: '三班', classCode: '100003', gradeLevel: '二年级', studentCount: 10, tags: [] },
];
const progressByClassId = {
  c_a: { totalActiveCount: 10, generatedReportCount: 8, pendingCount: 0, pushedCount: 8, readStudentCount: 8, unreadStudentCount: 0, unboundStudentCount: 0, totalReadCount: 14, allConfirmed: true, allRead: true, students: [] },
  c_b: { totalActiveCount: 10, generatedReportCount: 10, pendingCount: 3, pushedCount: 7, readStudentCount: 6, unreadStudentCount: 1, unboundStudentCount: 0, totalReadCount: 9, allConfirmed: false, allRead: false, students: [] },
  c_c: { totalActiveCount: 10, generatedReportCount: 10, pendingCount: 0, pushedCount: 10, readStudentCount: 5, unreadStudentCount: 5, unboundStudentCount: 0, totalReadCount: 7, allConfirmed: true, allRead: false, students: [] },
};
const schoolOverview = summarizeSchoolTermReportOverview({
  classes: mockClasses,
  getClassProgress: cls => progressByClassId[cls.id],
  getHeadTeacherName: cls => `${cls.name}班主任`,
});
assert.equal(schoolOverview.totalClassCount, 3);
assert.equal(schoolOverview.totalActiveCount, 30);
assert.equal(schoolOverview.generatedReportCount, 28, '报告生成数应独立统计，不直接等同于在读学生数');
assert.equal(schoolOverview.generateRatePercent, Math.round((28 / 30) * 100), '生成率应为报告生成数除以在读学生数');
assert.equal(schoolOverview.pendingCount, 3);
assert.equal(schoolOverview.pendingClassCount, 1);
assert.equal(schoolOverview.readStudentCount, 19);
assert.equal(schoolOverview.totalReadCount, 30);
assert.equal(schoolOverview.confirmRatePercent, Math.round((25 / 28) * 100), '审核率分母应为报告生成数');
assert.equal(schoolOverview.readRatePercent, Math.round((19 / 28) * 100), '查看率分母应为报告生成数而非学生总数');
assert.equal(schoolOverview.grades.length, 2, '应按年级聚合全校数据');
assert.equal(schoolOverview.grades[0].gradeLevel, '一年级');
assert.equal(schoolOverview.grades[0].generatedReportCount, 18);
assert.equal(schoolOverview.grades[0].generateRatePercent, Math.round((18 / 20) * 100));
assert.equal(schoolOverview.grades[0].readRatePercent, Math.round((14 / 18) * 100));

// 7b. 班内仅部分学生生成报告时，未生成学生不计入待审/未看队列，totalActiveCount 与 generatedReportCount 独立保留
const partialGeneratedProgress = summarizeClassTermReportProgress({
  students: makeBatchStudents('partial_gen'),
  isStudentReportGenerated: studentId => studentId.endsWith('_s1') || studentId.endsWith('_s2') || studentId.endsWith('_s3'),
  isStudentPendingConfirmation: studentId => studentId.endsWith('_s1'),
  getStudentReadRecords: () => ({}),
});
assert.equal(partialGeneratedProgress.totalActiveCount, 10);
assert.equal(partialGeneratedProgress.generatedReportCount, 3);
assert.equal(partialGeneratedProgress.pendingCount, 1);
assert.equal(partialGeneratedProgress.pushedCount, 2);
assert.equal(partialGeneratedProgress.students.length, 3, '班主任报告管理列表应只包含已生成报告的学生');
assert.equal(
  schoolOverview.classes.find(item => item.classInfo.id === 'c_a')?.readRatePercent,
  100,
  '单班报告查看率分母应为已生成报告数（8/8=100%，而非 8/10=80%）',
);
assert.deepEqual(
  schoolOverview.classes.map(item => item.classInfo.id),
  ['c_b', 'c_c', 'c_a'],
  '全校班级列表应将待审班级排最前，其余按家长阅读率从低到高排序',
);

// 8. 「我的 → 期末报告」图标三态角标（已申请绿色，本学期展示、进入新学期重置为未开放后自然隐藏）
assert.deepEqual(resolveTermReportMeCornerBadge({ lifecycleStatus: 'closed' }), {});
assert.deepEqual(resolveTermReportMeCornerBadge({ lifecycleStatus: 'open' }), { text: '可申请', tone: 'brand' });
assert.deepEqual(
  resolveTermReportMeCornerBadge({ lifecycleStatus: 'applied' }),
  { text: '已申请', tone: 'success' },
  '本学期已申请态应持续展示绿色已申请角标，直到进入新学期重置状态',
);

// 9. 期末报告详情顶部进度与切换规则：始终显示 当前学生/全班总人数（如 5/50 -> 11/50），全确认后按顺序切
const visibilityMod = await loadModule('./studentReportVisibility.ts');
const class50 = Array.from({ length: 50 }, (_, idx) => ({ id: `stu_${idx + 1}`, name: `学生${idx + 1}` }));
const pendingSet = new Set(['stu_5', 'stu_11']);

const stateAt5 = visibilityMod.buildTermReportStudentSwitcherState({
  allStudents: class50,
  currentStudentId: 'stu_5',
  reviewPendingOnly: true,
  isStudentPending: id => pendingSet.has(id),
});
assert.equal(stateAt5.currentIndex, 4, '第 5 位学生应显示 5/50（0-based index = 4）');
assert.equal(stateAt5.totalCount, 50);
assert.equal(stateAt5.prevStudent, undefined, '第 5 位是第一位待确认学生，上一位不可点');
assert.equal(stateAt5.nextStudent?.id, 'stu_11', '下一位应直接跳到第 11 位待确认学生');

const nextAfter5 = visibilityMod.pickNextTermReportReviewStudent({
  students: class50,
  currentStudentId: 'stu_5',
  isStudentUnpushed: id => id === 'stu_11',
});
assert.equal(nextAfter5?.student.id, 'stu_11');
const stateAt11 = visibilityMod.buildTermReportStudentSwitcherState({
  allStudents: class50,
  currentStudentId: 'stu_11',
  reviewPendingOnly: true,
  isStudentPending: id => id === 'stu_11',
});
assert.equal(stateAt11.currentIndex, 10, '第 11 位学生应显示 11/50（0-based index = 10）');
assert.equal(stateAt11.totalCount, 50);
assert.equal(stateAt11.prevStudent, undefined);
assert.equal(stateAt11.nextStudent, undefined);

const stateAllConfirmedAt11 = visibilityMod.buildTermReportStudentSwitcherState({
  allStudents: class50,
  currentStudentId: 'stu_11',
  reviewPendingOnly: true,
  isStudentPending: () => false,
});
assert.equal(stateAllConfirmedAt11.currentIndex, 10);
assert.equal(stateAllConfirmedAt11.totalCount, 50);
assert.equal(stateAllConfirmedAt11.prevStudent?.id, 'stu_10', '全部确认后上一位应按全班顺序切到第 10 位');
assert.equal(stateAllConfirmedAt11.nextStudent?.id, 'stu_12', '全部确认后下一位应按全班顺序切到第 12 位');

console.log('termReportParentReads assertions passed');
