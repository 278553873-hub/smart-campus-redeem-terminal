import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const bundleModule = async (relativePath) => {
  const entryPoint = fileURLToPath(new URL(relativePath, import.meta.url));
  const bundled = await build({
    entryPoints: [entryPoint],
    bundle: true,
    write: false,
    format: 'esm',
    target: 'es2022',
  });
  return import(`data:text/javascript;base64,${Buffer.from(bundled.outputFiles[0].text).toString('base64')}`);
};

const promptEngine = await bundleModule('./operationsTermReportPrompts.ts');
const reportConfigModel = await bundleModule('../../shared/termReportConfig.ts');

const {
  assignSchoolsToPromptProfile,
  compileTermReportPrompts,
  compileTermReportPromptsForProfile,
  countProfileEnabledSections,
  COVER_SECTION_KEY,
  CREATABLE_SECTION_CONTENT_MODE_OPTIONS,
  createCustomSectionModule,
  createDefaultPromptProfileStore,
  createDefaultTermReportPromptTemplate,
  duplicatePromptProfile,
  formatCardAppearanceSummary,
  getCoverStyleMeta,
  getDefaultPromptProfileId,
  getOperationsSchoolTermReportConfig,
  getSchoolAssignedProfile,
  groupPromptSectionsByCategory,
  isSectionDefaultEnabledForSchool,
  isSectionEnabledInProfile,
  isSectionKeyUnique,
  listSchoolsUsingProfile,
  normalizeCardAppearance,
  OVERALL_STYLE_SECTION_KEY,
  renameSectionKeyAcrossTemplateAndProfiles,
  REPORT_CARD_ACCENT_COLOR_OPTIONS,
  REPORT_CARD_DECORATION_OPTIONS,
  REPORT_CARD_LIST_STYLE_OPTIONS,
  REPORT_CARD_WATERMARK_OPTIONS,
  REPORT_COVER_MODULE,
  REPORT_COVER_STYLE_OPTIONS,
  resolveCardStyleVisual,
  setDefaultPromptProfile,
  SUBJECT_DETAIL_SECTION_KEY,
  SUBJECT_DETAIL_STYLE_OPTIONS,
} = promptEngine;
const {
  createDefaultTermReportConfig,
  setTermReportSubjectDisplayMode,
  SUBJECT_SCORES_DATA_SOURCE_ID,
  toggleTermReportDataSource,
  toggleTermReportSection,
} = reportConfigModel;

const template = createDefaultTermReportPromptTemplate();

// 1. 公共提示词包含「前置公共提示词」与「末尾自检提示词」，不包含「输入」数据源提示词模块
assert.equal(template.baseModules.length, 2, '公共提示词应包含前置与末尾自检两段。');
assert.deepEqual(
  template.baseModules.map(item => [item.id, item.position, item.name]),
  [
    ['commonPrefix', 'prefix', '前置公共提示词'],
    ['outputSelfCheck', 'suffix', '末尾自检提示词'],
  ],
);
assert.equal('dataSourceModules' in template, false, '不应保留冗余的「输入」数据源提示词模块。');

// 2. 拼装顺序严格为：前置公共提示词 → 板块生成要求 → 输出数据结构 → 末尾自检提示词
const defaultConfig = createDefaultTermReportConfig();
const defaultPlan = compileTermReportPrompts(template, defaultConfig);

assert.equal(defaultPlan.overallEnabled, true, '默认配置应启用整体报告主任务。');
const prefixIdx = defaultPlan.overallPrompt.indexOf('# 公共提示词（前置）');
const sectionIdx = defaultPlan.overallPrompt.indexOf('# 板块生成要求');
const suffixIdx = defaultPlan.overallPrompt.indexOf('# 输出前自检');
assert.ok(prefixIdx >= 0 && sectionIdx > prefixIdx && suffixIdx > sectionIdx, '末尾自检提示词必须位于整个提示词的最后面。');
assert.ok(defaultPlan.overallPrompt.includes('根据本次提供的'), '前置公共提示词应声明根据提供的数据进行分析。');
assert.ok(!defaultPlan.overallPrompt.includes('{{Teacher_Raw_Records}}'), '拼装提示词不应再硬拼具体输入数据源变量。');

assert.ok(!defaultPlan.overallOutputFieldKeys.includes('highlightMoments'), '默认关闭的高光时刻不应出现在输出字段中。');
assert.ok(!template.sectionModules.some(item => item.sectionKey === 'schoolReadingObservation'), '板块库不应保留书香阅读观察。');
assert.ok(template.sectionModules.some(item => item.sectionKey === 'openingPreface' && item.name === '开篇导语' && item.contentMode === 'fixedText'), '「开篇导语」应为固定文案模式。');
assert.ok(template.sectionModules.some(item => item.sectionKey === 'fiveEducationRadar' && item.name === '五育发展画像' && item.contentMode === 'systemData'), '「五育发展画像」应纳入 01 成长概览并为系统数据模式。');
assert.ok(template.sectionModules.some(item => item.sectionKey === 'subjectGradeDistribution' && item.name === '学科学习' && item.contentMode === 'systemData'), '「学科学习」应为系统数据模式，直接展示成绩数值/等级，不调用 AI。');
assert.equal(template.subjectDetailModule.detailStyle, 'default_score', '学科明细报告默认应为通用得分维度样式。');
assert.equal(template.subjectDetailModule.includePhysicalFitness, false, '学科明细报告默认不开启体育附带体测。');
assert.ok(template.sectionModules.some(item => item.sectionKey === 'parentMessage' && item.name === '家长留言' && item.contentMode === 'userInput'), '「家长留言」应为用户填写模式。');
assert.ok(template.sectionModules.some(item => item.sectionKey === 'studentMessage' && item.name === '学生留言' && item.contentMode === 'userInput'), '「学生留言」应为用户填写模式。');
const fiveAbilities = template.sectionModules.find(item => item.sectionKey === 'fiveAbilitiesAnalysis');
assert.ok(fiveAbilities?.content.includes('生活力') && fiveAbilities?.content.includes('思辨力') && fiveAbilities?.content.includes('创造力'), '五力分析应采用川大真实的五力维度（生活力/共情力/内驱力/思辨力/创造力）。');
assert.equal(isSectionEnabledInProfile(fiveAbilities, {}), true, '通用模版应对学校开放「五力分析」。');
assert.equal(isSectionDefaultEnabledForSchool(fiveAbilities, {}), false, '通用模版下「五力分析」应对学校默认关闭。');
assert.equal(defaultPlan.subjectDetailExecution.enabled, false, '默认仅展示分数时，学科明细报告不应触发。');

// 3. 学科学习直出系统数据（不占 AI 字段），关闭学科成绩数据时跳过展示；关闭家校共育同步剔除 AI 字段
assert.ok(!defaultPlan.overallOutputFieldKeys.includes('subjectScores'), '「学科学习」为系统数据直出，不应拼入 AI 输出字段。');
const noScoresConfig = toggleTermReportDataSource(defaultConfig, SUBJECT_SCORES_DATA_SOURCE_ID).next;
const noScoresPlan = compileTermReportPrompts(template, noScoresConfig);
assert.equal(noScoresPlan.sectionStatuses.find(item => item.id === 'subjectGradeDistribution')?.included, false, '缺少学科成绩数据时应跳过「学科学习」板块。');

const noParentGuideConfig = toggleTermReportSection(defaultConfig, 'parentChildActivityGuide').next;
const noParentGuidePlan = compileTermReportPrompts(template, noParentGuideConfig);
assert.ok(!noParentGuidePlan.overallOutputFieldKeys.includes('parentActivityGuide'), '关闭家校共育后不应输出 parentActivityGuide。');

// 4. 开启「含学科明细报告」→ 触发独立子提示词，且同样首尾拼接前置公共与末尾自检提示词
const detailedConfig = setTermReportSubjectDisplayMode(defaultConfig, 'detailed_report').next;
const detailedPlan = compileTermReportPrompts(template, detailedConfig);
assert.equal(detailedPlan.subjectDetailExecution.enabled, true, '开启含学科明细报告后应启用学科明细子提示词。');
assert.ok(
  detailedPlan.subjectDetailExecution.prompt.indexOf('# 输出前自检')
  > detailedPlan.subjectDetailExecution.prompt.indexOf('学科明细报告'),
  '学科明细子提示词末尾同样应拼入末尾自检提示词。',
);

// 5. 封面样式支持「样式一：默认」与「样式二：草堂小学定制」
assert.deepEqual(
  REPORT_COVER_STYLE_OPTIONS.map(item => [item.value, item.label]),
  [
    ['default', '样式一：默认'],
    ['caotang', '样式二：草堂小学定制'],
  ],
);
assert.equal(getCoverStyleMeta('caotang').label, '样式二：草堂小学定制');

// 6. 原子化卡片样式（边框装饰 + 底纹装饰 + 列表样式[含无样式/单色圆点/彩色圆点] + 共用强调色 + 固定文案首行缩进）
assert.deepEqual(
  REPORT_CARD_DECORATION_OPTIONS.map(item => item.label),
  ['无装饰', '顶部细线', '左侧竖线'],
);
assert.deepEqual(
  REPORT_CARD_WATERMARK_OPTIONS.map(item => item.label),
  [
    '无底纹',
    '右下淡引号',
    '绘本底纹：春绿信笺',
    '绘本底纹：星空嫩芽',
    '绘本底纹：彩星波浪',
    '绘本底纹：粉花流光',
    '绘本底纹：暖绿叶枝',
    '绘本底纹：晴空纸飞机',
    '绘本底纹：暖心牵手',
  ],
);
assert.deepEqual(
  REPORT_CARD_LIST_STYLE_OPTIONS.map(item => item.label),
  ['无样式', '渐变数字', '软标签数字', '短横线数字', '单色圆点', '四色圆点'],
);
assert.deepEqual(
  SUBJECT_DETAIL_STYLE_OPTIONS.map(item => [item.value, item.label]),
  [
    ['default_score', '样式一：雷达图维度'],
    ['caotang_stars', '样式二：草堂星级维度'],
  ],
);
assert.deepEqual(
  CREATABLE_SECTION_CONTENT_MODE_OPTIONS.map(item => item.value),
  ['ai', 'fixedText', 'userInput'],
  '新增板块不允许创建系统数据类板块。',
);
assert.equal(REPORT_CARD_ACCENT_COLOR_OPTIONS[0].value, 'theme', '强调色首项应默认跟随整体风格。');
assert.deepEqual(
  normalizeCardAppearance('style2_quote'),
  { decoration: 'topLine', watermark: 'quote', listStyle: 'softTagNumber', accentColor: 'theme', firstLineIndent: true },
  '旧版顶线引号预设应拆解为顶部细线 + 右下淡引号底纹。',
);
assert.deepEqual(
  normalizeCardAppearance('style4_sky_underline'),
  { decoration: 'leftAccent', watermark: 'none', listStyle: 'underlineNumber', accentColor: 'sky', firstLineIndent: true },
  '旧版字符串预设应平滑迁移为原子化卡片样式对象。',
);
assert.equal(
  formatCardAppearanceSummary({ decoration: 'leftAccent', watermark: 'none', listStyle: 'multiColorDot', accentColor: 'teal' }, 'ai'),
  '左侧竖线 · 四色圆点 · 青翠',
);
assert.equal(
  formatCardAppearanceSummary({ decoration: 'topLine', watermark: 'quote', listStyle: 'gradientNumber', accentColor: 'theme', firstLineIndent: true }, 'fixedText'),
  '顶部细线 · 右下淡引号 · 首行空两格 · 跟随整体风格',
  '固定文案摘要不应展示列表样式，应展示首行空两格。',
);
assert.equal(
  formatCardAppearanceSummary({ decoration: 'none', watermark: 'none', listStyle: 'gradientNumber', accentColor: 'sky' }, 'userInput'),
  '无装饰 · 晴空',
  '用户填写摘要不应展示列表样式。',
);
assert.equal(
  formatCardAppearanceSummary({ decoration: 'none', watermark: 'caotang_growth', listStyle: 'none', accentColor: 'teal' }, 'systemData'),
  '绘本底纹：星空嫩芽',
  '系统数据板块摘要应直接展示抽象出的板块绘本底纹。',
);
const underlineVisual = resolveCardStyleVisual({ decoration: 'leftAccent', watermark: 'none', listStyle: 'underlineNumber', accentColor: 'sky' }, 'numberedList');
assert.equal(underlineVisual.cardSurface, 'accent');
assert.equal(underlineVisual.watermark, 'none');
assert.equal(underlineVisual.listMarkerStyle, 'underline');
assert.equal(underlineVisual.accentColor, 'sky');
const plainListVisual = resolveCardStyleVisual({ decoration: 'none', watermark: 'quote', listStyle: 'none', accentColor: 'gold' }, 'numberedList');
assert.equal(plainListVisual.contentLayout, 'plainList');
assert.equal(plainListVisual.watermark, 'quote');
const dotVisual = resolveCardStyleVisual({ decoration: 'leftAccent', watermark: 'none', listStyle: 'dot', accentColor: 'apricot' }, 'numberedList');
assert.equal(dotVisual.cardSurface, 'accent');
assert.equal(dotVisual.contentLayout, 'dotList');
assert.equal(dotVisual.accentColor, 'apricot');

// 7. 全部板块（含封面与学科明细）主键 Key 全局唯一校验 + 按 01/02/03 分类分组
assert.equal(REPORT_COVER_MODULE.sectionKey, COVER_SECTION_KEY);
assert.equal(template.subjectDetailModule.sectionKey, SUBJECT_DETAIL_SECTION_KEY);
const allKeys = [
  REPORT_COVER_MODULE.sectionKey,
  ...template.sectionModules.map(item => item.sectionKey),
  template.subjectDetailModule.sectionKey,
];
assert.equal(new Set(allKeys).size, allKeys.length, '全部板块主键 Key 必须全局唯一。');
assert.equal(isSectionKeyUnique(template.sectionModules, COVER_SECTION_KEY), false);
assert.equal(isSectionKeyUnique(template.sectionModules, 'overallEvaluation'), false);
assert.equal(isSectionKeyUnique(template.sectionModules, SUBJECT_DETAIL_SECTION_KEY), false);
assert.equal(isSectionKeyUnique(template.sectionModules, 'winterReadingList'), true);

const customSection = createCustomSectionModule({
  name: '假期自主清单',
  sectionKey: 'holidayChecklist',
  category: 'guidance',
  cardStyle: { decoration: 'leftAccent', watermark: 'none', listStyle: 'underlineNumber', accentColor: 'sky', firstLineIndent: true },
  content: '### 假期自主清单\n根据提供的数据输出 2 条可执行行动清单。',
});
assert.equal(customSection.sectionKey, 'holidayChecklist');
assert.deepEqual(customSection.cardStyle, { decoration: 'leftAccent', watermark: 'none', listStyle: 'underlineNumber', accentColor: 'sky', firstLineIndent: true });

const grouped = groupPromptSectionsByCategory(template.sectionModules);
assert.deepEqual(
  grouped.map(g => g.label),
  ['00 封面', '01 成长概览', '02 成长印记', '03 成长寄语'],
);
const coverGroup = grouped.find(g => g.categoryId === 'cover');
assert.deepEqual(
  coverGroup.sections.map(item => item.sectionKey),
  ['openingPreface'],
  '「开篇导语」应归属在「00 封面」分类下。',
);
const guidanceGroup = grouped.find(g => g.categoryId === 'guidance');
const guidanceKeys = guidanceGroup.sections.map(item => item.sectionKey);
assert.equal(
  guidanceKeys.indexOf('fiveAbilitiesAnalysis') + 1,
  guidanceKeys.indexOf('overallEvaluation'),
  '「五力分析」应位于「老师眼中的你」正上方。',
);
assert.equal(
  guidanceGroup.sections.find(item => item.sectionKey === 'fiveAbilitiesAnalysis')?.name,
  '五力分析',
);

const sharedSections = createDefaultTermReportConfig().sections;
assert.equal(
  sharedSections.findIndex(item => item.id === 'fiveAbilitiesAnalysis') + 1,
  sharedSections.findIndex(item => item.id === 'overallEvaluation'),
  '学校端默认配置中「五力分析」也应位于「老师眼中的你」正上方。',
);

// 8. 验证 3 套 Demo 模版名称与备注、封面定制与单板块覆写
const profileStore = createDefaultPromptProfileStore();
assert.deepEqual(
  profileStore.profiles.map(p => [p.name, p.description]),
  [
    ['通用模版', '除了定制板块以外全开放'],
    ['草堂小学专属', '定制封面和开篇导语'],
    ['川大附小西专属', '星云图和五力分析'],
  ],
  'Demo 模版名称与备注应精确匹配产品要求。',
);
const caotangProfile = getSchoolAssignedProfile(profileStore, '1053');
assert.equal(caotangProfile.id, 'tpl-caotang');
const prefaceSection = template.sectionModules.find(item => item.sectionKey === 'openingPreface');
assert.equal(isSectionEnabledInProfile(prefaceSection, {}), false, '「开篇导语」在通用模版中应默认关闭。');
assert.equal(isSectionEnabledInProfile(prefaceSection, caotangProfile.overrides), true, '「开篇导语」应仅在草堂小学专属模版中开启。');
const chuandaProfile = profileStore.profiles.find(p => p.id === 'tpl-chuanda-xi');
assert.equal(isSectionEnabledInProfile(prefaceSection, chuandaProfile.overrides), false, '「开篇导语」在川大附小西专属模版中应默认关闭。');
assert.equal(chuandaProfile.overrides.fiveEducationChartStyle, 'nebula', '川大附小西专属模版五育发展画像应默认星云图。');
assert.equal(isSectionDefaultEnabledForSchool(fiveAbilities, chuandaProfile.overrides), true, '川大附小西专属模版下「五力分析」应对学校默认开启。');

const caotangCompiled = compileTermReportPromptsForProfile(
  template,
  caotangProfile,
  getOperationsSchoolTermReportConfig('1053'),
  '1053',
);
assert.equal(caotangCompiled.resolvedCoverStyle, 'caotang', '草堂小学专属模版应生效样式二：草堂小学定制封面。');
assert.equal(caotangCompiled.subjectDetailExecution.resolvedDetailStyle, 'caotang_stars', '草堂小学专属模版的学科明细报告应为样式二：草堂星级维度。');
assert.equal(caotangCompiled.subjectDetailExecution.includePhysicalFitness, true, '草堂小学专属模版的学科明细报告应开启体育学科附带体测。');
assert.equal(caotangCompiled.subjectDetailExecution.prompt, null, '草堂星级维度不展示学科评语，无需拼装学科明细 AI 提示词。');
assert.deepEqual(caotangCompiled.subjectDetailExecution.outputFieldKeys, [], '草堂星级维度无需 AI 输出学科评语字段。');
const caotangPrefaceStatus = caotangCompiled.sectionStatuses.find(item => item.id === 'openingPreface');
assert.equal(caotangPrefaceStatus?.included, true, '草堂小学专属模版应展示「开篇导语」固定文案板块。');
assert.equal(caotangPrefaceStatus?.contentMode, 'fixedText');
assert.ok(caotangPrefaceStatus?.resolvedContent?.includes('时针在我们快乐的学习和幸福的生活中悄然移动'), '草堂小学专属应预置真实的《成长足迹》开篇导语固定文案。');
assert.ok(!caotangCompiled.overallOutputFieldKeys.includes('openingPreface'), '固定文案「开篇导语」不应拼入 AI 输出结构。');
assert.ok(!caotangCompiled.overallOutputFieldKeys.includes('parentMessage') && !caotangCompiled.overallOutputFieldKeys.includes('studentMessage'), '用户填写类板块「家长留言 / 学生留言」不应拼入 AI 输出结构。');
assert.ok(caotangCompiled.overallPrompt.includes('草堂小学专属'), '草堂小学专属模版自定义提示词应生效。');
const growthStatus = caotangCompiled.sectionStatuses.find(item => item.id === 'growthSuggestions');
assert.deepEqual(
  growthStatus?.resolvedCardStyle,
  { decoration: 'leftAccent', watermark: 'caotang_advice', listStyle: 'multiColorDot', accentColor: 'teal', firstLineIndent: true },
  '草堂小学专属模版成长建议应覆写为左侧竖线 · 绘本底纹：晴空纸飞机 · 四色圆点 · 青翠。',
);
assert.equal(caotangProfile.overrides.sectionCardStyles?.openingPreface?.watermark, 'caotang_letter');
assert.equal(caotangProfile.overrides.sectionCardStyles?.fiveEducationRadar?.watermark, 'caotang_growth');
assert.equal(caotangProfile.overrides.sectionCardStyles?.subjectGradeDistribution?.watermark, 'caotang_subjects');
assert.equal(caotangProfile.overrides.sectionCardStyles?.highlightMoments?.watermark, 'caotang_moments');
assert.equal(caotangProfile.overrides.sectionCardStyles?.overallEvaluation?.watermark, 'caotang_overall');
assert.equal(caotangProfile.overrides.sectionCardStyles?.parentChildActivityGuide?.watermark, 'caotang_family');

const reassignedStore = assignSchoolsToPromptProfile(profileStore, 'tpl-caotang', ['1053', '1052']);
const boundIds = listSchoolsUsingProfile(reassignedStore, 'tpl-caotang', [
  { id: '1053' }, { id: '1052' }, { id: '1051' },
]).map(item => item.id);
assert.deepEqual(boundIds, ['1053', '1052']);

// 8.1 验证编辑态主键 Key 校验（允许保存原 Key，拒绝与其他冲突）及重命名后跨模版自动迁移
assert.equal(isSectionKeyUnique(template.sectionModules, 'overallEvaluation', 'overallEvaluation'), true, '编辑自身时允许保留原主键 Key。');
assert.equal(isSectionKeyUnique(template.sectionModules, 'growthSuggestions', 'overallEvaluation'), false, '编辑时不允许修改为其他板块已占用的主键 Key。');
const renamed = renameSectionKeyAcrossTemplateAndProfiles(template, profileStore, 'growthSuggestions', 'growthActionPlan');
assert.ok(renamed.template.sectionModules.some(item => item.sectionKey === 'growthActionPlan'), '重命名后板块库应更新为新主键 Key。');
assert.deepEqual(
  renamed.profileStore.profiles.find(p => p.id === 'tpl-caotang')?.overrides.sectionCardStyles?.growthActionPlan,
  { decoration: 'leftAccent', watermark: 'caotang_advice', listStyle: 'multiColorDot', accentColor: 'teal', firstLineIndent: true },
  '重命名主键 Key 后，关联模版中的卡片样式覆写应同步迁移。',
);
assert.equal(
  renamed.profileStore.profiles.find(p => p.id === 'tpl-chuanda-xi')?.overrides.sections?.growthActionPlan?.includes('川大附小西专属'),
  true,
  '重命名主键 Key 后，关联模版中的提示词覆写应同步迁移。',
);

// 8.2 验证复制模版（方案 A：支持基于已有特色模版快速复用）
const duplicated = duplicatePromptProfile(profileStore, 'tpl-caotang', '2026-12-22 14:50');
assert.ok(duplicated && duplicated.created.name === '草堂小学专属（副本）', '复制模版应生成副本名称。');
assert.equal(duplicated.created.overrides.coverStyle, 'caotang', '复制模版应深拷贝原模版封面与板块定制配置。');
assert.equal(duplicated.nextStore.profiles.length, profileStore.profiles.length + 1);

// 8.3 验证设置默认模版（新学校创建默认使用）与板块数统计
assert.equal(getDefaultPromptProfileId(profileStore), 'general');
const updatedDefaultStore = setDefaultPromptProfile(profileStore, 'tpl-caotang');
assert.equal(getDefaultPromptProfileId(updatedDefaultStore), 'tpl-caotang');
assert.equal(getSchoolAssignedProfile(updatedDefaultStore, 'new-school-9999').id, 'tpl-caotang', '未单独绑定的新学校应自动使用当前默认模版。');
const generalSectionCount = countProfileEnabledSections(template, profileStore.profiles[0]);
const caotangSectionCount = countProfileEnabledSections(template, caotangProfile);
assert.equal(generalSectionCount, template.sectionModules.length, '通用模版开放除开篇导语外全部板块（含封面）。');
assert.equal(caotangSectionCount, generalSectionCount + 1, '草堂小学专属多开启「开篇导语」，板块数应比通用模版多 1。');

// 9. 页面收口为 2 个 Tab、预览态/编辑态与全闭环校验
const opsAdminSource = fs.readFileSync(new URL('./OperationsPcAdmin.tsx', import.meta.url), 'utf8');
const promptMgmtSource = fs.readFileSync(new URL('./OperationsPromptManagement.tsx', import.meta.url), 'utf8');
const tplDrawerSource = fs.readFileSync(new URL('./ReportTemplateEditorDrawer.tsx', import.meta.url), 'utf8');
const cardPreviewSource = fs.readFileSync(new URL('./ReportCardMiniPreview.tsx', import.meta.url), 'utf8');
const serviceDrawerSource = fs.readFileSync(new URL('./SchoolServiceConfigDrawer.tsx', import.meta.url), 'utf8');
const schoolConfigSource = fs.readFileSync(new URL('./operationsSchoolConfig.ts', import.meta.url), 'utf8');

assert.match(opsAdminSource, /'prompts': OperationsPromptManagement/);
assert.ok(promptMgmtSource.includes('报告模版') && promptMgmtSource.includes('title="基础元件库"'), '页面应收口为「报告模版」与「基础元件库」2 个一级 Tab。');
assert.ok(
  promptMgmtSource.indexOf('公共提示词') < promptMgmtSource.indexOf('整体风格')
  && promptMgmtSource.indexOf('整体风格') < promptMgmtSource.indexOf('新增板块'),
  '基础元件库左侧导航应在「公共提示词」与「板块」之间增加「整体风格」卡片。',
);
assert.equal(OVERALL_STYLE_SECTION_KEY, 'reportOverallStyle');
assert.ok(tplDrawerSource.includes('整体风格'), '报告模版配置工作台应独立提供「整体风格」配置入口。');
assert.ok(promptMgmtSource.includes('CREATABLE_SECTION_CONTENT_MODE_OPTIONS'), '新增板块仅允许选择非系统数据内容方式。');
assert.ok(promptMgmtSource.includes('ops-ai-badge'), '基础元件库左侧导航中 AI 生成板块应展示 AI 标签。');
assert.ok(!cardPreviewSource.includes('ops-overall-style-meta') && !cardPreviewSource.includes('ops-overall-style-mock-card'), '整体风格预览应仅展示纯净背景图，不叠加假文字或重复说明文案。');
assert.ok(
  cardPreviewSource.includes('FiveEducationRadarSimple')
  && cardPreviewSource.includes('GrowthRadianceChart')
  && cardPreviewSource.includes('SubjectRadarChart')
  && cardPreviewSource.includes('StarRatingRow')
  && cardPreviewSource.includes('SectionDualChannelPreview')
  && cardPreviewSource.includes('SubjectDetailDualChannelPreview'),
  '五育发展画像与学科明细报告预览应直接复用教师手机端真实图表组件，且基础元件库全部板块均支持手机端与 A4 双效果预览。',
);
assert.ok(
  tplDrawerSource.includes('ops-tpl-workbench-3col')
  && tplDrawerSource.includes('ops-tpl-live-preview-pane')
  && tplDrawerSource.includes('livePreviewProfile'),
  '报告模版配置抽屉应直接常驻右侧实时预览面板（手机端与 A4），所改即所得。',
);
assert.ok(
  promptMgmtSource.includes('SectionDualChannelPreview')
  && promptMgmtSource.includes('SubjectDetailDualChannelPreview')
  && promptMgmtSource.includes('TermReportA4Preview'),
  '基础元件库中的整体风格、封面、正文板块与学科明细报告均应提供手机端与 A4 预览效果。',
);
const phonePreviewSource = fs.readFileSync(new URL('./TermReportThemePhonePreview.tsx', import.meta.url), 'utf8');
const a4PreviewSource = fs.readFileSync(new URL('../term-report/TermReportA4Preview.tsx', import.meta.url), 'utf8');
assert.ok(!cardPreviewSource.includes('ops-rcp-card-edit'), '预览卡片代表最终学生/家长呈现，不应展示教师态「编辑」按钮。');
assert.ok(!phonePreviewSource.includes('ops-phone-shell') && phonePreviewSource.includes('ops-phone-viewport--static'), '封面预览应取消手机外壳与内部滚动空白，一屏完整展示。');
assert.ok(a4PreviewSource.includes('ops-a4-cover-fit') && !a4PreviewSource.includes("borderTop: cardApp.decoration === 'topLine'"), 'A4 封面应按原生 595×842 完整排布不截断，且 A4 正文保持纯净无框杂志排版（不加手机端卡片外框、顶线与侧面竖线）。');
assert.ok(
  cardPreviewSource.includes('termReportPreviewSamples') && a4PreviewSource.includes('termReportPreviewSamples'),
  '手机端与 A4 预览应共用同一份示例文案与强调色数据源，保证文本与卡片样式一致。',
);
assert.ok(promptMgmtSource.includes('主键Key') && promptMgmtSource.includes('全局唯一，建议使用英文') && promptMgmtSource.includes('A4尺寸') && !promptMgmtSource.includes('固定占1/2页'), '板块表单文案应精简清晰且用户填写类板块支持自由调整 A4 尺寸。');
assert.ok(!promptMgmtSource.includes('公共与板块库'), '不应再使用晦涩的「公共与板块库」文案。');
assert.ok(!promptMgmtSource.includes('拼装预览'), '不应保留独立的第三个「拼装预览」一级 Tab。');
assert.ok(!promptMgmtSource.includes('保存配置'), '采用预览态/编辑态单块保存后，不应再保留顶部全局「保存配置」按钮。');
assert.ok(promptMgmtSource.includes('设为默认') && promptMgmtSource.includes("title: '使用学校'") && promptMgmtSource.includes("title: '板块数'"), '报告模版列表应支持设为默认并展示使用学校与板块数统计。');
assert.ok(promptMgmtSource.indexOf("title: '板块数'") < promptMgmtSource.indexOf("title: '备注'"), '备注列应放在板块数后面。');
assert.ok(promptMgmtSource.includes('ops-tpl-school-list') && !promptMgmtSource.includes('ChevronDown'), '使用学校列应直接点击打开简洁弹窗展示学校名称，不带下箭头与学校类型。');
assert.ok(!tplDrawerSource.includes('放弃未保存的修改'), '模版内切换板块应直接切换，不弹窗打断。');
assert.ok(promptMgmtSource.includes('ops-prompt-readonly-box') && promptMgmtSource.includes('renameSectionKeyAcrossTemplateAndProfiles'), '基础元件库应默认预览态，点编辑进入编辑态且支持修改主键 Key。');
assert.ok(promptMgmtSource.includes('duplicatePromptProfile') && promptMgmtSource.includes('复制'), '报告模版列表应支持复制模版以复用校本侧重提示词。');
const customizationDrawerSource = fs.readFileSync(new URL('./SchoolCustomizationDrawer.tsx', import.meta.url), 'utf8');
const generateModalSource = fs.readFileSync(new URL('./TermReportGenerateModal.tsx', import.meta.url), 'utf8');
assert.ok(!customizationDrawerSource.includes('ops-custom-term-report'), '「定制化服务」抽屉中应移除旧的期末报告配置块，避免双头冲突。');
assert.ok(generateModalSource.includes('使用模版：'), '运营后台「生成期末报告」弹窗右侧配置核查区应展示当前使用的模版。');
assert.ok(tplDrawerSource.includes('学校初始状态'), '模版配置工作台应支持为每个开放板块设置学校初始状态（默认开启 / 默认关闭）。');
assert.ok(promptMgmtSource.includes('板块上限') && tplDrawerSource.includes('可用上限'), '运营后台报告模版列表与配置工作台均应写明“模版为学校可用板块上限”规则。');
assert.ok(
  promptMgmtSource.includes('resolveSectionContentFormat')
  && tplDrawerSource.includes('sectionContentFormats')
  && fs.readFileSync(new URL('./SectionVisualStyleFields.tsx', import.meta.url), 'utf8').includes('内容结构'),
  'AI 生成板块应在基础元件库与报告模版中均支持配置「纯文本 / 列表」内容结构，并按所选结构驱动预览与 JSON 契约。',
);
{
  const defaultTpl = createDefaultTermReportPromptTemplate();
  const overallSec = defaultTpl.sectionModules.find(item => item.sectionId === 'overallEvaluation');
  const fiveAbilitiesSec = defaultTpl.sectionModules.find(item => item.sectionId === 'fiveAbilitiesAnalysis');
  assert.equal(overallSec?.contentFormat, 'text', '老师眼中的你默认应为纯文本结构。');
  assert.equal(fiveAbilitiesSec?.contentFormat, 'list', '五力分析默认应为列表结构。');

  const cfg = createDefaultTermReportConfig();
  cfg.sections = cfg.sections.map(s => ({ ...s, enabled: true }));
  const customProfile = {
    id: 'tpl-format-test',
    name: '结构覆盖测试模版',
    description: '',
    updatedAt: '2026-12-24 14:20',
    overrides: {
      sectionContentFormats: {
        overallEvaluation: 'list',
        fiveAbilitiesAnalysis: 'text',
      },
    },
  };
  const compiled = compileTermReportPromptsForProfile(defaultTpl, customProfile, cfg);
  assert.ok(Array.isArray(compiled.overallOutputSchema.overallAssessment?.items), '模版将老师眼中的你切为列表时，JSON 输出契约应自动切换为 items 结构。');
  assert.equal(typeof compiled.overallOutputSchema.fiveAbilitiesAnalysis?.text, 'string', '模版将五力分析切为纯文本时，JSON 输出契约应自动切换为 text 结构。');
}
assert.ok(!promptMgmtSource.includes('引用学校') && !promptMgmtSource.includes('通用默认'), '模版库应极简，不设引用学校配置列。');
assert.ok(schoolConfigSource.includes("id: 'term_report'") && serviceDrawerSource.includes("item.id === 'term_report'") && serviceDrawerSource.includes('使用模版'), '学校功能开通的报告与工具中应包含默认开启的期末报告并支持选择使用模版。');

console.log('✅ 运营后台期末报告（基础元件库 / 整体风格卡片 / 原子化卡片样式 / 精简双列表单 / 直接切板块）断言全部通过');
