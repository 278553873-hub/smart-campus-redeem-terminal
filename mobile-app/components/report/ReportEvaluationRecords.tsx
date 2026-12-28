import React, { useMemo, useState } from 'react';
import { ImagePreview } from '../../../components/media/ImageGallery';
import { teacherIndicatorCatalogs } from '../../data/teacherIndicatorCatalog';
import type { ClassReportEvaluationRecord } from '../../domain/classReportEvaluationRecords';
import type { SharedEvaluationRecordsFilterState } from '../../domain/sharedEvaluationRecordsFilter';
import type { Student } from '../../types';
import SharedEvaluationRecordCard from '../evaluation-records/SharedEvaluationRecordCard';
import SharedEvaluationRecordsView from '../evaluation-records/SharedEvaluationRecordsView';

export function ReportEvaluationRecordList({
  records,
  onSelect,
  rosterStudents = [],
  showClassBadge = false,
  activeIndicatorFilterPath,
}: {
  records: ClassReportEvaluationRecord[];
  onSelect: (record: ClassReportEvaluationRecord) => void;
  rosterStudents?: readonly Student[];
  showClassBadge?: boolean;
  activeIndicatorFilterPath?: readonly string[];
}) {
  const [imagePreview, setImagePreview] = useState<{ images: string[]; index: number } | null>(null);
  const studentById = useMemo(
    () => new Map(rosterStudents.map(stu => [stu.id, stu])),
    [rosterStudents],
  );

  if (!records.length) {
    return (
      <p className="py-6 text-center text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-secondary)]">
        当前筛选下暂无评价记录
      </p>
    );
  }

  return (
    <>
      <ul role="list">
        {records.map(record => (
          <SharedEvaluationRecordCard
            key={record.id}
            record={record}
            student={studentById.get(record.studentId)}
            variant="embedded"
            showDateInMeta
            showClassBadge={showClassBadge}
            catalogLevels={teacherIndicatorCatalogs.student.levels}
            activeIndicatorFilterPath={activeIndicatorFilterPath}
            onSelect={onSelect}
            onPreviewImages={(images, index) => setImagePreview({ images, index })}
          />
        ))}
      </ul>
      {imagePreview && (
        <ImagePreview
          portalRootId="teacher-mobile-overlay-root"
          images={imagePreview.images}
          initialIndex={imagePreview.index}
          label="评价图片预览"
          topInset="max(var(--mini-program-status-bar-height, 0px), env(safe-area-inset-top, 0px))"
          onClose={() => setImagePreview(null)}
        />
      )}
    </>
  );
}

export function ReportEvaluationRecordsPage({
  records,
  selected,
  onSelect,
  initialFilter,
  filterResetKey,
  rosterStudents,
  classes,
  currentTeacherId,
  currentTeacherName,
  canEditRecords = true,
  canEditOtherTeachersRecords = false,
  onUpdateRecord,
  onSelectStudent,
}: {
  records: ClassReportEvaluationRecord[];
  selected?: ClassReportEvaluationRecord | null;
  onSelect?: (record: ClassReportEvaluationRecord | null) => void;
  initialFilter?: Partial<SharedEvaluationRecordsFilterState>;
  filterResetKey?: string;
  rosterStudents?: readonly Student[];
  classes?: readonly { id: string; name: string }[];
  currentTeacherId?: string;
  currentTeacherName?: string;
  canEditRecords?: boolean;
  canEditOtherTeachersRecords?: boolean;
  onUpdateRecord?: (updated: ClassReportEvaluationRecord) => void;
  onSelectStudent?: (studentId: string) => void;
}) {
  return (
    <SharedEvaluationRecordsView
      records={records}
      initialFilter={initialFilter}
      filterResetKey={filterResetKey}
      rosterStudents={rosterStudents}
      classes={classes}
      currentTeacherId={currentTeacherId}
      currentTeacherName={currentTeacherName}
      canEditRecords={canEditRecords}
      canEditOtherTeachersRecords={canEditOtherTeachersRecords}
      selectedRecord={selected}
      onSelectedRecordChange={onSelect}
      onUpdateRecord={onUpdateRecord}
      onSelectStudent={onSelectStudent}
    />
  );
}
