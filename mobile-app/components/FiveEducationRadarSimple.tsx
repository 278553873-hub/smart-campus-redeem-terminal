import React, { useState } from 'react';
import {
  teacherMobileSunlitAccentPalettes,
  teacherMobileSunlitGoldPalette,
} from '../styles/teacherMobileTokens';

const RADAR_PALETTES = {
  gold: {
    surface: teacherMobileSunlitGoldPalette.neutral[50],
    grid: teacherMobileSunlitGoldPalette.neutral[100],
    axisText: teacherMobileSunlitGoldPalette.neutral[700],
    avgLine: teacherMobileSunlitGoldPalette.neutral[500],
    startLine: teacherMobileSunlitAccentPalettes.sky[500],
    endFill: 'rgba(255, 206, 38, 0.24)',
    endStroke: teacherMobileSunlitGoldPalette.gold[600],
    endDotFill: '#FFFFFF',
    endDotLegend: teacherMobileSunlitGoldPalette.gold[400],
  },
  green: {
    surface: '#FAFBFD',
    grid: '#E6ECF2',
    axisText: teacherMobileSunlitGoldPalette.neutral[700],
    avgLine: teacherMobileSunlitGoldPalette.neutral[500],
    startLine: teacherMobileSunlitAccentPalettes.sky[500],
    endFill: 'rgba(36, 180, 116, 0.16)',
    endStroke: '#22A86B',
    endDotFill: '#FFFFFF',
    endDotLegend: '#24B474',
  },
} as const;

interface DimensionData {
  label: string;
  score: number;
}

interface FiveEducationRadarSimpleProps {
  dimensions: DimensionData[];
  startDimensions?: DimensionData[]; // 期初数据
  classAverageDimensions?: DimensionData[]; // 班级平均数据
  /** 主题配色：默认 gold（平台标准），校本绿系定制报告传 green */
  accentPalette?: keyof typeof RADAR_PALETTES;
}

const FiveEducationRadarSimple: React.FC<FiveEducationRadarSimpleProps> = ({
  dimensions,
  startDimensions,
  classAverageDimensions,
  accentPalette = 'gold',
}) => {
  const RADAR_PALETTE = RADAR_PALETTES[accentPalette];
  const size = 280;
  const center = size / 2;
  const radius = 95;
  const levels = 4;

  const [showEnd, setShowEnd] = useState(true);
  const [showStart, setShowStart] = useState(true);
  const [showAvg, setShowAvg] = useState(true);

  const getCoordinates = (value: number, index: number, total: number) => {
    const angle = (Math.PI * 2 * index) / total - Math.PI / 2;
    const r = (Math.max(value, 15) / 100) * radius; // 最小值15，避免图形消失
    return {
      x: center + r * Math.cos(angle),
      y: center + r * Math.sin(angle)
    };
  };

  const generatePoints = (data: DimensionData[]) => {
    return data.map((s, i) => {
      const coords = getCoordinates(s.score, i, data.length);
      return `${coords.x},${coords.y}`;
    }).join(' ');
  };

  const endPoints = generatePoints(dimensions);
  const startPoints = startDimensions ? generatePoints(startDimensions) : '';
  const avgPoints = classAverageDimensions ? generatePoints(classAverageDimensions) : '';

  return (
    <div className="flex flex-col items-center justify-center relative w-full">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="overflow-visible">
        {/* 1. 背景网格 */}
        {[...Array(levels)].map((_, i) => (
          <polygon
            key={i}
            points={dimensions.map((_, idx) => {
              const val = 100 * ((levels - i) / levels);
              const c = getCoordinates(val, idx, dimensions.length);
              return `${c.x},${c.y}`;
            }).join(' ')}
            fill={i === 0 ? RADAR_PALETTE.surface : "transparent"}
            stroke={RADAR_PALETTE.grid}
            strokeWidth="1"
            strokeDasharray="4 4"
          />
        ))}

        {/* 2. 轴线 */}
        {dimensions.map((_, i) => {
          const end = getCoordinates(100, i, dimensions.length);
          return (
            <line
              key={i}
              x1={center} y1={center}
              x2={end.x} y2={end.y}
              stroke={RADAR_PALETTE.grid}
              strokeWidth="1"
            />
          );
        })}

        {/* 3. 班级平均数据层 (晴空冷灰虚线框) */}
        {classAverageDimensions && showAvg && (
          <g>
            <polygon
              points={avgPoints}
              fill="transparent"
              stroke={RADAR_PALETTE.avgLine}
              strokeWidth="2"
              strokeDasharray="2 2"
              className="opacity-65 transition-opacity duration-300"
            />
            {classAverageDimensions.map((s, i) => {
              const coords = getCoordinates(s.score, i, classAverageDimensions.length);
              return (
                <circle
                  key={i}
                  cx={coords.x} cy={coords.y}
                  r="2.5"
                  fill={RADAR_PALETTE.avgLine}
                  className="opacity-65"
                />
              );
            })}
          </g>
        )}

        {/* 4. 期初数据层 (晴空澄蓝虚线框) */}
        {startDimensions && showStart && (
          <g>
            <polygon
              points={startPoints}
              fill="transparent"
              stroke={RADAR_PALETTE.startLine}
              strokeWidth="2"
              strokeDasharray="4 2"
              className="opacity-70 transition-opacity duration-300"
            />
            {startDimensions.map((s, i) => {
              const coords = getCoordinates(s.score, i, startDimensions.length);
              return (
                <circle
                  key={i}
                  cx={coords.x} cy={coords.y}
                  r="3"
                  fill={RADAR_PALETTE.startLine}
                  className="opacity-70"
                />
              );
            })}
          </g>
        )}

        {/* 5. 期末数据层 (晨光暖金填充) */}
        {showEnd && (
          <g className="transition-opacity duration-300">
            <polygon
              points={endPoints}
              fill={RADAR_PALETTE.endFill}
              stroke={RADAR_PALETTE.endStroke}
              strokeWidth="2.5"
            />
            {dimensions.map((s, i) => {
              const coords = getCoordinates(s.score, i, dimensions.length);
              return (
                <circle
                  key={i}
                  cx={coords.x} cy={coords.y}
                  r="4"
                  fill={RADAR_PALETTE.endDotFill}
                  stroke={RADAR_PALETTE.endStroke}
                  strokeWidth="2"
                />
              );
            })}
          </g>
        )}

        {/* 6. 维度文字 (永远显示在最上层) */}
        {dimensions.map((s, i) => {
          const labelCoords = getCoordinates(115, i, dimensions.length);
          return (
            <text
              key={i}
              x={labelCoords.x}
              y={labelCoords.y}
              textAnchor="middle"
              dominantBaseline="middle"
              fill={RADAR_PALETTE.axisText}
              className="text-[12px] font-bold"
            >
              {s.label}
            </text>
          );
        })}
      </svg>

      {/* 图例区 (支持点击切换显示隐藏) */}
      <div className="flex gap-4 mt-2">
        <button 
          type="button"
          onClick={() => setShowEnd(!showEnd)}
          className={`flex items-center gap-1.5 transition-opacity ${!showEnd ? 'opacity-30 grayscale' : 'opacity-100 hover:opacity-80'}`}
        >
          <div
            className="w-3 h-3 rounded-full border"
            style={{ backgroundColor: RADAR_PALETTE.endDotLegend, borderColor: RADAR_PALETTE.endStroke }}
          ></div>
          <span className="text-xs font-medium text-[var(--tm-text-secondary,#646E7A)]">期末评价</span>
        </button>

        {startDimensions && (
          <button 
            type="button"
            onClick={() => setShowStart(!showStart)}
            className={`flex items-center gap-1.5 transition-opacity ${!showStart ? 'opacity-30 grayscale' : 'opacity-100 hover:opacity-80'}`}
          >
            <div className="w-3 h-0.5 border-t-2 border-dashed" style={{ borderColor: RADAR_PALETTE.startLine }}></div>
            <span className="text-xs font-medium text-[var(--tm-text-secondary,#646E7A)]">期初评价</span>
          </button>
        )}

        {classAverageDimensions && (
          <button 
            type="button"
            onClick={() => setShowAvg(!showAvg)}
            className={`flex items-center gap-1.5 transition-opacity ${!showAvg ? 'opacity-30 grayscale' : 'opacity-100 hover:opacity-80'}`}
          >
            <div className="w-3 h-0.5 border-t-2 border-dashed" style={{ borderColor: RADAR_PALETTE.avgLine }}></div>
            <span className="text-xs font-medium text-[var(--tm-text-secondary,#646E7A)]">班级平均</span>
          </button>
        )}
      </div>
    </div>
  );
};

export default FiveEducationRadarSimple;
