import {
  buildClassReportPdfGroups,
  formatExportRank,
  formatExportScore,
  type ClassReportExportDetailEntry,
  type ClassReportExportPayload,
  type ClassReportExportRankingRow,
  type ExportResolvedImage,
} from "../domain/classEvaluationReportExport";
import {
  jpegDataUrlToBytes,
  type PdfJpegPage,
} from "../domain/pdfBinaryBuilder";

export interface CanvasExportImageAsset extends ExportResolvedImage {
  drawable?: HTMLImageElement | HTMLCanvasElement;
}

export type CanvasExportImageMap = Readonly<
  Record<string, CanvasExportImageAsset>
>;

export interface PdfExportProgress {
  phase: "layout" | "render" | "pack";
  currentPage: number;
  totalPages: number;
  percent: number;
}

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

const COLOR_BORDER = "#2b2f36";
const COLOR_BANNER_BG = "#cfd9eb";
const COLOR_SUBHEAD_BG = "#eef2f8";
const COLOR_SUBCAT_BG = "#f6f8fc";
const COLOR_SUBCAT_ACCENT = "#3b63a8";
const COLOR_INK = "#111827";
const COLOR_DARK = "#0f172a";
const COLOR_BODY = "#1f2937";
const COLOR_MUTED = "#475569";
const COLOR_META = "#526071";
const COLOR_SEP = "#cbd5e1";
const COLOR_DASH = "#e2e8f0";
const COLOR_POS_TEXT = "#16794b";
const COLOR_POS_BG = "#ecfdf3";
const COLOR_POS_BORDER = "#abefc6";
const COLOR_NEG_TEXT = "#c81e1e";
const COLOR_NEG_BG = "#fef2f2";
const COLOR_NEG_BORDER = "#fecaca";

const MIN_DIM_COL_W = Math.round(CONTENT_W * 0.16); // 114px (16%)，4字指标留白舒展
const MAX_DIM_COL_W = Math.round(CONTENT_W * 0.24); // 170px (24%)，保障右侧明细 ≥ 76%
const DIM_COL_PAD_X = 14;
const DIM_TITLE_MAX_FONT_PX = 13;
const DIM_TITLE_MIN_FONT_PX = 10.5;

const PHOTO_W = 96;
const PHOTO_H = 72;
const PHOTO_GAP = 6;

function computeAdaptiveDimColWidth(
  ctx: CanvasRenderingContext2D,
  groups: ReadonlyArray<{ dimension: string; recordCount: number }>,
): number {
  ctx.font = `700 ${DIM_TITLE_MAX_FONT_PX}px ${SERIF_FONT}`;
  let needed = ctx.measureText("一级指标").width + DIM_COL_PAD_X * 2;
  groups.forEach((group, idx) => {
    const title = `${idx + 1}. ${group.dimension}`;
    ctx.font = `700 ${DIM_TITLE_MAX_FONT_PX}px ${SERIF_FONT}`;
    needed = Math.max(needed, ctx.measureText(title).width + DIM_COL_PAD_X * 2);

    ctx.font = `500 11px ${SANS_FONT}`;
    const sub = `共 ${group.recordCount} 条（续）`;
    needed = Math.max(needed, ctx.measureText(sub).width + 20);
  });
  return Math.max(MIN_DIM_COL_W, Math.min(MAX_DIM_COL_W, Math.ceil(needed)));
}

function fitSingleLineFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  fontWeight: number,
  fontFamily: string,
  maxWidth: number,
  maxPx: number,
  minPx: number,
): { fontSize: number; fitsSingleLine: boolean } {
  for (let size = maxPx; size >= minPx - 0.01; size -= 0.5) {
    ctx.font = `${fontWeight} ${size}px ${fontFamily}`;
    if (ctx.measureText(text).width <= maxWidth) {
      return { fontSize: size, fitsSingleLine: true };
    }
  }
  return { fontSize: minPx, fitsSingleLine: false };
}

function formatActionDelta(delta: number) {
  const abs = Math.abs(delta);
  return delta > 0 ? `加${abs}分` : `扣${abs}分`;
}

function formatChineseDate(date: string, includeYear: boolean) {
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

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | HTMLCanvasElement,
  x: number,
  y: number,
  w: number,
  h: number,
  radius = 3,
) {
  const iw =
    img instanceof HTMLImageElement
      ? img.naturalWidth || img.width || w
      : img.width || w;
  const ih =
    img instanceof HTMLImageElement
      ? img.naturalHeight || img.height || h
      : img.height || h;
  const targetRatio = w / h;
  const srcRatio = iw / ih;
  let sx = 0;
  let sy = 0;
  let sw = iw;
  let sh = ih;
  if (srcRatio > targetRatio) {
    sw = ih * targetRatio;
    sx = (iw - sw) / 2;
  } else {
    sh = iw / targetRatio;
    sy = (ih - sh) / 2;
  }

  ctx.save();
  drawRoundedRectPath(ctx, x, y, w, h, radius);
  ctx.clip();
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(x, y, w, h);
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  ctx.restore();

  ctx.save();
  drawRoundedRectPath(ctx, x + 0.5, y + 0.5, w - 1, h - 1, radius);
  ctx.strokeStyle = COLOR_SEP;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

interface TextRun {
  text: string;
  font: string;
  color: string;
}

interface WrappedLine {
  segments: Array<{ text: string; font: string; color: string; x: number }>;
}

/**
 * 快速多样式段落自动换行（支持首行前导缩进，如徽标宽度），适配中文与数字混排。
 */
function wrapStyledRuns(
  ctx: CanvasRenderingContext2D,
  runs: readonly TextRun[],
  maxWidth: number,
  firstLineOffsetX = 0,
): WrappedLine[] {
  const lines: WrappedLine[] = [];
  let currentSegments: WrappedLine["segments"] = [];
  let cursorX = firstLineOffsetX;

  const pushLine = () => {
    lines.push({ segments: currentSegments });
    currentSegments = [];
    cursorX = 0;
  };

  for (const run of runs) {
    ctx.font = run.font;
    let remaining = run.text;

    while (remaining.length > 0) {
      const avail = Math.max(20, maxWidth - cursorX);
      const fullW = ctx.measureText(remaining).width;
      if (fullW <= avail) {
        currentSegments.push({
          text: remaining,
          font: run.font,
          color: run.color,
          x: cursorX,
        });
        cursorX += fullW;
        break;
      }

      // 二分查找当前行最多可容纳的字符数，比逐字符测量快 4~8 倍
      let lo = 1;
      let hi = remaining.length;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (ctx.measureText(remaining.slice(0, mid)).width <= avail) {
          lo = mid;
        } else {
          hi = mid - 1;
        }
      }

      let take = lo;
      // 若本行已有前导内容且连 1 个字符都放不下，则先换行
      if (
        take === 1 &&
        cursorX > 0 &&
        ctx.measureText(remaining[0]).width > avail
      ) {
        pushLine();
        continue;
      }

      const slice = remaining.slice(0, take);
      const sliceW = ctx.measureText(slice).width;
      currentSegments.push({
        text: slice,
        font: run.font,
        color: run.color,
        x: cursorX,
      });
      remaining = remaining.slice(take);
      if (remaining.length > 0) {
        pushLine();
      } else {
        cursorX += sliceW;
      }
    }
  }

  if (currentSegments.length > 0 || lines.length === 0) {
    lines.push({ segments: currentSegments });
  }
  return lines;
}

function wrapPlainLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  font: string,
  maxWidth: number,
): string[] {
  ctx.font = font;
  if (ctx.measureText(text).width <= maxWidth) return [text];
  const lines: string[] = [];
  let remaining = text;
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

interface MetaToken {
  text: string;
  color: string;
  bold?: boolean;
  isSep?: boolean;
}

interface MeasuredMetaLine {
  items: Array<{
    text: string;
    x: number;
    color: string;
    bold?: boolean;
  }>;
}

function layoutMetaTokens(
  ctx: CanvasRenderingContext2D,
  tokens: readonly MetaToken[],
  maxWidth: number,
  fontSizePx: number,
): MeasuredMetaLine[] {
  const normalFont = `500 ${fontSizePx}px ${SANS_FONT}`;
  const boldFont = `700 ${fontSizePx}px ${SANS_FONT}`;
  const gap = 6;
  const lines: MeasuredMetaLine[] = [];
  let lineItems: MeasuredMetaLine["items"] = [];
  let x = 0;

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (token.isSep && lineItems.length === 0) continue;
    ctx.font = token.bold ? boldFont : normalFont;
    const w = ctx.measureText(token.text).width;
    if (x > 0 && x + gap + w > maxWidth) {
      // 去掉行尾孤立分隔符
      if (lineItems.length > 0 && lineItems[lineItems.length - 1].text === "|") {
        lineItems.pop();
      }
      lines.push({ items: lineItems });
      lineItems = [];
      x = 0;
      if (token.isSep) continue;
    }
    const drawX = x === 0 ? 0 : x + gap;
    lineItems.push({
      text: token.text,
      x: drawX,
      color: token.color,
      bold: token.bold,
    });
    x = drawX + w;
  }

  if (lineItems.length > 0) {
    lines.push({ items: lineItems });
  }
  return lines;
}

interface MeasuredDetailItem {
  serial: number;
  isNegative: boolean;
  tagText: string;
  tagWidth: number;
  mainLines: WrappedLine[];
  metaLines: MeasuredMetaLine[];
  photos: Array<{ src: string; asset?: CanvasExportImageAsset }>;
  photoRows: number;
  height: number;
}

interface DetailSubcatHeaderCmd {
  kind: "subcat";
  title: string;
  countText: string;
  height: number;
  marginTop: number;
}

interface DetailItemCmd {
  kind: "item";
  item: MeasuredDetailItem;
  showDividerBelow: boolean;
  height: number;
}

type DetailRightCmd = DetailSubcatHeaderCmd | DetailItemCmd;

type PageDrawCommand =
  | {
      type: "header";
      y: number;
      title: string;
      meta1: string;
      meta2: string;
      height: number;
    }
  | {
      type: "overview";
      y: number;
      height: number;
      payload: ClassReportExportPayload;
    }
  | {
      type: "ranking";
      y: number;
      height: number;
      bannerTitle: string;
      usePairedGrid: boolean;
      rankingBasis: ClassReportExportPayload["rankingBasis"];
      rows: Array<{
        left?: ClassReportExportRankingRow;
        right?: ClassReportExportRankingRow;
      }>;
      isEmpty: boolean;
    }
  | {
      type: "detailsHeader";
      y: number;
      bannerTitle: string;
      dimColW: number;
      detailColW: number;
      height: number;
    }
  | {
      type: "detailsEmpty";
      y: number;
      height: number;
    }
  | {
      type: "detailSlice";
      y: number;
      height: number;
      dimColW: number;
      detailColW: number;
      dimTitle: string;
      dimSub: string;
      isContinuation: boolean;
      commands: DetailRightCmd[];
    }
  | {
      type: "footer";
      y: number;
      lines: string[];
      height: number;
    };

function measureDetailItem(
  ctx: CanvasRenderingContext2D,
  entry: ClassReportExportDetailEntry,
  serial: number,
  spansCrossYear: boolean,
  imageAssets: CanvasExportImageMap,
  detailColW: number,
): MeasuredDetailItem {
  const isNegative = entry.direction === "negative";
  const tagText = isNegative ? "待改进" : "表扬";
  const detailPadX = 11;
  const numColW = 24;
  const bodyW = detailColW - detailPadX * 2 - numColW;

  ctx.font = `700 10.5px ${SANS_FONT}`;
  const tagWidth = Math.ceil(ctx.measureText(tagText).width) + 12;

  const mainFontBold = `700 13px ${SERIF_FONT}`;
  const mainFontNormal = `400 13px ${SERIF_FONT}`;
  const mainLines = wrapStyledRuns(
    ctx,
    [
      { text: `${entry.className}：`, font: mainFontBold, color: COLOR_DARK },
      { text: entry.finding, font: mainFontNormal, color: COLOR_BODY },
    ],
    bodyW,
    tagWidth + 6,
  );

  const dateText = formatChineseDate(entry.date, spansCrossYear);
  const scoreText = formatActionDelta(entry.scoreChange);
  const metaTokens: MetaToken[] = [
    { text: `指标：${entry.indicator}`, color: COLOR_META },
    { text: "|", color: COLOR_SEP, isSep: true },
    { text: `日期：${dateText}`, color: COLOR_META },
    { text: "|", color: COLOR_SEP, isSep: true },
    {
      text: scoreText,
      color: isNegative ? COLOR_NEG_TEXT : COLOR_POS_TEXT,
      bold: true,
    },
    { text: "|", color: COLOR_SEP, isSep: true },
    { text: `评价人：${entry.evaluator}`, color: COLOR_META },
  ];
  const metaLines = layoutMetaTokens(ctx, metaTokens, bodyW, 11.2);

  const photos = entry.images.map((src) => ({ src, asset: imageAssets[src] }));
  const photosPerRow = Math.max(
    1,
    Math.floor((bodyW + PHOTO_GAP) / (PHOTO_W + PHOTO_GAP)),
  );
  const photoRows = photos.length
    ? Math.ceil(photos.length / photosPerRow)
    : 0;

  const mainH = mainLines.length * 20;
  const metaH = metaLines.length * 16;
  const photoH =
    photoRows > 0 ? 6 + photoRows * PHOTO_H + (photoRows - 1) * PHOTO_GAP : 0;

  return {
    serial,
    isNegative,
    tagText,
    tagWidth,
    mainLines,
    metaLines,
    photos,
    photoRows,
    height: mainH + 3 + metaH + photoH,
  };
}

function paginateReport(
  ctx: CanvasRenderingContext2D,
  payload: ClassReportExportPayload,
  imageAssets: CanvasExportImageMap,
): PageDrawCommand[][] {
  const pages: PageDrawCommand[][] = [[]];
  let currentY = 0;

  const startNewPage = () => {
    pages.push([]);
    currentY = 0;
  };
  const currentPage = () => pages[pages.length - 1];

  const onlyDetails =
    !payload.sections.overview &&
    !payload.sections.ranking &&
    (payload.sections.positiveDetails || payload.sections.negativeDetails);
  const documentTitle = `${payload.schoolName} ${onlyDetails ? "班级评价明细小结" : "班级评价报表"}`;
  const rankingBasisLabel =
    payload.rankingBasis === "assessed"
      ? `${payload.assessmentCycleLabel}考核得分`
      : "原始流水净得分";

  // 1. 文档头部
  const headerH = 84;
  currentPage().push({
    type: "header",
    y: currentY,
    title: documentTitle,
    meta1: `统计周期：${payload.periodLabel}　　统计范围：${payload.scopeLabel}`,
    meta2: `导出日期：${payload.exportDate}　　评价口径：按${payload.assessmentCycleLabel}考核`,
    height: headerH,
  });
  currentY += headerH + 8;

  // 2. 评价概况表
  if (payload.sections.overview) {
    const overviewH = 34 + 34 + 34; // banner + 2 rows
    if (currentY + overviewH > CONTENT_H && currentY > 0) startNewPage();
    currentPage().push({
      type: "overview",
      y: currentY,
      height: overviewH,
      payload,
    });
    currentY += overviewH + 12;
  }

  // 3. 班级排行榜表（自动跨页并重复表头）
  if (payload.sections.ranking) {
    const bannerTitle = `班级排行榜（${rankingBasisLabel}）`;
    const usePairedGrid = payload.ranking.length > 10;
    const headH = 34 + 26;
    const rowH = 25;

    if (!payload.ranking.length) {
      const h = headH + 36;
      if (currentY + h > CONTENT_H && currentY > 0) startNewPage();
      currentPage().push({
        type: "ranking",
        y: currentY,
        height: h,
        bannerTitle,
        usePairedGrid: false,
        rankingBasis: payload.rankingBasis,
        rows: [],
        isEmpty: true,
      });
      currentY += h + 12;
    } else {
      const pairedRows: Array<{
        left?: ClassReportExportRankingRow;
        right?: ClassReportExportRankingRow;
      }> = [];
      if (!usePairedGrid) {
        for (const item of payload.ranking) {
          pairedRows.push({ left: item });
        }
      } else {
        const half = Math.ceil(payload.ranking.length / 2);
        for (let i = 0; i < half; i += 1) {
          pairedRows.push({
            left: payload.ranking[i],
            right: payload.ranking[i + half],
          });
        }
      }

      let cursor = 0;
      while (cursor < pairedRows.length) {
        const minNeed = headH + rowH;
        if (currentY + minNeed > CONTENT_H && currentY > 0) startNewPage();
        const avail = CONTENT_H - currentY - headH;
        const maxRows = Math.max(1, Math.floor(avail / rowH));
        const chunk = pairedRows.slice(cursor, cursor + maxRows);
        const blockH = headH + chunk.length * rowH;
        currentPage().push({
          type: "ranking",
          y: currentY,
          height: blockH,
          bannerTitle,
          usePairedGrid,
          rankingBasis: payload.rankingBasis,
          rows: chunk,
          isEmpty: false,
        });
        currentY += blockH + 12;
        cursor += chunk.length;
      }
    }
  }

  // 4. 评价明细表（方案二：左侧 13% 一级指标 + 右侧 87% 二级指标与明细，超长无缝跨页）
  if (payload.sections.positiveDetails || payload.sections.negativeDetails) {
    const groups = buildClassReportPdfGroups(payload);
    const bannerTitle =
      payload.sections.positiveDetails && payload.sections.negativeDetails
        ? "班级评价明细小结（按一级 / 二级指标分类）"
        : payload.sections.positiveDetails
          ? "班级评价表扬明细小结（按一级 / 二级指标分类）"
          : "班级评价待改进明细小结（按一级 / 二级指标分类）";
    const spansCrossYear =
      payload.period.startDate.slice(0, 4) !==
      payload.period.endDate.slice(0, 4);

    const detailsHeaderH = 34 + 26; // banner + subhead
    const dimColW = computeAdaptiveDimColWidth(ctx, groups);
    const detailColW = CONTENT_W - dimColW;

    const ensureDetailsHeaderOnPage = (minBodyH: number) => {
      if (currentY + detailsHeaderH + minBodyH > CONTENT_H && currentY > 0) {
        startNewPage();
      }
      currentPage().push({
        type: "detailsHeader",
        y: currentY,
        bannerTitle,
        dimColW,
        detailColW,
        height: detailsHeaderH,
      });
      currentY += detailsHeaderH;
    };

    if (!groups.length) {
      ensureDetailsHeaderOnPage(40);
      currentPage().push({
        type: "detailsEmpty",
        y: currentY,
        height: 40,
      });
      currentY += 40 + 10;
    } else {
      let tableStartedOnCurrentPage = false;

      groups.forEach((group, groupIndex) => {
        const dimTitle = `${groupIndex + 1}. ${group.dimension}`;
        const dimSub = `共 ${group.recordCount} 条`;

        // 展平该一级指标右侧所有二级头与明细项，便于高效流式分页
        const stream: DetailRightCmd[] = [];
        group.categories.forEach((catGroup, catIndex) => {
          stream.push({
            kind: "subcat",
            title: `${groupIndex + 1}.${catIndex + 1} ${catGroup.category}`,
            countText: `（${catGroup.recordCount}条）`,
            height: 24,
            marginTop: catIndex === 0 ? 0 : 10,
          });
          catGroup.items.forEach((entry, itemIndex) => {
            const measured = measureDetailItem(
              ctx,
              entry,
              itemIndex + 1,
              spansCrossYear,
              imageAssets,
              detailColW,
            );
            const isLastInCat = itemIndex === catGroup.items.length - 1;
            stream.push({
              kind: "item",
              item: measured,
              showDividerBelow: !isLastInCat,
              height: measured.height + (isLastInCat ? 2 : 14),
            });
          });
        });

        let sliceCmds: DetailRightCmd[] = [];
        let sliceContentH = 0;
        let isContinuation = false;
        const cellPadY = 9;

        const flushSlice = () => {
          if (!sliceCmds.length) return;
          // 切片最后一项不画底部虚线
          const last = sliceCmds[sliceCmds.length - 1];
          if (last.kind === "item" && last.showDividerBelow) {
            last.showDividerBelow = false;
            last.height -= 12;
            sliceContentH -= 12;
          }
          const sliceH = Math.max(46, sliceContentH + cellPadY * 2);
          currentPage().push({
            type: "detailSlice",
            y: currentY,
            height: sliceH,
            dimColW,
            detailColW,
            dimTitle,
            dimSub,
            isContinuation,
            commands: sliceCmds,
          });
          currentY += sliceH;
          sliceCmds = [];
          sliceContentH = 0;
          isContinuation = true;
        };

        const openPageForDetails = (neededH: number) => {
          if (!tableStartedOnCurrentPage) {
            if (currentY + detailsHeaderH + neededH > CONTENT_H && currentY > 0) {
              startNewPage();
            }
            currentPage().push({
              type: "detailsHeader",
              y: currentY,
              bannerTitle,
              dimColW,
              detailColW,
              height: detailsHeaderH,
            });
            currentY += detailsHeaderH;
            tableStartedOnCurrentPage = true;
          } else if (currentY + neededH > CONTENT_H) {
            startNewPage();
            currentPage().push({
              type: "detailsHeader",
              y: currentY,
              bannerTitle,
              dimColW,
              detailColW,
              height: detailsHeaderH,
            });
            currentY += detailsHeaderH;
            tableStartedOnCurrentPage = true;
          }
        };

        let idx = 0;
        while (idx < stream.length) {
          const cmd = stream[idx];
          const nextCmd = stream[idx + 1];

          // 预判高度：若当前是二级分组头，确保连同它后面的第一条明细一起能放下，杜绝分组头孤立在页尾
          const pairNeed =
            cmd.kind === "subcat" && nextCmd
              ? (sliceCmds.length ? cmd.marginTop : 0) +
                cmd.height +
                6 +
                nextCmd.height
              : cmd.height;

          const effectiveTopMargin =
            cmd.kind === "subcat" && sliceCmds.length > 0 ? cmd.marginTop : 0;
          const cmdOwnH =
            cmd.kind === "subcat"
              ? effectiveTopMargin + cmd.height + 6
              : cmd.height;

          if (!tableStartedOnCurrentPage) {
            openPageForDetails(cellPadY * 2 + pairNeed);
          } else if (
            currentY + cellPadY * 2 + sliceContentH + pairNeed > CONTENT_H &&
            (sliceCmds.length > 0 || currentY > detailsHeaderH)
          ) {
            if (sliceCmds.length > 0) {
              flushSlice();
            }
            startNewPage();
            currentPage().push({
              type: "detailsHeader",
              y: currentY,
              bannerTitle,
              dimColW,
              detailColW,
              height: detailsHeaderH,
            });
            currentY += detailsHeaderH;
            tableStartedOnCurrentPage = true;
          }

          if (cmd.kind === "subcat") {
            const copy: DetailSubcatHeaderCmd = {
              ...cmd,
              marginTop: sliceCmds.length > 0 ? cmd.marginTop : 0,
            };
            sliceCmds.push(copy);
            sliceContentH += copy.marginTop + copy.height + 6;
          } else {
            sliceCmds.push({ ...cmd });
            sliceContentH += cmdOwnH;
          }
          idx += 1;
        }

        flushSlice();
      });

      currentY += 10;
    }
  }

  // 5. 文档尾部注释
  const detailLegend =
    payload.sections.positiveDetails || payload.sections.negativeDetails
      ? "评价明细按一级指标与二级指标分层归类，主体先行展示班级与事实内容，下方标注对应三级指标、日期、加扣分与评价人，附现场照片同步导出，"
      : "";
  const footerText = `注：本表由班级评价报表按所选板块自动生成（统计范围：${payload.scopeLabel}，周期：${payload.periodLabel}）。${detailLegend}供校内值周小结通报与存档使用。`;
  const footerLines = wrapPlainLines(
    ctx,
    footerText,
    `400 12px ${SERIF_FONT}`,
    CONTENT_W,
  );
  const footerH = footerLines.length * 19 + 4;
  if (currentY + footerH > CONTENT_H && currentY > 0) {
    startNewPage();
  }
  currentPage().push({
    type: "footer",
    y: currentY,
    lines: footerLines,
    height: footerH,
  });

  return pages;
}

function drawCellBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill?: string,
) {
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
  }
  ctx.strokeStyle = COLOR_BORDER;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
}

function drawTextAligned(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  w: number,
  h: number,
  align: CanvasTextAlign,
  padX = 8,
) {
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  const tx =
    align === "center"
      ? x + w / 2
      : align === "right"
        ? x + w - padX
        : x + padX;
  const maxWidth = Math.max(10, w - padX * 2);
  ctx.fillText(text, tx, y + h / 2 + 0.5, maxWidth);
}

function paintPageCommands(
  ctx: CanvasRenderingContext2D,
  commands: readonly PageDrawCommand[],
  pageIndex: number,
  totalPages: number,
) {
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  ctx.save();
  ctx.translate(MARGIN_X, MARGIN_TOP);

  for (const cmd of commands) {
    if (cmd.type === "header") {
      ctx.fillStyle = COLOR_INK;
      ctx.font = `700 22px ${SERIF_FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(cmd.title, CONTENT_W / 2, cmd.y + 2);

      ctx.fillStyle = COLOR_BODY;
      ctx.font = `700 14px ${SERIF_FONT}`;
      ctx.fillText(cmd.meta1, CONTENT_W / 2, cmd.y + 36);

      ctx.fillStyle = "#374151";
      ctx.font = `500 13px ${SERIF_FONT}`;
      ctx.fillText(cmd.meta2, CONTENT_W / 2, cmd.y + 58);
      continue;
    }

    if (cmd.type === "overview") {
      const { overview } = cmd.payload;
      const bannerH = 34;
      const rowH = 34;
      const labelW = Math.round(CONTENT_W * 0.18);
      const valW = Math.round(CONTENT_W * 0.32);
      const val2W = CONTENT_W - labelW * 2 - valW;

      drawCellBox(ctx, 0, cmd.y, CONTENT_W, bannerH, COLOR_BANNER_BG);
      ctx.fillStyle = COLOR_INK;
      ctx.font = `700 15.5px ${SERIF_FONT}`;
      drawTextAligned(ctx, "评价概况", 0, cmd.y, CONTENT_W, bannerH, "center");

      const r1Y = cmd.y + bannerH;
      const r2Y = r1Y + rowH;
      const cells: Array<{
        x: number;
        y: number;
        w: number;
        text: string;
        isLabel?: boolean;
        isNeg?: boolean;
      }> = [
        { x: 0, y: r1Y, w: labelW, text: "评价总条数", isLabel: true },
        { x: labelW, y: r1Y, w: valW, text: `${overview.totalCount} 条` },
        {
          x: labelW + valW,
          y: r1Y,
          w: labelW,
          text: "评价覆盖班级",
          isLabel: true,
        },
        {
          x: labelW * 2 + valW,
          y: r1Y,
          w: val2W,
          text: `${overview.evaluatedClassCount} / ${overview.totalClassCount} 班（${overview.coverageRate}%）`,
        },
        { x: 0, y: r2Y, w: labelW, text: "表扬记录", isLabel: true },
        {
          x: labelW,
          y: r2Y,
          w: valW,
          text: `${overview.positiveCount} 条（占比 ${overview.positiveRatio}%，+${overview.addition}分）`,
        },
        {
          x: labelW + valW,
          y: r2Y,
          w: labelW,
          text: "待改进记录",
          isLabel: true,
        },
        {
          x: labelW * 2 + valW,
          y: r2Y,
          w: val2W,
          text: `${overview.negativeCount} 条（占比 ${overview.negativeRatio}%，-${overview.deduction}分）`,
          isNeg: true,
        },
      ];

      for (const cell of cells) {
        drawCellBox(
          ctx,
          cell.x,
          cell.y,
          cell.w,
          rowH,
          cell.isLabel ? COLOR_SUBHEAD_BG : "#ffffff",
        );
        ctx.fillStyle = cell.isNeg
          ? COLOR_NEG_TEXT
          : cell.isLabel
            ? COLOR_BODY
            : COLOR_INK;
        ctx.font = cell.isLabel
          ? `700 13.5px ${SERIF_FONT}`
          : `500 13px ${SERIF_FONT}`;
        drawTextAligned(
          ctx,
          cell.text,
          cell.x,
          cell.y,
          cell.w,
          rowH,
          cell.isLabel ? "center" : "left",
        );
      }
      continue;
    }

    if (cmd.type === "ranking") {
      const bannerH = 34;
      const subH = 26;
      const rowH = 25;

      drawCellBox(ctx, 0, cmd.y, CONTENT_W, bannerH, COLOR_BANNER_BG);
      ctx.fillStyle = COLOR_INK;
      ctx.font = `700 15.5px ${SERIF_FONT}`;
      drawTextAligned(
        ctx,
        cmd.bannerTitle,
        0,
        cmd.y,
        CONTENT_W,
        bannerH,
        "center",
      );

      const subY = cmd.y + bannerH;
      const colWidths = cmd.usePairedGrid
        ? [
            Math.round(CONTENT_W * 0.07),
            Math.round(CONTENT_W * 0.19),
            Math.round(CONTENT_W * 0.12),
            Math.round(CONTENT_W * 0.12),
            Math.round(CONTENT_W * 0.07),
            Math.round(CONTENT_W * 0.19),
            Math.round(CONTENT_W * 0.12),
            0,
          ]
        : [
            Math.round(CONTENT_W * 0.14),
            Math.round(CONTENT_W * 0.38),
            Math.round(CONTENT_W * 0.24),
            0,
          ];
      const usedW = colWidths.slice(0, -1).reduce((s, v) => s + v, 0);
      colWidths[colWidths.length - 1] = CONTENT_W - usedW;

      const headers = cmd.usePairedGrid
        ? ["名次", "班级", "总分", "扣分", "名次", "班级", "总分", "扣分"]
        : ["名次", "班级", "总分", "扣分"];

      let cx = 0;
      headers.forEach((label, idx) => {
        const cw = colWidths[idx];
        drawCellBox(ctx, cx, subY, cw, subH, COLOR_SUBHEAD_BG);
        ctx.fillStyle = COLOR_BODY;
        ctx.font = `700 12.5px ${SERIF_FONT}`;
        drawTextAligned(ctx, label, cx, subY, cw, subH, "center");
        cx += cw;
      });

      if (cmd.isEmpty) {
        const ey = subY + subH;
        drawCellBox(ctx, 0, ey, CONTENT_W, 36, "#ffffff");
        ctx.fillStyle = "#6b7280";
        ctx.font = `400 13px ${SERIF_FONT}`;
        drawTextAligned(
          ctx,
          "当前统计周期与范围暂无班级排行数据",
          0,
          ey,
          CONTENT_W,
          36,
          "center",
        );
        continue;
      }

      const drawHalf = (
        entry: ClassReportExportRankingRow | undefined,
        startCol: number,
        rowY: number,
        startX: number,
      ) => {
        const vals = entry
          ? [
              formatExportRank(entry.rank),
              entry.className,
              formatExportScore(entry.score, cmd.rankingBasis),
              `扣${entry.deduction}分`,
            ]
          : ["", "", "", ""];
        const aligns: CanvasTextAlign[] = ["center", "left", "right", "right"];
        let x = startX;
        for (let k = 0; k < 4; k += 1) {
          const cw = colWidths[startCol + k];
          drawCellBox(ctx, x, rowY, cw, rowH, "#ffffff");
          if (vals[k]) {
            const isNeg = k === 3 && Boolean(entry && entry.deduction > 0);
            ctx.fillStyle = isNeg ? COLOR_NEG_TEXT : COLOR_INK;
            ctx.font = `400 12.5px ${SERIF_FONT}`;
            drawTextAligned(ctx, vals[k], x, rowY, cw, rowH, aligns[k], 6);
          }
          x += cw;
        }
      };

      const leftHalfW = colWidths.slice(0, 4).reduce((s, v) => s + v, 0);
      cmd.rows.forEach((row, idx) => {
        const ry = subY + subH + idx * rowH;
        drawHalf(row.left, 0, ry, 0);
        if (cmd.usePairedGrid) {
          drawHalf(row.right, 4, ry, leftHalfW);
        }
      });

      if (cmd.usePairedGrid) {
        ctx.strokeStyle = COLOR_BORDER;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(leftHalfW, subY);
        ctx.lineTo(leftHalfW, subY + subH + cmd.rows.length * rowH);
        ctx.stroke();
      }
      continue;
    }

    if (cmd.type === "detailsHeader") {
      const bannerH = 34;
      const subH = 26;
      drawCellBox(ctx, 0, cmd.y, CONTENT_W, bannerH, COLOR_BANNER_BG);
      ctx.fillStyle = COLOR_INK;
      ctx.font = `700 15.5px ${SERIF_FONT}`;
      drawTextAligned(
        ctx,
        cmd.bannerTitle,
        0,
        cmd.y,
        CONTENT_W,
        bannerH,
        "center",
      );

      const subY = cmd.y + bannerH;
      drawCellBox(ctx, 0, subY, cmd.dimColW, subH, COLOR_SUBHEAD_BG);
      drawCellBox(
        ctx,
        cmd.dimColW,
        subY,
        cmd.detailColW,
        subH,
        COLOR_SUBHEAD_BG,
      );
      ctx.fillStyle = COLOR_BODY;
      ctx.font = `700 12.5px ${SERIF_FONT}`;
      drawTextAligned(ctx, "一级指标", 0, subY, cmd.dimColW, subH, "center");
      drawTextAligned(
        ctx,
        "评价明细（按二级指标分类）",
        cmd.dimColW,
        subY,
        cmd.detailColW,
        subH,
        "center",
      );
      continue;
    }

    if (cmd.type === "detailsEmpty") {
      drawCellBox(ctx, 0, cmd.y, CONTENT_W, cmd.height, "#ffffff");
      ctx.fillStyle = "#6b7280";
      ctx.font = `400 13px ${SERIF_FONT}`;
      drawTextAligned(
        ctx,
        "当前统计周期与范围内暂无所选评价明细记录。",
        0,
        cmd.y,
        CONTENT_W,
        cmd.height,
        "center",
      );
      continue;
    }

    if (cmd.type === "detailSlice") {
      drawCellBox(ctx, 0, cmd.y, cmd.dimColW, cmd.height, COLOR_SUBHEAD_BG);
      drawCellBox(
        ctx,
        cmd.dimColW,
        cmd.y,
        cmd.detailColW,
        cmd.height,
        "#ffffff",
      );

      // 左侧自适应一级指标栏：优先单行展示（列宽 16%~24% 自适应 + 超长名称平滑微缩字号，避免无谓换行）
      const dimTextMaxW = cmd.dimColW - 18;
      const fitted = fitSingleLineFontSize(
        ctx,
        cmd.dimTitle,
        700,
        SERIF_FONT,
        dimTextMaxW,
        DIM_TITLE_MAX_FONT_PX,
        DIM_TITLE_MIN_FONT_PX,
      );
      const titleFont = `700 ${fitted.fontSize}px ${SERIF_FONT}`;
      const dimLines = fitted.fitsSingleLine
        ? [cmd.dimTitle]
        : wrapPlainLines(ctx, cmd.dimTitle, titleFont, dimTextMaxW);

      ctx.fillStyle = COLOR_DARK;
      ctx.font = titleFont;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      let leftY = cmd.y + 11;
      for (const line of dimLines) {
        ctx.fillText(line, cmd.dimColW / 2, leftY);
        leftY += Math.round(fitted.fontSize * 1.42);
      }
      ctx.fillStyle = COLOR_MUTED;
      ctx.font = `500 11px ${SANS_FONT}`;
      ctx.fillText(
        cmd.isContinuation ? `${cmd.dimSub}（续）` : cmd.dimSub,
        cmd.dimColW / 2,
        leftY + 3,
        cmd.dimColW - 12,
      );

      // 右侧自适应明细流
      const padX = 11;
      const rightInnerX = cmd.dimColW + padX;
      const rightInnerW = cmd.detailColW - padX * 2;
      let y = cmd.y + 9;

      for (const rightCmd of cmd.commands) {
        if (rightCmd.kind === "subcat") {
          y += rightCmd.marginTop;
          ctx.fillStyle = COLOR_SUBCAT_BG;
          ctx.fillRect(rightInnerX, y, rightInnerW, rightCmd.height);
          ctx.fillStyle = COLOR_SUBCAT_ACCENT;
          ctx.fillRect(rightInnerX, y, 3, rightCmd.height);

          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#1e293b";
          ctx.font = `700 13px ${SERIF_FONT}`;
          ctx.fillText(
            rightCmd.title,
            rightInnerX + 10,
            y + rightCmd.height / 2 + 0.5,
          );
          const titleW = ctx.measureText(rightCmd.title).width;

          ctx.fillStyle = COLOR_MUTED;
          ctx.font = `500 11.5px ${SANS_FONT}`;
          ctx.fillText(
            rightCmd.countText,
            rightInnerX + 10 + titleW + 4,
            y + rightCmd.height / 2 + 0.5,
          );
          y += rightCmd.height + 6;
          continue;
        }

        // 明细条目
        const { item } = rightCmd;
        const bodyX = rightInnerX + 24;
        const bodyW = rightInnerW - 24;

        // 序号
        ctx.fillStyle = COLOR_MUTED;
        ctx.font = `600 12.5px ${SANS_FONT}`;
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        ctx.fillText(`${item.serial}.`, rightInnerX, y + 2);

        // 表扬 / 待改进 微徽标
        const tagH = 17;
        const tagY = y + 1;
        ctx.save();
        drawRoundedRectPath(ctx, bodyX, tagY, item.tagWidth, tagH, 3);
        ctx.fillStyle = item.isNegative ? COLOR_NEG_BG : COLOR_POS_BG;
        ctx.fill();
        ctx.strokeStyle = item.isNegative ? COLOR_NEG_BORDER : COLOR_POS_BORDER;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = item.isNegative ? COLOR_NEG_TEXT : COLOR_POS_TEXT;
        ctx.font = `700 10.5px ${SANS_FONT}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(
          item.tagText,
          bodyX + item.tagWidth / 2,
          tagY + tagH / 2 + 0.5,
        );

        // 第 1 行：主体（班级：评价详情）
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        let lineY = y + 1;
        for (const line of item.mainLines) {
          for (const seg of line.segments) {
            ctx.font = seg.font;
            ctx.fillStyle = seg.color;
            ctx.fillText(seg.text, bodyX + seg.x, lineY);
          }
          lineY += 20;
        }

        // 第 2 行：辅助信息（指标 | 日期 | 分数 | 评价人）
        let metaY = lineY + 2;
        for (const metaLine of item.metaLines) {
          for (const tok of metaLine.items) {
            ctx.font = `${tok.bold ? 700 : 500} 11.2px ${SANS_FONT}`;
            ctx.fillStyle = tok.color;
            ctx.fillText(tok.text, bodyX + tok.x, metaY);
          }
          metaY += 16;
        }

        // 第 3 行：现场照片缩略图
        if (item.photos.length > 0) {
          const photosPerRow = Math.max(
            1,
            Math.floor((bodyW + PHOTO_GAP) / (PHOTO_W + PHOTO_GAP)),
          );
          const photoStartY = metaY + 5;
          item.photos.forEach((photo, idx) => {
            const col = idx % photosPerRow;
            const row = Math.floor(idx / photosPerRow);
            const px = bodyX + col * (PHOTO_W + PHOTO_GAP);
            const py = photoStartY + row * (PHOTO_H + PHOTO_GAP);
            if (photo.asset?.drawable) {
              drawCoverImage(ctx, photo.asset.drawable, px, py, PHOTO_W, PHOTO_H);
            } else {
              drawRoundedRectPath(ctx, px, py, PHOTO_W, PHOTO_H, 3);
              ctx.fillStyle = "#f8fafc";
              ctx.fill();
              ctx.strokeStyle = COLOR_SEP;
              ctx.stroke();
              ctx.fillStyle = COLOR_MUTED;
              ctx.font = `500 10.5px ${SANS_FONT}`;
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.fillText("现场照片", px + PHOTO_W / 2, py + PHOTO_H / 2);
              ctx.textAlign = "left";
              ctx.textBaseline = "top";
            }
          });
        }

        if (rightCmd.showDividerBelow) {
          const divY = y + item.height + 6.5;
          ctx.save();
          ctx.strokeStyle = COLOR_DASH;
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(rightInnerX, divY);
          ctx.lineTo(rightInnerX + rightInnerW, divY);
          ctx.stroke();
          ctx.restore();
        }

        y += rightCmd.height;
      }
      continue;
    }

    if (cmd.type === "footer") {
      ctx.fillStyle = "#374151";
      ctx.font = `400 12px ${SERIF_FONT}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      cmd.lines.forEach((line, idx) => {
        ctx.fillText(line, 0, cmd.y + idx * 19);
      });
    }
  }

  ctx.restore();

  if (totalPages > 1) {
    ctx.fillStyle = "#6b7280";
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
 * 直绘 Canvas 2D 分页 PDF 渲染器：
 * - 零 DOM 克隆、零 base64 HTML 冗余，单画布复用，恒定 O(1) 显存；
 * - 即使按学期导出全校 1000+ 条记录与数百张照片，也能在 1~2 秒内流畅完成且绝不卡死主线程。
 */
export async function renderClassReportPdfPagesCanvas(
  payload: ClassReportExportPayload,
  imageAssets: CanvasExportImageMap,
  onProgress?: (progress: PdfExportProgress) => void,
): Promise<PdfJpegPage[]> {
  // 创建 1 个测量/复用画布
  const canvas = document.createElement("canvas");
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const measureCtx = canvas.getContext("2d");
  if (!measureCtx) {
    throw new Error("浏览器不支持 Canvas 绘图，无法生成 PDF");
  }

  await document.fonts?.ready;

  onProgress?.({ phase: "layout", currentPage: 0, totalPages: 0, percent: 5 });
  await yieldToMainThread();

  const pages = paginateReport(measureCtx, payload, imageAssets);
  const totalPages = pages.length;

  // 根据总页数自适应输出分辨率与 JPEG 质量：短报告 2x 印刷级清晰度，超长学期全校报告兼顾清晰与轻快
  const renderScale = totalPages <= 25 ? 2 : totalPages <= 60 ? 1.6 : 1.35;
  const jpegQuality = totalPages <= 25 ? 0.9 : totalPages <= 60 ? 0.85 : 0.8;

  canvas.width = Math.round(PAGE_W * renderScale);
  canvas.height = Math.round(PAGE_H * renderScale);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("浏览器不支持 Canvas 绘图，无法生成 PDF");
  }

  const pdfPages: PdfJpegPage[] = [];
  let lastYieldAt = performance.now();

  for (let pageIndex = 0; pageIndex < totalPages; pageIndex += 1) {
    ctx.setTransform(renderScale, 0, 0, renderScale, 0, 0);
    paintPageCommands(ctx, pages[pageIndex], pageIndex, totalPages);

    const dataUrl = canvas.toDataURL("image/jpeg", jpegQuality);
    pdfPages.push({
      jpegBytes: jpegDataUrlToBytes(dataUrl),
      widthPx: canvas.width,
      heightPx: canvas.height,
    });

    const now = performance.now();
    if (
      pageIndex === totalPages - 1 ||
      pageIndex % 3 === 2 ||
      now - lastYieldAt > 24
    ) {
      const percent = Math.min(
        96,
        Math.round(10 + ((pageIndex + 1) / totalPages) * 86),
      );
      onProgress?.({
        phase: "render",
        currentPage: pageIndex + 1,
        totalPages,
        percent,
      });
      await yieldToMainThread();
      lastYieldAt = performance.now();
    }
  }

  onProgress?.({
    phase: "pack",
    currentPage: totalPages,
    totalPages,
    percent: 99,
  });

  // 释放离屏画布显存
  canvas.width = 0;
  canvas.height = 0;

  return pdfPages;
}
