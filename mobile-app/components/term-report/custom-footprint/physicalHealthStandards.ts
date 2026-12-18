/**
 * 中国小学阶段（1–6 年级）学生体质健康国家标准纯领域引擎
 * 唯一数据依据：中华人民共和国教育部《国家学生体质健康标准（2014年修订）》
 * - 表 1-1 / 1-2：小学男、女生体重指数（BMI）单项评分表（单位：kg/m²）
 * - 表 1-3 / 1-4：小学男、女生肺活量单项评分表（单位：ml）
 * - 表 1-5 / 1-6：小学男、女生 50 米跑单项评分表（单位：秒）
 * - 表 1-7 / 1-8：小学男、女生坐位体前屈单项评分表（单位：cm）
 * - 表 1-9 / 1-10：小学男、女生 1 分钟跳绳单项评分表（单位：个）
 */

export type PrimaryGradeLevel = 1 | 2 | 3 | 4 | 5 | 6;
export type StudentGender = 'male' | 'female';

export type PhysicalMetricId =
  | 'bmi'
  | 'vitalCapacity'
  | 'run50m'
  | 'ropeSkip'
  | 'sitAndReach';

export type PhysicalMetricTone = 'excellent' | 'good' | 'pass' | 'warning';

export interface BmiThresholdRow {
  /** 正常下限（含），低于此值（≤ normalMin - 0.1）为低体重 */
  normalMin: number;
  /** 正常上限（含） */
  normalMax: number;
  /** 超重上限（含），高于此值（≥ overweightMax + 0.1）为肥胖 */
  overweightMax: number;
}

export interface PerformanceThresholdRow {
  /** 及格线（60分） */
  pass: number;
  /** 良好线（80分） */
  good: number;
  /** 优秀线（90分） */
  excellent: number;
  /** 满分线（100分） */
  perfect: number;
}

export interface StandardGaugeSegment {
  label: string;
  rangeText: string;
  tone: PhysicalMetricTone;
  active: boolean;
}

export interface PhysicalMetricEvaluation {
  metricId: PhysicalMetricId;
  metricName: string;
  unit: string;
  valueText: string;
  numericValue: number | null;
  statusLabel: string;
  tone: PhysicalMetricTone;
  cohortLabel: string;
  standardSource: string;
  /** 0–100 标尺定位百分比，用于可视化展示孩子当前所处区间位置 */
  markerPercent: number;
  /** 标尺刻度节点文本（3 个分界值） */
  tickLabels: readonly [string, string, string];
  segments: readonly StandardGaugeSegment[];
  /** 纯静态规则穷举的极简一句话建议（5 指标 × 4 档 = 20 条，不走大模型提示词） */
  advice: string;
}

export const NATIONAL_PHYSICAL_STANDARD_SOURCE = '教育部《国家学生体质健康标准（2014年修订）》';

const GRADE_NAME_MAP: Record<PrimaryGradeLevel, string> = {
  1: '一年级',
  2: '二年级',
  3: '三年级',
  4: '四年级',
  5: '五年级',
  6: '六年级',
};

/** 从年级/班级文本中解析小学 1–6 年级（默认一年级） */
export function parsePrimaryGrade(gradeLabel?: string): PrimaryGradeLevel {
  if (!gradeLabel) return 1;
  if (gradeLabel.includes('六') || /6/.test(gradeLabel)) return 6;
  if (gradeLabel.includes('五') || /5/.test(gradeLabel)) return 5;
  if (gradeLabel.includes('四') || /4/.test(gradeLabel)) return 4;
  if (gradeLabel.includes('三') || /3/.test(gradeLabel)) return 3;
  if (gradeLabel.includes('二') || /2/.test(gradeLabel)) return 2;
  return 1;
}

/** 计算 BMI 指数（体重 kg ÷ 身高 m²，保留 1 位小数） */
export function computeBmi(heightCmRaw: string, weightKgRaw: string): number | null {
  const heightCm = Number.parseFloat(heightCmRaw);
  const weightKg = Number.parseFloat(weightKgRaw);
  if (!Number.isFinite(heightCm) || !Number.isFinite(weightKg) || heightCm <= 40 || weightKg <= 5) {
    return null;
  }
  const heightM = heightCm / 100;
  const bmi = weightKg / (heightM * heightM);
  return Math.round(bmi * 10) / 10;
}

/** 表 1-1 / 1-2：小学 1–6 年级男、女生 BMI 标准（单位：kg/m²） */
export const PRIMARY_BMI_STANDARDS: Record<StudentGender, Record<PrimaryGradeLevel, BmiThresholdRow>> = {
  male: {
    1: { normalMin: 13.5, normalMax: 18.1, overweightMax: 21.0 },
    2: { normalMin: 13.7, normalMax: 18.4, overweightMax: 21.6 },
    3: { normalMin: 13.9, normalMax: 19.1, overweightMax: 22.4 },
    4: { normalMin: 14.2, normalMax: 19.8, overweightMax: 23.2 },
    5: { normalMin: 14.5, normalMax: 20.6, overweightMax: 24.1 },
    6: { normalMin: 14.9, normalMax: 21.3, overweightMax: 24.9 },
  },
  female: {
    1: { normalMin: 13.3, normalMax: 17.3, overweightMax: 20.2 },
    2: { normalMin: 13.5, normalMax: 17.8, overweightMax: 21.0 },
    3: { normalMin: 13.6, normalMax: 18.6, overweightMax: 21.9 },
    4: { normalMin: 13.7, normalMax: 19.4, overweightMax: 22.7 },
    5: { normalMin: 13.8, normalMax: 20.5, overweightMax: 23.8 },
    6: { normalMin: 14.2, normalMax: 20.8, overweightMax: 24.3 },
  },
};

/** 表 1-3 / 1-4：小学 1–6 年级男、女生肺活量标准（单位：ml，越大越好） */
export const PRIMARY_VITAL_CAPACITY_STANDARDS: Record<StudentGender, Record<PrimaryGradeLevel, PerformanceThresholdRow>> = {
  male: {
    1: { pass: 700, good: 1300, excellent: 1500, perfect: 1700 },
    2: { pass: 800, good: 1500, excellent: 1800, perfect: 2000 },
    3: { pass: 900, good: 1700, excellent: 2100, perfect: 2300 },
    4: { pass: 1100, good: 1900, excellent: 2400, perfect: 2600 },
    5: { pass: 1300, good: 2200, excellent: 2700, perfect: 2900 },
    6: { pass: 1500, good: 2500, excellent: 3000, perfect: 3200 },
  },
  female: {
    1: { pass: 600, good: 1000, excellent: 1200, perfect: 1400 },
    2: { pass: 700, good: 1200, excellent: 1400, perfect: 1600 },
    3: { pass: 800, good: 1400, excellent: 1600, perfect: 1800 },
    4: { pass: 900, good: 1600, excellent: 1800, perfect: 2000 },
    5: { pass: 1050, good: 1850, excellent: 2050, perfect: 2250 },
    6: { pass: 1200, good: 2100, excellent: 2300, perfect: 2500 },
  },
};

/** 表 1-5 / 1-6：小学 1–6 年级男、女生 50 米跑标准（单位：秒，用时越短越好） */
export const PRIMARY_RUN_50M_STANDARDS: Record<StudentGender, Record<PrimaryGradeLevel, PerformanceThresholdRow>> = {
  male: {
    1: { pass: 12.6, good: 10.6, excellent: 10.4, perfect: 10.2 },
    2: { pass: 12.0, good: 10.0, excellent: 9.8, perfect: 9.6 },
    3: { pass: 11.5, good: 9.5, excellent: 9.3, perfect: 9.1 },
    4: { pass: 11.1, good: 9.1, excellent: 8.9, perfect: 8.7 },
    5: { pass: 10.8, good: 8.8, excellent: 8.6, perfect: 8.4 },
    6: { pass: 10.6, good: 8.6, excellent: 8.4, perfect: 8.2 },
  },
  female: {
    1: { pass: 13.8, good: 11.8, excellent: 11.2, perfect: 11.0 },
    2: { pass: 12.8, good: 10.8, excellent: 10.2, perfect: 10.0 },
    3: { pass: 12.0, good: 10.0, excellent: 9.4, perfect: 9.2 },
    4: { pass: 11.5, good: 9.5, excellent: 8.9, perfect: 8.7 },
    5: { pass: 11.1, good: 9.1, excellent: 8.5, perfect: 8.3 },
    6: { pass: 11.0, good: 9.0, excellent: 8.4, perfect: 8.2 },
  },
};

/** 表 1-9 / 1-10：小学 1–6 年级男、女生 1 分钟跳绳标准（单位：个，越多越好） */
export const PRIMARY_ROPE_SKIP_STANDARDS: Record<StudentGender, Record<PrimaryGradeLevel, PerformanceThresholdRow>> = {
  male: {
    1: { pass: 17, good: 87, excellent: 99, perfect: 109 },
    2: { pass: 25, good: 95, excellent: 107, perfect: 117 },
    3: { pass: 34, good: 104, excellent: 116, perfect: 126 },
    4: { pass: 45, good: 115, excellent: 127, perfect: 137 },
    5: { pass: 56, good: 126, excellent: 138, perfect: 148 },
    6: { pass: 65, good: 135, excellent: 147, perfect: 157 },
  },
  female: {
    1: { pass: 17, good: 87, excellent: 103, perfect: 117 },
    2: { pass: 27, good: 97, excellent: 113, perfect: 127 },
    3: { pass: 39, good: 109, excellent: 125, perfect: 139 },
    4: { pass: 49, good: 119, excellent: 135, perfect: 149 },
    5: { pass: 58, good: 128, excellent: 144, perfect: 158 },
    6: { pass: 66, good: 136, excellent: 152, perfect: 166 },
  },
};

/** 表 1-7 / 1-8：小学 1–6 年级男、女生坐位体前屈标准（单位：cm，越大越好） */
export const PRIMARY_SIT_AND_REACH_STANDARDS: Record<StudentGender, Record<PrimaryGradeLevel, PerformanceThresholdRow>> = {
  male: {
    1: { pass: 0.0, good: 11.0, excellent: 13.0, perfect: 16.1 },
    2: { pass: -0.4, good: 10.6, excellent: 13.2, perfect: 16.2 },
    3: { pass: -0.8, good: 10.2, excellent: 13.4, perfect: 16.3 },
    4: { pass: -2.2, good: 9.8, excellent: 13.6, perfect: 16.4 },
    5: { pass: -2.6, good: 9.4, excellent: 13.8, perfect: 16.5 },
    6: { pass: -4.0, good: 9.0, excellent: 14.0, perfect: 16.6 },
  },
  female: {
    1: { pass: 2.4, good: 13.4, excellent: 16.0, perfect: 18.6 },
    2: { pass: 2.3, good: 13.3, excellent: 16.3, perfect: 18.9 },
    3: { pass: 2.2, good: 13.2, excellent: 16.6, perfect: 19.2 },
    4: { pass: 2.1, good: 13.1, excellent: 16.9, perfect: 19.5 },
    5: { pass: 2.0, good: 13.0, excellent: 17.2, perfect: 19.8 },
    6: { pass: 1.9, good: 12.9, excellent: 17.5, perfect: 19.9 },
  },
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const formatOneDecimal = (value: number) => Number(value.toFixed(1)).toString();

/**
 * 将数值映射到 4 等宽分段标尺（每段 25% 宽度）中的精准百分比位置，
 * 保证指针永远落在其真实归属的区间段内，不会出现跨界错位。
 */
function mapToFourSegmentPercent(
  value: number,
  b1: number,
  b2: number,
  b3: number,
  lowerBetter = false,
): number {
  if (!lowerBetter) {
    if (value < b1) {
      const span = Math.max(1, (b2 - b1) * 0.8);
      const ratio = clamp((value - (b1 - span)) / span, 0.08, 0.92);
      return Math.round(ratio * 25);
    }
    if (value < b2) {
      const ratio = clamp((value - b1) / Math.max(0.01, b2 - b1), 0.06, 0.94);
      return Math.round(25 + ratio * 25);
    }
    if (value < b3) {
      const ratio = clamp((value - b2) / Math.max(0.01, b3 - b2), 0.06, 0.94);
      return Math.round(50 + ratio * 25);
    }
    const span = Math.max(1, (b3 - b2) * 1.1);
    const ratio = clamp((value - b3) / span, 0.08, 0.92);
    return Math.round(75 + ratio * 25);
  }

  // 越小越好（如 50 米跑：> pass 待提高 → (good, pass] 及格 → (excellent, good] 良好 → ≤ excellent 优秀）
  if (value > b1) {
    const span = Math.max(0.8, (b1 - b2) * 0.8);
    const ratio = clamp(((b1 + span) - value) / span, 0.08, 0.92);
    return Math.round(ratio * 25);
  }
  if (value > b2) {
    const ratio = clamp((b1 - value) / Math.max(0.01, b1 - b2), 0.06, 0.94);
    return Math.round(25 + ratio * 25);
  }
  if (value > b3) {
    const ratio = clamp((b2 - value) / Math.max(0.01, b2 - b3), 0.06, 0.94);
    return Math.round(50 + ratio * 25);
  }
  const span = Math.max(0.4, (b2 - b3) * 1.5);
  const ratio = clamp((b3 - value) / span, 0.08, 0.92);
  return Math.round(75 + ratio * 25);
}

/** 评估 BMI 指数并返回国家标准区间、指针位置、当前状态解读与成长方向 */
export function evaluateBmiStandard(
  bmi: number | null,
  grade: PrimaryGradeLevel,
  gender: StudentGender,
): PhysicalMetricEvaluation {
  const row = PRIMARY_BMI_STANDARDS[gender][grade];
  const cohortLabel = `${GRADE_NAME_MAP[grade]}${gender === 'female' ? '女生' : '男生'}`;
  const lowMax = Number((row.normalMin - 0.1).toFixed(1));
  const overweightMin = Number((row.normalMax + 0.1).toFixed(1));
  const obeseMin = Number((row.overweightMax + 0.1).toFixed(1));

  let activeIdx = 1;
  let statusLabel = '待录入';
  let tone: PhysicalMetricTone = 'good';
  let advice = '补充身高与体重后即可自动对照国家标准查看。';
  let markerPercent = 37;

  if (bmi !== null) {
    if (bmi < row.normalMin) {
      activeIdx = 0;
      statusLabel = '低体重';
      tone = 'good';
      advice = '保证规律三餐与奶蛋优质蛋白，搭配适度户外运动强健体格。';
      markerPercent = mapToFourSegmentPercent(bmi, row.normalMin, row.normalMax, row.overweightMax, false);
    } else if (bmi <= row.normalMax) {
      activeIdx = 1;
      statusLabel = '正常';
      tone = 'excellent';
      advice = '体格匀称健康，继续保持均衡饮食与每天 1 小时户外运动。';
      const ratio = clamp((bmi - row.normalMin) / Math.max(0.1, row.normalMax - row.normalMin), 0.08, 0.92);
      markerPercent = Math.round(25 + ratio * 25);
    } else if (bmi <= row.overweightMax) {
      activeIdx = 2;
      statusLabel = '超重';
      tone = 'pass';
      advice = '少喝含糖饮料与油炸零食，每天坚持 30 分钟以上有氧运动。';
      const ratio = clamp((bmi - row.normalMax) / Math.max(0.1, row.overweightMax - row.normalMax), 0.08, 0.92);
      markerPercent = Math.round(50 + ratio * 25);
    } else {
      activeIdx = 3;
      statusLabel = '肥胖';
      tone = 'warning';
      advice = '控糖减油不节食，每周安排 4–5 次游泳、骑行或跳绳等运动。';
      const span = Math.max(2, row.overweightMax - row.normalMax);
      const ratio = clamp((bmi - row.overweightMax) / span, 0.1, 0.92);
      markerPercent = Math.round(75 + ratio * 25);
    }
  }

  return {
    metricId: 'bmi',
    metricName: 'BMI 指数',
    unit: 'kg/m²',
    valueText: bmi !== null ? bmi.toFixed(1) : '—',
    numericValue: bmi,
    statusLabel,
    tone,
    cohortLabel,
    standardSource: NATIONAL_PHYSICAL_STANDARD_SOURCE,
    markerPercent,
    tickLabels: [`${row.normalMin}`, `${row.normalMax}`, `${row.overweightMax}`],
    segments: [
      { label: '低体重', rangeText: `≤${lowMax}`, tone: 'good', active: bmi !== null && activeIdx === 0 },
      { label: '正常', rangeText: `${row.normalMin}–${row.normalMax}`, tone: 'excellent', active: bmi !== null && activeIdx === 1 },
      { label: '超重', rangeText: `${overweightMin}–${row.overweightMax}`, tone: 'pass', active: bmi !== null && activeIdx === 2 },
      { label: '肥胖', rangeText: `≥${obeseMin}`, tone: 'warning', active: bmi !== null && activeIdx === 3 },
    ],
    advice,
  };
}

/** 评估肺活量 / 50米跑 / 1分钟跳绳 / 坐位体前屈并匹配纯静态国家标准档位与一句话建议 */
export function evaluatePerformanceMetric(
  metricId: Exclude<PhysicalMetricId, 'bmi'>,
  rawValue: string,
  grade: PrimaryGradeLevel,
  gender: StudentGender,
): PhysicalMetricEvaluation {
  const numeric = Number.parseFloat(rawValue);
  const valid = Number.isFinite(numeric);
  const cohortLabel = `${GRADE_NAME_MAP[grade]}${gender === 'female' ? '女生' : '男生'}`;

  const configMap: Record<
    Exclude<PhysicalMetricId, 'bmi'>,
    {
      name: string;
      unit: string;
      lowerBetter: boolean;
      row: PerformanceThresholdRow;
      adviceByTier: Record<PhysicalMetricTone, string>;
    }
  > = {
    vitalCapacity: {
      name: '肺活量',
      unit: 'ml',
      lowerBetter: false,
      row: PRIMARY_VITAL_CAPACITY_STANDARDS[gender][grade],
      adviceByTier: {
        excellent: '心肺耐力出色，继续保持慢跑、游泳或朗读唱歌等好习惯。',
        good: '心肺基础良好，每天 15 分钟慢跑或跳绳即可稳步冲刺优秀。',
        pass: '适当增加户外奔跑、骑行等有氧活动频次，逐步增强心肺功能。',
        warning: '从轻松的户外快走、亲子跳绳和深呼吸小游戏开始，每周坚持 3–4 次。',
      },
    },
    run50m: {
      name: '50米跑',
      unit: '秒',
      lowerBetter: true,
      row: PRIMARY_RUN_50M_STANDARDS[gender][grade],
      adviceByTier: {
        excellent: '速度与爆发力突出，保持日常热身习惯并注意保护踝膝关节。',
        good: '速度素质不错，平时多练摆臂与高抬腿小步跑，提升冲刺步频。',
        pass: '多玩短距离折返跑、追逐游戏，在趣味奔跑中提升起跑反应。',
        warning: '先从放松摆臂和前脚掌轻快小跑练起，慢慢建立奔跑节奏感。',
      },
    },
    ropeSkip: {
      name: '1分钟跳绳',
      unit: '个',
      lowerBetter: false,
      row: PRIMARY_ROPE_SKIP_STANDARDS[gender][grade],
      adviceByTier: {
        excellent: '手脚协调与节奏很稳，继续保持轻松愉快的日常跳绳习惯。',
        good: '跳绳连贯性不错，大臂贴身用手腕发力摇绳，减少停顿即可冲优。',
        pass: '每天练 2–3 组 30 秒定时跳，先求少绊绳再逐步加快节奏。',
        warning: '先从无绳原地小跳找节奏开始，每天练 5 分钟很快就能连跳起来。',
      },
    },
    sitAndReach: {
      name: '坐位体前屈',
      unit: 'cm',
      lowerBetter: false,
      row: PRIMARY_SIT_AND_REACH_STANDARDS[gender][grade],
      adviceByTier: {
        excellent: '身体柔韧性出色，运动后保持温和拉伸习惯即可长期维持。',
        good: '柔韧性基础良好，运动后每天温和拉伸腿后侧 2 分钟即可冲优。',
        pass: '充分热身后多做坐姿前屈、蝴蝶式伸展，坚持几周进步明显。',
        warning: '切忌硬压，每天运动热身后温和慢拉伸 1–2 分钟，循序渐进提升。',
      },
    },
  };

  const cfg = configMap[metricId];
  const { row, lowerBetter, unit, name } = cfg;

  let activeIdx = 0;
  let statusLabel = '待录入';
  let tone: PhysicalMetricTone = 'warning';
  let markerPercent = 12;

  if (valid) {
    const reachedExcellent = lowerBetter ? numeric <= row.excellent : numeric >= row.excellent;
    const reachedGood = lowerBetter ? numeric <= row.good : numeric >= row.good;
    const reachedPass = lowerBetter ? numeric <= row.pass : numeric >= row.pass;

    if (reachedExcellent) {
      activeIdx = 3;
      statusLabel = '优秀';
      tone = 'excellent';
    } else if (reachedGood) {
      activeIdx = 2;
      statusLabel = '良好';
      tone = 'good';
    } else if (reachedPass) {
      activeIdx = 1;
      statusLabel = '及格';
      tone = 'pass';
    } else {
      activeIdx = 0;
      statusLabel = '待提高';
      tone = 'warning';
    }
    markerPercent = mapToFourSegmentPercent(numeric, row.pass, row.good, row.excellent, lowerBetter);
  }

  const fmtRange = lowerBetter
    ? {
        low: `>${row.pass}`,
        pass: `${row.good}–${row.pass}`,
        good: `${row.excellent}–${row.good}`,
        exc: `≤${row.excellent}`,
      }
    : {
        low: `<${row.pass}`,
        pass: `${row.pass}–${row.good}`,
        good: `${row.good}–${row.excellent}`,
        exc: `≥${row.excellent}`,
      };

  return {
    metricId,
    metricName: name,
    unit,
    valueText: valid ? rawValue : '—',
    numericValue: valid ? numeric : null,
    statusLabel,
    tone,
    cohortLabel,
    standardSource: NATIONAL_PHYSICAL_STANDARD_SOURCE,
    markerPercent,
    tickLabels: [`${row.pass}`, `${row.good}`, `${row.excellent}`],
    segments: [
      { label: '待提高', rangeText: fmtRange.low, tone: 'warning', active: valid && activeIdx === 0 },
      { label: '及格', rangeText: fmtRange.pass, tone: 'pass', active: valid && activeIdx === 1 },
      { label: '良好', rangeText: fmtRange.good, tone: 'good', active: valid && activeIdx === 2 },
      { label: '优秀', rangeText: fmtRange.exc, tone: 'excellent', active: valid && activeIdx === 3 },
    ],
    advice: valid ? cfg.adviceByTier[tone] : '录入数值后即可自动对照国家标准查看。',
  };
}
