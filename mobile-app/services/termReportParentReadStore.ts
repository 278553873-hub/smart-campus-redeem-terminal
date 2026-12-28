import {
  DEFAULT_TERM_REPORT_GENERATED_AT,
  isTermReportPendingConfirmation,
  TERM_REPORT_ID,
} from '../domain/studentReportVisibility';
import type { StudentTermOption } from '../domain/studentTerms';
import {
  buildTermReportIdForTerm,
  getGuardianReadKey,
  resolveStudentGuardianContacts,
  summarizeClassTermReportProgress,
  type ClassTermReportProgressSummary,
  type TermReportGuardianReadRecord,
} from '../domain/termReportParentReads';
import type { GuardianContact, Student } from '../types';
import {
  buildStudentReportVisibilityKey,
  loadStudentReportVisibility,
  notifyStudentReportVisibilityListeners,
  saveStudentReportVisibility,
} from './studentReportVisibilityStore';

const DEMO_SHOWCASE_CLASS_ID_PATTERN = /^c_\d{4}_\d+$/;

const READS_STORAGE_PREFIX = 'teacher-term-report-parent-reads:v1:';
const DISMISS_STORAGE_PREFIX = 'teacher-term-report-sticky-dismissed:v1:';
const DEMO_SEED_PREFIX = 'teacher-term-report-demo-seeded:v2:';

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
    const hasExistingReads = activeStudents.some(student => (
      Object.keys(loadStudentTermReportReadRecords({ spaceId, studentId: student.id, reportId: TERM_REPORT_ID })).length > 0
    ));
    if (hasExistingReads) {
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
      // 保留前 3 名为「待确认」（若尚未手动确认过）
      if (index < 3) return;

      const visibilityKey = buildStudentReportVisibilityKey(spaceId, student.id, TERM_REPORT_ID);
      if (!storage.getItem(visibilityKey)) {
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
      } else {
        const currentVisibility = loadStudentReportVisibility({
          spaceId,
          studentId: student.id,
          reportId: TERM_REPORT_ID,
          kind: 'term',
          generatedAt,
        });
        if (isTermReportPendingConfirmation(currentVisibility)) return;
      }

      const contacts = resolveStudentGuardianContacts(student);
      if (contacts.length === 0) return;

      // 约 20% 保持「家长未看」（0 次阅读）
      if (index % 5 === 4) return;

      const records: Record<string, TermReportGuardianReadRecord> = {};
      contacts.forEach((contact, contactIdx) => {
        const key = getGuardianReadKey(contact, contactIdx);
        // 演示“部分多家长都看过、部分仅一位看过”的真实差异
        if (contacts.length > 1 && contactIdx === contacts.length - 1 && index % 4 === 1) {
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

function hashDemoSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function buildDemoTimestampForTerm(termOption: StudentTermOption, seed: number): string {
  const baseDate = termOption.isCurrent ? '2026-12-18' : termOption.endDate;
  const match = baseDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return '2026-12-18T19:30:00+08:00';
  const year = Number(match[1]);
  const month = Number(match[2]);
  const baseDay = Number(match[3]);
  const day = Math.max(1, baseDay - (seed % 5));
  const hour = 8 + (seed % 14);
  const minute = (seed * 7) % 60;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00+08:00`;
}

function buildDeterministicDemoReadRecords(params: {
  classId: string;
  student: Student;
  termOption: StudentTermOption;
  unreadModulo: number;
}): Record<string, TermReportGuardianReadRecord> {
  const { classId, student, termOption, unreadModulo } = params;
  const contacts = resolveStudentGuardianContacts(student);
  if (contacts.length === 0) return {};

  const studentHash = hashDemoSeed(`${termOption.value}:${classId}:${student.id}`);
  if (unreadModulo > 0 && studentHash % unreadModulo === 0) {
    return {};
  }

  const records: Record<string, TermReportGuardianReadRecord> = {};
  contacts.forEach((contact, contactIdx) => {
    const guardianSeed = hashDemoSeed(`${termOption.value}:${classId}:${student.id}:${contactIdx}`);
    // 多家长场景下部分保留“一位看过、一位未看”的真实差异
    if (contacts.length > 1 && contactIdx === contacts.length - 1 && guardianSeed % 3 === 0) {
      return;
    }
    const guardianKey = getGuardianReadKey(contact, contactIdx);
    records[guardianKey] = {
      guardianKey,
      readCount: contactIdx === 0 ? ((guardianSeed % 4) + 1) : ((guardianSeed % 2) + 1),
      lastReadAt: buildDemoTimestampForTerm(termOption, guardianSeed),
    };
  });

  return records;
}

/**
 * 演示班级期末报告生成覆盖策略（模拟真实学校按班级/学生数据达标情况生成）：
 * - 演示首班 c_2026_1（以及已写入本地演示种子的班级）保持全员生成，方便体验完整班主任流程；
 * - 其他演示班级涵盖三类真实形态：全班生成（100%）、仅数据好的部分学生生成（约 30%–75%）、整班未生成（0%）。
 */
function resolveDemoGeneratedStudentCount(params: {
  classId: string;
  activeStudentsCount: number;
  isSeededClass: boolean;
  isDemoClass: boolean;
  isCurrentTerm: boolean;
}): number {
  const { classId, activeStudentsCount, isSeededClass, isDemoClass, isCurrentTerm } = params;
  if (!isDemoClass || activeStudentsCount <= 0) return activeStudentsCount;
  if (isSeededClass || classId === 'c_2026_1') return activeStudentsCount;

  const gradeMatch = classId.match(/^c_(\d{4})_(\d+)$/);
  if (!gradeMatch) return activeStudentsCount;
  const gradeYear = Number(gradeMatch[1]);
  const classNum = Number(gradeMatch[2]);

  // 整班暂未生成（0 份）：如部分落后班级未达生成门槛
  const isWholeClassNotGenerated = isCurrentTerm
    ? (
      (gradeYear === 2025 && classNum === 9)
      || (gradeYear === 2024 && (classNum === 8 || classNum === 10))
      || (gradeYear === 2022 && (classNum === 7 || classNum === 10))
      || (gradeYear === 2021 && classNum === 9)
    )
    : (
      (gradeYear === 2024 && classNum === 10)
      || (gradeYear === 2022 && classNum === 9)
    );
  if (isWholeClassNotGenerated) return 0;

  // 班内仅给部分数据好的学生生成报告（约 25%–72%）
  let ratio = 1;
  if (gradeYear === 2026) {
    ratio = classNum === 8 ? 0.72 : classNum === 10 ? 0.55 : 1;
  } else if (gradeYear === 2025) {
    ratio = classNum === 6 ? 0.68 : classNum === 8 ? 0.42 : classNum === 10 ? 0.78 : 1;
  } else if (gradeYear === 2024) {
    ratio = classNum === 5 ? 0.62 : classNum === 7 ? 0.36 : classNum === 9 ? 0.52 : 1;
  } else if (gradeYear === 2023) {
    ratio = classNum === 7 ? 0.76 : classNum === 9 ? 0.64 : 1;
  } else if (gradeYear === 2022) {
    ratio = classNum === 4 ? 0.58 : classNum === 6 ? 0.32 : classNum === 8 ? 0.48 : classNum === 9 ? 0.28 : 1;
  } else {
    ratio = classNum === 5 ? 0.74 : classNum === 8 ? 0.46 : classNum === 10 ? 0.66 : 1;
  }

  return Math.max(1, Math.min(activeStudentsCount, Math.round(activeStudentsCount * ratio)));
}

/**
 * 按指定学期读取单班的期末报告确认与家长查看进度：
 * - 当前学期优先读取真实本地存储（覆盖人工确认与阅读事件）；未写入过本地记录的演示班级采用零写入的确定性演示基线，避免全校总览一次性写入数千条存储导致卡顿；
 * - 历史学期默认全部已确认推送，读取该历史学期存储记录，无本地记录时生成稳定的历史演示查看明细，支持回溯查看任意学期的家长阅读情况。
 */
export function loadClassTermReportProgressForTerm(params: {
  spaceId: string;
  classId: string;
  students: readonly Student[];
  termOption: StudentTermOption;
  generatedAt?: string;
}): ClassTermReportProgressSummary {
  const {
    spaceId,
    classId,
    students,
    termOption,
    generatedAt = DEFAULT_TERM_REPORT_GENERATED_AT,
  } = params;

  const reportId = buildTermReportIdForTerm(termOption.value);
  const storage = getStorage();
  const isDemoClass = DEMO_SHOWCASE_CLASS_ID_PATTERN.test(classId);

  const activeIndexById = new Map<string, number>();
  let activeOrder = 0;
  students.forEach(student => {
    if ((student.status ?? 'active') === 'active') {
      activeIndexById.set(student.id, activeOrder);
      activeOrder += 1;
    }
  });
  const activeStudentsCount = activeOrder;

  if (termOption.isCurrent) {
    const isSeededClass = Boolean(storage?.getItem(`${DEMO_SEED_PREFIX}${spaceId}:${classId}`));
    const classHash = hashDemoSeed(`${spaceId}:${classId}`);
    const gradeMatch = classId.match(/^c_(\d{4})_(\d+)$/);
    const gradeYear = gradeMatch ? Number(gradeMatch[1]) : 2026;
    const classNum = gradeMatch ? Number(gradeMatch[2]) : 1;
    const generatedCount = resolveDemoGeneratedStudentCount({
      classId,
      activeStudentsCount,
      isSeededClass,
      isDemoClass,
      isCurrentTerm: true,
    });
    // 为未单独进入过的演示班级构建贴近真实推进的年级与班级梯度（覆盖高/中/低三档对比）
    const fallbackPendingRatio = !isSeededClass && isDemoClass && generatedCount > 0
      ? (gradeYear === 2026
        ? (classNum % 3 === 0 ? 0.14 : 0)
        : gradeYear === 2025
          ? (classNum % 2 === 0 ? 0.24 : 0.06)
          : gradeYear === 2024
            ? (classNum % 3 === 1 ? 0.42 : 0.18)
            : gradeYear === 2023
              ? (classNum % 4 === 0 ? 0.12 : 0)
              : gradeYear === 2022
                ? (classNum % 2 === 1 ? 0.56 : 0.32)
                : (classNum % 3 === 0 ? 0.28 : 0.08))
      : 0;
    const fallbackPendingCount = Math.round(generatedCount * fallbackPendingRatio);
    const fallbackUnreadModulo = gradeYear === 2026
      ? 6 + (classHash % 3)
      : gradeYear === 2024 || gradeYear === 2022
        ? 3 + (classHash % 2)
        : 4 + (classHash % 4);
    const studentById = new Map(students.map(student => [student.id, student]));

    return summarizeClassTermReportProgress({
      students,
      isStudentReportGenerated: studentId => {
        const order = activeIndexById.get(studentId) ?? 0;
        return order < generatedCount;
      },
      isStudentPendingConfirmation: studentId => {
        const storedRaw = storage?.getItem(buildStudentReportVisibilityKey(spaceId, studentId, TERM_REPORT_ID));
        if (storedRaw || isSeededClass || !isDemoClass) {
          return isTermReportPendingConfirmation(
            loadStudentReportVisibility({
              spaceId,
              studentId,
              reportId: TERM_REPORT_ID,
              kind: 'term',
              generatedAt,
            }),
          );
        }
        const order = activeIndexById.get(studentId) ?? 0;
        return order < fallbackPendingCount;
      },
      getStudentReadRecords: studentId => {
        const stored = loadStudentTermReportReadRecords({ spaceId, studentId, reportId: TERM_REPORT_ID });
        if (Object.keys(stored).length > 0 || isSeededClass || !isDemoClass) {
          return stored;
        }
        const order = activeIndexById.get(studentId) ?? 0;
        if (order < fallbackPendingCount) return {};
        const student = studentById.get(studentId);
        if (!student) return {};
        return buildDeterministicDemoReadRecords({
          classId,
          student,
          termOption,
          unreadModulo: fallbackUnreadModulo,
        });
      },
    });
  }

  // 历史学期：全部已推送（待确认 = 0），优先读取该学期真实存储记录，未写入时提供带年级梯度的确定性历史查看明细
  const classTermHash = hashDemoSeed(`${termOption.value}:${classId}`);
  const gradeMatch = classId.match(/^c_(\d{4})_(\d+)$/);
  const gradeYear = gradeMatch ? Number(gradeMatch[1]) : 2026;
  const historicalGeneratedCount = resolveDemoGeneratedStudentCount({
    classId,
    activeStudentsCount,
    isSeededClass: false,
    isDemoClass,
    isCurrentTerm: false,
  });
  const historicalUnreadModulo = gradeYear === 2026 || gradeYear === 2025
    ? 6 + (classTermHash % 4)
    : gradeYear === 2022
      ? 3 + (classTermHash % 2)
      : 4 + (classTermHash % 4);
  const studentById = new Map(students.map(student => [student.id, student]));

  return summarizeClassTermReportProgress({
    students,
    isStudentReportGenerated: studentId => {
      const order = activeIndexById.get(studentId) ?? 0;
      return order < historicalGeneratedCount;
    },
    isStudentPendingConfirmation: () => false,
    getStudentReadRecords: studentId => {
      const stored = loadStudentTermReportReadRecords({ spaceId, studentId, reportId });
      if (Object.keys(stored).length > 0) return stored;
      const student = studentById.get(studentId);
      if (!student) return {};
      return buildDeterministicDemoReadRecords({
        classId,
        student,
        termOption,
        unreadModulo: historicalUnreadModulo,
      });
    },
  });
}

/**
 * 保证「期末报告管理」在已生成演示态下，四个页签（待确认 / 未看 / 未绑 / 已看）均有真实可交互的数据：
 * - 若原始进度本就已覆盖全部状态，则直接返回原数据；
 * - 若有任意页签为空（如整班未生成、所有学生均已绑定家长或已全部确认），则按稳定顺序补齐对应状态的学生样本并重算汇总数。
 */
export function ensureDemoTermReportTrackingAllTabsPopulated(params: {
  progress: ClassTermReportProgressSummary;
  students: readonly Student[];
  isHistoricalTerm?: boolean;
}): ClassTermReportProgressSummary {
  const { progress, students, isHistoricalTerm = false } = params;
  const activeStudents = students.filter(student => (student.status ?? 'active') === 'active');

  const needsPending = !isHistoricalTerm && progress.pendingCount <= 0;
  const needsUnread = progress.unreadStudentCount <= 0;
  const needsUnbound = progress.unboundStudentCount <= 0;
  const needsRead = progress.readStudentCount <= 0;

  if (
    progress.generatedReportCount > 0
    && !needsPending
    && !needsUnread
    && !needsUnbound
    && !needsRead
  ) {
    return progress;
  }

  // 基础学生列表：若原班级未生成（students 为空），则用班级在读学生生成完整列表
  const baseSummaries = progress.students.length > 0
    ? progress.students.map(item => ({ ...item, guardians: item.guardians.map(g => ({ ...g })) }))
    : activeStudents.map(student => ({
        student,
        isPendingConfirmation: false,
        hasBoundGuardian: true,
        hasRead: false,
        readGuardianCount: 0,
        totalGuardianCount: 1,
        totalReadCount: 0,
        lastReadAt: undefined,
        status: 'pushed_unread' as const,
        guardians: [
          {
            guardianKey: `demo:${student.id}:0`,
            label: '妈妈',
            readCount: 0,
          },
        ],
      }));

  if (baseSummaries.length === 0) return progress;

  const reservedIndices = new Set<number>();
  const ensureBucket = (
    predicate: (item: (typeof baseSummaries)[number]) => boolean,
    targetMin: number,
    apply: (item: (typeof baseSummaries)[number], seq: number) => (typeof baseSummaries)[number],
  ) => {
    const existing = baseSummaries
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => predicate(item));
    existing.slice(0, targetMin).forEach(({ idx }) => reservedIndices.add(idx));
    let count = existing.length;
    if (count >= targetMin) return;

    // 优先从尚未保留且样本较多的桶中借调，保证不把别的桶掏空
    for (let idx = 0; idx < baseSummaries.length && count < targetMin; idx += 1) {
      if (reservedIndices.has(idx) || predicate(baseSummaries[idx])) continue;
      baseSummaries[idx] = apply(baseSummaries[idx], count);
      reservedIndices.add(idx);
      count += 1;
    }
  };

  const demoTimestamps = [
    '2026-12-18T09:42:00+08:00',
    '2026-12-18T08:15:00+08:00',
    '2026-12-17T21:08:00+08:00',
    '2026-12-17T19:30:00+08:00',
  ];

  // 1. 待确认（本学期至少 2 人）
  if (!isHistoricalTerm) {
    ensureBucket(
      item => item.status === 'pending',
      Math.min(2, baseSummaries.length),
      item => ({
        ...item,
        isPendingConfirmation: true,
        hasRead: false,
        readGuardianCount: 0,
        totalReadCount: 0,
        lastReadAt: undefined,
        status: 'pending',
      }),
    );
  }

  // 2. 未绑（至少 2 人）
  ensureBucket(
    item => item.status === 'pushed_unbound',
    Math.min(2, Math.max(1, baseSummaries.length - reservedIndices.size)),
    item => ({
      ...item,
      isPendingConfirmation: false,
      hasBoundGuardian: false,
      hasRead: false,
      readGuardianCount: 0,
      totalGuardianCount: 0,
      totalReadCount: 0,
      lastReadAt: undefined,
      guardians: [],
      status: 'pushed_unbound',
    }),
  );

  // 3. 未看（至少 2 人）
  ensureBucket(
    item => item.status === 'pushed_unread',
    Math.min(2, Math.max(1, baseSummaries.length - reservedIndices.size)),
    item => ({
      ...item,
      isPendingConfirmation: false,
      hasBoundGuardian: true,
      hasRead: false,
      readGuardianCount: 0,
      totalGuardianCount: Math.max(1, item.guardians.length),
      totalReadCount: 0,
      lastReadAt: undefined,
      guardians: item.guardians.length > 0
        ? item.guardians.map(g => ({ ...g, readCount: 0, lastReadAt: undefined }))
        : [{ guardianKey: `demo:${item.student.id}:0`, label: '妈妈', readCount: 0 }],
      status: 'pushed_unread',
    }),
  );

  // 4. 已看（至少 3 人，覆盖单家长与双家长查看明细）
  ensureBucket(
    item => item.status === 'pushed_read',
    Math.min(3, Math.max(1, baseSummaries.length - reservedIndices.size)),
    (item, seq) => {
      const lastReadAt = demoTimestamps[seq % demoTimestamps.length];
      const guardians = seq % 2 === 0
        ? [
            { guardianKey: `demo:${item.student.id}:0`, label: '妈妈', readCount: 2, lastReadAt },
            { guardianKey: `demo:${item.student.id}:1`, label: '爸爸', readCount: 1, lastReadAt: demoTimestamps[(seq + 1) % demoTimestamps.length] },
          ]
        : [
            { guardianKey: `demo:${item.student.id}:0`, label: '妈妈', readCount: (seq % 3) + 1, lastReadAt },
          ];
      const totalReadCount = guardians.reduce((sum, g) => sum + g.readCount, 0);
      return {
        ...item,
        isPendingConfirmation: false,
        hasBoundGuardian: true,
        hasRead: true,
        readGuardianCount: guardians.length,
        totalGuardianCount: guardians.length,
        totalReadCount,
        lastReadAt,
        guardians,
        status: 'pushed_read',
      };
    },
  );

  const pendingCount = baseSummaries.filter(item => item.status === 'pending').length;
  const pushedCount = baseSummaries.length - pendingCount;
  const readStudentCount = baseSummaries.filter(item => item.status === 'pushed_read').length;
  const unreadStudentCount = baseSummaries.filter(item => item.status === 'pushed_unread').length;
  const unboundStudentCount = baseSummaries.filter(item => item.status === 'pushed_unbound').length;
  const totalReadCount = baseSummaries.reduce((sum, item) => sum + item.totalReadCount, 0);

  return {
    totalActiveCount: Math.max(progress.totalActiveCount, activeStudents.length, baseSummaries.length),
    generatedReportCount: baseSummaries.length,
    pendingCount,
    pushedCount,
    readStudentCount,
    unreadStudentCount,
    unboundStudentCount,
    totalReadCount,
    allConfirmed: baseSummaries.length > 0 && pendingCount === 0,
    allRead: baseSummaries.length > 0 && pendingCount === 0 && readStudentCount === baseSummaries.length,
    students: baseSummaries,
  };
}
