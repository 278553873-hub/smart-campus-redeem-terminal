import React from 'react';
import { PencilLine } from 'lucide-react';

export interface ReportSectionCardProps {
  id?: string;
  title?: string;
  onEdit?: () => void;
  editLabel?: string;
  editActive?: boolean;
  editAriaLabel?: string;
  className?: string;
  children: React.ReactNode;
}

/** 通用二级卡片壳：位于 ReportCategory 分类下，可选带子标题与卡片级「编辑」按钮。 */
export const ReportSectionCard: React.FC<ReportSectionCardProps> = ({
  id,
  title,
  onEdit,
  editLabel = '编辑',
  editActive = false,
  editAriaLabel,
  className = '',
  children,
}) => (
  <article id={id} className={`tm-sr-card ${className}`.trim()}>
    {(title || onEdit) && (
      <header className="tm-sr-card__header">
        {title ? <h3 className="tm-sr-card__title">{title}</h3> : <span />}
        {onEdit && (
          <button
            type="button"
            onClick={onEdit}
            aria-label={editAriaLabel ?? (title ? `${editLabel}${title}` : editLabel)}
            className={`tm-sr-edit-btn ${editActive ? 'tm-sr-edit-btn--active' : ''}`.trim()}
          >
            <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{editLabel}</span>
          </button>
        )}
      </header>
    )}
    {children}
  </article>
);
