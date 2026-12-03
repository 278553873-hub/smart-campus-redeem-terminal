import type { Student } from '../types.ts';
import {
  clonePortraitContent,
  type InitialPortraitContent,
  type InitialPortraitDocument,
} from '../domain/studentInitialPortrait.ts';

/** 用户确认：演示阶段所有学生入口均沿用吴浩已获学校认可的示范内容，封面与人称自动适配当前学生，修改按学校与学生隔离。 */
export const STUDENT_INITIAL_IMAGING_REPORT = {
  id: 'student-initial-imaging-2026-10-30',
  title: '学生初成像（2026年10月30日）',
  date: '2026-10-30',
  studentName: '吴浩',
  templateId: 'cd-fuxiao-west-g1-initial-portrait-tool4',
  promptVersion: 'tool4-v2.0',
} as const;

export function initialImagingReportScope(spaceId: string, studentId: string) {
  return JSON.stringify([spaceId, studentId, STUDENT_INITIAL_IMAGING_REPORT.id]);
}

export function isInitialImagingReportInPeriod(startDate: string, endDate: string) {
  return startDate <= STUDENT_INITIAL_IMAGING_REPORT.date && STUDENT_INITIAL_IMAGING_REPORT.date <= endDate;
}

/** 对齐吴浩 2026-11-18 校方认可原稿的标准化 JSON 示范内容。 */
export const WUHAO_INITIAL_PORTRAIT_CONTENT: InitialPortraitContent = {
  observations: [
    {
      dimensionKey: 'temperament',
      parent: '家长眼里的他执着、好胜，也很热情，到了陌生的小朋友中，很快就会主动交朋友。',
      child: '他觉得自己是个“乖孩子”。这次和老师聊天时，有些害羞，说得不多。',
      teacher: '和老师说话时还有些放不开，回答问题有时很主动，有时需要老师先问一问。',
      temperamentJudgment: '家长与教师观察有差异',
      judgmentBody: null,
    },
    {
      dimensionKey: 'interest',
      parent: '爱跑爱跳，喜欢户外运动，也爱听故事、看绘本、编故事和玩角色扮演。',
      child: '喜欢搭积木、玩拼图，说起自己拿手的事，会提到打羽毛球，也会说起画画。',
      teacher: '自由活动时常在操场跑跑玩玩，老师还留意到，他经常表现出对画画的兴趣。',
      temperamentJudgment: null,
      judgmentBody: '兴趣方向：喜欢运动、画画，也愿意玩搭积木和拼图。',
    },
    {
      dimensionKey: 'social',
      parent: '乐意主动认识新朋友，也经常提起自己的好朋友。和同伴都想用同一样东西时，会有些不知道怎么办，可能会找大人帮忙。',
      child: '能说出好朋友的名字，平时和邻居小朋友玩得最多。',
      teacher: '老师看到过他主动关心或帮助别人。和小朋友闹了不愉快时，他会找老师帮忙。',
      temperamentJudgment: null,
      judgmentBody: '交往模式：愿意和小朋友亲近，碰到分歧时，还需要大人陪着一起想办法。',
    },
    {
      dimensionKey: 'difficulty',
      parent: '碰到生活里的小困难，往往会先找大人帮忙。',
      child: '',
      teacher: '遇到有些难的任务，会先看看别人怎么做，再跟着做。',
      temperamentJudgment: null,
      judgmentBody: '应对模式：会先求助，或看看别人怎么做；可以给他一点提示，再陪他自己试一步。',
    },
    {
      dimensionKey: 'expectation',
      parent: '希望他能把喜欢的事做得更好、学到本领，也盼着他慢慢学会守规则、懂得退让。',
      child: '最期待在学校玩，也盼着有一块电话手表。这次聊天时，没有提到担心的事。',
      teacher: '参加集体活动时，常需要老师单独提醒；听到要求后，也还需要多提醒几次。',
      temperamentJudgment: null,
      judgmentBody: '关切点：从他喜欢的活动开始，把要做的事说清楚，陪他练习跟上集体的安排。',
    },
  ],
  voices: {
    parent: [
      '“执着、好胜、热情”',
      '“孩子喜欢和好朋友一起运动、玩耍、分享美食。”',
    ],
    child: [
      '“打羽毛球”',
      '“有时画得很好，有时候画得不好”',
    ],
    teacher: [
      { context: '收拾自己的物品时', quote: '“提醒后能整理”' },
      { context: '遇到有难度的任务时', quote: '“观望模仿”' },
    ],
  },
  fiveEducations: {
    moral: '老师看到过他关心或帮助别人。和同伴闹了不愉快时，他也会找老师帮忙。',
    intellectual: '碰到新鲜事会好奇地问“为什么”。家长还提到，他能复述听过的故事，也能读一些简单的文字、做一些计算。',
    physical: '喜欢到户外跑跑跳跳，也觉得自己打羽毛球很拿手。家长说，他平时和周末的作息比较规律。',
    aesthetic: '喜欢画画、编故事和角色扮演。说起自己的画，他觉得有时画得很好，也有画得不够好的时候。',
    labor: '自己穿脱衣服、上厕所、扣纽扣和用剪刀，这些事他已经会做了。在学校整理物品时还需要提醒，吃饭时偶尔需要提醒或帮忙。',
  },
  threeCapabilities: {
    motivation: '碰到新鲜事物会问“为什么”“这是什么”；和老师聊到喜欢的活动时，眼睛会亮起来，明显兴奋。',
    judgment: '和同伴闹了不愉快时，知道找老师帮忙；遇到有些难的任务，会先看看别人怎么做，再跟着做。',
    creativity: '喜欢编故事、玩角色扮演，也喜欢搭积木、玩拼图。具体会编出什么故事、搭出什么样的东西，还可以接着听他讲、看他做。',
  },
  lightDirection: {
    childWant: { dimension: '求真', note: '' },
    childStrong: { dimension: '尚美', note: '觉得自己有时画得很好，也有画得不够好的时候' },
    parentPriority: [
      { dimension: '学活', note: '敢尝试、善于动手' },
      { dimension: '乐健', note: '身体棒、心态阳光' },
    ],
    teacherTendency: { dimension: '尚美', note: '经常表现出对画画的兴趣' },
    synthesis: '他自己和老师都提到了画画，可以从这份兴趣开始：让他挑想画的内容，画完后听他讲一讲；有不满意的地方，再陪他换个办法试试。留意他是否愿意把想法说出来、遇到不顺心时怎样继续。孩子想发展的“求真”，以及家长期待的“学活、乐健”，也可以在日常活动中慢慢了解。',
  },
  watchList: [
    {
      title: '哪些事能让他多投入一会儿',
      text: '做喜欢的事时，家长看到他能专注20分钟以上；课堂上，老师记录的是不到10分钟。两种场合不一样，可以慢慢看看：哪些活动能让他更投入，什么时候需要提醒。',
    },
    {
      title: '聊什么时，他更愿意开口',
      text: '他会主动认识小朋友，和老师聊天时却还有些害羞。可以从羽毛球、画画这些熟悉的话题聊起，给他一点时间，看看他在哪些时候说得更自在。',
    },
    {
      title: '碰到困难，怎样陪他试一步',
      text: '碰到困难时，他会先找大人，或看看别人怎么做。可以把一件事分成小小的一步，给一点提示，再等一等，看看他愿不愿意自己试试。',
    },
  ],
  message: {
    traits: ['爱运动', '喜欢编故事', '愿意交朋友'],
    mostNeedToBeUnderstood: '浩浩喜欢和小伙伴一起玩，对感兴趣的事也很有热情。和老师说话时还有些放不开，可以从他熟悉的话题聊起，耐心等一等，让他慢慢说。',
    companionStartPoint: '他画完画后愿不愿意讲讲自己的想法',
  },
  qualityMeta: {
    status: 'needs_review',
    missingFields: ['学生访谈未记录“面对困难的态度”具体回答，已在汇总表中留空'],
    conflicts: [
      {
        topic: '气质与社交主动性',
        detail: '家长反馈孩子在同伴中热情、主动交友；校内与老师单独交流时较为害羞放不开。',
      },
      {
        topic: '专注时长场景差异',
        detail: '在家做喜欢的事可专注 20 分钟以上，课堂常规任务中记录为不到 10 分钟。',
      },
    ],
    reviewNotes: [
      '建议班主任核对“待观察区”的三条观察重点是否贴合近期班级实际表现。',
      '“成像寄语”中的陪伴切入点可根据本周美术或自由活动情况微调。',
    ],
  },
};

function adaptDemoTextForStudent(text: string, studentName: string, gender: 'male' | 'female'): string {
  let result = text;
  if (studentName && studentName !== STUDENT_INITIAL_IMAGING_REPORT.studentName) {
    result = result.replace(/浩浩/g, studentName);
  }
  if (gender === 'female') {
    result = result.replace(/他/g, '她');
  }
  return result;
}

function adaptPortraitContentForDemo(
  source: InitialPortraitContent,
  studentName: string,
  gender: 'male' | 'female',
): InitialPortraitContent {
  const next = clonePortraitContent(source);
  const adapt = (text: string) => adaptDemoTextForStudent(text, studentName, gender);

  next.observations = next.observations.map(item => {
    if (item.dimensionKey === 'temperament') {
      return {
        ...item,
        parent: adapt(item.parent),
        child: adapt(item.child),
        teacher: adapt(item.teacher),
      };
    }
    return {
      ...item,
      parent: adapt(item.parent),
      child: adapt(item.child),
      teacher: adapt(item.teacher),
      judgmentBody: adapt(item.judgmentBody),
    };
  }) as InitialPortraitContent['observations'];

  next.fiveEducations = {
    moral: adapt(next.fiveEducations.moral),
    intellectual: adapt(next.fiveEducations.intellectual),
    physical: adapt(next.fiveEducations.physical),
    aesthetic: adapt(next.fiveEducations.aesthetic),
    labor: adapt(next.fiveEducations.labor),
  };

  next.threeCapabilities = {
    motivation: adapt(next.threeCapabilities.motivation),
    judgment: adapt(next.threeCapabilities.judgment),
    creativity: adapt(next.threeCapabilities.creativity),
  };

  next.lightDirection = {
    ...next.lightDirection,
    childWant: next.lightDirection.childWant
      ? { ...next.lightDirection.childWant, note: adapt(next.lightDirection.childWant.note) }
      : null,
    childStrong: next.lightDirection.childStrong
      ? { ...next.lightDirection.childStrong, note: adapt(next.lightDirection.childStrong.note) }
      : null,
    parentPriority: next.lightDirection.parentPriority.map(item => ({ ...item, note: adapt(item.note) })),
    teacherTendency: next.lightDirection.teacherTendency
      ? { ...next.lightDirection.teacherTendency, note: adapt(next.lightDirection.teacherTendency.note) }
      : null,
    synthesis: adapt(next.lightDirection.synthesis),
  };

  next.watchList = next.watchList.map(item => ({
    title: adapt(item.title),
    text: adapt(item.text),
  }));

  next.message = {
    traits: [adapt(next.message.traits[0]), adapt(next.message.traits[1]), adapt(next.message.traits[2])],
    mostNeedToBeUnderstood: adapt(next.message.mostNeedToBeUnderstood),
    companionStartPoint: adapt(next.message.companionStartPoint),
  };

  return next;
}

export interface BuildInitialPortraitParams {
  spaceId: string;
  schoolName?: string;
  student?: Pick<Student, 'id' | 'name' | 'gender' | 'grade' | 'class' | 'studentNo'>;
  studentId?: string;
  className?: string;
}

/** 组装标准文档层 JSON：演示期自动适配当前学生姓名、班级、学校与性别，便于产品展示与二次编辑测试。 */
export function buildStudentInitialPortraitDocument(params: BuildInitialPortraitParams): InitialPortraitDocument {
  const studentName = params.student?.name?.trim() || STUDENT_INITIAL_IMAGING_REPORT.studentName;
  const studentId = params.student?.id || params.studentId || 'demo-wuhao';
  const gender: 'male' | 'female' = params.student?.gender === 'female' ? 'female' : 'male';
  const className = params.className?.trim() || params.student?.class?.trim() || '2026级3班';
  const grade = params.student?.grade?.trim() || '一年级';
  const schoolName = params.schoolName?.trim() || '四川大学附属实验小学分校';
  const isDemoTemplateAdapted = studentName !== STUDENT_INITIAL_IMAGING_REPORT.studentName;

  const originalContent = isDemoTemplateAdapted
    ? adaptPortraitContentForDemo(WUHAO_INITIAL_PORTRAIT_CONTENT, studentName, gender)
    : clonePortraitContent(WUHAO_INITIAL_PORTRAIT_CONTENT);

  const timestamp = '2026-10-30T09:00:00+08:00';

  return {
    schemaVersion: 'tool4.report.v2',
    templateId: STUDENT_INITIAL_IMAGING_REPORT.templateId,
    promptVersion: STUDENT_INITIAL_IMAGING_REPORT.promptVersion,
    reportId: STUDENT_INITIAL_IMAGING_REPORT.id,
    meta: {
      schoolId: params.spaceId,
      schoolName,
      studentId,
      studentNo: params.student?.studentNo,
      studentName,
      gender,
      grade,
      className,
      academicTerm: '2026-2027学年第一学期',
      imagingDate: STUDENT_INITIAL_IMAGING_REPORT.date,
      sourcesLabel: '家长问卷 × 学生访谈 × 教师观察',
      coverTitle: '学生初成像',
      motto: '倾听那些正在发生且千姿百态的成长叙事……',
    },
    originalImagingDate: STUDENT_INITIAL_IMAGING_REPORT.date,
    aiOriginalContent: clonePortraitContent(originalContent),
    currentContent: clonePortraitContent(originalContent),
    reviewState: {
      status: 'ai_draft',
      editedSections: [],
      generatedAt: timestamp,
      updatedAt: timestamp,
      updatedBy: null,
      publishedAt: null,
    },
    isDemoTemplateAdapted,
  };
}
