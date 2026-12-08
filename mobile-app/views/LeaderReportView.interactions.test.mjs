import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('./LeaderReportView.tsx', import.meta.url), 'utf8');
const teacherRankingSheet = readFileSync(new URL('../components/report/TeacherUsageRankingSheet.tsx', import.meta.url), 'utf8');
const appSource = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
const reportDateTabsSource = readFileSync(new URL('../components/report/ReportDateRangeTabs.tsx', import.meta.url), 'utf8');
const pageHeaderSource = readFileSync(new URL('../components/ui/MobilePageHeader.tsx', import.meta.url), 'utf8');
const segmentedTsx = readFileSync(new URL('../components/ui/CompactSegmentedControl.tsx', import.meta.url), 'utf8');
const segmentedCss = readFileSync(new URL('../components/ui/CompactSegmentedControl.css', import.meta.url), 'utf8');
const reportServiceSource = readFileSync(new URL('../services/leaderReportService.ts', import.meta.url), 'utf8');

const slice = (startMarker, endMarker) => {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start + 1);
  if (start < 0 || end < 0) throw new Error(`找不到源码片段：${startMarker} -> ${endMarker}`);
  return source.slice(start, end);
};

const gradeChart = slice('const GradeCoverageChart', 'const ClassCoverageRow');
const classChart = slice('const ClassCoverageChart', 'const LeaderReportView');
const fiveBar = slice('const FiveEducationBarChart', 'const FiveEducationDonutChart');
const donut = slice('const FiveEducationDonutChart', 'const IndicatorUsageSummaryCard');
const teacherRows = slice('const TeacherUsageRankingHeader', 'const scoreSortTabs');
const fullScoreSheet = source.slice(source.indexOf('open={showFullScoreRanking}'), source.indexOf('{showIndicatorUsageSheet'));
const fullTeacherSheet = source.slice(source.indexOf('<TeacherUsageRankingSheet'), source.indexOf('export default'));
const reportTypeTabs = slice('const reportTypeTabs:', 'const useAnimatedNumber');
const leaderView = slice('const LeaderReportView', 'export default LeaderReportView');

if ((source.match(/label: '总分'/g) ?? []).length < 1) {
  throw new Error('学校数据报表的净得分展示文案必须统一为「总分」');
}
if (source.includes("label: '净得分'") || source.includes("net: '净得分'") || source.includes('净赋分')) {
  throw new Error('学校数据报表不应继续向教师展示「净得分」或「净赋分」');
}
if (fiveBar.includes('yAxisName') || fiveBar.includes("type: 'solid'")) {
  throw new Error('五育得分对比图不应重复显示 Y 轴表扬/待改进/总分文案，且应统一使用虚线网格');
}
if (!fiveBar.includes('borderRadius: value >= 0 ? [9, 9, 3, 3] : [3, 3, 9, 9]') || !fiveBar.includes('barWidth: 18')) {
  throw new Error('五育得分对比图应与全页柱状图统一使用半圆胶囊顶圆角与 18px 柱宽');
}
if (
  !donut.includes('alwaysShowContent: false')
  || !donut.includes("radius: ['58%', '78%']")
  || !donut.includes('const sliceBorderWidth = hasGrayGroup ? 2 : 3;')
  || !donut.includes('const sliceBorderRadius = hasGrayGroup ? 6 : 8;')
  || !donut.includes('const sliceMinAngle = hasGrayGroup ? 6 : 8;')
  || donut.includes('padAngle')
  || !donut.includes('syncGraySliceHighlight')
  || !donut.includes('hideDonutTip')
  || !donut.includes('legendItems.map')
) {
  throw new Error('五育事件分布图应保持均衡圆角环形图（≤6项 3px/8px，≥7项独立冷灰分段 2px/6px + 选中高亮、无 padAngle）、全量 2 列明细与浮层自动消失');
}
if (!reportServiceSource.includes("classReportIndicatorDemoPaths")) {
  throw new Error('学评报表一级指标数据源必须与记录页共用 classReportIndicatorDemoPaths');
}

for (const label of ['教师使用情况', '五育并举进展']) {
  if (!reportTypeTabs.includes(`label: '${label}'`)) {
    throw new Error(`学生评价报表缺少类型：${label}`);
  }
}

for (const required of [
  'relative z-10 min-h-0 flex-1 overflow-y-auto overscroll-y-contain pb-8 no-scrollbar leader-report-scroll',
  'px-[var(--tm-report-page-inline)]',
  'space-y-[var(--tm-space-3)]',
  'leader-report-date-sticky relative z-30 shrink-0',
  'onScroll={handleReportScroll}',
  "isFilterPinned ? 'is-pinned' : ''",
  '<MobilePageHeader title="学生评价报表" onBack={onBack} tone="transparent" />',
  '<ReportDateRangeTabs',
  'items={leaderReportDateTabs}',
  'onChange={handleReportPeriodChange}',
  'ariaLabel="学生评价报表时间范围"',
  'className="leader-report-date-tabs"',
  "activePeriod === 'custom' && confirmedDateRange",
  'label="查看明细"',
]) {
  if (!leaderView.includes(required)) {
    throw new Error(`学校数据报表顶部固定筛选与操作文案不符合最新规范，缺少：${required}`);
  }
}

if (leaderView.includes('sticky -top-px') || leaderView.indexOf('leader-report-date-sticky') >= leaderView.indexOf('leader-report-scroll')) {
  throw new Error('日期筛选栏应固定在滚动容器外部，避免滑动吸顶时产生位移或惯性抖动');
}

if (
  source.includes('查看班级明细')
  || source.includes('查看完整名单')
  || source.includes('班级覆盖率明细')
  || source.includes('班级评价数明细')
  || source.includes('教师赋分完整榜单')
  || source.includes('可按表扬、待改进、总分排序')
  || source.includes('按使用次数从低到高排序')
  || source.includes('`自定义 ${range.startDate}')
  || teacherRankingSheet.includes('教师使用完整榜单')
  || source.includes('text-[10px]')
) {
  throw new Error('学评报表弹窗标题、统计时间与入口按钮应遵循最新简化文案规范且不得包含 10px 过小字号');
}

for (const requiredSheetCopy of [
  'title="覆盖率明细"',
  'title="评价数明细"',
  'title="教师赋分排行榜"',
  'subtitle={`统计时间：${periodLabel}`}',
  'periodLabel={getActivePeriodLabel(activePeriod, confirmedDateRange)}',
]) {
  if (!source.includes(requiredSheetCopy)) {
    throw new Error(`学评报表弹窗缺少统一简化标题或统计时间副标题：${requiredSheetCopy}`);
  }
}
if (!teacherRankingSheet.includes('title="教师使用排行榜"')) {
  throw new Error('教师使用弹窗标题应简化为「教师使用排行榜」');
}

if (!segmentedTsx.includes('data-sizing={sizing}') || !segmentedCss.includes('.mobile-segmented-control--pill:not([data-sizing="content"]) > [data-sliding-indicator-track]')) {
  throw new Error('公共胶囊分段控件在 sizing="content" 模式下不得重复叠加轨道内缩，需确保滑块左右边距一致');
}

if (!/<MobilePageHeader[^>]*>\s*<TextSelectionControl[^>]*items=\{reportTypeTabs\}[^>]*variant="page"/.test(leaderView)
    || (leaderView.match(/ariaLabel="学生评价报表类型"/g) ?? []).length !== 1) {
  throw new Error('学生评价报表应在标题下方渲染一套公共页签。');
}

for (const forbidden of ['紧凑筛选', '完整筛选', 'blur-[2px]']) {
  if (leaderView.includes(forbidden)) {
    throw new Error(`学校数据报表顶部不应保留滚动变形或双层筛选：${forbidden}`);
  }
}
for (const required of [
  'grid h-[var(--tm-size-touch)] grid-cols-5',
  'text-[length:var(--tm-font-size-body)]',
  'h-[var(--tm-report-date-indicator-height)]',
  'w-[var(--tm-report-date-indicator-width)]',
  'text-[var(--tm-selection-text-active)]',
]) {
  if (!reportDateTabsSource.includes(required)) {
    throw new Error(`学校数据报表日期筛选必须复用公共组件并分离双锚点文字与短线色，缺少：${required}`);
  }
}
if (leaderView.includes('--tm-report-period-') || leaderView.includes("replace('本学期', '学期')")) {
  throw new Error('学校数据报表日期筛选不应保留旧实底胶囊样式或缩写“本学期”');
}
if (!leaderView.includes('relative flex h-full min-h-0 flex-col overflow-hidden')) {
  throw new Error('学校数据报表根容器必须锁定为单一内部滚动层，避免标题栏与吸顶筛选之间穿模');
}
if (leaderView.includes('<h1 className="sr-only">学生评价报表</h1>')) {
  throw new Error('学校数据报表需要展示可见页面标题，不得仅供读屏');
}
if (!pageHeaderSource.includes('relative z-40 flex h-11 shrink-0 items-center') || !leaderView.includes('<MobilePageHeader title="学生评价报表" onBack={onBack} tone="transparent" />')) {
  throw new Error('学校数据报表标题栏必须复用公共页面标题，保持 44 像素高度');
}
const reportHeaderStart = leaderView.indexOf('<MobilePageHeader');
const reportHeaderEnd = leaderView.indexOf('<div className="relative z-10 min-h-0 flex-1', reportHeaderStart);
const reportHeader = leaderView.slice(reportHeaderStart, reportHeaderEnd);
if (reportHeader.includes('border-b') || reportHeader.includes('border-[var(--tm-border-subtle)]')) {
  throw new Error('学校数据报表标题栏与日期筛选之间不应显示整行分割线');
}
const scrollHandledViews = appSource.match(/const viewHandlesScroll = [^\n]*\[([^\]]+)\]/)?.[1] ?? '';
if (!scrollHandledViews.includes("'leader_report'")) {
  throw new Error('学校数据报表必须由页面内部管理滚动，禁止与 App 外层形成双滚动穿模');
}

for (const chart of [gradeChart, classChart]) {
  if (chart.includes('showBackground: true') || chart.includes('backgroundStyle')) {
    throw new Error('年级/班级覆盖率柱状图不应保留 100% 背景条');
  }
}

for (const forbidden of [
  'const selectedDataIndex = Math.max(0',
  'alwaysShowContent: tooltipEnabled',
  'opacity: selectedGradeId ? (selected ? 1 : 0.38) : 0.96',
]) {
  if (gradeChart.includes(forbidden)) {
    throw new Error(`年级覆盖率不应默认呈现第一个柱子的选中/点击效果：${forbidden}`);
  }
}

for (const forbidden of [
  'alwaysShowContent: true',
  'defaultClassDataIndex',
]) {
  if (classChart.includes(forbidden)) {
    throw new Error(`班级覆盖率不应默认呈现第一个柱子的选中/点击效果：${forbidden}`);
  }
}

for (const required of [
  'const ClassCoverageChart = ({ classes, animationKey }',
  'animationKey={`${selectedGrade.id}-${selectedGrade.covered}/${selectedGrade.total}`}',
  'setSelectedGradeId(grade.id)',
  'setShowClassCoverageSheet(true)',
]) {
  if (!source.includes(required)) throw new Error(`班级覆盖率弹窗切换年级需要从 0 重放动画，缺少：${required}`);
}

for (const forbidden of [
  "axisLine: { lineStyle: { color: '#6b7280' } }",
  'axisTick: { show: true',
]) {
  if (fiveBar.includes(forbidden)) throw new Error(`五育得分对比图底部不应有多余轴线/刻度导致抖动或多线：${forbidden}`);
}
for (const required of [
  'grid: { left: 32, right: 8, top: 28, bottom: 28, containLabel: false }',
  "position: 'bottom'",
  'axisLine: { show: false, onZero: false }',
  'axisTick: { show: false }',
  'hideOverlap: false',
]) {
  if (!fiveBar.includes(required)) throw new Error(`五育得分对比图需要稳定底部空间并移除多余线条，缺少：${required}`);
}

for (const required of [
  'selectedDonutKey',
  'setSelectedDonutKey(item.key)',
  'showDonutTip',
  '占比',
  "triggerOn: 'click'",
  'backgroundColor: leaderReportSunlitChartPalette.tooltipBg',
  "chart.dispatchAction({ type: 'showTip'",
  'aria-label={`查看${item.name}事件占比`}',
]) {
  if (!donut.includes(required)) throw new Error(`五育事件分布图需要点击维度展示次数和占比，缺少：${required}`);
}
if (donut.includes('{selectedDonutItem && (')) {
  throw new Error('五育事件分布图不应在图表下方追加说明条，应在主环图表内显示黑色浮层');
}

for (const required of ['<TeacherScoreRankingHeader', '统计时间：${getActivePeriodLabel(activePeriod, confirmedDateRange)}']) {
  if (!fullScoreSheet.includes(required)) throw new Error(`教师赋分排行榜弹窗缺少必要表头或统计时间：${required}`);
}
if (fullScoreSheet.includes('<ScoreSortTabs')) {
  throw new Error('教师赋分排行榜弹窗已改为表头排序，不应保留重复的排序标签');
}
if (fullScoreSheet.includes('累计加分') || fullScoreSheet.includes('累计减分')) {
  throw new Error('教师赋分排行榜不应再显示“累计加分/累计减分”');
}

for (const required of [
  'TeacherRankBadge',
  'showAward={showUsageAward}',
  'shouldShowScoreRankingAward',
  '<TeacherUsageRankingSheet',
  'sunlit',
  'themeVariables={leaderReportSheetStyle}',
]) {
  if (!source.includes(required)) throw new Error(`教师使用排行榜需要用统一前三名徽章标识并接入晨光弹层，缺少：${required}`);
}
if (teacherRows.includes('>{rank}</span>') || fullTeacherSheet.includes('>{rank}</span>')) {
  throw new Error('教师使用排行榜不应在统一徽章之外重复展示排名数字');
}
if (!teacherRankingSheet.includes("const showAward = sort.direction === 'descending'") || !teacherRankingSheet.includes('showAward && index < 3') || !teacherRankingSheet.includes('<MobileRankingBadge')) {
  throw new Error('完整榜单应仅为降序排名的前三名展示统一数字徽章');
}
if (!teacherRankingSheet.includes('<ReportSortableColumnButton') || teacherRankingSheet.includes('积极使用')) {
  throw new Error('教师使用完整榜单应通过表头上下三角排序，不应残留「积极使用 / 使用较少」标签');
}
if (!teacherRankingSheet.includes('统计时间：${periodLabel}') || !source.includes('periodLabel={activePeriodLabel}')) {
  throw new Error('教师使用完整榜单应在弹窗内显示当前筛选时间，避免老师误解统计范围');
}
