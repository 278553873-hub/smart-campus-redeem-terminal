import React, { useId, useMemo } from 'react';
import {
  teacherMobileSunlitAccentPalettes,
  teacherMobileSunlitGoldPalette,
} from '../styles/teacherMobileTokens';

const SUBJECT_RADAR_PALETTE = {
  excellent: teacherMobileSunlitGoldPalette.positive.text,
  good: teacherMobileSunlitAccentPalettes.sky[700],
  warning: teacherMobileSunlitGoldPalette.gold[700],
  weak: teacherMobileSunlitGoldPalette.negative.text,
  ringExcellent: '#D8F5DF',
  ringGood: teacherMobileSunlitAccentPalettes.sky[100],
  ringWarning: teacherMobileSunlitGoldPalette.gold[100],
  ringWeak: teacherMobileSunlitGoldPalette.negative.softStrong,
  refStroke: teacherMobileSunlitGoldPalette.neutral[300],
  axisStroke: teacherMobileSunlitGoldPalette.neutral[100],
  polygonFill: teacherMobileSunlitGoldPalette.gold[400],
  polygonStroke: teacherMobileSunlitGoldPalette.gold[600],
  defaultLabel: teacherMobileSunlitGoldPalette.neutral[700],
} as const;

interface DimensionData {
  label: string;      // 维度名称, 如 "认字写字"
  score: number;      // 实际得分
  fullScore: number;  // 满分
}

interface SubjectRadarChartProps {
  dimensions: DimensionData[];
  scale?: 'score' | 'stars';
}

const SubjectRadarChart: React.FC<SubjectRadarChartProps> = ({ dimensions, scale = 'score' }) => {
  const gradientId = useId();
  // 配置
  const size = 280;
  const center = size / 2;
  const radius = 100;

  // 计算得分率并确定颜色，并进行归一化处理
  const processedData = useMemo(() => {
    return dimensions.map(dim => {
      const rate = dim.fullScore > 0 ? (dim.score / dim.fullScore) * 100 : 0;

      // 归一化到1-5刻度，舍去小数
      const normalizedScore = scale === 'stars'
        ? Math.round((rate / 100) * 5)
        : Math.floor((rate / 100) * 5);
      const clampedScore = Math.max(1, Math.min(5, normalizedScore)); // 确保在1-5范围内

      let color: string = SUBJECT_RADAR_PALETTE.excellent;
      let status = 'excellent'; // excellent, good, warning, weak

      if (scale === 'stars' ? clampedScore === 5 : rate >= 95) {
        color = SUBJECT_RADAR_PALETTE.excellent;
        status = 'excellent';
      } else if (scale === 'stars' ? clampedScore === 4 : rate >= 85) {
        color = SUBJECT_RADAR_PALETTE.good;
        status = 'good';
      } else if (scale === 'stars' ? clampedScore === 3 : rate >= 70) {
        color = SUBJECT_RADAR_PALETTE.warning;
        status = 'warning';
      } else {
        color = SUBJECT_RADAR_PALETTE.weak;
        status = 'weak';
      }

      return {
        ...dim,
        rate: Math.max(rate, 15), // 最小值保证图形可见
        actualRate: rate, // 保存真实得分率用于判断
        normalizedScore: clampedScore, // 归一化分数 1-5
        color,
        status
      };
    });
  }, [dimensions, scale]);

  // 坐标计算 - 基于1-5刻度
  const getCoordinates = (normalizedScore: number, index: number, total: number) => {
    const angle = (Math.PI * 2 * index) / total - Math.PI / 2;
    const r = (normalizedScore / 5) * radius; // 归一化到1-5刻度
    return {
      x: center + r * Math.cos(angle),
      y: center + r * Math.sin(angle)
    };
  };

  // 生成多边形点 - 基于归一化分数
  const generatePoints = (data: typeof processedData) => {
    return data
      .map((item, i) => {
        const coords = getCoordinates(item.normalizedScore, i, data.length);
        return `${coords.x},${coords.y}`;
      })
      .join(' ');
  };

  const dataPoints = generatePoints(processedData);

  // 标签位置计算 (放在雷达图外围)
  const getLabelPosition = (index: number, total: number) => {
    const angle = (Math.PI * 2 * index) / total - Math.PI / 2;
    const labelRadius = radius + 30; // 标签距离中心更远
    return {
      x: center + labelRadius * Math.cos(angle),
      y: center + labelRadius * Math.sin(angle)
    };
  };

  return (
    <div className="flex flex-col items-center justify-center relative">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="overflow-visible"
      >
        {/* 1. 背景参考圆环 - 1到5的刻度线 */}
        {[1, 2, 3, 4, 5].map((level) => (
          <circle
            key={`level-${level}`}
            cx={center}
            cy={center}
            r={(radius * level) / 5}
            fill="none"
            stroke={level === 5 ? SUBJECT_RADAR_PALETTE.ringExcellent : level === 4 ? SUBJECT_RADAR_PALETTE.ringGood : level === 3 ? SUBJECT_RADAR_PALETTE.ringWarning : SUBJECT_RADAR_PALETTE.ringWeak}
            strokeWidth={level === 5 ? '20' : level === 4 ? '15' : level === 3 ? '15' : '10'}
            opacity="0.32"
          />
        ))}

        {/* 刻度参考线 (虚线) - 标识1到5刻度 */}
        {[1, 2, 3, 4, 5].map((level) => (
          <circle
            key={`ref-${level}`}
            cx={center}
            cy={center}
            r={(radius * level) / 5}
            fill="none"
            stroke={SUBJECT_RADAR_PALETTE.refStroke}
            strokeWidth="1"
            strokeDasharray="4 4"
            opacity="0.55"
          />
        ))}

        {/* 2. 轴线 */}
        {processedData.map((_, i) => {
          const end = getCoordinates(5, i, processedData.length);
          return (
            <line
              key={i}
              x1={center}
              y1={center}
              x2={end.x}
              y2={end.y}
              stroke={SUBJECT_RADAR_PALETTE.axisStroke}
              strokeWidth="1"
            />
          );
        })}

        {/* 3. 数据多边形 (晨光暖金渐变填充) */}
        <defs>
          <radialGradient id={gradientId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={SUBJECT_RADAR_PALETTE.polygonFill} stopOpacity="0.42" />
            <stop offset="100%" stopColor={SUBJECT_RADAR_PALETTE.polygonFill} stopOpacity="0.14" />
          </radialGradient>
        </defs>

        <polygon
          points={dataPoints}
          fill={`url(#${gradientId})`}
          stroke={SUBJECT_RADAR_PALETTE.polygonStroke}
          strokeWidth="2"
          strokeLinejoin="round"
          className="animate-in fade-in zoom-in duration-500"
        />

        {/* 4. 顶点圆点 (带颜色区分) + 分值标注 */}
        {processedData.map((item, i) => {
          const coords = getCoordinates(item.normalizedScore, i, processedData.length);

          // 数字放在数据点内侧，和外圈维度名称保持稳定间距。
          const angle = (Math.PI * 2 * i) / processedData.length - Math.PI / 2;
          const pointRadius = (item.normalizedScore / 5) * radius;
          const scoreRadius = Math.max(18, pointRadius - 16);
          const scorePos = {
            x: center + scoreRadius * Math.cos(angle),
            y: center + scoreRadius * Math.sin(angle)
          };

          return (
            <g key={i}>
              {/* 数据点圆圈 */}
              <circle
                cx={coords.x}
                cy={coords.y}
                r="5"
                fill={item.color}
                stroke="white"
                strokeWidth="2"
                className="animate-in zoom-in duration-500"
                style={{ animationDelay: `${i * 50}ms` }}
              />

              {/* 分值标注 - 显示归一化分数，带白色背景避免遮挡 */}
              <g>
                {/* 白色背景圆 */}
                <circle
                  cx={scorePos.x}
                  cy={scorePos.y}
                  r="10"
                  fill="white"
                  opacity="0.9"
                />
                {/* 分数文字 */}
                <text
                  x={scorePos.x}
                  y={scorePos.y}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  className="text-sm font-medium"
                  fill={item.color}
                >
                  {item.normalizedScore}
                </text>
              </g>
            </g>
          );
        })}

        {/* 5. 维度标签 - 带颜色和状态图标 */}
        {processedData.map((item, i) => {
          const pos = getLabelPosition(i, processedData.length);

          // 根据状态选择标签颜色
          let labelColor: string = SUBJECT_RADAR_PALETTE.defaultLabel;
          let icon = '●'; // 默认圆点

          if (item.status === 'excellent') {
            labelColor = SUBJECT_RADAR_PALETTE.excellent;
            icon = '●'; // 实心圆
          } else if (item.status === 'good') {
            labelColor = SUBJECT_RADAR_PALETTE.good;
            icon = '●';
          } else if (item.status === 'warning') {
            labelColor = SUBJECT_RADAR_PALETTE.warning;
            icon = '▲'; // 三角形
          } else if (item.status === 'weak') {
            labelColor = SUBJECT_RADAR_PALETTE.weak;
            icon = '▼'; // 倒三角
          }

          return (
            <g key={i}>
              {/* 标签文字 */}
              <text
                x={pos.x}
                y={pos.y}
                textAnchor="middle"
                dominantBaseline="middle"
                className="text-[11px] font-bold"
                fill={labelColor}
              >
                {item.label}
              </text>

              {/* 状态图标 */}
              <text
                x={pos.x}
                y={pos.y + 12}
                textAnchor="middle"
                dominantBaseline="middle"
                className="text-xs"
                fill={labelColor}
              >
                {icon}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

export default SubjectRadarChart;
