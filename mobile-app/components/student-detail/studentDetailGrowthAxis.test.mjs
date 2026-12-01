import assert from 'node:assert/strict';
import { getStudentGrowthAxisRange } from './studentDetailGrowthAxis.ts';

const assertAxis = (values, expected, message) => {
  const actual = getStudentGrowthAxisRange(values);
  assert.deepEqual(actual, expected, message);
  assert.equal(Number.isInteger(actual.yAxisInterval), true, '纵轴刻度步长必须为整数。');
  assert.equal(actual.yAxisInterval >= 5, true, '纵轴刻度步长不得小于 5。');
  assert.equal(actual.maxValue - actual.minValue, actual.yAxisInterval * 3, '纵轴必须固定为 3 段 4 条刻度线。');
};

assertAxis([], { minValue: 0, maxValue: 15, yAxisInterval: 5 }, '空数据时应回退到 0 / 5 / 10 / 15。');
assertAxis([0, 0, 0], { minValue: 0, maxValue: 15, yAxisInterval: 5 }, '全 0 场景（乐创）应固定为 0 / 5 / 10 / 15，不出现 0.5 小数刻度。');
assertAxis([0, 2, 5], { minValue: 0, maxValue: 15, yAxisInterval: 5 }, '低正分起步应使用 0 / 5 / 10 / 15。');
assertAxis([60, 60, 60], { minValue: 55, maxValue: 70, yAxisInterval: 5 }, '恒定 60 分应平稳落于 55 / 60 / 65 / 70。');
assertAxis([67, 71, 75], { minValue: 65, maxValue: 80, yAxisInterval: 5 }, '崇德常规增长应使用 65 / 70 / 75 / 80。');
assertAxis([62, 70, 73], { minValue: 60, maxValue: 75, yAxisInterval: 5 }, '求知常规增长应使用 60 / 65 / 70 / 75。');
assertAxis([60, 65, 68], { minValue: 55, maxValue: 70, yAxisInterval: 5 }, '尚美从 60 起步应下移留白至 55 / 60 / 65 / 70。');
assertAxis([60, 68, 75], { minValue: 50, maxValue: 80, yAxisInterval: 10 }, '跨度达到 15 分时应升级为步长 10（50 / 60 / 70 / 80）。');
assertAxis([55, 78, 104], { minValue: 50, maxValue: 125, yAxisInterval: 25 }, '超过 100 分时应规整映射到 50 / 75 / 100 / 125。');
assertAxis([-6, -3, -1], { minValue: -10, maxValue: 5, yAxisInterval: 5 }, '负分趋势应保留负数刻度并包含零点。');
assertAxis([-4, 2, 8], { minValue: -5, maxValue: 10, yAxisInterval: 5 }, '跨零小跨度应紧贴映射到 -5 / 0 / 5 / 10。');
assertAxis([-6, 2, 11], { minValue: -10, maxValue: 20, yAxisInterval: 10 }, '跨零大跨度应平滑升级至 -10 / 0 / 10 / 20。');
assertAxis([60.5, 62.5, 64.5], { minValue: 60, maxValue: 75, yAxisInterval: 5 }, '含小数分值时纵轴刻度仍应保持整数。');

console.log('✅ studentDetailGrowthAxis 全部 13 组刻度用例通过');
