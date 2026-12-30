import {
  planTermReportA4Pages,
  TERM_REPORT_A4_TYPOGRAPHY,
  type A4PlanInputSection,
  type A4PlannedBlock,
  type TermReportA4LayoutPlan,
} from "../../shared/termReportA4Layout";
import { resolvePrimaryIndicatorDescription } from "../../shared/primaryIndicatorDescriptions";
import {
  DEFAULT_REPORT_BACKGROUND_STYLE,
  type ReportBackgroundStyleId,
} from "../../shared/termReportBackgroundStyles";
import {
  resolveCaotangPatternFromWatermark,
  type ReportCardWatermarkId,
} from "../../shared/termReportCardPatterns";
import type { TermReportCategoryId } from "../../shared/termReportStructure";
import { getReportBackgroundStyleAssets } from "../assets/termReportBackgroundAssets";
import { getTermReportCover } from "../assets/termReportCovers";
import customFootprintCoverBg from "../assets/resources/term-report-covers/custom-footprint-cover-bg.jpg";
import customFootprintMascot from "../assets/resources/term-report-covers/custom-footprint-mascot.png";
import {
  DEFAULT_COVER_STYLE,
  resolveCoverImage,
  resolveCoverStyle,
  type ReportAppearance,
} from "../domain/termReportAppearance";
import {
  buildPdfFromJpegPages,
  jpegDataUrlToBytes,
  type PdfJpegPage,
} from "../domain/pdfBinaryBuilder";
import { buildZipArchive, type ZipEntryInput } from "../domain/zipArchiveBuilder";
import type { StudentReportExportProgress } from "./studentReportLongImageExport";
import {
  drawCaotangCardPatternCanvas,
  drawCaotangCoverCanvas,
  drawCaotangGradePillCanvas,
  drawRedFlowerStarRowCanvas,
} from "./termReportPdfPatterns";

export interface StudentReportA4SubjectDetailItem {
  subject: string;
  grade: string;
  dimensions?: ReadonlyArray<{
    label: string;
    score: number;
    fullScore: number;
    /** 方案 A：图随维度走——内嵌在该加星维度行内的家长上传单图与唯一状态文案 */
    parentPhoto?: {
      imageUrl: string;
      statusText: string;
      isCappedAtMax?: boolean;
    };
  }>;
  /** 草堂等星级评价模式：维度右侧按星级渲染而非分数比 */
  isStarRating?: boolean;
  /** 不展示学科评语正文（如草堂定制学科明细仅展示分项星级与体测，无需 AI 生成评语） */
  hideEvaluation?: boolean;
  /** 体育等学科附带的体质健康监测数据 */
  physicalMetrics?: ReadonlyArray<{ label: string; value: string; unit?: string }>;
  evaluation: string;
}

export interface StudentReportA4RadarDimension {
  label: string;
  score: number;
  startScore?: number;
  classAverageScore?: number;
  description?: string;
}

export interface StudentReportA4SectionContent {
  /** 段落或条目正文（AI 生成、固定文案、或已转文字的家长/学生留言） */
  paragraphs?: string[];
  /** 结构化导语 + 分条项（成长建议 / 家校共育 / 五力分析，与手机端 100% 同源） */
  intro?: string;
  structuredItems?: ReadonlyArray<{ title: string; text: string }>;
  /** 是否为未填写态（仅家长/学生留言生效：未填写时渲染 6 行宽松手写横线） */
  isEmptyUserInput?: boolean;
  /** 五育等维度对比数据（期末 / 期初 / 可选班级平均；只画对比雷达，绝不显示具体分值） */
  dimensions?: readonly StudentReportA4RadarDimension[];
  /** 学科成绩汇总 */
  subjectScores?: ReadonlyArray<{ subject: string; grade: string }>;
  /** 高光时刻图文摘要（含真实照片 URL，超出上限条数按权重截取） */
  highlights?: ReadonlyArray<{ title?: string; date?: string; description: string; imageUrl?: string }>;
  /** 高光总条数（用于超出截断时提示“共 X 个高光瞬间”） */
  totalHighlightCount?: number;
}

export interface StudentReportA4PdfPayload {
  reportTitle: string;
  subtitle: string;
  schoolName: string;
  className: string;
  studentName: string;
  studentGender?: "male" | "female";
  studentGrade?: string;
  tags?: readonly string[];
  /** 学校配置的封面与校徽外观（优先渲染上传的封面图、校徽与配色主题） */
  appearance?: ReportAppearance;
  /** 报告内页背景风格（默认背景风格一：清雅水彩） */
  backgroundStyleId?: ReportBackgroundStyleId;
  /** 运营后台/定制封面样式（default 标准封面 / caotang 草堂《成长足迹》水彩绘本封面） */
  coverStyleId?: "default" | "caotang";
  /** 整体视觉主题（default 标准暖金蓝 / caotang 草堂翠绿绘本主题） */
  themeVariant?: "default" | "caotang";
  /** 家长在手机端替换的封面个人照片（草堂封面优先展示，替代默认吉祥物） */
  customCoverPhotoUrl?: string;
  /** 草堂封面底部四列体格信息（身高/体重/左右眼视力） */
  bodyStats?: {
    heightCm: string;
    weightKg: string;
    leftVision: string;
    rightVision: string;
  };
  /** 各板块自定义底纹 / 背景样式（支持运营后台配置的 7 款绘本底纹） */
  sectionWatermarks?: Readonly<Record<string, ReportCardWatermarkId>>;
  sections: readonly A4PlanInputSection[];
  categoryOrder?: readonly TermReportCategoryId[] | null;
  categoryTitles?: Partial<Record<TermReportCategoryId, string>>;
  sectionContents?: Readonly<Record<string, StudentReportA4SectionContent>>;
  /** 是否包含封面（默认 true；取消封面时，第 1 页顶部自动渲染简洁的学生姓名与班级刊头） */
  includeCover?: boolean;
  includeSubjectDetail?: boolean;
  subjectDetails?: readonly StudentReportA4SubjectDetailItem[];
}

export interface GeneratedStudentReportA4Pdf {
  studentId: string;
  studentName: string;
  file: File;
  fileName: string;
  pageCount: number;
  pagePreviews: string[];
  plan: TermReportA4LayoutPlan;
}

// A4 竖版标准逻辑坐标（96 DPI：210mm × 297mm = 794 × 1123px），2x 渲染确保打印锐利清晰
const PAGE_W = 794;
const PAGE_H = 1123;
const RENDER_SCALE = 2;
const MARGIN_X = 64; // ≈ 17mm 安全装订与舒适扫读边距
const FOOTER_H = 44;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const CONTENT_TOP = 64; // ≈ 17mm 顶部留白
const CONTENT_H = PAGE_H - CONTENT_TOP - FOOTER_H - 22;
const BLOCK_GAP = 38;

// 统一正文基准字号、字重与柔和墨灰（对应 13pt ≈ 17.5px，Regular 400 字重，纸质打印舒缓护眼）
const BODY_FONT_PX = 17.5;
const BODY_TEXT_COLOR = "#3A4350";
const COMFORTABLE_LINE_H = Math.round(BODY_FONT_PX * TERM_REPORT_A4_TYPOGRAPHY.comfortableLineHeight); // 29px
const COMPACT_LINE_H = Math.round(BODY_FONT_PX * TERM_REPORT_A4_TYPOGRAPHY.compactLineHeight); // 26px
const PARAGRAPH_GAP = 10;
const FORBIDDEN_LINE_START_PUNCT = new Set("，。！？；：、》」）】’”.,!?;:)]}%".split(""));

const SANS_FONT =
  '"PingFang SC", "HarmonyOS Sans SC", "Hiragino Sans GB", "Microsoft YaHei", -apple-system, sans-serif';

const COVER_THEME_PALETTES: Readonly<Record<string, { wash: string; accent: string; line: string }>> = {
  blue: { wash: "rgba(120, 182, 245, 0.16)", accent: "#3B9EF5", line: "#E6EEF6" },
  violet: { wash: "rgba(176, 148, 242, 0.15)", accent: "#8B7CF6", line: "#ECE5F7" },
  sage: { wash: "rgba(104, 204, 174, 0.15)", accent: "#2EC2A4", line: "#E0F0EA" },
  sand: { wash: "rgba(255, 206, 84, 0.17)", accent: "#E6A100", line: "#F2E9CF" },
};

const INDICATOR_PILL_COLORS: Readonly<Record<string, { bg: string; border: string; text: string }>> = {
  德育: { bg: "#EBF5FF", border: "#B8DCFF", text: "#145AB0" },
  智育: { bg: "#EEF2FF", border: "#C7D4FE", text: "#3552C4" },
  体育: { bg: "#E8F8F0", border: "#AEE4C8", text: "#13794B" },
  美育: { bg: "#F3EEFF", border: "#D5C4FA", text: "#633EC2" },
  劳育: { bg: "#FFF9E2", border: "#F2DC8C", text: "#8F5800" },
  群育: { bg: "#E6F8FC", border: "#A7E3F2", text: "#0A728F" },
};

const ORDERED_CALM_PDF_PILLS: ReadonlyArray<{ bg: string; border: string; text: string }> = [
  { bg: "#EBF5FF", border: "#B8DCFF", text: "#145AB0" },
  { bg: "#EEF2FF", border: "#C7D4FE", text: "#3552C4" },
  { bg: "#E8F8F0", border: "#AEE4C8", text: "#13794B" },
  { bg: "#F3EEFF", border: "#D5C4FA", text: "#633EC2" },
  { bg: "#FFF9E2", border: "#F2DC8C", text: "#8F5800" },
  { bg: "#E6F8FC", border: "#A7E3F2", text: "#0A728F" },
  { bg: "#E7F8F4", border: "#A8E4D7", text: "#0F6E5D" },
  { bg: "#EDF4FC", border: "#C3D9F0", text: "#2B5B84" },
];

function splitRadarBalancedLines(text: string, singleMax: number, maxTotal = 10): string[] {
  const chars = Array.from(text.trim());
  if (chars.length === 0) return [];
  if (chars.length <= singleMax) return [chars.join("")];
  const clipped = chars.length > maxTotal ? [...chars.slice(0, maxTotal - 1), "…"] : chars;
  const mid = Math.ceil(clipped.length / 2);
  return [clipped.slice(0, mid).join(""), clipped.slice(mid).join("")];
}

function createAbortError(): DOMException {
  return new DOMException("已取消生成 A4 打印版 PDF", "AbortError");
}

function yieldFrame(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function") {
      window.requestAnimationFrame(() => resolve());
      return;
    }
    setTimeout(resolve, 16);
  });
}

function loadImage(src?: string): Promise<HTMLImageElement | null> {
  if (!src || typeof Image === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function sanitizeFileSegment(raw: string): string {
  return raw.replace(/[\\/:*?"<>|\s]+/g, "_").replace(/^_+|_+$/g, "") || "报告";
}

function drawRoundedRect(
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

function wrapLines(ctx: CanvasRenderingContext2D, paragraphs: readonly string[], maxWidth: number): string[] {
  const result: string[] = [];
  for (const para of paragraphs) {
    const clean = para.trim();
    if (!clean) continue;
    const subLines = clean.split(/\r?\n/);
    for (const sub of subLines) {
      const trimmed = sub.trim();
      if (!trimmed) continue;
      let line = "";
      for (const ch of Array.from(trimmed)) {
        const candidate = line + ch;
        if (ctx.measureText(candidate).width > maxWidth && line) {
          // 中文避头标点：标点不单独落到下一行行首
          if (FORBIDDEN_LINE_START_PUNCT.has(ch) && line.length > 1) {
            const chars = Array.from(line);
            const carry = chars.pop() ?? "";
            result.push(chars.join(""));
            line = carry + ch;
          } else {
            result.push(line);
            line = ch;
          }
        } else {
          line = candidate;
        }
      }
      if (line) result.push(line);
    }
  }
  return result;
}

interface WrappedBodyLine {
  text: string;
  gapBefore: number;
}

function wrapLinesWithParagraphGaps(
  ctx: CanvasRenderingContext2D,
  paragraphs: readonly string[],
  maxWidth: number,
  paraGap: number,
): WrappedBodyLine[] {
  const result: WrappedBodyLine[] = [];
  let hasPriorParagraph = false;
  for (const para of paragraphs) {
    const clean = para.trim();
    if (!clean) continue;
    const subLines = clean.split(/\r?\n/);
    for (const sub of subLines) {
      const trimmed = sub.trim();
      if (!trimmed) continue;
      let line = "";
      let isFirstOfPara = true;
      for (const ch of Array.from(trimmed)) {
        const candidate = line + ch;
        if (ctx.measureText(candidate).width > maxWidth && line) {
          if (FORBIDDEN_LINE_START_PUNCT.has(ch) && line.length > 1) {
            const chars = Array.from(line);
            const carry = chars.pop() ?? "";
            result.push({
              text: chars.join(""),
              gapBefore: isFirstOfPara && hasPriorParagraph ? paraGap : 0,
            });
            line = carry + ch;
          } else {
            result.push({
              text: line,
              gapBefore: isFirstOfPara && hasPriorParagraph ? paraGap : 0,
            });
            line = ch;
          }
          isFirstOfPara = false;
        } else {
          line = candidate;
        }
      }
      if (line) {
        result.push({
          text: line,
          gapBefore: isFirstOfPara && hasPriorParagraph ? paraGap : 0,
        });
      }
      hasPriorParagraph = true;
    }
  }
  return result;
}

/**
 * 在固定盒内绘制统一 13pt Regular（400）正文，返回实际绘制结束后的 Y 坐标：
 * 1. 先按舒适行距 1.68 + 半行段距排布；
 * 2. 若轻微超出，不动字号，仅平滑微收行距至 1.46；
 * 3. 若仍超出（极端 <1% 情况），句末优雅省略。
 */
function drawUniformBodyText(
  ctx: CanvasRenderingContext2D,
  paragraphs: readonly string[],
  x: number,
  y: number,
  maxWidth: number,
  maxHeight: number,
): number {
  ctx.font = `400 ${BODY_FONT_PX}px ${SANS_FONT}`;
  ctx.fillStyle = BODY_TEXT_COLOR;
  ctx.textBaseline = "top";

  const lines = wrapLinesWithParagraphGaps(ctx, paragraphs, maxWidth, PARAGRAPH_GAP);
  if (lines.length === 0) return y;

  const measureTotalH = (lh: number, gapScale: number) =>
    lines.reduce((acc, item) => acc + lh + Math.round(item.gapBefore * gapScale), 0);

  let lineHeight = COMFORTABLE_LINE_H;
  let gapScale = 1;
  if (measureTotalH(COMFORTABLE_LINE_H, 1) > maxHeight) {
    lineHeight = COMPACT_LINE_H;
    gapScale = 0.6;
  }

  const visibleLines: Array<{ text: string; y: number }> = [];
  let cursorY = y;
  let truncated = false;
  const limitY = y + maxHeight;

  for (let i = 0; i < lines.length; i += 1) {
    const item = lines[i];
    const nextTop = cursorY + Math.round(item.gapBefore * gapScale);
    const hasMoreAfter = i < lines.length - 1;
    const reserveForNote = hasMoreAfter ? 22 : 0;
    if (nextTop + lineHeight + reserveForNote > limitY) {
      truncated = true;
      break;
    }
    visibleLines.push({ text: item.text, y: nextTop });
    cursorY = nextTop + lineHeight;
  }

  if (truncated && visibleLines.length > 0) {
    const last = visibleLines[visibleLines.length - 1];
    last.text = last.text.length > 2 ? `${last.text.slice(0, -1)}……` : `${last.text}……`;
  }

  for (const item of visibleLines) {
    ctx.fillText(item.text, x, item.y);
  }

  if (truncated) {
    ctx.font = `500 13px ${SANS_FONT}`;
    ctx.fillStyle = "#86909C";
    ctx.fillText("完整内容请于电子报告查看", x, Math.min(limitY - 16, cursorY + 2));
    return Math.min(limitY, cursorY + 20);
  }
  return cursorY;
}

/** 绘制第 1 页封面：支持草堂《成长足迹》水彩绘本封面与标准平台封面，不显示生成日期 */
async function drawCoverPage(
  ctx: CanvasRenderingContext2D,
  payload: StudentReportA4PdfPayload,
) {
  if (payload.coverStyleId === "caotang") {
    const [coverBgImg, mascotImg, uploadedPhotoImg] = await Promise.all([
      loadImage(customFootprintCoverBg),
      loadImage(customFootprintMascot),
      loadImage(payload.customCoverPhotoUrl),
    ]);
    drawCaotangCoverCanvas(ctx, {
      pageW: PAGE_W,
      pageH: PAGE_H,
      title: payload.reportTitle || "成长足迹",
      termLabel: payload.subtitle || "2026-2027 学年度上期",
      studentName: payload.studentName,
      classLabel: payload.className,
      bodyStats: payload.bodyStats,
      coverBgImg,
      mascotImg,
      uploadedPhotoImg,
    });
    return;
  }

  const gender = payload.studentGender ?? "female";
  const grade = payload.studentGrade ?? "三年级";
  const style = payload.appearance ? resolveCoverStyle(payload.appearance, grade) : DEFAULT_COVER_STYLE;
  const themeKey = style.theme === "gender" ? (gender === "female" ? "violet" : "blue") : style.theme;
  const palette = COVER_THEME_PALETTES[themeKey] ?? COVER_THEME_PALETTES.blue;

  const customImageMeta = resolveCoverImage(style, gender);
  const customImageSrc = customImageMeta ? payload.appearance?.assets[customImageMeta.imageId]?.src : undefined;
  const illustrationTarget = style.artwork === "preset" && style.preset ? style.preset : { gender, grade };
  const artworkSrc = style.artwork === "none" ? undefined : (customImageSrc ?? getTermReportCover(illustrationTarget).src);
  const logoSrc = payload.appearance?.logoId ? payload.appearance.assets[payload.appearance.logoId]?.src : undefined;

  const [artworkImg, logoImg] = await Promise.all([loadImage(artworkSrc), loadImage(logoSrc)]);

  // 纯净亮白纸底，绝不整页铺重色，仅在中央插画背后轻托一团柔和淡彩光晕
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  const artBoxSize = 428;
  const artX = (PAGE_W - artBoxSize) / 2;
  const padX = 64;
  let topY = 72;

  // 插画背后局部轻柔羽化光晕（收敛在插画区域，四周保持大片纯净白纸）
  const haloCenterX = PAGE_W / 2 + 12;
  const haloCenterY = 530;
  const haloRadius = 235;
  const washGrad = ctx.createRadialGradient(haloCenterX, haloCenterY, 20, haloCenterX, haloCenterY, haloRadius);
  washGrad.addColorStop(0, palette.wash);
  washGrad.addColorStop(0.65, palette.wash.replace(/0\.\d+\)/, "0.05)"));
  washGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = washGrad;
  ctx.beginPath();
  ctx.arc(haloCenterX, haloCenterY, haloRadius, 0, Math.PI * 2);
  ctx.fill();

  if (logoImg) {
    const ratio = logoImg.width / Math.max(1, logoImg.height);
    const drawH = 38;
    const drawW = Math.min(140, drawH * ratio);
    ctx.drawImage(logoImg, padX, topY, drawW, drawH);
    ctx.font = `600 18px ${SANS_FONT}`;
    ctx.fillStyle = "#5B6573";
    ctx.textBaseline = "middle";
    ctx.fillText(payload.schoolName, padX + drawW + 14, topY + drawH / 2);
    topY += 62;
  } else {
    ctx.font = `600 17px ${SANS_FONT}`;
    ctx.fillStyle = "#646E7A";
    ctx.textBaseline = "top";
    ctx.fillText(payload.schoolName, padX, topY);
    topY += 38;
  }

  ctx.font = `600 19px ${SANS_FONT}`;
  ctx.fillStyle = "#646E7A";
  ctx.textBaseline = "top";
  ctx.fillText(payload.subtitle || "2026-2027 学年第一学期", padX, topY);

  // 简洁大气的封面大主标题「期末报告●」（与内页页眉完全统一，不重复“学期期末”）
  ctx.font = `800 66px ${SANS_FONT}`;
  ctx.fillStyle = "#1E252D";
  ctx.fillText("期末报告", padX, topY + 48);
  const titleWidth = ctx.measureText("期末报告").width;
  ctx.beginPath();
  ctx.arc(padX + titleWidth + 22, topY + 82, 8.5, 0, Math.PI * 2);
  ctx.fillStyle = palette.accent;
  ctx.fill();

  const artY = topY + 178;
  if (artworkImg) {
    const scale = Math.min(artBoxSize / artworkImg.width, artBoxSize / artworkImg.height);
    const drawW = artworkImg.width * scale;
    const drawH = artworkImg.height * scale;
    const drawX = artX + (artBoxSize - drawW) / 2;
    const drawY = artY + (artBoxSize - drawH) / 2;
    ctx.save();
    drawRoundedRect(ctx, artX, artY, artBoxSize, artBoxSize, 24);
    ctx.clip();
    ctx.drawImage(artworkImg, drawX, drawY, drawW, drawH);
    ctx.restore();
  }

  // 底部身份信息栏（绝不显示生成日期）
  const footerTop = PAGE_H - 216;
  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padX, footerTop);
  ctx.lineTo(PAGE_W - padX, footerTop);
  ctx.stroke();

  ctx.font = `700 40px ${SANS_FONT}`;
  ctx.fillStyle = "#1E252D";
  ctx.textBaseline = "top";
  ctx.fillText(payload.studentName, padX, footerTop + 26);

  ctx.font = `500 18px ${SANS_FONT}`;
  ctx.fillStyle = "#646E7A";
  ctx.fillText(`${payload.className}  ·  ${grade}`, padX, footerTop + 80);

  const tags = (payload.tags && payload.tags.length > 0 ? payload.tags : ["乐于助人", "专注思考", "阳光运动"]).slice(0, 4);
  const tagStyles = [
    { bg: "#EAF4FF", ink: "#145AB0", border: "#C4DFFA" },
    { bg: "#FFF2F0", ink: "#B83B35", border: "#FAD2CE" },
    { bg: "#E9F9F3", ink: "#0F6858", border: "#BCECE0" },
  ];
  let tagX = padX;
  const tagY = footerTop + 118;
  tags.forEach((tag, idx) => {
    const ts = tagStyles[idx % tagStyles.length];
    ctx.font = `600 15px ${SANS_FONT}`;
    const tw = ctx.measureText(tag).width + 32;
    drawRoundedRect(ctx, tagX, tagY, tw, 36, 18);
    ctx.fillStyle = ts.bg;
    ctx.fill();
    ctx.strokeStyle = ts.border;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = ts.ink;
    ctx.textBaseline = "middle";
    ctx.fillText(tag, tagX + 16, tagY + 18);
    tagX += tw + 12;
  });
}

/** 绘制纯净画册内页基底：铺设全学段通用清雅水彩底图 + 仅右下角极简页码；当未选封面时，第 1 页顶部自动补轻量学生姓名班级刊头 */
function formatCoverlessClassLabel(className: string, studentGrade?: string): string {
  const cleanClass = className.trim();
  const cleanGrade = (studentGrade ?? "").trim();
  if (!cleanGrade || cleanClass.includes(cleanGrade) || cleanClass.includes("年级")) {
    return cleanClass;
  }
  return `${cleanClass} · ${cleanGrade}`;
}

function drawCoverlessFirstPageHeader(
  ctx: CanvasRenderingContext2D,
  payload: StudentReportA4PdfPayload,
): { contentTop: number; contentHeight: number } {
  const headerTop = 42;
  const centerY = headerTop + 15;
  const dividerY = headerTop + 40;

  ctx.save();
  // 1. 左侧主视觉：学生姓名 + 班级胶囊（一眼辨识归属）
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = `700 24px ${SANS_FONT}`;
  ctx.fillStyle = "#1E252D";
  ctx.fillText(payload.studentName, MARGIN_X, centerY);
  const nameWidth = ctx.measureText(payload.studentName).width;

  const classBadgeText = formatCoverlessClassLabel(payload.className, payload.studentGrade);
  if (classBadgeText) {
    ctx.font = `600 13.5px ${SANS_FONT}`;
    const badgePadX = 12;
    const badgeW = Math.ceil(ctx.measureText(classBadgeText).width + badgePadX * 2);
    const badgeH = 26;
    const badgeX = MARGIN_X + nameWidth + 12;
    const badgeY = centerY - badgeH / 2;

    drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 13);
    ctx.fillStyle = "#F3F6FA";
    ctx.fill();
    ctx.strokeStyle = "#E2E9F2";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = "#3D4B5C";
    ctx.fillText(classBadgeText, badgeX + badgePadX, centerY + 0.5);

    // 2. 右侧学校与学期报告上下文（自动测宽避让，防止超长校名撞上左侧胶囊）
    const reportSuffix = payload.reportTitle?.trim() || "期末报告";
    const termPart = payload.subtitle?.trim() || "";
    const fullContext = [
      payload.schoolName?.trim(),
      termPart ? `${termPart}${termPart.endsWith(reportSuffix) ? "" : reportSuffix}` : reportSuffix,
    ]
      .filter(Boolean)
      .join(" · ");

    const maxRightW = Math.max(160, PAGE_W - MARGIN_X - (badgeX + badgeW + 20));
    ctx.font = `500 13.5px ${SANS_FONT}`;
    ctx.fillStyle = "#646E7A";
    ctx.textAlign = "right";
    let displayContext = fullContext;
    if (ctx.measureText(displayContext).width > maxRightW) {
      while (displayContext.length > 4 && ctx.measureText(`${displayContext}…`).width > maxRightW) {
        displayContext = displayContext.slice(0, -1);
      }
      displayContext = `${displayContext}…`;
    }
    ctx.fillText(displayContext, PAGE_W - MARGIN_X, centerY + 0.5);
  }

  // 3. 轻透信笺底线，与正文首板块留出舒适呼吸感
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, dividerY);
  ctx.lineTo(PAGE_W - MARGIN_X, dividerY);
  ctx.strokeStyle = "rgba(222, 230, 240, 0.82)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  const contentTop = dividerY + 24;
  const contentHeight = PAGE_H - contentTop - FOOTER_H - 22;
  return { contentTop, contentHeight };
}

function drawPageChrome(
  ctx: CanvasRenderingContext2D,
  payload: StudentReportA4PdfPayload,
  pageNumber: number,
  totalPages: number,
  innerBgImg: HTMLImageElement | null,
) {
  const isCaotang = payload.themeVariant === "caotang";
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  if (isCaotang) {
    // 草堂内页保持纯净高可读白纸基底，仅在页顶轻拂淡雅翠绿氛围，兼顾彩印与黑白打印
    const topGrad = ctx.createLinearGradient(0, 0, 0, 140);
    topGrad.addColorStop(0, "rgba(234, 248, 240, 0.52)");
    topGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, PAGE_W, 140);
  } else if (innerBgImg) {
    ctx.drawImage(innerBgImg, 0, 0, PAGE_W, PAGE_H);
  }

  // 极简右下角页码（对齐教师手机端已认可的 A4 PDF 规范，无顶部页眉与工程标注）
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.font = `500 13px ${SANS_FONT}`;
  ctx.fillStyle = isCaotang ? "#5E7D6E" : "#86909C";
  ctx.fillText(
    `${String(pageNumber).padStart(2, "0")} / ${String(totalPages).padStart(2, "0")}`,
    PAGE_W - MARGIN_X,
    PAGE_H - 26,
  );
  ctx.textAlign = "left";
}

/** 留白页：优雅绘制全学段通用清雅水彩插画，不堆砌多余乱字 */
function drawWhitespaceOrnament(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  ornamentImg: HTMLImageElement | null,
) {
  if (!ornamentImg || h < 80) return;
  const maxW = Math.min(w * 0.72, 460);
  const maxH = Math.min(h * 0.65, 165);
  const scale = Math.min(maxW / Math.max(1, ornamentImg.width), maxH / Math.max(1, ornamentImg.height));
  const dw = ornamentImg.width * scale;
  const dh = ornamentImg.height * scale;
  const dx = x + (w - dw) / 2;
  const dy = y + (h - dh) / 2;
  ctx.save();
  ctx.globalAlpha = 0.92;
  ctx.drawImage(ornamentImg, dx, dy, dw, dh);
  ctx.restore();
}

/** 精准复刻 FiveEducationRadarSimple：绘制「学期结束 vs 学期开始」对比雷达图，不展示班级平均与具体分值 */
function drawFiveEducationComparisonRadar(
  ctx: CanvasRenderingContext2D,
  dims: readonly StudentReportA4RadarDimension[],
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const safeDims = dims.length >= 3
    ? dims
    : [
        { label: "德育", score: 96, startScore: 78 },
        { label: "智育", score: 84, startScore: 72 },
        { label: "体育", score: 66, startScore: 62 },
        { label: "美育", score: 76, startScore: 68 },
        { label: "劳育", score: 93, startScore: 76 },
      ];

  const count = safeDims.length;
  const cx = x + w / 2;
  const legendAreaH = 34;
  const radarAreaH = h - legendAreaH;
  const cy = y + radarAreaH / 2 + 6;
  const radius = Math.min(132, radarAreaH * 0.36);

  const coord = (score: number, index: number) => {
    const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
    const r = (Math.max(15, Math.min(100, score)) / 100) * radius;
    return { x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r };
  };

  // 1. 纯白托底圆 + 5 层清晰阶梯同心圆晴空蓝柔光靶盘 + 放射轴线（严格收齐于最外层圆环边界）
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();

  const ringFills = [
    "rgba(45, 146, 240, 0.078)",
    "rgba(45, 146, 240, 0.088)",
    "rgba(45, 146, 240, 0.098)",
    "rgba(45, 146, 240, 0.112)",
    "rgba(45, 146, 240, 0.128)",
  ];
  ringFills.forEach((fill, idx) => {
    const r = radius * ((ringFills.length - idx) / ringFills.length);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (idx === 0) {
      ctx.strokeStyle = "rgba(36, 134, 232, 0.16)";
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  });

  ctx.save();
  ctx.strokeStyle = "rgba(23, 110, 209, 0.30)";
  ctx.lineWidth = 1;
  for (let i = 0; i < count; i += 1) {
    const angle = (Math.PI * 2 * i) / count - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(
      cx + Math.cos(angle) * radius,
      cy + Math.sin(angle) * radius,
    );
    ctx.stroke();
  }
  ctx.restore();

  // 2. 学期开始（纯白衬底护城河 + 晨光暖金清晰虚线 + 白心金边空心圆环节点，与期末宝蓝实线形成鲜明冷暖虚实对比）
  const startPts = safeDims.map((d, idx) =>
    coord(d.startScore ?? Math.max(50, d.score - 12), idx),
  );
  ctx.save();
  ctx.beginPath();
  startPts.forEach((p, idx) => {
    if (idx === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.closePath();
  ctx.setLineDash([5.5, 3.5]);
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(255, 255, 255, 0.86)";
  ctx.lineWidth = 3.6;
  ctx.stroke();
  ctx.strokeStyle = "#DF9600";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  startPts.forEach(p => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "#DF9600";
    ctx.lineWidth = 1.9;
    ctx.stroke();
  });

  // 3. 学期结束（清透宝蓝面积填充 + 3px 饱满粗实线 + 大号实心宝蓝配纯白隔离外圈锚点）
  ctx.save();
  ctx.beginPath();
  const endPts = safeDims.map((d, idx) => coord(d.score, idx));
  endPts.forEach((p, idx) => {
    if (idx === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.closePath();
  const endGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  endGrad.addColorStop(0, "rgba(21, 101, 192, 0.24)");
  endGrad.addColorStop(1, "rgba(36, 134, 232, 0.14)");
  ctx.fillStyle = endGrad;
  ctx.fill();
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#1565C0";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  endPts.forEach(p => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 7.4, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(21, 101, 192, 0.22)";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.6, 0, Math.PI * 2);
    ctx.fillStyle = "#1565C0";
    ctx.fill();
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 2.3;
    ctx.stroke();
  });

  // 4. 顶点标签（兼容 4+ 字）+ 通俗育人小胶囊（兼容 8 字双行圆角胶囊，无红清透配色）
  safeDims.forEach((d, idx) => {
    const angle = (Math.PI * 2 * idx) / count - Math.PI / 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const desc = resolvePrimaryIndicatorDescription(d.label, d.description);
    const pillStyle = desc
      ? (INDICATOR_PILL_COLORS[desc]
        ?? (idx >= 8
          ? { bg: "#F1F5F9", border: "#D8E1EB", text: "#4D5661" }
          : ORDERED_CALM_PDF_PILLS[idx % ORDERED_CALM_PDF_PILLS.length]))
      : null;
    const titleLines = splitRadarBalancedLines(d.label, 5, 10);
    const descLines = desc ? splitRadarBalancedLines(desc, 4, 10) : [];

    const extraDist = descLines.length > 1 ? 8 : 0;
    const labelDist = radius + (sin < -0.7 ? 34 + extraDist : sin > 0.55 ? 29 + extraDist : 44 + extraDist);
    const lx = cx + cos * labelDist;
    const ly = cy + sin * labelDist;

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `700 ${titleLines.length > 1 ? "12px" : "13.5px"} ${SANS_FONT}`;
    ctx.fillStyle = "#262D34";
    const titleOffsetY = descLines.length > 1 ? -15 : descLines.length === 1 ? -10 : 0;
    titleLines.forEach((line, lIdx) => {
      const lineY = ly + titleOffsetY + (lIdx - (titleLines.length - 1) / 2) * 14;
      ctx.fillText(line, lx, lineY);
    });

    if (descLines.length > 0 && pillStyle) {
      const dFont = descLines.length > 1 ? "10.5px" : "11px";
      ctx.font = `700 ${dFont} ${SANS_FONT}`;
      const maxLineW = Math.max(...descLines.map(line => ctx.measureText(line).width));
      const pw = Math.max(38, maxLineW + 14);
      const ph = descLines.length > 1 ? 30 : 18;
      const pillTop = ly + (titleLines.length > 1 ? 6 : 2);
      drawRoundedRect(ctx, lx - pw / 2, pillTop, pw, ph, descLines.length > 1 ? 8.5 : ph / 2);
      ctx.fillStyle = pillStyle.bg;
      ctx.fill();
      ctx.strokeStyle = pillStyle.border;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = pillStyle.text;
      descLines.forEach((dLine, dIdx) => {
        const lineY = pillTop + ph / 2 + (dIdx - (descLines.length - 1) / 2) * 12.5;
        ctx.fillText(dLine, lx, lineY);
      });
    }
  });

  // 5. 清晰对比图例（仅保留学期结束与学期开始，与手机端 FiveEducationRadarSimple 完全一致）
  const legendY = y + h - 14;
  const legendItems: Array<{ label: string; kind: "end" | "start" }> = [
    { label: "学期结束", kind: "end" },
    { label: "学期开始", kind: "start" },
  ];
  const itemW = 96;
  let lx = cx - (legendItems.length * itemW) / 2 + 10;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = `500 12px ${SANS_FONT}`;

  legendItems.forEach(item => {
    if (item.kind === "end") {
      ctx.save();
      ctx.strokeStyle = "#1565C0";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(lx, legendY);
      ctx.lineTo(lx + 16, legendY);
      ctx.stroke();
      ctx.restore();

      ctx.beginPath();
      ctx.arc(lx + 8, legendY, 3.8, 0, Math.PI * 2);
      ctx.fillStyle = "#1565C0";
      ctx.fill();
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = "#DF9600";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(lx, legendY);
      ctx.lineTo(lx + 16, legendY);
      ctx.stroke();
      ctx.restore();

      ctx.beginPath();
      ctx.arc(lx + 8, legendY, 3, 0, Math.PI * 2);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.strokeStyle = "#DF9600";
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.fillStyle = "#646E7A";
    ctx.fillText(item.label, lx + 22, legendY);
    lx += itemW;
  });
}

function drawHandwritingLines(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const rowCount = 6;
  const usableH = Math.max(120, h - 12);
  const step = usableH / rowCount;

  ctx.save();
  ctx.strokeStyle = "#D8E1EB";
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  for (let i = 1; i <= rowCount; i += 1) {
    const lineY = Math.round(y + i * step);
    ctx.beginPath();
    ctx.moveTo(x, lineY);
    ctx.lineTo(x + w, lineY);
    ctx.stroke();
  }
  ctx.restore();
}

async function drawBlockCard(
  ctx: CanvasRenderingContext2D,
  block: A4PlannedBlock,
  x: number,
  y: number,
  w: number,
  h: number,
  payload: StudentReportA4PdfPayload,
  subjectDetailMap: Map<string, StudentReportA4SubjectDetailItem>,
) {
  const content = payload.sectionContents?.[block.id];
  const isCaotangTheme = payload.themeVariant === "caotang";
  const watermarkId = payload.sectionWatermarks?.[block.id];
  const patternVariant = resolveCaotangPatternFromWatermark(watermarkId);

  // 若当前板块配置了绘本底纹（草堂定制或运营后台任意模版配置），先在底层铺设清透卡片框与手绘底纹
  if (patternVariant) {
    drawRoundedRect(ctx, x - 12, y - 10, w + 24, h + 16, 16);
    ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
    ctx.fill();
    ctx.strokeStyle = isCaotangTheme ? "#E4EFEA" : "#EEF2F6";
    ctx.lineWidth = 1;
    ctx.stroke();
    drawCaotangCardPatternCanvas(ctx, patternVariant, x - 12, y - 10, w + 24, h + 16);
  }

  // 0. 开篇导语（独立整页扉页，标题位于版心最上方，纯净散文排版，不展示学校署名与学期落款）
  if (block.id === "openingPreface") {
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.font = `700 28px ${SANS_FONT}`;
    ctx.fillStyle = isCaotangTheme ? "#184F37" : "#262D34";
    ctx.fillText(block.title, x + w / 2, y + (patternVariant ? 14 : 0));

    drawRoundedRect(ctx, x + w / 2 - 28, y + (patternVariant ? 56 : 42), 56, 3.5, 2);
    ctx.fillStyle = isCaotangTheme ? "#35AE74" : "#FFCE26";
    ctx.fill();
    ctx.textAlign = "left";

    const rawParagraphs = content?.paragraphs?.filter(Boolean) ?? [
      "一学期的时光悄然流淌，这份期末报告记录了你在课堂、校园与生活中的每一次认真与闪光。",
      "每一次专注倾听、每一回勇敢举手、每一份善意互助，都串联成独一无二的成长足迹。愿你在新的阶段继续向阳生长，奔赴更广阔的星辰与远方！",
    ];
    const paragraphs = isCaotangTheme
      ? rawParagraphs.map(p => (p.startsWith("\u3000\u3000") ? p : `\u3000\u3000${p}`))
      : rawParagraphs;
    drawUniformBodyText(ctx, paragraphs, x + 28, y + (patternVariant ? 92 : 82), w - 56, h - 104);
    return;
  }

  // 纯净杂志排版：彻底去掉板块间通栏横线，放大板块主标题并拉宽留白节奏
  const titleY = y;
  const titleBarColor = isCaotangTheme
    ? "#269B69"
    : block.id === "parentChildActivityGuide"
      ? "#2EC2A4"
      : block.id === "studentMessage" || block.id === "growthSuggestions"
        ? "#3B9EF5"
        : "#FFCE26";

  drawRoundedRect(ctx, x, titleY + 2, 5, 24, 2.5);
  if (isCaotangTheme) {
    const barGrad = ctx.createLinearGradient(x, titleY + 2, x, titleY + 26);
    barGrad.addColorStop(0, "#43B57E");
    barGrad.addColorStop(1, "#1F7A52");
    ctx.fillStyle = barGrad;
  } else {
    ctx.fillStyle = titleBarColor;
  }
  ctx.fill();

  ctx.font = `700 25px ${SANS_FONT}`;
  ctx.fillStyle = "#1D2129";
  ctx.textBaseline = "top";
  ctx.fillText(block.title, x + 16, titleY);

  const bodyX = x;
  const bodyY = titleY + 46;
  const bodyW = w;
  const bodyH = Math.max(80, y + h - bodyY - 6);

  // 1. 家长留言 / 学生留言（未填仅展示宽松手写横线，已填直出文字，不加签名日期保持风格统一）
  if (block.id === "parentMessage" || block.id === "studentMessage") {
    const paragraphs = content?.paragraphs?.filter(Boolean) ?? [];
    if (content?.isEmptyUserInput || paragraphs.length === 0) {
      drawHandwritingLines(ctx, bodyX, bodyY, bodyW, bodyH);
      return;
    }
    drawUniformBodyText(ctx, paragraphs, bodyX, bodyY + 2, bodyW, bodyH - 8);
    return;
  }

  // 2. 学科明细卡（每科 0.5 页，纯净清晰排版）
  if (block.kind === "subjectDetail" && block.subjectName) {
    const detail = subjectDetailMap.get(block.subjectName);
    const grade = detail?.grade ?? "优";

    ctx.font = `500 15px ${SANS_FONT}`;
    ctx.fillStyle = "#646E7A";
    ctx.fillText("学期综合等级", bodyX, bodyY + 4);

    if (detail?.isStarRating || isCaotangTheme) {
      drawCaotangGradePillCanvas(ctx, bodyX + bodyW, bodyY, grade, 26, 66);
    } else {
      drawRoundedRect(ctx, bodyX + bodyW - 68, bodyY, 68, 26, 13);
      ctx.fillStyle = "#FFF5C8";
      ctx.fill();
      ctx.font = `700 15px ${SANS_FONT}`;
      ctx.fillStyle = "#4A2B04";
      ctx.textAlign = "center";
      ctx.fillText(grade, bodyX + bodyW - 34, bodyY + 5);
      ctx.textAlign = "left";
    }

    ctx.strokeStyle = "#EEF2F6";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bodyX, bodyY + 36);
    ctx.lineTo(bodyX + bodyW, bodyY + 36);
    ctx.stroke();

    const dims = detail?.dimensions ?? [
      { label: "课堂参与", score: 9, fullScore: 10 },
      { label: "作业情况", score: 18, fullScore: 20 },
      { label: "学科思维", score: 9, fullScore: 10 },
      { label: "拓展实践", score: 9, fullScore: 10 },
    ];
    const visibleDims = dims.slice(0, 6);
    const dimTop = bodyY + 46;
    let evalTop = dimTop;

    if (detail?.isStarRating) {
      // 草堂星级模式（方案 A）：浅灰圆角行 + 小红花红实心星/虚线空心星；家长上传单图直接融入对应维度行内，全页零重复标签
      const cols = visibleDims.length > 3 ? 2 : 1;
      const cellGapX = 14;
      const cellGapY = 8;
      const baseRowH = cols === 2 ? 36 : 38;
      const cellW = (bodyW - cellGapX * (cols - 1)) / cols;
      const hasPhysicalMetrics = Boolean(detail.physicalMetrics && detail.physicalMetrics.length > 0);
      const attachmentH = hasPhysicalMetrics ? 136 : 186;

      if (cols === 1) {
        const loadedPhotos = await Promise.all(
          visibleDims.map(dim => (dim.parentPhoto?.imageUrl ? loadImage(dim.parentPhoto.imageUrl) : Promise.resolve(null))),
        );
        let rowY = dimTop;
        visibleDims.forEach((dim, idx) => {
          const photoImg = loadedPhotos[idx];
          const hasPhoto = Boolean(dim.parentPhoto && photoImg && photoImg.width > 0 && photoImg.height > 0);
          const rowH = hasPhoto ? baseRowH + attachmentH : baseRowH;
          const midY = rowY + baseRowH / 2;

          drawRoundedRect(ctx, bodyX, rowY, bodyW, rowH, 10);
          ctx.fillStyle = "#F5F8FA";
          ctx.fill();

          drawRedFlowerStarRowCanvas(ctx, bodyX + bodyW - 14, midY, dim.score, dim.fullScore, 16, 4);

          ctx.save();
          ctx.font = `600 14.5px ${SANS_FONT}`;
          ctx.fillStyle = "#262D34";
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillText(dim.label, bodyX + 14, midY + 0.5);
          ctx.restore();

          if (hasPhoto && photoImg && dim.parentPhoto) {
            const sepY = rowY + baseRowH;
            ctx.save();
            ctx.strokeStyle = "#E5ECF3";
            ctx.lineWidth = 1;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(bodyX + 14, sepY);
            ctx.lineTo(bodyX + bodyW - 14, sepY);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();

            ctx.save();
            ctx.font = `600 12px ${SANS_FONT}`;
            ctx.fillStyle = "#1B6F4B";
            ctx.textAlign = "left";
            ctx.textBaseline = "top";
            ctx.fillText(dim.parentPhoto.statusText, bodyX + 14, sepY + 8);
            ctx.restore();

            // 满宽大画幅照片直接铺满维度行内
            const photoX = bodyX + 14;
            const photoY = sepY + 28;
            const photoW = bodyW - 28;
            const photoH = attachmentH - 38;
            const scale = Math.max(photoW / photoImg.width, photoH / photoImg.height);
            const scaledW = photoImg.width * scale;
            const scaledH = photoImg.height * scale;

            ctx.save();
            drawRoundedRect(ctx, photoX, photoY, photoW, photoH, 8);
            ctx.clip();
            ctx.drawImage(
              photoImg,
              photoX + (photoW - scaledW) / 2,
              photoY + (photoH - scaledH) / 2,
              scaledW,
              scaledH,
            );
            ctx.restore();
          }

          rowY += rowH + cellGapY;
        });
        evalTop = rowY + 4;
      } else {
        visibleDims.forEach((dim, idx) => {
          const col = idx % cols;
          const row = Math.floor(idx / cols);
          const cx = bodyX + col * (cellW + cellGapX);
          const cy = dimTop + row * (baseRowH + cellGapY);
          const midY = cy + baseRowH / 2;

          drawRoundedRect(ctx, cx, cy, cellW, baseRowH, 8);
          ctx.fillStyle = "#F5F8FA";
          ctx.fill();

          drawRedFlowerStarRowCanvas(ctx, cx + cellW - 12, midY, dim.score, dim.fullScore, 14, 3);

          ctx.save();
          ctx.font = `600 13.5px ${SANS_FONT}`;
          ctx.fillStyle = "#262D34";
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillText(dim.label, cx + 12, midY + 0.5);
          ctx.restore();
        });
        const rowsUsed = Math.ceil(visibleDims.length / cols);
        evalTop = dimTop + rowsUsed * (baseRowH + cellGapY) + 8;
      }
    } else {
      const hasLongLabel = visibleDims.some(dim => dim.label.length >= 7);
      const cols = hasLongLabel ? 2 : Math.min(3, Math.max(2, visibleDims.length));
      const cellGap = cols === 2 ? 22 : 18;
      const cellW = (bodyW - cellGap * (cols - 1)) / cols;
      const rowsUsed = Math.ceil(visibleDims.length / cols);
      const rowStep = rowsUsed >= 3 ? 38 : 42;
      visibleDims.forEach((dim, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const cx = bodyX + col * (cellW + cellGap);
        const cy = dimTop + row * rowStep;

        ctx.font = `500 14px ${SANS_FONT}`;
        ctx.fillStyle = "#646E7A";
        ctx.fillText(dim.label, cx, cy);
        ctx.textAlign = "right";
        ctx.font = `600 14px ${SANS_FONT}`;
        ctx.fillStyle = "#262D34";
        ctx.fillText(`${dim.score}/${dim.fullScore}`, cx + cellW, cy);
        ctx.textAlign = "left";

        const pct = Math.max(0.15, Math.min(1, dim.score / Math.max(1, dim.fullScore)));
        drawRoundedRect(ctx, cx, cy + 22, cellW, 5.5, 2.75);
        ctx.fillStyle = "#EDF2F7";
        ctx.fill();
        drawRoundedRect(ctx, cx, cy + 22, cellW * pct, 5.5, 2.75);
        ctx.fillStyle = "#FFCE26";
        ctx.fill();
      });
      evalTop = dimTop + rowsUsed * rowStep + 12;
    }

    if (detail?.physicalMetrics && detail.physicalMetrics.length > 0) {
      const metrics = detail.physicalMetrics.slice(0, 6);
      if (isCaotangTheme && metrics.length <= 5) {
        const boxH = 68;
        drawRoundedRect(ctx, bodyX, evalTop, bodyW, boxH, 10);
        ctx.fillStyle = "#F4FBF7";
        ctx.fill();
        ctx.strokeStyle = "#DCF0E6";
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.font = `600 12px ${SANS_FONT}`;
        ctx.fillStyle = "#1B6F4B";
        ctx.textBaseline = "top";
        ctx.fillText("体质健康记录", bodyX + 12, evalTop + 7);
        const cardTop = evalTop + 26;
        const innerGap = 8;
        const innerW = (bodyW - 24 - innerGap * (metrics.length - 1)) / metrics.length;
        metrics.forEach((metric, mIdx) => {
          const mx = bodyX + 12 + mIdx * (innerW + innerGap);
          drawRoundedRect(ctx, mx, cardTop, innerW, 34, 6);
          ctx.fillStyle = "#FFFFFF";
          ctx.fill();
          ctx.strokeStyle = "#E5F1EB";
          ctx.lineWidth = 1;
          ctx.stroke();

          ctx.textAlign = "center";
          ctx.font = `500 10.5px ${SANS_FONT}`;
          ctx.fillStyle = "#646E7A";
          ctx.fillText(metric.label, mx + innerW / 2, cardTop + 3.5);
          ctx.font = `700 12.5px ${SANS_FONT}`;
          ctx.fillStyle = "#1D2129";
          ctx.fillText(`${metric.value}${metric.unit ?? ""}`, mx + innerW / 2, cardTop + 17.5);
        });
        ctx.textAlign = "left";
        evalTop += boxH + 10;
      } else {
        const metricCols = Math.min(3, metrics.length);
        const mGap = 12;
        const mW = (bodyW - mGap * (metricCols - 1)) / metricCols;
        const mRowH = 30;
        metrics.forEach((metric, mIdx) => {
          const mc = mIdx % metricCols;
          const mr = Math.floor(mIdx / metricCols);
          const mx = bodyX + mc * (mW + mGap);
          const my = evalTop + mr * (mRowH + 6);
          drawRoundedRect(ctx, mx, my, mW, mRowH, 6);
          ctx.fillStyle = "#F7F9FB";
          ctx.fill();
          ctx.font = `500 13px ${SANS_FONT}`;
          ctx.fillStyle = "#646E7A";
          ctx.fillText(metric.label, mx + 9, my + 8);
          ctx.font = `700 13px ${SANS_FONT}`;
          ctx.fillStyle = "#262D34";
          ctx.textAlign = "right";
          ctx.fillText(`${metric.value}${metric.unit ?? ""}`, mx + mW - 9, my + 8);
          ctx.textAlign = "left";
        });
        const metricRows = Math.ceil(metrics.length / metricCols);
        evalTop += metricRows * (mRowH + 6) + 10;
      }
    }

    if (!detail?.hideEvaluation && !detail?.isStarRating) {
      const evalParagraphs = [
        detail?.evaluation
          || `${payload.studentName}本学期在${block.subjectName}学习中态度认真、基础扎实，课堂专注度高，能够按时高质量完成各项学习任务。`,
      ].map(text => (isCaotangTheme && !text.startsWith("\u3000\u3000") ? `\u3000\u3000${text}` : text));

      drawUniformBodyText(
        ctx,
        evalParagraphs,
        bodyX,
        evalTop,
        bodyW,
        Math.max(70, bodyY + bodyH - evalTop),
      );
    }
    return;
  }

  // 3. 五育发展画像（复刻真实五育对比雷达：仅学期结束 vs 学期开始，不展示班级对比，绝不显示具体分值）
  if (block.id === "fiveEducationRadar") {
    drawFiveEducationComparisonRadar(ctx, content?.dimensions ?? [], bodyX, bodyY, bodyW, bodyH);
    return;
  }

  // 4. 学科成绩汇总（干净极简无厚框成绩单，稳妥兼容至 10 科；草堂主题采用四档语义等级色）
  if (block.id === "subjectGradeDistribution") {
    const scores = content?.subjectScores ?? [];
    const cols = 3;
    const gapX = 20;
    const cellW = (bodyW - gapX * (cols - 1)) / cols;
    const rowH = scores.length > 9 ? 42 : 48;
    scores.slice(0, 12).forEach((item, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cx = bodyX + col * (cellW + gapX);
      const cy = bodyY + 4 + row * rowH;
      if (cy + 34 > bodyY + bodyH) return;

      ctx.font = `500 16.5px ${SANS_FONT}`;
      ctx.fillStyle = "#262D34";
      ctx.fillText(item.subject, cx, cy + 5);

      if (isCaotangTheme) {
        drawCaotangGradePillCanvas(ctx, cx + cellW, cy + 1, item.grade, 26, 54);
      } else {
        const isGood = item.grade.includes("良");
        drawRoundedRect(ctx, cx + cellW - 54, cy + 1, 54, 26, 13);
        ctx.fillStyle = isGood ? "#EAF4FF" : "#FFF5C8";
        ctx.fill();
        ctx.font = `700 14.5px ${SANS_FONT}`;
        ctx.fillStyle = isGood ? "#145AB0" : "#6B3E00";
        ctx.textAlign = "center";
        ctx.fillText(item.grade, cx + cellW - 27, cy + 7);
        ctx.textAlign = "left";
      }

      ctx.strokeStyle = "#EEF2F6";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, cy + 38);
      ctx.lineTo(cx + cellW, cy + 38);
      ctx.stroke();
    });
    return;
  }

  // 5. 高光时刻（方案 A：左文 + 右侧自适应大图，保持照片/奖状原始长宽比完整不裁切，无图条目整宽排布）
  if (block.id === "highlightMoments") {
    const items = content?.highlights ?? [];
    const hasAnyImage = items.some(item => Boolean(item.imageUrl));
    const maxItems = block.slotSize === "full" ? (hasAnyImage ? 5 : 6) : (hasAnyImage ? 2 : 3);
    const shown = items.slice(0, maxItems);
    const total = Math.max(items.length, content?.totalHighlightCount ?? items.length);
    if (shown.length === 0) {
      drawUniformBodyText(ctx, ["本学期暂未录入高光时刻记录。"], bodyX, bodyY + 4, bodyW, bodyH - 8);
      return;
    }

    const loadedImgs = await Promise.all(shown.map(item => loadImage(item.imageUrl)));
    const isGenerousLayout = block.slotSize === "full" && shown.length <= 3;
    const itemGap = isGenerousLayout ? 22 : 16;
    let cursorY = bodyY;

    for (let idx = 0; idx < shown.length; idx += 1) {
      const item = shown[idx];
      const img = loadedImgs[idx];
      if (cursorY + 64 > bodyY + bodyH) break;

      if (idx > 0) {
        ctx.strokeStyle = "#EEF2F6";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(bodyX, cursorY);
        ctx.lineTo(bodyX + bodyW, cursorY);
        ctx.stroke();
        cursorY += itemGap;
      }

      // 序号胶囊
      drawRoundedRect(ctx, bodyX, cursorY + 2, 26, 24, 12);
      ctx.fillStyle = "#FFF5C8";
      ctx.fill();
      ctx.font = `600 12.5px ${SANS_FONT}`;
      ctx.fillStyle = "#6B3E00";
      ctx.textAlign = "center";
      ctx.fillText(String(idx + 1).padStart(2, "0"), bodyX + 13, cursorY + 7);
      ctx.textAlign = "left";

      // 按当页条数与图片横竖比例智能计算右侧大图尺寸（照片/奖状完整呈现不裁边）
      let imgW = 0;
      let imgH = 0;
      if (img && img.width > 0 && img.height > 0) {
        const isPortrait = img.height > img.width * 1.12;
        let maxW: number;
        let maxH: number;
        if (block.slotSize !== "full") {
          maxW = isPortrait ? 136 : 188;
          maxH = isPortrait ? 154 : 132;
        } else if (isGenerousLayout) {
          maxW = isPortrait ? 184 : 248;
          maxH = isPortrait ? 228 : 176;
        } else {
          maxW = isPortrait ? 144 : 196;
          maxH = isPortrait ? 166 : 138;
        }
        const availH = Math.max(84, bodyY + bodyH - cursorY - (total > shown.length ? 26 : 8));
        const effMaxH = Math.min(maxH, availH);
        const fitScale = Math.min(maxW / img.width, effMaxH / img.height);
        imgW = Math.max(72, Math.round(img.width * fitScale));
        imgH = Math.max(64, Math.round(img.height * fitScale));
      }

      const textX = bodyX + 36;
      const textW = imgW > 0 ? bodyW - 36 - imgW - 20 : bodyW - 36;

      let textEndY = cursorY;
      if (item.title || item.date) {
        ctx.font = `600 ${BODY_FONT_PX}px ${SANS_FONT}`;
        ctx.fillStyle = BODY_TEXT_COLOR;
        const heading = item.title ?? "";
        if (heading) ctx.fillText(heading, textX, cursorY);
        if (item.date) {
          ctx.font = `400 13.5px ${SANS_FONT}`;
          ctx.fillStyle = "#86909C";
          ctx.fillText(item.date, textX + (heading ? ctx.measureText(heading).width + 12 : 0), cursorY + 3);
        }
        textEndY = cursorY + 27;
      }

      const bodyEndY = drawUniformBodyText(
        ctx,
        [item.description],
        textX,
        textEndY,
        textW,
        Math.max(54, bodyY + bodyH - textEndY - (total > shown.length ? 26 : 8)),
      );

      if (img && imgW > 0 && imgH > 0) {
        const ix = bodyX + bodyW - imgW;
        const iy = cursorY + 2;
        ctx.save();
        drawRoundedRect(ctx, ix, iy, imgW, imgH, 10);
        ctx.fillStyle = "#F8FAFC";
        ctx.fill();
        ctx.clip();
        ctx.drawImage(img, ix, iy, imgW, imgH);
        ctx.restore();

        ctx.save();
        drawRoundedRect(ctx, ix, iy, imgW, imgH, 10);
        ctx.strokeStyle = "#E5ECF3";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }

      cursorY = Math.max(bodyEndY, cursorY + 2 + imgH) + itemGap;
    }

    if (total > shown.length) {
      ctx.font = `400 13px ${SANS_FONT}`;
      ctx.fillStyle = "#86909C";
      ctx.fillText(`本学期共记录 ${total} 个高光瞬间，更多内容请于电子报告查看`, bodyX, Math.min(bodyY + bodyH - 18, cursorY));
    }
    return;
  }

  // 6. 结构化列表模块（成长建议 / 家校共育 / 五力分析）：导语与正文严格统一 13pt / 400 字重 / 同一墨灰，无多余底色块
  if (content?.structuredItems && content.structuredItems.length > 0) {
    let cursorY = bodyY;
    if (content.intro?.trim()) {
      cursorY = drawUniformBodyText(
        ctx,
        [content.intro],
        bodyX,
        cursorY,
        bodyW,
        Math.min(72, bodyH),
      );
      cursorY += 18;
    }

    const items = content.structuredItems;
    const dotColors = ["#3B9EF5", "#FFCE26", "#2EC2A4", "#FF9240", "#8B7CF6"];

    for (let idx = 0; idx < items.length; idx += 1) {
      const item = items[idx];
      const remainingH = bodyY + bodyH - cursorY;
      if (remainingH < 36) break;

      if (block.id === "parentChildActivityGuide" || block.id === "fiveAbilitiesAnalysis") {
        ctx.beginPath();
        ctx.arc(bodyX + 6, cursorY + 10, 4, 0, Math.PI * 2);
        ctx.fillStyle = dotColors[idx % dotColors.length];
        ctx.fill();

        ctx.font = `600 ${BODY_FONT_PX}px ${SANS_FONT}`;
        ctx.fillStyle = BODY_TEXT_COLOR;
        ctx.fillText(item.title, bodyX + 20, cursorY);

        const nextY = drawUniformBodyText(
          ctx,
          [item.text],
          bodyX + 20,
          cursorY + 27,
          bodyW - 20,
          Math.max(28, remainingH - 27),
        );
        cursorY = nextY + 22;
      } else {
        // 成长建议等序号列表（无灰底色块，组内紧凑、组间清晰留白）
        drawRoundedRect(ctx, bodyX, cursorY, 26, 24, 12);
        ctx.fillStyle = "#FFF5C8";
        ctx.fill();
        ctx.font = `600 12.5px ${SANS_FONT}`;
        ctx.fillStyle = "#6B3E00";
        ctx.textAlign = "center";
        ctx.fillText(String(idx + 1).padStart(2, "0"), bodyX + 13, cursorY + 5.5);
        ctx.textAlign = "left";

        ctx.font = `600 ${BODY_FONT_PX}px ${SANS_FONT}`;
        ctx.fillStyle = BODY_TEXT_COLOR;
        ctx.fillText(item.title, bodyX + 36, cursorY);

        const nextY = drawUniformBodyText(
          ctx,
          [item.text],
          bodyX + 36,
          cursorY + 27,
          bodyW - 36,
          Math.max(28, remainingH - 27),
        );
        cursorY = nextY + 22;
      }
    }
    return;
  }

  // 7. 老师眼中的你 / 其他正文模块
  const paragraphs = content?.paragraphs?.filter(Boolean) ?? [];
  drawUniformBodyText(ctx, paragraphs, bodyX, bodyY + 2, bodyW, bodyH - 6);
}

/**
 * 为单个学生生成严格遵循 A4 固定分页与纯净画册美感的多页标准 PDF 文件（供微信小程序转发、预览及右侧下载核验）。
 */
export async function generateStudentReportA4Pdf(options: {
  studentId: string;
  payload: StudentReportA4PdfPayload;
  signal?: AbortSignal;
  onProgress?: (progress: StudentReportExportProgress) => void;
}): Promise<GeneratedStudentReportA4Pdf> {
  const { studentId, payload, signal, onProgress } = options;
  if (signal?.aborted) throw createAbortError();

  const subjectDetails = payload.subjectDetails ?? [];
  const subjectDetailMap = new Map(subjectDetails.map(item => [item.subject, item]));

  const plan = planTermReportA4Pages({
    sections: payload.sections,
    categoryOrder: payload.categoryOrder,
    categoryTitles: payload.categoryTitles,
    includeCover: payload.includeCover !== false,
    includeSubjectDetail: Boolean(payload.includeSubjectDetail),
    subjectNames: subjectDetails.length > 0 ? subjectDetails.map(item => item.subject) : undefined,
  });

  // 按当前配置的背景风格预加载底纸与留白点缀插画
  const bgAssets = getReportBackgroundStyleAssets(
    payload.backgroundStyleId ?? DEFAULT_REPORT_BACKGROUND_STYLE,
  );
  const [innerBgImg, ornamentImg] = await Promise.all([
    loadImage(bgAssets.pageBgSrc),
    loadImage(bgAssets.ornamentSrc),
  ]);

  const pdfPages: PdfJpegPage[] = [];
  const pagePreviews: string[] = [];

  for (let i = 0; i < plan.pages.length; i += 1) {
    if (signal?.aborted) throw createAbortError();
    const page = plan.pages[i];
    onProgress?.({
      label: `正在排版第 ${i + 1} / ${plan.pages.length} 页 A4 报告`,
      percent: Math.round(((i + 0.5) / plan.pages.length) * 90),
    });

    const canvas = document.createElement("canvas");
    canvas.width = PAGE_W * RENDER_SCALE;
    canvas.height = PAGE_H * RENDER_SCALE;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("浏览器不支持 Canvas 2D 渲染");
    ctx.scale(RENDER_SCALE, RENDER_SCALE);

    if (page.kind === "cover") {
      await drawCoverPage(ctx, payload);
    } else {
      drawPageChrome(ctx, payload, page.pageNumber, plan.totalPageCount, innerBgImg);
      const showCoverlessMasthead = !plan.includeCover && page.pageNumber === 1;
      const { contentTop: pageContentTop, contentHeight: pageContentH } = showCoverlessMasthead
        ? drawCoverlessFirstPageHeader(ctx, payload)
        : { contentTop: CONTENT_TOP, contentHeight: CONTENT_H };
      const totalGap = Math.max(0, page.blocks.length - 1) * BLOCK_GAP;
      const unitHeight = (pageContentH - totalGap) / 6;
      let cursorY = pageContentTop;

      for (let blockIdx = 0; blockIdx < page.blocks.length; blockIdx += 1) {
        const block = page.blocks[blockIdx];
        const blockH = Math.round(unitHeight * block.gridUnits);
        await drawBlockCard(ctx, block, MARGIN_X, cursorY, CONTENT_W, blockH, payload, subjectDetailMap);
        cursorY += blockH + BLOCK_GAP;
      }

      if (page.usedGridUnits < 6) {
        const remainH = pageContentTop + pageContentH - cursorY;
        drawWhitespaceOrnament(ctx, MARGIN_X, cursorY, CONTENT_W, remainH, ornamentImg);
      }
    }

    const jpegDataUrl = canvas.toDataURL("image/jpeg", 0.92);
    pagePreviews.push(jpegDataUrl);
    pdfPages.push({
      jpegBytes: jpegDataUrlToBytes(jpegDataUrl),
      widthPx: canvas.width,
      heightPx: canvas.height,
    });

    await yieldFrame();
  }

  if (signal?.aborted) throw createAbortError();
  onProgress?.({
    label: "正在封装标准 A4 PDF 文件",
    percent: 96,
  });

  const pdfBytes = buildPdfFromJpegPages(pdfPages);
  const titleSeg = sanitizeFileSegment(payload.coverStyleId === "caotang" ? (payload.reportTitle || "成长足迹") : "期末报告");
  const fileName = `${sanitizeFileSegment(payload.className)}_${sanitizeFileSegment(payload.studentName)}_${titleSeg}.pdf`;
  const file = new File([pdfBytes], fileName, { type: "application/pdf" });

  onProgress?.({
    label: "A4 打印版已就绪",
    percent: 100,
  });

  return {
    studentId,
    studentName: payload.studentName,
    file,
    fileName,
    pageCount: plan.totalPageCount,
    pagePreviews,
    plan,
  };
}

export type BatchA4PdfPackMode = "merged_pdf" | "zip_per_student";

export interface BatchStudentReportA4PdfResult {
  file: File;
  fileName: string;
  studentCount: number;
  totalPageCount: number;
  blankPagesInserted: number;
}

function createBlankA4PdfPage(): PdfJpegPage {
  const canvas = document.createElement("canvas");
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  }
  const jpegDataUrl = canvas.toDataURL("image/jpeg", 0.75);
  return {
    jpegBytes: jpegDataUrlToBytes(jpegDataUrl),
    widthPx: canvas.width,
    heightPx: canvas.height,
  };
}

/**
 * 学校 PC 后台批量生成 A4 打印版 PDF：
 * - merged_pdf：合并为单个合订 PDF（适合文印室批量连打；开启 duplexBlankPagePadding 时，单人奇数页后自动补 1 页空白背面防止双面串页）
 * - zip_per_student：按学生拆分独立 PDF 并打包为标准 UTF-8 ZIP 压缩包
 */
export async function generateBatchStudentReportA4Pdf(options: {
  students: ReadonlyArray<{ studentId: string; payload: StudentReportA4PdfPayload }>;
  packMode: BatchA4PdfPackMode;
  duplexBlankPagePadding?: boolean;
  archiveBaseName: string;
  signal?: AbortSignal;
  onProgress?: (progress: StudentReportExportProgress) => void;
}): Promise<BatchStudentReportA4PdfResult> {
  const {
    students,
    packMode,
    duplexBlankPagePadding = false,
    archiveBaseName,
    signal,
    onProgress,
  } = options;
  if (students.length === 0) {
    throw new Error("请至少选择一名已生成报告的学生");
  }
  if (signal?.aborted) throw createAbortError();

  const totalStudents = students.length;
  const mergedPages: PdfJpegPage[] = [];
  const zipEntries: ZipEntryInput[] = [];
  const usedNames = new Set<string>();
  let totalPageCount = 0;
  let blankPagesInserted = 0;
  let cachedBlankPage: PdfJpegPage | null = null;

  // 预加载当前背景风格底图与尾花，避免批量生成时重复加载
  const firstStyle = students[0]?.payload.backgroundStyleId ?? DEFAULT_REPORT_BACKGROUND_STYLE;
  const bgAssets = getReportBackgroundStyleAssets(firstStyle);
  const [innerBgImg, ornamentImg] = await Promise.all([
    loadImage(bgAssets.pageBgSrc),
    loadImage(bgAssets.ornamentSrc),
  ]);

  for (let sIdx = 0; sIdx < totalStudents; sIdx += 1) {
    if (signal?.aborted) throw createAbortError();
    const { payload } = students[sIdx];
    const subjectDetails = payload.subjectDetails ?? [];
    const subjectDetailMap = new Map(subjectDetails.map(item => [item.subject, item]));
    const plan = planTermReportA4Pages({
      sections: payload.sections,
      categoryOrder: payload.categoryOrder,
      categoryTitles: payload.categoryTitles,
      includeCover: payload.includeCover !== false,
      includeSubjectDetail: Boolean(payload.includeSubjectDetail),
      subjectNames: subjectDetails.length > 0 ? subjectDetails.map(item => item.subject) : undefined,
    });

    onProgress?.({
      label: `正在排版第 ${sIdx + 1} / ${totalStudents} 名学生（${payload.studentName}）`,
      percent: Math.round((sIdx / totalStudents) * 90),
      completed: sIdx,
      total: totalStudents,
    });

    const studentPages: PdfJpegPage[] = [];
    for (let i = 0; i < plan.pages.length; i += 1) {
      if (signal?.aborted) throw createAbortError();
      const page = plan.pages[i];
      const canvas = document.createElement("canvas");
      canvas.width = PAGE_W * RENDER_SCALE;
      canvas.height = PAGE_H * RENDER_SCALE;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("浏览器不支持 Canvas 2D 渲染");
      ctx.scale(RENDER_SCALE, RENDER_SCALE);

      if (page.kind === "cover") {
        await drawCoverPage(ctx, payload);
      } else {
        drawPageChrome(ctx, payload, page.pageNumber, plan.totalPageCount, innerBgImg);
        const showCoverlessMasthead = !plan.includeCover && page.pageNumber === 1;
        const { contentTop: pageContentTop, contentHeight: pageContentH } = showCoverlessMasthead
          ? drawCoverlessFirstPageHeader(ctx, payload)
          : { contentTop: CONTENT_TOP, contentHeight: CONTENT_H };
        const totalGap = Math.max(0, page.blocks.length - 1) * BLOCK_GAP;
        const unitHeight = (pageContentH - totalGap) / 6;
        let cursorY = pageContentTop;

        for (let blockIdx = 0; blockIdx < page.blocks.length; blockIdx += 1) {
          const block = page.blocks[blockIdx];
          const blockH = Math.round(unitHeight * block.gridUnits);
          await drawBlockCard(ctx, block, MARGIN_X, cursorY, CONTENT_W, blockH, payload, subjectDetailMap);
          cursorY += blockH + BLOCK_GAP;
        }

        if (page.usedGridUnits < 6) {
          const remainH = pageContentTop + pageContentH - cursorY;
          drawWhitespaceOrnament(ctx, MARGIN_X, cursorY, CONTENT_W, remainH, ornamentImg);
        }
      }

      const jpegDataUrl = canvas.toDataURL("image/jpeg", 0.90);
      studentPages.push({
        jpegBytes: jpegDataUrlToBytes(jpegDataUrl),
        widthPx: canvas.width,
        heightPx: canvas.height,
      });
      await yieldFrame();
    }

    totalPageCount += studentPages.length;

    if (packMode === "merged_pdf") {
      mergedPages.push(...studentPages);
      if (duplexBlankPagePadding && studentPages.length % 2 === 1) {
        if (!cachedBlankPage) cachedBlankPage = createBlankA4PdfPage();
        mergedPages.push(cachedBlankPage);
        totalPageCount += 1;
        blankPagesInserted += 1;
      }
    } else {
      const pdfBytes = buildPdfFromJpegPages(studentPages);
      const baseName = `${sanitizeFileSegment(payload.className)}_${sanitizeFileSegment(payload.studentName)}_期末报告`;
      let finalName = `${baseName}.pdf`;
      let seq = 2;
      while (usedNames.has(finalName)) {
        finalName = `${baseName}_${seq}.pdf`;
        seq += 1;
      }
      usedNames.add(finalName);
      zipEntries.push({ fileName: finalName, data: pdfBytes });
    }
  }

  if (signal?.aborted) throw createAbortError();
  onProgress?.({
    label: packMode === "merged_pdf" ? "正在合并封装合订 PDF 文件" : "正在打包 ZIP 压缩包",
    percent: 96,
    completed: totalStudents,
    total: totalStudents,
  });

  const cleanBase = sanitizeFileSegment(archiveBaseName);
  if (packMode === "merged_pdf") {
    const pdfBytes = buildPdfFromJpegPages(mergedPages);
    const fileName = `${cleanBase}_合订打印版.pdf`;
    const file = new File([pdfBytes], fileName, { type: "application/pdf" });
    onProgress?.({ label: "导出完成", percent: 100, completed: totalStudents, total: totalStudents });
    return {
      file,
      fileName,
      studentCount: totalStudents,
      totalPageCount,
      blankPagesInserted,
    };
  }

  const zipBytes = buildZipArchive(zipEntries);
  const fileName = `${cleanBase}_独立PDF打包.zip`;
  const file = new File([zipBytes], fileName, { type: "application/zip" });
  onProgress?.({ label: "导出完成", percent: 100, completed: totalStudents, total: totalStudents });
  return {
    file,
    fileName,
    studentCount: totalStudents,
    totalPageCount,
    blankPagesInserted: 0,
  };
}
