import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { ReportCategory, ReportSectionCard } from '../student-report';
import TermReportVoiceMessageContent from './TermReportVoiceMessageContent';
import {
  readTermReportMessages,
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
  /** 仅输出卡片列表（嵌入「03 成长寄语」内部时使用，不单独包外层 ReportCategory） */
  bareCards?: boolean;
}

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
    title: '家长对我说',
    emptyPrompt: '暂未留言，支持打字、语音或上传图片记录对孩子本学期的反馈与寄语。',
    placeholder: '写下对孩子本学期的肯定、想法与期待...',
    signatureLabel: '家长签名',
  },
  {
    author: 'student',
    title: '我对自己说',
    emptyPrompt: '暂未留言，支持打字、语音或上传图片记录这学期的收获与想法。',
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
  bareCards = false,
}) => {
  const entry = useSyncExternalStore(
    subscribeTermReportMessages,
    () => readTermReportMessages(studentKey, period),
    () => readTermReportMessages(studentKey, period),
  );

  const [editingAuthor, setEditingAuthor] = useState<TermReportMessageAuthor | null>(null);

  useEffect(() => {
    setEditingAuthor(null);
  }, [studentKey, period]);

  const cards = MESSAGE_CARD_METAS.map(meta => {
    const content = meta.author === 'parent' ? entry.parentMessage : entry.studentMessage;
    const voice = meta.author === 'parent' ? entry.parentVoice : entry.studentVoice;
    const images = meta.author === 'parent' ? entry.parentImages : entry.studentImages;
    const isEditing = editable && !a4Mode && editingAuthor === meta.author;
    const hasContent = content.trim().length > 0 || Boolean(voice) || Boolean(images?.length);

    return (
      <ReportSectionCard
        key={meta.author}
        title={meta.title}
        surface="accent"
        accentTone={meta.author === 'parent' ? 'gold' : 'sky'}
        onEdit={editable && !a4Mode && hasContent && !isEditing ? () => setEditingAuthor(meta.author) : undefined}
        editLabel="编辑"
        editAriaLabel={`编辑${meta.title}`}
      >
        <TermReportVoiceMessageContent
          studentKey={studentKey}
          period={period}
          author={meta.author}
          title={meta.title}
          content={content}
          voice={voice}
          images={images}
          editable={editable}
          a4Mode={a4Mode}
          emptyPrompt={meta.emptyPrompt}
          placeholder={meta.placeholder}
          signatureLabel={meta.signatureLabel}
          isEditing={isEditing}
          onStartEdit={() => setEditingAuthor(meta.author)}
          onFinishEdit={() => setEditingAuthor(null)}
        />
      </ReportSectionCard>
    );
  });

  if (a4Mode) {
    return <div className="tm-sr-a4-card-stack">{cards}</div>;
  }

  if (bareCards) {
    return <>{cards}</>;
  }

  return (
    <ReportCategory id={id} title="成长留言" description="家校与孩子写给未来的记录，支持文字与语音留存">
      {cards}
    </ReportCategory>
  );
};

export default TermReportMessagesSection;
