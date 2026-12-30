import React, { useEffect, useMemo, useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import { RECORD_TAGS_FEATURE_ENABLED, type SchoolRecordTag } from '../../../shared/recordTags';
import type { TeacherIndicatorLevelOne } from '../../data/teacherIndicatorCatalog';
import {
  buildSharedFilterFacets,
  DEFAULT_SHARED_EVALUATION_FILTER,
  filterAndSortSharedEvaluationRecords,
  sanitizeIndicatorPathForFacets,
  UNTAGGED_RECORD_FILTER_ID,
  type SharedAttachmentFilter,
  type SharedEvaluationRecordItem,
  type SharedEvaluationRecordsFilterState,
  type SharedFilterContext,
  type SharedRecordSortKey,
  type SharedSourceFilter,
} from '../../domain/sharedEvaluationRecordsFilter';
import type { Student } from '../../types';
import { getStudentRosterNumber } from '../student/StudentRosterNumber';
import MobileBottomSheet from '../ui/MobileBottomSheet';
import MobileSunlitSheetHeader from '../ui/MobileSunlitSheetHeader';

interface SharedEvaluationRecordsFilterSheetProps {
  open: boolean;
  value: SharedEvaluationRecordsFilterState;
  records: readonly SharedEvaluationRecordItem[];
  today?: string;
  currentTeacherId?: string;
  currentTeacherName?: string;
  catalogLevels?: readonly TeacherIndicatorLevelOne[];
  schoolTags?: readonly SchoolRecordTag[];
  rosterStudents?: readonly Student[];
  classes?: readonly { id: string; name: string }[];
  onApply: (next: SharedEvaluationRecordsFilterState) => void;
  onClose: () => void;
}

const SOURCE_OPTIONS: ReadonlyArray<{ value: SharedSourceFilter; label: string }> = [
  { value: 'all', label: '全部来源' },
  { value: 'school', label: '学校评价' },
  { value: 'parent', label: '家庭记录' },
];

const ATTACHMENT_OPTIONS: ReadonlyArray<{ value: SharedAttachmentFilter; label: string }> = [
  { value: 'all', label: '全部' },
  { value: 'with_images', label: '有配图' },
  { value: 'voice', label: '语音记录' },
  ...(RECORD_TAGS_FEATURE_ENABLED
    ? ([
      { value: 'tagged', label: '已打标签' },
      { value: 'untagged', label: '未打标签' },
    ] as const)
    : []),
];

const SORT_OPTIONS: ReadonlyArray<{ value: SharedRecordSortKey; label: string }> = [
  { value: 'time_desc', label: '最新优先' },
  { value: 'time_asc', label: '最早优先' },
  { value: 'score_desc', label: '加分最高' },
  { value: 'score_asc', label: '扣分最多' },
];

interface LevelThreeEntry {
  levelTwoLabel: string;
  label: string;
  count: number;
}

/**
 * 公共评价明细深度筛选抽屉：
 * - 外层已承载高频的「时间」与「全部/表扬/待改进」定性切换；
 * - 抽屉内按教师查账优先级排布：评价指标 → 评价学生 → 评价人 → 记录标签 → 记录特征 → 排序方式（跨班/含家庭记录时自动附加班级与来源）。
 */
export const SharedEvaluationRecordsFilterSheet: React.FC<SharedEvaluationRecordsFilterSheetProps> = ({
  open,
  value,
  records,
  today,
  currentTeacherId,
  currentTeacherName,
  catalogLevels = [],
  schoolTags = [],
  rosterStudents = [],
  classes = [],
  onApply,
  onClose,
}) => {
  const [draft, setDraft] = useState<SharedEvaluationRecordsFilterState>(value);
  const [studentSearch, setStudentSearch] = useState('');
  const [showAllStudents, setShowAllStudents] = useState(false);

  useEffect(() => {
    if (open) {
      setDraft(value);
      setStudentSearch('');
      setShowAllStudents(false);
    }
  }, [open, value]);

  const filterContext = useMemo<SharedFilterContext>(() => ({
    today,
    currentTeacherId,
    currentTeacherName,
    catalogLevels,
    schoolTags,
    rosterStudents,
    classes,
  }), [catalogLevels, classes, currentTeacherId, currentTeacherName, rosterStudents, schoolTags, today]);

  const facets = useMemo(
    () => buildSharedFilterFacets(records, draft, filterContext),
    [draft, filterContext, records],
  );

  const validIndicatorPath = useMemo(
    () => sanitizeIndicatorPathForFacets(draft.indicatorPath, facets.indicatorTree),
    [draft.indicatorPath, facets.indicatorTree],
  );

  const effectiveDraft = useMemo<SharedEvaluationRecordsFilterState>(() => ({
    ...draft,
    indicatorPath: draft.source === 'parent' ? [] : validIndicatorPath,
    result: draft.source === 'parent' ? 'all' : draft.result,
    tagId: draft.source === 'parent' ? 'all' : draft.tagId,
  }), [draft, validIndicatorPath]);

  const matchedCount = useMemo(
    () => filterAndSortSharedEvaluationRecords(records, effectiveDraft, filterContext).length,
    [effectiveDraft, filterContext, records],
  );

  const hasBothSources = facets.sourceCounts.school > 0 && facets.sourceCounts.parent > 0;
  const showClassSection = facets.classes.length > 1;
  const showStudentSection = facets.students.length > 1;
  const isFamilyOnly = effectiveDraft.source === 'parent';

  const filteredStudentOptions = useMemo(() => {
    const query = studentSearch.trim().toLowerCase();
    if (!query) return facets.students;
    return facets.students.filter(stu => {
      const rawNo = stu.studentNo || (/\d/.test(stu.id) ? stu.id : '');
      const shortNo = rawNo ? getStudentRosterNumber(rawNo).toLowerCase() : '';
      return (
        stu.name.toLowerCase().includes(query)
        || (stu.studentNo?.toLowerCase().includes(query) ?? false)
        || shortNo.includes(query)
      );
    });
  }, [facets.students, studentSearch]);

  const visibleStudentOptions = useMemo(() => {
    if (studentSearch.trim() || showAllStudents || filteredStudentOptions.length <= 14) {
      return filteredStudentOptions;
    }
    const selectedSet = new Set(effectiveDraft.studentIds);
    const selectedItems = filteredStudentOptions.filter(stu => selectedSet.has(stu.id));
    const remainingItems = filteredStudentOptions.filter(stu => !selectedSet.has(stu.id));
    return [...selectedItems, ...remainingItems].slice(0, 14);
  }, [effectiveDraft.studentIds, filteredStudentOptions, showAllStudents, studentSearch]);

  const selectedLevelOne = effectiveDraft.indicatorPath[0]
    ? facets.indicatorTree.find(item => item.label === effectiveDraft.indicatorPath[0])
    : undefined;
  const levelTwoOptions = selectedLevelOne?.children ?? [];
  const selectedLevelTwo = effectiveDraft.indicatorPath[1]
    ? levelTwoOptions.find(item => item.label === effectiveDraft.indicatorPath[1])
    : undefined;

  const rightColumnLevelThreeEntries = useMemo<LevelThreeEntry[]>(() => {
    if (!selectedLevelOne) return [];
    if (selectedLevelTwo) {
      return selectedLevelTwo.children.map(leaf => ({
        levelTwoLabel: selectedLevelTwo.label,
        label: leaf.label,
        count: leaf.count,
      }));
    }
    return selectedLevelOne.children.flatMap(l2 =>
      l2.children.map(leaf => ({
        levelTwoLabel: l2.label,
        label: leaf.label,
        count: leaf.count,
      })),
    );
  }, [selectedLevelOne, selectedLevelTwo]);

  const toggleStudentSelection = (studentId: string) => {
    setDraft(current => {
      const exists = current.studentIds.includes(studentId);
      const nextIds = exists
        ? current.studentIds.filter(id => id !== studentId)
        : [...current.studentIds, studentId];
      return { ...current, studentIds: nextIds };
    });
  };

  const selectLevelOne = (label: string | null) => {
    setDraft(current => ({
      ...current,
      indicatorPath: label && effectiveDraft.indicatorPath[0] !== label ? [label] : [],
    }));
  };

  const selectLevelTwo = (label: string | null) => {
    if (!selectedLevelOne) return;
    setDraft(current => ({
      ...current,
      indicatorPath: label ? [selectedLevelOne.label, label] : [selectedLevelOne.label],
    }));
  };

  const selectLevelThree = (entry: LevelThreeEntry | null) => {
    if (!selectedLevelOne) return;
    setDraft(current => ({
      ...current,
      indicatorPath: entry
        ? [selectedLevelOne.label, entry.levelTwoLabel, entry.label]
        : selectedLevelTwo
          ? [selectedLevelOne.label, selectedLevelTwo.label]
          : [selectedLevelOne.label],
    }));
  };

  const pillClass = (active: boolean, dimmed = false) => (
    `inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-[var(--tm-gold-pill-radius)] px-3 text-[12.5px] leading-none whitespace-nowrap transition-[background-color,color,opacity] [transition-duration:var(--tm-duration-fast)] active:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${
      active
        ? 'bg-[var(--tm-gold-pill-active-bg)] font-semibold text-[var(--tm-gold-pill-active-text)]'
        : `bg-[var(--tm-gold-pill-card-inactive-bg)] font-medium text-[var(--tm-gold-pill-card-inactive-text)] ${dimmed ? 'opacity-55' : ''}`
    }`
  );

  return (
    <MobileBottomSheet
      open={open}
      title="筛选评价明细"
      sheetClassName="tm-gold-sheet"
      showHandle={false}
      contentInset="none"
      flushContentBottom
      size="tall"
      header={(
        <MobileSunlitSheetHeader
          title="筛选评价明细"
          closeAriaLabel="关闭筛选评价明细"
          onClose={onClose}
        />
      )}
      footer={(
        <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-2.5">
          <button
            type="button"
            onClick={() => {
              onApply({
                ...DEFAULT_SHARED_EVALUATION_FILTER,
                keyword: value.keyword,
                timeMode: value.timeMode,
                selectedMonth: value.selectedMonth,
                customRange: value.customRange,
                result: value.result,
              });
              onClose();
            }}
            className="flex h-[var(--tm-sheet-action-height)] items-center justify-center rounded-[var(--tm-sheet-action-radius)] bg-[var(--tm-gold-sheet-secondary-btn-bg)] text-[length:var(--tm-sheet-action-font-size)] font-medium text-[var(--tm-text-primary)] active:bg-[var(--tm-gold-sheet-secondary-btn-pressed-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
          >
            重置
          </button>
          <button
            type="button"
            onClick={() => {
              onApply(effectiveDraft);
              onClose();
            }}
            className="flex h-[var(--tm-sheet-action-height)] items-center justify-center rounded-[var(--tm-sheet-action-radius)] bg-[var(--tm-brand-primary)] text-[length:var(--tm-sheet-action-font-size)] font-semibold text-[var(--tm-brand-primary-foreground)] active:bg-[var(--tm-brand-primary-pressed)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
          >
            查看结果（{matchedCount} 条）
          </button>
        </div>
      )}
      onClose={onClose}
    >
      <div className="tm-gold-sheet-body space-y-5 pb-3 pt-3">
        {/* 可选顶层：跨来源 / 跨班范围（仅在数据集中存在多来源或多班级时出现） */}
        {hasBothSources && (
          <section aria-label="记录来源">
            <h3 className="mb-2.5 text-[13px] font-bold text-[var(--tm-text-primary)]">记录来源</h3>
            <div className="flex flex-wrap gap-2">
              {SOURCE_OPTIONS.map(option => {
                const active = effectiveDraft.source === option.value;
                const count = facets.sourceCounts[option.value];
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDraft(current => ({ ...current, source: option.value }))}
                    className={pillClass(active, option.value !== 'all' && count === 0)}
                  >
                    <span>{option.label}</span>
                    <span className="text-[11px] opacity-70 tabular-nums">{count}</span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {showClassSection && (
          <section aria-label="班级范围">
            <h3 className="mb-2.5 text-[13px] font-bold text-[var(--tm-text-primary)]">班级范围</h3>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={effectiveDraft.classId === 'all'}
                onClick={() => setDraft(current => ({ ...current, classId: 'all', studentIds: [] }))}
                className={pillClass(effectiveDraft.classId === 'all')}
              >
                <span>全部班级</span>
              </button>
              {facets.classes.map(cls => {
                const active = effectiveDraft.classId === cls.id;
                return (
                  <button
                    key={cls.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDraft(current => ({
                      ...current,
                      classId: active ? 'all' : cls.id,
                      studentIds: [],
                    }))}
                    className={pillClass(active, cls.count === 0)}
                  >
                    <span>{cls.name}</span>
                    <span className="text-[11px] opacity-70 tabular-nums">{cls.count}</span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* 1. 评价指标（最高频深筛，置顶：一级胶囊 + 左二级/右三级双栏联动） */}
        {!isFamilyOnly && facets.indicatorTree.length > 0 && (
          <section aria-label="评价指标">
            <h3 className="mb-2.5 text-[13px] font-bold text-[var(--tm-text-primary)]">评价指标</h3>
            <div className="flex flex-wrap gap-2" role="group" aria-label="一级指标">
              <button
                type="button"
                aria-pressed={effectiveDraft.indicatorPath.length === 0}
                onClick={() => selectLevelOne(null)}
                className={pillClass(effectiveDraft.indicatorPath.length === 0)}
              >
                <span>全部</span>
                <span className="text-[11px] opacity-70 tabular-nums">{facets.indicatorTotal}</span>
              </button>
              {facets.indicatorTree.map(node => {
                const active = effectiveDraft.indicatorPath[0] === node.label;
                return (
                  <button
                    key={node.label}
                    type="button"
                    aria-pressed={active}
                    onClick={() => selectLevelOne(node.label)}
                    className={pillClass(active)}
                  >
                    <span>{node.label}</span>
                    <span className="text-[11px] opacity-70 tabular-nums">{node.count}</span>
                  </button>
                );
              })}
            </div>

            {selectedLevelOne && levelTwoOptions.length > 0 && (
              <div
                className="mt-3 grid max-h-[208px] grid-cols-[116px_minmax(0,1fr)] overflow-hidden rounded-[var(--tm-radius-card-compact)] border border-[var(--tm-border-subtle)] bg-[var(--tm-bg-surface)]"
                role="group"
                aria-label={`${selectedLevelOne.label}二级与三级指标选择`}
              >
                <div className="overflow-y-auto bg-[var(--tm-bg-surface-soft)] no-scrollbar" aria-label="二级指标">
                  <button
                    type="button"
                    aria-pressed={!selectedLevelTwo}
                    onClick={() => selectLevelTwo(null)}
                    className={`relative flex min-h-[40px] w-full items-center justify-between gap-1 px-3 py-2 text-left text-[12.5px] transition-colors ${
                      !selectedLevelTwo
                        ? 'bg-[var(--tm-bg-surface)] font-semibold text-[var(--tm-gold-pill-active-text)]'
                        : 'font-medium text-[var(--tm-text-secondary)]'
                    }`}
                  >
                    {!selectedLevelTwo && (
                      <span aria-hidden="true" className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-[var(--tm-gold-pill-active-bg)]" />
                    )}
                    <span className="truncate">全部二级</span>
                    <span className="shrink-0 text-[11px] opacity-65 tabular-nums">{selectedLevelOne.count}</span>
                  </button>
                  {levelTwoOptions.map(l2 => {
                    const active = selectedLevelTwo?.label === l2.label;
                    return (
                      <button
                        key={l2.label}
                        type="button"
                        aria-pressed={active}
                        onClick={() => selectLevelTwo(l2.label)}
                        className={`relative flex min-h-[40px] w-full items-center justify-between gap-1 px-3 py-2 text-left text-[12.5px] transition-colors ${
                          active
                            ? 'bg-[var(--tm-bg-surface)] font-semibold text-[var(--tm-gold-pill-active-text)]'
                            : 'font-medium text-[var(--tm-text-secondary)]'
                        }`}
                      >
                        {active && (
                          <span aria-hidden="true" className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-[var(--tm-gold-pill-active-bg)]" />
                        )}
                        <span className="truncate">{l2.label}</span>
                        <span className="shrink-0 text-[11px] opacity-65 tabular-nums">{l2.count}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="overflow-y-auto bg-[var(--tm-bg-surface)] p-1.5 no-scrollbar" aria-label="三级指标">
                  <button
                    type="button"
                    aria-pressed={effectiveDraft.indicatorPath.length < 3}
                    onClick={() => selectLevelThree(null)}
                    className={`flex min-h-[38px] w-full items-center justify-between gap-2 rounded-[var(--tm-radius-control-compact)] px-2.5 py-1.5 text-left text-[12.5px] transition-colors ${
                      effectiveDraft.indicatorPath.length < 3
                        ? 'bg-[var(--tm-bg-surface-soft)] font-semibold text-[var(--tm-text-primary)]'
                        : 'font-medium text-[var(--tm-text-primary)] active:bg-[var(--tm-bg-surface-soft)]'
                    }`}
                  >
                    <span className="truncate">
                      {selectedLevelTwo ? `全部${selectedLevelTwo.label}` : `全部${selectedLevelOne.label}`}
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      <span className="text-[11px] opacity-65 tabular-nums">
                        {selectedLevelTwo ? selectedLevelTwo.count : selectedLevelOne.count}
                      </span>
                      {effectiveDraft.indicatorPath.length < 3 && (
                        <Check className="h-3.5 w-3.5 text-[var(--tm-text-primary)]" strokeWidth={2.6} aria-hidden="true" />
                      )}
                    </span>
                  </button>

                  {rightColumnLevelThreeEntries.map(entry => {
                    const active = effectiveDraft.indicatorPath[1] === entry.levelTwoLabel
                      && effectiveDraft.indicatorPath[2] === entry.label;
                    return (
                      <button
                        key={`${entry.levelTwoLabel}-${entry.label}`}
                        type="button"
                        aria-pressed={active}
                        onClick={() => selectLevelThree(entry)}
                        className={`mt-0.5 flex min-h-[38px] w-full items-center justify-between gap-2 rounded-[var(--tm-radius-control-compact)] px-2.5 py-1.5 text-left text-[12.5px] transition-colors ${
                          active
                            ? 'bg-[var(--tm-bg-surface-soft)] font-semibold text-[var(--tm-text-primary)]'
                            : 'font-medium text-[var(--tm-text-primary)] active:bg-[var(--tm-bg-surface-soft)]'
                        }`}
                      >
                        <span className="truncate">{entry.label}</span>
                        <span className="flex shrink-0 items-center gap-1.5">
                          <span className="text-[11px] opacity-65 tabular-nums">{entry.count}</span>
                          {active && (
                            <Check className="h-3.5 w-3.5 text-[var(--tm-text-primary)]" strokeWidth={2.6} aria-hidden="true" />
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        )}

        {/* 2. 评价学生（支持多选 + 面板内快速定位姓名） */}
        {showStudentSection && (
          <section aria-label="评价学生">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <h3 className="text-[13px] font-bold text-[var(--tm-text-primary)]">
                评价学生
                {effectiveDraft.studentIds.length > 0 && (
                  <span className="ml-1.5 text-[12px] font-medium text-[var(--tm-text-secondary)]">
                    已选 {effectiveDraft.studentIds.length} 人
                  </span>
                )}
              </h3>
              {effectiveDraft.studentIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setDraft(current => ({ ...current, studentIds: [] }))}
                  className="text-[12px] font-medium text-[var(--tm-text-secondary)] active:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                >
                  清空已选
                </button>
              )}
            </div>

            {facets.students.length > 8 && (
              <div className="relative mb-2.5">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--tm-text-tertiary)]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={studentSearch}
                  onChange={event => setStudentSearch(event.target.value)}
                  aria-label="在筛选面板内搜索学生姓名或学号"
                  placeholder="输入学生姓名或两位学号快速定位…"
                  className="h-9 w-full rounded-full bg-[var(--tm-bg-surface-soft)] pl-8 pr-8 text-[12.5px] font-medium text-[var(--tm-text-primary)] outline-none placeholder:text-[var(--tm-input-placeholder)]"
                />
                {studentSearch && (
                  <button
                    type="button"
                    onClick={() => setStudentSearch('')}
                    aria-label="清除学生搜索词"
                    className="absolute right-1 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-[var(--tm-text-tertiary)] active:bg-[var(--tm-bg-surface-muted)]"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {!studentSearch.trim() && (
                <button
                  type="button"
                  aria-pressed={effectiveDraft.studentIds.length === 0}
                  onClick={() => setDraft(current => ({ ...current, studentIds: [] }))}
                  className={pillClass(effectiveDraft.studentIds.length === 0)}
                >
                  <span>全部学生</span>
                </button>
              )}
              {visibleStudentOptions.map(student => {
                const active = effectiveDraft.studentIds.includes(student.id);
                const rawNo = student.studentNo || (/\d/.test(student.id) ? student.id : '');
                const shortNo = rawNo ? getStudentRosterNumber(rawNo) : '';
                return (
                  <button
                    key={student.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleStudentSelection(student.id)}
                    className={pillClass(active, student.count === 0)}
                  >
                    {shortNo && <span className="tm-numeral text-[11px] opacity-75 tabular-nums">{shortNo}</span>}
                    <span>{student.name}</span>
                    <span className="text-[11px] opacity-70 tabular-nums">{student.count}</span>
                  </button>
                );
              })}
              {!studentSearch.trim() && filteredStudentOptions.length > 14 && (
                <button
                  type="button"
                  onClick={() => setShowAllStudents(current => !current)}
                  className="inline-flex min-h-[34px] items-center justify-center rounded-[var(--tm-gold-pill-radius)] bg-[var(--tm-bg-surface-soft)] px-3 text-[12px] font-medium text-[var(--tm-text-secondary)] active:bg-[var(--tm-bg-surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                >
                  {showAllStudents ? '收起学生' : `展开全部 ${filteredStudentOptions.length} 人`}
                </button>
              )}
            </div>
          </section>
        )}

        {/* 3. 评价人 */}
        {facets.authors.length > 0 && (
          <section aria-label="评价人">
            <h3 className="mb-2.5 text-[13px] font-bold text-[var(--tm-text-primary)]">评价人</h3>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={effectiveDraft.authorId === 'all'}
                onClick={() => setDraft(current => ({ ...current, authorId: 'all' }))}
                className={pillClass(effectiveDraft.authorId === 'all')}
              >
                <span>全部</span>
              </button>
              {facets.authors.map(author => {
                const active = effectiveDraft.authorId === author.id;
                return (
                  <button
                    key={author.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDraft(current => ({
                      ...current,
                      authorId: active ? 'all' : author.id,
                    }))}
                    className={pillClass(active, author.count === 0)}
                  >
                    <span>{author.name}</span>
                    <span className="text-[11px] opacity-70 tabular-nums">{author.count}</span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* 4. 记录标签 */}
        {RECORD_TAGS_FEATURE_ENABLED && !isFamilyOnly && facets.tags.length > 0 && (
          <section aria-label="记录标签">
            <h3 className="mb-2.5 text-[13px] font-bold text-[var(--tm-text-primary)]">记录标签</h3>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={effectiveDraft.tagId === 'all'}
                onClick={() => setDraft(current => ({ ...current, tagId: 'all' }))}
                className={pillClass(effectiveDraft.tagId === 'all')}
              >
                <span>全部</span>
                <span className="text-[11px] opacity-70 tabular-nums">{facets.tagTotal}</span>
              </button>
              {facets.tags.map(tag => {
                const active = effectiveDraft.tagId === tag.id;
                return (
                  <button
                    key={tag.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDraft(current => ({
                      ...current,
                      tagId: active ? 'all' : tag.id,
                    }))}
                    className={pillClass(active, tag.count === 0)}
                  >
                    <span>{tag.name}</span>
                    <span className="text-[11px] opacity-70 tabular-nums">{tag.count}</span>
                  </button>
                );
              })}
              <button
                type="button"
                aria-pressed={effectiveDraft.tagId === UNTAGGED_RECORD_FILTER_ID}
                onClick={() => setDraft(current => ({
                  ...current,
                  tagId: effectiveDraft.tagId === UNTAGGED_RECORD_FILTER_ID ? 'all' : UNTAGGED_RECORD_FILTER_ID,
                }))}
                className={pillClass(effectiveDraft.tagId === UNTAGGED_RECORD_FILTER_ID, facets.untaggedCount === 0)}
              >
                <span>未打标签</span>
                <span className="text-[11px] opacity-70 tabular-nums">{facets.untaggedCount}</span>
              </button>
            </div>
          </section>
        )}

        {/* 5. 记录特征 */}
        <section aria-label="记录特征">
          <h3 className="mb-2.5 text-[13px] font-bold text-[var(--tm-text-primary)]">记录特征</h3>
          <div className="flex flex-wrap gap-2">
            {ATTACHMENT_OPTIONS.map(option => {
              const active = effectiveDraft.attachment === option.value;
              const count = facets.attachmentCounts[option.value];
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setDraft(current => ({
                    ...current,
                    attachment: option.value !== 'all' && active ? 'all' : option.value,
                  }))}
                  className={pillClass(active, option.value !== 'all' && count === 0)}
                >
                  <span>{option.label}</span>
                  <span className="text-[11px] opacity-70 tabular-nums">{count}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* 6. 排序方式 */}
        <section aria-label="排序方式">
          <h3 className="mb-2.5 text-[13px] font-bold text-[var(--tm-text-primary)]">排序方式</h3>
          <div className="flex flex-wrap gap-2">
            {SORT_OPTIONS.map(option => {
              const active = effectiveDraft.sortBy === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setDraft(current => ({ ...current, sortBy: option.value }))}
                  className={pillClass(active)}
                >
                  <span>{option.label}</span>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </MobileBottomSheet>
  );
};

export default SharedEvaluationRecordsFilterSheet;
