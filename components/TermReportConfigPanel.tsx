import React, { useEffect, useState } from 'react';
import { Input, Switch, Tag } from '@arco-design/web-react';
import { ArrowDown, ArrowUp, Info, Link2, Move, Pencil } from 'lucide-react';
import {
  groupTermReportModulesByCategory,
  type TermReportCategoryId,
} from '../shared/termReportStructure';
import {
  DEFAULT_TERM_REPORT_CATEGORY_TITLES,
  DEFAULT_TERM_REPORT_SECTIONS,
  FIVE_EDUCATION_SECTION_ID,
  groupTermReportDataSources,
  isSchoolOnlyTermReportDataSource,
  isTermReportDataSourceEnabled,
  moveTermReportConfigCategory,
  moveTermReportConfigSection,
  readTermReportConfig,
  reorderTermReportConfigCategories,
  reorderTermReportConfigSections,
  saveTermReportConfig,
  setTermReportDataSourceScope,
  setTermReportFiveEducationChartStyle,
  setTermReportSubjectDisplayMode,
  SUBJECT_SCORES_DATA_SOURCE_ID,
  SUBJECT_SCORES_SECTION_ID,
  toggleTermReportDataSource,
  toggleTermReportSection,
  updateTermReportCategoryTitle,
  updateTermReportSectionName,
  type FiveEducationChartStyle,
  type SubjectGradeDisplayMode,
  type TermReportConfigEdition,
  type TermReportConfigState,
  type TermReportDataSourceId,
  type TermReportDataSourceScope,
} from '../shared/termReportConfig';
import TermReportStandardPreview from './TermReportStandardPreview';

interface TermReportConfigPanelProps {
  schoolId: string;
  schoolName?: string;
  edition?: TermReportConfigEdition;
}

const DEFAULT_SECTION_NAME_MAP = new Map(DEFAULT_TERM_REPORT_SECTIONS.map(item => [item.id, item.name]));

const SUBJECT_DISPLAY_MODE_OPTIONS: ReadonlyArray<{
  value: SubjectGradeDisplayMode;
  label: string;
}> = [
  { value: 'score_only', label: '仅展示分数' },
  { value: 'detailed_report', label: '含学科明细报告' },
];

const FIVE_EDUCATION_STYLE_OPTIONS: ReadonlyArray<{
  value: FiveEducationChartStyle;
  label: string;
}> = [
  { value: 'radar', label: '雷达图' },
  { value: 'nebula', label: '星云图' },
  { value: 'rays', label: '光芒图' },
];

const DATA_SOURCE_SCOPE_OPTIONS: ReadonlyArray<{
  value: TermReportDataSourceScope;
  label: string;
}> = [
  { value: 'current_term', label: '仅本学期' },
  { value: 'all_history', label: '历史全部' },
];

type EditingTarget =
  | { kind: 'category'; id: TermReportCategoryId; previousValue: string }
  | { kind: 'section'; id: string; previousValue: string };

const TermReportConfigPanel: React.FC<TermReportConfigPanelProps> = ({
  schoolId,
  schoolName,
  edition = 'school',
}) => {
  const isPersonalEdition = edition === 'personal';
  const [config, setConfig] = useState<TermReportConfigState>(() => readTermReportConfig(schoolId, edition));
  const [draggedSectionId, setDraggedSectionId] = useState<string | null>(null);
  const [draggedCategoryId, setDraggedCategoryId] = useState<TermReportCategoryId | null>(null);
  const [editingTarget, setEditingTarget] = useState<EditingTarget | null>(null);

  useEffect(() => {
    setConfig(readTermReportConfig(schoolId, edition));
    setEditingTarget(null);
  }, [schoolId, edition]);

  const scoresDataSourceEnabled = isTermReportDataSourceEnabled(config, SUBJECT_SCORES_DATA_SOURCE_ID);

  const persistConfig = (next: TermReportConfigState) => {
    const saved = saveTermReportConfig(schoolId, next, edition);
    setConfig(saved);
  };

  const handleToggleDataSource = (sourceId: TermReportDataSourceId) => {
    if (isPersonalEdition && isSchoolOnlyTermReportDataSource(sourceId)) return;
    const result = toggleTermReportDataSource(config, sourceId, edition);
    persistConfig(result.next);
  };

  const handleChangeDataSourceScope = (sourceId: TermReportDataSourceId, scope: TermReportDataSourceScope) => {
    if (isPersonalEdition && isSchoolOnlyTermReportDataSource(sourceId)) return;
    persistConfig(setTermReportDataSourceScope(config, sourceId, scope, edition));
  };

  const handleToggleSection = (sectionId: string) => {
    const result = toggleTermReportSection(config, sectionId);
    persistConfig(result.next);
  };

  const handleChangeSubjectDisplayMode = (mode: SubjectGradeDisplayMode) => {
    if (isPersonalEdition && mode === 'detailed_report') return;
    if (config.subjectDisplayMode === mode) return;
    const result = setTermReportSubjectDisplayMode(config, mode, edition);
    persistConfig(result.next);
  };

  const handleChangeFiveEducationStyle = (style: FiveEducationChartStyle) => {
    if (isPersonalEdition && style !== 'radar') return;
    if (config.fiveEducationChartStyle === style) return;
    persistConfig(setTermReportFiveEducationChartStyle(config, style, edition));
  };

  const handleDropSection = (targetSectionId: string) => {
    if (!draggedSectionId || draggedSectionId === targetSectionId) return;
    setConfig(current => {
      const reordered = reorderTermReportConfigSections(current, draggedSectionId, targetSectionId);
      return saveTermReportConfig(schoolId, reordered, edition);
    });
    setDraggedSectionId(null);
  };

  const handleDropCategory = (targetCategoryId: TermReportCategoryId) => {
    if (!draggedCategoryId || draggedCategoryId === targetCategoryId) {
      setDraggedCategoryId(null);
      return;
    }
    setConfig(current => {
      const reordered = reorderTermReportConfigCategories(current, draggedCategoryId, targetCategoryId);
      return saveTermReportConfig(schoolId, reordered, edition);
    });
    setDraggedCategoryId(null);
  };

  const handleMoveCategory = (categoryId: TermReportCategoryId, direction: 'up' | 'down') => {
    persistConfig(moveTermReportConfigCategory(config, categoryId, direction));
  };

  const handleMoveSection = (sectionId: string, direction: 'up' | 'down') => {
    persistConfig(moveTermReportConfigSection(config, sectionId, direction));
  };

  const commitEditingName = () => {
    if (!editingTarget) return;
    if (editingTarget.kind === 'category') {
      const currentValue = config.categoryTitles[editingTarget.id] ?? '';
      const finalValue = currentValue.trim() || DEFAULT_TERM_REPORT_CATEGORY_TITLES[editingTarget.id];
      persistConfig(updateTermReportCategoryTitle(config, editingTarget.id, finalValue));
    } else {
      const currentValue = config.sections.find(item => item.id === editingTarget.id)?.name ?? '';
      const finalValue = currentValue.trim() || DEFAULT_SECTION_NAME_MAP.get(editingTarget.id) || editingTarget.previousValue;
      persistConfig(updateTermReportSectionName(config, editingTarget.id, finalValue));
    }
    setEditingTarget(null);
  };

  const cancelEditingName = () => {
    if (!editingTarget) return;
    if (editingTarget.kind === 'category') {
      setConfig(prev => updateTermReportCategoryTitle(prev, editingTarget.id, editingTarget.previousValue));
    } else {
      setConfig(prev => updateTermReportSectionName(prev, editingTarget.id, editingTarget.previousValue));
    }
    setEditingTarget(null);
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
        </div>

        <div
          role="status"
          className="mt-4 flex items-center gap-2 rounded bg-[#E8F3FF] px-3.5 py-2.5 text-[13px] leading-5 text-[#165DFF]"
        >
          <Info size={15} className="shrink-0" aria-hidden="true" />
          <span>“板块与顺序”的调整实时生效；“数据输入源”的调整仅在新生成报告时生效。</span>
        </div>

        <div className="mt-5 w-full max-w-[1320px]">
          {/* 一、报告生成引用的数据源（按三类归组） */}
          <div className="mb-3 flex items-center justify-between">
            <h3 className="m-0 text-sm font-semibold text-[#1D2129]">报告生成引用的数据源</h3>
          </div>
          <div className="flex flex-col gap-3">
            {groupTermReportDataSources(config.dataSources).map(({ group, sources }) => (
              <div key={group.id} className="overflow-hidden rounded border border-[#E5E6EB]">
                <div className="flex items-center border-b border-[#E5E6EB] bg-[#F7F8FA] px-4 py-2">
                  <span className="text-[13px] font-semibold text-[#1D2129]">{group.title}</span>
                </div>
                {sources.map((source, index) => {
                  const lockedBySchoolEdition = isPersonalEdition && isSchoolOnlyTermReportDataSource(source.id);
                  const showScopeToggle = Boolean(source.supportsScopeSelection && source.enabled && !lockedBySchoolEdition);
                  return (
                    <div
                      key={source.id}
                      className={`grid min-h-[56px] grid-cols-[36px_216px_minmax(180px,1fr)_168px_48px] items-center gap-4 px-4 ${index > 0 ? 'border-t border-[#E5E6EB]' : ''}`}
                    >
                      <span className="text-xs font-medium tabular-nums text-[#86909C]">
                        {String(source.order).padStart(2, '0')}
                      </span>
                      <div className="flex min-w-0 items-center gap-2">
                        <span className={`truncate font-medium ${lockedBySchoolEdition ? 'text-[#86909C]' : 'text-[#1D2129]'}`}>
                          {source.name}
                        </span>
                        {lockedBySchoolEdition && (
                          <Tag size="small" color="arcoblue" className="shrink-0">
                            学校版
                          </Tag>
                        )}
                      </div>
                      <span className={`text-[13px] ${lockedBySchoolEdition ? 'text-[#86909C]' : 'text-[#4E5969]'}`}>
                        {source.description}
                      </span>
                      <div className="flex justify-end">
                        {showScopeToggle ? (
                          <div
                            role="radiogroup"
                            aria-label={`${source.name}数据范围`}
                            className="inline-flex items-center rounded bg-[#F2F3F5] p-0.5"
                          >
                            {DATA_SOURCE_SCOPE_OPTIONS.map(option => {
                              const active = (source.scope ?? 'current_term') === option.value;
                              return (
                                <button
                                  key={option.value}
                                  type="button"
                                  role="radio"
                                  aria-checked={active}
                                  onClick={() => handleChangeDataSourceScope(source.id, option.value)}
                                  className={`rounded px-2 py-0.5 text-xs font-medium transition-colors ${
                                    active
                                      ? 'bg-white text-[#165DFF] shadow-sm'
                                      : 'text-[#4E5969] hover:text-[#1D2129]'
                                  }`}
                                >
                                  {option.label}
                                </button>
                              );
                            })}
                          </div>
                        ) : source.relationTag ? (
                          <Tag size="small" color={source.enabled ? 'arcoblue' : 'gray'}>
                            {source.relationTag}
                          </Tag>
                        ) : null}
                      </div>
                      <div className="flex justify-end">
                        <Switch
                          size="small"
                          checked={lockedBySchoolEdition ? false : source.enabled}
                          disabled={lockedBySchoolEdition}
                          onChange={() => handleToggleDataSource(source.id)}
                          aria-label={`${source.enabled ? '停用' : '启用'}数据源${source.name}`}
                          title={lockedBySchoolEdition ? '该数据源仅学校版支持开启' : undefined}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          {/* 二、报告需要的板块 + 右侧实时预览 */}
          <div className="mt-7 grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_384px]">
            <div className="min-w-0">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="m-0 text-sm font-semibold text-[#1D2129]">报告需要的板块</h3>
              </div>
              <div className="flex flex-col gap-3">
                {groupTermReportModulesByCategory(config.sections, config.categoryOrder).map(({ category, modules }, categoryIndex, allCategories) => {
                  const canSortInGroup = modules.length > 1;
                  const categoryTitle = config.categoryTitles[category.id] ?? category.title;
                  const isEditingCategory = editingTarget?.kind === 'category' && editingTarget.id === category.id;
                  const isFirstCategory = categoryIndex === 0;
                  const isLastCategory = categoryIndex === allCategories.length - 1;
                  return (
                    <div
                      key={category.id}
                      onDragOver={event => {
                        if (draggedCategoryId) event.preventDefault();
                      }}
                      onDrop={() => draggedCategoryId && handleDropCategory(category.id)}
                      className={`overflow-hidden rounded border bg-white transition-colors ${draggedCategoryId === category.id ? 'border-[#165DFF] bg-[#E8F3FF]/30' : 'border-[#E5E6EB]'}`}
                    >
                      <div
                        draggable={!isEditingCategory}
                        onDragStart={event => {
                          if (isEditingCategory) return;
                          event.stopPropagation();
                          setDraggedSectionId(null);
                          setDraggedCategoryId(category.id);
                        }}
                        onDragEnd={() => setDraggedCategoryId(null)}
                        className="flex items-center gap-2 border-b border-[#E5E6EB] bg-[#F7F8FA] px-4 py-2.5"
                      >
                        <span
                          className="flex h-6 w-6 shrink-0 cursor-move items-center justify-center text-[#86909C]"
                          title="拖动调整板块顺序"
                          aria-hidden="true"
                        >
                          <Move size={14} />
                        </span>
                        <span className="text-xs font-semibold tabular-nums text-[#86909C]">{category.orderLabel}</span>
                        {isEditingCategory ? (
                          <Input
                            size="mini"
                            autoFocus
                            maxLength={20}
                            value={categoryTitle}
                            aria-label={`编辑板块名称${category.orderLabel}`}
                            className="!w-52 !bg-white"
                            onChange={val => setConfig(prev => updateTermReportCategoryTitle(prev, category.id, val))}
                            onBlur={commitEditingName}
                            onPressEnter={commitEditingName}
                            onKeyDown={event => {
                              if (event.key === 'Escape') cancelEditingName();
                            }}
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() => setEditingTarget({ kind: 'category', id: category.id, previousValue: categoryTitle })}
                            className="group inline-flex min-w-0 items-center gap-1.5 rounded border-0 bg-transparent px-1 py-0.5 text-left text-[13px] font-semibold text-[#1D2129] transition-colors hover:bg-white hover:text-[#165DFF]"
                            aria-label={`编辑板块名称：${categoryTitle}`}
                            title="点击自定义板块名称"
                          >
                            <span className="truncate">{categoryTitle}</span>
                            <Pencil className="h-3 w-3 shrink-0 text-[#86909C] transition-colors group-hover:text-[#165DFF]" aria-hidden="true" />
                          </button>
                        )}
                        <div className="ml-auto flex items-center gap-1">
                          <button
                            type="button"
                            disabled={isFirstCategory}
                            onClick={() => handleMoveCategory(category.id, 'up')}
                            aria-label={`上移板块${categoryTitle}`}
                            title="上移板块"
                            className="flex h-6 w-6 items-center justify-center rounded border border-transparent bg-transparent text-[#4E5969] transition-colors hover:border-[#E5E6EB] hover:bg-white hover:text-[#165DFF] disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            <ArrowUp size={13} />
                          </button>
                          <button
                            type="button"
                            disabled={isLastCategory}
                            onClick={() => handleMoveCategory(category.id, 'down')}
                            aria-label={`下移板块${categoryTitle}`}
                            title="下移板块"
                            className="flex h-6 w-6 items-center justify-center rounded border border-transparent bg-transparent text-[#4E5969] transition-colors hover:border-[#E5E6EB] hover:bg-white hover:text-[#165DFF] disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            <ArrowDown size={13} />
                          </button>
                        </div>
                      </div>
                      {modules.map((section, index) => {
                        const isSubjectSection = section.id === SUBJECT_SCORES_SECTION_ID;
                        const isFiveEducationSection = section.id === FIVE_EDUCATION_SECTION_ID;
                        const isEditingSection = editingTarget?.kind === 'section' && editingTarget.id === section.id;
                        return (
                          <div
                            key={section.id}
                            draggable={canSortInGroup && !isEditingSection}
                            onDragStart={event => {
                              if (!canSortInGroup || isEditingSection) return;
                              event.stopPropagation();
                              setDraggedCategoryId(null);
                              setDraggedSectionId(section.id);
                            }}
                            onDragOver={(event) => {
                              if (canSortInGroup && draggedSectionId) event.preventDefault();
                            }}
                            onDrop={event => {
                              if (!canSortInGroup || !draggedSectionId) return;
                              event.stopPropagation();
                              handleDropSection(section.id);
                            }}
                            onDragEnd={() => setDraggedSectionId(null)}
                            className={`flex min-h-[60px] items-center gap-4 px-4 py-2.5 transition-colors ${index > 0 ? 'border-t border-[#E5E6EB]' : ''} ${draggedSectionId === section.id ? 'bg-[#E8F3FF]' : 'bg-white'}`}
                          >
                            <div className="flex shrink-0 items-center gap-0.5">
                              <button
                                type="button"
                                disabled={!canSortInGroup}
                                className={`flex h-7 w-7 shrink-0 items-center justify-center text-[#86909C] ${canSortInGroup ? 'cursor-move' : 'cursor-default opacity-35'}`}
                                aria-label={`拖动${section.name}排序`}
                              >
                                <Move size={16} />
                              </button>
                              {canSortInGroup && (
                                <div className="flex flex-col">
                                  <button
                                    type="button"
                                    disabled={index === 0}
                                    onClick={() => handleMoveSection(section.id, 'up')}
                                    aria-label={`上移${section.name}`}
                                    className="flex h-3.5 w-4 items-center justify-center text-[#86909C] hover:text-[#165DFF] disabled:cursor-not-allowed disabled:opacity-30"
                                  >
                                    <ArrowUp size={10} />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={index === modules.length - 1}
                                    onClick={() => handleMoveSection(section.id, 'down')}
                                    aria-label={`下移${section.name}`}
                                    className="flex h-3.5 w-4 items-center justify-center text-[#86909C] hover:text-[#165DFF] disabled:cursor-not-allowed disabled:opacity-30"
                                  >
                                    <ArrowDown size={10} />
                                  </button>
                                </div>
                              )}
                            </div>
                            <span className="w-6 shrink-0 text-xs tabular-nums text-[#86909C]">
                              {String(index + 1).padStart(2, '0')}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                {isEditingSection ? (
                                  <Input
                                    size="mini"
                                    autoFocus
                                    maxLength={20}
                                    value={section.name}
                                    aria-label={`编辑卡片名称${section.id}`}
                                    className="!w-48"
                                    onChange={val => setConfig(prev => updateTermReportSectionName(prev, section.id, val))}
                                    onBlur={commitEditingName}
                                    onPressEnter={commitEditingName}
                                    onKeyDown={event => {
                                      if (event.key === 'Escape') cancelEditingName();
                                    }}
                                  />
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setEditingTarget({ kind: 'section', id: section.id, previousValue: section.name })}
                                    className="group inline-flex max-w-full items-center gap-1.5 rounded border-0 bg-transparent px-1 py-0.5 text-left font-medium text-[#1D2129] transition-colors hover:bg-[#F2F3F5] hover:text-[#165DFF]"
                                    aria-label={`编辑卡片名称：${section.name}`}
                                    title="点击自定义卡片名称"
                                  >
                                    <span className="truncate">{section.name}</span>
                                    <Pencil className="h-3 w-3 shrink-0 text-[#86909C] transition-colors group-hover:text-[#165DFF]" aria-hidden="true" />
                                  </button>
                                )}
                                {isFiveEducationSection && !isPersonalEdition && (
                              <div
                                className="inline-flex shrink-0 items-center rounded bg-[#F2F3F5] p-0.5"
                                role="radiogroup"
                                aria-label="五育展示样式"
                              >
                                {FIVE_EDUCATION_STYLE_OPTIONS.map(option => {
                                  const active = config.fiveEducationChartStyle === option.value;
                                  const disabled = !section.enabled;
                                  return (
                                    <button
                                      key={option.value}
                                      type="button"
                                      role="radio"
                                      aria-checked={active}
                                      disabled={disabled}
                                      onClick={() => handleChangeFiveEducationStyle(option.value)}
                                      className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                                        active
                                          ? 'bg-white text-[#165DFF] shadow-sm'
                                          : 'bg-transparent text-[#4E5969] hover:text-[#1D2129]'
                                      } ${disabled ? 'cursor-not-allowed opacity-50' : ''}`}
                                    >
                                      {option.label}
                                    </button>
                                  );
                                })}
                              </div>
                            )}

                            {isSubjectSection && (
                                  <span className="inline-flex items-center gap-1 rounded bg-[#F2F3F5] px-1.5 py-0.5 text-[11px] text-[#4E5969]">
                                    <Link2 size={11} aria-hidden="true" />
                                    关联数据源：学生的学科成绩
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 text-xs text-[#86909C]">
                                {isSubjectSection
                                  ? isPersonalEdition
                                    ? '展示各学科分数/等级，学科明细报告仅学校版支持。'
                                    : config.subjectDisplayMode === 'detailed_report' && section.enabled
                                      ? '学科明细报告需要提供详细的学科指标和成绩明细才能生成（已联动引用「学科的明细指标」）。'
                                      : section.description
                                  : section.description}
                              </div>
                            </div>

                            {isFiveEducationSection && !isPersonalEdition && (
                              <div
                                className="inline-flex shrink-0 items-center rounded bg-[#F2F3F5] p-0.5"
                                role="radiogroup"
                                aria-label="五育展示样式"
                              >
                                {FIVE_EDUCATION_STYLE_OPTIONS.map(option => {
                                  const active = config.fiveEducationChartStyle === option.value;
                                  const disabled = !section.enabled;
                                  return (
                                    <button
                                      key={option.value}
                                      type="button"
                                      role="radio"
                                      aria-checked={active}
                                      disabled={disabled}
                                      onClick={() => handleChangeFiveEducationStyle(option.value)}
                                      className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                                        active
                                          ? 'bg-white text-[#165DFF] shadow-sm'
                                          : 'bg-transparent text-[#4E5969] hover:text-[#1D2129]'
                                      } ${disabled ? 'cursor-not-allowed opacity-50' : ''}`}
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
                                aria-label="学科学习展示方式"
                              >
                                {SUBJECT_DISPLAY_MODE_OPTIONS.map(option => {
                                  const lockedDetailOption = isPersonalEdition && option.value === 'detailed_report';
                                  const active = config.subjectDisplayMode === option.value && !lockedDetailOption;
                                  const disabled = !section.enabled || lockedDetailOption;
                                  return (
                                    <button
                                      key={option.value}
                                      type="button"
                                      role="radio"
                                      aria-checked={active}
                                      disabled={disabled}
                                      title={lockedDetailOption ? '学科明细报告仅学校版支持' : undefined}
                                      onClick={() => handleChangeSubjectDisplayMode(option.value)}
                                      className={`inline-flex h-7 items-center gap-1.5 rounded px-2.5 text-xs transition-colors ${disabled ? 'cursor-not-allowed text-[#C9CDD4]' : active ? 'bg-white font-semibold text-[#165DFF] shadow-[0_1px_3px_rgba(0,0,0,0.08)]' : 'text-[#4E5969] hover:text-[#1D2129]'}`}
                                    >
                                      <span>{option.label}</span>
                                      {lockedDetailOption && (
                                        <Tag size="small" color="arcoblue" className="!h-4 !px-1 !text-[10px] !leading-4">
                                          学校版
                                        </Tag>
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                            )}

                            <Switch
                              size="small"
                              checked={section.enabled}
                              onChange={() => handleToggleSection(section.id)}
                              aria-label={`${section.enabled ? '隐藏' : '展示'}${section.name}`}
                            />
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>

            <TermReportStandardPreview
              schoolId={schoolId}
              config={config}
              schoolName={schoolName}
              edition={edition}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default TermReportConfigPanel;
