import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, Search, SlidersHorizontal, X } from 'lucide-react';
import { ImagePreview } from '../../../components/media/ImageGallery';
import { RECORD_TAGS_FEATURE_ENABLED, type SchoolRecordTag } from '../../../shared/recordTags';
import { ASSETS } from '../../assets/images';
import { teacherIndicatorCatalogs, type TeacherIndicatorLevelOne } from '../../data/teacherIndicatorCatalog';
import { getClassReportRecordRange } from '../../domain/classReportEvaluationRecords';
import {
  buildSharedActiveFilterChips,
  buildSharedFilterFacets,
  countSharedDeepFilters,
  DEFAULT_SHARED_EVALUATION_FILTER,
  filterAndSortSharedEvaluationRecords,
  formatSharedTimeFilterLabel,
  groupSharedEvaluationRecordsByDate,
  resolveSharedTimeDateRange,
  type SharedEvaluationRecordItem,
  type SharedEvaluationRecordsFilterState,
  type SharedFilterContext,
  type SharedResultFilter,
} from '../../domain/sharedEvaluationRecordsFilter';
import { useSchoolRecordTagConfig } from '../../hooks/useSchoolRecordTagConfig';
import type { Student } from '../../types';
import { getTodayChinaDate } from '../student-detail/studentDetailTimelineFilter';
import MobileDatePickerSheet, {
  type MobileDateRange,
  type MobileDateRangeSelectionMode,
} from '../ui/MobileDatePickerSheet';
import { calendarMonthRange, currentTermToDateRange, dateRangePresets } from '../ui/mobileDatePickerModel';
import MobileEmptyState from '../ui/MobileEmptyState';
import MobileSearchInput from '../ui/MobileSearchInput';
import SharedEvaluationRecordCard from './SharedEvaluationRecordCard';
import SharedEvaluationRecordDetailSheet from './SharedEvaluationRecordDetailSheet';
import SharedEvaluationRecordsFilterSheet from './SharedEvaluationRecordsFilterSheet';

export interface SharedEvaluationRecordsViewProps<TRecord extends SharedEvaluationRecordItem = SharedEvaluationRecordItem> {
  records: readonly TRecord[];
  initialFilter?: Partial<SharedEvaluationRecordsFilterState>;
  filterResetKey?: string;
  title?: string;
  showOwnHeader?: boolean;
  onBack?: () => void;
  today?: string;
  currentTeacherId?: string;
  currentTeacherName?: string;
  canEditRecords?: boolean;
  canEditOtherTeachersRecords?: boolean;
  canDeleteRecords?: boolean;
  catalogLevels?: readonly TeacherIndicatorLevelOne[];
  schoolTags?: readonly SchoolRecordTag[];
  rosterStudents?: readonly Student[];
  classes?: readonly { id: string; name: string }[];
  showClassBadge?: boolean;
  initialPageSize?: number;
  selectedRecord?: TRecord | null;
  onSelectedRecordChange?: (record: TRecord | null) => void;
  onUpdateRecord?: (updated: TRecord) => void;
  onDeleteRecord?: (recordId: string) => void;
  onSelectStudent?: (studentId: string) => void;
  onTimeFilterChange?: (next: Pick<SharedEvaluationRecordsFilterState, 'timeMode' | 'selectedMonth' | 'customRange'>) => void;
}

const QUICK_RESULT_OPTIONS: ReadonlyArray<{ value: SharedResultFilter; label: string }> = [
  { value: 'all', label: '全部' },
  { value: 'praise', label: '表扬' },
  { value: 'improve', label: '待改进' },
];

export function SharedEvaluationRecordsView<TRecord extends SharedEvaluationRecordItem = SharedEvaluationRecordItem>({
  records,
  initialFilter,
  filterResetKey = 'default',
  title = '评价明细',
  showOwnHeader = false,
  onBack,
  today: propToday,
  currentTeacherId = 'mine',
  currentTeacherName = '',
  canEditRecords = true,
  canEditOtherTeachersRecords = false,
  canDeleteRecords = false,
  catalogLevels = teacherIndicatorCatalogs.student.levels,
  schoolTags: propSchoolTags,
  rosterStudents = [],
  classes = [],
  showClassBadge,
  initialPageSize = 30,
  selectedRecord: controlledSelectedRecord,
  onSelectedRecordChange,
  onUpdateRecord,
  onDeleteRecord,
  onSelectStudent,
  onTimeFilterChange,
}: SharedEvaluationRecordsViewProps<TRecord>) {
  const { tags: storeTags } = useSchoolRecordTagConfig();
  const schoolTags = RECORD_TAGS_FEATURE_ENABLED ? (propSchoolTags ?? storeTags) : [];
  const today = propToday ?? getTodayChinaDate();

  const [filter, setFilter] = useState<SharedEvaluationRecordsFilterState>(() => ({
    ...DEFAULT_SHARED_EVALUATION_FILTER,
    ...initialFilter,
  }));
  const [searchExpanded, setSearchExpanded] = useState<boolean>(() => Boolean(initialFilter?.keyword?.trim()));
  const [localOverrides, setLocalOverrides] = useState<Record<string, TRecord>>({});
  const [deletedIds, setDeletedIds] = useState<ReadonlySet<string>>(() => new Set());
  const [uncontrolledSelectedId, setUncontrolledSelectedId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(initialPageSize);
  const [isScrolled, setIsScrolled] = useState(false);
  const [showFilterSheet, setShowFilterSheet] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [imagePreview, setImagePreview] = useState<{ images: string[]; index: number } | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const loadMoreSentinelRef = useRef<HTMLDivElement>(null);
  const searchInputWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setFilter({
      ...DEFAULT_SHARED_EVALUATION_FILTER,
      ...initialFilter,
    });
    setSearchExpanded(Boolean(initialFilter?.keyword?.trim()));
    setVisibleCount(initialPageSize);
  }, [filterResetKey]);

  const openSearchBar = () => {
    setSearchExpanded(true);
    requestAnimationFrame(() => {
      searchInputWrapRef.current?.querySelector<HTMLInputElement>('input')?.focus();
    });
  };

  const cancelSearchBar = () => {
    setFilter(current => (current.keyword ? { ...current, keyword: '' } : current));
    setSearchExpanded(false);
  };

  const studentById = useMemo(
    () => new Map(rosterStudents.map(stu => [stu.id, stu])),
    [rosterStudents],
  );

  const mergedRecords = useMemo<TRecord[]>(() => (
    records
      .filter(item => !deletedIds.has(item.id))
      .map(item => localOverrides[item.id] ?? item)
  ), [deletedIds, localOverrides, records]);

  const autoShowClassBadge = useMemo(() => {
    if (typeof showClassBadge === 'boolean') return showClassBadge;
    const distinctClasses = new Set<string>();
    mergedRecords.forEach(item => {
      if (item.className) distinctClasses.add(item.className);
    });
    return distinctClasses.size > 1;
  }, [mergedRecords, showClassBadge]);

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
    () => buildSharedFilterFacets(mergedRecords, filter, filterContext),
    [filter, filterContext, mergedRecords],
  );

  const filteredRecords = useMemo(
    () => filterAndSortSharedEvaluationRecords(mergedRecords, filter, filterContext),
    [filter, filterContext, mergedRecords],
  );

  useEffect(() => {
    setVisibleCount(initialPageSize);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [
    filter.keyword,
    filter.timeMode,
    filter.selectedMonth,
    filter.customRange?.start,
    filter.customRange?.end,
    filter.source,
    filter.result,
    filter.attachment,
    filter.classId,
    filter.studentIds,
    filter.authorId,
    filter.tagId,
    filter.indicatorPath,
    filter.sortBy,
    initialPageSize,
  ]);

  const visibleRecords = useMemo(
    () => filteredRecords.slice(0, visibleCount),
    [filteredRecords, visibleCount],
  );
  const remainingCount = Math.max(0, filteredRecords.length - visibleRecords.length);
  const hasMore = remainingCount > 0;

  useEffect(() => {
    const sentinel = loadMoreSentinelRef.current;
    if (!sentinel || !hasMore || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setVisibleCount(current => Math.min(filteredRecords.length, current + initialPageSize));
      }
    }, {
      root: scrollContainerRef.current,
      rootMargin: '160px 0px',
      threshold: 0.01,
    });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [filteredRecords.length, hasMore, initialPageSize]);

  const isGroupedByDate = filter.sortBy === 'time_desc' || filter.sortBy === 'time_asc';
  const dateGroups = useMemo(
    () => (isGroupedByDate ? groupSharedEvaluationRecordsByDate(visibleRecords, today) : []),
    [isGroupedByDate, today, visibleRecords],
  );

  const activeChips = useMemo(
    () => buildSharedActiveFilterChips(filter, facets, { hideResultChip: true }),
    [facets, filter],
  );
  const deepFilterCount = useMemo(() => {
    const base = countSharedDeepFilters(filter);
    return filter.result !== 'all' ? Math.max(0, base - 1) : base;
  }, [filter]);

  const hasAnyActiveFilter = Boolean(
    filter.keyword.trim()
    || filter.timeMode !== 'all'
    || filter.result !== 'all'
    || deepFilterCount > 0,
  );

  const updateTimeFilter = useCallback((
    patch: Pick<SharedEvaluationRecordsFilterState, 'timeMode' | 'selectedMonth' | 'customRange'>,
  ) => {
    setFilter(current => ({ ...current, ...patch }));
    onTimeFilterChange?.(patch);
  }, [onTimeFilterChange]);

  const currentTermRange = useMemo(() => currentTermToDateRange(today), [today]);
  const weekRange = useMemo(() => getClassReportRecordRange('week', today), [today]);
  const monthRange = useMemo(() => getClassReportRecordRange('month', today), [today]);

  const pickerPresets = useMemo(
    () => [
      { label: '今日', value: { start: today, end: today } },
      ...dateRangePresets(today, currentTermRange, undefined, today),
    ],
    [currentTermRange, today],
  );

  const datePickerValue = useMemo<MobileDateRange>(() => {
    const resolved = resolveSharedTimeDateRange(filter, today);
    if (resolved) return resolved;
    return calendarMonthRange(today.slice(0, 7), undefined, today);
  }, [filter, today]);

  const datePickerDefaultMode: MobileDateRangeSelectionMode = (
    filter.timeMode === 'natural_month' ? 'month' : 'range'
  );

  const handleDatePickerConfirm = useCallback((
    nextRange: MobileDateRange,
    selectionMode: MobileDateRangeSelectionMode,
  ) => {
    if (selectionMode === 'month') {
      updateTimeFilter({
        timeMode: 'natural_month',
        selectedMonth: nextRange.start.slice(0, 7),
        customRange: null,
      });
      return;
    }
    if (nextRange.start === today && nextRange.end === today) {
      updateTimeFilter({ timeMode: 'day', selectedMonth: '', customRange: null });
      return;
    }
    if (nextRange.start === weekRange.start && nextRange.end === weekRange.end) {
      updateTimeFilter({ timeMode: 'week', selectedMonth: '', customRange: null });
      return;
    }
    if (nextRange.start === monthRange.start && nextRange.end === monthRange.end) {
      updateTimeFilter({ timeMode: 'month', selectedMonth: '', customRange: null });
      return;
    }
    if (nextRange.start === currentTermRange.start && nextRange.end === currentTermRange.end) {
      updateTimeFilter({ timeMode: 'semester', selectedMonth: '', customRange: null });
      return;
    }
    updateTimeFilter({
      timeMode: 'custom',
      selectedMonth: '',
      customRange: nextRange,
    });
  }, [currentTermRange.end, currentTermRange.start, monthRange.end, monthRange.start, today, updateTimeFilter, weekRange.end, weekRange.start]);

  const resetAllFilters = () => {
    setFilter(DEFAULT_SHARED_EVALUATION_FILTER);
    setSearchExpanded(false);
    onTimeFilterChange?.({ timeMode: 'all', selectedMonth: '', customRange: null });
  };

  const activeDetailRecord = useMemo<TRecord | null>(() => {
    if (controlledSelectedRecord !== undefined) {
      return controlledSelectedRecord
        ? (localOverrides[controlledSelectedRecord.id] ?? controlledSelectedRecord)
        : null;
    }
    if (!uncontrolledSelectedId) return null;
    return mergedRecords.find(item => item.id === uncontrolledSelectedId) ?? null;
  }, [controlledSelectedRecord, localOverrides, mergedRecords, uncontrolledSelectedId]);

  const openRecordDetail = (record: TRecord) => {
    if (onSelectedRecordChange) {
      onSelectedRecordChange(record);
    } else {
      setUncontrolledSelectedId(record.id);
    }
  };

  const closeRecordDetail = () => {
    if (onSelectedRecordChange) {
      onSelectedRecordChange(null);
    } else {
      setUncontrolledSelectedId(null);
    }
  };

  const canEditTargetRecord = (record: TRecord | null): boolean => {
    if (!record || !canEditRecords || record.source === 'parent') return false;
    if (canEditOtherTeachersRecords) return true;
    return (
      record.teacherId === 'mine'
      || record.teacherId === currentTeacherId
      || Boolean(currentTeacherName && record.teacherName === currentTeacherName)
    );
  };

  const handleUpdateRecordInternal = (updated: TRecord) => {
    setLocalOverrides(current => ({ ...current, [updated.id]: updated }));
    if (onSelectedRecordChange && controlledSelectedRecord?.id === updated.id) {
      onSelectedRecordChange(updated);
    }
    onUpdateRecord?.(updated);
  };

  const handleDeleteRecordInternal = (recordId: string) => {
    setDeletedIds(current => {
      const next = new Set(current);
      next.add(recordId);
      return next;
    });
    onDeleteRecord?.(recordId);
  };

  const timeTriggerLabel = formatSharedTimeFilterLabel(filter, today);
  const isTimeFiltered = filter.timeMode !== 'all';
  const isSearchVisible = searchExpanded || Boolean(filter.keyword);
  const focusRingClass = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]';

  return (
    <div className="relative flex h-full min-h-0 flex-col overflow-hidden bg-[var(--tm-page-plain-content-bg)] text-[var(--tm-text-primary)]">
      {showOwnHeader && (
        <header className="flex h-[var(--tm-size-touch)] shrink-0 items-center justify-between bg-[var(--tm-page-plain-header-bg)] px-4">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              aria-label="返回"
              className={`-ml-2 flex h-[var(--tm-size-touch)] w-[var(--tm-size-touch)] items-center justify-center rounded-full text-[var(--tm-text-primary)] active:bg-[var(--tm-bg-surface-soft)] ${focusRingClass}`}
            >
              <ChevronLeft className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
            </button>
          ) : <div className="h-[var(--tm-size-touch)] w-[var(--tm-size-touch)]" aria-hidden="true" />}
          <h1 className="truncate text-[length:var(--tm-font-size-section-title)] font-bold text-[var(--tm-text-primary)]">
            {title}
          </h1>
          <div className="h-[var(--tm-size-touch)] w-[var(--tm-size-touch)]" aria-hidden="true" />
        </header>
      )}

      {/* 纯白吸顶顶栏（极简双行：第 1 行左时间下拉 + 右按需搜索/筛选；第 2 行唯一一组正负向胶囊） */}
      <div
        role="region"
        aria-label="评价明细搜索与筛选"
        className={`z-20 shrink-0 bg-[var(--tm-page-plain-header-bg)] px-4 pb-2.5 pt-1 transition-shadow [transition-duration:var(--tm-duration-fast)] ${
          isScrolled ? '[box-shadow:var(--tm-sheet-header-scroll-shadow)]' : 'border-b border-[var(--tm-border-subtle)]'
        }`}
      >
        {/* 第 1 行：纯文字主控工具行（点搜索图标原地展开搜索框，平时零额外行高） */}
        {isSearchVisible ? (
          <div ref={searchInputWrapRef} className="flex min-h-[40px] items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <MobileSearchInput
                density="compact"
                appearance="filled"
                fillTone="soft"
                value={filter.keyword}
                onChange={event => setFilter(current => ({ ...current, keyword: event.target.value }))}
                aria-label="搜索学生姓名、评语内容或指标"
                placeholder="搜索学生姓名、评语或指标…"
                className={filter.keyword ? 'pr-8' : ''}
              />
              {filter.keyword && (
                <button
                  type="button"
                  onClick={() => setFilter(current => ({ ...current, keyword: '' }))}
                  aria-label="清空搜索词"
                  className="absolute right-1 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-[var(--tm-text-tertiary)] active:bg-[var(--tm-bg-surface-muted)]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={cancelSearchBar}
              className={`inline-flex min-h-[36px] shrink-0 items-center px-1.5 text-[13px] font-semibold text-[var(--tm-text-secondary)] active:opacity-70 ${focusRingClass}`}
            >
              取消
            </button>
          </div>
        ) : (
          <div className="flex min-h-[40px] items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowDatePicker(true)}
              aria-haspopup="dialog"
              aria-label={`选择时间范围，当前${timeTriggerLabel}`}
              className={`-ml-1 inline-flex min-h-[40px] min-w-0 items-center gap-1 rounded-[var(--tm-radius-control-compact)] px-1.5 text-left text-[15px] font-bold tabular-nums transition-opacity active:opacity-70 ${
                isTimeFiltered ? 'text-[var(--tm-text-primary)]' : 'text-[var(--tm-text-primary)]'
              } ${focusRingClass}`}
            >
              <span className="truncate">{timeTriggerLabel}</span>
              <ChevronDown className="h-4 w-4 shrink-0 text-[var(--tm-text-tertiary)]" strokeWidth={2.3} aria-hidden="true" />
            </button>

            <div className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                onClick={openSearchBar}
                aria-label="搜索评价记录"
                className={`flex h-10 w-10 items-center justify-center rounded-full text-[var(--tm-text-secondary)] active:bg-[var(--tm-bg-surface-soft)] ${focusRingClass}`}
              >
                <Search className="h-[17px] w-[17px]" strokeWidth={2.1} aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => setShowFilterSheet(true)}
                aria-haspopup="dialog"
                aria-label={deepFilterCount > 0 ? `筛选评价明细，已启用 ${deepFilterCount} 项条件` : '筛选评价明细'}
                className={`-mr-1.5 inline-flex min-h-[36px] items-center gap-1 rounded-[var(--tm-radius-control-compact)] px-2 text-[13px] font-semibold transition-colors ${
                  deepFilterCount > 0
                    ? 'bg-[var(--tm-bg-surface-soft)] text-[var(--tm-text-primary)]'
                    : 'text-[var(--tm-text-secondary)] active:bg-[var(--tm-bg-surface-soft)]'
                } ${focusRingClass}`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
                <span>筛选</span>
                {deepFilterCount > 0 && (
                  <span className="tm-numeral text-[12px] font-bold tabular-nums">{deepFilterCount}</span>
                )}
              </button>
            </div>
          </div>
        )}

        {/* 第 2 行：全页顶栏唯一的一排胶囊（全部 / 表扬 / 待改进 + 实时条数） */}
        <div className="mt-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar" role="group" aria-label="按评价结果筛选">
          {QUICK_RESULT_OPTIONS.map(option => {
            const active = filter.result === option.value;
            const count = option.value === 'all'
              ? (facets.sourceCounts.parent > 0 && filter.source !== 'school' ? facets.sourceCounts.all : facets.resultCounts.all)
              : facets.resultCounts[option.value];
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(current => ({ ...current, result: option.value }))}
                className={`inline-flex h-[var(--tm-gold-pill-height)] shrink-0 items-center gap-1 rounded-[var(--tm-gold-pill-radius)] px-3 text-[length:var(--tm-font-size-meta)] transition-colors ${focusRingClass} ${
                  active
                    ? 'bg-[var(--tm-gold-pill-active-bg)] font-semibold text-[var(--tm-gold-pill-active-text)]'
                    : 'bg-[var(--tm-gold-pill-card-inactive-bg)] font-medium text-[var(--tm-gold-pill-card-inactive-text)] active:bg-[var(--tm-gold-pill-card-inactive-pressed-bg)]'
                }`}
              >
                <span>{option.label}</span>
                <span className="tm-numeral text-[11.5px] font-semibold opacity-80 tabular-nums">{count}</span>
              </button>
            );
          })}
        </div>

        {/* 按需浮现行：未启用深层筛选时 0 高度完全隐藏 */}
        {activeChips.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5" aria-label="已选筛选条件">
            {activeChips.map(chip => (
              <button
                key={chip.key}
                type="button"
                onClick={() => setFilter(current => ({ ...current, ...chip.clearPatch }))}
                aria-label={`移除${chip.categoryLabel}筛选：${chip.valueLabel}`}
                className={`inline-flex min-h-[26px] max-w-full items-center gap-1 rounded-full bg-[var(--tm-bg-surface-soft)] px-2.5 py-0.5 text-[11.5px] font-medium text-[var(--tm-text-primary)] active:bg-[var(--tm-bg-surface-muted)] ${focusRingClass}`}
              >
                <span className="truncate">{chip.valueLabel}</span>
                <X className="h-3 w-3 shrink-0" strokeWidth={2.4} aria-hidden="true" />
              </button>
            ))}
            {activeChips.length > 1 && (
              <button
                type="button"
                onClick={() => setFilter(current => ({
                  ...DEFAULT_SHARED_EVALUATION_FILTER,
                  keyword: current.keyword,
                  timeMode: current.timeMode,
                  selectedMonth: current.selectedMonth,
                  customRange: current.customRange,
                  result: current.result,
                }))}
                className={`px-1.5 py-0.5 text-[11.5px] font-medium text-[var(--tm-text-secondary)] active:opacity-75 ${focusRingClass}`}
              >
                清空
              </button>
            )}
          </div>
        )}
      </div>

      {/* 评价明细主体滚动区 */}
      <div
        ref={scrollContainerRef}
        onScroll={event => {
          const next = event.currentTarget.scrollTop > 2;
          setIsScrolled(current => (current === next ? current : next));
        }}
        className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-3 no-scrollbar"
      >
        {filteredRecords.length > 0 ? (
          <>
            {isGroupedByDate ? (
              <div className="space-y-3.5">
                {dateGroups.map(group => (
                  <section key={group.date} aria-label={`${group.heading}评价记录`}>
                    <div className="mb-1.5 flex items-center justify-between px-0.5">
                      <h2 className="flex items-center gap-1.5 text-[13px] font-bold tabular-nums text-[var(--tm-text-primary)]">
                        {group.relativePrefix && (
                          <span className="text-[var(--tm-text-primary)]">{group.relativePrefix}</span>
                        )}
                        <span>{group.heading}</span>
                        {group.weekday && (
                          <span className="text-[12px] font-medium text-[var(--tm-text-secondary)]">{group.weekday}</span>
                        )}
                      </h2>
                      <span className="tm-numeral text-[11.5px] font-medium tabular-nums text-[var(--tm-text-tertiary)]">
                        {group.records.length}条
                      </span>
                    </div>
                    <div className="rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface)] px-3.5 py-2 [box-shadow:var(--tm-shadow-card)]">
                      <ul role="list">
                        {group.records.map(record => (
                          <SharedEvaluationRecordCard
                            key={record.id}
                            record={record}
                            student={record.studentId ? studentById.get(record.studentId) : undefined}
                            variant="grouped"
                            showDateInMeta={false}
                            showClassBadge={autoShowClassBadge}
                            catalogLevels={catalogLevels}
                            activeIndicatorFilterPath={filter.indicatorPath}
                            onSelect={openRecordDetail}
                            onPreviewImages={(images, index) => setImagePreview({ images, index })}
                          />
                        ))}
                      </ul>
                    </div>
                  </section>
                ))}
              </div>
            ) : (
              <section aria-label={filter.sortBy === 'score_desc' ? '按加分排序评价记录' : '按扣分排序评价记录'}>
                <div className="mb-1.5 flex items-center justify-between px-0.5">
                  <h2 className="text-[12.5px] font-semibold text-[var(--tm-text-secondary)]">
                    {filter.sortBy === 'score_desc' ? '按加分从高到低' : '按扣分从多到少'}
                  </h2>
                  <span className="tm-numeral text-[11.5px] font-medium tabular-nums text-[var(--tm-text-tertiary)]">
                    {filteredRecords.length}条
                  </span>
                </div>
                <div className="rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface)] px-3.5 py-2 [box-shadow:var(--tm-shadow-card)]">
                  <ul role="list">
                    {visibleRecords.map(record => (
                      <SharedEvaluationRecordCard
                        key={record.id}
                        record={record}
                        student={record.studentId ? studentById.get(record.studentId) : undefined}
                        variant="grouped"
                        showDateInMeta
                        showClassBadge={autoShowClassBadge}
                        catalogLevels={catalogLevels}
                        activeIndicatorFilterPath={filter.indicatorPath}
                        onSelect={openRecordDetail}
                        onPreviewImages={(images, index) => setImagePreview({ images, index })}
                      />
                    ))}
                  </ul>
                </div>
              </section>
            )}

            <div ref={loadMoreSentinelRef} className="mt-4 pt-1 text-center">
              {hasMore ? (
                <button
                  type="button"
                  onClick={() => setVisibleCount(current => Math.min(filteredRecords.length, current + initialPageSize))}
                  className={`inline-flex min-h-[var(--tm-size-touch)] items-center justify-center rounded-full bg-[var(--tm-bg-surface)] px-5 text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-secondary)] [box-shadow:var(--tm-shadow-card)] active:bg-[var(--tm-bg-surface-soft)] ${focusRingClass}`}
                >
                  加载更多（剩余 {remainingCount} 条）
                </button>
              ) : (
                <span className="text-[11.5px] font-medium text-[var(--tm-text-tertiary)]">
                  已展示全部 {filteredRecords.length} 条记录
                </span>
              )}
            </div>
          </>
        ) : (
          <div className="mt-2 rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface)] px-6 py-10 text-center [box-shadow:var(--tm-shadow-card)]">
            <MobileEmptyState
              imageSrc={ASSETS.DEFAULT_STATE.MAGNIFIER}
              title="当前筛选下暂无评价记录"
              description={hasAnyActiveFilter ? '可尝试调整时间范围、搜索词或清除筛选条件' : undefined}
            />
            {hasAnyActiveFilter && (
              <button
                type="button"
                onClick={resetAllFilters}
                className={`mt-3 inline-flex min-h-[var(--tm-size-touch)] items-center justify-center rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-brand-primary)] px-4 text-[13px] font-semibold text-[var(--tm-brand-primary-foreground)] active:bg-[var(--tm-brand-primary-pressed)] ${focusRingClass}`}
              >
                清除全部筛选
              </button>
            )}
          </div>
        )}
      </div>

      {/* 深度筛选底部抽屉 */}
      <SharedEvaluationRecordsFilterSheet
        open={showFilterSheet}
        value={filter}
        records={mergedRecords}
        today={today}
        currentTeacherId={currentTeacherId}
        currentTeacherName={currentTeacherName}
        catalogLevels={catalogLevels}
        schoolTags={schoolTags}
        rosterStudents={rosterStudents}
        classes={classes}
        onApply={setFilter}
        onClose={() => setShowFilterSheet(false)}
      />

      {/* 时间选择器（支持今日/本周/本月/本学期快捷项、按自然月及自定义起止日期） */}
      <MobileDatePickerSheet
        open={showDatePicker}
        mode="range"
        shape="subtle"
        title="选择时间"
        sheetClassName="tm-gold-sheet"
        value={datePickerValue}
        defaultSelectionMode={datePickerDefaultMode}
        max={today}
        currentTerm={currentTermRange}
        presets={pickerPresets}
        quickResetAction={isTimeFiltered ? {
          label: '全部时间',
          onClick: () => updateTimeFilter({ timeMode: 'all', selectedMonth: '', customRange: null }),
        } : undefined}
        onConfirm={handleDatePickerConfirm}
        onClose={() => setShowDatePicker(false)}
      />

      {/* 单条评价详情抽屉（完整承载评价人、原始记录、语音播放、配图与编辑打标） */}
      <SharedEvaluationRecordDetailSheet
        record={activeDetailRecord}
        student={activeDetailRecord?.studentId ? studentById.get(activeDetailRecord.studentId) : undefined}
        canEdit={canEditTargetRecord(activeDetailRecord)}
        canDelete={Boolean(canDeleteRecords && canEditTargetRecord(activeDetailRecord))}
        currentTeacherId={currentTeacherId}
        currentTeacherName={currentTeacherName}
        catalogLevels={catalogLevels}
        availableTags={schoolTags}
        maxDate={today}
        onClose={closeRecordDetail}
        onUpdateRecord={handleUpdateRecordInternal}
        onDeleteRecord={handleDeleteRecordInternal}
      />

      {imagePreview && (
        <ImagePreview
          portalRootId="teacher-mobile-overlay-root"
          images={imagePreview.images}
          initialIndex={imagePreview.index}
          label="评价图片预览"
          topInset="max(var(--mini-program-status-bar-height, 0px), env(safe-area-inset-top, 0px))"
          onClose={() => setImagePreview(null)}
        />
      )}
    </div>
  );
}

export default SharedEvaluationRecordsView;
