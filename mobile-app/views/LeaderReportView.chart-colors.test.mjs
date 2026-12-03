import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('./LeaderReportView.tsx', import.meta.url), 'utf8');
const chartDomainSource = readFileSync(new URL('../domain/leaderReportCharts.ts', import.meta.url), 'utf8');

for (const required of [
  'leaderReportSunlitChartPalette',
  'resolveScoreBarVisual',
  'resolveScoreBarAxis',
  'buildEventDistributionDisplay',
  'SCORE_BAR_VISIBLE_ITEM_COUNT',
  'leaderReportSunlitChartPalette.gridLine',
  'leaderReportSunlitChartPalette.tooltipBg',
  'leaderReportSunlitChartPalette.hoverShadow',
  "background: 'var(--tm-domain-accent-bar)'",
]) {
  if (!source.includes(required)) {
    throw new Error(`学校数据报表未完整消费新版图表语义与方案A聚合逻辑：${required}`);
  }
}

if (source.includes('teacherReportChartSemantic.education') || source.includes('#FF8176')) {
  throw new Error('学评报表不应继续使用与待改进红撞色的旧五育彩虹色板');
}

for (const required of [
  'MAX_DONUT_COLORED_SLICES = 8',
  'MAX_DONUT_DIRECT_SLICES = 8',
  'resolveScoreBarAxis',
  'donutSlices',
  'legendItems',
  'activeColor',
  'leaderReportSunlitChartPalette.positive.fill',
  'leaderReportSunlitChartPalette.negative.fill',
  'leaderReportSunlitChartPalette.dataDefaultStart',
  'leaderReportSunlitChartPalette.categories',
  'leaderReportSunlitChartPalette.categoryOther',
  'leaderReportSunlitChartPalette.categoryOtherActive',
]) {
  if (!chartDomainSource.includes(required)) {
    throw new Error(`学评图表纯逻辑层缺少语义色、8育配色或防重叠刻度定义：${required}`);
  }
}
if (
  chartDomainSource.includes('EVENT_DISTRIBUTION_OTHER_KEY')
  || chartDomainSource.includes('__other__')
  || chartDomainSource.includes('其余 ${')
) {
  throw new Error('多一级指标环形图不应再合并为「其余 X 项合计」，应保留独立冷灰分段支持逐项查看');
}

for (const required of [
  "type PercentageLevel = 'low' | 'medium' | 'high'",
  "percent >= 80 ? 'high' : percent >= 60 ? 'medium' : 'low'",
  'bg-[var(--tm-chart-percentage-low)]',
  'text-[var(--tm-chart-percentage-low-text)]',
  'bg-[var(--tm-chart-percentage-low-soft)]',
  'bg-[var(--tm-chart-percentage-medium)]',
  'text-[var(--tm-chart-percentage-medium-text)]',
  'bg-[var(--tm-chart-percentage-high)]',
  'text-[var(--tm-chart-percentage-high-text)]',
  'leaderReportSunlitChartPalette.percentage[getPercentageLevel(percent)].fill',
  'getCoverageChartColor(percent)',
  'getCoverageChartColor(rate(item.covered, item.total))',
  'getCoveragePercentageTone(percent)',
  'getCoveragePercentageTone(rate(selectedGrade.covered, selectedGrade.total)).text',
]) {
  if (!source.includes(required)) {
    throw new Error(`年级、班级与指标覆盖率需要统一消费百分比语义 Token，缺少：${required}`);
  }
}

const overviewStart = source.indexOf('const OverviewCard');
const overviewEnd = source.indexOf('interface TeacherRowProps', overviewStart);
const overviewSource = source.slice(overviewStart, overviewEnd);
for (const required of ['tone="brand"', 'tone="secondary"', 'tone="reward"', 'tone="data"']) {
  if (!overviewSource.includes(required)) {
    throw new Error(`数据总览缺少冷暖平衡差异化类型色：${required}`);
  }
}

const indicatorStart = source.indexOf('const IndicatorUsageSummaryCard');
const indicatorEnd = source.indexOf('const IndicatorUsageSheet', indicatorStart);
const indicatorSource = source.slice(indicatorStart, indicatorEnd);
for (const required of [
  'const tone = getCoveragePercentageTone(item.coverageRate)',
  'bg-[var(--tm-chart-grid)]',
]) {
  if (!indicatorSource.includes(required)) {
    throw new Error(`指标覆盖率需要使用与年级覆盖率相同的百分比语义 Token，缺少：${required}`);
  }
}

for (const forbidden of [
  'tm-brand-primary-soft',
  'tm-brand-secondary-soft',
  'text-[var(--tm-brand-primary)]',
  'text-[var(--tm-brand-primary-pressed)]',
  'bg-[var(--tm-bg-surface-muted)]',
  'tm-chart-data-default',
  'tm-chart-series-total',
  "tone: 'brand'",
  "tone: 'secondary'",
  "tone: 'data'",
  "tone: 'comparison'",
]) {
  if (indicatorSource.includes(forbidden)) {
    throw new Error(`指标使用情况不应用品牌主色暗示预警：${forbidden}`);
  }
}

const gradeRecordsStart = source.indexOf('const GradeEvaluationRecordsChart');
const classCoverageStart = source.indexOf('const ClassCoverageChart', gradeRecordsStart);
const gradeRecordsSource = source.slice(gradeRecordsStart, classCoverageStart);
for (const required of [
  'leaderReportSunlitChartPalette.dataDefaultStart',
  'leaderReportSunlitChartPalette.dataDefaultEnd',
  'color: leaderReportSunlitChartPalette.dataDefaultText',
]) {
  if (!gradeRecordsSource.includes(required)) {
    throw new Error(`年级评价数需要使用晴空清透渐变数据蓝语义，缺少：${required}`);
  }
}

const classRecordsStart = source.indexOf('const ClassEvaluationRecordsChart');
const viewStart = source.indexOf('const LeaderReportView', classRecordsStart);
const classRecordsSource = source.slice(classRecordsStart, viewStart);
for (const required of [
  'leaderReportSunlitChartPalette.dataDefaultStart',
  'leaderReportSunlitChartPalette.dataDefaultEnd',
  'color: leaderReportSunlitChartPalette.dataDefaultText',
]) {
  if (!classRecordsSource.includes(required)) {
    throw new Error(`班级评价数需要使用晴空清透渐变数据蓝语义，缺少：${required}`);
  }
}
