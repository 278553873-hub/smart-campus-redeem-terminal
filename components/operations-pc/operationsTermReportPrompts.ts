import {
  createDefaultTermReportConfig,
  isTermReportDataSourceEnabled,
  SUBJECT_DETAIL_INDICATORS_DATA_SOURCE_ID,
  SUBJECT_SCORES_DATA_SOURCE_ID,
  SUBJECT_SCORES_SECTION_ID,
  writePlatformDefaultSectionNames,
  type TermReportConfigState,
} from '../../shared/termReportConfig';
import type { TermReportCategoryId } from '../../shared/termReportStructure';

/** 运营后台板块归属分类（在报告 3 大标准分类之前包含「00 封面」） */
export type PromptSectionCategoryId = 'cover' | TermReportCategoryId;

/** 公共提示词两段：前置公共提示词 + 末尾自检提示词 */
export type PromptBaseModuleId = 'commonPrefix' | 'outputSelfCheck';

export const COVER_SECTION_KEY = 'reportCover';
export const SUBJECT_DETAIL_SECTION_KEY = 'subjectDetailedReport';
export const NON_AI_RADAR_SECTION_KEY = 'fiveEducationRadar';

export type BuiltinPromptSectionModuleId =
  | 'openingPreface'
  | 'subjectGradeDistribution'
  | 'highlightMoments'
  | 'fiveAbilitiesAnalysis'
  | 'overallEvaluation'
  | 'growthSuggestions'
  | 'parentChildActivityGuide'
  | 'parentMessage'
  | 'studentMessage';
export type PromptSectionModuleId = BuiltinPromptSectionModuleId | (string & {});

/** 封面样式预设（样式一：默认 / 样式二：草堂小学定制，易于后续扩展） */
export type ReportCoverStyleId = 'default' | 'caotang';

/** 卡片风格单一预设（每种风格同时包含卡片外观与内部队列/列表样式，按输出 JSON 自动判断呈现） */
export type ReportCardStyleId =
  | 'style1_white'
  | 'style2_quote'
  | 'style3_teal_accent'
  | 'style4_sky_underline';

/** 内部渲染映射用原子类型（由单一 cardStyle 自动派生，不再直接暴露给运营多选） */
export type ReportSectionCardSurface = 'standard' | 'highlight' | 'accent' | 'softTint';
export type ReportSectionAccentTone = 'teal' | 'sky' | 'gold' | 'apricot' | 'neutral';
export type ReportListMarkerStyle = 'gradient' | 'softTag' | 'timeline' | 'underline';
export type ReportSectionContentLayout =
  | 'prose'
  | 'numberedList'
  | 'dotList'
  | 'dimensionList'
  | 'highlightMedia'
  | 'scoreChart';

export interface ReportSectionVisualStyle {
  cardSurface: ReportSectionCardSurface;
  accentTone?: ReportSectionAccentTone;
  contentLayout: ReportSectionContentLayout;
  listMarkerStyle?: ReportListMarkerStyle;
}

export interface PromptCoverModule {
  sectionKey: typeof COVER_SECTION_KEY;
  name: string;
}

export const REPORT_COVER_MODULE: PromptCoverModule = {
  sectionKey: COVER_SECTION_KEY,
  name: '封面',
};

export const REPORT_COVER_STYLE_OPTIONS: ReadonlyArray<{
  value: ReportCoverStyleId;
  label: string;
  desc: string;
}> = [
  {
    value: 'default',
    label: '样式一：默认',
    desc: '平台标准成长档案封面，按年级与性别自动匹配插画与素养标签',
  },
  {
    value: 'caotang',
    label: '样式二：草堂小学定制',
    desc: '草堂小学定制《成长足迹》水彩绘本封面，居中吉祥物与扉页落款',
  },
];

export const REPORT_CARD_STYLE_OPTIONS: ReadonlyArray<{
  value: ReportCardStyleId;
  label: string;
  desc: string;
  cardSurface: ReportSectionCardSurface;
  accentTone?: ReportSectionAccentTone;
  listMarkerStyle: ReportListMarkerStyle;
  queueLayout: 'numberedList' | 'dotList';
}> = [
  {
    value: 'style1_white',
    label: '风格一：默认纯白卡',
    desc: '纯白卡片 + 轻阴影；含队列时使用渐变数字编号',
    cardSurface: 'standard',
    listMarkerStyle: 'gradient',
    queueLayout: 'numberedList',
  },
  {
    value: 'style2_quote',
    label: '风格二：主题顶线引号卡',
    desc: '纯白卡片 + 顶部主题线与右下淡引号；含队列时使用浅底软标签编号',
    cardSurface: 'highlight',
    listMarkerStyle: 'softTag',
    queueLayout: 'numberedList',
  },
  {
    value: 'style3_teal_accent',
    label: '风格三：青翠竖线圆点卡',
    desc: '纯白卡片 + 左侧青翠细竖线；含队列时使用四色圆点列表',
    cardSurface: 'accent',
    accentTone: 'teal',
    listMarkerStyle: 'gradient',
    queueLayout: 'dotList',
  },
  {
    value: 'style4_sky_underline',
    label: '风格四：晴空竖线短横卡',
    desc: '纯白卡片 + 左侧晴空细竖线；含队列时使用黑字主题短横编号',
    cardSurface: 'accent',
    accentTone: 'sky',
    listMarkerStyle: 'underline',
    queueLayout: 'numberedList',
  },
];

export const REPORT_CATEGORY_OPTIONS: ReadonlyArray<{ value: PromptSectionCategoryId; label: string }> = [
  { value: 'cover', label: '00 封面' },
  { value: 'overview', label: '01 成长概览' },
  { value: 'imprints', label: '02 成长印记' },
  { value: 'guidance', label: '03 成长寄语' },
];

export interface PromptBaseModule {
  id: PromptBaseModuleId;
  name: string;
  position: 'prefix' | 'suffix';
  content: string;
}

export interface PromptSectionModule {
  /** 全局唯一主键 Key（创建时自行输入且不可重复，创建后固定不变） */
  sectionKey: string;
  sectionId: PromptSectionModuleId;
  name: string;
  category: PromptSectionCategoryId;
  /** 单一卡片风格字段（同时定义卡片外观与队列样式） */
  cardStyle: ReportCardStyleId;
  /** 默认示意版式（预览用，运行时由大模型输出的 JSON 自动判断段落或队列） */
  previewLayout: ReportSectionContentLayout;
  /** 是否在平台通用模版中默认启用（特色板块可在模版库中按需开启） */
  defaultEnabled?: boolean;
  isBuiltin?: boolean;
  outputFieldKeys: string[];
  schemaFragment: Record<string, unknown>;
  requiresDataSourceId?: 'studentSubjectScores';
  content: string;
}

export interface PromptSubjectDetailModule {
  id: typeof SUBJECT_DETAIL_SECTION_KEY;
  sectionKey: typeof SUBJECT_DETAIL_SECTION_KEY;
  name: string;
  outputFieldKeys: string[];
  schema: Record<string, unknown>;
  content: string;
}

export interface TermReportPromptTemplate {
  updatedAt: string;
  coverStyle: ReportCoverStyleId;
  baseModules: PromptBaseModule[];
  sectionModules: PromptSectionModule[];
  subjectDetailModule: PromptSubjectDetailModule;
}

/** 模版增量覆盖：仅保存相对默认配置自定义的封面样式、板块开放开关、卡片风格与提示词 */
export interface SchoolPromptOverrides {
  coverStyle?: ReportCoverStyleId;
  /** 仅记录本模版显式开启/关闭的板块（sectionKey -> boolean）；未记录则沿用板块 defaultEnabled */
  sectionEnabled?: Record<string, boolean | undefined>;
  sections?: Record<string, string | undefined>;
  sectionCardStyles?: Record<string, ReportCardStyleId | undefined>;
  subjectDetail?: string;
  updatedAt?: string;
}

/** 运营端提示词模版（通用模版 + 若干学校/集团专属模版，开放范围与差异化配置均由模版库承载） */
export interface ReportPromptProfile {
  id: string;
  name: string;
  description: string;
  isDefault?: boolean;
  updatedAt: string;
  overrides: SchoolPromptOverrides;
}

export interface OperationsPromptProfileStore {
  profiles: ReportPromptProfile[];
  /** 新学校创建时默认使用的报告模版 ID */
  defaultProfileId: string;
  /** schoolId -> profileId；未在映射表中的学校自动使用默认模版 */
  schoolBindings: Record<string, string>;
}

export const GENERAL_PROMPT_PROFILE_ID = 'general';

export interface CompiledModuleStatus {
  id: string;
  sectionKey: string;
  name: string;
  kind: 'base' | 'section' | 'nonAiSection' | 'subjectDetail';
  included: boolean;
  reason?: string;
  outputFields?: string[];
  isOverridden: boolean;
  isStyleOverridden?: boolean;
  resolvedCardStyle?: ReportCardStyleId;
  resolvedVisual?: ReportSectionVisualStyle;
  category?: PromptSectionCategoryId;
}

export interface CompiledTermReportPlan {
  profileName?: string;
  resolvedCoverStyle: ReportCoverStyleId;
  overallEnabled: boolean;
  overallPrompt: string | null;
  overallOutputSchema: Record<string, unknown>;
  overallOutputFieldKeys: string[];
  baseStatuses: CompiledModuleStatus[];
  sectionStatuses: CompiledModuleStatus[];
  subjectDetailExecution: {
    enabled: boolean;
    skipReason?: string;
    prompt: string | null;
    outputSchema: Record<string, unknown> | null;
    outputFieldKeys: string[];
    isOverridden: boolean;
  };
  includedAiSectionCount: number;
  skippedAiSectionCount: number;
}

export const NON_AI_TERM_REPORT_SECTION_IDS = new Set([NON_AI_RADAR_SECTION_KEY]);

export const getCoverStyleMeta = (coverStyle: ReportCoverStyleId = 'default') =>
  REPORT_COVER_STYLE_OPTIONS.find(item => item.value === coverStyle) ?? REPORT_COVER_STYLE_OPTIONS[0];

export const getCardStyleMeta = (cardStyle: ReportCardStyleId | string = 'style1_white') => {
  const normalized = cardStyle === 'style5_sky_underline' ? 'style4_sky_underline' : cardStyle;
  return REPORT_CARD_STYLE_OPTIONS.find(item => item.value === normalized) ?? REPORT_CARD_STYLE_OPTIONS[0];
};

/** 将单一「卡片风格」映射为卡片实时预览参数（同时决定外框和队列样式） */
export const resolveCardStyleVisual = (
  cardStyle: ReportCardStyleId,
  previewLayout: ReportSectionContentLayout = 'numberedList',
): ReportSectionVisualStyle => {
  const preset = getCardStyleMeta(cardStyle);
  const resolvedLayout: ReportSectionContentLayout =
    previewLayout === 'numberedList' || previewLayout === 'dotList'
      ? preset.queueLayout
      : previewLayout;
  return {
    cardSurface: preset.cardSurface,
    accentTone: preset.accentTone,
    contentLayout: resolvedLayout,
    listMarkerStyle: preset.listMarkerStyle,
  };
};

/** 校验板块唯一主键 Key 是否全局唯一（支持编辑自身时忽略当前原 Key） */
export const isSectionKeyUnique = (
  sections: readonly Pick<PromptSectionModule, 'sectionId' | 'sectionKey'>[],
  candidateKey: string,
  ignoreSectionKey?: string,
): boolean => {
  const normalized = candidateKey.trim();
  if (!normalized) return false;
  if (ignoreSectionKey && normalized === ignoreSectionKey) return true;
  if (
    normalized === COVER_SECTION_KEY
    || normalized === SUBJECT_DETAIL_SECTION_KEY
    || normalized === NON_AI_RADAR_SECTION_KEY
  ) {
    return false;
  }
  return !sections.some(item => {
    const existingKey = item.sectionKey || item.sectionId;
    if (ignoreSectionKey && existingKey === ignoreSectionKey) return false;
    return existingKey === normalized || item.sectionId === normalized;
  });
};

/** 重命名板块主键 Key 时，同步迁移板块定义与所有模版中对该板块的启用/样式/提示词引用 */
export const renameSectionKeyAcrossTemplateAndProfiles = (
  template: TermReportPromptTemplate,
  profileStore: OperationsPromptProfileStore,
  oldKey: string,
  newKey: string,
): { template: TermReportPromptTemplate; profileStore: OperationsPromptProfileStore } => {
  const cleanNewKey = newKey.trim();
  if (!cleanNewKey || cleanNewKey === oldKey) {
    return { template, profileStore };
  }

  const nextSectionModules = template.sectionModules.map(item => {
    const currentKey = item.sectionKey || item.sectionId;
    if (currentKey !== oldKey) return item;
    const isSingleMatchingOutput = item.outputFieldKeys.length === 1 && item.outputFieldKeys[0] === oldKey;
    return {
      ...item,
      sectionKey: cleanNewKey,
      sectionId: cleanNewKey,
      outputFieldKeys: isSingleMatchingOutput ? [cleanNewKey] : item.outputFieldKeys,
      schemaFragment: !item.isBuiltin ? buildFlexibleSectionSchema(cleanNewKey) : item.schemaFragment,
    };
  });

  const migrateRecordKey = <T,>(record?: Record<string, T | undefined>): Record<string, T | undefined> | undefined => {
    if (!record || !(oldKey in record)) return record;
    const next = { ...record };
    next[cleanNewKey] = next[oldKey];
    delete next[oldKey];
    return next;
  };

  const nextProfiles = profileStore.profiles.map(profile => ({
    ...profile,
    overrides: {
      ...profile.overrides,
      sectionEnabled: migrateRecordKey(profile.overrides.sectionEnabled),
      sections: migrateRecordKey(profile.overrides.sections),
      sectionCardStyles: migrateRecordKey(profile.overrides.sectionCardStyles),
    },
  }));

  return {
    template: {
      ...template,
      sectionModules: nextSectionModules,
    },
    profileStore: {
      ...profileStore,
      profiles: nextProfiles,
    },
  };
};

/** 深拷贝一套已有模版，快速创建新模版（不复制学校绑定关系） */
export const duplicatePromptProfile = (
  store: OperationsPromptProfileStore,
  sourceProfileId: string,
  updatedAt: string,
): { nextStore: OperationsPromptProfileStore; created: ReportPromptProfile } | null => {
  const source = store.profiles.find(item => item.id === sourceProfileId);
  if (!source) return null;
  const baseName = `${source.name}（副本）`;
  const existingNames = new Set(store.profiles.map(item => item.name));
  let finalName = baseName;
  let seq = 2;
  while (existingNames.has(finalName)) {
    finalName = `${source.name}（副本 ${seq}）`;
    seq += 1;
  }
  const created: ReportPromptProfile = {
    id: `tpl-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    name: finalName,
    description: source.description,
    updatedAt,
    overrides: JSON.parse(JSON.stringify(source.overrides ?? {})),
  };
  return {
    created,
    nextStore: {
      ...store,
      profiles: [...store.profiles, created],
    },
  };
};

/** 将板块列表按期末报告标准分类（00 封面 / 01 成长概览 / 02 成长印记 / 03 成长寄语）分组 */
export const groupPromptSectionsByCategory = <T extends { category: PromptSectionCategoryId }>(
  sections: readonly T[],
): Array<{
  categoryId: PromptSectionCategoryId;
  label: string;
  sections: T[];
}> =>
  REPORT_CATEGORY_OPTIONS.map(option => ({
    categoryId: option.value,
    label: option.label,
    sections: sections.filter(item => item.category === option.value),
  }));

/** 统计指定模版当前启用的板块总数（含封面） */
export const countProfileEnabledSections = (
  template: TermReportPromptTemplate,
  profile: ReportPromptProfile,
): number => {
  const enabledBodyCount = template.sectionModules.filter(sec => isSectionEnabledInProfile(sec, profile.overrides)).length;
  // 含封面（1 项）+ 已启用正文板块
  return 1 + enabledBodyCount;
};

/** 获取当前默认模版 ID（供新建学校默认引用） */
export const getDefaultPromptProfileId = (store: OperationsPromptProfileStore): string => {
  if (store.defaultProfileId && store.profiles.some(item => item.id === store.defaultProfileId)) {
    return store.defaultProfileId;
  }
  return store.profiles[0]?.id ?? GENERAL_PROMPT_PROFILE_ID;
};

/** 设置某套模版为默认模版（新学校创建后自动使用此模版） */
export const setDefaultPromptProfile = (
  store: OperationsPromptProfileStore,
  profileId: string,
): OperationsPromptProfileStore => {
  if (!store.profiles.some(item => item.id === profileId)) return store;
  return {
    ...store,
    defaultProfileId: profileId,
  };
};
/** 判断某个板块在指定模版下是否启用（开放范围统一由模版库控制） */
export const isSectionEnabledInProfile = (
  section: Pick<PromptSectionModule, 'sectionKey' | 'sectionId' | 'defaultEnabled'>,
  overrides?: SchoolPromptOverrides,
): boolean => {
  const key = section.sectionKey || section.sectionId;
  const explicit = overrides?.sectionEnabled?.[key];
  if (typeof explicit === 'boolean') return explicit;
  return section.defaultEnabled !== false;
};

/** 通用板块输出契约：同时兼容段落正文与列表队列，前端按输出 JSON 自动判断呈现 */
export const buildFlexibleSectionSchema = (fieldKey: string): Record<string, unknown> => {
  const safeKey = fieldKey.trim() || 'customSection';
  return {
    [safeKey]: {
      intro: '可选的一句开头引导语（输出段落时可只填 content 或 paragraphs）',
      items: [
        { title: '要点标题1', content: '具体展开内容与建议' },
      ],
    },
  };
};

export const createDefaultTermReportPromptTemplate = (): TermReportPromptTemplate => ({
  updatedAt: '2026-12-22 14:00',
  coverStyle: 'default',
  baseModules: [
    {
      id: 'commonPrefix',
      name: '前置公共提示词',
      position: 'prefix',
      content: [
        '# 公共提示词（前置）',
        '1. 数据依据：请严格根据本次提供的学生日常评价、成长记录、学校特色及学业等相关数据进行综合分析与提炼，严禁凭空编造未提供的事件、书名或数据。',
        '2. 政治安全与正向立德：严格符合中国教育方针，聚焦核心素养与正向引导，严禁涉及敏感议题或不当价值观。',
        '3. 严禁泄露分数与排名：不得输出明确数值分数、百分比、正确率或平均分；学习水平仅用非数字等级（优/良/合格/待合格）或定性描述；严禁出现班级/年级排名及“高于平均”等横向比较。',
        '4. 表达自然得体：面向学生本人的板块用“你”，面向家长的板块用“孩子”或昵称；禁用性别刻板标签（如“男孩/女孩/他/她/温润如玉/文静乖巧”），并根据学生年级自然匹配语言风格。',
      ].join('\n'),
    },
    {
      id: 'outputSelfCheck',
      name: '末尾自检提示词',
      position: 'suffix',
      content: [
        '# 输出前自检（最终输出前必须逐条核对）',
        '1. 合规复核：再次检查全文，确保没有任何数字分数、百分比、名次、均值比较或性别刻板用语。',
        '2. 事实复核：核对每一条具体事例与建议，确认全部来自本次提供的数据，无臆造内容。',
        '3. 格式复核：确认最终仅输出合法 JSON，字段名严格与要求一致，不输出额外解释文字或多余字段；各板块如输出列表队列，按标准 items 数组结构输出，便于前端按板块卡片风格自动呈现。',
      ].join('\n'),
    },
  ],
  sectionModules: [
    {
      sectionKey: 'openingPreface',
      sectionId: 'openingPreface',
      name: '开篇导语',
      category: 'cover',
      cardStyle: 'style2_quote',
      previewLayout: 'prose',
      defaultEnabled: false,
      isBuiltin: true,
      outputFieldKeys: ['openingPreface'],
      schemaFragment: {
        openingPreface: '温暖贴合校本理念的学期卷首开篇导语',
      },
      content: [
        '### 板块：openingPreface（开篇导语）',
        '- 结合提供的数据与学校育人理念，撰写 80～120 字的学期开篇卷首语，面向学生本人使用“你”。',
        '- 语气温暖诗意、娓娓道来，引出本学期成长足迹，不罗列具体数据或成绩。',
      ].join('\n'),
    },
    {
      sectionKey: 'subjectGradeDistribution',
      sectionId: 'subjectGradeDistribution',
      name: '学科学习',
      category: 'overview',
      cardStyle: 'style1_white',
      previewLayout: 'scoreChart',
      defaultEnabled: true,
      isBuiltin: true,
      outputFieldKeys: ['subjectScores'],
      requiresDataSourceId: SUBJECT_SCORES_DATA_SOURCE_ID,
      schemaFragment: {
        subjectScores: {
          '<学科名1>': '优',
          '<学科名2>': '良',
        },
      },
      content: [
        '### 板块：subjectScores（学科学习）',
        '- 仅根据提供的数据输出真实存在的学科，严禁补造不存在的学科。',
        '- 每科仅输出非数字等级（如优 / 良 / 合格 / 待合格），严禁输出阿拉伯数字分数。',
      ].join('\n'),
    },
    {
      sectionKey: 'highlightMoments',
      sectionId: 'highlightMoments',
      name: '高光时刻',
      category: 'imprints',
      cardStyle: 'style1_white',
      previewLayout: 'highlightMedia',
      defaultEnabled: true,
      isBuiltin: true,
      outputFieldKeys: ['highlightMoments'],
      schemaFragment: {
        highlightMoments: [
          {
            type: 'award',
            description: '代表性成长亮点描述',
            imageUrl: '',
          },
        ],
      },
      content: [
        '### 板块：highlightMoments（高光时刻）',
        '- 根据提供的数据精选 1～3 条有事实依据的代表性成长片段或获奖时刻，面向学生本人使用“你”。',
        '- 若数据中无明确高光记录，返回空数组 `[]`，严禁编造事件。',
      ].join('\n'),
    },
    {
      sectionKey: 'fiveAbilitiesAnalysis',
      sectionId: 'fiveAbilitiesAnalysis',
      name: '五力分析',
      category: 'guidance',
      cardStyle: 'style1_white',
      previewLayout: 'numberedList',
      defaultEnabled: true,
      isBuiltin: true,
      outputFieldKeys: ['fiveAbilitiesAnalysis'],
      schemaFragment: {
        fiveAbilitiesAnalysis: {
          intro: '结合本学期成长记录，从五个核心能力维度分析你的发展特点：',
          items: [
            { title: '学习力', content: '结合日常学习表现总结亮点与可提升点' },
            { title: '自律力', content: '结合习惯养成与自我管理表现进行评价' },
          ],
        },
      },
      content: [
        '### 板块：fiveAbilitiesAnalysis（五力分析）',
        '- 根据提供的数据，围绕学习力、自律力、表达力、合作力、实践力五个维度客观分析学生的优势与成长空间。',
        '- 面向学生本人使用“你”，每个维度结合真实行为简明作答，严禁凭空编造事例。',
      ].join('\n'),
    },
    {
      sectionKey: 'overallEvaluation',
      sectionId: 'overallEvaluation',
      name: '老师眼中的你',
      category: 'guidance',
      cardStyle: 'style2_quote',
      previewLayout: 'prose',
      defaultEnabled: true,
      isBuiltin: true,
      outputFieldKeys: ['overallAssessment', 'studentTags'],
      schemaFragment: {
        studentTags: ['成长关键词1', '成长关键词2', '成长关键词3'],
        overallAssessment: '本学期综合素养定性评价正文',
      },
      content: [
        '### 板块：overallAssessment 与 studentTags（老师眼中的你）',
        '- `studentTags`：提炼 3 个准确、有温度的成长关键词（每个 4～6 字）。',
        '- `overallAssessment`：180～260 字，开头用一次亲切昵称，后文用“你”，综合提供的数据勾勒本学期整体成长面貌。',
      ].join('\n'),
    },
    {
      sectionKey: 'growthSuggestions',
      sectionId: 'growthSuggestions',
      name: '成长建议',
      category: 'guidance',
      cardStyle: 'style1_white',
      previewLayout: 'numberedList',
      defaultEnabled: true,
      isBuiltin: true,
      outputFieldKeys: ['growthAdvice'],
      schemaFragment: {
        growthAdvice: {
          intro: '结合本学期表现，下一阶段可以从以下方向持续进步：',
          items: [
            { title: '建议主题1', content: '具体可执行的方法建议' },
            { title: '建议主题2', content: '具体可执行的方法建议' },
          ],
        },
      },
      content: [
        '### 板块：growthAdvice（成长建议）',
        '- 120～180 字，面向学生本人使用“你”，围绕提供的数据中的可提升点给出 2～3 条温和、可落地的方法建议。',
      ].join('\n'),
    },
    {
      sectionKey: 'parentChildActivityGuide',
      sectionId: 'parentChildActivityGuide',
      name: '家校共育',
      category: 'guidance',
      cardStyle: 'style3_teal_accent',
      previewLayout: 'dotList',
      defaultEnabled: true,
      isBuiltin: true,
      outputFieldKeys: ['parentActivityGuide'],
      schemaFragment: {
        parentActivityGuide: {
          intro: '推荐家庭中易执行的亲子陪伴活动：',
          items: [
            { title: '活动主题1', content: '家庭具体陪伴方式与交流切入点' },
          ],
        },
      },
      content: [
        '### 板块：parentActivityGuide（家校共育）',
        '- 120～180 字，面向家长，使用“孩子”或昵称，设计 1～2 个家庭易执行的共育陪伴活动。',
      ].join('\n'),
    },
    {
      sectionKey: 'parentMessage',
      sectionId: 'parentMessage',
      name: '家长留言',
      category: 'guidance',
      cardStyle: 'style1_white',
      previewLayout: 'prose',
      defaultEnabled: true,
      isBuiltin: true,
      outputFieldKeys: ['parentMessage'],
      schemaFragment: {
        parentMessage: '家长给孩子的学期寄语与鼓励（支持家长补充编辑）',
      },
      content: [
        '### 板块：parentMessage（家长留言）',
        '- 根据提供的家庭日常成长记录与亲子互动片段，生成一段 80～120 字温暖真诚的家长寄语草稿，供家长参考或自行修改。',
        '- 面向孩子使用“你”或亲切称呼，聚焦肯定进步与陪伴鼓励。',
      ].join('\n'),
    },
    {
      sectionKey: 'studentMessage',
      sectionId: 'studentMessage',
      name: '学生留言',
      category: 'guidance',
      cardStyle: 'style1_white',
      previewLayout: 'prose',
      defaultEnabled: true,
      isBuiltin: true,
      outputFieldKeys: ['studentMessage'],
      schemaFragment: {
        studentMessage: '学生本学期自我总结与新学期小目标（支持学生补充编辑）',
      },
      content: [
        '### 板块：studentMessage（学生留言）',
        '- 根据提供的本学期成长表现与自评信息，以第一人称“我”生成 60～100 字的学期收获回顾与下学期小期许，供学生参考或自由改写。',
        '- 语言贴合学生年龄段，真实自然、不大人腔。',
      ].join('\n'),
    },
  ],
  subjectDetailModule: {
    id: SUBJECT_DETAIL_SECTION_KEY,
    sectionKey: SUBJECT_DETAIL_SECTION_KEY,
    name: '学科明细报告',
    outputFieldKeys: ['subjectAssessment', 'performanceHighlights', 'improvementAdvice'],
    schema: {
      subjectAssessment: '基于学科综合等级与整体表现的定性评价',
      performanceHighlights: '基于优势明细指标提炼的学科表现亮点',
      improvementAdvice: '基于薄弱明细指标给出的具体学习方法建议',
    },
    content: [
      '### 板块：学科明细报告（按学科独立生成）',
      '1. `subjectAssessment`：根据提供的单学科综合等级与明细表现定调，肯定学科素养基础，面向学生用“你”。',
      '2. `performanceHighlights`：提炼表现突出的能力维度，转化为具体、鼓励性的亮点描述。',
      '3. `improvementAdvice`：针对相对薄弱的维度，不谈分数、只谈方法，给出可执行的提升路径。',
      '4. 整体 180～220 字，语言温暖具体。',
    ].join('\n'),
  },
});

export interface CreateCustomSectionInput {
  name: string;
  sectionKey: string;
  category: PromptSectionCategoryId;
  cardStyle: ReportCardStyleId;
  content: string;
}

export const createCustomSectionModule = (input: CreateCustomSectionInput): PromptSectionModule => {
  const cleanKey = input.sectionKey.trim().replace(/[^a-zA-Z0-9_]/g, '') || `customSection_${Date.now()}`;
  return {
    sectionKey: cleanKey,
    sectionId: cleanKey,
    name: input.name.trim(),
    category: input.category,
    cardStyle: input.cardStyle,
    previewLayout: 'numberedList',
    defaultEnabled: true,
    isBuiltin: false,
    outputFieldKeys: [cleanKey],
    schemaFragment: buildFlexibleSectionSchema(cleanKey),
    content: input.content.trim() || `### 板块：${cleanKey}（${input.name.trim()}）\n- 根据提供的数据生成真实具体的评价内容。`,
  };
};

/** 默认模版库（支持指定 1 套默认模版，新学校创建后自动使用该默认模版） */
export const createDefaultPromptProfileStore = (): OperationsPromptProfileStore => ({
  defaultProfileId: GENERAL_PROMPT_PROFILE_ID,
  profiles: [
    {
      id: GENERAL_PROMPT_PROFILE_ID,
      name: '通用模版',
      description: '除了定制板块以外全开放',
      updatedAt: '2026-12-22 15:50',
      overrides: {},
    },
    {
      id: 'tpl-caotang',
      name: '草堂小学专属',
      description: '定制封面和开篇导语',
      updatedAt: '2026-12-22 15:40',
      overrides: {
        coverStyle: 'caotang',
        sectionEnabled: {
          openingPreface: true,
        },
        sections: {
          overallEvaluation: [
            '### 板块：overallAssessment 与 studentTags（老师眼中的你 · 草堂小学专属）',
            '- `studentTags`：提炼 3 个成长关键词，优先呼应“诗意阅读 / 自主自律 / 阳光合作”。',
            '- `overallAssessment`：180～240 字，开头用一次亲切昵称，后文用“你”；自然融入阅读积累与日常实践表现。',
          ].join('\n'),
        },
        sectionCardStyles: {
          growthSuggestions: 'style3_teal_accent',
        },
        subjectDetail: [
          '### 板块：学科明细报告（草堂小学专属）',
          '1. `subjectAssessment`：先肯定习惯与学习态度，再用等级定性描述当前掌握水平。',
          '2. `performanceHighlights`：结合课堂表现与明细强项，写清孩子做对了什么具体动作。',
          '3. `improvementAdvice`：给出 1 个家庭可配合的“每日 10 分钟小练习”，语气柔和具体。',
        ].join('\n'),
      },
    },
    {
      id: 'tpl-chuanda-xi',
      name: '川大附小西专属',
      description: '星云图和五力分析',
      updatedAt: '2026-12-22 15:30',
      overrides: {
        sections: {
          fiveAbilitiesAnalysis: [
            '### 板块：fiveAbilitiesAnalysis（五力分析 · 川大附小西专属）',
            '- 结合星云图综合发展数据与日常表现，围绕学习力、自律力、表达力、合作力、实践力五个维度展开精准画像分析。',
            '- 每个维度用 1～2 句具体事例佐证，面向学生本人使用“你”。',
          ].join('\n'),
          growthSuggestions: [
            '### 板块：growthAdvice（成长建议 · 川大附小西专属）',
            '- 140～200 字，面向学生本人使用“你”，严格分两条给出建议：',
            '- 第 1 条聚焦「学习习惯巩固」，第 2 条聚焦「优势潜能延展」，避免泛泛而谈。',
          ].join('\n'),
        },
        sectionCardStyles: {
          growthSuggestions: 'style4_sky_underline',
        },
      },
    },
  ],
  schoolBindings: {
    '1053': 'tpl-caotang',
    '1051': 'tpl-chuanda-xi',
    '1050': 'tpl-chuanda-xi',
  },
});

export const getSchoolAssignedProfile = (
  store: OperationsPromptProfileStore,
  schoolId: string,
): ReportPromptProfile => {
  const defaultId = getDefaultPromptProfileId(store);
  const assignedId = store.schoolBindings[schoolId] ?? defaultId;
  return (
    store.profiles.find(item => item.id === assignedId)
    ?? store.profiles.find(item => item.id === defaultId)
    ?? store.profiles[0]
  );
};

export const listSchoolsUsingProfile = <T extends { id: string }>(
  store: OperationsPromptProfileStore,
  profileId: string,
  allSchools: readonly T[],
): T[] => allSchools.filter(school => getSchoolAssignedProfile(store, school.id).id === profileId);

export const assignSchoolsToPromptProfile = (
  store: OperationsPromptProfileStore,
  profileId: string,
  targetSchoolIds: readonly string[],
): OperationsPromptProfileStore => {
  const nextBindings = { ...store.schoolBindings };
  if (profileId !== GENERAL_PROMPT_PROFILE_ID) {
    Object.keys(nextBindings).forEach(schoolId => {
      if (nextBindings[schoolId] === profileId && !targetSchoolIds.includes(schoolId)) {
        delete nextBindings[schoolId];
      }
    });
  }
  targetSchoolIds.forEach(schoolId => {
    if (profileId === GENERAL_PROMPT_PROFILE_ID) {
      delete nextBindings[schoolId];
    } else {
      nextBindings[schoolId] = profileId;
    }
  });
  return { ...store, schoolBindings: nextBindings };
};

export const setSchoolAssignedProfile = (
  store: OperationsPromptProfileStore,
  schoolId: string,
  profileId: string,
): OperationsPromptProfileStore => {
  const nextBindings = { ...store.schoolBindings };
  if (profileId === GENERAL_PROMPT_PROFILE_ID) {
    delete nextBindings[schoolId];
  } else {
    nextBindings[schoolId] = profileId;
  }
  return { ...store, schoolBindings: nextBindings };
};

export const countSchoolPromptOverrides = (overrides: SchoolPromptOverrides): number => (
  (overrides.coverStyle ? 1 : 0)
  + Object.values(overrides.sectionEnabled ?? {}).filter(value => typeof value === 'boolean').length
  + Object.values(overrides.sections ?? {}).filter(value => Boolean(value?.trim())).length
  + Object.values(overrides.sectionCardStyles ?? {}).filter(Boolean).length
  + (overrides.subjectDetail?.trim() ? 1 : 0)
);

export const countProfileOverrides = (profile: ReportPromptProfile): number =>
  countSchoolPromptOverrides(profile.overrides);

/**
 * 核心动态拼装引擎：
 * 严格按「前置公共提示词 → 已启用板块提示词 → 末尾自检提示词」顺序拼装，
 * 不再逐条拼接「输入」数据源提示词（统一由前置公共提示词声明“根据提供的数据进行分析”）。
 */
export const compileTermReportPrompts = (
  template: TermReportPromptTemplate,
  reportConfig: TermReportConfigState,
  overrides: SchoolPromptOverrides = {},
  options?: { schoolId?: string; profileName?: string },
): CompiledTermReportPlan => {
  const prefixModules = template.baseModules.filter(item => item.position === 'prefix');
  const suffixModules = template.baseModules.filter(item => item.position === 'suffix');

  const baseStatuses: CompiledModuleStatus[] = template.baseModules.map(base => ({
    id: base.id,
    sectionKey: base.id,
    name: base.name,
    kind: 'base',
    included: true,
    isOverridden: false,
  }));

  const sectionModuleMap = new Map(template.sectionModules.map(item => [item.sectionId, item]));
  const sectionStatuses: CompiledModuleStatus[] = [];
  const includedSectionBlocks: string[] = [];
  const overallOutputSchema: Record<string, unknown> = {};
  const overallOutputFieldKeys: string[] = [];
  const handledSectionIds = new Set<string>();

  for (const configuredSection of reportConfig.sections) {
    handledSectionIds.add(configuredSection.id);
    if (NON_AI_TERM_REPORT_SECTION_IDS.has(configuredSection.id)) {
      sectionStatuses.push({
        id: configuredSection.id,
        sectionKey: configuredSection.id,
        name: configuredSection.name,
        kind: 'nonAiSection',
        included: false,
        reason: '统计数据图表直出，无需大模型生成',
        isOverridden: false,
      });
      continue;
    }

    const promptSection = sectionModuleMap.get(configuredSection.id);
    if (!promptSection) continue;

    const enabledByProfile = isSectionEnabledInProfile(promptSection, overrides);
    const requiredSourceMissing = Boolean(
      promptSection.requiresDataSourceId
      && !isTermReportDataSourceEnabled(reportConfig, promptSection.requiresDataSourceId),
    );
    const included = enabledByProfile && configuredSection.enabled && !requiredSourceMissing;
    const customText = overrides.sections?.[promptSection.sectionId]?.trim();
    const overrideCardStyle = overrides.sectionCardStyles?.[promptSection.sectionId];
    const resolvedCardStyle = overrideCardStyle ?? promptSection.cardStyle;
    const resolvedVisual = resolveCardStyleVisual(resolvedCardStyle, promptSection.previewLayout);

    sectionStatuses.push({
      id: promptSection.sectionId,
      sectionKey: promptSection.sectionKey || promptSection.sectionId,
      name: promptSection.name,
      kind: 'section',
      included,
      reason: included
        ? undefined
        : !enabledByProfile
          ? '当前模版未启用此板块'
          : requiredSourceMissing
            ? '未提供学科成绩数据，跳过此板块'
            : '学校未开启此板块',
      outputFields: promptSection.outputFieldKeys,
      isOverridden: Boolean(included && customText),
      isStyleOverridden: Boolean(included && overrideCardStyle),
      resolvedCardStyle,
      resolvedVisual,
      category: promptSection.category,
    });

    if (included) {
      includedSectionBlocks.push(customText || promptSection.content);
      Object.assign(overallOutputSchema, promptSection.schemaFragment);
      overallOutputFieldKeys.push(...promptSection.outputFieldKeys);
    }
  }

  for (const promptSection of template.sectionModules) {
    if (handledSectionIds.has(promptSection.sectionId)) continue;
    const enabledByProfile = isSectionEnabledInProfile(promptSection, overrides);
    const requiredSourceMissing = Boolean(
      promptSection.requiresDataSourceId
      && !isTermReportDataSourceEnabled(reportConfig, promptSection.requiresDataSourceId),
    );
    const included = enabledByProfile && !requiredSourceMissing;
    const customText = overrides.sections?.[promptSection.sectionId]?.trim();
    const overrideCardStyle = overrides.sectionCardStyles?.[promptSection.sectionId];
    const resolvedCardStyle = overrideCardStyle ?? promptSection.cardStyle;
    const resolvedVisual = resolveCardStyleVisual(resolvedCardStyle, promptSection.previewLayout);

    sectionStatuses.push({
      id: promptSection.sectionId,
      sectionKey: promptSection.sectionKey || promptSection.sectionId,
      name: promptSection.name,
      kind: 'section',
      included,
      reason: included ? undefined : !enabledByProfile ? '当前模版未启用此板块' : '缺少关联数据，跳过此板块',
      outputFields: promptSection.outputFieldKeys,
      isOverridden: Boolean(included && customText),
      isStyleOverridden: Boolean(included && overrideCardStyle),
      resolvedCardStyle,
      resolvedVisual,
      category: promptSection.category,
    });

    if (included) {
      includedSectionBlocks.push(customText || promptSection.content);
      Object.assign(overallOutputSchema, promptSection.schemaFragment);
      overallOutputFieldKeys.push(...promptSection.outputFieldKeys);
    }
  }

  const prefixText = prefixModules.map(item => item.content.trim()).filter(Boolean);
  const suffixText = suffixModules.map(item => item.content.trim()).filter(Boolean);

  const overallEnabled = includedSectionBlocks.length > 0;
  const overallPrompt = overallEnabled
    ? [
        ...prefixText,
        '',
        '# 板块生成要求',
        ...includedSectionBlocks,
        '',
        '# 输出数据结构（JSON）',
        '```json',
        JSON.stringify(overallOutputSchema, null, 2),
        '```',
        ...(suffixText.length > 0 ? ['', ...suffixText] : []),
      ].join('\n')
    : null;

  const subjectSection = reportConfig.sections.find(item => item.id === SUBJECT_SCORES_SECTION_ID);
  const scoresSourceEnabled = isTermReportDataSourceEnabled(reportConfig, SUBJECT_SCORES_DATA_SOURCE_ID);
  const indicatorsSourceEnabled = isTermReportDataSourceEnabled(reportConfig, SUBJECT_DETAIL_INDICATORS_DATA_SOURCE_ID);
  const subjectDetailEnabled = Boolean(
    subjectSection?.enabled
    && reportConfig.subjectDisplayMode === 'detailed_report'
    && scoresSourceEnabled
    && indicatorsSourceEnabled,
  );

  let subjectDetailSkipReason: string | undefined;
  if (!subjectDetailEnabled) {
    if (!scoresSourceEnabled || !subjectSection?.enabled) {
      subjectDetailSkipReason = '学校未开启「学科学习」板块，跳过学科明细报告';
    } else if (reportConfig.subjectDisplayMode !== 'detailed_report') {
      subjectDetailSkipReason = '当前设置为「仅展示分数」，跳过学科明细报告';
    } else if (!indicatorsSourceEnabled) {
      subjectDetailSkipReason = '未提供学科明细指标数据，跳过学科明细报告';
    }
  }

  const customSubjectDetail = overrides.subjectDetail?.trim();
  const subjectDetailPrompt = subjectDetailEnabled
    ? [
        ...prefixText,
        '',
        customSubjectDetail || template.subjectDetailModule.content,
        '',
        '# 输出数据结构（JSON）',
        '```json',
        JSON.stringify(template.subjectDetailModule.schema, null, 2),
        '```',
        ...(suffixText.length > 0 ? ['', ...suffixText] : []),
      ].join('\n')
    : null;

  const aiSectionStatuses = sectionStatuses.filter(item => item.kind === 'section');

  return {
    profileName: options?.profileName,
    resolvedCoverStyle: overrides.coverStyle ?? template.coverStyle ?? 'default',
    overallEnabled,
    overallPrompt,
    overallOutputSchema,
    overallOutputFieldKeys,
    baseStatuses,
    sectionStatuses,
    subjectDetailExecution: {
      enabled: subjectDetailEnabled,
      skipReason: subjectDetailSkipReason,
      prompt: subjectDetailPrompt,
      outputSchema: subjectDetailEnabled ? template.subjectDetailModule.schema : null,
      outputFieldKeys: subjectDetailEnabled ? template.subjectDetailModule.outputFieldKeys : [],
      isOverridden: Boolean(subjectDetailEnabled && customSubjectDetail),
    },
    includedAiSectionCount: aiSectionStatuses.filter(item => item.included).length,
    skippedAiSectionCount: aiSectionStatuses.filter(item => !item.included).length,
  };
};

/** 按指定「提示词模版」与学校配置执行动态拼装 */
export const compileTermReportPromptsForProfile = (
  template: TermReportPromptTemplate,
  profile: ReportPromptProfile,
  reportConfig: TermReportConfigState,
  schoolId?: string,
): CompiledTermReportPlan =>
  compileTermReportPrompts(template, reportConfig, profile.overrides, {
    schoolId,
    profileName: profile.name,
  });

/** 运营端演示用各合作学校的默认期末报告配置快照 */
export const createSeedSchoolTermReportConfigs = (): Record<string, TermReportConfigState> => {
  const fullWithDetails = createDefaultTermReportConfig();
  fullWithDetails.dataSources = fullWithDetails.dataSources.map(item => ({
    ...item,
    enabled: ['teacherRawRecords', 'parentRawRecords', 'schoolFeatures', 'studentSubjectScores', 'subjectDetailIndicators'].includes(item.id),
  }));
  fullWithDetails.sections = fullWithDetails.sections.map(section => ({
    ...section,
    enabled: true,
  }));
  fullWithDetails.subjectDisplayMode = 'detailed_report';

  const standardDefault = createDefaultTermReportConfig();

  const conciseNoScores = createDefaultTermReportConfig();
  conciseNoScores.dataSources = conciseNoScores.dataSources.map(item => ({
    ...item,
    enabled: ['teacherRawRecords', 'schoolFeatures'].includes(item.id),
  }));
  conciseNoScores.sections = conciseNoScores.sections.map(section => ({
    ...section,
    enabled: ['fiveEducationRadar', 'overallEvaluation', 'growthSuggestions'].includes(section.id),
  }));
  conciseNoScores.subjectDisplayMode = 'score_only';

  return {
    '1053': fullWithDetails,
    '1052': fullWithDetails,
    '1051': standardDefault,
    '1050': conciseNoScores,
    '1049': standardDefault,
    '1048': standardDefault,
    '1047': standardDefault,
  };
};

export const getOperationsSchoolTermReportConfig = (schoolId: string): TermReportConfigState => {
  const seeds = createSeedSchoolTermReportConfigs();
  const seed = seeds[schoolId] ?? createDefaultTermReportConfig();
  return {
    ...seed,
    dataSources: seed.dataSources.map(item => ({ ...item })),
    sections: seed.sections.map(item => ({ ...item })),
    categoryOrder: [...seed.categoryOrder],
    categoryTitles: { ...seed.categoryTitles },
  };
};

const TEMPLATE_STORAGE_KEY = 'ops_term_report_prompt_template_v7';
const PROFILE_STORE_STORAGE_KEY = 'ops_term_report_prompt_profiles_v5';

export const readOperationsPromptTemplate = (): TermReportPromptTemplate => {
  const fallback = createDefaultTermReportPromptTemplate();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(TEMPLATE_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<TermReportPromptTemplate>;
    if (!parsed || !Array.isArray(parsed.baseModules) || !Array.isArray(parsed.sectionModules)) return fallback;

    const validStyleIds = new Set<string>(REPORT_CARD_STYLE_OPTIONS.map(item => item.value));
    const sanitizeCardStyle = (style?: string): ReportCardStyleId => {
      if (style === 'style5_sky_underline') return 'style4_sky_underline';
      if (style && validStyleIds.has(style)) return style as ReportCardStyleId;
      return 'style1_white';
    };

    const builtinIds = new Set(fallback.sectionModules.filter(item => item.isBuiltin).map(item => item.sectionId));
    const mergedBuiltins = fallback.sectionModules
      .filter(item => item.isBuiltin)
      .map(sec => {
        const stored = parsed.sectionModules?.find(item => item.sectionId === sec.sectionId);
        return stored ? { ...sec, ...stored, cardStyle: sanitizeCardStyle(stored.cardStyle), sectionKey: sec.sectionKey, isBuiltin: true } : sec;
      });
    const storedCustoms = (parsed.sectionModules ?? [])
      .filter(item => !builtinIds.has(item.sectionId))
      .map(item => ({
        ...item,
        sectionKey: item.sectionKey || item.sectionId,
        cardStyle: sanitizeCardStyle(item.cardStyle),
        previewLayout: item.previewLayout ?? 'numberedList',
      }));

    return {
      updatedAt: typeof parsed.updatedAt === 'string' && parsed.updatedAt ? parsed.updatedAt : fallback.updatedAt,
      coverStyle: parsed.coverStyle ?? fallback.coverStyle,
      baseModules: fallback.baseModules.map(base => {
        const stored = parsed.baseModules?.find(item => item.id === base.id);
        return stored?.content ? { ...base, content: stored.content } : base;
      }),
      sectionModules: [...mergedBuiltins, ...storedCustoms],
      subjectDetailModule: parsed.subjectDetailModule?.content
        ? { ...fallback.subjectDetailModule, content: parsed.subjectDetailModule.content }
        : fallback.subjectDetailModule,
    };
  } catch {
    return fallback;
  }
};

export const saveOperationsPromptTemplate = (template: TermReportPromptTemplate): TermReportPromptTemplate => {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(TEMPLATE_STORAGE_KEY, JSON.stringify(template));
      const defaultNames = Object.fromEntries(
        template.sectionModules
          .filter(item => item.name.trim())
          .map(item => [item.sectionKey || item.sectionId, item.name.trim()]),
      );
      writePlatformDefaultSectionNames(defaultNames);
    } catch {
      // 忽略浏览器存储异常
    }
  }
  return template;
};

export const readOperationsPromptProfileStore = (): OperationsPromptProfileStore => {
  const fallback = createDefaultPromptProfileStore();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(PROFILE_STORE_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<OperationsPromptProfileStore>;
    if (!parsed || !Array.isArray(parsed.profiles) || parsed.profiles.length === 0) return fallback;
    const profiles = parsed.profiles.map(profile => {
      const nextStyles = Object.fromEntries(
        Object.entries(profile.overrides?.sectionCardStyles ?? {})
          .map(([k, v]) => [k, v === ('style5_sky_underline' as string) ? 'style4_sky_underline' : v === ('style4_soft_timeline' as string) ? undefined : v])
          .filter(([, v]) => Boolean(v)),
      ) as Record<string, ReportCardStyleId | undefined>;
      return {
        ...profile,
        overrides: {
          ...(profile.overrides ?? {}),
          sectionCardStyles: nextStyles,
        },
      };
    });
    const defaultProfileId = parsed.defaultProfileId && profiles.some(item => item.id === parsed.defaultProfileId)
      ? parsed.defaultProfileId
      : (profiles[0]?.id ?? GENERAL_PROMPT_PROFILE_ID);
    return {
      profiles,
      defaultProfileId,
      schoolBindings: parsed.schoolBindings ?? {},
    };
  } catch {
    return fallback;
  }
};

export const saveOperationsPromptProfileStore = (
  store: OperationsPromptProfileStore,
): OperationsPromptProfileStore => {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PROFILE_STORE_STORAGE_KEY, JSON.stringify(store));
    } catch {
      // 忽略浏览器存储异常
    }
  }
  return store;
};
