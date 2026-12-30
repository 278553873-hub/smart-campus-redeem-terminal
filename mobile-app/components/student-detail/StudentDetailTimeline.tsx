import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronLeft, ChevronRight, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { ImagePreview } from '../../../components/media/ImageGallery';
import {
    teacherIndicatorCatalogs,
    type TeacherIndicatorLevelOne,
} from '../../data/teacherIndicatorCatalog';
import { getStudentEvaluationDate } from '../../domain/studentDetailGrowth';
import { getStudentEvaluationIndicatorScores, type StudentEvaluationRecord } from '../../views/student-evaluation/types';
import { RECORD_TAGS_FEATURE_ENABLED, resolveRecordTags } from '../../../shared/recordTags';
import { useSchoolRecordTagConfig } from '../../hooks/useSchoolRecordTagConfig';
import { RecordTagBadgeList } from '../record/RecordTagBadge';
import MobileDatePickerSheet, {
    type MobileDateRange,
    type MobileDateRangeSelectionMode,
} from '../ui/MobileDatePickerSheet';
import { calendarMonthRange, dateRangePresets } from '../ui/mobileDatePickerModel';
import type { StudentTermOption } from './StudentTermSelector';
import StudentDetailTimelineFilterSheet from './StudentDetailTimelineFilterSheet';
import {
    buildTimelineFilterSummary,
    countDeepFilters,
    DEFAULT_TIMELINE_FILTER,
    formatTimelineMonthHeading,
    formatTimelineRangeLabel,
    getFamilyIdentityLabel,
    getSchoolAuthorName,
    getTodayChinaDate,
    isImproveRecord,
    matchesMilestoneFilter,
    matchesRecordFilter,
    matchesTimelineIndicatorPath,
    normalizeRecordIndicatorPath,
    parseTimelineRangeFilter,
    resolveTimelineWeekRange,
    type StudentTimelineFilterState,
    type TimelineTypeFilter,
} from './studentDetailTimelineFilter';
import './StudentDetailTimeline.css';

export interface StudentTimelineMilestone {
    id: string;
    date: string;
    time?: string;
    badge?: string;
    title: string;
    description: string;
    author?: string;
    images?: string[];
    onOpen?: () => void;
}

interface StudentDetailTimelineProps {
    indicators?: readonly TeacherIndicatorLevelOne[];
    records: readonly StudentEvaluationRecord[];
    milestones?: readonly StudentTimelineMilestone[];
    term: StudentTermOption;
    studentName?: string;
    onBack?: () => void;
    onOpenRecord: (record: StudentEvaluationRecord) => void;
    stickyHost?: HTMLElement | null;
    onStickyChange?: (stuck: boolean) => void;
}

type TimelineFeedItem =
    | {
        kind: 'record';
        id: string;
        date: string;
        sortStamp: string;
        source: 'school' | 'family';
        record: StudentEvaluationRecord;
    }
    | {
        kind: 'milestone';
        id: string;
        date: string;
        sortStamp: string;
        source: 'milestone';
        milestone: StudentTimelineMilestone;
    };

const INITIAL_VISIBLE_COUNT = 10;
const LOAD_MORE_STEP = 10;
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const WEEKDAY_LABELS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] as const;

const weekdayLabel = (isoDate: string): string => {
    const ms = Date.parse(`${isoDate}T00:00:00Z`);
    if (Number.isNaN(ms)) return '';
    return WEEKDAY_LABELS[new Date(ms).getUTCDay()] ?? '';
};

const formatTimelineDelta = (delta: number) => {
    const clean = Number(delta.toFixed(10));
    if (clean < 0) return `−${Math.abs(clean)}`;
    return clean > 0 ? `+${clean}` : '0';
};

const extractTimeLabel = (timestamp?: string, fallbackTime?: string) => {
    if (fallbackTime) return fallbackTime;
    if (!timestamp) return '';
    const match = timestamp.match(/\b(\d{2}:\d{2})/);
    return match ? match[1] : '';
};

const renderAdaptiveGallery = (
    images: readonly string[] | undefined,
    labelPrefix: string,
    onSelect: (images: string[], index: number) => void,
) => {
    if (!images || images.length === 0) return null;
    const count = images.length;
    const visibleImages = images.slice(0, 3);
    const extraCount = count > 3 ? count - 3 : 0;
    const gridModifier = count === 1 ? 'is-single' : count === 2 ? 'is-double' : 'is-triple';
    const imageList = [...images];

    return (
        <div className={`student-detail-timeline-gallery ${gridModifier}`} role="group" aria-label={`${labelPrefix}，共 ${count} 张`}>
            {visibleImages.map((src, index) => {
                const showMore = index === 2 && extraCount > 0;
                return (
                    <button
                        key={`${src}-${index}`}
                        type="button"
                        className="student-detail-timeline-thumb"
                        aria-label={`查看${labelPrefix}第 ${index + 1} 张，共 ${count} 张`}
                        aria-haspopup="dialog"
                        onClick={() => onSelect(imageList, index)}
                    >
                        <img src={src} alt="" loading="lazy" />
                        {showMore && (
                            <span className="student-detail-timeline-more" aria-hidden="true">+{extraCount}</span>
                        )}
                    </button>
                );
            })}
        </div>
    );
};

export default function StudentDetailTimeline({
    indicators = teacherIndicatorCatalogs.student.levels,
    records,
    milestones = [],
    term,
    studentName,
    onBack,
    onOpenRecord,
    stickyHost = null,
    onStickyChange,
}: StudentDetailTimelineProps) {
    const [filter, setFilter] = useState<StudentTimelineFilterState>(DEFAULT_TIMELINE_FILTER);
    const [showTimeSheet, setShowTimeSheet] = useState(false);
    const [showFilterSheet, setShowFilterSheet] = useState(false);
    const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_COUNT);
    const { tags: schoolTags } = useSchoolRecordTagConfig();
    const [isStuck, setIsStuck] = useState(false);
    const [activeScrollMonth, setActiveScrollMonth] = useState('');
    const [stickyFloorHeight, setStickyFloorHeight] = useState<number | null>(null);
    const [preview, setPreview] = useState<{ images: string[]; index: number } | null>(null);

    const sectionRef = useRef<HTMLElement>(null);
    const stickySentinelRef = useRef<HTMLDivElement>(null);
    const loadMoreSentinelRef = useRef<HTMLDivElement>(null);
    const pendingStickyScrollTopRef = useRef<number | null>(null);

    const termLabel = term.isCurrent ? '本学期' : '该学期';

    const termRecords = useMemo(() => (
        records.filter(record => {
            const date = getStudentEvaluationDate(record);
            return date >= term.startDate && date <= term.endDate;
        })
    ), [records, term.endDate, term.startDate]);

    const termMilestones = useMemo(() => (
        milestones.filter(item => item.date >= term.startDate && item.date <= term.endDate)
    ), [milestones, term.endDate, term.startDate]);

    const filterSummary = useMemo(
        () => buildTimelineFilterSummary(termRecords, indicators),
        [indicators, termRecords],
    );

    // 切换学期时重置深度筛选、吸顶占位高度、当前滚动月份与加载分页
    useEffect(() => {
        setFilter(DEFAULT_TIMELINE_FILTER);
        setVisibleCount(INITIAL_VISIBLE_COUNT);
        setActiveScrollMonth('');
        setStickyFloorHeight(null);
        pendingStickyScrollTopRef.current = null;
    }, [term.value]);

    // 切换筛选条件时回到首屏默认条数
    useEffect(() => {
        setVisibleCount(INITIAL_VISIBLE_COUNT);
    }, [filter]);

    // 在吸顶状态下变更筛选时，锁住一屏动态最小高度并同步停留在筛选结果顶部，避免结果变少导致弹回整页顶部
    const applyTimelineFilter = useCallback((
        next: StudentTimelineFilterState | ((current: StudentTimelineFilterState) => StudentTimelineFilterState),
    ) => {
        if (isStuck) {
            const sentinel = stickySentinelRef.current;
            const section = sectionRef.current;
            const scrollRoot = sentinel?.closest('[data-view-scroll-root]');
            if (sentinel && section && scrollRoot instanceof HTMLElement) {
                const scrollRect = scrollRoot.getBoundingClientRect();
                const scale = scrollRoot.clientHeight > 0 && scrollRect.height > 0
                    ? scrollRect.height / scrollRoot.clientHeight
                    : 1;
                const safeMeasure = stickyHost?.querySelector('.student-detail-timeline-safe-measure');
                const thresholdY = safeMeasure
                    ? safeMeasure.getBoundingClientRect().bottom
                    : scrollRect.top;
                const navHeight = (thresholdY - scrollRect.top) / scale;
                const sentinelRect = sentinel.getBoundingClientRect();
                const sectionRect = section.getBoundingClientRect();
                const sentinelFromTop = (sentinelRect.top - scrollRect.top) / scale;
                const sentinelInsideSection = Math.max(0, (sentinelRect.top - sectionRect.top) / scale);
                const anchorScrollTop = Math.max(0, Math.ceil(scrollRoot.scrollTop + sentinelFromTop - navHeight + 2));
                const requiredMinHeight = Math.ceil(scrollRoot.clientHeight - navHeight + sentinelInsideSection + 24);
                setStickyFloorHeight(requiredMinHeight);
                pendingStickyScrollTopRef.current = anchorScrollTop;
            }
        }
        setFilter(next);
    }, [isStuck, stickyHost]);

    useIsomorphicLayoutEffect(() => {
        const targetScrollTop = pendingStickyScrollTopRef.current;
        if (targetScrollTop === null) return;
        const scrollRoot = stickySentinelRef.current?.closest('[data-view-scroll-root]');
        pendingStickyScrollTopRef.current = null;
        if (scrollRoot instanceof HTMLElement) {
            scrollRoot.scrollTop = targetScrollTop;
        }
    }, [filter, stickyFloorHeight]);

    const typeOptions = useMemo(() => {
        const school = filterSummary.schoolCount;
        const family = filterSummary.familyCount;
        const milestone = termMilestones.length;
        const presentTypes = [school > 0, family > 0, milestone > 0].filter(Boolean).length;
        if (presentTypes < 2) return [];
        const list: Array<{ key: TimelineTypeFilter; label: string }> = [
            { key: 'all', label: '全部' },
        ];
        if (school > 0) list.push({ key: 'school', label: '学校' });
        if (family > 0) list.push({ key: 'family', label: '家庭' });
        if (milestone > 0) list.push({ key: 'milestone', label: '里程碑' });
        return list;
    }, [filterSummary.familyCount, filterSummary.schoolCount, termMilestones.length]);

    const resolvedType: TimelineTypeFilter = typeOptions.some(option => option.key === filter.type) || filter.type === 'all'
        ? filter.type
        : 'all';

    const effectiveFilter = useMemo<StudentTimelineFilterState>(() => (
        resolvedType === filter.type ? filter : { ...filter, type: resolvedType }
    ), [filter, resolvedType]);

    const today = getTodayChinaDate();
    const termMaxDate = term.isCurrent && today >= term.startDate && today < term.endDate
        ? today
        : term.endDate;
    const weekRange = useMemo(() => resolveTimelineWeekRange(term, today), [term, today]);

    const typeCounts = useMemo(() => {
        const schoolFilter: StudentTimelineFilterState = {
            ...effectiveFilter,
            type: 'school',
            authorId: effectiveFilter.authorId.startsWith('family:') ? 'all' : effectiveFilter.authorId,
        };
        const familyFilter: StudentTimelineFilterState = {
            type: 'family',
            time: effectiveFilter.time,
            result: 'all',
            authorId: effectiveFilter.authorId.startsWith('family:') ? effectiveFilter.authorId : 'all',
            indicatorPath: [],
        };
        let school = 0;
        let family = 0;
        for (const record of termRecords) {
            if (record.source === 'parent') {
                if (matchesRecordFilter(record, familyFilter, indicators, weekRange)) family += 1;
            } else if (matchesRecordFilter(record, schoolFilter, indicators, weekRange)) {
                school += 1;
            }
        }
        return { school, family };
    }, [effectiveFilter, indicators, termRecords, weekRange]);

    const datePickerPresets = useMemo(() => {
        const currentTermRange: MobileDateRange = { start: term.startDate, end: termMaxDate };
        if (term.isCurrent) {
            return dateRangePresets(termMaxDate, currentTermRange, term.startDate, termMaxDate);
        }
        return [{ label: '该学期', value: currentTermRange }];
    }, [term.isCurrent, term.startDate, termMaxDate]);

    const filteredItems = useMemo<TimelineFeedItem[]>(() => {
        const matchedRecords: TimelineFeedItem[] = termRecords
            .filter(record => matchesRecordFilter(record, effectiveFilter, indicators, weekRange))
            .map(record => {
                const date = getStudentEvaluationDate(record);
                return {
                    kind: 'record',
                    id: record.id,
                    date,
                    sortStamp: record.timestamp ?? date,
                    source: record.source === 'parent' ? 'family' : 'school',
                    record,
                };
            });

        const matchedMilestones: TimelineFeedItem[] = termMilestones
            .filter(item => matchesMilestoneFilter(effectiveFilter, item.date, weekRange))
            .map(item => ({
                kind: 'milestone',
                id: item.id,
                date: item.date,
                sortStamp: item.time ? `${item.date} ${item.time}` : item.date,
                source: 'milestone',
                milestone: item,
            }));

        return [...matchedRecords, ...matchedMilestones].sort((left, right) => (
            right.date.localeCompare(left.date)
            || right.sortStamp.localeCompare(left.sortStamp)
        ));
    }, [effectiveFilter, indicators, termMilestones, termRecords, weekRange]);

    const visibleItems = filteredItems.slice(0, visibleCount);
    const remainingCount = Math.max(0, filteredItems.length - visibleItems.length);
    const hasMore = remainingCount > 0;
    const totalTermCount = termRecords.length + termMilestones.length;
    const deepFilterCount = countDeepFilters(effectiveFilter);
    const isTimeFiltered = effectiveFilter.time !== 'all';
    const hasAnyFilter = deepFilterCount > 0 || effectiveFilter.type !== 'all' || isTimeFiltered;

    // 按月份分组展示，统一显示完整年月与当前筛选下的该月总条数
    const monthGroups = useMemo(() => {
        const fullMonthTotals = new Map<string, number>();
        filteredItems.forEach(item => {
            const key = item.date.slice(0, 7);
            fullMonthTotals.set(key, (fullMonthTotals.get(key) ?? 0) + 1);
        });

        const groups: Array<{
            monthKey: string;
            label: string;
            totalCount: number;
            items: TimelineFeedItem[];
        }> = [];

        visibleItems.forEach(item => {
            const monthKey = item.date.slice(0, 7);
            const last = groups[groups.length - 1];
            if (last && last.monthKey === monthKey) {
                last.items.push(item);
            } else {
                groups.push({
                    monthKey,
                    label: formatTimelineMonthHeading(monthKey, true),
                    totalCount: fullMonthTotals.get(monthKey) ?? 1,
                    items: [item],
                });
            }
        });

        return groups;
    }, [filteredItems, visibleItems]);

    const monthGroupSignature = useMemo(
        () => monthGroups.map(group => group.monthKey).join(','),
        [monthGroups],
    );

    const displayedMonthKey = useMemo(() => {
        if (monthGroups.length === 0) return '';
        if (activeScrollMonth && monthGroups.some(group => group.monthKey === activeScrollMonth)) {
            return activeScrollMonth;
        }
        return monthGroups[0].monthKey;
    }, [activeScrollMonth, monthGroups]);

    const leftTimeLabel = useMemo(() => {
        if (effectiveFilter.time === 'this_week') return '本周';
        if (effectiveFilter.time.startsWith('month:')) {
            return formatTimelineMonthHeading(effectiveFilter.time.slice(6), true);
        }
        const customRange = parseTimelineRangeFilter(effectiveFilter.time);
        if (customRange) {
            return formatTimelineRangeLabel(customRange.startDate, customRange.endDate);
        }
        if (displayedMonthKey) {
            return formatTimelineMonthHeading(displayedMonthKey, true);
        }
        return '全部时间';
    }, [displayedMonthKey, effectiveFilter.time]);

    const datePickerDefaultMode: MobileDateRangeSelectionMode = (
        effectiveFilter.time === 'this_week' || effectiveFilter.time.startsWith('range:')
            ? 'range'
            : 'month'
    );

    const datePickerValue = useMemo<MobileDateRange>(() => {
        if (effectiveFilter.time === 'this_week' && weekRange) {
            return {
                start: weekRange.startDate,
                end: weekRange.endDate > termMaxDate ? termMaxDate : weekRange.endDate,
            };
        }
        const customRange = parseTimelineRangeFilter(effectiveFilter.time);
        if (customRange) {
            return { start: customRange.startDate, end: customRange.endDate };
        }
        if (effectiveFilter.time.startsWith('month:')) {
            return calendarMonthRange(effectiveFilter.time.slice(6), term.startDate, termMaxDate);
        }
        const fallbackMonth = displayedMonthKey || termMaxDate.slice(0, 7);
        return calendarMonthRange(fallbackMonth, term.startDate, termMaxDate);
    }, [displayedMonthKey, effectiveFilter.time, term.startDate, termMaxDate, weekRange]);

    const handleDateRangeConfirm = useCallback((
        nextRange: MobileDateRange,
        selectionMode: MobileDateRangeSelectionMode,
    ) => {
        if (selectionMode === 'month') {
            applyTimelineFilter(current => ({
                ...current,
                time: `month:${nextRange.start.slice(0, 7)}`,
            }));
            return;
        }
        if (nextRange.start <= term.startDate && nextRange.end >= termMaxDate) {
            applyTimelineFilter(current => ({ ...current, time: 'all' }));
            return;
        }
        const clippedWeekEnd = weekRange && weekRange.endDate > termMaxDate ? termMaxDate : weekRange?.endDate;
        if (weekRange && nextRange.start === weekRange.startDate && nextRange.end === clippedWeekEnd) {
            applyTimelineFilter(current => ({ ...current, time: 'this_week' }));
            return;
        }
        applyTimelineFilter(current => ({
            ...current,
            time: `range:${nextRange.start}:${nextRange.end}`,
        }));
    }, [applyTimelineFilter, term.startDate, termMaxDate, weekRange]);

    // 检测是否需要切换到页面级通栏纯白顶栏，并同步追踪当前视口顶部正在浏览的月份（兼容手机壳缩放）
    useEffect(() => {
        const sentinel = stickySentinelRef.current;
        const section = sectionRef.current;
        const scrollRoot = sentinel?.closest('[data-view-scroll-root]');
        if (!sentinel || !section || !scrollRoot || totalTermCount === 0) {
            setIsStuck(false);
            setActiveScrollMonth('');
            return;
        }

        const updateStickyAndMonth = () => {
            const scrollRect = scrollRoot.getBoundingClientRect();
            const scale = scrollRoot.clientHeight > 0 && scrollRect.height > 0
                ? scrollRect.height / scrollRoot.clientHeight
                : 1;
            const safeMeasure = stickyHost?.querySelector('.student-detail-timeline-safe-measure');
            const thresholdY = safeMeasure
                ? safeMeasure.getBoundingClientRect().bottom
                : scrollRect.top;
            const sentinelTop = sentinel.getBoundingClientRect().top;
            const stuck = sentinelTop <= thresholdY + 0.5;
            setIsStuck(current => (current === stuck ? current : stuck));
            if (!stuck && sentinelTop > thresholdY + 40 * scale) {
                setStickyFloorHeight(current => (current === null ? current : null));
            }

            const monthNodes = section.querySelectorAll<HTMLElement>('[data-timeline-month]');
            if (monthNodes.length === 0) {
                setActiveScrollMonth(current => (current === '' ? current : ''));
                return;
            }
            const firstMonth = monthNodes[0].dataset.timelineMonth || '';
            if (!stuck) {
                setActiveScrollMonth(current => (current === firstMonth ? current : firstMonth));
                return;
            }
            const pinnedBarEl = stickyHost?.querySelector('.student-detail-timeline-pinned-bar');
            const readingLineY = pinnedBarEl
                ? pinnedBarEl.getBoundingClientRect().bottom + 10 * scale
                : thresholdY + 12 * scale;

            let nextMonth = firstMonth;
            for (const node of monthNodes) {
                const key = node.dataset.timelineMonth;
                if (!key) continue;
                if (node.getBoundingClientRect().top <= readingLineY) {
                    nextMonth = key;
                } else {
                    break;
                }
            }
            setActiveScrollMonth(current => (current === nextMonth ? current : nextMonth));
        };

        updateStickyAndMonth();
        const frameId = window.requestAnimationFrame(updateStickyAndMonth);
        scrollRoot.addEventListener('scroll', updateStickyAndMonth, { passive: true });
        const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateStickyAndMonth) : null;
        resizeObserver?.observe(scrollRoot);

        return () => {
            window.cancelAnimationFrame(frameId);
            scrollRoot.removeEventListener('scroll', updateStickyAndMonth);
            resizeObserver?.disconnect();
        };
    }, [filteredItems.length, monthGroupSignature, stickyHost, totalTermCount, typeOptions.length]);

    const showPinnedBar = isStuck && totalTermCount > 0 && Boolean(stickyHost);

    useEffect(() => {
        onStickyChange?.(showPinnedBar);
        return () => onStickyChange?.(false);
    }, [onStickyChange, showPinnedBar]);

    // 滑动到底部自动续载下一批动态
    useEffect(() => {
        const sentinel = loadMoreSentinelRef.current;
        if (!sentinel || !hasMore || typeof IntersectionObserver === 'undefined') return;
        const scrollRoot = sentinel.closest('[data-view-scroll-root]');
        const observer = new IntersectionObserver(entries => {
            if (entries.some(entry => entry.isIntersecting)) {
                setVisibleCount(count => Math.min(filteredItems.length, count + LOAD_MORE_STEP));
            }
        }, { root: scrollRoot instanceof Element ? scrollRoot : null, rootMargin: '120px 0px', threshold: 0.01 });
        observer.observe(sentinel);
        return () => observer.disconnect();
    }, [filteredItems.length, hasMore]);

    const activeAuthorLabel = useMemo(() => {
        if (effectiveFilter.authorId === 'all') return '';
        const allAuthors = [...filterSummary.schoolTeachers, ...filterSummary.familyMembers];
        return allAuthors.find(author => author.id === effectiveFilter.authorId)?.name ?? '';
    }, [effectiveFilter.authorId, filterSummary.familyMembers, filterSummary.schoolTeachers]);

    const activeChips = useMemo(() => {
        const chips: Array<{ key: string; label: string; onClear: () => void }> = [];
        if (activeAuthorLabel) {
            chips.push({
                key: 'author',
                label: activeAuthorLabel,
                onClear: () => applyTimelineFilter(current => ({ ...current, authorId: 'all' })),
            });
        }
        if (effectiveFilter.result === 'praise') {
            chips.push({
                key: 'result',
                label: '表扬',
                onClear: () => applyTimelineFilter(current => ({ ...current, result: 'all' })),
            });
        } else if (effectiveFilter.result === 'improve') {
            chips.push({
                key: 'result',
                label: '待改进',
                onClear: () => applyTimelineFilter(current => ({ ...current, result: 'all' })),
            });
        }
        if (effectiveFilter.indicatorPath.length > 0) {
            chips.push({
                key: 'indicator',
                label: effectiveFilter.indicatorPath[effectiveFilter.indicatorPath.length - 1],
                onClear: () => applyTimelineFilter(current => ({ ...current, indicatorPath: [] })),
            });
        }
        return chips;
    }, [activeAuthorLabel, applyTimelineFilter, effectiveFilter.indicatorPath, effectiveFilter.result]);

    const handleTypeSelect = (nextType: TimelineTypeFilter) => {
        applyTimelineFilter(current => {
            if (nextType === 'all') {
                return {
                    ...DEFAULT_TIMELINE_FILTER,
                    time: current.time,
                };
            }
            if (nextType === 'family') {
                return {
                    type: 'family',
                    time: current.time,
                    result: 'all',
                    authorId: current.authorId.startsWith('family:') ? current.authorId : 'all',
                    indicatorPath: [],
                };
            }
            if (nextType === 'milestone') {
                return { type: 'milestone', time: current.time, result: 'all', authorId: 'all', indicatorPath: [] };
            }
            return {
                ...current,
                type: 'school',
                authorId: current.authorId.startsWith('family:') ? 'all' : current.authorId,
            };
        });
    };

    const openImagePreview = (images: string[], index: number) => setPreview({ images, index });

    const renderTimeTrigger = () => (
        <button
            type="button"
            className={`student-detail-timeline-time-trigger ${isTimeFiltered ? 'is-filtered' : ''}`}
            aria-haspopup="dialog"
            aria-label={isTimeFiltered ? `按时间筛选动态，当前已选${leftTimeLabel}` : `当前浏览${leftTimeLabel}，点击选择时间`}
            onClick={() => setShowTimeSheet(true)}
        >
            <span>{leftTimeLabel}</span>
            <ChevronDown size={14} strokeWidth={2.3} className="student-detail-timeline-time-caret" aria-hidden="true" />
        </button>
    );

    const renderFilterTrigger = () => (
        <button
            type="button"
            className={`student-detail-timeline-filter-trigger ${deepFilterCount > 0 ? 'has-active' : ''}`}
            aria-haspopup="dialog"
            aria-label={deepFilterCount > 0 ? `筛选动态，已选 ${deepFilterCount} 项条件` : '筛选动态'}
            onClick={() => setShowFilterSheet(true)}
        >
            <SlidersHorizontal size={13} strokeWidth={2.2} aria-hidden="true" />
            <span>筛选</span>
        </button>
    );

    const renderTypePills = () => (
        typeOptions.map(option => {
            const isActive = effectiveFilter.type === option.key;
            const count = option.key === 'school'
                ? typeCounts.school
                : option.key === 'family'
                    ? typeCounts.family
                    : undefined;
            return (
                <button
                    key={option.key}
                    type="button"
                    className="student-detail-timeline-filter"
                    aria-pressed={isActive}
                    aria-label={count !== undefined ? `${option.label} ${count} 条` : option.label}
                    onClick={() => handleTypeSelect(option.key)}
                >
                    <span className="student-detail-timeline-filter-pill">
                        {option.key === 'milestone' && (
                            <Sparkles size={11} strokeWidth={2.2} aria-hidden="true" />
                        )}
                        <span>{option.label}</span>
                        {count !== undefined && (
                            <span className="student-detail-timeline-filter-count" aria-hidden="true">
                                {count}
                            </span>
                        )}
                    </span>
                </button>
            );
        })
    );

    const renderActiveChips = (className: string) => (
        <div className={className} aria-label="已选筛选条件">
            {activeChips.map(chip => (
                <button
                    key={chip.key}
                    type="button"
                    className="student-detail-timeline-chip"
                    aria-label={`移除筛选条件 ${chip.label}`}
                    onClick={chip.onClear}
                >
                    <span>{chip.label}</span>
                    <X size={11} strokeWidth={2.4} aria-hidden="true" />
                </button>
            ))}
        </div>
    );

    const pinnedBar = showPinnedBar && stickyHost ? createPortal(
        <div className="student-detail-timeline-pinned-bar" role="region" aria-label="动态筛选栏">
            <div className="student-detail-timeline-pinned-nav">
                {onBack && (
                    <button
                        type="button"
                        className="student-detail-timeline-pinned-back"
                        aria-label="返回"
                        onClick={onBack}
                    >
                        <ChevronLeft size={20} strokeWidth={2.2} aria-hidden="true" />
                    </button>
                )}
                <span className="student-detail-timeline-pinned-name">
                    {studentName || '动态'}
                </span>
            </div>
            {typeOptions.length > 0 && (
                <div className="student-detail-timeline-pinned-pills-row">
                    <div className="student-detail-timeline-pinned-pills" role="group" aria-label="按类型筛选动态">
                        {renderTypePills()}
                    </div>
                </div>
            )}
            <div className="student-detail-timeline-pinned-toolbar">
                {renderTimeTrigger()}
                {renderFilterTrigger()}
            </div>
            {activeChips.length > 0 && renderActiveChips('student-detail-timeline-pinned-chips')}
        </div>,
        stickyHost,
    ) : null;

    return (
        <section
            ref={sectionRef}
            className="student-detail-timeline"
            aria-labelledby="student-detail-timeline-title"
            style={stickyFloorHeight ? { minHeight: `${stickyFloorHeight}px` } : undefined}
        >
            {pinnedBar}

            {preview && (
                <ImagePreview
                    portalRootId="teacher-mobile-overlay-root"
                    images={preview.images}
                    initialIndex={preview.index}
                    label="动态图片"
                    topInset="max(var(--mini-program-status-bar-height, 0px), env(safe-area-inset-top, 0px))"
                    onClose={() => setPreview(null)}
                />
            )}

            <div className={`student-detail-timeline-head ${totalTermCount > 0 ? 'has-toolbar' : ''}`}>
                <div className="student-detail-timeline-controls">
                    <div className="student-detail-timeline-title-wrap">
                        <h2 id="student-detail-timeline-title" className="student-detail-timeline-title">动态</h2>
                    </div>
                </div>

                {totalTermCount > 0 && (
                    <>
                        <div ref={stickySentinelRef} className="student-detail-timeline-sticky-sentinel" aria-hidden="true" />
                        {typeOptions.length > 0 && (
                            <div className="student-detail-timeline-filters" role="group" aria-label="按类型筛选动态">
                                {renderTypePills()}
                            </div>
                        )}
                        <div className="student-detail-timeline-toolbar">
                            {renderTimeTrigger()}
                            {renderFilterTrigger()}
                        </div>
                    </>
                )}

                {activeChips.length > 0 && renderActiveChips('student-detail-timeline-chips')}
            </div>

            {visibleItems.length > 0 ? (
                <>
                    <div className="student-detail-timeline-months">
                        {monthGroups.map((group, groupIndex) => {
                            const showMonthHeader = groupIndex > 0
                                || effectiveFilter.time === 'this_week'
                                || effectiveFilter.time.startsWith('range:');
                            return (
                                <section
                                    key={group.monthKey}
                                    data-timeline-month={group.monthKey}
                                    data-current-month={group.monthKey === today.slice(0, 7) || undefined}
                                    className="student-detail-timeline-month-group"
                                    aria-label={`${group.label}动态`}
                                >
                                    {showMonthHeader && (
                                        <div className="student-detail-timeline-month-header">
                                            <h3 className="student-detail-timeline-month-label">{group.label}</h3>
                                            <span className="student-detail-timeline-month-count">{group.totalCount}条</span>
                                        </div>
                                    )}

                                    <ul className="student-detail-timeline-spine">
                                        {group.items.map(item => {
                                            const day = item.date.slice(8, 10);
                                            const weekday = weekdayLabel(item.date);
                                            const fullDateLabel = `${Number(item.date.slice(5, 7))}月${day}日`;

                                            const renderDateRailTop = () => (
                                                <time className="student-detail-timeline-date" dateTime={item.date}>
                                                    <span className="sr-only">{fullDateLabel}</span>
                                                    <strong aria-hidden="true">{day}</strong>
                                                    {weekday && <span aria-hidden="true">{weekday}</span>}
                                                </time>
                                            );

                                            if (item.kind === 'milestone') {
                                                const { milestone } = item;
                                                const timeLabel = extractTimeLabel(undefined, milestone.time);
                                                return (
                                                    <li key={item.id} className="student-detail-timeline-item">
                                                        <div className="student-detail-timeline-rail">
                                                            {renderDateRailTop()}
                                                            <span className="student-detail-timeline-node is-milestone" aria-hidden="true">
                                                                <Sparkles size={9} strokeWidth={2.4} />
                                                            </span>
                                                            <span className="student-detail-timeline-line" aria-hidden="true" />
                                                        </div>
                                                        <div className="student-detail-timeline-body">
                                                            <article className="student-detail-timeline-card is-milestone">
                                                                <div className="student-detail-timeline-entry-head">
                                                                    <span className="student-detail-timeline-milestone-tag">
                                                                        <Sparkles size={11} strokeWidth={2.2} aria-hidden="true" />
                                                                        {milestone.badge || '重要里程碑'}
                                                                    </span>
                                                                    {milestone.onOpen && (
                                                                        <button
                                                                            type="button"
                                                                            className="student-detail-timeline-milestone-link"
                                                                            onClick={milestone.onOpen}
                                                                        >
                                                                            查看 <ChevronRight size={12} aria-hidden="true" />
                                                                        </button>
                                                                    )}
                                                                </div>
                                                                <h4 className="student-detail-timeline-milestone-title">{milestone.title}</h4>
                                                                <p className="student-detail-timeline-text">{milestone.description}</p>
                                                                {renderAdaptiveGallery(milestone.images, '里程碑图片', openImagePreview)}
                                                                {(milestone.author || timeLabel) && (
                                                                    <div className="student-detail-timeline-foot">
                                                                        <span>{[milestone.author, timeLabel].filter(Boolean).join(' · ')}</span>
                                                                    </div>
                                                                )}
                                                            </article>
                                                        </div>
                                                    </li>
                                                );
                                            }

                                            const { record } = item;
                                            const isFamily = item.source === 'family';
                                            const scoreDelta = Number.isFinite(record.scoreChange) ? record.scoreChange : 0;
                                            const isNegative = !isFamily && isImproveRecord(record);
                                            const nodeTone = isFamily ? 'is-family' : isNegative ? 'is-negative' : 'is-positive';
                                            const timeLabel = extractTimeLabel(record.timestamp);
                                            const authorLabel = isFamily
                                                ? getFamilyIdentityLabel(record)
                                                : getSchoolAuthorName(record);
                                            const indicatorScores = !isFamily
                                                ? getStudentEvaluationIndicatorScores(record)
                                                    .map(score => ({
                                                        ...score,
                                                        indicatorPath: normalizeRecordIndicatorPath(score.indicatorPath, indicators),
                                                    }))
                                                    .filter(score => score.indicatorPath.length > 0)
                                                : [];
                                            const hasUnassignedScore = !isFamily && indicatorScores.length === 0 && scoreDelta !== 0;
                                            const IndicatorRow = indicatorScores.length === 1 ? 'button' : 'div';
                                            const recordText = record.description || record.aiComment;
                                            const recordTags = RECORD_TAGS_FEATURE_ENABLED && !isFamily ? resolveRecordTags(record.tagIds, schoolTags) : [];

                                            return (
                                                <li key={record.id} className="student-detail-timeline-item">
                                                    <div className="student-detail-timeline-rail">
                                                        {renderDateRailTop()}
                                                        <span className={`student-detail-timeline-node ${nodeTone}`} aria-hidden="true" />
                                                        <span className="student-detail-timeline-line" aria-hidden="true" />
                                                    </div>
                                                    <div className="student-detail-timeline-body">
                                                        <article className="student-detail-timeline-card is-entry">
                                                            <button
                                                                type="button"
                                                                className="student-detail-timeline-trigger"
                                                                aria-label={`查看${authorLabel}${fullDateLabel}的${isFamily ? '家庭记录' : '评价'}详情`}
                                                                onClick={() => onOpenRecord(record)}
                                                            >
                                                                <span className="student-detail-timeline-entry-head">
                                                                    <span className="student-detail-timeline-author-group">
                                                                        <span className="student-detail-timeline-author">{authorLabel}</span>
                                                                        {timeLabel && (
                                                                            <span className="student-detail-timeline-time">{timeLabel}</span>
                                                                        )}
                                                                    </span>
                                                                    {isFamily ? (
                                                                        <span className="student-detail-timeline-family-pill">家庭</span>
                                                                    ) : hasUnassignedScore ? (
                                                                        <span
                                                                            className={`student-detail-timeline-score ${scoreDelta > 0 ? 'is-positive' : 'is-negative'}`}
                                                                            aria-label={`${scoreDelta > 0 ? '加' : '扣'}${Math.abs(scoreDelta)}分`}
                                                                        >
                                                                            {formatTimelineDelta(scoreDelta)}
                                                                        </span>
                                                                    ) : null}
                                                                </span>
                                                                {recordText && (
                                                                    <span className="student-detail-timeline-text">{recordText}</span>
                                                                )}
                                                            </button>

                                                            {renderAdaptiveGallery(
                                                                record.images,
                                                                isFamily ? '家庭记录图片' : '评价图片',
                                                                openImagePreview,
                                                            )}

                                                            {recordTags.length > 0 && (
                                                                <RecordTagBadgeList tags={recordTags} size="xs" className="mt-2" />
                                                            )}

                                                            {indicatorScores.length > 0 && (
                                                                <div className="student-detail-timeline-paths">
                                                                    {indicatorScores.map(({ indicatorPath, scoreChange }) => {
                                                                        const matched = effectiveFilter.indicatorPath.length > 0
                                                                            && matchesTimelineIndicatorPath(indicatorPath, effectiveFilter.indicatorPath, indicators);
                                                                        const hasScore = Number.isFinite(scoreChange) && scoreChange !== 0;
                                                                        const interaction = IndicatorRow === 'button'
                                                                            ? { type: 'button' as const, onClick: () => onOpenRecord(record) }
                                                                            : {};
                                                                        return (
                                                                            <IndicatorRow
                                                                                key={indicatorPath.join('/')}
                                                                                className={`student-detail-timeline-path${matched ? ' is-matched' : ''}`}
                                                                                {...interaction}
                                                                            >
                                                                                <span className="student-detail-timeline-path-text">
                                                                                    {indicatorPath.map((segment, index) => (
                                                                                        <React.Fragment key={index}>
                                                                                            {index > 0 && <span className="student-detail-timeline-path-sep"> / </span>}
                                                                                            {segment}
                                                                                        </React.Fragment>
                                                                                    ))}
                                                                                </span>
                                                                                {hasScore && (
                                                                                    <span className={`student-detail-timeline-score ${scoreChange > 0 ? 'is-positive' : 'is-negative'}`}>
                                                                                        {formatTimelineDelta(scoreChange)}
                                                                                        <span className="sr-only">分</span>
                                                                                    </span>
                                                                                )}
                                                                            </IndicatorRow>
                                                                        );
                                                                    })}
                                                                </div>
                                                            )}
                                                        </article>
                                                    </div>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                </section>
                            );
                        })}
                    </div>

                    <div ref={loadMoreSentinelRef} className="student-detail-timeline-footer">
                        {hasMore ? (
                            <button
                                type="button"
                                className="student-detail-timeline-load-more"
                                onClick={() => setVisibleCount(count => Math.min(filteredItems.length, count + LOAD_MORE_STEP))}
                            >
                                加载更多（剩余 {remainingCount} 条）
                            </button>
                        ) : (
                            <span className="student-detail-timeline-end">
                                已显示{termLabel}全部 {filteredItems.length} 条动态
                            </span>
                        )}
                    </div>
                </>
            ) : (
                <div className="student-detail-timeline-empty-wrap">
                    <p className="student-detail-timeline-empty">
                        {hasAnyFilter
                            ? '没有符合当前筛选条件的动态'
                            : `${termLabel}暂无评价动态`}
                    </p>
                    {hasAnyFilter && (
                        <button
                            type="button"
                            className="student-detail-timeline-reset-btn"
                            onClick={() => applyTimelineFilter(DEFAULT_TIMELINE_FILTER)}
                        >
                            清除筛选
                        </button>
                    )}
                </div>
            )}

            <MobileDatePickerSheet
                open={showTimeSheet}
                mode="range"
                shape="subtle"
                title="选择时间"
                sheetClassName="tm-gold-sheet"
                value={datePickerValue}
                defaultSelectionMode={datePickerDefaultMode}
                min={term.startDate}
                max={termMaxDate}
                currentTerm={{ start: term.startDate, end: termMaxDate }}
                presets={datePickerPresets}
                quickResetAction={isTimeFiltered ? {
                    label: termLabel,
                    onClick: () => applyTimelineFilter(current => ({ ...current, time: 'all' })),
                } : undefined}
                onConfirm={handleDateRangeConfirm}
                onClose={() => setShowTimeSheet(false)}
            />

            <StudentDetailTimelineFilterSheet
                open={showFilterSheet}
                value={effectiveFilter}
                records={termRecords}
                indicators={indicators}
                weekRange={weekRange}
                summary={filterSummary}
                onApply={applyTimelineFilter}
                onClose={() => setShowFilterSheet(false)}
            />
        </section>
    );
}
