import React from 'react';
import { PencilLine } from 'lucide-react';

export interface ReportQuoteEntry {
  context?: string;
  text: string;
}

export interface ReportQuoteGroup {
  key: string;
  title: string;
  tone?: 'sky' | 'gold' | 'apricot' | 'teal' | 'mint' | 'neutral';
  items: ReportQuoteEntry[];
  onEdit?: () => void;
}

export interface ReportQuoteGridCardProps {
  groups: ReportQuoteGroup[];
}

/** 类型 3：分组引语卡组（每张独立柔和色卡各自承载卡片级「编辑」入口）。 */
export const ReportQuoteGridCard: React.FC<ReportQuoteGridCardProps> = ({ groups }) => (
  <>
    {groups.map(group => (
      <article key={group.key} className="tm-sr-quote-card" data-tone={group.tone ?? 'neutral'}>
        <header className="tm-sr-card__header">
          <h3 className="tm-sr-quote-card__title tm-sr-quote-card__title--inline">{group.title}</h3>
          {group.onEdit && (
            <button
              type="button"
              onClick={group.onEdit}
              aria-label={`编辑${group.title}`}
              className="tm-sr-edit-btn"
            >
              <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
              <span>编辑</span>
            </button>
          )}
        </header>
        {group.items.length > 0 && (
          <ul className="tm-sr-quote-card__items">
            {group.items.map((item, idx) => (
              <li key={idx}>
                {item.context && <span className="tm-sr-quote-card__context">{item.context}</span>}
                <p className="tm-sr-quote-card__text">{item.text}</p>
              </li>
            ))}
          </ul>
        )}
      </article>
    ))}
  </>
);
