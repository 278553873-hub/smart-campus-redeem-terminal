import { classReportIndicatorDemoPaths } from '../data/classReportIndicatorDemo.ts';

export type LeaderReportPeriod = 'today' | 'week' | 'month' | 'term' | 'custom';

export interface LeaderReportDateRange {
  startDate: string;
  endDate: string;
}

export type LeaderReportQuery =
  | { period: Exclude<LeaderReportPeriod, 'custom'> }
  | ({ period: 'custom' } & LeaderReportDateRange);

export interface LeaderReportTeacherUsage {
  id: string;
  name: string;
  records: number;
  /** 评价后生成的学生明细条数；一次评价多人时按学生人数累加。 */
  evaluationCount?: number;
  coveredStudents: number;
  lastUsedAt: string;
  /** 仅选择 1 名学生进行评价的次数占全部评价次数的比例。 */
  individualEvaluationRate?: number;
}

export interface LeaderReportClassCoverage {
  id: string;
  name: string;
  covered: number;
  total: number;
  evaluationRecords: number;
}

export interface LeaderReportGradeCoverage {
  id: string;
  name: string;
  shortName: string;
  covered: number;
  total: number;
  evaluationRecords: number;
  classes: LeaderReportClassCoverage[];
}

export interface LeaderReportInputSource {
  type: 'text' | 'voice' | 'file';
  name: string;
  percent: number;
}

export interface LeaderReportFiveEducationStat {
  key: string;
  name: string;
  plusScore: number;
  minusScore: number;
  netScore: number;
  score: number;
  positiveEventCount: number;
  negativeEventCount: number;
  eventCount: number;
}

export interface LeaderReportTeacherScoreSummary {
  teacherId: string;
  teacherName: string;
  plusScore: number;
  minusScore: number;
  netScore: number;
}

export interface LeaderReportIndicatorThirdUsage {
  id: string;
  name: string;
  weekCount: number;
  monthCount: number;
  termCount: number;
}

export interface LeaderReportIndicatorSecondUsage {
  id: string;
  name: string;
  children: LeaderReportIndicatorThirdUsage[];
}

export interface LeaderReportIndicatorGroupUsage {
  id: string;
  name: string;
  children: LeaderReportIndicatorSecondUsage[];
}

export interface LeaderReportSnapshot {
  period: LeaderReportPeriod;
  teachers: LeaderReportTeacherUsage[];
  activeRanking: LeaderReportTeacherUsage[];
  lowRanking: LeaderReportTeacherUsage[];
  gradeCoverages: LeaderReportGradeCoverage[];
  inputSources: LeaderReportInputSource[];
  fiveEducationStats: LeaderReportFiveEducationStat[];
  teacherScoreSummaries: LeaderReportTeacherScoreSummary[];
  indicatorUsage: LeaderReportIndicatorGroupUsage[];
  summary: {
    activeTeachers: number;
    totalTeachers: number;
  totalRecords: number;
    totalEvaluationCount: number;
    totalCoveredStudents: number;
    totalStudents: number;
    teacherPercent: number;
    studentPercent: number;
  };
}

export const leaderReportPeriods: { key: Exclude<LeaderReportPeriod, 'custom'>; label: string }[] = [
  { key: 'today', label: '今日' },
  { key: 'week', label: '本周' },
  { key: 'month', label: '本月' },
  { key: 'term', label: '本学期' },
];

const demoPeriodScale: Record<Exclude<LeaderReportPeriod, 'custom'>, number> = {
  today: 0.18,
  week: 1,
  month: 2.8,
  term: 7.6,
};

const toSafeNumber = (value: number) => Number.isFinite(value) ? value : 0;
const toSafeCount = (value: number) => Math.max(0, Math.round(toSafeNumber(value)));
const toSafeScore = (value: number) => Math.round(toSafeNumber(value));
const demoClassName = (gradeIndex: number, classNumber: number) => `${2025 - gradeIndex}级${classNumber}班`;

export const rate = (value: number, total: number) => {
  const safeTotal = toSafeCount(total);
  if (safeTotal === 0) return 0;
  return Math.round((toSafeCount(value) / safeTotal) * 100);
};

const demoTeacherUsageBase: LeaderReportTeacherUsage[] = [
  { id: 't1', name: '周老师', records: 38, evaluationCount: 382, individualEvaluationRate: 82, coveredStudents: 94, lastUsedAt: '今天 09:40' },
  { id: 't2', name: '林老师', records: 31, evaluationCount: 318, individualEvaluationRate: 74, coveredStudents: 86, lastUsedAt: '昨天 16:20' },
  { id: 't3', name: '陈老师', records: 26, coveredStudents: 79, lastUsedAt: '昨天 14:10' },
  { id: 't4', name: '赵老师', records: 24, coveredStudents: 73, lastUsedAt: '今天 08:55' },
  { id: 't5', name: '刘老师', records: 21, coveredStudents: 68, lastUsedAt: '昨天 17:05' },
  { id: 't6', name: '黄老师', records: 18, coveredStudents: 62, lastUsedAt: '2天前' },
  { id: 't7', name: '吴老师', records: 16, coveredStudents: 57, lastUsedAt: '2天前' },
  { id: 't8', name: '何老师', records: 14, coveredStudents: 53, lastUsedAt: '3天前' },
  { id: 't9', name: '马老师', records: 12, coveredStudents: 41, lastUsedAt: '3天前' },
  { id: 't10', name: '郑老师', records: 10, coveredStudents: 36, lastUsedAt: '4天前' },
  { id: 't11', name: '王老师', records: 6, coveredStudents: 18, lastUsedAt: '4天前' },
  { id: 't12', name: '孙老师', records: 5, coveredStudents: 15, lastUsedAt: '5天前' },
  { id: 't13', name: '冯老师', records: 3, coveredStudents: 9, lastUsedAt: '7天前' },
  { id: 't14', name: '许老师', records: 2, coveredStudents: 7, lastUsedAt: '9天前' },
  { id: 't15', name: '高老师', records: 1, coveredStudents: 4, lastUsedAt: '12天前' },
  { id: 't16', name: '孙主任', records: 0, coveredStudents: 0, lastUsedAt: '未使用' },
];

const demoGradeCoverages: LeaderReportGradeCoverage[] = [
  {
    id: 'g1', evaluationRecords: 150, name: '一年级', shortName: '一', covered: 118, total: 136,
    classes: [
      { id: 'g1c1', evaluationRecords: 48, name: demoClassName(0, 1), covered: 39, total: 45 },
      { id: 'g1c2', evaluationRecords: 54, name: demoClassName(0, 2), covered: 42, total: 46 },
      { id: 'g1c3', evaluationRecords: 48, name: demoClassName(0, 3), covered: 37, total: 45 },
    ],
  },
  {
    id: 'g2', evaluationRecords: 132, name: '二年级', shortName: '二', covered: 106, total: 128,
    classes: [
      { id: 'g2c1', evaluationRecords: 44, name: demoClassName(1, 1), covered: 36, total: 42 },
      { id: 'g2c2', evaluationRecords: 39, name: demoClassName(1, 2), covered: 31, total: 43 },
      { id: 'g2c3', evaluationRecords: 49, name: demoClassName(1, 3), covered: 39, total: 43 },
    ],
  },
  {
    id: 'g3', evaluationRecords: 426, name: '三年级', shortName: '三', covered: 315, total: 450,
    classes: [
      { id: 'g3c1', evaluationRecords: 43, name: demoClassName(2, 1), covered: 31, total: 38 },
      { id: 'g3c2', evaluationRecords: 36, name: demoClassName(2, 2), covered: 24, total: 39 },
      { id: 'g3c3', evaluationRecords: 52, name: demoClassName(2, 3), covered: 36, total: 40 },
      { id: 'g3c4', evaluationRecords: 31, name: demoClassName(2, 4), covered: 22, total: 37 },
      { id: 'g3c5', evaluationRecords: 39, name: demoClassName(2, 5), covered: 29, total: 38 },
      { id: 'g3c6', evaluationRecords: 37, name: demoClassName(2, 6), covered: 27, total: 39 },
      { id: 'g3c7', evaluationRecords: 48, name: demoClassName(2, 7), covered: 35, total: 41 },
      { id: 'g3c8', evaluationRecords: 29, name: demoClassName(2, 8), covered: 20, total: 36 },
      { id: 'g3c9', evaluationRecords: 34, name: demoClassName(2, 9), covered: 26, total: 38 },
      { id: 'g3c10', evaluationRecords: 38, name: demoClassName(2, 10), covered: 28, total: 37 },
      { id: 'g3c11', evaluationRecords: 45, name: demoClassName(2, 11), covered: 33, total: 39 },
      { id: 'g3c12', evaluationRecords: 54, name: demoClassName(2, 12), covered: 34, total: 48 },
    ],
  },
  {
    id: 'g4', evaluationRecords: 118, name: '四年级', shortName: '四', covered: 94, total: 130,
    classes: [
      { id: 'g4c1', evaluationRecords: 36, name: demoClassName(3, 1), covered: 29, total: 43 },
      { id: 'g4c2', evaluationRecords: 41, name: demoClassName(3, 2), covered: 30, total: 44 },
      { id: 'g4c3', evaluationRecords: 41, name: demoClassName(3, 3), covered: 35, total: 43 },
    ],
  },
  {
    id: 'g5', evaluationRecords: 512, name: '五年级', shortName: '五', covered: 396, total: 468,
    classes: [
      { id: 'g5c1', evaluationRecords: 44, name: demoClassName(4, 1), covered: 33, total: 39 },
      { id: 'g5c2', evaluationRecords: 41, name: demoClassName(4, 2), covered: 30, total: 40 },
      { id: 'g5c3', evaluationRecords: 47, name: demoClassName(4, 3), covered: 36, total: 39 },
      { id: 'g5c4', evaluationRecords: 39, name: demoClassName(4, 4), covered: 32, total: 38 },
      { id: 'g5c5', evaluationRecords: 45, name: demoClassName(4, 5), covered: 34, total: 40 },
      { id: 'g5c6', evaluationRecords: 38, name: demoClassName(4, 6), covered: 29, total: 39 },
      { id: 'g5c7', evaluationRecords: 50, name: demoClassName(4, 7), covered: 37, total: 41 },
      { id: 'g5c8', evaluationRecords: 40, name: demoClassName(4, 8), covered: 31, total: 38 },
      { id: 'g5c9', evaluationRecords: 46, name: demoClassName(4, 9), covered: 35, total: 40 },
      { id: 'g5c10', evaluationRecords: 36, name: demoClassName(4, 10), covered: 28, total: 37 },
      { id: 'g5c11', evaluationRecords: 47, name: demoClassName(4, 11), covered: 36, total: 39 },
      { id: 'g5c12', evaluationRecords: 39, name: demoClassName(4, 12), covered: 35, total: 38 },
    ],
  },
  {
    id: 'g6', evaluationRecords: 168, name: '六年级', shortName: '六', covered: 111, total: 126,
    classes: [
      { id: 'g6c1', evaluationRecords: 58, name: demoClassName(5, 1), covered: 38, total: 42 },
      { id: 'g6c2', evaluationRecords: 53, name: demoClassName(5, 2), covered: 35, total: 42 },
      { id: 'g6c3', evaluationRecords: 57, name: demoClassName(5, 3), covered: 38, total: 42 },
    ],
  },
  {
    id: 'g7', evaluationRecords: 146, name: '七年级', shortName: '七', covered: 112, total: 132,
    classes: [
      { id: 'g7c1', evaluationRecords: 47, name: demoClassName(6, 1), covered: 36, total: 44 },
      { id: 'g7c2', evaluationRecords: 52, name: demoClassName(6, 2), covered: 39, total: 44 },
      { id: 'g7c3', evaluationRecords: 47, name: demoClassName(6, 3), covered: 37, total: 44 },
    ],
  },
  {
    id: 'g8', evaluationRecords: 139, name: '八年级', shortName: '八', covered: 107, total: 130,
    classes: [
      { id: 'g8c1', evaluationRecords: 45, name: demoClassName(7, 1), covered: 35, total: 43 },
      { id: 'g8c2', evaluationRecords: 48, name: demoClassName(7, 2), covered: 36, total: 44 },
      { id: 'g8c3', evaluationRecords: 46, name: demoClassName(7, 3), covered: 36, total: 43 },
    ],
  },
  {
    id: 'g9', evaluationRecords: 157, name: '九年级', shortName: '九', covered: 119, total: 135,
    classes: [
      { id: 'g9c1', evaluationRecords: 51, name: demoClassName(8, 1), covered: 39, total: 45 },
      { id: 'g9c2', evaluationRecords: 55, name: demoClassName(8, 2), covered: 42, total: 45 },
      { id: 'g9c3', evaluationRecords: 51, name: demoClassName(8, 3), covered: 38, total: 45 },
    ],
  },
  {
    id: 'g10', evaluationRecords: 143, name: '高一', shortName: '高一', covered: 105, total: 132,
    classes: [
      { id: 'g10c1', evaluationRecords: 46, name: demoClassName(9, 1), covered: 34, total: 44 },
      { id: 'g10c2', evaluationRecords: 50, name: demoClassName(9, 2), covered: 37, total: 44 },
      { id: 'g10c3', evaluationRecords: 47, name: demoClassName(9, 3), covered: 34, total: 44 },
    ],
  },
  {
    id: 'g11', evaluationRecords: 136, name: '高二', shortName: '高二', covered: 101, total: 130,
    classes: [
      { id: 'g11c1', evaluationRecords: 44, name: demoClassName(10, 1), covered: 32, total: 43 },
      { id: 'g11c2', evaluationRecords: 48, name: demoClassName(10, 2), covered: 36, total: 44 },
      { id: 'g11c3', evaluationRecords: 44, name: demoClassName(10, 3), covered: 33, total: 43 },
    ],
  },
  {
    id: 'g12', evaluationRecords: 149, name: '高三', shortName: '高三', covered: 113, total: 131,
    classes: [
      { id: 'g12c1', evaluationRecords: 49, name: demoClassName(11, 1), covered: 37, total: 44 },
      { id: 'g12c2', evaluationRecords: 52, name: demoClassName(11, 2), covered: 40, total: 44 },
      { id: 'g12c3', evaluationRecords: 48, name: demoClassName(11, 3), covered: 36, total: 43 },
    ],
  },
];

const demoInputSources: LeaderReportInputSource[] = [
  { type: 'text', name: '文字', percent: 48 },
  { type: 'voice', name: '语音', percent: 35 },
  { type: 'file', name: '图片/文件', percent: 17 },
];

// 直接与记录页（teacherIndicatorCatalogs）、学生详情及班级报告共用同一份学校指标源 classReportIndicatorDemoPaths，
// 彻底消除各页面一级/二级/三级指标不一致问题，且保持纯数据零重依赖以便脚本直接校验。
const createIndicatorNodeId = (...parts: string[]) => parts.join('-').replace(/\s+/g, '-');

const demoIndicatorUsageWeekPattern = [14, 9, 6, 4, 2, 0, 12, 8, 5, 3, 1, 0, 11, 7, 4, 2, 0];

const demoIndicatorUsage: LeaderReportIndicatorGroupUsage[] = (() => {
  const groups: LeaderReportIndicatorGroupUsage[] = [];
  let cursor = 0;

  classReportIndicatorDemoPaths.forEach(([levelOneName, levelTwoName, levelThreeName]) => {
    let group = groups.find(item => item.name === levelOneName);
    if (!group) {
      group = { id: createIndicatorNodeId('student', levelOneName), name: levelOneName, children: [] };
      groups.push(group);
    }

    let levelTwo = group.children.find(item => item.name === levelTwoName);
    if (!levelTwo) {
      levelTwo = { id: createIndicatorNodeId(group.id, levelTwoName), name: levelTwoName, children: [] };
      group.children.push(levelTwo);
    }

    const weekCount = demoIndicatorUsageWeekPattern[cursor % demoIndicatorUsageWeekPattern.length];
    const isCompletelyUnused = cursor % 11 === 10;
    cursor += 1;
    levelTwo.children.push({
      id: createIndicatorNodeId(levelTwo.id, levelThreeName),
      name: levelThreeName,
      weekCount: isCompletelyUnused ? 0 : weekCount,
      monthCount: isCompletelyUnused ? 0 : (weekCount === 0 ? 2 : Math.round(weekCount * 3.4)),
      termCount: isCompletelyUnused ? 0 : (weekCount === 0 ? 7 : Math.round(weekCount * 10.6)),
    });
  });

  return groups;
})();

const demoFiveEducationScorePresetByName: Record<string, { plusScore: number; minusScore: number; positiveEventCount: number; negativeEventCount: number }> = {
  崇德: { plusScore: 28, minusScore: 34, positiveEventCount: 14, negativeEventCount: 8 },
  求知: { plusScore: 64, minusScore: 14, positiveEventCount: 31, negativeEventCount: 6 },
  向阳: { plusScore: 92, minusScore: 6, positiveEventCount: 42, negativeEventCount: 3 },
  尚美: { plusScore: 24, minusScore: 8, positiveEventCount: 12, negativeEventCount: 2 },
  躬行: { plusScore: 36, minusScore: 12, positiveEventCount: 17, negativeEventCount: 4 },
  乐创: { plusScore: 18, minusScore: 4, positiveEventCount: 9, negativeEventCount: 1 },
};

const demoFiveEducationStats: LeaderReportFiveEducationStat[] = demoIndicatorUsage.map((levelOne, index) => {
  const preset = demoFiveEducationScorePresetByName[levelOne.name] ?? {
    plusScore: Math.max(8, 24 - index * 2),
    minusScore: Math.max(2, 6 - (index % 4)),
    positiveEventCount: Math.max(4, 12 - index),
    negativeEventCount: Math.max(1, 3 - (index % 3)),
  };
  const netScore = preset.plusScore - preset.minusScore;
  return {
    key: levelOne.id,
    name: levelOne.name,
    plusScore: preset.plusScore,
    minusScore: preset.minusScore,
    netScore,
    score: netScore,
    positiveEventCount: preset.positiveEventCount,
    negativeEventCount: preset.negativeEventCount,
    eventCount: preset.positiveEventCount + preset.negativeEventCount,
  };
});

const demoTeacherScoreSummaries: LeaderReportTeacherScoreSummary[] = [
  { teacherId: 't1', teacherName: '周老师', plusScore: 128, minusScore: 12, netScore: 116 },
  { teacherId: 't2', teacherName: '林老师', plusScore: 96, minusScore: 8, netScore: 88 },
  { teacherId: 't3', teacherName: '陈老师', plusScore: 74, minusScore: 20, netScore: 54 },
  { teacherId: 't4', teacherName: '赵老师', plusScore: 82, minusScore: 36, netScore: 46 },
  { teacherId: 't5', teacherName: '刘老师', plusScore: 68, minusScore: 18, netScore: 50 },
  { teacherId: 't6', teacherName: '黄老师', plusScore: 55, minusScore: 22, netScore: 33 },
  { teacherId: 't7', teacherName: '吴老师', plusScore: 44, minusScore: 7, netScore: 37 },
  { teacherId: 't8', teacherName: '何老师', plusScore: 39, minusScore: 26, netScore: 13 },
  { teacherId: 't9', teacherName: '马老师', plusScore: 36, minusScore: 40, netScore: -4 },
  { teacherId: 't10', teacherName: '郑老师', plusScore: 30, minusScore: 12, netScore: 18 },
  { teacherId: 't11', teacherName: '王老师', plusScore: 24, minusScore: 29, netScore: -5 },
  { teacherId: 't12', teacherName: '孙老师', plusScore: 21, minusScore: 6, netScore: 15 },
  { teacherId: 't13', teacherName: '冯老师', plusScore: 16, minusScore: 18, netScore: -2 },
  { teacherId: 't14', teacherName: '许老师', plusScore: 12, minusScore: 3, netScore: 9 },
  { teacherId: 't15', teacherName: '高老师', plusScore: 8, minusScore: 11, netScore: -3 },
  { teacherId: 't16', teacherName: '孙主任', plusScore: 2, minusScore: 0, netScore: 2 },
];

const scaleEvaluationRecords = (records: number, scale: number) => Math.max(records === 0 ? 0 : 1, Math.round(records * scale));

const scaleDemoGradeCoverage = (grade: LeaderReportGradeCoverage, scale: number): LeaderReportGradeCoverage => ({
  ...grade,
  evaluationRecords: scaleEvaluationRecords(grade.evaluationRecords, scale),
  classes: grade.classes.map(item => ({
    ...item,
    evaluationRecords: scaleEvaluationRecords(item.evaluationRecords, scale),
  })),
});

const scaleDemoTeacher = (teacher: LeaderReportTeacherUsage, scale: number): LeaderReportTeacherUsage => {
  if (scale === 1) return teacher;
  const records = Math.max(teacher.records === 0 ? 0 : 1, Math.round(teacher.records * scale));
  const evaluationCount = Math.max((teacher.evaluationCount ?? 0) === 0 ? 0 : 1, Math.round((teacher.evaluationCount ?? 0) * scale));
  const coveredStudents = Math.min(620, Math.round(teacher.coveredStudents * Math.sqrt(scale)));
  return {
    ...teacher,
    records,
    evaluationCount,
    coveredStudents,
    lastUsedAt: scale < 0.3 && teacher.records < 10 ? '今日未使用' : teacher.lastUsedAt,
  };
};

const getDateTime = (dateValue: string) => {
  const time = new Date(`${dateValue}T00:00:00`).getTime();
  return Number.isFinite(time) ? time : NaN;
};

const getCustomPeriodScale = (range: LeaderReportDateRange) => {
  const startTime = getDateTime(range.startDate);
  const endTime = getDateTime(range.endDate);
  if (!Number.isFinite(startTime) || !Number.isFinite(endTime) || startTime > endTime) {
    return demoPeriodScale.week;
  }

  const days = Math.floor((endTime - startTime) / 86400000) + 1;
  const weekBasedScale = days / 7;
  return Math.max(0.18, Math.min(demoPeriodScale.term, weekBasedScale));
};

const scaleDemoIndicatorUsage = (
  groups: LeaderReportIndicatorGroupUsage[],
  scale: number,
): LeaderReportIndicatorGroupUsage[] => groups.map(group => ({
  ...group,
  children: group.children.map(second => ({
    ...second,
    children: second.children.map(third => {
      const count = Math.round(third.weekCount * scale);
      return {
        ...third,
        weekCount: count,
        monthCount: count,
        termCount: count,
      };
    }),
  })),
}));

const normalizeInputSources = (sources: LeaderReportInputSource[]) => {
  const total = sources.reduce((sum, source) => sum + toSafeCount(source.percent), 0);
  if (total === 0) return sources.map(source => ({ ...source, percent: 0 }));
  return sources.map(source => ({ ...source, percent: Math.round((toSafeCount(source.percent) / total) * 100) }));
};

const normalizeIndicatorUsage = (groups: LeaderReportIndicatorGroupUsage[]): LeaderReportIndicatorGroupUsage[] => groups.map(group => ({
  ...group,
  children: group.children.map(second => ({
    ...second,
    children: second.children.map(third => ({
      ...third,
      weekCount: toSafeCount(third.weekCount),
      monthCount: toSafeCount(third.monthCount),
      termCount: toSafeCount(third.termCount),
    })),
  })),
}));

export const createLeaderReportSnapshot = ({
  period,
  teachers,
  gradeCoverages,
  inputSources,
  fiveEducationStats,
  teacherScoreSummaries,
  indicatorUsage = demoIndicatorUsage,
}: {
  period: LeaderReportPeriod;
  teachers: LeaderReportTeacherUsage[];
  gradeCoverages: LeaderReportGradeCoverage[];
  inputSources: LeaderReportInputSource[];
  fiveEducationStats: LeaderReportFiveEducationStat[];
  teacherScoreSummaries: LeaderReportTeacherScoreSummary[];
  indicatorUsage?: LeaderReportIndicatorGroupUsage[];
}): LeaderReportSnapshot => {
  const normalizedTeachers = teachers.map(teacher => ({
    ...teacher,
    records: toSafeCount(teacher.records),
    evaluationCount: toSafeCount(teacher.evaluationCount ?? teacher.records),
    coveredStudents: toSafeCount(teacher.coveredStudents),
    individualEvaluationRate: rate(teacher.individualEvaluationRate ?? 0, 100),
  }));
  const normalizedGrades = gradeCoverages.map(grade => ({
    ...grade,
    covered: Math.min(toSafeCount(grade.covered), toSafeCount(grade.total)),
    total: toSafeCount(grade.total),
    evaluationRecords: toSafeCount(grade.evaluationRecords),
    classes: grade.classes.map(item => ({
      ...item,
      covered: Math.min(toSafeCount(item.covered), toSafeCount(item.total)),
      total: toSafeCount(item.total),
      evaluationRecords: toSafeCount(item.evaluationRecords),
    })),
  }));
  const normalizedFiveEducationStats = fiveEducationStats.map(item => {
    const plusScore = toSafeCount(item.plusScore);
    const minusScore = toSafeCount(item.minusScore);
    const netScore = toSafeScore(item.netScore ?? plusScore - minusScore);
    const positiveEventCount = toSafeCount(item.positiveEventCount);
    const negativeEventCount = toSafeCount(item.negativeEventCount);
    return {
      ...item,
      plusScore,
      minusScore,
      netScore,
      score: toSafeScore(item.score ?? netScore),
      positiveEventCount,
      negativeEventCount,
      eventCount: positiveEventCount + negativeEventCount,
    };
  });
  const normalizedTeacherScoreSummaries = teacherScoreSummaries.map(item => {
    const plusScore = toSafeCount(item.plusScore);
    const minusScore = toSafeCount(item.minusScore);
    return {
      ...item,
      plusScore,
      minusScore,
      netScore: toSafeScore(item.netScore ?? plusScore - minusScore),
    };
  });
  const activeRanking = [...normalizedTeachers].sort((a, b) => b.records - a.records || b.coveredStudents - a.coveredStudents);
  const lowRanking = [...normalizedTeachers].sort((a, b) => a.records - b.records || a.coveredStudents - b.coveredStudents);
  const activeTeachers = normalizedTeachers.filter(teacher => teacher.records > 0).length;
  const totalTeachers = normalizedTeachers.length;
  const totalRecords = normalizedTeachers.reduce((sum, teacher) => sum + teacher.records, 0);
  const totalEvaluationCount = normalizedTeachers.reduce((sum, teacher) => sum + teacher.evaluationCount, 0);
  const totalCoveredStudents = normalizedGrades.reduce((sum, grade) => sum + grade.covered, 0);
  const totalStudents = normalizedGrades.reduce((sum, grade) => sum + grade.total, 0);

  return {
    period,
    teachers: normalizedTeachers,
    activeRanking,
    lowRanking,
    gradeCoverages: normalizedGrades,
    inputSources: normalizeInputSources(inputSources),
    fiveEducationStats: normalizedFiveEducationStats,
    teacherScoreSummaries: normalizedTeacherScoreSummaries,
    indicatorUsage: normalizeIndicatorUsage(indicatorUsage),
    summary: {
      activeTeachers,
      totalTeachers,
      totalRecords,
      totalEvaluationCount,
      totalCoveredStudents,
      totalStudents,
      teacherPercent: rate(activeTeachers, totalTeachers),
      studentPercent: rate(totalCoveredStudents, totalStudents),
    },
  };
};

export const getLeaderReportSnapshot = async (query: LeaderReportQuery) => {
  // 后续接入真实后端时，只需要在这里替换为 fetch/API client，并继续返回 LeaderReportSnapshot。
  const { period } = query;
  const scale = period === 'custom' ? getCustomPeriodScale(query) : demoPeriodScale[period];
  const indicatorUsage = period === 'custom' ? scaleDemoIndicatorUsage(demoIndicatorUsage, scale) : demoIndicatorUsage;

  return createLeaderReportSnapshot({
    period,
    teachers: demoTeacherUsageBase.map(teacher => scaleDemoTeacher(teacher, scale)),
    gradeCoverages: demoGradeCoverages.map(grade => scaleDemoGradeCoverage(grade, scale)),
    inputSources: demoInputSources,
    fiveEducationStats: demoFiveEducationStats.map(item => {
      const plusScore = Math.round(item.plusScore * scale);
      const minusScore = Math.round(item.minusScore * scale);
      const netScore = plusScore - minusScore;
      const positiveEventCount = Math.round(item.positiveEventCount * scale);
      const negativeEventCount = Math.round(item.negativeEventCount * scale);
      return {
        ...item,
        plusScore,
        minusScore,
        netScore,
        score: netScore,
        positiveEventCount,
        negativeEventCount,
        eventCount: positiveEventCount + negativeEventCount,
      };
    }),
    teacherScoreSummaries: demoTeacherScoreSummaries.map(item => {
      const plusScore = Math.round(item.plusScore * scale);
      const minusScore = Math.round(item.minusScore * scale);
      return {
        ...item,
        plusScore,
        minusScore,
        netScore: plusScore - minusScore,
      };
    }),
    indicatorUsage,
  });
};
