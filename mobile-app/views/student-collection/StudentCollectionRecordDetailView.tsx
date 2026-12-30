import React from 'react';
import { CalendarDays, ChevronLeft, UserRound, UserRoundCheck, UsersRound } from 'lucide-react';
import {
  formatQuestionnaireAnswer,
  getQuestionnaireImageUrls,
  type StudentCollectionHistoryItem,
} from '../../../shared/questionnaireStore';
import { FormImageAnswerGallery } from '../../../components/questionnaire/FormImageUploadField';

interface StudentCollectionRecordDetailViewProps {
  item: StudentCollectionHistoryItem;
  onBack: () => void;
}

const modeMeta = {
  guardian_questionnaire: {
    label: '家长问卷',
    icon: UsersRound,
    badgeClass: 'border border-[var(--tm-audience-guardian-border)] bg-[var(--tm-audience-guardian-soft)] text-[var(--tm-audience-guardian-strong)]',
  },
  student_information: {
    label: '学生采集',
    icon: UserRoundCheck,
    badgeClass: 'border border-[var(--tm-audience-student-border)] bg-[var(--tm-audience-student-soft)] text-[var(--tm-audience-student-strong)]',
  },
} as const;

const formatDetailDate = (value: string) => {
  if (!value) return '';
  const [date, time] = value.split(' ');
  const [year, month, day] = date.split('-');
  if (!year || !month || !day) return value;
  return `${year}年${month}月${day}日${time ? ` ${time}` : ''}`;
};

const StudentCollectionRecordDetailView: React.FC<StudentCollectionRecordDetailViewProps> = ({ item, onBack }) => {
  const meta = modeMeta[item.collectionMode];
  const ModeIcon = meta.icon;
  return (
    <div className="relative flex h-full min-h-0 flex-col overflow-hidden bg-[var(--tm-bg-page)] font-sans text-[var(--tm-text-primary)]">
      <header className="sticky top-0 z-40 flex h-11 shrink-0 items-center justify-between bg-[var(--tm-page-plain-header-bg)] px-4">
        <button type="button" onClick={onBack} aria-label="返回学生详情" className="-ml-2 flex h-11 w-11 items-center justify-center rounded-full text-[var(--tm-text-secondary)] active:bg-[var(--tm-bg-surface-muted)]">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <h1 className="pointer-events-none absolute inset-x-16 truncate text-center text-[length:var(--tm-font-size-section-title)] font-bold text-[var(--tm-text-primary)]">采集详情</h1>
        <div className="h-11 w-11" aria-hidden="true" />
      </header>

      <main className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-5 pb-8 no-scrollbar">
        <section className="mt-4 rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface)] p-4 [box-shadow:var(--tm-shadow-card)]">
          <h2 className="text-balance text-[length:var(--tm-font-size-section-title)] font-bold leading-6 text-[var(--tm-text-primary)]">{item.title}</h2>
          {item.description && <p className="mt-1 line-clamp-2 text-pretty text-[length:var(--tm-font-size-compact)] font-medium leading-5 text-[var(--tm-text-secondary)]">{item.description}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)]">
            <span className={`inline-flex h-6 items-center gap-1 rounded-full px-2 text-[length:var(--tm-font-size-badge)] font-semibold ${meta.badgeClass}`}><ModeIcon className="h-3.5 w-3.5" />{meta.label}</span>
            <span className="inline-flex items-center gap-1.5"><UserRound className="h-3.5 w-3.5 text-[var(--tm-text-tertiary)]" />{item.respondentLabel}</span>
          </div>
          <div className="mt-2 inline-flex items-center gap-1.5 text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-tertiary)]">
            <CalendarDays className="h-3.5 w-3.5" />{formatDetailDate(item.completedAt)}
          </div>
        </section>

        <section className="mt-[var(--tm-layout-card-gap)] divide-y divide-[var(--tm-border-subtle)] overflow-hidden rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface)] [box-shadow:var(--tm-shadow-card)]">
          {item.questions.map((question, index) => {
            if (question.type === 'image') {
              return (
                <div key={question.id} className="px-4 py-4">
                  <div className="text-pretty text-[length:var(--tm-font-size-compact)] font-medium leading-5 text-[var(--tm-text-secondary)]">{index + 1}. {question.title}</div>
                  <div className="mt-3">
                    <FormImageAnswerGallery images={getQuestionnaireImageUrls(item.answers[question.id])} label={question.title} emptyText="未上传" />
                  </div>
                </div>
              );
            }
            const answer = formatQuestionnaireAnswer(item.answers[question.id], question);
            const empty = answer === '未填写';
            return (
              <div key={question.id} className="px-4 py-4">
                <div className="text-pretty text-[length:var(--tm-font-size-compact)] font-medium leading-5 text-[var(--tm-text-secondary)]">{index + 1}. {question.title}</div>
                <div className={`mt-2 whitespace-pre-wrap text-pretty text-[length:var(--tm-font-size-body)] font-semibold leading-6 ${empty ? 'text-[var(--tm-text-disabled)]' : 'text-[var(--tm-text-primary)]'}`}>{answer}</div>
              </div>
            );
          })}
        </section>
      </main>
    </div>
  );
};

export default StudentCollectionRecordDetailView;
