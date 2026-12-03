import { leaderReportSunlitChartPalette } from '../styles/teacherMobileYellowTheme';

export const MAX_DONUT_COLORED_SLICES = 8;
export const MAX_DONUT_DIRECT_SLICES = 8;
export const SCORE_BAR_VISIBLE_ITEM_COUNT = 6;

export type ScoreBarMetricKey = 'plusScore' | 'minusScore' | 'netScore' | 'score' | 'eventCount';

export interface ScoreBarVisual {
  startColor: string;
  endColor: string;
  labelColor: string;
}

export interface ScoreBarAxisScale {
  min: number;
  max: number;
  interval: number;
}

const NICE_STEP_BASES = [1, 2, 2.5, 5, 10] as const;

const pickNiceStep = (roughStep: number): number => {
  const safeStep = Math.max(1, roughStep);
  const magnitude = Math.pow(10, Math.floor(Math.log10(safeStep)));
  const normalized = safeStep / magnitude;
  const base = NICE_STEP_BASES.find(candidate => candidate >= normalized) ?? 10;
  return Math.max(5, Math.round(base * magnitude));
};

/**
 * 得分分布柱状图 Y 轴自适应刻度与负值标签防重叠算法：
 * - 统一采用整洁等距刻度（1 / 2 / 2.5 / 5 × 10^k），杜绝 660 紧贴 600 等边界挤压刻度；
 * - 存在负值柱时，按绘图区高度（默认 h-52 去上下边距 = 152px）严格保证最低负柱下方至少留足 20px 绘图区空间，
 *   叠加 X 轴 10px 外边距后至少保有 14px 纯白间距，彻底杜绝负数标签（如 -45）与底轴名称（如「崇德」）重叠，同时避免底部留白过大。
 */
export const resolveScoreBarAxis = (
  values: ReadonlyArray<number>,
  allowsNegativeValue: boolean,
  plotHeightPx = 152,
  minBottomLabelPx = 20,
): ScoreBarAxisScale => {
  const rawMin = allowsNegativeValue ? Math.min(0, ...values) : 0;
  const rawMax = Math.max(0, ...values);

  if (rawMin === 0 && rawMax === 0) {
    return { min: 0, max: 20, interval: 5 };
  }

  const rawSpan = Math.max(10, rawMax - rawMin);
  const bottomRoomRatio = minBottomLabelPx / Math.max(40, plotHeightPx - minBottomLabelPx);
  const estimatedMin = rawMin < 0 ? rawMin - Math.max(10, rawSpan * bottomRoomRatio) : 0;
  const estimatedSpan = Math.max(10, rawMax - estimatedMin);
  const interval = pickNiceStep(estimatedSpan / 4.5);

  let axisMin = rawMin < 0 ? Math.floor(estimatedMin / interval) * interval : 0;
  const axisMax = rawMax === 0 && rawMin < 0 ? 0 : Math.max(interval, Math.ceil(rawMax / interval) * interval);

  if (rawMin < 0) {
    while (axisMax > axisMin && ((rawMin - axisMin) / (axisMax - axisMin)) * plotHeightPx < minBottomLabelPx) {
      axisMin -= interval;
    }
  }

  return { min: axisMin, max: axisMax, interval };
};

/**
 * 得分分布柱状图纯语义着色规则（彻底告别彩虹多色，100% 对齐班评红绿规则）：
 * - 表扬（plusScore）：统一班评同源春芽绿渐变；
 * - 待改进（minusScore）：统一班评同源珊瑚红渐变；
 * - 总分（netScore / score）：正分晴空澄蓝渐变、负分珊瑚红渐变、零值晴空冷灰。
 */
export const resolveScoreBarVisual = (valueKey: ScoreBarMetricKey, value: number): ScoreBarVisual => {
  if (value === 0) {
    return {
      startColor: leaderReportSunlitChartPalette.neutralBar,
      endColor: leaderReportSunlitChartPalette.neutralBar,
      labelColor: leaderReportSunlitChartPalette.axisMutedText,
    };
  }

  if (valueKey === 'plusScore') {
    return {
      startColor: leaderReportSunlitChartPalette.positive.fill,
      endColor: leaderReportSunlitChartPalette.positive.fillLight,
      labelColor: leaderReportSunlitChartPalette.positive.text,
    };
  }

  if (valueKey === 'minusScore' || value < 0) {
    return {
      startColor: leaderReportSunlitChartPalette.negative.fillLight,
      endColor: leaderReportSunlitChartPalette.negative.fill,
      labelColor: leaderReportSunlitChartPalette.negative.text,
    };
  }

  return {
    startColor: leaderReportSunlitChartPalette.dataDefaultStart,
    endColor: leaderReportSunlitChartPalette.dataDefaultEnd,
    labelColor: leaderReportSunlitChartPalette.textPrimary,
  };
};

export interface EventDistributionRawItem {
  key: string;
  name: string;
  value: number;
}

export interface EventDistributionDonutSlice extends EventDistributionRawItem {
  color: string;
  activeColor: string;
  isGrayGroup: boolean;
}

export interface EventDistributionLegendItem extends EventDistributionRawItem {
  color: string;
  activeColor: string;
  sliceIndex: number;
  isGrayGroup: boolean;
}

export interface EventDistributionDisplay {
  donutSlices: EventDistributionDonutSlice[];
  legendItems: EventDistributionLegendItem[];
  total: number;
  hasGrayGroup: boolean;
}

/**
 * 事件分布环形图统一展示策略（≤ 8 育全独立彩与 > 8 项学科型指标共用「环形图 + 2 列全量明细」高质感版式，彻底取消「合计」合并）：
 * - ≤ 8 项（如标准五育、本校 6 个一级指标、或 8 育学校）：环上切片与下方 2 列明细严格 1 对 1，全部拥有独立无红清透色；
 * - > 8 项（如 9～16 个学科型学校）：
 *   · 按次数降序排列，环上保留全部每一项的独立扇区（如 15 项 = 环上 15 段，不合并为「合计」）；
 *   · 前 8 项分配 8 个无红清透色，第 9 项起每项使用独立晴空冷灰段（#C3CCD6），点击任意灰段或下方明细时对应灰段加深高亮（#6E8EAE）并展示该具体指标的次数与占比；
 *   · 下方 2 列明细与常规版式 100% 一致，直接列出全部每一育/每一科的具体名称与数量。
 */
export const buildEventDistributionDisplay = (
  items: ReadonlyArray<EventDistributionRawItem>,
): EventDistributionDisplay => {
  const palette = leaderReportSunlitChartPalette.categories;
  const otherColor = leaderReportSunlitChartPalette.categoryOther;
  const otherActiveColor = leaderReportSunlitChartPalette.categoryOtherActive;
  const total = items.reduce((sum, item) => sum + item.value, 0);

  if (items.length <= MAX_DONUT_DIRECT_SLICES) {
    const donutSlices: EventDistributionDonutSlice[] = items.map((item, index) => {
      const color = palette[index % palette.length];
      return {
        ...item,
        color,
        activeColor: color,
        isGrayGroup: false,
      };
    });
    const legendItems: EventDistributionLegendItem[] = donutSlices.map((item, index) => ({
      key: item.key,
      name: item.name,
      value: item.value,
      color: item.color,
      activeColor: item.activeColor,
      sliceIndex: index,
      isGrayGroup: false,
    }));
    return {
      donutSlices,
      legendItems,
      total,
      hasGrayGroup: false,
    };
  }

  const ranked = items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => b.item.value - a.item.value || a.index - b.index)
    .map(entry => entry.item);

  const donutSlices: EventDistributionDonutSlice[] = ranked.map((item, index) => {
    const isGrayGroup = index >= MAX_DONUT_COLORED_SLICES;
    const color = isGrayGroup ? otherColor : palette[index];
    return {
      ...item,
      color,
      activeColor: isGrayGroup ? otherActiveColor : color,
      isGrayGroup,
    };
  });

  const legendItems: EventDistributionLegendItem[] = donutSlices.map((item, index) => ({
    key: item.key,
    name: item.name,
    value: item.value,
    color: item.color,
    activeColor: item.activeColor,
    sliceIndex: index,
    isGrayGroup: item.isGrayGroup,
  }));

  return {
    donutSlices,
    legendItems,
    total,
    hasGrayGroup: true,
  };
};
