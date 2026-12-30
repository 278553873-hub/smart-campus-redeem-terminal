import {
  createDefaultTermReportConfig,
  isTermReportDataSourceEnabled,
  SUBJECT_DETAIL_INDICATORS_DATA_SOURCE_ID,
  SUBJECT_SCORES_DATA_SOURCE_ID,
  SUBJECT_SCORES_SECTION_ID,
  writePlatformDefaultSectionNames,
  writePlatformSchoolReportPolicies,
  type FiveEducationChartStyle,
  type PlatformSchoolReportPolicy,
  type TermReportConfigState,
} from '../../shared/termReportConfig';
import {
  resolveSectionA4SlotSize,
  type TermReportA4SlotSize,
} from '../../shared/termReportA4Layout';
import {
  DEFAULT_REPORT_BACKGROUND_STYLE,
  isValidReportBackgroundStyleId,
  type ReportBackgroundStyleId,
} from '../../shared/termReportBackgroundStyles';
import {
  REPORT_CARD_WATERMARK_META_OPTIONS,
  writeCaotangSectionWatermarks,
  type ReportCardWatermarkId,
} from '../../shared/termReportCardPatterns';
import type { TermReportCategoryId } from '../../shared/termReportStructure';

/** 运营后台板块归属分类（在报告 3 大标准分类之前包含「00 封面」） */
export type PromptSectionCategoryId = 'cover' | TermReportCategoryId;

/** 公共提示词两段：前置公共提示词 + 末尾自检提示词 */
export type PromptBaseModuleId = 'commonPrefix' | 'outputSelfCheck';

export const COVER_SECTION_KEY = 'reportCover';
export const OVERALL_STYLE_SECTION_KEY = 'reportOverallStyle';
export const SUBJECT_DETAIL_SECTION_KEY = 'subjectDetailedReport';
export const NON_AI_RADAR_SECTION_KEY = 'fiveEducationRadar';

export type BuiltinPromptSectionModuleId =
  | 'openingPreface'
  | 'fiveEducationRadar'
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

/** 板块内容方式：AI 生成 / 固定文案 / 用户填写 / 系统数据 */
export type ReportSectionContentMode = 'ai' | 'fixedText' | 'userInput' | 'systemData';

export const REPORT_SECTION_CONTENT_MODE_OPTIONS: ReadonlyArray<{
  value: ReportSectionContentMode;
  label: string;
}> = [
  { value: 'ai', label: 'AI 生成' },
  { value: 'fixedText', label: '固定文案' },
  { value: 'userInput', label: '用户填写' },
  { value: 'systemData', label: '系统数据' },
];

/** 新增板块允许选择的内容方式（系统数据类板块为平台固定内置板块，不允许新建） */
export const CREATABLE_SECTION_CONTENT_MODE_OPTIONS: ReadonlyArray<{
  value: Exclude<ReportSectionContentMode, 'systemData'>;
  label: string;
}> = [
  { value: 'ai', label: 'AI 生成' },
  { value: 'fixedText', label: '固定文案' },
  { value: 'userInput', label: '用户填写' },
];

export const getContentModeLabel = (mode: ReportSectionContentMode = 'ai'): string =>
  REPORT_SECTION_CONTENT_MODE_OPTIONS.find(item => item.value === mode)?.label ?? 'AI 生成';

/** 五育发展画像图表样式（对齐教师手机端雷达图 / 星云图 / 光芒图） */
export const FIVE_EDUCATION_STYLE_OPTIONS: ReadonlyArray<{
  value: FiveEducationChartStyle;
  label: string;
}> = [
  { value: 'radar', label: '样式一：雷达图' },
  { value: 'nebula', label: '样式二：星云图' },
  { value: 'rays', label: '样式三：光芒图' },
];

export const getFiveEducationStyleLabel = (style: FiveEducationChartStyle = 'radar'): string =>
  FIVE_EDUCATION_STYLE_OPTIONS.find(item => item.value === style)?.label ?? '样式一：雷达图';

/** AI 生成板块的内容结构：纯文本（整段正文） / 列表（小标题 + 正文分条，便于精准编辑） */
export type ReportSectionContentFormat = 'text' | 'list';

export const REPORT_SECTION_CONTENT_FORMAT_OPTIONS: ReadonlyArray<{
  value: ReportSectionContentFormat;
  label: string;
}> = [
  { value: 'text', label: '纯文本' },
  { value: 'list', label: '列表' },
];

export const getContentFormatLabel = (format: ReportSectionContentFormat = 'list'): string =>
  format === 'text' ? '纯文本' : '列表';

/** 归一化板块内容结构（默认：老师眼中的你为纯文本，其余 AI 板块为列表） */
export const resolveSectionContentFormat = (
  section: Pick<PromptSectionModule, 'sectionId' | 'contentMode' | 'contentFormat' | 'previewLayout'>,
  overrideFormat?: ReportSectionContentFormat,
): ReportSectionContentFormat => {
  if (overrideFormat === 'text' || overrideFormat === 'list') return overrideFormat;
  if (section.contentFormat === 'text' || section.contentFormat === 'list') return section.contentFormat;
  if (section.sectionId === 'overallEvaluation' || section.previewLayout === 'prose') return 'text';
  return 'list';
};

/** 根据板块主键与内容结构（纯文本 / 列表）动态生成标准化的 AI JSON 输出契约 */
export const buildAiSectionSchemaFragment = (
  section: Pick<PromptSectionModule, 'sectionId' | 'sectionKey' | 'schemaFragment'>,
  contentFormat: ReportSectionContentFormat,
): Record<string, unknown> => {
  const key = section.sectionKey || section.sectionId;
  if (section.sectionId === 'overallEvaluation') {
    if (contentFormat === 'list') {
      return {
        studentTags: ['成长关键词1', '成长关键词2', '成长关键词3'],
        overallAssessment: {
          intro: '可选开头总起语（不需要时可省略）',
          items: [
            { title: '小标题1', content: '对应具体表现与评价正文' },
            { title: '小标题2', content: '对应具体表现与评价正文' },
          ],
        },
      };
    }
    return {
      studentTags: ['成长关键词1', '成长关键词2', '成长关键词3'],
      overallAssessment: {
        text: '本学期综合素养定性评价正文（纯文本段落）',
      },
    };
  }

  const primaryField =
    section.sectionId === 'growthSuggestions'
      ? 'growthAdvice'
      : section.sectionId === 'parentChildActivityGuide'
        ? 'parentActivityGuide'
        : key;

  if (contentFormat === 'text') {
    return {
      [primaryField]: {
        text: '本板块生成的纯文本段落正文',
      },
    };
  }

  if (section.sectionId === 'highlightMoments') {
    return {
      highlightMoments: {
        items: [
          {
            title: '高光主题小标题',
            content: '代表性成长亮点描述',
            date: '可选记录日期',
            imageUrl: '可选照片地址',
          },
        ],
      },
    };
  }

  return {
    [primaryField]: {
      intro: '可选开头总起语（不需要时可省略）',
      items: [
        { title: '小标题1', content: '该条目下的具体正文内容' },
        { title: '小标题2', content: '该条目下的具体正文内容' },
      ],
    },
  };
};

/** 学科明细报告详情样式（对齐教师手机端雷达图维度与草堂星级维度） */
export type SubjectDetailStyleId = 'default_score' | 'caotang_stars';

export const SUBJECT_DETAIL_STYLE_OPTIONS: ReadonlyArray<{
  value: SubjectDetailStyleId;
  label: string;
}> = [
  { value: 'default_score', label: '样式一：雷达图维度' },
  { value: 'caotang_stars', label: '样式二：草堂星级维度' },
];

export const getSubjectDetailStyleLabel = (style: SubjectDetailStyleId = 'default_score'): string =>
  SUBJECT_DETAIL_STYLE_OPTIONS.find(item => item.value === style)?.label ?? '样式一：雷达图维度';

/** 卡片边框装饰（互斥单选：纯线条，不与底纹耦合） */
export type ReportCardDecoration = 'none' | 'topLine' | 'leftAccent';

/** 卡片底纹 / 板块背景样式（包含标准无底纹/淡引号 + 从草堂定制版抽象的 7 款绘本底纹，支持运营后台逐板块配置） */
export type ReportCardWatermark = ReportCardWatermarkId;

/** 列表样式（仅 AI 生成板块含列表队列时生效） */
export type ReportCardListStyle =
  | 'none'
  | 'gradientNumber'
  | 'softTagNumber'
  | 'underlineNumber'
  | 'dot'
  | 'multiColorDot';

/** 卡片强调色（装饰线与列表标记共用，默认跟随整体风格主题色） */
export type ReportCardAccentColor = 'theme' | 'gold' | 'teal' | 'sky' | 'apricot' | 'neutral';

/** 卡片原子化样式配置：卡片装饰 + 底纹装饰 + 列表样式 + 共用强调色 + 固定文案首行缩进 */
export interface ReportCardAppearance {
  decoration: ReportCardDecoration;
  watermark: ReportCardWatermark;
  listStyle: ReportCardListStyle;
  accentColor: ReportCardAccentColor;
  /** 仅固定文案生效：是否自动首行空两格（text-indent: 2em），默认开启 */
  firstLineIndent?: boolean;
}

/** 兼容旧版 4 档字符串预设 ID（用于历史数据平滑迁移） */
export type ReportCardStyleId =
  | 'style1_white'
  | 'style2_quote'
  | 'style3_teal_accent'
  | 'style4_sky_underline';

export const REPORT_CARD_DECORATION_OPTIONS: ReadonlyArray<{
  value: ReportCardDecoration;
  label: string;
}> = [
  { value: 'none', label: '无装饰' },
  { value: 'topLine', label: '顶部细线' },
  { value: 'leftAccent', label: '左侧竖线' },
];

export const REPORT_CARD_WATERMARK_OPTIONS: ReadonlyArray<{
  value: ReportCardWatermark;
  label: string;
}> = REPORT_CARD_WATERMARK_META_OPTIONS.map(item => ({
  value: item.value,
  label: item.label,
}));

export const REPORT_CARD_LIST_STYLE_OPTIONS: ReadonlyArray<{
  value: ReportCardListStyle;
  label: string;
}> = [
  { value: 'none', label: '无样式' },
  { value: 'gradientNumber', label: '渐变数字' },
  { value: 'softTagNumber', label: '软标签数字' },
  { value: 'underlineNumber', label: '短横线数字' },
  { value: 'dot', label: '单色圆点' },
  { value: 'multiColorDot', label: '四色圆点' },
];

export const REPORT_CARD_ACCENT_COLOR_OPTIONS: ReadonlyArray<{
  value: ReportCardAccentColor;
  label: string;
  hex: string;
  softBg: string;
  softBorder: string;
  strongText: string;
  gradStart: string;
  gradEnd: string;
}> = [
  {
    value: 'theme',
    label: '跟随整体风格',
    hex: '#FFCE26',
    softBg: '#FFFDF2',
    softBorder: '#FFF5C8',
    strongText: '#9E5D00',
    gradStart: '#FF9F0A',
    gradEnd: '#FFCE26',
  },
  {
    value: 'gold',
    label: '晴金',
    hex: '#F2B807',
    softBg: '#FFFBEB',
    softBorder: '#FDE68A',
    strongText: '#92400E',
    gradStart: '#F59E0B',
    gradEnd: '#FACC15',
  },
  {
    value: 'teal',
    label: '青翠',
    hex: '#189E85',
    softBg: '#ECFDF5',
    softBorder: '#A7F3D0',
    strongText: '#0F766E',
    gradStart: '#0D9488',
    gradEnd: '#2DD4BF',
  },
  {
    value: 'sky',
    label: '晴空',
    hex: '#2486E8',
    softBg: '#EFF6FF',
    softBorder: '#BFDBFE',
    strongText: '#1D4ED8',
    gradStart: '#2563EB',
    gradEnd: '#60A5FA',
  },
  {
    value: 'apricot',
    label: '暖杏',
    hex: '#EB7216',
    softBg: '#FFF7ED',
    softBorder: '#FED7AA',
    strongText: '#C2410C',
    gradStart: '#EA580C',
    gradEnd: '#FB923C',
  },
  {
    value: 'neutral',
    label: '浅灰',
    hex: '#94A3B8',
    softBg: '#F8FAFC',
    softBorder: '#E2E8F0',
    strongText: '#475569',
    gradStart: '#64748B',
    gradEnd: '#94A3B8',
  },
];

export const DEFAULT_CARD_APPEARANCE: ReportCardAppearance = {
  decoration: 'none',
  watermark: 'none',
  listStyle: 'gradientNumber',
  accentColor: 'theme',
  firstLineIndent: true,
};

const LEGACY_CARD_STYLE_TO_APPEARANCE: Readonly<Record<string, ReportCardAppearance>> = {
  style1_white: { decoration: 'none', watermark: 'none', listStyle: 'gradientNumber', accentColor: 'theme', firstLineIndent: true },
  style2_quote: { decoration: 'topLine', watermark: 'quote', listStyle: 'softTagNumber', accentColor: 'theme', firstLineIndent: true },
  style3_teal_accent: { decoration: 'leftAccent', watermark: 'none', listStyle: 'multiColorDot', accentColor: 'teal', firstLineIndent: true },
  style4_sky_underline: { decoration: 'leftAccent', watermark: 'none', listStyle: 'underlineNumber', accentColor: 'sky', firstLineIndent: true },
  style5_sky_underline: { decoration: 'leftAccent', watermark: 'none', listStyle: 'underlineNumber', accentColor: 'sky', firstLineIndent: true },
};

const VALID_DECORATIONS = new Set<string>(REPORT_CARD_DECORATION_OPTIONS.map(item => item.value));
const VALID_WATERMARKS = new Set<string>(REPORT_CARD_WATERMARK_OPTIONS.map(item => item.value));
const VALID_LIST_STYLES = new Set<string>(REPORT_CARD_LIST_STYLE_OPTIONS.map(item => item.value));
const VALID_ACCENT_COLORS = new Set<string>(REPORT_CARD_ACCENT_COLOR_OPTIONS.map(item => item.value));

/** 将任意新版原子对象或旧版字符串预设标准化为安全的 ReportCardAppearance */
export const normalizeCardAppearance = (
  input?: Partial<ReportCardAppearance> | ReportCardStyleId | string | null,
): ReportCardAppearance => {
  if (!input) return { ...DEFAULT_CARD_APPEARANCE };
  if (typeof input === 'string') {
    const legacy = LEGACY_CARD_STYLE_TO_APPEARANCE[input];
    return legacy ? { ...legacy } : { ...DEFAULT_CARD_APPEARANCE };
  }
  const rawDecoration = input.decoration as string | undefined;
  const decoration: ReportCardDecoration =
    rawDecoration === 'topLineQuote'
      ? 'topLine'
      : rawDecoration && VALID_DECORATIONS.has(rawDecoration)
        ? (rawDecoration as ReportCardDecoration)
        : DEFAULT_CARD_APPEARANCE.decoration;
  const watermark: ReportCardWatermark =
    input.watermark && VALID_WATERMARKS.has(input.watermark)
      ? input.watermark
      : rawDecoration === 'topLineQuote'
        ? 'quote'
        : DEFAULT_CARD_APPEARANCE.watermark;
  return {
    decoration,
    watermark,
    listStyle: input.listStyle && VALID_LIST_STYLES.has(input.listStyle)
      ? input.listStyle
      : DEFAULT_CARD_APPEARANCE.listStyle,
    accentColor: input.accentColor && VALID_ACCENT_COLORS.has(input.accentColor)
      ? input.accentColor
      : DEFAULT_CARD_APPEARANCE.accentColor,
    firstLineIndent: input.firstLineIndent !== false,
  };
};

export const areCardAppearancesEqual = (
  a?: Partial<ReportCardAppearance> | ReportCardStyleId | null,
  b?: Partial<ReportCardAppearance> | ReportCardStyleId | null,
): boolean => {
  const na = normalizeCardAppearance(a);
  const nb = normalizeCardAppearance(b);
  return (
    na.decoration === nb.decoration
    && na.watermark === nb.watermark
    && na.listStyle === nb.listStyle
    && na.accentColor === nb.accentColor
    && (na.firstLineIndent !== false) === (nb.firstLineIndent !== false)
  );
};

export const getCardAccentColorMeta = (color: ReportCardAccentColor = 'theme') =>
  REPORT_CARD_ACCENT_COLOR_OPTIONS.find(item => item.value === color) ?? REPORT_CARD_ACCENT_COLOR_OPTIONS[0];

export const formatCardAppearanceSummary = (
  input?: Partial<ReportCardAppearance> | ReportCardStyleId | null,
  contentMode: ReportSectionContentMode = 'ai',
  contentFormat: ReportSectionContentFormat = 'list',
): string => {
  const app = normalizeCardAppearance(input);
  const wmLabel = REPORT_CARD_WATERMARK_OPTIONS.find(item => item.value === app.watermark)?.label ?? '无底纹';
  if (contentMode === 'systemData') {
    return wmLabel;
  }
  const decLabel = REPORT_CARD_DECORATION_OPTIONS.find(item => item.value === app.decoration)?.label ?? '无装饰';
  const listLabel = REPORT_CARD_LIST_STYLE_OPTIONS.find(item => item.value === app.listStyle)?.label ?? '渐变数字';
  const colorLabel = getCardAccentColorMeta(app.accentColor).label;

  const parts: string[] = [decLabel];
  if (app.watermark !== 'none') parts.push(wmLabel);
  if (contentMode === 'ai' && contentFormat === 'list') parts.push(listLabel);
  if (contentMode === 'fixedText' && app.firstLineIndent !== false) parts.push('首行空两格');
  parts.push(colorLabel);
  return parts.join(' · ');
};

/** 内部渲染映射用原子类型（由 ReportCardAppearance 自动派生） */
export type ReportSectionCardSurface = 'standard' | 'highlight' | 'accent' | 'softTint';
export type ReportSectionAccentTone = 'teal' | 'sky' | 'gold' | 'apricot' | 'neutral';
export type ReportListMarkerStyle = 'none' | 'gradient' | 'softTag' | 'timeline' | 'underline';
export type ReportSectionContentLayout =
  | 'prose'
  | 'numberedList'
  | 'dotList'
  | 'multiColorDotList'
  | 'plainList'
  | 'dimensionList'
  | 'highlightMedia'
  | 'scoreChart';

export interface ReportSectionVisualStyle {
  cardSurface: ReportSectionCardSurface;
  watermark: ReportCardWatermark;
  accentTone?: ReportSectionAccentTone;
  accentColor: ReportCardAccentColor;
  contentLayout: ReportSectionContentLayout;
  listMarkerStyle?: ReportListMarkerStyle;
  firstLineIndent: boolean;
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
  /** 内容来源方式：ai（AI 生成）/ fixedText（固定文案）/ userInput（用户填写）/ systemData（系统数据） */
  contentMode: ReportSectionContentMode;
  /** AI 生成板块的内容结构：text（纯文本）/ list（列表，输出小标题+正文 JSON） */
  contentFormat?: ReportSectionContentFormat;
  /** 卡片原子化样式（卡片装饰 + 底纹装饰 + 列表样式 + 强调色） */
  cardStyle: ReportCardAppearance;
  /** 默认示意版式（预览用，运行时由大模型输出的 JSON 自动判断段落或队列） */
  previewLayout: ReportSectionContentLayout;
  /** A4 打印默认篇幅档位（third=1/3页 / half=1/2页 / full=1整页） */
  a4SlotSize?: TermReportA4SlotSize;
  /** 是否在平台通用模版中默认开放给学校（上限开关） */
  defaultEnabled?: boolean;
  /** 开放给学校后，学校端的初始默认开关状态（true=默认开启 / false=默认关闭） */
  defaultSchoolEnabled?: boolean;
  isBuiltin?: boolean;
  outputFieldKeys: string[];
  schemaFragment: Record<string, unknown>;
  requiresDataSourceId?: 'studentSubjectScores';
  /** AI 生成时为提示词正文；固定文案时为默认固定文案；用户填写时为空字符串 */
  content: string;
}

export interface PromptSubjectDetailModule {
  id: typeof SUBJECT_DETAIL_SECTION_KEY;
  sectionKey: typeof SUBJECT_DETAIL_SECTION_KEY;
  name: string;
  /** 学科明细页默认呈现样式：通用得分维度 / 草堂星级维度 */
  detailStyle: SubjectDetailStyleId;
  /** 体育学科是否附带体质健康体测（BMI + 4 项国标体测，系统规则直出，不调用 AI） */
  includePhysicalFitness: boolean;
  outputFieldKeys: string[];
  schema: Record<string, unknown>;
  content: string;
}

export interface TermReportPromptTemplate {
  updatedAt: string;
  coverStyle: ReportCoverStyleId;
  /** 报告内页默认背景风格（手机端与 A4 打印同步生效） */
  backgroundStyle: ReportBackgroundStyleId;
  fiveEducationChartStyle: FiveEducationChartStyle;
  baseModules: PromptBaseModule[];
  sectionModules: PromptSectionModule[];
  subjectDetailModule: PromptSubjectDetailModule;
}

/** 模版增量覆盖：仅保存相对默认配置自定义的封面样式、背景风格、开放上限、学校初始默认态、样式与提示词 */
export interface SchoolPromptOverrides {
  coverStyle?: ReportCoverStyleId;
  /** 报告内页背景风格覆写 */
  backgroundStyle?: ReportBackgroundStyleId;
  fiveEducationChartStyle?: FiveEducationChartStyle;
  /** 学科明细报告详情样式覆写 */
  subjectDetailStyle?: SubjectDetailStyleId;
  /** 体育学科附带体质健康体测开关覆写 */
  subjectDetailPhysicalFitness?: boolean;
  /** 本模版是否向学校开放该板块（上限开关：true=开放 / false=不开放） */
  sectionEnabled?: Record<string, boolean | undefined>;
  /** 开放给学校后的学校初始状态（true=学校默认开启 / false=学校默认关闭） */
  sectionDefaultEnabled?: Record<string, boolean | undefined>;
  sections?: Record<string, string | undefined>;
  sectionCardStyles?: Record<string, ReportCardAppearance | undefined>;
  /** 本模版对各 AI 板块内容结构（纯文本 / 列表）的自定义覆写 */
  sectionContentFormats?: Record<string, ReportSectionContentFormat | undefined>;
  /** 本模版对各板块 A4 打印篇幅档位的自定义覆写（按不同学校提示词长度灵活切换档位，不缩字号） */
  sectionA4Sizes?: Record<string, TermReportA4SlotSize | undefined>;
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
  contentMode?: ReportSectionContentMode;
  included: boolean;
  reason?: string;
  outputFields?: string[];
  isOverridden: boolean;
  isStyleOverridden?: boolean;
  resolvedContentFormat?: ReportSectionContentFormat;
  resolvedCardStyle?: ReportCardAppearance;
  resolvedA4SlotSize?: TermReportA4SlotSize;
  resolvedVisual?: ReportSectionVisualStyle;
  resolvedContent?: string;
  category?: PromptSectionCategoryId;
}

export interface CompiledTermReportPlan {
  profileName?: string;
  resolvedCoverStyle: ReportCoverStyleId;
  resolvedBackgroundStyle: ReportBackgroundStyleId;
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
    resolvedDetailStyle: SubjectDetailStyleId;
    includePhysicalFitness: boolean;
  };
  includedAiSectionCount: number;
  skippedAiSectionCount: number;
}

export const NON_AI_TERM_REPORT_SECTION_IDS = new Set<string>([]);

export const getCoverStyleMeta = (coverStyle: ReportCoverStyleId = 'default') =>
  REPORT_COVER_STYLE_OPTIONS.find(item => item.value === coverStyle) ?? REPORT_COVER_STYLE_OPTIONS[0];

export const getCardStyleMeta = (cardStyle: ReportCardStyleId | string = 'style1_white') => {
  const normalized = cardStyle === 'style5_sky_underline' ? 'style4_sky_underline' : cardStyle;
  return REPORT_CARD_STYLE_OPTIONS.find(item => item.value === normalized) ?? REPORT_CARD_STYLE_OPTIONS[0];
};

/** 将原子化卡片配置（或旧版预设 ID）映射为卡片实时预览参数 */
export const resolveCardStyleVisual = (
  cardStyle: Partial<ReportCardAppearance> | ReportCardStyleId,
  previewLayout: ReportSectionContentLayout = 'numberedList',
): ReportSectionVisualStyle => {
  const appearance = normalizeCardAppearance(cardStyle);
  const cardSurface: ReportSectionCardSurface =
    appearance.decoration === 'topLine'
      ? 'highlight'
      : appearance.decoration === 'leftAccent'
        ? 'accent'
        : 'standard';

  const queueLayout: ReportSectionContentLayout =
    appearance.listStyle === 'none'
      ? 'plainList'
      : appearance.listStyle === 'dot'
        ? 'dotList'
        : appearance.listStyle === 'multiColorDot'
          ? 'multiColorDotList'
          : 'numberedList';

  const listMarkerStyle: ReportListMarkerStyle =
    appearance.listStyle === 'none'
      ? 'none'
      : appearance.listStyle === 'softTagNumber'
        ? 'softTag'
        : appearance.listStyle === 'underlineNumber'
          ? 'underline'
          : 'gradient';

  const resolvedLayout: ReportSectionContentLayout =
    previewLayout === 'numberedList'
    || previewLayout === 'dotList'
    || previewLayout === 'multiColorDotList'
    || previewLayout === 'plainList'
      ? queueLayout
      : previewLayout;

  const accentTone: ReportSectionAccentTone =
    appearance.accentColor === 'theme' ? 'gold' : appearance.accentColor;

  return {
    cardSurface,
    watermark: appearance.watermark,
    accentTone,
    accentColor: appearance.accentColor,
    contentLayout: resolvedLayout,
    listMarkerStyle,
    firstLineIndent: appearance.firstLineIndent !== false,
  };
};

/** 判断某个板块在指定模版中对学校开放后的「学校初始状态」（默认开启 / 默认关闭） */
export const isSectionDefaultEnabledForSchool = (
  section: Pick<PromptSectionModule, 'sectionKey' | 'sectionId' | 'defaultSchoolEnabled'>,
  overrides?: SchoolPromptOverrides,
): boolean => {
  const key = section.sectionKey || section.sectionId;
  const explicit = overrides?.sectionDefaultEnabled?.[key];
  if (typeof explicit === 'boolean') return explicit;
  return section.defaultSchoolEnabled !== false;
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
      sectionDefaultEnabled: migrateRecordKey(profile.overrides.sectionDefaultEnabled),
      sections: migrateRecordKey(profile.overrides.sections),
      sectionCardStyles: migrateRecordKey(profile.overrides.sectionCardStyles),
      sectionContentFormats: migrateRecordKey(profile.overrides.sectionContentFormats),
      sectionA4Sizes: migrateRecordKey(profile.overrides.sectionA4Sizes),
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
  updatedAt: '2026-12-22 17:00',
  coverStyle: 'default',
  backgroundStyle: DEFAULT_REPORT_BACKGROUND_STYLE,
  fiveEducationChartStyle: 'radar',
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
      contentMode: 'fixedText',
      cardStyle: { decoration: 'topLine', watermark: 'quote', listStyle: 'none', accentColor: 'theme', firstLineIndent: true },
      previewLayout: 'prose',
      a4SlotSize: 'full',
      defaultEnabled: false,
      defaultSchoolEnabled: true,
      isBuiltin: true,
      outputFieldKeys: [],
      schemaFragment: {},
      content: '一学期的时光悄然流淌，这份成长报告记录了你在课堂、校园与生活中的每一次认真与闪光，愿你在新的阶段继续向阳生长！',
    },
    {
      sectionKey: 'fiveEducationRadar',
      sectionId: 'fiveEducationRadar',
      name: '五育发展画像',
      category: 'overview',
      contentMode: 'systemData',
      cardStyle: { ...DEFAULT_CARD_APPEARANCE },
      previewLayout: 'scoreChart',
      a4SlotSize: 'half',
      defaultEnabled: true,
      defaultSchoolEnabled: true,
      isBuiltin: true,
      outputFieldKeys: [],
      schemaFragment: {},
      content: '',
    },
    {
      sectionKey: 'subjectGradeDistribution',
      sectionId: 'subjectGradeDistribution',
      name: '学科学习',
      category: 'overview',
      contentMode: 'systemData',
      cardStyle: { ...DEFAULT_CARD_APPEARANCE },
      previewLayout: 'scoreChart',
      a4SlotSize: 'half',
      defaultEnabled: true,
      defaultSchoolEnabled: true,
      isBuiltin: true,
      outputFieldKeys: [],
      requiresDataSourceId: SUBJECT_SCORES_DATA_SOURCE_ID,
      schemaFragment: {},
      content: '',
    },
    {
      sectionKey: 'highlightMoments',
      sectionId: 'highlightMoments',
      name: '高光时刻',
      category: 'imprints',
      contentMode: 'ai',
      contentFormat: 'list',
      cardStyle: { ...DEFAULT_CARD_APPEARANCE },
      previewLayout: 'highlightMedia',
      a4SlotSize: 'full',
      defaultEnabled: true,
      defaultSchoolEnabled: false,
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
      contentMode: 'ai',
      contentFormat: 'list',
      cardStyle: { ...DEFAULT_CARD_APPEARANCE },
      previewLayout: 'numberedList',
      a4SlotSize: 'half',
      defaultEnabled: true,
      defaultSchoolEnabled: false,
      isBuiltin: true,
      outputFieldKeys: ['fiveAbilitiesAnalysis'],
      schemaFragment: {
        fiveAbilitiesAnalysis: {
          intro: '结合本学期成长记录，从五个核心能力维度分析你的发展特点：',
          items: [
            { title: '生活力', content: '结合日常自理、作息与抗挫表现进行评价' },
            { title: '共情力', content: '结合同伴交往与合作倾听表现进行评价' },
          ],
        },
      },
      content: [
        '### 板块：fiveAbilitiesAnalysis（五力分析）',
        '- 根据提供的数据，围绕「生活力、共情力、内驱力、思辨力、创造力」五个维度客观分析学生的成长特点与亮点。',
        '- 面向学生本人使用“你”，每个维度结合真实行为简明作答，严禁凭空编造事例。',
      ].join('\n'),
    },
    {
      sectionKey: 'overallEvaluation',
      sectionId: 'overallEvaluation',
      name: '老师眼中的你',
      category: 'guidance',
      contentMode: 'ai',
      contentFormat: 'text',
      cardStyle: { decoration: 'topLine', watermark: 'quote', listStyle: 'softTagNumber', accentColor: 'theme', firstLineIndent: true },
      previewLayout: 'prose',
      a4SlotSize: 'half',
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
      contentMode: 'ai',
      contentFormat: 'list',
      cardStyle: { ...DEFAULT_CARD_APPEARANCE },
      previewLayout: 'numberedList',
      a4SlotSize: 'half',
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
      contentMode: 'ai',
      contentFormat: 'list',
      cardStyle: { decoration: 'leftAccent', watermark: 'none', listStyle: 'multiColorDot', accentColor: 'teal', firstLineIndent: true },
      previewLayout: 'dotList',
      a4SlotSize: 'half',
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
      contentMode: 'userInput',
      cardStyle: {
        decoration: 'leftAccent',
        watermark: 'none',
        listStyle: 'none',
        accentColor: 'gold',
        firstLineIndent: false,
      },
      previewLayout: 'prose',
      a4SlotSize: 'half',
      defaultEnabled: true,
      defaultSchoolEnabled: false,
      isBuiltin: true,
      outputFieldKeys: [],
      schemaFragment: {},
      content: '',
    },
    {
      sectionKey: 'studentMessage',
      sectionId: 'studentMessage',
      name: '学生留言',
      category: 'guidance',
      contentMode: 'userInput',
      cardStyle: {
        decoration: 'leftAccent',
        watermark: 'none',
        listStyle: 'none',
        accentColor: 'sky',
        firstLineIndent: false,
      },
      previewLayout: 'prose',
      a4SlotSize: 'half',
      defaultEnabled: true,
      defaultSchoolEnabled: false,
      isBuiltin: true,
      outputFieldKeys: [],
      schemaFragment: {},
      content: '',
    },
  ],
  subjectDetailModule: {
    id: SUBJECT_DETAIL_SECTION_KEY,
    sectionKey: SUBJECT_DETAIL_SECTION_KEY,
    name: '学科明细报告',
    detailStyle: 'default_score',
    includePhysicalFitness: false,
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
  contentMode?: ReportSectionContentMode;
  contentFormat?: ReportSectionContentFormat;
  cardStyle: ReportCardAppearance | ReportCardStyleId;
  a4SlotSize?: TermReportA4SlotSize;
  content: string;
}

export const createCustomSectionModule = (input: CreateCustomSectionInput): PromptSectionModule => {
  const cleanKey = input.sectionKey.trim().replace(/[^a-zA-Z0-9_]/g, '') || `customSection_${Date.now()}`;
  const contentMode: ReportSectionContentMode = input.contentMode ?? 'ai';
  const contentFormat: ReportSectionContentFormat | undefined =
    contentMode === 'ai' ? (input.contentFormat ?? 'text') : undefined;
  return {
    sectionKey: cleanKey,
    sectionId: cleanKey,
    name: input.name.trim(),
    category: input.category,
    contentMode,
    contentFormat,
    cardStyle: normalizeCardAppearance(input.cardStyle),
    previewLayout: contentMode === 'ai' && contentFormat === 'list' ? 'numberedList' : 'prose',
    a4SlotSize: resolveSectionA4SlotSize(cleanKey, input.a4SlotSize, contentMode),
    defaultEnabled: true,
    isBuiltin: false,
    outputFieldKeys: contentMode === 'ai' ? [cleanKey] : [],
    schemaFragment: contentMode === 'ai'
      ? buildAiSectionSchemaFragment({ sectionId: cleanKey, sectionKey: cleanKey, schemaFragment: {} }, contentFormat ?? 'text')
      : {},
    content: contentMode === 'userInput' || contentMode === 'systemData'
      ? ''
      : input.content.trim() || (contentMode === 'fixedText'
        ? '请在此填写固定展示文案。'
        : `### 板块：${cleanKey}（${input.name.trim()}）\n- 根据提供的数据生成真实具体的评价内容。`),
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
        fiveEducationChartStyle: 'radar',
        subjectDetailStyle: 'caotang_stars',
        subjectDetailPhysicalFitness: true,
        sectionEnabled: {
          openingPreface: true,
        },
        sectionDefaultEnabled: {
          openingPreface: true,
        },
        sections: {
          openingPreface: [
            '时针在我们快乐的学习和幸福的生活中悄然移动，转眼又是一个收获的季节，回首，那一个个熟悉的脚印，串起我们多少成长的记忆。',
            '',
            '多少次，忘情于激情飞扬的操场，奔跑、跳跃、运动……弹奏着自己快乐无忧的歌；多少次，沉醉于诗意流淌的校园，漫步、品读、创作……任热爱诗歌的心飞扬；多少回，留恋于书卷溢香的教室，阅读、交流、会友……我们泛舟书海，乐在其中；多少回，兴奋于演绎精彩的习惯连锁总店，争创、充值、培养……好习惯让我们扬帆远航。',
            '',
            '亲爱的小学子们，让我们一起握着手中的笔，寻找自己的成长的足迹，写下属于自己的故事，分享彼此的感动，憧憬下一站的精彩吧！',
          ].join('\n'),
          overallEvaluation: [
            '### 板块：overallAssessment 与 studentTags（老师眼中的你 · 草堂小学专属）',
            '- `studentTags`：提炼 3 个成长关键词，优先呼应“诗意阅读 / 自主自律 / 阳光合作”。',
            '- `overallAssessment`：180～240 字，开头用一次亲切昵称，后文用“你”；自然融入阅读积累与日常实践表现。',
          ].join('\n'),
        },
        sectionCardStyles: {
          openingPreface: { decoration: 'topLine', watermark: 'caotang_letter', listStyle: 'none', accentColor: 'teal', firstLineIndent: true },
          fiveEducationRadar: { decoration: 'none', watermark: 'caotang_growth', listStyle: 'none', accentColor: 'teal', firstLineIndent: true },
          subjectGradeDistribution: { decoration: 'none', watermark: 'caotang_subjects', listStyle: 'none', accentColor: 'teal', firstLineIndent: true },
          highlightMoments: { decoration: 'none', watermark: 'caotang_moments', listStyle: 'gradientNumber', accentColor: 'teal', firstLineIndent: true },
          overallEvaluation: { decoration: 'topLine', watermark: 'caotang_overall', listStyle: 'none', accentColor: 'teal', firstLineIndent: true },
          growthSuggestions: { decoration: 'leftAccent', watermark: 'caotang_advice', listStyle: 'multiColorDot', accentColor: 'teal', firstLineIndent: true },
          parentChildActivityGuide: { decoration: 'none', watermark: 'caotang_family', listStyle: 'multiColorDot', accentColor: 'teal', firstLineIndent: true },
        },
      },
    },
    {
      id: 'tpl-chuanda-xi',
      name: '川大附小西专属',
      description: '星云图和五力分析',
      updatedAt: '2026-12-22 15:30',
      overrides: {
        fiveEducationChartStyle: 'nebula',
        sectionDefaultEnabled: {
          fiveAbilitiesAnalysis: true,
        },
        sections: {
          fiveAbilitiesAnalysis: [
            '### 板块：fiveAbilitiesAnalysis（五力分析 · 川大附小西专属）',
            '- 结合星云图六维发展数据与日常表现，围绕「生活力、共情力、内驱力、思辨力、创造力」五个维度展开精准画像分析。',
            '- 每个维度用 1～2 句具体事例佐证，面向学生本人使用“你”。',
          ].join('\n'),
          growthSuggestions: [
            '### 板块：growthAdvice（成长建议 · 川大附小西专属）',
            '- 140～200 字，面向学生本人使用“你”，严格分两条给出建议：',
            '- 第 1 条聚焦「学习习惯巩固」，第 2 条聚焦「优势潜能延展」，避免泛泛而谈。',
          ].join('\n'),
        },
        sectionCardStyles: {
          growthSuggestions: { decoration: 'leftAccent', watermark: 'none', listStyle: 'underlineNumber', accentColor: 'sky', firstLineIndent: true },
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
  + (overrides.backgroundStyle ? 1 : 0)
  + (overrides.fiveEducationChartStyle ? 1 : 0)
  + (overrides.subjectDetailStyle ? 1 : 0)
  + (typeof overrides.subjectDetailPhysicalFitness === 'boolean' ? 1 : 0)
  + Object.values(overrides.sectionEnabled ?? {}).filter(value => typeof value === 'boolean').length
  + Object.values(overrides.sectionDefaultEnabled ?? {}).filter(value => typeof value === 'boolean').length
  + Object.values(overrides.sections ?? {}).filter(value => Boolean(value?.trim())).length
  + Object.values(overrides.sectionCardStyles ?? {}).filter(Boolean).length
  + Object.values(overrides.sectionA4Sizes ?? {}).filter(Boolean).length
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
    const contentMode = promptSection.contentMode ?? 'ai';
    const isAiSection = contentMode === 'ai';
    const overrideContentFormat = overrides.sectionContentFormats?.[promptSection.sectionId];
    const resolvedContentFormat = isAiSection
      ? resolveSectionContentFormat(promptSection, overrideContentFormat)
      : undefined;
    const effectivePreviewLayout: ReportSectionContentLayout = isAiSection
      ? (resolvedContentFormat === 'text'
        ? 'prose'
        : promptSection.sectionId === 'highlightMoments'
          ? 'highlightMedia'
          : 'numberedList')
      : promptSection.previewLayout;
    const resolvedA4SlotSize = resolveSectionA4SlotSize(
      promptSection.sectionId,
      overrides.sectionA4Sizes?.[promptSection.sectionId] ?? promptSection.a4SlotSize,
      promptSection.contentMode,
    );
    const resolvedVisual = resolveCardStyleVisual(resolvedCardStyle, effectivePreviewLayout);
    const resolvedContent = customText || promptSection.content;

    sectionStatuses.push({
      id: promptSection.sectionId,
      sectionKey: promptSection.sectionKey || promptSection.sectionId,
      name: promptSection.name,
      kind: isAiSection ? 'section' : 'nonAiSection',
      contentMode,
      included,
      reason: included
        ? (contentMode === 'fixedText'
          ? '固定文案直出，不调用 AI'
          : contentMode === 'userInput'
            ? '用户填写录入，不调用 AI'
            : contentMode === 'systemData'
              ? '系统统计数据直出，不调用 AI'
              : undefined)
        : !enabledByProfile
          ? '当前模版未启用此板块'
          : requiredSourceMissing
            ? '未提供学科成绩数据，跳过此板块'
            : '学校未开启此板块',
      outputFields: isAiSection ? promptSection.outputFieldKeys : [],
      isOverridden: Boolean(included && customText),
      isStyleOverridden: Boolean(included && (overrideCardStyle || overrideContentFormat)),
      resolvedContentFormat,
      resolvedCardStyle,
      resolvedA4SlotSize,
      resolvedVisual,
      resolvedContent: contentMode === 'fixedText' ? resolvedContent : undefined,
      category: promptSection.category,
    });

    if (included && isAiSection) {
      includedSectionBlocks.push(resolvedContent);
      Object.assign(
        overallOutputSchema,
        buildAiSectionSchemaFragment(promptSection, resolvedContentFormat ?? 'list'),
      );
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
    const contentMode = promptSection.contentMode ?? 'ai';
    const isAiSection = contentMode === 'ai';
    const overrideContentFormat = overrides.sectionContentFormats?.[promptSection.sectionId];
    const resolvedContentFormat = isAiSection
      ? resolveSectionContentFormat(promptSection, overrideContentFormat)
      : undefined;
    const effectivePreviewLayout: ReportSectionContentLayout = isAiSection
      ? (resolvedContentFormat === 'text'
        ? 'prose'
        : promptSection.sectionId === 'highlightMoments'
          ? 'highlightMedia'
          : 'numberedList')
      : promptSection.previewLayout;
    const resolvedA4SlotSize = resolveSectionA4SlotSize(
      promptSection.sectionId,
      overrides.sectionA4Sizes?.[promptSection.sectionId] ?? promptSection.a4SlotSize,
      promptSection.contentMode,
    );
    const resolvedVisual = resolveCardStyleVisual(resolvedCardStyle, effectivePreviewLayout);
    const resolvedContent = customText || promptSection.content;

    sectionStatuses.push({
      id: promptSection.sectionId,
      sectionKey: promptSection.sectionKey || promptSection.sectionId,
      name: promptSection.name,
      kind: isAiSection ? 'section' : 'nonAiSection',
      contentMode,
      included,
      reason: included
        ? (contentMode === 'fixedText'
          ? '固定文案直出，不调用 AI'
          : contentMode === 'userInput'
            ? '用户填写录入，不调用 AI'
            : contentMode === 'systemData'
              ? '系统统计数据直出，不调用 AI'
              : undefined)
        : !enabledByProfile
          ? '当前模版未启用此板块'
          : '缺少关联数据，跳过此板块',
      outputFields: isAiSection ? promptSection.outputFieldKeys : [],
      isOverridden: Boolean(included && customText),
      isStyleOverridden: Boolean(included && (overrideCardStyle || overrideContentFormat)),
      resolvedContentFormat,
      resolvedCardStyle,
      resolvedA4SlotSize,
      resolvedVisual,
      resolvedContent: contentMode === 'fixedText' ? resolvedContent : undefined,
      category: promptSection.category,
    });

    if (included && isAiSection) {
      includedSectionBlocks.push(resolvedContent);
      Object.assign(
        overallOutputSchema,
        buildAiSectionSchemaFragment(promptSection, resolvedContentFormat ?? 'list'),
      );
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

  const resolvedSubjectDetailStyle = overrides.subjectDetailStyle ?? template.subjectDetailModule.detailStyle ?? 'default_score';
  const subjectDetailNeedsAi = subjectDetailEnabled && resolvedSubjectDetailStyle !== 'caotang_stars';

  if (subjectDetailEnabled && !subjectDetailNeedsAi) {
    subjectDetailSkipReason = '草堂星级维度仅展示分项星级与体测数据，不展示学科评语，无需调用 AI 生成';
  }

  const customSubjectDetail = overrides.subjectDetail?.trim();
  const subjectDetailPrompt = subjectDetailNeedsAi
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
    resolvedBackgroundStyle: overrides.backgroundStyle ?? template.backgroundStyle ?? DEFAULT_REPORT_BACKGROUND_STYLE,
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
      outputSchema: subjectDetailNeedsAi ? template.subjectDetailModule.schema : null,
      outputFieldKeys: subjectDetailNeedsAi ? template.subjectDetailModule.outputFieldKeys : [],
      isOverridden: Boolean(subjectDetailNeedsAi && customSubjectDetail),
      resolvedDetailStyle: resolvedSubjectDetailStyle,
      includePhysicalFitness: typeof overrides.subjectDetailPhysicalFitness === 'boolean'
        ? overrides.subjectDetailPhysicalFitness
        : Boolean(template.subjectDetailModule.includePhysicalFitness),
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

const TEMPLATE_STORAGE_KEY = 'ops_term_report_prompt_template_v14';
const PROFILE_STORE_STORAGE_KEY = 'ops_term_report_prompt_profiles_v10';

/** 将当前模版库的上限与默认状态策略同步到学校端共享桥接存储 */
export const syncSchoolPoliciesToSharedBridge = (
  template: TermReportPromptTemplate,
  store: OperationsPromptProfileStore,
): void => {
  const buildPolicyForProfile = (profile: ReportPromptProfile): PlatformSchoolReportPolicy => {
    const allowedSectionIds: string[] = [];
    const defaultEnabledMap: Record<string, boolean> = {};
    const sectionA4Sizes: Record<string, TermReportA4SlotSize> = {};
    const sectionWatermarks: Record<string, ReportCardWatermarkId> = {};
    const extraSections: PlatformSchoolReportPolicy['extraSections'] = [];

    for (const sec of template.sectionModules) {
      const key = sec.sectionKey || sec.sectionId;
      const effectiveStyle = normalizeCardAppearance(profile.overrides.sectionCardStyles?.[key] ?? sec.cardStyle);
      sectionWatermarks[key] = effectiveStyle.watermark;
      if (!isSectionEnabledInProfile(sec, profile.overrides)) continue;
      const resolvedSlotSize = resolveSectionA4SlotSize(
        key,
        profile.overrides.sectionA4Sizes?.[key] ?? sec.a4SlotSize,
        sec.contentMode,
      );
      allowedSectionIds.push(key);
      defaultEnabledMap[key] = isSectionDefaultEnabledForSchool(sec, profile.overrides);
      sectionA4Sizes[key] = resolvedSlotSize;
      extraSections.push({
        id: key,
        name: sec.name,
        category: sec.category === 'cover' ? 'overview' : sec.category,
        description: sec.contentMode === 'fixedText' ? '固定展示文案板块。' : undefined,
        a4SlotSize: resolvedSlotSize,
      });
    }

    return {
      allowedSectionIds,
      defaultEnabledMap,
      defaultFiveEducationStyle: profile.overrides.fiveEducationChartStyle ?? template.fiveEducationChartStyle ?? 'radar',
      defaultBackgroundStyle: profile.overrides.backgroundStyle ?? template.backgroundStyle ?? DEFAULT_REPORT_BACKGROUND_STYLE,
      defaultCoverStyle: profile.overrides.coverStyle ?? template.coverStyle ?? 'default',
      sectionWatermarks,
      sectionA4Sizes,
      extraSections,
    };
  };

  const defaultId = getDefaultPromptProfileId(store);
  const defaultProfile = store.profiles.find(item => item.id === defaultId) ?? store.profiles[0];
  const defaultPolicy = buildPolicyForProfile(defaultProfile);
  const bySchoolId: Record<string, PlatformSchoolReportPolicy> = {};

  for (const [schoolId, profileId] of Object.entries(store.schoolBindings)) {
    const profile = store.profiles.find(item => item.id === profileId) ?? defaultProfile;
    bySchoolId[schoolId] = buildPolicyForProfile(profile);
  }

  const caotangProfile = store.profiles.find(item => item.id === 'tpl-caotang' || item.overrides.coverStyle === 'caotang');
  if (caotangProfile) {
    const caotangPolicy = buildPolicyForProfile(caotangProfile);
    if (caotangPolicy.sectionWatermarks) {
      writeCaotangSectionWatermarks(caotangPolicy.sectionWatermarks);
    }
  }

  writePlatformSchoolReportPolicies(bySchoolId, defaultPolicy);
};

export const readOperationsPromptTemplate = (): TermReportPromptTemplate => {
  const fallback = createDefaultTermReportPromptTemplate();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(TEMPLATE_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<TermReportPromptTemplate>;
    if (!parsed || !Array.isArray(parsed.baseModules) || !Array.isArray(parsed.sectionModules)) return fallback;

    const sanitizeCardStyle = (style?: unknown): ReportCardAppearance =>
      normalizeCardAppearance(style as ReportCardAppearance | ReportCardStyleId | undefined);

    const builtinIds = new Set(fallback.sectionModules.filter(item => item.isBuiltin).map(item => item.sectionId));
    const mergedBuiltins = fallback.sectionModules
      .filter(item => item.isBuiltin)
      .map(sec => {
        const stored = parsed.sectionModules?.find(item => item.sectionId === sec.sectionId);
        return stored
          ? {
            ...sec,
            ...stored,
            contentMode: stored.contentMode ?? sec.contentMode,
            contentFormat: (stored.contentMode ?? sec.contentMode) === 'ai'
              ? resolveSectionContentFormat({ ...sec, ...stored })
              : undefined,
            cardStyle: sanitizeCardStyle(stored.cardStyle),
            a4SlotSize: resolveSectionA4SlotSize(sec.sectionKey, stored.a4SlotSize ?? sec.a4SlotSize, stored.contentMode ?? sec.contentMode),
            sectionKey: sec.sectionKey,
            isBuiltin: true,
          }
          : sec;
      });
    const storedCustoms = (parsed.sectionModules ?? [])
      .filter(item => !builtinIds.has(item.sectionId))
      .map(item => ({
        ...item,
        sectionKey: item.sectionKey || item.sectionId,
        contentMode: item.contentMode ?? 'ai',
        cardStyle: sanitizeCardStyle(item.cardStyle),
        previewLayout: item.previewLayout ?? 'numberedList',
        a4SlotSize: resolveSectionA4SlotSize(item.sectionKey || item.sectionId, item.a4SlotSize, item.contentMode ?? 'ai'),
      }));

    return {
      updatedAt: typeof parsed.updatedAt === 'string' && parsed.updatedAt ? parsed.updatedAt : fallback.updatedAt,
      coverStyle: parsed.coverStyle ?? fallback.coverStyle,
      backgroundStyle: isValidReportBackgroundStyleId(parsed.backgroundStyle)
        ? parsed.backgroundStyle
        : fallback.backgroundStyle,
      fiveEducationChartStyle: parsed.fiveEducationChartStyle ?? fallback.fiveEducationChartStyle,
      baseModules: fallback.baseModules.map(base => {
        const stored = parsed.baseModules?.find(item => item.id === base.id);
        return stored?.content ? { ...base, content: stored.content } : base;
      }),
      sectionModules: [...mergedBuiltins, ...storedCustoms],
      subjectDetailModule: parsed.subjectDetailModule
        ? {
          ...fallback.subjectDetailModule,
          detailStyle: parsed.subjectDetailModule.detailStyle ?? fallback.subjectDetailModule.detailStyle,
          includePhysicalFitness: typeof parsed.subjectDetailModule.includePhysicalFitness === 'boolean'
            ? parsed.subjectDetailModule.includePhysicalFitness
            : fallback.subjectDetailModule.includePhysicalFitness,
          content: parsed.subjectDetailModule.content || fallback.subjectDetailModule.content,
        }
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
      syncSchoolPoliciesToSharedBridge(template, readOperationsPromptProfileStore());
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
          .filter(([, v]) => Boolean(v) && v !== ('style4_soft_timeline' as unknown))
          .map(([k, v]) => [k, normalizeCardAppearance(v as ReportCardAppearance | ReportCardStyleId)]),
      ) as Record<string, ReportCardAppearance | undefined>;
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
      syncSchoolPoliciesToSharedBridge(readOperationsPromptTemplate(), store);
    } catch {
      // 忽略浏览器存储异常
    }
  }
  return store;
};
