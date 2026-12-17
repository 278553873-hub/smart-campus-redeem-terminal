import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  canManagePersonalClasses,
  canViewClassLeaderboard,
  getHeadteacherAssistantScopes,
  getTeacherClassDisplayName,
  getTeacherClassGradeOptions,
  getTeacherGradeStage,
  getTeacherSchoolGradeOptions,
  getTeacherClassActionPolicy,
  getTeacherSpaceMenuPolicy,
  shouldGroupTeacherGrades,
} from './teacherSpaceAccess.ts';

const schoolClass = (gradeLevel, name, educationStage) => ({ gradeLevel, name, educationStage });
const twelveYearSchool = { id: 'school-twelve', title: '十二年一贯制学校', type: 'school', role: 'leader', schoolType: 'twelveYear' };
const primarySchool = { id: 'school-primary', title: '小学', type: 'school', role: 'teacher', schoolType: 'primary' };
const kindergartenSchool = { id: 'school-preschool', title: '幼儿园', type: 'school', role: 'teacher', schoolType: 'kindergarten' };
const personal = { id: 'personal', title: '我创建的班级', type: 'personal', role: 'owner' };

assert.deepEqual(getTeacherSchoolGradeOptions(kindergartenSchool), ['小班', '中班', '大班']);
assert.deepEqual(getTeacherClassGradeOptions(personal, ['二年级', '中班']), ['小班', '中班', '大班', '二年级']);
assert.deepEqual(getTeacherClassGradeOptions(personal, ['二年级']), ['二年级']);
assert.ok(['小班', '中班', '大班'].every(grade => getTeacherGradeStage(grade) === '幼儿园'));
assert.equal(shouldGroupTeacherGrades(kindergartenSchool), true);
assert.equal(shouldGroupTeacherGrades(personal, ['二年级', '中班']), true);

assert.deepEqual(getTeacherSchoolGradeOptions(twelveYearSchool), [
  '一年级', '二年级', '三年级', '四年级', '五年级', '六年级',
  '七年级', '八年级', '九年级', '高一', '高二', '高三',
]);
assert.equal(getTeacherClassDisplayName(schoolClass('一年级', '2026级1班', 'primary'), twelveYearSchool), '小2026级1班');
assert.equal(getTeacherClassDisplayName(schoolClass('七年级', '2026级1班', 'middle'), twelveYearSchool), '初2026级1班');
assert.equal(getTeacherClassDisplayName(schoolClass('高一', '2026级1班', 'high'), twelveYearSchool), '高2026级1班');
assert.equal(getTeacherClassDisplayName(schoolClass('一年级', '2026级1班', 'primary'), primarySchool), '2026级1班');
assert.equal(getTeacherClassDisplayName(schoolClass('一年级', '2026级一班', 'primary'), twelveYearSchool), '小2026级1班');

const policyFor = (type, role) => getTeacherSpaceMenuPolicy({ id: `${type}-${role}`, title: '测试来源', type, role });

assert.deepEqual(policyFor('personal', 'owner'), {
  managementTools: ['termReport'],
  moreTools: ['subjectManagement', 'departmentManagement', 'coinIssuance'],
  serviceTools: ['pcPortal', 'suggestionFeedback'],
});

assert.deepEqual(policyFor('collaboration', 'collaborator'), {
  managementTools: [],
  moreTools: [],
  serviceTools: ['pcPortal', 'suggestionFeedback'],
});

for (const role of ['administrator', 'leader']) {
  assert.deepEqual(policyFor('school', role), {
    managementTools: ['schoolReport', 'moralEducationCockpit', 'termReport', 'headteacherAssistant', 'principalAssistant'],
    moreTools: ['coinIssuance', 'vendingExchange', 'questionnaire', 'weeklyDutySchedule', 'parentEvaluationVisibility', 'recordTagManagement', 'parentRecordingSettings', 'classPetSettings', 'reportManagement', 'archiveDesign', 'subjectManagement', 'departmentManagement', 'medalSettings'],
    serviceTools: ['pcPortal', 'suggestionFeedback'],
  });
}

assert.deepEqual(policyFor('school', 'homeroomTeacher'), {
  managementTools: ['headteacherAssistant'],
  moreTools: ['vendingExchange', 'questionnaire'],
  serviceTools: ['pcPortal', 'suggestionFeedback'],
});

assert.deepEqual(policyFor('school', 'teacher'), {
  managementTools: [],
  moreTools: ['vendingExchange', 'questionnaire'],
  serviceTools: ['pcPortal', 'suggestionFeedback'],
});

const schoolWithTools = (enabledManagementTools) => getTeacherSpaceMenuPolicy({
  id: 'school-configured',
  title: '配置学校',
  type: 'school',
  role: 'homeroomTeacher',
  enabledManagementTools,
});

assert.deepEqual(schoolWithTools(['headteacherAssistant']), {
  managementTools: ['headteacherAssistant'],
  moreTools: ['vendingExchange', 'questionnaire'],
  serviceTools: ['pcPortal', 'suggestionFeedback'],
});
assert.deepEqual(schoolWithTools(['headteacherAssistantV2']), {
  managementTools: ['headteacherAssistant'],
  moreTools: ['vendingExchange', 'questionnaire'],
  serviceTools: ['pcPortal', 'suggestionFeedback'],
});
assert.deepEqual(schoolWithTools(['headteacherAssistant', 'headteacherAssistantV2']), {
  managementTools: ['headteacherAssistant'],
  moreTools: ['vendingExchange', 'questionnaire'],
  serviceTools: ['pcPortal', 'suggestionFeedback'],
});

const assistantScopesFor = (enabledManagementTools) => getHeadteacherAssistantScopes({
  id: 'school-configured',
  title: '配置学校',
  type: 'school',
  role: 'homeroomTeacher',
  enabledManagementTools,
});

assert.deepEqual(assistantScopesFor(['headteacherAssistant']), ['student']);
assert.deepEqual(assistantScopesFor(['headteacherAssistantV2']), ['class']);
assert.deepEqual(assistantScopesFor(['headteacherAssistant', 'headteacherAssistantV2']), ['student', 'class']);
assert.deepEqual(assistantScopesFor([]), []);

const classPolicyFor = ({ type, role, membership = 'school', classId = 'class-1', teaching = [], homeroom = [], deputyHomeroom = [] }) => (
  getTeacherClassActionPolicy({
    space: { id: `${type}-${role}`, title: '测试来源', type, role },
    classId,
    membership,
    teachingClassIds: new Set(teaching),
    homeroomClassIds: new Set(homeroom),
    deputyHomeroomClassIds: new Set(deputyHomeroom),
  })
);

assert.equal(canManagePersonalClasses({ id: 'personal', title: '个人', type: 'personal', role: 'owner' }), true);
assert.equal(canManagePersonalClasses({ id: 'collab', title: '协作', type: 'collaboration', role: 'collaborator' }), false);
assert.equal(canViewClassLeaderboard({ id: 'school-enabled', title: '学校', type: 'school', role: 'teacher', classRecordEnabled: true }), true);
assert.equal(canViewClassLeaderboard({ id: 'school-disabled', title: '学校', type: 'school', role: 'teacher', classRecordEnabled: false }), false);
assert.equal(canViewClassLeaderboard({ id: 'personal-enabled', title: '个人', type: 'personal', role: 'owner', classRecordEnabled: true }), false);

assert.deepEqual(classPolicyFor({ type: 'personal', role: 'owner', membership: 'created' }), {
  canUseDailyActions: true,
  canManuallyEnterHomework: true,
  canUpdateStudents: true,
  canMaintainClass: true,
  canInviteTeacher: true,
  canInviteParent: true,
  canConfigureParentEvaluationVisibility: false,
});

assert.deepEqual(classPolicyFor({ type: 'personal', role: 'owner', membership: 'joined' }), {
  canUseDailyActions: true,
  canManuallyEnterHomework: true,
  canUpdateStudents: false,
  canMaintainClass: false,
  canInviteTeacher: false,
  canInviteParent: false,
  canConfigureParentEvaluationVisibility: false,
});

assert.deepEqual(classPolicyFor({ type: 'school', role: 'teacher', classId: 'class-1', teaching: ['class-1'] }), {
  canUseDailyActions: true,
  canManuallyEnterHomework: true,
  canUpdateStudents: false,
  canMaintainClass: false,
  canInviteTeacher: false,
  canInviteParent: false,
  canConfigureParentEvaluationVisibility: false,
});

assert.deepEqual(classPolicyFor({ type: 'school', role: 'teacher', classId: 'class-1' }), {
  canUseDailyActions: true,
  canManuallyEnterHomework: false,
  canUpdateStudents: false,
  canMaintainClass: false,
  canInviteTeacher: false,
  canInviteParent: false,
  canConfigureParentEvaluationVisibility: false,
});

assert.deepEqual(classPolicyFor({ type: 'school', role: 'teacher', classId: 'class-1', deputyHomeroom: ['class-1'] }), {
  canUseDailyActions: true,
  canManuallyEnterHomework: true,
  canUpdateStudents: true,
  canMaintainClass: true,
  canInviteTeacher: true,
  canInviteParent: true,
  canConfigureParentEvaluationVisibility: false,
});

assert.equal(
  classPolicyFor({ type: 'school', role: 'homeroomTeacher', classId: 'class-1', homeroom: ['class-1'] })
    .canConfigureParentEvaluationVisibility,
  true,
  '只有班主任可修改班级级家长端评价展示策略。',
);

assert.equal(
  policyFor('school', 'teacher').moreTools.includes('homeworkBatchImport'),
  false,
  '未配置人工智能能力和作业录入员权限时不应展示批量录入。',
);
assert.equal(
  getTeacherSpaceMenuPolicy({
    id: 'school-ai-only',
    title: '人工智能已开通学校',
    type: 'school',
    role: 'teacher',
    homeworkAiEnabled: true,
    homeworkOperator: false,
  }).moreTools.includes('homeworkBatchImport'),
  false,
  '只有人工智能能力、没有作业录入员权限时不应展示批量录入。',
);
assert.equal(
  getTeacherSpaceMenuPolicy({
    id: 'school-homework-operator',
    title: '作业录入学校',
    type: 'school',
    role: 'teacher',
    homeworkAiEnabled: true,
    homeworkOperator: true,
  }).moreTools[0],
  'homeworkBatchImport',
  '两项能力同时开通后，批量录入应进入更多工具。',
);

const meViewSource = fs.readFileSync(new URL('../views/MeView.tsx', import.meta.url), 'utf8');
assert.ok(meViewSource.includes('getTeacherSpaceMenuPolicy(currentSpace)'), '我的页应从统一权限规则读取菜单。');
assert.ok(meViewSource.includes('{primaryTools.length > 0 && ('), '管理工具为空时应隐藏整个分组。');
assert.ok(meViewSource.includes('{moreTools.length > 0 && ('), '更多工具为空时应隐藏整个分组。');
assert.ok(!meViewSource.includes('teacherProfile.gradeLeaderGrades.length > 0'), '菜单权限不应继续通过教师资料字段猜测。');

console.log('Teacher space access policy assertions passed');
