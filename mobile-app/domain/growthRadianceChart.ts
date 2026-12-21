import { EDUCATION_NEBULA_PALETTE } from '../../shared/educationCategoryPalette.ts';

export interface GrowthRadianceDimensionInput {
  label: string;
  score: number;
  /** 该维度的学校基础分（如 60 或 0；未传时若提供期初分则默认以期初分作基准） */
  baseScore?: number;
  /** 可选：该维度在同校/同年级的参考中位数，用于解决不同维度量纲悬殊（如求真63.5 vs 学活1.0） */
  referenceMedian?: number;
  /** 可选：该维度在同校/同年级的参考高分（如 P90 或最高分） */
  referenceMax?: number;
}

export interface GrowthNebulaPaletteItem {
  rgb: readonly [number, number, number];
  tint: string;
  name?: string;
}

/** 图形与文案唯一共用的 4 个视觉档位，保证 100% 图文一致 */
export type GrowthNebulaVisualTier = 'core' | 'rich' | 'steady' | 'gathering';

/** 成长星云 4 个正式光芒等级名称（由低到高：星芒 → 光芒 → 锋芒 → 华芒） */
export type GrowthNebulaTierLabel = '星芒' | '光芒' | '锋芒' | '华芒';

export interface GrowthNebulaTierMeta {
  tier: GrowthNebulaVisualTier;
  label: GrowthNebulaTierLabel;
  /** 拉开四档星臂长度、粗细、亮度与粒子密度的阶梯视觉权重 */
  displayWeight: number;
  phrase: string;
  stageTag: string;
}

export const GROWTH_NEBULA_TIER_META: Readonly<Record<GrowthNebulaVisualTier, GrowthNebulaTierMeta>> = {
  gathering: { tier: 'gathering', label: '星芒', displayWeight: 0.08, phrase: '点亮星芒', stageTag: '起步蓄力' },
  steady: { tier: 'steady', label: '光芒', displayWeight: 0.34, phrase: '渐生光芒', stageTag: '稳步提升' },
  rich: { tier: 'rich', label: '锋芒', displayWeight: 0.68, phrase: '跃现锋芒', stageTag: '表现亮眼' },
  core: { tier: 'core', label: '华芒', displayWeight: 1.0, phrase: '盛放华芒', stageTag: '最为璀璨' },
};

/** 成长星云四阶光芒由低到高标准进阶顺序（供标尺与说明统一消费） */
export const GROWTH_NEBULA_TIER_LADDER: readonly GrowthNebulaTierMeta[] = [
  GROWTH_NEBULA_TIER_META.gathering,
  GROWTH_NEBULA_TIER_META.steady,
  GROWTH_NEBULA_TIER_META.rich,
  GROWTH_NEBULA_TIER_META.core,
];

export const resolveGrowthNebulaTierDisplayWeight = (weight: number): number =>
  GROWTH_NEBULA_TIER_META[classifyGrowthNebulaVisualTier(clamp(weight, 0, 1))].displayWeight;

/** 较期初/基础分的成长趋势 */
export type GrowthNebulaTrend = 'surge' | 'rising' | 'steady' | 'belowBase';

export interface GrowthRadianceRay {
  label: string;
  /** 角度（弧度，正上方 -PI/2 起顺时针均匀分布） */
  angle: number;
  /** 期末星臂丰盈度（兼容旧指标口径 [0.48, 1.0]） */
  endRatio: number;
  /** 期末视觉权重 [0.04, 1.0]，直接驱动星云粗细（6x）与粒子数量（10x） */
  endWeight: number;
  /** 期初星臂丰盈度（兼容字段） */
  startRatio: number | null;
  /** 期初视觉权重 [0.04, 1.0]，如实反映期初状态，净扣分时不造假变粗 */
  startWeight: number | null;
  /** 图形与文案唯一对齐的视觉档位 */
  visualTier: GrowthNebulaVisualTier;
  /** 对应的光芒等级中文名（星芒 / 光芒 / 锋芒 / 华芒） */
  tierLabel: GrowthNebulaTierLabel;
  /** 拉开四档视觉差异后的阶梯渲染权重 */
  displayWeight: number;
  /** 期初阶梯渲染权重 */
  startDisplayWeight: number | null;
  /** 较期初/基础分的变化趋势 */
  trend: GrowthNebulaTrend;
  /** 星云旋臂 RGB 三色（0-255，与学生评价报表一级指标顺序同源） */
  colorRgb: readonly [number, number, number];
  /** 深空底上的高可读浅色文本与图例色标 */
  tint: string;
  /** 是否属于本学期核心突出星臂（T1 档，可 1～多个并列） */
  isCoreHighlight: boolean;
  /** 期末视图下点击该维度星臂的精简正向说明（与图形粗细疏密严格对齐） */
  note: string;
  /** 期初视图下点击该维度星臂的精简说明 */
  startNote: string;
}

export interface GrowthRadianceModel {
  rays: GrowthRadianceRay[];
  highlightLabels: string[];
  isBalanced: boolean;
  /** 期末全览精简总评 */
  summaryText: string;
  /** 期初全览精简提示 */
  startSummaryText: string;
}

const MIN_RAY_RATIO = 0.48;
const MAX_RAY_RATIO = 1.0;
const BALANCED_RAY_RATIO = 0.78;
const MIN_START_RATIO = 0.24;

/** 与学生评价报表（teacherMobileSunlitCategoryPalette）同源的 12 色成长星云色盘 */
export const GROWTH_NEBULA_PALETTE: readonly GrowthNebulaPaletteItem[] = EDUCATION_NEBULA_PALETTE;

export type GrowthRadianceVisualStyle = 'nebula' | 'solar';

export interface GrowthSolarBeamSpec {
  /** 梯形内端宽（靠近中心太阳，手机端参考 px） */
  innerWidthPx: number;
  /** 梯形外端宽（远端放射口，手机端参考 px） */
  outerWidthPx: number;
  /** 光芒伸展长度比例 */
  reachRatio: number;
}

/** 太阳光谱图 4 档固定梯形放射光束规范（内窄外宽、光线散射直抵画布边缘，手机端约 343px 画布参考像素） */
export const GROWTH_SOLAR_BEAM_SPECS: Readonly<Record<GrowthNebulaVisualTier, GrowthSolarBeamSpec>> = {
  gathering: { innerWidthPx: 6, outerWidthPx: 30, reachRatio: 0.92 },
  steady: { innerWidthPx: 10, outerWidthPx: 52, reachRatio: 1.08 },
  rich: { innerWidthPx: 16, outerWidthPx: 84, reachRatio: 1.24 },
  core: { innerWidthPx: 22, outerWidthPx: 122, reachRatio: 1.42 },
};

/** 垂直模式 4 档固定主光带参考宽度（对外兼容导出，对应太阳光谱图外端宽度） */
export const GROWTH_NEBULA_RADIAL_WIDTH_PX: Readonly<Record<GrowthNebulaVisualTier, number>> = {
  gathering: GROWTH_SOLAR_BEAM_SPECS.gathering.outerWidthPx,
  steady: GROWTH_SOLAR_BEAM_SPECS.steady.outerWidthPx,
  rich: GROWTH_SOLAR_BEAM_SPECS.rich.outerWidthPx,
  core: GROWTH_SOLAR_BEAM_SPECS.core.outerWidthPx,
};

/** 手机端标准画布参考投影半径（px），用于将 4 档像素宽度等比映射至三维世界坐标 */
export const GROWTH_NEBULA_RADIAL_REF_RADIUS = 184;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const resolveOrderedDimensionPalette = (index: number): GrowthNebulaPaletteItem =>
  GROWTH_NEBULA_PALETTE[index % GROWTH_NEBULA_PALETTE.length];

export const classifyGrowthNebulaVisualTier = (weight: number): GrowthNebulaVisualTier => {
  if (weight >= 0.8) return 'core';
  if (weight >= 0.55) return 'rich';
  if (weight >= 0.28) return 'steady';
  return 'gathering';
};

/** 按 4 档规则返回太阳光谱图梯形光束尺寸（7~8 育时自动微缩防粘连） */
export const resolveGrowthSolarBeamSpec = (weight: number, armCount = 5): GrowthSolarBeamSpec => {
  const tier = classifyGrowthNebulaVisualTier(clamp(weight, 0, 1));
  const spec = GROWTH_SOLAR_BEAM_SPECS[tier];
  const crowdScale = armCount <= 6 ? 1 : Math.max(0.76, 6 / armCount);
  return {
    innerWidthPx: Number((spec.innerWidthPx * crowdScale).toFixed(2)),
    outerWidthPx: Number((spec.outerWidthPx * crowdScale).toFixed(2)),
    reachRatio: spec.reachRatio,
  };
};

/** 兼容辅助：返回外端主宽（px） */
export const resolveGrowthNebulaRadialWidthPx = (weight: number, armCount = 5): number =>
  resolveGrowthSolarBeamSpec(weight, armCount).outerWidthPx;

const classifyVisualTier = classifyGrowthNebulaVisualTier;

/**
 * 负分 / 低于基础分的抗离群软压缩：
 * 无论扣 5 分还是 -114 分，都温和收束在 [0.04, 0.22] 的 T4 细流蓄力档，
 * 绝不挤扁其他正常维度，也绝不让旋臂断臂熄灭。
 */
const compressBelowBaseToWeight = (deficit: number, scale: number): number => {
  const safeScale = Math.max(scale, 8);
  const ratio = Math.exp(-Math.max(0, deficit) / safeScale);
  return clamp(0.04 + 0.18 * ratio, 0.04, 0.22);
};

/** 模式 A：当维度自带群体参考分布（中位数/参考高分）时，按该维度自身量纲无偏映射 */
const mapScoreWithReference = (
  score: number,
  baseScore: number,
  refMedian: number,
  refMax?: number,
): number => {
  if (score < baseScore) {
    const scale = Math.max(Math.abs(refMedian - baseScore), 10);
    return compressBelowBaseToWeight(baseScore - score, scale);
  }
  const hi = Math.max(
    typeof refMax === 'number' && Number.isFinite(refMax) ? refMax : refMedian + Math.max(10, Math.abs(refMedian - baseScore) * 0.8),
    refMedian + 1,
  );
  if (score >= refMedian) {
    const span = Math.max(hi - refMedian, 1);
    const t = clamp((score - refMedian) / span, 0, 1.2);
    // 超过中位数平滑冲向 1.0，避免超出参考最高分溢出
    const smoothT = t <= 1 ? t : 1;
    return clamp(0.55 + 0.45 * Math.pow(smoothT, 0.85), 0.55, 1.0);
  }
  const lowSpan = Math.max(refMedian - baseScore, 1);
  const t = clamp((score - baseScore) / lowSpan, 0, 1);
  return clamp(0.22 + 0.33 * t, 0.22, 0.55);
};

const buildFocusedNote = (
  label: string,
  tier: GrowthNebulaVisualTier,
  trend: GrowthNebulaTrend,
  isBalanced: boolean,
): string => {
  const tierMeta = GROWTH_NEBULA_TIER_META[tier];

  if (isBalanced) {
    if (trend === 'surge') {
      return `「${label}」${tierMeta.phrase}，${tierMeta.stageTag}，较学期初进步明显，各方面光芒均衡。`;
    }
    if (trend === 'belowBase') {
      return `「${label}」${tierMeta.phrase}，目前还在打基础，下学期还有很大发光空间。`;
    }
    return `「${label}」${tierMeta.phrase}，${tierMeta.stageTag}，与其他维度步调一致，光芒均衡。`;
  }

  if (tier === 'core') {
    if (trend === 'surge') return `「${label}」盛放华芒，最为璀璨，较学期初跃升明显。`;
    if (trend === 'rising') return `「${label}」盛放华芒，最为璀璨，是本学期最耀眼的优势。`;
    return `「${label}」盛放华芒，最为璀璨夺目，是孩子最突出的优势。`;
  }

  if (tier === 'rich') {
    if (trend === 'surge') return `「${label}」跃现锋芒，较学期初进步明显，表现亮眼饱满。`;
    if (trend === 'rising') return `「${label}」跃现锋芒，本学期稳步提亮，表现扎实亮眼。`;
    return `「${label}」跃现锋芒，表现扎实亮眼，光彩饱满出众。`;
  }

  if (tier === 'steady') {
    if (trend === 'surge') return `「${label}」渐生光芒，较学期初明显提亮，正在稳步提升。`;
    if (trend === 'rising') return `「${label}」渐生光芒，正在稳步提升，光亮越来越清晰。`;
    if (trend === 'belowBase') return `「${label}」渐生光芒，日常多鼓励就能点亮更强光彩。`;
    return `「${label}」渐生光芒，稳步提升，持续积累会愈发明亮。`;
  }

  // 1 级（最小）星芒档（含负分 / 低于基础分的教育友好表达）
  if (trend === 'surge') return `「${label}」点亮星芒，虽还在打基础，但较学期初已亮了不少。`;
  if (trend === 'rising') return `「${label}」点亮星芒，刚刚起步蓄力，已开始生出新光亮。`;
  if (trend === 'belowBase') return `「${label}」点亮星芒，目前还在打基础，还有很大发光空间。`;
  return `「${label}」点亮星芒，刚刚起步蓄力，还有很大发光空间。`;
};

const buildStartFocusedNote = (label: string, trend: GrowthNebulaTrend): string => {
  if (trend === 'surge') return `学期开始时「${label}」还在起步，松手可以看到这一学期的明显进步。`;
  if (trend === 'rising') return `学期开始时「${label}」已打下基础，松手可以看到这一学期的稳步提升。`;
  if (trend === 'belowBase') return `当前为学期开始时「${label}」的状态，后续还有很大成长空间。`;
  return `学期开始时「${label}」基础较稳，本学期整体保持平稳。`;
};

/**
 * 将学生的各一级育人维度数据转化为「成长星云」视觉模型与全场景规则文案：
 * - 适配任意基础分（60 分、0 分等）与不同维度量纲悬殊（优先按维度参考中位数无偏标准化）；
 * - 对负分 / 极端扣分（如 -114）做温和软压缩并锁定 T4 细流蓄力档，既不挤扁其他维度也不刺痛孩子；
 * - 严格先算图形权重与 4 档视觉分级，再由档位推导精简文案，确保 100% 图文一致。
 */
const adaptTextForStyle = (text: string, style: GrowthRadianceVisualStyle): string => {
  if (style !== 'solar') return text;
  return text
    .replace(/星云/g, '太阳光谱')
    .replace(/星臂/g, '光束')
    .replace(/星流/g, '光芒')
    .replace(/星尘/g, '金光')
    .replace(/加宽加密/g, '更加宽阔明亮');
};

export const buildGrowthRadianceModel = (
  dimensions: readonly GrowthRadianceDimensionInput[],
  startDimensions?: readonly GrowthRadianceDimensionInput[],
  options?: { visualStyle?: GrowthRadianceVisualStyle },
): GrowthRadianceModel => {
  const visualStyle: GrowthRadianceVisualStyle = options?.visualStyle ?? 'nebula';
  const startSummaryText = adaptTextForStyle(
    '当前展示的是学期开始时的状态，松手即可回到学期结束对比变化。',
    visualStyle,
  );

  if (dimensions.length === 0) {
    return {
      rays: [],
      highlightLabels: [],
      isBalanced: true,
      summaryText: adaptTextForStyle('成长记录整理中，很快就能看到孩子的成长变化。', visualStyle),
      startSummaryText,
    };
  }

  const scores = dimensions.map(item => (Number.isFinite(item.score) ? item.score : 0));

  const startMap = new Map<string, number>();
  (startDimensions ?? []).forEach((item, idx) => {
    const key = item.label || String(idx);
    startMap.set(key, Number.isFinite(item.score) ? item.score : 0);
  });

  const startScores = dimensions.map((item, idx) => {
    const mapped = startMap.has(item.label)
      ? startMap.get(item.label)!
      : startDimensions?.[idx]?.score;
    return typeof mapped === 'number' && Number.isFinite(mapped) ? mapped : null;
  });

  const hasReferenceScale = dimensions.every(
    item => typeof item.referenceMedian === 'number' && Number.isFinite(item.referenceMedian),
  );

  // 为每个维度推断合理的基础分（优先显式 baseScore -> 0 基础分判定）
  const baseScores = dimensions.map((item, idx) => {
    if (typeof item.baseScore === 'number' && Number.isFinite(item.baseScore)) {
      return item.baseScore;
    }
    // 未显式传 baseScore 时，有负分或存在极小正分默认基础分为 0，否则不强行设高阈值
    return 0;
  });

  // 抗离群预处理：仅用于单人无群体参考时的相对跨度计算，防止 -114 等极端负分把其余维度挤成一条线
  const nonNegativeScores = scores.filter((s, idx) => s >= baseScores[idx]);
  const positiveMax = nonNegativeScores.length > 0 ? Math.max(...nonNegativeScores) : Math.max(...scores);
  const positiveMin = nonNegativeScores.length > 0 ? Math.min(...nonNegativeScores) : Math.min(...scores);
  const positiveSpan = Math.max(0, positiveMax - positiveMin);

  const hasAnyBelowBase = scores.some((s, idx) => s < baseScores[idx]);
  const rawMax = Math.max(...scores);
  const rawMin = Math.min(...scores);
  const rawSpread = rawMax - rawMin;

  // 第一步：计算每条旋臂的真实视觉权重 endWeight [0.04, 1.0]
  let endWeights: number[];
  let isBalanced: boolean;

  if (hasReferenceScale) {
    endWeights = dimensions.map((item, idx) => {
      const w = mapScoreWithReference(
        scores[idx],
        baseScores[idx],
        item.referenceMedian!,
        item.referenceMax,
      );
      return Number(w.toFixed(3));
    });
    const wMax = Math.max(...endWeights);
    const wMin = Math.min(...endWeights);
    isBalanced = !hasAnyBelowBase && wMax - wMin <= 0.14;
  } else {
    // 单人分值模式：先判全负/全零 -> 再判高度均衡 -> 再按相对位置拉开（带分差温和保护与负分软压缩）
    const allAtOrBelowBase = scores.every((s, idx) => s <= baseScores[idx]);
    if (allAtOrBelowBase) {
      isBalanced = false;
      endWeights = scores.map((s, idx) =>
        Number(compressBelowBaseToWeight(baseScores[idx] - s, 12).toFixed(3)),
      );
    } else if (!hasAnyBelowBase && rawSpread <= 4) {
      isBalanced = true;
      // 均衡态下按整体绝对水平给出饱满且匀称的星云权重，保留极细微真实起伏
      const avg = scores.reduce((sum, v) => sum + v, 0) / scores.length;
      const baseBalancedW = clamp(0.56 + ((avg - 60) / 40) * 0.22, 0.56, 0.78);
      endWeights = scores.map(s => {
        const micro = rawSpread > 0 ? ((s - rawMin) / rawSpread - 0.5) * 0.08 : 0;
        return Number(clamp(baseBalancedW + micro, 0.5, 0.84).toFixed(3));
      });
    } else {
      isBalanced = false;
      // 分差温和保护：5~10 分差时不强行压到极细，≥12 分差完全释放 [0.06, 1.0]
      const minNormalWeight = positiveSpan >= 12
        ? 0.06
        : clamp(0.28 - (positiveSpan / 12) * 0.22, 0.06, 0.26);
      // 极端情况：若正分区间跨度为 0（如其余全相等，仅个别负分），正常维度保持稳健丰盈
      endWeights = scores.map((s, idx) => {
        if (s < baseScores[idx]) {
          const scale = Math.max(positiveSpan, 12);
          return Number(compressBelowBaseToWeight(baseScores[idx] - s, scale).toFixed(3));
        }
        if (positiveSpan <= 0.5) {
          return 0.72;
        }
        const rel = clamp((s - positiveMin) / positiveSpan, 0, 1);
        return Number((minNormalWeight + rel * (1.0 - minNormalWeight)).toFixed(3));
      });
    }
  }

  // 第二步：计算期初权重 startWeight、视觉档位与真实成长趋势
  const total = dimensions.length;
  const rays: GrowthRadianceRay[] = dimensions.map((item, index) => {
    const angle = (Math.PI * 2 * index) / total - Math.PI / 2;
    const score = scores[index];
    const baseScore = baseScores[index];
    const startScore = startScores[index];
    const endWeight = endWeights[index];
    const visualTier = classifyVisualTier(endWeight);

    // 兼容旧 endRatio [0.48, 1.0]
    const endRatio = Number(
      (isBalanced
        ? BALANCED_RAY_RATIO
        : clamp(MIN_RAY_RATIO + endWeight * (MAX_RAY_RATIO - MIN_RAY_RATIO), MIN_RAY_RATIO, MAX_RAY_RATIO)
      ).toFixed(3),
    );

    let startWeight: number | null = null;
    let startRatio: number | null = null;
    let trend: GrowthNebulaTrend = 'steady';

    if (score < baseScore) {
      trend = 'belowBase';
    }

    if (startScore !== null) {
      const deltaScore = score - startScore;
      if (hasReferenceScale) {
        startWeight = Number(
          mapScoreWithReference(startScore, baseScore, item.referenceMedian!, item.referenceMax).toFixed(3),
        );
      } else if (deltaScore < 0) {
        // 真实低于期初分：不伪造变粗，期初保持略高于当前细流的基础态
        const rise = clamp(Math.abs(deltaScore) / Math.max(positiveSpan, 18), 0.08, 0.28);
        startWeight = Number(clamp(endWeight + rise, 0.16, 0.58).toFixed(3));
      } else if (deltaScore <= 0.5) {
        startWeight = endWeight;
      } else {
        const drop = clamp(deltaScore / Math.max(18, positiveSpan * 1.15, 12), 0.14, 0.54);
        startWeight = Number(clamp(endWeight - drop, 0.04, Math.max(0.04, endWeight - 0.1)).toFixed(3));
      }

      const deltaWeight = endWeight - startWeight;
      if (score < baseScore || deltaScore < -2) {
        trend = 'belowBase';
      } else if (deltaScore >= 10 || deltaWeight >= 0.24) {
        trend = 'surge';
      } else if (deltaScore >= 4 || deltaWeight >= 0.1) {
        trend = 'rising';
      } else {
        trend = 'steady';
      }

      if (deltaScore > 0) {
        const shrink = clamp(deltaScore / Math.max(22, rawSpread * 1.25, 14), 0.14, 0.38);
        startRatio = Number(clamp(endRatio - shrink, MIN_START_RATIO, endRatio - 0.1).toFixed(3));
      } else {
        startRatio = endRatio;
      }
    }

    const palette = resolveOrderedDimensionPalette(index);
    const tierMeta = GROWTH_NEBULA_TIER_META[visualTier];
    const displayWeight = tierMeta.displayWeight;
    const startDisplayWeight = startWeight !== null ? resolveGrowthNebulaTierDisplayWeight(startWeight) : null;
    const isCoreHighlight = !isBalanced && visualTier === 'core';
    const note = adaptTextForStyle(
      buildFocusedNote(item.label, visualTier, trend, isBalanced),
      visualStyle,
    );
    const startNote = adaptTextForStyle(
      buildStartFocusedNote(item.label, trend),
      visualStyle,
    );

    return {
      label: item.label,
      angle,
      endRatio,
      endWeight,
      startRatio,
      startWeight,
      visualTier,
      tierLabel: tierMeta.label,
      displayWeight,
      startDisplayWeight,
      trend,
      colorRgb: palette.rgb,
      tint: palette.tint,
      isCoreHighlight,
      note,
      startNote,
    };
  });

  // 第三步：基于 4 档光芒等级（华芒 / 锋芒 / 光芒 / 星芒）生成覆盖全部维度的全览解读
  const rankedRays = [...rays].sort((a, b) => b.endWeight - a.endWeight);
  const coreRays = rankedRays.filter(ray => ray.visualTier === 'core');
  const highlightLabels = isBalanced ? [] : coreRays.map(ray => ray.label);

  const formatLabels = (list: readonly GrowthRadianceRay[]) => list.map(item => `「${item.label}」`).join('');
  const tierOrder: readonly GrowthNebulaVisualTier[] = ['core', 'rich', 'steady', 'gathering'];
  const tierBuckets = tierOrder
    .map(tier => ({
      tier,
      meta: GROWTH_NEBULA_TIER_META[tier],
      items: rays.filter(ray => ray.visualTier === tier),
    }))
    .filter(bucket => bucket.items.length > 0);

  let summaryText: string;
  if (rays.every(ray => ray.visualTier === 'gathering')) {
    summaryText = `本学期${formatLabels(rays)}皆已点亮星芒，刚刚起步蓄力，未来还有很大发光空间。`;
  } else if (isBalanced && tierBuckets.length === 1) {
    const onlyMeta = tierBuckets[0].meta;
    summaryText = `本学期${formatLabels(rays)}齐现${onlyMeta.label}，各方面光芒均衡（${onlyMeta.stageTag}）。`;
  } else if (isBalanced) {
    const clauses = tierBuckets.map(bucket => `${formatLabels(bucket.items)}${bucket.meta.phrase}，${bucket.meta.stageTag}`);
    summaryText = `本学期各方面光芒均衡：${clauses.join('；')}。`;
  } else {
    const clauses = tierBuckets.map(bucket => `${formatLabels(bucket.items)}${bucket.meta.phrase}，${bucket.meta.stageTag}`);
    summaryText = `${clauses.join('；')}。`;
  }

  return {
    rays,
    highlightLabels,
    isBalanced,
    summaryText: adaptTextForStyle(summaryText, visualStyle),
    startSummaryText,
  };
};
