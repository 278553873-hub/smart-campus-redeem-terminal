import React, { useId, useState } from 'react';
import { resolvePrimaryIndicatorDescription } from '../../shared/primaryIndicatorDescriptions';
import {
  teacherMobileSunlitAccentPalettes,
  teacherMobileSunlitGoldPalette,
} from '../styles/teacherMobileTokens';

const RADAR_PALETTES = {
  /** 默认无压力晴空澄蓝靶盘：学期结束（晴空宝蓝粗实线+实心点）vs 学期开始（晨光暖金虚线+空心白底点），冷暖虚实一目了然 */
  sky: {
    ringFills: [
      'rgba(45, 146, 240, 0.078)',
      'rgba(45, 146, 240, 0.088)',
      'rgba(45, 146, 240, 0.098)',
      'rgba(45, 146, 240, 0.112)',
      'rgba(45, 146, 240, 0.128)',
    ],
    outerRingStroke: 'rgba(36, 134, 232, 0.16)',
    spoke: 'rgba(23, 110, 209, 0.30)',
    axisText: teacherMobileSunlitGoldPalette.neutral[900],
    startLine: '#DF9600',
    startCasing: 'rgba(255, 255, 255, 0.86)',
    endGradStart: 'rgba(21, 101, 192, 0.24)',
    endGradEnd: 'rgba(36, 134, 232, 0.14)',
    endStroke: '#1565C0',
    endHalo: 'rgba(21, 101, 192, 0.22)',
    endNodeRing: '#FFFFFF',
  },
  /** 校本绿系（清晰 5 层生机绿阶梯靶盘：翠绿实线期末 vs 晨光暖金虚线期初） */
  green: {
    ringFills: [
      'rgba(34, 168, 107, 0.072)',
      'rgba(34, 168, 107, 0.082)',
      'rgba(34, 168, 107, 0.094)',
      'rgba(34, 168, 107, 0.108)',
      'rgba(34, 168, 107, 0.124)',
    ],
    outerRingStroke: 'rgba(23, 135, 83, 0.16)',
    spoke: 'rgba(23, 135, 83, 0.28)',
    axisText: teacherMobileSunlitGoldPalette.neutral[900],
    startLine: '#DF9600',
    startCasing: 'rgba(255, 255, 255, 0.86)',
    endGradStart: 'rgba(23, 135, 83, 0.24)',
    endGradEnd: 'rgba(34, 168, 107, 0.14)',
    endStroke: '#15804D',
    endHalo: 'rgba(21, 128, 77, 0.22)',
    endNodeRing: '#FFFFFF',
  },
  /** 兼容显式传入 gold 的校本场景：统一采用晴空澄蓝靶盘与鲜明冷暖对比 */
  gold: {
    ringFills: [
      'rgba(45, 146, 240, 0.078)',
      'rgba(45, 146, 240, 0.088)',
      'rgba(45, 146, 240, 0.098)',
      'rgba(45, 146, 240, 0.112)',
      'rgba(45, 146, 240, 0.128)',
    ],
    outerRingStroke: 'rgba(36, 134, 232, 0.16)',
    spoke: 'rgba(23, 110, 209, 0.30)',
    axisText: teacherMobileSunlitGoldPalette.neutral[900],
    startLine: '#DF9600',
    startCasing: 'rgba(255, 255, 255, 0.86)',
    endGradStart: 'rgba(21, 101, 192, 0.24)',
    endGradEnd: 'rgba(36, 134, 232, 0.14)',
    endStroke: '#1565C0',
    endHalo: 'rgba(21, 101, 192, 0.22)',
    endNodeRing: '#FFFFFF',
  },
} as const;

interface PillColorStyle {
  bg: string;
  border: string;
  text: string;
}

/** 各育人维度通俗标签专属配色（严格遵循 8 色无红清透分类板，彻底移除红色标签，温和无压力） */
const INDICATOR_DESCRIPTION_PILL_STYLES: Readonly<Record<string, PillColorStyle>> = {
  德育: { bg: '#EBF5FF', border: '#B8DCFF', text: '#145AB0' },
  智育: { bg: '#EEF2FF', border: '#C7D4FE', text: '#3552C4' },
  体育: { bg: '#E8F8F0', border: '#AEE4C8', text: '#13794B' },
  美育: { bg: '#F3EEFF', border: '#D5C4FA', text: '#633EC2' },
  劳育: { bg: '#FFF9E2', border: '#F2DC8C', text: '#8F5800' },
  群育: { bg: '#E6F8FC', border: '#A7E3F2', text: '#0A728F' },
  心育: { bg: '#E7F8F4', border: '#A8E4D7', text: '#0F6E5D' },
};

/** 自定义校本备注（如 8 个字说明）按维度序号依次取用的 8 色无红清透色板；第 9 项起使用晴空冷灰 */
const ORDERED_CALM_PILL_PALETTE: readonly PillColorStyle[] = [
  { bg: '#EBF5FF', border: '#B8DCFF', text: '#145AB0' }, // 1 晴空柔蓝
  { bg: '#EEF2FF', border: '#C7D4FE', text: '#3552C4' }, // 2 星云靛蓝
  { bg: '#E8F8F0', border: '#AEE4C8', text: '#13794B' }, // 3 玉翠春绿
  { bg: '#F3EEFF', border: '#D5C4FA', text: '#633EC2' }, // 4 丁香柔紫
  { bg: '#FFF9E2', border: '#F2DC8C', text: '#8F5800' }, // 5 晨光柔金
  { bg: '#E6F8FC', border: '#A7E3F2', text: '#0A728F' }, // 6 海风清青
  { bg: '#E7F8F4', border: '#A8E4D7', text: '#0F6E5D' }, // 7 青岚薄荷
  { bg: '#EDF4FC', border: '#C3D9F0', text: '#2B5B84' }, // 8 雾蓝晴灰
];

const NEUTRAL_OVERFLOW_PILL_STYLE: PillColorStyle = {
  bg: '#F1F5F9',
  border: '#D8E1EB',
  text: '#4D5661',
};

function resolveDescriptionPillStyle(description: string, index: number): PillColorStyle {
  if (INDICATOR_DESCRIPTION_PILL_STYLES[description]) {
    return INDICATOR_DESCRIPTION_PILL_STYLES[description];
  }
  if (index >= 8) {
    return NEUTRAL_OVERFLOW_PILL_STYLE;
  }
  return ORDERED_CALM_PILL_PALETTE[index % ORDERED_CALM_PILL_PALETTE.length];
}

/**
 * 将长文本均衡拆分为最多 2 行：
 * - 指标名称：≤5 字单行（完美呈现 4 字指标名），6~10 字均衡折为 2 行；
 * - 指标备注：≤4 字单行胶囊，5~10 字（如 8 字备注）均衡折为 4+4 双行圆角胶囊，避免超宽冲出画布。
 */
function splitBalancedLines(text: string, singleLineMax: number, maxTotalChars = 10): string[] {
  const chars = Array.from(text.trim());
  if (chars.length === 0) return [];
  if (chars.length <= singleLineMax) {
    return [chars.join('')];
  }
  const clipped = chars.length > maxTotalChars
    ? [...chars.slice(0, maxTotalChars - 1), '…']
    : chars;
  const mid = Math.ceil(clipped.length / 2);
  return [clipped.slice(0, mid).join(''), clipped.slice(mid).join('')];
}

function estimateLinePixelWidth(line: string, charWidth: number): number {
  let units = 0;
  for (const ch of Array.from(line)) {
    units += /[\u0020-\u007e]/.test(ch) ? 0.58 : 1;
  }
  return units * charWidth;
}

export interface DimensionData {
  label: string;
  score: number;
  /** 后台配置的一级指标通俗描述（如 德育 / 智育，或最多 8~10 字的校本指标说明） */
  description?: string;
}

interface FiveEducationRadarSimpleProps {
  dimensions: DimensionData[];
  startDimensions?: DimensionData[]; // 期初数据
  /** 主题配色：默认 sky（无压力晴空澄蓝 + 青岚玉翠），校本绿系可传 green */
  accentPalette?: keyof typeof RADAR_PALETTES;
  /** 是否在维度名称下方展示每一育的通俗标签解释，默认 true */
  showDescription?: boolean;
}

const FiveEducationRadarSimple: React.FC<FiveEducationRadarSimpleProps> = ({
  dimensions,
  startDimensions,
  accentPalette = 'sky',
  showDescription = true,
}) => {
  const RADAR_PALETTE = RADAR_PALETTES[accentPalette] ?? RADAR_PALETTES.sky;
  const gradientId = `radar-end-grad-${useId().replace(/:/g, '')}`;

  const total = Math.max(3, dimensions.length);
  const vbWidth = 340;
  const spokeOvershoot = 0;

  // 1. 预先解析每个顶点的标题行与备注胶囊尺寸（兼容 4+ 字指标名与 8 字双行备注）
  const preparedMetrics = dimensions.map((item, idx) => {
    const description = showDescription
      ? resolvePrimaryIndicatorDescription(item.label, item.description)
      : undefined;
    const pillStyle = description ? resolveDescriptionPillStyle(description, idx) : null;
    const titleLines = splitBalancedLines(item.label, 5, 10);
    const titleFontSize = titleLines.length > 1 ? 12 : 13;
    const titleLineHeight = titleLines.length > 1 ? 14.5 : 16;
    const titleWidth = Math.max(...titleLines.map(line => estimateLinePixelWidth(line, titleFontSize)), 26);
    const titleHeight = titleLines.length * titleLineHeight;

    const descLines = description ? splitBalancedLines(description, 4, 10) : [];
    const descFontSize = descLines.length > 1 ? 10.5 : 11;
    const descLineHeight = descLines.length > 1 ? 12.5 : 14;
    const maxDescTextWidth = descLines.length > 0
      ? Math.max(...descLines.map(line => estimateLinePixelWidth(line, descFontSize)))
      : 0;
    const pillWidth = descLines.length > 0
      ? Math.max(38, Math.ceil(maxDescTextWidth + 14))
      : 0;
    const pillHeight = descLines.length > 1 ? 30 : descLines.length === 1 ? 19 : 0;
    const pillRx = descLines.length > 1 ? 8.5 : pillHeight / 2;
    const gapBetween = descLines.length > 0 ? 3 : 0;
    const blockWidth = Math.max(titleWidth, pillWidth);
    const blockHeight = titleHeight + gapBetween + pillHeight;

    return {
      item,
      description,
      pillStyle,
      titleLines,
      titleFontSize,
      titleLineHeight,
      titleWidth,
      titleHeight,
      descLines,
      descFontSize,
      descLineHeight,
      pillWidth,
      pillHeight,
      pillRx,
      gapBetween,
      blockWidth,
      blockHeight,
    };
  });

  // 按维度边数自适应基准画布与半径：默认 5 维短标签严格保持 340x326 与 radius: 126 紧凑大画布
  const baseGeometry = total === 5
    ? { vbHeight: 326, cx: 170, cy: 176, radius: 126 }
    : total === 4
      ? { vbHeight: 316, cx: 170, cy: 158, radius: 104 }
      : total === 3
        ? { vbHeight: 294, cx: 170, cy: 174, radius: 122 }
        : { vbHeight: 332, cx: 170, cy: 166, radius: 116 };

  const hasMultiLineOrWideLabels = preparedMetrics.some(
    m => m.titleLines.length > 1 || m.descLines.length > 1 || m.blockWidth > 56,
  );

  // 若侧边维度带有较宽的 4+ 字名称或 8 字双行胶囊，动态微调有效半径防止侧边越界
  let effectiveRadius = baseGeometry.radius;
  if (hasMultiLineOrWideLabels) {
    preparedMetrics.forEach((m, idx) => {
      const angle = (Math.PI * 2 * idx) / total - Math.PI / 2;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const isTopOrBottom = sin < -0.75 || sin > 0.55;
      const isPentagonShoulder = total === 5 && sin < 0 && sin >= -0.75;
      if (!isTopOrBottom && !isPentagonShoulder && Math.abs(cos) > 0.35) {
        const availableForRadius = (vbWidth / 2 - 11 - m.blockWidth - 4) / Math.abs(cos);
        effectiveRadius = Math.min(effectiveRadius, Math.floor(availableForRadius));
      }
    });
    effectiveRadius = Math.max(82, effectiveRadius);
  }

  /** 根据给定圆心 cy 与有效半径，计算某顶点标注块的精确几何包围盒（零遮挡、水平安全夹紧） */
  const computeNodeBox = (index: number, centerY: number, rad: number) => {
    const m = preparedMetrics[index];
    const angle = (Math.PI * 2 * index) / total - Math.PI / 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const vx = baseGeometry.cx + rad * cos;
    const vy = centerY + rad * sin;
    const halfW = m.blockWidth / 2;
    const clampCenterX = (rawX: number) =>
      Math.max(halfW + 3, Math.min(vbWidth - halfW - 3, rawX));

    // 1. 正上方或近顶部顶点
    if (sin < -0.75) {
      const nudgeX = Math.abs(cos) > 0.18 ? (cos > 0 ? 6 : -6) : 0;
      const centerX = clampCenterX(vx + nudgeX);
      const bottomY = vy - 9.5;
      const topY = bottomY - m.blockHeight;
      return { anchor: 'middle' as const, anchorX: centerX, centerX, topY, bottomY };
    }

    // 2. 底部顶点（含五边形左下/右下与多边形下方）
    if (sin > 0.55) {
      const nudgeX = Math.abs(cos) > 0.2 ? (cos > 0 ? 6 : -6) : 0;
      const centerX = clampCenterX(vx + nudgeX);
      const topY = vy + 10.5;
      const bottomY = topY + m.blockHeight;
      return { anchor: 'middle' as const, anchorX: centerX, centerX, topY, bottomY };
    }

    // 3. 五边形左上 / 右上斜肩顶点：置于斜肩上方空白区并向画布安全边界夹紧，兼容 4字名称+8~10字双行备注
    if (total === 5 && sin < 0) {
      const rawX = cos > 0 ? vx + 18 : vx - 18;
      const centerX = clampCenterX(rawX);
      const extraLift = m.blockWidth > 62 ? Math.ceil((m.blockWidth - 62) * 0.85) : 0;
      const bottomY = vy - 9.5 - extraLift;
      const topY = bottomY - m.blockHeight;
      return { anchor: 'middle' as const, anchorX: centerX, centerX, topY, bottomY };
    }

    // 4. 右侧水平展开顶点
    if (cos > 0) {
      const leftX = Math.min(vx + 11, vbWidth - m.blockWidth - 3);
      const centerX = leftX + halfW;
      const topY = vy - m.blockHeight / 2;
      const bottomY = topY + m.blockHeight;
      return { anchor: 'start' as const, anchorX: leftX, centerX, topY, bottomY };
    }

    // 5. 左侧水平展开顶点
    const rightX = Math.max(vx - 11, m.blockWidth + 3);
    const centerX = rightX - halfW;
    const topY = vy - m.blockHeight / 2;
    const bottomY = topY + m.blockHeight;
    return { anchor: 'end' as const, anchorX: rightX, centerX, topY, bottomY };
  };

  let cx = baseGeometry.cx;
  let cy = baseGeometry.cy;
  let vbHeight = baseGeometry.vbHeight;
  const radius = effectiveRadius;

  if (hasMultiLineOrWideLabels) {
    const trialBoxes = preparedMetrics.map((_, idx) => computeNodeBox(idx, baseGeometry.cy, radius));
    const minTop = Math.min(...trialBoxes.map(b => b.topY), baseGeometry.cy - radius - spokeOvershoot);
    const maxBottom = Math.max(...trialBoxes.map(b => b.bottomY), baseGeometry.cy + radius + spokeOvershoot);
    const shiftY = minTop < 4 ? Math.ceil(4 - minTop) : 0;
    cy = baseGeometry.cy + shiftY;
    vbHeight = Math.max(baseGeometry.vbHeight, Math.ceil(maxBottom + shiftY + 4));
  }

  const ringCount = RADAR_PALETTE.ringFills.length;
  const [showEnd, setShowEnd] = useState(true);
  const [showStart, setShowStart] = useState(true);

  // 自适应刻度归一化：标准 [0,100] 分值保持原百分制；遇到负分（如 -114）或超 100 分时平滑映射至安全半径，不刺穿靶盘
  const allScores = [
    ...dimensions.map(d => d.score),
    ...(startDimensions ? startDimensions.map(d => d.score) : []),
  ].filter(v => Number.isFinite(v));
  const minRawScore = allScores.length > 0 ? Math.min(...allScores) : 0;
  const maxRawScore = allScores.length > 0 ? Math.max(...allScores) : 100;
  const hasExtremeScores = minRawScore < 0 || maxRawScore > 100;

  const normalizeScoreRatio = (value: number): number => {
    const safeVal = Number.isFinite(value) ? value : 0;
    if (!hasExtremeScores) {
      return Math.max(15, Math.min(100, safeVal)) / 100;
    }
    const floor = Math.min(0, minRawScore);
    const ceiling = Math.max(100, maxRawScore);
    const span = Math.max(1, ceiling - floor);
    const t = (safeVal - floor) / span;
    return 0.14 + Math.max(0, Math.min(1, t)) * 0.82;
  };

  const getCoordinates = (value: number, index: number, count: number) => {
    const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
    const r = normalizeScoreRatio(value) * radius;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  };

  const getSpokeEnd = (index: number, count: number) => {
    const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
    const r = radius + spokeOvershoot;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  };

  const generatePoints = (data: DimensionData[]) =>
    data
      .map((item, idx) => {
        const coords = getCoordinates(item.score, idx, data.length);
        return `${coords.x.toFixed(1)},${coords.y.toFixed(1)}`;
      })
      .join(' ');

  const endPoints = generatePoints(dimensions);
  const startPoints = startDimensions ? generatePoints(startDimensions) : '';

  return (
    <div className="flex flex-col items-center justify-center relative w-[calc(100%+16px)] -mx-2">
      <svg
        viewBox={`0 0 ${vbWidth} ${vbHeight}`}
        className="w-full max-w-[356px] h-auto overflow-visible block select-none"
        role="img"
        aria-label="发展雷达图"
      >
        <defs>
          <radialGradient id={gradientId} cx="50%" cy="50%" r="58%">
            <stop offset="0%" stopColor={RADAR_PALETTE.endGradStart} />
            <stop offset="100%" stopColor={RADAR_PALETTE.endGradEnd} />
          </radialGradient>
        </defs>

        {/* 1. 纯白托底圆 + 5 层等距清晰阶梯同心圆柔光靶盘（由浅入深一环一阶清晰可辨） */}
        <circle cx={cx} cy={cy} r={radius} fill="#FFFFFF" />
        {RADAR_PALETTE.ringFills.map((fill, i) => {
          const ringRadius = radius * ((ringCount - i) / ringCount);
          return (
            <circle
              key={`halo-ring-${i}`}
              cx={cx}
              cy={cy}
              r={ringRadius}
              fill={fill}
              stroke={i === 0 ? RADAR_PALETTE.outerRingStroke : undefined}
              strokeWidth={i === 0 ? '0.8' : undefined}
            />
          );
        })}

        {/* 2. 放射轴线（严格止于最外层圆环边界，不超出圆环） */}
        {dimensions.map((_, i) => {
          const end = getSpokeEnd(i, dimensions.length);
          return (
            <line
              key={`spoke-${i}`}
              x1={cx}
              y1={cy}
              x2={end.x}
              y2={end.y}
              stroke={RADAR_PALETTE.spoke}
              strokeWidth="1"
              strokeLinecap="butt"
            />
          );
        })}

        {/* 3. 学期开始数据层（纯白护城河衬底 + 晨光暖金清晰虚线 + 白心金边空心圆环节点，与期末宝蓝实线形成鲜明冷暖虚实对比） */}
        {startDimensions && showStart && (
          <g className="transition-opacity duration-300">
            <polygon
              points={startPoints}
              fill="none"
              stroke={RADAR_PALETTE.startCasing}
              strokeWidth="3.6"
              strokeDasharray="5.5 3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <polygon
              points={startPoints}
              fill="none"
              stroke={RADAR_PALETTE.startLine}
              strokeWidth="2"
              strokeDasharray="5.5 3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {startDimensions.map((s, i) => {
              const coords = getCoordinates(s.score, i, startDimensions.length);
              return (
                <circle
                  key={`start-node-${i}`}
                  cx={coords.x}
                  cy={coords.y}
                  r="3.2"
                  fill="#FFFFFF"
                  stroke={RADAR_PALETTE.startLine}
                  strokeWidth="1.9"
                />
              );
            })}
          </g>
        )}

        {/* 4. 学期结束主数据层（清透宝蓝渐变面积 + 3px 饱满粗实线 + 大号实心宝蓝配纯白隔离外圈锚点） */}
        {showEnd && (
          <g className="transition-opacity duration-300">
            <polygon
              points={endPoints}
              fill={`url(#${gradientId})`}
              stroke={RADAR_PALETTE.endStroke}
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {dimensions.map((s, i) => {
              const coords = getCoordinates(s.score, i, dimensions.length);
              return (
                <g key={`end-node-${i}`}>
                  <circle
                    cx={coords.x}
                    cy={coords.y}
                    r="7.4"
                    fill={RADAR_PALETTE.endHalo}
                  />
                  <circle
                    cx={coords.x}
                    cy={coords.y}
                    r="4.6"
                    fill={RADAR_PALETTE.endStroke}
                    stroke={RADAR_PALETTE.endNodeRing}
                    strokeWidth="2.3"
                  />
                </g>
              );
            })}
          </g>
        )}

        {/* 5. 顶点指标名（兼容 4+ 字）+ 通俗育人备注胶囊（兼容 8 字自动双行圆角胶囊，全程无红清透配色） */}
        {preparedMetrics.map((m, i) => {
          const box = computeNodeBox(i, cy, radius);
          const pillX = box.anchor === 'middle'
            ? box.centerX - m.pillWidth / 2
            : box.anchor === 'start'
              ? box.anchorX
              : box.anchorX - m.pillWidth;
          const pillTopY = box.topY + m.titleHeight + m.gapBetween;
          const pillCenterX = pillX + m.pillWidth / 2;

          return (
            <g key={`${m.item.label}-${i}`}>
              {m.titleLines.map((line, lineIdx) => {
                const lineY = box.topY + m.titleLineHeight * (lineIdx + 0.5);
                return (
                  <text
                    key={`title-${lineIdx}`}
                    x={box.anchorX}
                    y={lineY}
                    textAnchor={box.anchor}
                    dominantBaseline="middle"
                    fill={RADAR_PALETTE.axisText}
                    fontSize={m.titleFontSize}
                    fontWeight="700"
                  >
                    {line}
                  </text>
                );
              })}

              {m.descLines.length > 0 && m.pillStyle && (
                <g>
                  <rect
                    x={pillX}
                    y={pillTopY}
                    width={m.pillWidth}
                    height={m.pillHeight}
                    rx={m.pillRx}
                    fill={m.pillStyle.bg}
                    stroke={m.pillStyle.border}
                    strokeWidth="1"
                  />
                  {m.descLines.map((dLine, dIdx) => {
                    const totalTextH = m.descLines.length * m.descLineHeight;
                    const textStartY = pillTopY + (m.pillHeight - totalTextH) / 2;
                    const dLineY = textStartY + m.descLineHeight * (dIdx + 0.5) + 0.4;
                    return (
                      <text
                        key={`desc-${dIdx}`}
                        x={pillCenterX}
                        y={dLineY}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fill={m.pillStyle!.text}
                        fontSize={m.descFontSize}
                        fontWeight="700"
                      >
                        {dLine}
                      </text>
                    );
                  })}
                </g>
              )}
            </g>
          );
        })}
      </svg>

      {/* 紧致图例区（实线+实心蓝点 vs 虚线+空心金点，一眼区分学期结束与学期开始） */}
      <div className="flex items-center justify-center gap-6 mt-1.5">
        <button
          type="button"
          aria-pressed={showEnd}
          onClick={() => setShowEnd(!showEnd)}
          className={`flex items-center gap-1.5 py-1 transition-opacity ${!showEnd ? 'opacity-30 grayscale' : 'opacity-100 hover:opacity-80'}`}
        >
          <span className="relative inline-flex w-5 h-3 items-center justify-center">
            <span className="w-full h-[2.5px] rounded-full" style={{ backgroundColor: RADAR_PALETTE.endStroke }} />
            <span
              className="absolute w-2.5 h-2.5 rounded-full border-[1.5px]"
              style={{ backgroundColor: RADAR_PALETTE.endStroke, borderColor: '#FFFFFF' }}
            />
          </span>
          <span className="text-[12px] font-semibold text-[var(--tm-text-primary,#262D34)]">学期结束</span>
        </button>

        {startDimensions && (
          <button
            type="button"
            aria-pressed={showStart}
            onClick={() => setShowStart(!showStart)}
            className={`flex items-center gap-1.5 py-1 transition-opacity ${!showStart ? 'opacity-30 grayscale' : 'opacity-100 hover:opacity-80'}`}
          >
            <span className="relative inline-flex w-5 h-3 items-center justify-center">
              <span className="w-full h-0 border-t-[2px] border-dashed" style={{ borderColor: RADAR_PALETTE.startLine }} />
              <span
                className="absolute w-2 h-2 rounded-full border-[1.6px] bg-white"
                style={{ borderColor: RADAR_PALETTE.startLine }}
              />
            </span>
            <span className="text-[12px] font-medium text-[var(--tm-text-secondary,#646E7A)]">学期开始</span>
          </button>
        )}
      </div>
    </div>
  );
};

export default FiveEducationRadarSimple;
