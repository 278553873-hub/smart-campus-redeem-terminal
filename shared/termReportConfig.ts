import {
  resolveSectionA4SlotSize,
  type TermReportA4SlotSize,
} from './termReportA4Layout';
import type { ReportBackgroundStyleId } from './termReportBackgroundStyles';
import type { ReportCardWatermarkId } from './termReportCardPatterns';
import {
  DEFAULT_TERM_REPORT_CATEGORY_ORDER,
  moveTermReportCategory,
  moveTermReportModuleWithinCategory,
  normalizeTermReportCategoryOrder,
  reorderTermReportCategories,
  reorderTermReportModuleWithinCategory,
  TERM_REPORT_CATEGORIES,
  type CategorizedTermReportModule,
  type TermReportCategoryId,
} from './termReportStructure';

export type TermReportDataSourceId =
  | 'teacherRawRecords'
  | 'parentRawRecords'
  | 'schoolFeatures'
  | 'studentArchives'
  | 'studentQuestionnaires'
  | 'studentSubjectScores'
  | 'subjectDetailIndicators'
  | 'studentHistoryReports';

export type TermReportConfigEdition = 'school' | 'personal';

export type TermReportDataSourceGroupId = 'current_term' | 'student_cumulative' | 'school_unified';
export type TermReportDataSourceScope = 'current_term' | 'all_history';

export interface TermReportDataSourceGroupDefinition {
  id: TermReportDataSourceGroupId;
  title: string;
  subtitle: string;
}

export const TERM_REPORT_DATA_SOURCE_GROUPS: readonly TermReportDataSourceGroupDefinition[] = [
  {
    id: 'current_term',
    title: '本学期数据',
    subtitle: '仅统计本学期产生的数据',
  },
  {
    id: 'student_cumulative',
    title: '学生成长累积',
    subtitle: '可按需选择仅本学期或历史全部',
  },
  {
    id: 'school_unified',
    title: '学校统一信息',
    subtitle: '全校统一维护的基础与指标信息',
  },
] as const;

export const SCHOOL_ONLY_TERM_REPORT_DATA_SOURCE_IDS: readonly TermReportDataSourceId[] = [
  'schoolFeatures',
  'studentArchives',
  'studentQuestionnaires',
  'subjectDetailIndicators',
  'studentHistoryReports',
] as const;

export const isSchoolOnlyTermReportDataSource = (sourceId: TermReportDataSourceId): boolean =>
  SCHOOL_ONLY_TERM_REPORT_DATA_SOURCE_IDS.includes(sourceId);

export interface TermReportDataSourceConfig {
  id: TermReportDataSourceId;
  order: number;
  group: TermReportDataSourceGroupId;
  name: string;
  description: string;
  enabled: boolean;
  relationTag?: string;
  /** 是否支持选择「本学期 / 历史全部」数据范围 */
  supportsScopeSelection?: boolean;
  scope?: TermReportDataSourceScope;
}

export type SubjectGradeDisplayMode = 'score_only' | 'detailed_report';
export type FiveEducationChartStyle = 'radar' | 'nebula' | 'rays';

export interface TermReportSectionConfig extends CategorizedTermReportModule {
  id: string;
  name: string;
  category: TermReportCategoryId;
  enabled: boolean;
  description: string;
  /** A4 打印篇幅档位（由运营后台模版策略下发或按模块默认规格回退，学校端无感读取） */
  a4SlotSize?: TermReportA4SlotSize;
}

export type TermReportCategoryTitles = Record<TermReportCategoryId, string>;

export interface TermReportConfigState {
  dataSources: TermReportDataSourceConfig[];
  categoryOrder: TermReportCategoryId[];
  categoryTitles: TermReportCategoryTitles;
  sections: TermReportSectionConfig[];
  subjectDisplayMode: SubjectGradeDisplayMode;
  fiveEducationChartStyle: FiveEducationChartStyle;
  /** 报告内页背景风格（由运营后台模版策略统一下发，默认背景风格一：清雅水彩） */
  backgroundStyle?: ReportBackgroundStyleId;
}

export const DEFAULT_TERM_REPORT_CATEGORY_TITLES: Readonly<TermReportCategoryTitles> = {
  overview: TERM_REPORT_CATEGORIES[0].title,
  imprints: TERM_REPORT_CATEGORIES[1].title,
  guidance: TERM_REPORT_CATEGORIES[2].title,
};

export const SUBJECT_SCORES_DATA_SOURCE_ID: TermReportDataSourceId = 'studentSubjectScores';
export const SUBJECT_DETAIL_INDICATORS_DATA_SOURCE_ID: TermReportDataSourceId = 'subjectDetailIndicators';
export const SUBJECT_SCORES_SECTION_ID = 'subjectGradeDistribution';
export const FIVE_EDUCATION_SECTION_ID = 'fiveEducationRadar';

export const DEFAULT_TERM_REPORT_DATA_SOURCES: readonly TermReportDataSourceConfig[] = [
  {
    id: 'teacherRawRecords',
    order: 1,
    group: 'current_term',
    name: '老师的原始记录',
    description: '本学期教师日常评价与行为记录',
    enabled: true,
  },
  {
    id: 'parentRawRecords',
    order: 2,
    group: 'current_term',
    name: '家长的原始记录',
    description: '本学期家长日常成长观察与家庭记录',
    enabled: true,
  },
  {
    id: 'schoolFeatures',
    order: 3,
    group: 'school_unified',
    name: '学校的特色信息',
    description: '学校办学理念、育人目标与特色文化信息',
    enabled: true,
  },
  {
    id: 'studentArchives',
    order: 4,
    group: 'student_cumulative',
    name: '学生的档案数据',
    description: '学生成长档案与阶段性发展记录',
    enabled: false,
    supportsScopeSelection: true,
    scope: 'current_term',
  },
  {
    id: 'studentQuestionnaires',
    order: 5,
    group: 'student_cumulative',
    name: '学生的问卷数据',
    description: '学生自评、互评与家校问卷反馈数据',
    enabled: false,
    supportsScopeSelection: true,
    scope: 'current_term',
  },
  {
    id: 'studentSubjectScores',
    order: 6,
    group: 'current_term',
    name: '学生的学科成绩',
    description: '各学科期末成绩或等级评价结果',
    enabled: true,
    relationTag: '关联学科学习板块',
  },
  {
    id: 'subjectDetailIndicators',
    order: 7,
    group: 'school_unified',
    name: '学科的明细指标',
    description: '各学科分项能力指标与细化评价维度',
    enabled: false,
    relationTag: '用于学科明细报告',
  },
  {
    id: 'studentHistoryReports',
    order: 8,
    group: 'student_cumulative',
    name: '学生的历史报告',
    description: '往期学期报告与阶段性成长总结记录',
    enabled: false,
    supportsScopeSelection: true,
    scope: 'current_term',
  },
] as const;

export const groupTermReportDataSources = (
  dataSources: readonly TermReportDataSourceConfig[],
): Array<{
  group: TermReportDataSourceGroupDefinition;
  sources: TermReportDataSourceConfig[];
}> =>
  TERM_REPORT_DATA_SOURCE_GROUPS.map(group => ({
    group,
    sources: dataSources.filter(item => item.group === group.id),
  })).filter(entry => entry.sources.length > 0);

export const setTermReportDataSourceScope = (
  config: TermReportConfigState,
  sourceId: TermReportDataSourceId,
  scope: TermReportDataSourceScope,
  edition: TermReportConfigEdition = 'school',
): TermReportConfigState => {
  if (edition === 'personal' && isSchoolOnlyTermReportDataSource(sourceId)) {
    return applyTermReportEditionConstraints(config, edition);
  }
  return {
    ...config,
    dataSources: config.dataSources.map(item =>
      item.id === sourceId && item.supportsScopeSelection
        ? { ...item, scope }
        : item,
    ),
  };
};

export const PLATFORM_DEFAULT_SECTION_NAMES_STORAGE_KEY = 'ops_term_report_default_section_names_v1';
export const PLATFORM_SCHOOL_POLICIES_STORAGE_KEY = 'ops_term_report_school_policies_v1';

export interface PlatformSchoolReportPolicy {
  allowedSectionIds: string[];
  defaultEnabledMap: Record<string, boolean>;
  defaultFiveEducationStyle?: FiveEducationChartStyle;
  /** 当前模版下发的报告内页背景风格 */
  defaultBackgroundStyle?: ReportBackgroundStyleId;
  /** 当前模版下发的封面样式（default / caotang） */
  defaultCoverStyle?: 'default' | 'caotang';
  /** 各板块在当前模版下生效的底纹 / 背景样式 */
  sectionWatermarks?: Record<string, ReportCardWatermarkId>;
  /** 各板块在当前模版下生效的 A4 打印篇幅档位（third / half / full） */
  sectionA4Sizes?: Record<string, TermReportA4SlotSize>;
  extraSections?: Array<{
    id: string;
    name: string;
    category: TermReportCategoryId;
    description?: string;
    a4SlotSize?: TermReportA4SlotSize;
  }>;
}

interface StoredPlatformPoliciesPayload {
  defaultPolicy?: PlatformSchoolReportPolicy;
  bySchoolId?: Record<string, PlatformSchoolReportPolicy>;
}

/** 读取运营后台写入的学校模版上限与默认状态策略（学校端无感读取，不出现“模版”字眼） */
export const readPlatformSchoolReportPolicy = (schoolId?: string): PlatformSchoolReportPolicy | null => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PLATFORM_SCHOOL_POLICIES_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredPlatformPoliciesPayload;
    if (!parsed || typeof parsed !== 'object') return null;
    if (schoolId && parsed.bySchoolId?.[schoolId]) {
      return parsed.bySchoolId[schoolId];
    }
    return parsed.defaultPolicy ?? null;
  } catch {
    return null;
  }
};

/** 写入运营后台各学校模版上限与默认状态策略，并通知学校端配置实时刷新 */
export const writePlatformSchoolReportPolicies = (
  bySchoolId: Record<string, PlatformSchoolReportPolicy>,
  defaultPolicy: PlatformSchoolReportPolicy,
): void => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      PLATFORM_SCHOOL_POLICIES_STORAGE_KEY,
      JSON.stringify({ defaultPolicy, bySchoolId }),
    );
    if (typeof CustomEvent !== 'undefined') {
      window.dispatchEvent(new CustomEvent(TERM_REPORT_CONFIG_UPDATED, { detail: {} }));
    }
  } catch {
    // 忽略浏览器存储异常
  }
};

/** 读取运营后台配置的平台默认板块名称（sectionId -> name） */
export const readPlatformDefaultSectionNames = (): Record<string, string> => {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(PLATFORM_DEFAULT_SECTION_NAMES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const result: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === 'string' && value.trim()) {
        result[key] = value.trim();
      }
    }
    return result;
  } catch {
    return {};
  }
};

/** 写入运营后台配置的平台默认板块名称（供学校期末报告默认读取，学校端仍可独立改名覆写） */
export const writePlatformDefaultSectionNames = (names: Record<string, string>): void => {
  if (typeof window === 'undefined') return;
  try {
    const cleaned: Record<string, string> = {};
    for (const [key, value] of Object.entries(names)) {
      if (typeof value === 'string' && value.trim()) {
        cleaned[key] = value.trim();
      }
    }
    window.localStorage.setItem(PLATFORM_DEFAULT_SECTION_NAMES_STORAGE_KEY, JSON.stringify(cleaned));
    if (typeof CustomEvent !== 'undefined') {
      window.dispatchEvent(new CustomEvent(TERM_REPORT_CONFIG_UPDATED, { detail: {} }));
    }
  } catch {
    // 忽略浏览器存储异常
  }
};

export const DEFAULT_TERM_REPORT_SECTIONS: readonly TermReportSectionConfig[] = [
  {
    id: 'fiveEducationRadar',
    name: '五育发展画像',
    category: 'overview',
    enabled: true,
    description: '以五育雷达图展示德智体美劳综合发展画像。',
  },
  {
    id: SUBJECT_SCORES_SECTION_ID,
    name: '学科学习',
    category: 'overview',
    enabled: true,
    description: '可选择仅展示各学科分数/等级，或同时展示学科明细报告。',
  },
  {
    id: 'highlightMoments',
    name: '高光时刻',
    category: 'imprints',
    enabled: false,
    description: '展示学生本学期代表性成长片段。',
  },
  {
    id: 'fiveAbilitiesAnalysis',
    name: '五力分析',
    category: 'guidance',
    enabled: false,
    description: '围绕生活力、共情力、内驱力、思辨力、创造力五个维度展开成长分析。',
  },
  {
    id: 'overallEvaluation',
    name: '老师眼中的你',
    category: 'guidance',
    enabled: true,
    description: '汇总学生本学期综合表现。',
  },
  {
    id: 'growthSuggestions',
    name: '成长建议',
    category: 'guidance',
    enabled: true,
    description: '给出下一阶段可执行提升建议。',
  },
  {
    id: 'parentChildActivityGuide',
    name: '家校共育',
    category: 'guidance',
    enabled: true,
    description: '提供家庭共育活动方向。',
  },
  {
    id: 'parentMessage',
    name: '家长对我说',
    category: 'guidance',
    enabled: false,
    description: '报告生成后由家长填写对孩子本学期的反馈与寄语，供日后回顾。',
  },
  {
    id: 'studentMessage',
    name: '我对自己说',
    category: 'guidance',
    enabled: false,
    description: '报告生成后由学生写下本学期收获与想法，供日后回顾。',
  },
] as const;

export const applyTermReportEditionConstraints = (
  config: TermReportConfigState,
  edition: TermReportConfigEdition = 'school',
): TermReportConfigState => {
  if (edition !== 'personal') return config;
  return {
    ...config,
    dataSources: config.dataSources.map(item =>
      isSchoolOnlyTermReportDataSource(item.id) ? { ...item, enabled: false } : { ...item },
    ),
    subjectDisplayMode: 'score_only',
    fiveEducationChartStyle: 'radar',
  };
};

export const getEffectiveDefaultSectionName = (sectionId: string, fallbackName?: string): string => {
  const platformNames = readPlatformDefaultSectionNames();
  if (platformNames[sectionId]) return platformNames[sectionId];
  const builtin = DEFAULT_TERM_REPORT_SECTIONS.find(item => item.id === sectionId)?.name;
  return builtin ?? fallbackName ?? sectionId;
};

const applyPlatformPolicyToSections = (
  baseSections: TermReportSectionConfig[],
  policy: PlatformSchoolReportPolicy | null,
  platformNames: Record<string, string>,
): TermReportSectionConfig[] => {
  if (!policy) return baseSections;
  const allowedSet = new Set(policy.allowedSectionIds);
  const existingMap = new Map(baseSections.map(item => [item.id, item]));
  const result: TermReportSectionConfig[] = [];

  // 先加入运营开放的扩展板块（如草堂专属开篇导语或运营新增板块）
  for (const extra of policy.extraSections ?? []) {
    if (!allowedSet.has(extra.id) || existingMap.has(extra.id)) continue;
    result.push({
      id: extra.id,
      name: platformNames[extra.id] || extra.name,
      category: extra.category,
      enabled: typeof policy.defaultEnabledMap[extra.id] === 'boolean' ? policy.defaultEnabledMap[extra.id] : true,
      description: extra.description ?? '由平台开放的期末报告板块。',
      a4SlotSize: resolveSectionA4SlotSize(extra.id, policy.sectionA4Sizes?.[extra.id] ?? extra.a4SlotSize),
    });
  }

  for (const sec of baseSections) {
    if (!allowedSet.has(sec.id)) continue;
    result.push({
      ...sec,
      enabled: typeof policy.defaultEnabledMap[sec.id] === 'boolean'
        ? policy.defaultEnabledMap[sec.id]
        : sec.enabled,
      a4SlotSize: resolveSectionA4SlotSize(sec.id, policy.sectionA4Sizes?.[sec.id] ?? sec.a4SlotSize),
    });
  }

  return result;
};

export const createDefaultTermReportConfig = (
  edition: TermReportConfigEdition = 'school',
  schoolId?: string,
): TermReportConfigState => {
  const platformNames = readPlatformDefaultSectionNames();
  const policy = edition === 'school' ? readPlatformSchoolReportPolicy(schoolId) : null;
  const baseSections = DEFAULT_TERM_REPORT_SECTIONS.map(section => ({
    ...section,
    name: platformNames[section.id] || section.name,
    a4SlotSize: resolveSectionA4SlotSize(section.id),
  }));
  const sections = applyPlatformPolicyToSections(baseSections, policy, platformNames);

  return applyTermReportEditionConstraints({
    dataSources: DEFAULT_TERM_REPORT_DATA_SOURCES.map(source => ({ ...source })),
    categoryOrder: [...DEFAULT_TERM_REPORT_CATEGORY_ORDER],
    categoryTitles: { ...DEFAULT_TERM_REPORT_CATEGORY_TITLES },
    sections,
    subjectDisplayMode: 'score_only',
    fiveEducationChartStyle: policy?.defaultFiveEducationStyle ?? 'radar',
    backgroundStyle: policy?.defaultBackgroundStyle ?? 'watercolor_mist',
  }, edition);
};

export const setTermReportFiveEducationChartStyle = (
  config: TermReportConfigState,
  style: FiveEducationChartStyle,
  edition: TermReportConfigEdition = 'school',
): TermReportConfigState => {
  if (edition === 'personal') {
    return applyTermReportEditionConstraints({ ...config, fiveEducationChartStyle: 'radar' }, edition);
  }
  return {
    ...config,
    fiveEducationChartStyle: style,
  };
};

export const reorderTermReportConfigCategories = (
  config: TermReportConfigState,
  draggedCategoryId: TermReportCategoryId,
  targetCategoryId: TermReportCategoryId,
): TermReportConfigState => ({
  ...config,
  categoryOrder: reorderTermReportCategories(config.categoryOrder, draggedCategoryId, targetCategoryId),
});

export const moveTermReportConfigCategory = (
  config: TermReportConfigState,
  categoryId: TermReportCategoryId,
  direction: 'up' | 'down',
): TermReportConfigState => ({
  ...config,
  categoryOrder: moveTermReportCategory(config.categoryOrder, categoryId, direction),
});

export const moveTermReportConfigSection = (
  config: TermReportConfigState,
  sectionId: string,
  direction: 'up' | 'down',
): TermReportConfigState => ({
  ...config,
  sections: moveTermReportModuleWithinCategory(config.sections, sectionId, direction),
});

export const updateTermReportCategoryTitle = (
  config: TermReportConfigState,
  categoryId: TermReportCategoryId,
  title: string,
): TermReportConfigState => ({
  ...config,
  categoryTitles: {
    ...config.categoryTitles,
    [categoryId]: title,
  },
});

export const updateTermReportSectionName = (
  config: TermReportConfigState,
  sectionId: string,
  name: string,
): TermReportConfigState => ({
  ...config,
  sections: config.sections.map(section =>
    section.id === sectionId ? { ...section, name } : section,
  ),
});

export const isTermReportDataSourceEnabled = (
  config: TermReportConfigState,
  sourceId: TermReportDataSourceId,
): boolean => Boolean(config.dataSources.find(item => item.id === sourceId)?.enabled);

export interface TermReportConfigActionResult {
  next: TermReportConfigState;
  notice?: string;
}

/**
 * 切换数据源开关，并处理与报告板块的完整联动规则：
 * - 关闭「6、学生的学科成绩」→ 同步关闭「学科学习」板块、关闭「7、学科的明细指标」并将学科展示重置为「仅展示分数」。
 * - 开启「6、学生的学科成绩」→ 同步开启「学科学习」板块，便于学校直接配置展示形式。
 * - 关闭「7、学科的明细指标」→ 若当前已选「含学科明细报告」，自动回退为「仅展示分数」。
 * - 开启「7、学科的明细指标」→ 同步开启「6、学生的学科成绩」与「学科学习」板块，并切换为「含学科明细报告」。
 */
export const toggleTermReportDataSource = (
  config: TermReportConfigState,
  sourceId: TermReportDataSourceId,
  edition: TermReportConfigEdition = 'school',
): TermReportConfigActionResult => {
  if (edition === 'personal' && isSchoolOnlyTermReportDataSource(sourceId)) {
    return { next: applyTermReportEditionConstraints(config, edition) };
  }
  const target = config.dataSources.find(item => item.id === sourceId);
  if (!target) return { next: config };
  const nextEnabled = !target.enabled;

  let dataSources = config.dataSources.map(item =>
    item.id === sourceId ? { ...item, enabled: nextEnabled } : item,
  );

  let sections = config.sections;
  let subjectDisplayMode = config.subjectDisplayMode;
  let notice: string | undefined;

  if (sourceId === SUBJECT_SCORES_DATA_SOURCE_ID) {
    if (!nextEnabled) {
      const wasSectionEnabled = sections.some(s => s.id === SUBJECT_SCORES_SECTION_ID && s.enabled);
      const wasIndicatorsEnabled = isTermReportDataSourceEnabled(config, SUBJECT_DETAIL_INDICATORS_DATA_SOURCE_ID);
      dataSources = dataSources.map(item =>
        item.id === SUBJECT_DETAIL_INDICATORS_DATA_SOURCE_ID ? { ...item, enabled: false } : item,
      );
      sections = sections.map(section =>
        section.id === SUBJECT_SCORES_SECTION_ID ? { ...section, enabled: false } : section,
      );
      subjectDisplayMode = 'score_only';
      if (wasSectionEnabled || wasIndicatorsEnabled) {
        notice = '已关闭「学生的学科成绩」数据源，同步关闭「学科学习」板块及「学科的明细指标」';
      }
    } else {
      sections = sections.map(section =>
        section.id === SUBJECT_SCORES_SECTION_ID ? { ...section, enabled: true } : section,
      );
    }
  }

  if (sourceId === SUBJECT_DETAIL_INDICATORS_DATA_SOURCE_ID) {
    if (!nextEnabled && subjectDisplayMode === 'detailed_report') {
      subjectDisplayMode = 'score_only';
      notice = '已关闭「学科的明细指标」数据源，学科学习已切回「仅展示分数」';
    } else if (nextEnabled) {
      dataSources = dataSources.map(item =>
        item.id === SUBJECT_SCORES_DATA_SOURCE_ID ? { ...item, enabled: true } : item,
      );
      sections = sections.map(section =>
        section.id === SUBJECT_SCORES_SECTION_ID ? { ...section, enabled: true } : section,
      );
      subjectDisplayMode = 'detailed_report';
      notice = '已开启「学科的明细指标」数据源，同步切换为「含学科明细报告」';
    }
  }

  return {
    next: { ...config, dataSources, sections, subjectDisplayMode },
    notice,
  };
};

/**
 * 切换报告板块开关：
 * - 开启「学科学习」板块时，若数据源「6、学生的学科成绩」处于关闭状态，自动联动开启该数据源。
 * - 关闭「学科学习」板块时，同步取消勾选「6、学生的学科成绩」与「7、学科的明细指标」，并将展示模式重置为「仅展示分数」。
 */
export const toggleTermReportSection = (
  config: TermReportConfigState,
  sectionId: string,
  options?: { lockDataSources?: boolean },
): TermReportConfigActionResult => {
  const target = config.sections.find(item => item.id === sectionId);
  if (!target) return { next: config };
  const nextEnabled = !target.enabled;

  let dataSources = config.dataSources;
  let subjectDisplayMode = config.subjectDisplayMode;
  let notice: string | undefined;

  if (sectionId === SUBJECT_SCORES_SECTION_ID && !options?.lockDataSources) {
    if (nextEnabled && !isTermReportDataSourceEnabled(config, SUBJECT_SCORES_DATA_SOURCE_ID)) {
      dataSources = dataSources.map(item =>
        item.id === SUBJECT_SCORES_DATA_SOURCE_ID ? { ...item, enabled: true } : item,
      );
      notice = '已同步开启数据源「学生的学科成绩」';
    }
    if (!nextEnabled) {
      const hadScores = isTermReportDataSourceEnabled(config, SUBJECT_SCORES_DATA_SOURCE_ID);
      const hadIndicators = isTermReportDataSourceEnabled(config, SUBJECT_DETAIL_INDICATORS_DATA_SOURCE_ID);
      dataSources = dataSources.map(item =>
        item.id === SUBJECT_SCORES_DATA_SOURCE_ID || item.id === SUBJECT_DETAIL_INDICATORS_DATA_SOURCE_ID
          ? { ...item, enabled: false }
          : item,
      );
      subjectDisplayMode = 'score_only';
      if (hadScores || hadIndicators) {
        notice = hadIndicators
          ? '已关闭「学科学习」板块，并同步取消勾选「学生的学科成绩」与「学科的明细指标」'
          : '已关闭「学科学习」板块，并同步取消勾选「学生的学科成绩」';
      }
    }
  }

  const sections = config.sections.map(section =>
    section.id === sectionId ? { ...section, enabled: nextEnabled } : section,
  );

  return {
    next: { ...config, dataSources, sections, subjectDisplayMode },
    notice,
  };
};

/**
 * 切换「学科学习」板块的展示形式：
 * - score_only：仅展示分数（同步取消勾选数据源「7、学科的明细指标」）
 * - detailed_report：含学科明细报告（同步确保数据源「6、学生的学科成绩」和「7、学科的明细指标」已开启）
 */
export const setTermReportSubjectDisplayMode = (
  config: TermReportConfigState,
  mode: SubjectGradeDisplayMode,
  edition: TermReportConfigEdition = 'school',
): TermReportConfigActionResult => {
  if (edition === 'personal' && mode === 'detailed_report') {
    return { next: applyTermReportEditionConstraints(config, edition) };
  }
  const subjectSection = config.sections.find(item => item.id === SUBJECT_SCORES_SECTION_ID);
  if (!subjectSection?.enabled) return { next: config };

  let dataSources = config.dataSources;
  let notice: string | undefined;

  if (mode === 'detailed_report') {
    const needIndicators = !isTermReportDataSourceEnabled(config, SUBJECT_DETAIL_INDICATORS_DATA_SOURCE_ID);
    const needScores = !isTermReportDataSourceEnabled(config, SUBJECT_SCORES_DATA_SOURCE_ID);
    if (needIndicators || needScores) {
      dataSources = dataSources.map(item => {
        if (item.id === SUBJECT_DETAIL_INDICATORS_DATA_SOURCE_ID) return { ...item, enabled: true };
        if (item.id === SUBJECT_SCORES_DATA_SOURCE_ID) return { ...item, enabled: true };
        return item;
      });
      notice = '已开启学科明细报告，并同步引用「学科的明细指标」数据源';
    }
  } else {
    const hadIndicators = isTermReportDataSourceEnabled(config, SUBJECT_DETAIL_INDICATORS_DATA_SOURCE_ID);
    if (hadIndicators) {
      dataSources = dataSources.map(item =>
        item.id === SUBJECT_DETAIL_INDICATORS_DATA_SOURCE_ID ? { ...item, enabled: false } : item,
      );
      notice = '已切回「仅展示分数」，并同步取消勾选「学科的明细指标」数据源';
    }
  }

  return {
    next: {
      ...config,
      dataSources,
      subjectDisplayMode: mode,
    },
    notice,
  };
};

export const reorderTermReportConfigSections = (
  config: TermReportConfigState,
  draggedId: string,
  targetId: string,
): TermReportConfigState => ({
  ...config,
  sections: reorderTermReportModuleWithinCategory(config.sections, draggedId, targetId),
});

const STORAGE_KEY_PREFIX = 'school_term_report_config_v2:';
export const TERM_REPORT_CONFIG_UPDATED = 'term-report-config-updated';

/**
 * 家长端演示编号 BS2024 与教师/学校端星河实验学校 school-star 对应同一份校本配置。
 */
export const resolveTermReportSchoolId = (schoolId: string): string => {
  const trimmed = (schoolId || '').trim();
  return trimmed === 'BS2024' ? 'school-star' : trimmed;
};

export const hasStoredTermReportConfig = (schoolId: string): boolean => {
  if (typeof window === 'undefined') return false;
  try {
    const resolvedSchoolId = resolveTermReportSchoolId(schoolId);
    return Boolean(window.localStorage.getItem(`${STORAGE_KEY_PREFIX}${resolvedSchoolId}`));
  } catch {
    return false;
  }
};

const sanitizeTermReportNames = (config: TermReportConfigState): TermReportConfigState => {
  const defaultSectionNameMap = new Map(DEFAULT_TERM_REPORT_SECTIONS.map(item => [item.id, item.name]));
  const categoryTitles = { ...DEFAULT_TERM_REPORT_CATEGORY_TITLES };
  (Object.keys(DEFAULT_TERM_REPORT_CATEGORY_TITLES) as TermReportCategoryId[]).forEach(categoryId => {
    const trimmed = config.categoryTitles?.[categoryId]?.trim();
    categoryTitles[categoryId] = trimmed || DEFAULT_TERM_REPORT_CATEGORY_TITLES[categoryId];
  });
  const sections = config.sections.map(section => ({
    ...section,
    name: section.name.trim() || getEffectiveDefaultSectionName(section.id, section.name),
  }));
  return {
    ...config,
    categoryTitles,
    sections,
  };
};

const normalizeStoredConfig = (raw: unknown, schoolId?: string): TermReportConfigState => {
  const fallback = createDefaultTermReportConfig('school', schoolId);
  if (!raw || typeof raw !== 'object') return fallback;
  const candidate = raw as Partial<{
    dataSourceEnabled: Record<string, boolean>;
    dataSourceScopes: Record<string, TermReportDataSourceScope>;
    categoryOrder: TermReportCategoryId[];
    categoryTitles: Record<string, string>;
    sectionOrder: string[];
    sectionEnabled: Record<string, boolean>;
    sectionNames: Record<string, string>;
    subjectDisplayMode: SubjectGradeDisplayMode;
    fiveEducationChartStyle: FiveEducationChartStyle;
  }>;

  const dataSources = fallback.dataSources.map(item => {
    const rawScope = candidate.dataSourceScopes?.[item.id];
    const scope: TermReportDataSourceScope | undefined = item.supportsScopeSelection
      ? (rawScope === 'all_history' ? 'all_history' : 'current_term')
      : undefined;
    return {
      ...item,
      enabled: typeof candidate.dataSourceEnabled?.[item.id] === 'boolean'
        ? candidate.dataSourceEnabled[item.id]
        : item.enabled,
      ...(item.supportsScopeSelection ? { scope } : {}),
    };
  });

  const categoryTitles: TermReportCategoryTitles = { ...fallback.categoryTitles };
  (Object.keys(DEFAULT_TERM_REPORT_CATEGORY_TITLES) as TermReportCategoryId[]).forEach(categoryId => {
    const stored = candidate.categoryTitles?.[categoryId];
    if (typeof stored === 'string' && stored.trim()) {
      categoryTitles[categoryId] = stored.trim();
    }
  });

  const sectionMap = new Map(fallback.sections.map(section => [section.id, { ...section }]));
  const orderedIds = Array.isArray(candidate.sectionOrder) ? candidate.sectionOrder : [];
  const sections: TermReportSectionConfig[] = [];
  const resolveSectionName = (id: string, fallbackName: string) => {
    const stored = candidate.sectionNames?.[id];
    return typeof stored === 'string' && stored.trim() ? stored.trim() : fallbackName;
  };
  for (const id of orderedIds) {
    const found = sectionMap.get(id);
    if (found) {
      sections.push({
        ...found,
        name: resolveSectionName(id, found.name),
        enabled: typeof candidate.sectionEnabled?.[id] === 'boolean' ? candidate.sectionEnabled[id] : found.enabled,
      });
      sectionMap.delete(id);
    }
  }
  for (const remaining of sectionMap.values()) {
    sections.push({
      ...remaining,
      name: resolveSectionName(remaining.id, remaining.name),
      enabled: typeof candidate.sectionEnabled?.[remaining.id] === 'boolean'
        ? candidate.sectionEnabled[remaining.id]
        : remaining.enabled,
    });
  }

  const scoresSourceEnabled = Boolean(dataSources.find(item => item.id === SUBJECT_SCORES_DATA_SOURCE_ID)?.enabled);
  const indicatorsSourceEnabled = Boolean(dataSources.find(item => item.id === SUBJECT_DETAIL_INDICATORS_DATA_SOURCE_ID)?.enabled);

  const normalizedSections = sections.map(section =>
    section.id === SUBJECT_SCORES_SECTION_ID && !scoresSourceEnabled
      ? { ...section, enabled: false }
      : section,
  );

  const subjectDisplayMode: SubjectGradeDisplayMode =
    candidate.subjectDisplayMode === 'detailed_report' && scoresSourceEnabled && indicatorsSourceEnabled
      ? 'detailed_report'
      : 'score_only';

  const normalizedDataSources = dataSources.map(item => {
    if (item.id === SUBJECT_DETAIL_INDICATORS_DATA_SOURCE_ID && subjectDisplayMode !== 'detailed_report') {
      return { ...item, enabled: false };
    }
    return item;
  });

  const fiveEducationChartStyle: FiveEducationChartStyle =
    candidate.fiveEducationChartStyle === 'nebula' || candidate.fiveEducationChartStyle === 'rays'
      ? candidate.fiveEducationChartStyle
      : 'radar';

  return {
    dataSources: normalizedDataSources,
    categoryOrder: normalizeTermReportCategoryOrder(candidate.categoryOrder),
    categoryTitles,
    sections: normalizedSections,
    subjectDisplayMode,
    fiveEducationChartStyle,
    backgroundStyle: fallback.backgroundStyle ?? 'watercolor_mist',
  };
};

export const readTermReportConfig = (
  schoolId: string,
  edition: TermReportConfigEdition = 'school',
): TermReportConfigState => {
  if (typeof window === 'undefined') return createDefaultTermReportConfig(edition, schoolId);
  try {
    const resolvedSchoolId = resolveTermReportSchoolId(schoolId);
    const raw = window.localStorage.getItem(`${STORAGE_KEY_PREFIX}${resolvedSchoolId}`);
    if (!raw) return createDefaultTermReportConfig(edition, resolvedSchoolId);
    return applyTermReportEditionConstraints(normalizeStoredConfig(JSON.parse(raw), resolvedSchoolId), edition);
  } catch {
    return createDefaultTermReportConfig(edition, schoolId);
  }
};

export const saveTermReportConfig = (
  schoolId: string,
  config: TermReportConfigState,
  edition: TermReportConfigEdition = 'school',
): TermReportConfigState => {
  const normalized = sanitizeTermReportNames(applyTermReportEditionConstraints(config, edition));
  const resolvedSchoolId = resolveTermReportSchoolId(schoolId);
  if (typeof window !== 'undefined') {
    try {
      const payload = {
        dataSourceEnabled: Object.fromEntries(normalized.dataSources.map(item => [item.id, item.enabled])),
        dataSourceScopes: Object.fromEntries(
          normalized.dataSources
            .filter(item => item.supportsScopeSelection && item.scope)
            .map(item => [item.id, item.scope]),
        ),
        categoryOrder: normalizeTermReportCategoryOrder(normalized.categoryOrder),
        categoryTitles: normalized.categoryTitles,
        sectionOrder: normalized.sections.map(item => item.id),
        sectionEnabled: Object.fromEntries(normalized.sections.map(item => [item.id, item.enabled])),
        sectionNames: Object.fromEntries(
          normalized.sections
            .filter(item => item.name.trim() !== getEffectiveDefaultSectionName(item.id))
            .map(item => [item.id, item.name.trim()]),
        ),
        subjectDisplayMode: normalized.subjectDisplayMode,
        fiveEducationChartStyle: normalized.fiveEducationChartStyle,
      };
      window.localStorage.setItem(`${STORAGE_KEY_PREFIX}${resolvedSchoolId}`, JSON.stringify(payload));
      if (typeof CustomEvent !== 'undefined') {
        window.dispatchEvent(new CustomEvent(TERM_REPORT_CONFIG_UPDATED, {
          detail: { schoolId: resolvedSchoolId },
        }));
      }
    } catch {
      // 忽略浏览器隐私模式下的存储异常
    }
  }
  return normalized;
};

export const subscribeTermReportConfig = (
  schoolId: string,
  onChange: () => void,
): (() => void) => {
  if (typeof window === 'undefined') return () => {};
  const resolvedSchoolId = resolveTermReportSchoolId(schoolId);
  const storageKey = `${STORAGE_KEY_PREFIX}${resolvedSchoolId}`;
  const handleCustom = (event: Event) => {
    const detailSchoolId = (event as CustomEvent<{ schoolId?: string }>).detail?.schoolId;
    if (!detailSchoolId || detailSchoolId === resolvedSchoolId) {
      onChange();
    }
  };
  const handleStorage = (event: StorageEvent) => {
    if (
      !event.key
      || event.key === storageKey
      || event.key === PLATFORM_DEFAULT_SECTION_NAMES_STORAGE_KEY
      || event.key === PLATFORM_SCHOOL_POLICIES_STORAGE_KEY
    ) {
      onChange();
    }
  };
  window.addEventListener(TERM_REPORT_CONFIG_UPDATED, handleCustom);
  window.addEventListener('storage', handleStorage);
  return () => {
    window.removeEventListener(TERM_REPORT_CONFIG_UPDATED, handleCustom);
    window.removeEventListener('storage', handleStorage);
  };
};
