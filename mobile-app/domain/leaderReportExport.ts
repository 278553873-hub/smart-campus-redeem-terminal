import type {
  LeaderReportFiveEducationStat,
  LeaderReportGradeCoverage,
  LeaderReportIndicatorGroupUsage,
  LeaderReportIndicatorThirdUsage,
  LeaderReportPeriod,
  LeaderReportSnapshot,
  LeaderReportTeacherScoreSummary,
  LeaderReportTeacherUsage,
} from "../services/leaderReportService.ts";
import {
  buildXlsxWorkbook,
  type XlsxRow,
  type XlsxSheetSpec,
} from "./xlsxBinaryBuilder.ts";

export type LeaderReportExportTab = "teacher" | "event";

export type LeaderReportExportSectionKey =
  | "overview"
  | "gradeCoverage"
  | "gradeEvaluationRecords"
  | "teacherUsageRanking"
  | "teacherScoreRanking"
  | "fiveEducationScore"
  | "fiveEducationEvent"
  | "indicatorUsage";

export type LeaderReportExportSections = Record<
  LeaderReportExportSectionKey,
  boolean
>;

export interface LeaderReportExportOptionSpec {
  key: LeaderReportExportSectionKey;
  title: string;
  hint?: string;
}

export interface LeaderReportExportGroupSpec {
  id: LeaderReportExportTab;
  title: string;
  items: ReadonlyArray<LeaderReportExportOptionSpec>;
}

export const LEADER_REPORT_EXPORT_GROUPS: ReadonlyArray<LeaderReportExportGroupSpec> =
  [
    {
      id: "teacher",
      title: "教师使用情况",
      items: [
        { key: "overview", title: "数据总览" },
        { key: "gradeCoverage", title: "年级覆盖率", hint: "含各班明细" },
        {
          key: "gradeEvaluationRecords",
          title: "年级评价数",
          hint: "含各班明细",
        },
        { key: "teacherUsageRanking", title: "教师使用排行榜", hint: "全部教师" },
        { key: "teacherScoreRanking", title: "教师赋分排行榜", hint: "全部教师" },
      ],
    },
    {
      id: "event",
      title: "五育并举进展",
      items: [
        { key: "fiveEducationScore", title: "五育得分对比" },
        { key: "fiveEducationEvent", title: "五育事件分布" },
        { key: "indicatorUsage", title: "指标使用情况", hint: "含二/三级明细" },
      ],
    },
  ];

export function createDefaultLeaderReportExportSections(
  activeTab: LeaderReportExportTab,
): LeaderReportExportSections {
  const isTeacher = activeTab === "teacher";
  return {
    overview: isTeacher,
    gradeCoverage: isTeacher,
    gradeEvaluationRecords: isTeacher,
    teacherUsageRanking: isTeacher,
    teacherScoreRanking: isTeacher,
    fiveEducationScore: !isTeacher,
    fiveEducationEvent: !isTeacher,
    indicatorUsage: !isTeacher,
  };
}

export function hasSelectedLeaderReportExportSection(
  sections: LeaderReportExportSections,
): boolean {
  return Object.values(sections).some(Boolean);
}

export interface LeaderReportExportPayload {
  schoolName: string;
  period: LeaderReportPeriod;
  periodLabel: string;
  exportDate: string;
  snapshot: LeaderReportSnapshot;
  /** 已按学校空间规范化年级与班级名称后的覆盖与评价数数据。 */
  gradeCoverages: ReadonlyArray<LeaderReportGradeCoverage>;
  sections: LeaderReportExportSections;
}

export interface LeaderExportGradeCoverageRow {
  gradeName: string;
  covered: number;
  total: number;
  ratePercent: number;
}

export interface LeaderExportClassCoverageRow {
  gradeName: string;
  className: string;
  covered: number;
  total: number;
  ratePercent: number;
}

export interface LeaderExportGradeRecordRow {
  gradeName: string;
  evaluationRecords: number;
  sharePercent: number;
}

export interface LeaderExportClassRecordRow {
  gradeName: string;
  className: string;
  evaluationRecords: number;
  gradeSharePercent: number;
}

export interface LeaderExportTeacherUsageRow {
  rank: number;
  name: string;
  individualEvaluationRate: number;
  records: number;
  evaluationCount: number;
}

export interface LeaderExportTeacherScoreRow {
  rank: number;
  teacherName: string;
  plusScore: number;
  minusScore: number;
  netScore: number;
}

export interface LeaderExportFiveEducationScoreRow {
  name: string;
  plusScore: number;
  minusScore: number;
  netScore: number;
}

export interface LeaderExportFiveEducationEventRow {
  name: string;
  positiveEventCount: number;
  negativeEventCount: number;
  eventCount: number;
  sharePercent: number;
}

export interface LeaderExportIndicatorSummary {
  total: number;
  covered: number;
  uncovered: number;
  coverageRate: number;
}

export interface LeaderExportSecondIndicatorRow {
  groupName: string;
  secondName: string;
  count: number;
  coveredChildren: number;
  totalChildren: number;
  used: boolean;
}

export interface LeaderExportThirdIndicatorRow {
  secondName: string;
  thirdName: string;
  count: number;
  used: boolean;
}

export interface LeaderExportIndicatorGroupBlock {
  groupName: string;
  totalCount: number;
  coveredCount: number;
  totalLeafCount: number;
  rows: LeaderExportThirdIndicatorRow[];
}

export interface LeaderReportExportModel {
  overview: LeaderReportSnapshot["summary"];
  gradeCoverage: {
    grades: LeaderExportGradeCoverageRow[];
    classes: LeaderExportClassCoverageRow[];
    totalCovered: number;
    totalStudents: number;
    totalRatePercent: number;
  };
  gradeEvaluationRecords: {
    totalRecords: number;
    grades: LeaderExportGradeRecordRow[];
    classes: LeaderExportClassRecordRow[];
  };
  teacherUsageRanking: LeaderExportTeacherUsageRow[];
  teacherScoreRanking: LeaderExportTeacherScoreRow[];
  fiveEducationScore: {
    rows: LeaderExportFiveEducationScoreRow[];
    totalPlus: number;
    totalMinus: number;
    totalNet: number;
  };
  fiveEducationEvent: {
    rows: LeaderExportFiveEducationEventRow[];
    totalPositive: number;
    totalNegative: number;
    totalEvents: number;
  };
  indicatorUsage: {
    secondSummary: LeaderExportIndicatorSummary;
    thirdSummary: LeaderExportIndicatorSummary;
    secondRows: LeaderExportSecondIndicatorRow[];
    thirdGroups: LeaderExportIndicatorGroupBlock[];
  };
}

const zhCollator = new Intl.Collator("zh-CN", {
  numeric: true,
  sensitivity: "base",
});

const CN_SECTION_NUMERALS = [
  "一",
  "二",
  "三",
  "四",
  "五",
  "六",
  "七",
  "八",
  "九",
  "十",
];

export function formatLeaderChineseIndex(index: number): string {
  return CN_SECTION_NUMERALS[index] ?? String(index + 1);
}

export function formatLeaderExportRank(rank: number): string {
  return rank < 10 ? `0${rank}` : String(rank);
}

export function formatSignedScore(value: number): string {
  if (value > 0) return `+${value}`;
  return String(value);
}

export function formatPlusScore(value: number): string {
  return value > 0 ? `+${value}` : "0";
}

export function formatMinusScore(value: number): string {
  return value > 0 ? `-${value}` : "0";
}

function calcPercent(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  return Math.round((numerator / denominator) * 100);
}

function calcPreciseShare(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  return Math.round((numerator / denominator) * 1000) / 10;
}

/**
 * 与学生评价报表页面保持完全一致的指标使用次数口径。
 */
export function getLeaderReportIndicatorCount(
  item: LeaderReportIndicatorThirdUsage,
  period: LeaderReportPeriod,
): number {
  if (period === "today") return Math.round(item.weekCount * 0.18);
  if (period === "custom" || period === "week") return item.weekCount;
  if (period === "month") return item.monthCount;
  return item.termCount;
}

/**
 * 真实同分同名次算法（例如 38、38、26 -> 01、01、03）。
 */
function assignCompetitionRanks<T>(
  sortedItems: readonly T[],
  getScore: (item: T) => number,
): Array<{ rank: number; item: T }> {
  let prevScore: number | null = null;
  let prevRank = 0;
  return sortedItems.map((item, index) => {
    const score = getScore(item);
    const rank = prevScore !== null && score === prevScore ? prevRank : index + 1;
    prevScore = score;
    prevRank = rank;
    return { rank, item };
  });
}

export function getLeaderReportScopeSummary(
  sections: LeaderReportExportSections,
): string {
  const hasTeacher =
    sections.overview ||
    sections.gradeCoverage ||
    sections.gradeEvaluationRecords ||
    sections.teacherUsageRanking ||
    sections.teacherScoreRanking;
  const hasEvent =
    sections.fiveEducationScore ||
    sections.fiveEducationEvent ||
    sections.indicatorUsage;
  if (hasTeacher && hasEvent) return "教师使用情况 + 五育并举进展";
  if (hasTeacher) return "教师使用情况";
  if (hasEvent) return "五育并举进展";
  return "学生评价报表";
}

export function buildLeaderReportExportFileBaseName(
  payload: Pick<
    LeaderReportExportPayload,
    "schoolName" | "periodLabel" | "sections"
  >,
): string {
  const hasTeacher =
    payload.sections.overview ||
    payload.sections.gradeCoverage ||
    payload.sections.gradeEvaluationRecords ||
    payload.sections.teacherUsageRanking ||
    payload.sections.teacherScoreRanking;
  const hasEvent =
    payload.sections.fiveEducationScore ||
    payload.sections.fiveEducationEvent ||
    payload.sections.indicatorUsage;
  const tabSegment =
    hasTeacher && !hasEvent
      ? "_教师使用情况"
      : !hasTeacher && hasEvent
        ? "_五育并举进展"
        : "";
  const raw = `${payload.schoolName}_学生评价报表${tabSegment}_${payload.periodLabel}`;
  return raw
    .replace(/[\\/:*?"<>|\s]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");
}

function sortTeachersForUsage(
  teachers: readonly LeaderReportTeacherUsage[],
): LeaderReportTeacherUsage[] {
  return [...teachers].sort(
    (a, b) =>
      b.records - a.records ||
      (b.evaluationCount ?? b.records) - (a.evaluationCount ?? a.records) ||
      b.coveredStudents - a.coveredStudents ||
      zhCollator.compare(a.name, b.name),
  );
}

function sortTeachersForScore(
  items: readonly LeaderReportTeacherScoreSummary[],
): LeaderReportTeacherScoreSummary[] {
  return [...items].sort(
    (a, b) =>
      b.netScore - a.netScore ||
      b.plusScore - a.plusScore ||
      a.minusScore - b.minusScore ||
      zhCollator.compare(a.teacherName, b.teacherName),
  );
}

function buildIndicatorUsageModel(
  groups: readonly LeaderReportIndicatorGroupUsage[],
  period: LeaderReportPeriod,
): LeaderReportExportModel["indicatorUsage"] {
  let secondTotal = 0;
  let secondCovered = 0;
  let thirdTotal = 0;
  let thirdCovered = 0;
  const secondRows: LeaderExportSecondIndicatorRow[] = [];
  const thirdGroups: LeaderExportIndicatorGroupBlock[] = [];

  for (const group of groups) {
    let groupTotalCount = 0;
    let groupCoveredCount = 0;
    let groupLeafCount = 0;
    const rows: LeaderExportThirdIndicatorRow[] = [];

    for (const second of group.children) {
      secondTotal += 1;
      let secondCount = 0;
      let coveredChildren = 0;
      for (const third of second.children) {
        const count = getLeaderReportIndicatorCount(third, period);
        const used = count > 0;
        thirdTotal += 1;
        groupLeafCount += 1;
        secondCount += count;
        groupTotalCount += count;
        if (used) {
          thirdCovered += 1;
          coveredChildren += 1;
          groupCoveredCount += 1;
        }
        rows.push({
          secondName: second.name,
          thirdName: third.name,
          count,
          used,
        });
      }
      const secondUsed = coveredChildren > 0;
      if (secondUsed) secondCovered += 1;
      secondRows.push({
        groupName: group.name,
        secondName: second.name,
        count: secondCount,
        coveredChildren,
        totalChildren: second.children.length,
        used: secondUsed,
      });
    }

    rows.sort(
      (a, b) =>
        b.count - a.count ||
        zhCollator.compare(a.secondName, b.secondName) ||
        zhCollator.compare(a.thirdName, b.thirdName),
    );

    thirdGroups.push({
      groupName: group.name,
      totalCount: groupTotalCount,
      coveredCount: groupCoveredCount,
      totalLeafCount: groupLeafCount,
      rows,
    });
  }

  return {
    secondSummary: {
      total: secondTotal,
      covered: secondCovered,
      uncovered: Math.max(0, secondTotal - secondCovered),
      coverageRate: calcPercent(secondCovered, secondTotal),
    },
    thirdSummary: {
      total: thirdTotal,
      covered: thirdCovered,
      uncovered: Math.max(0, thirdTotal - thirdCovered),
      coverageRate: calcPercent(thirdCovered, thirdTotal),
    },
    secondRows,
    thirdGroups,
  };
}

/**
 * 构建学生评价报表统一导出数据模型（Excel、预览 HTML、PDF 共享单一数据源，确保口径 100% 一致）。
 */
export function buildLeaderReportExportModel(
  payload: LeaderReportExportPayload,
): LeaderReportExportModel {
  const { snapshot, gradeCoverages, period } = payload;

  const coverageGrades: LeaderExportGradeCoverageRow[] = gradeCoverages.map(
    (grade) => ({
      gradeName: grade.name,
      covered: grade.covered,
      total: grade.total,
      ratePercent: calcPercent(grade.covered, grade.total),
    }),
  );
  const totalCovered = gradeCoverages.reduce((sum, g) => sum + g.covered, 0);
  const totalStudents = gradeCoverages.reduce((sum, g) => sum + g.total, 0);

  const coverageClasses: LeaderExportClassCoverageRow[] = [];
  for (const grade of gradeCoverages) {
    const sortedClasses = [...grade.classes].sort(
      (a, b) =>
        calcPercent(b.covered, b.total) - calcPercent(a.covered, a.total) ||
        zhCollator.compare(a.name, b.name),
    );
    for (const cls of sortedClasses) {
      coverageClasses.push({
        gradeName: grade.name,
        className: cls.name,
        covered: cls.covered,
        total: cls.total,
        ratePercent: calcPercent(cls.covered, cls.total),
      });
    }
  }

  const totalGradeRecords = gradeCoverages.reduce(
    (sum, g) => sum + g.evaluationRecords,
    0,
  );
  const recordGrades: LeaderExportGradeRecordRow[] = gradeCoverages.map(
    (grade) => ({
      gradeName: grade.name,
      evaluationRecords: grade.evaluationRecords,
      sharePercent: calcPreciseShare(grade.evaluationRecords, totalGradeRecords),
    }),
  );
  const recordClasses: LeaderExportClassRecordRow[] = [];
  for (const grade of gradeCoverages) {
    const sortedClasses = [...grade.classes].sort(
      (a, b) =>
        b.evaluationRecords - a.evaluationRecords ||
        zhCollator.compare(a.name, b.name),
    );
    for (const cls of sortedClasses) {
      recordClasses.push({
        gradeName: grade.name,
        className: cls.name,
        evaluationRecords: cls.evaluationRecords,
        gradeSharePercent: calcPreciseShare(
          cls.evaluationRecords,
          grade.evaluationRecords,
        ),
      });
    }
  }

  const teacherUsageRanking = assignCompetitionRanks(
    sortTeachersForUsage(snapshot.teachers),
    (teacher) => teacher.records,
  ).map(({ rank, item }) => ({
    rank,
    name: item.name,
    individualEvaluationRate: item.individualEvaluationRate ?? 0,
    records: item.records,
    evaluationCount: item.evaluationCount ?? item.records,
  }));

  const teacherScoreRanking = assignCompetitionRanks(
    sortTeachersForScore(snapshot.teacherScoreSummaries),
    (item) => item.netScore,
  ).map(({ rank, item }) => ({
    rank,
    teacherName: item.teacherName,
    plusScore: item.plusScore,
    minusScore: item.minusScore,
    netScore: item.netScore,
  }));

  const fiveScoreRows: LeaderExportFiveEducationScoreRow[] =
    snapshot.fiveEducationStats.map((item: LeaderReportFiveEducationStat) => ({
      name: item.name,
      plusScore: item.plusScore,
      minusScore: item.minusScore,
      netScore: item.netScore,
    }));
  const totalPlus = fiveScoreRows.reduce((s, r) => s + r.plusScore, 0);
  const totalMinus = fiveScoreRows.reduce((s, r) => s + r.minusScore, 0);

  const totalEvents = snapshot.fiveEducationStats.reduce(
    (s, r) => s + r.eventCount,
    0,
  );
  const fiveEventRows: LeaderExportFiveEducationEventRow[] =
    snapshot.fiveEducationStats.map((item) => ({
      name: item.name,
      positiveEventCount: item.positiveEventCount,
      negativeEventCount: item.negativeEventCount,
      eventCount: item.eventCount,
      sharePercent: calcPreciseShare(item.eventCount, totalEvents),
    }));
  const totalPositive = fiveEventRows.reduce(
    (s, r) => s + r.positiveEventCount,
    0,
  );
  const totalNegative = fiveEventRows.reduce(
    (s, r) => s + r.negativeEventCount,
    0,
  );

  return {
    overview: snapshot.summary,
    gradeCoverage: {
      grades: coverageGrades,
      classes: coverageClasses,
      totalCovered,
      totalStudents,
      totalRatePercent: calcPercent(totalCovered, totalStudents),
    },
    gradeEvaluationRecords: {
      totalRecords: totalGradeRecords,
      grades: recordGrades,
      classes: recordClasses,
    },
    teacherUsageRanking,
    teacherScoreRanking,
    fiveEducationScore: {
      rows: fiveScoreRows,
      totalPlus,
      totalMinus,
      totalNet: totalPlus - totalMinus,
    },
    fiveEducationEvent: {
      rows: fiveEventRows,
      totalPositive,
      totalNegative,
      totalEvents,
    },
    indicatorUsage: buildIndicatorUsageModel(snapshot.indicatorUsage, period),
  };
}

/**
 * 构建学生评价报表标准 OOXML (.xlsx) 字节流：
 * 按勾选的页面板块依次生成独立工作表，完整包含弹窗中的班级明细、全量教师与二/三级指标明细。
 */
export function buildLeaderReportXlsxBytes(
  payload: LeaderReportExportPayload,
): Uint8Array {
  const model = buildLeaderReportExportModel(payload);
  const sheets: XlsxSheetSpec[] = [];
  const metaLine = `统计时间：${payload.periodLabel}   导出日期：${payload.exportDate}`;

  if (payload.sections.overview) {
    const ov = model.overview;
    const rows: XlsxRow[] = [
      {
        heightPt: 28,
        cells: [
          {
            value: `${payload.schoolName} 学生评价数据总览`,
            style: "title",
            mergeAcross: 2,
          },
        ],
      },
      {
        heightPt: 20,
        cells: [{ value: metaLine, style: "meta", mergeAcross: 2 }],
      },
      {
        heightPt: 24,
        cells: [
          { value: "统计指标", style: "header" },
          { value: "统计结果", style: "header" },
          { value: "口径说明", style: "header" },
        ],
      },
      {
        heightPt: 24,
        cells: [
          { value: "使用教师", style: "cell" },
          {
            value: `${ov.activeTeachers} / ${ov.totalTeachers}人（${ov.teacherPercent}%）`,
            style: "cellRight",
          },
          { value: "统计时间内发起过评价的教师人数及占比", style: "cell" },
        ],
      },
      {
        heightPt: 24,
        cells: [
          { value: "覆盖学生", style: "cell" },
          {
            value: `${ov.totalCoveredStudents} / ${ov.totalStudents}人（${ov.studentPercent}%）`,
            style: "cellRight",
          },
          { value: "统计时间内获得过评价的学生人数及占比", style: "cell" },
        ],
      },
      {
        heightPt: 24,
        cells: [
          { value: "评价次数", style: "cell" },
          { value: `${ov.totalRecords}次`, style: "cellRight" },
          {
            value: "老师发起评价行为的次数（无论评价 1 人还是多人均计 1 次）",
            style: "cell",
          },
        ],
      },
      {
        heightPt: 24,
        cells: [
          { value: "评价条数", style: "cell" },
          { value: `${ov.totalEvaluationCount}条`, style: "cellRight" },
          {
            value: "评价后生成的学生成长记录条数（1 名学生生成 1 条记录）",
            style: "cell",
          },
        ],
      },
    ];
    sheets.push({
      name: "数据总览",
      columnWidths: [18, 28, 52],
      rows,
    });
  }

  if (payload.sections.gradeCoverage) {
    const gc = model.gradeCoverage;
    const rows: XlsxRow[] = [
      {
        heightPt: 28,
        cells: [
          {
            value: `${payload.schoolName} 年级覆盖率（含各班明细）`,
            style: "title",
            mergeAcross: 4,
          },
        ],
      },
      {
        heightPt: 20,
        cells: [
          {
            value: `${metaLine}   全校覆盖：${gc.totalCovered} / ${gc.totalStudents}人（${gc.totalRatePercent}%）`,
            style: "meta",
            mergeAcross: 4,
          },
        ],
      },
      {
        heightPt: 22,
        cells: [{ value: "一、各年级覆盖率汇总", style: "groupL1", mergeAcross: 4 }],
      },
      {
        heightPt: 24,
        cells: [
          { value: "年级", style: "header" },
          { value: "已覆盖学生（人）", style: "header" },
          { value: "学生总数（人）", style: "header" },
          { value: "覆盖率", style: "header" },
          { value: "备注", style: "header" },
        ],
      },
    ];

    if (!gc.grades.length) {
      rows.push({
        heightPt: 24,
        cells: [{ value: "当前暂无年级覆盖率数据", style: "empty", mergeAcross: 4 }],
      });
    } else {
      for (const grade of gc.grades) {
        rows.push({
          heightPt: 22,
          cells: [
            { value: grade.gradeName, style: "cell" },
            { value: grade.covered, type: "number", style: "cellRight" },
            { value: grade.total, type: "number", style: "cellRight" },
            {
              value: `${grade.ratePercent}%`,
              style:
                grade.ratePercent >= 80
                  ? "positive"
                  : grade.ratePercent < 60
                    ? "negative"
                    : "cellRight",
            },
            {
              value: `未覆盖 ${Math.max(0, grade.total - grade.covered)} 人`,
              style: "cell",
            },
          ],
        });
      }
      rows.push({
        heightPt: 23,
        cells: [
          { value: "全校合计", style: "groupL2" },
          { value: gc.totalCovered, type: "number", style: "cellRight" },
          { value: gc.totalStudents, type: "number", style: "cellRight" },
          { value: `${gc.totalRatePercent}%`, style: "cellRight" },
          {
            value: `未覆盖 ${Math.max(0, gc.totalStudents - gc.totalCovered)} 人`,
            style: "cell",
          },
        ],
      });
    }

    rows.push({ heightPt: 12, cells: [{ value: "", style: "default" }] });
    rows.push({
      heightPt: 22,
      cells: [{ value: "二、各班覆盖率明细", style: "groupL1", mergeAcross: 4 }],
    });
    rows.push({
      heightPt: 24,
      cells: [
        { value: "年级", style: "header" },
        { value: "班级", style: "header" },
        { value: "已覆盖学生（人）", style: "header" },
        { value: "学生总数（人）", style: "header" },
        { value: "覆盖率", style: "header" },
      ],
    });

    if (!gc.classes.length) {
      rows.push({
        heightPt: 24,
        cells: [{ value: "当前暂无班级覆盖率明细", style: "empty", mergeAcross: 4 }],
      });
    } else {
      for (const cls of gc.classes) {
        rows.push({
          heightPt: 22,
          cells: [
            { value: cls.gradeName, style: "cellCenter" },
            { value: cls.className, style: "cell" },
            { value: cls.covered, type: "number", style: "cellRight" },
            { value: cls.total, type: "number", style: "cellRight" },
            {
              value: `${cls.ratePercent}%`,
              style:
                cls.ratePercent >= 80
                  ? "positive"
                  : cls.ratePercent < 60
                    ? "negative"
                    : "cellRight",
            },
          ],
        });
      }
    }

    sheets.push({
      name: "年级覆盖率",
      columnWidths: [14, 22, 18, 16, 18],
      rows,
    });
  }

  if (payload.sections.gradeEvaluationRecords) {
    const gr = model.gradeEvaluationRecords;
    const rows: XlsxRow[] = [
      {
        heightPt: 28,
        cells: [
          {
            value: `${payload.schoolName} 年级评价数（含各班明细）`,
            style: "title",
            mergeAcross: 3,
          },
        ],
      },
      {
        heightPt: 20,
        cells: [
          {
            value: `${metaLine}   口径：按学生明细记录统计   全校合计：${gr.totalRecords}条`,
            style: "meta",
            mergeAcross: 3,
          },
        ],
      },
      {
        heightPt: 22,
        cells: [{ value: "一、各年级评价数汇总", style: "groupL1", mergeAcross: 3 }],
      },
      {
        heightPt: 24,
        cells: [
          { value: "年级", style: "header" },
          { value: "评价数（条）", style: "header" },
          { value: "占全校比例", style: "header" },
          { value: "说明", style: "header" },
        ],
      },
    ];

    if (!gr.grades.length) {
      rows.push({
        heightPt: 24,
        cells: [{ value: "当前暂无年级评价数数据", style: "empty", mergeAcross: 3 }],
      });
    } else {
      for (const grade of gr.grades) {
        rows.push({
          heightPt: 22,
          cells: [
            { value: grade.gradeName, style: "cell" },
            { value: grade.evaluationRecords, type: "number", style: "cellRight" },
            { value: `${grade.sharePercent}%`, style: "cellRight" },
            { value: "按学生成长记录条数统计", style: "cell" },
          ],
        });
      }
      rows.push({
        heightPt: 23,
        cells: [
          { value: "全校合计", style: "groupL2" },
          { value: gr.totalRecords, type: "number", style: "cellRight" },
          { value: gr.totalRecords > 0 ? "100%" : "0%", style: "cellRight" },
          { value: "", style: "cell" },
        ],
      });
    }

    rows.push({ heightPt: 12, cells: [{ value: "", style: "default" }] });
    rows.push({
      heightPt: 22,
      cells: [{ value: "二、各班评价数明细", style: "groupL1", mergeAcross: 3 }],
    });
    rows.push({
      heightPt: 24,
      cells: [
        { value: "年级", style: "header" },
        { value: "班级", style: "header" },
        { value: "评价数（条）", style: "header" },
        { value: "占本年级比例", style: "header" },
      ],
    });

    if (!gr.classes.length) {
      rows.push({
        heightPt: 24,
        cells: [{ value: "当前暂无班级评价数明细", style: "empty", mergeAcross: 3 }],
      });
    } else {
      for (const cls of gr.classes) {
        rows.push({
          heightPt: 22,
          cells: [
            { value: cls.gradeName, style: "cellCenter" },
            { value: cls.className, style: "cell" },
            { value: cls.evaluationRecords, type: "number", style: "cellRight" },
            { value: `${cls.gradeSharePercent}%`, style: "cellRight" },
          ],
        });
      }
    }

    sheets.push({
      name: "年级评价数",
      columnWidths: [14, 22, 18, 24],
      rows,
    });
  }

  if (payload.sections.teacherUsageRanking) {
    const rows: XlsxRow[] = [
      {
        heightPt: 28,
        cells: [
          {
            value: `${payload.schoolName} 教师使用排行榜（全部教师）`,
            style: "title",
            mergeAcross: 4,
          },
        ],
      },
      {
        heightPt: 20,
        cells: [
          {
            value: `${metaLine}   共 ${model.teacherUsageRanking.length} 位教师（按评价次数降序）`,
            style: "meta",
            mergeAcross: 4,
          },
        ],
      },
      {
        heightPt: 24,
        cells: [
          { value: "名次", style: "header" },
          { value: "老师", style: "header" },
          { value: "个评率", style: "header" },
          { value: "评价次数（次）", style: "header" },
          { value: "评价条数（条）", style: "header" },
        ],
      },
    ];

    if (!model.teacherUsageRanking.length) {
      rows.push({
        heightPt: 24,
        cells: [{ value: "当前暂无教师使用数据", style: "empty", mergeAcross: 4 }],
      });
    } else {
      for (const item of model.teacherUsageRanking) {
        rows.push({
          heightPt: 22,
          cells: [
            { value: formatLeaderExportRank(item.rank), style: "cellCenter" },
            { value: item.name, style: "cell" },
            { value: `${item.individualEvaluationRate}%`, style: "cellRight" },
            { value: item.records, type: "number", style: "cellRight" },
            { value: item.evaluationCount, type: "number", style: "cellRight" },
          ],
        });
      }
    }

    sheets.push({
      name: "教师使用排行榜",
      columnWidths: [10, 18, 14, 18, 18],
      rows,
    });
  }

  if (payload.sections.teacherScoreRanking) {
    const rows: XlsxRow[] = [
      {
        heightPt: 28,
        cells: [
          {
            value: `${payload.schoolName} 教师赋分排行榜（全部教师）`,
            style: "title",
            mergeAcross: 4,
          },
        ],
      },
      {
        heightPt: 20,
        cells: [
          {
            value: `${metaLine}   共 ${model.teacherScoreRanking.length} 位教师（按总分降序）`,
            style: "meta",
            mergeAcross: 4,
          },
        ],
      },
      {
        heightPt: 24,
        cells: [
          { value: "名次", style: "header" },
          { value: "老师", style: "header" },
          { value: "表扬（分）", style: "header" },
          { value: "待改进（分）", style: "header" },
          { value: "总分（分）", style: "header" },
        ],
      },
    ];

    if (!model.teacherScoreRanking.length) {
      rows.push({
        heightPt: 24,
        cells: [{ value: "当前暂无教师赋分数据", style: "empty", mergeAcross: 4 }],
      });
    } else {
      for (const item of model.teacherScoreRanking) {
        rows.push({
          heightPt: 22,
          cells: [
            { value: formatLeaderExportRank(item.rank), style: "cellCenter" },
            { value: item.teacherName, style: "cell" },
            { value: formatPlusScore(item.plusScore), style: "positive" },
            {
              value: formatMinusScore(item.minusScore),
              style: item.minusScore > 0 ? "negative" : "cellRight",
            },
            {
              value: formatSignedScore(item.netScore),
              style:
                item.netScore > 0
                  ? "positive"
                  : item.netScore < 0
                    ? "negative"
                    : "cellRight",
            },
          ],
        });
      }
    }

    sheets.push({
      name: "教师赋分排行榜",
      columnWidths: [10, 18, 16, 16, 16],
      rows,
    });
  }

  if (payload.sections.fiveEducationScore) {
    const fs = model.fiveEducationScore;
    const rows: XlsxRow[] = [
      {
        heightPt: 28,
        cells: [
          {
            value: `${payload.schoolName} 五育得分对比`,
            style: "title",
            mergeAcross: 3,
          },
        ],
      },
      {
        heightPt: 20,
        cells: [{ value: metaLine, style: "meta", mergeAcross: 3 }],
      },
      {
        heightPt: 24,
        cells: [
          { value: "一级指标", style: "header" },
          { value: "表扬（分）", style: "header" },
          { value: "待改进（分）", style: "header" },
          { value: "总分（分）", style: "header" },
        ],
      },
    ];

    if (!fs.rows.length) {
      rows.push({
        heightPt: 24,
        cells: [{ value: "当前暂无五育得分数据", style: "empty", mergeAcross: 3 }],
      });
    } else {
      for (const item of fs.rows) {
        rows.push({
          heightPt: 22,
          cells: [
            { value: item.name, style: "cell" },
            { value: formatPlusScore(item.plusScore), style: "positive" },
            {
              value: formatMinusScore(item.minusScore),
              style: item.minusScore > 0 ? "negative" : "cellRight",
            },
            {
              value: formatSignedScore(item.netScore),
              style:
                item.netScore > 0
                  ? "positive"
                  : item.netScore < 0
                    ? "negative"
                    : "cellRight",
            },
          ],
        });
      }
      rows.push({
        heightPt: 23,
        cells: [
          { value: "合计", style: "groupL2" },
          { value: formatPlusScore(fs.totalPlus), style: "positive" },
          {
            value: formatMinusScore(fs.totalMinus),
            style: fs.totalMinus > 0 ? "negative" : "cellRight",
          },
          { value: formatSignedScore(fs.totalNet), style: "cellRight" },
        ],
      });
    }

    sheets.push({
      name: "五育得分对比",
      columnWidths: [18, 16, 16, 16],
      rows,
    });
  }

  if (payload.sections.fiveEducationEvent) {
    const fe = model.fiveEducationEvent;
    const rows: XlsxRow[] = [
      {
        heightPt: 28,
        cells: [
          {
            value: `${payload.schoolName} 五育事件分布`,
            style: "title",
            mergeAcross: 4,
          },
        ],
      },
      {
        heightPt: 20,
        cells: [
          {
            value: `${metaLine}   事件总计：${fe.totalEvents}次`,
            style: "meta",
            mergeAcross: 4,
          },
        ],
      },
      {
        heightPt: 24,
        cells: [
          { value: "一级指标", style: "header" },
          { value: "表扬事件（次）", style: "header" },
          { value: "待改进事件（次）", style: "header" },
          { value: "全部事件（次）", style: "header" },
          { value: "占比", style: "header" },
        ],
      },
    ];

    if (!fe.rows.length) {
      rows.push({
        heightPt: 24,
        cells: [{ value: "当前暂无五育事件数据", style: "empty", mergeAcross: 4 }],
      });
    } else {
      for (const item of fe.rows) {
        rows.push({
          heightPt: 22,
          cells: [
            { value: item.name, style: "cell" },
            { value: item.positiveEventCount, type: "number", style: "positive" },
            {
              value: item.negativeEventCount,
              type: "number",
              style: item.negativeEventCount > 0 ? "negative" : "cellRight",
            },
            { value: item.eventCount, type: "number", style: "cellRight" },
            { value: `${item.sharePercent}%`, style: "cellRight" },
          ],
        });
      }
      rows.push({
        heightPt: 23,
        cells: [
          { value: "合计", style: "groupL2" },
          { value: fe.totalPositive, type: "number", style: "cellRight" },
          { value: fe.totalNegative, type: "number", style: "cellRight" },
          { value: fe.totalEvents, type: "number", style: "cellRight" },
          { value: fe.totalEvents > 0 ? "100%" : "0%", style: "cellRight" },
        ],
      });
    }

    sheets.push({
      name: "五育事件分布",
      columnWidths: [18, 18, 18, 18, 14],
      rows,
    });
  }

  if (payload.sections.indicatorUsage) {
    const iu = model.indicatorUsage;
    const rows: XlsxRow[] = [
      {
        heightPt: 28,
        cells: [
          {
            value: `${payload.schoolName} 指标使用情况（含二/三级明细）`,
            style: "title",
            mergeAcross: 4,
          },
        ],
      },
      {
        heightPt: 20,
        cells: [
          {
            value: `${metaLine}   二级覆盖率 ${iu.secondSummary.coverageRate}% · 三级覆盖率 ${iu.thirdSummary.coverageRate}%`,
            style: "meta",
            mergeAcross: 4,
          },
        ],
      },
      {
        heightPt: 22,
        cells: [{ value: "一、指标覆盖率汇总", style: "groupL1", mergeAcross: 4 }],
      },
      {
        heightPt: 24,
        cells: [
          { value: "指标层级", style: "header" },
          { value: "指标总数", style: "header" },
          { value: "已使用数", style: "header" },
          { value: "未覆盖数", style: "header" },
          { value: "覆盖率", style: "header" },
        ],
      },
      {
        heightPt: 22,
        cells: [
          { value: "二级指标", style: "cell" },
          { value: iu.secondSummary.total, type: "number", style: "cellRight" },
          { value: iu.secondSummary.covered, type: "number", style: "cellRight" },
          { value: iu.secondSummary.uncovered, type: "number", style: "cellRight" },
          { value: `${iu.secondSummary.coverageRate}%`, style: "cellRight" },
        ],
      },
      {
        heightPt: 22,
        cells: [
          { value: "三级指标", style: "cell" },
          { value: iu.thirdSummary.total, type: "number", style: "cellRight" },
          { value: iu.thirdSummary.covered, type: "number", style: "cellRight" },
          { value: iu.thirdSummary.uncovered, type: "number", style: "cellRight" },
          { value: `${iu.thirdSummary.coverageRate}%`, style: "cellRight" },
        ],
      },
      { heightPt: 12, cells: [{ value: "", style: "default" }] },
      {
        heightPt: 22,
        cells: [{ value: "二、二级指标使用汇总", style: "groupL1", mergeAcross: 4 }],
      },
      {
        heightPt: 24,
        cells: [
          { value: "一级指标", style: "header" },
          { value: "二级指标", style: "header" },
          { value: "使用次数（次）", style: "header" },
          { value: "已用三级指标", style: "header" },
          { value: "使用状态", style: "header" },
        ],
      },
    ];

    if (!iu.secondRows.length) {
      rows.push({
        heightPt: 24,
        cells: [{ value: "当前暂无二级指标数据", style: "empty", mergeAcross: 4 }],
      });
    } else {
      for (const row of iu.secondRows) {
        rows.push({
          heightPt: 22,
          cells: [
            { value: row.groupName, style: "cellCenter" },
            { value: row.secondName, style: "cell" },
            { value: row.count, type: "number", style: "cellRight" },
            {
              value: `${row.coveredChildren} / ${row.totalChildren}`,
              style: "cellCenter",
            },
            {
              value: row.used ? "已使用" : "未覆盖",
              style: row.used ? "positive" : "negative",
            },
          ],
        });
      }
    }

    rows.push({ heightPt: 12, cells: [{ value: "", style: "default" }] });
    rows.push({
      heightPt: 22,
      cells: [{ value: "三、三级指标使用明细", style: "groupL1", mergeAcross: 4 }],
    });
    rows.push({
      heightPt: 24,
      cells: [
        { value: "一级指标", style: "header" },
        { value: "二级指标", style: "header" },
        { value: "三级指标", style: "header" },
        { value: "使用次数（次）", style: "header" },
        { value: "使用状态", style: "header" },
      ],
    });

    if (!iu.thirdGroups.length) {
      rows.push({
        heightPt: 24,
        cells: [{ value: "当前暂无三级指标数据", style: "empty", mergeAcross: 4 }],
      });
    } else {
      for (const group of iu.thirdGroups) {
        rows.push({
          heightPt: 22,
          cells: [
            {
              value: `${group.groupName}（已覆盖 ${group.coveredCount}/${group.totalLeafCount} 项，累计使用 ${group.totalCount} 次）`,
              style: "groupL2",
              mergeAcross: 4,
            },
          ],
        });
        for (const row of group.rows) {
          rows.push({
            heightPt: 22,
            cells: [
              { value: group.groupName, style: "cellCenter" },
              { value: row.secondName, style: "cell" },
              { value: row.thirdName, style: "cell" },
              { value: row.count, type: "number", style: "cellRight" },
              {
                value: row.used ? "已使用" : "未覆盖",
                style: row.used ? "positive" : "negative",
              },
            ],
          });
        }
      }
    }

    sheets.push({
      name: "指标使用情况",
      columnWidths: [14, 20, 26, 16, 14],
      rows,
    });
  }

  return buildXlsxWorkbook(sheets);
}

function escapeHtml(value: string | number): string {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * 构建学生评价报表只读预览 HTML（供手机端 Excel 保存后的全屏预览窗口展示）。
 */
export function buildLeaderReportPreviewHtml(
  payload: LeaderReportExportPayload,
): string {
  const model = buildLeaderReportExportModel(payload);
  const scopeSummary = getLeaderReportScopeSummary(payload.sections);
  const parts: string[] = [];
  let sectionIndex = 0;

  const nextHeading = (title: string) => {
    const label = `${formatLeaderChineseIndex(sectionIndex)}、${title}`;
    sectionIndex += 1;
    return `<h2>${escapeHtml(label)}</h2>`;
  };

  if (payload.sections.overview) {
    const ov = model.overview;
    parts.push(`
      <section>
        ${nextHeading("数据总览")}
        <div class="kpi-grid">
          <div class="kpi"><span class="k">使用教师</span><strong>${ov.teacherPercent}%</strong><em>${ov.activeTeachers} / ${ov.totalTeachers} 人</em></div>
          <div class="kpi"><span class="k">覆盖学生</span><strong>${ov.studentPercent}%</strong><em>${ov.totalCoveredStudents} / ${ov.totalStudents} 人</em></div>
          <div class="kpi"><span class="k">评价次数</span><strong>${ov.totalRecords} 次</strong><em>发起评价行为次数</em></div>
          <div class="kpi"><span class="k">评价条数</span><strong>${ov.totalEvaluationCount} 条</strong><em>生成学生成长记录数</em></div>
        </div>
      </section>
    `);
  }

  if (payload.sections.gradeCoverage) {
    const gc = model.gradeCoverage;
    parts.push(`
      <section>
        ${nextHeading("年级覆盖率（含各班明细）")}
        <h3>各年级汇总</h3>
        <table>
          <thead><tr><th>年级</th><th class="num">已覆盖</th><th class="num">总人数</th><th class="num">覆盖率</th></tr></thead>
          <tbody>
            ${gc.grades
              .map(
                (g) =>
                  `<tr><td>${escapeHtml(g.gradeName)}</td><td class="num">${g.covered}</td><td class="num">${g.total}</td><td class="num">${g.ratePercent}%</td></tr>`,
              )
              .join("")}
            <tr class="total"><td>全校合计</td><td class="num">${gc.totalCovered}</td><td class="num">${gc.totalStudents}</td><td class="num">${gc.totalRatePercent}%</td></tr>
          </tbody>
        </table>
        <h3>各班覆盖率明细</h3>
        <table>
          <thead><tr><th>年级</th><th>班级</th><th class="num">已覆盖</th><th class="num">总人数</th><th class="num">覆盖率</th></tr></thead>
          <tbody>
            ${gc.classes
              .map(
                (c) =>
                  `<tr><td>${escapeHtml(c.gradeName)}</td><td>${escapeHtml(c.className)}</td><td class="num">${c.covered}</td><td class="num">${c.total}</td><td class="num">${c.ratePercent}%</td></tr>`,
              )
              .join("")}
          </tbody>
        </table>
      </section>
    `);
  }

  if (payload.sections.gradeEvaluationRecords) {
    const gr = model.gradeEvaluationRecords;
    parts.push(`
      <section>
        ${nextHeading("年级评价数（含各班明细）")}
        <p class="subnote">统计口径：按学生明细记录统计，全校合计 ${gr.totalRecords} 条。</p>
        <h3>各年级汇总</h3>
        <table>
          <thead><tr><th>年级</th><th class="num">评价数（条）</th><th class="num">占全校比例</th></tr></thead>
          <tbody>
            ${gr.grades
              .map(
                (g) =>
                  `<tr><td>${escapeHtml(g.gradeName)}</td><td class="num">${g.evaluationRecords}</td><td class="num">${g.sharePercent}%</td></tr>`,
              )
              .join("")}
            <tr class="total"><td>全校合计</td><td class="num">${gr.totalRecords}</td><td class="num">${gr.totalRecords > 0 ? "100%" : "0%"}</td></tr>
          </tbody>
        </table>
        <h3>各班评价数明细</h3>
        <table>
          <thead><tr><th>年级</th><th>班级</th><th class="num">评价数（条）</th><th class="num">占本年级比例</th></tr></thead>
          <tbody>
            ${gr.classes
              .map(
                (c) =>
                  `<tr><td>${escapeHtml(c.gradeName)}</td><td>${escapeHtml(c.className)}</td><td class="num">${c.evaluationRecords}</td><td class="num">${c.gradeSharePercent}%</td></tr>`,
              )
              .join("")}
          </tbody>
        </table>
      </section>
    `);
  }

  if (payload.sections.teacherUsageRanking) {
    parts.push(`
      <section>
        ${nextHeading("教师使用排行榜（全部教师）")}
        <table>
          <thead><tr><th class="center">名次</th><th>老师</th><th class="num">个评率</th><th class="num">评价次数</th><th class="num">评价条数</th></tr></thead>
          <tbody>
            ${model.teacherUsageRanking
              .map(
                (t) =>
                  `<tr><td class="center">${formatLeaderExportRank(t.rank)}</td><td>${escapeHtml(t.name)}</td><td class="num">${t.individualEvaluationRate}%</td><td class="num">${t.records}</td><td class="num">${t.evaluationCount}</td></tr>`,
              )
              .join("")}
          </tbody>
        </table>
      </section>
    `);
  }

  if (payload.sections.teacherScoreRanking) {
    parts.push(`
      <section>
        ${nextHeading("教师赋分排行榜（全部教师）")}
        <table>
          <thead><tr><th class="center">名次</th><th>老师</th><th class="num">表扬</th><th class="num">待改进</th><th class="num">总分</th></tr></thead>
          <tbody>
            ${model.teacherScoreRanking
              .map(
                (t) =>
                  `<tr><td class="center">${formatLeaderExportRank(t.rank)}</td><td>${escapeHtml(t.teacherName)}</td><td class="num pos">${formatPlusScore(t.plusScore)}</td><td class="num ${t.minusScore > 0 ? "neg" : ""}">${formatMinusScore(t.minusScore)}</td><td class="num ${t.netScore > 0 ? "pos" : t.netScore < 0 ? "neg" : ""}">${formatSignedScore(t.netScore)}</td></tr>`,
              )
              .join("")}
          </tbody>
        </table>
      </section>
    `);
  }

  if (payload.sections.fiveEducationScore) {
    const fs = model.fiveEducationScore;
    parts.push(`
      <section>
        ${nextHeading("五育得分对比")}
        <table>
          <thead><tr><th>一级指标</th><th class="num">表扬（分）</th><th class="num">待改进（分）</th><th class="num">总分（分）</th></tr></thead>
          <tbody>
            ${fs.rows
              .map(
                (r) =>
                  `<tr><td>${escapeHtml(r.name)}</td><td class="num pos">${formatPlusScore(r.plusScore)}</td><td class="num ${r.minusScore > 0 ? "neg" : ""}">${formatMinusScore(r.minusScore)}</td><td class="num ${r.netScore > 0 ? "pos" : r.netScore < 0 ? "neg" : ""}">${formatSignedScore(r.netScore)}</td></tr>`,
              )
              .join("")}
            <tr class="total"><td>合计</td><td class="num pos">${formatPlusScore(fs.totalPlus)}</td><td class="num ${fs.totalMinus > 0 ? "neg" : ""}">${formatMinusScore(fs.totalMinus)}</td><td class="num">${formatSignedScore(fs.totalNet)}</td></tr>
          </tbody>
        </table>
      </section>
    `);
  }

  if (payload.sections.fiveEducationEvent) {
    const fe = model.fiveEducationEvent;
    parts.push(`
      <section>
        ${nextHeading("五育事件分布")}
        <table>
          <thead><tr><th>一级指标</th><th class="num">表扬事件</th><th class="num">待改进事件</th><th class="num">全部事件</th><th class="num">占比</th></tr></thead>
          <tbody>
            ${fe.rows
              .map(
                (r) =>
                  `<tr><td>${escapeHtml(r.name)}</td><td class="num pos">${r.positiveEventCount}</td><td class="num ${r.negativeEventCount > 0 ? "neg" : ""}">${r.negativeEventCount}</td><td class="num">${r.eventCount}</td><td class="num">${r.sharePercent}%</td></tr>`,
              )
              .join("")}
            <tr class="total"><td>合计</td><td class="num">${fe.totalPositive}</td><td class="num">${fe.totalNegative}</td><td class="num">${fe.totalEvents}</td><td class="num">${fe.totalEvents > 0 ? "100%" : "0%"}</td></tr>
          </tbody>
        </table>
      </section>
    `);
  }

  if (payload.sections.indicatorUsage) {
    const iu = model.indicatorUsage;
    parts.push(`
      <section>
        ${nextHeading("指标使用情况（含二/三级明细）")}
        <table>
          <thead><tr><th>指标层级</th><th class="num">指标总数</th><th class="num">已使用</th><th class="num">未覆盖</th><th class="num">覆盖率</th></tr></thead>
          <tbody>
            <tr><td>二级指标</td><td class="num">${iu.secondSummary.total}</td><td class="num">${iu.secondSummary.covered}</td><td class="num">${iu.secondSummary.uncovered}</td><td class="num">${iu.secondSummary.coverageRate}%</td></tr>
            <tr><td>三级指标</td><td class="num">${iu.thirdSummary.total}</td><td class="num">${iu.thirdSummary.covered}</td><td class="num">${iu.thirdSummary.uncovered}</td><td class="num">${iu.thirdSummary.coverageRate}%</td></tr>
          </tbody>
        </table>
        <h3>三级指标使用明细</h3>
        <table>
          <thead><tr><th>一级指标</th><th>二级指标</th><th>三级指标</th><th class="num">使用次数</th><th class="center">状态</th></tr></thead>
          <tbody>
            ${iu.thirdGroups
              .flatMap((group) =>
                group.rows.map(
                  (r) =>
                    `<tr><td>${escapeHtml(group.groupName)}</td><td>${escapeHtml(r.secondName)}</td><td>${escapeHtml(r.thirdName)}</td><td class="num">${r.count}</td><td class="center ${r.used ? "pos" : "neg"}">${r.used ? "已使用" : "未覆盖"}</td></tr>`,
                ),
              )
              .join("")}
          </tbody>
        </table>
      </section>
    `);
  }

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(payload.schoolName)}学生评价报表</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 14px 12px 24px; font-family: "PingFang SC", "Microsoft YaHei", system-ui, sans-serif; color: #1f2937; background: #fff; font-size: 12px; line-height: 1.5; }
  h1 { margin: 0 0 4px; font-size: 16px; color: #0f172a; text-align: center; }
  .meta { margin: 0 0 14px; text-align: center; color: #526071; font-size: 11px; }
  section { margin-bottom: 18px; }
  h2 { margin: 0 0 8px; padding: 4px 8px; background: #eef4fc; border-left: 3px solid #176ed1; font-size: 13px; color: #0d2f5e; }
  h3 { margin: 10px 0 6px; font-size: 12px; color: #334155; }
  .subnote { margin: 0 0 6px; color: #64748b; font-size: 11px; }
  .kpi-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .kpi { border: 1px solid #dbe4f0; border-radius: 6px; padding: 8px 10px; background: #f8fbff; }
  .kpi .k { display: block; color: #526071; font-size: 11px; }
  .kpi strong { display: block; font-size: 16px; color: #0f172a; font-variant-numeric: tabular-nums; margin-top: 2px; }
  .kpi em { display: block; font-style: normal; color: #64748b; font-size: 11px; margin-top: 2px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 8px; font-variant-numeric: tabular-nums; }
  th, td { border: 1px solid #cbd5e1; padding: 5px 6px; text-align: left; }
  th { background: #f1f5fb; color: #0f172a; font-weight: 600; }
  tr.total td { background: #f8fafc; font-weight: 600; }
  .num { text-align: right; white-space: nowrap; }
  .center { text-align: center; white-space: nowrap; }
  .pos { color: #16794b; font-weight: 600; }
  .neg { color: #c81e1e; font-weight: 600; }
</style>
</head>
<body>
  <h1>${escapeHtml(payload.schoolName)}学生评价报表</h1>
  <p class="meta">统计时间：${escapeHtml(payload.periodLabel)} · 涵盖板块：${escapeHtml(scopeSummary)} · 导出日期：${escapeHtml(payload.exportDate)}</p>
  ${parts.join("")}
</body>
</html>`;
}
