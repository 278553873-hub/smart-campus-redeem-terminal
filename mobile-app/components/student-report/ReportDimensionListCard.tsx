import React from 'react';
import { PencilLine } from 'lucide-react';
import { ReportSectionCard } from './ReportSectionCard';

export interface ReportDimensionItem {
  key: string;
  label: string;
  subtitle?: string;
  body: string;
}

export interface ReportDimensionListCardProps {
  title?: string;
  editAriaLabel?: string;
  items: ReportDimensionItem[];
  onEdit?: () => void;
}

/** 类型 4：维度条目卡（无独立卡片标题时，将「编辑」按钮自然齐平于首行右侧，不额外占空行）。 */
export const ReportDimensionListCard: React.FC<ReportDimensionListCardProps> = ({
  title,
  editAriaLabel,
  items,
  onEdit,
}) => (
  <ReportSectionCard
    title={title}
    onEdit={title ? onEdit : undefined}
    editAriaLabel={editAriaLabel}
  >
    <div className="tm-sr-dim-list">
      {items.map((item, index) => (
        <div key={item.key} className="tm-sr-dim-row">
          <div className="tm-sr-dim-row__top">
            <div className="tm-sr-dim-row__head">
              <span className="tm-sr-dim-row__label">{item.label}</span>
              {item.subtitle && <span className="tm-sr-dim-row__sub">{item.subtitle}</span>}
            </div>
            {!title && index === 0 && onEdit && (
              <button
                type="button"
                onClick={onEdit}
                aria-label={editAriaLabel ?? '编辑内容'}
                className="tm-sr-edit-btn"
              >
                <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
                <span>编辑</span>
              </button>
            )}
          </div>
          <p className="tm-sr-dim-row__body">{item.body}</p>
        </div>
      ))}
    </div>
  </ReportSectionCard>
);
