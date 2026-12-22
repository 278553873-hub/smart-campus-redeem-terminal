const APPLY_ENABLED_STORAGE_KEY = 'letu-term-report-apply-enabled:v1';
const APPLY_ENABLED_EVENT = 'letu:term-report-apply-enabled-change';
export const OPERATIONS_TODOS_STORAGE_KEY = 'letu-operations-todos:v2';
export const OPERATIONS_TODOS_EVENT = 'letu:operations-todos-change';
export const TERM_REPORT_ME_PREVIEW_COMMAND_EVENT = 'letu:term-report-me-preview-command';
export const TERM_REPORT_ME_PREVIEW_STATE_EVENT = 'letu:term-report-me-preview-state';

export type TermReportMePreviewStatus = 'closed' | 'open' | 'applied';
export type PersonalRecordThresholdMode = 'auto' | 'insufficient' | 'sufficient';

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

export const hasSubmittedTermReportApplication = (
  schoolName: string,
  termName: string,
): boolean => {
  if (typeof window === 'undefined') return false;
  try {
    const raw = JSON.parse(window.localStorage.getItem(OPERATIONS_TODOS_STORAGE_KEY) ?? 'null');
    if (!Array.isArray(raw?.data?.termReportApplications)) return false;
    return raw.data.termReportApplications.some(
      (item: any) => item?.schoolName === schoolName && item?.termName === termName,
    );
  } catch {
    return false;
  }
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
