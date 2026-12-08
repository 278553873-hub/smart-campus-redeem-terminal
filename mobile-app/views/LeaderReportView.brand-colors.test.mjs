import { readFileSync } from 'node:fs';

const viewSource = readFileSync(new URL('./LeaderReportView.tsx', import.meta.url), 'utf8');
const cssSource = readFileSync(new URL('./LeaderReportView.css', import.meta.url), 'utf8');
const tokenSource = readFileSync(new URL('../styles/teacherMobileTokens.ts', import.meta.url), 'utf8');
const yellowThemeSource = tokenSource;
const dateRangeSheetSource = readFileSync(new URL('../components/ui/MobileDateRangeSheet.tsx', import.meta.url), 'utf8');
const textSelectionSource = readFileSync(new URL('../components/ui/TextSelectionControl.tsx', import.meta.url), 'utf8');
const reportDateTabsSource = readFileSync(new URL('../components/report/ReportDateRangeTabs.tsx', import.meta.url), 'utf8');

for (const required of [
  'export const teacherBrandSemantic',
  "'--tm-brand-primary': teacherBrandSemantic.primary",
  "'--tm-brand-primary-foreground': teacherBrandSemantic.primaryForeground",
  "'--tm-domain-accent': sunlitGold[400]",
  "'--tm-domain-accent-bar':",
  "'--tm-domain-honor-start': '#FFF7D6'",
  "'--tm-domain-honor-text': sunlitGold[700]",
  '...sunlitAccentSpotVariables',
  '...sunlitChartCategoryVariables',
  "'--tm-help-tooltip-bg'",
  "'--tm-help-tooltip-border'",
  "'--tm-help-tooltip-title'",
  "'--tm-chart-data-default': sunlitSky[400]",
  "'--tm-chart-percentage-low': sunlitNegative.fill",
  "'--tm-chart-percentage-medium': sunlitApricot[400]",
  "'--tm-chart-percentage-high': sunlitPositive.fill",
  "'--tm-chart-positive-text': sunlitPositive.text",
  "'--tm-chart-negative-text': sunlitNegative.text",
]) {
  if (!tokenSource.includes(required)) {
    throw new Error(`教师端基础 Token 缺少学校报表需要的语义映射：${required}`);
  }
}

for (const required of [
  'export const teacherMobileSunlitAccentPalettes',
  'export const teacherMobileSunlitCategoryPalette',
  'export const createSunlitDomainAccentVariables',
  'export const leaderReportSkyVariables',
  'export const leaderReportSunlitChartPalette',
  "primaryActionTone: 'accent'",
  "'--tm-domain-accent': accent[600]",
  "'--tm-domain-accent-bar':",
  "'--tm-domain-action-bg': primaryActionBg",
  "'--tm-brand-primary': primaryActionBg",
  "'--tm-brand-primary-strong': accent[700]",
  "'--tm-brand-primary-foreground': primaryActionForeground",
  "'--tm-selection-text-active': accent[700]",
  "'--tm-selection-segment-active-text': accent[700]",
  "'--tm-chart-percentage-medium-text': '#B84F04'",
]) {
  if (!yellowThemeSource.includes(required)) {
    throw new Error(`晨光晴金三层主辅色体系缺少关键令牌或分工契约：${required}`);
  }
}

for (const required of [
  'teacherBrandCssVariables',
  'leaderReportSkyVariables',
  'leaderReportSunlitChartPalette',
  'buildEventDistributionDisplay',
  'resolveScoreBarVisual',
  'data-color-theme="yellow"',
  'data-accent-theme="sky"',
  'style={leaderReportRootStyle}',
  'themeVariables={leaderReportSheetStyle}',
  'tm-gold-sheet leader-report-sheet',
  'bg-[var(--tm-page-plain-content-bg)]',
  'bg-[var(--tm-bg-surface)]',
  'text-[var(--tm-brand-primary-strong)]',
  'text-[var(--tm-brand-reward-strong)]',
  'text-[var(--tm-chart-positive-text)]',
  'text-[var(--tm-chart-negative-text)]',
]) {
  if (!viewSource.includes(required)) {
    throw new Error(`学校数据报表未完整接入晴空澄蓝辅色或语义 Token：${required}`);
  }
}

for (const required of [
  '.leader-report-header-shell',
  '--tm-domain-mist-start',
  '.leader-report-overview-tile--gold',
  '.leader-report-seg-pill',
  '.leader-report-table-head',
  '.leader-report-rank-row--gold',
  '--tm-domain-honor-start',
  '.leader-report-rank-row--podium',
  '.leader-report-section-title::before',
  '--tm-domain-accent-bar',
  '.leader-report-pill.is-selected > span',
  'forced-colors: active',
]) {
  if (!cssSource.includes(required)) {
    throw new Error(`学评报表晴空澄蓝样式缺少关键域令牌原语：${required}`);
  }
}

if (!textSelectionSource.includes('bg-[var(--tm-domain-accent,var(--tm-brand-primary))]') || !reportDateTabsSource.includes('bg-[var(--tm-domain-accent,var(--tm-brand-primary))]')) {
  throw new Error('公共页签指示线必须优先消费 --tm-domain-accent，以支持管理型辅色页保留品牌金主按钮同时页签跟随业务辅色');
}

if (!dateRangeSheetSource.includes('themeVariables={props.themeVariables}') || !dateRangeSheetSource.includes('text-[var(--tm-brand-primary-foreground)]')) {
  throw new Error('公共日期范围弹层必须透传 themeVariables 并消费双锚点主按钮前景色，防止 Portal 弹层回退经典红');
}

if (viewSource.includes('teacherFiveEducationSemantic')) {
  throw new Error('学校数据报表不应继续使用偏深的旧五育品牌色板');
}

for (const legacyColor of ['bg-[#eef7f3]', 'bg-emerald-', 'text-emerald-', 'bg-blue-', 'text-blue-', 'rounded-t-[32px]', 'font-black']) {
  if (viewSource.includes(legacyColor)) {
    throw new Error(`学校数据报表仍残留旧样式或非标字重：${legacyColor}`);
  }
}
