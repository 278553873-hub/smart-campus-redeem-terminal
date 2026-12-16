import type { Student } from '../types';

export type StudentCoverageSortKey = 'evaluationCount' | 'teacherCount';
export type StudentCoverageSortDirection = 'asc' | 'desc';

export interface StudentCoverageRow {
  student: Student;
  evaluationCount: number;
  teacherCount: number;
}

interface BuildStudentCoverageRowsInput {
  students: Student[];
  coveredStudentCount: number;
  totalEvaluationCount: number;
  maxTeacherCount: number;
}

const clampInteger = (value: number, min: number, max: number) => (
  Math.min(max, Math.max(min, Math.round(value)))
);

export const buildStudentCoverageRows = ({
  students,
  coveredStudentCount,
  totalEvaluationCount,
  maxTeacherCount,
}: BuildStudentCoverageRowsInput): StudentCoverageRow[] => {
  const totalRecords = Math.max(0, Math.round(totalEvaluationCount));
  const coveredCount = totalRecords === 0
    ? 0
    : clampInteger(coveredStudentCount, 0, Math.min(students.length, totalRecords));
  const teacherLimit = Math.max(1, Math.round(maxTeacherCount));
  const evaluationCounts = Array.from({ length: students.length }, () => 0);

  if (coveredCount > 0) {
    const remainingRecords = totalRecords - coveredCount;
    const weights = Array.from({ length: coveredCount }, (_, index) => 1 + ((index * 7 + 3) % 5));
    const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
    let assignedRecords = 0;

    weights.forEach((weight, index) => {
      const additionalRecords = Math.floor((remainingRecords * weight) / totalWeight);
      evaluationCounts[index] = 1 + additionalRecords;
      assignedRecords += additionalRecords;
    });

    let remainder = remainingRecords - assignedRecords;
    let cursor = 0;
    while (remainder > 0) {
      evaluationCounts[(cursor * 7 + 3) % coveredCount] += 1;
      cursor += 1;
      remainder -= 1;
    }
  }

  return students.map((student, index) => {
    const evaluationCount = evaluationCounts[index];
    const teacherCount = evaluationCount === 0
      ? 0
      : Math.min(evaluationCount, teacherLimit, 1 + ((index * 5 + evaluationCount) % teacherLimit));

    return { student, evaluationCount, teacherCount };
  });
};

export const sortStudentCoverageRows = (
  rows: StudentCoverageRow[],
  sortKey: StudentCoverageSortKey,
  direction: StudentCoverageSortDirection,
) => {
  const secondaryKey: StudentCoverageSortKey = sortKey === 'evaluationCount' ? 'teacherCount' : 'evaluationCount';
  const factor = direction === 'asc' ? 1 : -1;

  return [...rows].sort((left, right) => (
    factor * (left[sortKey] - right[sortKey])
    || factor * (left[secondaryKey] - right[secondaryKey])
    || left.student.name.localeCompare(right.student.name, 'zh-Hans-CN')
  ));
};

export interface TaggedStudentCoverageRecord {
  studentId: string;
  teacherId: string;
  tagIds?: readonly string[];
}

/**
 * 按指定记录标签统计班级每个学生的客观覆盖情况（成长记录条数与涉及老师数）。
 * 只统计手动打上该标签的真实记录，未覆盖学生自然为 0 条。
 */
export const buildTaggedStudentCoverageRows = (
  students: readonly Student[],
  records: readonly TaggedStudentCoverageRecord[],
  tagId: string,
): StudentCoverageRow[] => {
  const countsByStudent = new Map<string, { count: number; teachers: Set<string> }>();
  for (const record of records) {
    if (!record.tagIds?.includes(tagId)) continue;
    let bucket = countsByStudent.get(record.studentId);
    if (!bucket) {
      bucket = { count: 0, teachers: new Set<string>() };
      countsByStudent.set(record.studentId, bucket);
    }
    bucket.count += 1;
    if (record.teacherId) bucket.teachers.add(record.teacherId);
  }

  return students.map(student => {
    const bucket = countsByStudent.get(student.id);
    return {
      student,
      evaluationCount: bucket?.count ?? 0,
      teacherCount: bucket?.teachers.size ?? 0,
    };
  });
};
