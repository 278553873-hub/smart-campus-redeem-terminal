import React from 'react';
import { PencilLine } from 'lucide-react';
import { ReportSectionCard } from './ReportSectionCard';

export interface ReportInsightField {
  key: string;
  label: string;
  value: string;
}

export interface ReportInsightListCardProps {
  fields: ReportInsightField[];
  calloutTitle: string;
  calloutBody: string;
  calloutFootnote?: string;
  onEditFields?: () => void;
  onEditCallout?: () => void;
}

/** 类型 5：方向与建议卡组（上方标准纯白方向卡 + 下方细竖线结论建议卡，各自挂载专注「编辑」入口）。 */
export const ReportInsightListCard: React.FC<ReportInsightListCardProps> = ({
  fields,
  calloutTitle,
  calloutBody,
  calloutFootnote,
  onEditFields,
  onEditCallout,
}) => (
  <>
    <ReportSectionCard>
      <dl className="tm-sr-insight-list">
        {fields.map((field, index) => (
          <div key={field.key}>
            <div className="tm-sr-inline-head">
              <dt className="tm-sr-insight-item__label">{field.label}</dt>
              {index === 0 && onEditFields && (
                <button
                  type="button"
                  onClick={onEditFields}
                  aria-label="编辑方向指标"
                  className="tm-sr-edit-btn"
                >
                  <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>编辑</span>
                </button>
              )}
            </div>
            <dd className="tm-sr-insight-item__value">{field.value || '—'}</dd>
          </div>
        ))}
      </dl>
    </ReportSectionCard>
    <ReportSectionCard
      surface="accent"
      accentTone="teal"
      title={calloutTitle}
      onEdit={onEditCallout}
      editAriaLabel={`编辑${calloutTitle}`}
    >
      <p className="tm-sr-callout-card__body">{calloutBody}</p>
      {calloutFootnote && <p className="tm-sr-callout-card__footnote">{calloutFootnote}</p>}
    </ReportSectionCard>
  </>
);
