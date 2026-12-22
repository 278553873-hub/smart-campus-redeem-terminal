import {
  getDefaultStudentReportVisibility,
  type StudentReportParentVisibilityState,
  type StudentReportVisibilityTarget,
} from '../domain/studentReportVisibility';

const STORAGE_PREFIX = 'teacher-student-report-visibility:v1:';

interface StoredVisibilityPayload {
  version: 1;
  visibleToParent: boolean;
  hasEverBeenPushed: boolean;
  scheduledPushDate?: string;
  updatedAt?: string;
}

const listeners = new Set<() => void>();

function notifyListeners(): void {
  listeners.forEach(listener => {
    try {
      listener();
    } catch {
      // 单个订阅回调异常不影响其他视图刷新
    }
  });
}

function getStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function buildStudentReportVisibilityKey(
  spaceId: string,
  studentId: string,
  reportId: string,
): string {
  const safeSpace = (spaceId || 'default').trim() || 'default';
  const safeStudent = (studentId || 'default').trim() || 'default';
  const safeReport = (reportId || 'default').trim() || 'default';
  return `${STORAGE_PREFIX}${safeSpace}:${safeStudent}:${safeReport}`;
}

export function loadStudentReportVisibility(
  target: StudentReportVisibilityTarget,
): StudentReportParentVisibilityState {
  const fallback = getDefaultStudentReportVisibility(target.kind, {
    generatedAt: target.generatedAt,
    scheduledPushDate: target.scheduledPushDate,
  });

  const storage = getStorage();
  if (!storage) return fallback;

  const key = buildStudentReportVisibilityKey(target.spaceId, target.studentId, target.reportId);
  try {
    const raw = storage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StoredVisibilityPayload>;
    if (parsed.version !== 1 || typeof parsed.visibleToParent !== 'boolean') {
      return fallback;
    }

    return {
      visibleToParent: parsed.visibleToParent,
      hasEverBeenPushed: typeof parsed.hasEverBeenPushed === 'boolean'
        ? parsed.hasEverBeenPushed
        : fallback.hasEverBeenPushed,
      scheduledPushDate: typeof parsed.scheduledPushDate === 'string'
        ? parsed.scheduledPushDate
        : fallback.scheduledPushDate,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : undefined,
    };
  } catch {
    return fallback;
  }
}

export function notifyStudentReportVisibilityListeners(): void {
  notifyListeners();
}

export function saveStudentReportVisibility(
  target: StudentReportVisibilityTarget,
  state: StudentReportParentVisibilityState,
  options?: { silent?: boolean },
): StudentReportParentVisibilityState {
  const normalized: StudentReportParentVisibilityState = {
    visibleToParent: Boolean(state.visibleToParent),
    hasEverBeenPushed: Boolean(state.hasEverBeenPushed),
    scheduledPushDate: state.scheduledPushDate,
    updatedAt: state.updatedAt ?? new Date().toISOString(),
  };

  const storage = getStorage();
  if (storage) {
    const key = buildStudentReportVisibilityKey(target.spaceId, target.studentId, target.reportId);
    const payload: StoredVisibilityPayload = {
      version: 1,
      ...normalized,
    };
    try {
      storage.setItem(key, JSON.stringify(payload));
    } catch {
      // 隐私模式或存储配额不足时回退到内存态，不中断交互
    }
  }

  if (!options?.silent) {
    notifyListeners();
  }
  return normalized;
}

export function subscribeStudentReportVisibility(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
