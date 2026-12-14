import React, { useEffect, useState } from 'react';
import { Button, Message, Switch, Tag } from '@arco-design/web-react';
import { Link2, Move } from 'lucide-react';
import { groupTermReportModulesByCategory } from '../shared/termReportStructure';
import {
  readTermReportPortraitChartStyle,
  saveTermReportPortraitChartStyle,
  type TermReportPortraitChartStyle,
} from '../shared/termReportChartStyleStore';
import {
  isTermReportDataSourceEnabled,
  readTermReportConfig,
  reorderTermReportConfigSections,
  saveTermReportConfig,
  setTermReportSubjectDisplayMode,
  SUBJECT_SCORES_DATA_SOURCE_ID,
  SUBJECT_SCORES_SECTION_ID,
  toggleTermReportDataSource,
  toggleTermReportSection,
  type SubjectGradeDisplayMode,
  type TermReportConfigState,
  type TermReportDataSourceId,
} from '../shared/termReportConfig';

interface TermReportConfigPanelProps {
  schoolId: string;
}

const SUBJECT_DISPLAY_MODE_OPTIONS: ReadonlyArray<{
  value: SubjectGradeDisplayMode;
  label: string;
}> = [
  { value: 'score_only', label: '仅展示分数' },
  { value: 'detailed_report', label: '含学科明细报告' },
];

const TermReportConfigPanel: React.FC<TermReportConfigPanelProps> = ({ schoolId }) => {
  const [config, setConfig] = useState<TermReportConfigState>(() => readTermReportConfig(schoolId));
  const [draggedSectionId, setDraggedSectionId] = useState<string | null>(null);
  const [portraitChartStyle, setPortraitChartStyle] = useState<TermReportPortraitChartStyle>(
    () => readTermReportPortraitChartStyle(schoolId),
  );

  useEffect(() => {
    setConfig(readTermReportConfig(schoolId));
    setPortraitChartStyle(readTermReportPortraitChartStyle(schoolId));
  }, [schoolId]);

  const scoresDataSourceEnabled = isTermReportDataSourceEnabled(config, SUBJECT_SCORES_DATA_SOURCE_ID);
  const selectedDataSourceCount = config.dataSources.filter(item => item.enabled).length;

  const handleToggleDataSource = (sourceId: TermReportDataSourceId) => {
    const result = toggleTermReportDataSource(config, sourceId);
    setConfig(result.next);
    if (result.notice) {
      Message.info(result.notice);
    }
  };

  const handleToggleSection = (sectionId: string) => {
    const result = toggleTermReportSection(config, sectionId);
    setConfig(result.next);
    if (result.notice) {
      Message.info(result.notice);
    }
  };

  const handleEnableScoresDataSourceAndSection = () => {
    const result = toggleTermReportDataSource(config, SUBJECT_SCORES_DATA_SOURCE_ID);
    setConfig(result.next);
    Message.info('已开启「学生的学科成绩」数据源及「学科成绩」板块');
  };

  const handleChangeSubjectDisplayMode = (mode: SubjectGradeDisplayMode) => {
    if (config.subjectDisplayMode === mode) return;
    const result = setTermReportSubjectDisplayMode(config, mode);
    setConfig(result.next);
    if (result.notice) {
      Message.info(result.notice);
    }
  };

  const handleDropSection = (targetSectionId: string) => {
    if (!draggedSectionId || draggedSectionId === targetSectionId) return;
    setConfig(current => reorderTermReportConfigSections(current, draggedSectionId, targetSectionId));
    setDraggedSectionId(null);
  };

  const handleSave = () => {
    saveTermReportConfig(schoolId, config);
    saveTermReportPortraitChartStyle(schoolId, portraitChartStyle);
    Message.success('期末报告配置已保存');
  };

  return (
    <div className="w-full font-sans text-sm text-[#4E5969] px-6 py-5 flex flex-col gap-4">
      <div className="flex h-5 items-center text-[13px] leading-[20px] text-[#86909C] mb-1">
        <span className="hover:text-[#1D2129] cursor-pointer">报告配置</span>
        <span className="mx-2 text-[#C9CDD4]">/</span>
        <span className="text-[#1D2129]">期末报告配置</span>
      </div>

      <div className="bg-[#FFFFFF] rounded border border-[#E5E6EB] p-6 shadow-[0_4px_10px_rgba(0,0,0,0.02)] flex flex-col">
        <div className="flex items-center justify-between">
          <h2 className="m-0 text-base font-semibold leading-[24px] text-[#1D2129]">期末报告配置</h2>
          <Button type="primary" onClick={handleSave}>
            保存配置
          </Button>
        </div>

        <div className="mt-6 w-full max-w-[960px]">
          {/* 一、报告生成引用的数据源 */}
          <div className="mb-3 flex items-center justify-between">
            <h3 className="m-0 text-sm font-semibold text-[#1D2129]">报告生成引用的数据源</h3>
            <span className="text-xs text-[#86909C]">
              已选 {selectedDataSourceCount} / {config.dataSources.length} 项
            </span>
          </div>
          <div className="overflow-hidden rounded border border-[#E5E6EB]">
            {config.dataSources.map((source, index) => (
              <div
                key={source.id}
                className={`grid min-h-[56px] grid-cols-[36px_168px_minmax(220px,1fr)_144px_48px] items-center gap-4 px-4 ${index > 0 ? 'border-t border-[#E5E6EB]' : ''}`}
              >
                <span className="text-xs font-medium tabular-nums text-[#86909C]">
                  {String(source.order).padStart(2, '0')}
                </span>
                <span className="font-medium text-[#1D2129]">{source.name}</span>
                <span className="text-[13px] text-[#4E5969]">{source.description}</span>
                <div className="flex justify-end">
                  {source.relationTag ? (
                    <Tag size="small" color={source.enabled ? 'arcoblue' : 'gray'}>
                      {source.relationTag}
                    </Tag>
                  ) : null}
                </div>
                <div className="flex justify-end">
                  <Switch
                    size="small"
                    checked={source.enabled}
                    onChange={() => handleToggleDataSource(source.id)}
                    aria-label={`${source.enabled ? '停用' : '启用'}数据源${source.name}`}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* 二、报告需要的板块 */}
          <div className="mb-3 mt-7 flex items-center justify-between">
            <h3 className="m-0 text-sm font-semibold text-[#1D2129]">报告需要的板块</h3>
            <span className="text-xs text-[#86909C]">按预设分类归组 · 同分类内拖动左侧图标调整顺序</span>
          </div>
          <div className="flex flex-col gap-3">
            {groupTermReportModulesByCategory(config.sections).map(({ category, modules, enabledCount }) => {
              const canSortInGroup = modules.length > 1;
              return (
                <div key={category.id} className="overflow-hidden rounded border border-[#E5E6EB] bg-white">
                  <div className="flex items-center justify-between gap-4 border-b border-[#E5E6EB] bg-[#F7F8FA] px-4 py-2.5">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="text-xs font-semibold tabular-nums text-[#86909C]">{category.orderLabel}</span>
                      <span className="text-[13px] font-semibold text-[#1D2129]">{category.title}</span>
                    </div>
                    <span className="shrink-0 text-xs text-[#86909C]">
                      {enabledCount === 0 ? '整组隐藏' : `已启用 ${enabledCount}/${modules.length} 项`}
                    </span>
                  </div>
                  {modules.map((section, index) => {
                    const isSubjectSection = section.id === SUBJECT_SCORES_SECTION_ID;
                    const isSubjectBlockedBySource = isSubjectSection && !scoresDataSourceEnabled;
                    return (
                      <div
                        key={section.id}
                        draggable={canSortInGroup}
                        onDragStart={() => canSortInGroup && setDraggedSectionId(section.id)}
                        onDragOver={(event) => {
                          if (canSortInGroup) event.preventDefault();
                        }}
                        onDrop={() => canSortInGroup && handleDropSection(section.id)}
                        onDragEnd={() => setDraggedSectionId(null)}
                        className={`flex min-h-[60px] items-center gap-4 px-4 py-2.5 transition-colors ${index > 0 ? 'border-t border-[#E5E6EB]' : ''} ${draggedSectionId === section.id ? 'bg-[#E8F3FF]' : 'bg-white'}`}
                      >
                        <button
                          type="button"
                          disabled={!canSortInGroup}
                          className={`flex h-8 w-8 shrink-0 items-center justify-center text-[#86909C] ${canSortInGroup ? 'cursor-move' : 'cursor-default opacity-35'}`}
                          aria-label={`拖动${section.name}排序`}
                        >
                          <Move size={17} />
                        </button>
                        <span className="w-6 shrink-0 text-xs tabular-nums text-[#86909C]">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`font-medium ${isSubjectBlockedBySource ? 'text-[#86909C]' : 'text-[#1D2129]'}`}>
                              {section.name}
                            </span>
                            {isSubjectSection && (
                              <span className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] ${isSubjectBlockedBySource ? 'bg-[#FFF7E8] text-[#D25F00]' : 'bg-[#F2F3F5] text-[#4E5969]'}`}>
                                <Link2 size={11} aria-hidden="true" />
                                {isSubjectBlockedBySource ? '未开启「学生的学科成绩」数据源' : '关联数据源：学生的学科成绩'}
                              </span>
                            )}
                            {isSubjectBlockedBySource && (
                              <button
                                type="button"
                                onClick={handleEnableScoresDataSourceAndSection}
                                className="text-xs font-medium text-[#165DFF] hover:text-[#4080FF]"
                              >
                                开启数据源
                              </button>
                            )}
                          </div>
                          <div className="mt-0.5 text-xs text-[#86909C]">
                            {isSubjectSection
                              ? config.subjectDisplayMode === 'detailed_report' && section.enabled
                                ? '当前展示各学科分数及明细学科报告（已联动引用「学科的明细指标」）。'
                                : section.description
                              : section.description}
                          </div>
                        </div>

                        {section.id === 'fiveEducationRadar' && (
                          <div
                            className="inline-flex shrink-0 items-center rounded bg-[#F2F3F5] p-0.5"
                            role="radiogroup"
                            aria-label="五育发展画像展示样式"
                          >
                            {[
                              { value: 'radiance' as const, label: '成长星云（推荐）' },
                              { value: 'radar' as const, label: '雷达图' },
                            ].map(option => {
                              const active = portraitChartStyle === option.value;
                              return (
                                <button
                                  key={option.value}
                                  type="button"
                                  role="radio"
                                  aria-checked={active}
                                  disabled={!section.enabled}
                                  onClick={() => {
                                    setPortraitChartStyle(option.value);
                                    saveTermReportPortraitChartStyle(schoolId, option.value);
                                  }}
                                  className={`h-7 rounded px-2.5 text-xs transition-colors ${!section.enabled ? 'cursor-not-allowed text-[#C9CDD4]' : active ? 'bg-white font-semibold text-[#165DFF] shadow-[0_1px_3px_rgba(0,0,0,0.08)]' : 'text-[#4E5969] hover:text-[#1D2129]'}`}
                                >
                                  {option.label}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {isSubjectSection && (
                          <div
                            className="inline-flex shrink-0 items-center rounded bg-[#F2F3F5] p-0.5"
                            role="radiogroup"
                            aria-label="学科成绩展示方式"
                          >
                            {SUBJECT_DISPLAY_MODE_OPTIONS.map(option => {
                              const active = config.subjectDisplayMode === option.value;
                              const disabled = !section.enabled || isSubjectBlockedBySource;
                              return (
                                <button
                                  key={option.value}
                                  type="button"
                                  role="radio"
                                  aria-checked={active}
                                  disabled={disabled}
                                  onClick={() => handleChangeSubjectDisplayMode(option.value)}
                                  className={`h-7 rounded px-2.5 text-xs transition-colors ${disabled ? 'cursor-not-allowed text-[#C9CDD4]' : active ? 'bg-white font-semibold text-[#165DFF] shadow-[0_1px_3px_rgba(0,0,0,0.08)]' : 'text-[#4E5969] hover:text-[#1D2129]'}`}
                                >
                                  {option.label}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        <Switch
                          size="small"
                          checked={section.enabled}
                          disabled={isSubjectBlockedBySource}
                          onChange={() => handleToggleSection(section.id)}
                          aria-label={`${section.enabled ? '隐藏' : '展示'}${section.name}`}
                          title={isSubjectBlockedBySource ? '需先开启数据源「学生的学科成绩」' : undefined}
                        />
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default TermReportConfigPanel;
