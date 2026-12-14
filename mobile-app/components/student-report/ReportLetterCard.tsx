import React from 'react';
import { PencilLine } from 'lucide-react';
import { ReportSectionCard } from './ReportSectionCard';

export type ReportLetterBlock =
  | {
      kind: 'numberedBlanks';
      prompt: string;
      items: readonly string[];
    }
  | {
      kind: 'underlineParagraph';
      prompt: string;
      value: string;
    }
  | {
      kind: 'framedSentence';
      prefix: string;
      value: string;
      suffix: string;
    };

export interface ReportLetterCardProps {
  blocks: ReportLetterBlock[];
  onEdit?: () => void;
  editAriaLabel?: string;
}

const CIRCLED_NUMBERS = ['①', '②', '③', '④', '⑤'] as const;

/** 类型 6b：寄语信笺卡（复用统一总评金线表面 surface="highlight"，「编辑」按钮齐平于首行右侧）。 */
export const ReportLetterCard: React.FC<ReportLetterCardProps> = ({
  blocks,
  onEdit,
  editAriaLabel = '编辑寄语',
}) => (
  <ReportSectionCard
    surface="highlight"
    className="tm-sr-letter-card__stack"
  >
    {blocks.map((block, index) => {
      const renderHeaderLine = (text: string) => (
        <div className="tm-sr-inline-head">
          <p className="tm-sr-letter__prompt">{text}</p>
          {index === 0 && onEdit && (
            <button
              type="button"
              onClick={onEdit}
              aria-label={editAriaLabel}
              className="tm-sr-edit-btn"
            >
              <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
              <span>编辑</span>
            </button>
          )}
        </div>
      );

      if (block.kind === 'numberedBlanks') {
        return (
          <div key={index}>
            {renderHeaderLine(block.prompt)}
            <p className="tm-sr-letter__line">
              {block.items.map((item, itemIdx) => (
                <React.Fragment key={itemIdx}>
                  {itemIdx > 0 && ' '}
                  <span>{CIRCLED_NUMBERS[itemIdx] ?? `${itemIdx + 1}.`}</span>
                  <span className="tm-sr-letter__blank">{item}</span>
                </React.Fragment>
              ))}
            </p>
          </div>
        );
      }
      if (block.kind === 'underlineParagraph') {
        return (
          <div key={index}>
            {renderHeaderLine(block.prompt)}
            <p className="tm-sr-letter__line">
              <span className="tm-sr-letter__blank">{block.value}</span>
            </p>
          </div>
        );
      }
      return (
        <div key={index}>
          {renderHeaderLine(block.prefix)}
          <p className="tm-sr-letter__line">
            <span className="tm-sr-letter__blank">{block.value}</span>
            <span>{block.suffix}</span>
          </p>
        </div>
      );
    })}
  </ReportSectionCard>
);
