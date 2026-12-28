import React, { useMemo, useState } from 'react';
import { ChevronRight, Tag, Trash2 } from 'lucide-react';
import { getEnabledRecordTags, type SchoolRecordTag } from '../../../shared/recordTags';
import { ASSETS } from '../../assets/images';
import { teacherIndicatorCatalogs, type TeacherIndicatorLevelOne } from '../../data/teacherIndicatorCatalog';
import type { SharedEvaluationRecordItem } from '../../domain/sharedEvaluationRecordsFilter';
import type { Student } from '../../types';
import {
  formatIndicatorPath,
  formatScoreValue,
  normalizeIndicatorParts,
  normalizeScoreValue,
  type RecordScoreItem,
} from '../../domain/teacherRecordLogModel';
import { useSchoolRecordTagConfig } from '../../hooks/useSchoolRecordTagConfig';
import { EvaluationRecordDetailContent } from '../../views/student-evaluation/EvaluationRecordDetailView';
import {
  buildUpdatedStudentEvaluationRecord,
  getStudentEvaluationIndicatorScores,
  type StudentEvaluationAdditionalScore,
} from '../../views/student-evaluation/types';
import { RecordCommentEditSheet, RecordScoreEditSheet } from '../record/RecordActionSheets';
import RecordTagPickerSheet from '../record/RecordTagPickerSheet';
import { getTodayChinaDate, normalizeRecordIndicatorPath } from '../student-detail/studentDetailTimelineFilter';
import StudentAvatarImage from '../student/StudentAvatarImage';
import StudentRosterNumber from '../student/StudentRosterNumber';
import MobileBottomSheet from '../ui/MobileBottomSheet';
import MobileConfirmSheet from '../ui/MobileConfirmSheet';
import MobileSunlitDatePickerSheet from '../ui/MobileSunlitDatePickerSheet';
import MobileSunlitSheetHeader from '../ui/MobileSunlitSheetHeader';

export interface SharedEvaluationRecordDetailSheetProps<TRecord extends SharedEvaluationRecordItem = SharedEvaluationRecordItem> {
  record: TRecord | null;
  student?: Student;
  canEdit?: boolean;
  canDelete?: boolean;
  currentTeacherId?: string;
  currentTeacherName?: string;
  catalogLevels?: readonly TeacherIndicatorLevelOne[];
  availableTags?: readonly SchoolRecordTag[];
  minDate?: string;
  maxDate?: string;
  onClose: () => void;
  onUpdateRecord?: (updated: TRecord) => void;
  onDeleteRecord?: (recordId: string) => void;
  onSelectStudent?: (studentId: string) => void;
}

type ActiveDetailEditor =
  | { kind: 'date' }
  | { kind: 'score'; mode: 'edit' | 'add'; focusScoreIndex: number }
  | { kind: 'comment' }
  | { kind: 'tags' }
  | null;

export function SharedEvaluationRecordDetailSheet<TRecord extends SharedEvaluationRecordItem = SharedEvaluationRecordItem>({
  record,
  student,
  canEdit = false,
  canDelete = false,
  currentTeacherId = 'mine',
  currentTeacherName = '当前教师',
  catalogLevels = teacherIndicatorCatalogs.student.levels,
  availableTags,
  minDate,
  maxDate,
  onClose,
  onUpdateRecord,
  onDeleteRecord,
  onSelectStudent,
}: SharedEvaluationRecordDetailSheetProps<TRecord>) {
  const { tags: storeTags } = useSchoolRecordTagConfig();
  const schoolRecordTags = availableTags ?? storeTags;

  const [activeEditor, setActiveEditor] = useState<ActiveDetailEditor>(null);
  const [pendingRemoveScoreIndex, setPendingRemoveScoreIndex] = useState<number | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const handleCloseAll = () => {
    setActiveEditor(null);
    setPendingRemoveScoreIndex(null);
    setShowDeleteConfirm(false);
    onClose();
  };

  const editable = Boolean(record && canEdit && onUpdateRecord && record.source !== 'parent');
  const deletable = Boolean(record && canDelete && onDeleteRecord && record.source !== 'parent');
  const todayDate = getTodayChinaDate();
  const effectiveMaxDate = maxDate ?? todayDate;
  const recordDateOnly = record?.evaluation_date?.slice(0, 10) ?? '';

  const activeRecordScoreItems = useMemo<RecordScoreItem[]>(() => {
    if (!record || record.source === 'parent') return [];
    return getStudentEvaluationIndicatorScores(record)
      .map((entry, index) => {
        const normalized = normalizeRecordIndicatorPath(entry.indicatorPath, catalogLevels);
        return {
          id: `${record.id}_score_${index}`,
          label: formatIndicatorPath(normalized),
          value: normalizeScoreValue(entry.scoreChange),
        };
      })
      .filter(item => Boolean(item.label));
  }, [catalogLevels, record]);

  const commitRecordUpdate = (
    updater: Parameters<typeof buildUpdatedStudentEvaluationRecord>[1],
  ) => {
    if (!record || !editable || !onUpdateRecord) return;
    const baseUpdated = buildUpdatedStudentEvaluationRecord(
      record,
      updater,
      currentTeacherId,
      currentTeacherName,
    );
    const merged: TRecord = {
      ...record,
      ...baseUpdated,
    };
    onUpdateRecord(merged);
  };

  const applyScoreItems = (nextScores: readonly RecordScoreItem[]) => {
    if (!record || !editable || nextScores.length === 0) return;
    const [primary, ...rest] = nextScores;
    const primaryPath = normalizeRecordIndicatorPath(normalizeIndicatorParts(primary.label), catalogLevels);
    const additionalIndicatorScores: StudentEvaluationAdditionalScore[] = rest
      .map(item => {
        const normalizedPath = normalizeRecordIndicatorPath(normalizeIndicatorParts(item.label), catalogLevels);
        const normalizedValue = normalizeScoreValue(item.value);
        return {
          indicatorPath: normalizedPath,
          points: Math.abs(normalizedValue),
          scoreChange: normalizedValue,
        };
      })
      .filter(item => item.indicatorPath.length > 0);

    commitRecordUpdate({
      evaluation_date: record.evaluation_date,
      indicatorPath: primaryPath.length > 0 ? primaryPath : record.indicatorPath,
      scoreChange: normalizeScoreValue(primary.value),
      additionalIndicatorScores,
      aiComment: record.aiComment,
      tagIds: record.tagIds,
    });
  };

  const handleSaveDate = (nextDate: string) => {
    if (!record || !editable || !nextDate) return;
    const timeSuffix = record.evaluation_date.length > 10 ? record.evaluation_date.slice(10) : '';
    commitRecordUpdate({
      evaluation_date: `${nextDate}${timeSuffix}`,
      indicatorPath: record.indicatorPath,
      scoreChange: record.scoreChange,
      additionalIndicatorScores: record.additionalIndicatorScores,
      aiComment: record.aiComment,
      tagIds: record.tagIds,
    });
    setActiveEditor(null);
  };

  const handleSaveScores = (nextScores: RecordScoreItem[]) => {
    applyScoreItems(nextScores);
    setActiveEditor(null);
  };

  const handleConfirmRemoveScore = () => {
    if (pendingRemoveScoreIndex === null) return;
    const remaining = activeRecordScoreItems.filter((_, idx) => idx !== pendingRemoveScoreIndex);
    setPendingRemoveScoreIndex(null);
    if (remaining.length === 0) return;
    applyScoreItems(remaining);
  };

  const handleSaveComment = (nextComment: string) => {
    if (!record || !editable) return;
    commitRecordUpdate({
      evaluation_date: record.evaluation_date,
      indicatorPath: record.indicatorPath,
      scoreChange: record.scoreChange,
      additionalIndicatorScores: record.additionalIndicatorScores,
      aiComment: nextComment,
      tagIds: record.tagIds,
    });
    setActiveEditor(null);
  };

  const handleSaveTags = (nextTagIds: string[]) => {
    if (!record || !editable) return;
    commitRecordUpdate({
      evaluation_date: record.evaluation_date,
      indicatorPath: record.indicatorPath,
      scoreChange: record.scoreChange,
      additionalIndicatorScores: record.additionalIndicatorScores,
      aiComment: record.aiComment,
      tagIds: nextTagIds,
    });
    setActiveEditor(null);
  };

  const showTagButton = editable && Boolean(
    record && (getEnabledRecordTags(schoolRecordTags).length > 0 || (record.tagIds?.length ?? 0) > 0),
  );

  return (
    <>
      <MobileBottomSheet
        open={Boolean(record)}
        title="评价详情"
        sheetClassName="tm-gold-sheet"
        showHandle={false}
        contentInset="none"
        onClose={handleCloseAll}
        header={(
          <MobileSunlitSheetHeader
            title="评价详情"
            closeAriaLabel="关闭评价详情"
            rightAction={(showTagButton || deletable) ? (
              <div className="flex items-center">
                {showTagButton && (
                  <button
                    type="button"
                    onClick={() => setActiveEditor({ kind: 'tags' })}
                    aria-label="打标签"
                    title="打标签"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--tm-text-secondary)] active:bg-[var(--tm-bg-surface-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                  >
                    <Tag className="h-4 w-4" strokeWidth={2.1} aria-hidden="true" />
                  </button>
                )}
                {deletable && (
                  <button
                    type="button"
                    onClick={() => setShowDeleteConfirm(true)}
                    aria-label="删除评价记录"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--tm-status-negative)] active:bg-[var(--tm-status-negative-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={2.1} aria-hidden="true" />
                  </button>
                )}
              </div>
            ) : undefined}
            onClose={handleCloseAll}
          />
        )}
      >
        {record && (
          <div className="tm-gold-sheet-body space-y-3.5 pb-5">
            {/* 评价对象学生栏（全端统一「头像 + 两位学号 + 姓名」，支持一键前往学生主页） */}
            {(student?.name || record.studentName) && (() => {
              const displayName = student?.name || record.studentName!;
              const gender = student?.gender ?? record.studentGender;
              const avatarSrc = student?.avatar
                || record.studentAvatar
                || (gender === 'female' ? ASSETS.AVATAR.GENERIC_GIRL : ASSETS.AVATAR.GENERIC_BOY);
              const rawNo = student?.studentNo
                || record.studentNo
                || (/\d/.test(record.studentId ?? '') ? record.studentId : '');

              return (
                <div className="flex min-h-[44px] items-center justify-between gap-2 rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-bg-surface-soft)] px-3 py-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="h-7 w-7 shrink-0 overflow-hidden rounded-full bg-[var(--tm-bg-surface-muted)]">
                      <StudentAvatarImage src={avatarSrc} alt="" className="h-full w-full rounded-full object-cover" decoding="async" />
                    </span>
                    {rawNo && <StudentRosterNumber studentNo={rawNo} ariaHidden variant="student-card" />}
                    <span className="truncate text-[14px] font-semibold text-[var(--tm-text-primary)]">
                      {displayName}
                    </span>
                    {record.className && (
                      <span className="inline-flex shrink-0 items-center rounded-full bg-[var(--tm-bg-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--tm-text-secondary)]">
                        {record.className}
                      </span>
                    )}
                  </div>
                  {onSelectStudent && record.studentId && (
                    <button
                      type="button"
                      onClick={() => {
                        const targetStudentId = record.studentId!;
                        handleCloseAll();
                        onSelectStudent(targetStudentId);
                      }}
                      className="inline-flex min-h-[32px] shrink-0 items-center gap-0.5 rounded-[var(--tm-radius-control-compact)] px-1.5 text-[12.5px] font-semibold text-[var(--tm-text-link)] active:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                    >
                      <span>学生主页</span>
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              );
            })()}

            <EvaluationRecordDetailContent
              record={record}
              canEdit={editable}
              onEditDate={() => setActiveEditor({ kind: 'date' })}
              onEditScore={scoreIndex => setActiveEditor({ kind: 'score', mode: 'edit', focusScoreIndex: scoreIndex })}
              onRemoveScore={scoreIndex => setPendingRemoveScoreIndex(scoreIndex)}
              onAddScore={() => setActiveEditor({ kind: 'score', mode: 'add', focusScoreIndex: 0 })}
              onEditComment={() => setActiveEditor({ kind: 'comment' })}
              availableTags={schoolRecordTags}
              onEditTags={() => setActiveEditor({ kind: 'tags' })}
            />
          </div>
        )}
      </MobileBottomSheet>

      <MobileSunlitDatePickerSheet
        open={Boolean(record && editable && activeEditor?.kind === 'date')}
        mode="single"
        title="选择发生日期"
        value={recordDateOnly}
        min={minDate}
        max={effectiveMaxDate}
        onConfirm={handleSaveDate}
        onClose={() => setActiveEditor(null)}
      />

      <RecordScoreEditSheet
        open={Boolean(record && editable && activeEditor?.kind === 'score')}
        mode={activeEditor?.kind === 'score' ? activeEditor.mode : 'edit'}
        scope="student"
        scores={activeRecordScoreItems}
        focusScoreIndex={activeEditor?.kind === 'score' ? activeEditor.focusScoreIndex : 0}
        onClose={() => setActiveEditor(null)}
        onSave={handleSaveScores}
      />

      <RecordCommentEditSheet
        open={Boolean(record && editable && activeEditor?.kind === 'comment')}
        comment={record?.aiComment ?? ''}
        onClose={() => setActiveEditor(null)}
        onSave={handleSaveComment}
      />

      <RecordTagPickerSheet
        open={Boolean(record && editable && activeEditor?.kind === 'tags')}
        allTags={schoolRecordTags}
        selectedTagIds={record?.tagIds ?? []}
        onConfirm={handleSaveTags}
        onClose={() => setActiveEditor(null)}
      />

      <MobileConfirmSheet
        open={pendingRemoveScoreIndex !== null && Boolean(activeRecordScoreItems[pendingRemoveScoreIndex])}
        shape="subtle"
        showHandle={false}
        sheetClassName="tm-gold-sheet"
        title="移除指标"
        header={(
          <MobileSunlitSheetHeader
            title="移除指标"
            onClose={() => setPendingRemoveScoreIndex(null)}
          />
        )}
        description={pendingRemoveScoreIndex !== null && activeRecordScoreItems[pendingRemoveScoreIndex] ? (
          <>
            确认将{' '}
            <strong className="font-semibold text-[var(--tm-text-primary)]">
              {activeRecordScoreItems[pendingRemoveScoreIndex].label}（{formatScoreValue(activeRecordScoreItems[pendingRemoveScoreIndex].value)}）
            </strong>{' '}
            从本条记录中移除？
          </>
        ) : ''}
        cancelLabel="取消"
        confirmLabel="确认移除"
        onConfirm={handleConfirmRemoveScore}
        onClose={() => setPendingRemoveScoreIndex(null)}
      />

      <MobileConfirmSheet
        open={showDeleteConfirm && Boolean(record)}
        shape="subtle"
        showHandle={false}
        sheetClassName="tm-gold-sheet"
        title="删除评价记录"
        tone="danger"
        header={(
          <MobileSunlitSheetHeader
            title="删除评价记录"
            onClose={() => setShowDeleteConfirm(false)}
          />
        )}
        description="删除后，该条评价记录将被移除，相关统计也会同步更新。确定删除吗？"
        cancelLabel="取消"
        confirmLabel="确认删除"
        onConfirm={() => {
          if (record && deletable && onDeleteRecord) {
            const targetId = record.id;
            handleCloseAll();
            onDeleteRecord(targetId);
          }
        }}
        onClose={() => setShowDeleteConfirm(false)}
      />
    </>
  );
}

export default SharedEvaluationRecordDetailSheet;
