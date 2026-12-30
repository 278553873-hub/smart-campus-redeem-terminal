import type { Student } from '../types';
import type { StudentEvaluationAdditionalScore, StudentEvaluationRecord } from '../views/student-evaluation/types';
import type { ReportTimeRange } from './classReportSource';

export interface ClassReportEvaluationRecord extends StudentEvaluationRecord {
  studentId: string;
  studentName: string;
  studentNo?: string;
  studentAvatar?: string;
  studentGender?: Student['gender'];
  classId?: string;
  className?: string;
}

export function getClassReportRecordRange(period: Exclude<ReportTimeRange, 'custom'>, today: string) {
  if (period === 'day') return { start: today, end: today };
  if (period === 'month') return { start: `${today.slice(0, 7)}-01`, end: today };
  if (period === 'semester') {
    const year = Number(today.slice(0, 4));
    const month = Number(today.slice(5, 7));
    return { start: month >= 9 ? `${year}-09-01` : month <= 1 ? `${year - 1}-09-01` : `${year}-02-01`, end: today };
  }
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - ((weekday + 6) % 7));
  return { start: date.toISOString().slice(0, 10), end: today };
}

const POSITIVE_SCENE_TEMPLATES: readonly ((studentName: string, leaf: string, levelOne: string) => {
  description: string;
  aiComment: string;
})[] = [
  (studentName, leaf, levelOne) => ({
    description: `${studentName}今天在${leaf}环节表现突出，全程专注投入，给同学们起了很好的带头作用。`,
    aiComment: `${leaf}积极主动、表现优异，展现出良好的${levelOne}素养，值得肯定与表扬。`,
  }),
  (studentName, leaf) => ({
    description: `${studentName}在${leaf}时态度认真，不仅高质量完成任务，还主动配合小组与班级安排。`,
    aiComment: `${leaf}态度端正、行动自觉，能够稳定保持良好习惯，继续加油！`,
  }),
  (studentName, leaf, levelOne) => ({
    description: `观察到${studentName}近期在${leaf}方面进步明显，细节落实到位，值得鼓励。`,
    aiComment: `近期在${leaf}中稳步进步，${levelOne}表现亮眼，希望把这份好状态一直延续下去。`,
  }),
  (studentName, leaf) => ({
    description: `${studentName}主动做好${leaf}，自觉遵守班级规范，身边同学也纷纷向他学习。`,
    aiComment: `${leaf}自觉自律，用实际行动传递正向能量，为班级添彩。`,
  }),
];

const NEGATIVE_SCENE_TEMPLATES: readonly ((studentName: string, leaf: string) => {
  description: string;
  aiComment: string;
})[] = [
  (studentName, leaf) => ({
    description: `${studentName}今天在${leaf}方面有所疏忽，经老师现场提醒后已及时调整。`,
    aiComment: `${leaf}环节出现小疏忽，老师提醒后能够配合纠正，后续请多留心保持规范。`,
  }),
  (studentName, leaf) => ({
    description: `检查发现${studentName}在${leaf}时专注度不够，尚未完全达到日常要求，需要跟进改进。`,
    aiComment: `${leaf}方面仍需加强自我约束，建议设定每日小目标，逐步养成稳定好习惯。`,
  }),
  (studentName, leaf) => ({
    description: `${studentName}本次在${leaf}上准备不够充分，已沟通具体改进要求。`,
    aiComment: `本次${leaf}有待改进，期待接下来及时调整状态，争取看到明显进步。`,
  }),
];

const DEMO_VOICE_DURATIONS = ['00:07', '00:09', '00:11', '00:14'] as const;

/** 与报告同口径的演示明细；正式接入时由记录接口提供原始记录。 */
export function buildClassReportEvaluationRecords({
  classId,
  className,
  studentCounts,
  count,
  positiveCount,
  paths,
  teachers,
  start,
  end,
}: {
  classId: string;
  className?: string;
  studentCounts: { student: Student; evaluationCount: number }[];
  count: number;
  positiveCount: number;
  paths: readonly (readonly string[])[];
  teachers: { id: string; name: string }[];
  start: string;
  end: string;
}): ClassReportEvaluationRecord[] {
  if (!count || !teachers.length || !paths.length || !studentCounts.length) return [];
  const remaining = studentCounts.map(row => ({ ...row }));
  const students: Student[] = [];
  while (remaining.some(row => row.evaluationCount > 0) && students.length < count) {
    for (const row of remaining) {
      if (row.evaluationCount <= 0 || students.length >= count) continue;
      students.push(row.student);
      row.evaluationCount -= 1;
    }
  }
  if (!students.length) return [];
  const totalLen = Math.min(count, students.length);
  const targetNegativeCount = Math.min(totalLen, Math.max(0, totalLen - positiveCount));
  const hashStudentId = (id: string) => Array.from(id).reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 7);

  // 将负向记录真实集中于少数需关注学生（同时严格锁定全班总条数、正负条数及每人总记录条数不变）：
  // 短周期内优先避开「尚美」维度以真实呈现单维度零扣分安心态，且每位需关注学生仍保留正向记录体现“功过并存”。
  const uniqueIds = Array.from(new Set(students.slice(0, totalLen).map(stu => stu.id)));
  const focusStudentCount = uniqueIds.length >= 6
    ? Math.max(3, Math.min(12, Math.round(uniqueIds.length * 0.24)))
    : uniqueIds.length;
  const focusStudentIds = new Set(
    [...uniqueIds]
      .sort((left, right) => (hashStudentId(left) % 97) - (hashStudentId(right) % 97) || left.localeCompare(right))
      .slice(0, focusStudentCount),
  );

  const slotsByStudent = new Map<string, number>();
  for (let idx = 0; idx < totalLen; idx += 1) {
    const id = students[idx].id;
    slotsByStudent.set(id, (slotsByStudent.get(id) ?? 0) + 1);
  }

  const negativeIndices = new Set<number>();
  const negAssignedByStudent = new Map<string, number>();
  const suppressAestheticNegative = targetNegativeCount > 0 && targetNegativeCount < 100 && paths.length >= 4;

  const tryAssignPass = (onlyFocusStudents: boolean, skipAesthetic: boolean, capPerStudent: boolean) => {
    for (let idx = 0; idx < totalLen && negativeIndices.size < targetNegativeCount; idx += 1) {
      if (negativeIndices.has(idx)) continue;
      const stu = students[idx];
      if (onlyFocusStudents && !focusStudentIds.has(stu.id)) continue;
      const rootLabel = paths[idx % paths.length]?.[0];
      if (skipAesthetic && rootLabel === '尚美') continue;
      if (capPerStudent) {
        const totalForStu = slotsByStudent.get(stu.id) ?? 1;
        const maxNegForStu = Math.max(1, Math.floor(totalForStu * 0.65));
        if ((negAssignedByStudent.get(stu.id) ?? 0) >= maxNegForStu) continue;
      }
      negativeIndices.add(idx);
      negAssignedByStudent.set(stu.id, (negAssignedByStudent.get(stu.id) ?? 0) + 1);
    }
  };

  if (targetNegativeCount > 0) {
    if (uniqueIds.length >= 6) {
      tryAssignPass(true, suppressAestheticNegative, true);
      tryAssignPass(true, false, true);
      tryAssignPass(false, suppressAestheticNegative, true);
      tryAssignPass(false, false, false);
    } else {
      for (let idx = 0; idx < totalLen; idx += 1) {
        const isNeg = Math.floor(((idx + 1) * targetNegativeCount) / totalLen) > Math.floor((idx * targetNegativeCount) / totalLen);
        if (isNeg) negativeIndices.add(idx);
      }
      tryAssignPass(false, false, false);
    }
  }

  const startMs = new Date(`${start}T08:00:00Z`).getTime();
  const endMs = new Date(`${end}T08:00:00Z`).getTime();
  return Array.from({ length: totalLen }, (_, index) => {
    const student = students[index];
    const teacher = teachers[index % teachers.length];
    const path = paths[index % paths.length];
    const levelOne = path[0] ?? '综合成长';
    const leaf = path.at(-1) ?? levelOne;
    const negative = negativeIndices.has(index);
    const studentHash = Array.from(student.id).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const scoreChange = negative
      ? -(1 + ((index + studentHash) % 3))
      : (index % 5 === 0 ? 3 : 2);
    const timestamp = endMs - Math.round((endMs - startMs) * index / Math.max(1, count - 1));
    const date = new Date(timestamp + 8 * 3600000).toISOString().slice(0, 16).replace('T', ' ');

    // 演示存量手动标签：仅给部分正向记录分配稳定标签，保留一定比例未覆盖学生以便老师体验客观覆盖自查。
    const tagIds: string[] = [];
    if (scoreChange > 0) {
      if ((studentHash % 10) < 6 && index % 2 === 0) {
        tagIds.push('tag_typical_event');
      }
      if ((studentHash + index) % 7 === 0) {
        tagIds.push('tag_growth_highlight');
      }
    }

    const copyBuilder = scoreChange > 0
      ? POSITIVE_SCENE_TEMPLATES[(index + studentHash) % POSITIVE_SCENE_TEMPLATES.length]
      : NEGATIVE_SCENE_TEMPLATES[(index + studentHash) % NEGATIVE_SCENE_TEMPLATES.length];
    const copy = scoreChange > 0
      ? (copyBuilder as (s: string, l: string, l1: string) => { description: string; aiComment: string })(student.name, leaf, levelOne)
      : (copyBuilder as (s: string, l: string) => { description: string; aiComment: string })(student.name, leaf);

    const isVoice = (index + studentHash) % 4 === 1;
    const audioDuration = isVoice ? DEMO_VOICE_DURATIONS[(index + studentHash) % DEMO_VOICE_DURATIONS.length] : undefined;

    let additionalIndicatorScores: StudentEvaluationAdditionalScore[] | undefined;
    if (scoreChange > 0 && paths.length > 1 && index % 9 === 3) {
      // 仅在同二级指标下附带额外三级细项加分，确保一/二级指标记录条数与评价明细筛选条数 100% 严丝合缝
      const sameBranchExtra = paths.find(
        candidate => candidate[0] === path[0] && candidate[1] === path[1] && candidate[2] !== path[2],
      );
      if (sameBranchExtra) {
        additionalIndicatorScores = [
          {
            indicatorPath: [...sameBranchExtra],
            points: 1,
            scoreChange: 1,
          },
        ];
      }
    }

    const resolvedClassName = className || student.class || undefined;

    return {
      id: `${classId}:${start}:${end}:${index}`,
      studentId: student.id,
      studentName: student.name,
      ...(student.studentNo ? { studentNo: student.studentNo } : {}),
      ...(student.avatar ? { studentAvatar: student.avatar } : {}),
      ...(student.gender ? { studentGender: student.gender } : {}),
      classId,
      ...(resolvedClassName ? { className: resolvedClassName } : {}),
      source: 'school',
      sourceType: isVoice ? 'voice' : 'text',
      ...(isVoice ? { audioDuration, audioTranscript: copy.description } : {}),
      teacherId: teacher.id,
      teacherName: teacher.name,
      evaluation_date: date,
      timestamp: date,
      indicatorPath: [...path],
      ...(additionalIndicatorScores ? { additionalIndicatorScores } : {}),
      scoreChange,
      isBad: scoreChange < 0,
      description: copy.description,
      aiComment: copy.aiComment,
      ...(tagIds.length > 0 ? { tagIds } : {}),
    };
  });
}
