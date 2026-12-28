const APPLY_ENABLED_STORAGE_KEY = 'letu-term-report-apply-enabled:v1';
const APPLY_ENABLED_EVENT = 'letu:term-report-apply-enabled-change';
export const OPERATIONS_TODOS_STORAGE_KEY = 'letu-operations-todos:v2';
export const OPERATIONS_TODOS_EVENT = 'letu:operations-todos-change';
export const TERM_REPORT_ME_PREVIEW_COMMAND_EVENT = 'letu:term-report-me-preview-command';
export const TERM_REPORT_ME_PREVIEW_STATE_EVENT = 'letu:term-report-me-preview-state';
export const SCHOOL_TERM_REPORT_STATS_PREVIEW_COMMAND_EVENT = 'letu:school-term-report-stats-preview-command';
export const SCHOOL_TERM_REPORT_STATS_PREVIEW_STATE_EVENT = 'letu:school-term-report-stats-preview-state';
export const CLASS_TERM_REPORT_PREVIEW_COMMAND_EVENT = 'letu:class-term-report-preview-command';
export const CLASS_TERM_REPORT_PREVIEW_STATE_EVENT = 'letu:class-term-report-preview-state';
export const TERM_REPORT_TRACKING_PREVIEW_COMMAND_EVENT = 'letu:term-report-tracking-preview-command';
export const TERM_REPORT_TRACKING_PREVIEW_STATE_EVENT = 'letu:term-report-tracking-preview-state';
export const TERM_REPORT_EDITION_PREVIEW_COMMAND_EVENT = 'letu:term-report-edition-preview-command';
export const TERM_REPORT_EDITION_PREVIEW_STATE_EVENT = 'letu:term-report-edition-preview-state';

export type TermReportMePreviewStatus = 'closed' | 'open' | 'applied';
export type PersonalRecordThresholdMode = 'auto' | 'insufficient' | 'sufficient';
export type SchoolTermReportStatsPreviewMode = 'has-data' | 'empty';
export type ClassTermReportPreviewMode = 'has_pending' | 'no_pending';
export type TermReportTrackingPreviewMode = 'not_generated' | 'generated';
export type TermReportEditionPreviewMode = 'school' | 'personal';

export interface TermReportApplicationSnapshot {
  id?: string;
  schoolId?: string;
  schoolName: string;
  edition?: '学校版' | '个人版';
  termName: string;
  studentCount: number;
  generatedReportCount: number;
  appliedAt?: string;
  /** 提交申请时开启的板块 ID 列表（用于判断本学期哪些板块实际生成了内容） */
  appliedSectionIds?: string[];
  status: '未处理' | '处理中' | '已处理';
}

export interface SubmittedTermReportApplicationInput {
  schoolId: string;
  schoolName: string;
  edition: '学校版' | '个人版';
  termName: string;
  applicantName: string;
  phone: string;
  /** 在读学生人数（不含已毕业学生） */
  studentCount: number;
  /** 已生成报告数，新申请默认 0 */
  generatedReportCount?: number;
  /** 提交申请时已开启的板块 ID 列表 */
  appliedSectionIds?: string[];
}

export const readTermReportApplyEnabled = (): boolean => {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(APPLY_ENABLED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
};

export const saveTermReportApplyEnabled = (enabled: boolean): boolean => {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(APPLY_ENABLED_STORAGE_KEY, enabled ? 'true' : 'false');
    } catch { /* 忽略本地存储异常 */ }
    window.dispatchEvent(new CustomEvent(APPLY_ENABLED_EVENT, { detail: enabled }));
  }
  return enabled;
};

export const subscribeTermReportApplyEnabled = (listener: (enabled: boolean) => void): (() => void) => {
  if (typeof window === 'undefined') return () => {};
  const handleCustom = (event: Event) => {
    const detail = (event as CustomEvent<boolean>).detail;
    listener(typeof detail === 'boolean' ? detail : readTermReportApplyEnabled());
  };
  const handleStorage = (event: StorageEvent) => {
    if (event.key === APPLY_ENABLED_STORAGE_KEY) {
      listener(readTermReportApplyEnabled());
    }
  };
  window.addEventListener(APPLY_ENABLED_EVENT, handleCustom);
  window.addEventListener('storage', handleStorage);
  return () => {
    window.removeEventListener(APPLY_ENABLED_EVENT, handleCustom);
    window.removeEventListener('storage', handleStorage);
  };
};

const formatNowDateTime = () => {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(now);
  return parts.replace('T', ' ');
};

export const findTermReportApplication = (
  schoolName: string,
  termName: string,
): TermReportApplicationSnapshot | null => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = JSON.parse(window.localStorage.getItem(OPERATIONS_TODOS_STORAGE_KEY) ?? 'null');
    if (!Array.isArray(raw?.data?.termReportApplications)) return null;
    const matched = raw.data.termReportApplications.find(
      (item: any) => item?.schoolName === schoolName && item?.termName === termName,
    );
    if (!matched) return null;
    const studentCount = Math.max(0, Number(matched.studentCount ?? 0));
    const generatedReportCount = Math.max(0, Number(matched.generatedReportCount ?? 0));
    const status: TermReportApplicationSnapshot['status'] = matched.status === '已处理'
      || (studentCount > 0 && generatedReportCount >= studentCount)
      ? '已处理'
      : matched.status === '处理中' || generatedReportCount > 0
        ? '处理中'
        : '未处理';
    return {
      id: matched.id,
      schoolId: matched.schoolId,
      schoolName: matched.schoolName,
      edition: matched.edition,
      termName: matched.termName,
      studentCount,
      generatedReportCount,
      appliedAt: matched.appliedAt,
      appliedSectionIds: Array.isArray(matched.appliedSectionIds)
        ? matched.appliedSectionIds.filter((id: unknown): id is string => typeof id === 'string')
        : undefined,
      status,
    };
  } catch {
    return null;
  }
};

export const hasSubmittedTermReportApplication = (
  schoolName: string,
  termName: string,
): boolean => Boolean(findTermReportApplication(schoolName, termName));

export const resolveTermReportLifecycleStatus = (params: {
  applyEnabled: boolean;
  application?: TermReportApplicationSnapshot | null;
}): TermReportMePreviewStatus => {
  const { applyEnabled, application } = params;
  if (application) return 'applied';
  return applyEnabled ? 'open' : 'closed';
};

export const upsertTermReportApplicationStatusInStore = (
  input: SubmittedTermReportApplicationInput,
  seedFallback: () => { feedbacks: unknown[]; termReportApplications: any[] },
) => {
  if (typeof window === 'undefined') return;
  try {
    const parsed = JSON.parse(window.localStorage.getItem(OPERATIONS_TODOS_STORAGE_KEY) ?? 'null');
    const base = (parsed?.version === 2 && Array.isArray(parsed.data?.termReportApplications))
      ? parsed.data
      : seedFallback();
    const existingIndex = base.termReportApplications.findIndex(
      (item: any) => item?.schoolName === input.schoolName && item?.termName === input.termName,
    );
    const nextList = [...base.termReportApplications];
    if (existingIndex >= 0) {
      nextList[existingIndex] = {
        ...nextList[existingIndex],
        studentCount: input.studentCount,
        appliedSectionIds: nextList[existingIndex].appliedSectionIds ?? input.appliedSectionIds,
      };
    } else {
      nextList.unshift({
        id: `TR-${Date.now()}`,
        schoolId: input.schoolId,
        schoolName: input.schoolName,
        edition: input.edition,
        termName: input.termName,
        applicantName: input.applicantName,
        phone: input.phone,
        studentCount: input.studentCount,
        generatedReportCount: Math.max(0, input.generatedReportCount ?? 0),
        appliedSectionIds: input.appliedSectionIds,
        appliedAt: formatNowDateTime(),
        status: '未处理' as const,
      });
    }
    const next = {
      ...base,
      termReportApplications: nextList,
    };
    window.localStorage.setItem(OPERATIONS_TODOS_STORAGE_KEY, JSON.stringify({ version: 2, data: next }));
    window.dispatchEvent(new CustomEvent(OPERATIONS_TODOS_EVENT));
  } catch { /* 忽略本地存储异常 */ }
};

export const appendTermReportApplicationToStore = (
  input: SubmittedTermReportApplicationInput,
  seedFallback: () => { feedbacks: unknown[]; termReportApplications: any[] },
) => {
  if (typeof window === 'undefined') return;
  try {
    const parsed = JSON.parse(window.localStorage.getItem(OPERATIONS_TODOS_STORAGE_KEY) ?? 'null');
    const base = (parsed?.version === 2 && Array.isArray(parsed.data?.termReportApplications))
      ? parsed.data
      : seedFallback();
    const generatedReportCount = Math.max(0, input.generatedReportCount ?? 0);
    const status = generatedReportCount <= 0
      ? ('未处理' as const)
      : (input.studentCount > 0 && generatedReportCount >= input.studentCount ? ('已处理' as const) : ('处理中' as const));
    const record = {
      id: `TR-${Date.now()}`,
      schoolId: input.schoolId,
      schoolName: input.schoolName,
      edition: input.edition,
      termName: input.termName,
      applicantName: input.applicantName,
      phone: input.phone,
      studentCount: input.studentCount,
      generatedReportCount,
      appliedSectionIds: input.appliedSectionIds,
      appliedAt: formatNowDateTime(),
      status,
    };
    const next = {
      ...base,
      termReportApplications: [record, ...base.termReportApplications],
    };
    window.localStorage.setItem(OPERATIONS_TODOS_STORAGE_KEY, JSON.stringify({ version: 2, data: next }));
    window.dispatchEvent(new CustomEvent(OPERATIONS_TODOS_EVENT));
  } catch { /* 忽略本地存储异常 */ }
};

export const removeTermReportApplicationFromStore = (
  schoolName: string,
  termName: string,
  seedFallback: () => { feedbacks: unknown[]; termReportApplications: any[] },
) => {
  if (typeof window === 'undefined') return;
  try {
    const parsed = JSON.parse(window.localStorage.getItem(OPERATIONS_TODOS_STORAGE_KEY) ?? 'null');
    const base = (parsed?.version === 2 && Array.isArray(parsed.data?.termReportApplications))
      ? parsed.data
      : seedFallback();
    const next = {
      ...base,
      termReportApplications: base.termReportApplications.filter(
        (item: any) => !(item?.schoolName === schoolName && item?.termName === termName),
      ),
    };
    window.localStorage.setItem(OPERATIONS_TODOS_STORAGE_KEY, JSON.stringify({ version: 2, data: next }));
    window.dispatchEvent(new CustomEvent(OPERATIONS_TODOS_EVENT));
  } catch { /* 忽略本地存储异常 */ }
};
