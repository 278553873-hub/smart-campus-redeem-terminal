import React from 'react';
import { Radio, Select, Switch } from '@arco-design/web-react';
import {
  normalizeCardAppearance,
  REPORT_CARD_ACCENT_COLOR_OPTIONS,
  REPORT_CARD_DECORATION_OPTIONS,
  REPORT_CARD_LIST_STYLE_OPTIONS,
  REPORT_CARD_WATERMARK_OPTIONS,
  REPORT_SECTION_CONTENT_FORMAT_OPTIONS,
  type ReportCardAccentColor,
  type ReportCardAppearance,
  type ReportCardDecoration,
  type ReportCardListStyle,
  type ReportCardWatermark,
  type ReportSectionContentFormat,
  type ReportSectionContentMode,
} from './operationsTermReportPrompts';

interface SectionVisualStyleFieldsProps {
  cardStyle: ReportCardAppearance;
  contentMode?: ReportSectionContentMode;
  /** AI 板块内容结构（纯文本 / 列表），控制输出 JSON 结构、编辑方式与是否展示列表样式 */
  contentFormat?: ReportSectionContentFormat;
  onChangeContentFormat?: (next: ReportSectionContentFormat) => void;
  onChangeCardStyle: (next: ReportCardAppearance) => void;
}

/**
 * 原子化卡片样式配置：
 * - AI 生成板块先选择内容结构（纯文本 / 列表）：纯文本隐藏列表样式，列表才展示列表样式
 * - 边框装饰（无装饰 / 顶部细线 / 左侧竖线）与底纹装饰（无底纹 / 右下淡引号）解耦
 * - 固定文案提供「首行缩进两格」排版开关（通过 text-indent: 2em 自动缩进，无需手敲空格）
 * - 1 行共用强调色色点（默认跟随整体风格）
 */
export default function SectionVisualStyleFields({
  cardStyle,
  contentMode = 'ai',
  contentFormat = 'list',
  onChangeContentFormat,
  onChangeCardStyle,
}: SectionVisualStyleFieldsProps) {
  const value = normalizeCardAppearance(cardStyle);

  const patch = (partial: Partial<ReportCardAppearance>) => {
    onChangeCardStyle({ ...value, ...partial });
  };

  if (contentMode === 'systemData') {
    return (
      <div className="ops-card-style-atoms">
        <div className="ops-field-item" style={{ maxWidth: 320 }}>
          <span className="ops-field-label">板块底纹</span>
          <Select
            value={value.watermark}
            onChange={val => patch({ watermark: val as ReportCardWatermark })}
            options={REPORT_CARD_WATERMARK_OPTIONS.map(item => ({
              label: item.label,
              value: item.value,
            }))}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="ops-card-style-atoms">
      {contentMode === 'ai' && onChangeContentFormat && (
        <div className="ops-field-item">
          <span className="ops-field-label">内容结构</span>
          <Radio.Group
            type="button"
            size="small"
            value={contentFormat}
            onChange={val => onChangeContentFormat(val as ReportSectionContentFormat)}
          >
            {REPORT_SECTION_CONTENT_FORMAT_OPTIONS.map(option => (
              <Radio key={option.value} value={option.value}>
                {option.label}
              </Radio>
            ))}
          </Radio.Group>
        </div>
      )}

      <div className="ops-form-row-2col">
        <div className="ops-field-item">
          <span className="ops-field-label">卡片装饰</span>
          <Select
            value={value.decoration}
            onChange={val => patch({ decoration: val as ReportCardDecoration })}
            options={REPORT_CARD_DECORATION_OPTIONS.map(item => ({
              label: item.label,
              value: item.value,
            }))}
          />
        </div>

        <div className="ops-field-item">
          <span className="ops-field-label">底纹装饰</span>
          <Select
            value={value.watermark}
            onChange={val => patch({ watermark: val as ReportCardWatermark })}
            options={REPORT_CARD_WATERMARK_OPTIONS.map(item => ({
              label: item.label,
              value: item.value,
            }))}
          />
        </div>
      </div>

      {contentMode === 'ai' && contentFormat === 'list' && (
        <div className="ops-field-item">
          <span className="ops-field-label">列表样式</span>
          <Select
            value={value.listStyle}
            onChange={val => patch({ listStyle: val as ReportCardListStyle })}
            options={REPORT_CARD_LIST_STYLE_OPTIONS.map(item => ({
              label: item.label,
              value: item.value,
            }))}
          />
        </div>
      )}

      {contentMode === 'fixedText' && (
        <div className="ops-field-item">
          <span className="ops-field-label">段落排版</span>
          <div className="ops-switch-inline-row">
            <Switch
              size="small"
              checked={value.firstLineIndent !== false}
              onChange={checked => patch({ firstLineIndent: checked })}
            />
            <span className="ops-secondary">首行缩进两格（直接回车分段，无需手动敲空格）</span>
          </div>
        </div>
      )}

      <div className="ops-field-item">
        <span className="ops-field-label">强调色</span>
        <div className="ops-accent-color-row" role="radiogroup" aria-label="卡片强调色">
          {REPORT_CARD_ACCENT_COLOR_OPTIONS.map(option => {
            const isActive = value.accentColor === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={isActive}
                className={`ops-accent-color-pill${isActive ? ' is-active' : ''}`}
                onClick={() => patch({ accentColor: option.value as ReportCardAccentColor })}
              >
                <span
                  className={`ops-accent-color-dot${option.value === 'theme' ? ' is-theme' : ''}`}
                  style={option.value === 'theme' ? undefined : { background: option.hex }}
                  aria-hidden="true"
                />
                <span>{option.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
