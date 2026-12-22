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
  parentImages?: readonly string[];
  studentMessage: string;
  studentUpdatedAt?: string;
  studentVoice?: TermReportVoiceAttachment;
  studentImages?: readonly string[];
}

export type TermReportMessageAuthor = 'parent' | 'student';

export interface SaveTermReportMessageOptions {
  /** undefined：保留已有语音；null：删除已有语音；对象：写入新语音 */
  voice?: TermReportVoiceAttachment | null;
  /** undefined：保留已有图片；null 或 []：清空图片；数组：写入新图片列表（最多 3 张） */
  images?: readonly string[] | null;
}

export const MAX_TERM_REPORT_MESSAGE_IMAGES = 3;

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
const MAX_IMAGE_DATA_URL_LENGTH = 1_600_000;

const normalizeImages = (raw: unknown): readonly string[] | undefined => {
  if (!Array.isArray(raw)) return undefined;
  const cleaned: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed || trimmed.length > MAX_IMAGE_DATA_URL_LENGTH) continue;
    const isAllowedScheme =
      trimmed.startsWith('data:image/') ||
      trimmed.startsWith('blob:') ||
      trimmed.startsWith('https://') ||
      trimmed.startsWith('http://') ||
      trimmed.startsWith('/');
    if (!isAllowedScheme) continue;
    cleaned.push(trimmed);
    if (cleaned.length >= MAX_TERM_REPORT_MESSAGE_IMAGES) break;
  }
  return cleaned.length > 0 ? Object.freeze(cleaned) : undefined;
};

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
  const parentImages = normalizeImages(entry.parentImages);
  const studentMessage = typeof entry.studentMessage === 'string' ? entry.studentMessage : '';
  const studentUpdatedAt = typeof entry.studentUpdatedAt === 'string' ? entry.studentUpdatedAt : undefined;
  const studentVoice = normalizeVoice(entry.studentVoice);
  const studentImages = normalizeImages(entry.studentImages);
  if (
    !parentMessage &&
    !parentVoice &&
    !parentImages &&
    !parentUpdatedAt &&
    !studentMessage &&
    !studentVoice &&
    !studentImages &&
    !studentUpdatedAt
  ) {
    return EMPTY_ENTRY;
  }
  return Object.freeze({
    parentMessage,
    parentUpdatedAt,
    ...(parentVoice ? { parentVoice } : {}),
    ...(parentImages ? { parentImages } : {}),
    studentMessage,
    studentUpdatedAt,
    ...(studentVoice ? { studentVoice } : {}),
    ...(studentImages ? { studentImages } : {}),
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
  const hasParent =
    entry.parentMessage.trim().length > 0 ||
    Boolean(entry.parentVoice) ||
    Boolean(entry.parentImages?.length);
  const hasStudent =
    entry.studentMessage.trim().length > 0 ||
    Boolean(entry.studentVoice) ||
    Boolean(entry.studentImages?.length);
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
  let mergedParentImages: readonly string[] | undefined;
  let mergedStudent = '';
  let mergedStudentUpdatedAt: string | undefined;
  let mergedStudentVoice: TermReportVoiceAttachment | undefined;
  let mergedStudentImages: readonly string[] | undefined;

  for (const key of studentKeys) {
    if (!key) continue;
    const entry = map[buildEntryKey(key, period)];
    if (!entry) continue;
    if (!mergedParent && !mergedParentVoice && !mergedParentImages && (entry.parentMessage.trim() || entry.parentVoice || entry.parentImages?.length)) {
      mergedParent = entry.parentMessage;
      mergedParentUpdatedAt = entry.parentUpdatedAt;
      mergedParentVoice = entry.parentVoice;
      mergedParentImages = entry.parentImages;
    }
    if (!mergedStudent && !mergedStudentVoice && !mergedStudentImages && (entry.studentMessage.trim() || entry.studentVoice || entry.studentImages?.length)) {
      mergedStudent = entry.studentMessage;
      mergedStudentUpdatedAt = entry.studentUpdatedAt;
      mergedStudentVoice = entry.studentVoice;
      mergedStudentImages = entry.studentImages;
    }
  }

  const resolved: TermReportMessagesEntry = (
    !mergedParent &&
    !mergedParentVoice &&
    !mergedParentImages &&
    !mergedStudent &&
    !mergedStudentVoice &&
    !mergedStudentImages
  )
    ? EMPTY_ENTRY
    : Object.freeze({
      parentMessage: mergedParent,
      ...(mergedParentUpdatedAt ? { parentUpdatedAt: mergedParentUpdatedAt } : {}),
      ...(mergedParentVoice ? { parentVoice: mergedParentVoice } : {}),
      ...(mergedParentImages ? { parentImages: mergedParentImages } : {}),
      studentMessage: mergedStudent,
      ...(mergedStudentUpdatedAt ? { studentUpdatedAt: mergedStudentUpdatedAt } : {}),
      ...(mergedStudentVoice ? { studentVoice: mergedStudentVoice } : {}),
      ...(mergedStudentImages ? { studentImages: mergedStudentImages } : {}),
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
  const existingImages = author === 'parent' ? existing.parentImages : existing.studentImages;
  const nextVoice = options?.voice === null
    ? undefined
    : options?.voice !== undefined
      ? normalizeVoice(options.voice)
      : existingVoice;
  const nextImages = options?.images === null
    ? undefined
    : options?.images !== undefined
      ? normalizeImages(options.images)
      : existingImages;
  const hasAnyContent = Boolean(trimmed || nextVoice || nextImages?.length);
  const timestamp = hasAnyContent ? formatChinaTimestamp(now) : undefined;
  const nextEntry: TermReportMessagesEntry = author === 'parent'
    ? {
      ...existing,
      parentMessage: trimmed,
      parentUpdatedAt: timestamp,
      parentVoice: nextVoice,
      parentImages: nextImages,
    }
    : {
      ...existing,
      studentMessage: trimmed,
      studentUpdatedAt: timestamp,
      studentVoice: nextVoice,
      studentImages: nextImages,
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
