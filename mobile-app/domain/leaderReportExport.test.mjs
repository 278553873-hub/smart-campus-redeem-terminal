import assert from "node:assert/strict";
import {
  buildLeaderReportExportFileBaseName,
  buildLeaderReportExportModel,
  buildLeaderReportPreviewHtml,
  buildLeaderReportXlsxBytes,
  createDefaultLeaderReportExportSections,
  formatLeaderExportRank,
  getLeaderReportIndicatorCount,
  hasSelectedLeaderReportExportSection,
  LEADER_REPORT_EXPORT_GROUPS,
} from "./leaderReportExport.ts";
import { createLeaderReportSnapshot } from "../services/leaderReportService.ts";

function parseZipEntries(zipBytes) {
  const view = new DataView(
    zipBytes.buffer,
    zipBytes.byteOffset,
    zipBytes.byteLength,
  );
  const decoder = new TextDecoder();
  const map = new Map();
  let offset = 0;
  while (offset + 4 <= zipBytes.byteLength) {
    const sig = view.getUint32(offset, true);
    if (sig !== 0x04034b50) break;
    const compSize = view.getUint32(offset + 18, true);
    const nameLen = view.getUint16(offset + 26, true);
    const extraLen = view.getUint16(offset + 28, true);
    const name = decoder.decode(
      zipBytes.subarray(offset + 30, offset + 30 + nameLen),
    );
    const dataStart = offset + 30 + nameLen + extraLen;
    map.set(name, zipBytes.subarray(dataStart, dataStart + compSize));
    offset = dataStart + compSize;
  }
  return map;
}

const decoder = new TextDecoder();

// 1. 分组结构与页面卡片 1:1 对应
assert.equal(LEADER_REPORT_EXPORT_GROUPS.length, 2);
assert.equal(LEADER_REPORT_EXPORT_GROUPS[0].title, "教师使用情况");
assert.deepEqual(
  LEADER_REPORT_EXPORT_GROUPS[0].items.map((item) => item.title),
  ["数据总览", "年级覆盖率", "年级评价数", "教师使用排行榜", "教师赋分排行榜"],
);
assert.equal(LEADER_REPORT_EXPORT_GROUPS[1].title, "五育并举进展");
assert.deepEqual(
  LEADER_REPORT_EXPORT_GROUPS[1].items.map((item) => item.title),
  ["五育得分对比", "五育事件分布", "指标使用情况"],
);

// 2. 默认勾选随当前页签联动
const teacherDefault = createDefaultLeaderReportExportSections("teacher");
assert.equal(hasSelectedLeaderReportExportSection(teacherDefault), true);
assert.equal(teacherDefault.overview, true);
assert.equal(teacherDefault.gradeCoverage, true);
assert.equal(teacherDefault.gradeEvaluationRecords, true);
assert.equal(teacherDefault.teacherUsageRanking, true);
assert.equal(teacherDefault.teacherScoreRanking, true);
assert.equal(teacherDefault.fiveEducationScore, false);
assert.equal(teacherDefault.fiveEducationEvent, false);
assert.equal(teacherDefault.indicatorUsage, false);

const eventDefault = createDefaultLeaderReportExportSections("event");
assert.equal(eventDefault.overview, false);
assert.equal(eventDefault.fiveEducationScore, true);
assert.equal(eventDefault.fiveEducationEvent, true);
assert.equal(eventDefault.indicatorUsage, true);

// 3. 文件命名
assert.equal(
  buildLeaderReportExportFileBaseName({
    schoolName: "实验小学",
    periodLabel: "本周",
    sections: teacherDefault,
  }),
  "实验小学_学生评价报表_教师使用情况_本周",
);
assert.equal(
  buildLeaderReportExportFileBaseName({
    schoolName: "实验小学",
    periodLabel: "2026-12-01 至 2026-12-08",
    sections: eventDefault,
  }),
  "实验小学_学生评价报表_五育并举进展_2026-12-01_至_2026-12-08",
);
const allSelected = {
  overview: true,
  gradeCoverage: true,
  gradeEvaluationRecords: true,
  teacherUsageRanking: true,
  teacherScoreRanking: true,
  fiveEducationScore: true,
  fiveEducationEvent: true,
  indicatorUsage: true,
};
assert.equal(
  buildLeaderReportExportFileBaseName({
    schoolName: "实验小学",
    periodLabel: "本月",
    sections: allSelected,
  }),
  "实验小学_学生评价报表_本月",
);

// 4. 构造样本快照并验证同分同名次、口径区分及弹窗全量明细
const snapshot = createLeaderReportSnapshot({
  period: "week",
  teachers: [
    {
      id: "t1",
      name: "周老师",
      records: 38,
      evaluationCount: 380,
      coveredStudents: 94,
      lastUsedAt: "今天",
      individualEvaluationRate: 82,
    },
    {
      id: "t2",
      name: "林老师",
      records: 38,
      evaluationCount: 320,
      coveredStudents: 86,
      lastUsedAt: "昨天",
      individualEvaluationRate: 74,
    },
    {
      id: "t3",
      name: "陈老师",
      records: 20,
      evaluationCount: 150,
      coveredStudents: 60,
      lastUsedAt: "昨天",
      individualEvaluationRate: 65,
    },
  ],
  gradeCoverages: [
    {
      id: "g1",
      name: "一年级",
      shortName: "一",
      covered: 70,
      total: 90,
      evaluationRecords: 110,
      classes: [
        { id: "c1", name: "2025级1班", covered: 30, total: 45, evaluationRecords: 40 },
        { id: "c2", name: "2025级2班", covered: 40, total: 45, evaluationRecords: 70 },
      ],
    },
  ],
  inputSources: [{ type: "text", name: "文字", percent: 100 }],
  fiveEducationStats: [
    {
      key: "d1",
      name: "崇德",
      plusScore: 40,
      minusScore: 10,
      netScore: 30,
      score: 30,
      positiveEventCount: 15,
      negativeEventCount: 5,
      eventCount: 20,
    },
    {
      key: "d2",
      name: "求知",
      plusScore: 60,
      minusScore: 10,
      netScore: 50,
      score: 50,
      positiveEventCount: 25,
      negativeEventCount: 5,
      eventCount: 30,
    },
  ],
  teacherScoreSummaries: [
    { teacherId: "t1", teacherName: "周老师", plusScore: 100, minusScore: 10, netScore: 90 },
    { teacherId: "t2", teacherName: "林老师", plusScore: 95, minusScore: 5, netScore: 90 },
    { teacherId: "t3", teacherName: "陈老师", plusScore: 50, minusScore: 10, netScore: 40 },
  ],
  indicatorUsage: [
    {
      id: "ind-1",
      name: "崇德",
      children: [
        {
          id: "ind-1-1",
          name: "文明礼仪",
          children: [
            { id: "ind-1-1-1", name: "主动问好", weekCount: 10, monthCount: 30, termCount: 90 },
            { id: "ind-1-1-2", name: "爱护公物", weekCount: 0, monthCount: 2, termCount: 6 },
          ],
        },
      ],
    },
  ],
});

const payload = {
  schoolName: "实验小学",
  period: "week",
  periodLabel: "本周",
  exportDate: "2026-12-08",
  snapshot,
  gradeCoverages: snapshot.gradeCoverages,
  sections: allSelected,
};

const model = buildLeaderReportExportModel(payload);
assert.deepEqual(
  model.teacherUsageRanking.map((item) => [
    formatLeaderExportRank(item.rank),
    item.name,
    item.records,
    item.evaluationCount,
  ]),
  [
    ["01", "周老师", 38, 380],
    ["01", "林老师", 38, 320],
    ["03", "陈老师", 20, 150],
  ],
);
assert.deepEqual(
  model.teacherScoreRanking.map((item) => [
    formatLeaderExportRank(item.rank),
    item.teacherName,
    item.netScore,
  ]),
  [
    ["01", "周老师", 90],
    ["01", "林老师", 90],
    ["03", "陈老师", 40],
  ],
);
// 班级覆盖率明细按覆盖率降序（2班 89% 排在 1班 67% 之前）
assert.deepEqual(
  model.gradeCoverage.classes.map((c) => c.className),
  ["2025级2班", "2025级1班"],
);
assert.equal(
  getLeaderReportIndicatorCount(
    { id: "x", name: "测试", weekCount: 10, monthCount: 30, termCount: 90 },
    "today",
  ),
  2,
);

// 5. 生成完整 .xlsx 验证 8 个工作表与关键内容
const xlsxBytes = buildLeaderReportXlsxBytes(payload);
const zip = parseZipEntries(xlsxBytes);
const workbookXml = decoder.decode(zip.get("xl/workbook.xml"));
for (const sheetName of [
  "数据总览",
  "年级覆盖率",
  "年级评价数",
  "教师使用排行榜",
  "教师赋分排行榜",
  "五育得分对比",
  "五育事件分布",
  "指标使用情况",
]) {
  assert.ok(
    workbookXml.includes(`name="${sheetName}"`),
    `Excel 缺少工作表「${sheetName}」`,
  );
}
const sheet2Xml = decoder.decode(zip.get("xl/worksheets/sheet2.xml"));
assert.ok(sheet2Xml.includes("2025级2班"), "年级覆盖率工作表应包含各班明细");
const sheet8Xml = decoder.decode(zip.get("xl/worksheets/sheet8.xml"));
assert.ok(sheet8Xml.includes("主动问好"), "指标使用情况工作表应包含三级指标明细");
assert.ok(sheet8Xml.includes("未覆盖"), "指标使用情况工作表应标注未覆盖状态");

// 6. 单页签勾选仅生成对应工作表
const teacherOnlyBytes = buildLeaderReportXlsxBytes({
  ...payload,
  sections: teacherDefault,
});
const teacherOnlyWorkbook = decoder.decode(
  parseZipEntries(teacherOnlyBytes).get("xl/workbook.xml"),
);
assert.ok(teacherOnlyWorkbook.includes('name="数据总览"'));
assert.ok(!teacherOnlyWorkbook.includes('name="五育得分对比"'));

// 7. 预览 HTML 包含核心内容与口径
const html = buildLeaderReportPreviewHtml(payload);
assert.ok(html.includes("实验小学学生评价报表"));
assert.ok(html.includes("2025级2班"));
assert.ok(html.includes("主动问好"));

console.log("leaderReportExport.test.mjs passed");
