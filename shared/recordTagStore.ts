import {
    createDefaultSchoolRecordTagConfig,
    normalizeTagName,
    sortSchoolRecordTags,
    type RecordTagColorKey,
    type SchoolRecordTag,
    type SchoolRecordTagConfig,
} from './recordTags.ts';

const STORAGE_KEY = 'campus_school_record_tag_config_v1';
const VALID_COLORS = new Set<RecordTagColorKey>(['gold', 'sky', 'teal', 'apricot', 'violet']);

type Listener = (config: SchoolRecordTagConfig) => void;

const listeners = new Set<Listener>();
let memoryConfig: SchoolRecordTagConfig | null = null;

const sanitizeQuestions = (value: unknown, fallback: readonly string[]): string[] => {
    if (!Array.isArray(value)) return [...fallback];
    return Array.from(
        new Set(
            value
                .filter((item): item is string => typeof item === 'string')
                .map(item => item.trim())
                .filter(Boolean),
        ),
    ).slice(0, 6);
};

const sanitizeTags = (value: unknown): SchoolRecordTag[] | null => {
    if (!Array.isArray(value)) return null;
    const tags: SchoolRecordTag[] = [];
    const seenIds = new Set<string>();
    value.forEach((raw, index) => {
        if (!raw || typeof raw !== 'object') return;
        const item = raw as Record<string, unknown>;
        const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `tag_${index + 1}`;
        const name = typeof item.name === 'string' ? normalizeTagName(item.name) : '';
        if (!name || seenIds.has(id)) return;
        seenIds.add(id);
        const color: RecordTagColorKey = typeof item.color === 'string' && VALID_COLORS.has(item.color as RecordTagColorKey)
            ? (item.color as RecordTagColorKey)
            : 'gold';
        const status = item.status === 'disabled' ? 'disabled' : 'enabled';
        const sortOrder = typeof item.sortOrder === 'number' && Number.isFinite(item.sortOrder)
            ? item.sortOrder
            : index + 1;
        tags.push({ id, name, color, status, sortOrder });
    });
    return sortSchoolRecordTags(tags).map((tag, idx) => ({ ...tag, sortOrder: idx + 1 }));
};

const sanitizeConfig = (raw: unknown): SchoolRecordTagConfig => {
    const defaults = createDefaultSchoolRecordTagConfig();
    if (!raw || typeof raw !== 'object') return defaults;
    const obj = raw as Record<string, unknown>;
    const tags = sanitizeTags(obj.tags) ?? defaults.tags;
    const rawQuestions = (obj.assistantSuggestedQuestions && typeof obj.assistantSuggestedQuestions === 'object')
        ? (obj.assistantSuggestedQuestions as Record<string, unknown>)
        : {};
    return {
        tags,
        assistantSuggestedQuestions: {
            headteacher: sanitizeQuestions(rawQuestions.headteacher, defaults.assistantSuggestedQuestions.headteacher),
            principal: sanitizeQuestions(rawQuestions.principal, defaults.assistantSuggestedQuestions.principal),
        },
    };
};

const readStorage = (): SchoolRecordTagConfig => {
    if (memoryConfig) return memoryConfig;
    if (typeof window !== 'undefined' && window.localStorage) {
        try {
            const raw = window.localStorage.getItem(STORAGE_KEY);
            if (raw) {
                memoryConfig = sanitizeConfig(JSON.parse(raw));
                return memoryConfig;
            }
        } catch {
            // 忽略损坏缓存，回退默认配置
        }
    }
    memoryConfig = createDefaultSchoolRecordTagConfig();
    return memoryConfig;
};

export const loadSchoolRecordTagConfig = (): SchoolRecordTagConfig => {
    const current = readStorage();
    return {
        tags: current.tags.map(tag => ({ ...tag })),
        assistantSuggestedQuestions: {
            headteacher: [...current.assistantSuggestedQuestions.headteacher],
            principal: [...current.assistantSuggestedQuestions.principal],
        },
    };
};

export const saveSchoolRecordTagConfig = (nextConfig: SchoolRecordTagConfig): SchoolRecordTagConfig => {
    const sanitized = sanitizeConfig(nextConfig);
    memoryConfig = sanitized;
    if (typeof window !== 'undefined' && window.localStorage) {
        try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
        } catch {
            // 存储空间不足时保留内存态
        }
    }
    const snapshot = loadSchoolRecordTagConfig();
    listeners.forEach(listener => listener(snapshot));
    return snapshot;
};

export const subscribeSchoolRecordTagConfig = (listener: Listener): (() => void) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};

export const resetSchoolRecordTagConfigForTest = () => {
    memoryConfig = null;
    if (typeof window !== 'undefined' && window.localStorage) {
        try {
            window.localStorage.removeItem(STORAGE_KEY);
        } catch {
            // ignore
        }
    }
};
