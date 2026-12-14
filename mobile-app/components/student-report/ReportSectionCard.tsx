import React from 'react';
import { PencilLine } from 'lucide-react';

/**
 * 通用学生成长报告卡片表面语义档位（方案 A · 全白轻量化体系）：
 * - standard：纯白标准卡（默认，承载 75%–85% 常规数据、图表、高光与长列表）
 * - highlight：总评/寄语卡（纯白底 + 顶部 3px 晨光金细线 + 右上极淡水印引号）
 * - accent：细竖线提示/引语卡（纯白底 + 左侧 3.5px 语义色细竖线，用于短结论建议与多方声音）
 */
export type ReportCardSurface = 'standard' | 'highlight' | 'accent';

export type ReportCardAccentTone = 'gold' | 'teal' | 'sky' | 'apricot' | 'neutral';

export interface ReportSectionCardProps {
  id?: string;
  title?: string;
  /** 卡片表面语义档位，默认 standard 纯白卡 */
  surface?: ReportCardSurface;
  /** 仅当 surface="accent" 时生效，控制左侧 3.5px 语义细竖线颜色，默认 teal */
  accentTone?: ReportCardAccentTone | 'mint';
  /** 可选标题旁轻量语义徽标（默认不传，避免冗余文案） */
  badge?: string;
  onEdit?: () => void;
  editLabel?: string;
  editActive?: boolean;
  editAriaLabel?: string;
  /** 供业务侧标识卡片用途（如总体评价），不影响样式 */
  dataTermCard?: string;
  className?: string;
  children: React.ReactNode;
}

const normalizeAccentTone = (tone?: ReportCardAccentTone | 'mint'): ReportCardAccentTone => {
  if (!tone) return 'teal';
  return tone === 'mint' ? 'teal' : tone;
};

/** 通用报告内容卡片壳：位于 ReportCategory 分类下，统一承载纯白标准、总评金线与语义细竖线三种轻量化表面。 */
export const ReportSectionCard: React.FC<ReportSectionCardProps> = ({
  id,
  title,
  surface = 'standard',
  accentTone,
  badge,
  onEdit,
  editLabel = '编辑',
  editActive = false,
  editAriaLabel,
  dataTermCard,
  className = '',
  children,
}) => {
  const resolvedTone = surface === 'accent' ? normalizeAccentTone(accentTone) : undefined;

  return (
    <article
      id={id}
      data-surface={surface}
      data-accent-tone={resolvedTone}
      data-term-card={dataTermCard}
      className={`tm-sr-card ${className}`.trim()}
    >
      {surface === 'highlight' && (
        <svg
          className="tm-sr-card__quote-mark"
          viewBox="0 0 40 30"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M16.2 13.8C16.2 21.8 11.4 27.6 3.6 29.6L1.8 25.4C6.6 23.8 9.2 20.6 9.8 16.4H3.4C1.5 16.4 0 14.9 0 13V3.4C0 1.5 1.5 0 3.4 0H12.8C14.7 0 16.2 1.5 16.2 3.4V13.8ZM39.6 13.8C39.6 21.8 34.8 27.6 27 29.6L25.2 25.4C30 23.8 32.6 20.6 33.2 16.4H26.8C24.9 16.4 23.4 14.9 23.4 13V3.4C23.4 1.5 24.9 0 26.8 0H36.2C38.1 0 39.6 1.5 39.6 3.4V13.8Z" />
        </svg>
      )}
      {(title || badge || onEdit) && (
        <header className="tm-sr-card__header">
          <div className="tm-sr-card__title-group">
            {title && <h3 className="tm-sr-card__title">{title}</h3>}
            {badge && <span className="tm-sr-card__badge">{badge}</span>}
          </div>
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
};
