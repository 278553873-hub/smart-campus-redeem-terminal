export interface StudentEvaluationRecordSnapshot {
  evaluation_date: string;
  indicatorPath: string[];
  scoreChange: number;
  aiComment: string;
}

export interface StudentEvaluationRecordRevision {
  id: string;
  editedAt: string;
  editedByTeacherId: string;
  editedByTeacherName: string;
  reason: string;
  previous: StudentEvaluationRecordSnapshot;
}

export interface StudentEvaluationRecord extends StudentEvaluationRecordSnapshot {
  additionalIndicatorScores?: readonly {
    indicatorPath: string[];
    /** 分值大小，正负方向由所属事件统一决定。 */
    points: number;
  }[];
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
    ...(record.additionalIndicatorScores ?? []).map(({ indicatorPath, points }) => ({
      indicatorPath,
      scoreChange: Math.abs(points) * direction,
    })),
  ];
};

export interface StudentEvaluationRecordUpdate {
  evaluation_date: string;
  indicatorPath: string[];
  scoreChange: number;
  aiComment: string;
  reason: string;
}

export const syncEvaluationTimestampDate = (
  timestamp: string | undefined,
  nextDate: string,
): string | undefined => {
  if (!timestamp) return nextDate;
  const timeMatch = timestamp.match(/\b(\d{2}:\d{2}(?::\d{2})?)/);
  return timeMatch ? `${nextDate} ${timeMatch[1]}` : nextDate;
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
    reason: update.reason,
    previous: {
      evaluation_date: record.evaluation_date,
      indicatorPath: [...record.indicatorPath],
      scoreChange: record.scoreChange,
      aiComment: record.aiComment,
    },
  };
  return {
    ...record,
    evaluation_date: update.evaluation_date,
    timestamp: syncEvaluationTimestampDate(record.timestamp, update.evaluation_date),
    indicatorPath: [...update.indicatorPath],
    scoreChange: update.scoreChange,
    aiComment: update.aiComment,
    isBad: update.scoreChange < 0,
    revisions: [...(record.revisions ?? []), revision],
  };
};
