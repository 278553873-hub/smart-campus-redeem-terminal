export interface TermReportMessagesEntry {
  parentMessage: string;
  parentUpdatedAt?: string;
  studentMessage: string;
  studentUpdatedAt?: string;
}

export type TermReportMessageAuthor = 'parent' | 'student';

const STORAGE_KEY = 'term_report_messages_v1';
const EMPTY_ENTRY: TermReportMessagesEntry = Object.freeze({
  parentMessage: '',
  studentMessage: '',
});

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedMap: Record<string, TermReportMessagesEntry> = {};

const buildEntryKey = (studentKey: string, period: string) => `${String(studentKey ?? '').trim()}::${String(period ?? '').trim()}`;

const formatChinaTimestamp = (date = new Date()): string => {
  const parts = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const pick = (type: string) => parts.find(item => item.type === type)?.value ?? '00';
  return `${pick('year')}-${pick('month')}-${pick('day')} ${pick('hour')}:${pick('minute')}`;
};

const normalizeEntry = (raw: unknown): TermReportMessagesEntry => {
  if (!raw || typeof raw !== 'object') return EMPTY_ENTRY;
  const entry = raw as Partial<TermReportMessagesEntry>;
  const parentMessage = typeof entry.parentMessage === 'string' ? entry.parentMessage : '';
  const parentUpdatedAt = typeof entry.parentUpdatedAt === 'string' ? entry.parentUpdatedAt : undefined;
  const studentMessage = typeof entry.studentMessage === 'string' ? entry.studentMessage : '';
  const studentUpdatedAt = typeof entry.studentUpdatedAt === 'string' ? entry.studentUpdatedAt : undefined;
  if (!parentMessage && !studentMessage && !parentUpdatedAt && !studentUpdatedAt) {
    return EMPTY_ENTRY;
  }
  return Object.freeze({
    parentMessage,
    parentUpdatedAt,
    studentMessage,
    studentUpdatedAt,
  });
};

const readStoreMap = (): Record<string, TermReportMessagesEntry> => {
  if (typeof window === 'undefined') return cachedMap;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedMap;
    cachedRaw = raw;
    if (!raw) {
      cachedMap = {};
      return cachedMap;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      cachedMap = {};
      return cachedMap;
    }
    const normalized: Record<string, TermReportMessagesEntry> = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      normalized[key] = normalizeEntry(value);
    }
    cachedMap = normalized;
    return cachedMap;
  } catch {
    return cachedMap;
  }
};

const writeStoreMap = (next: Record<string, TermReportMessagesEntry>) => {
  cachedMap = next;
  if (typeof window !== 'undefined') {
    try {
      const serialized = JSON.stringify(next);
      window.localStorage.setItem(STORAGE_KEY, serialized);
      cachedRaw = serialized;
    } catch {
      // 忽略浏览器隐私模式下的存储异常
    }
  }
  listeners.forEach(listener => listener());
};

export const readTermReportMessages = (studentKey: string, period: string): TermReportMessagesEntry => {
  const map = readStoreMap();
  return map[buildEntryKey(studentKey, period)] ?? EMPTY_ENTRY;
};

export const saveTermReportMessage = (
  studentKey: string,
  period: string,
  author: TermReportMessageAuthor,
  content: string,
  now = new Date(),
): TermReportMessagesEntry => {
  const key = buildEntryKey(studentKey, period);
  const currentMap = readStoreMap();
  const existing = readTermReportMessages(studentKey, period);
  const trimmed = content.trim();
  const timestamp = trimmed ? formatChinaTimestamp(now) : undefined;
  const nextEntry: TermReportMessagesEntry = author === 'parent'
    ? { ...existing, parentMessage: trimmed, parentUpdatedAt: timestamp }
    : { ...existing, studentMessage: trimmed, studentUpdatedAt: timestamp };

  writeStoreMap({
    ...currentMap,
    [key]: nextEntry,
  });
  return nextEntry;
};

export const subscribeTermReportMessages = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
