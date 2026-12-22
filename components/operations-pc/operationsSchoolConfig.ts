export const SCHOOL_ACTION_LABELS = {
  serviceActivation: '功能开通',
  brandCustomization: '定制化服务',
} as const;

export type SchoolFeatureTier = 'base' | 'addon';
export type SchoolFeatureSubgroup = 'core' | 'ai' | 'tools' | 'hardware';

export interface SchoolFeatureItem {
  id: string;
  name: string;
  tier: SchoolFeatureTier;
  subgroup: SchoolFeatureSubgroup;
  helpTitle: string;
  helpContent: string[];
}

export const schoolFeatureSubgroupLabels: Record<SchoolFeatureSubgroup, string> = {
  core: '基础评价',
  ai: 'AI 助理',
  tools: '报告与工具',
  hardware: '智能硬件',
};

export const schoolFeatureCatalog: SchoolFeatureItem[] = [
  {
    id: 'student_evaluation',
    name: '学生评价',
    tier: 'base',
    subgroup: 'core',
    helpTitle: '学生评价说明',
    helpContent: [
      '开启后，教师可通过小程序记录学生日常五育表现，形成成长记录与期末报告。',
      '记分周期固定按学期结算，用于确定全校学生个人积分及排行榜的统计周期。',
    ],
  },
  {
    id: 'class_evaluation',
    name: '班级评价',
    tier: 'base',
    subgroup: 'core',
    helpTitle: '班级评价说明',
    helpContent: [
      '开启后，学校可使用德育日常打分、班级排行榜与德育分析报表。',
      '记分周期支持按周或按月结算，需与学校实际德育考核周期保持一致。',
    ],
  },
  {
    id: 'ai_headteacher_assistant',
    name: 'AI 班主任助理',
    tier: 'addon',
    subgroup: 'ai',
    helpTitle: 'AI 班主任助理说明',
    helpContent: [
      '开启后，班主任可在小程序中使用 AI 班主任助理，不限额度获取重点关注学生提醒与每周育人行动建议。',
    ],
  },
  {
    id: 'ai_principal_assistant',
    name: 'AI 校长助理',
    tier: 'addon',
    subgroup: 'ai',
    helpTitle: 'AI 校长助理说明',
    helpContent: [
      '开启后，校领导可在小程序与数据驾驶舱查看 AI 生成的全校育人周报、学期洞察及年级统筹改进建议。',
    ],
  },
  {
    id: 'term_report',
    name: '期末报告',
    tier: 'addon',
    subgroup: 'tools',
    helpTitle: '期末报告说明',
    helpContent: [
      '默认开启。开启后，学校可使用期末学生成长报告功能，并按所选模版生成报告板块与卡片样式。',
    ],
  },
  {
    id: 'monthly_report',
    name: '月度报告',
    tier: 'addon',
    subgroup: 'tools',
    helpTitle: '月度报告说明',
    helpContent: [
      '开启后，系统将在每月 1 日自动为学生生成上月成长报告，无需老师手动触发。',
      '关闭后仅保留期末报告（由学校录入成绩与评价完毕后通知平台生成）。',
    ],
  },
  {
    id: 'questionnaire_collection',
    name: '问卷采集',
    tier: 'addon',
    subgroup: 'tools',
    helpTitle: '问卷采集说明',
    helpContent: [
      '开启后，学校可下发问卷或实践证据采集任务，收集家长反馈与学生作品，补充过程性成长评价材料。',
    ],
  },
  {
    id: 'growth_archive',
    name: '档案设计',
    tier: 'addon',
    subgroup: 'tools',
    helpTitle: '档案设计说明',
    helpContent: [
      '开启后，学校后台开放成长档案模板设计功能，支持自定义校本排版并批量生成导出学生成长档案。',
    ],
  },
  {
    id: 'vending_terminal',
    name: '货柜机',
    tier: 'addon',
    subgroup: 'hardware',
    helpTitle: '货柜机说明',
    helpContent: [
      '开启后，学校后台才会出现货柜机（货柜超市、终端设备等）对应的配置项；关闭后学校后台将隐藏相关入口。',
      '登录方式决定该校允许使用的认证上限（取决于采购机柜是否配备摄像头及人脸授权），每台机柜的机型与独立登录方式在学校后台「终端设备」中按需配置。',
      '开启「缺货提醒」后，不需要在此处填写手机号，由学校管理员在学校后台「终端设备」中配置（仅支持填写 1 个提醒手机号）。',
    ],
  },
];

export const allSchoolFeatureIds = schoolFeatureCatalog.map(item => item.id);
export const baseSchoolFeatureIds = schoolFeatureCatalog.filter(item => item.tier === 'base').map(item => item.id);
export const defaultAiFeatureIds = schoolFeatureCatalog.filter(item => item.subgroup === 'ai').map(item => item.id);
export const defaultEnabledSchoolFeatureIds = schoolFeatureCatalog
  .filter(item => item.tier === 'base' || item.subgroup === 'ai' || item.id === 'term_report')
  .map(item => item.id);

export type StudentEvaluationCycle = 'term';
export type ClassEvaluationCycle = 'week' | 'month';
export type VendingLoginMethod = 'password' | 'face';

export const studentEvaluationCycleOptions: Array<{ value: StudentEvaluationCycle; label: string }> = [
  { value: 'term', label: '按学期' },
];

export const classEvaluationCycleOptions: Array<{ value: ClassEvaluationCycle; label: string }> = [
  { value: 'week', label: '按周' },
  { value: 'month', label: '按月' },
];

export const vendingLoginMethodOptions: Array<{ value: VendingLoginMethod; label: string }> = [
  { value: 'password', label: '账号密码' },
  { value: 'face', label: '人脸识别' },
];

export interface SchoolVendingServiceConfig {
  allowedLoginMethods: VendingLoginMethod[];
  lowStockAlertEnabled: boolean;
}

export interface SchoolServiceConfig {
  enabledFeatures: string[];
  studentEvaluationCycle: StudentEvaluationCycle;
  classEvaluationCycle: ClassEvaluationCycle;
  termReportTemplateId: string;
  vending: SchoolVendingServiceConfig;
}

export const createDefaultSchoolServiceConfig = (
  overrides?: Partial<Omit<SchoolServiceConfig, 'vending'>> & { vending?: Partial<SchoolVendingServiceConfig> },
): SchoolServiceConfig => ({
  enabledFeatures: normalizeSchoolFeatures(overrides?.enabledFeatures ?? defaultEnabledSchoolFeatureIds),
  studentEvaluationCycle: 'term',
  classEvaluationCycle: overrides?.classEvaluationCycle ?? 'week',
  termReportTemplateId: overrides?.termReportTemplateId?.trim() || 'general',
  vending: {
    allowedLoginMethods: overrides?.vending?.allowedLoginMethods?.length
      ? [...new Set(overrides.vending.allowedLoginMethods)]
      : ['password'],
    lowStockAlertEnabled: overrides?.vending?.lowStockAlertEnabled ?? false,
  },
});

export const normalizeSchoolFeatures = (featureIds: readonly string[]): string[] => {
  const validSet = new Set(allSchoolFeatureIds);
  const next = new Set<string>();
  for (const id of featureIds) {
    if (validSet.has(id)) next.add(id);
  }
  return allSchoolFeatureIds.filter(id => next.has(id));
};

export const sanitizeSchoolServiceConfig = (raw: unknown, fallback?: SchoolServiceConfig): SchoolServiceConfig => {
  const base = fallback ?? createDefaultSchoolServiceConfig();
  if (!raw || typeof raw !== 'object') return base;
  const candidate = raw as Partial<SchoolServiceConfig>;
  const rawVending = candidate.vending && typeof candidate.vending === 'object' ? candidate.vending : base.vending;
  const rawMethods = Array.isArray(rawVending.allowedLoginMethods)
    ? rawVending.allowedLoginMethods.filter((method): method is VendingLoginMethod => method === 'password' || method === 'face')
    : base.vending.allowedLoginMethods;

  return {
    enabledFeatures: Array.isArray(candidate.enabledFeatures)
      ? normalizeSchoolFeatures(candidate.enabledFeatures.filter((id): id is string => typeof id === 'string'))
      : base.enabledFeatures,
    studentEvaluationCycle: 'term',
    classEvaluationCycle: candidate.classEvaluationCycle === 'month' ? 'month' : 'week',
    termReportTemplateId: typeof candidate.termReportTemplateId === 'string' && candidate.termReportTemplateId.trim()
      ? candidate.termReportTemplateId.trim()
      : base.termReportTemplateId,
    vending: {
      allowedLoginMethods: rawMethods.length ? [...new Set(rawMethods)] : ['password'],
      lowStockAlertEnabled: Boolean(rawVending.lowStockAlertEnabled),
    },
  };
};

export const validateSchoolServiceConfig = (config: SchoolServiceConfig): Record<string, string> => {
  const errors: Record<string, string> = {};
  if (!config.enabledFeatures.length) {
    errors.enabledFeatures = '请至少开通一项功能';
  }
  if (config.enabledFeatures.includes('student_evaluation') && config.studentEvaluationCycle !== 'term') {
    errors.studentEvaluationCycle = '学生评价仅支持按学期记分';
  }
  if (config.enabledFeatures.includes('class_evaluation') && !['week', 'month'].includes(config.classEvaluationCycle)) {
    errors.classEvaluationCycle = '请选择班级评价记分周期';
  }
  if (config.enabledFeatures.includes('vending_terminal')) {
    if (!config.vending.allowedLoginMethods.length) {
      errors.vendingLoginMethods = '请至少选择一种登录方式';
    }
  }
  return errors;
};

export const summarizeFeatureChanges = (previous: readonly string[], next: readonly string[]) => {
  const prevSet = new Set(normalizeSchoolFeatures(previous));
  const nextSet = new Set(normalizeSchoolFeatures(next));
  const added = [...nextSet].filter(id => !prevSet.has(id));
  const removed = [...prevSet].filter(id => !nextSet.has(id));
  return { added, removed, changed: added.length > 0 || removed.length > 0 };
};

export const summarizeServiceConfigChanges = (previous: SchoolServiceConfig, next: SchoolServiceConfig) => {
  const featureDiff = summarizeFeatureChanges(previous.enabledFeatures, next.enabledFeatures);
  const configChanged = previous.studentEvaluationCycle !== next.studentEvaluationCycle
    || previous.classEvaluationCycle !== next.classEvaluationCycle
    || previous.termReportTemplateId !== next.termReportTemplateId
    || JSON.stringify(previous.vending) !== JSON.stringify(next.vending);
  return {
    ...featureDiff,
    configChanged,
    changed: featureDiff.changed || configChanged,
  };
};

export const personalFeatureCatalog: SchoolFeatureItem[] = [
  {
    id: 'student_evaluation',
    name: '学生评价',
    tier: 'base',
    subgroup: 'core',
    helpTitle: '学生评价说明',
    helpContent: [
      '开启后，个人版教师可使用通用评价指标记录学生日常五育表现，形成成长记录与期末综合报告。',
      '记分周期固定按学期结算，用于班级内学生个人积分及排行榜统计。',
    ],
  },
  {
    id: 'ai_headteacher_assistant',
    name: 'AI 班主任助理',
    tier: 'addon',
    subgroup: 'ai',
    helpTitle: 'AI 班主任助理说明',
    helpContent: [
      '开启后，个人版教师可在小程序中使用 AI 班主任助理，辅助日常带班与育人行动建议。',
    ],
  },
  {
    id: 'term_report',
    name: '期末报告',
    tier: 'addon',
    subgroup: 'tools',
    helpTitle: '期末报告说明',
    helpContent: [
      '默认开启。开启后，学校可使用期末学生成长报告功能，并按所选模版生成报告板块与卡片样式。',
    ],
  },
  {
    id: 'monthly_report',
    name: '月度报告',
    tier: 'addon',
    subgroup: 'tools',
    helpTitle: '月度报告说明',
    helpContent: [
      '开启后，个人版教师所带班级将在每月 1 日自动生成学生上月成长报告。',
      '关闭后个人版仅保留期末综合报告。',
    ],
  },
  {
    id: 'questionnaire_collection',
    name: '问卷采集',
    tier: 'addon',
    subgroup: 'tools',
    helpTitle: '问卷采集说明',
    helpContent: [
      '开启后，个人版教师可下发问卷或实践证据采集任务，收集家长反馈与学生作品。',
    ],
  },
  {
    id: 'growth_archive',
    name: '档案设计',
    tier: 'addon',
    subgroup: 'tools',
    helpTitle: '档案设计说明',
    helpContent: [
      '开启后，个人版教师可使用成长档案模板设计功能，导出学生成长档案。',
    ],
  },
];

export const allPersonalFeatureIds = personalFeatureCatalog.map(item => item.id);
export const requiredPersonalFeatureIds = ['student_evaluation'] as const;
export const defaultPersonalFeatureIds = personalFeatureCatalog
  .filter(item => item.tier === 'base' || item.subgroup === 'ai')
  .map(item => item.id);

export interface PersonalServiceConfig {
  enabledFeatures: string[];
}

export const normalizePersonalFeatures = (featureIds: readonly string[]): string[] => {
  const validSet = new Set(allPersonalFeatureIds);
  const next = new Set<string>();
  for (const id of featureIds) {
    if (validSet.has(id)) next.add(id);
  }
  return allPersonalFeatureIds.filter(id => next.has(id));
};

export const createDefaultPersonalServiceConfig = (
  overrides?: Partial<PersonalServiceConfig>,
): PersonalServiceConfig => ({
  enabledFeatures: normalizePersonalFeatures(overrides?.enabledFeatures ?? defaultPersonalFeatureIds),
});

export const sanitizePersonalServiceConfig = (
  raw: unknown,
  fallback?: PersonalServiceConfig,
): PersonalServiceConfig => {
  const base = fallback ?? createDefaultPersonalServiceConfig();
  if (!raw || typeof raw !== 'object') {
    return {
      enabledFeatures: normalizePersonalFeatures([...base.enabledFeatures, ...requiredPersonalFeatureIds]),
    };
  }
  const candidate = raw as Partial<PersonalServiceConfig>;
  const enabledFeatures = Array.isArray(candidate.enabledFeatures)
    ? normalizePersonalFeatures([
      ...candidate.enabledFeatures.filter((id): id is string => typeof id === 'string'),
      ...requiredPersonalFeatureIds,
    ])
    : normalizePersonalFeatures([...base.enabledFeatures, ...requiredPersonalFeatureIds]);
  return { enabledFeatures };
};

export const validatePersonalServiceConfig = (config: PersonalServiceConfig): Record<string, string> => {
  const errors: Record<string, string> = {};
  if (!config.enabledFeatures.length) {
    errors.enabledFeatures = '请至少开通一项功能';
  } else if (requiredPersonalFeatureIds.some(id => !config.enabledFeatures.includes(id))) {
    errors.enabledFeatures = '个人版学生评价为基础必选功能，不可关闭';
  }
  return errors;
};

export const summarizePersonalServiceConfigChanges = (
  previous: PersonalServiceConfig,
  next: PersonalServiceConfig,
) => {
  const prevSet = new Set(normalizePersonalFeatures(previous.enabledFeatures));
  const nextSet = new Set(normalizePersonalFeatures(next.enabledFeatures));
  const added = [...nextSet].filter(id => !prevSet.has(id));
  const removed = [...prevSet].filter(id => !nextSet.has(id));
  return { added, removed, changed: added.length > 0 || removed.length > 0 };
};

export type SchoolNavIconKey =
  | 'pen-line'
  | 'sparkles'
  | 'users'
  | 'school'
  | 'book-open'
  | 'award'
  | 'trophy'
  | 'bar-chart'
  | 'compass'
  | 'heart'
  | 'bell'
  | 'user';

export interface SchoolNavIconOption {
  key: SchoolNavIconKey;
  label: string;
}

export const schoolNavIconOptions: SchoolNavIconOption[] = [
  { key: 'pen-line', label: '记录笔' },
  { key: 'sparkles', label: '星光' },
  { key: 'users', label: '班级' },
  { key: 'school', label: '校园' },
  { key: 'book-open', label: '成长册' },
  { key: 'award', label: '勋章' },
  { key: 'trophy', label: '荣誉榜' },
  { key: 'bar-chart', label: '报告' },
  { key: 'compass', label: '发现' },
  { key: 'heart', label: '共育' },
  { key: 'bell', label: '通知' },
  { key: 'user', label: '我的' },
];

export type SchoolPageBackgroundKey =
  | 'morning-gold'
  | 'campus-green'
  | 'sky-blue'
  | 'sunset-apricot'
  | 'lavender-mist'
  | 'crimson-silk'
  | 'mint-breeze'
  | 'silver-cloud';

export interface SchoolPageBackgroundOption {
  key: SchoolPageBackgroundKey;
  name: string;
  gradient: string;
  primaryColor: string;
}

export const schoolPageBackgroundOptions: SchoolPageBackgroundOption[] = [
  {
    key: 'morning-gold',
    name: '晨光晴金渐变（默认）',
    gradient: 'linear-gradient(180deg, #FFF3CC 0%, #FFF9E8 34%, #F6F8FB 100%)',
    primaryColor: '#D48A00',
  },
  {
    key: 'campus-green',
    name: '青禾翠绿渐变',
    gradient: 'linear-gradient(180deg, #D9F5E5 0%, #EEF9F3 36%, #F5FAF7 100%)',
    primaryColor: '#198754',
  },
  {
    key: 'sky-blue',
    name: '晴空海蓝渐变',
    gradient: 'linear-gradient(180deg, #D9EBFF 0%, #EEF5FF 36%, #F4F8FC 100%)',
    primaryColor: '#1D5BD6',
  },
  {
    key: 'sunset-apricot',
    name: '霞光暖橘渐变',
    gradient: 'linear-gradient(180deg, #FFE4CC 0%, #FFF3E8 36%, #FAF7F4 100%)',
    primaryColor: '#D96B16',
  },
  {
    key: 'lavender-mist',
    name: '丁香柔紫渐变',
    gradient: 'linear-gradient(180deg, #E8E1FF 0%, #F4F0FF 36%, #F8F6FC 100%)',
    primaryColor: '#6246EA',
  },
  {
    key: 'crimson-silk',
    name: '雅韵绯红渐变',
    gradient: 'linear-gradient(180deg, #FCDFE2 0%, #FDF0F1 36%, #FBF6F6 100%)',
    primaryColor: '#B8333A',
  },
  {
    key: 'mint-breeze',
    name: '薄荷青岚渐变',
    gradient: 'linear-gradient(180deg, #D5F3F0 0%, #ECF9F7 36%, #F4FAFA 100%)',
    primaryColor: '#128C7E',
  },
  {
    key: 'silver-cloud',
    name: '月影银灰渐变',
    gradient: 'linear-gradient(180deg, #E5EAF2 0%, #F1F4F8 36%, #F7F9FB 100%)',
    primaryColor: '#3B4B63',
  },
];

export const getSchoolPageBackgroundOption = (key: string): SchoolPageBackgroundOption => (
  schoolPageBackgroundOptions.find(item => item.key === key) ?? schoolPageBackgroundOptions[0]
);

export interface SchoolSplashConfig {
  enabled: boolean;
  imageDataUrl: string;
  imageName: string;
  title: string;
  slogan: string;
}

export interface SchoolBottomNavItem {
  id: 'record' | 'class' | 'me';
  originalName: string;
  label: string;
  iconKey: SchoolNavIconKey;
  customIconUrl?: string;
}

export interface SchoolPageBackgroundConfig {
  enabled: boolean;
  gradientKey: SchoolPageBackgroundKey;
}

export type SchoolTermReportTemplateKey = 'standard' | 'custom-footprint';

export interface SchoolTermReportTemplateOption {
  key: SchoolTermReportTemplateKey;
  name: string;
}

export const schoolTermReportTemplateOptions: SchoolTermReportTemplateOption[] = [
  { key: 'standard', name: '平台标准版（默认）' },
  { key: 'custom-footprint', name: '成长足迹 · 绿意定制版' },
];

export interface SchoolTermReportCustomConfig {
  enabled: boolean;
  templateKey: SchoolTermReportTemplateKey;
  coverEnabled: boolean;
  coverImageDataUrl: string;
  coverImageName: string;
  logoImageDataUrl: string;
  logoImageName: string;
  prefaceEnabled: boolean;
  prefaceTitle: string;
  prefaceContent: string;
  prefaceSignature: string;
}

export interface SchoolBrandCustomization {
  enabled: boolean;
  splash: SchoolSplashConfig;
  bottomNavEnabled: boolean;
  bottomNav: SchoolBottomNavItem[];
  pageBackground: SchoolPageBackgroundConfig;
  termReport: SchoolTermReportCustomConfig;
}

export const createDefaultBottomNav = (): SchoolBottomNavItem[] => [
  { id: 'record', originalName: '记录', label: '记录', iconKey: 'pen-line' },
  { id: 'class', originalName: '班级', label: '班级', iconKey: 'users' },
  { id: 'me', originalName: '我的', label: '我的', iconKey: 'user' },
];

export const createDefaultSchoolBrandCustomization = (schoolName = ''): SchoolBrandCustomization => ({
  enabled: false,
  splash: {
    enabled: false,
    imageDataUrl: '',
    imageName: '',
    title: schoolName || '乐途AI智慧教育',
    slogan: '',
  },
  bottomNavEnabled: false,
  bottomNav: createDefaultBottomNav(),
  pageBackground: {
    enabled: false,
    gradientKey: 'morning-gold',
  },
  termReport: {
    enabled: false,
    templateKey: 'standard',
    coverEnabled: false,
    coverImageDataUrl: '',
    coverImageName: '',
    logoImageDataUrl: '',
    logoImageName: '',
    prefaceEnabled: false,
    prefaceTitle: '卷首语',
    prefaceContent: '',
    prefaceSignature: schoolName || '',
  },
});

export const validateSchoolBrandCustomization = (config: SchoolBrandCustomization): Record<string, string> => {
  const errors: Record<string, string> = {};

  if (config.splash.enabled) {
    if (!config.splash.title.trim()) {
      errors.splashTitle = '请填写启动页标题';
    } else if (config.splash.title.trim().length > 20) {
      errors.splashTitle = '标题不能超过 20 个字';
    }
    if (config.splash.slogan.trim().length > 20) {
      errors.splashSlogan = '标语不能超过 20 个字';
    }
  }

  if (config.bottomNavEnabled) {
    const labelSet = new Set<string>();
    for (const item of config.bottomNav) {
      const trimmed = item.label.trim();
      if (!trimmed) {
        errors[`navLabel:${item.id}`] = `请填写「${item.originalName}」的新名称`;
      } else if (trimmed.length > 4) {
        errors[`navLabel:${item.id}`] = '名称最多 4 个字';
      } else if (labelSet.has(trimmed)) {
        errors[`navLabel:${item.id}`] = '按钮名称不能重复';
      } else {
        labelSet.add(trimmed);
      }
    }
  }

  if (config.pageBackground.enabled) {
    if (!schoolPageBackgroundOptions.some(item => item.key === config.pageBackground.gradientKey)) {
      errors.pageBackground = '请选择页面背景渐变色';
    }
  }

  if (config.termReport.enabled) {
    if (!schoolTermReportTemplateOptions.some(item => item.key === config.termReport.templateKey)) {
      errors.termReportTemplate = '请选择期末报告模板';
    }
    if (config.termReport.coverEnabled && !config.termReport.coverImageDataUrl && !config.termReport.logoImageDataUrl) {
      errors.termReportCover = '开启专属封面后，请至少上传封面图或校徽';
    }
    if (config.termReport.prefaceEnabled) {
      if (!config.termReport.prefaceTitle.trim()) {
        errors.termReportPrefaceTitle = '请填写导语标题';
      } else if (config.termReport.prefaceTitle.trim().length > 16) {
        errors.termReportPrefaceTitle = '导语标题最多 16 个字';
      }
      if (!config.termReport.prefaceContent.trim()) {
        errors.termReportPrefaceContent = '请填写导语正文';
      } else if (config.termReport.prefaceContent.trim().length > 300) {
        errors.termReportPrefaceContent = '导语正文最多 300 个字';
      }
      if (config.termReport.prefaceSignature.trim().length > 24) {
        errors.termReportPrefaceSignature = '落款最多 24 个字';
      }
    }
  }

  return errors;
};

const mapLegacyThemeKeyToBackgroundKey = (key?: string): SchoolPageBackgroundKey => {
  if (key === 'campus-green') return 'campus-green';
  if (key === 'sky-blue') return 'sky-blue';
  if (key === 'academy-red') return 'crimson-silk';
  if (key === 'ink-violet') return 'lavender-mist';
  if (schoolPageBackgroundOptions.some(item => item.key === key)) return key as SchoolPageBackgroundKey;
  return 'morning-gold';
};

export const sanitizeSchoolBrandCustomization = (
  raw: unknown,
  schoolName = '',
): SchoolBrandCustomization => {
  const fallback = createDefaultSchoolBrandCustomization(schoolName);
  if (!raw || typeof raw !== 'object') return fallback;
  const candidate = raw as Record<string, any>;
  const legacyEnabled = Boolean(candidate.enabled);
  const rawSplash = candidate.splash && typeof candidate.splash === 'object' ? candidate.splash : fallback.splash;
  const rawPageBg = candidate.pageBackground && typeof candidate.pageBackground === 'object'
    ? candidate.pageBackground
    : null;
  const rawLegacyTheme = candidate.theme && typeof candidate.theme === 'object' ? candidate.theme : null;
  const validIconKeys = new Set(schoolNavIconOptions.map(item => item.key));
  const rawNavList = Array.isArray(candidate.bottomNav) ? candidate.bottomNav : [];

  // 固定保留「记录、班级、我的」三项与既有顺序，仅迁移图标与名称
  const mergedNav: SchoolBottomNavItem[] = fallback.bottomNav.map(base => {
    const matched = rawNavList.find((item: any) => item && typeof item === 'object' && item.id === base.id);
    if (!matched) return base;
    return {
      ...base,
      label: typeof matched.label === 'string' ? matched.label : base.label,
      iconKey: validIconKeys.has(matched.iconKey) ? matched.iconKey : base.iconKey,
      customIconUrl: typeof matched.customIconUrl === 'string' ? matched.customIconUrl : undefined,
    };
  });

  const splashEnabled = typeof candidate.bottomNavEnabled === 'boolean'
    ? Boolean(rawSplash.enabled)
    : legacyEnabled && Boolean(rawSplash.enabled);
  const bottomNavEnabled = typeof candidate.bottomNavEnabled === 'boolean'
    ? candidate.bottomNavEnabled
    : legacyEnabled;
  const pageBgEnabled = rawPageBg
    ? Boolean(rawPageBg.enabled)
    : rawLegacyTheme
      ? (typeof rawLegacyTheme.enabled === 'boolean' ? rawLegacyTheme.enabled : legacyEnabled)
      : false;
  const gradientKey = rawPageBg
    ? mapLegacyThemeKeyToBackgroundKey(rawPageBg.gradientKey)
    : mapLegacyThemeKeyToBackgroundKey(rawLegacyTheme?.presetKey);

  const rawTermReport = candidate.termReport && typeof candidate.termReport === 'object'
    ? candidate.termReport
    : fallback.termReport;
  const termReportEnabled = Boolean(rawTermReport.enabled);
  const termReportTemplateKey: SchoolTermReportTemplateKey =
    schoolTermReportTemplateOptions.some(item => item.key === rawTermReport.templateKey)
      ? rawTermReport.templateKey
      : 'standard';

  return {
    enabled: splashEnabled || bottomNavEnabled || pageBgEnabled || termReportEnabled,
    splash: {
      enabled: splashEnabled,
      imageDataUrl: typeof rawSplash.imageDataUrl === 'string' ? rawSplash.imageDataUrl : '',
      imageName: typeof rawSplash.imageName === 'string' ? rawSplash.imageName : '',
      title: typeof rawSplash.title === 'string' ? rawSplash.title : fallback.splash.title,
      slogan: typeof rawSplash.slogan === 'string' ? rawSplash.slogan : fallback.splash.slogan,
    },
    bottomNavEnabled,
    bottomNav: mergedNav,
    pageBackground: {
      enabled: pageBgEnabled,
      gradientKey,
    },
    termReport: {
      enabled: termReportEnabled,
      templateKey: termReportTemplateKey,
      coverEnabled: Boolean(rawTermReport.coverEnabled),
      coverImageDataUrl: typeof rawTermReport.coverImageDataUrl === 'string' ? rawTermReport.coverImageDataUrl : '',
      coverImageName: typeof rawTermReport.coverImageName === 'string' ? rawTermReport.coverImageName : '',
      logoImageDataUrl: typeof rawTermReport.logoImageDataUrl === 'string' ? rawTermReport.logoImageDataUrl : '',
      logoImageName: typeof rawTermReport.logoImageName === 'string' ? rawTermReport.logoImageName : '',
      prefaceEnabled: Boolean(rawTermReport.prefaceEnabled),
      prefaceTitle: typeof rawTermReport.prefaceTitle === 'string' ? rawTermReport.prefaceTitle : fallback.termReport.prefaceTitle,
      prefaceContent: typeof rawTermReport.prefaceContent === 'string' ? rawTermReport.prefaceContent : '',
      prefaceSignature: typeof rawTermReport.prefaceSignature === 'string' ? rawTermReport.prefaceSignature : fallback.termReport.prefaceSignature,
    },
  };
};
