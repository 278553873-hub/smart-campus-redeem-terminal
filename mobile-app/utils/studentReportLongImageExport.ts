import type { StudentReportKind } from "../domain/studentReportVisibility";
import {
  buildStudentReportExportFileName,
  normalizeReportExportDate,
} from "../domain/studentReportNaming";

export interface StudentReportExportCandidate {
  studentId: string;
  studentName: string;
  /** 该学生是否已生成本份报告；为 false 时全班导出自动跳过 */
  hasReport?: boolean;
}

export interface StudentReportLongImageSection {
  title: string;
  lines: string[];
}

export interface StudentReportLongImagePayload {
  kind?: StudentReportKind;
  reportTitle: string;
  subtitle: string;
  schoolName: string;
  className: string;
  studentName: string;
  /** 生成日期（YYYY-MM-DD）；月度报告不显示且不拼入文件名，其余报告均显示并拼入文件名 */
  generatedDate?: string;
  sections: StudentReportLongImageSection[];
}

export interface GeneratedStudentReportImage {
  studentId: string;
  studentName: string;
  file: File;
  dataUrl: string;
  width: number;
  height: number;
}

export interface StudentReportExportProgress {
  label: string;
  percent?: number;
  completed?: number;
  total?: number;
}

const IMAGE_WIDTH = 750;
const PADDING_X = 36;
const CONTENT_WIDTH = IMAGE_WIDTH - PADDING_X * 2;
const FONT_FAMILY =
  '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", -apple-system, BlinkMacSystemFont, sans-serif';

function createAbortError(): DOMException {
  return new DOMException("已取消生成报告长图", "AbortError");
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

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const normalized = text.trim();
  if (!normalized) return [];
  const paragraphs = normalized.split(/\r?\n/);
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    let current = "";
    for (const char of Array.from(paragraph)) {
      const candidate = current + char;
      if (ctx.measureText(candidate).width > maxWidth && current) {
        lines.push(current);
        current = char;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function createCanvasBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("无法生成长图数据"));
    }, "image/png");
  });
}

/**
 * 渲染单份学生报告长图（PNG），供预览、微信转发与全班相册保存复用。
 */
export async function renderStudentReportLongImage(
  payload: StudentReportLongImagePayload,
): Promise<GeneratedStudentReportImage> {
  const measureCanvas = document.createElement("canvas");
  const measureCtx = measureCanvas.getContext("2d");
  if (!measureCtx) {
    throw new Error("当前环境不支持画布渲染");
  }

  measureCtx.font = `500 24px ${FONT_FAMILY}`;
  const cardInnerWidth = CONTENT_WIDTH - 56;
  const lineHeight = 38;

  const measuredSections = payload.sections.map((section) => {
    const wrappedLines = section.lines.flatMap((line) =>
      wrapTextLines(measureCtx, line, cardInnerWidth),
    );
    const bodyHeight = Math.max(1, wrappedLines.length) * lineHeight;
    const cardHeight = 28 + 34 + 16 + bodyHeight + 28;
    return {
      title: section.title,
      wrappedLines,
      cardHeight,
    };
  });

  const headerHeight = 248;
  const sectionGap = 20;
  const sectionsTotalHeight = measuredSections.reduce(
    (sum, item, idx) => sum + item.cardHeight + (idx > 0 ? sectionGap : 0),
    0,
  );
  const footerHeight = 96;
  const totalHeight = headerHeight + 24 + sectionsTotalHeight + footerHeight;

  const canvas = document.createElement("canvas");
  canvas.width = IMAGE_WIDTH;
  canvas.height = totalHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("当前环境不支持画布渲染");
  }

  // 1. 整体晴空冷灰底
  ctx.fillStyle = "#F7F9FB";
  ctx.fillRect(0, 0, IMAGE_WIDTH, totalHeight);

  // 2. 顶部晨光晴金柔润渐变头
  const headerGrad = ctx.createLinearGradient(0, 0, IMAGE_WIDTH, headerHeight);
  headerGrad.addColorStop(0, "#FFF6D1");
  headerGrad.addColorStop(0.55, "#FFE891");
  headerGrad.addColorStop(1, "#FFD95A");
  ctx.fillStyle = headerGrad;
  ctx.fillRect(0, 0, IMAGE_WIDTH, headerHeight);

  // 顶部装饰柔光圆
  ctx.save();
  ctx.fillStyle = "rgba(255, 255, 255, 0.32)";
  ctx.beginPath();
  ctx.arc(IMAGE_WIDTH - 78, 56, 118, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 学校名称
  ctx.fillStyle = "#6B4509";
  ctx.font = `600 22px ${FONT_FAMILY}`;
  ctx.fillText(payload.schoolName, PADDING_X, 58);

  // 报告主标题
  ctx.fillStyle = "#262D34";
  ctx.font = `700 40px ${FONT_FAMILY}`;
  ctx.fillText(payload.reportTitle, PADDING_X, 116);

  // 副标题
  ctx.fillStyle = "#5B4317";
  ctx.font = `500 22px ${FONT_FAMILY}`;
  ctx.fillText(payload.subtitle, PADDING_X, 154);

  // 学生姓名 + 班级信息胶囊
  const badgeText = payload.className
    ? `${payload.studentName} · ${payload.className}`
    : payload.studentName;
  ctx.font = `600 23px ${FONT_FAMILY}`;
  const badgeWidth = ctx.measureText(badgeText).width + 36;
  drawRoundedRect(ctx, PADDING_X, 178, badgeWidth, 44, 22);
  ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
  ctx.fill();
  ctx.fillStyle = "#262D34";
  ctx.fillText(badgeText, PADDING_X + 18, 208);

  // 右下生成日期（月度报告不显示生成日期，其余报告显示生成日期）
  const normalizedDate =
    payload.kind === "monthly" ? "" : normalizeReportExportDate(payload.generatedDate);
  if (normalizedDate) {
    ctx.font = `500 20px ${FONT_FAMILY}`;
    ctx.fillStyle = "#6B4509";
    const dateWidth = ctx.measureText(normalizedDate).width;
    ctx.fillText(
      normalizedDate,
      IMAGE_WIDTH - PADDING_X - dateWidth,
      208,
    );
  }

  // 3. 正文卡片区
  let cursorY = headerHeight + 24;
  for (const section of measuredSections) {
    drawRoundedRect(ctx, PADDING_X, cursorY, CONTENT_WIDTH, section.cardHeight, 20);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "#EAEFF5";
    ctx.lineWidth = 2;
    ctx.stroke();

    // 板块标题左侧晴金竖条
    drawRoundedRect(ctx, PADDING_X + 26, cursorY + 32, 7, 24, 4);
    ctx.fillStyle = "#FFCE26";
    ctx.fill();

    // 板块标题
    ctx.fillStyle = "#262D34";
    ctx.font = `700 28px ${FONT_FAMILY}`;
    ctx.fillText(section.title, PADDING_X + 46, cursorY + 54);

    // 正文行
    ctx.fillStyle = "#4D5661";
    ctx.font = `500 24px ${FONT_FAMILY}`;
    let lineY = cursorY + 96;
    for (const line of section.wrappedLines) {
      ctx.fillText(line, PADDING_X + 28, lineY);
      lineY += lineHeight;
    }

    cursorY += section.cardHeight + sectionGap;
  }

  // 4. 底部落款
  const footerText = `${payload.schoolName} · 学生成长评价`;
  ctx.fillStyle = "#8C96A3";
  ctx.font = `500 20px ${FONT_FAMILY}`;
  const footerWidth = ctx.measureText(footerText).width;
  ctx.fillText(footerText, (IMAGE_WIDTH - footerWidth) / 2, totalHeight - 40);

  const blob = await createCanvasBlob(canvas);
  const dataUrl = canvas.toDataURL("image/png");
  const baseName = buildStudentReportExportFileName({
    studentName: payload.studentName,
    reportTitle: payload.reportTitle,
    kind: payload.kind,
    generatedDate: payload.generatedDate,
  });
  const fileName = `${baseName}.png`;
  const file = new File([blob], fileName, { type: "image/png" });

  return {
    studentId: payload.studentName,
    studentName: payload.studentName,
    file,
    dataUrl,
    width: IMAGE_WIDTH,
    height: totalHeight,
  };
}

/**
 * 批量或单人生成学生报告长图（支持进度回调与中途取消）。
 */
export async function generateStudentReportLongImages(params: {
  students: ReadonlyArray<{ id: string; name: string }>;
  isBatch: boolean;
  buildPayload: (student: { id: string; name: string }) => StudentReportLongImagePayload;
  signal: AbortSignal;
  onProgress: (progress: StudentReportExportProgress) => void;
}): Promise<GeneratedStudentReportImage[]> {
  const { students, isBatch, buildPayload, signal, onProgress } = params;
  const total = students.length;
  const results: GeneratedStudentReportImage[] = [];

  for (let index = 0; index < total; index += 1) {
    if (signal.aborted) throw createAbortError();
    const student = students[index];
    const completed = index + 1;
    const percent = Math.round((index / Math.max(1, total)) * 100);
    onProgress({
      label: isBatch
        ? `正在生成全班长图（${completed} / ${total}）`
        : `正在生成 ${student.name} 的长图`,
      percent: isBatch ? percent : Math.max(25, percent),
      completed: index,
      total,
    });
    await yieldFrame();
    if (signal.aborted) throw createAbortError();

    const image = await renderStudentReportLongImage(buildPayload(student));
    results.push({
      ...image,
      studentId: student.id,
      studentName: student.name,
    });
  }

  if (signal.aborted) throw createAbortError();
  onProgress({
    label: isBatch ? `已生成全班长图（${total} / ${total}）` : "长图已生成",
    percent: 100,
    completed: total,
    total,
  });

  return results;
}
