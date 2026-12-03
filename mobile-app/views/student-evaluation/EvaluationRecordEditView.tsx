import React from 'react';
import { Check, ChevronLeft } from 'lucide-react';
import { phoneText } from '../../styles/teacherMobileTokens';
import EvaluationRecordEditForm, { useEvaluationRecordEditDraft } from './EvaluationRecordEditForm';
import type { StudentEvaluationRecord, StudentEvaluationRecordUpdate } from './types';

interface EvaluationRecordEditViewProps {
  record: StudentEvaluationRecord;
  isEditingOthersRecord: boolean;
  termStartDate: string;
  termEndDate: string;
  onCancel: () => void;
  onSave: (update: StudentEvaluationRecordUpdate) => void;
}

const EvaluationRecordEditView: React.FC<EvaluationRecordEditViewProps> = ({
  record,
  isEditingOthersRecord,
  termStartDate,
  termEndDate,
  onCancel,
  onSave,
}) => {
  const draft = useEvaluationRecordEditDraft({
    record,
    isEditingOthersRecord,
    termStartDate,
    termEndDate,
    onSave,
  });
  const timeMatch = record.timestamp?.match(/\b(\d{2}:\d{2})/);
  const { reason } = draft;
  const canSubmitReason = !isEditingOthersRecord || reason.trim().length > 0;

  return (
    <div className="relative flex h-full min-h-0 flex-col overflow-hidden bg-transparent font-sans">
      <header className="flex h-11 shrink-0 items-center justify-between border-b border-[var(--tm-border-subtle)] bg-[var(--tm-bg-surface-glass)] px-4 backdrop-blur-md">
        <button type="button" onClick={onCancel} aria-label="取消修改" className="-ml-2 flex h-11 w-11 items-center justify-center rounded-full text-[var(--tm-text-secondary)] active:bg-[var(--tm-bg-surface-soft)]">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <h1 className={`${phoneText.navTitle} text-[var(--tm-text-primary)]`}>修改评价</h1>
        <button
          type="button"
          onClick={() => {
            if (!canSubmitReason) {
              draft.submit();
              return;
            }
            draft.submit();
          }}
          aria-label="保存评价修改"
          className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full text-[var(--tm-brand-primary-strong)] active:bg-[var(--tm-brand-primary-soft)]"
        >
          <Check className="h-5 w-5" />
        </button>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto px-4 pb-10 pt-4 no-scrollbar">
        <div className="rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface)] p-4 [box-shadow:var(--tm-shadow-card)]">
          <EvaluationRecordEditForm
            draft={draft}
            timeLabel={timeMatch?.[1]}
            isEditingOthersRecord={isEditingOthersRecord}
            termStartDate={termStartDate}
            termEndDate={termEndDate}
          />
        </div>
      </main>
    </div>
  );
};

export default EvaluationRecordEditView;
