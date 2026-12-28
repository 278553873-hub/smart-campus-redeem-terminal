import type { ClassInfo, GuardianContact, GuardianRelation, Student } from '../types';
import { TERM_REPORT_ID } from './studentReportVisibility';
import { CURRENT_STUDENT_TERM } from './studentTerms';

export const TERM_REPORT_STICKY_TRACKING_WINDOW_DAYS = 60;

export type TermReportLifecycleStatus = 'closed' | 'open' | 'applied';
export type TermReportCornerBadgeTone = 'brand' | 'neutral' | 'info' | 'success';

export interface TermReportCornerBadgeSpec {
  text?: string;
  tone?: TermReportCornerBadgeTone;
}

/**
 * 解析「我的 → 期末报告」入口图标角标（极简三态）：
 * - 可申请：暖金扫光提醒（brand）
 * - 已申请：清透绿标签（success），本学期内保持展示，进入新学期随状态自动重置消失
 * - 未开放：无角标
 */
export function resolveTermReportMeCornerBadge(params: {
  lifecycleStatus?: TermReportLifecycleStatus;
  termReportApplyEnabled?: boolean;
  termReportApplied?: boolean;
}): TermReportCornerBadgeSpec {
  const {
    lifecycleStatus,
    termReportApplyEnabled = false,
    termReportApplied = false,
  } = params;

  const resolvedStatus: TermReportLifecycleStatus = lifecycleStatus
    ?? (termReportApplied ? 'applied' : (termReportApplyEnabled ? 'open' : 'closed'));

  switch (resolvedStatus) {
    case 'open':
      return { text: '可申请', tone: 'brand' };
    case 'applied':
      return { text: '已申请', tone: 'success' };
    default:
      return {};
  }
}

export interface TermReportGuardianReadRecord {
  guardianKey: string;
  readCount: number;
  lastReadAt?: string;
}

export interface TermReportGuardianReadItem {
  guardianKey: string;
  relation: GuardianRelation;
  relationOther?: string;
  /** 面向教师展示的称呼（默认“家长”一律附带手机号后4位） */
  label: string;
  phone: string;
  phoneLast4: string;
  maskedPhone: string;
  readCount: number;
  lastReadAt?: string;
}

export type StudentTermReportStatusCategory =
  | 'pending'
  | 'pushed_read'
  | 'pushed_unread'
  | 'pushed_unbound';

export interface StudentTermReportReadSummary {
  student: Student;
  status: StudentTermReportStatusCategory;
  isPendingConfirmation: boolean;
  isBound: boolean;
  hasRead: boolean;
  totalReadCount: number;
  readGuardianCount: number;
  boundGuardianCount: number;
  guardians: TermReportGuardianReadItem[];
  latestReadAt?: string;
}

export interface ClassTermReportProgressSummary {
  totalActiveCount: number;
  /** 本班已生成期末报告份数（不含因记录不足等原因未生成报告的学生） */
  generatedReportCount: number;
  pendingCount: number;
  pushedCount: number;
  readStudentCount: number;
  unreadStudentCount: number;
  unboundStudentCount: number;
  /** 家长累计打开查看总次数 */
  totalReadCount: number;
  allConfirmed: boolean;
  allRead: boolean;
  students: StudentTermReportReadSummary[];
}

export type ClassTermReportStickyPhase =
  | 'hidden'
  | 'review_only'
  | 'review_and_track'
  | 'tracking';

export interface ClassTermReportStickyBarState {
  visible: boolean;
  phase: ClassTermReportStickyPhase;
  canDismiss: boolean;
}

export interface SchoolTermReportClassOverviewItem {
  classInfo: ClassInfo;
  headTeacherName: string;
  totalActiveCount: number;
  generatedReportCount: number;
  confirmedCount: number;
  pendingCount: number;
  readStudentCount: number;
  unreadStudentCount: number;
  unboundStudentCount: number;
  totalReadCount: number;
  generateRatePercent: number;
  confirmRatePercent: number;
  readRatePercent: number;
  allConfirmed: boolean;
  allRead: boolean;
}

export interface SchoolTermReportGradeOverviewItem {
  gradeLevel: string;
  totalClassCount: number;
  totalActiveCount: number;
  generatedReportCount: number;
  confirmedCount: number;
  pendingCount: number;
  readStudentCount: number;
  unreadStudentCount: number;
  unboundStudentCount: number;
  totalReadCount: number;
  generateRatePercent: number;
  confirmRatePercent: number;
  readRatePercent: number;
  classes: SchoolTermReportClassOverviewItem[];
}

export interface SchoolTermReportOverviewSummary {
  totalClassCount: number;
  totalActiveCount: number;
  generatedReportCount: number;
  confirmedCount: number;
  pendingCount: number;
  pendingClassCount: number;
  allConfirmedClassCount: number;
  readStudentCount: number;
  unreadStudentCount: number;
  unboundStudentCount: number;
  totalReadCount: number;
  generateRatePercent: number;
  confirmRatePercent: number;
  readRatePercent: number;
  grades: SchoolTermReportGradeOverviewItem[];
  classes: SchoolTermReportClassOverviewItem[];
}

export function buildTermReportIdForTerm(
  termValue: string,
  currentTermValue = CURRENT_STUDENT_TERM.value,
): string {
  const normalized = termValue.trim();
  if (!normalized || normalized === currentTermValue) {
    return TERM_REPORT_ID;
  }
  return `${TERM_REPORT_ID}:${normalized}`;
}

function parseTrackingTimestamp(value?: Date | string): number | null {
  if (!value) return null;
  if (value instanceof Date) {
    const time = value.getTime();
    return Number.isNaN(time) ? null : time;
  }
  const trimmed = value.trim();
  if (!trimmed) return null;
  const isoDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? `${trimmed}T00:00:00+08:00`
    : trimmed;
  const time = Date.parse(isoDateOnly);
  return Number.isNaN(time) ? null : time;
}

/**
 * 判断当前是否仍处于期末报告发布后的 60 天追踪窗口内：
 * - 发布日（含）起至第 60 天（含）返回 true；超过 60 天自动隐藏班级顶部吸顶条；
 * - 发布时间缺失或无法解析时保守返回 true，避免误隐藏。
 */
export function isWithinTermReportTrackingWindow(params: {
  publishedAt?: string;
  now?: Date | string;
  windowDays?: number;
}): boolean {
  const {
    publishedAt,
    now = new Date(),
    windowDays = TERM_REPORT_STICKY_TRACKING_WINDOW_DAYS,
  } = params;
  const publishedMs = parseTrackingTimestamp(publishedAt);
  const nowMs = parseTrackingTimestamp(now);
  if (publishedMs === null || nowMs === null) return true;
  const elapsedDays = (nowMs - publishedMs) / (24 * 60 * 60 * 1000);
  return elapsedDays <= windowDays;
}

export function normalizeGuardianPhoneDigits(phone?: string): string {
  return (phone ?? '').replace(/\D+/g, '');
}

export function getGuardianPhoneLast4(phone?: string): string {
  const digits = normalizeGuardianPhoneDigits(phone);
  return digits.length >= 4 ? digits.slice(-4) : digits;
}

export function maskGuardianPhone(phone?: string): string {
  const trimmed = (phone ?? '').trim();
  const digits = normalizeGuardianPhoneDigits(trimmed);
  if (digits.length === 11) {
    return `${digits.slice(0, 3)}****${digits.slice(-4)}`;
  }
  if (digits.length > 4) {
    return `${digits.slice(0, 2)}****${digits.slice(-4)}`;
  }
  return trimmed;
}

export function getGuardianReadKey(contact: Pick<GuardianContact, 'phone' | 'relation'>, index = 0): string {
  const digits = normalizeGuardianPhoneDigits(contact.phone);
  if (digits) return `phone:${digits}`;
  return `contact:${contact.relation}:${index}`;
}

export function resolveStudentGuardianContacts(student: Pick<Student, 'guardianContacts' | 'reservedPhones'>): GuardianContact[] {
  if (Array.isArray(student.guardianContacts)) {
    return student.guardianContacts.filter(item => Boolean(item && (item.phone || item.relation)));
  }
  if (Array.isArray(student.reservedPhones) && student.reservedPhones.length > 0) {
    return student.reservedPhones
      .map(phone => phone.trim())
      .filter(Boolean)
      .map(phone => ({ phone, relation: '家长' as GuardianRelation }));
  }
  return [];
}

function getBaseGuardianRelationLabel(contact: Pick<GuardianContact, 'relation' | 'relationOther'>): string {
  if (contact.relation === '其他') {
    const custom = contact.relationOther?.trim();
    return custom || '其他';
  }
  return contact.relation || '家长';
}

/**
 * 格式化展示给教师看的家长称呼：
 * - 关系为默认「家长」时，无论绑定几位家长，一律拼接手机号后 4 位（如 `家长(2688)`）；
 * - 具体关系（爸爸/妈妈/爷爷等）直接展示称呼；若同一学生下存在同称呼冲突，则自动补手机号后 4 位兜底。
 */
export function formatTermReportGuardianLabel(
  contact: Pick<GuardianContact, 'phone' | 'relation' | 'relationOther'>,
  allContacts: readonly Pick<GuardianContact, 'phone' | 'relation' | 'relationOther'>[] = [],
): string {
  const baseLabel = getBaseGuardianRelationLabel(contact);
  const last4 = getGuardianPhoneLast4(contact.phone);

  if (contact.relation === '家长') {
    return last4 ? `家长(${last4})` : '家长';
  }

  const hasSameLabelConflict = allContacts.filter(
    item => item.relation !== '家长' && getBaseGuardianRelationLabel(item) === baseLabel,
  ).length > 1;

  if (hasSameLabelConflict && last4) {
    return `${baseLabel}(${last4})`;
  }

  return baseLabel;
}

export function buildStudentTermReportReadSummary(params: {
  student: Student;
  isPendingConfirmation: boolean;
  recordsByGuardianKey?: Readonly<Record<string, TermReportGuardianReadRecord>>;
}): StudentTermReportReadSummary {
  const { student, isPendingConfirmation, recordsByGuardianKey = {} } = params;
  const contacts = resolveStudentGuardianContacts(student);
  const isBound = contacts.length > 0;

  const guardians: TermReportGuardianReadItem[] = contacts
    .map((contact, index) => {
      const guardianKey = getGuardianReadKey(contact, index);
      const record = recordsByGuardianKey[guardianKey];
      const readCount = Math.max(0, Math.floor(record?.readCount ?? 0));
      return {
        guardianKey,
        relation: contact.relation,
        relationOther: contact.relationOther,
        label: formatTermReportGuardianLabel(contact, contacts),
        phone: contact.phone,
        phoneLast4: getGuardianPhoneLast4(contact.phone),
        maskedPhone: maskGuardianPhone(contact.phone),
        readCount,
        lastReadAt: readCount > 0 ? record?.lastReadAt : undefined,
      };
    })
    .sort((left, right) => {
      const leftRead = left.readCount > 0 ? 1 : 0;
      const rightRead = right.readCount > 0 ? 1 : 0;
      if (leftRead !== rightRead) return rightRead - leftRead;
      if (left.readCount !== right.readCount) return right.readCount - left.readCount;
      return (right.lastReadAt ?? '').localeCompare(left.lastReadAt ?? '');
    });

  const totalReadCount = guardians.reduce((sum, item) => sum + item.readCount, 0);
  const readGuardianCount = guardians.filter(item => item.readCount > 0).length;
  const hasRead = readGuardianCount > 0;
  const latestReadAt = guardians
    .map(item => item.lastReadAt)
    .filter((value): value is string => Boolean(value))
    .sort((a, b) => b.localeCompare(a))[0];

  const status: StudentTermReportStatusCategory = isPendingConfirmation
    ? 'pending'
    : !isBound
      ? 'pushed_unbound'
      : hasRead
        ? 'pushed_read'
        : 'pushed_unread';

  return {
    student,
    status,
    isPendingConfirmation,
    isBound,
    hasRead,
    totalReadCount,
    readGuardianCount,
    boundGuardianCount: guardians.length,
    guardians,
    latestReadAt,
  };
}

export function summarizeClassTermReportProgress(params: {
  students: readonly Student[];
  /** 可选：判断单个学生本学期是否已生成期末报告（默认全员已生成；未生成的学生不计入审核与查看队列） */
  isStudentReportGenerated?: (studentId: string) => boolean;
  isStudentPendingConfirmation: (studentId: string) => boolean;
  getStudentReadRecords: (studentId: string) => Readonly<Record<string, TermReportGuardianReadRecord>>;
}): ClassTermReportProgressSummary {
  const {
    students,
    isStudentReportGenerated,
    isStudentPendingConfirmation,
    getStudentReadRecords,
  } = params;
  const activeStudents = students.filter(student => (student.status ?? 'active') === 'active');
  const generatedStudents = isStudentReportGenerated
    ? activeStudents.filter(student => isStudentReportGenerated(student.id))
    : activeStudents;

  const summaries = generatedStudents.map(student => buildStudentTermReportReadSummary({
    student,
    isPendingConfirmation: isStudentPendingConfirmation(student.id),
    recordsByGuardianKey: getStudentReadRecords(student.id),
  }));

  const pendingCount = summaries.filter(item => item.status === 'pending').length;
  const readStudentCount = summaries.filter(item => item.status === 'pushed_read').length;
  const unreadStudentCount = summaries.filter(item => item.status === 'pushed_unread').length;
  const unboundStudentCount = summaries.filter(item => item.status === 'pushed_unbound').length;
  const totalReadCount = summaries.reduce((sum, item) => sum + item.totalReadCount, 0);
  const pushedCount = summaries.length - pendingCount;
  const generatedReportCount = summaries.length;
  const allConfirmed = pendingCount === 0;
  const allRead = summaries.length > 0 && allConfirmed && unreadStudentCount === 0 && unboundStudentCount === 0;

  return {
    totalActiveCount: activeStudents.length,
    generatedReportCount,
    pendingCount,
    pushedCount,
    readStudentCount,
    unreadStudentCount,
    unboundStudentCount,
    totalReadCount,
    allConfirmed,
    allRead,
    students: summaries,
  };
}

export function formatStudentTermReportReadSummaryText(summary: Pick<
  StudentTermReportReadSummary,
  'status' | 'totalReadCount' | 'readGuardianCount' | 'guardians'
>): string {
  if (summary.status === 'pending') return '待确认';
  if (summary.status === 'pushed_unbound') return '未绑定家长';
  if (summary.status === 'pushed_unread') return '家长未看';

  const readGuardians = summary.guardians.filter(item => item.readCount > 0);
  if (readGuardians.length === 1) {
    return `${readGuardians[0].label} ${readGuardians[0].readCount}次`;
  }
  if (readGuardians.length === 2) {
    return `${readGuardians[0].label}${readGuardians[0].readCount}次 · ${readGuardians[1].label}${readGuardians[1].readCount}次`;
  }
  return `${summary.readGuardianCount}位家长已看 · 共${summary.totalReadCount}次`;
}

export function formatTermReportStickyBarLabel(progress: Pick<
  ClassTermReportProgressSummary,
  'totalActiveCount' | 'pendingCount' | 'pushedCount' | 'readStudentCount' | 'allRead'
>): string {
  if (progress.pendingCount > 0) {
    return `有 ${progress.pendingCount} 人的期末报告待确认`;
  }
  return '';
}

export function formatTermReportReadTimeLabel(isoTime?: string): string {
  if (!isoTime) return '';
  const match = isoTime.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
  if (!match) return isoTime;
  return `${Number(match[2])}月${Number(match[3])}日 ${match[4]}:${match[5]}`;
}

/**
 * 班级学生列表「期末报告待确认提醒条」展示规则：
 * 1. 仅在报告已生成、处于学生 Tab、非加载骨架态、非多选批量操作态、有管理权限且存在待确认报告（pendingCount > 0）时展示；
 * 2. 全部确认完毕（pendingCount === 0）后自动隐藏，不再展示查看追踪条（可在班级「···」→ 报告管理查看）。
 */
export function resolveClassTermReportStickyBarState(params: {
  termReportGenerated: boolean;
  canManageReview?: boolean;
  isStudentView: boolean;
  isLoading: boolean;
  isSelectionMode: boolean;
  withinTrackingWindow?: boolean;
  dismissedAfterCompletion?: boolean;
  progress: Pick<ClassTermReportProgressSummary, 'totalActiveCount' | 'pendingCount' | 'pushedCount'>;
}): ClassTermReportStickyBarState {
  const {
    termReportGenerated,
    canManageReview = true,
    isStudentView,
    isLoading,
    isSelectionMode,
    progress,
  } = params;

  if (
    !termReportGenerated
    || !canManageReview
    || !isStudentView
    || isLoading
    || isSelectionMode
    || progress.totalActiveCount === 0
    || progress.pendingCount <= 0
  ) {
    return { visible: false, phase: 'hidden', canDismiss: false };
  }

  return {
    visible: true,
    phase: 'review_only',
    canDismiss: false,
  };
}

const GRADE_DISPLAY_ORDER = [
  '托班', '小班', '中班', '大班',
  '一年级', '二年级', '三年级', '四年级', '五年级', '六年级',
  '七年级', '八年级', '九年级',
  '高一', '高二', '高三',
];

function getGradeSortOrder(gradeLevel: string): number {
  const index = GRADE_DISPLAY_ORDER.indexOf(gradeLevel);
  return index >= 0 ? index : GRADE_DISPLAY_ORDER.length;
}

function calcRatePercent(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((numerator / denominator) * 100)));
}

/**
 * 汇总全校各年级与班级的期末报告生成、审核与家长查看情况（面向校领导数据总览）。
 * 统计口径：报告审核率 = 已审核数 ÷ 报告生成数；报告查看率 = 已查看报告数 ÷ 报告生成数。
 */
export function summarizeSchoolTermReportOverview(params: {
  classes: readonly ClassInfo[];
  getClassProgress: (classInfo: ClassInfo) => ClassTermReportProgressSummary;
  getHeadTeacherName?: (classInfo: ClassInfo) => string;
}): SchoolTermReportOverviewSummary {
  const { classes, getClassProgress, getHeadTeacherName } = params;

  const classItems: SchoolTermReportClassOverviewItem[] = classes
    .map(classInfo => {
      const progress = getClassProgress(classInfo);
      const generatedReportCount = Math.max(
        0,
        progress.generatedReportCount ?? (progress.pushedCount + progress.pendingCount),
      );
      const totalReadCount = Math.max(0, progress.totalReadCount ?? 0);
      const generateRatePercent = calcRatePercent(generatedReportCount, progress.totalActiveCount);
      const confirmRatePercent = calcRatePercent(progress.pushedCount, generatedReportCount);
      const readRatePercent = calcRatePercent(progress.readStudentCount, generatedReportCount);
      return {
        classInfo,
        headTeacherName: getHeadTeacherName?.(classInfo)?.trim() || '班主任',
        totalActiveCount: progress.totalActiveCount,
        generatedReportCount,
        confirmedCount: progress.pushedCount,
        pendingCount: progress.pendingCount,
        readStudentCount: progress.readStudentCount,
        unreadStudentCount: progress.unreadStudentCount,
        unboundStudentCount: progress.unboundStudentCount,
        totalReadCount,
        generateRatePercent,
        confirmRatePercent,
        readRatePercent,
        allConfirmed: progress.allConfirmed,
        allRead: progress.allRead,
      };
    })
    .sort((left, right) => {
      const leftHasPending = left.pendingCount > 0 ? 1 : 0;
      const rightHasPending = right.pendingCount > 0 ? 1 : 0;
      if (leftHasPending !== rightHasPending) return rightHasPending - leftHasPending;
      if (left.pendingCount !== right.pendingCount) return right.pendingCount - left.pendingCount;
      if (left.readRatePercent !== right.readRatePercent) return left.readRatePercent - right.readRatePercent;
      const leftUnreadTotal = left.unreadStudentCount + left.unboundStudentCount;
      const rightUnreadTotal = right.unreadStudentCount + right.unboundStudentCount;
      if (leftUnreadTotal !== rightUnreadTotal) return rightUnreadTotal - leftUnreadTotal;
      return left.classInfo.name.localeCompare(right.classInfo.name, 'zh-CN');
    });

  const gradeBuckets = new Map<string, SchoolTermReportClassOverviewItem[]>();
  classItems.forEach(item => {
    const grade = item.classInfo.gradeLevel?.trim() || '未分年级';
    const list = gradeBuckets.get(grade);
    if (list) list.push(item);
    else gradeBuckets.set(grade, [item]);
  });

  const grades: SchoolTermReportGradeOverviewItem[] = Array.from(gradeBuckets.entries())
    .sort(([leftGrade], [rightGrade]) => {
      const orderDiff = getGradeSortOrder(leftGrade) - getGradeSortOrder(rightGrade);
      return orderDiff !== 0 ? orderDiff : leftGrade.localeCompare(rightGrade, 'zh-CN');
    })
    .map(([gradeLevel, gradeClasses]) => {
      const gTotalActive = gradeClasses.reduce((sum, item) => sum + item.totalActiveCount, 0);
      const gGenerated = gradeClasses.reduce((sum, item) => sum + item.generatedReportCount, 0);
      const gConfirmed = gradeClasses.reduce((sum, item) => sum + item.confirmedCount, 0);
      const gPending = gradeClasses.reduce((sum, item) => sum + item.pendingCount, 0);
      const gRead = gradeClasses.reduce((sum, item) => sum + item.readStudentCount, 0);
      const gUnread = gradeClasses.reduce((sum, item) => sum + item.unreadStudentCount, 0);
      const gUnbound = gradeClasses.reduce((sum, item) => sum + item.unboundStudentCount, 0);
      const gTotalReads = gradeClasses.reduce((sum, item) => sum + item.totalReadCount, 0);
      return {
        gradeLevel,
        totalClassCount: gradeClasses.length,
        totalActiveCount: gTotalActive,
        generatedReportCount: gGenerated,
        confirmedCount: gConfirmed,
        pendingCount: gPending,
        readStudentCount: gRead,
        unreadStudentCount: gUnread,
        unboundStudentCount: gUnbound,
        totalReadCount: gTotalReads,
        generateRatePercent: calcRatePercent(gGenerated, gTotalActive),
        confirmRatePercent: calcRatePercent(gConfirmed, gGenerated),
        readRatePercent: calcRatePercent(gRead, gGenerated),
        classes: gradeClasses,
      };
    });

  const totalActiveCount = classItems.reduce((sum, item) => sum + item.totalActiveCount, 0);
  const generatedReportCount = classItems.reduce((sum, item) => sum + item.generatedReportCount, 0);
  const confirmedCount = classItems.reduce((sum, item) => sum + item.confirmedCount, 0);
  const pendingCount = classItems.reduce((sum, item) => sum + item.pendingCount, 0);
  const pendingClassCount = classItems.filter(item => item.pendingCount > 0).length;
  const allConfirmedClassCount = classItems.filter(item => item.generatedReportCount > 0 && item.allConfirmed).length;
  const readStudentCount = classItems.reduce((sum, item) => sum + item.readStudentCount, 0);
  const unreadStudentCount = classItems.reduce((sum, item) => sum + item.unreadStudentCount, 0);
  const unboundStudentCount = classItems.reduce((sum, item) => sum + item.unboundStudentCount, 0);
  const totalReadCount = classItems.reduce((sum, item) => sum + item.totalReadCount, 0);

  return {
    totalClassCount: classItems.length,
    totalActiveCount,
    generatedReportCount,
    confirmedCount,
    pendingCount,
    pendingClassCount,
    allConfirmedClassCount,
    readStudentCount,
    unreadStudentCount,
    unboundStudentCount,
    totalReadCount,
    generateRatePercent: calcRatePercent(generatedReportCount, totalActiveCount),
    confirmRatePercent: calcRatePercent(confirmedCount, generatedReportCount),
    readRatePercent: calcRatePercent(readStudentCount, generatedReportCount),
    grades,
    classes: classItems,
  };
}
