import type { Student } from '../../../types';
import { ASSETS } from '../../../assets/images';
import { parsePrimaryGrade, type PhysicalMetricId } from './physicalHealthStandards';
import { CAOTANG_PARENT_BONUS_SAMPLE_PHOTOS } from './caotangParentBonusSamples';

export type CustomFootprintGradeLevel = '优' | '良' | '合格' | '待合格';
export type CustomFootprintGradeTone = 'excellent' | 'good' | 'pass' | 'pending' | 'neutral';

export interface CustomFootprintDimensionItem {
  id: string;
  label: string;
  /** 基础获星数（0–5，不含家长加星） */
  baseStars: number;
  /** 该维度是否为家长上传加星的目标维度 */
  supportsParentBonus?: boolean;
  /** 演示态默认是否已获得家长加 1 星 */
  defaultParentBonusApplied?: boolean;
}

export interface CustomFootprintParentBonusRule {
  /** 家长上传加星的目标维度 id */
  targetDimensionId: string;
  /** 规则说明（对应学校文档“家长记录”列） */
  ruleText: string;
  /** 家长上传的单张活动照片（纯图展示，不附带文字说明与上传时间） */
  samplePhotoUrl?: string;
}

export interface CustomFootprintPhysicalMetric {
  id: Exclude<PhysicalMetricId, 'bmi'>;
  label: string;
  value: string;
  unit?: string;
}

export interface CustomFootprintGradeThresholds {
  /** 「优」最低总星数（含） */
  excellentMin: number;
  /** 「良」最低总星数（含） */
  goodMin: number;
  /** 「合格」最低总星数（含），低于此值为待合格 */
  passMin: number;
}

export const DEFAULT_CUSTOM_FOOTPRINT_GRADE_THRESHOLDS: CustomFootprintGradeThresholds = {
  excellentMin: 11,
  goodMin: 8,
  passMin: 5,
};

export interface CustomFootprintSubject {
  id: string;
  name: string;
  dimensions: readonly CustomFootprintDimensionItem[];
  /** 该学科对应的星级换算等级阈值（默认按 3 维度满分 15 星：11/8/5） */
  gradeThresholds?: CustomFootprintGradeThresholds;
  parentBonus?: CustomFootprintParentBonusRule;
  evaluationText: string;
  /** 仅体育与健康附带导入的体质健康监测/体检数据 */
  physicalMetrics?: readonly CustomFootprintPhysicalMetric[];
}

export type CustomFootprintIndicatorLabel =
  | '德行合一'
  | '勤学乐创'
  | '健体润心'
  | '诗情雅趣'
  | '博观笃行';

export interface CustomFootprintRadarPoint {
  label: CustomFootprintIndicatorLabel;
  /** 对应附件《AI 学生成长记录指标（2026.10 修订）》括号内发展领域说明 */
  domainNote: string;
  startScore: number;
  score: number;
}

export const CUSTOM_FOOTPRINT_GRADE_OPTIONS: readonly CustomFootprintGradeLevel[] = [
  '优',
  '良',
  '合格',
  '待合格',
];

/**
 * 学科总评等级色彩语义映射（优=鲜亮翠绿 / 良=晴空蓝 / 合格=暖阳橙 / 待合格=柔和珊瑚红），
 * 同时兼容 A+/A/B/C/D 等常见等级，未知校本等级安全回退中性态。
 */
export function getCustomFootprintGradeTone(grade: string): CustomFootprintGradeTone {
  const normalized = grade.trim().toUpperCase();
  if (normalized === '优' || normalized === '优秀' || normalized === 'A+' || normalized === 'A' || normalized === '甲') {
    return 'excellent';
  }
  if (normalized === '良' || normalized === '良好' || normalized === 'B+' || normalized === 'B' || normalized === '乙') {
    return 'good';
  }
  if (normalized === '合格' || normalized === '及格' || normalized === '中' || normalized === 'C' || normalized === '丙') {
    return 'pass';
  }
  if (normalized === '待合格' || normalized === '不合格' || normalized === '待提升' || normalized === 'D') {
    return 'pending';
  }
  return 'neutral';
}

export interface CustomFootprintHighlightItem {
  id: string;
  description: string;
  /** 无图片时不展示图片区域（不使用默认占位图），教师端可在编辑态手动添加 */
  imageUrl?: string;
}

export interface CustomFootprintAdviceItem {
  title: string;
  detail: string;
}

export interface CustomFootprintReportData {
  schoolName: string;
  title: string;
  termLabel: string;
  prefaceParagraphs: readonly string[];
  classLabel: string;
  bodyStats: {
    heightCm: string;
    weightKg: string;
    leftVision: string;
    rightVision: string;
  };
  radarDimensions: readonly CustomFootprintRadarPoint[];
  subjects: readonly CustomFootprintSubject[];
  highlights: readonly CustomFootprintHighlightItem[];
  overallEvaluation: string;
  growthSuggestions: readonly CustomFootprintAdviceItem[];
  homeSchoolGuides: readonly CustomFootprintAdviceItem[];
}

/** 学校文档开篇导语（逐字沿用成长足迹原文） */
export const CUSTOM_FOOTPRINT_PREFACE_PARAGRAPHS: readonly string[] = [
  '时针在我们快乐的学习和幸福的生活中悄然移动，转眼又是一个收获的季节，回首，那一个个熟悉的脚印，串起我们多少成长的记忆。',
  '多少次，忘情于激情飞扬的操场，奔跑、跳跃、运动……弹奏着自己快乐无忧的歌；多少次，沉醉于诗意流淌的校园，漫步、品读、创作……任热爱诗歌的心飞扬；多少回，留恋于书卷溢香的教室，阅读、交流、会友……我们泛舟书海，乐在其中；多少回，兴奋于演绎精彩的习惯连锁总店，争创、充值、培养……好习惯让我们扬帆远航。',
  '亲爱的小学子们，让我们一起握着手中的笔，寻找自己的成长的足迹，写下属于自己的故事，分享彼此的感动，憧憬下一站的精彩吧！',
];

/**
 * 依据学校文档星级标准计算学科总评等级：
 * - 语文（6 维度 × 5 星 = 满分 30 星）：25–30 优 / 20–24 良 / 15–19 合格 / 15 以下待合格；
 * - 数学、英语（6 维度 × 5 星 = 满分 30 星）：25–30 优 / 21–24 良 / 18–20 合格 / 18 以下待合格；
 * - 道德与法治、科学、音乐、美术、劳动、体育与健康（3 维度 × 5 星 = 满分 15 星）：11–15 优 / 8–10 良 / 5–7 合格 / 5 以下待合格。
 */
export function resolveCustomFootprintGradeLevel(
  totalStars: number,
  thresholds: CustomFootprintGradeThresholds = DEFAULT_CUSTOM_FOOTPRINT_GRADE_THRESHOLDS,
): CustomFootprintGradeLevel {
  if (totalStars >= thresholds.excellentMin) return '优';
  if (totalStars >= thresholds.goodMin) return '良';
  if (totalStars >= thresholds.passMin) return '合格';
  return '待合格';
}

export function getDimensionDisplayStars(
  dim: CustomFootprintDimensionItem,
  parentBonusApplied: boolean,
): number {
  const bonus = dim.supportsParentBonus && parentBonusApplied ? 1 : 0;
  return Math.min(5, Math.max(0, dim.baseStars + bonus));
}

/**
 * 判断家长上传是否实际触发了 +1 星加分：
 * - 若该维度基础星数已满 5 星，则保持 5 星封顶，不再重复标「+1★」（照片仍照常展示，徽标改为「已满 5★」）。
 */
export function isParentBonusEffective(
  dim: CustomFootprintDimensionItem,
  parentBonusApplied: boolean,
): boolean {
  return Boolean(dim.supportsParentBonus && parentBonusApplied && dim.baseStars < 5);
}

export function getSubjectTotalStars(
  subject: CustomFootprintSubject,
  parentBonusApplied: boolean,
): number {
  return subject.dimensions.reduce(
    (sum, dim) => sum + getDimensionDisplayStars(dim, parentBonusApplied),
    0,
  );
}

/**
 * 按当前学生动态组装《成长足迹》学校定制版演示数据：
 * 一级指标严格采用《AI 学生成长记录指标（2026.10 修订）》的五维体系：
 * A1 德行合一 / A2 勤学乐创 / A3 健体润心 / A4 诗情雅趣 / A5 博观笃行。
 */
export function buildCustomFootprintReportData(
  student: Student,
  displayClassName?: string,
): CustomFootprintReportData {
  const shortName = student.name.length > 2
    ? student.name.slice(student.name.length - 2)
    : student.name;
  const isFemale = student.gender === 'female';

  const classLabel = displayClassName && displayClassName.trim().length > 0
    ? displayClassName
    : '2026 级 1 班';

  const gradeLevel = parsePrimaryGrade(student.grade || displayClassName);
  const gradeOffset = gradeLevel - 1;

  const bodyStats = isFemale
    ? {
        heightCm: (123.5 + gradeOffset * 5.2).toFixed(1),
        weightKg: (23.6 + gradeOffset * 2.9).toFixed(1),
        leftVision: '5.0',
        rightVision: '5.0',
      }
    : {
        heightCm: (125.8 + gradeOffset * 5.4).toFixed(1),
        weightKg: (25.4 + gradeOffset * 3.2).toFixed(1),
        leftVision: '5.0',
        rightVision: '4.9',
      };

  const radarDimensions: CustomFootprintRadarPoint[] = isFemale
    ? [
        { label: '德行合一', domainNote: '德育', startScore: 78, score: 92 },
        { label: '勤学乐创', domainNote: '智育', startScore: 76, score: 90 },
        { label: '健体润心', domainNote: '体育', startScore: 72, score: 84 },
        { label: '诗情雅趣', domainNote: '美育', startScore: 80, score: 95 },
        { label: '博观笃行', domainNote: '劳育', startScore: 74, score: 88 },
      ]
    : [
        { label: '德行合一', domainNote: '德育', startScore: 74, score: 87 },
        { label: '勤学乐创', domainNote: '智育', startScore: 78, score: 92 },
        { label: '健体润心', domainNote: '体育', startScore: 80, score: 94 },
        { label: '诗情雅趣', domainNote: '美育', startScore: 70, score: 82 },
        { label: '博观笃行', domainNote: '劳育', startScore: 75, score: 89 },
      ];

  const subjects: CustomFootprintSubject[] = [
    {
      id: 'chinese',
      name: '语文',
      gradeThresholds: { excellentMin: 25, goodMin: 20, passMin: 15 },
      dimensions: [
        { id: 'cn-class-habit', label: '课堂习惯', baseStars: isFemale ? 5 : 4 },
        { id: 'cn-homework', label: '作业质量及习惯', baseStars: isFemale ? 5 : 4 },
        { id: 'cn-pinyin', label: '拼音拼读与运用', baseStars: 5 },
        { id: 'cn-writing', label: '认字写字', baseStars: 4 },
        { id: 'cn-poetry', label: '日积月累与古诗文诵读', baseStars: isFemale ? 5 : 4 },
        { id: 'cn-oral-writing', label: '口语交际与看图写话', baseStars: isFemale ? 4 : 5 },
      ],
      evaluationText: isFemale
        ? `${shortName}本学期在语文学习中展现出了很强的语感与表达热情。课堂上朗读声音清亮、停顿自然，读到精彩段落时能用语气传递人物的心情；课后经常主动把读过的绘本和故事绘声绘色地讲给同伴听，积累了不少鲜活的好词好句。平时书写笔画舒展、卷面整洁，作业完成认真细致。建议寒假继续保持每天二十分钟的亲子共读或自主阅读，遇到喜欢的句子随手摘抄下来，试着每周写一两段生活小记，语言表达一定会更有灵气与画面感。`
        : `${shortName}本学期语文课堂上思维格外活跃，听讲专注，回答问题时总能冒出让人眼前一亮的新点子，讲故事、看图说话画面感很强。朗读课文声音洪亮，小组合作交流时乐于倾听同伴的看法，也能大方补充自己的见解。在书写方面已经有了稳步进步，如果动笔时能把节奏再放慢半拍、注意字的结构与间距，卷面整洁度会更上一层楼。寒假里可以多读一些有趣的科普绘本和童话故事，并坚持每天练写十来个规范字，下学期表现一定更加出色。`,
    },
    {
      id: 'math',
      name: '数学',
      gradeThresholds: { excellentMin: 25, goodMin: 21, passMin: 18 },
      dimensions: [
        { id: 'ma-class-habit', label: '课堂习惯', baseStars: 4 },
        { id: 'ma-homework', label: '作业质量及习惯', baseStars: 4 },
        { id: 'ma-add-sub', label: '10以内数加减法及解决问题', baseStars: isFemale ? 4 : 5 },
        { id: 'ma-solid-shapes', label: '立体图形的认识', baseStars: 4 },
        { id: 'ma-classify', label: '合理分类', baseStars: 4 },
        { id: 'ma-practice', label: '综合实践与数学好玩', baseStars: isFemale ? 3 : 5 },
      ],
      evaluationText: `${shortName}对数字、图形以及生活中的数学问题始终充满好奇心。本学期基础计算越来越熟练，口算速度与准确率都有了明显提升；遇到动手拼摆、找规律等探究环节时，愿意静下心来多试几种思路，经常能主动发现隐藏的窍门并与同学分享。在做综合应用题时，偶尔会因为心急漏看小条件，建议平时养成“先指读题目、圈出关键信息，算完再回头检查一步”的好习惯。寒假可以在购物算账、看钟表、玩数独和七巧板等生活小游戏中继续感受数学的乐趣。`,
    },
    {
      id: 'english',
      name: '英语',
      gradeThresholds: { excellentMin: 25, goodMin: 21, passMin: 18 },
      dimensions: [
        { id: 'en-class-habit', label: '课堂学习习惯', baseStars: 4 },
        { id: 'en-homework', label: '作业完成质量及习惯', baseStars: 3 },
        { id: 'en-listen-repeat', label: '听音跟读习惯', baseStars: 4 },
        { id: 'en-word-read', label: '主题单词认读', baseStars: 3 },
        { id: 'en-point-retell', label: '指读复述表达', baseStars: 3 },
        { id: 'en-oral', label: '口语交际运用', baseStars: 2 },
      ],
      evaluationText: `${shortName}在英语课堂上很喜欢跟着韵律歌谣和动画片段一起听读模仿，对语音语调的感知非常自然，常见生活词汇和日常问候句型掌握得比较扎实。课堂听讲认真，做指认配对和听力小游戏时反应敏捷。在小组对话、角色扮演以及全班展示环节里，有时还会稍微有些腼腆，声音偏轻。建议寒假每天坚持十分钟左右的英文绘本听读或原声动画磨耳朵，大胆张口大声跟读，在家也可以和爸爸妈妈用简单的英语句子互相打招呼，自信心会提升得特别快。`,
    },
    {
      id: 'music',
      name: '音乐',
      gradeThresholds: DEFAULT_CUSTOM_FOOTPRINT_GRADE_THRESHOLDS,
      dimensions: [
        { id: 'mu-study', label: '课程学习', baseStars: 4 },
        {
          id: 'mu-activity',
          label: '艺术活动',
          baseStars: isFemale ? 4 : 3,
          supportsParentBonus: true,
          defaultParentBonusApplied: isFemale,
        },
        { id: 'mu-share', label: '展示分享', baseStars: isFemale ? 4 : 3 },
      ],
      parentBonus: {
        targetDimensionId: 'mu-activity',
        ruleText: '上传童年“艺”时光课外活动照片，在艺术活动加 1 星',
        samplePhotoUrl: CAOTANG_PARENT_BONUS_SAMPLE_PHOTOS.music,
      },
      evaluationText: `${shortName}有着敏锐的节奏感和温暖的音乐表现力。在歌唱课上，能够准确把握旋律高低与强弱变化，学唱新歌时吐字清晰、声音舒展，脸上总是洋溢着享受音乐的笑容；在律动编创与打击乐器合奏环节，能认真倾听伴奏并和同伴保持默契配合，为班级合唱和艺术节排练添了不少光彩。如果平时能多尝试不同风格的经典童谣与民乐赏析，并在舞台展示时更放松地展现肢体表现力，音乐素养和自信气质一定会绽放得更加动人。`,
    },
    {
      id: 'morality',
      name: '道德与法治',
      gradeThresholds: DEFAULT_CUSTOM_FOOTPRINT_GRADE_THRESHOLDS,
      dimensions: [
        { id: 'mf-habit', label: '文明好习惯', baseStars: 5 },
        { id: 'mf-rule', label: '规则小公民', baseStars: 4 },
        { id: 'mf-collective', label: '集体小主人', baseStars: 4 },
      ],
      evaluationText: `${shortName}是一位懂礼貌、守规则、有担当的小学子。在校期间尊敬师长、友爱同伴，无论是课间有序排队、保持教室整洁还是爱护校园一草一木，都能自觉做到并带动身边同学一起遵守。担任班级小岗位和参与小组值守时认真踏实、从不敷衍，看到同学遇到困难会第一时间伸出援手，集体荣誉感很强。课堂讨论生活情境问题时，能够结合自身经历讲出真诚的想法。希望今后继续把这份善良与责任心延续到生活的点滴细节中，成为大家信赖的好榜样。`,
    },
    {
      id: 'art',
      name: '美术',
      gradeThresholds: DEFAULT_CUSTOM_FOOTPRINT_GRADE_THRESHOLDS,
      dimensions: [
        { id: 'ar-study', label: '课程学习', baseStars: 4 },
        {
          id: 'ar-activity',
          label: '艺术活动',
          baseStars: 3,
          supportsParentBonus: true,
          defaultParentBonusApplied: true,
        },
        { id: 'ar-share', label: '展示分享', baseStars: isFemale ? 5 : 3 },
      ],
      parentBonus: {
        targetDimensionId: 'ar-activity',
        ruleText: '上传童年“艺”时光课外活动照片，在艺术活动加 1 星',
        samplePhotoUrl: CAOTANG_PARENT_BONUS_SAMPLE_PHOTOS.art,
      },
      evaluationText: `${shortName}对色彩搭配和生活细节有着细腻的感受力，美术创作充满童真与巧思。无论是线描写生、水彩晕染还是综合材料手工拼贴，都能耐心地打磨画面里的每一个小元素，构图饱满生动，经常把身边的小故事藏进画作之中。课堂上乐于整理画具、保持桌面干净，在作品展评环节也能大方说出自己的配色想法和灵感来源。寒假里可以多带画本去户外观察冬日风景和节日民俗，尝试不同材质的创意拼贴，让想象力在笔尖继续自由驰骋。`,
    },
    {
      id: 'science',
      name: '科学',
      gradeThresholds: DEFAULT_CUSTOM_FOOTPRINT_GRADE_THRESHOLDS,
      dimensions: [
        { id: 'sc-study', label: '课程学习', baseStars: 4 },
        {
          id: 'sc-practice',
          label: '实践活动',
          baseStars: 3,
          supportsParentBonus: true,
          defaultParentBonusApplied: true,
        },
        { id: 'sc-share', label: '展示分享', baseStars: 4 },
      ],
      parentBonus: {
        targetDimensionId: 'sc-practice',
        ruleText: '上传在家小实验照片，可在实践活动加 1 星',
        samplePhotoUrl: CAOTANG_PARENT_BONUS_SAMPLE_PHOTOS.science,
      },
      evaluationText: `${shortName}对自然现象和动手探究有着浓厚的兴趣，是科学课上格外专注的小观察员。每次分组实验时，都能严格按照步骤操作器材，仔细记录植物的生长变化、物体的沉浮和光影特点，还常常举手追问“如果换一种材料会怎么样”。本学期结合家庭科学小实验，把课堂学到的观察方法延伸到了日常生活中，展示分享时条理清晰、落落大方。建议假期多走进公园和博物馆，继续带着放大镜般的眼睛去发现生活中的小奥秘，用图画或短句把新发现记下来。`,
    },
    {
      id: 'pe',
      name: '体育与健康',
      gradeThresholds: DEFAULT_CUSTOM_FOOTPRINT_GRADE_THRESHOLDS,
      dimensions: [
        { id: 'pe-study', label: '课程学习', baseStars: isFemale ? 4 : 5 },
        { id: 'pe-health', label: '体质健康', baseStars: 4 },
        {
          id: 'pe-exercise',
          label: '体锻活动',
          baseStars: 3,
          supportsParentBonus: true,
          defaultParentBonusApplied: true,
        },
      ],
      parentBonus: {
        targetDimensionId: 'pe-exercise',
        ruleText: '上传校外体育运动情况，在体锻活动加 1 星',
        samplePhotoUrl: CAOTANG_PARENT_BONUS_SAMPLE_PHOTOS.pe,
      },
      physicalMetrics: [
        {
          id: 'vitalCapacity',
          label: '肺活量',
          value: String(isFemale ? 1120 + gradeOffset * 200 : 1410 + gradeOffset * 230),
          unit: 'ml',
        },
        {
          id: 'run50m',
          label: '50米跑',
          value: (isFemale ? 11.4 - gradeOffset * 0.5 : 10.5 - gradeOffset * 0.4).toFixed(1),
          unit: '秒',
        },
        {
          id: 'ropeSkip',
          label: '1分钟跳绳',
          value: String(isFemale ? 112 + gradeOffset * 10 : 108 + gradeOffset * 10),
          unit: '个',
        },
        {
          id: 'sitAndReach',
          label: '坐位体前屈',
          value: (isFemale ? 16.4 + gradeOffset * 0.3 : 12.1 + gradeOffset * 0.2).toFixed(1),
          unit: 'cm',
        },
      ],
      evaluationText: `${shortName}在体育课和大课间活动中始终充满活力，出操队列整齐精神，做眼保健操时穴位找得准确、态度认真。本学期体能与动作协调性都有了扎实的进步，特别是在 1 分钟跳绳的连贯节奏控制和短跑起跑反应上提升尤为明显；分组接力和趣味体能游戏时懂得遵守比赛规则、为队友加油鼓劲，展现出阳光豁达的运动风貌。寒假期间建议每天坚持半小时以上的户外阳光运动，合理安排跳绳、慢跑和拉伸练习，同时注意用眼卫生，保持充沛体能迎接新学期。`,
    },
    {
      id: 'labor',
      name: '劳动',
      gradeThresholds: DEFAULT_CUSTOM_FOOTPRINT_GRADE_THRESHOLDS,
      dimensions: [
        { id: 'la-attitude', label: '劳动态度', baseStars: 5 },
        { id: 'la-skill', label: '劳动技能', baseStars: 4 },
        {
          id: 'la-share',
          label: '展示分享',
          // 演示「基础已满 5 星 + 家长已传图」边界场景：星数封顶 5★、照常展示照片、徽标显示「已满 5★」而非误导性 +1★
          baseStars: 5,
          supportsParentBonus: true,
          defaultParentBonusApplied: true,
        },
      ],
      parentBonus: {
        targetDimensionId: 'la-share',
        ruleText: '上传家务劳动成果照片，在展示分享加 1 星',
        samplePhotoUrl: CAOTANG_PARENT_BONUS_SAMPLE_PHOTOS.labor,
      },
      evaluationText: `${shortName}热爱劳动、不怕脏累，有着很强的生活自理意识与动手能力。在学校里，书包整理、桌面收纳和班级值日总是做得井井有条，扫地、擦黑板、照料班级绿植都能踏实完成，还会主动帮动作慢的同学搭把手。回到家中也积极承担整理房间、清洗水果、学做简单家常菜等力所能及的家务，在真实劳动中体会到了付出的快乐与成就感。希望假期里继续每天认领一项家庭小岗位，并学习叠衣物、系鞋带或种植观察等新技能，让好习惯真正伴随成长。`,
    },
  ];

  // 高光时刻（系统默认生成 1–3 条，教师可自行新增额外条目；无图时不塞默认占位图）
  const highlights: CustomFootprintHighlightItem[] = [
    {
      id: 'hl-1',
      description: `${shortName}连续四周坚持课前书本文具摆放整齐、课间文明休息，主动担任班级图书角整理员，在习惯连锁总店荣获“榜样之星”。`,
      imageUrl: ASSETS.HIGHLIGHTS.CERTIFICATE,
    },
    {
      id: 'hl-2',
      description: `大课间锻炼和秋季趣味运动会上，${shortName}在 1 分钟跳绳项目刷新个人纪录，赛后还主动帮同伴整理跳绳、加油鼓劲。`,
    },
    {
      id: 'hl-3',
      description: `在班级劳动实践周里，${shortName}认真完成黑板擦洗与桌椅对齐任务；在家也坚持自己整理书包、参与家务劳动，自理能力进步明显。`,
    },
  ];

  const overallEvaluation = isFemale
    ? `${shortName}在这一个学期里像一株向着阳光舒展的小树苗，在德行合一、勤学乐创、诗情雅趣与博观笃行方面都留下了清晰而温暖的脚印。课堂上你认真听讲、勤于思考，课后乐于与伙伴合作分享，在班级值日和家庭劳动中也展现出很强的自理能力。看到你从容自信地站上展示舞台，老师打心底为你骄傲！`
    : `${shortName}这学期的成长让人眼前一亮！操场上有你健体润心的活力身影，科学探究与数学课堂里有你勤学乐创的思考，班级值日与志愿服务时也总能看到你主动搭手的担当。你热情阳光、行动力强，正一步步把好习惯变成自己的力量，期待新学期看到更加沉稳精彩的你！`;

  const growthSuggestions: CustomFootprintAdviceItem[] = [
    {
      title: '把“回头检查”变成固定小动作',
      detail: '语文书写和数学审题时，完成后花一分钟用指尖逐行核对，既能减少粗心小失误，也能让作业更清爽。',
    },
    {
      title: '每天留出 20 分钟安静阅读与表达',
      detail: '选一本喜欢的绘本或儿童诗集，大声读给家人听，并试着用自己的话讲出最喜欢的一个画面。',
    },
    {
      title: '坚持户外运动与科学用眼',
      detail: '每天保证户外活动与跳绳练习，读写时牢记“一拳一尺一寸”，让好体魄和好视力一直相伴。',
    },
  ];

  const homeSchoolGuides: CustomFootprintAdviceItem[] = [
    {
      title: '每日 20–30 分钟亲子共读',
      detail: '建议在晚间固定亲子共读时光，家长多倾听孩子对故事的感受与提问，少打断纠错，保护阅读与表达热情。',
    },
    {
      title: '把生活变成劳动与实践小课堂',
      detail: '假期可以和孩子一起整理书桌、学做简单家务或完成一次家庭科学观察小实验，让孩子在动手中收获自信。',
    },
    {
      title: '规律作息与情绪陪伴',
      detail: '和孩子共同约定电子产品使用时间与户外锻炼计划，多聊聊“今天最开心或有点难过的小事”，学会识别与表达情绪。',
    },
  ];

  return {
    schoolName: '草堂小学',
    title: '成长足迹',
    termLabel: '2026-2027 学年度上期',
    prefaceParagraphs: CUSTOM_FOOTPRINT_PREFACE_PARAGRAPHS,
    classLabel,
    bodyStats,
    radarDimensions,
    subjects,
    highlights,
    overallEvaluation,
    growthSuggestions,
    homeSchoolGuides,
  };
}
