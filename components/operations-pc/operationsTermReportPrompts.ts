import {
  createDefaultTermReportConfig,
  isTermReportDataSourceEnabled,
  SUBJECT_DETAIL_INDICATORS_DATA_SOURCE_ID,
  SUBJECT_SCORES_DATA_SOURCE_ID,
  SUBJECT_SCORES_SECTION_ID,
  type TermReportConfigState,
  type TermReportDataSourceId,
} from '../../shared/termReportConfig';
import type { TermReportCategoryId } from '../../shared/termReportStructure';

export type PromptBaseModuleId = 'roleAndCompliance' | 'toneAndStage';
export type BuiltinPromptSectionModuleId =
  | 'subjectGradeDistribution'
  | 'highlightMoments'
  | 'overallEvaluation'
  | 'growthSuggestions'
  | 'parentChildActivityGuide';
export type PromptSectionModuleId = BuiltinPromptSectionModuleId | (string & {});

/** 卡片外观三档轻量化表面（与教师手机端 ReportSectionCard 100% 同源） */
export type ReportSectionCardSurface = 'standard' | 'highlight' | 'accent';
export type ReportSectionAccentTone = 'teal' | 'sky' | 'gold' | 'apricot' | 'neutral';

/** 卡片内部标准版式（后端据此自动绑定结构化 JSON 输出契约，切版式无需改提示词） */
export type ReportSectionContentLayout =
  | 'prose'
  | 'numberedList'
  | 'dotList'
  | 'dimensionList'
  | 'quoteGroups'
  | 'highlightMedia'
  | 'scoreChart';

/** 板块开放范围（测试环境验证后上线，生产只保留 2 档） */
export type ReportSectionAvailability = 'all' | 'specific';

export const REPORT_CATEGORY_OPTIONS: ReadonlyArray<{ value: TermReportCategoryId; label: string }> = [
  { value: 'overview', label: '01 成长概览' },
  { value: 'imprints', label: '02 成长印记' },
  { value: 'guidance', label: '03 综合评价与建议' },
  { value: 'messages', label: '04 成长留言' },
];

export const CARD_SURFACE_OPTIONS: ReadonlyArray<{
  value: ReportSectionCardSurface;
  label: string;
  desc: string;
}> = [
  { value: 'standard', label: '默认纯白卡（standard）', desc: '纯白底 + 轻阴影，承载常规数据与长列表（主力档）' },
  { value: 'highlight', label: '总评金线卡（highlight）', desc: '纯白底 + 顶部 3px 晨光金线 + 右下淡引号（整份报告 ≤ 2 张）' },
  { value: 'accent', label: '细竖线提示卡（accent）', desc: '纯白底 + 左侧 3.5px 语义细竖线（短结论 / 多方引语）' },
];

export const ACCENT_TONE_OPTIONS: ReadonlyArray<{
  value: ReportSectionAccentTone;
  label: string;
  color: string;
}> = [
  { value: 'teal', label: '青岚玉翠（AI 建议 / 教师视角）', color: '#189E85' },
  { value: 'sky', label: '晴空澄蓝（家长视角 / 客观提示）', color: '#2486E8' },
  { value: 'gold', label: '晨光晴金（学生自述 / 荣誉亮点）', color: '#F2B807' },
  { value: 'apricot', label: '晨曦暖杏（家校温和提醒）', color: '#EB7216' },
  { value: 'neutral', label: '晴空冷灰（中性说明）', color: '#C3CCD6' },
];

export const CONTENT_LAYOUT_OPTIONS: ReadonlyArray<{
  value: ReportSectionContentLayout;
  label: string;
  schemaKindLabel: string;
  aiConfigurable: boolean;
}> = [
  { value: 'prose', label: '叙事正文段落', schemaKindLabel: '结构 ① · 段落型 JSON', aiConfigurable: true },
  { value: 'numberedList', label: '01/02 编号细线列表', schemaKindLabel: '结构 ② · 引导语 + 列表型 JSON', aiConfigurable: true },
  { value: 'dotList', label: '四色圆点细线列表', schemaKindLabel: '结构 ② · 引导语 + 列表型 JSON', aiConfigurable: true },
  { value: 'dimensionList', label: '固定维度点评列表', schemaKindLabel: '结构 ② · 引导语 + 列表型 JSON', aiConfigurable: true },
  { value: 'quoteGroups', label: '多方声音引语卡组', schemaKindLabel: '结构 ③ · 分组引语型 JSON', aiConfigurable: true },
  { value: 'highlightMedia', label: '图文高光列表（系统内置）', schemaKindLabel: '图文数组 JSON', aiConfigurable: false },
  { value: 'scoreChart', label: '学科等级分布图（系统内置）', schemaKindLabel: '学科等级映射 JSON', aiConfigurable: false },
];

export interface PromptBaseModule {
  id: PromptBaseModuleId;
  name: string;
  summary: string;
  content: string;
}

export interface PromptDataSourceModule {
  sourceId: TermReportDataSourceId;
  order: number;
  name: string;
  variableKey: string;
  summary: string;
  content: string;
}

export interface PromptSectionModule {
  sectionId: PromptSectionModuleId;
  name: string;
  summary: string;
  category: TermReportCategoryId;
  cardSurface: ReportSectionCardSurface;
  accentTone?: ReportSectionAccentTone;
  contentLayout: ReportSectionContentLayout;
  availability: ReportSectionAvailability;
  allowedSchoolIds?: string[];
  isBuiltin?: boolean;
  outputFieldKeys: string[];
  schemaFragment: Record<string, unknown>;
  requiresDataSourceId?: TermReportDataSourceId;
  content: string;
}

export interface PromptSubjectDetailModule {
  id: 'subjectDetailedReport';
  name: string;
  summary: string;
  outputFieldKeys: string[];
  schema: Record<string, unknown>;
  content: string;
}

export interface TermReportPromptTemplate {
  version: string;
  updatedAt: string;
  baseModules: PromptBaseModule[];
  dataSourceModules: PromptDataSourceModule[];
  sectionModules: PromptSectionModule[];
  subjectDetailModule: PromptSubjectDetailModule;
}

/** 增量覆盖：仅保存主动改写的模块正文，其余模块自动继承平台通用版本 */
export interface SchoolPromptOverrides {
  base?: Partial<Record<PromptBaseModuleId, string>>;
  dataSources?: Partial<Record<TermReportDataSourceId, string>>;
  sections?: Record<string, string | undefined>;
  subjectDetail?: string;
  updatedAt?: string;
}

/** 运营端提示词模版（通用模版 + 若干学校/集团专属模版，学校通过引用关系绑定） */
export interface ReportPromptProfile {
  id: string;
  name: string;
  description: string;
  isDefault?: boolean;
  updatedAt: string;
  /** 仅记录本模版相对「通用模版」自定义的模块；未记录的模块自动继承通用模版 */
  overrides: SchoolPromptOverrides;
}

export interface OperationsPromptProfileStore {
  profiles: ReportPromptProfile[];
  /** schoolId -> profileId；未在映射表中的学校自动引用通用模版（general） */
  schoolBindings: Record<string, string>;
}

export const GENERAL_PROMPT_PROFILE_ID = 'general';

export interface CompiledModuleStatus {
  id: string;
  name: string;
  kind: 'base' | 'dataSource' | 'section' | 'nonAiSection' | 'subjectDetail';
  included: boolean;
  reason?: string;
  outputFields?: string[];
  variableKey?: string;
  isOverridden: boolean;
}

export interface CompiledTermReportPlan {
  templateVersion: string;
  profileName?: string;
  overallEnabled: boolean;
  overallPrompt: string | null;
  overallOutputSchema: Record<string, unknown>;
  overallOutputFieldKeys: string[];
  baseStatuses: CompiledModuleStatus[];
  dataSourceStatuses: CompiledModuleStatus[];
  sectionStatuses: CompiledModuleStatus[];
  subjectDetailExecution: {
    enabled: boolean;
    skipReason?: string;
    prompt: string | null;
    outputSchema: Record<string, unknown> | null;
    outputFieldKeys: string[];
    isOverridden: boolean;
  };
  includedDataSourceCount: number;
  includedAiSectionCount: number;
  skippedAiSectionCount: number;
}

export const NON_AI_TERM_REPORT_SECTION_IDS = new Set(['fiveEducationRadar']);

/** 按所选「内部版式」自动生成对应 JSON 输出契约片段，确保换样式无需改提示词结构 */
export const buildSchemaFragmentForLayout = (
  fieldKey: string,
  layout: ReportSectionContentLayout,
): Record<string, unknown> => {
  const safeKey = fieldKey.trim() || 'customSection';
  if (layout === 'prose') {
    return {
      [safeKey]: {
        paragraphs: ['第一段正文内容', '第二段正文内容'],
      },
    };
  }
  if (layout === 'numberedList' || layout === 'dotList' || layout === 'dimensionList') {
    return {
      [safeKey]: {
        intro: '可选的一句开头引导语',
        items: [
          { title: '要点标题1', content: '具体展开内容与建议' },
          { title: '要点标题2', content: '具体展开内容与建议' },
        ],
      },
    };
  }
  if (layout === 'quoteGroups') {
    return {
      [safeKey]: {
        groups: [
          { title: '家长说……', tone: 'sky', quotes: ['来自家长问卷的代表性原话'] },
          { title: '老师看到了……', tone: 'teal', quotes: ['来自教师观察的代表性描述'] },
        ],
      },
    };
  }
  if (layout === 'highlightMedia') {
    return {
      [safeKey]: [
        { type: 'award', description: '代表性成长亮点描述', imageUrl: '', defaultImageKey: '' },
      ],
    };
  }
  return {
    [safeKey]: { '<学科名1>': '优', '<学科名2>': '良' },
  };
};

export const isSectionAvailableForSchool = (
  section: Pick<PromptSectionModule, 'availability' | 'allowedSchoolIds'>,
  schoolId?: string,
): boolean => {
  if (section.availability !== 'specific') return true;
  if (!schoolId) return false;
  return Boolean(section.allowedSchoolIds?.includes(schoolId));
};

export const createDefaultTermReportPromptTemplate = (): TermReportPromptTemplate => ({
  version: 'v5.1',
  updatedAt: '2026-12-10 10:20',
  baseModules: [
    {
      id: 'roleAndCompliance',
      name: '角色定位与合规红线',
      summary: '所有期末报告必跑（全局基础制度，不随学校模版分裂）：角色设定、政治安全、严禁泄露具体分数与排名、不得编造事实。',
      content: [
        '# Role',
        '你是一位深谙中国教育评价改革精神（淡化分数、聚焦素养）的资深中小学德育与学业质量评价教师，擅长将过程性数据转化为真实克制、有温度且具发展指向性的定性评价语言。',
        '',
        '# Compliance Rules（强制合规红线）',
        '1. 政治安全与正向价值：严格符合中国教育方针，立德树人，严禁涉及敏感议题或不当价值观。',
        '2. 严禁泄露分数：不得输出明确数值分数、百分比、正确率、平均分或“做对多少题”。',
        '3. 等级代替分值：仅使用非数字等级（如优/良/合格/待合格）或定性状态描述学习水平。',
        '4. 禁止排名与群体对比：严禁出现班级/年级排名或“超过/高于平均”等横向比较。',
        '5. 评价一致性：所有结论必须严格源于已提供的输入数据，严禁凭空编造未出现的数据或事件。',
      ].join('\n'),
    },
    {
      id: 'toneAndStage',
      name: '称呼规范与学段自适应',
      summary: '所有期末报告必跑（全局基础制度）：按阅读对象区分称呼、禁用性别刻板表达、按小初高自动匹配语态。',
      content: [
        '# 称呼与学段规范',
        '- 面向学生本人的板块全程使用“你”；总体评价开头可使用一次自然准确的昵称，后文用“你”。',
        '- 面向家长的板块使用“孩子”或学生昵称，不使用“你”指代学生。',
        '- 严禁使用任何性别化称呼或刻板气质标签（如“男孩/女孩/他/她/温润如玉/文静乖巧”）。',
        '- 按学生实际学段调整语气：小学亲切具体重习惯，初中平和重自主与方法，高中成熟克制重目标与规划。',
      ].join('\n'),
    },
  ],
  dataSourceModules: [
    {
      sourceId: 'teacherRawRecords',
      order: 1,
      name: '老师的原始记录',
      variableKey: '{{Teacher_Raw_Records}}',
      summary: '注入教师本学期日常五育行为评价记录，作为过程性行为判断主依据。',
      content: '- **老师的原始记录** `{{Teacher_Raw_Records}}`：提炼学生在课堂参与、日常习惯、同伴交往与责任担当中的稳定表现与进步趋势，不直接复述原始流水账。',
    },
    {
      sourceId: 'parentRawRecords',
      order: 2,
      name: '家长的原始记录',
      variableKey: '{{Parent_Raw_Records}}',
      summary: '注入本学期家长日常成长观察与家庭记录，补充家庭视角。',
      content: '- **家长的原始记录** `{{Parent_Raw_Records}}`：结合家长记录的日常表现与家庭成长片段，形成家校协同观察，严禁虚构未记录事项。',
    },
    {
      sourceId: 'schoolFeatures',
      order: 3,
      name: '学校的特色信息',
      variableKey: '{{School_Features}}',
      summary: '注入学校办学理念与育人目标，使评价语言自然贴合校本文化。',
      content: '- **学校的特色信息** `{{School_Features}}`：结合学校办学理念与育人目标组织评价语境，自然呼应校本特色，不生硬套话。',
    },
    {
      sourceId: 'studentArchives',
      order: 4,
      name: '学生的档案数据',
      variableKey: '{{Student_Archives}}',
      summary: '注入学生成长档案与阶段性发展记录，补充全面发展视角。',
      content: '- **学生的档案数据** `{{Student_Archives}}`：结合学生阶段性成长档案记录补充综合观察，仅基于实际存在的字段描述。',
    },
    {
      sourceId: 'studentQuestionnaires',
      order: 5,
      name: '学生的问卷数据',
      variableKey: '{{Student_Questionnaires}}',
      summary: '注入学生自评、互评与家校问卷反馈，补充主观感受与家庭协同视角。',
      content: '- **学生的问卷数据** `{{Student_Questionnaires}}`：参考学生自评与家校问卷反馈，关注兴趣意向、自我认知与家庭期待。',
    },
    {
      sourceId: 'studentSubjectScores',
      order: 6,
      name: '学生的学科成绩',
      variableKey: '{{Subject_Scores}}',
      summary: '注入各学科期末成绩或等级，仅用于内部分析与等级呈现，严禁输出数字分数。',
      content: '- **学生的学科成绩** `{{Subject_Scores}}`：仅用于内部判断各学科整体水平与均衡度；对外表达必须转化为等级或定性描述，严禁出现具体分数。',
    },
    {
      sourceId: 'subjectDetailIndicators',
      order: 7,
      name: '学科的明细指标',
      variableKey: '{{Subject_Detail_Indicators}}',
      summary: '注入各学科分项能力指标，用于识别学科内部优势维度与薄弱项。',
      content: '- **学科的明细指标** `{{Subject_Detail_Indicators}}`：结合学科分项指标定位具体能力强项与待提升点，指导精准的学习方法建议。',
    },
  ],
  sectionModules: [
    {
      sectionId: 'subjectGradeDistribution',
      name: '学科成绩',
      summary: '输出各学科综合等级映射（仅在学校开启「学科成绩」板块及数据源 6 时运行）。',
      category: 'overview',
      cardSurface: 'standard',
      contentLayout: 'scoreChart',
      availability: 'all',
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
        '### 板块：subjectScores（学科成绩）',
        '- 仅输出输入数据中真实存在的学科，严禁补造不存在的学科。',
        '- 每科仅输出非数字等级（如优 / 良 / 合格 / 待合格），严禁输出阿拉伯数字分数。',
      ].join('\n'),
    },
    {
      sectionId: 'highlightMoments',
      name: '高光时刻',
      summary: '提炼学生本学期代表性闪光事件（默认关闭；未开时不运行、不输出 highlightMoments）。',
      category: 'imprints',
      cardSurface: 'standard',
      contentLayout: 'highlightMedia',
      availability: 'all',
      isBuiltin: true,
      outputFieldKeys: ['highlightMoments'],
      schemaFragment: {
        highlightMoments: [
          {
            type: 'award',
            description: '代表性成长亮点描述',
            imageUrl: '',
            defaultImageKey: '',
          },
        ],
      },
      content: [
        '### 板块：highlightMoments（高光时刻）',
        '- 精选 1～3 条有事实依据的代表性成长片段或获奖时刻，面向学生本人使用“你”。',
        '- 若输入中无明确高光记录，返回空数组 `[]`，严禁编造事件。',
      ].join('\n'),
    },
    {
      sectionId: 'overallEvaluation',
      name: '总体评价',
      summary: '汇总学生本学期综合素养表现与成长关键词标签（使用总评金线卡）。',
      category: 'guidance',
      cardSurface: 'highlight',
      contentLayout: 'prose',
      availability: 'all',
      isBuiltin: true,
      outputFieldKeys: ['overallAssessment', 'studentTags'],
      schemaFragment: {
        studentTags: ['成长关键词1', '成长关键词2', '成长关键词3'],
        overallAssessment: '本学期综合素养定性评价正文',
      },
      content: [
        '### 板块：overallAssessment 与 studentTags（总体评价）',
        '- `studentTags`：提炼 3 个准确、有温度的成长关键词（每个 4～6 字）。',
        '- `overallAssessment`：180～260 字，开头用一次亲切昵称，后文用“你”，综合已开启的数据源勾勒本学期整体成长面貌。',
      ].join('\n'),
    },
    {
      sectionId: 'growthSuggestions',
      name: '成长建议',
      summary: '面向学生本人给出下一阶段具体可执行的提升方向（卡内 01/02 编号细线列表）。',
      category: 'guidance',
      cardSurface: 'standard',
      contentLayout: 'numberedList',
      availability: 'all',
      isBuiltin: true,
      outputFieldKeys: ['growthAdvice'],
      schemaFragment: {
        growthAdvice: '下一阶段具体可执行的成长建议',
      },
      content: [
        '### 板块：growthAdvice（成长建议）',
        '- 120～180 字，面向学生本人使用“你”，围绕已提供数据中的可提升点给出 2～3 条温和、可落地的方法建议。',
      ].join('\n'),
    },
    {
      sectionId: 'parentChildActivityGuide',
      name: '亲子活动指南',
      summary: '面向家长提供契合学段与孩子特点的家庭共育活动建议（卡内四色圆点细线列表）。',
      category: 'guidance',
      cardSurface: 'standard',
      contentLayout: 'dotList',
      availability: 'all',
      isBuiltin: true,
      outputFieldKeys: ['parentActivityGuide'],
      schemaFragment: {
        parentActivityGuide: '面向家长的家庭共育与亲子活动建议',
      },
      content: [
        '### 板块：parentActivityGuide（亲子活动指南）',
        '- 120～180 字，面向家长，使用“孩子”或昵称，设计 1～2 个契合学段特点、家庭易执行的共育陪伴活动。',
      ].join('\n'),
    },
    {
      sectionId: 'schoolReadingObservation',
      name: '书香阅读观察',
      summary: '校本专属板块示例：仅指定合作校可见，提炼学生本学期课外阅读广度与亲子共读建议。',
      category: 'guidance',
      cardSurface: 'accent',
      accentTone: 'teal',
      contentLayout: 'prose',
      availability: 'specific',
      allowedSchoolIds: ['1053'],
      isBuiltin: false,
      outputFieldKeys: ['readingObservation'],
      schemaFragment: buildSchemaFragmentForLayout('readingObservation', 'prose'),
      content: [
        '### 板块：readingObservation（书香阅读观察）',
        '- 结合学生课堂阅读发言与课外阅读记录，提炼 1 段 90～130 字的阅读习惯观察与下学期选书建议。',
        '- 语气亲切鼓励，严禁凭空编造未出现过的书名。',
      ].join('\n'),
    },
  ],
  subjectDetailModule: {
    id: 'subjectDetailedReport',
    name: '学科明细报告（独立子提示词）',
    summary: '仅当学校选择「含学科明细报告」时按学科独立触发；默认「仅展示分数」时完全跳过，不调用大模型。',
    outputFieldKeys: ['subjectAssessment', 'performanceHighlights', 'improvementAdvice'],
    schema: {
      subjectAssessment: '基于学科综合等级与整体表现的定性评价',
      performanceHighlights: '基于高得分率明细指标提炼的学科表现亮点',
      improvementAdvice: '基于薄弱明细指标给出的具体学习方法建议',
    },
    content: [
      '# 独立任务：单学科明细报告生成',
      '仅在学校开启「含学科明细报告」时按学科逐科触发。',
      '',
      '# 输入变量',
      '- 学生姓名 `{{Student_Name}}`、学段与年级 `{{Grade_Stage}}`、学年学期 `{{Year_Semester}}`',
      '- 学科名称 `{{Subject_Name}}`、综合等级 `{{Final_Level}}`',
      '- 学科明细指标数据 `{{Subject_Detail_Indicators}}`（严禁直接输出数字分数或得分率）',
      '',
      '# 生成规则',
      '1. `subjectAssessment`：基于综合等级定调，肯定学科素养基础，面向学生用“你”。',
      '2. `performanceHighlights`：扫描明细指标中表现突出的维度，转化为具体、鼓励性的亮点描述。',
      '3. `improvementAdvice`：针对相对薄弱的明细指标，不谈分数、只谈方法，给出可执行的提升路径。',
      '4. 整体 180～220 字，语言温暖具体，严格遵守严禁泄露分数与禁止排名的合规红线。',
    ].join('\n'),
  },
});

export interface CreateCustomSectionInput {
  name: string;
  fieldKey: string;
  summary: string;
  category: TermReportCategoryId;
  cardSurface: ReportSectionCardSurface;
  accentTone?: ReportSectionAccentTone;
  contentLayout: ReportSectionContentLayout;
  availability: ReportSectionAvailability;
  allowedSchoolIds?: string[];
  requiresDataSourceId?: TermReportDataSourceId;
  content: string;
}

export const createCustomSectionModule = (input: CreateCustomSectionInput): PromptSectionModule => {
  const fieldKey = input.fieldKey.trim().replace(/[^a-zA-Z0-9_]/g, '') || `customSection_${Date.now()}`;
  return {
    sectionId: fieldKey,
    name: input.name.trim(),
    summary: input.summary.trim() || '运营后台新增的结构化报告板块。',
    category: input.category,
    cardSurface: input.cardSurface,
    accentTone: input.cardSurface === 'accent' ? (input.accentTone ?? 'teal') : undefined,
    contentLayout: input.contentLayout,
    availability: input.availability,
    allowedSchoolIds: input.availability === 'specific' ? [...(input.allowedSchoolIds ?? [])] : undefined,
    isBuiltin: false,
    outputFieldKeys: [fieldKey],
    requiresDataSourceId: input.requiresDataSourceId,
    schemaFragment: buildSchemaFragmentForLayout(fieldKey, input.contentLayout),
    content: input.content.trim() || `### 板块：${fieldKey}（${input.name.trim()}）\n- 结合学生本学期已开启的数据源生成真实具体的评价内容。`,
  };
};

/** 创建默认的运营端提示词模版库（1 套通用模版 + 2 套真实演示专属/集团模版） */
export const createDefaultPromptProfileStore = (): OperationsPromptProfileStore => ({
  profiles: [
    {
      id: GENERAL_PROMPT_PROFILE_ID,
      name: '通用模版（平台默认）',
      description: '无特殊需求的学校默认引用此模版，所有板块与平台通用提示词保持同步。',
      isDefault: true,
      updatedAt: '2026-12-10 10:20',
      overrides: {},
    },
    {
      id: 'tpl-qinghe',
      name: '青禾实验小学专属模版',
      description: '贴合青禾「书香校园 + 阳光体育」办学特色，自定义总体评价与学科明细报告语气，其余板块自动继承通用模版。',
      updatedAt: '2026-12-09 16:30',
      overrides: {
        sections: {
          overallEvaluation: [
            '### 板块：overallAssessment 与 studentTags（总体评价 · 青禾实验小学定制）',
            '- `studentTags`：提炼 3 个成长关键词，优先呼应“阅读力 / 自律力 / 阳光合作”。',
            '- `overallAssessment`：180～240 字，开头用一次亲切昵称，后文用“你”；必须自然融入该生在阅读积累与体育锻炼中的真实表现，结尾寄语呼应学校“向阳生长”理念。',
          ].join('\n'),
        },
        subjectDetail: [
          '# 独立任务：单学科明细报告生成（青禾实验小学定制）',
          '1. `subjectAssessment`：先肯定习惯与学习态度，再用等级定性描述当前掌握水平。',
          '2. `performanceHighlights`：结合课堂表现与明细强项，写清孩子做对了什么具体动作。',
          '3. `improvementAdvice`：给出 1 个家庭可配合的“每日 10 分钟小练习”，语气柔和具体。',
        ].join('\n'),
      },
    },
    {
      id: 'tpl-mingyuan-group',
      name: '明远教育集团模版',
      description: '明远集团下属多所分校共用模版，统一自定义「成长建议」的“习惯巩固 + 方法迁移”双段结构，其余板块继承通用模版。',
      updatedAt: '2026-12-08 14:15',
      overrides: {
        sections: {
          growthSuggestions: [
            '### 板块：growthAdvice（成长建议 · 明远教育集团定制）',
            '- 140～200 字，面向学生本人使用“你”，严格分两条给出建议：',
            '- 第 1 条聚焦「学习习惯巩固」，第 2 条聚焦「优势潜能延展」，避免泛泛而谈。',
          ].join('\n'),
        },
      },
    },
  ],
  schoolBindings: {
    '1053': 'tpl-qinghe',
    '1051': 'tpl-mingyuan-group',
    '1050': 'tpl-mingyuan-group',
  },
});

export const getSchoolAssignedProfile = (
  store: OperationsPromptProfileStore,
  schoolId: string,
): ReportPromptProfile => {
  const assignedId = store.schoolBindings[schoolId] ?? GENERAL_PROMPT_PROFILE_ID;
  return (
    store.profiles.find(item => item.id === assignedId)
    ?? store.profiles.find(item => item.id === GENERAL_PROMPT_PROFILE_ID)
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
  // 先把原先指向本专属模版但已移除的学校释放回通用模版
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

export const countProfileOverrides = (profile: ReportPromptProfile): number =>
  countSchoolPromptOverrides(profile.overrides);

/**
 * 核心动态拼装引擎：
 * 根据学校已开启的数据源与板块配置（及可选的单校/模版增量覆盖），
 * 动态拼装最终发给大模型的提示词与精简 JSON 输出结构；
 * 未开启或未对本校开放的数据源与板块彻底跳过，不跑提示词、不要求输出。
 */
export const compileTermReportPrompts = (
  template: TermReportPromptTemplate,
  reportConfig: TermReportConfigState,
  overrides: SchoolPromptOverrides = {},
  options?: { schoolId?: string; profileName?: string },
): CompiledTermReportPlan => {
  const baseStatuses: CompiledModuleStatus[] = [];
  const baseTextBlocks: string[] = [];

  for (const base of template.baseModules) {
    const customText = overrides.base?.[base.id]?.trim();
    const effectiveText = customText || base.content;
    baseStatuses.push({
      id: base.id,
      name: base.name,
      kind: 'base',
      included: true,
      isOverridden: Boolean(customText),
    });
    baseTextBlocks.push(effectiveText);
  }

  const dataSourceStatuses: CompiledModuleStatus[] = [];
  const includedDataSourceBlocks: string[] = [];

  for (const dsModule of template.dataSourceModules) {
    const enabled = isTermReportDataSourceEnabled(reportConfig, dsModule.sourceId);
    const customText = overrides.dataSources?.[dsModule.sourceId]?.trim();
    dataSourceStatuses.push({
      id: dsModule.sourceId,
      name: `${String(dsModule.order).padStart(2, '0')} ${dsModule.name}`,
      kind: 'dataSource',
      included: enabled,
      reason: enabled ? undefined : '学校未启用该数据源，不注入变量',
      variableKey: dsModule.variableKey,
      isOverridden: Boolean(enabled && customText),
    });
    if (enabled) {
      includedDataSourceBlocks.push(customText || dsModule.content);
    }
  }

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
        name: configuredSection.name,
        kind: 'nonAiSection',
        included: false,
        reason: configuredSection.enabled
          ? '纯统计数据图表直出，无需大模型生成'
          : '学校未开启且属纯数据图表，无需模型生成',
        isOverridden: false,
      });
      continue;
    }

    const promptSection = sectionModuleMap.get(configuredSection.id);
    if (!promptSection) continue;

    const availableForSchool = options?.schoolId
      ? isSectionAvailableForSchool(promptSection, options.schoolId)
      : promptSection.availability !== 'specific';

    const requiredSourceMissing = Boolean(
      promptSection.requiresDataSourceId
      && !isTermReportDataSourceEnabled(reportConfig, promptSection.requiresDataSourceId),
    );
    const included = availableForSchool && configuredSection.enabled && !requiredSourceMissing;
    const customText = overrides.sections?.[promptSection.sectionId]?.trim();

    sectionStatuses.push({
      id: promptSection.sectionId,
      name: promptSection.name,
      kind: 'section',
      included,
      reason: included
        ? undefined
        : !availableForSchool
          ? '属专属板块且未对本校开放，自动跳过'
          : requiredSourceMissing
            ? '关联数据源未开启，自动跳过不输出'
            : '学校未开启此板块，提示词跳过且不输出字段',
      outputFields: promptSection.outputFieldKeys,
      isOverridden: Boolean(included && customText),
    });

    if (included) {
      includedSectionBlocks.push(customText || promptSection.content);
      Object.assign(overallOutputSchema, promptSection.schemaFragment);
      overallOutputFieldKeys.push(...promptSection.outputFieldKeys);
    }
  }

  // 处理运营后台新增的扩展板块（若该板块对当前学校开放且未在固定 5 块列表中）
  for (const promptSection of template.sectionModules) {
    if (handledSectionIds.has(promptSection.sectionId)) continue;
    const availableForSchool = options?.schoolId
      ? isSectionAvailableForSchool(promptSection, options.schoolId)
      : false;
    if (!availableForSchool) continue;

    const requiredSourceMissing = Boolean(
      promptSection.requiresDataSourceId
      && !isTermReportDataSourceEnabled(reportConfig, promptSection.requiresDataSourceId),
    );
    const included = !requiredSourceMissing;
    const customText = overrides.sections?.[promptSection.sectionId]?.trim();

    sectionStatuses.push({
      id: promptSection.sectionId,
      name: promptSection.name,
      kind: 'section',
      included,
      reason: included ? undefined : '关联数据源未开启，自动跳过不输出',
      outputFields: promptSection.outputFieldKeys,
      isOverridden: Boolean(included && customText),
    });

    if (included) {
      includedSectionBlocks.push(customText || promptSection.content);
      Object.assign(overallOutputSchema, promptSection.schemaFragment);
      overallOutputFieldKeys.push(...promptSection.outputFieldKeys);
    }
  }

  const overallEnabled = includedSectionBlocks.length > 0;
  const overallPrompt = overallEnabled
    ? [
        ...baseTextBlocks,
        '',
        '# Inputs（仅注入本校已开启的数据源）',
        '- 基础上下文：`{{Student_Name}}`、`{{Grade_Stage}}`、`{{Year_Semester}}`',
        ...(includedDataSourceBlocks.length > 0
          ? includedDataSourceBlocks
          : ['- （当前未开启扩展数据源，仅基于基础学生信息执行）']),
        '',
        '# Output Requirement（严格按本校已开启板块裁剪输出）',
        '- 最终只允许输出合法 JSON，禁止输出未在下方结构中声明的多余字段。',
        '',
        '```json',
        JSON.stringify(overallOutputSchema, null, 2),
        '```',
        '',
        '# 已开启板块生成规则',
        ...includedSectionBlocks,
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
    if (!scoresSourceEnabled) {
      subjectDetailSkipReason = '学校未开启数据源「学生的学科成绩」，跳过不调用';
    } else if (!subjectSection?.enabled) {
      subjectDetailSkipReason = '学校未开启「学科成绩」板块，跳过不调用';
    } else if (reportConfig.subjectDisplayMode !== 'detailed_report') {
      subjectDetailSkipReason = '当前设置为「仅展示分数」（学科明细报告关闭），跳过不调用';
    } else if (!indicatorsSourceEnabled) {
      subjectDetailSkipReason = '学校未开启数据源「学科的明细指标」，跳过不调用';
    }
  }

  const customSubjectDetail = overrides.subjectDetail?.trim();
  const subjectDetailPrompt = subjectDetailEnabled
    ? [
        ...baseTextBlocks,
        '',
        customSubjectDetail || template.subjectDetailModule.content,
        '',
        '# JSON 输出结构（单学科）',
        '```json',
        JSON.stringify(template.subjectDetailModule.schema, null, 2),
        '```',
      ].join('\n')
    : null;

  const aiSectionStatuses = sectionStatuses.filter(item => item.kind === 'section');

  return {
    templateVersion: template.version,
    profileName: options?.profileName,
    overallEnabled,
    overallPrompt,
    overallOutputSchema,
    overallOutputFieldKeys,
    baseStatuses,
    dataSourceStatuses,
    sectionStatuses,
    subjectDetailExecution: {
      enabled: subjectDetailEnabled,
      skipReason: subjectDetailSkipReason,
      prompt: subjectDetailPrompt,
      outputSchema: subjectDetailEnabled ? template.subjectDetailModule.schema : null,
      outputFieldKeys: subjectDetailEnabled ? template.subjectDetailModule.outputFieldKeys : [],
      isOverridden: Boolean(subjectDetailEnabled && customSubjectDetail),
    },
    includedDataSourceCount: dataSourceStatuses.filter(item => item.included).length,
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

/** 运营端演示用各合作学校的默认期末报告配置快照，展示不同学校开启不同板块时的差异化拼装效果 */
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
    '1053': fullWithDetails, // 青禾实验小学：全量含学科明细报告 + 高光时刻 + 校本专属板块
    '1052': fullWithDetails, // 青禾第二小学：含学科明细报告 + 高光时刻
    '1051': standardDefault, // 明远小学：标准默认（数据源1/2/6，仅展示分数，无高光时刻）
    '1050': conciseNoScores, // 明远第二小学：精简无学科成绩、无亲子活动、无高光时刻
    '1049': standardDefault,
    '1048': standardDefault,
    '1047': standardDefault,
  };
};

export const getOperationsSchoolTermReportConfig = (schoolId: string): TermReportConfigState => {
  const seeds = createSeedSchoolTermReportConfigs();
  const seed = seeds[schoolId] ?? createDefaultTermReportConfig();
  return {
    dataSources: seed.dataSources.map(item => ({ ...item })),
    sections: seed.sections.map(item => ({ ...item })),
    subjectDisplayMode: seed.subjectDisplayMode,
  };
};

const TEMPLATE_STORAGE_KEY = 'ops_term_report_prompt_template_v2';
const PROFILE_STORE_STORAGE_KEY = 'ops_term_report_prompt_profiles_v1';
const OVERRIDES_STORAGE_KEY = 'ops_school_prompt_overrides_v1';

export const readOperationsPromptTemplate = (): TermReportPromptTemplate => {
  const fallback = createDefaultTermReportPromptTemplate();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(TEMPLATE_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<TermReportPromptTemplate>;
    if (!parsed || !Array.isArray(parsed.baseModules) || !Array.isArray(parsed.sectionModules)) return fallback;

    const builtinIds = new Set(fallback.sectionModules.filter(item => item.isBuiltin).map(item => item.sectionId));
    const mergedBuiltins = fallback.sectionModules
      .filter(item => item.isBuiltin)
      .map(sec => {
        const stored = parsed.sectionModules?.find(item => item.sectionId === sec.sectionId);
        return stored ? { ...sec, ...stored, isBuiltin: true } : sec;
      });
    const storedCustoms = (parsed.sectionModules ?? []).filter(item => !builtinIds.has(item.sectionId));

    return {
      version: typeof parsed.version === 'string' && parsed.version ? parsed.version : fallback.version,
      updatedAt: typeof parsed.updatedAt === 'string' && parsed.updatedAt ? parsed.updatedAt : fallback.updatedAt,
      baseModules: fallback.baseModules.map(base => {
        const stored = parsed.baseModules?.find(item => item.id === base.id);
        return stored?.content ? { ...base, content: stored.content } : base;
      }),
      dataSourceModules: fallback.dataSourceModules.map(ds => {
        const stored = parsed.dataSourceModules?.find(item => item.sourceId === ds.sourceId);
        return stored?.content ? { ...ds, content: stored.content } : ds;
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
    const hasGeneral = parsed.profiles.some(item => item.id === GENERAL_PROMPT_PROFILE_ID);
    return {
      profiles: hasGeneral ? parsed.profiles : [fallback.profiles[0], ...parsed.profiles],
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

export const bumpPromptVersion = (version: string): string => {
  const match = version.match(/^v(\d+)\.(\d+)$/i);
  if (!match) return 'v5.1';
  return `v${match[1]}.${Number(match[2]) + 1}`;
};

export const readSchoolPromptOverrides = (schoolId: string): SchoolPromptOverrides => {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(OVERRIDES_STORAGE_KEY);
    if (!raw) return {};
    const map = JSON.parse(raw) as Record<string, SchoolPromptOverrides>;
    return map?.[schoolId] ?? {};
  } catch {
    return {};
  }
};

export const saveSchoolPromptOverrides = (schoolId: string, overrides: SchoolPromptOverrides): SchoolPromptOverrides => {
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(OVERRIDES_STORAGE_KEY);
      const map = raw ? (JSON.parse(raw) as Record<string, SchoolPromptOverrides>) : {};
      const next = { ...map, [schoolId]: overrides };
      window.localStorage.setItem(OVERRIDES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // 忽略浏览器存储异常
    }
  }
  return overrides;
};

export const countSchoolPromptOverrides = (overrides: SchoolPromptOverrides): number => (
  Object.values(overrides.base ?? {}).filter(value => Boolean(value?.trim())).length
  + Object.values(overrides.dataSources ?? {}).filter(value => Boolean(value?.trim())).length
  + Object.values(overrides.sections ?? {}).filter(value => Boolean(value?.trim())).length
  + (overrides.subjectDetail?.trim() ? 1 : 0)
);
