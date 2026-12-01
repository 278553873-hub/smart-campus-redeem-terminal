import React, { useId, useMemo } from "react";
import {
  getClassReportTrendAxisRange,
  type ClassReportPeriodType,
  type ClassReportRankingBasis,
  type ClassReportTrendMetric,
  type ClassReportTrendPoint,
} from "../../domain/classEvaluationReport";
import CompactSegmentedControl from "../ui/CompactSegmentedControl";
import {
  TeacherReportLineChart,
  type TeacherReportLineSeries,
} from "./TeacherReportChart";

interface ClassEvaluationTrendCardProps {
  points: ReadonlyArray<ClassReportTrendPoint>;
  metric: ClassReportTrendMetric;
  onMetricChange: (value: ClassReportTrendMetric) => void;
  periodType: ClassReportPeriodType;
  rankingBasis: ClassReportRankingBasis;
  optionKey: string;
}

const PERIOD_UNIT_NAMES: Record<ClassReportPeriodType, string> = {
  day: "日",
  week: "周",
  month: "月",
  term: "学期",
};

const ClassEvaluationTrendCard: React.FC<ClassEvaluationTrendCardProps> = ({
  points,
  metric,
  onMetricChange,
  periodType,
  rankingBasis,
  optionKey,
}) => {
  const titleId = useId();
  const isScore = metric === "averageScore";
  const scoreMetricLabel =
    rankingBasis === "assessed" ? "平均得分" : "平均净得分";
  const metricOptions: ReadonlyArray<{
    value: ClassReportTrendMetric;
    label: string;
  }> = [
    { value: "averageScore", label: scoreMetricLabel },
    { value: "deduction", label: "累计扣分" },
  ];
  const seriesLabel = isScore ? scoreMetricLabel : "累计扣分";

  const { categories, series, axisRange, summaryText } = useMemo(() => {
    const values = points.map((item) =>
      isScore ? item.averageScore : item.deduction,
    );
    const categoriesList = points.map((item) => item.label);
    const lineSeries: TeacherReportLineSeries[] = points.length
      ? [
          {
            name: seriesLabel,
            values,
            color: isScore ? "reward" : "negative",
          },
        ]
      : [];
    return {
      categories: categoriesList,
      series: lineSeries,
      axisRange: getClassReportTrendAxisRange(values, metric),
      summaryText: points
        .map(
          (item, index) => `${item.fullLabel} ${values[index]}分`,
        )
        .join("，"),
    };
  }, [isScore, metric, points, seriesLabel]);

  return (
    <section
      aria-labelledby={titleId}
      className="class-report-v2-card class-report-v2-trend-card"
    >
      <div className="class-report-v2-card-header class-report-v2-trend-header">
        <h2 id={titleId} className="class-report-v2-section-title">
          周期趋势
        </h2>
        <CompactSegmentedControl<ClassReportTrendMetric>
          className="class-report-v2-rank-mode-toggle class-report-v2-trend-toggle"
          value={metric}
          items={metricOptions}
          onChange={onMetricChange}
          ariaLabel="周期趋势指标"
          semantics="tabs"
          density="small"
          shape="pill"
          motion="sliding"
        />
      </div>

      {points.length > 0 ? (
        <TeacherReportLineChart
          ariaLabel={`按${PERIOD_UNIT_NAMES[periodType]}${seriesLabel}趋势：${summaryText}`}
          className={`class-report-v2-trend-plot ${
            isScore
              ? "class-report-v2-trend-plot--score"
              : "class-report-v2-trend-plot--deduction"
          }`}
          categories={categories}
          series={series}
          optionKey={`${optionKey}-${metric}`}
          valueLabelSuffix="分"
          smooth={false}
          preventEdgeLabelClip
          minValue={axisRange.minValue}
          maxValue={axisRange.maxValue}
          yAxisInterval={axisRange.yAxisInterval}
        />
      ) : (
        <p className="class-report-v2-trend-empty" role="status">
          当前范围暂无趋势数据
        </p>
      )}
    </section>
  );
};

export default ClassEvaluationTrendCard;
