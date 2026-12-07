import { getSchoolDate, getStudentTermForDate } from './studentTerms.ts';

export interface GroupEvaluationRecord {
  id: string;
  groupId: string;
  scoreChange: number;
}

export interface GroupPerformanceSummary {
  netScore: number;
  praiseCount: number;
  criticismCount: number;
  praiseScore: number;
  criticismScore: number;
}

export const summarizeGroupPerformance = (
  records: Pick<GroupEvaluationRecord, 'groupId' | 'scoreChange'>[],
  groupId: string,
): GroupPerformanceSummary => records.reduce<GroupPerformanceSummary>((summary, record) => {
  if (record.groupId !== groupId) return summary;
  return {
    netScore: summary.netScore + record.scoreChange,
    praiseCount: summary.praiseCount + (record.scoreChange > 0 ? 1 : 0),
    criticismCount: summary.criticismCount + (record.scoreChange < 0 ? 1 : 0),
    praiseScore: summary.praiseScore + (record.scoreChange > 0 ? record.scoreChange : 0),
    criticismScore: summary.criticismScore + (record.scoreChange < 0 ? Math.abs(record.scoreChange) : 0),
  };
}, {
  netScore: 0,
  praiseCount: 0,
  criticismCount: 0,
  praiseScore: 0,
  criticismScore: 0,
});

// Demo fallback only. Production summaries come from confirmed records targeting the group ID.
export const createDemoGroupPerformanceSummary = (groupId: string): GroupPerformanceSummary => {
  const seed = Array.from(groupId).reduce((total, character) => total + character.charCodeAt(0), 0);
  const praiseCount = 5 + (seed % 12);
  const criticismCount = seed % 4;
  return {
    praiseCount,
    criticismCount,
    praiseScore: praiseCount * (1 + (seed % 4)),
    criticismScore: criticismCount * (1 + (seed % 3)),
    netScore: praiseCount * (1 + (seed % 4)) - criticismCount * (1 + (seed % 3)),
  };
};

export const GROUP_SCORING_RULES = [
  '评价整组时，小组和每位有效组员同时计分。',
  '只评价部分组员，或语音只报学生姓名时，只给学生计分。',
  '小组每学期开学时自动清零，也可手动清除所选小组积分。',
] as const;

export const getCurrentGroupTerm = (now = new Date()) => getStudentTermForDate(getSchoolDate(now));

export function countsTowardsGroupScore(occurredDate: string, recordedAt?: string, resetAt?: string, now = new Date()) {
  const term = getCurrentGroupTerm(now);
  if (occurredDate < term.startDate || occurredDate > term.endDate) return false;
  return !resetAt || (recordedAt ? Date.parse(recordedAt) > Date.parse(resetAt) : occurredDate > getSchoolDate(new Date(resetAt)));
}
