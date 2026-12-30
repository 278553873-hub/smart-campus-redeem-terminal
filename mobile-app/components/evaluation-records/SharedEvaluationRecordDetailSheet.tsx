import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import {
  normalizeRecordTagIds,
  RECORD_TAGS_FEATURE_ENABLED,
  toggleRecordTagId,
  type SchoolRecordTag,
} from '../../../shared/recordTags';
import { ASSETS } from '../../assets/images';
import { teacherIndicatorCatalogs, type TeacherIndicatorLevelOne } from '../../data/teacherIndicatorCatalog';
import type { SharedEvaluationRecordItem } from '../../domain/sharedEvaluationRecordsFilter';
import {
  formatIndicatorPath,
  normalizeIndicatorParts,
  normalizeScoreValue,
  type RecordScoreItem,
} from '../../domain/teacherRecordLogModel';
import type { Student } from '../../types';
import { useSchoolRecordTagConfig } from '../../hooks/useSchoolRecordTagConfig';
import { recordHomePageVariables } from '../../styles/teacherMobileTokens';
import { EvaluationRecordDetailContent } from '../../views/student-evaluation/EvaluationRecordDetailView';
import {
  buildUpdatedStudentEvaluationRecord,
  getStudentEvaluationIndicatorScores,
  type StudentEvaluationAdditionalScore,
} from '../../views/student-evaluation/types';
import { useRecordScoreEditorModel } from '../record/RecordActionSheets';
import { RecordTagPickerContent } from '../record/RecordTagPickerSheet';
import { getTodayChinaDate, normalizeRecordIndicatorPath } from '../student-detail/studentDetailTimelineFilter';
import StudentAvatarImage from '../student/StudentAvatarImage';
import StudentRosterNumber from '../student/StudentRosterNumber';
import MobileBottomSheet from '../ui/MobileBottomSheet';
import { MobileSunlitDayCalendar } from '../ui/MobileSunlitDatePickerSheet';
import MobileSunlitSheetHeader from '../ui/MobileSunlitSheetHeader';

export interface SharedEvaluationRecordDetailSheetProps<TRecord extends SharedEvaluationRecordItem = SharedEvaluationRecordItem> {
  record: TRecord | null;
  student?: Student;
  /** 多人列表（班级报告、公共评价明细）展示「学生」行；学生个人详情页内无需重复展示 */
  showStudent?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  currentTeacherId?: string;
  currentTeacherName?: string;
  catalogLevels?: readonly TeacherIndicatorLevelOne[];
  availableTags?: readonly SchoolRecordTag[];
  minDate?: string;
  maxDate?: string;
  deleteDescription?: string;
  onClose: () => void;
  onUpdateRecord?: (updated: TRecord) => void;
  onDeleteRecord?: (recordId: string) => void;
}

/** 同一弹窗内的页面栈：详情（展示态）→ 编辑评价 → 选日期 / 打标签 / 改指标，左上「‹」逐级返回，不叠加第二层弹窗 */
type DetailSheetView =
  | { kind: 'detail' }
  | { kind: 'edit' }
  | { kind: 'date' }
  | { kind: 'tags' }
  | { kind: 'score'; mode: 'edit' | 'add'; focusScoreIndex: number };

const DETAIL_VIEW: DetailSheetView = { kind: 'detail' };
const sunlitSheetTheme = recordHomePageVariables as React.CSSProperties;

/**
 * 评价详情公共底部弹窗（班级报告、公共评价明细、学生个人详情共用）：
 * - 默认展示态；底部「编辑评价」进入编辑页（同一弹窗内切换，左上「‹」返回展示态）；
 * - 编辑页与记录页同一心智：直接点字段修改，逐项立即生效，无保存按钮；日期、标签、指标在弹窗内切页完成后自动返回编辑页；
 * - 删除只在编辑页沉底出现，与公共弹窗按钮同尺寸，原位二次确认。
 */
export function SharedEvaluationRecordDetailSheet<TRecord extends SharedEvaluationRecordItem = SharedEvaluationRecordItem>({
  record,
  student,
  showStudent = true,
  canEdit = false,
  canDelete = false,
  currentTeacherId = 'mine',
  currentTeacherName = '当前教师',
  catalogLevels = teacherIndicatorCatalogs.student.levels,
  availableTags,
  minDate,
  maxDate,
  deleteDescription,
  onClose,
  onUpdateRecord,
  onDeleteRecord,
}: SharedEvaluationRecordDetailSheetProps<TRecord>) {
  const { tags: storeTags } = useSchoolRecordTagConfig();
  const schoolRecordTags = RECORD_TAGS_FEATURE_ENABLED ? (availableTags ?? storeTags) : [];
  const [view, setView] = useState<DetailSheetView>(DETAIL_VIEW);

  useEffect(() => {
    setView(DETAIL_VIEW);
  }, [record?.id]);

  const backToDetail = () => setView(DETAIL_VIEW);
  const backToEdit = () => setView({ kind: 'edit' });
  const handleClose = () => {
    setView(DETAIL_VIEW);
    onClose();
  };

  const editable = Boolean(record && canEdit && onUpdateRecord && record.source !== 'parent');
  const deletable = Boolean(editable && canDelete && onDeleteRecord);
  const effectiveMaxDate = maxDate ?? getTodayChinaDate();

  const scoreItems = useMemo<RecordScoreItem[]>(() => {
    if (!record || record.source === 'parent') return [];
    return getStudentEvaluationIndicatorScores(record)
      .map((entry, index) => ({
        id: `${record.id}_score_${index}`,
        label: formatIndicatorPath(normalizeRecordIndicatorPath(entry.indicatorPath, catalogLevels)),
        value: normalizeScoreValue(entry.scoreChange),
      }))
      .filter(item => Boolean(item.label));
  }, [catalogLevels, record]);

  /** 逐项立即生效：只替换被修改的字段，其余字段沿用当前记录 */
  const commit = (patch: Partial<Parameters<typeof buildUpdatedStudentEvaluationRecord>[1]>) => {
    if (!record || !editable || !onUpdateRecord) return;
    const updated = buildUpdatedStudentEvaluationRecord(
      record,
      {
        evaluation_date: record.evaluation_date,
        indicatorPath: record.indicatorPath,
        scoreChange: record.scoreChange,
        additionalIndicatorScores: record.additionalIndicatorScores,
        aiComment: record.aiComment,
        images: record.images,
        tagIds: record.tagIds,
        ...patch,
      },
      currentTeacherId,
      currentTeacherName,
    );
    onUpdateRecord({ ...record, ...updated } as TRecord);
  };

  const applyScoreItems = (nextScores: readonly RecordScoreItem[]) => {
    if (!record || nextScores.length === 0) return;
    const [primary, ...rest] = nextScores;
    const primaryPath = normalizeRecordIndicatorPath(normalizeIndicatorParts(primary.label), catalogLevels);
    const additionalIndicatorScores: StudentEvaluationAdditionalScore[] = rest
      .map(item => {
        const value = normalizeScoreValue(item.value);
        return {
          indicatorPath: normalizeRecordIndicatorPath(normalizeIndicatorParts(item.label), catalogLevels),
          points: Math.abs(value),
          scoreChange: value,
        };
      })
      .filter(item => item.indicatorPath.length > 0);
    commit({
      indicatorPath: primaryPath.length > 0 ? primaryPath : record.indicatorPath,
      scoreChange: normalizeScoreValue(primary.value),
      additionalIndicatorScores,
    });
  };

  const scoreView = view.kind === 'score' ? view : null;
  const scoreEditor = useRecordScoreEditorModel({
    open: Boolean(record && editable && scoreView),
    mode: scoreView?.mode ?? 'edit',
    scope: 'student',
    scores: scoreItems,
    focusScoreIndex: scoreView?.focusScoreIndex ?? 0,
    onClose: backToEdit,
    onSave: nextScores => {
      applyScoreItems(nextScores);
      backToEdit();
    },
  });

  const studentSlot = useMemo(() => {
    const displayName = student?.name || record?.studentName || '';
    if (!showStudent || !record || !displayName) return undefined;
    const gender = student?.gender ?? record.studentGender;
    const avatarSrc = student?.avatar
      || record.studentAvatar
      || (gender === 'female' ? ASSETS.AVATAR.GENERIC_GIRL : ASSETS.AVATAR.GENERIC_BOY);
    const rawNo = student?.studentNo
      || record.studentNo
      || (/\d/.test(record.studentId ?? '') ? record.studentId : '');

    return (
      <div className="flex min-w-0 items-center gap-1.5">
        <span className="h-[22px] w-[22px] shrink-0 overflow-hidden rounded-full bg-[var(--tm-bg-surface-muted)]">
          <StudentAvatarImage src={avatarSrc} alt="" className="h-full w-full rounded-full object-cover" decoding="async" />
        </span>
        {rawNo && <StudentRosterNumber studentNo={rawNo} ariaHidden variant="student-card" />}
        <span className="truncate text-[12px] font-medium leading-[20px] text-[var(--tm-record-body-text,var(--tm-text-primary))]">
          {displayName}
        </span>
      </div>
    );
  }, [record, showStudent, student]);

  const viewTitle = view.kind === 'edit'
    ? '编辑评价'
    : view.kind === 'date'
    ? '选择发生日期'
    : view.kind === 'tags'
      ? '打标签'
      : view.kind === 'score'
        ? scoreEditor.title
        : '评价详情';

  const header = view.kind === 'detail' ? (
    <MobileSunlitSheetHeader title="评价详情" closeAriaLabel="关闭评价详情" onClose={handleClose} />
  ) : (
    <MobileSunlitSheetHeader
      title={viewTitle}
      closeAriaLabel="关闭评价详情"
      titleContent={(
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={view.kind === 'edit' ? backToDetail : backToEdit}
            aria-label={view.kind === 'edit' ? '返回评价详情' : '返回编辑评价'}
            className="-ml-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--tm-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
          >
            <ChevronLeft className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
          </button>
          <h2 className="tm-gold-sheet-title truncate">{viewTitle}</h2>
        </div>
      )}
      onClose={handleClose}
    />
  );

  const renderBody = () => {
    if (!record) return null;
    if (view.kind === 'date') {
      return (
        <div className="tm-gold-picker tm-bottom-action-safe-area">
          <MobileSunlitDayCalendar
            key={record.id}
            value={record.evaluation_date?.slice(0, 10) ?? ''}
            min={minDate}
            max={effectiveMaxDate}
            today={getTodayChinaDate()}
            onSelect={nextDate => {
              const timeSuffix = record.evaluation_date.length > 10 ? record.evaluation_date.slice(10) : '';
              commit({ evaluation_date: `${nextDate}${timeSuffix}` });
              backToEdit();
            }}
          />
        </div>
      );
    }
    if (view.kind === 'tags') {
      const selected = normalizeRecordTagIds(record.tagIds ?? [], schoolRecordTags);
      return (
        <RecordTagPickerContent
          allTags={schoolRecordTags}
          draftIds={selected}
          onToggle={tagId => commit({ tagIds: normalizeRecordTagIds(toggleRecordTagId(selected, tagId), schoolRecordTags) })}
        />
      );
    }
    if (view.kind === 'score') return scoreEditor.renderBody();

    return (
      <div className="tm-gold-sheet-body pb-5">
        <EvaluationRecordDetailContent
          record={record}
          editable={editable && view.kind === 'edit'}
          onStartEdit={editable ? () => setView({ kind: 'edit' }) : undefined}
          studentSlot={studentSlot}
          catalogLevels={catalogLevels}
          availableTags={schoolRecordTags}
          deleteDescription={deleteDescription}
          onSaveComment={nextComment => commit({ aiComment: nextComment })}
          onEditTags={RECORD_TAGS_FEATURE_ENABLED ? () => setView({ kind: 'tags' }) : undefined}
          onEditDate={() => setView({ kind: 'date' })}
          onEditScore={scoreIndex => setView({ kind: 'score', mode: 'edit', focusScoreIndex: scoreIndex })}
          onRemoveScore={scoreIndex => applyScoreItems(scoreItems.filter((_, idx) => idx !== scoreIndex))}
          onAddScore={() => setView({ kind: 'score', mode: 'add', focusScoreIndex: 0 })}
          onAddPhotos={urls => commit({ images: [...(record.images ?? []), ...urls] })}
          onRemovePhoto={photoIndex => commit({ images: (record.images ?? []).filter((_, idx) => idx !== photoIndex) })}
          onDelete={deletable ? () => {
            const targetId = record.id;
            handleClose();
            onDeleteRecord?.(targetId);
          } : undefined}
        />
      </div>
    );
  };

  const isScoreView = view.kind === 'score';

  return (
    <MobileBottomSheet
      open={Boolean(record)}
      title="评价详情"
      size={isScoreView ? 'tall' : 'content'}
      sheetClassName="tm-gold-sheet"
      themeVariables={sunlitSheetTheme}
      showHandle={false}
      contentInset="none"
      contentLayout={isScoreView ? 'fill' : 'scroll'}
      flushContentBottom={isScoreView || view.kind === 'date'}
      footer={isScoreView ? scoreEditor.renderFooter() : undefined}
      onClose={handleClose}
      header={header}
    >
      {renderBody()}
    </MobileBottomSheet>
  );
}

export default SharedEvaluationRecordDetailSheet;
