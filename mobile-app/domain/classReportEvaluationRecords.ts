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
  const startMs = new Date(`${start}T08:00:00Z`).getTime();
  const endMs = new Date(`${end}T08:00:00Z`).getTime();
  return Array.from({ length: Math.min(count, students.length) }, (_, index) => {
    const student = students[index];
    const teacher = teachers[index % teachers.length];
    const path = paths[index % paths.length];
    const levelOne = path[0] ?? '综合成长';
    const leaf = path.at(-1) ?? levelOne;
    const negativeCount = count - positiveCount;
    const negative = Math.floor((index + 1) * negativeCount / count) > Math.floor(index * negativeCount / count);
    const scoreChange = negative ? -1 : (index % 5 === 0 ? 3 : 2);
    const timestamp = endMs - Math.round((endMs - startMs) * index / Math.max(1, count - 1));
    const date = new Date(timestamp + 8 * 3600000).toISOString().slice(0, 16).replace('T', ' ');
    const studentHash = Array.from(student.id).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);

    // 演示存量手动标签：仅给部分正向记录分配稳定标签，保留一定比例未覆盖学生以便老师体验客观覆盖自查。
    const tagIds: string[] = [];
    if (scoreChange > 0) {
      if ((studentHash % 10) < 6 && index % 2 === 0) {
        tagIds.push('tag_typical_event');
      }
      if ((studentHash + index) % 7 === 0) {
        tagIds.push('tag_home_school');
      }
      if ((studentHash + index) % 9 === 0) {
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
      const extraPath = paths[(index + 1) % paths.length];
      if (extraPath && extraPath.join('/') !== path.join('/')) {
        additionalIndicatorScores = [
          {
            indicatorPath: [...extraPath],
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
