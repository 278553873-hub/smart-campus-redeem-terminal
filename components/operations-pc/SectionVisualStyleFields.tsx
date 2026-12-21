import React from 'react';
import { Input, Select } from '@arco-design/web-react';
import {
  ACCENT_TONE_OPTIONS,
  CARD_SURFACE_OPTIONS,
  CONTENT_LAYOUT_OPTIONS,
  isListMarkerConfigurable,
  LIST_MARKER_STYLE_OPTIONS,
  REPORT_CATEGORY_OPTIONS,
  type ReportListMarkerStyle,
  type ReportSectionAccentTone,
  type ReportSectionCardSurface,
  type ReportSectionContentLayout,
  type ReportSectionVisualStyle,
} from './operationsTermReportPrompts';
import type { TermReportCategoryId } from '../../shared/termReportStructure';

interface SectionVisualStyleFieldsProps {
  visual: ReportSectionVisualStyle;
  category?: TermReportCategoryId;
  onChangeCategory?: (category: TermReportCategoryId) => void;
  onChangeVisual: (patch: Partial<ReportSectionVisualStyle>) => void;
  lockLayout?: boolean;
}

/** 板块样式通用表单字段（表面档位 / 语义色 / 内部版式 / 列表序号风格 / 标题角标） */
export default function SectionVisualStyleFields({
  visual,
  category,
  onChangeCategory,
  onChangeVisual,
  lockLayout = false,
}: SectionVisualStyleFieldsProps) {
  const layoutLocked = lockLayout || visual.contentLayout === 'highlightMedia' || visual.contentLayout === 'scoreChart';

  return (
    <div className="ops-section-visual-grid">
      {category !== undefined && onChangeCategory && (
        <div className="ops-field-item">
          <span className="ops-field-label">归属分类</span>
          <Select
            size="small"
            value={category}
            onChange={val => onChangeCategory(val as TermReportCategoryId)}
            options={REPORT_CATEGORY_OPTIONS.map(item => ({ label: item.label, value: item.value }))}
          />
        </div>
      )}

      <div className="ops-field-item">
        <span className="ops-field-label">卡片表面档位</span>
        <Select
          size="small"
          value={visual.cardSurface}
          onChange={val => onChangeVisual({ cardSurface: val as ReportSectionCardSurface })}
          options={CARD_SURFACE_OPTIONS.map(item => ({ label: item.label, value: item.value }))}
        />
      </div>

      {visual.cardSurface === 'accent' && (
        <div className="ops-field-item">
          <span className="ops-field-label">左侧细竖线语义色</span>
          <Select
            size="small"
            value={visual.accentTone ?? 'teal'}
            onChange={val => onChangeVisual({ accentTone: val as ReportSectionAccentTone })}
            options={ACCENT_TONE_OPTIONS.map(item => ({ label: item.label, value: item.value }))}
          />
        </div>
      )}

      <div className="ops-field-item">
        <span className="ops-field-label">内部版式（自动绑定结构化数据）</span>
        <Select
          size="small"
          value={visual.contentLayout}
          disabled={layoutLocked}
          onChange={val => onChangeVisual({ contentLayout: val as ReportSectionContentLayout })}
          options={CONTENT_LAYOUT_OPTIONS.filter(
            item => item.aiConfigurable || item.value === visual.contentLayout,
          ).map(item => ({ label: item.label, value: item.value }))}
        />
      </div>

      {isListMarkerConfigurable(visual.contentLayout) && (
        <div className="ops-field-item">
          <span className="ops-field-label">列表序号风格</span>
          <Select
            size="small"
            value={visual.listMarkerStyle ?? 'gradient'}
            onChange={val => onChangeVisual({ listMarkerStyle: val as ReportListMarkerStyle })}
            options={LIST_MARKER_STYLE_OPTIONS.map(item => ({ label: item.label, value: item.value }))}
          />
        </div>
      )}

      <div className="ops-field-item">
        <span className="ops-field-label">标题右侧角标（选填，最多 8 字）</span>
        <Input
          size="small"
          maxLength={8}
          allowClear
          placeholder="留空不展示"
          value={visual.headerBadge ?? ''}
          onChange={val => onChangeVisual({ headerBadge: val })}
        />
      </div>
    </div>
  );
}
