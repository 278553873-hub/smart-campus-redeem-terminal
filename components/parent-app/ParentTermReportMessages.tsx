import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { PencilLine } from 'lucide-react';
import {
  readTermReportMessages,
  saveTermReportMessage,
  subscribeTermReportMessages,
  type TermReportMessageAuthor,
} from '../../shared/termReportMessagesStore';

interface ParentTermReportMessagesProps {
  studentKey: string;
  period: string;
}

const MAX_MESSAGE_LENGTH = 500;

const CARDS: ReadonlyArray<{
  author: TermReportMessageAuthor;
  title: string;
  emptyText: string;
  placeholder: string;
}> = [
  {
    author: 'parent',
    title: '家长留言',
    emptyText: '暂未留言，写下对孩子本学期的反馈与寄语，留作未来回顾。',
    placeholder: '写下对孩子本学期的肯定、想法与期待...',
  },
  {
    author: 'student',
    title: '学生留言',
    emptyText: '暂未留言，让孩子写下这学期的收获与当时的想法。',
    placeholder: '写下这学期的收获、难忘的事或想对未来说的话...',
  },
];

const ParentTermReportMessages: React.FC<ParentTermReportMessagesProps> = ({ studentKey, period }) => {
  const entry = useSyncExternalStore(
    subscribeTermReportMessages,
    () => readTermReportMessages(studentKey, period),
    () => readTermReportMessages(studentKey, period),
  );
  const [editingAuthor, setEditingAuthor] = useState<TermReportMessageAuthor | null>(null);
  const [draft, setDraft] = useState('');

  useEffect(() => {
    setEditingAuthor(null);
    setDraft('');
  }, [studentKey, period]);

  const beginEdit = (author: TermReportMessageAuthor) => {
    setEditingAuthor(author);
    setDraft(author === 'parent' ? entry.parentMessage : entry.studentMessage);
  };

  const handleSave = (author: TermReportMessageAuthor) => {
    saveTermReportMessage(studentKey, period, author, draft);
    setEditingAuthor(null);
    setDraft('');
  };

  return (
    <div className="space-y-2 pt-1" aria-label="成长留言">
      <div className="flex items-center gap-2 px-1 pt-2">
        <span className="h-4 w-1 rounded-full bg-[var(--pm-brand-primary)]" aria-hidden="true" />
        <h3 className="text-[16px] font-bold text-[var(--pm-text-primary)]">成长留言</h3>
      </div>

      {CARDS.map(card => {
        const content = card.author === 'parent' ? entry.parentMessage : entry.studentMessage;
        const updatedAt = card.author === 'parent' ? entry.parentUpdatedAt : entry.studentUpdatedAt;
        const hasContent = content.trim().length > 0;
        const isEditing = editingAuthor === card.author;

        return (
          <section
            key={card.author}
            className="rounded-[var(--pm-radius-card)] bg-[var(--pm-bg-surface)] p-4 [box-shadow:var(--pm-shadow-card)]"
          >
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-[15px] font-bold text-[var(--pm-text-primary)]">{card.title}</h4>
              {hasContent && !isEditing && (
                <button
                  type="button"
                  onClick={() => beginEdit(card.author)}
                  className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--pm-brand-primary)]"
                >
                  <PencilLine size={13} aria-hidden="true" />
                  <span>编辑</span>
                </button>
              )}
            </div>

            {isEditing ? (
              <div className="mt-3 space-y-2.5">
                <textarea
                  value={draft}
                  maxLength={MAX_MESSAGE_LENGTH}
                  rows={4}
                  placeholder={card.placeholder}
                  aria-label={card.title}
                  onChange={event => setDraft(event.target.value)}
                  className="w-full rounded-[var(--pm-radius-inner)] border border-[var(--pm-border-subtle,#DCE3EC)] bg-[var(--pm-bg-canvas,#F6F8FB)] p-3 text-[14px] leading-relaxed text-[var(--pm-text-primary)] outline-none focus:border-[var(--pm-brand-primary)] focus:bg-[var(--pm-bg-surface)]"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] tabular-nums text-[var(--pm-text-muted)]">
                    {draft.length}/{MAX_MESSAGE_LENGTH}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => { setEditingAuthor(null); setDraft(''); }}
                      className="rounded-full border border-[var(--pm-border-subtle,#DCE3EC)] px-3.5 py-1.5 text-[12px] font-semibold text-[var(--pm-text-secondary)]"
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSave(card.author)}
                      className="rounded-full bg-[var(--pm-brand-primary)] px-3.5 py-1.5 text-[12px] font-semibold text-[var(--pm-text-inverse)]"
                    >
                      保存留言
                    </button>
                  </div>
                </div>
              </div>
            ) : hasContent ? (
              <div className="mt-2.5 space-y-2">
                <p className="whitespace-pre-wrap break-words text-[14px] leading-relaxed text-[var(--pm-text-secondary)]">
                  {content}
                </p>
                {updatedAt && (
                  <p className="text-right text-[12px] tabular-nums text-[var(--pm-text-muted)]">{updatedAt} 留存</p>
                )}
              </div>
            ) : (
              <div className="mt-3 rounded-[var(--pm-radius-inner)] border border-dashed border-[var(--pm-border-subtle,#DCE3EC)] bg-[var(--pm-bg-canvas,#F6F8FB)] p-3.5">
                <p className="text-[13px] leading-relaxed text-[var(--pm-text-secondary)]">{card.emptyText}</p>
                <button
                  type="button"
                  onClick={() => beginEdit(card.author)}
                  className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-[var(--pm-brand-primary)] px-3.5 py-1.5 text-[12px] font-semibold text-[var(--pm-text-inverse)]"
                >
                  <PencilLine size={13} aria-hidden="true" />
                  <span>写下{card.title}</span>
                </button>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
};

export default ParentTermReportMessages;
