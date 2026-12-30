export interface StudentEvaluationRecordSnapshot {
  evaluation_date: string;
  indicatorPath: string[];
  scoreChange: number;
  aiComment: string;
  images?: string[];
  tagIds?: string[];
}

export interface StudentEvaluationRecordRevision {
  id: string;
  editedAt: string;
  editedByTeacherId: string;
  editedByTeacherName: string;
  reason: string;
  previous: StudentEvaluationRecordSnapshot;
}

export interface StudentEvaluationAdditionalScore {
  indicatorPath: string[];
  /** 分值大小，正负方向由所属事件统一决定（旧数据兼容）。 */
  points: number;
  /** 显式有符号分值（支持同一条记录下不同指标各自加分/扣分或 0 分）。 */
  scoreChange?: number;
}

export interface StudentEvaluationRecord extends StudentEvaluationRecordSnapshot {
  additionalIndicatorScores?: readonly StudentEvaluationAdditionalScore[];
  source?: 'school' | 'parent';
  sourceType?: 'text' | 'voice';
  audioDuration?: string;
  audioTranscript?: string;
  guardianRelation?: string;
  images?: string[];
  timestamp?: string;
  id: string;
  isBad: boolean;
  description: string;
  teacherId: string;
  teacherName: string;
  auditReason?: string;
  revisions?: StudentEvaluationRecordRevision[];
}

export const isNegativeStudentEvaluation = (record: StudentEvaluationRecord): boolean => (
  record.isBad || (Number.isFinite(record.scoreChange) && record.scoreChange < 0)
);

export const getStudentEvaluationIndicatorScores = (record: StudentEvaluationRecord) => {
  const direction = isNegativeStudentEvaluation(record) ? -1 : 1;
  return [
    { indicatorPath: record.indicatorPath, scoreChange: record.scoreChange },
    ...(record.additionalIndicatorScores ?? []).map(({ indicatorPath, points, scoreChange }) => ({
      indicatorPath,
      scoreChange: typeof scoreChange === 'number' && Number.isFinite(scoreChange)
        ? scoreChange
        : Math.abs(points) * direction,
    })),
  ];
};

export interface StudentEvaluationRecordUpdate {
  evaluation_date: string;
  indicatorPath: string[];
  scoreChange: number;
  additionalIndicatorScores?: readonly StudentEvaluationAdditionalScore[];
  aiComment: string;
  images?: string[];
  tagIds?: string[];
  reason?: string;
}

export const syncEvaluationTimestampDate = (
  timestamp: string | undefined,
  nextDate: string,
): string | undefined => {
  const pureDate = nextDate.slice(0, 10) || nextDate;
  if (!timestamp) return pureDate;
  const timeMatch = timestamp.match(/\b(\d{2}:\d{2}(?::\d{2})?)/);
  return timeMatch ? `${pureDate} ${timeMatch[1]}` : pureDate;
};

export const buildUpdatedStudentEvaluationRecord = (
  record: StudentEvaluationRecord,
  update: StudentEvaluationRecordUpdate,
  editorId: string,
  editorName: string,
): StudentEvaluationRecord => {
  const revision: StudentEvaluationRecordRevision = {
    id: `${record.id}-${Date.now()}`,
    editedAt: new Date().toISOString(),
    editedByTeacherId: editorId,
    editedByTeacherName: editorName,
    reason: update.reason?.trim() ?? '',
    previous: {
      evaluation_date: record.evaluation_date,
      indicatorPath: [...record.indicatorPath],
      scoreChange: record.scoreChange,
      aiComment: record.aiComment,
      ...(record.images ? { images: [...record.images] } : {}),
      ...(record.tagIds ? { tagIds: [...record.tagIds] } : {}),
    },
  };
  const nextAdditional = update.additionalIndicatorScores !== undefined
    ? update.additionalIndicatorScores.map(item => ({
      indicatorPath: [...item.indicatorPath],
      points: Math.abs(item.points),
      ...(typeof item.scoreChange === 'number' && Number.isFinite(item.scoreChange)
        ? { scoreChange: item.scoreChange }
        : {}),
    }))
    : record.additionalIndicatorScores;
  const allScoreChanges = [
    update.scoreChange,
    ...(nextAdditional ?? []).map(item => (
      typeof item.scoreChange === 'number' && Number.isFinite(item.scoreChange)
        ? item.scoreChange
        : Math.abs(item.points) * (update.scoreChange < 0 ? -1 : 1)
    )),
  ];
  const hasNegative = allScoreChanges.some(value => value < 0);
  const hasPositive = allScoreChanges.some(value => value > 0);
  return {
    ...record,
    evaluation_date: update.evaluation_date,
    timestamp: syncEvaluationTimestampDate(record.timestamp, update.evaluation_date),
    indicatorPath: [...update.indicatorPath],
    scoreChange: update.scoreChange,
    additionalIndicatorScores: nextAdditional && nextAdditional.length > 0 ? nextAdditional : undefined,
    aiComment: update.aiComment,
    images: update.images !== undefined ? [...update.images] : record.images,
    tagIds: update.tagIds !== undefined ? [...update.tagIds] : record.tagIds,
    isBad: hasNegative && !hasPositive ? true : update.scoreChange < 0,
    revisions: [...(record.revisions ?? []), revision],
  };
};
