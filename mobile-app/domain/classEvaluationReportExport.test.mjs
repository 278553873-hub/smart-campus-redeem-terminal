import assert from "node:assert/strict";
import {
  buildClassReportExportFileBaseName,
  buildClassReportIndicatorGroups,
  buildClassReportPdfGroups,
  buildClassReportPdfHtml,
  buildClassReportXlsxBytes,
  collectClassReportExportImageUrls,
  computeAdaptiveDimColumnPercent,
  DEFAULT_CLASS_REPORT_EXPORT_SECTIONS,
  hasSelectedClassReportExportSection,
} from "./classEvaluationReportExport.ts";
import {
  getClassReportEffectiveRanking,
  getClassReportOverview,
  getClassReportPeriod,
} from "./classEvaluationReport.ts";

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
const fakeJpegA = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0xff, 0xd9]);
const fakeJpegB = new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x12, 0xff, 0xd9]);

const imageAssets = {
  "/assets/class-evaluation-evidence/morning-exercise-queue.jpg": {
    bytes: fakeJpegA,
    dataUrl: "data:image/jpeg;base64,/9j/4AAQ/9k=",
    width: 320,
    height: 240,
  },
  "/assets/class-evaluation-evidence/classroom-paper-scraps.jpg": {
    bytes: fakeJpegB,
    dataUrl: "data:image/jpeg;base64,/9j/4QAS/9k=",
    width: 360,
    height: 270,
  },
};

const classes = [
  { id: "c1", name: "小一年级1班", gradeId: "g1", gradeName: "一年级" },
  { id: "c2", name: "小一年级2班", gradeId: "g1", gradeName: "一年级" },
];

const rules = [
  { dimension: "健体班级", baseScore: 20, minScore: 0, maxScore: 20 },
  { dimension: "美净班级", baseScore: 20, minScore: 0, maxScore: 20 },
];

const records = [
  {
    id: "r1",
    classId: "c1",
    date: "2026-11-26",
    dimension: "健体班级",
    indicator: "精神风貌",
    indicatorPath: ["健体班级", "早操体锻", "精神风貌"],
    finding: "早操队列整齐、精神饱满，获得表扬。",
    scoreChange: 0.4,
    deduction: 0,
    rule: "优秀早操加0.4分。",
    evaluator: "王东桦",
    images: ["/assets/class-evaluation-evidence/morning-exercise-queue.jpg"],
  },
  {
    id: "r2",
    classId: "c2",
    date: "2026-11-26",
    dimension: "健体班级",
    indicator: "队列纪律",
    indicatorPath: ["健体班级", "早操体锻", "队列纪律"],
    finding: "队列中有学生说话，已现场提醒。",
    scoreChange: -1,
    deduction: 1,
    rule: "说话扣1分。",
    evaluator: "郭相邑",
    images: ["/assets/class-evaluation-evidence/morning-exercise-queue.jpg"],
  },
  {
    id: "r3",
    classId: "c2",
    date: "2026-11-25",
    dimension: "健体班级",
    indicator: "眼保健操",
    indicatorPath: ["健体班级", "健康护眼", "眼保健操"],
    finding: "眼保健操穴位不准确。",
    scoreChange: -0.5,
    deduction: 0.5,
    rule: "眼保健操不规范扣0.5分。",
    evaluator: "张瑾",
  },
  {
    id: "r4",
    classId: "c2",
    date: "2026-11-25",
    dimension: "美净班级",
    indicator: "午检",
    indicatorPath: ["美净班级", "班级清洁", "午检"],
    finding: "后排桌椅未对齐且地面有纸屑。",
    scoreChange: -0.4,
    deduction: 0.4,
    rule: "桌椅未对齐扣0.4分。",
    evaluator: "林晓梅",
    images: ["/assets/class-evaluation-evidence/classroom-paper-scraps.jpg"],
  },
];

const period = getClassReportPeriod("month", "2026-11-26");
const effective = getClassReportEffectiveRanking(
  records,
  classes,
  rules,
  period,
  "week",
);
const overview = getClassReportOverview(records, classes.length, null);

const basePayload = {
  schoolName: "成都市实验小学",
  period,
  periodLabel: period.label,
  scopeLabel: "全校",
  exportDate: "2026-11-27",
  assessmentCycleLabel: "周",
  rankingBasis: effective.basis,
  overview,
  ranking: effective.items.map((item) => ({
    rank: item.rank,
    gradeName: item.gradeName,
    className: item.name.replace(/^小/, ""),
    score: item.score,
    deduction: item.assessedDeduction,
  })),
  records,
  classes,
  dimensions: rules.map((item) => item.dimension),
  sections: DEFAULT_CLASS_REPORT_EXPORT_SECTIONS,
};

assert.deepEqual(DEFAULT_CLASS_REPORT_EXPORT_SECTIONS, {
  overview: true,
  ranking: true,
  positiveDetails: true,
  negativeDetails: true,
});
assert.equal(
  hasSelectedClassReportExportSection({
    overview: false,
    ranking: false,
    positiveDetails: false,
    negativeDetails: false,
  }),
  false,
);
assert.equal(
  buildClassReportExportFileBaseName(basePayload),
  "成都市实验小学_班级评价报表_2026年11月_全校",
);
const detailsOnlyPayload = {
  ...basePayload,
  sections: {
    overview: false,
    ranking: false,
    positiveDetails: true,
    negativeDetails: true,
  },
};
assert.equal(
  buildClassReportExportFileBaseName(detailsOnlyPayload),
  "成都市实验小学_班级评价明细_2026年11月_全校",
);

// 去重收集待导出图片地址
assert.deepEqual(collectClassReportExportImageUrls(basePayload), [
  "/assets/class-evaluation-evidence/morning-exercise-queue.jpg",
  "/assets/class-evaluation-evidence/classroom-paper-scraps.jpg",
]);
assert.deepEqual(
  collectClassReportExportImageUrls({
    ...basePayload,
    sections: {
      overview: true,
      ranking: true,
      positiveDetails: false,
      negativeDetails: false,
    },
  }),
  [],
);

// 仅勾选表扬与待改进明细时，XLSX 不包含概况与排行榜工作表，且按一级/二级指标归类并内嵌真实图片
const defaultXlsx = buildClassReportXlsxBytes(detailsOnlyPayload, imageAssets);
const defaultEntries = parseZipEntries(defaultXlsx);
const defaultWorkbookXml = decoder.decode(defaultEntries.get("xl/workbook.xml"));
assert.ok(defaultWorkbookXml.includes('name="表扬明细"'));
assert.ok(defaultWorkbookXml.includes('name="待改进明细"'));
assert.ok(defaultWorkbookXml.includes('name="表扬指标汇总"'));
assert.ok(defaultWorkbookXml.includes('name="待改进指标汇总"'));
assert.equal(defaultWorkbookXml.includes('name="评价概况"'), false);
assert.equal(defaultWorkbookXml.includes('name="班级排行榜"'), false);

// 相同照片在表扬明细与待改进明细复用时，只打包 2 个去重 JPEG 媒体文件
assert.ok(defaultEntries.has("xl/media/image1.jpg"));
assert.ok(defaultEntries.has("xl/media/image2.jpg"));
assert.equal(defaultEntries.has("xl/media/image3.jpg"), false);
assert.deepEqual(defaultEntries.get("xl/media/image1.jpg"), fakeJpegA);
assert.deepEqual(defaultEntries.get("xl/media/image2.jpg"), fakeJpegB);
assert.ok(defaultEntries.has("xl/drawings/drawing1.xml"));
assert.ok(defaultEntries.has("xl/drawings/drawing2.xml"));

const positiveSheetXml = decoder.decode(
  defaultEntries.get("xl/worksheets/sheet1.xml"),
);
assert.ok(positiveSheetXml.includes("一、一级指标：健体班级"));
assert.ok(positiveSheetXml.includes("1.1 二级指标：早操体锻"));
assert.ok(positiveSheetXml.includes("王东桦"));
assert.ok(positiveSheetXml.includes("加0.4分"));
assert.ok(positiveSheetXml.includes('<drawing r:id="rId1"/>'));

const negativeSheetXml = decoder.decode(
  defaultEntries.get("xl/worksheets/sheet3.xml"),
);
assert.ok(negativeSheetXml.includes("一、一级指标：健体班级"));
assert.ok(negativeSheetXml.includes("二级指标：健康护眼"));
assert.ok(negativeSheetXml.includes("二级指标：早操体锻"));
assert.ok(negativeSheetXml.includes("二、一级指标：美净班级"));
assert.ok(negativeSheetXml.includes("二级指标：班级清洁"));
assert.ok(negativeSheetXml.includes("林晓梅"));
assert.ok(negativeSheetXml.includes("扣1分"));
assert.ok(negativeSheetXml.includes('<drawing r:id="rId1"/>'));

// 全选四个板块时，XLSX 应包含评价概况、净得分排行榜及全部明细
const fullPayload = {
  ...basePayload,
  sections: {
    overview: true,
    ranking: true,
    positiveDetails: true,
    negativeDetails: true,
  },
};
assert.equal(
  buildClassReportExportFileBaseName(fullPayload),
  "成都市实验小学_班级评价报表_2026年11月_全校",
);
const fullXlsx = buildClassReportXlsxBytes(fullPayload, imageAssets);
const fullEntries = parseZipEntries(fullXlsx);
const fullWorkbookXml = decoder.decode(fullEntries.get("xl/workbook.xml"));
assert.ok(fullWorkbookXml.includes('name="评价概况"'));
assert.ok(fullWorkbookXml.includes('name="班级排行榜"'));

const rankingSheetXml = decoder.decode(
  fullEntries.get("xl/worksheets/sheet2.xml"),
);
assert.ok(rankingSheetXml.includes(">净得分<"));
assert.ok(rankingSheetXml.includes("+0.4分"));
assert.ok(rankingSheetXml.includes("扣0分"));
assert.ok(rankingSheetXml.includes("-1.9分"));

// PDF 分组验证：一级指标 -> 二级指标 -> 明细项（同二级指标内先表扬后待改进）
const pdfGroups = buildClassReportPdfGroups(fullPayload);
assert.equal(pdfGroups.length, 2);
assert.equal(pdfGroups[0].dimension, "健体班级");
assert.equal(pdfGroups[0].recordCount, 3);
assert.equal(pdfGroups[0].categories.length, 2);
const morningCat = pdfGroups[0].categories.find(
  (item) => item.category === "早操体锻",
);
assert.ok(morningCat);
assert.deepEqual(
  morningCat.items.map((item) => item.direction),
  ["positive", "negative"],
);
assert.equal(morningCat.items[0].evaluator, "王东桦");
assert.equal(morningCat.items[0].images.length, 1);

// 单独测试通用分层聚合函数
assert.equal(buildClassReportIndicatorGroups([], rules.map((r) => r.dimension)).length, 0);

// 一级指标列宽自适应测试：4/6/8字单行展示且上限 24%
assert.equal(computeAdaptiveDimColumnPercent([{ dimension: "健体班级" }]), 16);
assert.equal(computeAdaptiveDimColumnPercent([{ dimension: "文明礼仪素养" }]), 18);
assert.equal(computeAdaptiveDimColumnPercent([{ dimension: "班级常规纪律管理" }]), 22);
assert.equal(computeAdaptiveDimColumnPercent([{ dimension: "学生综合素质与德育发展指标" }]), 24);

// PDF HTML 验证：包含一级/二级指标分类标题、自适应列宽、主体先行、中文月日与语义加扣分及内联 dataURL 现场照片
const fullPdf = buildClassReportPdfHtml(fullPayload, imageAssets);
assert.ok(fullPdf.includes("成都市实验小学 班级评价报表"));
assert.ok(fullPdf.includes("班级排行榜（原始流水净得分）"));
assert.ok(fullPdf.includes("班级评价明细小结（按一级 / 二级指标分类）"));
assert.ok(fullPdf.includes('class="dim-cell"'));
assert.ok(fullPdf.includes("width:16%"));
assert.ok(fullPdf.includes("width:84%"));
assert.ok(fullPdf.includes("1. 健体班级"));
assert.ok(fullPdf.includes("2. 美净班级"));
assert.ok(fullPdf.includes("1.1 健康护眼") || fullPdf.includes("1.2 健康护眼"));
assert.ok(fullPdf.includes("早操体锻"));
assert.ok(fullPdf.includes("班级清洁"));
assert.ok(fullPdf.includes('<strong class="detail-class">一年级1班：</strong><span class="detail-finding">早操队列整齐、精神饱满，获得表扬。</span>'));
assert.ok(fullPdf.includes('<strong class="detail-class">一年级2班：</strong><span class="detail-finding">队列中有学生说话，已现场提醒。</span>'));
assert.ok(fullPdf.includes("指标：精神风貌"));
assert.ok(fullPdf.includes("日期：11月26日"));
assert.ok(fullPdf.includes("日期：11月25日"));
assert.equal(fullPdf.includes("11.26"), false, "PDF 日期不应使用容易误认为小数分值的点分格式");
assert.ok(fullPdf.includes("加0.4分"));
assert.ok(fullPdf.includes("扣1分"));
assert.ok(fullPdf.includes("评价人：王东桦"));
assert.ok(fullPdf.includes("评价人：林晓梅"));
assert.ok(fullPdf.includes("detail-item--positive"));
assert.ok(fullPdf.includes("detail-item--negative"));
assert.ok(fullPdf.includes('class="detail-photo" src="data:image/jpeg;base64,/9j/4AAQ/9k="'));
assert.ok(fullPdf.includes('class="detail-photo" src="data:image/jpeg;base64,/9j/4QAS/9k="'));

// 仅选评价概况与排行榜时，PDF 不渲染明细小结表
const summaryOnlyPdf = buildClassReportPdfHtml({
  ...basePayload,
  sections: {
    overview: true,
    ranking: true,
    positiveDetails: false,
    negativeDetails: false,
  },
});
assert.ok(summaryOnlyPdf.includes("评价概况"));
assert.ok(summaryOnlyPdf.includes("班级排行榜"));
assert.equal(summaryOnlyPdf.includes("班级评价明细小结"), false);

console.log("班级评价报表按指标分类与内嵌图片 Excel/PDF 导出单测通过");
