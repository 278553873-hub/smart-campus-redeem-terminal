/**
 * 期末报告手机端与 A4 打印预览共享的示例内容与强调色色板（唯一真相源）：
 * 保证基础元件库与报告模版实时预览中，手机端与 A4 展示的示例文本、图表数据及卡片配色 100% 一致，
 * 且篇幅精准匹配 A4 各档位版心高度，杜绝截断或两端内容不一致。
 */

export interface PreviewAccentColorToken {
  hex: string;
  softBg: string;
  softBorder: string;
  strongText: string;
  gradStart: string;
  gradEnd: string;
}

export const PREVIEW_ACCENT_COLOR_MAP: Readonly<Record<string, PreviewAccentColorToken>> = {
  theme: {
    hex: '#FFCE26',
    softBg: '#FFFDF2',
    softBorder: '#FFF5C8',
    strongText: '#9E5D00',
    gradStart: '#FF9F0A',
    gradEnd: '#FFCE26',
  },
  gold: {
    hex: '#F2B807',
    softBg: '#FFFBEB',
    softBorder: '#FDE68A',
    strongText: '#92400E',
    gradStart: '#F59E0B',
    gradEnd: '#FACC15',
  },
  teal: {
    hex: '#189E85',
    softBg: '#ECFDF5',
    softBorder: '#A7F3D0',
    strongText: '#0F766E',
    gradStart: '#0D9488',
    gradEnd: '#2DD4BF',
  },
  sky: {
    hex: '#2486E8',
    softBg: '#EFF6FF',
    softBorder: '#BFDBFE',
    strongText: '#1D4ED8',
    gradStart: '#2563EB',
    gradEnd: '#60A5FA',
  },
  apricot: {
    hex: '#EB7216',
    softBg: '#FFF7ED',
    softBorder: '#FED7AA',
    strongText: '#C2410C',
    gradStart: '#EA580C',
    gradEnd: '#FB923C',
  },
  neutral: {
    hex: '#94A3B8',
    softBg: '#F8FAFC',
    softBorder: '#E2E8F0',
    strongText: '#475569',
    gradStart: '#64748B',
    gradEnd: '#94A3B8',
  },
};

export const PREVIEW_FOUR_DOT_COLORS = ['#2486E8', '#FFCE26', '#189E85', '#EB7216'] as const;

export const getPreviewAccentToken = (accentColor?: string): PreviewAccentColorToken =>
  PREVIEW_ACCENT_COLOR_MAP[accentColor || 'theme'] ?? PREVIEW_ACCENT_COLOR_MAP.theme;

export const PREVIEW_FIVE_EDUCATION_DIMENSIONS = [
  { label: '德行合一', description: '德育', score: 90, startScore: 76, classAverageScore: 84 },
  { label: '勤学乐创', description: '智育', score: 92, startScore: 80, classAverageScore: 85 },
  { label: '健体润心', description: '体育', score: 86, startScore: 74, classAverageScore: 82 },
  { label: '诗情雅趣', description: '美育', score: 94, startScore: 82, classAverageScore: 86 },
  { label: '博观笃行', description: '劳育', score: 88, startScore: 75, classAverageScore: 83 },
] as const;

export const PREVIEW_SUBJECT_SCORES = [
  { subject: '语文', grade: '优' },
  { subject: '数学', grade: '优' },
  { subject: '英语', grade: '良' },
  { subject: '科学', grade: '优' },
  { subject: '音乐', grade: '优' },
  { subject: '体育与健康', grade: '优' },
] as const;

export const PREVIEW_HIGHLIGHTS = [
  {
    tag: '课堂之星',
    date: '11月18日',
    description: '科学实验课上主动协助小组完成观察记录与汇报，条理清晰，赢得全班掌声。',
  },
  {
    tag: '校运会接力',
    date: '10月26日',
    description: '在校运会接力赛中坚持冲刺，赛后主动照顾同组同学，展现了出色的集体荣誉感。',
  },
  {
    tag: '自主阅读打卡',
    date: '12月05日',
    description: '坚持每日晨读与故事分享，在班级读书会上大胆表达自己的阅读收获。',
  },
] as const;

export const PREVIEW_FIVE_ABILITIES = [
  { label: '生活力', analysis: '日常作息规律，能独立整理书包与学习用品，值日认真负责。' },
  { label: '共情力', analysis: '与同伴相处友善，乐于倾听他人意见并在小组活动中主动互助。' },
  { label: '内驱力', analysis: '课堂专注投入，遇到难题愿意反复思考并主动寻求方法突破。' },
  { label: '思辨力', analysis: '阅读与实验探究中善于发现细节变化，能有条理地说清理由。' },
  { label: '创造力', analysis: '美术创作与故事续编富有想象力，敢于尝试新颖的表达方式。' },
] as const;

export const PREVIEW_OVERALL_ASSESSMENT =
  '小满，本学期你在日常自律与课堂专注上表现尤为稳健。你总能按时认真完成各项任务，课堂发言声音清亮、条理清楚，在小组合作中温和地带动同伴共同进步。愿你在新学期继续保持这份笃定与好奇，在探索与阅读中收获更多闪光时刻！';

export const PREVIEW_GROWTH_SUGGESTIONS = {
  intro: '结合本学期表现，下一阶段可以从以下方向持续进步：',
  items: [
    {
      title: '巩固优势习惯',
      text: '每天保持 15 分钟自主阅读与口述复盘，把好词好句自然运用到日常表达中。',
    },
    {
      title: '延展表达信心',
      text: '在课堂讨论和动手探究中大胆分享不同思路，养成审题圈画关键信息的习惯。',
    },
  ],
} as const;

export const PREVIEW_PARENT_ACTIVITY_GUIDE = {
  intro: '推荐家庭中易执行的亲子陪伴活动：',
  items: [
    {
      title: '周末共读分享会',
      text: '每周选一本孩子喜欢的绘本或科普书，轮流复述最有趣的片段，重在倾听与鼓励。',
    },
    {
      title: '家庭小小值日官',
      text: '邀请孩子负责整理书桌或记录一周作息，完成后一起复盘进步，留存成长小片段。',
    },
  ],
} as const;

export const PREVIEW_GENERIC_PROSE =
  '本学期你在日常自律与课堂专注上表现尤为稳健，总能温和地带动身边同学共同进步。愿你在新学期继续保持这份笃定与好奇！';

export const PREVIEW_GENERIC_LIST_ITEMS = [
  {
    title: '巩固优势习惯',
    text: '每天保持 15 分钟自主阅读与口述复盘，把好词好句自然运用到日常表达中。',
  },
  {
    title: '延展表达信心',
    text: '在课堂讨论和动手探究中大胆分享不同思路，养成审题圈画关键信息的习惯。',
  },
] as const;

export const PREVIEW_SUBJECT_DETAIL_CHINESE = {
  subject: '语文',
  grade: '优',
  dimensions: [
    { label: '认字写字', score: 4, fullScore: 4 },
    { label: '背诵默写', score: 6, fullScore: 6 },
    { label: '课外阅读', score: 4, fullScore: 6 },
    { label: '口语交际', score: 4, fullScore: 4 },
    { label: '习作表达', score: 6.5, fullScore: 10 },
    { label: '期末检测', score: 52.5, fullScore: 70 },
  ],
  starDimensions: [
    { label: '课堂习惯', stars: 5, bonus: false },
    { label: '作业质量及习惯', stars: 5, bonus: false },
    { label: '拼音拼读与运用', stars: 5, bonus: false },
    { label: '认字写字', stars: 4, bonus: false },
    { label: '日积月累与古诗文诵读', stars: 5, bonus: false },
    { label: '口语交际与看图写话', stars: 4, bonus: false },
  ],
  evaluation:
    '本学期你在语文课堂上专注投入、朗读自然流畅，识字与日常积累扎实。建议继续保持每天自主阅读与简短摘抄的好习惯，表达会更有画面感！',
} as const;

export const PREVIEW_SUBJECT_DETAIL_PE = {
  subject: '体育与健康',
  grade: '优',
  dimensions: [
    { label: '课堂表现', score: 9, fullScore: 10 },
    { label: '运动技能', score: 18, fullScore: 20 },
    { label: '体能测试', score: 26, fullScore: 30 },
    { label: '团队协作', score: 9, fullScore: 10 },
  ],
  starDimensions: [
    { label: '课程学习', stars: 5, bonus: false },
    { label: '体质健康', stars: 4, bonus: false },
    { label: '体锻活动', stars: 4, bonus: true },
  ],
  evaluation:
    '本学期你在体育课堂上动作标准、乐于合作，日常体锻打卡坚持得很好，肺活量与跳绳表现稳步提升，继续保持每天户外运动的好习惯！',
} as const;
