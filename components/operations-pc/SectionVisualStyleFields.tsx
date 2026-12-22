import React from 'react';
import { Select } from '@arco-design/web-react';
import {
  REPORT_CARD_STYLE_OPTIONS,
  REPORT_CATEGORY_OPTIONS,
  type PromptSectionCategoryId,
  type ReportCardStyleId,
} from './operationsTermReportPrompts';

interface SectionVisualStyleFieldsProps {
  cardStyle: ReportCardStyleId;
  category?: PromptSectionCategoryId;
  onChangeCategory?: (category: PromptSectionCategoryId) => void;
  onChangeCardStyle: (cardStyle: ReportCardStyleId) => void;
  allowClearStyle?: boolean;
  stylePlaceholder?: string;
  layout?: 'grid' | 'vertical';
}

/** 精简的板块属性表单：仅保留「归属分类（可选）」与单一「卡片风格」字段，支持双列或纵向排列 */
export default function SectionVisualStyleFields({
  cardStyle,
  category,
  onChangeCategory,
  onChangeCardStyle,
  allowClearStyle = false,
  stylePlaceholder,
  layout = 'grid',
}: SectionVisualStyleFieldsProps) {
  return (
    <div className={layout === 'vertical' ? 'ops-section-visual-stack' : 'ops-section-visual-grid'}>
      {category !== undefined && onChangeCategory && (
        <div className="ops-field-item">
          <span className="ops-field-label">归属分类</span>
          <Select
            value={category}
            onChange={val => onChangeCategory(val as PromptSectionCategoryId)}
            options={REPORT_CATEGORY_OPTIONS.map(item => ({ label: item.label, value: item.value }))}
          />
        </div>
      )}

      <div className="ops-field-item">
        <span className="ops-field-label">卡片风格</span>
        <Select
          allowClear={allowClearStyle}
          placeholder={stylePlaceholder}
          value={cardStyle}
          onChange={val => onChangeCardStyle((val as ReportCardStyleId) || 'style1_white')}
          options={REPORT_CARD_STYLE_OPTIONS.map(item => ({
            label: item.label,
            value: item.value,
          }))}
        />
      </div>
    </div>
  );
}
