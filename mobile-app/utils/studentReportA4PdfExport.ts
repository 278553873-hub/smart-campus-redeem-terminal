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
import type { TermReportCategoryId } from "../../shared/termReportStructure";
import { getReportBackgroundStyleAssets } from "../assets/termReportBackgroundAssets";
import { getTermReportCover } from "../assets/termReportCovers";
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

export interface StudentReportA4SubjectDetailItem {
  subject: string;
  grade: string;
  dimensions?: ReadonlyArray<{ label: string; score: number; fullScore: number }>;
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
  sections: readonly A4PlanInputSection[];
  categoryOrder?: readonly TermReportCategoryId[] | null;
  categoryTitles?: Partial<Record<TermReportCategoryId, string>>;
  sectionContents?: Readonly<Record<string, StudentReportA4SectionContent>>;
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
const MARGIN_X = 54;
const HEADER_H = 56;
const FOOTER_H = 44;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const CONTENT_TOP = HEADER_H + 22;
const CONTENT_H = PAGE_H - HEADER_H - FOOTER_H - 42;
const BLOCK_GAP = 34;

// 统一正文基准字号（对应 10.5pt ≈ 14px，绝不乱缩字号）
const BODY_FONT_PX = 14;
const COMFORTABLE_LINE_H = Math.round(BODY_FONT_PX * TERM_REPORT_A4_TYPOGRAPHY.comfortableLineHeight); // 23px
const COMPACT_LINE_H = Math.round(BODY_FONT_PX * TERM_REPORT_A4_TYPOGRAPHY.compactLineHeight); // 20px

const SANS_FONT =
  '"PingFang SC", "HarmonyOS Sans SC", "Hiragino Sans GB", "Microsoft YaHei", -apple-system, sans-serif';

const COVER_THEME_PALETTES: Readonly<Record<string, { wash: string; accent: string; line: string }>> = {
  blue: { wash: "rgba(120, 182, 245, 0.16)", accent: "#3B9EF5", line: "#E6EEF6" },
  violet: { wash: "rgba(176, 148, 242, 0.15)", accent: "#8B7CF6", line: "#ECE5F7" },
  sage: { wash: "rgba(104, 204, 174, 0.15)", accent: "#2EC2A4", line: "#E0F0EA" },
  sand: { wash: "rgba(255, 206, 84, 0.17)", accent: "#E6A100", line: "#F2E9CF" },
};

const INDICATOR_PILL_COLORS: Readonly<Record<string, { bg: string; border: string; text: string }>> = {
  德育: { bg: "#FFF0EE", border: "#F6C0B9", text: "#C83B32" },
  智育: { bg: "#EBF4FF", border: "#B2D5FA", text: "#1765C2" },
  体育: { bg: "#E8F8F0", border: "#A9E2C4", text: "#14804A" },
  美育: { bg: "#F3EEFF", border: "#D2BFF8", text: "#6A3EC8" },
  劳育: { bg: "#FFF3DF", border: "#F6CE91", text: "#B86206" },
  群育: { bg: "#E7F8F6", border: "#A8E2DA", text: "#0F7A6E" },
};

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
          result.push(line);
          line = ch;
        } else {
          line = candidate;
        }
      }
      if (line) result.push(line);
    }
  }
  return result;
}

/**
 * 在固定盒内绘制统一 10.5pt 正文，返回实际绘制结束后的 Y 坐标：
 * 1. 先按舒适行距 1.65 排布；
 * 2. 若轻微超出，不动字号，仅平滑微收行距至 1.45；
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
  ctx.font = `500 ${BODY_FONT_PX}px ${SANS_FONT}`;
  ctx.fillStyle = "#262D34";
  ctx.textBaseline = "top";

  const lines = wrapLines(ctx, paragraphs, maxWidth);
  if (lines.length === 0) return y;

  const comfortableFit = Math.floor(maxHeight / COMFORTABLE_LINE_H);
  const compactFit = Math.floor(maxHeight / COMPACT_LINE_H);

  let lineHeight = COMFORTABLE_LINE_H;
  let visibleLines = lines;
  let truncated = false;

  if (lines.length > comfortableFit) {
    lineHeight = COMPACT_LINE_H;
    if (lines.length > compactFit) {
      truncated = true;
      const keepCount = Math.max(1, compactFit - 1);
      visibleLines = lines.slice(0, keepCount);
      const last = visibleLines[visibleLines.length - 1] ?? "";
      visibleLines[visibleLines.length - 1] = last.length > 2 ? `${last.slice(0, -1)}……` : `${last}……`;
    }
  }

  let cursorY = y;
  for (const line of visibleLines) {
    ctx.fillText(line, x, cursorY);
    cursorY += lineHeight;
  }

  if (truncated) {
    ctx.font = `500 11px ${SANS_FONT}`;
    ctx.fillStyle = "#86909C";
    ctx.fillText("完整内容请于电子报告查看", x, Math.min(y + maxHeight - 14, cursorY + 2));
    return Math.min(y + maxHeight, cursorY + 18);
  }
  return cursorY;
}

/** 绘制第 1 页封面：100% 呈现学校/系统配置的封面插画、校徽与配色主题，不显示生成日期 */
async function drawCoverPage(
  ctx: CanvasRenderingContext2D,
  payload: StudentReportA4PdfPayload,
) {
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

/** 绘制纯净画册内页基底：铺设全学段通用清雅水彩底图 + 极简页眉页脚（命名统一为「期末报告」） */
function drawPageChrome(
  ctx: CanvasRenderingContext2D,
  payload: StudentReportA4PdfPayload,
  pageNumber: number,
  totalPages: number,
  innerBgImg: HTMLImageElement | null,
) {
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  if (innerBgImg) {
    ctx.drawImage(innerBgImg, 0, 0, PAGE_W, PAGE_H);
  }

  // 极简页眉（命名统一为「期末报告」）
  ctx.font = `500 12px ${SANS_FONT}`;
  ctx.fillStyle = "#646E7A";
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText(`${payload.schoolName} · 期末报告`, MARGIN_X, 32);

  ctx.fillStyle = "#86909C";
  ctx.textAlign = "right";
  ctx.fillText(`${payload.studentName} · ${payload.className}`, PAGE_W - MARGIN_X, 32);

  ctx.strokeStyle = "#EEF2F6";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, HEADER_H);
  ctx.lineTo(PAGE_W - MARGIN_X, HEADER_H);
  ctx.stroke();

  // 极简页脚（仅干净页码，绝无工程标注文案）
  ctx.textAlign = "center";
  ctx.font = `500 11.5px ${SANS_FONT}`;
  ctx.fillStyle = "#86909C";
  ctx.fillText(
    `${String(pageNumber).padStart(2, "0")} / ${String(totalPages).padStart(2, "0")}`,
    PAGE_W / 2,
    PAGE_H - FOOTER_H / 2,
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

/** 精准复刻 FiveEducationRadarSimple：绘制「学期结束 vs 学期开始（+班级平均）」对比雷达图，绝不显示任何具体分值 */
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
        { label: "德育", score: 96, startScore: 78, classAverageScore: 84 },
        { label: "智育", score: 84, startScore: 72, classAverageScore: 82 },
        { label: "体育", score: 66, startScore: 62, classAverageScore: 80 },
        { label: "美育", score: 76, startScore: 68, classAverageScore: 81 },
        { label: "劳育", score: 93, startScore: 76, classAverageScore: 83 },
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

  // 1. 同心 4 层网格 + 辐射轴
  for (let level = 4; level >= 1; level -= 1) {
    const r = (radius * level) / 4;
    ctx.beginPath();
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count - Math.PI / 2;
      const px = cx + Math.cos(angle) * r;
      const py = cy + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    if (level === 4) {
      ctx.fillStyle = "#F8FAFC";
      ctx.fill();
    } else if (level === 2) {
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
    }
    ctx.strokeStyle = level === 4 ? "#DCE4EE" : "#E5ECF4";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  ctx.strokeStyle = "#E7EEF5";
  ctx.lineWidth = 1;
  for (let i = 0; i < count; i += 1) {
    const angle = (Math.PI * 2 * i) / count - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
    ctx.stroke();
  }

  // 2. 班级平均（若有，中性灰虚线）
  const hasAvg = safeDims.some(d => typeof d.classAverageScore === "number");
  if (hasAvg) {
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    safeDims.forEach((d, idx) => {
      const p = coord(d.classAverageScore ?? 80, idx);
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath();
    ctx.strokeStyle = "#8E98A4";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  // 3. 学期开始（晴空蓝虚线 + 极淡蓝填充）
  ctx.save();
  ctx.beginPath();
  safeDims.forEach((d, idx) => {
    const p = coord(d.startScore ?? Math.max(50, d.score - 12), idx);
    if (idx === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.closePath();
  ctx.fillStyle = "rgba(59, 158, 245, 0.08)";
  ctx.fill();
  ctx.setLineDash([5, 4]);
  ctx.strokeStyle = "#3B9EF5";
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.restore();

  // 4. 学期结束（晨光暖金填充 + 实线 + 精致白心金边顶点）
  ctx.beginPath();
  const endPts = safeDims.map((d, idx) => coord(d.score, idx));
  endPts.forEach((p, idx) => {
    if (idx === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.closePath();
  ctx.fillStyle = "rgba(255, 206, 38, 0.28)";
  ctx.fill();
  ctx.strokeStyle = "#D49B00";
  ctx.lineWidth = 2.4;
  ctx.stroke();

  endPts.forEach(p => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "#D49B00";
    ctx.lineWidth = 2.2;
    ctx.stroke();
  });

  // 5. 顶点标签 + 通俗育人小胶囊（绝不画任何具体分值数字）
  safeDims.forEach((d, idx) => {
    const angle = (Math.PI * 2 * idx) / count - Math.PI / 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const desc = resolvePrimaryIndicatorDescription(d.label, d.description);
    const pillStyle = desc ? (INDICATOR_PILL_COLORS[desc] ?? { bg: "#FFF6DC", border: "#F0D37A", text: "#9E5D00" }) : null;

    const labelDist = radius + (sin < -0.7 ? 32 : sin > 0.55 ? 26 : 42);
    const lx = cx + cos * labelDist;
    const ly = cy + sin * labelDist;

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `700 13.5px ${SANS_FONT}`;
    ctx.fillStyle = "#1F2937";
    ctx.fillText(d.label, lx, desc ? ly - 10 : ly);

    if (desc && pillStyle) {
      ctx.font = `700 11px ${SANS_FONT}`;
      const pw = Math.max(38, ctx.measureText(desc).width + 16);
      const ph = 18;
      drawRoundedRect(ctx, lx - pw / 2, ly + 2, pw, ph, ph / 2);
      ctx.fillStyle = pillStyle.bg;
      ctx.fill();
      ctx.strokeStyle = pillStyle.border;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = pillStyle.text;
      ctx.fillText(desc, lx, ly + 2 + ph / 2);
    }
  });

  // 6. 清晰对比图例（与手机端 FiveEducationRadarSimple 完全一致）
  const legendY = y + h - 14;
  const legendItems: Array<{ label: string; kind: "end" | "start" | "avg" }> = [
    { label: "学期结束", kind: "end" },
    { label: "学期开始", kind: "start" },
    ...(hasAvg ? [{ label: "班级平均", kind: "avg" as const }] : []),
  ];
  const itemW = 92;
  let lx = cx - (legendItems.length * itemW) / 2 + 8;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = `500 12px ${SANS_FONT}`;

  legendItems.forEach(item => {
    if (item.kind === "end") {
      ctx.beginPath();
      ctx.arc(lx + 6, legendY, 5, 0, Math.PI * 2);
      ctx.fillStyle = "#FFCE26";
      ctx.fill();
      ctx.strokeStyle = "#D49B00";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = item.kind === "start" ? "#3B9EF5" : "#8E98A4";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(lx, legendY);
      ctx.lineTo(lx + 16, legendY);
      ctx.stroke();
      ctx.restore();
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

  // 0. 开篇导语（独立整页扉页，纯净典雅散文排版）
  if (block.id === "openingPreface") {
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.font = `700 24px ${SANS_FONT}`;
    ctx.fillStyle = "#262D34";
    ctx.fillText(block.title, x + w / 2, y + 110);

    drawRoundedRect(ctx, x + w / 2 - 26, y + 148, 52, 3, 2);
    ctx.fillStyle = "#FFCE26";
    ctx.fill();
    ctx.textAlign = "left";

    const paragraphs = content?.paragraphs?.filter(Boolean) ?? [
      "一学期的时光悄然流淌，这份期末报告记录了你在课堂、校园与生活中的每一次认真与闪光。",
      "每一次专注倾听、每一回勇敢举手、每一份善意互助，都串联成独一无二的成长足迹。愿你在新的阶段继续向阳生长，奔赴更广阔的星辰与远方！",
    ];
    drawUniformBodyText(ctx, paragraphs, x + 52, y + 196, w - 104, h - 320);

    ctx.textAlign = "right";
    ctx.font = `600 14px ${SANS_FONT}`;
    ctx.fillStyle = "#262D34";
    ctx.fillText(payload.schoolName, x + w - 52, y + h - 110);
    ctx.font = `500 12.5px ${SANS_FONT}`;
    ctx.fillStyle = "#646E7A";
    ctx.fillText(payload.subtitle || "2026-2027 学年第一学期", x + w - 52, y + h - 84);
    ctx.textAlign = "left";
    return;
  }

  // 方案 A 纯净杂志排版：彻底去掉板块间通栏横线，放大板块主标题并拉宽留白节奏
  const titleY = y;
  const titleBarColor =
    block.id === "parentChildActivityGuide"
      ? "#2EC2A4"
      : block.id === "studentMessage" || block.id === "growthSuggestions"
        ? "#3B9EF5"
        : "#FFCE26";

  drawRoundedRect(ctx, x, titleY + 2, 5, 21, 2.5);
  ctx.fillStyle = titleBarColor;
  ctx.fill();

  ctx.font = `700 22px ${SANS_FONT}`;
  ctx.fillStyle = "#1D2129";
  ctx.textBaseline = "top";
  ctx.fillText(block.title, x + 15, titleY);

  const bodyX = x;
  const bodyY = titleY + 42;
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

    ctx.font = `500 13px ${SANS_FONT}`;
    ctx.fillStyle = "#646E7A";
    ctx.fillText("学期综合等级", bodyX, bodyY + 4);

    drawRoundedRect(ctx, bodyX + bodyW - 64, bodyY, 64, 24, 12);
    ctx.fillStyle = "#FFF5C8";
    ctx.fill();
    ctx.font = `700 13px ${SANS_FONT}`;
    ctx.fillStyle = "#4A2B04";
    ctx.textAlign = "center";
    ctx.fillText(grade, bodyX + bodyW - 32, bodyY + 5);
    ctx.textAlign = "left";

    ctx.strokeStyle = "#EEF2F6";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bodyX, bodyY + 34);
    ctx.lineTo(bodyX + bodyW, bodyY + 34);
    ctx.stroke();

    const dims = detail?.dimensions ?? [
      { label: "课堂参与", score: 9, fullScore: 10 },
      { label: "作业情况", score: 18, fullScore: 20 },
      { label: "学科思维", score: 9, fullScore: 10 },
      { label: "拓展实践", score: 9, fullScore: 10 },
    ];
    const cols = Math.min(3, Math.max(2, dims.length));
    const cellGap = 18;
    const cellW = (bodyW - cellGap * (cols - 1)) / cols;
    const dimTop = bodyY + 48;
    dims.slice(0, 6).forEach((dim, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cx = bodyX + col * (cellW + cellGap);
      const cy = dimTop + row * 38;

      ctx.font = `500 12px ${SANS_FONT}`;
      ctx.fillStyle = "#646E7A";
      ctx.fillText(dim.label, cx, cy);
      ctx.font = `600 12px ${SANS_FONT}`;
      ctx.fillStyle = "#262D34";
      ctx.textAlign = "right";
      ctx.fillText(`${dim.score}/${dim.fullScore}`, cx + cellW, cy);
      ctx.textAlign = "left";

      const pct = Math.max(0.15, Math.min(1, dim.score / Math.max(1, dim.fullScore)));
      drawRoundedRect(ctx, cx, cy + 20, cellW, 5, 2.5);
      ctx.fillStyle = "#EDF2F7";
      ctx.fill();
      drawRoundedRect(ctx, cx, cy + 20, cellW * pct, 5, 2.5);
      ctx.fillStyle = "#FFCE26";
      ctx.fill();
    });

    const rowsUsed = Math.ceil(Math.min(6, dims.length) / cols);
    const evalTop = dimTop + rowsUsed * 38 + 14;
    drawUniformBodyText(
      ctx,
      [
        detail?.evaluation
          || `${payload.studentName}本学期在${block.subjectName}学习中态度认真、基础扎实，课堂专注度高，能够按时高质量完成各项学习任务。`,
      ],
      bodyX,
      evalTop,
      bodyW,
      Math.max(80, bodyY + bodyH - evalTop),
    );
    return;
  }

  // 3. 五育发展画像（复刻真实五育对比雷达：学期结束 vs 学期开始 + 班级平均，绝不显示具体分值）
  if (block.id === "fiveEducationRadar") {
    drawFiveEducationComparisonRadar(ctx, content?.dimensions ?? [], bodyX, bodyY, bodyW, bodyH);
    return;
  }

  // 4. 学科成绩汇总（干净极简无厚框成绩单，稳妥兼容至 10 科）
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

      ctx.font = `500 14px ${SANS_FONT}`;
      ctx.fillStyle = "#262D34";
      ctx.fillText(item.subject, cx, cy + 6);

      const isGood = item.grade.includes("良");
      drawRoundedRect(ctx, cx + cellW - 46, cy + 2, 46, 24, 12);
      ctx.fillStyle = isGood ? "#EAF4FF" : "#FFF5C8";
      ctx.fill();
      ctx.font = `700 12.5px ${SANS_FONT}`;
      ctx.fillStyle = isGood ? "#145AB0" : "#6B3E00";
      ctx.textAlign = "center";
      ctx.fillText(item.grade, cx + cellW - 23, cy + 8);
      ctx.textAlign = "left";

      ctx.strokeStyle = "#EEF2F6";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, cy + 36);
      ctx.lineTo(cx + cellW, cy + 36);
      ctx.stroke();
    });
    return;
  }

  // 5. 高光时刻（纯净紧致向上排布，加载真实照片，下方自然留白）
  if (block.id === "highlightMoments") {
    const items = content?.highlights ?? [];
    const maxItems = block.slotSize === "full" ? 6 : 3;
    const shown = items.slice(0, maxItems);
    const total = Math.max(items.length, content?.totalHighlightCount ?? items.length);
    if (shown.length === 0) {
      drawUniformBodyText(ctx, ["本学期暂未录入高光时刻记录。"], bodyX, bodyY + 4, bodyW, bodyH - 8);
      return;
    }

    const loadedImgs = await Promise.all(shown.map(item => loadImage(item.imageUrl)));
    let cursorY = bodyY;
    for (let idx = 0; idx < shown.length; idx += 1) {
      const item = shown[idx];
      const img = loadedImgs[idx];
      if (cursorY + 56 > bodyY + bodyH) break;

      if (idx > 0) {
        ctx.strokeStyle = "#EEF2F6";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(bodyX, cursorY);
        ctx.lineTo(bodyX + bodyW, cursorY);
        ctx.stroke();
        cursorY += 16;
      }

      // 序号胶囊
      drawRoundedRect(ctx, bodyX, cursorY + 1, 24, 22, 11);
      ctx.fillStyle = "#FFF5C8";
      ctx.fill();
      ctx.font = `700 11px ${SANS_FONT}`;
      ctx.fillStyle = "#6B3E00";
      ctx.textAlign = "center";
      ctx.fillText(String(idx + 1).padStart(2, "0"), bodyX + 12, cursorY + 6);
      ctx.textAlign = "left";

      const imgW = img ? 124 : 0;
      const imgH = img ? 88 : 0;
      const textX = bodyX + 34;
      const textW = img ? bodyW - 34 - imgW - 16 : bodyW - 34;

      let textEndY = cursorY;
      if (item.title || item.date) {
        ctx.font = `600 13px ${SANS_FONT}`;
        ctx.fillStyle = "#1D2129";
        const heading = item.title ?? "";
        if (heading) ctx.fillText(heading, textX, cursorY + 2);
        if (item.date) {
          ctx.font = `500 11.5px ${SANS_FONT}`;
          ctx.fillStyle = "#86909C";
          ctx.fillText(item.date, textX + (heading ? ctx.measureText(heading).width + 12 : 0), cursorY + 3);
        }
        textEndY = cursorY + 24;
      }

      const bodyEndY = drawUniformBodyText(
        ctx,
        [item.description],
        textX,
        textEndY,
        textW,
        Math.max(48, bodyY + bodyH - textEndY - 24),
      );

      if (img) {
        const ix = bodyX + bodyW - imgW;
        const iy = cursorY;
        ctx.save();
        drawRoundedRect(ctx, ix, iy, imgW, imgH, 8);
        ctx.clip();
        const coverScale = Math.max(imgW / Math.max(1, img.width), imgH / Math.max(1, img.height));
        const dw = img.width * coverScale;
        const dh = img.height * coverScale;
        ctx.drawImage(img, ix + (imgW - dw) / 2, iy + (imgH - dh) / 2, dw, dh);
        ctx.restore();
      }

      cursorY = Math.max(bodyEndY, cursorY + imgH) + 16;
    }

    if (total > shown.length) {
      ctx.font = `500 11.5px ${SANS_FONT}`;
      ctx.fillStyle = "#86909C";
      ctx.fillText(`本学期共记录 ${total} 个高光瞬间，更多内容请于电子报告查看`, bodyX, Math.min(bodyY + bodyH - 16, cursorY));
    }
    return;
  }

  // 6. 结构化列表模块（成长建议 / 家校共育 / 五力分析）：去掉多余底色块，列表紧密排布、下方自然留白！
  if (content?.structuredItems && content.structuredItems.length > 0) {
    let cursorY = bodyY;
    if (content.intro?.trim()) {
      ctx.font = `500 13px ${SANS_FONT}`;
      ctx.fillStyle = "#646E7A";
      const introLines = wrapLines(ctx, [content.intro], bodyW);
      for (const line of introLines.slice(0, 2)) {
        ctx.fillText(line, bodyX, cursorY);
        cursorY += 20;
      }
      cursorY += 10;
    }

    const items = content.structuredItems;
    const dotColors = ["#3B9EF5", "#FFCE26", "#2EC2A4", "#FF9240", "#8B7CF6"];

    for (let idx = 0; idx < items.length; idx += 1) {
      const item = items[idx];
      const remainingH = bodyY + bodyH - cursorY;
      if (remainingH < 32) break;

      if (block.id === "parentChildActivityGuide" || block.id === "fiveAbilitiesAnalysis") {
        ctx.beginPath();
        ctx.arc(bodyX + 6, cursorY + 9, 4, 0, Math.PI * 2);
        ctx.fillStyle = dotColors[idx % dotColors.length];
        ctx.fill();

        ctx.font = `700 14px ${SANS_FONT}`;
        ctx.fillStyle = "#1D2129";
        ctx.fillText(item.title, bodyX + 18, cursorY);

        const nextY = drawUniformBodyText(
          ctx,
          [item.text],
          bodyX + 18,
          cursorY + 22,
          bodyW - 18,
          Math.max(24, remainingH - 22),
        );
        cursorY = nextY + 14;
      } else {
        // 成长建议等序号列表（无灰底色块，紧致排布）
        drawRoundedRect(ctx, bodyX, cursorY, 22, 20, 10);
        ctx.fillStyle = "#FFF5C8";
        ctx.fill();
        ctx.font = `700 10.5px ${SANS_FONT}`;
        ctx.fillStyle = "#6B3E00";
        ctx.textAlign = "center";
        ctx.fillText(String(idx + 1).padStart(2, "0"), bodyX + 11, cursorY + 4.5);
        ctx.textAlign = "left";

        ctx.font = `700 14px ${SANS_FONT}`;
        ctx.fillStyle = "#1D2129";
        ctx.fillText(item.title, bodyX + 32, cursorY);

        const nextY = drawUniformBodyText(
          ctx,
          [item.text],
          bodyX + 32,
          cursorY + 22,
          bodyW - 32,
          Math.max(24, remainingH - 22),
        );
        cursorY = nextY + 14;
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
      const totalGap = Math.max(0, page.blocks.length - 1) * BLOCK_GAP;
      const unitHeight = (CONTENT_H - totalGap) / 6;
      let cursorY = CONTENT_TOP;

      for (let blockIdx = 0; blockIdx < page.blocks.length; blockIdx += 1) {
        const block = page.blocks[blockIdx];
        const blockH = Math.round(unitHeight * block.gridUnits);
        await drawBlockCard(ctx, block, MARGIN_X, cursorY, CONTENT_W, blockH, payload, subjectDetailMap);
        cursorY += blockH + BLOCK_GAP;
      }

      if (page.usedGridUnits < 6) {
        const remainH = CONTENT_TOP + CONTENT_H - cursorY;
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
  const fileName = `${sanitizeFileSegment(payload.className)}_${sanitizeFileSegment(payload.studentName)}_期末报告.pdf`;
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
        const totalGap = Math.max(0, page.blocks.length - 1) * BLOCK_GAP;
        const unitHeight = (CONTENT_H - totalGap) / 6;
        let cursorY = CONTENT_TOP;

        for (let blockIdx = 0; blockIdx < page.blocks.length; blockIdx += 1) {
          const block = page.blocks[blockIdx];
          const blockH = Math.round(unitHeight * block.gridUnits);
          await drawBlockCard(ctx, block, MARGIN_X, cursorY, CONTENT_W, blockH, payload, subjectDetailMap);
          cursorY += blockH + BLOCK_GAP;
        }

        if (page.usedGridUnits < 6) {
          const remainH = CONTENT_TOP + CONTENT_H - cursorY;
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
