import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const load = async entry => {
  const { outputFiles } = await build({
    entryPoints: [fileURLToPath(new URL(entry, import.meta.url))],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'esm',
    plugins: [{
      name: 'stub-modern-screenshot',
      setup(pluginBuild) {
        pluginBuild.onResolve({ filter: /^modern-screenshot$/ }, () => ({ path: 'modern-screenshot', namespace: 'stub' }));
        pluginBuild.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export const domToJpeg = async () => "";', loader: 'js' }));
      },
    }],
  });
  return import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
};

const data = await load('../data/studentInitialImagingReport.ts');
const pdfUtil = await load('./studentInitialPortraitPdf.ts');

// 1. 默认 3 条待观察卡片 -> 精准生成 5 页 A4，页码 01 / 05 ~ 05 / 05
const girlDoc = data.buildStudentInitialPortraitDocument({
  spaceId: 'school-west',
  schoolName: '四川大学附属实验小学分校',
  student: { id: 'stu-pdf-1', name: '于思涵', gender: 'female', grade: '一年级', class: '2026级1班', studentNo: '01' },
});
const pages5 = pdfUtil.buildInitialPortraitA4PagesHtml(girlDoc, 'data:image/png;base64,ZmFrZQ==');
assert.equal(pages5.length, 5, '默认应严格生成 5 页 A4 成品');
assert.ok(pages5[0].includes('01 / 05') && pages5[0].includes('于思涵') && pages5[0].includes('cover female'));
assert.ok(pages5[1].includes('一、基础信息汇总') && pages5[1].includes('02 / 05'));
assert.ok(pages5[2].includes('二、成像卡') && pages5[2].includes('“执着、好胜、热情”') && pages5[2].includes('五育初印象') && pages5[2].includes('03 / 05'));
assert.ok(!pages5[2].includes('““执着'), '成像卡原话不得重复叠加双引号');
assert.ok(pages5[3].includes('三力小萌芽') && pages5[3].includes('光芒图初始方向') && pages5[3].includes('04 / 05'));
assert.ok(pages5[4].includes('需要留意的“待观察区”') && pages5[4].includes('成像寄语（给老师自己的一句话提醒）') && pages5[4].includes('05 / 05'));

// 2. 老师编辑修改与新增第 4 张待观察卡片 -> 动态同步并自动拆成 6 页避免拥挤
girlDoc.currentContent.observations[1].judgmentBody = '兴趣方向：热爱美术与<手工>探索';
girlDoc.currentContent.watchList.push({ title: '集体排队', text: '提醒后很快站好。' });
const pages6 = pdfUtil.buildInitialPortraitA4PagesHtml(girlDoc, 'data:image/png;base64,ZmFrZQ==');
assert.equal(pages6.length, 6, '待观察卡片超过 3 张时应自动拆分待观察区与成像寄语为 6 页');
assert.ok(pages6[1].includes('&lt;手工&gt;'), '动态文本必须进行 HTML 转义防注入');
assert.ok(pages6[4].includes('集体排队') && pages6[4].includes('05 / 06'));
assert.ok(pages6[5].includes('成像寄语（给老师自己的一句话提醒）') && pages6[5].includes('06 / 06'));

// 3. 导出文件名清晰规范
assert.equal(pdfUtil.buildInitialPortraitPdfFileName(girlDoc), '于思涵_学生初成像_2026-10-30.pdf');

console.log('学生初成像 A4 多页 PDF 模板、双引号一致性、动态分页与 XSS 转义检查全部通过');
