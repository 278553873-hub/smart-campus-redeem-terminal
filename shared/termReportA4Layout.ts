import {
  groupTermReportModulesByCategory,
  type TermReportCategoryId,
} from './termReportStructure';

/**
 * 期末报告 A4 打印篇幅档位（横跨整行版心宽度，不跨模块左右拼栏）：
 * - third：精简档（占 1/3 页）
 * - half：标准档（占 1/2 页）
 * - full：深度档 / 大画幅（占 1 整页）
 */
export type TermReportA4SlotSize = 'third' | 'half' | 'full';

/** A4 统一排版标准常量（全本锁定标准正文字号 13pt，严禁为塞字乱缩字号） */
export const TERM_REPORT_A4_TYPOGRAPHY = {
  /** 正文统一基准字号（磅，小四偏大 13pt，兼顾纸质阅读舒适度与版面容量） */
  bodyFontSizePt: 13,
  /** 舒适默认行距 */
  comfortableLineHeight: 1.68,
  /** 轻微溢出时允许收敛的最小行距（不动字号，仅微收行距与内边距） */
  compactLineHeight: 1.46,
  /** 学科明细报告每页最多学科数（每科固定占 0.5 页，留足安全冗余，不做 2×2 四科网格） */
  subjectDetailPerPage: 2,
} as const;

export interface TermReportA4SlotMeta {
  value: TermReportA4SlotSize;
  label: string;
  shortLabel: string;
  /** 以 6 格为一整页的整数权重，避免浮点精度误差（2=1/3页，3=1/2页，6=整页） */
  gridUnits: 2 | 3 | 6;
  /** 占一整页比例 */
  pageRatio: number;
  /** 界面展示给运营的提示词建议字数范围（预留 60~80 字安全缓冲垫） */
  recommendedChars: string;
  /** 统一 10.5pt 字号 + 行距微调后可无感承接的安全上限字数 */
  safeMaxChars: number;
}

export const TERM_REPORT_A4_GRID_UNITS_PER_PAGE = 6;

export const TERM_REPORT_A4_SLOT_OPTIONS: readonly TermReportA4SlotMeta[] = [
  {
    value: 'third',
    label: '精简档（占 1/3 页 · 建议 90～140 字）',
    shortLabel: '1/3 页',
    gridUnits: 2,
    pageRatio: 1 / 3,
    recommendedChars: '90～140 字',
    safeMaxChars: 180,
  },
  {
    value: 'half',
    label: '标准档（占 1/2 页 · 建议 150～240 字）',
    shortLabel: '1/2 页',
    gridUnits: 3,
    pageRatio: 0.5,
    recommendedChars: '150～240 字',
    safeMaxChars: 320,
  },
  {
    value: 'full',
    label: '深度档（占 1 整页 · 建议 320～500 字）',
    shortLabel: '1 整页',
    gridUnits: 6,
    pageRatio: 1,
    recommendedChars: '320～500 字',
    safeMaxChars: 650,
  },
] as const;

export const getA4SlotMeta = (slotSize: TermReportA4SlotSize = 'half'): TermReportA4SlotMeta =>
  TERM_REPORT_A4_SLOT_OPTIONS.find(item => item.value === slotSize) ?? TERM_REPORT_A4_SLOT_OPTIONS[1];

export interface TermReportSectionA4Spec {
  sectionId: string;
  defaultSlotSize: TermReportA4SlotSize;
  /** 允许运营/模版配置的档位集合；长度为 1 表示固定版面规格 */
  allowedSlotSizes: readonly TermReportA4SlotSize[];
  /** A4 打印规则说明（运营后台和预览展示用） */
  printRuleSummary: string;
  /** 极小概率超长/超量时的溢出兜底策略 */
  overflowRule: string;
  /** 无数据或未填写时的纸面空态策略 */
  emptyStateRule: string;
}

/**
 * 期末报告全模块 A4 打印占位与内容约束总表：
 * - 封面：独立占第 1 页
 * - 开篇导语：固定占 1 整页扉页
 * - 五育发展画像、学科汇总、家长/学生留言及文字类板块均支持运营自行调整篇幅档位
 * - 家长留言与学生留言按顺序自然排页，可落在不同页，不做强制同页处理
 * - 学科明细报告：独立起页、每页最多 2 科（每科 1/2 页，不做 2×2 四科网格），导出时用户自选
 */
export const BUILTIN_TERM_REPORT_A4_SPECS: Readonly<Record<string, TermReportSectionA4Spec>> = {
  reportCover: {
    sectionId: 'reportCover',
    defaultSlotSize: 'full',
    allowedSlotSizes: ['full'],
    printRuleSummary: '独立占第 1 页整页（A4 满幅封面）',
    overflowRule: '固定元素结构，不溢出',
    emptyStateRule: '使用默认年级插画与素养标签',
  },
  openingPreface: {
    sectionId: 'openingPreface',
    defaultSlotSize: 'full',
    allowedSlotSizes: ['full'],
    printRuleSummary: '固定占 1 整页（紧跟封面作为独立扉页展示，不与后续数据板块混排）',
    overflowRule: '不动字号，微收行距；极端超长句末省略',
    emptyStateRule: '未配置文案时不展示',
  },
  fiveEducationRadar: {
    sectionId: 'fiveEducationRadar',
    defaultSlotSize: 'half',
    allowedSlotSizes: ['third', 'half', 'full'],
    printRuleSummary: '默认占 1/2 页（仅展示学期结束与学期开始对比，不展示班级对比与具体分值），可自行调整篇幅',
    overflowRule: '定高图表容器，不溢出',
    emptyStateRule: '展示默认五育基准维度',
  },
  subjectGradeDistribution: {
    sectionId: 'subjectGradeDistribution',
    defaultSlotSize: 'half',
    allowedSlotSizes: ['third', 'half', 'full'],
    printRuleSummary: '成绩汇总表默认占 1/2 页（多列横排表格，稳妥兼容至 10 科），可自行调整篇幅',
    overflowRule: '按年级学科数定容表格，同年级一致',
    emptyStateRule: '未录入成绩时不展示',
  },
  highlightMoments: {
    sectionId: 'highlightMoments',
    defaultSlotSize: 'full',
    allowedSlotSizes: ['half', 'full'],
    printRuleSummary: '默认占 1 整页大画幅（兼容 1～6 条，条数少自动放大卡片铺满美感）',
    overflowRule: '少部分超出上限（6 条）时精选展示并提示电子版查看全部',
    emptyStateRule: '无高光记录时展示温和成长留白卡片',
  },
  fiveAbilitiesAnalysis: {
    sectionId: 'fiveAbilitiesAnalysis',
    defaultSlotSize: 'half',
    allowedSlotSizes: ['half', 'full'],
    printRuleSummary: '默认占 1/2 页（5 维紧凑双列卡片），提示词偏长时可切至 1 整页',
    overflowRule: '不动字号，微收行距；极端超长句末省略',
    emptyStateRule: '由 AI 按数据生成基础五力评价',
  },
  overallEvaluation: {
    sectionId: 'overallEvaluation',
    defaultSlotSize: 'half',
    allowedSlotSizes: ['third', 'half', 'full'],
    printRuleSummary: '默认占 1/2 页（建议 150～240 字），可随学校提示词切至 1/3 页或 1 整页',
    overflowRule: '同页微借留白 + 微收行距；极端超长（<1%）句末省略并提示查看电子版',
    emptyStateRule: '由 AI 结合成长记录生成正向寄语',
  },
  growthSuggestions: {
    sectionId: 'growthSuggestions',
    defaultSlotSize: 'half',
    allowedSlotSizes: ['third', 'half', 'full'],
    printRuleSummary: '默认占 1/2 页（建议 150～240 字），可随学校提示词切至 1/3 页或 1 整页',
    overflowRule: '同页微借留白 + 微收行距；极端超长（<1%）句末省略',
    emptyStateRule: '由 AI 结合成长记录生成阶段建议',
  },
  parentChildActivityGuide: {
    sectionId: 'parentChildActivityGuide',
    defaultSlotSize: 'half',
    allowedSlotSizes: ['third', 'half', 'full'],
    printRuleSummary: '默认占 1/2 页（建议 150～240 字），可随学校提示词切至 1/3 页或 1 整页',
    overflowRule: '同页微借留白 + 微收行距；极端超长（<1%）句末省略',
    emptyStateRule: '由 AI 结合成长记录生成共育活动建议',
  },
  parentMessage: {
    sectionId: 'parentMessage',
    defaultSlotSize: 'half',
    allowedSlotSizes: ['third', 'half', 'full'],
    printRuleSummary: '默认占 1/2 页，可自行调整篇幅；按顺序自然排页，可与学生留言跨页，语音直接展示文字',
    overflowRule: '半页可从容容纳 250～350 字；极端超长句末省略并提示查看电子版',
    emptyStateRule: '未填写时自动渲染宽松手写横线',
  },
  studentMessage: {
    sectionId: 'studentMessage',
    defaultSlotSize: 'half',
    allowedSlotSizes: ['third', 'half', 'full'],
    printRuleSummary: '默认占 1/2 页，可自行调整篇幅；按顺序自然排页，可与家长留言跨页，语音直接展示文字',
    overflowRule: '半页可从容容纳 250～350 字；极端超长句末省略并提示查看电子版',
    emptyStateRule: '未填写时自动渲染宽松手写横线',
  },
  subjectDetailedReport: {
    sectionId: 'subjectDetailedReport',
    defaultSlotSize: 'half',
    allowedSlotSizes: ['half'],
    printRuleSummary: '独立另起新页，每科固定占 1/2 页（每页最多 2 科，留足安全冗余）；导出时由用户自选是否包含',
    overflowRule: '每科为不可拆分原子卡片，绝不跨页劈断；同年级科目数一致因此页数完全一致',
    emptyStateRule: '仅在学校开启「含学科明细报告」且导出勾选时附加',
  },
};

export const getTermReportSectionA4Spec = (
  sectionId: string,
  contentMode?: 'ai' | 'fixedText' | 'userInput' | 'systemData',
): TermReportSectionA4Spec => {
  const builtin = BUILTIN_TERM_REPORT_A4_SPECS[sectionId];
  if (builtin) return builtin;
  if (contentMode === 'userInput') {
    return {
      sectionId,
      defaultSlotSize: 'half',
      allowedSlotSizes: ['third', 'half', 'full'],
      printRuleSummary: '默认占 1/2 页，可自行调整篇幅；未填展示手写横线，语音直接展示文字',
      overflowRule: '极端超长句末省略',
      emptyStateRule: '渲染宽松手写横线区',
    };
  }
  if (contentMode === 'systemData') {
    return {
      sectionId,
      defaultSlotSize: 'half',
      allowedSlotSizes: ['third', 'half', 'full'],
      printRuleSummary: '系统数据板块，默认占 1/2 页，可自行调整为 1/3 页、1/2 页或 1 整页',
      overflowRule: '条数过多时按权重精选并提示电子版查看全部',
      emptyStateRule: '无数据时展示引导占位',
    };
  }
  return {
    sectionId,
    defaultSlotSize: 'half',
    allowedSlotSizes: ['third', 'half', 'full'],
    printRuleSummary: '默认占 1/2 页，可随提示词或固定文案长度调整为 1/3 页或 1 整页',
    overflowRule: '不动字号，同页借留白 + 微收行距；极端超长句末省略',
    emptyStateRule: '无内容时不渲染或展示默认文案',
  };
};

export const resolveSectionA4SlotSize = (
  sectionId: string,
  configured?: TermReportA4SlotSize | null,
  contentMode?: 'ai' | 'fixedText' | 'userInput' | 'systemData',
): TermReportA4SlotSize => {
  const spec = getTermReportSectionA4Spec(sectionId, contentMode);
  if (configured && spec.allowedSlotSizes.includes(configured)) {
    return configured;
  }
  return spec.defaultSlotSize;
};

export interface A4PlanInputSection {
  id: string;
  name: string;
  category: TermReportCategoryId | 'cover';
  enabled: boolean;
  a4SlotSize?: TermReportA4SlotSize;
  contentMode?: 'ai' | 'fixedText' | 'userInput' | 'systemData';
}

export interface A4PlannedBlock {
  kind: 'cover' | 'section' | 'subjectDetail';
  id: string;
  title: string;
  categoryTitle?: string;
  slotSize: TermReportA4SlotSize;
  gridUnits: 2 | 3 | 6;
  /** 仅学科明细块携带学科名称 */
  subjectName?: string;
}

export interface A4PlannedPage {
  pageNumber: number;
  kind: 'cover' | 'content' | 'subjectDetail';
  blocks: A4PlannedBlock[];
  usedGridUnits: number;
}

export interface TermReportA4LayoutPlan {
  pages: A4PlannedPage[];
  basePageCount: number;
  subjectDetailPageCount: number;
  totalPageCount: number;
  subjectCount: number;
  includeSubjectDetail: boolean;
  includeCover: boolean;
}

export interface PlanTermReportA4PagesInput {
  sections: readonly A4PlanInputSection[];
  categoryOrder?: readonly TermReportCategoryId[] | null;
  categoryTitles?: Partial<Record<TermReportCategoryId, string>>;
  /** 是否在本次 A4 排版/导出中包含「封面」（默认 true；取消封面时首页直接从正文板块起排，并由渲染器在首页顶部展示学生姓名与班级） */
  includeCover?: boolean;
  /** 是否在本次 A4 排版/导出中包含「学科明细报告」独立附页 */
  includeSubjectDetail?: boolean;
  /** 本年级学科明细列表（如 ['语文', '数学', ...]）；用于按每页 2 科准确排页 */
  subjectNames?: readonly string[];
  /** 当未传 subjectNames 时，按科目数自动生成占位名称（默认 6 科） */
  subjectCount?: number;
}

const DEFAULT_SUBJECT_NAMES = ['语文', '数学', '英语', '体育与健康', '道德与法治', '科学'] as const;

/**
 * 期末报告 A4 自动拼页引擎（纯函数）：
 * 1. 第 1 页固定为封面；
 * 2. 正文板块按分类顺序与板块顺序依次装箱，每个板块为不可拆分的原子块，绝不跨页截断；
 * 3. 学科明细报告仅在勾选时独立另起新页，严格每页最多 2 科（单科 1/2 页），同年级页数 100% 一致；
 * 4. 本期不做奇数页智能封底兜底。
 */
export const planTermReportA4Pages = (input: PlanTermReportA4PagesInput): TermReportA4LayoutPlan => {
  const includeCover = input.includeCover !== false;
  const pages: A4PlannedPage[] = includeCover
    ? [
        {
          pageNumber: 1,
          kind: 'cover',
          usedGridUnits: TERM_REPORT_A4_GRID_UNITS_PER_PAGE,
          blocks: [
            {
              kind: 'cover',
              id: 'reportCover',
              title: '成长档案封面',
              slotSize: 'full',
              gridUnits: 6,
            },
          ],
        },
      ]
    : [];

  // 开篇导语等归属于 cover 分类的启用板块紧跟封面之后进入正文第一页
  const coverExtraSections = input.sections.filter(sec => sec.enabled && sec.category === 'cover');
  const categorizedInput = input.sections.filter(
    (sec): sec is A4PlanInputSection & { category: TermReportCategoryId } => sec.category !== 'cover',
  );

  const orderedSections: Array<{
    section: A4PlanInputSection;
    categoryTitle: string;
  }> = [
    ...coverExtraSections.map(section => ({ section, categoryTitle: '开篇寄语' })),
  ];

  const grouped = groupTermReportModulesByCategory(categorizedInput, input.categoryOrder);
  for (const group of grouped) {
    const displayCategoryTitle = input.categoryTitles?.[group.category.id]?.trim() || group.category.title;
    for (const sec of group.modules) {
      if (!sec.enabled) continue;
      orderedSections.push({ section: sec, categoryTitle: displayCategoryTitle });
    }
  }

  let currentPage: A4PlannedPage | null = null;
  for (const { section, categoryTitle } of orderedSections) {
    const slotSize = resolveSectionA4SlotSize(section.id, section.a4SlotSize, section.contentMode);
    const meta = getA4SlotMeta(slotSize);

    if (
      !currentPage
      || currentPage.usedGridUnits + meta.gridUnits > TERM_REPORT_A4_GRID_UNITS_PER_PAGE
    ) {
      currentPage = {
        pageNumber: pages.length + 1,
        kind: 'content',
        usedGridUnits: 0,
        blocks: [],
      };
      pages.push(currentPage);
    }

    currentPage.blocks.push({
      kind: 'section',
      id: section.id,
      title: section.name,
      categoryTitle,
      slotSize,
      gridUnits: meta.gridUnits,
    });
    currentPage.usedGridUnits += meta.gridUnits;
  }

  const basePageCount = pages.length;

  const resolvedSubjects: string[] = input.subjectNames && input.subjectNames.length > 0
    ? [...input.subjectNames]
    : Array.from(
        { length: Math.max(0, input.subjectCount ?? DEFAULT_SUBJECT_NAMES.length) },
        (_, idx) => DEFAULT_SUBJECT_NAMES[idx] ?? `学科${idx + 1}`,
      );

  const includeSubjectDetail = Boolean(input.includeSubjectDetail && resolvedSubjects.length > 0);
  let subjectDetailPageCount = 0;

  if (includeSubjectDetail) {
    const perPage = TERM_REPORT_A4_TYPOGRAPHY.subjectDetailPerPage;
    for (let i = 0; i < resolvedSubjects.length; i += perPage) {
      const slice = resolvedSubjects.slice(i, i + perPage);
      const detailBlocks: A4PlannedBlock[] = slice.map((subjectName, idx) => ({
        kind: 'subjectDetail',
        id: `subjectDetail_${i + idx}_${subjectName}`,
        title: `${subjectName} · 学科明细报告`,
        categoryTitle: '学科明细附页',
        slotSize: 'half',
        gridUnits: 3,
        subjectName,
      }));
      pages.push({
        pageNumber: pages.length + 1,
        kind: 'subjectDetail',
        usedGridUnits: detailBlocks.reduce((sum, block) => sum + block.gridUnits, 0),
        blocks: detailBlocks,
      });
      subjectDetailPageCount += 1;
    }
  }

  return {
    pages,
    basePageCount,
    subjectDetailPageCount,
    totalPageCount: pages.length,
    subjectCount: resolvedSubjects.length,
    includeSubjectDetail,
    includeCover,
  };
};

/** 仅按学科数快速计算学科明细附页页数（每页最多 2 科） */
export const calculateSubjectDetailA4PageCount = (subjectCount: number): number => {
  if (subjectCount <= 0) return 0;
  return Math.ceil(subjectCount / TERM_REPORT_A4_TYPOGRAPHY.subjectDetailPerPage);
};

export const A4_EXPORT_COVER_ITEM_ID = 'reportCover';
export const A4_EXPORT_SUBJECT_DETAIL_ITEM_ID = '__subjectDetail__';

export interface A4ExportSelectableItem {
  id: string;
  kind: 'cover' | 'section' | 'subjectDetail';
  title: string;
  pageBadge: string;
  defaultChecked: boolean;
}

export interface BuildA4ExportSelectableItemsInput {
  sections: readonly A4PlanInputSection[];
  categoryOrder?: readonly TermReportCategoryId[] | null;
  supportsSubjectDetail?: boolean;
  subjectCount?: number;
}

/**
 * 构建 A4 导出可选板块清单（学校 PC 端与微信小程序端共用唯一口径）：
 * 1. 第 1 项为「封面」（1 页，默认勾选，允许取消以节省打印成本）；
 * 2. 中间按报告配置顺序展示当前学校已启用的正文板块（标注 1 页 / 1/2 页 / 1/3 页，默认全选）；
 * 3. 若当前报告支持学科明细，最后一项展示「学科明细报告」（+N 页，默认不勾选）。
 */
export const buildA4ExportSelectableItems = (
  input: BuildA4ExportSelectableItemsInput,
): A4ExportSelectableItem[] => {
  const items: A4ExportSelectableItem[] = [
    {
      id: A4_EXPORT_COVER_ITEM_ID,
      kind: 'cover',
      title: '封面',
      pageBadge: '1 页',
      defaultChecked: true,
    },
  ];

  const coverExtraSections = input.sections.filter(sec => sec.enabled && sec.category === 'cover');
  const categorizedInput = input.sections.filter(
    (sec): sec is A4PlanInputSection & { category: TermReportCategoryId } => sec.category !== 'cover',
  );
  const grouped = groupTermReportModulesByCategory(categorizedInput, input.categoryOrder);

  const orderedEnabledSections: A4PlanInputSection[] = [
    ...coverExtraSections,
    ...grouped.flatMap(group => group.modules.filter(sec => sec.enabled)),
  ];

  for (const sec of orderedEnabledSections) {
    const slotSize = resolveSectionA4SlotSize(sec.id, sec.a4SlotSize, sec.contentMode);
    const pageBadge = slotSize === 'full' ? '1 页' : slotSize === 'third' ? '1/3 页' : '1/2 页';
    items.push({
      id: sec.id,
      kind: 'section',
      title: sec.name,
      pageBadge,
      defaultChecked: true,
    });
  }

  if (input.supportsSubjectDetail) {
    const extraPages = calculateSubjectDetailA4PageCount(
      input.subjectCount ?? DEFAULT_SUBJECT_NAMES.length,
    );
    if (extraPages > 0) {
      items.push({
        id: A4_EXPORT_SUBJECT_DETAIL_ITEM_ID,
        kind: 'subjectDetail',
        title: '学科明细报告',
        pageBadge: `+${extraPages} 页`,
        defaultChecked: false,
      });
    }
  }

  return items;
};

export const getDefaultA4ExportSelectedIds = (
  items: readonly A4ExportSelectableItem[],
): string[] => items.filter(item => item.defaultChecked).map(item => item.id);

export const applyA4ExportSelection = <TSection extends A4PlanInputSection>(
  sections: readonly TSection[],
  selectedIds: ReadonlySet<string> | readonly string[],
  supportsSubjectDetail = false,
): {
  includeCover: boolean;
  includeSubjectDetail: boolean;
  filteredSections: TSection[];
} => {
  const idSet = selectedIds instanceof Set ? selectedIds : new Set(selectedIds);
  return {
    includeCover: idSet.has(A4_EXPORT_COVER_ITEM_ID),
    includeSubjectDetail: Boolean(
      supportsSubjectDetail && idSet.has(A4_EXPORT_SUBJECT_DETAIL_ITEM_ID),
    ),
    filteredSections: sections.filter(sec => sec.enabled && idSet.has(sec.id)),
  };
};
