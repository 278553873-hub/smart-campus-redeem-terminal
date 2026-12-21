import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const entryPoint = fileURLToPath(new URL('../shared/termReportConfig.ts', import.meta.url));
const bundled = await build({
  entryPoints: [entryPoint],
  bundle: true,
  write: false,
  format: 'esm',
  target: 'es2022',
});
const model = await import(`data:text/javascript;base64,${Buffer.from(bundled.outputFiles[0].text).toString('base64')}`);
const {
  createDefaultTermReportConfig,
  groupTermReportDataSources,
  isTermReportDataSourceEnabled,
  setTermReportDataSourceScope,
  setTermReportSubjectDisplayMode,
  SUBJECT_DETAIL_INDICATORS_DATA_SOURCE_ID,
  SUBJECT_SCORES_DATA_SOURCE_ID,
  SUBJECT_SCORES_SECTION_ID,
  toggleTermReportDataSource,
  toggleTermReportSection,
  updateTermReportCategoryTitle,
  updateTermReportSectionName,
} = model;

// 1. 验证 8 个数据源名称、顺序与默认选中项（1、2、3、6）
const initial = createDefaultTermReportConfig();
assert.deepEqual(
  initial.dataSources.map(item => item.name),
  [
    '老师的原始记录',
    '家长的原始记录',
    '学校的特色信息',
    '学生的档案数据',
    '学生的问卷数据',
    '学生的学科成绩',
    '学科的明细指标',
    '学生的历史报告',
  ],
  '报告生成引用的数据源应包含指定的 8 项并保持顺序。',
);
assert.deepEqual(
  initial.dataSources.filter(item => item.enabled).map(item => item.order),
  [1, 2, 3, 6],
  '学校版数据源默认选中项应为 1、2、3、6。',
);
const archiveSource = initial.dataSources.find(item => item.id === 'studentArchives');
assert.ok(archiveSource && !archiveSource.description.includes('体质健康'), '学生的档案数据说明文案不应提及体质健康数据。');

// 1.0 验证数据源三分组及「仅本学期 / 历史全部」范围切换
const groupedSources = groupTermReportDataSources(initial.dataSources);
assert.deepEqual(
  groupedSources.map(entry => ({
    id: entry.group.id,
    items: entry.sources.map(item => item.id),
  })),
  [
    { id: 'current_term', items: ['teacherRawRecords', 'parentRawRecords', 'studentSubjectScores'] },
    { id: 'student_cumulative', items: ['studentArchives', 'studentQuestionnaires', 'studentHistoryReports'] },
    { id: 'school_unified', items: ['schoolFeatures', 'subjectDetailIndicators'] },
  ],
  '数据源应按「本学期数据」「学生成长累积」「学校统一信息」三类归组。',
);
const afterScopeChange = setTermReportDataSourceScope(initial, 'studentHistoryReports', 'all_history', 'school');
assert.equal(
  afterScopeChange.dataSources.find(item => item.id === 'studentHistoryReports')?.scope,
  'all_history',
  '学生成长累积类数据源应支持切换为历史全部。',
);

// 1.1 验证个人版约束：学校特色信息、学生档案、学生问卷、学科明细指标强制关闭且不可开启；学科学习不可选明细报告
const personalInitial = createDefaultTermReportConfig('personal');
assert.deepEqual(
  personalInitial.dataSources.filter(item => item.enabled).map(item => item.id),
  ['teacherRawRecords', 'parentRawRecords', 'studentSubjectScores'],
  '个人版仅默认开启老师原始记录、家长原始记录、学生学科成绩。',
);
for (const lockedId of ['schoolFeatures', 'studentArchives', 'studentQuestionnaires', 'subjectDetailIndicators', 'studentHistoryReports']) {
  const afterAttempt = toggleTermReportDataSource(personalInitial, lockedId, 'personal').next;
  assert.equal(isTermReportDataSourceEnabled(afterAttempt, lockedId), false, `个人版不允许开启「${lockedId}」。`);
}
const personalDetailAttempt = setTermReportSubjectDisplayMode(personalInitial, 'detailed_report', 'personal').next;
assert.equal(personalDetailAttempt.subjectDisplayMode, 'score_only', '个人版不允许选择含学科明细报告。');

// 2. 验证学科学习默认开启、学科明细报告默认关闭
const initialSubjectSection = initial.sections.find(item => item.id === SUBJECT_SCORES_SECTION_ID);
assert.equal(initialSubjectSection?.name, '学科学习', '成长概览下的学科板块应命名为「学科学习」。');
assert.equal(initialSubjectSection?.enabled, true, '学科学习板块应默认开启。');
assert.equal(
  initial.sections.find(item => item.id === 'overallEvaluation')?.name,
  '老师眼中的你',
  '总体评价文案应为「老师眼中的你」。',
);
assert.equal(
  initial.sections.find(item => item.id === 'parentChildActivityGuide')?.name,
  '家校共育',
  '亲子活动指南文案应改为「家校共育」。',
);
assert.equal(initial.subjectDisplayMode, 'score_only', '学科明细报告应默认关闭（默认仅展示分数）。');
assert.equal(
  initial.sections.find(item => item.id === 'parentMessage')?.enabled,
  false,
  '家长留言板块应默认关闭。',
);
assert.equal(
  initial.sections.find(item => item.id === 'studentMessage')?.enabled,
  false,
  '学生留言板块应默认关闭。',
);
assert.equal(
  personalInitial.sections.find(item => item.id === 'parentMessage')?.enabled,
  false,
  '个人版家长留言板块也应默认关闭。',
);
assert.equal(
  personalInitial.sections.find(item => item.id === 'studentMessage')?.enabled,
  false,
  '个人版学生留言板块也应默认关闭。',
);

// 3. 验证与数据源 6「学生的学科成绩」的联动关系
const afterDisableScoresSource = toggleTermReportDataSource(initial, SUBJECT_SCORES_DATA_SOURCE_ID).next;
assert.equal(
  isTermReportDataSourceEnabled(afterDisableScoresSource, SUBJECT_SCORES_DATA_SOURCE_ID),
  false,
  '关闭数据源 6 应生效。',
);
assert.equal(
  afterDisableScoresSource.sections.find(item => item.id === SUBJECT_SCORES_SECTION_ID)?.enabled,
  false,
  '关闭数据源 6「学生的学科成绩」时，应同步关闭「学科成绩」板块。',
);

const afterReEnableScoresSource = toggleTermReportDataSource(afterDisableScoresSource, SUBJECT_SCORES_DATA_SOURCE_ID).next;
assert.equal(
  afterReEnableScoresSource.sections.find(item => item.id === SUBJECT_SCORES_SECTION_ID)?.enabled,
  true,
  '重新开启数据源 6「学生的学科成绩」时，应同步开启「学科成绩」板块。',
);

const afterEnableSectionFromDisabledSource = toggleTermReportSection(afterDisableScoresSource, SUBJECT_SCORES_SECTION_ID).next;
assert.equal(
  isTermReportDataSourceEnabled(afterEnableSectionFromDisabledSource, SUBJECT_SCORES_DATA_SOURCE_ID),
  true,
  '在数据源 6 关闭时开启「学科成绩」板块，应同步开启数据源 6。',
);
assert.equal(
  afterEnableSectionFromDisabledSource.sections.find(item => item.id === SUBJECT_SCORES_SECTION_ID)?.enabled,
  true,
);

// 4. 验证「仅展示分数 / 含学科明细报告」切换及与数据源 7「学科的明细指标」的联动
const afterEnableDetailedReport = setTermReportSubjectDisplayMode(initial, 'detailed_report').next;
assert.equal(afterEnableDetailedReport.subjectDisplayMode, 'detailed_report', '应支持切换为含学科明细报告。');
assert.equal(
  isTermReportDataSourceEnabled(afterEnableDetailedReport, SUBJECT_DETAIL_INDICATORS_DATA_SOURCE_ID),
  true,
  '开启学科明细报告时，应自动确保数据源 7「学科的明细指标」开启。',
);

const afterDisableIndicatorsSource = toggleTermReportDataSource(
  afterEnableDetailedReport,
  SUBJECT_DETAIL_INDICATORS_DATA_SOURCE_ID,
).next;
assert.equal(
  afterDisableIndicatorsSource.subjectDisplayMode,
  'score_only',
  '关闭数据源 7「学科的明细指标」时，学科成绩展示应回退为仅展示分数。',
);

// 4.1 切回「仅展示分数」时，应同步取消勾选数据源 7「学科的明细指标」
const afterSwitchBackToScoreOnly = setTermReportSubjectDisplayMode(afterEnableDetailedReport, 'score_only').next;
assert.equal(afterSwitchBackToScoreOnly.subjectDisplayMode, 'score_only', '应支持切回仅展示分数。');
assert.equal(
  isTermReportDataSourceEnabled(afterSwitchBackToScoreOnly, SUBJECT_DETAIL_INDICATORS_DATA_SOURCE_ID),
  false,
  '只开启「仅展示分数」时，应同步取消勾选「学科的明细指标」数据源。',
);

// 5. 验证关闭「学科学习」板块时，同步取消勾选「学生的学科成绩」和「学科的明细指标」
const afterHideSubjectSection = toggleTermReportSection(afterEnableDetailedReport, SUBJECT_SCORES_SECTION_ID).next;
assert.equal(
  afterHideSubjectSection.sections.find(item => item.id === SUBJECT_SCORES_SECTION_ID)?.enabled,
  false,
  '允许关闭学科学习展示板块。',
);
assert.equal(
  isTermReportDataSourceEnabled(afterHideSubjectSection, SUBJECT_SCORES_DATA_SOURCE_ID),
  false,
  '关闭学科学习板块时，应同步取消勾选「学生的学科成绩」数据源。',
);
assert.equal(
  isTermReportDataSourceEnabled(afterHideSubjectSection, SUBJECT_DETAIL_INDICATORS_DATA_SOURCE_ID),
  false,
  '关闭学科学习板块时，应同步取消勾选「学科的明细指标」数据源。',
);
assert.equal(afterHideSubjectSection.subjectDisplayMode, 'score_only', '关闭学科学习板块后学科明细报告应重置关闭。');

// 5.1 验证板块名称与卡片名称自定义
const renamedCategory = updateTermReportCategoryTitle(initial, 'overview', '成长全景');
assert.equal(renamedCategory.categoryTitles.overview, '成长全景', '应支持自定义板块（分类）名称。');
const renamedSection = updateTermReportSectionName(renamedCategory, 'fiveEducationRadar', '五育雷达画像');
assert.equal(
  renamedSection.sections.find(item => item.id === 'fiveEducationRadar')?.name,
  '五育雷达画像',
  '应支持自定义卡片（子板块）名称。',
);

// 6. 验证页面结构与菜单归属
const dashboard = fs.readFileSync(new URL('./TeacherDashboard.tsx', import.meta.url), 'utf8');
const panel = fs.readFileSync(new URL('./TermReportConfigPanel.tsx', import.meta.url), 'utf8');
const baseConfigMenuStart = dashboard.indexOf("title: '基础信息配置'");
const reportConfigMenuStart = dashboard.indexOf("title: '报告配置'");
const dataCenterMenuStart = dashboard.indexOf("title: '数据中心'");
const baseConfigMenu = dashboard.slice(baseConfigMenuStart, reportConfigMenuStart);
const reportConfigMenu = dashboard.slice(reportConfigMenuStart, dataCenterMenuStart);

assert.ok(!baseConfigMenu.includes("'期末报告配置'"), '基础信息配置菜单不应承载期末报告配置。');
assert.ok(reportConfigMenu.includes("children: ['学科指标', '期末报告配置']"), '报告配置菜单应包含学科指标和期末报告配置。');
assert.match(dashboard, /<TermReportConfigPanel[\s\S]*?schoolId=\{schoolId\}[\s\S]*?edition=\{menuMode === 'personal' \? 'personal' : 'school'\}/, '学校后台应向期末报告配置组件传入版本标识。');
assert.match(panel, /报告生成引用的数据源/, '页面应包含数据源配置分区。');
assert.match(panel, /报告需要的板块/, '页面应包含报告板块配置分区。');
assert.match(panel, /仅展示分数/, '学科成绩板块应提供仅展示分数选项。');
assert.match(panel, /含学科明细报告/, '学科成绩板块应提供含学科明细报告选项。');
assert.match(panel, /学校版/, '个人版受限项应展示学校版标签。');
assert.match(panel, /雷达图/, '学校版五育展示应提供雷达图选项。');
assert.match(panel, /星云图/, '学校版五育展示应提供星云图选项。');
assert.match(panel, /光芒图/, '学校版五育展示应提供光芒图选项。');
assert.match(panel, /isFiveEducationSection && !isPersonalEdition/, '五育展示样式切换应仅对学校版开放，个人版仅保留雷达图。');
assert.match(panel, /reorderTermReportConfigCategories/, '期末报告配置页应支持板块间排序。');
assert.match(panel, /TermReportStandardPreview/, '期末报告配置页右侧应渲染通用版实时预览组件。');
assert.match(panel, /updateTermReportCategoryTitle/, '期末报告配置页应支持自定义板块名称。');
assert.match(panel, /updateTermReportSectionName/, '期末报告配置页应支持自定义卡片名称。');
assert.doesNotMatch(panel, /保存配置/, '期末报告配置改为即时自动生效，不再需要顶部保存配置按钮。');
assert.match(panel, /persistConfig\(/, '期末报告配置修改后应立即持久化生效。');
const previewSource = fs.readFileSync(new URL('./TermReportStandardPreview.tsx', import.meta.url), 'utf8');
assert.match(previewSource, /MOCK_TERM_REPORT_AI_DATA_FEMALE\.growthAdvice/, '预览组件成长建议应读取真实 growthAdvice 字段。');
assert.doesNotMatch(previewSource, /MOCK_TERM_REPORT_AI_DATA_FEMALE\.growthSuggestions/, '不应引用不存在的 growthSuggestions 字段导致成长建议为空。');

console.log('✅ 期末报告配置（7项数据源、学校版五育雷达/星云/光芒切换、个人版仅雷达图、板块双层排序）测试通过');
