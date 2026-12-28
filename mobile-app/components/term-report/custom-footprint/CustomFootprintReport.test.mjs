import assert from 'node:assert/strict';
import fs from 'node:fs';

const appSource = fs.readFileSync(new URL('../../../../App.tsx', import.meta.url), 'utf8');
const controlsSource = fs.readFileSync(new URL('../../../../components/TermReportVersionPreviewControls.tsx', import.meta.url), 'utf8');
const dataSource = fs.readFileSync(new URL('./customFootprintData.ts', import.meta.url), 'utf8');
const starSource = fs.readFileSync(new URL('./StarRatingRow.tsx', import.meta.url), 'utf8');
const reportSource = fs.readFileSync(new URL('./CustomFootprintReport.tsx', import.meta.url), 'utf8');
const sheetSource = fs.readFileSync(new URL('./CustomFootprintSubjectSheet.tsx', import.meta.url), 'utf8');
const cssSource = fs.readFileSync(new URL('./customFootprint.css', import.meta.url), 'utf8');
const termReportSource = fs.readFileSync(new URL('../../../views/TermReportView.tsx', import.meta.url), 'utf8');
const termReportCoverSource = fs.readFileSync(new URL('../TermReportCover.tsx', import.meta.url), 'utf8');
const radarSource = fs.readFileSync(new URL('../../../components/FiveEducationRadarSimple.tsx', import.meta.url), 'utf8');

// 1. 右侧预览区：报告版本切换（普通版 / 川大附小定制版 / 草堂小学定制版）、查看端切换（教师端/家长端）与川大附小专属星云分值预览
const versionPos = appSource.indexOf('<TermReportVersionPreviewControls />');
const nebulaPos = appSource.indexOf('<TermReportNebulaPreviewControls />');
assert.ok(versionPos > 0 && nebulaPos > versionPos, '报告版本切换与查看端切换应常驻在右侧预览区上方，川大附小专属星云分值预览位于其下方');
assert.ok(
  controlsSource.includes("label: '普通版'")
  && controlsSource.includes("label: '川大附小定制版'")
  && controlsSource.includes("label: '草堂小学定制版'"),
  '报告版本切换应包含「普通版」「川大附小定制版」「草堂小学定制版」三个选项',
);
assert.ok(
  controlsSource.indexOf('报告版本切换') < controlsSource.indexOf('查看端切换'),
  '查看端切换（教师端/家长端）应位于报告版本切换下方',
);
assert.ok(
  termReportSource.includes('enableNebulaPreview: !isCaotangVersion')
  && termReportSource.includes('const showMessagesSection = isChuandaVersion;')
  && termReportSource.includes('showSubjectResults: !isChuandaVersion')
  && termReportSource.includes('ChuandaFiveForcesCard'),
  '普通版与川大附小定制版均应开启星云分值预览，且成长留言、隐藏期末成绩与五力分析应准确绑定川大附小定制版',
);
assert.ok(!termReportSource.includes('ASSETS.HIGHLIGHT_DEFAULTS'), '普通版与川大附小定制版高光时刻无图片时不应回退默认占位图');

// 2. 清透绘本水彩封面：先主书名后学年度，不展示草堂小学，弱化家长换图，扉页直落式落款；定制版绿系强调条纯净无绿到黄发脏
assert.ok(!reportSource.includes('reportData.schoolName'), '定制封面不应展示草堂小学文字');
assert.ok(!termReportCoverSource.includes('appearance?.schoolName') && !termReportCoverSource.includes('appearance.schoolName'), '普通版与川大附小定制版封面同样不应展示学校名称文字');
assert.ok(cssSource.includes('--tm-gold-card-accent-bar: linear-gradient(180deg, #43B57E 0%, #1F7A52 100%)'), '定制版分类前渐变条应使用纯净绿色渐变');
assert.ok(cssSource.includes('background: linear-gradient(90deg, #43C68A 0%, #229864 100%);'), '总评/开篇导语顶部细条应使用纯翠绿同色系渐变，避免绿到黄发脏');
assert.ok(reportSource.includes('accentPalette="gold"'), '定制版发展雷达图应采用清爽阳光暖金+晴空蓝配色，避免全绿发脏');
assert.ok(reportSource.includes('custom-footprint-cover-bg.jpg') && reportSource.includes('CustomFootprintCardPattern'), '定制版应引入绘本水彩封面背景与卡片底层绘本花纹系统');
assert.ok(
  reportSource.indexOf('tm-cf-cover__title') < reportSource.indexOf('tm-cf-cover__term'),
  '封面应先展示主标题「成长足迹」，再在其下方展示学年度',
);
assert.ok(reportSource.includes('tm-cf-cover__camera-dot') && reportSource.includes('轻点图片可替换照片'), '家长端换图入口应弱化融入封面');
assert.ok(!reportSource.includes('tm-cf-identity-panel'), '封面学生基本信息不应使用独立白底玻璃卡片盒子');
assert.ok(reportSource.includes('custom-footprint-mascot.png'), '定制版默认应使用原文档提取的吉祥物插画');

// 3. 普通版与定制版雷达图均不展示班级平均、标题统一命名为「发展雷达图」；五维指标来自附件且不可编辑、不展示各育具体分数
assert.ok(reportSource.includes('title="发展雷达图"') && !reportSource.includes('5维度发展雷达图'), '定制版雷达图标题应命名为「发展雷达图」');
assert.ok(termReportSource.includes(": '发展雷达图';") && !termReportSource.includes('5维度发展对比图') && !termReportSource.includes('5维度发展雷达图'), '普通版雷达图标题应统一命名为「发展雷达图」');
assert.ok(!reportSource.includes('classAverageDimensions'), '定制版雷达图不应展示班级平均');
assert.ok(!reportSource.includes('tm-cf-radar-chips'), '定制版成长画像不应展示每一育的具体分数');
assert.ok(!termReportSource.includes('classAverageDimensions={resolvedClassAverageDimensions}'), '普通版雷达图不应展示班级平均');
for (const dim of ['德行合一', '勤学乐创', '健体润心', '诗情雅趣', '博观笃行']) {
  assert.ok(dataSource.includes(`label: '${dim}'`), `成长画像雷达图应包含附件指标：${dim}`);
}
for (const desc of ['德育', '智育', '体育', '美育', '劳育']) {
  assert.ok(dataSource.includes(`domainNote: '${desc}'`), `草堂小学一级指标应配置通俗育人描述：${desc}`);
}
assert.ok(
  radarSource.includes('resolvePrimaryIndicatorDescription')
  && radarSource.includes('radius: 126')
  && reportSource.includes('description: item.domainNote'),
  '发展雷达图应采用放大版画布并在各顶点展示后台配置的一级指标通俗描述',
);

// 4. 学科学习：无单独「学科成绩分布」分类，九宫格按 语数英 / 音道美 / 科体劳 排列；优/良/合格/待合格以清爽色彩徽标区分
assert.ok(!reportSource.includes('<ReportCategory title="学科成绩分布">'), '草堂小学不应展示「学科成绩分布」独立分类');
assert.ok(reportSource.includes('title="学科学习"') && !reportSource.includes('title="各学科总评"'), '草堂小学九宫格卡片应命名为「学科学习」');
assert.ok(sheetSource.includes('title="学科学习"'), '学科详情抽屉应命名为「学科学习」');
assert.ok(!reportSource.includes('点击任意学科查看评价维度星星榜与学科评价'), '应移除多余说明文案');
const subjectOrder = [...dataSource.matchAll(/name: '(语文|数学|英语|音乐|道德与法治|美术|科学|体育与健康|劳动)'/g)].map(m => m[1]);
assert.deepEqual(
  subjectOrder,
  ['语文', '数学', '英语', '音乐', '道德与法治', '美术', '科学', '体育与健康', '劳动'],
  '草堂小学九宫格应按 语数英 / 音道美 / 科体劳 顺序排列',
);
assert.ok(
  reportSource.includes('getCustomFootprintGradeTone') && sheetSource.includes('getCustomFootprintGradeTone')
  && cssSource.includes('.tm-cf-grade-pill--excellent')
  && cssSource.includes('.tm-cf-grade-pill--good')
  && cssSource.includes('.tm-cf-grade-pill--pass')
  && cssSource.includes('.tm-cf-grade-pill--pending'),
  '学科总评应为优/良/合格/待合格提供清晰清爽的颜色区分',
);
assert.ok(!sheetSource.includes('>学科评价<'), '草堂学科详情正文卡不应再展示「学科评价」标题');
assert.ok(sheetSource.includes('<span>体质健康记录</span>') && !sheetSource.includes('体质健康监测与体检数据'), '体育与健康体测卡片标题应改为「体质健康记录」');
assert.ok(sheetSource.includes("label: 'BMI指数'") && sheetSource.includes('编辑体质健康记录') && sheetSource.includes('国家标准解读'), '体育与健康应支持教师端编辑体测数据、输入身高体重展示 BMI 指数并支持点击查看国家标准');
const evalTextCss = cssSource.slice(cssSource.indexOf('.tm-cf-sheet-eval__text'), cssSource.indexOf('.tm-cf-lightbox'));
assert.ok(evalTextCss.includes('text-indent: 2em;'), '学科详情评语正文第一行应空两格（text-indent: 2em）');
assert.ok(!sheetSource.includes('已导入') && !sheetSource.includes('metric.status'), '体育与健康体测数据仅展示数值，不展示「已导入」和「正常/良好/优秀」结论');
assert.ok(starSource.includes('tm-cf-star--filled') && starSource.includes('tm-cf-star--empty') && starSource.includes('editable'), '星星组件应支持实心/空心展示与教师端点击编辑');
const filledStarCss = cssSource.slice(cssSource.indexOf('.tm-cf-star--filled'), cssSource.indexOf('.tm-cf-star--empty'));
const emptyStarCss = cssSource.slice(cssSource.indexOf('.tm-cf-star--empty'), cssSource.indexOf('.tm-cf-stars__score'));
assert.ok(filledStarCss.includes('fill: #E84C3D;') && filledStarCss.includes('stroke: none;'), '实心星星应使用小红花红且无边框描边');
assert.ok(emptyStarCss.includes('stroke: #E85D4E;') && emptyStarCss.includes('stroke-dasharray:'), '未满空心星应使用红色虚线轮廓');

// 5. 高光时刻：系统默认 1–3 条（当前 3 条）、清晰 01/02/03 编号、无默认占位图、无大小标题
assert.ok(!dataSource.includes('HIGHLIGHT_DEFAULTS'), '定制版高光时刻不应使用默认占位图');
const highlightIdMatches = dataSource.match(/id: 'hl-\d+'/g) ?? [];
assert.ok(highlightIdMatches.length >= 1 && highlightIdMatches.length <= 3, `高光时刻默认应生成 1-3 条，当前为 ${highlightIdMatches.length} 条`);
assert.ok(reportSource.includes('tm-cf-highlight-row__num'), '高光时刻应清晰展示 01/02/03 编号');

// 6. 成长寄语 + 家校共育回归普通标准卡片样式；定制版不开放成长留言板块
assert.ok(reportSource.includes('title="成长寄语"'), '底部评价分类应命名为「成长寄语」');
assert.ok(!reportSource.includes('TermReportMessagesSection') && !reportSource.includes('成长留言'), '定制版不应开放成长留言板块');
assert.ok(reportSource.includes('title="老师眼中的你"') && !reportSource.includes('title="总体评价"'), '草堂期末报告总评标题应改为「老师眼中的你」');
const guideIdx = reportSource.indexOf('title="家校共育"');
const guideSlice = reportSource.slice(guideIdx, guideIdx + 120);
assert.ok(guideSlice.includes('surface="standard"'), '家校共育应使用普通标准卡片样式');

// 7. 教师端全量编辑能力
for (const editAria of [
  '编辑身高体重与视力',
  '编辑开篇导语',
  '编辑学科等级',
  '编辑高光时刻',
  '编辑老师眼中的你',
  '编辑成长建议',
  '编辑家校共育',
]) {
  assert.ok(reportSource.includes(editAria), `教师端应支持编辑：${editAria}`);
}

console.log('CustomFootprintReport 出版级封面与全量验收测试通过');
