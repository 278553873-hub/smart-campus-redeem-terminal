import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { PencilLine } from 'lucide-react';
import { ReportSectionCard } from '../../mobile-app/components/student-report';
import TermReportVoiceMessageContent from '../../mobile-app/components/term-report/TermReportVoiceMessageContent';
import {
  readTermReportMessages,
  subscribeTermReportMessages,
  type TermReportMessageAuthor,
} from '../../shared/termReportMessagesStore';

export interface ParentTermReportMessageCardProps {
  studentKey: string;
  period: string;
  author: TermReportMessageAuthor;
  title?: string;
  editable?: boolean;
  /** 嵌入通用版期末报告卡片体系（复用 ReportSectionCard 细竖线卡片与晨光金视觉语义） */
  embeddedInReport?: boolean;
  id?: string;
}

interface ParentTermReportMessagesProps {
  studentKey: string;
  period: string;
  editable?: boolean;
}

const CARD_META: Readonly<Record<TermReportMessageAuthor, {
  defaultTitle: string;
  emptyText: string;
  readonlyEmptyText: string;
  placeholder: string;
  accentTone: 'gold' | 'sky';
}>> = {
  parent: {
    defaultTitle: '家长对我说',
    emptyText: '暂未留言，支持打字、语音或上传图片记录对孩子本学期的寄语。',
    readonlyEmptyText: '暂未填写家长寄语。',
    placeholder: '写下对孩子本学期的肯定、想法与期待...',
    accentTone: 'gold',
  },
  student: {
    defaultTitle: '我对自己说',
    emptyText: '暂未留言，支持打字、语音或上传图片记录这学期的收获与想法。',
    readonlyEmptyText: '暂未填写学生自我寄语。',
    placeholder: '写下这学期的收获、难忘的事或想对未来说的话...',
    accentTone: 'sky',
  },
};

export const ParentTermReportMessageCard: React.FC<ParentTermReportMessageCardProps> = ({
  studentKey,
  period,
  author,
  title,
  editable = true,
  embeddedInReport = false,
  id,
}) => {
  const meta = CARD_META[author];
  const resolvedTitle = title?.trim() || meta.defaultTitle;
  const entry = useSyncExternalStore(
    subscribeTermReportMessages,
    () => readTermReportMessages(studentKey, period),
    () => readTermReportMessages(studentKey, period),
  );
  const content = author === 'parent' ? entry.parentMessage : entry.studentMessage;
  const voice = author === 'parent' ? entry.parentVoice : entry.studentVoice;
  const images = author === 'parent' ? entry.parentImages : entry.studentImages;
  const hasContent = content.trim().length > 0 || Boolean(voice) || Boolean(images?.length);

  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    setIsEditing(false);
  }, [studentKey, period, author]);

  const body = (
    <TermReportVoiceMessageContent
      studentKey={studentKey}
      period={period}
      author={author}
      title={resolvedTitle}
      content={content}
      voice={voice}
      images={images}
      editable={editable}
      emptyPrompt={editable ? meta.emptyText : meta.readonlyEmptyText}
      placeholder={meta.placeholder}
      isEditing={isEditing}
      onStartEdit={() => setIsEditing(true)}
      onFinishEdit={() => setIsEditing(false)}
    />
  );

  if (embeddedInReport) {
    return (
      <ReportSectionCard
        id={id}
        title={resolvedTitle}
        surface="accent"
        accentTone={meta.accentTone}
        onEdit={editable && hasContent && !isEditing ? () => setIsEditing(true) : undefined}
        editLabel="编辑"
        editAriaLabel={`编辑${resolvedTitle}`}
        className="scroll-mt-[100px]"
      >
        {body}
      </ReportSectionCard>
    );
  }

  return (
    <section
      id={id}
      className="rounded-[var(--pm-radius-card)] border border-[var(--pm-border-subtle)] bg-[var(--pm-bg-surface)] p-4 shadow-[var(--pm-shadow-card)]"
    >
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className="h-3.5 w-1 rounded-full"
            style={{
              background: author === 'parent'
                ? 'var(--pm-brand-primary)'
                : 'var(--pm-status-positive)',
            }}
            aria-hidden="true"
          />
          <h4 className="text-[14px] font-bold text-[var(--pm-text-primary)]">{resolvedTitle}</h4>
        </div>
        {editable && hasContent && !isEditing && (
          <button
            type="button"
            onClick={() => setIsEditing(true)}
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-semibold text-[var(--pm-brand-primary-strong)] hover:bg-[var(--pm-brand-primary-soft)]"
          >
            <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
            <span>编辑</span>
          </button>
        )}
      </div>
      {body}
    </section>
  );
};

const ParentTermReportMessages: React.FC<ParentTermReportMessagesProps> = ({
  studentKey,
  period,
  editable = true,
}) => (
  <div className="space-y-2 pt-1" aria-label="成长留言">
    <div className="flex items-center gap-2 px-1 pt-2">
      <span className="h-4 w-1 rounded-full bg-[var(--pm-brand-primary)]" aria-hidden="true" />
      <h3 className="text-[16px] font-bold text-[var(--pm-text-primary)]">成长留言</h3>
    </div>

    <ParentTermReportMessageCard
      studentKey={studentKey}
      period={period}
      author="parent"
      editable={editable}
    />
    <ParentTermReportMessageCard
      studentKey={studentKey}
      period={period}
      author="student"
      editable={editable}
    />
  </div>
);

export default ParentTermReportMessages;
