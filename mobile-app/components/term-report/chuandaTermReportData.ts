import type { Student } from '../../types';
import type { SchoolReportRadarDimension } from '../../data/schoolTermReportProfiles';

/** 川大附小定制版六维育人指标（与成长星云预设及期初画像六维同源） */
export const CHUANDA_DIMENSION_LABELS = [
  '求真',
  '乐健',
  '尚美',
  '悦群',
  '从善',
  '学活',
] as const;

export type ChuandaFiveForceLabel = '生活力' | '共情力' | '内驱力' | '思辨力' | '创造力';

export interface ChuandaFiveForceItem {
  id: string;
  label: ChuandaFiveForceLabel;
  tone: 'sky' | 'gold' | 'teal' | 'apricot';
  analysis: string;
}

/**
 * 组装川大附小定制版「成长星云」默认六维数据（求真、乐健、尚美、悦群、从善、学活）。
 */
export function buildChuandaNebulaDimensions(student: Student): SchoolReportRadarDimension[] {
  const isFemale = student.gender === 'female';
  if (isFemale) {
    return [
      { label: '求真', description: '智育', startScore: 60, score: 88, classAverageScore: 78 },
      { label: '乐健', description: '体育', startScore: 60, score: 82, classAverageScore: 76 },
      { label: '尚美', description: '美育', startScore: 60, score: 94, classAverageScore: 80 },
      { label: '悦群', description: '群育', startScore: 60, score: 86, classAverageScore: 79 },
      { label: '从善', description: '德育', startScore: 60, score: 90, classAverageScore: 81 },
      { label: '学活', description: '劳育', startScore: 60, score: 84, classAverageScore: 75 },
    ];
  }
  return [
    { label: '求真', description: '智育', startScore: 60, score: 92, classAverageScore: 78 },
    { label: '乐健', description: '体育', startScore: 60, score: 89, classAverageScore: 76 },
    { label: '尚美', description: '美育', startScore: 60, score: 81, classAverageScore: 80 },
    { label: '悦群', description: '群育', startScore: 60, score: 85, classAverageScore: 79 },
    { label: '从善', description: '德育', startScore: 60, score: 87, classAverageScore: 81 },
    { label: '学活', description: '劳育', startScore: 60, score: 90, classAverageScore: 75 },
  ];
}

/**
 * 组装川大附小定制版「综合评价与建议 → 五力分析」默认内容：
 * 生活力、共情力、内驱力、思辨力、创造力。
 */
export function buildChuandaFiveForces(student: Student): ChuandaFiveForceItem[] {
  const shortName = student.name.length > 2
    ? student.name.slice(student.name.length - 2)
    : student.name;
  const isFemale = student.gender === 'female';

  return [
    {
      id: 'life',
      label: '生活力',
      tone: 'teal',
      analysis: isFemale
        ? `${shortName}日常自理有条理，书包与桌面总是收拾得整整齐齐，午休、出操和饮水习惯都很规律；遇到小挫折能较快平复情绪，把生活节奏照顾得稳稳当当。`
        : `${shortName}精力充沛、热爱运动，值日整理和个人物品收纳越做越利落；在集体外出和体育锻炼中适应快、有韧劲，建议继续保持早睡早起与规律作息。`,
    },
    {
      id: 'empathy',
      label: '共情力',
      tone: 'apricot',
      analysis: `${shortName}待人真诚温和，能敏锐察觉同伴的情绪变化；小组合作时懂得耐心倾听、轮流发言，看到同学忘带文具或情绪低落时会主动伸出援手、轻声安慰。`,
    },
    {
      id: 'drive',
      label: '内驱力',
      tone: 'gold',
      analysis: isFemale
        ? `${shortName}对阅读、书写和艺术表达有着发自内心的喜爱，不用反复催促就能专注完成手头任务；遇到不会的题目愿意先自己想一想，有股安静又持久的向上劲头。`
        : `${shortName}对感兴趣的问题特别肯钻研，课堂上主动举手、积极参与挑战任务；面对新规则和新项目敢于先试一试，在一次次小成功中积累了稳步前行的自信。`,
    },
    {
      id: 'thinking',
      label: '思辨力',
      tone: 'sky',
      analysis: `${shortName}听讲时善于抓关键点，常常能顺着故事或实验现象追问“为什么”；讨论问题时不急于附和别人，能把自己的理由分步骤讲清楚，还会比较不同做法的优劣。`,
    },
    {
      id: 'creativity',
      label: '创造力',
      tone: 'gold',
      analysis: isFemale
        ? `${shortName}想象力细腻丰富，在绘画配色、手工拼贴和故事续编中总能融入别出心裁的小细节，善于把日常生活里的观察变成充满童趣的作品。`
        : `${shortName}点子多、动手快，在科学小制作、搭建拼摆和情景表达中喜欢尝试新组合，不拘泥于固定模板，经常能带给同伴耳目一新的思路。`,
    },
  ];
}
