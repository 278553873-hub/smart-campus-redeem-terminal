import type { CaotangCardPatternVariant } from "../../shared/termReportCardPatterns";
import { getCustomFootprintGradeTone } from "../components/term-report/custom-footprint/customFootprintData";

const SANS_FONT =
  '"PingFang SC", "HarmonyOS Sans SC", "Hiragino Sans GB", "Microsoft YaHei", -apple-system, sans-serif';

function roundedRectPath(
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

function drawRadialHalo(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  rgbaInner: string,
) {
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  grad.addColorStop(0, rgbaInner);
  grad.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawFourPointSparkle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fill: string,
  alpha: number,
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.quadraticCurveTo(cx, cy, cx + r, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy + r);
  ctx.quadraticCurveTo(cx, cy, cx - r, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy - r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawLeaf(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  angleRad: number,
  fill: string,
  alpha: number,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angleRad);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * 在 A4 PDF 画布上绘制 7 款抽象自草堂定制版的绘本卡片底纹（淡彩角晕 + 手绘矢量点缀）：
 * 严格裁剪在板块矩形范围内，低饱和清透，绝不遮挡正文阅读。
 */
export function drawCaotangCardPatternCanvas(
  ctx: CanvasRenderingContext2D,
  variant: CaotangCardPatternVariant,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  ctx.save();
  roundedRectPath(ctx, x, y, w, h, 14);
  ctx.clip();

  const trX = x + w;
  const blY = y + h;

  if (variant === "letter") {
    drawRadialHalo(ctx, trX - 24, y + 18, Math.min(w, h) * 0.45, "rgba(92, 212, 152, 0.14)");
    drawRadialHalo(ctx, x + 28, blY - 18, Math.min(w, h) * 0.36, "rgba(124, 218, 174, 0.09)");
    ctx.strokeStyle = "rgba(89, 196, 143, 0.34)";
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(trX - 130, y + 18);
    ctx.quadraticCurveTo(trX - 78, y + 26, trX - 36, y + 66);
    ctx.stroke();
    ctx.setLineDash([]);
    drawLeaf(ctx, trX - 42, y + 28, 13, 6.5, -0.5, "#6FD4A1", 0.24);
    drawLeaf(ctx, trX - 20, y + 50, 12, 5.5, 0.35, "#9CE4BF", 0.3);
    ctx.fillStyle = "rgba(245, 188, 77, 0.42)";
    ctx.beginPath();
    ctx.arc(trX - 74, y + 40, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (variant === "growth") {
    drawRadialHalo(ctx, trX - 22, y + 22, Math.min(w, h) * 0.44, "rgba(96, 182, 250, 0.12)");
    drawRadialHalo(ctx, x + 26, blY - 20, Math.min(w, h) * 0.42, "rgba(86, 210, 148, 0.11)");
    ctx.strokeStyle = "rgba(99, 182, 246, 0.34)";
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(trX - 140, y + 12);
    ctx.quadraticCurveTo(trX - 84, y + 28, trX - 40, y + 74);
    ctx.stroke();
    ctx.setLineDash([]);
    drawFourPointSparkle(ctx, trX - 38, y + 32, 9.5, "#F6C14A", 0.46);
    drawLeaf(ctx, x + 36, blY - 26, 18, 7.5, -0.35, "#7AD8A8", 0.24);
    drawLeaf(ctx, x + 64, blY - 46, 12, 5.5, -0.55, "#A6E8C6", 0.3);
    ctx.strokeStyle = "rgba(108, 207, 160, 0.28)";
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.arc(trX - 32, blY - 28, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (variant === "subjects") {
    drawRadialHalo(ctx, trX - 24, y + 18, Math.min(w, h) * 0.4, "rgba(255, 208, 102, 0.13)");
    drawRadialHalo(ctx, x + 28, blY - 18, Math.min(w, h) * 0.36, "rgba(88, 208, 152, 0.1)");
    drawFourPointSparkle(ctx, trX - 24, y + 22, 7.5, "#F27C72", 0.38);
    ctx.fillStyle = "rgba(98, 201, 151, 0.26)";
    ctx.beginPath();
    ctx.arc(trX - 62, y + 22, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(99, 179, 246, 0.36)";
    ctx.beginPath();
    ctx.arc(trX - 38, y + 36, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(109, 203, 160, 0.26)";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x + 18, blY - 18);
    ctx.quadraticCurveTo(x + 42, blY - 28, x + 66, blY - 18);
    ctx.quadraticCurveTo(x + 90, blY - 8, x + 114, blY - 18);
    ctx.stroke();
  } else if (variant === "moments") {
    drawRadialHalo(ctx, trX - 24, y + 20, Math.min(w, h) * 0.42, "rgba(248, 148, 138, 0.13)");
    drawRadialHalo(ctx, x + 28, blY - 20, Math.min(w, h) * 0.36, "rgba(255, 212, 118, 0.1)");
    const fx = trX - 34;
    const fy = y + 32;
    const petals: ReadonlyArray<[number, number]> = [
      [-6, -3],
      [6, -5],
      [5, 6],
      [-5, 6],
    ];
    ctx.fillStyle = "rgba(248, 168, 160, 0.28)";
    for (const [dx, dy] of petals) {
      ctx.beginPath();
      ctx.arc(fx + dx, fy + dy, 6.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(247, 199, 92, 0.56)";
    ctx.beginPath();
    ctx.arc(fx, fy + 1, 3.2, 0, Math.PI * 2);
    ctx.fill();
    drawFourPointSparkle(ctx, trX - 68, y + 44, 7, "#F6C14A", 0.42);
  } else if (variant === "overall") {
    drawRadialHalo(ctx, trX - 24, blY - 22, Math.min(w, h) * 0.45, "rgba(84, 208, 146, 0.13)");
    ctx.strokeStyle = "rgba(88, 193, 141, 0.3)";
    ctx.lineWidth = 1.8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(trX - 110, blY - 14);
    ctx.quadraticCurveTo(trX - 64, blY - 30, trX - 26, blY - 68);
    ctx.stroke();
    drawLeaf(ctx, trX - 64, blY - 34, 13, 6, -0.5, "#6AD09D", 0.24);
    drawLeaf(ctx, trX - 38, blY - 56, 12, 5.5, -0.45, "#93DFB9", 0.3);
    drawFourPointSparkle(ctx, trX - 28, blY - 82, 7.5, "#F6C14A", 0.4);
  } else if (variant === "advice") {
    drawRadialHalo(ctx, trX - 24, y + 20, Math.min(w, h) * 0.42, "rgba(94, 178, 248, 0.13)");
    ctx.strokeStyle = "rgba(95, 174, 244, 0.36)";
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(trX - 130, y + 46);
    ctx.quadraticCurveTo(trX - 96, y + 42, trX - 64, y + 24);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(136, 200, 250, 0.32)";
    ctx.beginPath();
    ctx.moveTo(trX - 58, y + 20);
    ctx.lineTo(trX - 28, y + 12);
    ctx.lineTo(trX - 42, y + 38);
    ctx.lineTo(trX - 47, y + 28);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(246, 195, 85, 0.42)";
    ctx.beginPath();
    ctx.arc(trX - 22, y + 44, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (variant === "family") {
    drawRadialHalo(ctx, trX - 24, y + 20, Math.min(w, h) * 0.4, "rgba(248, 156, 142, 0.12)");
    drawRadialHalo(ctx, trX - 34, blY - 22, Math.min(w, h) * 0.34, "rgba(96, 210, 154, 0.08)");
    const drawHeart = (hx: number, hy: number, size: number, fill: string) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(hx, hy + size * 0.35);
      ctx.bezierCurveTo(hx - size, hy - size * 0.35, hx - size * 0.55, hy - size, hx, hy - size * 0.3);
      ctx.bezierCurveTo(hx + size * 0.55, hy - size, hx + size, hy - size * 0.35, hx, hy + size * 0.35);
      ctx.closePath();
      ctx.fill();
    };
    drawHeart(trX - 48, y + 32, 13, "rgba(246, 150, 140, 0.28)");
    drawHeart(trX - 26, y + 44, 9.5, "rgba(102, 201, 153, 0.3)");
    ctx.strokeStyle = "rgba(242, 155, 142, 0.32)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3.5, 5]);
    ctx.beginPath();
    ctx.moveTo(trX - 102, y + 34);
    ctx.quadraticCurveTo(trX - 82, y + 24, trX - 66, y + 30);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.restore();
}

/**
 * 绘制草堂四档学科等级胶囊（优=翠绿 / 良=晴空蓝 / 合格=暖阳橙 / 待合格=柔和珊瑚红）
 */
export function drawCaotangGradePillCanvas(
  ctx: CanvasRenderingContext2D,
  rightX: number,
  topY: number,
  grade: string,
  pillH = 26,
  minPillW = 60,
) {
  const tone = getCustomFootprintGradeTone(grade);
  const styleMap = {
    excellent: { bg: "#E8F8F0", border: "#BCEAD3", ink: "#147A4B" },
    good: { bg: "#EAF4FF", border: "#C4DFFA", ink: "#1562C2" },
    pass: { bg: "#FFF4E5", border: "#F8D8AC", ink: "#B55D08" },
    pending: { bg: "#FFF0EF", border: "#FAC9C5", ink: "#CC3D36" },
    neutral: { bg: "#F3F6FA", border: "#DFE6EE", ink: "#4E5969" },
  } as const;
  const style = styleMap[tone];

  ctx.save();
  ctx.font = `700 14px ${SANS_FONT}`;
  const textW = ctx.measureText(grade).width;
  const pillW = Math.max(minPillW, Math.ceil(textW + 24));
  const pillX = rightX - pillW;

  roundedRectPath(ctx, pillX, topY, pillW, pillH, pillH / 2);
  ctx.fillStyle = style.bg;
  ctx.fill();
  ctx.strokeStyle = style.border;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = style.ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(grade, pillX + pillW / 2, topY + pillH / 2 + 0.5);
  ctx.restore();
}

function drawFivePointStarPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, outerR: number, innerR: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/**
 * 绘制草堂学科明细同款小红花五星行：实心红星（#E84C3D 无描边）+ 红色虚线空心星（#E85D4E）
 */
export function drawRedFlowerStarRowCanvas(
  ctx: CanvasRenderingContext2D,
  rightX: number,
  centerY: number,
  filledCount: number,
  maxStars = 5,
  starDiameter = 15,
  gap = 4,
): number {
  const safeMax = Math.max(1, Math.round(maxStars));
  const safeFilled = Math.max(0, Math.min(safeMax, Math.round(filledCount)));
  const totalW = safeMax * starDiameter + (safeMax - 1) * gap;
  const startX = rightX - totalW;
  const outerR = starDiameter / 2;
  const innerR = outerR * 0.44;

  ctx.save();
  for (let i = 0; i < safeMax; i += 1) {
    const cx = startX + i * (starDiameter + gap) + outerR;
    drawFivePointStarPath(ctx, cx, centerY, outerR, innerR);
    if (i < safeFilled) {
      ctx.fillStyle = "#E84C3D";
      ctx.fill();
    } else {
      ctx.fillStyle = "rgba(232, 76, 61, 0.04)";
      ctx.fill();
      ctx.strokeStyle = "#E85D4E";
      ctx.lineWidth = 1.15;
      ctx.setLineDash([2.2, 1.8]);
      ctx.lineJoin = "round";
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  ctx.restore();
  return totalW;
}

export interface CaotangCoverCanvasOptions {
  pageW: number;
  pageH: number;
  title: string;
  termLabel: string;
  studentName: string;
  classLabel: string;
  bodyStats?: {
    heightCm: string;
    weightKg: string;
    leftVision: string;
    rightVision: string;
  };
  coverBgImg: HTMLImageElement | null;
  mascotImg: HTMLImageElement | null;
  uploadedPhotoImg: HTMLImageElement | null;
}

/**
 * 绘制草堂小学定制版 A4 封面（1:1 对齐手机端《成长足迹》水彩绘本封面）：
 * - 全幅绘本水彩底图（蓝天白云纸飞机 + 春草野花坡）
 * - 居中大主标题「成长足迹」+ 翠绿波浪线 + 学年度（不显示校名）
 * - 中央柔绿光环与虚线圆环托起草堂吉祥物（若家长上传了照片则展示圆角拍立得相片 + 胶带）
 * - 底部手账虚线 + 小脚印分隔线 + 姓名/班级 + 四列体格信息（身高 / 体重 / 左眼视力 / 右眼视力）
 */
export function drawCaotangCoverCanvas(
  ctx: CanvasRenderingContext2D,
  opts: CaotangCoverCanvasOptions,
) {
  const {
    pageW,
    pageH,
    title,
    termLabel,
    studentName,
    classLabel,
    bodyStats,
    coverBgImg,
    mascotImg,
    uploadedPhotoImg,
  } = opts;

  // 1. 铺满绘本水彩背景（按 cover 模式居中底部对齐，保持原始比例绝不拉伸变形）
  ctx.fillStyle = "#F7FCF9";
  ctx.fillRect(0, 0, pageW, pageH);
  if (coverBgImg && coverBgImg.width > 0 && coverBgImg.height > 0) {
    const scale = Math.max(pageW / coverBgImg.width, pageH / coverBgImg.height);
    const drawW = coverBgImg.width * scale;
    const drawH = coverBgImg.height * scale;
    const drawX = (pageW - drawW) / 2;
    const drawY = pageH - drawH;
    ctx.drawImage(coverBgImg, drawX, drawY, drawW, drawH);
  }

  const centerX = pageW / 2;

  // 2. 顶部居中书名「成长足迹」+ 手绘翠绿波浪线 + 学年度
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.font = `800 62px ${SANS_FONT}`;
  ctx.fillStyle = "#184F37";
  ctx.fillText(title || "成长足迹", centerX, 118);

  // 翠绿手绘波浪线
  ctx.strokeStyle = "rgba(70, 184, 126, 0.82)";
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(centerX - 66, 196);
  ctx.bezierCurveTo(centerX - 42, 186, centerX - 18, 204, centerX, 194);
  ctx.bezierCurveTo(centerX + 18, 184, centerX + 42, 204, centerX + 66, 194);
  ctx.stroke();

  // 学年度副标题
  ctx.font = `600 20px ${SANS_FONT}`;
  ctx.fillStyle = "#486B5A";
  ctx.fillText(termLabel || "2026-2027 学年度上期", centerX, 218);
  ctx.restore();

  // 3. 中央视觉焦点：默认吉祥物（柔绿光环 + 虚线圆环）；若家长上传个人照片则渲染拍立得相片
  const stageCenterY = 516;
  if (uploadedPhotoImg && uploadedPhotoImg.width > 0 && uploadedPhotoImg.height > 0) {
    const frameW = 308;
    const frameH = 342;
    const fx = centerX - frameW / 2;
    const fy = stageCenterY - frameH / 2;

    ctx.save();
    ctx.shadowColor = "rgba(24, 79, 55, 0.14)";
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 10;
    roundedRectPath(ctx, fx, fy, frameW, frameH, 22);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.restore();

    const innerPad = 14;
    const photoW = frameW - innerPad * 2;
    const photoH = frameH - innerPad * 2;
    const px = fx + innerPad;
    const py = fy + innerPad;
    const photoScale = Math.max(photoW / uploadedPhotoImg.width, photoH / uploadedPhotoImg.height);
    const dw = uploadedPhotoImg.width * photoScale;
    const dh = uploadedPhotoImg.height * photoScale;

    ctx.save();
    roundedRectPath(ctx, px, py, photoW, photoH, 14);
    ctx.clip();
    ctx.drawImage(uploadedPhotoImg, px + (photoW - dw) / 2, py + (photoH - dh) / 2, dw, dh);
    ctx.restore();

    // 顶部轻透手账胶带
    ctx.save();
    ctx.translate(centerX, fy + 2);
    ctx.rotate(-0.04);
    roundedRectPath(ctx, -44, -12, 88, 22, 4);
    ctx.fillStyle = "rgba(116, 206, 158, 0.42)";
    ctx.fill();
    ctx.restore();
  } else {
    drawRadialHalo(ctx, centerX, stageCenterY, 206, "rgba(110, 216, 160, 0.24)");
    ctx.save();
    ctx.strokeStyle = "rgba(70, 184, 126, 0.42)";
    ctx.lineWidth = 2.2;
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.arc(centerX, stageCenterY, 174, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    if (mascotImg && mascotImg.width > 0 && mascotImg.height > 0) {
      const box = 336;
      const mScale = Math.min(box / mascotImg.width, box / mascotImg.height);
      const dw = mascotImg.width * mScale;
      const dh = mascotImg.height * mScale;
      ctx.drawImage(mascotImg, centerX - dw / 2, stageCenterY - dh / 2, dw, dh);
    }
  }

  // 4. 底部扉页落款：手账虚线 + 一对小脚印点题《成长足迹》
  const dividerY = 768;
  ctx.save();
  ctx.strokeStyle = "rgba(76, 170, 122, 0.42)";
  ctx.lineWidth = 1.6;
  ctx.setLineDash([5, 6]);
  ctx.beginPath();
  ctx.moveTo(96, dividerY);
  ctx.lineTo(centerX - 44, dividerY);
  ctx.moveTo(centerX + 44, dividerY);
  ctx.lineTo(pageW - 96, dividerY);
  ctx.stroke();
  ctx.setLineDash([]);

  // 一对小脚印
  const drawFootprint = (fx: number, fy: number, rot: number, color: string) => {
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(rot);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, 4, 5.2, 7.2, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const [tx, ty, tr] of [
      [-5, -5.5, 1.9],
      [0, -7, 1.8],
      [4.8, -5.2, 1.6],
    ] as const) {
      ctx.beginPath();
      ctx.arc(tx, ty, tr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };
  drawFootprint(centerX - 14, dividerY + 1, -0.24, "rgba(90, 180, 126, 0.78)");
  drawFootprint(centerX + 14, dividerY - 3, 0.24, "rgba(232, 158, 60, 0.72)");

  // 5. 学生姓名 + 班级
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.font = `700 42px ${SANS_FONT}`;
  ctx.fillStyle = "#184F37";
  ctx.fillText(studentName, centerX, dividerY + 26);

  ctx.font = `600 19px ${SANS_FONT}`;
  ctx.fillStyle = "#486B5A";
  ctx.fillText(classLabel, centerX, dividerY + 80);

  // 6. 四列体格信息（身高 / 体重 / 左眼视力 / 右眼视力）
  if (bodyStats) {
    const vitalsX = 88;
    const vitalsY = dividerY + 126;
    const vitalsW = pageW - vitalsX * 2;
    const vitalsH = 84;

    roundedRectPath(ctx, vitalsX, vitalsY, vitalsW, vitalsH, 16);
    ctx.fillStyle = "rgba(255, 255, 255, 0.86)";
    ctx.fill();
    ctx.strokeStyle = "rgba(198, 232, 214, 0.9)";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    const items = [
      { label: "身高", value: bodyStats.heightCm, unit: "cm" },
      { label: "体重", value: bodyStats.weightKg, unit: "kg" },
      { label: "左眼视力", value: bodyStats.leftVision, unit: "" },
      { label: "右眼视力", value: bodyStats.rightVision, unit: "" },
    ];
    const colW = vitalsW / items.length;
    items.forEach((item, idx) => {
      const colCenterX = vitalsX + colW * idx + colW / 2;
      if (idx > 0) {
        ctx.strokeStyle = "rgba(216, 234, 224, 0.9)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(vitalsX + colW * idx, vitalsY + 18);
        ctx.lineTo(vitalsX + colW * idx, vitalsY + vitalsH - 18);
        ctx.stroke();
      }
      ctx.font = `500 13.5px ${SANS_FONT}`;
      ctx.fillStyle = "#5A7567";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(item.label, colCenterX, vitalsY + 16);

      ctx.font = `700 22px ${SANS_FONT}`;
      ctx.fillStyle = "#184F37";
      const valText = item.unit ? `${item.value} ${item.unit}` : item.value;
      ctx.fillText(valText, colCenterX, vitalsY + 42);
    });
  }

  ctx.restore();
}
