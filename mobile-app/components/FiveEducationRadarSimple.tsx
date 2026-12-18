import React, { useId, useState } from 'react';
import { resolvePrimaryIndicatorDescription } from '../../shared/primaryIndicatorDescriptions';
import {
  teacherMobileSunlitAccentPalettes,
  teacherMobileSunlitGoldPalette,
} from '../styles/teacherMobileTokens';

const RADAR_PALETTES = {
  gold: {
    surfaceOuter: '#F8FAFC',
    surfaceInner: '#FFFFFF',
    gridOuter: '#DCE4EE',
    gridInner: '#E5ECF4',
    spoke: '#E7EEF5',
    axisText: '#1F2937',
    descBg: '#F1F5F9',
    descBorder: '#E3EAF2',
    descText: '#4B5868',
    avgLine: teacherMobileSunlitGoldPalette.neutral[500],
    startLine: teacherMobileSunlitAccentPalettes.sky[500],
    startFill: 'rgba(59, 158, 245, 0.08)',
    endGradStart: 'rgba(255, 206, 38, 0.36)',
    endGradEnd: 'rgba(255, 206, 38, 0.13)',
    endStroke: teacherMobileSunlitGoldPalette.gold[600],
    endHalo: 'rgba(242, 184, 7, 0.22)',
    endDotFill: '#FFFFFF',
    endDotLegend: teacherMobileSunlitGoldPalette.gold[400],
  },
  green: {
    surfaceOuter: '#F8FAFC',
    surfaceInner: '#FFFFFF',
    gridOuter: '#DCE4EE',
    gridInner: '#E5ECF4',
    spoke: '#E7EEF5',
    axisText: '#1F2937',
    descBg: '#EEF7F2',
    descBorder: '#D5EDE0',
    descText: '#2A6B4D',
    avgLine: teacherMobileSunlitGoldPalette.neutral[500],
    startLine: teacherMobileSunlitAccentPalettes.sky[500],
    startFill: 'rgba(59, 158, 245, 0.08)',
    endGradStart: 'rgba(38, 178, 114, 0.30)',
    endGradEnd: 'rgba(38, 178, 114, 0.10)',
    endStroke: '#22A86B',
    endHalo: 'rgba(34, 168, 107, 0.20)',
    endDotFill: '#FFFFFF',
    endDotLegend: '#24B474',
  },
} as const;

/** 各育人维度通俗标签专属配色（鲜明易辨、白底高对比、色彩和谐不发脏） */
const INDICATOR_DESCRIPTION_PILL_STYLES: Readonly<Record<string, { bg: string; border: string; text: string }>> = {
  德育: { bg: '#FFF0EE', border: '#F6C0B9', text: '#C83B32' },
  智育: { bg: '#EBF4FF', border: '#B2D5FA', text: '#1765C2' },
  体育: { bg: '#E8F8F0', border: '#A9E2C4', text: '#14804A' },
  美育: { bg: '#F3EEFF', border: '#D2BFF8', text: '#6A3EC8' },
  劳育: { bg: '#FFF3DF', border: '#F6CE91', text: '#B86206' },
  群育: { bg: '#E7F8F6', border: '#A8E2DA', text: '#0F7A6E' },
};

const DEFAULT_DESCRIPTION_PILL_STYLE = {
  bg: '#FFF6DC',
  border: '#F0D37A',
  text: '#9E5D00',
} as const;

function resolveDescriptionPillStyle(description: string) {
  return INDICATOR_DESCRIPTION_PILL_STYLES[description] ?? DEFAULT_DESCRIPTION_PILL_STYLE;
}

export interface DimensionData {
  label: string;
  score: number;
  /** 后台配置的一级指标通俗描述（如 德育 / 智育 / 体育 / 美育 / 劳育） */
  description?: string;
}

interface FiveEducationRadarSimpleProps {
  dimensions: DimensionData[];
  startDimensions?: DimensionData[]; // 期初数据
  classAverageDimensions?: DimensionData[]; // 班级平均数据
  /** 主题配色：默认 gold（平台标准阳光暖金 + 晴空蓝），校本绿系可传 green */
  accentPalette?: keyof typeof RADAR_PALETTES;
  /** 是否在维度名称下方展示每一育的通俗标签解释，默认 true */
  showDescription?: boolean;
}

const FiveEducationRadarSimple: React.FC<FiveEducationRadarSimpleProps> = ({
  dimensions,
  startDimensions,
  classAverageDimensions,
  accentPalette = 'gold',
  showDescription = true,
}) => {
  const RADAR_PALETTE = RADAR_PALETTES[accentPalette];
  const gradientId = `radar-end-grad-${useId().replace(/:/g, '')}`;

  const total = Math.max(3, dimensions.length);
  const vbWidth = 340;
  // 按维度边数自适应画布与半径：5 维雷达图采用肩部贴合标注，半径放大至 126（面积较旧版 +76%），消除多余留白
  const geometry = total === 5
    ? { vbHeight: 326, cx: 170, cy: 176, radius: 126 }
    : total === 4
      ? { vbHeight: 316, cx: 170, cy: 158, radius: 104 }
      : total === 3
        ? { vbHeight: 294, cx: 170, cy: 174, radius: 122 }
        : { vbHeight: 332, cx: 170, cy: 166, radius: 116 };
  const { vbHeight, cx, cy, radius } = geometry;
  const levels = 4;

  const [showEnd, setShowEnd] = useState(true);
  const [showStart, setShowStart] = useState(true);
  const [showAvg, setShowAvg] = useState(true);

  const getCoordinates = (value: number, index: number, count: number) => {
    const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
    const r = (Math.max(value, 15) / 100) * radius;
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
  const avgPoints = classAverageDimensions ? generatePoints(classAverageDimensions) : '';

  /** 根据顶点方位精准计算双行标签（主指标名 + 通俗育人描述胶囊）的排布坐标，放大图形的同时保证零遮挡、零裁切 */
  const getLabelLayout = (index: number, label: string, description?: string) => {
    const hasDescription = Boolean(description);
    const angle = (Math.PI * 2 * index) / total - Math.PI / 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const vx = cx + radius * cos;
    const vy = cy + radius * sin;
    const estTitleWidth = label.length * 13;
    const pillWidth = description ? Math.max(38, description.length * 11.5 + 16) : 0;
    const halfMaxWidth = Math.max(estTitleWidth, pillWidth) / 2;

    // 正上方顶点
    if (sin < -0.75) {
      return {
        anchor: 'middle' as const,
        x: vx,
        titleY: hasDescription ? vy - 36 : vy - 16,
        descCenterY: vy - 18,
        pillWidth,
      };
    }

    // 底部顶点（含五边形左下/右下与偶边形正下方）
    if (sin > 0.55) {
      const nudgeX = Math.abs(cos) > 0.2 ? (cos > 0 ? 4 : -4) : 0;
      return {
        anchor: 'middle' as const,
        x: vx + nudgeX,
        titleY: vy + 18,
        descCenterY: vy + 36,
        pillWidth,
      };
    }

    // 五边形左上 / 右上顶点：顺应顶角斜肩空白区，让雷达图主体在卡片内最大化舒展
    if (total === 5 && sin < 0) {
      const targetX = cos > 0
        ? Math.min(vx + 16, vbWidth - halfMaxWidth - 4)
        : Math.max(vx - 16, halfMaxWidth + 4);
      return {
        anchor: 'middle' as const,
        x: targetX,
        titleY: hasDescription ? vy - 36 : vy - 17,
        descCenterY: vy - 18,
        pillWidth,
      };
    }

    // 右侧顶点
    if (cos > 0) {
      return {
        anchor: 'start' as const,
        x: vx + 9,
        titleY: hasDescription ? vy - 5 : vy + 1,
        descCenterY: vy + 13,
        pillWidth,
      };
    }

    // 左侧顶点
    return {
      anchor: 'end' as const,
      x: vx - 9,
      titleY: hasDescription ? vy - 5 : vy + 1,
      descCenterY: vy + 13,
      pillWidth,
    };
  };

  return (
    <div className="flex flex-col items-center justify-center relative w-[calc(100%+16px)] -mx-2">
      <svg
        viewBox={`0 0 ${vbWidth} ${vbHeight}`}
        className="w-full max-w-[356px] h-auto overflow-visible block select-none"
        role="img"
        aria-label="发展雷达图"
      >
        <defs>
          <radialGradient id={gradientId} cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor={RADAR_PALETTE.endGradStart} />
            <stop offset="100%" stopColor={RADAR_PALETTE.endGradEnd} />
          </radialGradient>
        </defs>

        {/* 1. 分层同心背景网格 */}
        {[...Array(levels)].map((_, i) => {
          const val = 100 * ((levels - i) / levels);
          const fill = i % 2 === 0 ? RADAR_PALETTE.surfaceOuter : RADAR_PALETTE.surfaceInner;
          return (
            <polygon
              key={i}
              points={dimensions
                .map((__, idx) => {
                  const c = getCoordinates(val, idx, dimensions.length);
                  return `${c.x.toFixed(1)},${c.y.toFixed(1)}`;
                })
                .join(' ')}
              fill={fill}
              stroke={i === 0 ? RADAR_PALETTE.gridOuter : RADAR_PALETTE.gridInner}
              strokeWidth={i === 0 ? '1.25' : '0.9'}
              strokeDasharray={i === 0 ? undefined : '3 3'}
            />
          );
        })}

        {/* 2. 放射轴线 */}
        {dimensions.map((_, i) => {
          const end = getCoordinates(100, i, dimensions.length);
          return (
            <line
              key={i}
              x1={cx}
              y1={cy}
              x2={end.x}
              y2={end.y}
              stroke={RADAR_PALETTE.spoke}
              strokeWidth="1"
            />
          );
        })}

        {/* 3. 班级平均数据层（仅传入时显示） */}
        {classAverageDimensions && showAvg && (
          <g>
            <polygon
              points={avgPoints}
              fill="transparent"
              stroke={RADAR_PALETTE.avgLine}
              strokeWidth="1.8"
              strokeDasharray="2.5 2.5"
              strokeLinejoin="round"
              className="opacity-65 transition-opacity duration-300"
            />
            {classAverageDimensions.map((s, i) => {
              const coords = getCoordinates(s.score, i, classAverageDimensions.length);
              return (
                <circle
                  key={i}
                  cx={coords.x}
                  cy={coords.y}
                  r="2.4"
                  fill={RADAR_PALETTE.avgLine}
                  className="opacity-65"
                />
              );
            })}
          </g>
        )}

        {/* 4. 期初评价数据层（晴空澄蓝虚线 + 极轻透底） */}
        {startDimensions && showStart && (
          <g>
            <polygon
              points={startPoints}
              fill={RADAR_PALETTE.startFill}
              stroke={RADAR_PALETTE.startLine}
              strokeWidth="1.9"
              strokeDasharray="4.5 3"
              strokeLinejoin="round"
              className="opacity-85 transition-opacity duration-300"
            />
            {startDimensions.map((s, i) => {
              const coords = getCoordinates(s.score, i, startDimensions.length);
              return (
                <circle
                  key={i}
                  cx={coords.x}
                  cy={coords.y}
                  r="2.8"
                  fill={RADAR_PALETTE.startLine}
                  className="opacity-85"
                />
              );
            })}
          </g>
        )}

        {/* 5. 期末评价数据层（柔和径向渐变填充 + 圆角折线 + 微光晕白心节点） */}
        {showEnd && (
          <g className="transition-opacity duration-300">
            <polygon
              points={endPoints}
              fill={`url(#${gradientId})`}
              stroke={RADAR_PALETTE.endStroke}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            {dimensions.map((s, i) => {
              const coords = getCoordinates(s.score, i, dimensions.length);
              return (
                <g key={i}>
                  <circle
                    cx={coords.x}
                    cy={coords.y}
                    r="6.8"
                    fill={RADAR_PALETTE.endHalo}
                  />
                  <circle
                    cx={coords.x}
                    cy={coords.y}
                    r="4.2"
                    fill={RADAR_PALETTE.endDotFill}
                    stroke={RADAR_PALETTE.endStroke}
                    strokeWidth="2.2"
                  />
                </g>
              );
            })}
          </g>
        )}

        {/* 6. 顶点指标名 + 可选的通俗育人描述（德/智/体/美/劳/群各配专属鲜明色标） */}
        {dimensions.map((item, i) => {
          const description = showDescription ? resolvePrimaryIndicatorDescription(item.label, item.description) : undefined;
          const pillStyle = description ? resolveDescriptionPillStyle(description) : null;
          const layout = getLabelLayout(i, item.label, description);
          const pillWidth = layout.pillWidth;
          const pillHeight = 19;
          const pillX = layout.anchor === 'middle'
            ? layout.x - pillWidth / 2
            : layout.anchor === 'start'
              ? layout.x
              : layout.x - pillWidth;
          const descTextX = pillX + pillWidth / 2;

          return (
            <g key={`${item.label}-${i}`}>
              <text
                x={layout.x}
                y={layout.titleY}
                textAnchor={layout.anchor}
                dominantBaseline="middle"
                fill={RADAR_PALETTE.axisText}
                fontSize="13"
                fontWeight="700"
              >
                {item.label}
              </text>
              {description && pillStyle && (
                <g>
                  <rect
                    x={pillX}
                    y={layout.descCenterY - pillHeight / 2}
                    width={pillWidth}
                    height={pillHeight}
                    rx={pillHeight / 2}
                    fill={pillStyle.bg}
                    stroke={pillStyle.border}
                    strokeWidth="1"
                  />
                  <text
                    x={descTextX}
                    y={layout.descCenterY + 0.5}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill={pillStyle.text}
                    fontSize="11"
                    fontWeight="700"
                  >
                    {description}
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </svg>

      {/* 紧致图例区（支持点击切换显隐） */}
      <div className="flex items-center justify-center gap-5 mt-1">
        <button
          type="button"
          onClick={() => setShowEnd(!showEnd)}
          className={`flex items-center gap-1.5 transition-opacity ${!showEnd ? 'opacity-30 grayscale' : 'opacity-100 hover:opacity-80'}`}
        >
          <span
            className="w-2.5 h-2.5 rounded-full border-[1.5px]"
            style={{ backgroundColor: RADAR_PALETTE.endDotLegend, borderColor: RADAR_PALETTE.endStroke }}
          />
          <span className="text-[12px] font-medium text-[var(--tm-text-secondary,#646E7A)]">学期结束</span>
        </button>

        {startDimensions && (
          <button
            type="button"
            onClick={() => setShowStart(!showStart)}
            className={`flex items-center gap-1.5 transition-opacity ${!showStart ? 'opacity-30 grayscale' : 'opacity-100 hover:opacity-80'}`}
          >
            <span className="w-3.5 h-0.5 border-t-2 border-dashed" style={{ borderColor: RADAR_PALETTE.startLine }} />
            <span className="text-[12px] font-medium text-[var(--tm-text-secondary,#646E7A)]">学期开始</span>
          </button>
        )}

        {classAverageDimensions && (
          <button
            type="button"
            onClick={() => setShowAvg(!showAvg)}
            className={`flex items-center gap-1.5 transition-opacity ${!showAvg ? 'opacity-30 grayscale' : 'opacity-100 hover:opacity-80'}`}
          >
            <span className="w-3.5 h-0.5 border-t-2 border-dashed" style={{ borderColor: RADAR_PALETTE.avgLine }} />
            <span className="text-[12px] font-medium text-[var(--tm-text-secondary,#646E7A)]">班级平均</span>
          </button>
        )}
      </div>
    </div>
  );
};

export default FiveEducationRadarSimple;
