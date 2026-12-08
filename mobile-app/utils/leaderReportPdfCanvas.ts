import {
  buildLeaderReportExportModel,
  formatLeaderChineseIndex,
  formatLeaderExportRank,
  formatMinusScore,
  formatPlusScore,
  formatSignedScore,
  getLeaderReportScopeSummary,
  type LeaderReportExportPayload,
} from "../domain/leaderReportExport";
import {
  jpegDataUrlToBytes,
  type PdfJpegPage,
} from "../domain/pdfBinaryBuilder";

// A4 竖版逻辑坐标系（96 DPI：210mm × 297mm = 794 × 1123px）
const PAGE_W = 794;
const PAGE_H = 1123;
const MARGIN_X = 42;
const MARGIN_TOP = 42;
const MARGIN_BOTTOM = 48;
const CONTENT_W = PAGE_W - MARGIN_X * 2; // 710px
const CONTENT_H = PAGE_H - MARGIN_TOP - MARGIN_BOTTOM; // 1033px

const SERIF_FONT =
  '"Songti SC", "STSong", "SimSun", "PingFang SC", "Microsoft YaHei", serif';
const SANS_FONT = '"PingFang SC", "Microsoft YaHei", sans-serif';

const COLOR_BORDER = "#94a3b8";
const COLOR_BORDER_STRONG = "#334155";
const COLOR_BANNER_BG = "#e8f1fb";
const COLOR_BANNER_ACCENT = "#176ed1";
const COLOR_THEAD_BG = "#f1f5fb";
const COLOR_GROUP_BG = "#f5f8fd";
const COLOR_TOTAL_BG = "#f8fafc";
const COLOR_KPI_BG = "#f8fbff";
const COLOR_KPI_BORDER = "#cfe0f5";
const COLOR_INK = "#0f172a";
const COLOR_BODY = "#1f2937";
const COLOR_MUTED = "#475569";
const COLOR_META = "#526071";
const COLOR_POS = "#16794b";
const COLOR_NEG = "#c81e1e";

type CellAlign = "left" | "center" | "right";
type CellTone = "default" | "positive" | "negative" | "muted" | "accent";

interface TableColumn {
  label: string;
  width: number;
  align?: CellAlign;
}

interface TableCellData {
  text: string;
  tone?: CellTone;
  bold?: boolean;
}

interface TableRowSpec {
  kind?: "normal" | "total" | "group" | "empty";
  cells?: TableCellData[];
  groupText?: string;
}

interface KpiCardItem {
  label: string;
  value: string;
  sub: string;
}

type DrawCommand =
  | {
      type: "docHeader";
      y: number;
      title: string;
      meta: string;
    }
  | {
      type: "sectionHeader";
      y: number;
      title: string;
      subtitle?: string;
    }
  | {
      type: "subHeading";
      y: number;
      text: string;
    }
  | {
      type: "kpiGrid";
      y: number;
      height: number;
      items: KpiCardItem[];
    }
  | {
      type: "tableHeader";
      y: number;
      height: number;
      columns: TableColumn[];
    }
  | {
      type: "tableRow";
      y: number;
      height: number;
      columns: TableColumn[];
      row: TableRowSpec;
      wrappedCells: string[][];
    }
  | {
      type: "footerNotes";
      y: number;
      lines: string[];
    };

function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  font: string,
  maxWidth: number,
): string[] {
  const value = String(text ?? "");
  if (!value) return [""];
  ctx.font = font;
  if (ctx.measureText(value).width <= maxWidth) return [value];

  const lines: string[] = [];
  let remaining = value;
  while (remaining.length > 0) {
    if (ctx.measureText(remaining).width <= maxWidth) {
      lines.push(remaining);
      break;
    }
    let lo = 1;
    let hi = remaining.length;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (ctx.measureText(remaining.slice(0, mid)).width <= maxWidth) {
        lo = mid;
      } else {
        hi = mid - 1;
      }
    }
    lines.push(remaining.slice(0, lo));
    remaining = remaining.slice(lo);
  }
  return lines;
}

function toneColor(tone?: CellTone): string {
  switch (tone) {
    case "positive":
      return COLOR_POS;
    case "negative":
      return COLOR_NEG;
    case "muted":
      return COLOR_MUTED;
    case "accent":
      return COLOR_BANNER_ACCENT;
    default:
      return COLOR_BODY;
  }
}

class PdfPaginator {
  pages: DrawCommand[][] = [[]];
  cursorY = 0;

  private currentPage(): DrawCommand[] {
    return this.pages[this.pages.length - 1];
  }

  newPage() {
    if (this.currentPage().length === 0) return;
    this.pages.push([]);
    this.cursorY = 0;
  }

  ensureSpace(height: number) {
    if (this.cursorY > 0 && this.cursorY + height > CONTENT_H) {
      this.newPage();
    }
  }

  addGap(gap: number) {
    if (this.cursorY > 0) {
      this.cursorY += gap;
    }
  }

  push(cmd: DrawCommand, height: number) {
    this.currentPage().push(cmd);
    this.cursorY += height;
  }
}

function layoutTable(
  ctx: CanvasRenderingContext2D,
  paginator: PdfPaginator,
  columns: TableColumn[],
  rows: TableRowSpec[],
) {
  const headerH = 28;
  const lineH = 15;
  const padY = 7;
  const padX = 8;

  const measured = rows.map((row) => {
    if (row.kind === "group" || row.kind === "empty") {
      const font =
        row.kind === "group"
          ? `600 11px ${SANS_FONT}`
          : `400 11px ${SANS_FONT}`;
      const lines = wrapTextLines(
        ctx,
        row.groupText ?? "",
        font,
        CONTENT_W - padX * 2,
      );
      const height = Math.max(24, lines.length * lineH + padY * 2);
      return { row, wrappedCells: [lines], height };
    }

    const cells = row.cells ?? [];
    let maxLines = 1;
    const wrappedCells = columns.map((col, idx) => {
      const cell = cells[idx] ?? { text: "" };
      const font = `${cell.bold || row.kind === "total" ? 600 : 400} 11px ${SANS_FONT}`;
      const lines = wrapTextLines(
        ctx,
        cell.text,
        font,
        Math.max(24, col.width - padX * 2),
      );
      maxLines = Math.max(maxLines, lines.length);
      return lines;
    });
    const height = Math.max(25, maxLines * lineH + padY * 2);
    return { row, wrappedCells, height };
  });

  const firstRowH = measured[0]?.height ?? 26;
  paginator.ensureSpace(headerH + firstRowH);
  paginator.push(
    { type: "tableHeader", y: paginator.cursorY, height: headerH, columns },
    headerH,
  );

  for (const item of measured) {
    if (paginator.cursorY + item.height > CONTENT_H) {
      paginator.newPage();
      paginator.push(
        { type: "tableHeader", y: paginator.cursorY, height: headerH, columns },
        headerH,
      );
    }
    paginator.push(
      {
        type: "tableRow",
        y: paginator.cursorY,
        height: item.height,
        columns,
        row: item.row,
        wrappedCells: item.wrappedCells,
      },
      item.height,
    );
  }
}

function paginateLeaderReport(
  ctx: CanvasRenderingContext2D,
  payload: LeaderReportExportPayload,
): DrawCommand[][] {
  const model = buildLeaderReportExportModel(payload);
  const paginator = new PdfPaginator();
  const scopeSummary = getLeaderReportScopeSummary(payload.sections);

  paginator.push(
    {
      type: "docHeader",
      y: 0,
      title: `${payload.schoolName}学生评价报表`,
      meta: `统计时间：${payload.periodLabel}   ·   涵盖板块：${scopeSummary}   ·   导出日期：${payload.exportDate}`,
    },
    66,
  );

  let sectionIndex = 0;
  const addSection = (title: string, subtitle?: string, minBodyH = 64) => {
    const label = `${formatLeaderChineseIndex(sectionIndex)}、${title}`;
    sectionIndex += 1;
    paginator.addGap(12);
    paginator.ensureSpace(32 + minBodyH);
    paginator.push(
      { type: "sectionHeader", y: paginator.cursorY, title: label, subtitle },
      34,
    );
  };

  const addSub = (text: string, minTableH = 56) => {
    paginator.addGap(8);
    paginator.ensureSpace(22 + minTableH);
    paginator.push({ type: "subHeading", y: paginator.cursorY, text }, 22);
  };

  if (payload.sections.overview) {
    const ov = model.overview;
    addSection("数据总览", undefined, 78);
    paginator.push(
      {
        type: "kpiGrid",
        y: paginator.cursorY,
        height: 74,
        items: [
          {
            label: "使用教师",
            value: `${ov.teacherPercent}%`,
            sub: `${ov.activeTeachers} / ${ov.totalTeachers} 人`,
          },
          {
            label: "覆盖学生",
            value: `${ov.studentPercent}%`,
            sub: `${ov.totalCoveredStudents} / ${ov.totalStudents} 人`,
          },
          {
            label: "评价次数",
            value: `${ov.totalRecords} 次`,
            sub: "发起评价行为次数",
          },
          {
            label: "评价条数",
            value: `${ov.totalEvaluationCount} 条`,
            sub: "生成学生成长记录数",
          },
        ],
      },
      78,
    );
  }

  if (payload.sections.gradeCoverage) {
    const gc = model.gradeCoverage;
    addSection(
      "年级覆盖率（含各班明细）",
      `全校覆盖 ${gc.totalCovered}/${gc.totalStudents} 人（${gc.totalRatePercent}%）`,
      90,
    );

    addSub("1. 各年级覆盖率汇总");
    const gradeCols: TableColumn[] = [
      { label: "年级", width: 150, align: "left" },
      { label: "已覆盖学生（人）", width: 150, align: "right" },
      { label: "学生总数（人）", width: 150, align: "right" },
      { label: "覆盖率", width: 110, align: "right" },
      { label: "未覆盖（人）", width: 150, align: "right" },
    ];
    const gradeRows: TableRowSpec[] = gc.grades.length
      ? [
          ...gc.grades.map((g) => ({
            cells: [
              { text: g.gradeName },
              { text: String(g.covered) },
              { text: String(g.total) },
              {
                text: `${g.ratePercent}%`,
                bold: true,
                tone: (g.ratePercent >= 80
                  ? "positive"
                  : g.ratePercent < 60
                    ? "negative"
                    : "default") as CellTone,
              },
              { text: String(Math.max(0, g.total - g.covered)), tone: "muted" as CellTone },
            ],
          })),
          {
            kind: "total",
            cells: [
              { text: "全校合计", bold: true },
              { text: String(gc.totalCovered), bold: true },
              { text: String(gc.totalStudents), bold: true },
              { text: `${gc.totalRatePercent}%`, bold: true, tone: "accent" },
              {
                text: String(Math.max(0, gc.totalStudents - gc.totalCovered)),
                bold: true,
              },
            ],
          },
        ]
      : [{ kind: "empty", groupText: "当前暂无年级覆盖率数据" }];
    layoutTable(ctx, paginator, gradeCols, gradeRows);

    addSub("2. 各班覆盖率明细");
    const classCols: TableColumn[] = [
      { label: "年级", width: 120, align: "center" },
      { label: "班级", width: 200, align: "left" },
      { label: "已覆盖学生（人）", width: 140, align: "right" },
      { label: "学生总数（人）", width: 130, align: "right" },
      { label: "覆盖率", width: 120, align: "right" },
    ];
    const classRows: TableRowSpec[] = gc.classes.length
      ? gc.classes.map((c) => ({
          cells: [
            { text: c.gradeName },
            { text: c.className },
            { text: String(c.covered) },
            { text: String(c.total) },
            {
              text: `${c.ratePercent}%`,
              bold: true,
              tone: (c.ratePercent >= 80
                ? "positive"
                : c.ratePercent < 60
                  ? "negative"
                  : "default") as CellTone,
            },
          ],
        }))
      : [{ kind: "empty", groupText: "当前暂无班级覆盖率明细" }];
    layoutTable(ctx, paginator, classCols, classRows);
  }

  if (payload.sections.gradeEvaluationRecords) {
    const gr = model.gradeEvaluationRecords;
    addSection(
      "年级评价数（含各班明细）",
      `按学生明细统计 · 全校合计 ${gr.totalRecords} 条`,
      90,
    );

    addSub("1. 各年级评价数汇总");
    const gradeCols: TableColumn[] = [
      { label: "年级", width: 210, align: "left" },
      { label: "评价数（条）", width: 180, align: "right" },
      { label: "占全校比例", width: 150, align: "right" },
      { label: "统计口径", width: 170, align: "left" },
    ];
    const gradeRows: TableRowSpec[] = gr.grades.length
      ? [
          ...gr.grades.map((g) => ({
            cells: [
              { text: g.gradeName },
              { text: `${g.evaluationRecords} 条`, bold: true },
              { text: `${g.sharePercent}%` },
              { text: "按学生成长记录数统计", tone: "muted" as CellTone },
            ],
          })),
          {
            kind: "total",
            cells: [
              { text: "全校合计", bold: true },
              { text: `${gr.totalRecords} 条`, bold: true, tone: "accent" },
              { text: gr.totalRecords > 0 ? "100%" : "0%", bold: true },
              { text: "" },
            ],
          },
        ]
      : [{ kind: "empty", groupText: "当前暂无年级评价数数据" }];
    layoutTable(ctx, paginator, gradeCols, gradeRows);

    addSub("2. 各班评价数明细");
    const classCols: TableColumn[] = [
      { label: "年级", width: 140, align: "center" },
      { label: "班级", width: 230, align: "left" },
      { label: "评价数（条）", width: 170, align: "right" },
      { label: "占本年级比例", width: 170, align: "right" },
    ];
    const classRows: TableRowSpec[] = gr.classes.length
      ? gr.classes.map((c) => ({
          cells: [
            { text: c.gradeName },
            { text: c.className },
            { text: `${c.evaluationRecords} 条`, bold: true },
            { text: `${c.gradeSharePercent}%` },
          ],
        }))
      : [{ kind: "empty", groupText: "当前暂无班级评价数明细" }];
    layoutTable(ctx, paginator, classCols, classRows);
  }

  if (payload.sections.teacherUsageRanking) {
    addSection(
      "教师使用排行榜（全部教师）",
      `共 ${model.teacherUsageRanking.length} 位教师 · 按评价次数降序`,
      90,
    );
    const cols: TableColumn[] = [
      { label: "名次", width: 80, align: "center" },
      { label: "老师", width: 210, align: "left" },
      { label: "个评率", width: 130, align: "right" },
      { label: "评价次数（次）", width: 145, align: "right" },
      { label: "评价条数（条）", width: 145, align: "right" },
    ];
    const rows: TableRowSpec[] = model.teacherUsageRanking.length
      ? model.teacherUsageRanking.map((t) => ({
          cells: [
            { text: formatLeaderExportRank(t.rank), bold: t.rank <= 3 },
            { text: t.name, bold: t.rank <= 3 },
            { text: `${t.individualEvaluationRate}%` },
            { text: String(t.records), bold: t.rank <= 3 },
            { text: String(t.evaluationCount) },
          ],
        }))
      : [{ kind: "empty", groupText: "当前暂无教师使用排行数据" }];
    layoutTable(ctx, paginator, cols, rows);
  }

  if (payload.sections.teacherScoreRanking) {
    addSection(
      "教师赋分排行榜（全部教师）",
      `共 ${model.teacherScoreRanking.length} 位教师 · 按总分降序`,
      90,
    );
    const cols: TableColumn[] = [
      { label: "名次", width: 80, align: "center" },
      { label: "老师", width: 210, align: "left" },
      { label: "表扬（分）", width: 140, align: "right" },
      { label: "待改进（分）", width: 140, align: "right" },
      { label: "总分（分）", width: 140, align: "right" },
    ];
    const rows: TableRowSpec[] = model.teacherScoreRanking.length
      ? model.teacherScoreRanking.map((t) => ({
          cells: [
            { text: formatLeaderExportRank(t.rank), bold: t.rank <= 3 },
            { text: t.teacherName, bold: t.rank <= 3 },
            { text: formatPlusScore(t.plusScore), tone: "positive" },
            {
              text: formatMinusScore(t.minusScore),
              tone: t.minusScore > 0 ? "negative" : "default",
            },
            {
              text: formatSignedScore(t.netScore),
              bold: true,
              tone:
                t.netScore > 0
                  ? "positive"
                  : t.netScore < 0
                    ? "negative"
                    : "default",
            },
          ],
        }))
      : [{ kind: "empty", groupText: "当前暂无教师赋分排行数据" }];
    layoutTable(ctx, paginator, cols, rows);
  }

  if (payload.sections.fiveEducationScore) {
    const fs = model.fiveEducationScore;
    addSection("五育得分对比", undefined, 90);
    const cols: TableColumn[] = [
      { label: "一级指标", width: 230, align: "left" },
      { label: "表扬（分）", width: 160, align: "right" },
      { label: "待改进（分）", width: 160, align: "right" },
      { label: "总分（分）", width: 160, align: "right" },
    ];
    const rows: TableRowSpec[] = fs.rows.length
      ? [
          ...fs.rows.map((r) => ({
            cells: [
              { text: r.name, bold: true },
              { text: formatPlusScore(r.plusScore), tone: "positive" as CellTone },
              {
                text: formatMinusScore(r.minusScore),
                tone: (r.minusScore > 0 ? "negative" : "default") as CellTone,
              },
              {
                text: formatSignedScore(r.netScore),
                bold: true,
                tone: (r.netScore > 0
                  ? "positive"
                  : r.netScore < 0
                    ? "negative"
                    : "default") as CellTone,
              },
            ],
          })),
          {
            kind: "total",
            cells: [
              { text: "合计", bold: true },
              { text: formatPlusScore(fs.totalPlus), bold: true, tone: "positive" },
              {
                text: formatMinusScore(fs.totalMinus),
                bold: true,
                tone: fs.totalMinus > 0 ? "negative" : "default",
              },
              { text: formatSignedScore(fs.totalNet), bold: true, tone: "accent" },
            ],
          },
        ]
      : [{ kind: "empty", groupText: "当前暂无五育得分数据" }];
    layoutTable(ctx, paginator, cols, rows);
  }

  if (payload.sections.fiveEducationEvent) {
    const fe = model.fiveEducationEvent;
    addSection("五育事件分布", `事件总计 ${fe.totalEvents} 次`, 90);
    const cols: TableColumn[] = [
      { label: "一级指标", width: 190, align: "left" },
      { label: "表扬事件（次）", width: 135, align: "right" },
      { label: "待改进事件（次）", width: 135, align: "right" },
      { label: "全部事件（次）", width: 135, align: "right" },
      { label: "占比", width: 115, align: "right" },
    ];
    const rows: TableRowSpec[] = fe.rows.length
      ? [
          ...fe.rows.map((r) => ({
            cells: [
              { text: r.name, bold: true },
              { text: String(r.positiveEventCount), tone: "positive" as CellTone },
              {
                text: String(r.negativeEventCount),
                tone: (r.negativeEventCount > 0 ? "negative" : "default") as CellTone,
              },
              { text: String(r.eventCount), bold: true },
              { text: `${r.sharePercent}%` },
            ],
          })),
          {
            kind: "total",
            cells: [
              { text: "合计", bold: true },
              { text: String(fe.totalPositive), bold: true },
              { text: String(fe.totalNegative), bold: true },
              { text: String(fe.totalEvents), bold: true, tone: "accent" },
              { text: fe.totalEvents > 0 ? "100%" : "0%", bold: true },
            ],
          },
        ]
      : [{ kind: "empty", groupText: "当前暂无五育事件数据" }];
    layoutTable(ctx, paginator, cols, rows);
  }

  if (payload.sections.indicatorUsage) {
    const iu = model.indicatorUsage;
    addSection(
      "指标使用情况（含二/三级明细）",
      `二级覆盖率 ${iu.secondSummary.coverageRate}% · 三级覆盖率 ${iu.thirdSummary.coverageRate}%`,
      100,
    );

    addSub("1. 指标覆盖率汇总");
    const summaryCols: TableColumn[] = [
      { label: "指标层级", width: 180, align: "left" },
      { label: "指标总数", width: 130, align: "right" },
      { label: "已使用数", width: 130, align: "right" },
      { label: "未覆盖数", width: 130, align: "right" },
      { label: "覆盖率", width: 140, align: "right" },
    ];
    layoutTable(ctx, paginator, summaryCols, [
      {
        cells: [
          { text: "二级指标", bold: true },
          { text: String(iu.secondSummary.total) },
          { text: String(iu.secondSummary.covered), tone: "positive" },
          {
            text: String(iu.secondSummary.uncovered),
            tone: iu.secondSummary.uncovered > 0 ? "negative" : "default",
          },
          { text: `${iu.secondSummary.coverageRate}%`, bold: true },
        ],
      },
      {
        cells: [
          { text: "三级指标", bold: true },
          { text: String(iu.thirdSummary.total) },
          { text: String(iu.thirdSummary.covered), tone: "positive" },
          {
            text: String(iu.thirdSummary.uncovered),
            tone: iu.thirdSummary.uncovered > 0 ? "negative" : "default",
          },
          { text: `${iu.thirdSummary.coverageRate}%`, bold: true },
        ],
      },
    ]);

    addSub("2. 二级指标使用汇总");
    const secondCols: TableColumn[] = [
      { label: "一级指标", width: 120, align: "center" },
      { label: "二级指标", width: 250, align: "left" },
      { label: "使用次数（次）", width: 120, align: "right" },
      { label: "已用三级指标", width: 120, align: "center" },
      { label: "状态", width: 100, align: "center" },
    ];
    const secondRows: TableRowSpec[] = iu.secondRows.length
      ? iu.secondRows.map((row) => ({
          cells: [
            { text: row.groupName },
            { text: row.secondName },
            { text: String(row.count), bold: row.count > 0 },
            { text: `${row.coveredChildren} / ${row.totalChildren}` },
            {
              text: row.used ? "已使用" : "未覆盖",
              tone: (row.used ? "positive" : "negative") as CellTone,
            },
          ],
        }))
      : [{ kind: "empty", groupText: "当前暂无二级指标数据" }];
    layoutTable(ctx, paginator, secondCols, secondRows);

    addSub("3. 三级指标使用明细");
    const thirdCols: TableColumn[] = [
      { label: "一级指标", width: 110, align: "center" },
      { label: "二级指标", width: 170, align: "left" },
      { label: "三级指标", width: 220, align: "left" },
      { label: "使用次数（次）", width: 115, align: "right" },
      { label: "状态", width: 95, align: "center" },
    ];
    const thirdRows: TableRowSpec[] = [];
    if (!iu.thirdGroups.length) {
      thirdRows.push({ kind: "empty", groupText: "当前暂无三级指标数据" });
    } else {
      for (const group of iu.thirdGroups) {
        thirdRows.push({
          kind: "group",
          groupText: `${group.groupName}（已覆盖 ${group.coveredCount}/${group.totalLeafCount} 项，累计使用 ${group.totalCount} 次）`,
        });
        for (const row of group.rows) {
          thirdRows.push({
            cells: [
              { text: group.groupName },
              { text: row.secondName },
              { text: row.thirdName },
              { text: String(row.count), bold: row.count > 0 },
              {
                text: row.used ? "已使用" : "未覆盖",
                tone: (row.used ? "positive" : "negative") as CellTone,
              },
            ],
          });
        }
      }
    }
    layoutTable(ctx, paginator, thirdCols, thirdRows);
  }

  const footerLines = [
    "口径说明：「评价次数」按老师发起评价行为次数统计（无论评价 1 人或多人均计 1 次）；「评价条数」按生成的学生成长记录条数统计（1 名学生计 1 条）。",
    `生成来源：${payload.schoolName} · 学生评价报表   导出日期：${payload.exportDate}`,
  ];
  paginator.addGap(14);
  paginator.ensureSpace(footerLines.length * 18 + 8);
  paginator.push(
    { type: "footerNotes", y: paginator.cursorY, lines: footerLines },
    footerLines.length * 18,
  );

  return paginator.pages;
}

function paintLeaderReportPage(
  ctx: CanvasRenderingContext2D,
  commands: readonly DrawCommand[],
  pageIndex: number,
  totalPages: number,
) {
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  ctx.save();
  ctx.translate(MARGIN_X, MARGIN_TOP);

  for (const cmd of commands) {
    if (cmd.type === "docHeader") {
      ctx.fillStyle = COLOR_INK;
      ctx.font = `700 20px ${SERIF_FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(cmd.title, CONTENT_W / 2, cmd.y);

      ctx.fillStyle = COLOR_META;
      ctx.font = `400 11px ${SANS_FONT}`;
      ctx.fillText(cmd.meta, CONTENT_W / 2, cmd.y + 30);

      ctx.strokeStyle = COLOR_BANNER_ACCENT;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, cmd.y + 52);
      ctx.lineTo(CONTENT_W, cmd.y + 52);
      ctx.stroke();

      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(0, cmd.y + 55.5);
      ctx.lineTo(CONTENT_W, cmd.y + 55.5);
      ctx.stroke();
      continue;
    }

    if (cmd.type === "sectionHeader") {
      const h = 28;
      drawRoundedRectPath(ctx, 0, cmd.y, CONTENT_W, h, 3);
      ctx.fillStyle = COLOR_BANNER_BG;
      ctx.fill();

      ctx.fillStyle = COLOR_BANNER_ACCENT;
      ctx.fillRect(0, cmd.y, 4, h);

      ctx.fillStyle = COLOR_INK;
      ctx.font = `700 13px ${SERIF_FONT}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(cmd.title, 12, cmd.y + h / 2 + 0.5);

      if (cmd.subtitle) {
        ctx.fillStyle = COLOR_META;
        ctx.font = `500 10.5px ${SANS_FONT}`;
        ctx.textAlign = "right";
        ctx.fillText(cmd.subtitle, CONTENT_W - 10, cmd.y + h / 2 + 0.5);
      }
      continue;
    }

    if (cmd.type === "subHeading") {
      ctx.fillStyle = COLOR_BORDER_STRONG;
      ctx.font = `600 11.5px ${SANS_FONT}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(cmd.text, 2, cmd.y + 2);
      continue;
    }

    if (cmd.type === "kpiGrid") {
      const gap = 10;
      const count = cmd.items.length;
      const cardW = (CONTENT_W - gap * (count - 1)) / count;
      cmd.items.forEach((item, idx) => {
        const x = idx * (cardW + gap);
        drawRoundedRectPath(ctx, x, cmd.y, cardW, cmd.height, 5);
        ctx.fillStyle = COLOR_KPI_BG;
        ctx.fill();
        ctx.strokeStyle = COLOR_KPI_BORDER;
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = COLOR_META;
        ctx.font = `500 11px ${SANS_FONT}`;
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        ctx.fillText(item.label, x + 12, cmd.y + 10);

        ctx.fillStyle = COLOR_INK;
        ctx.font = `700 18px ${SANS_FONT}`;
        ctx.fillText(item.value, x + 12, cmd.y + 27);

        ctx.fillStyle = COLOR_MUTED;
        ctx.font = `400 10px ${SANS_FONT}`;
        ctx.fillText(item.sub, x + 12, cmd.y + 52);
      });
      continue;
    }

    if (cmd.type === "tableHeader") {
      ctx.fillStyle = COLOR_THEAD_BG;
      ctx.fillRect(0, cmd.y, CONTENT_W, cmd.height);

      ctx.strokeStyle = COLOR_BORDER;
      ctx.lineWidth = 0.8;
      ctx.strokeRect(0, cmd.y, CONTENT_W, cmd.height);

      let x = 0;
      for (const col of cmd.columns) {
        if (x > 0) {
          ctx.beginPath();
          ctx.moveTo(x, cmd.y);
          ctx.lineTo(x, cmd.y + cmd.height);
          ctx.stroke();
        }
        ctx.fillStyle = COLOR_INK;
        ctx.font = `600 11px ${SANS_FONT}`;
        ctx.textBaseline = "middle";
        const align = col.align ?? "left";
        ctx.textAlign = align;
        const textX =
          align === "right"
            ? x + col.width - 8
            : align === "center"
              ? x + col.width / 2
              : x + 8;
        ctx.fillText(col.label, textX, cmd.y + cmd.height / 2 + 0.5);
        x += col.width;
      }
      continue;
    }

    if (cmd.type === "tableRow") {
      const { row, columns, wrappedCells } = cmd;
      if (row.kind === "group" || row.kind === "empty") {
        ctx.fillStyle = row.kind === "group" ? COLOR_GROUP_BG : "#ffffff";
        ctx.fillRect(0, cmd.y, CONTENT_W, cmd.height);
        ctx.strokeStyle = COLOR_BORDER;
        ctx.lineWidth = 0.8;
        ctx.strokeRect(0, cmd.y, CONTENT_W, cmd.height);

        const lines = wrappedCells[0] ?? [""];
        ctx.fillStyle = row.kind === "group" ? COLOR_INK : COLOR_MUTED;
        ctx.font =
          row.kind === "group"
            ? `600 11px ${SANS_FONT}`
            : `400 11px ${SANS_FONT}`;
        ctx.textAlign = row.kind === "empty" ? "center" : "left";
        ctx.textBaseline = "top";
        const totalTextH = lines.length * 15;
        const startY = cmd.y + (cmd.height - totalTextH) / 2 + 1;
        lines.forEach((line, idx) => {
          ctx.fillText(
            line,
            row.kind === "empty" ? CONTENT_W / 2 : 8,
            startY + idx * 15,
          );
        });
        continue;
      }

      if (row.kind === "total") {
        ctx.fillStyle = COLOR_TOTAL_BG;
        ctx.fillRect(0, cmd.y, CONTENT_W, cmd.height);
      }

      ctx.strokeStyle = COLOR_BORDER;
      ctx.lineWidth = 0.8;
      ctx.strokeRect(0, cmd.y, CONTENT_W, cmd.height);

      let x = 0;
      const cells = row.cells ?? [];
      columns.forEach((col, colIdx) => {
        if (x > 0) {
          ctx.beginPath();
          ctx.moveTo(x, cmd.y);
          ctx.lineTo(x, cmd.y + cmd.height);
          ctx.stroke();
        }
        const cell = cells[colIdx] ?? { text: "" };
        const lines = wrappedCells[colIdx] ?? [""];
        const align = col.align ?? "left";
        ctx.fillStyle = toneColor(cell.tone);
        ctx.font = `${cell.bold || row.kind === "total" ? 600 : 400} 11px ${SANS_FONT}`;
        ctx.textAlign = align;
        ctx.textBaseline = "top";
        const textX =
          align === "right"
            ? x + col.width - 8
            : align === "center"
              ? x + col.width / 2
              : x + 8;
        const totalTextH = lines.length * 15;
        const startY = cmd.y + (cmd.height - totalTextH) / 2 + 1;
        lines.forEach((line, lineIdx) => {
          ctx.fillText(line, textX, startY + lineIdx * 15);
        });
        x += col.width;
      });
      continue;
    }

    if (cmd.type === "footerNotes") {
      ctx.fillStyle = COLOR_META;
      ctx.font = `400 10.5px ${SANS_FONT}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      cmd.lines.forEach((line, idx) => {
        ctx.fillText(line, 0, cmd.y + idx * 17);
      });
    }
  }

  ctx.restore();

  if (totalPages > 1) {
    ctx.fillStyle = "#64748b";
    ctx.font = `500 11px ${SANS_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      `第 ${pageIndex + 1} 页 / 共 ${totalPages} 页`,
      PAGE_W / 2,
      PAGE_H - 22,
    );
  }
}

/**
 * 学生评价报表 A4 直绘分页 PDF 渲染器：
 * 单画布复用、跨页自动重复表头、零 DOM 截图开销。
 */
export async function renderLeaderReportPdfPagesCanvas(
  payload: LeaderReportExportPayload,
  signal: AbortSignal,
  onProgress: (completedPages: number, totalPages: number) => void,
): Promise<PdfJpegPage[]> {
  const canvas = document.createElement("canvas");
  try {
    canvas.width = PAGE_W;
    canvas.height = PAGE_H;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("浏览器不支持 Canvas 绘图，无法生成 PDF");

    await document.fonts?.ready;
    signal.throwIfAborted();

    const pages = paginateLeaderReport(ctx, payload);
    const totalPages = pages.length;

    const renderScale = totalPages <= 25 ? 2 : totalPages <= 60 ? 1.6 : 1.35;
    const jpegQuality = totalPages <= 25 ? 0.9 : totalPages <= 60 ? 0.85 : 0.8;
    canvas.width = Math.round(PAGE_W * renderScale);
    canvas.height = Math.round(PAGE_H * renderScale);

    const pdfPages: PdfJpegPage[] = [];
    let lastYieldAt = performance.now();
    onProgress(0, totalPages);
    await yieldToMainThread();
    signal.throwIfAborted();

    for (let pageIndex = 0; pageIndex < totalPages; pageIndex += 1) {
      ctx.setTransform(renderScale, 0, 0, renderScale, 0, 0);
      paintLeaderReportPage(ctx, pages[pageIndex], pageIndex, totalPages);

      const dataUrl = canvas.toDataURL("image/jpeg", jpegQuality);
      pdfPages.push({
        jpegBytes: jpegDataUrlToBytes(dataUrl),
        widthPx: canvas.width,
        heightPx: canvas.height,
      });

      if (
        pageIndex === totalPages - 1 ||
        pageIndex % 3 === 2 ||
        performance.now() - lastYieldAt > 24
      ) {
        onProgress(pageIndex + 1, totalPages);
        await yieldToMainThread();
        signal.throwIfAborted();
        lastYieldAt = performance.now();
      }
    }

    return pdfPages;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}
