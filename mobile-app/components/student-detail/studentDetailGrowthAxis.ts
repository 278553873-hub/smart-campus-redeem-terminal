export interface StudentGrowthAxisRange {
    minValue: number;
    maxValue: number;
    yAxisInterval: number;
}

const AXIS_SEGMENT_COUNT = 3;
const MIN_AXIS_INTERVAL = 5;
const NICE_INTERVAL_FACTORS = [1, 2, 2.5, 5] as const;

function nextNiceIntegerInterval(stepIndex: number): number {
    const decade = Math.floor(stepIndex / NICE_INTERVAL_FACTORS.length);
    const factor = NICE_INTERVAL_FACTORS[stepIndex % NICE_INTERVAL_FACTORS.length];
    return Math.round(factor * 10 ** decade);
}

/**
 * 为「五育成长曲线」计算规整的整数纵轴刻度：
 * - 固定 3 段 4 条刻度线（maxValue = minValue + 3 * yAxisInterval），切换指标时网格节奏稳定；
 * - 步长至少为 5（最小总跨度 15 分），彻底消除 0.5 / 1.5 小数刻度与 1~2 分微小波动被过度放大的问题；
 * - 全 0 场景固定输出 0 / 5 / 10 / 15；非零平稳值（如 60）留出上下呼吸区（55 / 60 / 65 / 70）。
 */
export function getStudentGrowthAxisRange(values: readonly number[]): StudentGrowthAxisRange {
    const finiteValues = values.filter(Number.isFinite);
    if (finiteValues.length === 0) {
        return { minValue: 0, maxValue: MIN_AXIS_INTERVAL * AXIS_SEGMENT_COUNT, yAxisInterval: MIN_AXIS_INTERVAL };
    }

    const lowest = Math.min(...finiteValues);
    const highest = Math.max(...finiteValues);

    if (lowest === highest) {
        if (lowest === 0) {
            return { minValue: 0, maxValue: MIN_AXIS_INTERVAL * AXIS_SEGMENT_COUNT, yAxisInterval: MIN_AXIS_INTERVAL };
        }
        const rawMin = Math.floor((lowest - 1) / MIN_AXIS_INTERVAL) * MIN_AXIS_INTERVAL;
        const minValue = lowest > 0 ? Math.max(0, rawMin) : rawMin;
        return {
            minValue,
            maxValue: minValue + MIN_AXIS_INTERVAL * AXIS_SEGMENT_COUNT,
            yAxisInterval: MIN_AXIS_INTERVAL,
        };
    }

    const requiredTop = highest + (highest > 0 ? 1 : 0);

    for (let stepIndex = 0; stepIndex < 48; stepIndex += 1) {
        const interval = nextNiceIntegerInterval(stepIndex);
        if (interval < MIN_AXIS_INTERVAL) continue;

        let minValue = Math.floor(lowest / interval) * interval;
        if (lowest >= 0) minValue = Math.max(0, minValue);

        // 非零起点恰好压在底轴线上时，若下移一档仍能完整容纳高点，则优先留出底部呼吸空间。
        if (lowest > 0 && minValue === lowest) {
            const shiftedMin = minValue - interval;
            if (shiftedMin >= 0 && shiftedMin + interval * AXIS_SEGMENT_COUNT >= requiredTop) {
                minValue = shiftedMin;
            }
        }

        const maxValue = minValue + interval * AXIS_SEGMENT_COUNT;
        if (minValue <= lowest && maxValue >= requiredTop) {
            return { minValue, maxValue, yAxisInterval: interval };
        }
    }

    const fallbackInterval = Math.max(MIN_AXIS_INTERVAL, Math.ceil((highest - lowest + 2) / AXIS_SEGMENT_COUNT));
    const minValue = lowest >= 0
        ? Math.max(0, Math.floor(lowest / fallbackInterval) * fallbackInterval)
        : Math.floor(lowest / fallbackInterval) * fallbackInterval;
    return {
        minValue,
        maxValue: minValue + fallbackInterval * AXIS_SEGMENT_COUNT,
        yAxisInterval: fallbackInterval,
    };
}
