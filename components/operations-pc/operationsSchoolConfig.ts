export const SCHOOL_ACTION_LABELS = {
  serviceActivation: '功能开通',
  brandCustomization: '品牌定制',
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
      '记分周期用于确定全校学生个人积分及排行榜的统计结算周期，支持按学期或按学年。',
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

export type StudentEvaluationCycle = 'term' | 'year';
export type ClassEvaluationCycle = 'week' | 'month';
export type VendingLoginMethod = 'password' | 'face';

export const studentEvaluationCycleOptions: Array<{ value: StudentEvaluationCycle; label: string }> = [
  { value: 'term', label: '按学期' },
  { value: 'year', label: '按学年' },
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
  vending: SchoolVendingServiceConfig;
}

export const createDefaultSchoolServiceConfig = (
  overrides?: Partial<Omit<SchoolServiceConfig, 'vending'>> & { vending?: Partial<SchoolVendingServiceConfig> },
): SchoolServiceConfig => ({
  enabledFeatures: normalizeSchoolFeatures(overrides?.enabledFeatures ?? baseSchoolFeatureIds),
  studentEvaluationCycle: overrides?.studentEvaluationCycle ?? 'term',
  classEvaluationCycle: overrides?.classEvaluationCycle ?? 'week',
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
    studentEvaluationCycle: candidate.studentEvaluationCycle === 'year'
      ? 'year'
      : 'term',
    classEvaluationCycle: candidate.classEvaluationCycle === 'month' ? 'month' : 'week',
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
  if (config.enabledFeatures.includes('student_evaluation') && !['term', 'year'].includes(config.studentEvaluationCycle)) {
    errors.studentEvaluationCycle = '请选择学生评价记分周期';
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
    || JSON.stringify(previous.vending) !== JSON.stringify(next.vending);
  return {
    ...featureDiff,
    configChanged,
    changed: featureDiff.changed || configChanged,
  };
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

export type SchoolSplashPresetKey = 'morning-gold' | 'campus-green' | 'sky-blue' | 'crimson-academy';

export interface SchoolSplashPreset {
  key: SchoolSplashPresetKey;
  name: string;
  background: string;
  accent: string;
  subtitle: string;
}

export const schoolSplashPresets: SchoolSplashPreset[] = [
  { key: 'morning-gold', name: '晨光校徽风', background: 'linear-gradient(165deg, #FFF7E0 0%, #FDE8B0 52%, #F6F8FB 100%)', accent: '#B87900', subtitle: '暖金晨光与校徽居中排版' },
  { key: 'campus-green', name: '青禾书院风', background: 'linear-gradient(165deg, #E3F6EC 0%, #C6EBDA 50%, #F4F9F6 100%)', accent: '#167954', subtitle: '清新书院质感，适合小学与实验校' },
  { key: 'sky-blue', name: '晴空校园风', background: 'linear-gradient(165deg, #E2EEFF 0%, #C6DFFF 52%, #F3F7FC 100%)', accent: '#1D4ED8', subtitle: '沉稳科技蓝，适合中学与一贯制学校' },
  { key: 'crimson-academy', name: '书香雅韵风', background: 'linear-gradient(165deg, #FCEAEA 0%, #F6D2D4 52%, #FBF6F6 100%)', accent: '#A62930', subtitle: '传统名校绛红气韵' },
];

export interface SchoolThemePreset {
  key: string;
  name: string;
  backgroundColor: string;
  primaryColor: string;
}

export const schoolThemePresets: SchoolThemePreset[] = [
  { key: 'morning-gold', name: '晴金', backgroundColor: '#F6F8FB', primaryColor: '#D48A00' },
  { key: 'campus-green', name: '翠绿', backgroundColor: '#F4F9F6', primaryColor: '#198754' },
  { key: 'sky-blue', name: '校蓝', backgroundColor: '#F3F7FC', primaryColor: '#1D5BD6' },
  { key: 'academy-red', name: '绛红', backgroundColor: '#FBF6F6', primaryColor: '#B8333A' },
  { key: 'ink-violet', name: '墨紫', backgroundColor: '#F7F5FC', primaryColor: '#6246EA' },
];

export interface SchoolSplashConfig {
  enabled: boolean;
  mode: 'preset' | 'upload';
  presetKey: SchoolSplashPresetKey;
  imageDataUrl: string;
  imageName: string;
  slogan: string;
}

export interface SchoolBottomNavItem {
  id: 'record' | 'class' | 'report' | 'honor' | 'me';
  slotName: string;
  label: string;
  enabled: boolean;
  locked?: boolean;
  iconKey: SchoolNavIconKey;
  customIconUrl?: string;
}

export interface SchoolThemeConfig {
  enabled: boolean;
  presetKey: string;
  backgroundColor: string;
  primaryColor: string;
}

export interface SchoolBrandCustomization {
  enabled: boolean;
  splash: SchoolSplashConfig;
  bottomNavEnabled: boolean;
  bottomNav: SchoolBottomNavItem[];
  theme: SchoolThemeConfig;
}

export const createDefaultBottomNav = (): SchoolBottomNavItem[] => [
  { id: 'record', slotName: '记录', label: '记录', enabled: true, iconKey: 'pen-line' },
  { id: 'class', slotName: '班级', label: '班级', enabled: true, iconKey: 'users' },
  { id: 'report', slotName: '报告', label: '报告', enabled: false, iconKey: 'bar-chart' },
  { id: 'honor', slotName: '荣誉', label: '荣誉', enabled: false, iconKey: 'trophy' },
  { id: 'me', slotName: '我的', label: '我的', enabled: true, locked: true, iconKey: 'user' },
];

export const createDefaultSchoolBrandCustomization = (schoolName = ''): SchoolBrandCustomization => ({
  enabled: false,
  splash: {
    enabled: false,
    mode: 'preset',
    presetKey: 'morning-gold',
    imageDataUrl: '',
    imageName: '',
    slogan: schoolName ? `${schoolName} · 看见每一次成长` : '',
  },
  bottomNavEnabled: false,
  bottomNav: createDefaultBottomNav(),
  theme: {
    enabled: false,
    presetKey: 'morning-gold',
    backgroundColor: '#F6F8FB',
    primaryColor: '#D48A00',
  },
});

export const isValidHexColor = (value: string) => /^#[0-9a-fA-F]{6}$/.test(value.trim());

const relativeLuminance = (hex: string) => {
  const normalized = hex.trim().replace('#', '');
  const [r, g, b] = [0, 2, 4].map(index => {
    const channel = parseInt(normalized.slice(index, index + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** 计算两色之间的 WCAG 对比度比值，用于提示小程序主题色可读性。 */
export const calculateColorContrastRatio = (foregroundHex: string, backgroundHex: string): number | null => {
  if (!isValidHexColor(foregroundHex) || !isValidHexColor(backgroundHex)) return null;
  const l1 = relativeLuminance(foregroundHex);
  const l2 = relativeLuminance(backgroundHex);
  const [lighter, darker] = l1 >= l2 ? [l1, l2] : [l2, l1];
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
};

export const validateSchoolBrandCustomization = (config: SchoolBrandCustomization): Record<string, string> => {
  const errors: Record<string, string> = {};

  if (config.splash.enabled) {
    if (config.splash.mode === 'upload' && !config.splash.imageDataUrl) {
      errors.splashImage = '请上传启动页图片';
    }
    if (config.splash.slogan.trim().length > 20) {
      errors.splashSlogan = '标语不能超过 20 个字';
    }
  }

  if (config.bottomNavEnabled) {
    const enabledTabs = config.bottomNav.filter(item => item.enabled);
    if (enabledTabs.length < 2) {
      errors.bottomNav = '底部导航至少保留 2 个按钮';
    } else if (enabledTabs.length > 5) {
      errors.bottomNav = '底部导航最多 5 个按钮';
    }

    const labelSet = new Set<string>();
    for (const item of enabledTabs) {
      const trimmed = item.label.trim();
      if (!trimmed) {
        errors[`navLabel:${item.id}`] = '请填写按钮名称';
      } else if (trimmed.length > 4) {
        errors[`navLabel:${item.id}`] = '名称最多 4 个字';
      } else if (labelSet.has(trimmed)) {
        errors[`navLabel:${item.id}`] = '按钮名称不能重复';
      } else {
        labelSet.add(trimmed);
      }
    }
  }

  if (config.theme.enabled) {
    if (!isValidHexColor(config.theme.backgroundColor)) {
      errors.backgroundColor = '请输入 6 位色值，如 #F6F8FB';
    }
    if (!isValidHexColor(config.theme.primaryColor)) {
      errors.primaryColor = '请输入 6 位色值，如 #198754';
    }
  }

  return errors;
};

export const sanitizeSchoolBrandCustomization = (
  raw: unknown,
  schoolName = '',
): SchoolBrandCustomization => {
  const fallback = createDefaultSchoolBrandCustomization(schoolName);
  if (!raw || typeof raw !== 'object') return fallback;
  const candidate = raw as Partial<SchoolBrandCustomization>;
  const legacyEnabled = Boolean(candidate.enabled);
  const rawSplash = candidate.splash ?? fallback.splash;
  const rawTheme = candidate.theme ?? fallback.theme;
  const validPresetKeys = new Set(schoolSplashPresets.map(item => item.key));
  const validIconKeys = new Set(schoolNavIconOptions.map(item => item.key));
  const defaultNavMap = new Map(fallback.bottomNav.map(item => [item.id, item]));
  const rawNavList = Array.isArray(candidate.bottomNav) ? candidate.bottomNav : [];
  const seenNav = new Set<SchoolBottomNavItem['id']>();
  const mergedNav: SchoolBottomNavItem[] = [];

  for (const item of rawNavList) {
    if (!item || typeof item !== 'object' || !defaultNavMap.has(item.id) || seenNav.has(item.id)) continue;
    const base = defaultNavMap.get(item.id)!;
    seenNav.add(item.id);
    mergedNav.push({
      ...base,
      label: typeof item.label === 'string' ? item.label : base.label,
      enabled: base.locked ? true : Boolean(item.enabled),
      iconKey: validIconKeys.has(item.iconKey) ? item.iconKey : base.iconKey,
      customIconUrl: typeof item.customIconUrl === 'string' ? item.customIconUrl : undefined,
    });
  }
  for (const base of fallback.bottomNav) {
    if (!seenNav.has(base.id)) mergedNav.push(base);
  }

  const splashEnabled = typeof candidate.bottomNavEnabled === 'boolean'
    ? Boolean(rawSplash.enabled)
    : legacyEnabled && Boolean(rawSplash.enabled);
  const bottomNavEnabled = typeof candidate.bottomNavEnabled === 'boolean'
    ? candidate.bottomNavEnabled
    : legacyEnabled;
  const themeEnabled = typeof rawTheme.enabled === 'boolean'
    ? rawTheme.enabled
    : legacyEnabled;

  return {
    enabled: splashEnabled || bottomNavEnabled || themeEnabled,
    splash: {
      enabled: splashEnabled,
      mode: rawSplash.mode === 'upload' ? 'upload' : 'preset',
      presetKey: validPresetKeys.has(rawSplash.presetKey) ? rawSplash.presetKey : fallback.splash.presetKey,
      imageDataUrl: typeof rawSplash.imageDataUrl === 'string' ? rawSplash.imageDataUrl : '',
      imageName: typeof rawSplash.imageName === 'string' ? rawSplash.imageName : '',
      slogan: typeof rawSplash.slogan === 'string' ? rawSplash.slogan : fallback.splash.slogan,
    },
    bottomNavEnabled,
    bottomNav: mergedNav,
    theme: {
      enabled: themeEnabled,
      presetKey: typeof rawTheme.presetKey === 'string' ? rawTheme.presetKey : fallback.theme.presetKey,
      backgroundColor: typeof rawTheme.backgroundColor === 'string' && isValidHexColor(rawTheme.backgroundColor)
        ? rawTheme.backgroundColor.toUpperCase()
        : fallback.theme.backgroundColor,
      primaryColor: typeof rawTheme.primaryColor === 'string' && isValidHexColor(rawTheme.primaryColor)
        ? rawTheme.primaryColor.toUpperCase()
        : fallback.theme.primaryColor,
    },
  };
};
