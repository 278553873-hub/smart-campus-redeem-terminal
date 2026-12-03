import React from 'react';
import { PencilLine } from 'lucide-react';

export interface ReportSectionCardProps {
  title?: string;
  onEdit?: () => void;
  editAriaLabel?: string;
  className?: string;
  children: React.ReactNode;
}

/** 通用二级卡片壳：位于 ReportCategory 分类下，可选带子标题与卡片级「编辑」按钮。 */
export const ReportSectionCard: React.FC<ReportSectionCardProps> = ({
  title,
  onEdit,
  editAriaLabel,
  className = '',
  children,
}) => (
  <article className={`tm-sr-card ${className}`.trim()}>
    {(title || onEdit) && (
      <header className="tm-sr-card__header">
        {title ? <h3 className="tm-sr-card__title">{title}</h3> : <span />}
        {onEdit && (
          <button
            type="button"
            onClick={onEdit}
            aria-label={editAriaLabel ?? (title ? `编辑${title}` : '编辑')}
            className="tm-sr-edit-btn"
          >
            <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
            <span>编辑</span>
          </button>
        )}
      </header>
    )}
    {children}
  </article>
);
