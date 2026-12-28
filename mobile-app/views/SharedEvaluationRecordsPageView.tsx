import React from 'react';
import SharedEvaluationRecordsView, {
  type SharedEvaluationRecordsViewProps,
} from '../components/evaluation-records/SharedEvaluationRecordsView';
import type { SharedEvaluationRecordItem, SharedEvaluationRecordsFilterState } from '../domain/sharedEvaluationRecordsFilter';
import type { Student } from '../types';

export interface SharedEvaluationRecordsPagePayload<TRecord extends SharedEvaluationRecordItem = SharedEvaluationRecordItem> {
  title?: string;
  records: readonly TRecord[];
  initialFilter?: Partial<SharedEvaluationRecordsFilterState>;
  filterResetKey?: string;
  rosterStudents?: readonly Student[];
  classes?: readonly { id: string; name: string }[];
  showClassBadge?: boolean;
  canEditRecords?: boolean;
  canEditOtherTeachersRecords?: boolean;
  canDeleteRecords?: boolean;
  onUpdateRecord?: (updated: TRecord) => void;
  onDeleteRecord?: (recordId: string) => void;
  onSelectStudent?: (studentId: string) => void;
}

const SharedEvaluationRecordsPageView: React.FC<SharedEvaluationRecordsViewProps> = (props) => (
  <SharedEvaluationRecordsView {...props} />
);

export default SharedEvaluationRecordsPageView;
