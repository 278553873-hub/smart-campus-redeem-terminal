import {
  getA4SlotMeta,
  planTermReportA4Pages,
  TERM_REPORT_A4_TYPOGRAPHY,
  type A4PlanInputSection,
  type A4PlannedBlock,
  type TermReportA4LayoutPlan,
} from "../../shared/termReportA4Layout";
import type { TermReportCategoryId } from "../../shared/termReportStructure";
import {
  buildPdfFromJpegPages,
  jpegDataUrlToBytes,
  type PdfJpegPage,
} from "../domain/pdfBinaryBuilder";
import type { StudentReportExportProgress } from "./studentReportLongImageExport";

export interface StudentReportA4SubjectDetailItem {
  subject: string;
  grade: string;
  dimensions?: ReadonlyArray<{ label: string; score: number; fullScore: number }>;
  evaluation: string;
}

export interface StudentReportA4SectionContent {
  /** 段落或条目正文（AI 生成、固定文案、或已转文字的家长/学生留言） */
  paragraphs?: string[];
  /** 是否为未填写态（仅家长/学生留言生效：未填写时渲染 6 行宽松手写横线） */
  isEmptyUserInput?: boolean;
  /** 五育等维度数据 */
  dimensions?: ReadonlyArray<{ label: string; score: number }>;
  /** 学科成绩汇总 */
  subjectScores?: ReadonlyArray<{ subject: string; grade: string }>;
  /** 高光时刻图文摘要（超出上限条数按权重截取） */
  highlights?: ReadonlyArray<{ title?: string; description: string }>;
  /** 高光总条数（用于超出截断时提示“共 X 个高光瞬间”） */
  totalHighlightCount?: number;
}

export interface StudentReportA4PdfPayload {
  reportTitle: string;
  subtitle: string;
  schoolName: string;
  className: string;
  studentName: string;
  generatedDate?: string;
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
const MARGIN_X = 48;
const HEADER_H = 54;
const FOOTER_H = 44;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const CONTENT_TOP = HEADER_H + 14;
const CONTENT_H = PAGE_H - HEADER_H - FOOTER_H - 28;
const BLOCK_GAP = 18;

// 统一正文基准字号（对应 10.5pt ≈ 14px，绝不乱缩字号）
const BODY_FONT_PX = 14;
const COMFORTABLE_LINE_H = Math.round(BODY_FONT_PX * TERM_REPORT_A4_TYPOGRAPHY.comfortableLineHeight); // 23px
const COMPACT_LINE_H = Math.round(BODY_FONT_PX * TERM_REPORT_A4_TYPOGRAPHY.compactLineHeight); // 20px

const SANS_FONT =
  '"PingFang SC", "HarmonyOS Sans SC", "Hiragino Sans GB", "Microsoft YaHei", -apple-system, sans-serif';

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
 * 在固定盒内绘制统一 10.5pt 正文：
 * 1. 先按舒适行距 1.65 排布；
 * 2. 若轻微超出，不动字号，仅平滑微收行距至 1.45；
 * 3. 若仍超出（极端 <1% 情况），句末优雅省略并附极小提示“完整内容请于电子报告查看”。
 */
function drawUniformBodyText(
  ctx: CanvasRenderingContext2D,
  paragraphs: readonly string[],
  x: number,
  y: number,
  maxWidth: number,
  maxHeight: number,
) {
  ctx.font = `500 ${BODY_FONT_PX}px ${SANS_FONT}`;
  ctx.fillStyle = "#262D34";
  ctx.textBaseline = "top";

  const lines = wrapLines(ctx, paragraphs, maxWidth);
  if (lines.length === 0) return;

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
  }
}

function drawCoverPage(
  ctx: CanvasRenderingContext2D,
  payload: StudentReportA4PdfPayload,
  totalPages: number,
) {
  // 极浅暖金纸面留白，省墨且有仪式感
  const bg = ctx.createLinearGradient(0, 0, 0, PAGE_H);
  bg.addColorStop(0, "#FFFDF4");
  bg.addColorStop(0.55, "#FFFFFF");
  bg.addColorStop(1, "#FFF8DF");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  // 雅致外框
  ctx.strokeStyle = "#F0E0A8";
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 36, 36, PAGE_W - 72, PAGE_H - 72, 18);
  ctx.stroke();

  // 顶栏学校名
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.font = `600 18px ${SANS_FONT}`;
  ctx.fillStyle = "#9E5D00";
  ctx.fillText(payload.schoolName, PAGE_W / 2, 126);

  // 学期胶囊
  drawRoundedRect(ctx, PAGE_W / 2 - 128, 174, 256, 36, 18);
  ctx.fillStyle = "#FFF5C8";
  ctx.fill();
  ctx.font = `600 14px ${SANS_FONT}`;
  ctx.fillStyle = "#4A2B04";
  ctx.fillText(payload.subtitle || "2026-2027 学年第一学期", PAGE_W / 2, 184);

  // 主标题
  ctx.font = `700 42px ${SANS_FONT}`;
  ctx.fillStyle = "#262D34";
  ctx.fillText(payload.reportTitle || "学生综合素质期末报告", PAGE_W / 2, 276);

  // 金色装饰短线
  drawRoundedRect(ctx, PAGE_W / 2 - 42, 344, 84, 5, 3);
  ctx.fillStyle = "#FFCE26";
  ctx.fill();

  // 中央纪念徽章区
  drawRoundedRect(ctx, PAGE_W / 2 - 140, 420, 280, 220, 24);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.strokeStyle = "#EAEFF5";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.font = `700 30px ${SANS_FONT}`;
  ctx.fillStyle = "#262D34";
  ctx.fillText(payload.studentName, PAGE_W / 2, 488);

  ctx.font = `500 16px ${SANS_FONT}`;
  ctx.fillStyle = "#646E7A";
  ctx.fillText(payload.className, PAGE_W / 2, 540);

  if (payload.generatedDate) {
    ctx.font = `500 13px ${SANS_FONT}`;
    ctx.fillStyle = "#86909C";
    ctx.fillText(`生成日期：${payload.generatedDate}`, PAGE_W / 2, 588);
  }

  // 底部页码与版本注记
  ctx.font = `500 12px ${SANS_FONT}`;
  ctx.fillStyle = "#86909C";
  ctx.fillText(`标准 A4 打印版 · 共 ${totalPages} 页`, PAGE_W / 2, PAGE_H - 96);
  ctx.textAlign = "left";
}

function drawPageChrome(
  ctx: CanvasRenderingContext2D,
  payload: StudentReportA4PdfPayload,
  pageNumber: number,
  totalPages: number,
  isSubjectDetailPage: boolean,
) {
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  // 页眉
  ctx.font = `500 11px ${SANS_FONT}`;
  ctx.fillStyle = "#86909C";
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText(`${payload.schoolName} · ${payload.reportTitle}`, MARGIN_X, 30);
  ctx.textAlign = "right";
  ctx.fillText(`${payload.studentName}（${payload.className}）`, PAGE_W - MARGIN_X, 30);

  ctx.strokeStyle = "#EAEFF5";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, HEADER_H);
  ctx.lineTo(PAGE_W - MARGIN_X, HEADER_H);
  ctx.stroke();

  // 页脚
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, PAGE_H - FOOTER_H);
  ctx.lineTo(PAGE_W - MARGIN_X, PAGE_H - FOOTER_H);
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillText(
    isSubjectDetailPage ? "学科明细附页 · 每页最多 2 科" : "标准正文字号 10.5pt",
    MARGIN_X,
    PAGE_H - FOOTER_H / 2,
  );
  ctx.textAlign = "right";
  ctx.fillText(`第 ${pageNumber} / ${totalPages} 页`, PAGE_W - MARGIN_X, PAGE_H - FOOTER_H / 2);
  ctx.textAlign = "left";
}

function drawHandwritingLines(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  signatureLabel: string,
) {
  const rowCount = 6;
  const usableH = Math.max(120, h - 36);
  const step = usableH / rowCount;

  ctx.save();
  ctx.strokeStyle = "#D6DFE9";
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

  ctx.font = `500 12px ${SANS_FONT}`;
  ctx.fillStyle = "#697380";
  ctx.textAlign = "right";
  ctx.textBaseline = "bottom";
  ctx.fillText(`${signatureLabel}：____________    日期：____年__月__日`, x + w, y + h - 4);
  ctx.textAlign = "left";
}

function drawBlockCard(
  ctx: CanvasRenderingContext2D,
  block: A4PlannedBlock,
  x: number,
  y: number,
  w: number,
  h: number,
  payload: StudentReportA4PdfPayload,
  subjectDetailMap: Map<string, StudentReportA4SubjectDetailItem>,
) {
  // 卡片底与细边框（白底省墨）
  drawRoundedRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.strokeStyle = "#E2E8F0";
  ctx.lineWidth = 1;
  ctx.stroke();

  // 标题栏
  const padX = 22;
  const titleY = y + 18;
  drawRoundedRect(ctx, x + padX, titleY + 2, 4, 16, 2);
  ctx.fillStyle = "#FFCE26";
  ctx.fill();

  ctx.font = `700 16px ${SANS_FONT}`;
  ctx.fillStyle = "#262D34";
  ctx.textBaseline = "top";
  ctx.fillText(block.title, x + padX + 12, titleY);

  const bodyX = x + padX;
  const bodyY = y + 48;
  const bodyW = w - padX * 2;
  const bodyH = Math.max(80, h - 64);

  // 1. 学科明细卡（每科 0.5 页，留足安全冗余）
  if (block.kind === "subjectDetail" && block.subjectName) {
    const detail = subjectDetailMap.get(block.subjectName);
    const grade = detail?.grade ?? "优";
    // 顶部等级条
    drawRoundedRect(ctx, bodyX, bodyY, bodyW, 38, 8);
    ctx.fillStyle = "#F7F9FB";
    ctx.fill();
    ctx.font = `600 14px ${SANS_FONT}`;
    ctx.fillStyle = "#262D34";
    ctx.fillText(`${block.subjectName} · 学期综合等级`, bodyX + 14, bodyY + 11);

    drawRoundedRect(ctx, bodyX + bodyW - 76, bodyY + 7, 62, 24, 12);
    ctx.fillStyle = "#FFF5C8";
    ctx.fill();
    ctx.font = `700 13px ${SANS_FONT}`;
    ctx.fillStyle = "#4A2B04";
    ctx.textAlign = "center";
    ctx.fillText(grade, bodyX + bodyW - 45, bodyY + 12);
    ctx.textAlign = "left";

    // 分项指标横排胶囊
    const dims = detail?.dimensions ?? [
      { label: "课堂参与", score: 9, fullScore: 10 },
      { label: "作业情况", score: 18, fullScore: 20 },
      { label: "学科思维", score: 9, fullScore: 10 },
      { label: "拓展实践", score: 9, fullScore: 10 },
    ];
    const cols = Math.min(4, Math.max(2, dims.length));
    const cellGap = 10;
    const cellW = (bodyW - cellGap * (cols - 1)) / cols;
    let dimCursorY = bodyY + 50;
    dims.slice(0, 8).forEach((dim, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cx = bodyX + col * (cellW + cellGap);
      const cy = dimCursorY + row * 40;
      drawRoundedRect(ctx, cx, cy, cellW, 32, 6);
      ctx.fillStyle = "#FAFBFD";
      ctx.fill();
      ctx.strokeStyle = "#EAEFF5";
      ctx.stroke();
      ctx.font = `500 12px ${SANS_FONT}`;
      ctx.fillStyle = "#4E5969";
      ctx.fillText(`${dim.label} ${dim.score}/${dim.fullScore}`, cx + 10, cy + 9);
    });

    const rowsUsed = Math.ceil(Math.min(8, dims.length) / cols);
    const evalTop = dimCursorY + rowsUsed * 40 + 10;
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

  const content = payload.sectionContents?.[block.id];

  // 2. 用户填写类（家长留言 / 学生留言，各占 0.5 页，未填印手写横线，语音直出文字）
  if (block.id === "parentMessage" || block.id === "studentMessage") {
    const paragraphs = content?.paragraphs?.filter(Boolean) ?? [];
    if (content?.isEmptyUserInput || paragraphs.length === 0) {
      drawHandwritingLines(
        ctx,
        bodyX,
        bodyY,
        bodyW,
        bodyH,
        block.id === "parentMessage" ? "家长签名" : "学生签名",
      );
      return;
    }
    drawUniformBodyText(ctx, paragraphs, bodyX, bodyY + 4, bodyW, bodyH - 12);
    return;
  }

  // 3. 五育发展画像（固定 0.5 页，内部左图右文）
  if (block.id === "fiveEducationRadar") {
    const dims = content?.dimensions ?? [
      { label: "德育", score: 96 },
      { label: "智育", score: 88 },
      { label: "体育", score: 84 },
      { label: "美育", score: 90 },
      { label: "劳育", score: 92 },
    ];
    // 左侧简明五边形雷达图
    const cx = bodyX + 125;
    const cy = bodyY + Math.min(bodyH / 2, 145);
    const radius = Math.min(96, bodyH / 2 - 28);
    const count = dims.length;
    ctx.strokeStyle = "#E2E8F0";
    ctx.lineWidth = 1;
    for (const scale of [0.33, 0.66, 1]) {
      ctx.beginPath();
      dims.forEach((_, idx) => {
        const angle = -Math.PI / 2 + (idx * Math.PI * 2) / count;
        const px = cx + Math.cos(angle) * radius * scale;
        const py = cy + Math.sin(angle) * radius * scale;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.stroke();
    }
    ctx.beginPath();
    dims.forEach((dim, idx) => {
      const ratio = Math.max(0.2, Math.min(1, dim.score / 100));
      const angle = -Math.PI / 2 + (idx * Math.PI * 2) / count;
      const px = cx + Math.cos(angle) * radius * ratio;
      const py = cy + Math.sin(angle) * radius * ratio;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fillStyle = "rgba(255, 206, 38, 0.28)";
    ctx.fill();
    ctx.strokeStyle = "#D48806";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = `600 12px ${SANS_FONT}`;
    ctx.fillStyle = "#4E5969";
    ctx.textAlign = "center";
    dims.forEach((dim, idx) => {
      const angle = -Math.PI / 2 + (idx * Math.PI * 2) / count;
      const lx = cx + Math.cos(angle) * (radius + 20);
      const ly = cy + Math.sin(angle) * (radius + 16);
      ctx.fillText(dim.label, lx, ly - 6);
    });
    ctx.textAlign = "left";

    // 右侧维度摘要卡
    const rightX = bodyX + 275;
    const rightW = bodyW - 275;
    dims.forEach((dim, idx) => {
      const ry = bodyY + 12 + idx * 44;
      if (ry + 36 > bodyY + bodyH) return;
      drawRoundedRect(ctx, rightX, ry, rightW, 36, 8);
      ctx.fillStyle = "#F7F9FB";
      ctx.fill();
      ctx.font = `600 13px ${SANS_FONT}`;
      ctx.fillStyle = "#262D34";
      ctx.fillText(dim.label, rightX + 14, ry + 11);
      ctx.font = `700 14px ${SANS_FONT}`;
      ctx.fillStyle = "#9E5D00";
      ctx.textAlign = "right";
      ctx.fillText(`${dim.score} 分`, rightX + rightW - 14, ry + 10);
      ctx.textAlign = "left";
    });
    return;
  }

  // 4. 学科成绩汇总表（固定 0.5 页，稳妥兼容至 10 科）
  if (block.id === "subjectGradeDistribution") {
    const scores = content?.subjectScores ?? [
      { subject: "语文", grade: "优" },
      { subject: "数学", grade: "优" },
      { subject: "英语", grade: "优" },
      { subject: "体育与健康", grade: "良+" },
      { subject: "道德与法治", grade: "优" },
      { subject: "科学", grade: "优" },
    ];
    const cols = scores.length > 6 ? 2 : 2;
    const gap = 12;
    const cellW = (bodyW - gap * (cols - 1)) / cols;
    const rowH = scores.length > 8 ? 44 : 52;
    scores.slice(0, 12).forEach((item, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cx = bodyX + col * (cellW + gap);
      const cy = bodyY + 6 + row * (rowH + 10);
      if (cy + rowH > bodyY + bodyH) return;
      drawRoundedRect(ctx, cx, cy, cellW, rowH, 8);
      ctx.fillStyle = "#F7F9FB";
      ctx.fill();
      ctx.strokeStyle = "#EAEFF5";
      ctx.stroke();

      ctx.font = `600 14px ${SANS_FONT}`;
      ctx.fillStyle = "#262D34";
      ctx.fillText(item.subject, cx + 16, cy + (rowH - 16) / 2);

      ctx.font = `700 14px ${SANS_FONT}`;
      ctx.fillStyle = "#9E5D00";
      ctx.textAlign = "right";
      ctx.fillText(item.grade, cx + cellW - 16, cy + (rowH - 16) / 2);
      ctx.textAlign = "left";
    });
    return;
  }

  // 5. 高光时刻（大画幅占位，少条放大铺满，极少数超量截断并提示电子版查看全部）
  if (block.id === "highlightMoments") {
    const items = content?.highlights ?? [
      { title: "阳光运动", description: "秋季运动会接力赛中坚持冲刺，为班级赢得集体荣誉。" },
      { title: "乐享阅读", description: "班级读书分享会上大方讲述阅读心得，获得同伴一致掌声。" },
      { title: "温暖同伴", description: "主动帮助同学整理学习用品，在集体生活中细心体贴。" },
    ];
    const maxItems = block.slotSize === "full" ? 6 : 3;
    const shown = items.slice(0, maxItems);
    const total = Math.max(items.length, content?.totalHighlightCount ?? items.length);
    const cols = shown.length <= 3 ? 1 : 2;
    const rows = Math.ceil(shown.length / cols);
    const gap = 14;
    const footerHintH = total > shown.length ? 24 : 0;
    const cardW = (bodyW - gap * (cols - 1)) / cols;
    const cardH = Math.min(180, (bodyH - footerHintH - gap * (rows - 1)) / Math.max(1, rows));

    shown.forEach((item, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cx = bodyX + col * (cardW + gap);
      const cy = bodyY + row * (cardH + gap);
      drawRoundedRect(ctx, cx, cy, cardW, cardH, 10);
      ctx.fillStyle = "#FAFBFD";
      ctx.fill();
      ctx.strokeStyle = "#EAEFF5";
      ctx.stroke();

      if (item.title) {
        ctx.font = `600 14px ${SANS_FONT}`;
        ctx.fillStyle = "#262D34";
        ctx.fillText(item.title, cx + 16, cy + 14);
      }
      drawUniformBodyText(
        ctx,
        [item.description],
        cx + 16,
        cy + (item.title ? 40 : 16),
        cardW - 32,
        cardH - (item.title ? 52 : 28),
      );
    });

    if (total > shown.length) {
      ctx.font = `500 11.5px ${SANS_FONT}`;
      ctx.fillStyle = "#86909C";
      ctx.fillText(
        `本学期共记录 ${total} 个高光瞬间，更多内容请于电子报告查看`,
        bodyX,
        bodyY + bodyH - 16,
      );
    }
    return;
  }

  // 6. AI 评价 / 固定文案 / 其他通用模块（统一 10.5pt 正文，绝不乱缩字号）
  const paragraphs = content?.paragraphs?.filter(Boolean) ?? [
    `${payload.studentName}本学期在课堂学习与校园集体生活中展现了稳健的成长势头，善于倾听同伴想法并主动完成学习任务，期待新学期继续保持这份热情与专注。`,
  ];
  drawUniformBodyText(ctx, paragraphs, bodyX, bodyY + 2, bodyW, bodyH - 6);
}

/**
 * 为单个学生生成严格遵循 A4 固定分页与统一字号规范的多页标准 PDF 文件（供微信小程序转发与预览复用）。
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
      drawCoverPage(ctx, payload, plan.totalPageCount);
    } else {
      drawPageChrome(ctx, payload, page.pageNumber, plan.totalPageCount, page.kind === "subjectDetail");
      const totalGap = Math.max(0, page.blocks.length - 1) * BLOCK_GAP;
      const unitHeight = (CONTENT_H - totalGap) / 6;
      let cursorY = CONTENT_TOP;

      for (const block of page.blocks) {
        const blockH = Math.round(unitHeight * block.gridUnits);
        drawBlockCard(ctx, block, MARGIN_X, cursorY, CONTENT_W, blockH, payload, subjectDetailMap);
        cursorY += blockH + BLOCK_GAP;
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
  const datePrefix = payload.generatedDate ? `${sanitizeFileSegment(payload.generatedDate)}_` : "";
  const fileName = `${datePrefix}${sanitizeFileSegment(payload.className)}_${sanitizeFileSegment(payload.studentName)}_${sanitizeFileSegment(payload.reportTitle)}.pdf`;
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
