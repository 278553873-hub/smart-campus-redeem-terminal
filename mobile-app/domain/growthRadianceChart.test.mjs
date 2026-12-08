import assert from 'node:assert/strict';
import { buildGrowthRadianceModel } from './growthRadianceChart.ts';

// 1. 4 维学校指标（如青禾实验小学）：保底不断光 + 精准识别闪光方向 + 无分数文案
const fourDimModel = buildGrowthRadianceModel(
  [
    { label: '健康向上', score: 74 },
    { label: '乐学善思', score: 94 },
    { label: '实践创新', score: 68 },
    { label: '自主担当', score: 86 },
  ],
  [
    { label: '健康向上', score: 58 },
    { label: '乐学善思', score: 74 },
    { label: '实践创新', score: 54 },
    { label: '自主担当', score: 68 },
  ],
);

assert.equal(fourDimModel.rays.length, 4, '应自适应 4 维学校指标');
assert.equal(fourDimModel.isBalanced, false);
assert.deepEqual(fourDimModel.highlightLabels, ['乐学善思', '自主担当'], '应识别最耀眼的双核心方向');

for (const ray of fourDimModel.rays) {
  assert.ok(ray.endRatio >= 0.48 && ray.endRatio <= 1, `${ray.label} 光束应保持在 [0.48, 1.0] 饱满区间`);
  assert.ok(ray.startRatio !== null && ray.startRatio < ray.endRatio, `${ray.label} 期初微光应位于期末光束内侧`);
  assert.doesNotMatch(ray.note, /\d+分|排名|平均/, '微语中不应出现分数、排名或平均比较');
}
assert.doesNotMatch(fourDimModel.summaryText, /\d+/, '光芒总结文案不应暴露具体分值');
assert.match(fourDimModel.summaryText, /乐学善思.*自主担当/);

// 2. 5 维均衡发展学生：不强行分高低，全部舒展均衡
const balancedModel = buildGrowthRadianceModel([
  { label: '崇德', score: 80 },
  { label: '求知', score: 81 },
  { label: '向阳', score: 80 },
  { label: '尚美', score: 82 },
  { label: '躬行', score: 81 },
]);
assert.equal(balancedModel.isBalanced, true);
assert.deepEqual(balancedModel.highlightLabels, []);
assert.match(balancedModel.summaryText, /均衡/);
for (const ray of balancedModel.rays) {
  assert.equal(ray.endRatio, 0.78);
}

console.log('growthRadianceChart 光芒图算法与文案测试通过');
