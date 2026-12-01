import assert from "node:assert/strict";
import {
  filterClassReportRecords,
  formatClassReportClassName,
  formatClassReportScore,
  getClassReportEffectiveRanking,
  getClassReportIndicators,
  getClassReportNetFlowRanking,
  getClassReportOverview,
  getClassReportPeriod,
  getClassReportPeriods,
  getClassReportRanking,
  getClassReportSummary,
  getClassReportTrend,
  getClassReportTrendAxisRange,
  sortClassReportRankingByDeduction,
} from "./classEvaluationReport.ts";

const classes = [
  { id: "a", name: "一班", gradeId: "g1" },
  { id: "b", name: "二班", gradeId: "g1" },
];
const rules = ["A", "B"].map((dimension) => ({
  dimension,
  baseScore: 5,
  minScore: 0,
  maxScore: 10,
}));
const record = (id, date, dimension, scoreChange) => ({
  id,
  date,
  classId: "a",
  dimension,
  indicatorPath: [dimension, "常规", "同名事项"],
  scoreChange,
  deduction: 0,
});
const records = [
  record("1", "2026-11-23", "A", -5),
  record("2", "2026-11-24", "A", -2),
  record("3", "2026-11-23", "B", 5),
  record("4", "2026-11-24", "B", 3),
];
const week = getClassReportPeriod("week", "2026-11-24");
const day = getClassReportPeriod("day", "2026-11-24");
const daily = filterClassReportRecords(records, day, ["a"]);
assert.deepEqual(getClassReportSummary(daily), {
  positiveCount: 1,
  negativeCount: 1,
  addition: 3,
  deduction: 2,
});
assert.equal(
  getClassReportRanking(records, classes, rules, week, "week")[0].score,
  10,
);
assert.deepEqual(
  getClassReportRanking(records, classes, rules, week, "week").map(
    (item) => item.rank,
  ),
  [1, 1],
);
assert.deepEqual(
  getClassReportRanking(
    [
      record("d1", "2026-11-23", "A", -3),
      record("d2", "2026-11-23", "A", 1),
      record("d3", "2026-11-24", "B", -25),
    ],
    classes,
    ["A", "B", "C", "D"].map((dimension) => ({
      dimension,
      baseScore: 20,
      minScore: 0,
      maxScore: 20,
    })),
    week,
    "week",
  ).map((item) => ({
    id: item.id,
    score: item.score,
    assessedDeduction: item.assessedDeduction,
  })),
  [
    { id: "b", score: 80, assessedDeduction: 0 },
    // 总分：A(20-3+1=18) + B(触底0) + C(20) + D(20) = 58；扣分全周期统一为实际待改进扣分合计 3 + 25 = 28
    { id: "a", score: 58, assessedDeduction: 28 },
  ],
);
assert.equal(formatClassReportScore(98.4, "assessed"), "98.4");
assert.equal(formatClassReportScore(-5, "assessed"), "-5");
assert.equal(formatClassReportScore(1.2, "net_flow"), "+1.2");
assert.equal(formatClassReportScore(0, "net_flow"), "0");
assert.equal(formatClassReportScore(-1.9, "net_flow"), "-1.9");
assert.deepEqual(
  getClassReportRanking(records, classes, rules, day, "week"),
  [],
);
assert.deepEqual(
  getClassReportRanking(records, classes, rules, week, "month"),
  [],
);
assert.equal(
  getClassReportRanking(
    records,
    classes,
    rules,
    getClassReportPeriod("month", "2026-11-24"),
    "month",
  )[0].score,
  10,
);
assert.deepEqual(
  getClassReportSummary([
    { ...records[0], scoreChange: undefined, deduction: 2 },
  ]),
  { positiveCount: 0, negativeCount: 1, addition: 0, deduction: 2 },
);
assert.equal(getClassReportIndicators(records, "negative")[0].amount, 7);
assert.equal(getClassReportIndicators(records, "positive")[0].amount, 8);
const sameNames = getClassReportIndicators(
  [...records, record("5", "2026-11-24", "B", -1)],
  "negative",
);
assert.equal(sameNames.length, 2);
assert.notEqual(
  sameNames[0].children[0].children[0].id,
  sameNames[1].children[0].children[0].id,
);
assert.deepEqual(
  getClassReportSummary(filterClassReportRecords(records, day, ["b"])),
  { positiveCount: 0, negativeCount: 0, addition: 0, deduction: 0 },
);
const crossMonth = getClassReportPeriod("week", "2026-11-01");
assert.equal(crossMonth.startDate, "2026-10-26");
assert.equal(crossMonth.endDate, "2026-11-01");
assert.equal(getClassReportPeriod("month", "2024-02-15").endDate, "2024-02-29");
const months = getClassReportPeriods("month", "2026-10-01", "2026-11-26");
assert.deepEqual(
  months.map((item) => item.id),
  ["2026-10-01", "2026-11-01"],
);
const terms = getClassReportPeriods("term", "2025-11-01", "2026-11-27");
assert.deepEqual(
  terms.map((item) => ({
    id: item.id,
    label: item.label,
    schoolYear: item.schoolYear,
  })),
  [
    { id: "2025-09-01", label: "2025-2026学年第一学期", schoolYear: 2025 },
    { id: "2026-02-01", label: "2025-2026学年第二学期", schoolYear: 2025 },
    { id: "2026-09-01", label: "2026-2027学年第一学期", schoolYear: 2026 },
  ],
);
assert.equal(
  getClassReportPeriod("term", "2027-01-15").label,
  "2026-2027学年第一学期",
);
const crossMonthRecords = [
  record("6", "2026-10-31", "A", -1),
  record("7", "2026-11-01", "A", -2),
];
assert.equal(
  getClassReportSummary(
    filterClassReportRecords(
      crossMonthRecords,
      getClassReportPeriod("month", "2026-11-01"),
      ["a"],
    ),
  ).deduction,
  2,
);
console.log(
  "班评日周月统计、上下限后流水、同名指标、同分排名与跨月归属检查通过",
);

// 班级名单按完整指标路径去重，并与进入明细的记录范围一致。
const multiClass = getClassReportIndicators(
  [...records, { ...records[1], id: "other-class", classId: "b" }],
  "negative",
);
const leaf = multiClass[0].children[0].children[0];
assert.deepEqual(leaf.classIds, ["a", "b"]);
assert.equal(leaf.recordCount, 3);
assert.equal(leaf.amount, 9);
assert.deepEqual(multiClass[0].classIds, ["a", "b"]);

const overview = getClassReportOverview(records, 2, daily);
assert.deepEqual(overview, {
  totalCount: 4,
  positiveCount: 2,
  negativeCount: 2,
  addition: 8,
  deduction: 7,
  evaluatedClassCount: 1,
  totalClassCount: 2,
  coverageRate: 50,
  positiveClassCount: 1,
  negativeClassCount: 1,
  positiveRatio: 50,
  negativeRatio: 50,
  totalDelta: 2,
  positiveDelta: 1,
  negativeDelta: 1,
});
assert.equal(getClassReportOverview(records, 2, null).totalDelta, null);
assert.equal(
  formatClassReportClassName({ name: "小一年级1班", gradeName: "一年级" }),
  "一年级1班",
);
assert.equal(
  formatClassReportClassName({ name: "初七年级2班", gradeName: "七年级" }),
  "七年级2班",
);
assert.equal(
  formatClassReportClassName({ name: "小2025级3班", gradeName: "一年级" }),
  "一年级3班",
);
assert.equal(
  formatClassReportClassName({ name: "高一4班", gradeName: "高一" }),
  "高一4班",
);

// 非考核周期（按日/按月/按学期）按原始流水净得分排序，不受考核基础分与上下限截断
const flowRecords = [
  record("f1", "2026-11-24", "A", -7),
  record("f2", "2026-11-24", "B", 8),
  { ...record("f3", "2026-11-24", "A", -2), classId: "b" },
];
const dayFlow = getClassReportNetFlowRanking(flowRecords, classes, day);
assert.deepEqual(
  dayFlow.map((item) => ({
    id: item.id,
    score: item.score,
    deduction: item.assessedDeduction,
    rank: item.rank,
  })),
  [
    { id: "a", score: 1, deduction: 7, rank: 1 },
    { id: "b", score: -2, deduction: 2, rank: 2 },
  ],
);
assert.equal(
  getClassReportEffectiveRanking(flowRecords, classes, rules, week, "week")
    .basis,
  "assessed",
);
const dayEffective = getClassReportEffectiveRanking(
  flowRecords,
  classes,
  rules,
  day,
  "week",
);
assert.equal(dayEffective.basis, "net_flow");
assert.equal(dayEffective.items[0].score, 1);
assert.equal(dayEffective.items[1].score, -2);
const termEffective = getClassReportEffectiveRanking(
  flowRecords,
  classes,
  rules,
  getClassReportPeriod("term", "2026-11-24"),
  "week",
);
assert.equal(termEffective.basis, "net_flow");
assert.equal(termEffective.items.length, 2);

// 扣分榜按扣分由高到低重排并保留同分名次
const deductionRanked = sortClassReportRankingByDeduction([
  { id: "c1", name: "一年级1班", gradeId: "g1", gradeName: "一年级", score: 100, assessedDeduction: 0, rank: 1 },
  { id: "c2", name: "一年级2班", gradeId: "g1", gradeName: "一年级", score: 95, assessedDeduction: 5, rank: 2 },
  { id: "c3", name: "一年级3班", gradeId: "g1", gradeName: "一年级", score: 95, assessedDeduction: 5, rank: 2 },
  { id: "c4", name: "一年级4班", gradeId: "g1", gradeName: "一年级", score: 98, assessedDeduction: 2, rank: 4 },
]);
assert.deepEqual(
  deductionRanked.map((item) => ({
    id: item.id,
    deduction: item.assessedDeduction,
    rank: item.rank,
  })),
  [
    { id: "c2", deduction: 5, rank: 1 },
    { id: "c3", deduction: 5, rank: 1 },
    { id: "c4", deduction: 2, rank: 3 },
    { id: "c1", deduction: 0, rank: 4 },
  ],
);

// 周期趋势：以当前周期为终点回溯最多 4 期，与排行榜保持考核/流水同口径
const trendPeriods = getClassReportPeriods("week", "2026-10-19", "2026-11-30");
const currentTrendPeriod = trendPeriods[trendPeriods.length - 1];
const trendRecords = [
  record("t1", "2026-11-10", "A", -2),
  record("t2", "2026-11-18", "A", -4),
  record("t3", "2026-11-25", "A", -1),
  record("t4", "2026-11-30", "A", -3),
];
const assessedTrend = getClassReportTrend(
  trendRecords,
  classes,
  rules,
  trendPeriods,
  currentTrendPeriod.id,
  "week",
);
assert.equal(assessedTrend.length, 4);
assert.deepEqual(
  assessedTrend.map((item) => item.label),
  ["11.9-11.15", "11.16-11.22", "11.23-11.29", "11.30-12.6"],
);
assert.deepEqual(
  assessedTrend.map((item) => item.averageScore),
  [9, 8, 9.5, 8.5],
);
assert.deepEqual(
  assessedTrend.map((item) => item.deduction),
  [2, 4, 1, 3],
);

// 非考核周期趋势：切到按月但学校按周考核时，按原始流水计算班均净得分与累计扣分
const monthTrendPeriods = getClassReportPeriods("month", "2026-09-01", "2026-11-30");
const netFlowTrend = getClassReportTrend(
  [record("m1", "2026-11-10", "A", -4), record("m2", "2026-11-12", "B", 2)],
  classes,
  rules,
  monthTrendPeriods,
  monthTrendPeriods[monthTrendPeriods.length - 1].id,
  "week",
);
assert.equal(netFlowTrend.length, 3);
assert.deepEqual(
  netFlowTrend.map((item) => item.label),
  ["9月", "10月", "11月"],
);
assert.equal(netFlowTrend[2].averageScore, -1);
assert.equal(netFlowTrend[2].deduction, 4);

// 纵轴刻度规整验证：匹配 1.0 经典 3 段 4 线区间
assert.deepEqual(
  getClassReportTrendAxisRange([100, 97.6, 99.3, 97.8], "averageScore"),
  { minValue: 96, maxValue: 102, yAxisInterval: 2 },
);
assert.deepEqual(
  getClassReportTrendAxisRange([9, 15, 43, 12], "deduction"),
  { minValue: 0, maxValue: 60, yAxisInterval: 20 },
);
assert.deepEqual(
  getClassReportTrendAxisRange([-2.4, -0.8, 0.2, -1.2], "averageScore"),
  { minValue: -4, maxValue: 2, yAxisInterval: 2 },
);

console.log("指标班级去重、净得分流水排行、扣分降序榜、周期趋势与明细汇总检查通过");
