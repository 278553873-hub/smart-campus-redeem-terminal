export type StudentReportKind = 'term' | 'monthly' | 'imaging';

export const TERM_REPORT_ID = 'term-report';
export const DEFAULT_TERM_REPORT_GENERATED_AT = '2026-11-30';

export type ReportVisibilityBadgeTone = 'positive' | 'pending' | 'neutral';

export interface StudentReportParentVisibilityState {
  /** 当前开关是否处于开启状态（家长可见，或处于待自动推送计划中） */
  visibleToParent: boolean;
  /** 是否曾正式推送给过家长（用于区分“未推送”和“已隐藏/收回”，以及再次开启时不重复发通知） */
  hasEverBeenPushed: boolean;
  /** 自动推送计划日期（YYYY-MM-DD），仅月报 1–5 号审核缓冲期存在 */
  scheduledPushDate?: string;
  /** 最近操作时间戳 */
  updatedAt?: string;
}

export interface StudentReportVisibilityTarget {
  spaceId: string;
  studentId: string;
  reportId: string;
  kind: StudentReportKind;
  generatedAt?: string;
  /** 仅用于决定演示中月报是否处于 1–5 号自动推送窗口，可由调用方显式指定 */
  scheduledPushDate?: string;
}

export interface ReportVisibilityPresentation {
  /** 列表页与底部栏共用的状态标签 */
  badgeLabel: string;
  /** 状态色系 */
  badgeTone: ReportVisibilityBadgeTone;
  /** 开关/开启状态布尔值 */
  switchChecked: boolean;
  /** 兼容展示摘要文案（与状态标签保持一致） */
  summaryText: string;
  /** 是否正处于待定时自动推送窗口（已停用定时缓冲倒计时，恒为 false） */
  isScheduledPending: boolean;
  /** 是否允许在报告底部显示推送操作按钮（仅期末报告未推送时允许单向确认推送） */
  supportsParentPushAction: boolean;
  /** 底部操作栏动作按钮文案 */
  actionLabel: string;
  /** 底部操作栏动作按钮层级：primary 为推送主操作，secondary 为状态展示 */
  actionEmphasis: 'primary' | 'secondary';
  /** 点击动作按钮后的目标开启状态 */
  nextCheckedOnAction: boolean;
}

export interface ReportVisibilityToggleOutcome {
  nextState: StudentReportParentVisibilityState;
  toastMessage: string;
}

export function formatShortZhDate(dateStr?: string): string {
  if (!dateStr) return '';
  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return dateStr;
  return `${Number(match[2])}月${Number(match[3])}日`;
}

/**
 * 月度报告由系统按月自动发布给家长，不再存在 1–5 号定时缓冲与手动取消窗口。
 */
export function resolveDefaultMonthlySchedule(_generatedAt?: string): {
  scheduledPushDate?: string;
  alreadyAutoPushed: boolean;
} {
  return { alreadyAutoPushed: true };
}

/**
 * 按报告类型生成默认家长可见性状态：
 * - 期末综合素质报告（term）：默认关闭（仅老师可见），需班主任单向确认并推送给家长（推送后不可取消/撤回）
 * - 学生初成像（imaging）：仅老师端查看，不提供推送给家长功能
 * - 月度成长报告（monthly）：系统自动发布给家长，老师端不提供推送/取消按钮
 */
export function getDefaultStudentReportVisibility(
  kind: StudentReportKind,
  _options?: { generatedAt?: string; scheduledPushDate?: string },
): StudentReportParentVisibilityState {
  if (kind === 'imaging' || kind === 'term') {
    return {
      visibleToParent: false,
      hasEverBeenPushed: false,
    };
  }

  return {
    visibleToParent: true,
    hasEverBeenPushed: true,
  };
}

export function isTermReportPendingConfirmation(
  state: StudentReportParentVisibilityState,
): boolean {
  return !state.visibleToParent;
}

export function resolveReportVisibilityPresentation(
  state: StudentReportParentVisibilityState,
  options?: { kind?: StudentReportKind },
): ReportVisibilityPresentation {
  if (options?.kind === 'imaging') {
    return {
      badgeLabel: '仅教师可见',
      badgeTone: 'neutral',
      switchChecked: false,
      summaryText: '仅教师可见',
      isScheduledPending: false,
      supportsParentPushAction: false,
      actionLabel: '',
      actionEmphasis: 'secondary',
      nextCheckedOnAction: false,
    };
  }

  if (options?.kind === 'monthly') {
    return {
      badgeLabel: '已推送',
      badgeTone: 'positive',
      switchChecked: true,
      summaryText: '已推送',
      isScheduledPending: false,
      supportsParentPushAction: false,
      actionLabel: '已推送',
      actionEmphasis: 'secondary',
      nextCheckedOnAction: true,
    };
  }

  if (state.visibleToParent) {
    return {
      badgeLabel: '已推送',
      badgeTone: 'positive',
      switchChecked: true,
      summaryText: '已推送',
      isScheduledPending: false,
      supportsParentPushAction: false,
      actionLabel: '已推送',
      actionEmphasis: 'secondary',
      nextCheckedOnAction: true,
    };
  }

  return {
    badgeLabel: '待确认',
    badgeTone: 'pending',
    switchChecked: false,
    summaryText: '待确认',
    isScheduledPending: false,
    supportsParentPushAction: true,
    actionLabel: '确认并推送给家长',
    actionEmphasis: 'primary',
    nextCheckedOnAction: true,
  };
}

export interface NextTermReviewStudentResult<T extends { id: string }> {
  student: T;
  /** 是否优先命中了仍未推送（待审核）的学生 */
  isPendingUnpushed: boolean;
}

/**
 * 期末报告连续审核选人：
 * 从当前学生下一位开始按顺序环绕查找，优先切到下一位仍未推送的学生；
 * 若其余学生均已推送，则按班级顺序切到下一位学生（全班仅 1 人时返回 null）。
 */
export function pickNextTermReportReviewStudent<T extends { id: string }>(params: {
  students: readonly T[];
  currentStudentId: string;
  isStudentUnpushed: (studentId: string) => boolean;
}): NextTermReviewStudentResult<T> | null {
  const { students, currentStudentId, isStudentUnpushed } = params;
  if (students.length <= 1) return null;

  const currentIndex = students.findIndex(item => item.id === currentStudentId);
  const startIndex = currentIndex >= 0 ? (currentIndex + 1) % students.length : 0;

  for (let offset = 0; offset < students.length; offset += 1) {
    const candidate = students[(startIndex + offset) % students.length];
    if (candidate.id === currentStudentId) continue;
    if (isStudentUnpushed(candidate.id)) {
      return { student: candidate, isPendingUnpushed: true };
    }
  }

  for (let offset = 0; offset < students.length; offset += 1) {
    const candidate = students[(startIndex + offset) % students.length];
    if (candidate.id !== currentStudentId) {
      return { student: candidate, isPendingUnpushed: false };
    }
  }

  return null;
}

export interface TermReportStudentSwitcherState<T extends { id: string }> {
  /** 当前学生在全班顺序中的 0-based 位置（顶部始终展示为 currentIndex + 1 / totalCount） */
  currentIndex: number;
  /** 全班在读学生总数 */
  totalCount: number;
  /** 上一位目标学生：仍有待确认报告时在待确认队列中跳转；全部确认完毕后按全班顺序跳转 */
  prevStudent?: T;
  /** 下一位目标学生：仍有待确认报告时在待确认队列中跳转；全部确认完毕后按全班顺序跳转 */
  nextStudent?: T;
}

/**
 * 构建期末报告详情页顶部学生切换栏状态：
 * - 进度数字始终为「当前学生在全班中的序号 / 全班总人数」（如 5/50、11/50）；
 * - 处于待确认审阅模式且仍有未确认学生时，上一位 / 下一位只在待确认学生之间跳转；
 * - 全部学生确认完毕后，上一位 / 下一位自动恢复为按全班顺序依次切换。
 */
export function buildTermReportStudentSwitcherState<T extends { id: string }>(params: {
  allStudents: readonly T[];
  currentStudentId: string;
  reviewPendingOnly: boolean;
  isStudentPending: (studentId: string) => boolean;
}): TermReportStudentSwitcherState<T> | null {
  const { allStudents, currentStudentId, reviewPendingOnly, isStudentPending } = params;
  if (allStudents.length === 0) return null;

  const classIndex = allStudents.findIndex(item => item.id === currentStudentId);
  const resolvedClassIndex = classIndex >= 0 ? classIndex : 0;

  if (reviewPendingOnly) {
    const pendingStudents = allStudents.filter(item => isStudentPending(item.id));
    if (pendingStudents.length > 0) {
      const pendingIndex = pendingStudents.findIndex(item => item.id === currentStudentId);
      let prevStudent: T | undefined;
      let nextStudent: T | undefined;
      if (pendingIndex >= 0) {
        prevStudent = pendingIndex > 0 ? pendingStudents[pendingIndex - 1] : undefined;
        nextStudent = pendingIndex < pendingStudents.length - 1 ? pendingStudents[pendingIndex + 1] : undefined;
      } else {
        for (let i = resolvedClassIndex - 1; i >= 0; i -= 1) {
          if (isStudentPending(allStudents[i].id)) {
            prevStudent = allStudents[i];
            break;
          }
        }
        for (let i = resolvedClassIndex + 1; i < allStudents.length; i += 1) {
          if (isStudentPending(allStudents[i].id)) {
            nextStudent = allStudents[i];
            break;
          }
        }
      }
      return {
        currentIndex: resolvedClassIndex,
        totalCount: allStudents.length,
        prevStudent,
        nextStudent,
      };
    }
  }

  if (allStudents.length <= 1) return null;

  return {
    currentIndex: resolvedClassIndex,
    totalCount: allStudents.length,
    prevStudent: resolvedClassIndex > 0 ? allStudents[resolvedClassIndex - 1] : undefined,
    nextStudent: resolvedClassIndex < allStudents.length - 1 ? allStudents[resolvedClassIndex + 1] : undefined,
  };
}

export function applyStudentReportVisibilityToggle(
  state: StudentReportParentVisibilityState,
  nextChecked: boolean,
  nowIso = new Date().toISOString(),
): ReportVisibilityToggleOutcome {
  if (nextChecked) {
    if (state.hasEverBeenPushed) {
      return {
        nextState: {
          ...state,
          visibleToParent: true,
          updatedAt: nowIso,
        },
        toastMessage: '已推送',
      };
    }

    if (state.scheduledPushDate) {
      return {
        nextState: {
          ...state,
          visibleToParent: true,
          updatedAt: nowIso,
        },
        toastMessage: '已恢复推送',
      };
    }

    return {
      nextState: {
        ...state,
        visibleToParent: true,
        hasEverBeenPushed: true,
        updatedAt: nowIso,
      },
      toastMessage: '已推送',
    };
  }

  if (!state.hasEverBeenPushed && state.scheduledPushDate) {
    return {
      nextState: {
        ...state,
        visibleToParent: false,
        updatedAt: nowIso,
      },
      toastMessage: '已取消推送',
    };
  }

  return {
    nextState: {
      ...state,
      visibleToParent: false,
      updatedAt: nowIso,
    },
    toastMessage: '已撤回',
  };
}

/**
 * 判定当前期末报告是否实际展示学科成绩/学习评价板块，用于确认推送前决定是否提示核对学科评价：
 * - 草堂小学定制版（《成长足迹》）包含「学科学习」九宫格与学科评价，固定为 true；
 * - 川大附小定制版隐藏学科成绩，固定为 false；
 * - 其余版本跟随配置开启状态与 hiddenSections 判定。
 */
export function resolveTermReportHasSubjectSection(params: {
  isCaotangVersion?: boolean;
  isChuandaVersion?: boolean;
  isConfiguredPreview?: boolean;
  useConfiguredStandardReport?: boolean;
  isPreviewSubjectSectionEnabled?: boolean;
  isConfiguredSubjectModuleEnabled?: boolean;
  isSubjectResultsHidden?: boolean;
}): boolean {
  if (params.isCaotangVersion) return true;
  if (params.isSubjectResultsHidden || params.isChuandaVersion) return false;
  if (params.isConfiguredPreview) return Boolean(params.isPreviewSubjectSectionEnabled);
  if (params.useConfiguredStandardReport) return Boolean(params.isConfiguredSubjectModuleEnabled);
  return true;
}
