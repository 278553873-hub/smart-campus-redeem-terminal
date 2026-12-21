import type { GuardianContact, GuardianRelation, Student } from '../types';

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
  pendingCount: number;
  pushedCount: number;
  readStudentCount: number;
  unreadStudentCount: number;
  unboundStudentCount: number;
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
  isStudentPendingConfirmation: (studentId: string) => boolean;
  getStudentReadRecords: (studentId: string) => Readonly<Record<string, TermReportGuardianReadRecord>>;
}): ClassTermReportProgressSummary {
  const { students, isStudentPendingConfirmation, getStudentReadRecords } = params;
  const activeStudents = students.filter(student => (student.status ?? 'active') === 'active');

  const summaries = activeStudents.map(student => buildStudentTermReportReadSummary({
    student,
    isPendingConfirmation: isStudentPendingConfirmation(student.id),
    recordsByGuardianKey: getStudentReadRecords(student.id),
  }));

  const pendingCount = summaries.filter(item => item.status === 'pending').length;
  const readStudentCount = summaries.filter(item => item.status === 'pushed_read').length;
  const unreadStudentCount = summaries.filter(item => item.status === 'pushed_unread').length;
  const unboundStudentCount = summaries.filter(item => item.status === 'pushed_unbound').length;
  const pushedCount = summaries.length - pendingCount;
  const allConfirmed = pendingCount === 0;
  const allRead = summaries.length > 0 && allConfirmed && unreadStudentCount === 0 && unboundStudentCount === 0;

  return {
    totalActiveCount: summaries.length,
    pendingCount,
    pushedCount,
    readStudentCount,
    unreadStudentCount,
    unboundStudentCount,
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
    if (progress.pushedCount > 0) {
      return `期末报告 ${progress.pendingCount} 人待确认 · ${progress.readStudentCount}/${progress.totalActiveCount} 已看`;
    }
    return `期末报告 ${progress.pendingCount} 人待确认`;
  }
  if (progress.allRead) {
    return `期末报告 ${progress.readStudentCount}/${progress.totalActiveCount} 已全部查看`;
  }
  return `期末报告 ${progress.readStudentCount}/${progress.totalActiveCount} 已看`;
}

export function formatTermReportReadTimeLabel(isoTime?: string): string {
  if (!isoTime) return '';
  const match = isoTime.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
  if (!match) return isoTime;
  return `${Number(match[2])}月${Number(match[3])}日 ${match[4]}:${match[5]}`;
}

/**
 * 班级详情吸顶「期末报告提醒条」出现与消失规则：
 * 1. 仅在报告已生成、处于学生 Tab、非加载骨架态、非多选批量操作态、处于发布追踪窗口内，且有管理权限时评估展示；
 * 2. 只要仍有待确认学生（pendingCount > 0），始终吸顶展示（不可手动关闭，防止漏发家长）；
 * 3. 当全班全部确认完毕（pendingCount === 0）后，转为「已看进度」吸顶追踪条并允许手动收起；
 * 4. 手动收起后吸顶条消失，但仍可从工具栏「··· 更多操作 → 期末报告查看情况」随时打开；超过追踪窗口期后自动消失。
 */
export function resolveClassTermReportStickyBarState(params: {
  termReportGenerated: boolean;
  canManageReview?: boolean;
  isStudentView: boolean;
  isLoading: boolean;
  isSelectionMode: boolean;
  withinTrackingWindow?: boolean;
  dismissedAfterCompletion: boolean;
  progress: Pick<ClassTermReportProgressSummary, 'totalActiveCount' | 'pendingCount' | 'pushedCount'>;
}): ClassTermReportStickyBarState {
  const {
    termReportGenerated,
    canManageReview = true,
    isStudentView,
    isLoading,
    isSelectionMode,
    withinTrackingWindow = true,
    dismissedAfterCompletion,
    progress,
  } = params;

  if (
    !termReportGenerated
    || !canManageReview
    || !isStudentView
    || isLoading
    || isSelectionMode
    || !withinTrackingWindow
    || progress.totalActiveCount === 0
  ) {
    return { visible: false, phase: 'hidden', canDismiss: false };
  }

  if (progress.pendingCount > 0) {
    return {
      visible: true,
      phase: progress.pushedCount > 0 ? 'review_and_track' : 'review_only',
      canDismiss: false,
    };
  }

  if (dismissedAfterCompletion) {
    return { visible: false, phase: 'hidden', canDismiss: true };
  }

  return {
    visible: true,
    phase: 'tracking',
    canDismiss: true,
  };
}
