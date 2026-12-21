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
  resolveEffectiveSectionVisualStyle,
} = promptEngine;
const {
  createDefaultTermReportConfig,
  setTermReportSubjectDisplayMode,
  SUBJECT_SCORES_DATA_SOURCE_ID,
  toggleTermReportDataSource,
  toggleTermReportSection,
} = reportConfigModel;

const template = createDefaultTermReportPromptTemplate();

// 1. 通用底座收口为单一模块（不再区分角色定位与称呼规范）
assert.equal(template.baseModules.length, 1, '底座应合并为单一「通用底座」模块。');
assert.equal(template.baseModules[0].id, 'generalFoundation');
assert.equal(template.baseModules[0].name, '通用底座');

// 2. 默认配置（数据源 1/2/3/6；高光时刻关闭；学科仅展示分数）
const defaultConfig = createDefaultTermReportConfig();
const defaultPlan = compileTermReportPrompts(template, defaultConfig);

assert.equal(defaultPlan.overallEnabled, true, '默认配置应启用整体报告主任务。');
assert.equal(defaultPlan.includedDataSourceCount, 4, '默认配置应注入 4 项数据源（1、2、3、6）。');
assert.ok(defaultPlan.overallPrompt.includes('# 通用底座'), '拼装提示词应包含通用底座。');
assert.ok(defaultPlan.overallPrompt.includes('# 输入数据'), '拼装提示词应包含输入数据段。');
assert.ok(defaultPlan.overallPrompt.includes('# 板块生成要求'), '拼装提示词应包含板块生成要求段。');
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

// 3. 关闭数据源 6（学生的学科成绩）→ 学科学习板块自动跳过，不跑提示词、不输出 subjectScores
const noScoresConfig = toggleTermReportDataSource(defaultConfig, SUBJECT_SCORES_DATA_SOURCE_ID).next;
const noScoresPlan = compileTermReportPrompts(template, noScoresConfig);
assert.ok(!noScoresPlan.overallOutputFieldKeys.includes('subjectScores'), '关闭数据源 6 后，输出字段不应包含 subjectScores。');
assert.ok(!noScoresPlan.overallPrompt.includes('板块：subjectScores'), '关闭数据源 6 后，提示词不应拼入学科学习规则。');
assert.equal(noScoresPlan.subjectDetailExecution.enabled, false, '关闭数据源 6 后，学科明细子提示词不应触发。');

// 4. 关闭家校共育 → 对应提示词与输出字段同步剔除
const noParentGuideConfig = toggleTermReportSection(defaultConfig, 'parentChildActivityGuide').next;
const noParentGuidePlan = compileTermReportPrompts(template, noParentGuideConfig);
assert.ok(!noParentGuidePlan.overallOutputFieldKeys.includes('parentActivityGuide'), '关闭家校共育后不应输出 parentActivityGuide。');
assert.ok(!noParentGuidePlan.overallPrompt.includes('板块：parentActivityGuide'), '关闭家校共育后不应拼入该板块规则。');

// 5. 开启「含学科明细报告」→ 触发独立学科明细子提示词，整体报告仍不包含 subjectReports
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

// 6. 单校增量定制覆盖仅作用于已开启模块；未开启模块即使有历史覆盖也不拼入
const overriddenPlan = compileTermReportPrompts(template, defaultConfig, {
  sections: {
    overallEvaluation: '### 单校定制老师眼中的你规则\n突出校本阅读特色。',
    highlightMoments: '### 历史遗留高光定制\n不应出现。',
  },
});
assert.ok(overriddenPlan.overallPrompt.includes('突出校本阅读特色'), '已开启板块的单校定制应生效。');
assert.ok(!overriddenPlan.overallPrompt.includes('历史遗留高光定制'), '未开启板块的历史单校定制绝不应拼入运行。');

// 7. 验证演示学校差异化配置与运营后台双入口接入（且不再渲染 7 业务域切换菜单）
const conciseSchoolPlan = compileTermReportPrompts(template, getOperationsSchoolTermReportConfig('1050'));
assert.deepEqual(
  conciseSchoolPlan.overallOutputFieldKeys,
  ['overallAssessment', 'studentTags', 'growthAdvice'],
  '精简配置学校应仅输出已开启板块字段。',
);

const opsAdminSource = fs.readFileSync(new URL('./OperationsPcAdmin.tsx', import.meta.url), 'utf8');
const navSource = fs.readFileSync(new URL('./operationsNavigation.ts', import.meta.url), 'utf8');
const customerListSource = fs.readFileSync(new URL('./OperationsCustomerList.tsx', import.meta.url), 'utf8');
const promptMgmtSource = fs.readFileSync(new URL('./OperationsPromptManagement.tsx', import.meta.url), 'utf8');
const drawerSource = fs.readFileSync(new URL('./SchoolPromptConfigDrawer.tsx', import.meta.url), 'utf8');

assert.match(opsAdminSource, /'prompts': OperationsPromptManagement/, '运营后台主导航应激活期末报告提示词页面。');
assert.ok(navSource.includes('期末报告提示词') && !navSource.includes('提示词版本管理'), '运营后台导航菜单应直接叫「期末报告提示词」，不应叫「提示词版本管理」。');
assert.match(customerListSource, /actionLink\('期末报告提示词'/, '学校列表操作列应激活期末报告提示词配置抽屉入口。');
assert.ok(!promptMgmtSource.includes('PROMPT_DOMAINS'), '期末报告提示词页应先只管期末报告，移除多业务场景菜单条。');
assert.ok(!drawerSource.includes('PROMPT_DOMAINS'), '单校期末报告提示词抽屉应直接聚焦期末报告。');
assert.ok(promptMgmtSource.includes('TermReportThemePhonePreview') && drawerSource.includes('TermReportThemePhonePreview'), '报告主题色与封面背景配色配置应附带手机端真实效果预览。');
assert.ok(promptMgmtSource.includes('通用底座') && promptMgmtSource.includes('输入') && promptMgmtSource.includes('板块'), '工作台侧栏应明确分为通用底座、输入、板块三组。');

// 8. 验证通用内部版式（不包含一次性校本定制卡组）及表面/角标/序号风格配置
assert.deepEqual(
  promptEngine.CONTENT_LAYOUT_OPTIONS.map(item => item.value),
  ['prose', 'numberedList', 'dotList', 'dimensionList', 'highlightMedia', 'scoreChart'],
  '内部版式应只保留通用标准版式，不混入一次性定制卡型。',
);

const customListSection = createCustomSectionModule({
  name: '假期自主清单',
  fieldKey: 'holidayChecklist',
  summary: '梳理假期自律计划',
  category: 'guidance',
  cardSurface: 'softTint',
  contentLayout: 'numberedList',
  listMarkerStyle: 'timeline',
  headerBadge: '重点关注',
  availability: 'specific',
  allowedSchoolIds: ['1053'],
  content: '### 假期自主清单\n结合日常习惯输出 2 条可执行行动清单。',
});
assert.equal(isSectionAvailableForSchool(customListSection, '1053'), true, '专属板块应对白名单学校可见。');
assert.equal(isSectionAvailableForSchool(customListSection, '1051'), false, '专属板块不应对非白名单学校可见。');
assert.equal(customListSection.cardSurface, 'softTint');
assert.equal(customListSection.listMarkerStyle, 'timeline');
assert.equal(customListSection.headerBadge, '重点关注');
assert.deepEqual(
  Object.keys(buildSchemaFragmentForLayout('holidayChecklist', 'numberedList').holidayChecklist),
  ['intro', 'items'],
  '列表型内部版式应生成 intro + items 结构化 JSON。',
);

// 9. 验证专属模版样式覆写（主题色 / 封面配色 / 单板块表面与序号风格）
const profileStore = createDefaultPromptProfileStore();
const qingheProfile = getSchoolAssignedProfile(profileStore, '1053');
assert.equal(qingheProfile.id, 'tpl-qinghe');

const qingheCompiled = compileTermReportPromptsForProfile(
  template,
  qingheProfile,
  getOperationsSchoolTermReportConfig('1053'),
  '1053',
);
assert.equal(qingheCompiled.resolvedReportTheme, 'emerald', '青禾专属模版应生效青竹翠绿主题色。');
assert.equal(qingheCompiled.resolvedCoverTheme, 'sage', '青禾专属模版应生效青竹绿封面背景配色。');
assert.ok(qingheCompiled.overallPrompt.includes('青禾实验小学定制'), '青禾实验小学应生效其专属模版中自定义的提示词。');
assert.ok(qingheCompiled.overallOutputFieldKeys.includes('readingObservation'), '青禾实验小学应自动拼入本校专属板块 readingObservation。');

const growthSectionStatus = qingheCompiled.sectionStatuses.find(item => item.id === 'growthSuggestions');
assert.equal(growthSectionStatus?.resolvedVisual?.cardSurface, 'softTint', '专属模版应能覆写单个板块的表面档位。');
assert.equal(growthSectionStatus?.resolvedVisual?.listMarkerStyle, 'timeline', '专属模版应能覆写列表序号风格。');
assert.equal(growthSectionStatus?.resolvedVisual?.headerBadge, '青禾行动', '专属模版应能覆写标题角标。');

const resolvedStandard = resolveEffectiveSectionVisualStyle(
  template.sectionModules.find(item => item.sectionId === 'growthSuggestions'),
  undefined,
);
assert.equal(resolvedStandard.listMarkerStyle, 'gradient', '通用默认成长建议应保持主题渐变数字风格。');

const reassignedStore = assignSchoolsToPromptProfile(profileStore, 'tpl-qinghe', ['1053', '1052']);
const qingheBoundIds = listSchoolsUsingProfile(reassignedStore, 'tpl-qinghe', [
  { id: '1053' }, { id: '1052' }, { id: '1051' },
]).map(item => item.id);
assert.deepEqual(qingheBoundIds, ['1053', '1052'], '绑定新学校到专属模版后应准确统计引用学校清单。');

console.log('✅ 运营后台期末报告三段式提示词、样式配置化与专属模版覆写断言全部通过');
