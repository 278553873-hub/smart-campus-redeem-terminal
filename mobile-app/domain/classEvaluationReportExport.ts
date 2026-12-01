import {
  getClassEvaluationScoreChange,
  type ClassEvaluationRecord,
} from "./classEvaluationAssistantV2.ts";
import {
  formatClassReportClassName,
  formatClassReportScore,
  getClassReportIndicators,
  type ClassReportClass,
  type ClassReportIndicator,
  type ClassReportOverview,
  type ClassReportPeriod,
  type ClassReportRankingBasis,
} from "./classEvaluationReport.ts";
import {
  buildXlsxWorkbook,
  type XlsxRow,
  type XlsxSheetImage,
  type XlsxSheetSpec,
} from "./xlsxBinaryBuilder.ts";

export type ClassReportExportSectionKey =
  | "overview"
  | "ranking"
  | "positiveDetails"
  | "negativeDetails";

export interface ClassReportExportSections {
  overview: boolean;
  ranking: boolean;
  positiveDetails: boolean;
  negativeDetails: boolean;
}

export const DEFAULT_CLASS_REPORT_EXPORT_SECTIONS: ClassReportExportSections = {
  overview: true,
  ranking: true,
  positiveDetails: true,
  negativeDetails: true,
};

export interface ClassReportExportRankingRow {
  rank: number;
  gradeName: string;
  className: string;
  score: number;
  deduction: number;
}

export interface ClassReportExportPayload {
  schoolName: string;
  period: ClassReportPeriod;
  periodLabel: string;
  scopeLabel: string;
  exportDate: string;
  assessmentCycleLabel: string;
  rankingBasis: ClassReportRankingBasis;
  overview: ClassReportOverview;
  ranking: ReadonlyArray<ClassReportExportRankingRow>;
  records: ReadonlyArray<ClassEvaluationRecord>;
  classes: ReadonlyArray<ClassReportClass>;
  dimensions: ReadonlyArray<string>;
  sections: ClassReportExportSections;
}

export interface ExportResolvedImage {
  bytes: Uint8Array;
  dataUrl: string;
  width: number;
  height: number;
}

export type ExportImageAssetMap = Readonly<Record<string, ExportResolvedImage>>;

export interface ClassReportExportDetailEntry {
  id: string;
  direction: "positive" | "negative";
  date: string;
  shortDate: string;
  gradeName: string;
  className: string;
  dimension: string;
  category: string;
  indicator: string;
  scoreChange: number;
  finding: string;
  rule: string;
  evaluator: string;
  images: string[];
}

export interface ClassReportIndicatorCategoryGroup {
  category: string;
  recordCount: number;
  items: ClassReportExportDetailEntry[];
}

export interface ClassReportIndicatorDimensionGroup {
  dimension: string;
  recordCount: number;
  categories: ClassReportIndicatorCategoryGroup[];
}

export type ClassReportPdfDimensionGroup = ClassReportIndicatorDimensionGroup;

interface IndicatorSummaryFlatRow {
  dimension: string;
  category: string;
  leaf: string;
  amount: number;
  recordCount: number;
  classCount: number;
  classNames: string;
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
  "十一",
  "十二",
];

function formatChineseIndex(index: number) {
  return CN_SECTION_NUMERALS[index] ?? String(index + 1);
}

export function hasSelectedClassReportExportSection(
  sections: ClassReportExportSections,
) {
  return (
    sections.overview ||
    sections.ranking ||
    sections.positiveDetails ||
    sections.negativeDetails
  );
}

export function formatExportRank(rank: number) {
  return rank < 10 ? `0${rank}` : String(rank);
}

export function formatExportScore(
  score: number,
  rankingBasis: ClassReportRankingBasis,
) {
  return `${formatClassReportScore(score, rankingBasis)}分`;
}

function formatActionDelta(delta: number) {
  const abs = Math.abs(delta);
  return delta > 0 ? `加${abs}分` : `扣${abs}分`;
}

function formatChineseDate(date: string, includeYear = false) {
  const parts = date.split("-");
  if (parts.length !== 3) return date;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!Number.isFinite(month) || !Number.isFinite(day)) return date;
  return includeYear && Number.isFinite(year)
    ? `${year}年${month}月${day}日`
    : `${month}月${day}日`;
}

export function buildClassReportExportFileBaseName(
  payload: Pick<
    ClassReportExportPayload,
    "schoolName" | "periodLabel" | "scopeLabel" | "sections"
  >,
) {
  const onlyDetails =
    !payload.sections.overview &&
    !payload.sections.ranking &&
    (payload.sections.positiveDetails || payload.sections.negativeDetails);
  const docLabel = onlyDetails ? "班级评价明细" : "班级评价报表";
  const raw = `${payload.schoolName}_${docLabel}_${payload.periodLabel}_${payload.scopeLabel}`;
  return raw
    .replace(/[\\/:*?"<>|\s]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");
}

export function buildClassReportDetailEntries(
  payload: Pick<ClassReportExportPayload, "records" | "classes">,
  direction: "positive" | "negative",
): ClassReportExportDetailEntry[] {
  const classMap = new Map(payload.classes.map((item) => [item.id, item]));
  return payload.records
    .filter((record) => {
      const delta = getClassEvaluationScoreChange(record);
      return direction === "positive" ? delta > 0 : delta < 0;
    })
    .map((record) => {
      const classInfo = classMap.get(record.classId);
      const className = formatClassReportClassName(classInfo, record.classId);
      const [dimension, category, leaf] = record.indicatorPath;
      return {
        id: record.id,
        direction,
        date: record.date,
        shortDate: formatChineseDate(record.date, false),
        gradeName: classInfo?.gradeName ?? "",
        className,
        dimension: dimension || record.dimension || "其他指标",
        category: category || "其他分类",
        indicator: leaf || record.indicator || "常规评价",
        scoreChange: getClassEvaluationScoreChange(record),
        finding: record.finding,
        rule: record.rule,
        evaluator: record.evaluator?.trim() || "值周教师",
        images: Array.isArray(record.images)
          ? record.images.filter((src): src is string => Boolean(src?.trim()))
          : [],
      };
    })
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) ||
        zhCollator.compare(a.className, b.className) ||
        zhCollator.compare(a.indicator, b.indicator),
    );
}

/**
 * 收集本次待导出评价明细涉及的所有去重图片地址（未勾选明细时返回空数组）。
 */
export function collectClassReportExportImageUrls(
  payload: Pick<
    ClassReportExportPayload,
    "records" | "classes" | "sections"
  >,
): string[] {
  const urls = new Set<string>();
  if (payload.sections.positiveDetails) {
    for (const entry of buildClassReportDetailEntries(payload, "positive")) {
      for (const src of entry.images) urls.add(src);
    }
  }
  if (payload.sections.negativeDetails) {
    for (const entry of buildClassReportDetailEntries(payload, "negative")) {
      for (const src of entry.images) urls.add(src);
    }
  }
  return Array.from(urls);
}

/**
 * 按「一级指标 → 二级指标 → 评价记录明细」层级归类，保留学校指标配置顺序。
 */
export function buildClassReportIndicatorGroups(
  entries: ReadonlyArray<ClassReportExportDetailEntry>,
  dimensions: ReadonlyArray<string>,
): ClassReportIndicatorDimensionGroup[] {
  if (!entries.length) return [];

  const byDimension = new Map<string, ClassReportExportDetailEntry[]>();
  for (const entry of entries) {
    const list = byDimension.get(entry.dimension) ?? [];
    list.push(entry);
    byDimension.set(entry.dimension, list);
  }

  const orderedDimensions: string[] = [];
  for (const dim of dimensions) {
    if (byDimension.has(dim)) orderedDimensions.push(dim);
  }
  for (const dim of byDimension.keys()) {
    if (!orderedDimensions.includes(dim)) orderedDimensions.push(dim);
  }

  return orderedDimensions.map((dimension) => {
    const dimItems = byDimension.get(dimension) ?? [];
    const byCategory = new Map<string, ClassReportExportDetailEntry[]>();
    for (const item of dimItems) {
      const cat = item.category || "其他分类";
      const list = byCategory.get(cat) ?? [];
      list.push(item);
      byCategory.set(cat, list);
    }

    const categories: ClassReportIndicatorCategoryGroup[] = Array.from(
      byCategory.entries(),
    )
      .sort(([catA], [catB]) => zhCollator.compare(catA, catB))
      .map(([category, items]) => {
        const sorted = [...items].sort((a, b) => {
          if (a.direction !== b.direction) {
            return a.direction === "positive" ? -1 : 1;
          }
          return (
            zhCollator.compare(a.indicator, b.indicator) ||
            b.date.localeCompare(a.date) ||
            zhCollator.compare(a.className, b.className)
          );
        });
        return {
          category,
          recordCount: sorted.length,
          items: sorted,
        };
      });

    return {
      dimension,
      recordCount: dimItems.length,
      categories,
    };
  });
}

export function buildClassReportPdfGroups(
  payload: Pick<
    ClassReportExportPayload,
    "records" | "classes" | "dimensions" | "sections"
  >,
): ClassReportPdfDimensionGroup[] {
  const positiveItems = payload.sections.positiveDetails
    ? buildClassReportDetailEntries(payload, "positive")
    : [];
  const negativeItems = payload.sections.negativeDetails
    ? buildClassReportDetailEntries(payload, "negative")
    : [];
  return buildClassReportIndicatorGroups(
    [...positiveItems, ...negativeItems],
    payload.dimensions,
  );
}

function flattenIndicatorsForExport(
  indicators: readonly ClassReportIndicator[],
  classes: readonly ClassReportClass[],
  dimensions: readonly string[],
): IndicatorSummaryFlatRow[] {
  const classMap = new Map(classes.map((item) => [item.id, item]));
  const dimOrder = new Map(dimensions.map((dim, idx) => [dim, idx]));
  const rows: IndicatorSummaryFlatRow[] = [];
  for (const dimension of indicators) {
    for (const category of dimension.children) {
      for (const leaf of category.children) {
        if (leaf.recordCount <= 0) continue;
        const names = Array.from(
          new Set(
            leaf.classIds.map((id) =>
              formatClassReportClassName(classMap.get(id), id),
            ),
          ),
        ).sort((a, b) => zhCollator.compare(a, b));
        rows.push({
          dimension: dimension.name,
          category: category.name,
          leaf: leaf.name,
          amount: leaf.amount,
          recordCount: leaf.recordCount,
          classCount: names.length,
          classNames: names.join("、"),
        });
      }
    }
  }
  return rows.sort((a, b) => {
    const orderA = dimOrder.get(a.dimension) ?? 999;
    const orderB = dimOrder.get(b.dimension) ?? 999;
    if (orderA !== orderB) return orderA - orderB;
    return (
      zhCollator.compare(a.dimension, b.dimension) ||
      zhCollator.compare(a.category, b.category) ||
      b.recordCount - a.recordCount ||
      b.amount - a.amount ||
      zhCollator.compare(a.leaf, b.leaf)
    );
  });
}

function escapeHtml(value: string | number) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function estimateTextRowHeightPt(finding: string, rule: string): number {
  const findingLines = Math.max(1, Math.ceil(finding.length / 17));
  const ruleLines = Math.max(1, Math.ceil(rule.length / 13));
  const lines = Math.max(findingLines, ruleLines);
  return Math.max(24, lines * 15 + 8);
}

function fitExcelThumbSize(width: number, height: number) {
  const maxW = 78;
  const maxH = 56;
  const ratio = width > 0 && height > 0 ? width / height : 4 / 3;
  let drawH = maxH;
  let drawW = Math.round(drawH * ratio);
  if (drawW > maxW) {
    drawW = maxW;
    drawH = Math.max(24, Math.round(drawW / ratio));
  }
  return { drawW, drawH };
}

/**
 * 构建标准 OOXML (.xlsx) 字节流：
 * - 明细页按「一级指标 → 二级指标 → 三级指标/记录明细」层级分组呈现；
 * - 带有现场照片的记录自动增高行高，并将真实 JPEG 缩略图嵌入「现场照片」列单元格内。
 */
export function buildClassReportXlsxBytes(
  payload: ClassReportExportPayload,
  imageAssets: ExportImageAssetMap = {},
): Uint8Array {
  const sheets: XlsxSheetSpec[] = [];
  const metaLine = `统计周期：${payload.periodLabel}   统计范围：${payload.scopeLabel}   导出日期：${payload.exportDate}`;
  const rankingBasisLabel =
    payload.rankingBasis === "assessed"
      ? `${payload.assessmentCycleLabel}考核得分`
      : "原始流水净得分";

  if (payload.sections.overview) {
    const rows: XlsxRow[] = [
      {
        heightPt: 28,
        cells: [
          {
            value: `${payload.schoolName} 班级评价概况`,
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
          { value: "说明", style: "header" },
        ],
      },
      {
        heightPt: 24,
        cells: [
          { value: "评价总条数", style: "cell" },
          { value: `${payload.overview.totalCount}条`, style: "cellRight" },
          {
            value: `统计周期 ${payload.periodLabel}，范围 ${payload.scopeLabel}`,
            style: "cell",
          },
        ],
      },
      {
        heightPt: 24,
        cells: [
          { value: "表扬记录", style: "cell" },
          {
            value: `${payload.overview.positiveCount}条（占比 ${payload.overview.positiveRatio}%）`,
            style: "positive",
          },
          {
            value: `累计加分 +${payload.overview.addition}分，涉及 ${payload.overview.positiveClassCount} 个班`,
            style: "cell",
          },
        ],
      },
      {
        heightPt: 24,
        cells: [
          { value: "待改进记录", style: "cell" },
          {
            value: `${payload.overview.negativeCount}条（占比 ${payload.overview.negativeRatio}%）`,
            style: "negative",
          },
          {
            value: `累计扣分 -${payload.overview.deduction}分，涉及 ${payload.overview.negativeClassCount} 个班`,
            style: "cell",
          },
        ],
      },
      {
        heightPt: 24,
        cells: [
          { value: "评价覆盖班级", style: "cell" },
          {
            value: `${payload.overview.evaluatedClassCount} / ${payload.overview.totalClassCount}班（${payload.overview.coverageRate}%）`,
            style: "cellRight",
          },
          {
            value: `当前学校按${payload.assessmentCycleLabel}考核`,
            style: "cell",
          },
        ],
      },
    ];
    sheets.push({
      name: "评价概况",
      columnWidths: [18, 26, 44],
      rows,
    });
  }

  if (payload.sections.ranking) {
    const scoreHeader =
      payload.rankingBasis === "assessed" ? "总分" : "净得分";
    const rows: XlsxRow[] = [
      {
        heightPt: 28,
        cells: [
          {
            value: `${payload.schoolName} 班级排行榜`,
            style: "title",
            mergeAcross: 4,
          },
        ],
      },
      {
        heightPt: 20,
        cells: [
          {
            value: `${metaLine}   排行口径：${rankingBasisLabel}`,
            style: "meta",
            mergeAcross: 4,
          },
        ],
      },
      {
        heightPt: 24,
        cells: [
          { value: "名次", style: "header" },
          { value: "年级", style: "header" },
          { value: "班级", style: "header" },
          { value: scoreHeader, style: "header" },
          { value: "扣分", style: "header" },
        ],
      },
    ];

    if (!payload.ranking.length) {
      rows.push({
        heightPt: 26,
        cells: [
          {
            value: "当前周期与范围暂无班级排行数据",
            style: "empty",
            mergeAcross: 4,
          },
        ],
      });
    } else {
      for (const item of payload.ranking) {
        rows.push({
          heightPt: 22,
          cells: [
            { value: formatExportRank(item.rank), style: "cellCenter" },
            { value: item.gradeName, style: "cellCenter" },
            { value: item.className, style: "cell" },
            {
              value: formatExportScore(item.score, payload.rankingBasis),
              style: "cellRight",
            },
            {
              value: `扣${item.deduction}分`,
              style: item.deduction > 0 ? "negative" : "cellRight",
            },
          ],
        });
      }
    }

    sheets.push({
      name: "班级排行榜",
      columnWidths: [10, 14, 20, 17, 15],
      rows,
    });
  }

  const appendDetailSheets = (direction: "positive" | "negative") => {
    const isPositive = direction === "positive";
    const titleLabel = isPositive ? "表扬明细" : "待改进明细";
    const summaryTitle = isPositive ? "表扬指标汇总" : "待改进指标汇总";
    const scoreHeader = isPositive ? "加分" : "扣分";
    const entries = buildClassReportDetailEntries(payload, direction);
    const groups = buildClassReportIndicatorGroups(entries, payload.dimensions);

    const maxPhotosPerRow = entries.reduce(
      (max, entry) => Math.max(max, entry.images.length),
      0,
    );
    const photoColumnWidth =
      maxPhotosPerRow > 0
        ? Math.max(16, Math.min(46, maxPhotosPerRow * 13 + 3))
        : 12;

    const detailRows: XlsxRow[] = [
      {
        heightPt: 28,
        cells: [
          {
            value: `${payload.schoolName} 班级评价${titleLabel}（按指标分类）`,
            style: "title",
            mergeAcross: 9,
          },
        ],
      },
      {
        heightPt: 20,
        cells: [
          {
            value: `${metaLine}   共 ${entries.length} 条（一级指标 ${groups.length} 类）`,
            style: "meta",
            mergeAcross: 9,
          },
        ],
      },
      {
        heightPt: 24,
        cells: [
          { value: "序号", style: "header" },
          { value: "班级", style: "header" },
          { value: "评价详情", style: "header" },
          { value: "三级指标", style: "header" },
          { value: "评价日期", style: "header" },
          { value: scoreHeader, style: "header" },
          { value: "评价人", style: "header" },
          { value: "年级", style: "header" },
          { value: "计分规则", style: "header" },
          { value: "现场照片", style: "header" },
        ],
      },
    ];

    const sheetImages: XlsxSheetImage[] = [];

    if (!groups.length) {
      detailRows.push({
        heightPt: 26,
        cells: [
          {
            value: `当前统计周期与范围暂无${titleLabel}记录`,
            style: "empty",
            mergeAcross: 9,
          },
        ],
      });
    } else {
      let rowSerial = 0;
      groups.forEach((dimGroup, dimIndex) => {
        detailRows.push({
          heightPt: 26,
          cells: [
            {
              value: `${formatChineseIndex(dimIndex)}、一级指标：${dimGroup.dimension}（共 ${dimGroup.recordCount} 条，含 ${dimGroup.categories.length} 个二级指标）`,
              style: "groupL1",
              mergeAcross: 9,
            },
          ],
        });

        dimGroup.categories.forEach((catGroup, catIndex) => {
          detailRows.push({
            heightPt: 22,
            cells: [
              {
                value: `　${dimIndex + 1}.${catIndex + 1} 二级指标：${catGroup.category}（${catGroup.recordCount} 条）`,
                style: "groupL2",
                mergeAcross: 9,
              },
            ],
          });

          catGroup.items.forEach((entry) => {
            rowSerial += 1;
            const currentRowIndex = detailRows.length;
            const resolvedPhotos = entry.images
              .map((src) => ({ src, asset: imageAssets[src] }))
              .filter(
                (item): item is { src: string; asset: ExportResolvedImage } =>
                  Boolean(item.asset && item.asset.bytes.byteLength > 0),
              );

            let photoCellText = "—";
            let rowHeightPt = estimateTextRowHeightPt(
              entry.finding,
              entry.rule,
            );

            if (resolvedPhotos.length > 0) {
              photoCellText = "";
              rowHeightPt = Math.max(rowHeightPt, 60);
              const cellHeightPx = Math.round((rowHeightPt * 4) / 3);
              let offsetX = 6;
              resolvedPhotos.forEach(({ src, asset }) => {
                const { drawW, drawH } = fitExcelThumbSize(
                  asset.width,
                  asset.height,
                );
                sheetImages.push({
                  assetKey: src,
                  jpegBytes: asset.bytes,
                  col: 9,
                  row: currentRowIndex,
                  offsetXPx: offsetX,
                  offsetYPx: Math.max(4, Math.round((cellHeightPx - drawH) / 2)),
                  widthPx: drawW,
                  heightPx: drawH,
                });
                offsetX += drawW + 6;
              });
            } else if (entry.images.length > 0) {
              photoCellText = `现场照片 ${entry.images.length} 张`;
            }

            detailRows.push({
              heightPt: rowHeightPt,
              cells: [
                { value: rowSerial, style: "cellCenter", type: "number" },
                { value: entry.className, style: "cell" },
                {
                  value: entry.finding,
                  style: isPositive ? "cell" : "negativeText",
                },
                { value: entry.indicator, style: "cell" },
                { value: entry.date, style: "cellCenter" },
                {
                  value: formatActionDelta(entry.scoreChange),
                  style: isPositive ? "positive" : "negative",
                },
                { value: entry.evaluator, style: "cellCenter" },
                { value: entry.gradeName, style: "cellCenter" },
                { value: entry.rule, style: "cell" },
                { value: photoCellText, style: "cellCenter" },
              ],
            });
          });
        });
      });
    }

    sheets.push({
      name: titleLabel,
      columnWidths: [7, 14, 36, 15, 13, 11, 11, 10, 28, photoColumnWidth],
      rows: detailRows,
      images: sheetImages,
    });

    const indicatorRows = flattenIndicatorsForExport(
      getClassReportIndicators(payload.records, direction),
      payload.classes,
      payload.dimensions,
    );
    if (indicatorRows.length) {
      const summaryRows: XlsxRow[] = [
        {
          heightPt: 28,
          cells: [
            {
              value: `${payload.schoolName} ${summaryTitle}`,
              style: "title",
              mergeAcross: 7,
            },
          ],
        },
        {
          heightPt: 20,
          cells: [{ value: metaLine, style: "meta", mergeAcross: 7 }],
        },
        {
          heightPt: 24,
          cells: [
            { value: "序号", style: "header" },
            { value: "一级指标", style: "header" },
            { value: "二级指标", style: "header" },
            { value: "三级指标", style: "header" },
            { value: isPositive ? "加分合计" : "扣分合计", style: "header" },
            { value: "记录条数", style: "header" },
            { value: "涉及班级数", style: "header" },
            { value: "涉及班级", style: "header" },
          ],
        },
        ...indicatorRows.map((row, index): XlsxRow => ({
          heightPt: 22,
          cells: [
            { value: index + 1, style: "cellCenter", type: "number" },
            { value: row.dimension, style: "cell" },
            { value: row.category, style: "cell" },
            { value: row.leaf, style: "cell" },
            {
              value: isPositive ? `+${row.amount}分` : `-${row.amount}分`,
              style: isPositive ? "positive" : "negative",
            },
            { value: `${row.recordCount}条`, style: "cellRight" },
            { value: `${row.classCount}个`, style: "cellRight" },
            { value: row.classNames, style: "cell" },
          ],
        })),
      ];
      sheets.push({
        name: summaryTitle,
        columnWidths: [7, 14, 16, 16, 12, 11, 12, 34],
        rows: summaryRows,
      });
    }
  };

  if (payload.sections.positiveDetails) appendDetailSheets("positive");
  if (payload.sections.negativeDetails) appendDetailSheets("negative");

  return buildXlsxWorkbook(sheets);
}

/**
 * 根据一级指标最长名称自适应计算左侧列宽占比（16%~24%），
 * 4~8 字一级指标单行展示且留白充裕，同时保证右侧明细宽度 ≥ 76%。
 */
export function computeAdaptiveDimColumnPercent(
  groups: ReadonlyArray<{ dimension: string }>,
): number {
  let maxVisualChars = 4;
  for (const group of groups) {
    let visual = 0;
    for (const ch of group.dimension) {
      visual += ch.charCodeAt(0) > 127 ? 1 : 0.55;
    }
    if (visual > maxVisualChars) maxVisualChars = visual;
  }
  // 估算含序号（约 1.5 字）与两侧留白后的列宽占比（基准 710px，13px 字号）
  const neededPx = (maxVisualChars + 1.5) * 13 + 28;
  const pct = Math.ceil((neededPx / 710) * 100);
  return Math.max(16, Math.min(24, pct));
}

export function buildClassReportPdfHtml(
  payload: ClassReportExportPayload,
  imageAssets: ExportImageAssetMap = {},
) {
  const onlyDetails =
    !payload.sections.overview &&
    !payload.sections.ranking &&
    (payload.sections.positiveDetails || payload.sections.negativeDetails);
  const documentTitle = `${payload.schoolName} ${onlyDetails ? "班级评价明细小结" : "班级评价报表"}`;
  const fileTitle = buildClassReportExportFileBaseName(payload);
  const rankingBasisLabel =
    payload.rankingBasis === "assessed"
      ? `${payload.assessmentCycleLabel}考核得分`
      : "原始流水净得分";

  const overviewHtml = payload.sections.overview
    ? `
      <section class="section-block">
        <table class="official-table summary-table">
          <colgroup>
            <col style="width:18%" />
            <col style="width:32%" />
            <col style="width:18%" />
            <col style="width:32%" />
          </colgroup>
          <thead>
            <tr><th colspan="4" class="banner-cell">评价概况</th></tr>
          </thead>
          <tbody>
            <tr>
              <td class="label-cell">评价总条数</td>
              <td class="value-cell"><strong>${payload.overview.totalCount}</strong> 条</td>
              <td class="label-cell">评价覆盖班级</td>
              <td class="value-cell"><strong>${payload.overview.evaluatedClassCount} / ${payload.overview.totalClassCount}</strong> 班（${payload.overview.coverageRate}%）</td>
            </tr>
            <tr>
              <td class="label-cell">表扬记录</td>
              <td class="value-cell"><strong>${payload.overview.positiveCount}</strong> 条（占比 ${payload.overview.positiveRatio}%，+${payload.overview.addition}分）</td>
              <td class="label-cell">待改进记录</td>
              <td class="value-cell negative-text"><strong>${payload.overview.negativeCount}</strong> 条（占比 ${payload.overview.negativeRatio}%，-${payload.overview.deduction}分）</td>
            </tr>
          </tbody>
        </table>
      </section>`
    : "";

  const rankingHtml = (() => {
    if (!payload.sections.ranking) return "";
    const scoreColLabel =
      payload.rankingBasis === "assessed" ? "总分" : "净得分";
    const deductionColLabel = "扣分";
    const usePairedGrid = payload.ranking.length > 10;
    const rowsHtml = (() => {
      if (!payload.ranking.length) {
        return `<tr><td colspan="${usePairedGrid ? 8 : 4}" class="empty-cell">当前统计周期与范围暂无班级排行数据</td></tr>`;
      }
      if (!usePairedGrid) {
        return payload.ranking
          .map(
            (item) => `
              <tr>
                <td class="center-cell num">${formatExportRank(item.rank)}</td>
                <td>${escapeHtml(item.className)}</td>
                <td class="right-cell num">${escapeHtml(formatExportScore(item.score, payload.rankingBasis))}</td>
                <td class="right-cell num ${item.deduction > 0 ? "negative-text" : ""}">扣${item.deduction}分</td>
              </tr>`,
          )
          .join("");
      }
      const half = Math.ceil(payload.ranking.length / 2);
      return Array.from({ length: half }, (_, index) => {
        const left = payload.ranking[index];
        const right = payload.ranking[index + half];
        const renderHalf = (
          entry?: ClassReportExportRankingRow,
          isRight = false,
        ) => {
          const splitClass = isRight ? " split-left" : "";
          if (!entry) {
            return `<td class="center-cell${splitClass}"></td><td></td><td></td><td></td>`;
          }
          return `
            <td class="center-cell num${splitClass}">${formatExportRank(entry.rank)}</td>
            <td>${escapeHtml(entry.className)}</td>
            <td class="right-cell num">${escapeHtml(formatExportScore(entry.score, payload.rankingBasis))}</td>
            <td class="right-cell num ${entry.deduction > 0 ? "negative-text" : ""}">扣${entry.deduction}分</td>`;
        };
        return `<tr>${renderHalf(left)}${renderHalf(right, true)}</tr>`;
      }).join("");
    })();

    const headCols = usePairedGrid
      ? `
        <tr class="subhead-row">
          <th style="width:7%">名次</th>
          <th style="width:19%">班级</th>
          <th style="width:12%">${scoreColLabel}</th>
          <th style="width:12%">${deductionColLabel}</th>
          <th class="split-left" style="width:7%">名次</th>
          <th style="width:19%">班级</th>
          <th style="width:12%">${scoreColLabel}</th>
          <th style="width:12%">${deductionColLabel}</th>
        </tr>`
      : `
        <tr class="subhead-row">
          <th style="width:14%">名次</th>
          <th style="width:38%">班级</th>
          <th style="width:24%">${scoreColLabel}</th>
          <th style="width:24%">${deductionColLabel}</th>
        </tr>`;

    const rankingColgroup = usePairedGrid
      ? `<colgroup>
          <col style="width:7%" /><col style="width:19%" /><col style="width:12%" /><col style="width:12%" />
          <col style="width:7%" /><col style="width:19%" /><col style="width:12%" /><col style="width:12%" />
        </colgroup>`
      : `<colgroup>
          <col style="width:14%" /><col style="width:38%" /><col style="width:24%" /><col style="width:24%" />
        </colgroup>`;

    return `
      <section class="section-block">
        <table class="official-table ranking-table">
          ${rankingColgroup}
          <thead>
            <tr><th colspan="${usePairedGrid ? 8 : 4}" class="banner-cell">班级排行榜（${escapeHtml(rankingBasisLabel)}）</th></tr>
            ${headCols}
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </section>`;
  })();

  const detailsHtml = (() => {
    if (!payload.sections.positiveDetails && !payload.sections.negativeDetails) {
      return "";
    }
    const groups = buildClassReportPdfGroups(payload);
    const bannerTitle =
      payload.sections.positiveDetails && payload.sections.negativeDetails
        ? "班级评价明细小结（按一级 / 二级指标分类）"
        : payload.sections.positiveDetails
          ? "班级评价表扬明细小结（按一级 / 二级指标分类）"
          : "班级评价待改进明细小结（按一级 / 二级指标分类）";

    const spansCrossYear =
      payload.period.startDate.slice(0, 4) !== payload.period.endDate.slice(0, 4);

    const bodyRows = !groups.length
      ? `<tr><td colspan="2" class="empty-cell">当前统计周期与范围内暂无所选评价明细记录。</td></tr>`
      : groups
          .map((group, groupIndex) => {
            const subcatBlocksHtml = group.categories
              .map((catGroup, catIndex) => {
                const itemsHtml = catGroup.items
                  .map((item, itemIndex) => {
                    const isNegative = item.direction === "negative";
                    const tag = isNegative ? "待改进" : "表扬";
                    const dateText = formatChineseDate(
                      item.date,
                      spansCrossYear,
                    );
                    const scoreText = formatActionDelta(item.scoreChange);
                    const photosHtml = item.images.length
                      ? `<div class="detail-photos">${item.images
                          .map((src, photoIdx) => {
                            const resolved = imageAssets[src];
                            const imgSrc = resolved?.dataUrl ?? src;
                            return `<img class="detail-photo" src="${escapeHtml(imgSrc)}" alt="现场照片${photoIdx + 1}" />`;
                          })
                          .join("")}</div>`
                      : "";
                    return `
                      <li class="detail-item ${isNegative ? "detail-item--negative" : "detail-item--positive"}">
                        <span class="detail-num">${itemIndex + 1}.</span>
                        <div class="detail-body">
                          <div class="detail-main">
                            <span class="detail-tag ${isNegative ? "detail-tag--negative" : "detail-tag--positive"}">${tag}</span>
                            <strong class="detail-class">${escapeHtml(item.className)}：</strong><span class="detail-finding">${escapeHtml(item.finding)}</span>
                          </div>
                          <div class="detail-meta">
                            <span class="detail-meta-item">指标：${escapeHtml(item.indicator)}</span>
                            <span class="detail-meta-sep" aria-hidden="true">|</span>
                            <span class="detail-meta-item">日期：${escapeHtml(dateText)}</span>
                            <span class="detail-meta-sep" aria-hidden="true">|</span>
                            <span class="detail-meta-score ${isNegative ? "detail-meta-score--negative" : "detail-meta-score--positive"}">${escapeHtml(scoreText)}</span>
                            <span class="detail-meta-sep" aria-hidden="true">|</span>
                            <span class="detail-meta-item">评价人：${escapeHtml(item.evaluator)}</span>
                          </div>
                          ${photosHtml}
                        </div>
                      </li>`;
                  })
                  .join("");

                return `
                  <div class="subcat-block">
                    <div class="subcat-head">
                      <span class="subcat-title">${groupIndex + 1}.${catIndex + 1} ${escapeHtml(catGroup.category)}</span>
                      <span class="subcat-count">（${catGroup.recordCount}条）</span>
                    </div>
                    <ol class="detail-list">${itemsHtml}</ol>
                  </div>`;
              })
              .join("");

            return `
              <tr class="dim-group-row">
                <td class="dim-cell">
                  <div class="dim-title">${groupIndex + 1}. ${escapeHtml(group.dimension)}</div>
                  <div class="dim-sub">共 ${group.recordCount} 条</div>
                </td>
                <td class="detail-cell">
                  ${subcatBlocksHtml}
                </td>
              </tr>`;
          })
          .join("");

    const dimColPercent = computeAdaptiveDimColumnPercent(groups);
    const detailColPercent = 100 - dimColPercent;

    return `
      <section class="section-block">
        <table class="official-table detail-table">
          <colgroup>
            <col style="width:${dimColPercent}%" />
            <col style="width:${detailColPercent}%" />
          </colgroup>
          <thead>
            <tr><th colspan="2" class="banner-cell">${bannerTitle}</th></tr>
            <tr class="subhead-row">
              <th style="width:${dimColPercent}%">一级指标</th>
              <th style="width:${detailColPercent}%">评价明细（按二级指标分类）</th>
            </tr>
          </thead>
          <tbody>${bodyRows}</tbody>
        </table>
      </section>`;
  })();

  const detailLegend =
    payload.sections.positiveDetails || payload.sections.negativeDetails
      ? "评价明细按一级指标与二级指标分层归类，主体先行展示班级与事实内容，下方标注对应三级指标、日期、加扣分与评价人，附现场照片同步导出，"
      : "";

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(fileTitle)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 14mm 12mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #111827;
      font-family: "Songti SC", "STSong", "SimSun", "PingFang SC", "Microsoft YaHei", serif;
      font-size: 10.5pt;
      line-height: 1.55;
    }
    .doc-page {
      width: 100%;
      max-width: 186mm;
      margin: 0 auto;
    }
    .doc-header {
      text-align: center;
      margin-bottom: 12px;
    }
    .doc-title {
      margin: 0 0 8px;
      font-size: 16.5pt;
      font-weight: 700;
      letter-spacing: 0.4px;
      color: #111827;
    }
    .doc-meta {
      margin: 3px 0;
      font-size: 10.5pt;
      font-weight: 700;
      color: #1f2937;
    }
    .doc-meta--sub {
      font-weight: 500;
      font-size: 9.8pt;
      color: #374151;
    }
    .section-block {
      margin-top: 10px;
    }
    .official-table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      border: 1px solid #2b2f36;
    }
    .official-table th,
    .official-table td {
      border: 1px solid #2b2f36;
      padding: 6px 8px;
      vertical-align: middle;
      word-break: break-word;
    }
    .official-table thead {
      display: table-header-group;
    }
    .banner-cell {
      background: #cfd9eb;
      color: #111827;
      font-size: 12pt;
      font-weight: 700;
      text-align: center;
      letter-spacing: 0.6px;
      padding: 7px 10px !important;
    }
    .subhead-row th {
      background: #eef2f8;
      color: #1f2937;
      font-size: 9.5pt;
      font-weight: 700;
      text-align: center;
      padding: 5px 6px !important;
    }
    .label-cell {
      width: 18%;
      background: #eef2f8;
      font-weight: 700;
      text-align: center;
      color: #1f2937;
    }
    .value-cell {
      width: 32%;
      background: #ffffff;
    }
    .ranking-table td {
      font-size: 9.5pt;
      padding: 4.5px 6px;
    }
    .split-left {
      border-left: 1.5px solid #2b2f36 !important;
    }
    .center-cell {
      text-align: center;
    }
    .right-cell {
      text-align: right;
    }
    .num {
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .dim-cell {
      background: #eef2f8;
      vertical-align: top !important;
      text-align: center;
      padding: 9px 10px !important;
      color: #0f172a;
    }
    .dim-title {
      font-size: 10pt;
      font-weight: 700;
      line-height: 1.4;
      color: #0f172a;
      white-space: nowrap;
    }
    .dim-sub {
      margin-top: 4px;
      font-family: "PingFang SC", "Microsoft YaHei", sans-serif;
      font-size: 8.2pt;
      font-weight: 500;
      line-height: 1.35;
      color: #475569;
      white-space: nowrap;
    }
    .detail-cell {
      background: #ffffff;
      vertical-align: top !important;
      padding: 8px 11px !important;
    }
    .subcat-block {
      margin-bottom: 10px;
    }
    .subcat-block:last-child {
      margin-bottom: 0;
    }
    .subcat-head {
      display: flex;
      align-items: baseline;
      gap: 4px;
      background: #f6f8fc;
      border-left: 3px solid #3b63a8;
      padding: 3px 8px;
      margin-bottom: 6px;
      color: #1e293b;
      break-after: avoid;
      page-break-after: avoid;
    }
    .subcat-title {
      font-size: 9.8pt;
      font-weight: 700;
      line-height: 1.4;
    }
    .subcat-count {
      font-size: 8.8pt;
      font-weight: 500;
      color: #475569;
    }
    .detail-list {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .detail-item {
      display: flex;
      align-items: flex-start;
      gap: 6px;
      margin-bottom: 8px;
      padding-bottom: 7px;
      border-bottom: 1px dashed #e2e8f0;
      font-size: 9.8pt;
      line-height: 1.55;
      color: #111827;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .detail-item:last-child {
      margin-bottom: 0;
      padding-bottom: 0;
      border-bottom: none;
    }
    .detail-num {
      flex: none;
      min-width: 18px;
      font-size: 9.5pt;
      font-weight: 600;
      color: #475569;
      font-variant-numeric: tabular-nums;
      line-height: 1.65;
    }
    .detail-body {
      flex: 1;
      min-width: 0;
    }
    .detail-main {
      color: #111827;
      word-break: break-word;
      line-height: 1.6;
    }
    .detail-tag {
      display: inline-block;
      vertical-align: 1px;
      margin-right: 5px;
      padding: 0 5px;
      border-radius: 3px;
      font-family: "PingFang SC", "Microsoft YaHei", sans-serif;
      font-size: 8pt;
      font-weight: 700;
      line-height: 1.55;
      white-space: nowrap;
    }
    .detail-tag--positive {
      color: #16794b;
      background: #ecfdf3;
      border: 1px solid #abefc6;
    }
    .detail-tag--negative {
      color: #c81e1e;
      background: #fef2f2;
      border: 1px solid #fecaca;
    }
    .detail-class {
      font-weight: 700;
      color: #0f172a;
    }
    .detail-finding {
      color: #1f2937;
    }
    .detail-meta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px 7px;
      margin-top: 3px;
      font-family: "PingFang SC", "Microsoft YaHei", sans-serif;
      font-size: 8.5pt;
      line-height: 1.45;
      color: #526071;
    }
    .detail-meta-item {
      white-space: nowrap;
    }
    .detail-meta-sep {
      color: #cbd5e1;
      user-select: none;
    }
    .detail-meta-score {
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .detail-meta-score--positive {
      color: #16794b;
    }
    .detail-meta-score--negative {
      color: #c81e1e;
    }
    .detail-photos {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 6px;
    }
    .detail-photo {
      width: 96px;
      height: 72px;
      object-fit: cover;
      border-radius: 3px;
      border: 1px solid #cbd5e1;
      display: block;
      background: #f8fafc;
    }
    .negative-text {
      color: #c81e1e;
    }
    .empty-cell {
      text-align: center;
      color: #6b7280;
      padding: 14px 10px !important;
    }
    .doc-footer {
      margin-top: 8px;
      font-size: 9.2pt;
      line-height: 1.55;
      color: #374151;
    }
  </style>
</head>
<body>
  <main class="doc-page">
    <header class="doc-header">
      <h1 class="doc-title">${escapeHtml(documentTitle)}</h1>
      <p class="doc-meta">统计周期：${escapeHtml(payload.periodLabel)}　　统计范围：${escapeHtml(payload.scopeLabel)}</p>
      <p class="doc-meta doc-meta--sub">导出日期：${escapeHtml(payload.exportDate)}　　评价口径：按${escapeHtml(payload.assessmentCycleLabel)}考核</p>
    </header>
    ${overviewHtml}
    ${rankingHtml}
    ${detailsHtml}
    <p class="doc-footer">注：本表由班级评价报表按所选板块自动生成（统计范围：${escapeHtml(payload.scopeLabel)}，周期：${escapeHtml(payload.periodLabel)}）。${detailLegend}供校内值周小结通报与存档使用。</p>
  </main>
</body>
</html>`;
}
