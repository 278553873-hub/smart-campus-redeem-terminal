import { collectFilterableRecordTags, resolveRecordTags, type SchoolRecordTag } from '../../shared/recordTags.ts';
import type { TeacherIndicatorLevelOne } from '../data/teacherIndicatorCatalog.ts';
import {
  buildCatalogIndicatorTree,
  formatTimelineMonthHeading,
  formatTimelineRangeLabel,
  getFamilyAuthorId,
  getFamilyIdentityLabel,
  getRecordDate,
  getSchoolAuthorId,
  getSchoolAuthorName,
  getTodayChinaDate,
  isImproveRecord,
  matchesTimelineIndicatorPath,
  normalizeRecordIndicatorPath,
  trimIndicatorPathToTree,
  type TimelineIndicatorOption,
} from '../components/student-detail/studentDetailTimelineFilter.ts';
import type { Student } from '../types.ts';
import { getStudentEvaluationIndicatorScores, type StudentEvaluationRecord } from '../views/student-evaluation/types.ts';
import { getClassReportRecordRange } from './classReportEvaluationRecords.ts';

export interface SharedEvaluationRecordItem extends StudentEvaluationRecord {
  studentId?: string;
  studentName?: string;
  studentNo?: string;
  studentAvatar?: string;
  studentGender?: Student['gender'];
  classId?: string;
  className?: string;
}

export type SharedTimeFilterMode =
  | 'all'
  | 'day'
  | 'week'
  | 'month'
  | 'semester'
  | 'natural_month'
  | 'custom';

export type SharedResultFilter = 'all' | 'praise' | 'improve';
export type SharedSourceFilter = 'all' | 'school' | 'parent';
export type SharedAttachmentFilter = 'all' | 'with_images' | 'voice' | 'tagged' | 'untagged';
export type SharedRecordSortKey = 'time_desc' | 'time_asc' | 'score_desc' | 'score_asc';

export const UNTAGGED_RECORD_FILTER_ID = '__untagged__';

export interface SharedCustomDateRange {
  start: string;
  end: string;
}

export interface SharedEvaluationRecordsFilterState {
  keyword: string;
  timeMode: SharedTimeFilterMode;
  selectedMonth: string;
  customRange: SharedCustomDateRange | null;
  source: SharedSourceFilter;
  result: SharedResultFilter;
  attachment: SharedAttachmentFilter;
  classId: string;
  studentIds: string[];
  authorId: string;
  tagId: string;
  indicatorPath: string[];
  sortBy: SharedRecordSortKey;
}

export const DEFAULT_SHARED_EVALUATION_FILTER: SharedEvaluationRecordsFilterState = {
  keyword: '',
  timeMode: 'all',
  selectedMonth: '',
  customRange: null,
  source: 'all',
  result: 'all',
  attachment: 'all',
  classId: 'all',
  studentIds: [],
  authorId: 'all',
  tagId: 'all',
  indicatorPath: [],
  sortBy: 'time_desc',
};

export interface SharedFilterContext {
  today?: string;
  currentTeacherId?: string;
  currentTeacherName?: string;
  catalogLevels?: readonly TeacherIndicatorLevelOne[];
  schoolTags?: readonly SchoolRecordTag[];
  rosterStudents?: readonly Student[];
  classes?: readonly { id: string; name: string }[];
}

export interface SharedClassFacetOption {
  id: string;
  name: string;
  count: number;
}

export interface SharedStudentFacetOption {
  id: string;
  name: string;
  studentNo?: string;
  classId?: string;
  className?: string;
  count: number;
}

export interface SharedAuthorFacetOption {
  id: string;
  name: string;
  source: 'school' | 'family';
  isCurrentTeacher: boolean;
  count: number;
}

export interface SharedTagFacetOption {
  id: string;
  name: string;
  count: number;
}

export interface SharedFilterFacets {
  totalBeforeFacet: number;
  sourceCounts: { all: number; school: number; parent: number };
  resultCounts: { all: number; praise: number; improve: number };
  attachmentCounts: Record<SharedAttachmentFilter, number>;
  classes: SharedClassFacetOption[];
  students: SharedStudentFacetOption[];
  authors: SharedAuthorFacetOption[];
  tags: SharedTagFacetOption[];
  tagTotal: number;
  untaggedCount: number;
  indicatorTree: TimelineIndicatorOption[];
  indicatorTotal: number;
}

export interface SharedActiveFilterChip {
  key: string;
  categoryLabel: string;
  valueLabel: string;
  clearPatch: Partial<SharedEvaluationRecordsFilterState>;
}

export interface SharedEvaluationDateGroup<TRecord extends SharedEvaluationRecordItem = SharedEvaluationRecordItem> {
  date: string;
  heading: string;
  weekday: string;
  relativePrefix: string;
  records: TRecord[];
}

const WEEKDAY_LABELS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] as const;

export function getRecordTotalScoreChange(record: StudentEvaluationRecord): number {
  if (record.source === 'parent') return 0;
  const entries = getStudentEvaluationIndicatorScores(record);
  const sum = entries.reduce((acc, item) => acc + (Number.isFinite(item.scoreChange) ? item.scoreChange : 0), 0);
  return Number(sum.toFixed(2));
}

export function resolveSharedAuthorOptionId(
  record: StudentEvaluationRecord,
  context?: Pick<SharedFilterContext, 'currentTeacherId' | 'currentTeacherName'>,
): string {
  if (record.source === 'parent') {
    return getFamilyAuthorId(record);
  }
  const currentId = context?.currentTeacherId?.trim();
  const currentName = context?.currentTeacherName?.trim();
  if (
    record.teacherId === 'mine'
    || (currentId && record.teacherId === currentId)
    || (currentName && record.teacherName?.trim() === currentName)
  ) {
    return 'school:mine';
  }
  return getSchoolAuthorId(record);
}

export function resolveSharedTimeDateRange(
  filter: Pick<SharedEvaluationRecordsFilterState, 'timeMode' | 'selectedMonth' | 'customRange'>,
  today: string = getTodayChinaDate(),
): SharedCustomDateRange | null {
  if (filter.timeMode === 'all') return null;
  if (filter.timeMode === 'day' || filter.timeMode === 'week' || filter.timeMode === 'month' || filter.timeMode === 'semester') {
    return getClassReportRecordRange(filter.timeMode, today);
  }
  if (filter.timeMode === 'natural_month' && filter.selectedMonth) {
    const [yearStr, monthStr] = filter.selectedMonth.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr);
    if (Number.isFinite(year) && Number.isFinite(month) && month >= 1 && month <= 12) {
      const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
      const paddedMonth = String(month).padStart(2, '0');
      const endCandidate = `${year}-${paddedMonth}-${String(lastDay).padStart(2, '0')}`;
      return {
        start: `${year}-${paddedMonth}-01`,
        end: endCandidate > today && filter.selectedMonth === today.slice(0, 7) ? today : endCandidate,
      };
    }
  }
  if (filter.timeMode === 'custom' && filter.customRange?.start && filter.customRange?.end) {
    return filter.customRange;
  }
  return null;
}

export function formatSharedTimeFilterLabel(
  filter: Pick<SharedEvaluationRecordsFilterState, 'timeMode' | 'selectedMonth' | 'customRange'>,
  today: string = getTodayChinaDate(),
): string {
  switch (filter.timeMode) {
    case 'all':
      return '全部时间';
    case 'day':
      return '今日';
    case 'week':
      return '本周';
    case 'month':
      return '本月';
    case 'semester':
      return '本学期';
    case 'natural_month':
      return filter.selectedMonth ? formatTimelineMonthHeading(filter.selectedMonth, true) : '按月份';
    case 'custom':
      if (filter.customRange?.start && filter.customRange?.end) {
        return formatTimelineRangeLabel(filter.customRange.start, filter.customRange.end);
      }
      return '自定义日期';
    default:
      return today.slice(0, 7);
  }
}

type FilterDimensionKey =
  | 'keyword'
  | 'time'
  | 'source'
  | 'result'
  | 'attachment'
  | 'classId'
  | 'studentIds'
  | 'authorId'
  | 'tagId'
  | 'indicatorPath';

export function matchesSharedEvaluationRecord(
  record: SharedEvaluationRecordItem,
  filter: SharedEvaluationRecordsFilterState,
  context: SharedFilterContext = {},
  ignoreDimensions: ReadonlySet<FilterDimensionKey> = new Set(),
): boolean {
  const today = context.today ?? getTodayChinaDate();
  const catalogLevels = context.catalogLevels ?? [];
  const schoolTags = context.schoolTags ?? [];
  const isParent = record.source === 'parent';

  if (!ignoreDimensions.has('time')) {
    const range = resolveSharedTimeDateRange(filter, today);
    if (range) {
      const recordDate = getRecordDate(record);
      if (!recordDate || recordDate < range.start || recordDate > range.end) {
        return false;
      }
    }
  }

  if (!ignoreDimensions.has('source') && filter.source !== 'all') {
    if (filter.source === 'parent' && !isParent) return false;
    if (filter.source === 'school' && isParent) return false;
  }

  if (!ignoreDimensions.has('classId') && filter.classId !== 'all') {
    if ((record.classId ?? '') !== filter.classId) return false;
  }

  if (!ignoreDimensions.has('studentIds') && filter.studentIds.length > 0) {
    if (!record.studentId || !filter.studentIds.includes(record.studentId)) return false;
  }

  if (!ignoreDimensions.has('authorId') && filter.authorId !== 'all') {
    const authorOptionId = resolveSharedAuthorOptionId(record, context);
    if (authorOptionId !== filter.authorId) return false;
  }

  if (!ignoreDimensions.has('result') && filter.result !== 'all') {
    if (isParent) return false;
    const improve = isImproveRecord(record);
    if (filter.result === 'improve' && !improve) return false;
    if (filter.result === 'praise' && improve) return false;
  }

  if (!ignoreDimensions.has('attachment') && filter.attachment !== 'all') {
    const hasImages = Boolean(record.images && record.images.length > 0);
    const isVoice = record.sourceType === 'voice';
    const hasTags = Boolean(record.tagIds && record.tagIds.length > 0);
    if (filter.attachment === 'with_images' && !hasImages) return false;
    if (filter.attachment === 'voice' && !isVoice) return false;
    if (filter.attachment === 'tagged' && !hasTags) return false;
    if (filter.attachment === 'untagged' && (isParent || hasTags)) return false;
  }

  if (!ignoreDimensions.has('tagId') && filter.tagId !== 'all') {
    if (isParent) return false;
    const tagIds = record.tagIds ?? [];
    if (filter.tagId === UNTAGGED_RECORD_FILTER_ID) {
      if (tagIds.length > 0) return false;
    } else if (!tagIds.includes(filter.tagId)) {
      return false;
    }
  }

  if (!ignoreDimensions.has('indicatorPath') && filter.indicatorPath.length > 0) {
    if (isParent) return false;
    const matched = getStudentEvaluationIndicatorScores(record).some(({ indicatorPath }) =>
      matchesTimelineIndicatorPath(indicatorPath, filter.indicatorPath, catalogLevels),
    );
    if (!matched) return false;
  }

  if (!ignoreDimensions.has('keyword')) {
    const query = filter.keyword.trim().toLowerCase();
    if (query) {
      const resolvedTagNames = resolveRecordTags(record.tagIds, schoolTags).map(tag => tag.name);
      const indicatorSegments = getStudentEvaluationIndicatorScores(record)
        .flatMap(entry => normalizeRecordIndicatorPath(entry.indicatorPath, catalogLevels));
      const shortNo = record.studentNo
        ? (record.studentNo.match(/\d+/g)?.join('') ?? '').slice(-2).padStart(2, '0')
        : '';
      const haystack = [
        record.studentName,
        record.studentNo,
        shortNo,
        record.className,
        isParent ? getFamilyIdentityLabel(record) : getSchoolAuthorName(record),
        record.aiComment,
        record.description,
        record.audioTranscript,
        ...indicatorSegments,
        ...resolvedTagNames,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
  }

  return true;
}

export function sortSharedEvaluationRecords<TRecord extends SharedEvaluationRecordItem>(
  records: readonly TRecord[],
  sortBy: SharedRecordSortKey,
): TRecord[] {
  const getStamp = (record: SharedEvaluationRecordItem) => (
    record.timestamp || record.evaluation_date || ''
  );

  return [...records].sort((left, right) => {
    if (sortBy === 'time_asc') {
      return getStamp(left).localeCompare(getStamp(right)) || left.id.localeCompare(right.id);
    }
    if (sortBy === 'score_desc') {
      const diff = getRecordTotalScoreChange(right) - getRecordTotalScoreChange(left);
      return diff !== 0 ? diff : getStamp(right).localeCompare(getStamp(left));
    }
    if (sortBy === 'score_asc') {
      const diff = getRecordTotalScoreChange(left) - getRecordTotalScoreChange(right);
      return diff !== 0 ? diff : getStamp(right).localeCompare(getStamp(left));
    }
    return getStamp(right).localeCompare(getStamp(left)) || left.id.localeCompare(right.id);
  });
}

export function filterAndSortSharedEvaluationRecords<TRecord extends SharedEvaluationRecordItem>(
  records: readonly TRecord[],
  filter: SharedEvaluationRecordsFilterState,
  context: SharedFilterContext = {},
): TRecord[] {
  const matched = records.filter(record => matchesSharedEvaluationRecord(record, filter, context));
  return sortSharedEvaluationRecords(matched, filter.sortBy);
}

export function buildSharedFilterFacets(
  records: readonly SharedEvaluationRecordItem[],
  filter: SharedEvaluationRecordsFilterState,
  context: SharedFilterContext = {},
): SharedFilterFacets {
  const catalogLevels = context.catalogLevels ?? [];
  const schoolTags = context.schoolTags ?? [];

  const filterIgnoring = (...dims: FilterDimensionKey[]) => {
    const ignoreSet = new Set<FilterDimensionKey>(dims);
    return records.filter(record => matchesSharedEvaluationRecord(record, filter, context, ignoreSet));
  };

  // 1. 来源统计
  const sourceBase = filterIgnoring('source');
  let schoolCount = 0;
  let parentCount = 0;
  sourceBase.forEach(record => {
    if (record.source === 'parent') parentCount += 1;
    else schoolCount += 1;
  });

  // 2. 结果统计
  const resultBase = filterIgnoring('result');
  let praiseCount = 0;
  let improveCount = 0;
  resultBase.forEach(record => {
    if (record.source === 'parent') return;
    if (isImproveRecord(record)) improveCount += 1;
    else praiseCount += 1;
  });

  // 3. 特征 / 附件统计
  const attachmentBase = filterIgnoring('attachment');
  const attachmentCounts: Record<SharedAttachmentFilter, number> = {
    all: attachmentBase.length,
    with_images: 0,
    voice: 0,
    tagged: 0,
    untagged: 0,
  };
  attachmentBase.forEach(record => {
    if (record.images && record.images.length > 0) attachmentCounts.with_images += 1;
    if (record.sourceType === 'voice') attachmentCounts.voice += 1;
    const hasTags = Boolean(record.tagIds && record.tagIds.length > 0);
    if (hasTags) attachmentCounts.tagged += 1;
    else if (record.source !== 'parent') attachmentCounts.untagged += 1;
  });

  // 4. 班级统计
  const classBase = filterIgnoring('classId', 'studentIds');
  const classMap = new Map<string, SharedClassFacetOption>();
  (context.classes ?? []).forEach(cls => {
    classMap.set(cls.id, { id: cls.id, name: cls.name, count: 0 });
  });
  records.forEach(record => {
    if (record.classId && record.className && !classMap.has(record.classId)) {
      classMap.set(record.classId, { id: record.classId, name: record.className, count: 0 });
    }
  });
  classBase.forEach(record => {
    if (!record.classId) return;
    const existing = classMap.get(record.classId);
    if (existing) {
      existing.count += 1;
    } else {
      classMap.set(record.classId, {
        id: record.classId,
        name: record.className || record.classId,
        count: 1,
      });
    }
  });
  const classes = Array.from(classMap.values()).filter(item => item.count > 0 || (context.classes?.length ?? 0) > 1);

  // 5. 学生统计（跟随当前班级等上游筛选）
  const studentBase = filterIgnoring('studentIds');
  const studentMap = new Map<string, SharedStudentFacetOption>();
  (context.rosterStudents ?? []).forEach(student => {
    if (filter.classId !== 'all' && student.class && classMap.get(filter.classId)?.name && student.class !== classMap.get(filter.classId)?.name) {
      // 若学生明确属于别的班，则跳过
    }
    studentMap.set(student.id, {
      id: student.id,
      name: student.name,
      studentNo: student.studentNo,
      className: student.class,
      count: 0,
    });
  });
  records.forEach(record => {
    if (!record.studentId || !record.studentName) return;
    if (filter.classId !== 'all' && record.classId && record.classId !== filter.classId) return;
    if (!studentMap.has(record.studentId)) {
      studentMap.set(record.studentId, {
        id: record.studentId,
        name: record.studentName,
        studentNo: record.studentNo,
        classId: record.classId,
        className: record.className,
        count: 0,
      });
    }
  });
  studentBase.forEach(record => {
    if (!record.studentId || !record.studentName) return;
    const existing = studentMap.get(record.studentId);
    if (existing) {
      existing.count += 1;
    } else {
      studentMap.set(record.studentId, {
        id: record.studentId,
        name: record.studentName,
        studentNo: record.studentNo,
        classId: record.classId,
        className: record.className,
        count: 1,
      });
    }
  });
  const students = Array.from(studentMap.values()).sort((left, right) => {
    const leftNo = (left.studentNo || left.id).match(/\d+/g)?.join('') ?? '';
    const rightNo = (right.studentNo || right.id).match(/\d+/g)?.join('') ?? '';
    if (right.count !== left.count) return right.count - left.count;
    if (leftNo && rightNo && leftNo !== rightNo) return leftNo.localeCompare(rightNo, 'zh-CN', { numeric: true });
    return left.name.localeCompare(right.name, 'zh-CN');
  });

  // 6. 评价人统计
  const authorBase = filterIgnoring('authorId');
  const authorMap = new Map<string, SharedAuthorFacetOption>();
  authorBase.forEach(record => {
    const id = resolveSharedAuthorOptionId(record, context);
    const isParent = record.source === 'parent';
    const isCurrentTeacher = id === 'school:mine';
    const rawName = isParent
      ? getFamilyIdentityLabel(record)
      : getSchoolAuthorName(record);
    const displayName = isCurrentTeacher
      ? (context.currentTeacherName ? `我的记录（${context.currentTeacherName}）` : '我的记录')
      : rawName;
    const existing = authorMap.get(id);
    if (existing) {
      existing.count += 1;
    } else {
      authorMap.set(id, {
        id,
        name: displayName,
        source: isParent ? 'family' : 'school',
        isCurrentTeacher,
        count: 1,
      });
    }
  });
  // 确保已选中的评价人在 0 条时仍可见以便取消选择
  if (filter.authorId !== 'all' && !authorMap.has(filter.authorId)) {
    const matchedFromAll = records.find(r => resolveSharedAuthorOptionId(r, context) === filter.authorId);
    if (matchedFromAll) {
      const isCurrentTeacher = filter.authorId === 'school:mine';
      authorMap.set(filter.authorId, {
        id: filter.authorId,
        name: isCurrentTeacher
          ? (context.currentTeacherName ? `我的记录（${context.currentTeacherName}）` : '我的记录')
          : (matchedFromAll.source === 'parent' ? getFamilyIdentityLabel(matchedFromAll) : getSchoolAuthorName(matchedFromAll)),
        source: matchedFromAll.source === 'parent' ? 'family' : 'school',
        isCurrentTeacher,
        count: 0,
      });
    }
  }
  const authors = Array.from(authorMap.values()).sort((left, right) => {
    if (left.isCurrentTeacher !== right.isCurrentTeacher) return left.isCurrentTeacher ? -1 : 1;
    if (left.source !== right.source) return left.source === 'school' ? -1 : 1;
    return right.count - left.count || left.name.localeCompare(right.name, 'zh-CN');
  });

  // 7. 记录标签统计
  const tagBase = filterIgnoring('tagId').filter(record => record.source !== 'parent');
  const usedTagIds = new Set<string>();
  records.forEach(record => {
    (record.tagIds ?? []).forEach(id => usedTagIds.add(id));
  });
  const tagCounts = new Map<string, number>();
  let untaggedCount = 0;
  tagBase.forEach(record => {
    const ids = record.tagIds ?? [];
    if (ids.length === 0) {
      untaggedCount += 1;
    } else {
      ids.forEach(id => {
        usedTagIds.add(id);
        tagCounts.set(id, (tagCounts.get(id) ?? 0) + 1);
      });
    }
  });
  const filterableTags = collectFilterableRecordTags(schoolTags, usedTagIds);
  const tags: SharedTagFacetOption[] = filterableTags.map(tag => ({
    id: tag.id,
    name: tag.name,
    count: tagCounts.get(tag.id) ?? 0,
  }));

  // 8. 三级指标树统计
  const indicatorBase = filterIgnoring('indicatorPath').filter(record => (
    record.source !== 'parent'
    && getStudentEvaluationIndicatorScores(record).some(({ indicatorPath }) =>
      indicatorPath.some(segment => segment.trim()),
    )
  ));
  const indicatorTree = buildCatalogIndicatorTree(indicatorBase, catalogLevels);

  return {
    totalBeforeFacet: records.length,
    sourceCounts: {
      all: schoolCount + parentCount,
      school: schoolCount,
      parent: parentCount,
    },
    resultCounts: {
      all: praiseCount + improveCount,
      praise: praiseCount,
      improve: improveCount,
    },
    attachmentCounts,
    classes,
    students,
    authors,
    tags,
    tagTotal: tagBase.length,
    untaggedCount,
    indicatorTree,
    indicatorTotal: indicatorBase.length,
  };
}

export function sanitizeIndicatorPathForFacets(
  indicatorPath: readonly string[],
  indicatorTree: readonly TimelineIndicatorOption[],
): string[] {
  return trimIndicatorPathToTree(indicatorPath, indicatorTree);
}

export function countSharedDeepFilters(filter: SharedEvaluationRecordsFilterState): number {
  let count = 0;
  if (filter.source !== 'all') count += 1;
  if (filter.result !== 'all') count += 1;
  if (filter.attachment !== 'all') count += 1;
  if (filter.classId !== 'all') count += 1;
  if (filter.studentIds.length > 0) count += 1;
  if (filter.authorId !== 'all') count += 1;
  if (filter.tagId !== 'all') count += 1;
  if (filter.indicatorPath.length > 0) count += 1;
  if (filter.sortBy !== 'time_desc') count += 1;
  return count;
}

const ATTACHMENT_CHIP_LABELS: Record<Exclude<SharedAttachmentFilter, 'all'>, string> = {
  with_images: '有配图',
  voice: '语音记录',
  tagged: '已打标签',
  untagged: '未打标签',
};

const SORT_CHIP_LABELS: Record<Exclude<SharedRecordSortKey, 'time_desc'>, string> = {
  time_asc: '最早优先',
  score_desc: '加分从高到低',
  score_asc: '扣分从多到少',
};

export function buildSharedActiveFilterChips(
  filter: SharedEvaluationRecordsFilterState,
  facets: Pick<SharedFilterFacets, 'classes' | 'students' | 'authors' | 'tags'>,
  options?: { hideResultChip?: boolean },
): SharedActiveFilterChip[] {
  const chips: SharedActiveFilterChip[] = [];

  if (filter.source !== 'all') {
    chips.push({
      key: 'source',
      categoryLabel: '来源',
      valueLabel: filter.source === 'parent' ? '家庭记录' : '学校评价',
      clearPatch: { source: 'all' },
    });
  }

  if (!options?.hideResultChip && filter.result !== 'all') {
    chips.push({
      key: 'result',
      categoryLabel: '结果',
      valueLabel: filter.result === 'praise' ? '表扬' : '待改进',
      clearPatch: { result: 'all' },
    });
  }

  if (filter.classId !== 'all') {
    const cls = facets.classes.find(item => item.id === filter.classId);
    chips.push({
      key: 'classId',
      categoryLabel: '班级',
      valueLabel: cls?.name ?? filter.classId,
      clearPatch: { classId: 'all' },
    });
  }

  if (filter.studentIds.length > 0) {
    const names = filter.studentIds
      .map(id => facets.students.find(stu => stu.id === id)?.name ?? id)
      .filter(Boolean);
    const valueLabel = names.length <= 2
      ? names.join('、')
      : `${names.slice(0, 2).join('、')} 等${names.length}人`;
    chips.push({
      key: 'studentIds',
      categoryLabel: '学生',
      valueLabel,
      clearPatch: { studentIds: [] },
    });
  }

  if (filter.authorId !== 'all') {
    const author = facets.authors.find(item => item.id === filter.authorId);
    chips.push({
      key: 'authorId',
      categoryLabel: '评价人',
      valueLabel: author?.isCurrentTeacher ? '我的记录' : (author?.name ?? '已选评价人'),
      clearPatch: { authorId: 'all' },
    });
  }

  if (filter.tagId !== 'all') {
    const valueLabel = filter.tagId === UNTAGGED_RECORD_FILTER_ID
      ? '未打标签'
      : (facets.tags.find(tag => tag.id === filter.tagId)?.name ?? '已选标签');
    chips.push({
      key: 'tagId',
      categoryLabel: '标签',
      valueLabel,
      clearPatch: { tagId: 'all' },
    });
  }

  if (filter.indicatorPath.length > 0) {
    chips.push({
      key: 'indicatorPath',
      categoryLabel: '指标',
      valueLabel: filter.indicatorPath.join(' / '),
      clearPatch: { indicatorPath: [] },
    });
  }

  if (filter.attachment !== 'all') {
    chips.push({
      key: 'attachment',
      categoryLabel: '特征',
      valueLabel: ATTACHMENT_CHIP_LABELS[filter.attachment],
      clearPatch: { attachment: 'all' },
    });
  }

  if (filter.sortBy !== 'time_desc') {
    chips.push({
      key: 'sortBy',
      categoryLabel: '排序',
      valueLabel: SORT_CHIP_LABELS[filter.sortBy],
      clearPatch: { sortBy: 'time_desc' },
    });
  }

  return chips;
}

const shiftDateString = (isoDate: string, deltaDays: number): string => {
  const ms = Date.parse(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(ms)) return '';
  return new Date(ms + deltaDays * 86_400_000).toISOString().slice(0, 10);
};

export function groupSharedEvaluationRecordsByDate<TRecord extends SharedEvaluationRecordItem>(
  records: readonly TRecord[],
  today: string = getTodayChinaDate(),
): SharedEvaluationDateGroup<TRecord>[] {
  const groups: SharedEvaluationDateGroup<TRecord>[] = [];
  const yesterday = shiftDateString(today, -1);
  const currentYear = today.slice(0, 4);

  records.forEach(record => {
    const date = getRecordDate(record) || '未知日期';
    const last = groups[groups.length - 1];
    if (last && last.date === date) {
      last.records.push(record);
      return;
    }

    const ms = Date.parse(`${date}T00:00:00Z`);
    const weekday = Number.isNaN(ms) ? '' : (WEEKDAY_LABELS[new Date(ms).getUTCDay()] ?? '');
    const year = date.slice(0, 4);
    const month = Number(date.slice(5, 7));
    const day = Number(date.slice(8, 10));
    const formattedDate = Number.isFinite(month) && Number.isFinite(day)
      ? (year !== currentYear ? `${year}年${month}月${day}日` : `${month}月${day}日`)
      : date;
    const relativePrefix = date === today ? '今天' : date === yesterday ? '昨天' : '';

    groups.push({
      date,
      heading: formattedDate,
      weekday,
      relativePrefix,
      records: [record],
    });
  });

  return groups;
}
