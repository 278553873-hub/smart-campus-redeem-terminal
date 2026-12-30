import assert from 'node:assert/strict';
import fs from 'node:fs';

const drilldownSource = fs.readFileSync(new URL('./ClassReportIndicatorDrilldown.tsx', import.meta.url), 'utf8');
const chartSource = fs.readFileSync(new URL('./ClassReportEducationCharts.tsx', import.meta.url), 'utf8');

for (const required of [
  'MobileBottomSheet',
  "ClassReportIndicatorDrilldownMode = 'score' | 'event'",
  'aria-label="一级指标切换"',
  'min-h-[var(--tm-size-touch)]',
  '全部记录',
  'onInspectRecords',
  'onRootChange?.(root.id)',
  'aria-pressed={selected}',
  'levelTwoNodes.map(levelTwo =>',
  'levelThreeNodes.map(levelThree =>',
]) {
  assert.ok(drilldownSource.includes(required), `五育指标明细弹窗缺少清晰三级结构能力：${required}`);
}

for (const forbidden of [
  'ClassReportGradientBarChart',
  'ClassReportRoundedDonutChart',
  '得分对比',
  '事件占比',
]) {
  assert.ok(!drilldownSource.includes(forbidden), `五育指标明细弹窗不应重复嵌套图表或多余切换条：${forbidden}`);
}

for (const chartFeature of [
  'LinearGradient',
  '[9, 9, 3, 3]',
  'borderRadius: sliceBorderRadius',
  'buildEventDistributionDisplay',
  'resolveScoreBarVisual',
  'MAX_FULL_DIRECT_DONUT_LABELS',
  'MAX_CROWDED_DIRECT_DONUT_LABELS',
  'directLabelKeys',
  '{name|${shortName}} {pct|${pct}%}',
]) {
  assert.ok(chartSource.includes(chartFeature), `班级报告五育图表缺少多指标适配或高质感特性：${chartFeature}`);
}

console.log('Class report indicator drilldown & multi-indicator donut assertions passed');
