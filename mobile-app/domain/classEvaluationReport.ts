import {
  getClassEvaluationScoreChange,
  type ClassEvaluationRecord,
} from "./classEvaluationAssistantV2.ts";
import type { ClassLeaderboardSettlementCycle } from "./teacherSpaceAccess";

export type ClassReportPeriodType = "day" | "week" | "month" | "term";
export type ClassReportDirection = "negative" | "positive";
export type ClassReportRankingBasis = "assessed" | "net_flow";
export type ClassReportTrendMetric = "averageScore" | "deduction";
export interface ClassReportPeriod {
  id: string;
  type: ClassReportPeriodType;
  startDate: string;
  endDate: string;
  label: string;
  schoolYear?: number;
}
export interface ClassReportClass {
  id: string;
  name: string;
  gradeId: string;
  gradeName: string;
}

/** 班评报表2.0统一展示“一年级1班”格式，剥离小/初/高学段前缀与届别写法。 */
export function formatClassReportClassName(
  classInfo?: Pick<ClassReportClass, "name" | "gradeName">,
  fallbackId = "",
) {
  const raw = (classInfo?.name ?? fallbackId).trim();
  const gradeName = classInfo?.gradeName?.trim() ?? "";
  if (gradeName) {
    if (raw.startsWith(gradeName)) return raw;
    const afterPrefix = raw.replace(
      /^(?:小学|初中|高中|幼小|九年一贯制?|小|初|高)\s*[·・\-/／\s]*/,
      "",
    );
    if (afterPrefix.startsWith(gradeName)) return afterPrefix;
    const classSuffix = afterPrefix.match(
      /(?:\d+|[一二三四五六七八九十]+)班$/,
    )?.[0];
    if (classSuffix) return `${gradeName}${classSuffix}`;
  }
  return raw
    .replace(/^(?:小学|初中|高中|幼小|九年一贯制?)\s*[·・\-/／\s]*/, "")
    .replace(/^[小初高](?=[一二三四五六七八九十]+年级)/, "");
}
export interface ClassReportScoreRule {
  dimension: string;
  baseScore: number;
  minScore: number;
  maxScore: number;
}
export interface ClassReportIndicator {
  id: string;
  name: string;
  amount: number;
  recordCount: number;
  classIds: string[];
  children: ClassReportIndicator[];
}

const round = (value: number) =>
  Math.round((value + Number.EPSILON) * 100) / 100;
const parseDate = (value: string) => new Date(`${value}T12:00:00`);
const dateKey = (value: Date) =>
  `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
export const shiftReportDate = (value: string, days: number) => {
  const date = parseDate(value);
  date.setDate(date.getDate() + days);
  return dateKey(date);
};

export function getClassReportPeriod(
  type: ClassReportPeriodType,
  date: string,
): ClassReportPeriod {
  const day = parseDate(date);
  let startDate = date;
  let endDate = date;
  let schoolYear: number | undefined;
  let termLabel = "";
  if (type === "week") {
    startDate = shiftReportDate(date, -((day.getDay() + 6) % 7));
    endDate = shiftReportDate(startDate, 6);
  }
  if (type === "month") {
    startDate = dateKey(new Date(day.getFullYear(), day.getMonth(), 1));
    endDate = dateKey(new Date(day.getFullYear(), day.getMonth() + 1, 0));
  }
  if (type === "term") {
    const year = day.getFullYear();
    const month = day.getMonth() + 1;
    if (month >= 9) {
      schoolYear = year;
      startDate = `${year}-09-01`;
      endDate = `${year + 1}-01-31`;
      termLabel = `${year}-${year + 1}学年第一学期`;
    } else if (month === 1) {
      schoolYear = year - 1;
      startDate = `${year - 1}-09-01`;
      endDate = `${year}-01-31`;
      termLabel = `${year - 1}-${year}学年第一学期`;
    } else {
      schoolYear = year - 1;
      startDate = `${year}-02-01`;
      endDate = `${year}-08-31`;
      termLabel = `${year - 1}-${year}学年第二学期`;
    }
  }
  const labels = {
    day: `${date.replaceAll("-", ".")} 周${"日一二三四五六"[day.getDay()]}`,
    week: `${startDate.replaceAll("-", ".")}–${endDate.slice(5).replace("-", ".")}`,
    month: `${day.getFullYear()}年${day.getMonth() + 1}月`,
    term: termLabel,
  };
  return {
    id: startDate,
    type,
    startDate,
    endDate,
    label: labels[type],
    ...(schoolYear !== undefined ? { schoolYear } : {}),
  };
}

export function getClassReportPeriods(
  type: ClassReportPeriodType,
  firstDate: string,
  today: string,
) {
  const periods: ClassReportPeriod[] = [];
  let period = getClassReportPeriod(type, firstDate);
  while (period.startDate <= today) {
    periods.push(period);
    period = getClassReportPeriod(type, shiftReportDate(period.endDate, 1));
  }
  return periods;
}

export function filterClassReportRecords(
  records: readonly ClassEvaluationRecord[],
  period: ClassReportPeriod,
  classIds: readonly string[],
) {
  const allowedClasses = new Set(classIds);
  return records.filter(
    (record) =>
      record.date >= period.startDate &&
      record.date <= period.endDate &&
      allowedClasses.has(record.classId),
  );
}

export function getClassReportSummary(
  records: readonly ClassEvaluationRecord[],
) {
  const positive = records.filter(
    (record) => getClassEvaluationScoreChange(record) > 0,
  );
  const negative = records.filter(
    (record) => getClassEvaluationScoreChange(record) < 0,
  );
  return {
    positiveCount: positive.length,
    negativeCount: negative.length,
    addition: round(
      positive.reduce(
        (sum, record) => sum + getClassEvaluationScoreChange(record),
        0,
      ),
    ),
    deduction: round(
      negative.reduce(
        (sum, record) => sum - getClassEvaluationScoreChange(record),
        0,
      ),
    ),
  };
}

export interface ClassReportOverview {
  totalCount: number;
  positiveCount: number;
  negativeCount: number;
  addition: number;
  deduction: number;
  evaluatedClassCount: number;
  totalClassCount: number;
  coverageRate: number;
  positiveClassCount: number;
  negativeClassCount: number;
  positiveRatio: number;
  negativeRatio: number;
  totalDelta: number | null;
  positiveDelta: number | null;
  negativeDelta: number | null;
}

export function getClassReportOverview(
  records: readonly ClassEvaluationRecord[],
  totalClassCount: number,
  previousRecords?: readonly ClassEvaluationRecord[] | null,
): ClassReportOverview {
  const summary = getClassReportSummary(records);
  const totalCount = summary.positiveCount + summary.negativeCount;
  const evaluatedClasses = new Set<string>();
  const positiveClasses = new Set<string>();
  const negativeClasses = new Set<string>();
  for (const record of records) {
    const score = getClassEvaluationScoreChange(record);
    if (score === 0) continue;
    evaluatedClasses.add(record.classId);
    if (score > 0) positiveClasses.add(record.classId);
    else negativeClasses.add(record.classId);
  }
  const coverageRate = totalClassCount > 0
    ? Math.round((evaluatedClasses.size / totalClassCount) * 100)
    : 0;
  const positiveRatio = totalCount > 0
    ? Math.round((summary.positiveCount / totalCount) * 100)
    : 0;
  const negativeRatio = totalCount > 0 ? 100 - positiveRatio : 0;
  const previousSummary = previousRecords ? getClassReportSummary(previousRecords) : null;
  const previousTotal = previousSummary
    ? previousSummary.positiveCount + previousSummary.negativeCount
    : null;
  return {
    totalCount,
    ...summary,
    evaluatedClassCount: evaluatedClasses.size,
    totalClassCount,
    coverageRate,
    positiveClassCount: positiveClasses.size,
    negativeClassCount: negativeClasses.size,
    positiveRatio,
    negativeRatio,
    totalDelta: previousTotal === null ? null : totalCount - previousTotal,
    positiveDelta: previousSummary === null ? null : summary.positiveCount - previousSummary.positiveCount,
    negativeDelta: previousSummary === null ? null : summary.negativeCount - previousSummary.negativeCount,
  };
}

/** 按完整指标路径聚合，避免同名三级事项合并。分值来自原始流水。 */
export function getClassReportIndicators(
  records: readonly ClassEvaluationRecord[],
  direction: ClassReportDirection,
) {
  const roots: ClassReportIndicator[] = [];
  for (const record of records) {
    const score = getClassEvaluationScoreChange(record);
    if (direction === "positive" ? score <= 0 : score >= 0) continue;
    let children = roots;
    record.indicatorPath.forEach((name, index) => {
      const id = JSON.stringify(record.indicatorPath.slice(0, index + 1));
      let node = children.find((item) => item.id === id);
      if (!node) {
        node = {
          id,
          name,
          amount: 0,
          recordCount: 0,
          classIds: [],
          children: [],
        };
        children.push(node);
      }
      node.amount = round(node.amount + Math.abs(score));
      node.recordCount += 1;
      if (!node.classIds.includes(record.classId))
        node.classIds.push(record.classId);
      children = node.children;
    });
  }
  return roots;
}

export interface ClassReportRankingEntry extends ClassReportClass {
  score: number;
  assessedDeduction: number;
  rank: number;
}

export interface ClassReportEffectiveRanking {
  basis: ClassReportRankingBasis;
  items: ClassReportRankingEntry[];
}

/** 按口径格式化班级排行榜分值：净得分口径下正数显式带 + 号，考核总分直接展示数值（下限为负时原样带负号）。 */
export function formatClassReportScore(
  score: number,
  rankingBasis: ClassReportRankingBasis,
): string {
  if (rankingBasis === "net_flow" && score > 0) {
    return `+${score}`;
  }
  return String(score);
}

/**
 * 考核周期排行榜：
 * - 总分按各一级指标基础分与上下限截断后求和（月度从当月流水重算，不相加周得分）；
 * - 扣分全周期统一为本周期内实际待改进扣分合计（不被表扬抵消，也不受下限封顶），与下方待改进明细一致。
 */
export function getClassReportRanking(
  records: readonly ClassEvaluationRecord[],
  classes: readonly ClassReportClass[],
  rules: readonly ClassReportScoreRule[],
  period: ClassReportPeriod,
  assessmentCycle: ClassLeaderboardSettlementCycle,
): ClassReportRankingEntry[] {
  if (period.type !== assessmentCycle) return [];
  const periodRecords = filterClassReportRecords(
    records,
    period,
    classes.map((item) => item.id),
  );
  const ranked = classes
    .map((classInfo) => {
      const classRecords = periodRecords.filter(
        (record) => record.classId === classInfo.id,
      );
      let score = 0;
      for (const rule of rules) {
        const delta = classRecords
          .filter((record) => record.dimension === rule.dimension)
          .reduce(
            (sum, record) => sum + getClassEvaluationScoreChange(record),
            0,
          );
        const clamped = Math.max(
          rule.minScore,
          Math.min(rule.maxScore, rule.baseScore + delta),
        );
        score += clamped;
      }
      let rawDeduction = 0;
      for (const record of classRecords) {
        const delta = getClassEvaluationScoreChange(record);
        if (delta < 0) rawDeduction += -delta;
      }
      return {
        ...classInfo,
        score: round(score),
        assessedDeduction: round(rawDeduction),
        rank: 0,
      };
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.name.localeCompare(b.name, "zh-CN", { numeric: true }),
    );
  return ranked.map((item) => ({
    ...item,
    rank: ranked.findIndex((other) => other.score === item.score) + 1,
  }));
}

/** 非考核周期排行榜：按周期内原始评价流水的净得分（加分合计 − 扣分合计）排名，不受基础分与上下限截断。 */
export function getClassReportNetFlowRanking(
  records: readonly ClassEvaluationRecord[],
  classes: readonly ClassReportClass[],
  period: ClassReportPeriod,
): ClassReportRankingEntry[] {
  const periodRecords = filterClassReportRecords(
    records,
    period,
    classes.map((item) => item.id),
  );
  const ranked = classes
    .map((classInfo) => {
      const classRecords = periodRecords.filter(
        (record) => record.classId === classInfo.id,
      );
      let netScore = 0;
      let rawDeduction = 0;
      for (const record of classRecords) {
        const delta = getClassEvaluationScoreChange(record);
        netScore += delta;
        if (delta < 0) rawDeduction += -delta;
      }
      return {
        ...classInfo,
        score: round(netScore),
        assessedDeduction: round(rawDeduction),
        rank: 0,
      };
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.name.localeCompare(b.name, "zh-CN", { numeric: true }),
    );
  return ranked.map((item) => ({
    ...item,
    rank: ranked.findIndex((other) => other.score === item.score) + 1,
  }));
}

/** 全周期排行榜入口：等于学校考核周期时按考核得分，其余周期按原始流水净得分。 */
export function getClassReportEffectiveRanking(
  records: readonly ClassEvaluationRecord[],
  classes: readonly ClassReportClass[],
  rules: readonly ClassReportScoreRule[],
  period: ClassReportPeriod,
  assessmentCycle: ClassLeaderboardSettlementCycle,
): ClassReportEffectiveRanking {
  if (period.type === assessmentCycle) {
    return {
      basis: "assessed",
      items: getClassReportRanking(
        records,
        classes,
        rules,
        period,
        assessmentCycle,
      ),
    };
  }
  return {
    basis: "net_flow",
    items: getClassReportNetFlowRanking(records, classes, period),
  };
}

/** 扣分榜：按周期内扣分由高到低排序，保留真实同分名次，扣 0 分排在末尾。 */
export function sortClassReportRankingByDeduction(
  items: readonly ClassReportRankingEntry[],
): ClassReportRankingEntry[] {
  const sorted = [...items].sort(
    (a, b) =>
      b.assessedDeduction - a.assessedDeduction ||
      a.name.localeCompare(b.name, "zh-CN", { numeric: true }),
  );
  return sorted.map((item) => ({
    ...item,
    rank:
      sorted.findIndex(
        (other) => other.assessedDeduction === item.assessedDeduction,
      ) + 1,
  }));
}

export interface ClassReportTrendPoint {
  periodId: string;
  label: string;
  fullLabel: string;
  averageScore: number;
  deduction: number;
}

export interface ClassReportTrendAxisRange {
  minValue: number;
  maxValue: number;
  yAxisInterval: number;
}

const roundOne = (value: number) =>
  Math.round((value + Number.EPSILON) * 10) / 10;

const formatMonthDayShort = (date: string) => {
  const [, month, day] = date.split("-");
  return `${Number(month)}.${Number(day)}`;
};

/** 生成趋势图横轴紧凑标签，确保手机端 4 个周期单行完整可读。 */
export function formatClassReportTrendLabel(
  period: ClassReportPeriod,
  spansYears: boolean,
): string {
  if (period.type === "day") {
    return formatMonthDayShort(period.startDate);
  }
  if (period.type === "week") {
    return `${formatMonthDayShort(period.startDate)}-${formatMonthDayShort(period.endDate)}`;
  }
  if (period.type === "month") {
    const year = period.startDate.slice(2, 4);
    const month = Number(period.startDate.slice(5, 7));
    return spansYears ? `${year}.${month}月` : `${month}月`;
  }
  if (period.schoolYear !== undefined) {
    const startYear = String(period.schoolYear).slice(2);
    const endYear = String(period.schoolYear + 1).slice(2);
    const half = period.label.includes("第一学期") ? "上" : "下";
    return `${startYear}-${endYear}${half}`;
  }
  return period.label;
}

/**
 * 计算班级评价周期趋势：以当前选中周期为终点回溯最近最多 4 个有效周期，
 * 与班级排行榜共用同一口径（考核周期取考核得分与考核扣分，非考核周期取原始流水净得分与原始扣分）。
 */
export function getClassReportTrend(
  records: readonly ClassEvaluationRecord[],
  classes: readonly ClassReportClass[],
  rules: readonly ClassReportScoreRule[],
  periods: readonly ClassReportPeriod[],
  currentPeriodId: string,
  assessmentCycle: ClassLeaderboardSettlementCycle,
  maxPoints = 4,
): ClassReportTrendPoint[] {
  if (!periods.length) return [];
  const rawIndex = periods.findIndex((item) => item.id === currentPeriodId);
  const currentIndex = rawIndex >= 0 ? rawIndex : periods.length - 1;
  const windowPeriods = periods.slice(
    Math.max(0, currentIndex - Math.max(1, maxPoints) + 1),
    currentIndex + 1,
  );
  const spansYears =
    new Set(windowPeriods.map((item) => item.startDate.slice(0, 4))).size > 1;

  return windowPeriods.map((period) => {
    const { items } = getClassReportEffectiveRanking(
      records,
      classes,
      rules,
      period,
      assessmentCycle,
    );
    const totalScore = items.reduce((sum, item) => sum + item.score, 0);
    const totalDeduction = items.reduce(
      (sum, item) => sum + item.assessedDeduction,
      0,
    );
    return {
      periodId: period.id,
      label: formatClassReportTrendLabel(period, spansYears),
      fullLabel: period.label,
      averageScore: items.length > 0 ? roundOne(totalScore / items.length) : 0,
      deduction: round(totalDeduction),
    };
  });
}

const TREND_AXIS_SEGMENTS = 3;
const TREND_SCORE_STEPS = [0.5, 1, 2, 5, 10, 20, 25, 50, 100, 200, 500] as const;
const TREND_DEDUCTION_STEPS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000] as const;

/**
 * 为周期趋势折线图计算规整的 3 段 4 线纵轴刻度：
 * - 累计扣分固定从 0 起步，顶部预留呼吸余量；
 * - 平均得分自动聚焦波动区间，避免高分段小幅变化被压缩成直线，同时兼容非考核周期负分。
 */
export function getClassReportTrendAxisRange(
  values: readonly number[],
  metric: ClassReportTrendMetric,
): ClassReportTrendAxisRange {
  const finite = values.filter(Number.isFinite);
  if (!finite.length) {
    return { minValue: 0, maxValue: 15, yAxisInterval: 5 };
  }

  const lowest = Math.min(...finite);
  const highest = Math.max(...finite);

  if (metric === "deduction") {
    if (highest <= 0) {
      return { minValue: 0, maxValue: 15, yAxisInterval: 5 };
    }
    const targetTop = Math.max(highest * 1.12, highest + 0.5);
    const interval =
      TREND_DEDUCTION_STEPS.find(
        (step) => step * TREND_AXIS_SEGMENTS >= targetTop,
      ) ?? Math.ceil(targetTop / TREND_AXIS_SEGMENTS);
    return {
      minValue: 0,
      maxValue: round(interval * TREND_AXIS_SEGMENTS),
      yAxisInterval: interval,
    };
  }

  if (lowest === highest) {
    if (lowest === 0) {
      return { minValue: 0, maxValue: 15, yAxisInterval: 5 };
    }
    const step = Math.abs(lowest) >= 20 ? 2 : 1;
    let minValue = round(Math.floor((lowest - step) / step) * step);
    if (lowest > 0) minValue = Math.max(0, minValue);
    return {
      minValue,
      maxValue: round(minValue + step * TREND_AXIS_SEGMENTS),
      yAxisInterval: step,
    };
  }

  const headroom = Math.max((highest - lowest) * 0.12, 0.2);
  const requiredTop = highest + headroom;
  for (const step of TREND_SCORE_STEPS) {
    let minValue = round(Math.floor(lowest / step) * step);
    if (lowest >= 0) minValue = Math.max(0, minValue);
    if (lowest > 0 && minValue === lowest) {
      const shifted = round(minValue - step);
      if (shifted >= 0 && shifted + step * TREND_AXIS_SEGMENTS >= requiredTop) {
        minValue = shifted;
      }
    }
    const maxValue = round(minValue + step * TREND_AXIS_SEGMENTS);
    if (minValue <= lowest && maxValue >= requiredTop) {
      return { minValue, maxValue, yAxisInterval: step };
    }
  }

  const fallbackStep = Math.max(
    1,
    Math.ceil((requiredTop - lowest) / TREND_AXIS_SEGMENTS),
  );
  const minValue =
    lowest >= 0
      ? Math.max(0, Math.floor(lowest / fallbackStep) * fallbackStep)
      : Math.floor(lowest / fallbackStep) * fallbackStep;
  return {
    minValue,
    maxValue: round(minValue + fallbackStep * TREND_AXIS_SEGMENTS),
    yAxisInterval: fallbackStep,
  };
}
