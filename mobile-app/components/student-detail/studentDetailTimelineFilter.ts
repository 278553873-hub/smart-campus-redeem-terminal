import type { TeacherIndicatorLevelOne } from '../../data/teacherIndicatorCatalog';
import { getStudentEvaluationIndicatorScores, isNegativeStudentEvaluation, type StudentEvaluationRecord } from '../../views/student-evaluation/types.ts';
import type { StudentTermOption } from './StudentTermSelector';

export type TimelineTypeFilter = 'all' | 'school' | 'family' | 'milestone';
export type TimelineResultFilter = 'all' | 'praise' | 'improve';
export type TimelineTimeFilter =
    | 'all'
    | 'this_week'
    | `month:${string}`
    | `range:${string}:${string}`;

export interface StudentTimelineFilterState {
    type: TimelineTypeFilter;
    time: TimelineTimeFilter;
    result: TimelineResultFilter;
    authorId: string;
    indicatorPath: string[];
    tagId?: string;
}

export interface TimelineTimeRange {
    startDate: string;
    endDate: string;
}

export interface TimelineTimeOption {
    value: TimelineTimeFilter;
    label: string;
    count: number;
}

export interface TimelineAuthorOption {
    id: string;
    name: string;
    count: number;
    source: 'school' | 'family';
}

export interface TimelineIndicatorOption {
    label: string;
    count: number;
    children: TimelineIndicatorOption[];
}

export interface TimelineFilterSummary {
    schoolCount: number;
    familyCount: number;
    schoolTeachers: TimelineAuthorOption[];
    familyMembers: TimelineAuthorOption[];
    indicatorTree: TimelineIndicatorOption[];
}

export interface SchoolResultCounts {
    all: number;
    praise: number;
    improve: number;
}

export const DEFAULT_TIMELINE_FILTER: StudentTimelineFilterState = {
    type: 'all',
    time: 'all',
    result: 'all',
    authorId: 'all',
    indicatorPath: [],
    tagId: 'all',
};

const chinaDateFormatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
});

export const getTodayChinaDate = (now = new Date()): string => chinaDateFormatter.format(now);

const shiftIsoDate = (isoDate: string, days: number): string => {
    const ms = Date.parse(`${isoDate}T00:00:00Z`);
    if (Number.isNaN(ms)) return isoDate;
    return new Date(ms + days * 86_400_000).toISOString().slice(0, 10);
};

export const getRecordDate = (record: Pick<StudentEvaluationRecord, 'evaluation_date' | 'timestamp'>): string => (
    record.evaluation_date?.slice(0, 10) || record.timestamp?.slice(0, 10) || ''
);

/**
 * 计算当前学期的“本周”（周一至周日，裁剪在学期起止范围内）；
 * 往期学期不展示“本周”，返回 null。
 */
export const resolveTimelineWeekRange = (
    term?: Pick<StudentTermOption, 'startDate' | 'endDate' | 'isCurrent'>,
    today: string = getTodayChinaDate(),
): TimelineTimeRange | null => {
    if (!term || !term.isCurrent) return null;
    if (today < term.startDate || today > term.endDate) return null;
    const ms = Date.parse(`${today}T00:00:00Z`);
    if (Number.isNaN(ms)) return null;
    const dayOfWeek = new Date(ms).getUTCDay(); // 0=周日, 1=周一..6=周六
    const offsetToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = shiftIsoDate(today, offsetToMonday);
    const sunday = shiftIsoDate(monday, 6);
    const startDate = monday < term.startDate ? term.startDate : monday;
    const endDate = sunday > term.endDate ? term.endDate : sunday;
    if (startDate > endDate) return null;
    return { startDate, endDate };
};

export const parseTimelineRangeFilter = (
    timeFilter: TimelineTimeFilter,
): TimelineTimeRange | null => {
    if (!timeFilter.startsWith('range:')) return null;
    const [, startDate, endDate] = timeFilter.split(':');
    if (!startDate || !endDate) return null;
    return { startDate, endDate };
};

export const matchesTimeFilter = (
    date: string,
    timeFilter: TimelineTimeFilter,
    weekRange: TimelineTimeRange | null = null,
): boolean => {
    if (timeFilter === 'all') return true;
    if (timeFilter === 'this_week') {
        return Boolean(weekRange && date >= weekRange.startDate && date <= weekRange.endDate);
    }
    if (timeFilter.startsWith('month:')) {
        return date.slice(0, 7) === timeFilter.slice(6);
    }
    const customRange = parseTimelineRangeFilter(timeFilter);
    if (customRange) {
        return Boolean(date && date >= customRange.startDate && date <= customRange.endDate);
    }
    return true;
};

export const formatTimelineMonthHeading = (monthKey: string, includeYear: boolean): string => {
    const year = monthKey.slice(0, 4);
    const monthNum = Number(monthKey.slice(5, 7));
    if (!Number.isFinite(monthNum) || monthNum < 1 || monthNum > 12) return monthKey;
    return includeYear ? `${year}年${monthNum}月` : `${monthNum}月`;
};

const formatCompactMonthDay = (isoDate: string): string => {
    const month = Number(isoDate.slice(5, 7));
    const day = Number(isoDate.slice(8, 10));
    if (!Number.isFinite(month) || !Number.isFinite(day)) return isoDate;
    return `${month}月${day}日`;
};

export const formatTimelineRangeLabel = (startDate: string, endDate: string): string => {
    if (!startDate || !endDate) return '';
    if (startDate === endDate) return formatCompactMonthDay(startDate);
    if (startDate.slice(0, 4) === endDate.slice(0, 4)) {
        return `${formatCompactMonthDay(startDate)}–${formatCompactMonthDay(endDate)}`;
    }
    return `${startDate.replaceAll('-', '/')}–${endDate.replaceAll('-', '/')}`;
};

export const formatTimelineTimeChipLabel = (
    timeFilter: TimelineTimeFilter,
    includeYear: boolean,
): string => {
    if (timeFilter === 'all') return '';
    if (timeFilter === 'this_week') return '本周';
    if (timeFilter.startsWith('month:')) {
        return formatTimelineMonthHeading(timeFilter.slice(6), includeYear);
    }
    const customRange = parseTimelineRangeFilter(timeFilter);
    if (customRange) {
        return formatTimelineRangeLabel(customRange.startDate, customRange.endDate);
    }
    return '';
};

export const getFamilyIdentityLabel = (record: StudentEvaluationRecord): string => {
    const raw = (record.guardianRelation || record.teacherName || '家长').trim();
    return raw || '家长';
};

export const getSchoolAuthorId = (record: StudentEvaluationRecord): string => (
    `school:${record.teacherId || record.teacherName || 'teacher'}`
);

export const getSchoolAuthorName = (record: StudentEvaluationRecord): string => (
    record.teacherName?.trim() || '姓名未记录'
);

export const getFamilyAuthorId = (record: StudentEvaluationRecord): string => (
    `family:${getFamilyIdentityLabel(record)}`
);

export const isImproveRecord = isNegativeStudentEvaluation;

const buildLegacyLevelOneMap = (
    catalogLevels: readonly TeacherIndicatorLevelOne[],
): Map<string, string> => {
    const map = new Map<string, string>();
    catalogLevels.forEach(levelOne => {
        map.set(levelOne.name, levelOne.name);
        if (levelOne.legacyName) {
            map.set(levelOne.legacyName, levelOne.name);
        }
    });
    return map;
};

export const normalizeRecordIndicatorPath = (
    rawPath: readonly string[],
    catalogLevels: readonly TeacherIndicatorLevelOne[] = [],
): string[] => {
    const cleaned = rawPath.map(segment => segment.trim()).filter(Boolean).slice(0, 3);
    if (cleaned.length === 0) return [];
    const legacyMap = buildLegacyLevelOneMap(catalogLevels);
    const normalizedFirst = legacyMap.get(cleaned[0]) ?? cleaned[0];
    return [normalizedFirst, ...cleaned.slice(1)];
};

export const matchesTimelineIndicatorPath = (
    indicatorPath: readonly string[],
    filterPath: readonly string[],
    catalogLevels: readonly TeacherIndicatorLevelOne[] = [],
): boolean => {
    const normalizedPath = normalizeRecordIndicatorPath(indicatorPath, catalogLevels);
    const normalizedFilter = normalizeRecordIndicatorPath(filterPath, catalogLevels);
    return normalizedFilter.every((segment, index) => normalizedPath[index] === segment);
};

export const matchesRecordFilter = (
    record: StudentEvaluationRecord,
    filter: StudentTimelineFilterState,
    catalogLevels: readonly TeacherIndicatorLevelOne[] = [],
    weekRange: TimelineTimeRange | null = null,
): boolean => {
    const isFamily = record.source === 'parent';
    if (filter.type === 'school' && isFamily) return false;
    if (filter.type === 'family' && !isFamily) return false;
    if (filter.type === 'milestone') return false;

    if (filter.time !== 'all') {
        const recordDate = getRecordDate(record);
        if (!matchesTimeFilter(recordDate, filter.time, weekRange)) return false;
    }

    if (filter.authorId !== 'all') {
        if (filter.authorId.startsWith('school:')) {
            if (isFamily || getSchoolAuthorId(record) !== filter.authorId) return false;
        } else if (filter.authorId.startsWith('family:')) {
            if (!isFamily || getFamilyAuthorId(record) !== filter.authorId) return false;
        }
    }

    if (filter.result !== 'all') {
        if (isFamily) return false;
        const improve = isImproveRecord(record);
        if (filter.result === 'improve' && !improve) return false;
        if (filter.result === 'praise' && improve) return false;
    }

    if (filter.tagId && filter.tagId !== 'all') {
        if (isFamily) return false;
        if (!(record.tagIds ?? []).includes(filter.tagId)) return false;
    }

    if (filter.indicatorPath.length > 0) {
        if (isFamily) return false;
        return getStudentEvaluationIndicatorScores(record).some(({ indicatorPath }) =>
            matchesTimelineIndicatorPath(indicatorPath, filter.indicatorPath, catalogLevels),
        );
    }

    return true;
};

export const matchesMilestoneFilter = (
    filter: StudentTimelineFilterState,
    milestoneDate?: string,
    weekRange: TimelineTimeRange | null = null,
): boolean => {
    if (filter.type !== 'all' && filter.type !== 'milestone') return false;
    if (filter.result !== 'all') return false;
    if (filter.authorId !== 'all') return false;
    if (filter.tagId && filter.tagId !== 'all') return false;
    if (filter.indicatorPath.length > 0) return false;
    if (filter.time !== 'all' && milestoneDate && !matchesTimeFilter(milestoneDate, filter.time, weekRange)) {
        return false;
    }
    return true;
};

export const countDeepFilters = (filter: StudentTimelineFilterState): number => {
    let total = 0;
    if (filter.result !== 'all') total += 1;
    if (filter.authorId !== 'all') total += 1;
    if (filter.tagId && filter.tagId !== 'all') total += 1;
    if (filter.indicatorPath.length > 0) total += 1;
    return total;
};

/**
 * 生成当前学期内的全局时间筛选项（全部 + 本周（若有）+ 本学期全部有动态的月份倒序）：
 * - 月份集合取自整个学期全部来源（学校 + 家庭 + 里程碑），确保切换学校或家庭时均可选择任意有效月份；
 * - 每项条数按当前可见来源类型（all / school / family / milestone）精确统计。
 */
export const buildGlobalTimelineTimeOptions = (
    records: readonly StudentEvaluationRecord[],
    milestoneDates: readonly string[],
    activeType: TimelineTypeFilter,
    term: Pick<StudentTermOption, 'isCurrent'>,
    weekRange: TimelineTimeRange | null = null,
): TimelineTimeOption[] => {
    const allMonthKeys = new Set<string>();
    let globalWeekCount = 0;

    const inspectGlobalDate = (date: string) => {
        if (!date || date.length < 7) return;
        allMonthKeys.add(date.slice(0, 7));
        if (weekRange && date >= weekRange.startDate && date <= weekRange.endDate) {
            globalWeekCount += 1;
        }
    };

    records.forEach(record => inspectGlobalDate(getRecordDate(record)));
    milestoneDates.forEach(inspectGlobalDate);

    const activeDates: string[] = [];
    if (activeType === 'all' || activeType === 'school') {
        records.forEach(record => {
            if (record.source !== 'parent') activeDates.push(getRecordDate(record));
        });
    }
    if (activeType === 'all' || activeType === 'family') {
        records.forEach(record => {
            if (record.source === 'parent') activeDates.push(getRecordDate(record));
        });
    }
    if (activeType === 'all' || activeType === 'milestone') {
        milestoneDates.forEach(date => activeDates.push(date));
    }

    let activeWeekCount = 0;
    const activeMonthCounts = new Map<string, number>();
    activeDates.forEach(date => {
        if (!date || date.length < 7) return;
        const monthKey = date.slice(0, 7);
        activeMonthCounts.set(monthKey, (activeMonthCounts.get(monthKey) ?? 0) + 1);
        if (weekRange && date >= weekRange.startDate && date <= weekRange.endDate) {
            activeWeekCount += 1;
        }
    });

    const options: TimelineTimeOption[] = [
        {
            value: 'all',
            label: term.isCurrent ? '全部（本学期）' : '全部（该学期）',
            count: activeDates.length,
        },
    ];

    if (term.isCurrent && globalWeekCount > 0) {
        options.push({
            value: 'this_week',
            label: '本周',
            count: activeWeekCount,
        });
    }

    Array.from(allMonthKeys)
        .sort((left, right) => right.localeCompare(left))
        .forEach(monthKey => {
            options.push({
                value: `month:${monthKey}`,
                label: formatTimelineMonthHeading(monthKey, true),
                count: activeMonthCounts.get(monthKey) ?? 0,
            });
        });

    return options;
};

/**
 * 生成当前筛选域（学校 / 家庭）在所选学期内的有效时间胶囊（兼容保留）。
 */
export const buildTimelineTimeOptions = (
    records: readonly StudentEvaluationRecord[],
    domain: 'school' | 'family',
    weekRange: TimelineTimeRange | null = null,
): TimelineTimeOption[] => {
    const domainRecords = records.filter(record => (
        domain === 'family' ? record.source === 'parent' : record.source !== 'parent'
    ));
    if (domainRecords.length === 0) return [];

    let weekCount = 0;
    const monthCounts = new Map<string, number>();
    const years = new Set<string>();

    domainRecords.forEach(record => {
        const date = getRecordDate(record);
        if (!date || date.length < 7) return;
        const monthKey = date.slice(0, 7);
        years.add(date.slice(0, 4));
        monthCounts.set(monthKey, (monthCounts.get(monthKey) ?? 0) + 1);
        if (weekRange && date >= weekRange.startDate && date <= weekRange.endDate) {
            weekCount += 1;
        }
    });

    const includeYear = years.size > 1;
    const options: TimelineTimeOption[] = [
        { value: 'all', label: '全部', count: domainRecords.length },
    ];

    if (weekCount > 0) {
        options.push({ value: 'this_week', label: '本周', count: weekCount });
    }

    Array.from(monthCounts.entries())
        .sort(([left], [right]) => right.localeCompare(left))
        .forEach(([monthKey, count]) => {
            options.push({
                value: `month:${monthKey}`,
                label: formatTimelineMonthHeading(monthKey, includeYear),
                count,
            });
        });

    return options;
};

export const buildScopedAuthors = (
    records: readonly StudentEvaluationRecord[],
    domain: 'school' | 'family',
    timeFilter: TimelineTimeFilter,
    weekRange: TimelineTimeRange | null = null,
): { total: number; authors: TimelineAuthorOption[] } => {
    const map = new Map<string, TimelineAuthorOption>();
    let total = 0;

    records.forEach(record => {
        const isFamily = record.source === 'parent';
        if (domain === 'family' ? !isFamily : isFamily) return;
        if (timeFilter !== 'all' && !matchesTimeFilter(getRecordDate(record), timeFilter, weekRange)) return;

        total += 1;
        if (domain === 'family') {
            const id = getFamilyAuthorId(record);
            const name = getFamilyIdentityLabel(record);
            const existing = map.get(id);
            map.set(id, { id, name, source: 'family', count: (existing?.count ?? 0) + 1 });
        } else {
            const id = getSchoolAuthorId(record);
            const name = getSchoolAuthorName(record);
            const existing = map.get(id);
            map.set(id, { id, name, source: 'school', count: (existing?.count ?? 0) + 1 });
        }
    });

    const authors = Array.from(map.values()).sort(
        (left, right) => right.count - left.count || left.name.localeCompare(right.name, 'zh-CN'),
    );

    return { total, authors };
};

interface MutableIndicatorNode {
    label: string;
    count: number;
    children: Map<string, MutableIndicatorNode>;
}

/**
 * 基于学校真实学生评价指标目录构建三级指标树，并叠加当前筛选范围内的记录计数：
 * - 严格保留学校配置的一、二、三级顺序（兼容旧版五育名称向新一级名称的归并）；
 * - 历史记录中若存在已调整的旧二/三级路径，自动保留在对应一级末尾以防历史数据漏筛；
 * - 过滤当前范围内 0 条无数据项，保持筛选面板精简有效。
 */
export const buildCatalogIndicatorTree = (
    records: readonly StudentEvaluationRecord[],
    catalogLevels: readonly TeacherIndicatorLevelOne[] = [],
): TimelineIndicatorOption[] => {
    const root = new Map<string, MutableIndicatorNode>();

    catalogLevels.forEach(levelOne => {
        const l1Node: MutableIndicatorNode = {
            label: levelOne.name,
            count: 0,
            children: new Map(),
        };
        levelOne.children.forEach(levelTwo => {
            const l2Node: MutableIndicatorNode = {
                label: levelTwo.name,
                count: 0,
                children: new Map(),
            };
            levelTwo.children.forEach(levelThree => {
                l2Node.children.set(levelThree.name, {
                    label: levelThree.name,
                    count: 0,
                    children: new Map(),
                });
            });
            l1Node.children.set(levelTwo.name, l2Node);
        });
        root.set(levelOne.name, l1Node);
    });

    records.forEach(record => {
        if (record.source === 'parent') return;
        const countedNodes = new Set<MutableIndicatorNode>();
        for (const { indicatorPath } of getStudentEvaluationIndicatorScores(record)) {
            let currentLevel = root;
            for (const label of normalizeRecordIndicatorPath(indicatorPath, catalogLevels)) {
                let node = currentLevel.get(label);
                if (!node) {
                    node = { label, count: 0, children: new Map() };
                    currentLevel.set(label, node);
                }
                countedNodes.add(node);
                currentLevel = node.children;
            }
        }
        countedNodes.forEach(node => { node.count += 1; });
    });

    const serialize = (map: Map<string, MutableIndicatorNode>): TimelineIndicatorOption[] => (
        Array.from(map.values())
            .filter(node => node.count > 0)
            .map(node => ({
                label: node.label,
                count: node.count,
                children: serialize(node.children),
            }))
    );

    return serialize(root);
};

export const buildSchoolResultCounts = (
    records: readonly StudentEvaluationRecord[],
    authorId: string,
    timeFilter: TimelineTimeFilter = 'all',
    weekRange: TimelineTimeRange | null = null,
): SchoolResultCounts => {
    let all = 0;
    let praise = 0;
    let improve = 0;
    const filterByTeacher = authorId !== 'all' && authorId.startsWith('school:');

    records.forEach(record => {
        if (record.source === 'parent') return;
        if (timeFilter !== 'all' && !matchesTimeFilter(getRecordDate(record), timeFilter, weekRange)) return;
        if (filterByTeacher && getSchoolAuthorId(record) !== authorId) return;
        all += 1;
        if (isImproveRecord(record)) {
            improve += 1;
        } else {
            praise += 1;
        }
    });

    return { all, praise, improve };
};

export const trimIndicatorPathToTree = (
    path: readonly string[],
    tree: readonly TimelineIndicatorOption[],
): string[] => {
    const valid: string[] = [];
    let currentNodes = tree;
    for (const segment of path) {
        const match = currentNodes.find(node => node.label === segment);
        if (!match) break;
        valid.push(segment);
        currentNodes = match.children;
    }
    return valid;
};

export const buildTimelineFilterSummary = (
    records: readonly StudentEvaluationRecord[],
    catalogLevels: readonly TeacherIndicatorLevelOne[] = [],
): TimelineFilterSummary => {
    const school = buildScopedAuthors(records, 'school', 'all');
    const family = buildScopedAuthors(records, 'family', 'all');

    return {
        schoolCount: school.total,
        familyCount: family.total,
        schoolTeachers: school.authors,
        familyMembers: family.authors,
        indicatorTree: buildCatalogIndicatorTree(records, catalogLevels),
    };
};
