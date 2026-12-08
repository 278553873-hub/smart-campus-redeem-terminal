export interface GrowthRadianceDimensionInput {
  label: string;
  score: number;
}

export interface GrowthRadianceRay {
  label: string;
  /** 角度（弧度，正上方 -PI/2 起顺时针均匀分布） */
  angle: number;
  /** 期末光芒相对长度，柔和映射在 [0.48, 1.0]，确保每束光饱满不断光 */
  endRatio: number;
  /** 期初微光相对长度（若提供期初数据），严格不高于期末光束以表达自我成长 */
  startRatio: number | null;
  /** 是否属于本学期最耀眼的 1～2 束核心光芒 */
  isCoreHighlight: boolean;
  /** 点击该束光芒时的正向观察微语（无分数、无横向比较） */
  note: string;
}

export interface GrowthRadianceModel {
  rays: GrowthRadianceRay[];
  highlightLabels: string[];
  isBalanced: boolean;
  summaryText: string;
}

const MIN_RAY_RATIO = 0.48;
const MAX_RAY_RATIO = 1.0;
const BALANCED_RAY_RATIO = 0.78;
const MIN_START_RATIO = 0.34;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * 将学生的各一级维度成长数据转化为「成长光芒图」几何与叙事模型：
 * - 不暴露具体分数、满分刻度或班级平均，用光芒相对舒展程度体现个体差异性；
 * - 所有维度享有 48% 保底饱满长度，绝不出现“秃角 / 断光”引发的焦虑感；
 * - 识别 1～2 个最耀眼方向，生成温暖积极的自然语言小结。
 */
export const buildGrowthRadianceModel = (
  dimensions: readonly GrowthRadianceDimensionInput[],
  startDimensions?: readonly GrowthRadianceDimensionInput[],
): GrowthRadianceModel => {
  if (dimensions.length === 0) {
    return {
      rays: [],
      highlightLabels: [],
      isBalanced: true,
      summaryText: '每一份日常成长，都在汇聚成属于你的光芒。',
    };
  }

  const scores = dimensions.map(item => Number.isFinite(item.score) ? item.score : 0);
  const maxScore = Math.max(...scores);
  const minScore = Math.min(...scores);
  const spread = maxScore - minScore;
  const isBalanced = spread <= 2;

  const startMap = new Map<string, number>();
  (startDimensions ?? []).forEach((item, idx) => {
    const key = item.label || String(idx);
    startMap.set(key, Number.isFinite(item.score) ? item.score : 0);
  });

  // 识别核心闪光方向（最多 2 个；均衡发展时不强行分高低）
  const rankedIndices = dimensions
    .map((item, index) => ({ index, label: item.label, score: scores[index] }))
    .sort((a, b) => b.score - a.score || a.index - b.index);

  const coreIndexSet = new Set<number>();
  if (!isBalanced && rankedIndices.length > 0) {
    coreIndexSet.add(rankedIndices[0].index);
    if (rankedIndices.length >= 2) {
      const gapToFirst = rankedIndices[0].score - rankedIndices[1].score;
      // 第 2 名较突出（距离最高项不超过跨度的 45% 且高于最低项）时，并列点亮为双主光芒
      if (gapToFirst <= Math.max(4, spread * 0.45) && rankedIndices[1].score > minScore) {
        coreIndexSet.add(rankedIndices[1].index);
      }
    }
  }

  const total = dimensions.length;
  const rays: GrowthRadianceRay[] = dimensions.map((item, index) => {
    const angle = (Math.PI * 2 * index) / total - Math.PI / 2;
    const score = scores[index];
    const normalized = isBalanced
      ? BALANCED_RAY_RATIO
      : MIN_RAY_RATIO + ((score - minScore) / spread) * (MAX_RAY_RATIO - MIN_RAY_RATIO);
    const endRatio = Number(clamp(normalized, MIN_RAY_RATIO, MAX_RAY_RATIO).toFixed(3));

    const startScore = startMap.has(item.label)
      ? startMap.get(item.label)!
      : startDimensions?.[index]?.score;

    let startRatio: number | null = null;
    if (typeof startScore === 'number' && Number.isFinite(startScore)) {
      const delta = Math.max(0, score - startScore);
      const shrink = clamp(delta / Math.max(25, spread * 1.4, 15), 0.1, 0.34);
      startRatio = Number(clamp(endRatio - shrink, MIN_START_RATIO, endRatio - 0.08).toFixed(3));
    }

    const isCoreHighlight = coreIndexSet.has(index);
    const grewVisibly = typeof startScore === 'number' && score - startScore >= 8;

    let note: string;
    if (isBalanced) {
      note = `「${item.label}」稳步发光，与其他方向一起汇成舒展均衡的成长力量。`;
    } else if (isCoreHighlight && grewVisibly) {
      note = `「${item.label}」是你本学期绽放得格外耀眼的方向，光芒较期初明显向外舒展。`;
    } else if (isCoreHighlight) {
      note = `「${item.label}」是你本学期最具代表性的闪光特质，持续释放着亮眼能量。`;
    } else if (grewVisibly) {
      note = `「${item.label}」一直在悄然积蓄光亮，这学期相比期初又向外长出了一圈。`;
    } else {
      note = `「${item.label}」在日常陪伴中稳稳发光，正孕育着更多新的可能。`;
    }

    return {
      label: item.label,
      angle,
      endRatio,
      startRatio,
      isCoreHighlight,
      note,
    };
  });

  const highlightLabels = rankedIndices
    .filter(item => coreIndexSet.has(item.index))
    .map(item => item.label);

  const summaryText = isBalanced
    ? '本学期，你在各个方向的光芒都舒展均衡、稳稳绽放。'
    : highlightLabels.length >= 2
      ? `本学期，你在「${highlightLabels[0]}」与「${highlightLabels[1]}」方向的光芒最为耀眼。`
      : `本学期，你在「${highlightLabels[0]}」方向的光芒尤为耀眼，其他方向也在稳步蓄光。`;

  return {
    rays,
    highlightLabels,
    isBalanced,
    summaryText,
  };
};
