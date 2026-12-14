import React from 'react';
import { ReportSectionCard, type ReportCardAccentTone } from './ReportSectionCard';

export interface ReportQuoteEntry {
  context?: string;
  text: string;
}

export interface ReportQuoteGroup {
  key: string;
  title: string;
  tone?: ReportCardAccentTone | 'mint';
  items: ReportQuoteEntry[];
  onEdit?: () => void;
}

export interface ReportQuoteGridCardProps {
  groups: ReportQuoteGroup[];
}

/** 类型 3：分组引语卡组（纯白轻量化卡片 + 左侧语义细竖线区分说话主体，各自承载卡片级「编辑」入口）。 */
export const ReportQuoteGridCard: React.FC<ReportQuoteGridCardProps> = ({ groups }) => (
  <>
    {groups.map(group => (
      <ReportSectionCard
        key={group.key}
        surface="accent"
        accentTone={group.tone ?? 'neutral'}
        title={group.title}
        onEdit={group.onEdit}
        editAriaLabel={`编辑${group.title}`}
      >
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
      </ReportSectionCard>
    ))}
  </>
);
