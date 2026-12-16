import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { PencilLine } from 'lucide-react';
import { ReportCategory, ReportSectionCard } from '../student-report';
import { TERM_REPORT_CATEGORY_MAP } from '../../../shared/termReportStructure';
import {
  readTermReportMessages,
  saveTermReportMessage,
  subscribeTermReportMessages,
  type TermReportMessageAuthor,
} from '../../../shared/termReportMessagesStore';

interface TermReportMessagesSectionProps {
  studentKey: string;
  period: string;
  id?: string;
  /** 是否允许现场填写与修改留言（移动端默认支持，A4 打印页为只读） */
  editable?: boolean;
  /** A4 打印排布模式（不显示编辑按钮，留白展示书写线） */
  a4Mode?: boolean;
}

const MAX_MESSAGE_LENGTH = 500;

interface MessageCardMeta {
  author: TermReportMessageAuthor;
  title: string;
  emptyPrompt: string;
  placeholder: string;
  signatureLabel: string;
}

const MESSAGE_CARD_METAS: readonly MessageCardMeta[] = [
  {
    author: 'parent',
    title: '家长留言',
    emptyPrompt: '暂未留言，写下对孩子本学期的反馈与寄语，留作未来回顾。',
    placeholder: '写下对孩子本学期的肯定、想法与期待...',
    signatureLabel: '家长签名',
  },
  {
    author: 'student',
    title: '学生留言',
    emptyPrompt: '暂未留言，记录这学期的收获与当时的想法，未来再看更有意义。',
    placeholder: '写下这学期的收获、难忘的事或想对未来说的话...',
    signatureLabel: '学生签名',
  },
];

export const TermReportMessagesSection: React.FC<TermReportMessagesSectionProps> = ({
  studentKey,
  period,
  id = 'section-messages',
  editable = true,
  a4Mode = false,
}) => {
  const entry = useSyncExternalStore(
    subscribeTermReportMessages,
    () => readTermReportMessages(studentKey, period),
    () => readTermReportMessages(studentKey, period),
  );

  const [editingAuthor, setEditingAuthor] = useState<TermReportMessageAuthor | null>(null);
  const [draftText, setDraftText] = useState('');

  useEffect(() => {
    setEditingAuthor(null);
    setDraftText('');
  }, [studentKey, period]);

  const startEditing = (author: TermReportMessageAuthor) => {
    const currentText = author === 'parent' ? entry.parentMessage : entry.studentMessage;
    setEditingAuthor(author);
    setDraftText(currentText);
  };

  const cancelEditing = () => {
    setEditingAuthor(null);
    setDraftText('');
  };

  const handleSave = (author: TermReportMessageAuthor) => {
    saveTermReportMessage(studentKey, period, author, draftText);
    setEditingAuthor(null);
    setDraftText('');
  };

  const cards = MESSAGE_CARD_METAS.map(meta => {
    const content = meta.author === 'parent' ? entry.parentMessage : entry.studentMessage;
    const updatedAt = meta.author === 'parent' ? entry.parentUpdatedAt : entry.studentUpdatedAt;
    const isEditing = editable && !a4Mode && editingAuthor === meta.author;
    const hasContent = content.trim().length > 0;

    return (
      <ReportSectionCard
        key={meta.author}
        title={meta.title}
        surface="standard"
        onEdit={editable && !a4Mode && hasContent && !isEditing ? () => startEditing(meta.author) : undefined}
        editLabel="编辑"
        editAriaLabel={`编辑${meta.title}`}
      >
        {isEditing ? (
          <div className="tm-sr-msg-editor">
            <textarea
              value={draftText}
              maxLength={MAX_MESSAGE_LENGTH}
              rows={4}
              placeholder={meta.placeholder}
              aria-label={meta.title}
              className="tm-sr-msg-textarea"
              onChange={event => setDraftText(event.target.value)}
            />
            <div className="tm-sr-msg-editor-footer">
              <span className="tm-sr-msg-counter">{draftText.length}/{MAX_MESSAGE_LENGTH}</span>
              <div className="tm-sr-msg-actions">
                <button type="button" className="tm-sr-msg-btn tm-sr-msg-btn--ghost" onClick={cancelEditing}>
                  取消
                </button>
                <button type="button" className="tm-sr-msg-btn tm-sr-msg-btn--primary" onClick={() => handleSave(meta.author)}>
                  保存留言
                </button>
              </div>
            </div>
          </div>
        ) : hasContent ? (
          <div className="tm-sr-msg-filled">
            <p className="tm-sr-msg-text">{content}</p>
            {updatedAt && <span className="tm-sr-msg-time">{updatedAt} 留存</span>}
          </div>
        ) : a4Mode ? (
          <div className="tm-sr-msg-a4-lines" aria-label={`${meta.title}手写区`}>
            <span className="tm-sr-msg-a4-line" />
            <span className="tm-sr-msg-a4-line" />
            <span className="tm-sr-msg-a4-line" />
            <span className="tm-sr-msg-a4-line" />
            <div className="tm-sr-msg-a4-sign">
              <span>{meta.signatureLabel}：______________</span>
            </div>
          </div>
        ) : (
          <div className="tm-sr-msg-empty">
            <p className="tm-sr-msg-empty-text">{meta.emptyPrompt}</p>
            {editable && (
              <button
                type="button"
                className="tm-sr-msg-trigger"
                onClick={() => startEditing(meta.author)}
              >
                <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
                <span>写下{meta.title}</span>
              </button>
            )}
          </div>
        )}
      </ReportSectionCard>
    );
  });

  if (a4Mode) {
    return <div className="tm-sr-a4-card-stack">{cards}</div>;
  }

  return (
    <ReportCategory id={id} title={TERM_REPORT_CATEGORY_MAP.messages.title}>
      {cards}
    </ReportCategory>
  );
};

export default TermReportMessagesSection;
