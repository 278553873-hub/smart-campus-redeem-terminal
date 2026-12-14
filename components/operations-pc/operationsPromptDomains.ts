import {
  bumpPromptVersion,
  GENERAL_PROMPT_PROFILE_ID,
} from './operationsTermReportPrompts';

export type PromptDomainId =
  | 'term-report'
  | 'monthly-report'
  | 'headteacher-assistant'
  | 'principal-assistant'
  | 'student-eval-analysis'
  | 'class-eval-analysis'
  | 'initial-imaging';

export interface PromptDomainMeta {
  id: PromptDomainId;
  name: string;
  shortName: string;
  category: '学生报告' | 'AI 助理' | '日常评价分析';
  description: string;
  /** 是否使用期末报告专属的“板块库 + 动态拼装”工作台 */
  isTermReportEngine?: boolean;
}

export const PROMPT_DOMAINS: readonly PromptDomainMeta[] = [
  {
    id: 'term-report',
    name: '期末报告',
    shortName: '期末报告',
    category: '学生报告',
    description: '学生学期综合素质报告与单学科明细报告，支持板块库外观配置、2档开放范围与按校动态拼装。',
    isTermReportEngine: true,
  },
  {
    id: 'monthly-report',
    name: '月度报告',
    shortName: '月度报告',
    category: '学生报告',
    description: '按自然月汇总学生日常成长记录，输出正向成长反馈、聚焦建议与4字正向标签。',
  },
  {
    id: 'headteacher-assistant',
    name: 'AI 班主任助理',
    shortName: '班主任助理',
    category: 'AI 助理',
    description: '面向班主任的本周行动建议、班主任月报、班级周评分析与日常对话辅导。',
  },
  {
    id: 'principal-assistant',
    name: 'AI 校长助理',
    shortName: '校长助理',
    category: 'AI 助理',
    description: '面向校领导的本周管理建议（同步大屏育人全景）、上月学校复盘与学期综合育人诊断。',
  },
  {
    id: 'student-eval-analysis',
    name: '学生评价分析',
    shortName: '学生评价分析',
    category: '日常评价分析',
    description: '老师语音/拍照/文字录入后的多事件拆分、学生归属识别与五育指标自动匹配。',
  },
  {
    id: 'class-eval-analysis',
    name: '班级评价分析',
    shortName: '班级评价分析',
    category: '日常评价分析',
    description: '班级德育巡查与日常评价录入的多事件拆分、班评指标匹配与扣分/表扬口径判定。',
  },
  {
    id: 'initial-imaging',
    name: '学生初始画像',
    shortName: '学生初成像',
    category: '学生报告',
    description: '新生入校三方观察汇总（家长问卷/学生访谈/教师观察）与五育/三力初始成长画像。',
  },
] as const;

export type GenericPromptDomainId = Exclude<PromptDomainId, 'term-report'>;

export interface DomainPromptModule {
  id: string;
  name: string;
  badge: string;
  summary: string;
  outputFields?: string[];
  /** 全局必跑安全底座不可在学校专属模版中覆写 */
  lockedGlobal?: boolean;
  content: string;
}

export interface DomainPromptProfile {
  id: string;
  name: string;
  description: string;
  isDefault?: boolean;
  updatedAt: string;
  /** moduleId -> 覆写正文；未记录的模块自动继承通用模版 */
  moduleOverrides: Record<string, string | undefined>;
}

export interface GenericDomainPromptState {
  domainId: GenericPromptDomainId;
  version: string;
  updatedAt: string;
  modules: DomainPromptModule[];
  profiles: DomainPromptProfile[];
  /** schoolId -> profileId；未配置即引用通用模版（general） */
  schoolBindings: Record<string, string>;
}

export type GenericPromptDomainStore = Record<GenericPromptDomainId, GenericDomainPromptState>;

const createGeneralProfile = (updatedAt: string, domainName: string): DomainPromptProfile => ({
  id: GENERAL_PROMPT_PROFILE_ID,
  name: '通用模版（平台默认）',
  description: `无特殊需求的学校在「${domainName}」场景默认引用此模版，自动同步平台公版升级。`,
  isDefault: true,
  updatedAt,
  moduleOverrides: {},
});

export const createDefaultGenericPromptDomainStore = (): GenericPromptDomainStore => ({
  'monthly-report': {
    domainId: 'monthly-report',
    version: 'v3.2',
    updatedAt: '2026-12-09 17:10',
    modules: [
      {
        id: 'monthly-base',
        name: '称呼规范与学段自适应（全局底座）',
        badge: '全局必跑 · 不可覆写',
        summary: '统一约束学生去姓称呼、少数民族长姓名保护、禁用性别化标签及小初高语态自适应。',
        lockedGlobal: true,
        content: [
          '# 学生称呼与学段规范（月度报告全局底座）',
          '- 常见 2-4 字汉族姓名可使用去姓昵称；长姓名或含「·」姓名禁止随意截断。',
          '- 严禁使用「他/她/男孩/女孩」等可能误判性别的称呼。',
          '- 按班级类型与入学年份自动推断小/初/高学段并匹配沟通语气。',
        ].join('\n'),
      },
      {
        id: 'monthly-growth',
        name: '正向成长反馈（growth）',
        badge: '核心生成模块',
        summary: '结合本月与上月记录，以亲切口语化的班主任口吻肯定孩子具体行为进步。',
        outputFields: ['growth'],
        content: [
          '# 任务：growth（正向成长反馈）',
          '- 像与家长面对面聊天一样自然温暖，避免教师腔和“令人印象深刻的是”等模板句。',
          '- 严格基于本月真实评价行为展开细节，严禁编造未记录事件。',
        ].join('\n'),
      },
      {
        id: 'monthly-advice',
        name: '聚焦建议与正向标签（advice / positive_traits）',
        badge: '核心生成模块',
        summary: '围绕最值得跟进的 1 项小习惯给出商量口吻的家校建议，并提炼 4 字正向标签。',
        outputFields: ['advice', 'positive_traits'],
        content: [
          '# 任务：advice 与 positive_traits',
          '- 用商量口吻（如“咱们不妨试试…”）聚焦 1 项具体可执行习惯，不给家长制造焦虑。',
          '- `positive_traits` 输出 2～3 个 4 字正向特质标签数组。',
        ].join('\n'),
      },
    ],
    profiles: [
      createGeneralProfile('2026-12-09 17:10', '月度报告'),
      {
        id: 'tpl-monthly-qinghe',
        name: '青禾实验小学月报模版',
        description: '月度成长反馈中强调“每日书香打卡”与“居家整理习惯”，语言更贴近低年级家校共育。',
        updatedAt: '2026-12-09 15:00',
        moduleOverrides: {
          'monthly-growth': [
            '# 任务：growth（青禾实验小学月报定制）',
            '- 保持亲切口语化风格，若本月记录中涉及阅读分享或劳动整理，优先作为亮点展开。',
            '- 篇幅控制在 140～180 字，自然分段，便于家长手机端 30 秒读完。',
          ].join('\n'),
        },
      },
    ],
    schoolBindings: {
      '1053': 'tpl-monthly-qinghe',
    },
  },

  'headteacher-assistant': {
    domainId: 'headteacher-assistant',
    version: 'v2.4',
    updatedAt: '2026-12-09 19:20',
    modules: [
      {
        id: 'ht-boundary',
        name: '数据边界与口径铁律（全局底座）',
        badge: '全局必跑 · 不可覆写',
        summary: '严禁跨周臆测、严禁贴“问题学生/后进生”标签、严格区分评价次数与成长记录条数。',
        lockedGlobal: true,
        content: [
          '# 数据边界与安全规则（班主任助理全局底座）',
          '- 只分析所给周期内的真实记录，不得跨周假设或虚构因果。',
          '- 严格区分「评价次数」（一次多人计 1 次）与「成长记录条数」（1 人 1 条）。',
          '- 禁止推断学生人格、家庭教育或医学诊断，不得使用负面定性标签。',
        ].join('\n'),
      },
      {
        id: 'ht-weekly',
        name: '本周行动建议（班主任周报）',
        badge: '每周定时任务',
        summary: '输出四个固定模块：本周重点行动、需要关注的学生、班级信号、评价视角。',
        outputFields: ['items[].title', 'items[].item_title', 'items[].content', 'items[].evidence'],
        content: [
          '# 任务：班主任本周行动建议',
          '- 固定输出 4 个模块：本周重点行动（1-3条）、需要关注的学生（1-3条）、班级信号（1-2条）、评价视角（1-4条）。',
          '- 具体动作写清对象、做法与观察目标，不说“加强教育”等空话。',
        ].join('\n'),
      },
      {
        id: 'ht-monthly',
        name: '班主任月度复盘',
        badge: '每月复盘任务',
        summary: '按自然月梳理班级学风亮点、高频关注点与下月班会主题建议。',
        outputFields: ['summary', 'highlights', 'focusAreas', 'classMeetingIdeas'],
        content: [
          '# 任务：班主任月度班级复盘',
          '- 总结本月班级正向机制与高频待改进场景，提供 1～2 个可落地的主题班会切入点。',
        ].join('\n'),
      },
      {
        id: 'ht-chat',
        name: '助理问答与典型事件辅助',
        badge: '实时对话能力',
        summary: '围绕单生或单班具体教育情境提供温和、有实操步骤的沟通话术与处理建议。',
        content: [
          '# 任务：AI 班主任助理实时问答',
          '- 结合老师描述的具体场景，先共情拆解可能原因，再给出 2～3 步可当场执行的沟通话术。',
        ].join('\n'),
      },
    ],
    profiles: [
      createGeneralProfile('2026-12-09 19:20', 'AI 班主任助理'),
      {
        id: 'tpl-ht-mingyuan',
        name: '明远集团班主任助理模版',
        description: '周报行动建议默认结合集团“晨会 5 分钟微习惯”机制给出动作落点。',
        updatedAt: '2026-12-08 11:30',
        moduleOverrides: {
          'ht-weekly': [
            '# 任务：班主任本周行动建议（明远教育集团定制）',
            '- 保持四模块固定结构；「本周重点行动」优先结合本校“晨会 5 分钟微习惯”或午间值日交接场景给出落地动作。',
            '- 面向班主任语气务实简洁，单条正文不超过 110 字。',
          ].join('\n'),
        },
      },
    ],
    schoolBindings: {
      '1051': 'tpl-ht-mingyuan',
      '1050': 'tpl-ht-mingyuan',
    },
  },

  'principal-assistant': {
    domainId: 'principal-assistant',
    version: 'v2.1',
    updatedAt: '2026-12-09 18:00',
    modules: [
      {
        id: 'pr-boundary',
        name: '全校统筹口径与单周边界（全局底座）',
        badge: '全局必跑 · 不可覆写',
        summary: '面向校领导统筹视角，禁止由少量班级推断全校普遍存在，严禁假设跨周历史提升。',
        lockedGlobal: true,
        content: [
          '# 校长助理口径与边界（全局底座）',
          '- 以全校育人重点、年级间特点与学校统筹安排组织洞察，不写单班琐碎操作指南。',
          '- 仅分析本报告周期真实记录，禁止编造跨周环比、持续改善或措施采纳成效。',
        ].join('\n'),
      },
      {
        id: 'pr-weekly',
        name: '本周管理建议（同步大屏育人全景）',
        badge: '手机 + 大屏共用',
        summary: '同一次生成育人亮点（最多 3 条）与改进重点及学校统筹建议，手机端与学校驾驶舱共用。',
        outputFields: ['highlights', 'focus', 'actions'],
        content: [
          '# 任务：校长助理本周管理建议',
          '- 育人亮点最多 3 条（每条标题 ≤22 字、正文 ≤80 字），不附建议，使用老师一眼看懂的自然表达。',
          '- 改进重点明确牵头部门、推进年级/学科范围、有效时限与可观察目标。',
        ].join('\n'),
      },
      {
        id: 'pr-monthly',
        name: '上月学校复盘',
        badge: '月度校级复盘',
        summary: '按月汇总全校五育分布、年级均衡度与德育推进建议。',
        outputFields: ['monthlySummary', 'gradeHighlights', 'nextMonthPlan'],
        content: [
          '# 任务：校长助理上月学校复盘',
          '- 概括全校各年级五育表现差异，指出下月德育处与年级组可协同推进的 2 项重点。',
        ].join('\n'),
      },
      {
        id: 'pr-term',
        name: '学期学校 AI 综合育人诊断',
        badge: '学期校级报告',
        summary: '面向校委会输出学期级五育育人全景诊断与下学期校本评价优化建议。',
        outputFields: ['executiveSummary', 'fiveEducationDiagnosis', 'strategicRecommendations'],
        content: [
          '# 任务：学期学校综合育人诊断报告',
          '- 从德智体美劳五育覆盖结构、教师评价参与特征与特色亮点三方面输出校级诊断结论。',
        ].join('\n'),
      },
    ],
    profiles: [
      createGeneralProfile('2026-12-09 18:00', 'AI 校长助理'),
    ],
    schoolBindings: {},
  },

  'student-eval-analysis': {
    domainId: 'student-eval-analysis',
    version: 'v4.3',
    updatedAt: '2026-12-10 09:50',
    modules: [
      {
        id: 'stu-eval-split',
        name: '日常语音/图文多事件拆分',
        badge: '核心解析步骤',
        summary: '将老师一段口语评价精准拆分为若干独立正向/待改进行为事件，避免漏拆或误拆。',
        outputFields: ['events[].behavior', 'events[].polarity'],
        content: [
          '# Step 1：学生日常评价多事件拆分',
          '- 一句话同时表扬与提醒不同行为时，拆分为独立事件并分别标注正向/待改进方向。',
          '- 保留老师原始语境中的具体行为细节，不得脑补未提及的违规或表扬。',
        ].join('\n'),
      },
      {
        id: 'stu-eval-match',
        name: '学生归属与五育指标匹配',
        badge: '核心解析步骤',
        summary: '按学校当前启用的三级评价指标树，为每条事件匹配最贴切的指标与建议分值。',
        outputFields: ['events[].studentIds', 'events[].indicatorId', 'events[].score'],
        content: [
          '# Step 2：学生归属与指标匹配',
          '- 仅从当前班级学生名单中匹配对象，识别“全班/第X组/某几位同学”等群体指向。',
          '- 严格从本校启用指标树中选择最精准的三级指标，无匹配项时归入对应一级通用项。',
        ].join('\n'),
      },
    ],
    profiles: [
      createGeneralProfile('2026-12-10 09:50', '学生评价分析'),
      {
        id: 'tpl-stu-eval-qinghe',
        name: '青禾实验小学细粒度指标匹配模版',
        description: '针对青禾“书香阅读/阳光运动”特色三级指标优化关键词映射权重，减少归入兜底项。',
        updatedAt: '2026-12-09 14:20',
        moduleOverrides: {
          'stu-eval-match': [
            '# Step 2：学生归属与指标匹配（青禾实验小学定制）',
            '- 出现“绘本分享/朗读流畅/读书笔记”优先匹配「求知 → 书香阅读」三级指标。',
            '- 出现“跳绳打卡/课间操领操/主动拉伸”优先匹配「向阳 → 阳光运动」三级指标。',
          ].join('\n'),
        },
      },
    ],
    schoolBindings: {
      '1053': 'tpl-stu-eval-qinghe',
    },
  },

  'class-eval-analysis': {
    domainId: 'class-eval-analysis',
    version: 'v2.6',
    updatedAt: '2026-12-08 16:40',
    modules: [
      {
        id: 'cls-eval-split',
        name: '班级巡查事件拆分与对象识别',
        badge: '核心解析步骤',
        summary: '从值周教师/德育巡查语音或拍照记录中识别目标班级与独立考核事项。',
        outputFields: ['events[].classId', 'events[].behavior', 'events[].polarity'],
        content: [
          '# Step 1：班级评价巡查事件拆分',
          '- 精准识别年级与班级编号（如“三2班”→“三年级2班”），多班同时播报时拆分为独立记录。',
          '- 区分常规表扬与待改进扣分项，保留巡查时段与地点线索（如早读、眼保健操、卫生区）。',
        ].join('\n'),
      },
      {
        id: 'cls-eval-indicator',
        name: '德育考核三级指标与扣分口径',
        badge: '核心解析步骤',
        summary: '按学校德育考核体系匹配一级/二级/三级指标与标准加扣分值。',
        outputFields: ['events[].indicatorId', 'events[].deltaScore'],
        content: [
          '# Step 2：德育考核指标与分值映射',
          '- 严格按照学校班评指标分值区间输出建议加扣分，不得超出单项上限。',
          '- 同一事件只计一次评价发起，确保德育驾驶舱“评价次数”统计口径准确。',
        ].join('\n'),
      },
    ],
    profiles: [
      createGeneralProfile('2026-12-08 16:40', '班级评价分析'),
    ],
    schoolBindings: {},
  },

  'initial-imaging': {
    domainId: 'initial-imaging',
    version: 'v2.0',
    updatedAt: '2026-12-07 15:00',
    modules: [
      {
        id: 'init-matrix',
        name: '三方基础信息对照汇总',
        badge: '校本工具模块',
        summary: '汇总家长问卷、学生访谈与教师观察，输出 5 个基础观察维度的初步判断。',
        outputFields: ['observations[]'],
        content: [
          '# 模块：三方基础信息对照',
          '- 客观并列家长、学生、教师三方原话线索，初步判断保持温和中立，不下医学或贴标签式结论。',
        ].join('\n'),
      },
      {
        id: 'init-portrait',
        name: '成像卡、五育三力与光芒图初始方向',
        badge: '校本工具模块',
        summary: '提炼三方原声引语、五育初印象、三力小萌芽与交汇建议假设。',
        outputFields: ['voices', 'fiveEducations', 'threeCapabilities', 'lightDirection', 'watchList', 'message'],
        content: [
          '# 模块：初始画像与成像寄语',
          '- 交汇建议明确标注为“待验证的假设”；待观察区记录信息不一致点，不做负面定性。',
        ].join('\n'),
      },
    ],
    profiles: [
      createGeneralProfile('2026-12-07 15:00', '学生初始画像'),
    ],
    schoolBindings: {},
  },
});

export const getDomainAssignedProfile = (
  domainState: GenericDomainPromptState,
  schoolId: string,
): DomainPromptProfile => {
  const assignedId = domainState.schoolBindings[schoolId] ?? GENERAL_PROMPT_PROFILE_ID;
  return (
    domainState.profiles.find(item => item.id === assignedId)
    ?? domainState.profiles.find(item => item.id === GENERAL_PROMPT_PROFILE_ID)
    ?? domainState.profiles[0]
  );
};

export const countDomainProfileOverrides = (profile: DomainPromptProfile): number =>
  Object.values(profile.moduleOverrides ?? {}).filter(val => Boolean(val?.trim())).length;

export const listSchoolsUsingDomainProfile = <T extends { id: string }>(
  domainState: GenericDomainPromptState,
  profileId: string,
  allSchools: readonly T[],
): T[] => allSchools.filter(school => getDomainAssignedProfile(domainState, school.id).id === profileId);

export const assignSchoolsToDomainProfile = (
  domainState: GenericDomainPromptState,
  profileId: string,
  targetSchoolIds: readonly string[],
): GenericDomainPromptState => {
  const nextBindings = { ...domainState.schoolBindings };
  if (profileId !== GENERAL_PROMPT_PROFILE_ID) {
    Object.keys(nextBindings).forEach(schoolId => {
      if (nextBindings[schoolId] === profileId && !targetSchoolIds.includes(schoolId)) {
        delete nextBindings[schoolId];
      }
    });
  }
  targetSchoolIds.forEach(schoolId => {
    if (profileId === GENERAL_PROMPT_PROFILE_ID) delete nextBindings[schoolId];
    else nextBindings[schoolId] = profileId;
  });
  return { ...domainState, schoolBindings: nextBindings };
};

export const setSchoolAssignedDomainProfile = (
  domainState: GenericDomainPromptState,
  schoolId: string,
  profileId: string,
): GenericDomainPromptState => {
  const nextBindings = { ...domainState.schoolBindings };
  if (profileId === GENERAL_PROMPT_PROFILE_ID) delete nextBindings[schoolId];
  else nextBindings[schoolId] = profileId;
  return { ...domainState, schoolBindings: nextBindings };
};

export const bumpDomainVersion = (version: string): string => bumpPromptVersion(version);

const GENERIC_DOMAINS_STORAGE_KEY = 'ops_all_prompt_domains_v1';

export const readGenericPromptDomainStore = (): GenericPromptDomainStore => {
  const fallback = createDefaultGenericPromptDomainStore();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(GENERIC_DOMAINS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<GenericPromptDomainStore>;
    const merged = { ...fallback };
    (Object.keys(fallback) as GenericPromptDomainId[]).forEach(key => {
      const stored = parsed?.[key];
      if (!stored || !Array.isArray(stored.modules) || !Array.isArray(stored.profiles)) return;
      const hasGeneral = stored.profiles.some(item => item.id === GENERAL_PROMPT_PROFILE_ID);
      merged[key] = {
        ...fallback[key],
        ...stored,
        profiles: hasGeneral ? stored.profiles : [fallback[key].profiles[0], ...stored.profiles],
        schoolBindings: stored.schoolBindings ?? {},
      };
    });
    return merged;
  } catch {
    return fallback;
  }
};

export const saveGenericPromptDomainStore = (store: GenericPromptDomainStore): GenericPromptDomainStore => {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(GENERIC_DOMAINS_STORAGE_KEY, JSON.stringify(store));
    } catch {
      // 忽略浏览器存储异常
    }
  }
  return store;
};
