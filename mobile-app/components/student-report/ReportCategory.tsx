import React from 'react';
import { PencilLine } from 'lucide-react';

export interface ReportCategoryProps {
  id?: string;
  title: string;
  description?: string;
  onEdit?: () => void;
  editLabel?: string;
  editActive?: boolean;
  editAriaLabel?: string;
  children: React.ReactNode;
}

/**
 * 报告第一层抽象「分类容器」：
 * 直接落于浅灰页面底面，不包裹白框；以晨光晴金渐变竖标与清晰大间距分隔章节，
 * 下方自由承载一张或多张标准内容卡片。
 */
export const ReportCategory: React.FC<ReportCategoryProps> = ({
  id,
  title,
  description,
  onEdit,
  editLabel = '编辑',
  editActive = false,
  editAriaLabel,
  children,
}) => (
  <section id={id} className="tm-sr-category" aria-label={title}>
    <header className="tm-sr-category__header">
      <div className="tm-sr-category__title-wrap">
        <span className="tm-sr-category__accent" aria-hidden="true" />
        <h2 className="tm-sr-category__title">{title}</h2>
      </div>
      {onEdit && (
        <button
          type="button"
          onClick={onEdit}
          aria-label={editAriaLabel ?? `${editLabel}${title}`}
          className={`tm-sr-edit-btn ${editActive ? 'tm-sr-edit-btn--active' : ''}`.trim()}
        >
          <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{editLabel}</span>
        </button>
      )}
    </header>
    {description && <p className="tm-sr-category__desc">{description}</p>}
    <div className="tm-sr-category__body">{children}</div>
  </section>
);
