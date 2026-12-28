import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { build } from 'esbuild';

const tempDir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'record-model-test-')));
const outFile = path.join(tempDir, 'model.mjs');

await build({
    entryPoints: ['mobile-app/domain/teacherRecordLogModel.ts'],
    outfile: outFile,
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: 'node22',
    loader: {
        '.png': 'text',
        '.jpg': 'text',
        '.jpeg': 'text',
        '.webp': 'text',
        '.svg': 'text',
        '.css': 'empty',
    },
});

const model = await import(`file://${outFile}`);

// 1. 初始演示数据包含多事件拆分卡，且无 4班/1班 矛盾
const studentLogs = model.INITIAL_TEACHER_RECORD_LOGS.filter(log => log.scope === 'student');
assert.ok(studentLogs.length >= 3, '学生记录应至少包含 3 条演示卡片');
const multiEventLog = studentLogs[0];
const splitEvents = model.getRecordEvents(multiEventLog);
assert.equal(splitEvents.length, 2, '首条演示卡片应拆分为 2 个事件（1 负向 + 1 正向）');
assert.equal(model.resolveEventTone(splitEvents[0]), 'negative');
assert.equal(model.resolveEventTone(splitEvents[1]), 'positive');

// 2. 语音同音字快捷换人推荐（张子同 → 张子彤、张志同 排在近音推荐区）
const swapResult = model.rankSwapCandidates(
    { id: 'stu_zzt_same', name: '张子同', className: '小2025级2班' },
    model.RECORD_DEMO_STUDENT_POOL,
    '',
);
assert.ok(
    swapResult.recommended.some(item => item.name === '张子彤'),
    '替换「张子同」时应优先推荐同音字「张子彤」',
);
assert.ok(
    swapResult.recommended.some(item => item.name === '张志同'),
    '替换「张子同」时应优先推荐近音「张志同」',
);

// 3. 自然中文日期时间与跨天补录判定
assert.equal(model.formatCompactCardTime('2026-11-30 09:21'), '11月30日 09:21', '顶栏日期时间应使用自然中文短日期');
assert.equal(model.isBackdatedEvent('2026-11-30 09:21', '2026-11-30'), false, '同天录入不应打补录标');
assert.equal(model.isBackdatedEvent('2026-11-29 14:55', '2026-11-28'), true, '跨天补录应准确识别');
assert.ok(model.RECORD_PROOF_SAMPLE_PHOTOS.length >= 4, '应提供演示补图示例集合');
assert.ok((model.getRecordEvents(studentLogs[2])[0]?.photos?.length ?? 0) >= 1, '获奖演示事件应附带示例图片证明');

// 4. 修改分值正负方向时，syncLogWithEvents 应同步刷新 theme 与旧投影字段
const flippedEvents = [
    {
        ...splitEvents[0],
        scores: [{ id: 'ms1', label: '德育-文明守纪-遵守纪律', value: 3 }],
        editedByTeacher: true,
    },
    splitEvents[1],
];
const synced = model.syncLogWithEvents(multiEventLog, flippedEvents);
assert.equal(synced.events[0].theme, 'positive', '把扣分改为正分后，事件极性应自动切为 positive');
assert.equal(synced.scores.length, 2, '投影 scores 应包含全部拆分事件的指标');

// 5. 多子句语音自动拆分为多个事件 & 无效短文本进入失败态
const analyzedSplit = model.buildDemoRecordEvents({
    logId: 'test_split',
    text: '赵小美课间打闹违纪，张子彤主动劝阻值得表扬。',
    scope: 'student',
    dateStr: '2026-12-02',
    classes: [],
});
assert.equal(analyzedSplit.status, 'done');
assert.equal(analyzedSplit.events.length, 2, '同时含违纪与表扬的描述应自动拆为 2 个事件');

const partialStudentSplit = model.buildDemoRecordEvents({
    logId: 'test_partial_student',
    text: '赵小美课间打闹违纪，王小花主动劝阻值得表扬。',
    scope: 'student',
    dateStr: '2026-12-02',
    classes: [],
});
assert.equal(partialStudentSplit.status, 'done');
assert.equal(partialStudentSplit.events.length, 1, '多子句只要有事件识别成功即视为成功，不得混入未识别子事件');
assert.equal(partialStudentSplit.events[0].targets[0].name, '赵小美');

const partialClassSplit = model.buildDemoRecordEvents({
    logId: 'test_partial_class',
    text: '三年级一班早操队伍整齐动作规范；九年级九班未佩戴红领巾。',
    scope: 'class',
    dateStr: '2026-12-02',
    classes: [{ id: 'c_3_1', name: '三年级一班', gradeLevel: '三年级', classNumber: 1, studentCount: 40, tags: [] }],
});
assert.equal(partialClassSplit.status, 'done');
assert.equal(partialClassSplit.events.length, 1, '班级记录多子句只要有事件匹配成功即视为成功，不得混出未匹配子卡');
assert.equal(partialClassSplit.events[0].targets[0].name, '三年级一班');

const syncedMixed = model.syncLogWithEvents(multiEventLog, [
    splitEvents[0],
    { id: 'unmatched_extra', occurredDate: '2026-11-30', targets: [], scores: [], aiSummary: '', theme: 'neutral' },
]);
assert.equal(syncedMixed.events.length, 1, 'syncLogWithEvents 应过滤掉与成功事件并存的未识别残缺事件');

const analyzedFail = model.buildDemoRecordEvents({
    logId: 'test_fail',
    text: '1',
    scope: 'student',
    dateStr: '2026-12-02',
    classes: [],
});
assert.equal(analyzedFail.status, 'failed', '信息不足的无效输入应返回 failed 失败态');
assert.equal(analyzedFail.failureKind, 'incomplete', '语义或信息不足应标记为 incomplete 阻断类型');

// 5.1 前端格式拦截（0 Token 秒拦纯数字、纯符号、单字、无意义短词）
assert.equal(model.validateRecordSubmissionText('441234131', { type: 'text' }).ok, false, '纯数字输入应直接拦截');
assert.equal(model.validateRecordSubmissionText('。。。', { type: 'text' }).ok, false, '纯标点输入应直接拦截');
assert.equal(model.validateRecordSubmissionText('测试一下', { type: 'text' }).ok, false, '无意义短词应直接拦截');
assert.equal(model.validateRecordSubmissionText('赵小美主动整理教室', { type: 'text' }).ok, true, '完整评价内容应放行');

// 5.2 整条录入 0 个有效匹配对象时立即中止，不生成指标与评语（省 Token），直接归为母卡级 unmatched 失败
const unmatchedAnalysis = model.buildDemoRecordEvents({
    logId: 'test_unmatched_token_save',
    text: '王小花放学主动关好教室门窗',
    scope: 'student',
    dateStr: '2026-12-02',
    classes: [],
});
assert.equal(unmatchedAnalysis.status, 'failed', '0 个有效事件时整条录入应判定为 failed');
assert.equal(unmatchedAnalysis.failureKind, 'unmatched', '查无此人应标记为 unmatched 失败原因');
assert.deepEqual(unmatchedAnalysis.events, [], '找不到学生时不应生成空对象事件或指标评语');

// 5.3 多事件拆分铁律：只要有 ≥1 个事件识别成功，整条即视为成功并仅展示成功事件（绝不出现同卡半成功半报错）
const partialMatchedSplit = model.buildDemoRecordEvents({
    logId: 'test_partial_split',
    text: '赵小美下课的时候欺负同学，王小花主动把教室窗户关好值得表扬。',
    scope: 'student',
    dateStr: '2026-12-02',
    classes: [],
});
assert.equal(partialMatchedSplit.status, 'done', '只要有事件被识别出来，整条录入即视为成功');
assert.equal(partialMatchedSplit.events.length, 1, '未识别出的子句不生成报错子卡，仅保留成功识别的事件');
assert.equal(partialMatchedSplit.events[0].targets[0].name, '赵小美');

const members = [{ id: 'stu_1', name: '张三' }, { id: 'stu_2', name: '李四' }];
const sunshineGroup = {
    id: 'group_1', name: '阳光组', className: '2025级1班',
    group: { classId: 'class_1', planId: 'plan_1', planName: '数学分组', memberIds: ['stu_1', 'stu_2'] },
};
const riverGroup = {
    ...sunshineGroup, id: 'group_2', name: '小河组', group: { ...sunshineGroup.group, memberIds: ['stu_2'] },
};
const groupEvaluation = (text, preferredTargets = [sunshineGroup]) => model.buildDemoRecordEvents({
    logId: 'group_record', text, scope: 'student', dateStr: '2026-12-04', classes: [], studentPool: members, preferredTargets,
}).events[0];
const wholeGroup = groupEvaluation('阳光组积极发言');
assert.equal(model.getRecordTargetKind(wholeGroup, 'student'), 'group');
assert.equal(model.formatTargetFullLabel(wholeGroup.targets[0]), '阳光组（2025级1班）');
assert.deepEqual(model.getRecordTargetStudentIds(wholeGroup.targets), ['stu_1', 'stu_2']);
const subset = groupEvaluation('阳光组里的张三积极发言');
assert.equal(model.getRecordTargetKind(subset, 'student'), 'student');
assert.deepEqual(subset.targets.map(target => target.id), ['stu_1']);
const unmatchedInGroup = model.buildDemoRecordEvents({
    logId: 'group_record_unmatched',
    text: '表扬阳光组里未匹配到的王五',
    scope: 'student',
    dateStr: '2026-12-04',
    classes: [],
    studentPool: members,
    preferredTargets: [sunshineGroup],
});
assert.equal(unmatchedInGroup.status, 'failed');
assert.equal(unmatchedInGroup.failureKind, 'unmatched');
assert.deepEqual(unmatchedInGroup.events, []);
assert.deepEqual(groupEvaluation('阳光组除了张三以外都表现积极').targets.map(target => target.id), ['stu_2']);
assert.deepEqual(groupEvaluation('张三积极发言', [sunshineGroup, riverGroup]).targets.map(target => target.id), ['stu_1']);
assert.equal(model.getRecordTargetKind({ targets: [], targetKind: 'group' }, 'student'), 'group');
assert.equal(model.getRecordTargetKind({ targets: [{ id: 'class_1', name: '2025级1班' }] }, 'class'), 'class');

// 6. 指标路径分隔符兼容与真实目录级联选项，及 0 分/小数分值格式化
assert.deepEqual(model.normalizeIndicatorParts('德育 > 文明守纪 > 遵守纪律'), ['德育', '文明守纪', '遵守纪律']);
assert.deepEqual(model.normalizeIndicatorParts('崇德-责任担当-集体劳动'), ['崇德', '责任担当', '集体劳动']);
assert.equal(model.formatScoreValue(0), '0', '0 分不应带正负号');
assert.equal(model.formatScoreValue(-0), '0', '-0 应归一化为 0');
assert.equal(model.formatScoreValue(0.5), '+0.5', '正小数应正确展示');
assert.equal(model.formatScoreValue(-1.25), '-1.25', '负小数应正确展示');
assert.equal(model.getEventTotalScore({ scores: [{ id: 'a', label: 'x', value: 0.1 }, { id: 'b', label: 'y', value: 0.2 }] }), 0.3, '小数汇总应避免浮点误差');
assert.equal(model.resolveEventTone({ scores: [{ id: 'a', label: 'x', value: 0 }] }), 'neutral', '0 分事件应回落中性极性');
const treePaths = model.getIndicatorTreePaths('student', ['德育-文明守纪-遵守纪律']);
const [l1, l2, l3] = model.getIndicatorCascadeOptions(treePaths, ['德育', '文明守纪', '遵守纪律']);
assert.ok(l1.includes('德育') && l2.includes('文明守纪') && l3.includes('遵守纪律'), '当前记录已有指标应保留在级联目录中以确保高亮');

// 7. 方案 A 替换学生弹窗：AI Top 10 高匹配整数百分数 & 班级分组优先当前班
const swapCurrent = { id: 'stu_zzt_same', name: '张子同', className: '小2025级2班' };
const existingInEvent = [
    swapCurrent,
    { id: 'stu_zxm', name: '赵小美', className: '小2026级1班' },
];
const aiTop10 = model.buildAiSwapRecommendations({
    currentTarget: swapCurrent,
    pool: model.RECORD_DEMO_STUDENT_POOL,
    existingTargets: existingInEvent,
    limit: 10,
});
assert.equal(aiTop10.length, 10, 'AI 推荐应稳定返回前 10 位高匹配学生');
assert.ok(
    aiTop10.every(item => item.target.id !== swapCurrent.id),
    'AI 推荐列表不应包含正在被替换的当前学生',
);
assert.ok(
    aiTop10.every(item => Number.isInteger(item.matchPercent) && item.matchPercent >= 1 && item.matchPercent <= 99),
    '匹配度必须为 1–99 的整数百分数，不含小数',
);
for (let i = 1; i < aiTop10.length; i += 1) {
    assert.ok(aiTop10[i - 1].matchPercent >= aiTop10[i].matchPercent, 'AI 推荐列表必须按匹配度降序排列');
}
assert.ok(
    ['张子彤', '张志同', '张梓童'].includes(aiTop10[0].target.name),
    '首推学生应为高匹配同音/近音学生',
);
const alreadyInEventItem = aiTop10.find(item => item.target.name === '赵小美');
if (alreadyInEventItem) {
    assert.equal(alreadyInEventItem.alreadyInEvent, true, '已在当前事件中的学生应标记 alreadyInEvent');
}

const classGroups = model.groupStudentsByClass(model.RECORD_DEMO_STUDENT_POOL, '小2025级2班');
assert.ok(classGroups.length >= 2, '按班级选应包含多个班级分组');
assert.equal(classGroups[0].className, '小2025级2班', '按班级选应优先定位原学生所在班级');

fs.rmSync(tempDir, { recursive: true, force: true });
console.log('teacherRecordLogModel unit tests passed');

const groupStudents = [
    { id: '1', name: '张三', className: '一班' },
    { id: '2', name: '李四', className: '一班' },
    { id: '3', name: '王五', className: '一班' },
];
const wholeRosterGroup = {
    id: 'sunshine', name: '阳光组', className: '一班',
    group: { classId: 'class-1', planId: 'plan-1', planName: '课堂分组', memberIds: ['1', '2', '3'], members: groupStudents },
};
const analyzeGroupSpeech = text => model.buildDemoRecordEvents({
    logId: 'group-review', text, scope: 'student', dateStr: '2026-12-07',
    classes: [], studentPool: groupStudents, availableGroups: [wholeRosterGroup],
    preferredTargets: [wholeRosterGroup],
}).events[0];
const wholeGroupEvent = analyzeGroupSpeech('阳光组积极发言');
assert.deepEqual(wholeGroupEvent.targets, [wholeRosterGroup]);
assert.deepEqual(model.getRecordEventStudents(wholeGroupEvent), groupStudents);
assert.deepEqual(analyzeGroupSpeech('阳光组的张三积极发言').targets, [groupStudents[0]]);
assert.deepEqual(analyzeGroupSpeech('阳光组里的张三、李四、王五积极发言').targets, groupStudents);
assert.deepEqual(analyzeGroupSpeech('一班的张三、李四、王五积极发言').targets, groupStudents);
assert.deepEqual(model.getRecordEventStudents({ ...wholeGroupEvent, studentTargets: [groupStudents[0]] }), [groupStudents[0]]);

// 8. 小组替换、移除、追加与“仅给小组加分”成员联动验证
const starGroupStudents = [
    { id: '4', name: '赵六', className: '二班' },
    { id: '5', name: '钱七', className: '二班' },
];
const starGroup = {
    id: 'star', name: '星光组', className: '二班',
    group: { classId: 'class-2', planId: 'plan-2', planName: '数学分组', memberIds: ['4', '5'], members: starGroupStudents },
};
const replacedSynced = model.replaceGroupAndSyncStudents(wholeGroupEvent, wholeRosterGroup, starGroup, [...groupStudents, ...starGroupStudents]);
assert.deepEqual(replacedSynced.targets.map(t => t.id), ['star'], '替换小组应更新目标小组');
assert.deepEqual(replacedSynced.studentTargets.map(s => s.id), ['4', '5'], '同步模式下替换小组应联动更新为新小组成员');

const groupOnlyEvent = { ...wholeGroupEvent, studentTargets: [] };
const replacedGroupOnly = model.replaceGroupAndSyncStudents(groupOnlyEvent, wholeRosterGroup, starGroup, [...groupStudents, ...starGroupStudents]);
assert.deepEqual(replacedGroupOnly.targets.map(t => t.id), ['star']);
assert.deepEqual(replacedGroupOnly.studentTargets, [], '仅给小组加分模式下替换小组不应自动加回学生');

const appendedMultiGroup = model.appendGroupsAndSyncStudents(wholeGroupEvent, [starGroup], [...groupStudents, ...starGroupStudents]);
assert.deepEqual(appendedMultiGroup.targets.map(t => t.id), ['sunshine', 'star']);
assert.deepEqual(appendedMultiGroup.studentTargets.map(s => s.id), ['1', '2', '3', '4', '5'], '追加小组应自动合并新小组成员');

const removedOneGroup = model.removeGroupAndSyncStudents(appendedMultiGroup, starGroup, [...groupStudents, ...starGroupStudents]);
assert.deepEqual(removedOneGroup.targets.map(t => t.id), ['sunshine']);
assert.deepEqual(removedOneGroup.studentTargets.map(s => s.id), ['1', '2', '3'], '移除多组中的一组应同步移除该组独有成员');

assert.ok(model.RECORD_DEMO_GROUP_POOL.length >= 10, '默认演示分组候选池应覆盖多个班级与分组方案');
