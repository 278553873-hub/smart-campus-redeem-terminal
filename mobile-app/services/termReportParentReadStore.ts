import {
  DEFAULT_TERM_REPORT_GENERATED_AT,
  TERM_REPORT_ID,
} from '../domain/studentReportVisibility';
import {
  getGuardianReadKey,
  resolveStudentGuardianContacts,
  type TermReportGuardianReadRecord,
} from '../domain/termReportParentReads';
import type { GuardianContact, Student } from '../types';
import {
  buildStudentReportVisibilityKey,
  notifyStudentReportVisibilityListeners,
  saveStudentReportVisibility,
} from './studentReportVisibilityStore';

const DEMO_SHOWCASE_CLASS_ID_PATTERN = /^c_\d{4}_\d+$/;

const READS_STORAGE_PREFIX = 'teacher-term-report-parent-reads:v1:';
const DISMISS_STORAGE_PREFIX = 'teacher-term-report-sticky-dismissed:v1:';
const DEMO_SEED_PREFIX = 'teacher-term-report-demo-seeded:v1:';

const listeners = new Set<() => void>();

function notifyListeners(): void {
  listeners.forEach(listener => {
    try {
      listener();
    } catch {
      // 单个订阅回调异常不影响其余界面刷新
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

export function buildTermReportReadStorageKey(
  spaceId: string,
  studentId: string,
  reportId = TERM_REPORT_ID,
): string {
  const safeSpace = (spaceId || 'default').trim() || 'default';
  const safeStudent = (studentId || 'default').trim() || 'default';
  const safeReport = (reportId || TERM_REPORT_ID).trim() || TERM_REPORT_ID;
  return `${READS_STORAGE_PREFIX}${safeSpace}:${safeStudent}:${safeReport}`;
}

export function loadStudentTermReportReadRecords(params: {
  spaceId: string;
  studentId: string;
  reportId?: string;
}): Record<string, TermReportGuardianReadRecord> {
  const storage = getStorage();
  if (!storage) return {};
  const key = buildTermReportReadStorageKey(params.spaceId, params.studentId, params.reportId);
  try {
    const raw = storage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as { version?: number; records?: Record<string, TermReportGuardianReadRecord> };
    if (parsed?.version !== 1 || !parsed.records || typeof parsed.records !== 'object') {
      return {};
    }
    return parsed.records;
  } catch {
    return {};
  }
}

export function saveStudentTermReportReadRecords(
  params: { spaceId: string; studentId: string; reportId?: string },
  records: Record<string, TermReportGuardianReadRecord>,
  options?: { silent?: boolean },
): Record<string, TermReportGuardianReadRecord> {
  const storage = getStorage();
  if (storage) {
    const key = buildTermReportReadStorageKey(params.spaceId, params.studentId, params.reportId);
    try {
      storage.setItem(key, JSON.stringify({ version: 1, records }));
    } catch {
      // 隐私模式或存储受限时保持容错
    }
  }
  if (!options?.silent) {
    notifyListeners();
  }
  return records;
}

/**
 * 记录一次家长端有效打开报告详情的行为（同一次浏览会话内仅记 1 次）。
 * 以手机号数字作为稳定主键，这样即使家长日后修改称呼（如“家长”改为“妈妈”），仍保留历史查看次数。
 */
export function recordTermReportParentRead(params: {
  spaceId: string;
  studentId: string;
  reportId?: string;
  contact: Pick<GuardianContact, 'phone' | 'relation'>;
  contactIndex?: number;
  readAt?: string;
}): Record<string, TermReportGuardianReadRecord> {
  const current = loadStudentTermReportReadRecords(params);
  const guardianKey = getGuardianReadKey(params.contact, params.contactIndex ?? 0);
  const prev = current[guardianKey];
  const nextRecord: TermReportGuardianReadRecord = {
    guardianKey,
    readCount: (prev?.readCount ?? 0) + 1,
    lastReadAt: params.readAt ?? new Date().toISOString(),
  };
  return saveStudentTermReportReadRecords(params, {
    ...current,
    [guardianKey]: nextRecord,
  });
}

export function buildTermReportStickyDismissKey(
  spaceId: string,
  classId: string,
  reportId = TERM_REPORT_ID,
): string {
  return `${DISMISS_STORAGE_PREFIX}${spaceId || 'default'}:${classId || 'default'}:${reportId}`;
}

export function loadTermReportStickyDismissed(params: {
  spaceId: string;
  classId: string;
  reportId?: string;
}): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    return storage.getItem(buildTermReportStickyDismissKey(params.spaceId, params.classId, params.reportId)) === '1';
  } catch {
    return false;
  }
}

export function saveTermReportStickyDismissed(
  params: { spaceId: string; classId: string; reportId?: string },
  dismissed: boolean,
): void {
  const storage = getStorage();
  if (storage) {
    const key = buildTermReportStickyDismissKey(params.spaceId, params.classId, params.reportId);
    try {
      if (dismissed) storage.setItem(key, '1');
      else storage.removeItem(key);
    } catch {
      // ignore storage quota errors
    }
  }
  notifyListeners();
}

export function subscribeTermReportParentReads(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * 为演示首班（2026级一班）初始化一组贴近真实的期中/期末混合状态：
 * - 前 3 名在校生保持「待确认」，方便演示全链路呼吸引导点与连续审阅；
 * - 其余在校生已推送给家长，覆盖多家长已看/部分未看/默认“家长(尾号)”/未绑定家长等全量情形。
 * 仅在本地尚无任何已存记录时写入一次，不覆盖用户后续手动确认或单测默认状态。
 */
export function ensureDemoClassTermReportShowcase(
  params: {
    spaceId: string;
    classId: string;
    students: readonly Student[] | (() => readonly Student[]);
    generatedAt?: string;
  },
  options?: { silent?: boolean },
): boolean {
  const { spaceId, classId, students, generatedAt = DEFAULT_TERM_REPORT_GENERATED_AT } = params;
  if (!DEMO_SHOWCASE_CLASS_ID_PATTERN.test(classId)) return false;
  const storage = getStorage();
  if (!storage) return false;

  const seedKey = `${DEMO_SEED_PREFIX}${spaceId}:${classId}`;
  try {
    if (storage.getItem(seedKey)) return false;

    const resolvedStudents = typeof students === 'function' ? students() : students;
    const activeStudents = resolvedStudents.filter(student => (student.status ?? 'active') === 'active');
    const hasExistingVisibility = activeStudents.some(student => Boolean(
      storage.getItem(buildStudentReportVisibilityKey(spaceId, student.id, TERM_REPORT_ID)),
    ));
    if (hasExistingVisibility) {
      storage.setItem(seedKey, '1');
      return false;
    }

    const demoReadTimestamps = [
      '2026-12-18T09:42:00+08:00',
      '2026-12-18T08:15:00+08:00',
      '2026-12-17T21:08:00+08:00',
      '2026-12-17T19:30:00+08:00',
      '2026-12-17T14:22:00+08:00',
    ];

    activeStudents.forEach((student, index) => {
      // 保留前 3 名为「待确认」，支持体验 3 步快速审阅与全班态切换
      if (index < 3) return;

      saveStudentReportVisibility(
        {
          spaceId,
          studentId: student.id,
          reportId: TERM_REPORT_ID,
          kind: 'term',
          generatedAt,
        },
        {
          visibleToParent: true,
          hasEverBeenPushed: true,
          updatedAt: '2026-12-17T10:00:00+08:00',
        },
        { silent: true },
      );

      const contacts = resolveStudentGuardianContacts(student);
      if (contacts.length === 0) return;

      // 约 20% 保持「家长未看」（0 次阅读）
      if (index % 5 === 4) return;

      const records: Record<string, TermReportGuardianReadRecord> = {};
      contacts.forEach((contact, contactIdx) => {
        const key = getGuardianReadKey(contact, contactIdx);
        // 演示“一部分家长看过、另一部分未看”的真实场景
        if (contacts.length > 1 && contactIdx === contacts.length - 1 && index % 2 === 1) {
          return;
        }
        const readCount = contactIdx === 0 ? ((index % 3) + 1) : ((index % 2) + 1);
        records[key] = {
          guardianKey: key,
          readCount,
          lastReadAt: demoReadTimestamps[(index + contactIdx) % demoReadTimestamps.length],
        };
      });

      if (Object.keys(records).length > 0) {
        saveStudentTermReportReadRecords({ spaceId, studentId: student.id }, records, { silent: true });
      }
    });

    storage.setItem(seedKey, '1');
    if (!options?.silent) {
      notifyStudentReportVisibilityListeners();
      notifyListeners();
    }
    return true;
  } catch {
    // 忽略本地存储异常
    return false;
  }
}

export function ensureDemoClassTermReportShowcaseBatch(
  items: ReadonlyArray<{
    spaceId: string;
    classId: string;
    students: readonly Student[] | (() => readonly Student[]);
    generatedAt?: string;
  }>,
): void {
  let didSeed = false;
  for (const item of items) {
    if (ensureDemoClassTermReportShowcase(item, { silent: true })) {
      didSeed = true;
    }
  }
  if (didSeed) {
    notifyStudentReportVisibilityListeners();
    notifyListeners();
  }
}
