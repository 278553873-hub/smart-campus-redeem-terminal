import React from 'react';
import { Check } from 'lucide-react';
import { ReportSectionCard } from './ReportSectionCard';

export interface ReportMatrixRowItem {
  label: string;
  value: string;
}

export interface ReportMatrixGroup {
  key: string;
  dimensionTitle: string;
  rows: ReportMatrixRowItem[];
  conclusionLabel: string;
  conclusionText?: string;
  conclusionOptions?: {
    options: readonly string[];
    selected: string;
  };
  onEdit?: () => void;
}

export interface ReportMatrixCardProps {
  groups: ReportMatrixGroup[];
}

/** 类型 2：多维对照卡组（放在 ReportCategory 分类下，每维度一张独立轻盈白卡，拒绝巨长巨卡）。 */
export const ReportMatrixCard: React.FC<ReportMatrixCardProps> = ({ groups }) => (
  <>
    {groups.map(group => {
      const visibleRows = group.rows.filter(row => row.value.trim().length > 0);
      return (
        <ReportSectionCard key={group.key} title={group.dimensionTitle} onEdit={group.onEdit}>
          {visibleRows.length > 0 && (
            <dl className="tm-sr-matrix__list">
              {visibleRows.map(row => (
                <div key={row.label} className="tm-sr-matrix__row">
                  <dt className="tm-sr-matrix__label">{row.label}</dt>
                  <dd className="tm-sr-matrix__value">{row.value}</dd>
                </div>
              ))}
            </dl>
          )}
          <div className="tm-sr-matrix__conclusion">
            <span className="tm-sr-matrix__conclusion-label">{group.conclusionLabel}</span>
            {group.conclusionOptions ? (
              <div className="tm-sr-matrix__checks">
                {group.conclusionOptions.options.map(option => {
                  const checked = group.conclusionOptions?.selected === option;
                  return (
                    <span
                      key={option}
                      data-checked={checked ? 'true' : 'false'}
                      className="tm-sr-matrix__check-item"
                    >
                      <span className="tm-sr-matrix__check-box" aria-hidden="true">
                        {checked && <Check className="h-3 w-3" strokeWidth={3} />}
                      </span>
                      <span>{option}</span>
                    </span>
                  );
                })}
              </div>
            ) : (
              group.conclusionText && (
                <p className="tm-sr-matrix__conclusion-text">{group.conclusionText}</p>
              )
            )}
          </div>
        </ReportSectionCard>
      );
    })}
  </>
);
