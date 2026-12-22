import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const entryPoint = fileURLToPath(new URL('./operationsCustomers.ts', import.meta.url));
const bundled = await build({
  entryPoints: [entryPoint],
  bundle: true,
  write: false,
  format: 'esm',
  target: 'es2022',
});
const model = await import(`data:text/javascript;base64,${Buffer.from(bundled.outputFiles[0].text).toString('base64')}`);
const {
  createOperationsCustomers, getOperationsHomeSummary, getOrganizationAuthorizationStatus, getOrganizationStatistics,
  getPersonalOnboardingStage, getSchoolAuthorizationStatus, getSchoolOrganizations, collectIndicatorScope, getIndicatorConflicts,
  saveOrganization, updatePersonalServiceConfig, updateSchoolServiceConfig, updateSchoolBrandCustomization,
} = model;

const configEntry = fileURLToPath(new URL('./operationsSchoolConfig.ts', import.meta.url));
const configBundled = await build({
  entryPoints: [configEntry],
  bundle: true,
  write: false,
  format: 'esm',
  target: 'es2022',
});
const configModel = await import(`data:text/javascript;base64,${Buffer.from(configBundled.outputFiles[0].text).toString('base64')}`);
const {
  createDefaultPersonalServiceConfig, createDefaultSchoolBrandCustomization, createDefaultSchoolServiceConfig,
  sanitizePersonalServiceConfig, sanitizeSchoolServiceConfig,
  SCHOOL_ACTION_LABELS, summarizePersonalServiceConfigChanges, summarizeServiceConfigChanges,
  validatePersonalServiceConfig, validateSchoolBrandCustomization, validateSchoolServiceConfig,
} = configModel;
const seed = createOperationsCustomers();
const original = JSON.stringify(seed);
const draft = { name: '新增市级组织', kind: 'city', administrator: '张老师', phone: '13800000000', schoolIds: ['1053', '1049', '1053'], indicatorId: 'secondary-v1', authorizationStartsAt: '2026-12-01', authorizationEndsAt: '2027-11-30' };
const now = new Date('2026-11-18T17:00:00Z');

const authorization = { authorizationStartsAt: '2026-11-18', authorizationEndsAt: '2026-11-20' };
for (const [time, expected] of [
  ['2026-11-17T15:59:59Z', '未开始'],
  ['2026-11-17T16:00:00Z', '合作中'],
  ['2026-11-20T15:59:59Z', '合作中'],
  ['2026-11-20T16:00:00Z', '已到期'],
]) assert.equal(getSchoolAuthorizationStatus(authorization, new Date(time)), expected, `授权边界按中国时区计算：${time}`);
assert.deepEqual(seed.schools.filter(school => ['1053', '1049', '1048'].includes(school.id)).map(school => getSchoolAuthorizationStatus(school, now)), ['合作中', '已到期', '未开始']);
const city = seed.organizations[0];
assert.deepEqual(getOrganizationStatistics(seed, { ...city, schoolIds: [...city.schoolIds, city.schoolIds[0], '不存在'] }), { schoolCount: 4, teacherCount: 248, classCount: 98, studentCount: 4296 }, '组织内按有效学校编号去重汇总规模');
for (const [time, expected] of [
  ['2026-11-17T15:59:59Z', '未开始'],
  ['2026-11-17T16:00:00Z', '合作中'],
  ['2026-11-20T15:59:59Z', '合作中'],
  ['2026-11-20T16:00:00Z', '已到期'],
]) assert.equal(getOrganizationAuthorizationStatus({ ...city, ...authorization }, new Date(time)), expected);
assert.equal(getOrganizationAuthorizationStatus({ ...city, authorizationStartsAt: '', authorizationEndsAt: '' }, now), '未配置', '旧组织缺少授权期时不猜测授权状态');
assert.throws(() => saveOrganization(seed, { ...draft, authorizationEndsAt: '2026-11-30' }, { activate: false }, now), /授权结束日期/, '授权区间倒置被拦截');
assert.throws(() => saveOrganization(seed, { ...draft, authorizationStartsAt: '2026-02-30' }, { activate: false }, now), /授权起止日期/, '不存在的日期被拦截');

assert.deepEqual(getSchoolOrganizations(seed, '1053').map(item => item.name).sort(), ['成都市教育局', '成都市高新区'].sort(), '一所学校同时关联市级和区级组织');
assert.equal(new Set(seed.organizations[0].schoolIds).size, 4, '市级组织学校去重');
const scope = collectIndicatorScope(seed, ['1053']);
assert.deepEqual(scope.schools.map(item => item.id).sort(), ['1050', '1051', '1052', '1053'], '从高新区学校传递找到市级与集团的完整影响范围');
assert.equal(scope.organizations.length, 3);
const conflicts = getIndicatorConflicts(seed, draft.schoolIds, draft.indicatorId);
assert.equal(conflicts.changedSchools.length, 4);
assert.equal(conflicts.changedOrganizations.length, 3);
assert.throws(() => saveOrganization(seed, draft, { activate: true }, now), /指标冲突/, '存在冲突且未确认时不能开通');
assert.equal(JSON.stringify(seed), original, '冲突拦截不修改原数据');

const savedDraft = saveOrganization(seed, draft, { activate: false }, now);
assert.equal(savedDraft.organizations[0].status, '待开通');
assert.equal(savedDraft.organizations[0].createdAt, '2026-11-19', '使用中国时区日期');
assert.deepEqual(savedDraft.schools, seed.schools, '保存草稿不改变学校指标');
assert.deepEqual(getSchoolOrganizations(savedDraft, '1053'), getSchoolOrganizations(seed, '1053'), '保存草稿不授予学校数据范围');
assert.equal(savedDraft.organizations[0].schoolIds.length, 2, '关联学校去重');
assert.equal(getOrganizationAuthorizationStatus(savedDraft.organizations[0], now), '待开通', '草稿日期不等同于已生效的组织授权');
assert.deepEqual(getOrganizationStatistics(savedDraft, savedDraft.organizations[0]), { schoolCount: 2, teacherCount: null, classCount: null, studentCount: null }, '草稿不展示已生效的师生规模');

const active = saveOrganization(savedDraft, draft, { activate: true, confirmUnify: true, editingId: savedDraft.organizations[0].id }, now);
assert.equal(active.organizations.length, savedDraft.organizations.length, '草稿续办沿用原组织编码，不重复新建');
assert.equal(active.organizations[0].status, '已开通');
assert.equal(getOrganizationAuthorizationStatus(active.organizations[0], now), '未开始');
assert.deepEqual(active.schools.map(school => [school.authorizationStartsAt, school.authorizationEndsAt]), seed.schools.map(school => [school.authorizationStartsAt, school.authorizationEndsAt]), '组织独立授权不改写任何学校授权');
for (const org of active.organizations.filter(item => item.status === '已开通')) {
  for (const schoolId of org.schoolIds) assert.equal(active.schools.find(item => item.id === schoolId).indicatorId, org.indicatorId, '共校组织和学校始终使用统一指标');
}
assert.equal(active.schools.find(item => item.id === '1048').indicatorId, 'primary-v1', '范围外学校指标不变');
assert.equal(JSON.stringify(seed), original, '成功更新也不侵入或改写输入数据');
assert.equal(getSchoolOrganizations(active, '1053').length, 3, '新关联追加，保留市级与区级旧关系');
assert.throws(() => saveOrganization(active, draft, { activate: false, editingId: active.organizations[0].id }, now), /已开通组织/, '禁止通过草稿意外停用组织');
assert.throws(() => saveOrganization(seed, { ...draft, schoolIds: ['1047'] }, { activate: true, confirmUnify: true }, now), /学校不可用/, '停用学校不可关联开通');
assert.throws(() => saveOrganization(seed, { ...draft, phone: '123' }, { activate: true }, now), /手机号/);
assert.throws(() => saveOrganization(seed, { ...draft, name: ' 成都市高新区 ' }, { activate: false }, now), /名称已存在/);
const matching = saveOrganization(seed, { ...draft, indicatorId: 'primary-v1', schoolIds: ['1053'] }, { activate: true }, now);
assert.equal(matching.organizations[0].status, '已开通', '无冲突时可直接建立关联');

// 学校功能开通（基础/增值分层、独立开关、记分周期、货柜机配置）与品牌定制配置校验
const defaultServiceConfig = createDefaultSchoolServiceConfig();
assert.ok(defaultServiceConfig.enabledFeatures.includes('ai_headteacher_assistant'), '默认配置应开启 AI 班主任助理');
assert.ok(defaultServiceConfig.enabledFeatures.includes('ai_principal_assistant'), '默认配置应开启 AI 校长助理');
assert.ok(defaultServiceConfig.enabledFeatures.includes('term_report'), '默认配置应开启期末报告');
assert.equal(defaultServiceConfig.termReportTemplateId, 'general', '期末报告默认绑定平台通用模版');
assert.equal(defaultServiceConfig.studentEvaluationCycle, 'term', '学生评价默认按学期记分');
for (const school of seed.schools) {
  assert.ok(school.serviceConfig.enabledFeatures.includes('ai_headteacher_assistant'), `演示学校「${school.name}」默认开启 AI 班主任助理`);
  assert.ok(school.serviceConfig.enabledFeatures.includes('ai_principal_assistant'), `演示学校「${school.name}」默认开启 AI 校长助理`);
  assert.ok(school.serviceConfig.enabledFeatures.includes('term_report'), `演示学校「${school.name}」默认开启期末报告`);
}

const serviceDraft = createDefaultSchoolServiceConfig({
  enabledFeatures: ['class_evaluation', 'ai_headteacher_assistant', 'monthly_report', 'vending_terminal', 'invalid_feature'],
  studentEvaluationCycle: 'term',
  classEvaluationCycle: 'month',
  vending: {
    allowedLoginMethods: ['password', 'face'],
    lowStockAlertEnabled: true,
  },
});
const updatedServices = updateSchoolServiceConfig(seed, '1052', serviceDraft);
const school1052 = updatedServices.schools.find(item => item.id === '1052');
assert.ok(!school1052.serviceConfig.enabledFeatures.includes('student_evaluation'), '支持仅开通班级评价而关闭学生评价');
assert.ok(school1052.serviceConfig.enabledFeatures.includes('class_evaluation'), '班级评价成功开通');
assert.ok(school1052.serviceConfig.enabledFeatures.includes('monthly_report'), '月度报告增值功能成功开通');
assert.ok(school1052.serviceConfig.enabledFeatures.includes('vending_terminal'), '货柜机增值功能成功开通');
assert.ok(!school1052.serviceConfig.enabledFeatures.includes('invalid_feature'), '无效功能标识自动过滤');
assert.equal(school1052.serviceConfig.classEvaluationCycle, 'month', '班级评价按月记分周期生效');
assert.equal(school1052.serviceConfig.vending.lowStockAlertEnabled, true, '缺货提醒开关生效（手机号在学校后台填写）');
assert.equal(JSON.stringify(seed), original, '更新学校功能配置不改写原数据');

const studentOnly = updateSchoolServiceConfig(seed, '1052', createDefaultSchoolServiceConfig({ enabledFeatures: ['student_evaluation'] }));
assert.deepEqual(studentOnly.schools.find(item => item.id === '1052').serviceConfig.enabledFeatures, ['student_evaluation'], '支持仅开通学生评价并手动关闭 AI 助理与班级评价');
assert.equal(studentOnly.schools.find(item => item.id === '1052').serviceConfig.studentEvaluationCycle, 'term', '学生评价固定按学期记分');
assert.equal(
  sanitizeSchoolServiceConfig({ enabledFeatures: ['student_evaluation'], studentEvaluationCycle: 'year' }).studentEvaluationCycle,
  'term',
  '历史缓存中的按学年配置自动归一化为按学期',
);
assert.throws(
  () => updateSchoolServiceConfig(seed, '1052', { ...createDefaultSchoolServiceConfig({ enabledFeatures: ['student_evaluation'] }), studentEvaluationCycle: 'year' }),
  /按学期/,
  '学生评价不再开放按学年记分',
);
assert.throws(
  () => updateSchoolServiceConfig(seed, '1052', { ...createDefaultSchoolServiceConfig({ enabledFeatures: ['student_evaluation'] }), studentEvaluationCycle: 'month' }),
  /按学期/,
  '学生评价不再允许按月记分',
);
assert.throws(
  () => updateSchoolServiceConfig(seed, '1052', createDefaultSchoolServiceConfig({ enabledFeatures: [] })),
  /至少开通一项功能/,
  '全部功能均关闭时给出拦截提示',
);

const serviceDiff = summarizeServiceConfigChanges(
  createDefaultSchoolServiceConfig({ enabledFeatures: ['student_evaluation', 'class_evaluation'], classEvaluationCycle: 'week' }),
  createDefaultSchoolServiceConfig({ enabledFeatures: ['student_evaluation', 'class_evaluation'], classEvaluationCycle: 'month' }),
);
assert.deepEqual(serviceDiff, { added: [], removed: [], configChanged: true, changed: true }, '仅修改记分周期或货柜机参数时也能准确识别变更');

const invalidVendingConfig = createDefaultSchoolServiceConfig({
  enabledFeatures: ['student_evaluation', 'vending_terminal'],
  vending: { allowedLoginMethods: [], lowStockAlertEnabled: true },
});
invalidVendingConfig.vending.allowedLoginMethods = [];
const vendingErrors = validateSchoolServiceConfig(invalidVendingConfig);
assert.ok(vendingErrors.vendingLoginMethods, '货柜机未选登录方式被拦截');
assert.throws(() => updateSchoolServiceConfig(seed, '1052', invalidVendingConfig), /登录方式/, '非法货柜机配置不可保存');

const closedVendingConfig = { ...invalidVendingConfig, enabledFeatures: ['student_evaluation'] };
assert.deepEqual(validateSchoolServiceConfig(closedVendingConfig), {}, '未开通货柜机时不拦截其内部草稿');

assert.equal(SCHOOL_ACTION_LABELS.brandCustomization, '定制化服务', '按钮名称已更新为定制化服务');

const customDraft = createDefaultSchoolBrandCustomization('青禾第二小学');
customDraft.splash.enabled = true;
customDraft.splash.title = '青禾二小成长端';
customDraft.splash.slogan = '向阳生长';
customDraft.bottomNavEnabled = true;
customDraft.pageBackground.enabled = true;
customDraft.pageBackground.gradientKey = 'sky-blue';
customDraft.termReport.enabled = true;
customDraft.termReport.templateKey = 'custom-footprint';
customDraft.termReport.prefaceEnabled = true;
customDraft.termReport.prefaceTitle = '卷首语';
customDraft.termReport.prefaceContent = '愿你在新学期继续闪光。';
customDraft.termReport.prefaceSignature = '青禾二小';
customDraft.bottomNav = customDraft.bottomNav.map(item => (
  item.id === 'record' ? { ...item, label: '点评', iconKey: 'sparkles' } : item
));
const updatedBrand = updateSchoolBrandCustomization(seed, '1052', customDraft);
const branded1052 = updatedBrand.schools.find(item => item.id === '1052');
assert.equal(branded1052.brandCustomization.enabled, true, '任意子项开启后定制化服务生效');
assert.equal(branded1052.brandCustomization.splash.title, '青禾二小成长端', '启动页自定义标题生效');
assert.deepEqual(branded1052.brandCustomization.bottomNav.map(item => item.originalName), ['记录', '班级', '我的'], '底部导航固定保留记录、班级、我的原始名称与顺序');
assert.equal(branded1052.brandCustomization.bottomNav.find(item => item.id === 'record').label, '点评', '底部导航自定义名称生效');
assert.equal(branded1052.brandCustomization.pageBackground.gradientKey, 'sky-blue', '页面背景渐变色生效');
assert.equal(branded1052.brandCustomization.termReport.templateKey, 'custom-footprint', '期末报告专属模板绑定生效');
assert.equal(branded1052.brandCustomization.termReport.prefaceContent, '愿你在新学期继续闪光。', '期末报告开篇导语生效');

const invalidBrand = {
  ...customDraft,
  splash: { ...customDraft.splash, enabled: true, title: '   ' },
  bottomNav: customDraft.bottomNav.map(item => ({ ...item, label: '相同' })),
  pageBackground: { enabled: true, gradientKey: 'invalid-gradient' },
  termReport: {
    ...customDraft.termReport,
    enabled: true,
    coverEnabled: true,
    coverImageDataUrl: '',
    logoImageDataUrl: '',
    prefaceEnabled: true,
    prefaceTitle: '',
    prefaceContent: '',
  },
};
const brandErrors = validateSchoolBrandCustomization(invalidBrand);
assert.ok(brandErrors.splashTitle, '启动页开启且标题为空被拦截');
assert.ok(brandErrors['navLabel:class'], '底部导航重名被拦截');
assert.ok(brandErrors.pageBackground, '页面背景非法渐变项被拦截');
assert.ok(brandErrors.termReportCover, '专属封面开启但未传图或校徽被拦截');
assert.ok(brandErrors.termReportPrefaceTitle, '开篇导语标题为空被拦截');
assert.ok(brandErrors.termReportPrefaceContent, '开篇导语正文为空被拦截');
assert.throws(() => updateSchoolBrandCustomization(seed, '1052', invalidBrand), /标题|重复|渐变|封面|导语/, '非法定制化服务不可保存');
const disabledBrand = updateSchoolBrandCustomization(seed, '1052', {
  ...invalidBrand,
  splash: { ...invalidBrand.splash, enabled: false },
  bottomNavEnabled: false,
  pageBackground: { ...invalidBrand.pageBackground, enabled: false },
  termReport: { ...invalidBrand.termReport, enabled: false },
});
assert.equal(disabledBrand.schools.find(item => item.id === '1052').brandCustomization.enabled, false, '四项定制全部关闭时允许保存以恢复默认外观');

// 个人版全局功能配置校验
assert.deepEqual(
  seed.personalServiceConfig.enabledFeatures,
  ['student_evaluation', 'ai_headteacher_assistant'],
  '个人版默认开启学生评价与 AI 班主任助理',
);
const updatedPersonal = updatePersonalServiceConfig(
  seed,
  createDefaultPersonalServiceConfig({
    enabledFeatures: ['student_evaluation', 'ai_headteacher_assistant', 'monthly_report', 'class_evaluation', 'vending_terminal'],
  }),
);
assert.deepEqual(
  updatedPersonal.personalServiceConfig.enabledFeatures,
  ['student_evaluation', 'ai_headteacher_assistant', 'monthly_report'],
  '个人版功能配置仅保留个人版支持的功能项，自动过滤学校级功能',
);
assert.equal(JSON.stringify(seed), original, '更新个人版功能配置不改写原数据');
assert.deepEqual(
  sanitizePersonalServiceConfig({ enabledFeatures: ['ai_principal_assistant'] }).enabledFeatures,
  ['student_evaluation'],
  '个人版配置清洗时自动剔除不属于个人版的功能标识，并强制保留学生评价',
);
assert.throws(
  () => updatePersonalServiceConfig(seed, createDefaultPersonalServiceConfig({ enabledFeatures: ['ai_headteacher_assistant'] })),
  /不可关闭/,
  '个人版关闭学生评价时被拦截',
);
assert.throws(
  () => updatePersonalServiceConfig(seed, createDefaultPersonalServiceConfig({ enabledFeatures: [] })),
  /至少开通一项功能/,
  '个人版全部功能关闭时拦截提示',
);
assert.ok(validatePersonalServiceConfig({ enabledFeatures: [] }).enabledFeatures, '个人版空配置校验报错');
assert.deepEqual(
  summarizePersonalServiceConfigChanges(
    { enabledFeatures: ['student_evaluation', 'ai_headteacher_assistant'] },
    { enabledFeatures: ['student_evaluation', 'monthly_report'] },
  ),
  { added: ['monthly_report'], removed: ['ai_headteacher_assistant'], changed: true },
  '准确识别个人版功能的增删变更',
);

// 运营端首页基础统计：学校按授权状态互斥统计，个人用户按最高进度互斥归类
assert.equal(getPersonalOnboardingStage({ statistics: { createdClassCount: 0, createdStudentCount: 0, evaluationRecordCount: 0 } }), 'pending_class', '未建班用户归入待建班');
assert.equal(getPersonalOnboardingStage({ statistics: { createdClassCount: 2, createdStudentCount: 0, evaluationRecordCount: 0 } }), 'pending_student', '已建班未加学生归入待加学生');
assert.equal(getPersonalOnboardingStage({ statistics: { createdClassCount: 2, createdStudentCount: 30, evaluationRecordCount: 0 } }), 'pending_record', '已加学生未录入归入待首次录入');
assert.equal(getPersonalOnboardingStage({ statistics: { createdClassCount: 2, createdStudentCount: 30, evaluationRecordCount: 1 } }), 'active', '已录入评价只归入已开始使用');

const homeSummary = getOperationsHomeSummary(seed, now);
assert.deepEqual(homeSummary.schools, { total: 7, pendingStart: 1, active: 4, expired: 2 }, '学校基本统计按中国时区授权状态互斥汇总');
assert.equal(homeSummary.schools.pendingStart + homeSummary.schools.active + homeSummary.schools.expired, homeSummary.schools.total);
assert.deepEqual(homeSummary.personal, { total: 7, pendingClass: 2, pendingStudent: 1, pendingRecord: 1, active: 3 }, '个人用户推进进度按最高阶段互斥汇总');
assert.equal(
  homeSummary.personal.pendingClass + homeSummary.personal.pendingStudent + homeSummary.personal.pendingRecord + homeSummary.personal.active,
  homeSummary.personal.total,
  '个人用户四阶段人数之和严格等于总数',
);

console.log('✅ 运营模型验证通过：组织独立授权与指标一致性、个人版与学校版功能配置、品牌定制校验、运营首页基础统计');
