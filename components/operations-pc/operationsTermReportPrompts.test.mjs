import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const bundleModule = async (relativePath) => {
  const entryPoint = fileURLToPath(new URL(relativePath, import.meta.url));
  const bundled = await build({
    entryPoints: [entryPoint],
    bundle: true,
    write: false,
    format: 'esm',
    target: 'es2022',
  });
  return import(`data:text/javascript;base64,${Buffer.from(bundled.outputFiles[0].text).toString('base64')}`);
};

const promptEngine = await bundleModule('./operationsTermReportPrompts.ts');
const promptDomains = await bundleModule('./operationsPromptDomains.ts');
const reportConfigModel = await bundleModule('../../shared/termReportConfig.ts');

const {
  assignSchoolsToPromptProfile,
  buildSchemaFragmentForLayout,
  compileTermReportPrompts,
  compileTermReportPromptsForProfile,
  createCustomSectionModule,
  createDefaultPromptProfileStore,
  createDefaultTermReportPromptTemplate,
  GENERAL_PROMPT_PROFILE_ID,
  getOperationsSchoolTermReportConfig,
  getSchoolAssignedProfile,
  isSectionAvailableForSchool,
  listSchoolsUsingProfile,
} = promptEngine;
const {
  createDefaultTermReportConfig,
  setTermReportSubjectDisplayMode,
  SUBJECT_SCORES_DATA_SOURCE_ID,
  toggleTermReportDataSource,
  toggleTermReportSection,
} = reportConfigModel;

const template = createDefaultTermReportPromptTemplate();

// 1. 默认配置（数据源 1/2/3/6；高光时刻关闭；学科仅展示分数）
const defaultConfig = createDefaultTermReportConfig();
const defaultPlan = compileTermReportPrompts(template, defaultConfig);

assert.equal(defaultPlan.overallEnabled, true, '默认配置应启用整体报告主任务。');
assert.equal(defaultPlan.includedDataSourceCount, 4, '默认配置应注入 4 项数据源（1、2、3、6）。');
assert.ok(defaultPlan.overallPrompt.includes('{{Teacher_Raw_Records}}'), '应注入数据源 1 变量。');
assert.ok(defaultPlan.overallPrompt.includes('{{Parent_Raw_Records}}'), '应注入数据源 2 变量。');
assert.ok(defaultPlan.overallPrompt.includes('{{School_Features}}'), '应注入数据源 3 变量。');
assert.ok(defaultPlan.overallPrompt.includes('{{Subject_Scores}}'), '应注入数据源 6 变量。');
assert.ok(!defaultPlan.overallPrompt.includes('{{Student_Questionnaires}}'), '未开启的数据源 5 不应注入提示词。');
assert.ok(!defaultPlan.overallPrompt.includes('{{Subject_Detail_Indicators}}'), '未开启的数据源 7 不应注入提示词。');

assert.ok(!defaultPlan.overallOutputFieldKeys.includes('highlightMoments'), '默认关闭的高光时刻不应出现在输出字段中。');
assert.ok(!Object.hasOwn(defaultPlan.overallOutputSchema, 'highlightMoments'), '输出结构不应包含未开启的 highlightMoments。');
assert.ok(!defaultPlan.overallPrompt.includes('板块：highlightMoments'), '未开启的高光时刻提示词片段不应拼入。');
assert.equal(defaultPlan.subjectDetailExecution.enabled, false, '默认仅展示分数时，学科明细报告子提示词不应触发。');
assert.equal(defaultPlan.subjectDetailExecution.prompt, null, '学科明细报告跳过时不应生成提示词。');

// 2. 关闭数据源 6（学生的学科成绩）→ 学科成绩板块自动跳过，不跑提示词、不输出 subjectScores
const noScoresConfig = toggleTermReportDataSource(defaultConfig, SUBJECT_SCORES_DATA_SOURCE_ID).next;
const noScoresPlan = compileTermReportPrompts(template, noScoresConfig);
assert.ok(!noScoresPlan.overallOutputFieldKeys.includes('subjectScores'), '关闭数据源 6 后，输出字段不应包含 subjectScores。');
assert.ok(!noScoresPlan.overallPrompt.includes('板块：subjectScores'), '关闭数据源 6 后，提示词不应拼入学科成绩规则。');
assert.equal(noScoresPlan.subjectDetailExecution.enabled, false, '关闭数据源 6 后，学科明细子提示词不应触发。');

// 3. 关闭亲子活动指南 → 对应提示词与输出字段同步剔除
const noParentGuideConfig = toggleTermReportSection(defaultConfig, 'parentChildActivityGuide').next;
const noParentGuidePlan = compileTermReportPrompts(template, noParentGuideConfig);
assert.ok(!noParentGuidePlan.overallOutputFieldKeys.includes('parentActivityGuide'), '关闭亲子活动指南后不应输出 parentActivityGuide。');
assert.ok(!noParentGuidePlan.overallPrompt.includes('板块：parentActivityGuide'), '关闭亲子活动指南后不应拼入该板块规则。');

// 4. 开启「含学科明细报告」→ 触发独立学科明细子提示词，整体报告仍不包含 subjectReports
const detailedConfig = setTermReportSubjectDisplayMode(defaultConfig, 'detailed_report').next;
const detailedPlan = compileTermReportPrompts(template, detailedConfig);
assert.equal(detailedPlan.subjectDetailExecution.enabled, true, '开启含学科明细报告后，独立学科子提示词应启用。');
assert.ok(detailedPlan.subjectDetailExecution.prompt?.includes('{{Subject_Detail_Indicators}}'), '学科明细子提示词应注入明细指标变量。');
assert.deepEqual(
  detailedPlan.subjectDetailExecution.outputFieldKeys,
  ['subjectAssessment', 'performanceHighlights', 'improvementAdvice'],
  '学科明细子提示词应仅输出单学科三项核心字段。',
);
assert.ok(!Object.hasOwn(detailedPlan.overallOutputSchema, 'subjectReports'), '学科明细独立触发后，整体报告结构不应冗余包含 subjectReports。');

// 5. 单校增量定制覆盖仅作用于已开启模块；未开启模块即使有历史覆盖也不拼入
const overriddenPlan = compileTermReportPrompts(template, defaultConfig, {
  sections: {
    overallEvaluation: '### 单校定制总体评价规则\n突出校本阅读特色。',
    highlightMoments: '### 历史遗留高光定制\n不应出现。',
  },
});
assert.ok(overriddenPlan.overallPrompt.includes('突出校本阅读特色'), '已开启板块的单校定制应生效。');
assert.ok(!overriddenPlan.overallPrompt.includes('历史遗留高光定制'), '未开启板块的历史单校定制绝不应拼入运行。');

// 6. 验证演示学校差异化配置与运营后台双入口接入
const conciseSchoolPlan = compileTermReportPrompts(template, getOperationsSchoolTermReportConfig('1050'));
assert.deepEqual(
  conciseSchoolPlan.overallOutputFieldKeys,
  ['overallAssessment', 'studentTags', 'growthAdvice'],
  '精简配置学校应仅输出已开启板块字段。',
);

const opsAdminSource = fs.readFileSync(new URL('./OperationsPcAdmin.tsx', import.meta.url), 'utf8');
const customerListSource = fs.readFileSync(new URL('./OperationsCustomerList.tsx', import.meta.url), 'utf8');
assert.match(opsAdminSource, /'prompts': OperationsPromptManagement/, '运营后台主导航应激活提示词版本管理页面。');
assert.match(customerListSource, /actionLink\('提示词管理'/, '学校列表操作列应激活提示词管理抽屉入口。');

// 7. 验证板块库外观配置、2 档开放范围与结构化版式 JSON 自动生成
const customSection = createCustomSectionModule({
  name: '寒假阅读推荐',
  fieldKey: 'winterReadingList',
  summary: '推荐适龄书单',
  category: 'guidance',
  cardSurface: 'accent',
  accentTone: 'teal',
  contentLayout: 'numberedList',
  availability: 'specific',
  allowedSchoolIds: ['1053'],
  content: '### 寒假阅读推荐\n结合阅读记录推荐 2 本适龄好书。',
});
assert.equal(isSectionAvailableForSchool(customSection, '1053'), true, '专属板块应对白名单学校可见。');
assert.equal(isSectionAvailableForSchool(customSection, '1051'), false, '专属板块不应对非白名单学校可见。');
assert.deepEqual(
  Object.keys(buildSchemaFragmentForLayout('winterReadingList', 'numberedList').winterReadingList),
  ['intro', 'items'],
  '列表型内部版式应自动生成 intro + items 结构化 JSON 契约。',
);

// 8. 验证提示词模版库（通用默认 + 专属/集团模版引用与按板块继承）
const profileStore = createDefaultPromptProfileStore();
assert.equal(getSchoolAssignedProfile(profileStore, '1053').id, 'tpl-qinghe', '青禾实验小学默认应引用专属模版。');
assert.equal(getSchoolAssignedProfile(profileStore, '1051').id, 'tpl-mingyuan-group', '明远小学默认应引用集团模版。');
assert.equal(getSchoolAssignedProfile(profileStore, '1049').id, GENERAL_PROMPT_PROFILE_ID, '未单独绑定的学校应默认引用通用模版。');

const qingheProfile = getSchoolAssignedProfile(profileStore, '1053');
const qingheCompiled = compileTermReportPromptsForProfile(
  template,
  qingheProfile,
  getOperationsSchoolTermReportConfig('1053'),
  '1053',
);
assert.ok(qingheCompiled.overallPrompt.includes('青禾实验小学定制'), '青禾实验小学应生效其专属模版中自定义的总体评价提示词。');
assert.ok(qingheCompiled.overallOutputFieldKeys.includes('readingObservation'), '青禾实验小学应自动拼入本校专属板块 readingObservation。');

const reassignedStore = assignSchoolsToPromptProfile(profileStore, 'tpl-qinghe', ['1053', '1052']);
const qingheBoundIds = listSchoolsUsingProfile(reassignedStore, 'tpl-qinghe', [
  { id: '1053' }, { id: '1052' }, { id: '1051' },
]).map(item => item.id);
assert.deepEqual(qingheBoundIds, ['1053', '1052'], '绑定新学校到专属模版后应准确统计引用学校清单。');

// 9. 验证全业务域提示词中心（期末/月度/班主任助理/校长助理/学生评价分析/班级评价分析/学生初始画像）
const {
  PROMPT_DOMAINS,
  createDefaultGenericPromptDomainStore,
  getDomainAssignedProfile,
  setSchoolAssignedDomainProfile,
} = promptDomains;

assert.equal(PROMPT_DOMAINS.length, 7, '运营后台应统一覆盖 7 个核心 AI 业务场景。');
const genericStore = createDefaultGenericPromptDomainStore();
assert.equal(getDomainAssignedProfile(genericStore['monthly-report'], '1053').id, 'tpl-monthly-qinghe', '青禾实验小学月度报告应引用专属模版。');
assert.equal(getDomainAssignedProfile(genericStore['headteacher-assistant'], '1051').id, 'tpl-ht-mingyuan', '明远小学班主任助理应引用集团模版。');
assert.equal(getDomainAssignedProfile(genericStore['student-eval-analysis'], '1053').id, 'tpl-stu-eval-qinghe', '青禾实验小学学生评价分析应引用专属模版。');
assert.equal(getDomainAssignedProfile(genericStore['class-eval-analysis'], '1053').id, GENERAL_PROMPT_PROFILE_ID, '未定制的班级评价分析场景应默认引用通用模版。');

const switchedClassEval = setSchoolAssignedDomainProfile(genericStore['class-eval-analysis'], '1053', GENERAL_PROMPT_PROFILE_ID);
assert.equal(getDomainAssignedProfile(switchedClassEval, '1053').id, GENERAL_PROMPT_PROFILE_ID, '切回通用模版应生效。');

console.log('✅ 运营后台全业务域提示词、板块库、结构化版式契约与模版引用断言全部通过');
