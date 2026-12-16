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
  /** 是否正处于待定时自动推送窗口 */
  isScheduledPending: boolean;
  /** 底部操作栏动作按钮文案 */
  actionLabel: string;
  /** 底部操作栏动作按钮层级：primary 为推送主操作，secondary 为撤回/取消次操作 */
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
 * 计算月度报告默认自动推送日期：
 * 演示数据中，最新一期（如 2026-11-01 生成）默认处于 1–5 号自动推送缓冲期（11月5日自动推送）；
 * 历史月份（如 2026-10-01 生成）默认已过 5 号、已推送给家长。
 */
export function resolveDefaultMonthlySchedule(generatedAt?: string): {
  scheduledPushDate?: string;
  alreadyAutoPushed: boolean;
} {
  if (!generatedAt) {
    return { alreadyAutoPushed: true };
  }
  const match = generatedAt.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) {
    return { alreadyAutoPushed: true };
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  // 演示环境中 2026-11-01 生成的 10 月报告模拟 1–5 号审核缓冲期（将于 11 月 5 日自动推送）
  if (year === 2026 && month >= 11) {
    return {
      scheduledPushDate: `${match[1]}-${match[2]}-05`,
      alreadyAutoPushed: false,
    };
  }
  return { alreadyAutoPushed: true };
}

/**
 * 按报告类型生成默认家长可见性状态：
 * - 期末综合素质报告（term）：默认关闭（仅老师可见），需班主任审核后开启推送
 * - 学生初成像（imaging）：默认关闭（仅老师可见），愿意推送的班主任可针对单个学生开启
 * - 月度成长报告（monthly）：1–5 号缓冲期默认开启（待 5 号自动推送，关闭可拦截）；已过 5 号默认开启（家长可见，关闭可收回隐藏）
 */
export function getDefaultStudentReportVisibility(
  kind: StudentReportKind,
  options?: { generatedAt?: string; scheduledPushDate?: string },
): StudentReportParentVisibilityState {
  if (kind === 'imaging' || kind === 'term') {
    return {
      visibleToParent: false,
      hasEverBeenPushed: false,
    };
  }

  if (options?.scheduledPushDate) {
    return {
      visibleToParent: true,
      hasEverBeenPushed: false,
      scheduledPushDate: options.scheduledPushDate,
    };
  }

  const schedule = resolveDefaultMonthlySchedule(options?.generatedAt);
  if (schedule.scheduledPushDate && !schedule.alreadyAutoPushed) {
    return {
      visibleToParent: true,
      hasEverBeenPushed: false,
      scheduledPushDate: schedule.scheduledPushDate,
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
  const scheduledDateText = formatShortZhDate(state.scheduledPushDate);
  const isScheduledPending = Boolean(
    state.visibleToParent && !state.hasEverBeenPushed && state.scheduledPushDate,
  );

  if (isScheduledPending) {
    const label = `${scheduledDateText}推送`;
    return {
      badgeLabel: label,
      badgeTone: 'pending',
      switchChecked: true,
      summaryText: label,
      isScheduledPending: true,
      actionLabel: `${label} · 取消`,
      actionEmphasis: 'secondary',
      nextCheckedOnAction: false,
    };
  }

  if (state.visibleToParent) {
    return {
      badgeLabel: '已推送',
      badgeTone: 'positive',
      switchChecked: true,
      summaryText: '已推送',
      isScheduledPending: false,
      actionLabel: '已推送 · 撤回',
      actionEmphasis: 'secondary',
      nextCheckedOnAction: false,
    };
  }

  if (options?.kind === 'term') {
    return {
      badgeLabel: '待确认',
      badgeTone: 'pending',
      switchChecked: false,
      summaryText: '待确认',
      isScheduledPending: false,
      actionLabel: '确认并推送给家长',
      actionEmphasis: 'primary',
      nextCheckedOnAction: true,
    };
  }

  const canRestoreSchedule = Boolean(!state.hasEverBeenPushed && state.scheduledPushDate);
  return {
    badgeLabel: '未推送',
    badgeTone: 'neutral',
    switchChecked: false,
    summaryText: '未推送',
    isScheduledPending: false,
    actionLabel: canRestoreSchedule ? '恢复自动推送' : '推送给家长',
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
