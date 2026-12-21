import assert from 'node:assert/strict';
import {
  buildGrowthRadianceModel,
  GROWTH_NEBULA_TIER_LADDER,
  GROWTH_SOLAR_BEAM_SPECS,
  resolveGrowthSolarBeamSpec,
} from './growthRadianceChart.ts';

assert.deepEqual(
  GROWTH_NEBULA_TIER_LADDER.map(item => item.label),
  ['星芒', '光芒', '锋芒', '华芒'],
  '四阶光芒标尺顺序必须严格由低到高：星芒 → 光芒 → 锋芒 → 华芒',
);

// 1. 4 维学校指标（常见 60 基础分）：图文档位一致 + 无分数文案 + 精简字数
const fourDimModel = buildGrowthRadianceModel(
  [
    { label: '健康向上', score: 74, baseScore: 60 },
    { label: '乐学善思', score: 94, baseScore: 60 },
    { label: '实践创新', score: 68, baseScore: 60 },
    { label: '自主担当', score: 90, baseScore: 60 },
  ],
  [
    { label: '健康向上', score: 62 },
    { label: '乐学善思', score: 74 },
    { label: '实践创新', score: 60 },
    { label: '自主担当', score: 70 },
  ],
);

assert.equal(fourDimModel.rays.length, 4, '应自适应 4 维学校指标');
assert.equal(fourDimModel.isBalanced, false);
assert.deepEqual(fourDimModel.highlightLabels, ['乐学善思', '自主担当'], '两个 T1 档应同时识别为突出方向');
assert.equal(fourDimModel.rays[2].visualTier, 'gathering', '相对最低分应落在 T4 星芒档');
assert.equal(fourDimModel.rays[2].tierLabel, '星芒', 'T4 等级名称应为「星芒」');
assert.equal(fourDimModel.rays[1].tierLabel, '华芒', 'T1 等级名称应为「华芒」');
assert.match(fourDimModel.rays[2].note, /星芒/, 'T4 星芒档文案必须围绕星芒表达');
assert.ok(fourDimModel.rays[1].displayWeight - fourDimModel.rays[2].displayWeight >= 0.9, '四档图形权重差异应明显拉开');

for (const ray of fourDimModel.rays) {
  assert.ok(ray.endRatio >= 0.48 && ray.endRatio <= 1, `${ray.label} 兼容口径应在 [0.48, 1.0]`);
  assert.ok(ray.endWeight >= 0.04 && ray.endWeight <= 1, `${ray.label} 视觉权重应在 [0.04, 1.0]`);
  assert.ok(ray.startWeight !== null && ray.startWeight < ray.endWeight, `${ray.label} 正向成长时期初权重应低于期末`);
  assert.equal(ray.colorRgb.length, 3, `${ray.label} 应分配星云 RGB 色彩`);
  assert.match(ray.tint, /^#[0-9A-F]{6}$/i, `${ray.label} 应分配图例亮色`);
  assert.doesNotMatch(ray.note, /\d+分|排名|平均|负分|扣分|太差/, '微语中不应出现分数、排名或负向刺耳词');
  assert.ok(ray.note.length <= 36, `${ray.label} 文案应精简克制，当前：${ray.note}`);
  assert.ok(ray.startNote.length > 0 && ray.startNote.length <= 38, `${ray.label} 应生成精简期初说明`);
}
assert.doesNotMatch(fourDimModel.summaryText, /\d+/, '总评不应暴露具体分值');
assert.match(fourDimModel.summaryText, /乐学善思.*自主担当/);
for (const ray of fourDimModel.rays) {
  assert.ok(fourDimModel.summaryText.includes(ray.label), `全览总评应覆盖所有维度，缺少：${ray.label}`);
}
assert.match(fourDimModel.startSummaryText, /学期开始/);

// 2. 5 维均衡发展（极差 <= 4）：不强行制造极细丝，全部保持匀称饱满
const balancedModel = buildGrowthRadianceModel([
  { label: '崇德', score: 80 },
  { label: '求知', score: 82 },
  { label: '向阳', score: 79 },
  { label: '尚美', score: 83 },
  { label: '躬行', score: 81 },
]);
assert.equal(balancedModel.isBalanced, true);
assert.deepEqual(balancedModel.highlightLabels, []);
assert.match(balancedModel.summaryText, /均衡/);
for (const ray of balancedModel.rays) {
  assert.ok(ray.endWeight >= 0.5, '均衡态不应把任何旋臂压成极细丝');
  assert.match(ray.note, /均衡/);
}

// 3. 真实六育学校场景（0 基础分 + 极度悬殊量纲 + 极端负分 -114）
const realSixSchoolModel = buildGrowthRadianceModel(
  [
    { label: '求真', score: 64, baseScore: 0, referenceMedian: 63.5, referenceMax: 109 },
    { label: '乐健', score: 22, baseScore: 0, referenceMedian: 22.0, referenceMax: 55 },
    { label: '尚美', score: 26, baseScore: 0, referenceMedian: 14.0, referenceMax: 30 },
    { label: '悦群', score: 3, baseScore: 0, referenceMedian: 3.0, referenceMax: 12 },
    { label: '从善', score: -114, baseScore: 0, referenceMedian: 3.0, referenceMax: 32 },
    { label: '学活', score: 4, baseScore: 0, referenceMedian: 1.0, referenceMax: 4 },
  ],
  [
    { label: '求真', score: 0 },
    { label: '乐健', score: 0 },
    { label: '尚美', score: 0 },
    { label: '悦群', score: 0 },
    { label: '从善', score: 0 },
    { label: '学活', score: 0 },
  ],
);

assert.deepEqual(realSixSchoolModel.rays[0].colorRgb, [79, 178, 255], '第 1 育应为晴空星蓝');
assert.deepEqual(realSixSchoolModel.rays[1].colorRgb, [255, 210, 77], '第 2 育应为晨光流金');
assert.deepEqual(realSixSchoolModel.rays[5].colorRgb, [242, 122, 214], '第 6 育应为星云玫粉，防撞第 1 育晴空蓝');
assert.equal(realSixSchoolModel.rays[5].visualTier, 'core', '学活虽仅 4 分但达到本维度高分，应正确呈现为核心宽厚星臂');
assert.equal(realSixSchoolModel.rays[2].visualTier, 'core', '尚美 26 分远超中位数 14，应呈现为核心宽厚星臂');
assert.equal(realSixSchoolModel.rays[4].visualTier, 'gathering', '从善 -114 极端负分应温和落入 T4 细流蓄力档，绝不断臂');
assert.ok(realSixSchoolModel.rays[4].endWeight >= 0.04 && realSixSchoolModel.rays[4].endWeight <= 0.22);
assert.equal(realSixSchoolModel.rays[4].trend, 'belowBase', '负分应准确标记为 belowBase，绝不造假变粗');
assert.match(realSixSchoolModel.rays[4].note, /还在打基础/, '负分文案应温和友好且直白易懂');
assert.doesNotMatch(realSixSchoolModel.rays[4].note, /负|扣|差|退步/, '负分文案严禁出现刺耳字眼');
assert.ok(
  realSixSchoolModel.rays[4].startWeight !== null && realSixSchoolModel.rays[4].startWeight >= realSixSchoolModel.rays[4].endWeight,
  '净减分维度不应伪造期初比期末更细',
);

// 4. 无群体中位数时的极端负分抗离群保护（-114 不得把其余正常正分挤成一团）
const noRefOutlierModel = buildGrowthRadianceModel([
  { label: '德育', score: -114, baseScore: 0 },
  { label: '智育', score: 65, baseScore: 0 },
  { label: '体育', score: 35, baseScore: 0 },
  { label: '美育', score: 20, baseScore: 0 },
  { label: '劳育', score: 10, baseScore: 0 },
]);
assert.equal(noRefOutlierModel.rays[0].visualTier, 'gathering', '极端负分单独软压缩至 T4');
assert.equal(noRefOutlierModel.rays[1].visualTier, 'core', '智育 65 仍是 T1 核心');
assert.ok(
  noRefOutlierModel.rays[1].endWeight - noRefOutlierModel.rays[4].endWeight >= 0.7,
  '存在 -114 离群负分时，其余正常正分之间仍应清晰拉开差距',
);

// 5. 全 0 / 全负分极端场景（不可把 0 分硬吹成宽厚璀璨）
const allZeroModel = buildGrowthRadianceModel([
  { label: '德育', score: 0, baseScore: 0 },
  { label: '智育', score: 0, baseScore: 0 },
  { label: '体育', score: -3, baseScore: 0 },
  { label: '美育', score: 0, baseScore: 0 },
  { label: '劳育', score: -1, baseScore: 0 },
]);
assert.ok(allZeroModel.rays.every(r => r.visualTier === 'gathering'), '全零/全负场景全部应落入蓄力档');
assert.match(allZeroModel.summaryText, /刚刚起步/, '全起步场景总评不得夸大');

// 6. 3 项并列核心突出（多点开花）
const multiCoreModel = buildGrowthRadianceModel([
  { label: '德育', score: 94 },
  { label: '智育', score: 93 },
  { label: '体育', score: 92 },
  { label: '美育', score: 72 },
  { label: '劳育', score: 70 },
]);
assert.equal(multiCoreModel.highlightLabels.length, 3, '3 项均达到 T1 档时应全部识别');
assert.match(multiCoreModel.summaryText, /「德育」「智育」「体育」盛放华芒，最为璀璨/);
assert.match(multiCoreModel.summaryText, /「美育」「劳育」点亮星芒，起步蓄力/);

// 7. 太阳光谱图 4 档固定梯形放射光束尺寸（6→30 / 10→52 / 16→84 / 22→122 px，光线直抵边缘）及太阳语境文案
assert.deepEqual(GROWTH_SOLAR_BEAM_SPECS, {
  gathering: { innerWidthPx: 6, outerWidthPx: 30, reachRatio: 0.92 },
  steady: { innerWidthPx: 10, outerWidthPx: 52, reachRatio: 1.08 },
  rich: { innerWidthPx: 16, outerWidthPx: 84, reachRatio: 1.24 },
  core: { innerWidthPx: 22, outerWidthPx: 122, reachRatio: 1.42 },
});
assert.deepEqual(resolveGrowthSolarBeamSpec(0.05, 5), { innerWidthPx: 6, outerWidthPx: 30, reachRatio: 0.92 });
assert.deepEqual(resolveGrowthSolarBeamSpec(0.35, 5), { innerWidthPx: 10, outerWidthPx: 52, reachRatio: 1.08 });
assert.deepEqual(resolveGrowthSolarBeamSpec(0.66, 5), { innerWidthPx: 16, outerWidthPx: 84, reachRatio: 1.24 });
assert.deepEqual(resolveGrowthSolarBeamSpec(0.95, 6), { innerWidthPx: 22, outerWidthPx: 122, reachRatio: 1.42 });
const eightDimCore = resolveGrowthSolarBeamSpec(1.0, 8);
assert.ok(eightDimCore.outerWidthPx < 122 && eightDimCore.outerWidthPx >= 90, '8 育时应自动微缩梯形宽度防粘连');

const solarModel = buildGrowthRadianceModel(
  [
    { label: '德育', score: 92, baseScore: 60 },
    { label: '智育', score: 78, baseScore: 60 },
    { label: '体育', score: 66, baseScore: 60 },
    { label: '美育', score: 62, baseScore: 60 },
    { label: '劳育', score: 58, baseScore: 60 },
  ],
  undefined,
  { visualStyle: 'solar' },
);
assert.match(solarModel.summaryText, /华芒|光芒/, '太阳光谱图模式应使用清晰易懂的光芒成长表达');
assert.doesNotMatch(solarModel.summaryText, /星臂|星云|星流|星尘|蓄光/, '成长解读不应包含晦涩生造词');

console.log('growthRadianceChart 成长星云与太阳光谱图全场景测试全部通过');
