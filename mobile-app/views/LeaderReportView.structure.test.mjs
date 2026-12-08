import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('./LeaderReportView.tsx', import.meta.url), 'utf8');

if (!source.includes('const teacherUsageHeaderColumns')) {
  throw new Error('教师使用排行榜需要抽象表头列配置 teacherUsageHeaderColumns');
}

for (const label of ['老师', '评价次数', '覆盖学生']) {
  if (!source.includes(label)) {
    throw new Error(`教师使用排行榜表头缺少「${label}」`);
  }
}

if (source.includes('评价 <span') || source.includes('次 · 覆盖')) {
  throw new Error('教师使用排行榜行内不应重复展示「评价x次/覆盖x人」文案');
}

for (const required of [
  'getDefaultCoverageGradeId',
  "chart.dispatchAction({ type: 'showTip'",
  'onSelect={setSelectedGradeId}',
]) {
  if (!source.includes(required)) {
    throw new Error(`年级覆盖率交互缺少结构：${required}`);
  }
}

if (source.includes('GradeCoverageSummary')) {
  throw new Error('年级覆盖率不应在图表下方增加重复摘要条');
}
if (source.includes('onSelect={(gradeId) => openClassCoverageSheet(gradeId)}')) {
  throw new Error('点击年级柱形应只切换选中年级，不应直接打开班级明细抽屉');
}

for (const required of [
  'tooltipEnabled?: boolean',
  'tooltipEnabled={!showClassCoverageSheet}',
  "chart.dispatchAction({ type: 'hideTip' })",
]) {
  if (!source.includes(required)) {
    throw new Error(`弹窗打开时需要隐藏外层年级浮层：${required}`);
  }
}

const classChartStart = source.indexOf('const ClassCoverageChart');
const leaderViewStart = source.indexOf('const LeaderReportView');
const classChartSource = source.slice(classChartStart, leaderViewStart);
for (const required of [
  "triggerOn: 'click'",
  'alwaysShowContent: false',
  "chart.dispatchAction({ type: 'showTip', seriesIndex: 0, dataIndex: params.dataIndex })",
]) {
  if (!classChartSource.includes(required)) {
    throw new Error(`班级覆盖率图缺少点击浮层逻辑：${required}`);
  }
}

for (const forbidden of [
  'const defaultClassDataIndex = 0',
  "chart.dispatchAction({ type: 'showTip', seriesIndex: 0, dataIndex: defaultClassDataIndex })",
]) {
  if (classChartSource.includes(forbidden)) {
    throw new Error(`班级覆盖率图不应默认显示第一个柱子的浮层：${forbidden}`);
  }
}

for (const required of [
  '年级评价数',
  '<MobilePressHelp',
  'variant="icon"',
  'ariaLabel="查看年级评价数统计口径"',
  '按学生明细记录统计，即如果老师记录“2023级1班全体同学积极参加运动会”，且2023级1班有30名学生。那么评价数是30。',
  'getEvaluationRecordsAxis',
  'interval: evaluationAxis.interval',
  'GradeEvaluationRecordsChart',
  'ClassEvaluationRecordsChart',
  '评价数明细',
  'evaluationRecords',
  '评价记录：${grade.evaluationRecords}条',
]) {
  if (!source.includes(required)) {
    throw new Error(`年级评价数图表缺少结构或口径说明入口：${required}`);
  }
}

for (const repeatedCopy of [
  '一次全班评价会按学生人数生成多条记录',
  '说明：按学生明细记录统计',
]) {
  if (source.includes(repeatedCopy)) {
    throw new Error(`年级评价数点击浮层不应反复展示说明文案：${repeatedCopy}`);
  }
}

const teacherUsageSectionStart = source.indexOf('教师使用排行榜');
const teacherScoreSectionStart = source.indexOf('<TeacherScoreRankingCard', teacherUsageSectionStart);
const teacherUsageSection = source.slice(teacherUsageSectionStart, teacherScoreSectionStart);

if (!teacherUsageSection.includes('查看全部')) {
  throw new Error('教师使用排行榜标题行需要保留「查看全部」入口');
}
if (teacherUsageSection.includes('<Trophy') || teacherUsageSection.includes('<ClipboardList')) {
  throw new Error('教师使用排行榜不应使用额外图标装饰');
}
if (teacherUsageSection.includes('积极使用') || teacherUsageSection.includes('使用较少')) {
  throw new Error('教师使用排行榜已改为表头上下三角排序，不应保留冗余「积极使用 / 使用较少」标签');
}
if (!source.includes('<ReportSortableColumnButton')) {
  throw new Error('教师使用与赋分排行榜表头必须复用公共上下三角排序组件 ReportSortableColumnButton');
}
if (teacherUsageSection.includes('text-emerald') || teacherUsageSection.includes('text-orange')) {
  throw new Error('教师使用排行榜不应残留旧绿色或工具类橙色，应统一引用品牌 Token');
}
if (!source.includes('const reportSectionActionClassName')) {
  throw new Error('学校报表标题右侧入口需要抽象统一样式');
}
if (!source.includes('const ReportSectionAction')) {
  throw new Error('学校报表标题右侧入口需要抽象统一组件');
}
for (const required of [
  'text-[var(--tm-brand-primary-strong)]',
  'active:text-[var(--tm-focus-ring)]',
  'text-[length:var(--tm-font-size-compact)]',
  '<ChevronRight aria-hidden="true"',
]) {
  if (!source.includes(required)) {
    throw new Error(`学校报表标题右侧入口需要使用晨光蜂蜜琥珀文字与右箭头样式，缺少：${required}`);
  }
}
if (!teacherUsageSection.includes('<ReportSectionAction label="查看全部"')) {
  throw new Error('教师使用排行榜「查看全部」应复用统一文字入口样式');
}
if ((source.match(/<ReportSectionAction label=/g) ?? []).length < 5) {
  throw new Error('年级覆盖率、年级评价数、教师使用排行榜、教师赋分排行榜和指标使用情况应复用同一标题入口样式');
}
