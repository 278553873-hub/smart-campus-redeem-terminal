import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { transform } from 'esbuild';

const source = fs.readFileSync(new URL('./screenPanoramaTitleLayout.ts', import.meta.url), 'utf8');
const { code } = await transform(source, { loader: 'ts', format: 'cjs' });
const mod = { exports: {} };
vm.runInNewContext(code, { exports: mod.exports, module: mod });
const {
  DEFAULT_PANORAMA_HEADING,
  PANORAMA_TITLE_DEFAULTS,
  getPanoramaHeadingCandidates,
  resolvePanoramaTitleLayout,
} = mod.exports;

// 模拟标准等宽中文测量：每个字符宽 fontSize * (1 + letterSpacingEm)
const measure = (text, fontSize, letterSpacingEm) => Array.from(text).length * fontSize * (1 + letterSpacingEm);
const standardWidth = 895; // 1920px 画布下顶栏中间列实际宽度

// 1. 候选后缀顺序校验
assert.deepEqual(
  [...getPanoramaHeadingCandidates(DEFAULT_PANORAMA_HEADING)],
  ['学生成长全景驾驶舱', '成长全景驾驶舱', '全景驾驶舱', '驾驶舱'],
  '默认主标题依次精简「学生」「成长」「全景」',
);
assert.deepEqual([...getPanoramaHeadingCandidates('学生荣誉榜')], ['学生荣誉榜'], '自定义标题不改动后缀');

// 2. 短校名（6字）：保留完整后缀与默认字号
const shortResult = resolvePanoramaTitleLayout('星河实验学校', DEFAULT_PANORAMA_HEADING, standardWidth, measure);
assert.equal(shortResult.visibleHeading, '学生成长全景驾驶舱');
assert.equal(shortResult.fontSize, PANORAMA_TITLE_DEFAULTS.baseFontSize);
assert.equal(shortResult.letterSpacing, PANORAMA_TITLE_DEFAULTS.baseLetterSpacing);
assert.equal(shortResult.isCondensed, false);

// 3. 10字校名：先砍掉「学生」
const trimStudent = resolvePanoramaTitleLayout('成都市实验外国语学校', DEFAULT_PANORAMA_HEADING, standardWidth, measure);
assert.equal(trimStudent.visibleHeading, '成长全景驾驶舱');
assert.equal(trimStudent.fontSize, 48);
assert.equal(trimStudent.letterSpacing, 0.08);
assert.equal(trimStudent.isCondensed, true);

// 4. 12字校名：再砍掉「成长」
const trimGrowth = resolvePanoramaTitleLayout('四川省成都市第一实验中学', DEFAULT_PANORAMA_HEADING, standardWidth, measure);
assert.equal(trimGrowth.visibleHeading, '全景驾驶舱');
assert.equal(trimGrowth.fontSize, 48);
assert.equal(trimGrowth.letterSpacing, 0.08);

// 5. 14字校名：再砍掉「全景」，保留「驾驶舱」
const trimPanorama = resolvePanoramaTitleLayout('四川省成都市第一中学世纪城校', DEFAULT_PANORAMA_HEADING, standardWidth, measure);
assert.equal(trimPanorama.visibleHeading, '驾驶舱');
assert.equal(trimPanorama.fontSize, 48);
assert.equal(trimPanorama.letterSpacing, 0.08);

// 6. 15字校名（如截图场景）：保留「驾驶舱」并先收紧字距，保持48px不裁切
const tightTracking = resolvePanoramaTitleLayout('四川省成都市第一中学世纪城校区', DEFAULT_PANORAMA_HEADING, standardWidth, measure);
assert.equal(tightTracking.visibleHeading, '驾驶舱');
assert.equal(tightTracking.fontSize, 48);
assert.equal(tightTracking.letterSpacing, PANORAMA_TITLE_DEFAULTS.tightLetterSpacing);
assert.ok(measure(`四川省成都市第一中学世纪城校区${tightTracking.visibleHeading}`, tightTracking.fontSize, tightTracking.letterSpacing) <= standardWidth - 4);

// 7. 22字超长校名：保留「驾驶舱」，自动缩小字号使整行完整展示
const veryLongName = '北京师范大学附属实验中学顺义分校高新园区小学部';
const shrunk = resolvePanoramaTitleLayout(veryLongName, DEFAULT_PANORAMA_HEADING, standardWidth, measure);
assert.equal(shrunk.visibleHeading, '驾驶舱');
assert.ok(shrunk.fontSize < 48 && shrunk.fontSize >= PANORAMA_TITLE_DEFAULTS.minFontSize);
assert.equal(shrunk.letterSpacing, PANORAMA_TITLE_DEFAULTS.tightLetterSpacing);
assert.ok(measure(`${veryLongName}${shrunk.visibleHeading}`, shrunk.fontSize, shrunk.letterSpacing) <= standardWidth - 4);

// 8. 40字极限校名（后台配置上限）：依然在可用宽度内全量展示
const maxName = '四川省成都市天府新区人工智能与数字素养融合创新实验学校附属小学世纪城示范校区分部';
assert.equal(Array.from(maxName).length, 40);
const maxResult = resolvePanoramaTitleLayout(maxName, DEFAULT_PANORAMA_HEADING, standardWidth, measure);
assert.equal(maxResult.visibleHeading, '驾驶舱');
assert.ok(maxResult.fontSize >= PANORAMA_TITLE_DEFAULTS.minFontSize);
assert.ok(measure(`${maxName}${maxResult.visibleHeading}`, maxResult.fontSize, maxResult.letterSpacing) <= standardWidth - 4);

// 9. 无有效宽度时保持完整默认态
const zeroWidth = resolvePanoramaTitleLayout(maxName, DEFAULT_PANORAMA_HEADING, 0, measure);
assert.equal(zeroWidth.visibleHeading, DEFAULT_PANORAMA_HEADING);
assert.equal(zeroWidth.fontSize, 48);

console.log('驾驶舱主标题自适应检查通过：短校名完整展示、依次精简「学生」「成长」「全景」、超长校名收紧字距并平滑缩字号至40字上限。');
