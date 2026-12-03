import { initialImagingReportScope } from '../data/studentInitialImagingReport';
import {
  clonePortraitContent,
  computeEditedSections,
  validateInitialPortraitContent,
  type InitialPortraitContent,
  type InitialPortraitDocument,
  type InitialPortraitReviewStatus,
  type InitialPortraitSectionKey,
} from '../domain/studentInitialPortrait';

const STORAGE_PREFIX = 'teacher-initial-portrait:v2:';

interface StoredPortraitDraft {
  version: 2;
  imagingDate: string;
  currentContent: InitialPortraitContent;
  status: InitialPortraitReviewStatus;
  updatedAt: string;
  updatedBy: string | null;
}

export function initialPortraitStorageKey(spaceId: string, studentId: string): string {
  return `${STORAGE_PREFIX}${initialImagingReportScope(spaceId, studentId)}`;
}

function getStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function loadStudentInitialPortrait(baseDoc: InitialPortraitDocument): InitialPortraitDocument {
  const storage = getStorage();
  if (!storage) return baseDoc;

  const key = initialPortraitStorageKey(baseDoc.meta.schoolId, baseDoc.meta.studentId);
  try {
    const raw = storage.getItem(key);
    if (!raw) return baseDoc;
    const parsed = JSON.parse(raw) as Partial<StoredPortraitDraft>;
    if (parsed.version !== 2 || !parsed.currentContent) return baseDoc;
    if (validateInitialPortraitContent(parsed.currentContent)) return baseDoc;

    const imagingDate = typeof parsed.imagingDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.imagingDate)
      ? parsed.imagingDate
      : baseDoc.originalImagingDate;
    const currentContent = clonePortraitContent(parsed.currentContent);
    const editedSections = computeEditedSections(
      currentContent,
      baseDoc.aiOriginalContent,
      imagingDate,
      baseDoc.originalImagingDate,
    );
    const status: InitialPortraitReviewStatus =
      parsed.status === 'published' || parsed.status === 'teacher_reviewed'
        ? parsed.status
        : editedSections.length > 0
          ? 'teacher_reviewed'
          : 'ai_draft';

    return {
      ...baseDoc,
      meta: {
        ...baseDoc.meta,
        imagingDate,
      },
      currentContent,
      reviewState: {
        ...baseDoc.reviewState,
        status,
        editedSections,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : baseDoc.reviewState.updatedAt,
        updatedBy: parsed.updatedBy ?? null,
      },
    };
  } catch {
    return baseDoc;
  }
}

export function saveStudentInitialPortrait(
  doc: InitialPortraitDocument,
  nextImagingDate: string,
  nextContent: InitialPortraitContent,
  options?: { status?: InitialPortraitReviewStatus; updatedBy?: string | null },
): InitialPortraitDocument {
  const validationError = validateInitialPortraitContent(nextContent);
  if (validationError) {
    throw new Error(validationError);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(nextImagingDate)) {
    throw new Error('请选择有效的成像日期。');
  }

  const normalizedContent = clonePortraitContent(nextContent);
  const editedSections = computeEditedSections(
    normalizedContent,
    doc.aiOriginalContent,
    nextImagingDate,
    doc.originalImagingDate,
  );
  const now = new Date().toISOString();
  const nextStatus: InitialPortraitReviewStatus = options?.status
    ?? (editedSections.length > 0 ? 'teacher_reviewed' : doc.reviewState.status);

  const payload: StoredPortraitDraft = {
    version: 2,
    imagingDate: nextImagingDate,
    currentContent: normalizedContent,
    status: nextStatus,
    updatedAt: now,
    updatedBy: options?.updatedBy ?? '班主任',
  };

  const storage = getStorage();
  if (storage) {
    const key = initialPortraitStorageKey(doc.meta.schoolId, doc.meta.studentId);
    try {
      storage.setItem(key, JSON.stringify(payload));
    } catch {
      throw new Error('保存失败，请检查存储空间后重试，当前编辑内容已保留。');
    }
  }

  return {
    ...doc,
    meta: {
      ...doc.meta,
      imagingDate: nextImagingDate,
    },
    currentContent: normalizedContent,
    reviewState: {
      ...doc.reviewState,
      status: nextStatus,
      editedSections,
      updatedAt: now,
      updatedBy: payload.updatedBy,
    },
  };
}

/** 单独将某一模块或基础信息汇总中的某一行恢复为 AI 原稿。 */
export function restoreSectionToOriginal(
  doc: InitialPortraitDocument,
  section: InitialPortraitSectionKey,
  subIndex?: number,
): InitialPortraitDocument {
  const nextContent = clonePortraitContent(doc.currentContent);
  let nextDate = doc.meta.imagingDate;

  switch (section) {
    case 'coverDate':
      nextDate = doc.originalImagingDate;
      break;
    case 'observations':
      if (typeof subIndex === 'number' && subIndex >= 0 && subIndex < 5) {
        nextContent.observations[subIndex] = JSON.parse(
          JSON.stringify(doc.aiOriginalContent.observations[subIndex]),
        );
      } else {
        nextContent.observations = JSON.parse(JSON.stringify(doc.aiOriginalContent.observations));
      }
      break;
    case 'voices':
      nextContent.voices = JSON.parse(JSON.stringify(doc.aiOriginalContent.voices));
      break;
    case 'fiveEducations':
      nextContent.fiveEducations = { ...doc.aiOriginalContent.fiveEducations };
      break;
    case 'threeCapabilities':
      nextContent.threeCapabilities = { ...doc.aiOriginalContent.threeCapabilities };
      break;
    case 'lightDirection':
      nextContent.lightDirection = JSON.parse(JSON.stringify(doc.aiOriginalContent.lightDirection));
      break;
    case 'watchList':
      nextContent.watchList = JSON.parse(JSON.stringify(doc.aiOriginalContent.watchList));
      break;
    case 'message':
      nextContent.message = JSON.parse(JSON.stringify(doc.aiOriginalContent.message));
      break;
  }

  const remaining = computeEditedSections(
    nextContent,
    doc.aiOriginalContent,
    nextDate,
    doc.originalImagingDate,
  );
  return saveStudentInitialPortrait(doc, nextDate, nextContent, {
    status: remaining.length === 0 ? 'ai_draft' : 'teacher_reviewed',
  });
}

export function clearStudentInitialPortraitDraft(spaceId: string, studentId: string): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(initialPortraitStorageKey(spaceId, studentId));
  } catch {
    // 忽略清理异常
  }
}
