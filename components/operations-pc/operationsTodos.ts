export type OperationsTodoStatus = '未处理' | '处理中' | '已处理';
export type FeedbackEdition = '学校版' | '个人版';

export interface FeedbackRecord {
  id: number;
  schoolName: string;
  edition: FeedbackEdition;
  teacherName: string;
  phone: string;
  content: string;
  hasImage: boolean;
  status: OperationsTodoStatus;
  submittedAt: string;
}

export interface TermReportApplication {
  id: string;
  schoolId: string;
  schoolName: string;
  edition: FeedbackEdition;
  termName: string;
  applicantName: string;
  phone: string;
  /** 在读学生人数（不含已毕业学生） */
  studentCount: number;
  /** 已生成期末报告份数 */
  generatedReportCount: number;
  appliedAt: string;
  status: OperationsTodoStatus;
}

export interface OperationsTodosState {
  feedbacks: FeedbackRecord[];
  termReportApplications: TermReportApplication[];
}

export interface TodoBucketSummary {
  pending: number;
  unprocessed: number;
  processing: number;
}

export interface OperationsTodoSummary {
  totalPending: number;
  feedback: TodoBucketSummary;
  termReport: TodoBucketSummary;
}

export const operationsTodoStatuses: OperationsTodoStatus[] = ['未处理', '处理中', '已处理'];

export const isPendingTodoStatus = (status: OperationsTodoStatus) => (
  status === '未处理' || status === '处理中'
);

/**
 * 期末报告申请状态自动推导规则：
 * - 已生成报告数 = 0 → 未处理
 * - 0 < 已生成报告数 < 在读学生人数 → 处理中
 * - 已生成报告数 >= 在读学生人数（且在读学生人数 > 0）→ 已处理
 */
export const deriveTermReportStatus = (
  generatedReportCount: number,
  studentCount: number,
): OperationsTodoStatus => {
  const safeGenerated = Math.max(0, Math.floor(generatedReportCount));
  const safeStudents = Math.max(0, Math.floor(studentCount));
  if (safeGenerated <= 0) return '未处理';
  if (safeStudents > 0 && safeGenerated >= safeStudents) return '已处理';
  return '处理中';
};

export const createOperationsTodos = (): OperationsTodosState => ({
  feedbacks: [
    {
      id: 40,
      schoolName: '成都七中初中附属小学',
      edition: '学校版',
      teacherName: '陈瑶',
      phone: '15756503353',
      content: '12月到现在的记录一条都没有了',
      hasImage: true,
      status: '未处理',
      submittedAt: '2026-12-14 11:32:29',
    },
    {
      id: 39,
      schoolName: '崇州市城北学校',
      edition: '学校版',
      teacherName: '数学王老师',
      phone: '18882157252',
      content: '我添加了8张图片，然后一起点评了8个孩子，但是点进来看只有一张图片对应8个孩子，能不能把功能优化一下8张图片都看得到呢？',
      hasImage: true,
      status: '未处理',
      submittedAt: '2026-12-03 21:42:20',
    },
    {
      id: 38,
      schoolName: '清华附中',
      edition: '个人版',
      teacherName: '田老师',
      phone: '15510708548',
      content: '无法语音录音',
      hasImage: true,
      status: '处理中',
      submittedAt: '2026-12-03 07:48:07',
    },
    {
      id: 37,
      schoolName: '棕北中学西区实验学校',
      edition: '学校版',
      teacherName: '王廷敏',
      phone: '15028180517',
      content: '能不能识别并评价作业统计信息',
      hasImage: true,
      status: '未处理',
      submittedAt: '2026-12-02 13:03:02',
    },
    {
      id: 36,
      schoolName: '咸阳马庄初级中学',
      edition: '学校版',
      teacherName: '苏晓武',
      phone: '13572780908',
      content: '录音失败是什么原因',
      hasImage: false,
      status: '处理中',
      submittedAt: '2026-11-30 14:39:18',
    },
    {
      id: 35,
      schoolName: '青禾实验小学',
      edition: '学校版',
      teacherName: '李老师',
      phone: '13900000001',
      content: '期末报告模板希望能自定义学校落款名称',
      hasImage: false,
      status: '已处理',
      submittedAt: '2026-11-26 16:12:04',
    },
  ],
  termReportApplications: [
    {
      id: 'TR-2026-007',
      schoolId: 'personal-lin',
      schoolName: '个人版空间',
      edition: '个人版',
      termName: '2026-2027学年第一学期',
      applicantName: '林晓梅',
      phone: '13811223344',
      studentCount: 42,
      generatedReportCount: 0,
      appliedAt: '2026-12-17 10:18:40',
      status: '未处理',
    },
    {
      id: 'TR-2026-004',
      schoolId: '1053',
      schoolName: '青禾实验小学',
      edition: '学校版',
      termName: '2026-2027学年第一学期',
      applicantName: '李老师',
      phone: '13900000001',
      studentCount: 1620,
      generatedReportCount: 0,
      appliedAt: '2026-12-16 14:20:15',
      status: '未处理',
    },
    {
      id: 'TR-2026-006',
      schoolId: 'personal-zhou',
      schoolName: '个人版空间',
      edition: '个人版',
      termName: '2026-2027学年第一学期',
      applicantName: '周明宇',
      phone: '13855667788',
      studentCount: 38,
      generatedReportCount: 19,
      appliedAt: '2026-12-16 11:05:12',
      status: '处理中',
    },
    {
      id: 'TR-2026-003',
      schoolId: '1051',
      schoolName: '明远小学',
      edition: '学校版',
      termName: '2026-2027学年第一学期',
      applicantName: '赵老师',
      phone: '13900000003',
      studentCount: 756,
      generatedReportCount: 0,
      appliedAt: '2026-12-16 09:45:30',
      status: '未处理',
    },
    {
      id: 'TR-2026-002',
      schoolId: '1052',
      schoolName: '青禾第二小学',
      edition: '学校版',
      termName: '2026-2027学年第一学期',
      applicantName: '王老师',
      phone: '13900000002',
      studentCount: 1080,
      generatedReportCount: 648,
      appliedAt: '2026-12-15 17:10:08',
      status: '处理中',
    },
    {
      id: 'TR-2026-005',
      schoolId: 'personal-chen',
      schoolName: '个人版空间',
      edition: '个人版',
      termName: '2026-2027学年第一学期',
      applicantName: '陈思雨',
      phone: '13799001122',
      studentCount: 45,
      generatedReportCount: 45,
      appliedAt: '2026-12-14 15:32:09',
      status: '已处理',
    },
    {
      id: 'TR-2026-001',
      schoolId: '1050',
      schoolName: '明远第二小学',
      edition: '学校版',
      termName: '2026-2027学年第一学期',
      applicantName: '孙老师',
      phone: '13900000004',
      studentCount: 840,
      generatedReportCount: 840,
      appliedAt: '2026-12-12 10:05:42',
      status: '已处理',
    },
  ],
});

const summarizeBucket = (items: { status: OperationsTodoStatus }[]): TodoBucketSummary => {
  let unprocessed = 0;
  let processing = 0;
  for (const item of items) {
    if (item.status === '未处理') unprocessed += 1;
    else if (item.status === '处理中') processing += 1;
  }
  return {
    pending: unprocessed + processing,
    unprocessed,
    processing,
  };
};

/** 首页待办统计：「未处理」与「处理中」均计入待办，「已处理」代表已完结不计入。 */
export const getOperationsTodoSummary = (state: OperationsTodosState): OperationsTodoSummary => {
  const feedback = summarizeBucket(state.feedbacks);
  const termReport = summarizeBucket(state.termReportApplications);
  return {
    totalPending: feedback.pending + termReport.pending,
    feedback,
    termReport,
  };
};

export const updateFeedbackStatus = (
  state: OperationsTodosState,
  id: number,
  status: OperationsTodoStatus,
): OperationsTodosState => ({
  ...state,
  feedbacks: state.feedbacks.map(item => (item.id === id ? { ...item, status } : item)),
});

export const deleteFeedbackRecord = (
  state: OperationsTodosState,
  id: number,
): OperationsTodosState => ({
  ...state,
  feedbacks: state.feedbacks.filter(item => item.id !== id),
});

export const updateTermReportGeneratedCount = (
  state: OperationsTodosState,
  id: string,
  nextGeneratedCount: number,
): OperationsTodosState => ({
  ...state,
  termReportApplications: state.termReportApplications.map(item => {
    if (item.id !== id) return item;
    const clamped = Math.max(0, Math.min(item.studentCount, Math.floor(nextGeneratedCount)));
    return {
      ...item,
      generatedReportCount: clamped,
      status: deriveTermReportStatus(clamped, item.studentCount),
    };
  }),
});

export const updateTermReportApplicationStatus = (
  state: OperationsTodosState,
  id: string,
  status: OperationsTodoStatus,
): OperationsTodosState => ({
  ...state,
  termReportApplications: state.termReportApplications.map(item => (
    item.id === id ? { ...item, status } : item
  )),
});
