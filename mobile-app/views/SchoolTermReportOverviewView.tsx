import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { ASSETS } from '../assets/images';
import { useScrollEdges } from '../hooks/useScrollEdges';
import SchoolTermReportRateChart, {
  getTermReportRateTextClass,
  type TermReportRateBarDatum,
} from '../components/report/SchoolTermReportRateChart';
import StudentTermSelector, { type StudentTermOption } from '../components/student-detail/StudentTermSelector';
import MobileBottomSheet from '../components/ui/MobileBottomSheet';
import MobileEmptyState from '../components/ui/MobileEmptyState';
import MobilePageHeader from '../components/ui/MobilePageHeader';
import MobileSunlitSheetHeader from '../components/ui/MobileSunlitSheetHeader';
import TextSelectionControl, { type TextSelectionControlItem } from '../components/ui/TextSelectionControl';
import SchoolTermReportConfigTab from '../components/term-report/SchoolTermReportConfigTab';
import type { PersonalTermReportEligibility } from '../components/term-report/TermReportApplySheet';
import { getTeacherClassDisplayName, type TeacherSpaceOption } from '../domain/teacherSpaceAccess';
import type {
  SchoolTermReportClassOverviewItem,
  SchoolTermReportGradeOverviewItem,
  SchoolTermReportOverviewSummary,
  TermReportLifecycleStatus,
} from '../domain/termReportParentReads';
import type { TermReportConfigEdition } from '../../shared/termReportConfig';
import { schoolTermReportBrandVariables, teacherBrandCssVariables } from '../styles/teacherMobileTokens';
import './LeaderReportView.css';

export type SchoolTermReportTabId = 'stats' | 'config';

const SCHOOL_TERM_REPORT_TABS: ReadonlyArray<TextSelectionControlItem<SchoolTermReportTabId>> = [
  { value: 'stats', label: '数据统计' },
  { value: 'config', label: '报告配置' },
];

interface SchoolTermReportOverviewViewProps {
  schoolId?: string;
  schoolName: string;
  edition?: TermReportConfigEdition;
  currentSpace: TeacherSpaceOption;
  overview: SchoolTermReportOverviewSummary;
  selectedTerm: string;
  termOptions: StudentTermOption[];
  onSelectedTermChange: (termValue: string) => void;
  lifecycleStatus?: TermReportLifecycleStatus;
  initialTab?: SchoolTermReportTabId;
  /** 当前所选学期是否有可展示的统计数据（false 时展示无数据空态） */
  hasStatsData?: boolean;
  /** 页签切换通知（用于联动演示壳右侧「数据统计预览」控件显隐） */
  onActiveTabChange?: (tab: SchoolTermReportTabId) => void;
  termName?: string;
  scopeSummary?: string;
  personalEligibility?: PersonalTermReportEligibility;
  onGoRecord?: () => void;
  appliedSectionIds?: readonly string[];
  onSubmitApplication?: () => void;
  onSelectClass?: (classId: string) => void;
  onBack: () => void;
}

const reportRootStyle = {
  ...teacherBrandCssVariables,
  ...schoolTermReportBrandVariables,
} as React.CSSProperties;

const reportSectionActionClassName = '-my-2 -mr-1 flex min-h-[var(--tm-size-touch)] shrink-0 items-center gap-0.5 rounded-[var(--tm-radius-control-compact)] px-1 whitespace-nowrap text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-link)] transition-opacity active:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]';

const ReportSectionAction: React.FC<{ label: string; onClick: () => void }> = ({ label, onClick }) => (
  <button type="button" onClick={onClick} className={reportSectionActionClassName}>
    <span>{label}</span>
    <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0" strokeWidth={2.25} />
  </button>
);

const getClassShortLabel = (className: string): string => {
  const numericMatch = className.match(/(\d+)\s*班/);
  if (numericMatch) return `${numericMatch[1]}班`;
  const chineseMatch = className.match(/([一二三四五六七八九十]+)\s*班/);
  if (chineseMatch) return `${chineseMatch[1]}班`;
  return className.length > 4 ? className.slice(-3) : className;
};

const getClassOrder = (className: string): number => {
  const match = className.match(/(\d+)\s*班/);
  return match ? Number(match[1]) : Number.MAX_SAFE_INTEGER;
};

const sortGradeClasses = (classes: readonly SchoolTermReportClassOverviewItem[]): SchoolTermReportClassOverviewItem[] => (
  [...classes].sort((left, right) => (
    (left.classInfo.classNumber ?? getClassOrder(left.classInfo.name))
      - (right.classInfo.classNumber ?? getClassOrder(right.classInfo.name))
    || left.classInfo.name.localeCompare(right.classInfo.name, 'zh-Hans-CN')
  ))
);

const OverviewMetricTile: React.FC<{
  label: string;
  percent: number;
  fraction: string;
  tone: 'gold' | 'sky';
}> = ({ label, percent, fraction, tone }) => {
  const safePercent = Math.max(0, Math.min(100, percent));
  const theme = tone === 'gold'
    ? {
        tile: 'leader-report-overview-tile leader-report-overview-tile--gold',
        dot: 'bg-[var(--tm-leader-overview-gold-dot)]',
        bar: 'leader-report-metric-bar--gold',
        track: 'bg-[var(--tm-leader-overview-gold-track)]',
      }
    : {
        tile: 'leader-report-overview-tile leader-report-overview-tile--sky',
        dot: 'bg-[var(--tm-leader-overview-sky-dot)]',
        bar: 'leader-report-metric-bar--sky',
        track: 'bg-[var(--tm-leader-overview-sky-track)]',
      };

  return (
    <div className={theme.tile}>
      <div className="flex items-center gap-1.5 text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-primary)]">
        <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${theme.dot}`} />
        <span className="whitespace-nowrap">{label}</span>
      </div>
      <div className="mt-2 flex items-baseline justify-between gap-1">
        <div className="flex shrink-0 items-baseline gap-0.5">
          <strong className="tm-numeral text-[26px] font-bold leading-none tracking-normal text-[var(--tm-text-primary)]">
            {safePercent}
          </strong>
          <span className="text-[length:var(--tm-font-size-meta)] font-semibold text-[var(--tm-text-secondary)]">%</span>
        </div>
        <span className="tm-numeral min-w-0 truncate text-right text-[length:var(--tm-font-size-badge)] font-medium leading-none text-[var(--tm-text-tertiary)]">
          {fraction}
        </span>
      </div>
      <div className={`mt-2 h-1.5 overflow-hidden rounded-full ${theme.track}`} aria-label={`${label}进度${safePercent}%`}>
        <div className={`h-full rounded-full ${theme.bar}`} style={{ width: `${safePercent}%` }} />
      </div>
    </div>
  );
};

const OverviewGenerateBannerTile: React.FC<{
  percent: number;
  generatedCount: number;
  totalStudents: number;
}> = ({ percent, generatedCount, totalStudents }) => {
  const safePercent = Math.max(0, Math.min(100, percent));

  return (
    <div className="rounded-[10px] bg-[var(--tm-bg-surface-soft,#F3F6FA)] px-3 py-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-primary)]">
          <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-[var(--tm-text-secondary)]" />
          <span className="whitespace-nowrap">报告生成率</span>
        </div>
        <div className="flex shrink-0 items-baseline gap-2">
          <span className="tm-numeral text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-tertiary)]">
            {generatedCount.toLocaleString('zh-CN')} / {totalStudents.toLocaleString('zh-CN')} 人
          </span>
          <span className="inline-flex items-baseline gap-0.5">
            <strong className="tm-numeral text-[22px] font-bold leading-none text-[var(--tm-text-primary)]">
              {safePercent}
            </strong>
            <span className="text-[length:var(--tm-font-size-meta)] font-semibold text-[var(--tm-text-secondary)]">%</span>
          </span>
        </div>
      </div>
      <div
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--tm-bg-surface-muted,#EAEFF5)]"
        aria-label={`报告生成率${safePercent}%`}
      >
        <div
          className="leader-report-metric-bar--gold h-full rounded-full transition-[width] duration-200"
          style={{ width: `${safePercent}%` }}
        />
      </div>
    </div>
  );
};

const SchoolTermReportOverviewView: React.FC<SchoolTermReportOverviewViewProps> = ({
  schoolId,
  schoolName,
  edition = 'school',
  currentSpace,
  overview,
  selectedTerm,
  termOptions,
  onSelectedTermChange,
  lifecycleStatus = 'closed',
  initialTab,
  hasStatsData,
  onActiveTabChange,
  termName = '',
  scopeSummary = '',
  personalEligibility,
  onGoRecord,
  appliedSectionIds,
  onSubmitApplication,
  onBack,
}) => {
  const [activeTab, setActiveTab] = useState<SchoolTermReportTabId>(
    () => initialTab ?? (lifecycleStatus === 'open' ? 'config' : 'stats'),
  );
  const statsScrollRef = useRef<HTMLDivElement>(null);
  const [configHeaderElevated, setConfigHeaderElevated] = useState(false);
  const [selectedGenerateGradeLevel, setSelectedGenerateGradeLevel] = useState<string>(
    () => overview.grades[0]?.gradeLevel ?? '',
  );
  const [selectedAuditGradeLevel, setSelectedAuditGradeLevel] = useState<string>(
    () => overview.grades[0]?.gradeLevel ?? '',
  );
  const [selectedReadGradeLevel, setSelectedReadGradeLevel] = useState<string>(
    () => overview.grades[0]?.gradeLevel ?? '',
  );
  const [showGenerateDetailSheet, setShowGenerateDetailSheet] = useState(false);
  const [showAuditDetailSheet, setShowAuditDetailSheet] = useState(false);
  const [showReadDetailSheet, setShowReadDetailSheet] = useState(false);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  useEffect(() => {
    onActiveTabChange?.(activeTab);
  }, [activeTab, onActiveTabChange]);

  const resolvedSchoolId = schoolId ?? currentSpace.id;
  const effectiveHasStatsData = hasStatsData ?? (overview.generatedReportCount > 0 && overview.grades.length > 0);
  const {
    hasOverflowAbove: statsHeaderElevated,
    syncScrollEdges: syncStatsScrollEdges,
  } = useScrollEdges(statsScrollRef, {
    enabled: activeTab === 'stats',
    layoutKey: `${selectedTerm}:${effectiveHasStatsData}`,
  });
  const isHeaderElevated = activeTab === 'stats' ? statsHeaderElevated : configHeaderElevated;

  const grades = overview.grades;

  useEffect(() => {
    if (!grades.length) return;
    if (!grades.some(item => item.gradeLevel === selectedGenerateGradeLevel)) {
      setSelectedGenerateGradeLevel(grades[0].gradeLevel);
    }
    if (!grades.some(item => item.gradeLevel === selectedAuditGradeLevel)) {
      setSelectedAuditGradeLevel(grades[0].gradeLevel);
    }
    if (!grades.some(item => item.gradeLevel === selectedReadGradeLevel)) {
      setSelectedReadGradeLevel(grades[0].gradeLevel);
    }
  }, [grades, selectedAuditGradeLevel, selectedGenerateGradeLevel, selectedReadGradeLevel]);

  const activeTermOption = useMemo(
    () => termOptions.find(option => option.value === selectedTerm) ?? termOptions[0],
    [selectedTerm, termOptions],
  );
  const activeTermLabel = activeTermOption?.label ?? '';

  const selectedGenerateGrade: SchoolTermReportGradeOverviewItem | undefined = useMemo(
    () => grades.find(item => item.gradeLevel === selectedGenerateGradeLevel) ?? grades[0],
    [grades, selectedGenerateGradeLevel],
  );
  const selectedAuditGrade: SchoolTermReportGradeOverviewItem | undefined = useMemo(
    () => grades.find(item => item.gradeLevel === selectedAuditGradeLevel) ?? grades[0],
    [grades, selectedAuditGradeLevel],
  );
  const selectedReadGrade: SchoolTermReportGradeOverviewItem | undefined = useMemo(
    () => grades.find(item => item.gradeLevel === selectedReadGradeLevel) ?? grades[0],
    [grades, selectedReadGradeLevel],
  );

  const gradeGenerateBars = useMemo<TermReportRateBarDatum[]>(() => grades.map(grade => ({
    id: grade.gradeLevel,
    axisLabel: grade.gradeLevel,
    tooltipTitle: grade.gradeLevel,
    percent: grade.generateRatePercent,
    numerator: grade.generatedReportCount,
    denominator: grade.totalActiveCount,
  })), [grades]);

  const gradeAuditBars = useMemo<TermReportRateBarDatum[]>(() => grades.map(grade => ({
    id: grade.gradeLevel,
    axisLabel: grade.gradeLevel,
    tooltipTitle: grade.gradeLevel,
    percent: grade.confirmRatePercent,
    numerator: grade.confirmedCount,
    denominator: grade.generatedReportCount,
    notGenerated: grade.generatedReportCount <= 0,
  })), [grades]);

  const gradeReadBars = useMemo<TermReportRateBarDatum[]>(() => grades.map(grade => ({
    id: grade.gradeLevel,
    axisLabel: grade.gradeLevel,
    tooltipTitle: grade.gradeLevel,
    percent: grade.readRatePercent,
    numerator: grade.readStudentCount,
    denominator: grade.generatedReportCount,
    notGenerated: grade.generatedReportCount <= 0,
  })), [grades]);

  const generateDetailClassBars = useMemo<TermReportRateBarDatum[]>(() => {
    if (!selectedGenerateGrade) return [];
    return sortGradeClasses(selectedGenerateGrade.classes).map(item => {
      const displayName = getTeacherClassDisplayName(item.classInfo, currentSpace);
      return {
        id: item.classInfo.id,
        axisLabel: getClassShortLabel(displayName),
        tooltipTitle: displayName,
        percent: item.generateRatePercent,
        numerator: item.generatedReportCount,
        denominator: item.totalActiveCount,
      };
    });
  }, [currentSpace, selectedGenerateGrade]);

  const auditDetailClassBars = useMemo<TermReportRateBarDatum[]>(() => {
    if (!selectedAuditGrade) return [];
    return sortGradeClasses(selectedAuditGrade.classes).map(item => {
      const displayName = getTeacherClassDisplayName(item.classInfo, currentSpace);
      return {
        id: item.classInfo.id,
        axisLabel: getClassShortLabel(displayName),
        tooltipTitle: displayName,
        percent: item.confirmRatePercent,
        numerator: item.confirmedCount,
        denominator: item.generatedReportCount,
        notGenerated: item.generatedReportCount <= 0,
      };
    });
  }, [currentSpace, selectedAuditGrade]);

  const readDetailClassBars = useMemo<TermReportRateBarDatum[]>(() => {
    if (!selectedReadGrade) return [];
    return sortGradeClasses(selectedReadGrade.classes).map(item => {
      const displayName = getTeacherClassDisplayName(item.classInfo, currentSpace);
      return {
        id: item.classInfo.id,
        axisLabel: getClassShortLabel(displayName),
        tooltipTitle: displayName,
        percent: item.readRatePercent,
        numerator: item.readStudentCount,
        denominator: item.generatedReportCount,
        notGenerated: item.generatedReportCount <= 0,
      };
    });
  }, [currentSpace, selectedReadGrade]);

  return (
    <div
      className="leader-report-screen relative flex h-full min-h-0 flex-col overflow-hidden bg-[var(--tm-page-plain-content-bg)] text-[var(--tm-text-primary)]"
      data-color-theme="yellow"
      style={reportRootStyle}
    >
      {/* 吸顶标题栏 + 双页签：滚动滑过顶部边界时自动浮现轻柔投影，防止与滚动正文交界叠加 */}
      <div
        data-header-elevated={isHeaderElevated ? 'true' : 'false'}
        className="tm-scroll-header-edge relative z-20 shrink-0 bg-[var(--tm-page-plain-header-bg)]"
      >
        <MobilePageHeader title="期末报告" onBack={onBack} />
        <TextSelectionControl
          value={activeTab}
          items={SCHOOL_TERM_REPORT_TABS}
          onChange={setActiveTab}
          ariaLabel="切换期末报告页签"
          variant="page"
        />
      </div>

      {activeTab === 'config' ? (
        <SchoolTermReportConfigTab
          schoolId={resolvedSchoolId}
          schoolName={schoolName}
          edition={edition}
          termName={termName}
          scopeSummary={scopeSummary}
          lifecycleStatus={lifecycleStatus}
          personalEligibility={personalEligibility}
          onGoRecord={onGoRecord}
          appliedSectionIds={appliedSectionIds}
          onHeaderElevatedChange={setConfigHeaderElevated}
          onSubmitApplication={onSubmitApplication ?? (() => {})}
        />
      ) : (
        <div
          ref={statsScrollRef}
          data-view-scroll-root
          onScroll={syncStatsScrollEdges}
          role="tabpanel"
          aria-label="数据统计"
          className="leader-report-scroll relative z-10 min-h-0 flex-1 overflow-y-auto overscroll-y-contain no-scrollbar"
        >
          <div className="px-[var(--tm-report-page-inline)] pt-1">
            <StudentTermSelector
              value={selectedTerm}
              options={termOptions}
              onChange={onSelectedTermChange}
              ariaLabel="选择全校期末报告学期"
              variant="sunlit-bar"
              pickerThemeVariables={reportRootStyle}
            />
          </div>

          <div className="space-y-[var(--tm-space-3)] px-[var(--tm-report-page-inline)] pt-1">
            {!effectiveHasStatsData ? (
              <div className="py-16" data-term-report-stats-empty="">
                <MobileEmptyState
                  imageSrc={ASSETS.DEFAULT_STATE.WORRIED_CLIPBOARD}
                  title="暂无期末报告"
                />
              </div>
            ) : (
              <>
                {/* 1. 整体统计块：1+2 对称漏斗（顶部报告生成率通栏 + 下排审核率/查看率双微片） */}
                <section className="leader-report-card" aria-label="期末报告整体统计">
                  <OverviewGenerateBannerTile
                    percent={overview.generateRatePercent}
                    generatedCount={overview.generatedReportCount}
                    totalStudents={overview.totalActiveCount}
                  />
                  <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                    <OverviewMetricTile
                      label="报告审核率"
                      percent={overview.confirmRatePercent}
                      fraction={`${overview.confirmedCount}/${overview.generatedReportCount}`}
                      tone="gold"
                    />
                    <OverviewMetricTile
                      label="报告查看率"
                      percent={overview.readRatePercent}
                      fraction={`${overview.readStudentCount}/${overview.generatedReportCount}`}
                      tone="sky"
                    />
                  </div>
                </section>

                {grades.length === 0 ? (
                  <MobileEmptyState
                    imageSrc={ASSETS.DEFAULT_STATE.WORRIED_CLIPBOARD}
                    title="暂无年级统计数据"
                    className="py-12"
                  />
                ) : (
                  <>
                    {/* 学校版与个人版统一：外层按年级展示三项柱图，点「查看明细」下钻到各班 */}
                    <section className="leader-report-card" aria-label="报告生成率">
                      <div className="mb-1 flex items-center justify-between gap-3">
                        <h2 className="leader-report-section-title">报告生成率</h2>
                        <ReportSectionAction
                          label="查看明细"
                          onClick={() => setShowGenerateDetailSheet(true)}
                        />
                      </div>
                      <SchoolTermReportRateChart
                        items={gradeGenerateBars}
                        rateLabel="生成率"
                        countLabel="已生成"
                        countUnit="人"
                        ariaLabel="报告生成率图表"
                        tooltipEnabled={!showGenerateDetailSheet}
                        onSelectItem={setSelectedGenerateGradeLevel}
                      />
                    </section>

                    {/* 3. 报告审核率（已审核份数 ÷ 报告生成数） */}
                    <section className="leader-report-card" aria-label="报告审核率">
                      <div className="mb-1 flex items-center justify-between gap-3">
                        <h2 className="leader-report-section-title">报告审核率</h2>
                        <ReportSectionAction
                          label="查看明细"
                          onClick={() => setShowAuditDetailSheet(true)}
                        />
                      </div>
                      <SchoolTermReportRateChart
                        items={gradeAuditBars}
                        rateLabel="审核率"
                        countLabel="已审核"
                        ariaLabel="报告审核率图表"
                        tooltipEnabled={!showAuditDetailSheet}
                        onSelectItem={setSelectedAuditGradeLevel}
                      />
                    </section>

                    {/* 4. 报告查看率（已查看份数 ÷ 报告生成数） */}
                    <section className="leader-report-card" aria-label="报告查看率">
                      <div className="mb-1 flex items-center justify-between gap-3">
                        <h2 className="leader-report-section-title">报告查看率</h2>
                        <ReportSectionAction
                          label="查看明细"
                          onClick={() => setShowReadDetailSheet(true)}
                        />
                      </div>
                      <SchoolTermReportRateChart
                        items={gradeReadBars}
                        rateLabel="查看率"
                        countLabel="已查看"
                        ariaLabel="报告查看率图表"
                        tooltipEnabled={!showReadDetailSheet}
                        onSelectItem={setSelectedReadGradeLevel}
                      />
                    </section>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* 生成率明细弹窗：覆盖全年级所有班级（全员生成 / 部分学生生成 / 整班 0 生成） */}
      <MobileBottomSheet
        open={Boolean(showGenerateDetailSheet && selectedGenerateGrade)}
        title="生成率明细"
        onClose={() => setShowGenerateDetailSheet(false)}
        showHandle={false}
        contentInset="none"
        flushContentBottom
        sheetClassName="tm-gold-sheet leader-report-sheet"
        themeVariables={reportRootStyle}
        header={(
          <MobileSunlitSheetHeader
            title="生成率明细"
            subtitle={activeTermLabel ? `统计学期：${activeTermLabel}` : undefined}
            onClose={() => setShowGenerateDetailSheet(false)}
          />
        )}
      >
        {selectedGenerateGrade && (
          <>
            <div className="leader-report-sheet-filters sticky top-0 z-10 no-scrollbar" role="tablist" aria-label="选择年级">
              {grades.map(grade => {
                const selected = selectedGenerateGrade.gradeLevel === grade.gradeLevel;
                return (
                  <button
                    key={grade.gradeLevel}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setSelectedGenerateGradeLevel(grade.gradeLevel)}
                    className={`leader-report-pill ${selected ? 'is-selected' : ''}`}
                  >
                    <span>{grade.gradeLevel}</span>
                  </button>
                );
              })}
            </div>
            <div className="tm-bottom-action-safe-area px-5 pt-3">
              <div className="mb-1 flex items-center justify-between">
                <div className="text-[length:var(--tm-font-size-card-title)] font-semibold text-[var(--tm-text-primary)]">
                  {selectedGenerateGrade.gradeLevel}班级生成率
                </div>
                <div className="text-right">
                  <span className={`tm-numeral text-xl font-bold leading-none ${getTermReportRateTextClass(selectedGenerateGrade.generateRatePercent)}`}>
                    {selectedGenerateGrade.generateRatePercent}%
                  </span>
                </div>
              </div>
              <SchoolTermReportRateChart
                items={generateDetailClassBars}
                rateLabel="生成率"
                countLabel="已生成"
                countUnit="人"
                ariaLabel={`${selectedGenerateGrade.gradeLevel}班级生成率图表`}
                compact
              />
            </div>
          </>
        )}
      </MobileBottomSheet>

      {/* 审核率明细弹窗：覆盖全年级所有班级，未生成班级保留在图表中直接标注「未生成」 */}
      <MobileBottomSheet
        open={Boolean(showAuditDetailSheet && selectedAuditGrade)}
        title="审核率明细"
        onClose={() => setShowAuditDetailSheet(false)}
        showHandle={false}
        contentInset="none"
        flushContentBottom
        sheetClassName="tm-gold-sheet leader-report-sheet"
        themeVariables={reportRootStyle}
        header={(
          <MobileSunlitSheetHeader
            title="审核率明细"
            subtitle={activeTermLabel ? `统计学期：${activeTermLabel}` : undefined}
            onClose={() => setShowAuditDetailSheet(false)}
          />
        )}
      >
        {selectedAuditGrade && (
          <>
            <div className="leader-report-sheet-filters sticky top-0 z-10 no-scrollbar" role="tablist" aria-label="选择年级">
              {grades.map(grade => {
                const selected = selectedAuditGrade.gradeLevel === grade.gradeLevel;
                return (
                  <button
                    key={grade.gradeLevel}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setSelectedAuditGradeLevel(grade.gradeLevel)}
                    className={`leader-report-pill ${selected ? 'is-selected' : ''}`}
                  >
                    <span>{grade.gradeLevel}</span>
                  </button>
                );
              })}
            </div>
            <div className="tm-bottom-action-safe-area px-5 pt-3">
              <div className="mb-1 flex items-center justify-between">
                <div className="text-[length:var(--tm-font-size-card-title)] font-semibold text-[var(--tm-text-primary)]">
                  {selectedAuditGrade.gradeLevel}班级审核率
                </div>
                <div className="text-right">
                  {selectedAuditGrade.generatedReportCount <= 0 ? (
                    <span className="text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-tertiary)]">
                      未生成
                    </span>
                  ) : (
                    <span className={`tm-numeral text-xl font-bold leading-none ${getTermReportRateTextClass(selectedAuditGrade.confirmRatePercent)}`}>
                      {selectedAuditGrade.confirmRatePercent}%
                    </span>
                  )}
                </div>
              </div>
              <SchoolTermReportRateChart
                items={auditDetailClassBars}
                rateLabel="审核率"
                countLabel="已审核"
                ariaLabel={`${selectedAuditGrade.gradeLevel}班级审核率图表`}
                compact
              />
            </div>
          </>
        )}
      </MobileBottomSheet>

      {/* 查看率明细弹窗：覆盖全年级所有班级，未生成班级保留在图表中直接标注「未生成」 */}
      <MobileBottomSheet
        open={Boolean(showReadDetailSheet && selectedReadGrade)}
        title="查看率明细"
        onClose={() => setShowReadDetailSheet(false)}
        showHandle={false}
        contentInset="none"
        flushContentBottom
        sheetClassName="tm-gold-sheet leader-report-sheet"
        themeVariables={reportRootStyle}
        header={(
          <MobileSunlitSheetHeader
            title="查看率明细"
            subtitle={activeTermLabel ? `统计学期：${activeTermLabel}` : undefined}
            onClose={() => setShowReadDetailSheet(false)}
          />
        )}
      >
        {selectedReadGrade && (
          <>
            <div className="leader-report-sheet-filters sticky top-0 z-10 no-scrollbar" role="tablist" aria-label="选择年级">
              {grades.map(grade => {
                const selected = selectedReadGrade.gradeLevel === grade.gradeLevel;
                return (
                  <button
                    key={grade.gradeLevel}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setSelectedReadGradeLevel(grade.gradeLevel)}
                    className={`leader-report-pill ${selected ? 'is-selected' : ''}`}
                  >
                    <span>{grade.gradeLevel}</span>
                  </button>
                );
              })}
            </div>
            <div className="tm-bottom-action-safe-area px-5 pt-3">
              <div className="mb-1 flex items-center justify-between">
                <div className="text-[length:var(--tm-font-size-card-title)] font-semibold text-[var(--tm-text-primary)]">
                  {selectedReadGrade.gradeLevel}班级查看率
                </div>
                <div className="text-right">
                  {selectedReadGrade.generatedReportCount <= 0 ? (
                    <span className="text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-tertiary)]">
                      未生成
                    </span>
                  ) : (
                    <span className={`tm-numeral text-xl font-bold leading-none ${getTermReportRateTextClass(selectedReadGrade.readRatePercent)}`}>
                      {selectedReadGrade.readRatePercent}%
                    </span>
                  )}
                </div>
              </div>
              <SchoolTermReportRateChart
                items={readDetailClassBars}
                rateLabel="查看率"
                countLabel="已查看"
                ariaLabel={`${selectedReadGrade.gradeLevel}班级查看率图表`}
                compact
              />
            </div>
          </>
        )}
      </MobileBottomSheet>
    </div>
  );
};

export default SchoolTermReportOverviewView;
