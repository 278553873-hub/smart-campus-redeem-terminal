import {
  reorderTermReportModuleWithinCategory,
  type CategorizedTermReportModule,
  type TermReportCategoryId,
} from './termReportStructure';

export type TermReportDataSourceId =
  | 'teacherRawRecords'
  | 'schoolFeatures'
  | 'studentArchives'
  | 'studentQuestionnaires'
  | 'studentMedals'
  | 'studentSubjectScores'
  | 'subjectDetailIndicators';

export interface TermReportDataSourceConfig {
  id: TermReportDataSourceId;
  order: number;
  name: string;
  description: string;
  enabled: boolean;
  relationTag?: string;
}

export type SubjectGradeDisplayMode = 'score_only' | 'detailed_report';

export interface TermReportSectionConfig extends CategorizedTermReportModule {
  id: string;
  name: string;
  category: TermReportCategoryId;
  enabled: boolean;
  description: string;
}

export interface TermReportConfigState {
  dataSources: TermReportDataSourceConfig[];
  sections: TermReportSectionConfig[];
  subjectDisplayMode: SubjectGradeDisplayMode;
}

export const SUBJECT_SCORES_DATA_SOURCE_ID: TermReportDataSourceId = 'studentSubjectScores';
export const SUBJECT_DETAIL_INDICATORS_DATA_SOURCE_ID: TermReportDataSourceId = 'subjectDetailIndicators';
export const SUBJECT_SCORES_SECTION_ID = 'subjectGradeDistribution';

export const DEFAULT_TERM_REPORT_DATA_SOURCES: readonly TermReportDataSourceConfig[] = [
  {
    id: 'teacherRawRecords',
    order: 1,
    name: '老师的原始记录',
    description: '本学期教师日常评价与行为记录',
    enabled: true,
  },
  {
    id: 'schoolFeatures',
    order: 2,
    name: '学校的特色信息',
    description: '学校办学理念、育人目标与特色文化信息',
    enabled: true,
  },
  {
    id: 'studentArchives',
    order: 3,
    name: '学生的档案数据',
    description: '学生成长档案、体质健康与阶段记录',
    enabled: false,
  },
  {
    id: 'studentQuestionnaires',
    order: 4,
    name: '学生的问卷数据',
    description: '学生自评、互评与家校问卷反馈数据',
    enabled: false,
  },
  {
    id: 'studentMedals',
    order: 5,
    name: '学生所获的奖章',
    description: '本学期获得的学校勋章与成长荣誉记录',
    enabled: false,
  },
  {
    id: 'studentSubjectScores',
    order: 6,
    name: '学生的学科成绩',
    description: '各学科期末成绩或等级评价结果',
    enabled: true,
    relationTag: '关联学科学习板块',
  },
  {
    id: 'subjectDetailIndicators',
    order: 7,
    name: '学科的明细指标',
    description: '各学科分项能力指标与细化评价维度',
    enabled: false,
    relationTag: '用于学科明细报告',
  },
] as const;

export const DEFAULT_TERM_REPORT_SECTIONS: readonly TermReportSectionConfig[] = [
  {
    id: 'fiveEducationRadar',
    name: '五育发展画像',
    category: 'overview',
    enabled: true,
    description: '展示德智体美劳综合发展画像，支持切换成长星云或五育雷达图。',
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
    name: '家长留言',
    category: 'messages',
    enabled: true,
    description: '报告生成后由家长填写对孩子本学期的反馈与寄语，供日后回顾。',
  },
  {
    id: 'studentMessage',
    name: '学生留言',
    category: 'messages',
    enabled: true,
    description: '报告生成后由学生写下本学期收获与想法，供日后回顾。',
  },
] as const;

export const createDefaultTermReportConfig = (): TermReportConfigState => ({
  dataSources: DEFAULT_TERM_REPORT_DATA_SOURCES.map(source => ({ ...source })),
  sections: DEFAULT_TERM_REPORT_SECTIONS.map(section => ({ ...section })),
  subjectDisplayMode: 'score_only',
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
 * 切换数据源开关，并处理与报告板块的联动规则：
 * - 关闭「6、学生的学科成绩」→ 同步关闭「学科成绩」板块，并将学科展示重置为「仅展示分数」（关闭学科明细报告）。
 * - 开启「6、学生的学科成绩」→ 同步开启「学科成绩」板块，便于学校直接配置展示形式。
 * - 关闭「7、学科的明细指标」→ 若当前已选「含学科明细报告」，自动回退为「仅展示分数」。
 */
export const toggleTermReportDataSource = (
  config: TermReportConfigState,
  sourceId: TermReportDataSourceId,
): TermReportConfigActionResult => {
  const target = config.dataSources.find(item => item.id === sourceId);
  if (!target) return { next: config };
  const nextEnabled = !target.enabled;

  const dataSources = config.dataSources.map(item =>
    item.id === sourceId ? { ...item, enabled: nextEnabled } : item,
  );

  let sections = config.sections;
  let subjectDisplayMode = config.subjectDisplayMode;
  let notice: string | undefined;

  if (sourceId === SUBJECT_SCORES_DATA_SOURCE_ID) {
    if (!nextEnabled) {
      const wasSectionEnabled = sections.some(s => s.id === SUBJECT_SCORES_SECTION_ID && s.enabled);
      sections = sections.map(section =>
        section.id === SUBJECT_SCORES_SECTION_ID ? { ...section, enabled: false } : section,
      );
      subjectDisplayMode = 'score_only';
      if (wasSectionEnabled) {
        notice = '已关闭「学生的学科成绩」数据源，同步关闭「学科学习」板块';
      }
    } else {
      sections = sections.map(section =>
        section.id === SUBJECT_SCORES_SECTION_ID ? { ...section, enabled: true } : section,
      );
    }
  }

  if (sourceId === SUBJECT_DETAIL_INDICATORS_DATA_SOURCE_ID && !nextEnabled && subjectDisplayMode === 'detailed_report') {
    subjectDisplayMode = 'score_only';
    notice = '已关闭「学科的明细指标」数据源，学科学习已切回「仅展示分数」';
  }

  return {
    next: { dataSources, sections, subjectDisplayMode },
    notice,
  };
};

/**
 * 切换报告板块开关：
 * - 开启「学科成绩」板块时，若数据源「6、学生的学科成绩」处于关闭状态，自动联动开启该数据源。
 * - 关闭「学科成绩」板块时，仅关闭板块展示（保留数据源供综合评价参考），并将学科明细报告恢复默认关闭状态。
 */
export const toggleTermReportSection = (
  config: TermReportConfigState,
  sectionId: string,
): TermReportConfigActionResult => {
  const target = config.sections.find(item => item.id === sectionId);
  if (!target) return { next: config };
  const nextEnabled = !target.enabled;

  let dataSources = config.dataSources;
  let subjectDisplayMode = config.subjectDisplayMode;
  let notice: string | undefined;

  if (sectionId === SUBJECT_SCORES_SECTION_ID) {
    if (nextEnabled && !isTermReportDataSourceEnabled(config, SUBJECT_SCORES_DATA_SOURCE_ID)) {
      dataSources = dataSources.map(item =>
        item.id === SUBJECT_SCORES_DATA_SOURCE_ID ? { ...item, enabled: true } : item,
      );
      notice = '已同步开启数据源「学生的学科成绩」';
    }
    if (!nextEnabled) {
      subjectDisplayMode = 'score_only';
    }
  }

  const sections = config.sections.map(section =>
    section.id === sectionId ? { ...section, enabled: nextEnabled } : section,
  );

  return {
    next: { dataSources, sections, subjectDisplayMode },
    notice,
  };
};

/**
 * 切换「学科成绩」板块的展示形式：
 * - score_only：仅展示分数（学科明细报告关闭）
 * - detailed_report：含学科明细报告（同步确保数据源「6、学生的学科成绩」和「7、学科的明细指标」已开启）
 */
export const setTermReportSubjectDisplayMode = (
  config: TermReportConfigState,
  mode: SubjectGradeDisplayMode,
): TermReportConfigActionResult => {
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

const normalizeStoredConfig = (raw: unknown): TermReportConfigState => {
  const fallback = createDefaultTermReportConfig();
  if (!raw || typeof raw !== 'object') return fallback;
  const candidate = raw as Partial<{
    dataSourceEnabled: Record<string, boolean>;
    sectionOrder: string[];
    sectionEnabled: Record<string, boolean>;
    subjectDisplayMode: SubjectGradeDisplayMode;
  }>;

  const dataSources = fallback.dataSources.map(item => ({
    ...item,
    enabled: typeof candidate.dataSourceEnabled?.[item.id] === 'boolean'
      ? candidate.dataSourceEnabled[item.id]
      : item.enabled,
  }));

  const sectionMap = new Map(fallback.sections.map(section => [section.id, { ...section }]));
  const orderedIds = Array.isArray(candidate.sectionOrder) ? candidate.sectionOrder : [];
  const sections: TermReportSectionConfig[] = [];
  for (const id of orderedIds) {
    const found = sectionMap.get(id);
    if (found) {
      sections.push({
        ...found,
        enabled: typeof candidate.sectionEnabled?.[id] === 'boolean' ? candidate.sectionEnabled[id] : found.enabled,
      });
      sectionMap.delete(id);
    }
  }
  for (const remaining of sectionMap.values()) {
    sections.push({
      ...remaining,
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
  const subjectSectionEnabled = Boolean(
    normalizedSections.find(section => section.id === SUBJECT_SCORES_SECTION_ID)?.enabled,
  );

  const subjectDisplayMode: SubjectGradeDisplayMode =
    candidate.subjectDisplayMode === 'detailed_report' && subjectSectionEnabled && scoresSourceEnabled && indicatorsSourceEnabled
      ? 'detailed_report'
      : 'score_only';

  return {
    dataSources,
    sections: normalizedSections,
    subjectDisplayMode,
  };
};

export const readTermReportConfig = (schoolId: string): TermReportConfigState => {
  if (typeof window === 'undefined') return createDefaultTermReportConfig();
  try {
    const raw = window.localStorage.getItem(`${STORAGE_KEY_PREFIX}${schoolId}`);
    if (!raw) return createDefaultTermReportConfig();
    return normalizeStoredConfig(JSON.parse(raw));
  } catch {
    return createDefaultTermReportConfig();
  }
};

export const saveTermReportConfig = (schoolId: string, config: TermReportConfigState): TermReportConfigState => {
  if (typeof window !== 'undefined') {
    try {
      const payload = {
        dataSourceEnabled: Object.fromEntries(config.dataSources.map(item => [item.id, item.enabled])),
        sectionOrder: config.sections.map(item => item.id),
        sectionEnabled: Object.fromEntries(config.sections.map(item => [item.id, item.enabled])),
        subjectDisplayMode: config.subjectDisplayMode,
      };
      window.localStorage.setItem(`${STORAGE_KEY_PREFIX}${schoolId}`, JSON.stringify(payload));
    } catch {
      // 忽略浏览器隐私模式下的存储异常
    }
  }
  return config;
};
