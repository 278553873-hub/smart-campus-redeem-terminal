import React from 'react';
import { PencilLine, Plus } from 'lucide-react';
import { ReportSectionCard } from './ReportSectionCard';

export interface ReportNumberedItem {
  title: string;
  text: string;
}

export interface ReportNumberedListCardProps {
  items: ReportNumberedItem[];
  onEditItem?: (index: number) => void;
  onAddItem?: () => void;
  addLabel?: string;
}

/** 类型 6a：编号要点卡组（每张卡片独立承载编辑入口，并支持按需提供轻量新增卡片入口）。 */
export const ReportNumberedListCard: React.FC<ReportNumberedListCardProps> = ({
  items,
  onEditItem,
  onAddItem,
  addLabel = '新增卡片',
}) => (
  <>
    {items.map((item, index) => (
      <ReportSectionCard key={index} className="tm-sr-numbered-card">
        <span className="tm-sr-numbered-card__index">{String(index + 1).padStart(2, '0')}</span>
        <div className="tm-sr-numbered-card__content">
          <div className="tm-sr-inline-head tm-sr-numbered-card__head">
            <h3 className="tm-sr-numbered-card__title">{item.title}</h3>
            {onEditItem && (
              <button
                type="button"
                onClick={() => onEditItem(index)}
                aria-label={`编辑${item.title}`}
                className="tm-sr-edit-btn"
              >
                <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
                <span>编辑</span>
              </button>
            )}
          </div>
          <p className="tm-sr-numbered-card__text">{item.text}</p>
        </div>
      </ReportSectionCard>
    ))}
    {onAddItem && (
      <button type="button" onClick={onAddItem} className="tm-sr-add-card-btn">
        <Plus className="h-4 w-4" aria-hidden="true" />
        <span>{addLabel}</span>
      </button>
    )}
  </>
);
