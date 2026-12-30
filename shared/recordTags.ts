/**
 * 学校自定义记录标签（共用领域模型）
 *
 * 定位：轻量通用记录标签，仅承载基础信息与客观数据标记；
 * - 严禁 AI 自动打标，所有 tagIds 均须由教师手动勾选；
 * - 一条学生成长记录（子事件）支持多选标签；
 * - 停用标签不可新选，但历史已打标记录保持完整显示与筛选；
 * - 预留未来扩展：家校可见性可按标签控制“全量展示 / 仅展示指定标签记录”。
 */

/**
 * 全局记录标签功能总开关：
 * 当前标签功能整体延后待重新讨论，统一设为 false，隐藏全站相关页面的标签入口、筛选、展示与助理推荐问题；
 * 底层领域模型与存储逻辑保留，后续重新启用时仅需改回 true。
 */
export const RECORD_TAGS_FEATURE_ENABLED = false;

export type RecordTagColorKey = 'gold' | 'sky' | 'teal' | 'apricot' | 'violet';

export type RecordTagStatus = 'enabled' | 'disabled';

export interface SchoolRecordTag {
    id: string;
    name: string;
    color: RecordTagColorKey;
    status: RecordTagStatus;
    sortOrder: number;
}

export interface SchoolAssistantTagQuestions {
    headteacher: string[];
    principal: string[];
}

export interface SchoolRecordTagConfig {
    tags: SchoolRecordTag[];
    assistantSuggestedQuestions: SchoolAssistantTagQuestions;
    /** 未来演进预留：家校可见范围模式（一期暂不开启界面配置）。 */
    futureParentVisibilityMode?: 'all' | 'tagged_only';
    futureParentVisibleTagIds?: string[];
}

export interface RecordTagColorStyle {
    key: RecordTagColorKey;
    label: string;
    softBg: string;
    text: string;
    border: string;
    dot: string;
    activeBg: string;
    activeText: string;
}

/**
 * 严格遵循教师手机端「晨光晴金 + 晴空冷灰」双锚点对比度规范：
 * 浅底文字对比度 >= 4.7:1，选中实底避免亮金配白字。
 */
export const RECORD_TAG_COLOR_PALETTE: Record<RecordTagColorKey, RecordTagColorStyle> = {
    gold: {
        key: 'gold',
        label: '晨光金',
        softBg: '#FFF5C8',
        text: '#8A5100',
        border: 'rgba(158, 93, 0, 0.22)',
        dot: '#F2B807',
        activeBg: '#FFCE26',
        activeText: '#4A2B04',
    },
    sky: {
        key: 'sky',
        label: '晴空蓝',
        softBg: '#EDF5FF',
        text: '#145AB0',
        border: 'rgba(20, 90, 176, 0.20)',
        dot: '#176ED1',
        activeBg: '#176ED1',
        activeText: '#FFFFFF',
    },
    teal: {
        key: 'teal',
        label: '青岚翠',
        softBg: '#EBF8F5',
        text: '#0F6E5D',
        border: 'rgba(15, 110, 93, 0.20)',
        dot: '#12806C',
        activeBg: '#12806C',
        activeText: '#FFFFFF',
    },
    apricot: {
        key: 'apricot',
        label: '暖杏橙',
        softBg: '#FFF3E8',
        text: '#A84704',
        border: 'rgba(168, 71, 4, 0.20)',
        dot: '#E0751F',
        activeBg: '#BF5306',
        activeText: '#FFFFFF',
    },
    violet: {
        key: 'violet',
        label: '丁香紫',
        softBg: '#F3EEFF',
        text: '#5B39A8',
        border: 'rgba(91, 57, 168, 0.20)',
        dot: '#7452C7',
        activeBg: '#6743B8',
        activeText: '#FFFFFF',
    },
};

export const RECORD_TAG_COLOR_OPTIONS: readonly RecordTagColorStyle[] = [
    RECORD_TAG_COLOR_PALETTE.gold,
    RECORD_TAG_COLOR_PALETTE.sky,
    RECORD_TAG_COLOR_PALETTE.teal,
    RECORD_TAG_COLOR_PALETTE.apricot,
    RECORD_TAG_COLOR_PALETTE.violet,
];

export const RECORD_TAG_NAME_MAX_LENGTH = 8;

export const DEFAULT_SCHOOL_RECORD_TAGS: readonly SchoolRecordTag[] = [
    {
        id: 'tag_typical_event',
        name: '典型事件',
        color: 'gold',
        status: 'enabled',
        sortOrder: 1,
    },
    {
        id: 'tag_growth_highlight',
        name: '进步亮点',
        color: 'teal',
        status: 'enabled',
        sortOrder: 2,
    },
];

export const DEFAULT_ASSISTANT_TAG_QUESTIONS: SchoolAssistantTagQuestions = {
    headteacher: [
        '本月还有哪些学生没有「典型事件」记录？',
        '查看本月「典型事件」记录明细',
    ],
    principal: [
        '本月各班「典型事件」的学生覆盖情况怎么样？',
    ],
};

export const createDefaultSchoolRecordTagConfig = (): SchoolRecordTagConfig => ({
    tags: DEFAULT_SCHOOL_RECORD_TAGS.map(tag => ({ ...tag })),
    assistantSuggestedQuestions: {
        headteacher: [...DEFAULT_ASSISTANT_TAG_QUESTIONS.headteacher],
        principal: [...DEFAULT_ASSISTANT_TAG_QUESTIONS.principal],
    },
});

export const sortSchoolRecordTags = (tags: readonly SchoolRecordTag[]): SchoolRecordTag[] => (
    [...tags].sort((left, right) => (
        left.sortOrder - right.sortOrder || left.id.localeCompare(right.id)
    ))
);

export const getEnabledRecordTags = (tags: readonly SchoolRecordTag[]): SchoolRecordTag[] => (
    sortSchoolRecordTags(tags).filter(tag => tag.status === 'enabled')
);

export const getRecordTagById = (
    tags: readonly SchoolRecordTag[],
    tagId: string,
): SchoolRecordTag | undefined => tags.find(tag => tag.id === tagId);

export const resolveRecordTags = (
    tagIds: readonly string[] | undefined,
    allTags: readonly SchoolRecordTag[],
): SchoolRecordTag[] => {
    if (!tagIds?.length) return [];
    const tagMap = new Map(allTags.map(tag => [tag.id, tag]));
    const seen = new Set<string>();
    const result: SchoolRecordTag[] = [];
    for (const id of tagIds) {
        if (seen.has(id)) continue;
        const matched = tagMap.get(id);
        if (!matched) continue;
        seen.add(id);
        result.push(matched);
    }
    return sortSchoolRecordTags(result);
};

export const normalizeRecordTagIds = (
    tagIds: readonly string[] | undefined,
    allTags?: readonly SchoolRecordTag[],
): string[] => {
    if (!tagIds?.length) return [];
    const allowed = allTags ? new Set(allTags.map(tag => tag.id)) : null;
    const seen = new Set<string>();
    const result: string[] = [];
    for (const rawId of tagIds) {
        const id = rawId.trim();
        if (!id || seen.has(id)) continue;
        if (allowed && !allowed.has(id)) continue;
        seen.add(id);
        result.push(id);
    }
    return result;
};

export const toggleRecordTagId = (
    currentTagIds: readonly string[] | undefined,
    targetTagId: string,
): string[] => {
    const normalized = normalizeRecordTagIds(currentTagIds);
    return normalized.includes(targetTagId)
        ? normalized.filter(id => id !== targetTagId)
        : [...normalized, targetTagId];
};

export const getRecordTagColorStyle = (color: RecordTagColorKey): RecordTagColorStyle => (
    RECORD_TAG_COLOR_PALETTE[color] ?? RECORD_TAG_COLOR_PALETTE.gold
);

export const normalizeTagName = (raw: string): string => (
    raw.trim().replace(/\s+/g, '').slice(0, RECORD_TAG_NAME_MAX_LENGTH)
);

export const isDuplicateTagName = (
    tags: readonly SchoolRecordTag[],
    name: string,
    excludeId?: string,
): boolean => {
    const normalized = normalizeTagName(name);
    if (!normalized) return false;
    return tags.some(tag => tag.id !== excludeId && normalizeTagName(tag.name) === normalized);
};

export const moveRecordTagOrder = (
    tags: readonly SchoolRecordTag[],
    tagId: string,
    direction: 'up' | 'down',
): SchoolRecordTag[] => {
    const sorted = sortSchoolRecordTags(tags);
    const index = sorted.findIndex(tag => tag.id === tagId);
    if (index === -1) return sorted;
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= sorted.length) return sorted;
    const next = [...sorted];
    const [moved] = next.splice(index, 1);
    next.splice(targetIndex, 0, moved);
    return next.map((tag, idx) => ({ ...tag, sortOrder: idx + 1 }));
};

/**
 * 汇总某组学生记录中出现过或当前启用的标签（用于筛选器展示：
 * 既包含启用标签，也保留历史上已使用但现已停用的标签，避免历史数据无法筛出）。
 */
export const collectFilterableRecordTags = (
    allTags: readonly SchoolRecordTag[],
    usedTagIds: Iterable<string>,
): SchoolRecordTag[] => {
    const used = new Set(usedTagIds);
    return sortSchoolRecordTags(allTags).filter(tag => tag.status === 'enabled' || used.has(tag.id));
};

/**
 * 结合学校当前配置，匹配用户提问中提到的记录标签（不限于「典型事件」）。
 */
export const matchMentionedRecordTag = (
    question: string,
    allTags: readonly SchoolRecordTag[],
): SchoolRecordTag | null => {
    const normalized = question.trim();
    if (!normalized) return null;
    const sorted = sortSchoolRecordTags(allTags);
    const byNameLengthDesc = [...sorted].sort((a, b) => b.name.length - a.name.length);
    for (const tag of byNameLengthDesc) {
        if (tag.name && normalized.includes(tag.name)) {
            return tag;
        }
    }
    return null;
};
