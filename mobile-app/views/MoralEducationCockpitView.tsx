import React, {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import MobileFloatingExportButton from "../components/ui/MobileFloatingExportButton";
import MobileSunlitDatePickerSheet from "../components/ui/MobileSunlitDatePickerSheet";
import { localToday } from "../components/ui/mobileDatePickerModel";
import MobileBottomSheet from "../components/ui/MobileBottomSheet";
import MobileSunlitSheetHeader from "../components/ui/MobileSunlitSheetHeader";
import MobileToast from "../components/ui/MobileToast";
import PillSelectionControl from "../components/ui/PillSelectionControl";
import CompactSegmentedControl from "../components/ui/CompactSegmentedControl";
import { ImagePreview } from "../../components/media/ImageGallery";
import {
  classReportV2YellowVariables,
  teacherMobileYellowSheetVariables,
} from "../styles/teacherMobileYellowTheme";
import "../styles/teacherMobileGoldHeader.css";
import { teacherBrandCssVariables } from "../styles/teacherMobileTokens";
import type { TeacherSpaceOption } from "../domain/teacherSpaceAccess";
import { getClassEvaluationScoreChange } from "../domain/classEvaluationAssistantV2";
import {
  filterClassReportRecords,
  formatClassReportClassName,
  getClassReportEffectiveRanking,
  getClassReportIndicators,
  getClassReportOverview,
  getClassReportPeriod,
  getClassReportPeriods,
  getClassReportSummary,
  getClassReportTrend,
  sortClassReportRankingByDeduction,
  type ClassReportDirection,
  type ClassReportPeriodType,
  type ClassReportTrendMetric,
} from "../domain/classEvaluationReport";
import {
  DEFAULT_CLASS_REPORT_EXPORT_SECTIONS,
  type ClassReportExportPayload,
  type ClassReportExportSectionKey,
  type ClassReportExportSections,
} from "../domain/classEvaluationReportExport";
import {
  exportClassReportExcel,
  exportClassReportPdf,
} from "../utils/classEvaluationReportExport";
import ClassEvaluationOverviewCard from "../components/report/ClassEvaluationOverviewCard";
import ClassEvaluationRankingCard, {
  ClassEvaluationRankingModeToggle,
  ClassEvaluationRankingRows,
  type ClassEvaluationRankingDisplayMode,
} from "../components/report/ClassEvaluationRankingCard";
import ClassEvaluationTrendCard from "../components/report/ClassEvaluationTrendCard";
import ClassEvaluationDirectionTabs from "../components/report/ClassEvaluationDirectionTabs";
import ClassEvaluationIndicatorDetails from "../components/report/ClassEvaluationIndicatorDetails";
import ClassEvaluationDetailSheet from "../components/report/ClassEvaluationDetailSheet";
import ClassEvaluationExportSheet from "../components/report/ClassEvaluationExportSheet";
import ClassEvaluationRulesSheet from "../components/report/ClassEvaluationRulesSheet";
import { createClassEvaluationReportDemo } from "../data/classEvaluationReportDemo";
import "./MoralEducationCockpitView.css";

interface MoralEducationCockpitViewProps {
  onBack: () => void;
  currentSpace: TeacherSpaceOption;
}

const periodNames = { day: "日", week: "周", month: "月", term: "学期" };
const datePickerTitles = {
  day: "选择日期",
  week: "选择周",
  month: "选择月份",
  term: "选择学期",
};
const periodOptions: {
  value: ClassReportPeriodType;
  label: string;
  weight?: number;
}[] = [
  { value: "day", label: "按日", weight: 1 },
  { value: "week", label: "按周", weight: 1 },
  { value: "month", label: "按月", weight: 1 },
  { value: "term", label: "按学期", weight: 1.28 },
];
const directionTabs: { value: ClassReportDirection; label: string }[] = [
  { value: "positive", label: "表扬" },
  { value: "negative", label: "待改进" },
];
const touchClass =
  "flex min-h-11 min-w-11 items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]";
const CYCLE_BADGE_PATH =
  "M 8 0.5 H 42 A 7.5 7.5 0 0 1 42 15.5 H 29.2 C 27.5 15.5 26.4 17.6 25.5 18.2 C 25.2 18.4 24.8 18.4 24.5 18.2 C 23.6 17.6 22.5 15.5 20.8 15.5 H 8 A 7.5 7.5 0 0 1 8 0.5 Z";

const getElementVerticalScale = (element: HTMLElement, rect: DOMRect) => {
  if (element.offsetHeight <= 0) return 1;
  const ratio = rect.height / element.offsetHeight;
  return Number.isFinite(ratio) && ratio > 0.01 ? ratio : 1;
};

const getUnscaledVisualTop = (
  element: HTMLElement,
  rootRect: DOMRect,
  scale: number,
) => (element.getBoundingClientRect().top - rootRect.top) / scale;

const MoralEducationCockpitView: React.FC<MoralEducationCockpitViewProps> = ({
  onBack,
  currentSpace,
}) => {
  const reportPanelId = useId();
  const cycleBadgeSvgId = reportPanelId.replace(/[^a-zA-Z0-9_-]/g, "");
  const today = localToday();
  const assessmentCycle =
    currentSpace.classLeaderboardSettlementCycle ?? "week";
  const [periodType, setPeriodType] =
    useState<ClassReportPeriodType>(assessmentCycle);
  const [anchorDate, setAnchorDate] = useState(today);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [gradeId, setGradeId] = useState("all");
  const [direction, setDirection] = useState<ClassReportDirection>("negative");
  const [rankingDisplayMode, setRankingDisplayMode] =
    useState<ClassEvaluationRankingDisplayMode>("score");
  const [trendMetric, setTrendMetric] =
    useState<ClassReportTrendMetric>("averageScore");
  const [rankingOpen, setRankingOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<
    "excel" | "pdf" | null
  >(null);
  const [exportProgressText, setExportProgressText] = useState("");
  const [exportSections, setExportSections] =
    useState<ClassReportExportSections>(DEFAULT_CLASS_REPORT_EXPORT_SECTIONS);
  const [toastMessage, setToastMessage] = useState("");
  const toastTimerRef = useRef<number | null>(null);
  const [recordsOpen, setRecordsOpen] = useState(false);
  const [recordPath, setRecordPath] = useState<string | null>(null);
  const [preview, setPreview] = useState<{
    images: string[];
    index: number;
  } | null>(null);
  const [detailsPinned, setDetailsPinned] = useState(false);
  const [scrollLockToken, setScrollLockToken] = useState(0);
  const scrollRootRef = useRef<HTMLDivElement>(null);
  const detailsShellRef = useRef<HTMLElement>(null);
  const detailsPanelRef = useRef<HTMLDivElement>(null);
  const detailsAnchorRef = useRef<
    { mode: "pinned" } | { mode: "offset"; visualTop: number } | null
  >(null);

  const data = useMemo(
    () => createClassEvaluationReportDemo(currentSpace, today),
    [currentSpace, today],
  );
  const periods = useMemo(
    () => getClassReportPeriods(periodType, data.firstDate, today),
    [periodType, data.firstDate, today],
  );
  const period = getClassReportPeriod(periodType, anchorDate);
  const datePickerTitle = datePickerTitles[periodType];
  const periodLabel =
    period.type === "week" &&
    period.startDate.slice(0, 4) !== period.endDate.slice(0, 4)
      ? `${period.startDate.replaceAll("-", ".")}–${period.endDate.replaceAll("-", ".")}`
      : period.label;
  const compactTermLabel =
    period.schoolYear !== undefined
      ? `${String(period.schoolYear).slice(2)}-${String(period.schoolYear + 1).slice(2)}${period.label.includes("第一学期") ? "第一学期" : "第二学期"}`
      : period.label;
  const compactDateLabel = {
    day: period.startDate.replaceAll("-", "."),
    week: `${period.startDate.slice(5).replace("-", ".")}–${period.endDate.slice(5).replace("-", ".")}`,
    month: period.label,
    term: compactTermLabel,
  }[periodType];
  const periodIndex = periods.findIndex((item) => item.id === period.id);
  const grades = Array.from(
    new Map(
      data.classes.map((item) => [
        item.gradeId,
        { value: item.gradeId, label: item.gradeName },
      ]),
    ).values(),
  );
  const gradeClasses = useMemo(
    () =>
      data.classes.filter(
        (item) => gradeId === "all" || item.gradeId === gradeId,
      ),
    [data.classes, gradeId],
  );
  const records = useMemo(
    () =>
      filterClassReportRecords(
        data.records,
        period,
        gradeClasses.map((item) => item.id),
      ),
    [data.records, gradeClasses, period],
  );
  const summary = getClassReportSummary(records);
  const overview = getClassReportOverview(records, gradeClasses.length, null);
  const counts = {
    positive: summary.positiveCount,
    negative: summary.negativeCount,
  };

  const periodItems = useMemo(
    () =>
      periodOptions.map((item) => ({
        value: item.value,
        weight: item.weight,
        label:
          item.value === assessmentCycle ? (
            <span className="class-report-v2-period-item-label">
              <span>{item.label}</span>
              <span className="class-report-v2-cycle-badge">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 50 19"
                  className="class-report-v2-cycle-badge-svg"
                >
                  <defs>
                    <clipPath id={`${cycleBadgeSvgId}-cycle-clip`}>
                      <path d={CYCLE_BADGE_PATH} />
                    </clipPath>
                    <linearGradient
                      id={`${cycleBadgeSvgId}-cycle-bg`}
                      x1="0"
                      y1="0"
                      x2="1"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="var(--tm-gold-pill-active-text)"
                      />
                      <stop
                        offset="100%"
                        stopColor="var(--tm-gold-period-focus-ring)"
                      />
                    </linearGradient>
                    <linearGradient
                      id={`${cycleBadgeSvgId}-cycle-sheen`}
                      x1="0"
                      y1="0"
                      x2="1"
                      y2="0.2"
                    >
                      <stop
                        offset="0%"
                        stopColor="var(--tm-gold-header-fade-light)"
                        stopOpacity="0"
                      />
                      <stop
                        offset="42%"
                        stopColor="var(--tm-gold-header-fade)"
                        stopOpacity="0.4"
                      />
                      <stop
                        offset="54%"
                        stopColor="var(--tm-gold-header-fade-light)"
                        stopOpacity="0.82"
                      />
                      <stop
                        offset="68%"
                        stopColor="var(--tm-gold-header-end)"
                        stopOpacity="0.28"
                      />
                      <stop
                        offset="100%"
                        stopColor="var(--tm-gold-header-fade-light)"
                        stopOpacity="0"
                      />
                    </linearGradient>
                  </defs>
                  <path
                    d={CYCLE_BADGE_PATH}
                    fill={`url(#${cycleBadgeSvgId}-cycle-bg)`}
                  />
                  <g clipPath={`url(#${cycleBadgeSvgId}-cycle-clip)`}>
                    <rect
                      className="class-report-v2-cycle-badge-sheen-rect"
                      x="-24"
                      y="-2"
                      width="22"
                      height="24"
                      fill={`url(#${cycleBadgeSvgId}-cycle-sheen)`}
                    />
                  </g>
                  <path
                    d={CYCLE_BADGE_PATH}
                    fill="none"
                    stroke="var(--tm-gold-header-end)"
                    strokeOpacity="0.38"
                    strokeWidth="0.6"
                  />
                </svg>
                <span className="class-report-v2-cycle-badge-text">
                  考核方式
                </span>
              </span>
            </span>
          ) : (
            item.label
          ),
      })),
    [assessmentCycle, cycleBadgeSvgId],
  );

  const directionTabItems = directionTabs.map((item) => ({
    ...item,
    count: counts[item.value],
  }));
  const indicators = getClassReportIndicators(records, direction);
  const directionRecords = useMemo(
    () =>
      records.filter((record) =>
        direction === "positive"
          ? getClassEvaluationScoreChange(record) > 0
          : getClassEvaluationScoreChange(record) < 0,
      ),
    [direction, records],
  );
  const detailRecords = useMemo(
    () =>
      directionRecords.filter(
        (record) =>
          !recordPath || JSON.stringify(record.indicatorPath) === recordPath,
      ),
    [directionRecords, recordPath],
  );

  const effectiveRanking = useMemo(
    () =>
      getClassReportEffectiveRanking(
        data.records,
        gradeClasses,
        data.rules,
        period,
        assessmentCycle,
      ),
    [assessmentCycle, data.records, data.rules, gradeClasses, period],
  );
  const scoreRanking = useMemo(
    () =>
      effectiveRanking.items.map((item) => ({
        ...item,
        name: formatClassReportClassName(item, item.id),
        deduction: item.assessedDeduction,
      })),
    [effectiveRanking],
  );
  const deductionRanking = useMemo(
    () =>
      sortClassReportRankingByDeduction(effectiveRanking.items).map((item) => ({
        ...item,
        name: formatClassReportClassName(item, item.id),
        deduction: item.assessedDeduction,
      })),
    [effectiveRanking],
  );
  const displayedRanking =
    rankingDisplayMode === "deduction" ? deductionRanking : scoreRanking;
  const trendPoints = useMemo(
    () =>
      getClassReportTrend(
        data.records,
        gradeClasses,
        data.rules,
        periods,
        period.id,
        assessmentCycle,
      ),
    [
      assessmentCycle,
      data.records,
      data.rules,
      gradeClasses,
      period.id,
      periods,
    ],
  );
  const directionLabel = direction === "positive" ? "表扬" : "待改进";
  const scopeLabel =
    gradeId === "all"
      ? "全校"
      : grades.find((item) => item.value === gradeId)?.label;

  useEffect(() => {
    setPeriodType(assessmentCycle);
    setGradeId("all");
    detailsAnchorRef.current = null;
    if (detailsPanelRef.current) {
      detailsPanelRef.current.style.minHeight = "";
    }
    setRecordsOpen(false);
    setRankingOpen(false);
    setRulesOpen(false);
    setExportOpen(false);
    setRankingDisplayMode("score");
    setTrendMetric("averageScore");
    setPreview(null);
  }, [currentSpace.id, assessmentCycle]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = (message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage("");
      toastTimerRef.current = null;
    }, 2000);
  };

  const toggleExportSection = (key: ClassReportExportSectionKey) => {
    setExportSections((current) => ({ ...current, [key]: !current[key] }));
  };

  const buildExportPayload = (): ClassReportExportPayload => ({
    schoolName: currentSpace.title,
    period,
    periodLabel,
    scopeLabel: scopeLabel ?? "全校",
    exportDate: today,
    assessmentCycleLabel: periodNames[assessmentCycle],
    rankingBasis: effectiveRanking.basis,
    overview,
    ranking: scoreRanking.map((item) => ({
      rank: item.rank,
      gradeName: item.gradeName,
      className: item.name,
      score: item.score,
      deduction: item.deduction,
    })),
    records,
    classes: data.classes,
    dimensions: data.rules.map((rule) => rule.dimension),
    sections: exportSections,
  });

  const handleExportExcel = async () => {
    if (exportingFormat !== null) return;
    setExportingFormat("excel");
    setExportProgressText("");
    try {
      await exportClassReportExcel(buildExportPayload(), {
        onProgress: setExportProgressText,
      });
      setExportOpen(false);
      showToast("已导出 Excel 报表");
    } catch (error) {
      console.error("[班级评价报表] Excel 导出失败:", error);
      showToast("Excel 导出失败，请稍后重试");
    } finally {
      setExportingFormat(null);
      setExportProgressText("");
    }
  };

  const handleExportPdf = async () => {
    if (exportingFormat !== null) return;
    setExportingFormat("pdf");
    setExportProgressText("");
    try {
      await exportClassReportPdf(buildExportPayload(), {
        onProgress: setExportProgressText,
      });
      setExportOpen(false);
      showToast("已导出 PDF 报表");
    } catch (error) {
      console.error("[班级评价报表] PDF 导出失败:", error);
      showToast("PDF 导出失败，请稍后重试");
    } finally {
      setExportingFormat(null);
      setExportProgressText("");
    }
  };

  // 切换周期、日期、年级、表扬/待改进、一级指标或排序后，在浏览器绘制前按真实（未缩放）坐标同步锁定吸顶与视觉锚点，杜绝解除吸顶与跳动。
  // 注：真实安卓/iOS 微信小程序落地时，底层同步保留“明细面板常驻整屏保底高度”；
  // 若启用 Skyline 引擎，建议用 <scroll-view type="nested">（汇总三卡入 nested-scroll-header，明细入 nested-scroll-body）原生隔离高度变化；
  // 若走传统 WebView 引擎，则应在吸顶态冻结上方汇总区占位高度（或按固定行高预计算 ΔH 单次 setData 关闭动画同步 scrollTop），避免双线程异步测高闪跳。
  useLayoutEffect(() => {
    const anchor = detailsAnchorRef.current;
    if (!anchor) return;
    detailsAnchorRef.current = null;
    const root = scrollRootRef.current;
    const shell = detailsShellRef.current;
    const panel = detailsPanelRef.current;
    if (!root || !shell || !panel) return;
    const currentTop = root.scrollTop;
    const rootRect = root.getBoundingClientRect();
    const scale = getElementVerticalScale(root, rootRect);
    const shellOffsetTop =
      getUnscaledVisualTop(shell, rootRect, scale) + currentTop;
    const panelOffsetTop =
      getUnscaledVisualTop(panel, rootRect, scale) + currentTop;
    const targetTop =
      anchor.mode === "pinned"
        ? Math.ceil(shellOffsetTop)
        : Math.max(0, Math.round(shellOffsetTop - anchor.visualTop));
    const requiredMinHeight = Math.max(
      320,
      Math.ceil(targetTop + root.clientHeight - panelOffsetTop) + 2,
    );
    // 现代环境由纯 CSS calc(100cqh - 42px) 直接撑满；此处仅作不支持容器单位时的兜底补齐
    if (panel.offsetHeight < requiredMinHeight) {
      panel.style.minHeight = `${requiredMinHeight}px`;
    }
    root.scrollTop = targetTop;
    const afterRootRect = root.getBoundingClientRect();
    const afterScale = getElementVerticalScale(root, afterRootRect);
    const pinned =
      getUnscaledVisualTop(shell, afterRootRect, afterScale) <= 1;
    setDetailsPinned((current) => (current === pinned ? current : pinned));
  }, [direction, periodType, period.id, gradeId, scrollLockToken]);

  const captureDetailsAnchor = () => {
    const root = scrollRootRef.current;
    const shell = detailsShellRef.current;
    if (!root || !shell) return;
    const rootRect = root.getBoundingClientRect();
    const scale = getElementVerticalScale(root, rootRect);
    const visualTop = getUnscaledVisualTop(shell, rootRect, scale);
    // 仅当表扬/待改进板块已进入视口或处于吸顶状态时锚定其屏幕位置
    if (visualTop <= 1) {
      detailsAnchorRef.current = { mode: "pinned" };
    } else if (visualTop < root.clientHeight) {
      detailsAnchorRef.current = { mode: "offset", visualTop };
    } else {
      detailsAnchorRef.current = null;
      if (detailsPanelRef.current) {
        detailsPanelRef.current.style.minHeight = "";
      }
      return;
    }
    setScrollLockToken((token) => token + 1);
  };

  const handleDirectionChange = (nextDirection: ClassReportDirection) => {
    if (nextDirection === direction) return;
    captureDetailsAnchor();
    setDirection(nextDirection);
  };

  const handlePeriodTypeChange = (nextPeriodType: ClassReportPeriodType) => {
    if (nextPeriodType === periodType) return;
    captureDetailsAnchor();
    setPeriodType(nextPeriodType);
  };

  const handleGradeChange = (nextGradeId: string) => {
    if (nextGradeId === gradeId) return;
    captureDetailsAnchor();
    setGradeId(nextGradeId);
  };

  const selectDate = (date: string) => {
    const clamped =
      date < data.firstDate ? data.firstDate : date > today ? today : date;
    if (clamped === anchorDate) return;
    captureDetailsAnchor();
    setAnchorDate(clamped);
  };

  const movePeriod = (offset: number) => {
    const next = periods[periodIndex + offset];
    if (next) selectDate(next.startDate);
  };

  const openRecords = (path: string | null = null) => {
    setRecordPath(path);
    setRecordsOpen(true);
  };

  const parsedPath: string[] | null = recordPath ? JSON.parse(recordPath) : null;
  const detailTitle = parsedPath?.[2] ?? `${directionLabel}明细`;
  const detailSubtitle = parsedPath
    ? parsedPath.slice(0, 2).filter(Boolean).join(" · ")
    : undefined;

  return (
    <div
      className="tm-gold-header-screen class-report-v2-screen relative flex h-full min-h-0 flex-col overflow-hidden text-[var(--tm-text-primary)]"
      style={
        {
          ...teacherBrandCssVariables,
          ...classReportV2YellowVariables,
        } as React.CSSProperties
      }
    >
      <div
        className="class-report-v2-gradient tm-gold-header-surface"
        aria-hidden="true"
      />
      <div className="class-report-v2-hero z-40 shrink-0">
        <header
          className="relative flex h-11 items-center pl-4"
          style={{ paddingRight: "var(--mini-program-capsule-right-inset, 0px)" }}
        >
          <button
            type="button"
            onClick={onBack}
            aria-label="返回"
            className={`${touchClass} -ml-2 text-[var(--tm-text-primary)]`}
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <h1 className="pointer-events-none absolute inset-0 flex items-center justify-center text-[17px] font-semibold">
            班级评价报表
          </h1>
        </header>
        <div className="class-report-v2-filters">
          <CompactSegmentedControl
            className="teacher-mobile-gold-period class-report-v2-glass class-report-v2-period"
            value={periodType}
            items={periodItems}
            onChange={handlePeriodTypeChange}
            ariaLabel="统计周期"
            semantics="group"
            fullWidth
            density="compact"
            shape="pill"
            motion="sliding"
          />
          <div className="class-report-v2-date class-report-v2-glass">
            <button
              type="button"
              onClick={() => movePeriod(-1)}
              disabled={periodIndex <= 0}
              aria-label={`上一${periodNames[periodType]}`}
              className={`${touchClass} class-report-v2-date-step text-[var(--tm-gold-glass-muted-text)] disabled:opacity-30`}
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setCalendarOpen(true)}
              aria-label={`${datePickerTitle}，当前${periodLabel}`}
              aria-haspopup="dialog"
              className={`${touchClass} class-report-v2-date-label min-w-0 gap-1 font-semibold tabular-nums`}
            >
              <span>{compactDateLabel}</span>
              <ChevronDown
                aria-hidden="true"
                className="class-report-v2-date-caret h-3 w-3 shrink-0"
              />
            </button>
            <button
              type="button"
              onClick={() => movePeriod(1)}
              disabled={periodIndex === periods.length - 1}
              aria-label={`下一${periodNames[periodType]}`}
              className={`${touchClass} class-report-v2-date-step text-[var(--tm-gold-glass-muted-text)] disabled:opacity-30`}
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>
        <PillSelectionControl
          className="class-report-v2-grades"
          value={gradeId}
          items={[{ value: "all", label: "全校" }, ...grades]}
          onChange={handleGradeChange}
          ariaLabel="统计年级"
          semantics="tabs"
        />
      </div>

      <div className="class-report-v2-scroll-viewport relative z-10 min-h-0 flex-1">
        <div
          ref={scrollRootRef}
          data-view-scroll-root="true"
          onScroll={() => {
            const root = scrollRootRef.current;
            const shell = detailsShellRef.current;
            if (!root || !shell) return;
            const rootRect = root.getBoundingClientRect();
            const scale = getElementVerticalScale(root, rootRect);
            const pinned =
              getUnscaledVisualTop(shell, rootRect, scale) <= 1;
            setDetailsPinned((current) =>
              current === pinned ? current : pinned,
            );
          }}
          className="no-scrollbar h-full overflow-y-auto px-[var(--tm-report-page-inline)] pb-0 pt-0"
        >
          <div className="space-y-4 pt-1">
            <ClassEvaluationOverviewCard overview={overview} />
            <ClassEvaluationRankingCard
              items={displayedRanking.slice(0, 10)}
              cycleLabel={periodNames[assessmentCycle]}
              periodUnitLabel={periodNames[periodType]}
              rankingBasis={effectiveRanking.basis}
              displayMode={rankingDisplayMode}
              onDisplayModeChange={setRankingDisplayMode}
              onOpenDetail={() => setRankingOpen(true)}
              onOpenRules={() => setRulesOpen(true)}
            />
            <ClassEvaluationTrendCard
              points={trendPoints}
              metric={trendMetric}
              onMetricChange={setTrendMetric}
              periodType={periodType}
              rankingBasis={effectiveRanking.basis}
              optionKey={`${currentSpace.id}-${periodType}-${period.id}-${gradeId}`}
            />
            <section
              ref={detailsShellRef}
              className="class-report-v2-details-shell min-w-0"
            >
              <div
                className={`class-report-v2-details-sticky ${detailsPinned ? "is-pinned" : ""}`}
              >
                <ClassEvaluationDirectionTabs
                  value={direction}
                  items={directionTabItems}
                  onChange={handleDirectionChange}
                  panelId={reportPanelId}
                />
              </div>
              <div
                ref={detailsPanelRef}
                id={reportPanelId}
                role="tabpanel"
                aria-label={`${directionLabel}明细`}
                className="class-report-v2-direction-panel"
              >
                <ClassEvaluationIndicatorDetails
                  key={`${currentSpace.id}-${periodType}-${period.id}-${gradeId}-${direction}`}
                  indicators={indicators}
                  dimensions={data.rules.map((rule) => rule.dimension)}
                  classes={data.classes}
                  direction={direction}
                  directionLabel={directionLabel}
                  onOpenRecords={openRecords}
                  onBeforeFilterChange={captureDetailsAnchor}
                />
              </div>
            </section>
          </div>
        </div>
      </div>

      {periodType === "day" ? (
        <MobileSunlitDatePickerSheet
          sheetClassName="class-report-v2-sheet"
          open={calendarOpen}
          mode="single"
          title={datePickerTitle}
          value={anchorDate}
          min={data.firstDate}
          max={today}
          onConfirm={selectDate}
          onClose={() => setCalendarOpen(false)}
        />
      ) : (
        <MobileSunlitDatePickerSheet
          sheetClassName="class-report-v2-sheet"
          open={calendarOpen}
          mode={periodType}
          title={datePickerTitle}
          value={period.id}
          periods={periods.map((item) => ({ ...item, type: periodType }))}
          currentPeriodId={periods[periods.length - 1]?.id}
          onConfirm={selectDate}
          onClose={() => setCalendarOpen(false)}
        />
      )}

      <MobileBottomSheet
        sheetClassName="class-report-v2-sheet tm-gold-sheet"
        themeVariables={
          teacherMobileYellowSheetVariables as React.CSSProperties
        }
        showHandle={false}
        contentLayout="fill"
        contentInset="none"
        flushContentBottom
        open={rankingOpen}
        title="班级排行榜"
        header={
          <MobileSunlitSheetHeader
            title="班级排行榜"
            subtitle={`${period.label} · ${scopeLabel}${effectiveRanking.basis === "net_flow" ? " · 按净得分统计" : ""}`}
            onClose={() => setRankingOpen(false)}
          />
        }
        onClose={() => setRankingOpen(false)}
        size="tall"
      >
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="tm-gold-sheet-toolbar shrink-0">
            <ClassEvaluationRankingModeToggle
              value={rankingDisplayMode}
              rankingBasis={effectiveRanking.basis}
              onChange={setRankingDisplayMode}
              ariaLabel={`完整榜单切换${effectiveRanking.basis === "net_flow" ? "净得分" : "总分"}或扣分`}
            />
          </div>
          <div className="tm-gold-sheet-body tm-bottom-action-safe-area no-scrollbar min-h-0 flex-1 overflow-y-auto">
            <ClassEvaluationRankingRows
              items={displayedRanking}
              ariaLabel="完整班级排名"
              displayMode={rankingDisplayMode}
              rankingBasis={effectiveRanking.basis}
              density="sheet"
            />
          </div>
        </div>
      </MobileBottomSheet>

      <ClassEvaluationRulesSheet
        open={rulesOpen}
        onClose={() => setRulesOpen(false)}
      />

      <ClassEvaluationDetailSheet
        open={recordsOpen}
        resetKey={`${currentSpace.id}-${periodType}-${period.id}-${gradeId}-${direction}-${recordPath ?? ""}`}
        title={detailTitle}
        subtitle={detailSubtitle}
        records={detailRecords}
        classes={data.classes}
        outerGradeLocked={gradeId !== "all"}
        onPreviewImages={(images, index) => setPreview({ images, index })}
        onClose={() => {
          if (!preview) setRecordsOpen(false);
        }}
      />

      <MobileFloatingExportButton
        onClick={() => setExportOpen(true)}
        ariaLabel="导出班级评价报表"
        ariaHasPopup="dialog"
        className="class-report-v2-export-fab"
      />

      <ClassEvaluationExportSheet
        open={exportOpen}
        periodLabel={periodLabel}
        scopeLabel={scopeLabel ?? "全校"}
        sections={exportSections}
        exportingFormat={exportingFormat}
        exportProgressText={exportProgressText}
        onToggleSection={toggleExportSection}
        onExportExcel={handleExportExcel}
        onExportPdf={handleExportPdf}
        onClose={() => {
          if (exportingFormat === null) setExportOpen(false);
        }}
      />

      <MobileToast message={toastMessage} />

      {preview && (
        <ImagePreview
          portalRootId="teacher-mobile-overlay-root"
          images={preview.images}
          initialIndex={preview.index}
          onClose={() => setPreview(null)}
        />
      )}
    </div>
  );
};

export default MoralEducationCockpitView;
