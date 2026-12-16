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
  isTermReportDataSourceEnabled,
  setTermReportSubjectDisplayMode,
  SUBJECT_DETAIL_INDICATORS_DATA_SOURCE_ID,
  SUBJECT_SCORES_DATA_SOURCE_ID,
  SUBJECT_SCORES_SECTION_ID,
  toggleTermReportDataSource,
  toggleTermReportSection,
} = model;

// 1. 验证 7 个数据源名称、顺序与默认选中项（1、2、6）
const initial = createDefaultTermReportConfig();
assert.deepEqual(
  initial.dataSources.map(item => item.name),
  [
    '老师的原始记录',
    '学校的特色信息',
    '学生的档案数据',
    '学生的问卷数据',
    '学生所获的奖章',
    '学生的学科成绩',
    '学科的明细指标',
  ],
  '报告生成引用的数据源应包含指定的 7 项并保持顺序。',
);
assert.deepEqual(
  initial.dataSources.filter(item => item.enabled).map(item => item.order),
  [1, 2, 6],
  '数据源默认选中项应为 1、2、6。',
);

// 2. 验证学科学习默认开启、学科明细报告默认关闭
const initialSubjectSection = initial.sections.find(item => item.id === SUBJECT_SCORES_SECTION_ID);
assert.equal(initialSubjectSection?.name, '学科学习', '成长概览下的学科板块应命名为「学科学习」。');
assert.equal(initialSubjectSection?.enabled, true, '学科学习板块应默认开启。');
assert.equal(
  initial.sections.find(item => item.id === 'overallEvaluation')?.name,
  '老师眼中的你',
  '总体评价文案应改为「老师眼中的你」。',
);
assert.equal(
  initial.sections.find(item => item.id === 'parentChildActivityGuide')?.name,
  '家校共育',
  '亲子活动指南文案应改为「家校共育」。',
);
assert.equal(initial.subjectDisplayMode, 'score_only', '学科明细报告应默认关闭（默认仅展示分数）。');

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

// 5. 验证在数据源 6 开启状态下可单独关闭「学科成绩」板块且不误关数据源 6
const afterHideSubjectSection = toggleTermReportSection(afterEnableDetailedReport, SUBJECT_SCORES_SECTION_ID).next;
assert.equal(
  afterHideSubjectSection.sections.find(item => item.id === SUBJECT_SCORES_SECTION_ID)?.enabled,
  false,
  '允许单独隐藏学科成绩展示板块。',
);
assert.equal(
  isTermReportDataSourceEnabled(afterHideSubjectSection, SUBJECT_SCORES_DATA_SOURCE_ID),
  true,
  '单独关闭展示板块不应强制关闭数据源 6（综合评价仍可引用）。',
);
assert.equal(afterHideSubjectSection.subjectDisplayMode, 'score_only', '关闭学科成绩板块后学科明细报告应重置关闭。');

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
assert.match(dashboard, /<TermReportConfigPanel schoolId=\{schoolId\} \/>/, '学校后台应渲染独立期末报告配置组件。');
assert.match(panel, /报告生成引用的数据源/, '页面应包含数据源配置分区。');
assert.match(panel, /报告需要的板块/, '页面应包含报告板块配置分区。');
assert.match(panel, /仅展示分数/, '学科成绩板块应提供仅展示分数选项。');
assert.match(panel, /含学科明细报告/, '学科成绩板块应提供含学科明细报告选项。');
assert.match(panel, /保存配置/, '页面应提供显式保存配置按钮。');

console.log('✅ 期末报告配置（7项数据源、默认1/2/6、学科成绩与数据源联动）测试通过');
