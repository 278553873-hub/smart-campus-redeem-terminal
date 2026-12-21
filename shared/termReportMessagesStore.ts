export interface TermReportVoiceAttachment {
  /** 原始语音数据 URL；若宿主机未提供实际麦克风录音流则可为空，仍保留时长并支持语音合成回放 */
  audioDataUrl?: string;
  /** 录音时长（秒，1–60） */
  durationSeconds: number;
  recordedAt?: string;
}

export interface TermReportMessagesEntry {
  parentMessage: string;
  parentUpdatedAt?: string;
  parentVoice?: TermReportVoiceAttachment;
  studentMessage: string;
  studentUpdatedAt?: string;
  studentVoice?: TermReportVoiceAttachment;
}

export type TermReportMessageAuthor = 'parent' | 'student';

export interface SaveTermReportMessageOptions {
  /** undefined：保留已有语音；null：删除已有语音；对象：写入新语音 */
  voice?: TermReportVoiceAttachment | null;
}

const STORAGE_KEY = 'term_report_messages_v1';
const EMPTY_ENTRY: TermReportMessagesEntry = Object.freeze({
  parentMessage: '',
  studentMessage: '',
});

const listeners = new Set<() => void>();
let cachedRaw: string | null | undefined = undefined;
let cachedMap: Record<string, TermReportMessagesEntry> = {};
const fallbackEntryCache = new WeakMap<Record<string, TermReportMessagesEntry>, Map<string, TermReportMessagesEntry>>();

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

const MAX_AUDIO_DATA_URL_LENGTH = 1_200_000;

const normalizeVoice = (raw: unknown): TermReportVoiceAttachment | undefined => {
  if (!raw || typeof raw !== 'object') return undefined;
  const candidate = raw as Partial<TermReportVoiceAttachment>;
  const durationRaw = Number(candidate.durationSeconds);
  if (!Number.isFinite(durationRaw) || durationRaw <= 0) return undefined;
  const durationSeconds = Math.max(1, Math.min(60, Math.round(durationRaw)));
  const rawUrl = typeof candidate.audioDataUrl === 'string' ? candidate.audioDataUrl.trim() : '';
  const validUrl =
    rawUrl.length > 0 &&
    rawUrl.length <= MAX_AUDIO_DATA_URL_LENGTH &&
    (rawUrl.startsWith('data:audio/') || rawUrl.startsWith('blob:'))
      ? rawUrl
      : undefined;
  const recordedAt = typeof candidate.recordedAt === 'string' && candidate.recordedAt.trim()
    ? candidate.recordedAt.trim()
    : undefined;
  return Object.freeze({
    durationSeconds,
    ...(validUrl ? { audioDataUrl: validUrl } : {}),
    ...(recordedAt ? { recordedAt } : {}),
  });
};

const normalizeEntry = (raw: unknown): TermReportMessagesEntry => {
  if (!raw || typeof raw !== 'object') return EMPTY_ENTRY;
  const entry = raw as Partial<TermReportMessagesEntry>;
  const parentMessage = typeof entry.parentMessage === 'string' ? entry.parentMessage : '';
  const parentUpdatedAt = typeof entry.parentUpdatedAt === 'string' ? entry.parentUpdatedAt : undefined;
  const parentVoice = normalizeVoice(entry.parentVoice);
  const studentMessage = typeof entry.studentMessage === 'string' ? entry.studentMessage : '';
  const studentUpdatedAt = typeof entry.studentUpdatedAt === 'string' ? entry.studentUpdatedAt : undefined;
  const studentVoice = normalizeVoice(entry.studentVoice);
  if (!parentMessage && !parentVoice && !parentUpdatedAt && !studentMessage && !studentVoice && !studentUpdatedAt) {
    return EMPTY_ENTRY;
  }
  return Object.freeze({
    parentMessage,
    parentUpdatedAt,
    ...(parentVoice ? { parentVoice } : {}),
    studentMessage,
    studentUpdatedAt,
    ...(studentVoice ? { studentVoice } : {}),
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

export const resolveTermReportMessageStudentKey = (params: {
  schoolId?: string;
  studentNo?: string;
  studentId: string;
}): string => {
  const rawSchool = (params.schoolId ?? '').trim();
  const normalizedSchool = rawSchool === 'BS2024' ? 'school-star' : rawSchool;
  const normalizedNo = (params.studentNo ?? '').trim();
  if (normalizedSchool && normalizedNo) {
    return `${normalizedSchool}::${normalizedNo}`;
  }
  return params.studentId;
};

export const hasTermReportMessageContent = (
  entry: TermReportMessagesEntry,
  author?: TermReportMessageAuthor,
): boolean => {
  const hasParent = entry.parentMessage.trim().length > 0 || Boolean(entry.parentVoice);
  const hasStudent = entry.studentMessage.trim().length > 0 || Boolean(entry.studentVoice);
  if (author === 'parent') return hasParent;
  if (author === 'student') return hasStudent;
  return hasParent || hasStudent;
};

export const readTermReportMessages = (studentKey: string, period: string): TermReportMessagesEntry => {
  const map = readStoreMap();
  return map[buildEntryKey(studentKey, period)] ?? EMPTY_ENTRY;
};

export const readTermReportMessagesWithFallback = (
  studentKeys: readonly string[],
  period: string,
): TermReportMessagesEntry => {
  const map = readStoreMap();
  const cacheKey = `${studentKeys.join('|')}::${String(period ?? '').trim()}`;
  let perMapCache = fallbackEntryCache.get(map);
  const cachedEntry = perMapCache?.get(cacheKey);
  if (cachedEntry) return cachedEntry;

  let mergedParent = '';
  let mergedParentUpdatedAt: string | undefined;
  let mergedParentVoice: TermReportVoiceAttachment | undefined;
  let mergedStudent = '';
  let mergedStudentUpdatedAt: string | undefined;
  let mergedStudentVoice: TermReportVoiceAttachment | undefined;

  for (const key of studentKeys) {
    if (!key) continue;
    const entry = map[buildEntryKey(key, period)];
    if (!entry) continue;
    if (!mergedParent && !mergedParentVoice && (entry.parentMessage.trim() || entry.parentVoice)) {
      mergedParent = entry.parentMessage;
      mergedParentUpdatedAt = entry.parentUpdatedAt;
      mergedParentVoice = entry.parentVoice;
    }
    if (!mergedStudent && !mergedStudentVoice && (entry.studentMessage.trim() || entry.studentVoice)) {
      mergedStudent = entry.studentMessage;
      mergedStudentUpdatedAt = entry.studentUpdatedAt;
      mergedStudentVoice = entry.studentVoice;
    }
  }

  const resolved: TermReportMessagesEntry = (!mergedParent && !mergedParentVoice && !mergedStudent && !mergedStudentVoice)
    ? EMPTY_ENTRY
    : Object.freeze({
      parentMessage: mergedParent,
      ...(mergedParentUpdatedAt ? { parentUpdatedAt: mergedParentUpdatedAt } : {}),
      ...(mergedParentVoice ? { parentVoice: mergedParentVoice } : {}),
      studentMessage: mergedStudent,
      ...(mergedStudentUpdatedAt ? { studentUpdatedAt: mergedStudentUpdatedAt } : {}),
      ...(mergedStudentVoice ? { studentVoice: mergedStudentVoice } : {}),
    });

  if (!perMapCache) {
    perMapCache = new Map<string, TermReportMessagesEntry>();
    fallbackEntryCache.set(map, perMapCache);
  }
  perMapCache.set(cacheKey, resolved);
  return resolved;
};

export const saveTermReportMessage = (
  studentKey: string,
  period: string,
  author: TermReportMessageAuthor,
  content: string,
  now = new Date(),
  options?: SaveTermReportMessageOptions,
): TermReportMessagesEntry => {
  const key = buildEntryKey(studentKey, period);
  const currentMap = readStoreMap();
  const existing = readTermReportMessages(studentKey, period);
  const trimmed = content.trim();
  const existingVoice = author === 'parent' ? existing.parentVoice : existing.studentVoice;
  const nextVoice = options?.voice === null
    ? undefined
    : options?.voice !== undefined
      ? normalizeVoice(options.voice)
      : existingVoice;
  const hasAnyContent = Boolean(trimmed || nextVoice);
  const timestamp = hasAnyContent ? formatChinaTimestamp(now) : undefined;
  const nextEntry: TermReportMessagesEntry = author === 'parent'
    ? {
      ...existing,
      parentMessage: trimmed,
      parentUpdatedAt: timestamp,
      parentVoice: nextVoice,
    }
    : {
      ...existing,
      studentMessage: trimmed,
      studentUpdatedAt: timestamp,
      studentVoice: nextVoice,
    };

  writeStoreMap({
    ...currentMap,
    [key]: nextEntry,
  });
  return nextEntry;
};

export const subscribeTermReportMessages = (listener: () => void): (() => void) => {
  listeners.add(listener);
  if (typeof window === 'undefined') {
    return () => {
      listeners.delete(listener);
    };
  }
  const handleStorage = (event: StorageEvent) => {
    if (!event.key || event.key === STORAGE_KEY) {
      cachedRaw = undefined;
      listener();
    }
  };
  window.addEventListener('storage', handleStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', handleStorage);
  };
};
