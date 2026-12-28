import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { GripVertical, Info, X } from 'lucide-react';
import MobileBottomSheet from '../ui/MobileBottomSheet';
import MobileNoticeBanner from '../ui/MobileNoticeBanner';
import MobileSunlitSheetHeader from '../ui/MobileSunlitSheetHeader';
import {
  groupTermReportModulesByCategory,
  type TermReportCategoryId,
} from '../../../shared/termReportStructure';
import {
  DEFAULT_TERM_REPORT_CATEGORY_TITLES,
  DEFAULT_TERM_REPORT_SECTIONS,
  FIVE_EDUCATION_SECTION_ID,
  getEffectiveDefaultSectionName,
  groupTermReportDataSources,
  isSchoolOnlyTermReportDataSource,
  isTermReportDataSourceEnabled,
  reorderTermReportConfigCategories,
  reorderTermReportConfigSections,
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
} from '../../../shared/termReportConfig';

export type TermReportConfigTabId = 'sections' | 'sources';

const CONFIG_TAB_ITEMS: ReadonlyArray<{ value: TermReportConfigTabId; label: string }> = [
  { value: 'sections', label: '板块与顺序' },
  { value: 'sources', label: '数据输入源' },
];

const SUBJECT_MODE_OPTIONS: ReadonlyArray<{ value: SubjectGradeDisplayMode; label: string }> = [
  { value: 'score_only', label: '仅展示分数' },
  { value: 'detailed_report', label: '含学科明细报告' },
];

const DATA_SOURCE_SCOPE_OPTIONS: ReadonlyArray<{ value: TermReportDataSourceScope; label: string }> = [
  { value: 'current_term', label: '仅本学期' },
  { value: 'all_history', label: '历史全部' },
];

const FIVE_EDUCATION_STYLE_OPTIONS: ReadonlyArray<{ value: FiveEducationChartStyle; label: string }> = [
  { value: 'radar', label: '雷达图' },
  { value: 'nebula', label: '星云图' },
  { value: 'rays', label: '光芒图' },
];

type DragSession =
  | { kind: 'category'; id: TermReportCategoryId; pointerId: number }
  | { kind: 'section'; id: string; category: TermReportCategoryId; pointerId: number };

type RenameTarget =
  | { kind: 'category'; id: TermReportCategoryId; defaultName: string }
  | { kind: 'section'; id: string; defaultName: string };

const DEFAULT_SECTION_NAME_MAP = new Map(DEFAULT_TERM_REPORT_SECTIONS.map(item => [item.id, item.name]));

const MobileToggleSwitch: React.FC<{
  checked: boolean;
  disabled?: boolean;
  ariaLabel: string;
  onChange: () => void;
}> = ({ checked, disabled = false, ariaLabel, onChange }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    disabled={disabled}
    onClick={onChange}
    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${
      disabled
        ? 'cursor-not-allowed bg-[var(--tm-bg-surface-muted)] opacity-60'
        : checked
          ? 'bg-[var(--tm-brand-primary)]'
          : 'bg-[var(--tm-border-control)]'
    }`}
  >
    <span
      className={`block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
        checked ? 'translate-x-5' : 'translate-x-0'
      }`}
    />
  </button>
);

export interface TermReportConfigEditorProps {
  config: TermReportConfigState;
  edition: TermReportConfigEdition;
  /** 本学期已提交期末报告申请时锁定数据输入源（板块显示、顺序、改名与五育样式仍可随时调整） */
  dataSourcesLocked?: boolean;
  /** 提交申请时实际开启的板块 ID 列表（用于标识本期无生成内容的板块） */
  appliedSectionIds?: readonly string[];
  onConfigChange: (next: TermReportConfigState) => void;
}

const TermReportConfigEditor: React.FC<TermReportConfigEditorProps> = ({
  config,
  edition,
  dataSourcesLocked = false,
  appliedSectionIds,
  onConfigChange,
}) => {
  const isPersonalEdition = edition === 'personal';
  const appliedSectionSet = dataSourcesLocked && appliedSectionIds ? new Set(appliedSectionIds) : null;
  const [configTab, setConfigTab] = useState<TermReportConfigTabId>('sections');
  const [renameMode, setRenameMode] = useState(false);
  const renameSnapshotRef = useRef<TermReportConfigState | null>(null);
  const [renameTarget, setRenameTarget] = useState<RenameTarget | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const renameInputRef = useRef<HTMLInputElement | null>(null);

  // 丝滑跟手拖拽排序状态（实时跟随 + 中点越界换位 + FLIP 补间平滑让位）
  const [dragging, setDragging] = useState<DragSession | null>(null);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const dragOffsetYRef = useRef(0);
  const draggingRef = useRef<DragSession | null>(null);
  const dragAnchorTopRef = useRef(0);
  const dragPointerOffsetInItemRef = useRef(0);
  const lastClientYRef = useRef(0);
  const configRef = useRef<TermReportConfigState>(config);
  const itemElementsRef = useRef<Map<string, HTMLElement>>(new Map());
  const flipBeforeTopsRef = useRef<Map<string, number> | null>(null);

  useEffect(() => {
    configRef.current = config;
  }, [config]);

  const registerItemNode = (key: string) => (node: HTMLElement | null) => {
    if (node) itemElementsRef.current.set(key, node);
    else itemElementsRef.current.delete(key);
  };

  const captureSiblingTops = (keys: string[]) => {
    const snapshot = new Map<string, number>();
    for (const key of keys) {
      const el = itemElementsRef.current.get(key);
      if (el) snapshot.set(key, el.getBoundingClientRect().top);
    }
    flipBeforeTopsRef.current = snapshot;
  };

  useLayoutEffect(() => {
    const beforeTops = flipBeforeTopsRef.current;
    if (!beforeTops) return;
    flipBeforeTopsRef.current = null;

    const session = draggingRef.current;
    const draggedKey = session ? `${session.kind}:${session.id}` : null;

    beforeTops.forEach((prevTop, key) => {
      const el = itemElementsRef.current.get(key);
      if (!el) return;

      if (key === draggedKey) {
        const currentRect = el.getBoundingClientRect();
        const naturalTop = currentRect.top - dragOffsetYRef.current;
        dragAnchorTopRef.current = naturalTop;
        const nextOffset = lastClientYRef.current - dragPointerOffsetInItemRef.current - naturalTop;
        dragOffsetYRef.current = nextOffset;
        setDragOffsetY(nextOffset);
        return;
      }

      const nextTop = el.getBoundingClientRect().top;
      const deltaY = prevTop - nextTop;
      if (Math.abs(deltaY) < 0.5) return;

      el.style.transition = 'none';
      el.style.transform = `translate3d(0, ${deltaY}px, 0)`;
      el.getBoundingClientRect();
      el.style.transition = 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1)';
      el.style.transform = 'translate3d(0, 0, 0)';
      const clearStyle = () => {
        el.style.transition = '';
        el.style.transform = '';
      };
      el.addEventListener('transitionend', clearStyle, { once: true });
    });
  }, [config]);

  useEffect(() => {
    if (!dragging) return;
    const prevUserSelect = document.body.style.userSelect;
    document.body.style.userSelect = 'none';

    const handlePointerMove = (event: PointerEvent) => {
      const session = draggingRef.current;
      if (!session || event.pointerId !== session.pointerId) return;
      event.preventDefault();
      lastClientYRef.current = event.clientY;

      const nextOffsetY = event.clientY - dragPointerOffsetInItemRef.current - dragAnchorTopRef.current;
      dragOffsetYRef.current = nextOffsetY;
      setDragOffsetY(nextOffsetY);

      const draggedKey = `${session.kind}:${session.id}`;
      const draggedEl = itemElementsRef.current.get(draggedKey);
      if (!draggedEl) return;

      const scrollContainer = draggedEl.closest('.overflow-y-auto') as HTMLElement | null;
      if (scrollContainer) {
        const scRect = scrollContainer.getBoundingClientRect();
        const edge = 56;
        if (event.clientY < scRect.top + edge) {
          scrollContainer.scrollTop -= 8;
        } else if (event.clientY > scRect.bottom - edge) {
          scrollContainer.scrollTop += 8;
        }
      }

      const draggedRect = draggedEl.getBoundingClientRect();
      const draggedMidY = draggedRect.top + draggedRect.height / 2;

      if (session.kind === 'category') {
        const orderedIds = configRef.current.categoryOrder;
        const currentIndex = orderedIds.indexOf(session.id);
        if (currentIndex < 0) return;

        if (currentIndex > 0) {
          const prevId = orderedIds[currentIndex - 1];
          const prevEl = itemElementsRef.current.get(`category:${prevId}`);
          if (prevEl) {
            const prevRect = prevEl.getBoundingClientRect();
            if (draggedMidY < prevRect.top + prevRect.height / 2) {
              captureSiblingTops(orderedIds.map(id => `category:${id}`));
              onConfigChange(reorderTermReportConfigCategories(configRef.current, session.id, prevId));
              return;
            }
          }
        }
        if (currentIndex < orderedIds.length - 1) {
          const nextId = orderedIds[currentIndex + 1];
          const nextEl = itemElementsRef.current.get(`category:${nextId}`);
          if (nextEl) {
            const nextRect = nextEl.getBoundingClientRect();
            if (draggedMidY > nextRect.top + nextRect.height / 2) {
              captureSiblingTops(orderedIds.map(id => `category:${id}`));
              onConfigChange(reorderTermReportConfigCategories(configRef.current, session.id, nextId));
              return;
            }
          }
        }
      } else {
        const siblings = configRef.current.sections.filter(item => item.category === session.category);
        const currentIndex = siblings.findIndex(item => item.id === session.id);
        if (currentIndex < 0) return;

        if (currentIndex > 0) {
          const prevId = siblings[currentIndex - 1].id;
          const prevEl = itemElementsRef.current.get(`section:${prevId}`);
          if (prevEl) {
            const prevRect = prevEl.getBoundingClientRect();
            if (draggedMidY < prevRect.top + prevRect.height / 2) {
              captureSiblingTops(siblings.map(item => `section:${item.id}`));
              onConfigChange(reorderTermReportConfigSections(configRef.current, session.id, prevId));
              return;
            }
          }
        }
        if (currentIndex < siblings.length - 1) {
          const nextId = siblings[currentIndex + 1].id;
          const nextEl = itemElementsRef.current.get(`section:${nextId}`);
          if (nextEl) {
            const nextRect = nextEl.getBoundingClientRect();
            if (draggedMidY > nextRect.top + nextRect.height / 2) {
              captureSiblingTops(siblings.map(item => `section:${item.id}`));
              onConfigChange(reorderTermReportConfigSections(configRef.current, session.id, nextId));
              return;
            }
          }
        }
      }
    };

    const handlePointerEnd = (event: PointerEvent) => {
      if (draggingRef.current && event.pointerId !== draggingRef.current.pointerId) return;
      draggingRef.current = null;
      setDragging(null);
      dragOffsetYRef.current = 0;
      setDragOffsetY(0);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: false });
    window.addEventListener('pointerup', handlePointerEnd);
    window.addEventListener('pointercancel', handlePointerEnd);
    return () => {
      document.body.style.userSelect = prevUserSelect;
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerEnd);
      window.removeEventListener('pointercancel', handlePointerEnd);
    };
  }, [dragging, onConfigChange]);

  const startDrag = (
    target: { kind: 'category'; id: TermReportCategoryId } | { kind: 'section'; id: string; category: TermReportCategoryId },
    event: React.PointerEvent<HTMLButtonElement>,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    const key = `${target.kind}:${target.id}`;
    const itemEl = itemElementsRef.current.get(key);
    if (!itemEl) return;

    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch { /* 忽略不支持指针捕获的环境 */ }

    const rect = itemEl.getBoundingClientRect();
    dragAnchorTopRef.current = rect.top;
    dragPointerOffsetInItemRef.current = event.clientY - rect.top;
    lastClientYRef.current = event.clientY;
    dragOffsetYRef.current = 0;
    setDragOffsetY(0);

    const session: DragSession = { ...target, pointerId: event.pointerId };
    draggingRef.current = session;
    setDragging(session);
  };

  const handleToggleDataSource = (sourceId: TermReportDataSourceId) => {
    if (dataSourcesLocked) return;
    if (isPersonalEdition && isSchoolOnlyTermReportDataSource(sourceId)) return;
    const result = toggleTermReportDataSource(config, sourceId, edition);
    onConfigChange(result.next);
  };

  const handleToggleSection = (sectionId: string) => {
    const result = toggleTermReportSection(config, sectionId, { lockDataSources: dataSourcesLocked });
    onConfigChange(result.next);
  };

  const handleSubjectDisplayModeChange = (mode: SubjectGradeDisplayMode) => {
    if (dataSourcesLocked) return;
    if (isPersonalEdition && mode === 'detailed_report') return;
    if (config.subjectDisplayMode === mode) return;
    const result = setTermReportSubjectDisplayMode(config, mode, edition);
    onConfigChange(result.next);
  };

  const handleDataSourceScopeChange = (sourceId: TermReportDataSourceId, scope: TermReportDataSourceScope) => {
    if (dataSourcesLocked) return;
    if (isPersonalEdition && isSchoolOnlyTermReportDataSource(sourceId)) return;
    onConfigChange(setTermReportDataSourceScope(config, sourceId, scope, edition));
  };

  const handleFiveEducationStyleChange = (style: FiveEducationChartStyle) => {
    if (isPersonalEdition && style !== 'radar') return;
    if (config.fiveEducationChartStyle === style) return;
    onConfigChange(setTermReportFiveEducationChartStyle(config, style, edition));
  };

  const handleConfigTabChange = (nextTab: TermReportConfigTabId) => {
    draggingRef.current = null;
    setDragging(null);
    dragOffsetYRef.current = 0;
    setDragOffsetY(0);
    setRenameMode(false);
    renameSnapshotRef.current = null;
    setRenameTarget(null);
    setConfigTab(nextTab);
  };

  const handleEnterRenameMode = () => {
    renameSnapshotRef.current = {
      ...configRef.current,
      categoryTitles: { ...configRef.current.categoryTitles },
      sections: configRef.current.sections.map(item => ({ ...item })),
    };
    setRenameMode(true);
  };

  const handleCancelRenameMode = () => {
    if (renameSnapshotRef.current) {
      onConfigChange(renameSnapshotRef.current);
      renameSnapshotRef.current = null;
    }
    setRenameTarget(null);
    setRenameDraft('');
    setRenameMode(false);
  };

  const handleFinishRenameMode = () => {
    renameSnapshotRef.current = null;
    setRenameTarget(null);
    setRenameDraft('');
    setRenameMode(false);
  };

  const openRenameSheet = (target: RenameTarget, currentName: string) => {
    setRenameTarget(target);
    setRenameDraft(currentName);
    window.setTimeout(() => {
      renameInputRef.current?.focus({ preventScroll: true });
    }, 240);
  };

  const closeRenameSheet = () => {
    setRenameTarget(null);
    setRenameDraft('');
  };

  const saveRenameSheet = () => {
    if (!renameTarget) return;
    const trimmed = renameDraft.trim();
    if (!trimmed) return;
    if (renameTarget.kind === 'category') {
      onConfigChange(updateTermReportCategoryTitle(config, renameTarget.id, trimmed));
    } else {
      onConfigChange(updateTermReportSectionName(config, renameTarget.id, trimmed));
    }
    closeRenameSheet();
  };

  const scoresEnabled = isTermReportDataSourceEnabled(config, SUBJECT_SCORES_DATA_SOURCE_ID);
  const groupedSections = groupTermReportModulesByCategory(config.sections, config.categoryOrder);
  const groupedDataSources = groupTermReportDataSources(config.dataSources);

  return (
    <>
      <div className="tm-sunlit-card-tabs-shell">
        <div role="tablist" aria-label="切换报告配置页签" className="tm-sunlit-card-tabs">
          {CONFIG_TAB_ITEMS.map(item => {
            const selected = configTab === item.value;
            return (
              <button
                key={item.value}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => handleConfigTabChange(item.value)}
                className="tm-sunlit-card-tab focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)]"
              >
                <span className="tm-sunlit-card-tab__label">{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="tm-sunlit-card-tabs-panel">
          {configTab === 'sections' ? (
            <div className="space-y-3">
              {dataSourcesLocked && (
                <MobileNoticeBanner tone="info" placement="card" icon="info">
                  本学期已锁定生成范围：可随时隐藏已有板块、调整顺序或改名；提交申请时未开启的板块本期无内容，开启后仅对下学期生效。
                </MobileNoticeBanner>
              )}

              <div className="flex items-center justify-end gap-2">
                {renameMode ? (
                  <>
                    <button
                      type="button"
                      onClick={handleCancelRenameMode}
                      className="inline-flex h-8 items-center justify-center rounded-[var(--tm-radius-control)] border border-[var(--tm-border-subtle)] bg-[var(--tm-bg-surface)] px-3 text-[13px] font-medium text-[var(--tm-text-secondary)] active:bg-[var(--tm-bg-surface-soft)]"
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      onClick={handleFinishRenameMode}
                      className="inline-flex h-8 items-center justify-center rounded-[var(--tm-radius-control)] bg-[var(--tm-brand-primary)] px-3.5 text-[13px] font-semibold text-[var(--tm-brand-primary-foreground)] active:bg-[var(--tm-brand-primary-pressed)]"
                    >
                      完成改名
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={handleEnterRenameMode}
                    className="inline-flex h-8 items-center justify-center rounded-[var(--tm-radius-control)] border border-[var(--tm-border-subtle)] bg-[var(--tm-bg-surface-soft)] px-3 text-[13px] font-semibold text-[var(--tm-text-primary)] active:bg-[var(--tm-bg-surface-muted)]"
                  >
                    修改名称
                  </button>
                )}
              </div>

              {groupedSections.map(({ category, modules }) => {
                const categoryTitle = config.categoryTitles[category.id] || category.title;
                const defaultCategoryTitle = DEFAULT_TERM_REPORT_CATEGORY_TITLES[category.id] ?? category.title;
                const canSortInGroup = modules.length > 1;
                const isCategoryDragging = dragging?.kind === 'category' && dragging.id === category.id;
                return (
                  <div
                    key={category.id}
                    ref={registerItemNode(`category:${category.id}`)}
                    style={isCategoryDragging ? {
                      transform: `translate3d(0, ${dragOffsetY}px, 0) scale(1.015)`,
                      zIndex: 30,
                      position: 'relative',
                      boxShadow: '0 12px 28px rgba(38, 45, 52, 0.14)',
                    } : undefined}
                    className={`overflow-hidden rounded-[var(--tm-radius-control)] border ${
                      isCategoryDragging
                        ? 'border-[var(--tm-brand-primary)] bg-[var(--tm-bg-surface)]'
                        : 'border-[var(--tm-border-subtle)] bg-[var(--tm-bg-surface)]'
                    }`}
                  >
                    <div className="flex items-center gap-2 border-b border-[var(--tm-border-subtle)] bg-[var(--tm-bg-surface-soft)] px-3 py-2.5">
                      <button
                        type="button"
                        disabled={renameMode}
                        onPointerDown={event => !renameMode && startDrag({ kind: 'category', id: category.id }, event)}
                        aria-label={`拖动调整板块 ${categoryTitle} 顺序`}
                        className={`flex h-7 w-7 shrink-0 touch-none items-center justify-center rounded text-[var(--tm-text-tertiary)] ${
                          renameMode
                            ? 'pointer-events-none opacity-25'
                            : 'cursor-grab active:cursor-grabbing active:bg-[var(--tm-bg-surface)] active:text-[var(--tm-text-primary)]'
                        }`}
                      >
                        <GripVertical size={15} aria-hidden="true" />
                      </button>
                      <span className="tm-numeral text-[12px] font-bold text-[#8E98A4]">
                        {category.orderLabel}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-[var(--tm-text-primary)]">
                        {categoryTitle}
                      </span>
                      {renameMode && (
                        <button
                          type="button"
                          onClick={() => openRenameSheet({ kind: 'category', id: category.id, defaultName: defaultCategoryTitle }, categoryTitle)}
                          className="inline-flex h-7 shrink-0 items-center justify-center rounded-[var(--tm-radius-control-compact)] border border-[var(--tm-border-subtle)] bg-[var(--tm-bg-surface)] px-2.5 text-[12px] font-semibold text-[var(--tm-text-primary)] active:bg-[var(--tm-bg-surface-muted)]"
                        >
                          改名
                        </button>
                      )}
                    </div>

                    <div className="divide-y divide-[var(--tm-border-subtle)] px-3">
                      {modules.map(section => {
                        const showFiveEducationStyles =
                          section.id === FIVE_EDUCATION_SECTION_ID
                          && section.enabled;
                        const showSubjectDisplayMode =
                          section.id === SUBJECT_SCORES_SECTION_ID
                          && section.enabled;
                        const isSectionDragging = dragging?.kind === 'section' && dragging.id === section.id;
                        const defaultSectionName = getEffectiveDefaultSectionName(section.id, section.name);
                        const isNotGeneratedThisTerm = Boolean(appliedSectionSet && !appliedSectionSet.has(section.id));
                        return (
                          <div
                            key={section.id}
                            ref={registerItemNode(`section:${section.id}`)}
                            style={isSectionDragging ? {
                              transform: `translate3d(0, ${dragOffsetY}px, 0) scale(1.015)`,
                              zIndex: 25,
                              position: 'relative',
                              boxShadow: '0 8px 20px rgba(38, 45, 52, 0.12)',
                            } : undefined}
                            className={`py-2.5 ${isSectionDragging ? 'rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-bg-surface)] px-2 -mx-2' : ''}`}
                          >
                            <div className="flex items-center justify-between gap-2.5">
                              <div className="flex min-w-0 flex-1 items-center gap-2">
                                <button
                                  type="button"
                                  disabled={!canSortInGroup || renameMode}
                                  onPointerDown={event => canSortInGroup && !renameMode && startDrag({ kind: 'section', id: section.id, category: section.category }, event)}
                                  aria-label={`拖动调整卡片 ${section.name} 顺序`}
                                  className={`flex h-7 w-7 shrink-0 touch-none items-center justify-center rounded text-[var(--tm-text-tertiary)] ${
                                    canSortInGroup && !renameMode
                                      ? 'cursor-grab active:cursor-grabbing active:bg-[var(--tm-bg-surface-soft)] active:text-[var(--tm-text-primary)]'
                                      : 'pointer-events-none opacity-25'
                                  }`}
                                >
                                  <GripVertical size={14} aria-hidden="true" />
                                </button>
                                <span className="truncate text-[14px] font-medium text-[var(--tm-text-primary)]">
                                  {section.name}
                                </span>
                                {isNotGeneratedThisTerm && (
                                  <span className="shrink-0 rounded-[4px] bg-[var(--tm-bg-surface-soft)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--tm-text-tertiary)]">
                                    本期无内容
                                  </span>
                                )}
                              </div>
                              {renameMode ? (
                                <button
                                  type="button"
                                  onClick={() => openRenameSheet({ kind: 'section', id: section.id, defaultName: defaultSectionName }, section.name)}
                                  className="inline-flex h-7 shrink-0 items-center justify-center rounded-[var(--tm-radius-control-compact)] border border-[var(--tm-border-subtle)] bg-[var(--tm-bg-surface-soft)] px-2.5 text-[12px] font-semibold text-[var(--tm-text-primary)] active:bg-[var(--tm-bg-surface-muted)]"
                                >
                                  改名
                                </button>
                              ) : (
                                <MobileToggleSwitch
                                  checked={section.enabled}
                                  ariaLabel={`开关报告板块 ${section.name}`}
                                  onChange={() => handleToggleSection(section.id)}
                                />
                              )}
                            </div>

                            {isNotGeneratedThisTerm && section.enabled && (
                              <p className="mt-1.5 ml-9 text-[11px] font-medium leading-4 text-[var(--tm-text-tertiary)]">
                                提交申请时未开启，本学期报告无此板块内容，将于下学期生效
                              </p>
                            )}

                            {showFiveEducationStyles && (
                              <div className={`mt-2 ml-7 flex items-center gap-1.5 rounded-[var(--tm-radius-control)] bg-[var(--tm-bg-surface-soft)] px-2.5 ${isPersonalEdition ? 'pt-3 pb-2' : 'py-2'}`}>
                                <span className="shrink-0 whitespace-nowrap text-[12px] font-medium text-[var(--tm-text-secondary)]">
                                  样式：
                                </span>
                                <div className="flex flex-1 items-center gap-2" role="radiogroup" aria-label="五育展示样式">
                                  {FIVE_EDUCATION_STYLE_OPTIONS.map(option => {
                                    const schoolLocked = isPersonalEdition && option.value !== 'radar';
                                    const active = !schoolLocked && config.fiveEducationChartStyle === option.value;
                                    return (
                                      <button
                                        key={option.value}
                                        type="button"
                                        role="radio"
                                        aria-checked={active}
                                        disabled={schoolLocked}
                                        onClick={() => handleFiveEducationStyleChange(option.value)}
                                        className={`relative inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-semibold transition-colors ${
                                          schoolLocked
                                            ? 'cursor-not-allowed bg-[var(--tm-bg-surface)] text-[var(--tm-text-disabled)]'
                                            : active
                                              ? 'bg-[var(--tm-brand-primary)] text-[var(--tm-brand-primary-foreground)]'
                                              : 'bg-[var(--tm-bg-surface)] text-[var(--tm-text-secondary)]'
                                        }`}
                                      >
                                        <span>{option.label}</span>
                                        {schoolLocked && (
                                          <span className="tm-school-edition-badge pointer-events-none absolute -top-2 -right-2 !h-[14px] !px-1 !text-[9px] leading-none shadow-sm">
                                            学校版
                                          </span>
                                        )}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}

                            {showSubjectDisplayMode && (
                              <div className="mt-2 ml-7 space-y-1.5">
                                <div className={`flex items-center gap-1.5 rounded-[var(--tm-radius-control)] bg-[var(--tm-bg-surface-soft)] px-2.5 ${isPersonalEdition ? 'pt-3 pb-2' : 'py-2'}`}>
                                  <span className="shrink-0 whitespace-nowrap text-[12px] font-medium text-[var(--tm-text-secondary)]">
                                    展示：
                                  </span>
                                  <div className="flex flex-1 items-center gap-2" role="radiogroup" aria-label="学科展示方式">
                                    {SUBJECT_MODE_OPTIONS.map(option => {
                                      const schoolLocked = isPersonalEdition && option.value === 'detailed_report';
                                      const locked = dataSourcesLocked || schoolLocked;
                                      const active = !schoolLocked && config.subjectDisplayMode === option.value;
                                      return (
                                        <button
                                          key={option.value}
                                          type="button"
                                          role="radio"
                                          aria-checked={active}
                                          disabled={locked}
                                          onClick={() => handleSubjectDisplayModeChange(option.value)}
                                          className={`relative inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-semibold transition-colors ${
                                            locked
                                              ? active
                                                ? 'cursor-not-allowed bg-[var(--tm-brand-primary)]/50 text-[var(--tm-brand-primary-foreground)]'
                                                : 'cursor-not-allowed bg-[var(--tm-bg-surface)] text-[var(--tm-text-disabled)]'
                                              : active
                                                ? 'bg-[var(--tm-brand-primary)] text-[var(--tm-brand-primary-foreground)]'
                                                : 'bg-[var(--tm-bg-surface)] text-[var(--tm-text-secondary)]'
                                          }`}
                                        >
                                          <span>{option.label}</span>
                                          {schoolLocked && (
                                            <span className="tm-school-edition-badge pointer-events-none absolute -top-2 -right-2 !h-[14px] !px-1 !text-[9px] leading-none shadow-sm">
                                              学校版
                                            </span>
                                          )}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                                {config.subjectDisplayMode === 'detailed_report' && !isPersonalEdition && (
                                  <p className="m-0 flex items-start gap-1.5 px-1 text-[11px] font-medium leading-4 text-[var(--tm-accent-sky-strong)]">
                                    <Info size={12} className="mt-[2px] shrink-0" aria-hidden="true" />
                                    <span>学科明细报告需要提供详细的学科指标和成绩明细才能生成</span>
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div>
              {dataSourcesLocked && (
                <MobileNoticeBanner tone="info" placement="card" icon="info" className="mb-3">
                  本学期已提交生成申请，数据输入源已锁定不可修改；板块显示与顺序仍可在「板块与顺序」中随时调整。
                </MobileNoticeBanner>
              )}

              <div className="space-y-3">
                {groupedDataSources.map(({ group, sources }) => (
                  <div
                    key={group.id}
                    className="overflow-hidden rounded-[var(--tm-radius-control)] border border-[var(--tm-border-subtle)] bg-[var(--tm-bg-surface)]"
                  >
                    <div className="flex items-center border-b border-[var(--tm-border-subtle)] bg-[var(--tm-bg-surface-soft)] px-3 py-2">
                      <span className="text-[13px] font-semibold text-[var(--tm-text-primary)]">
                        {group.title}
                      </span>
                    </div>

                    <div className="divide-y divide-[var(--tm-border-subtle)] px-3">
                      {sources.map(source => {
                        const schoolOnlyLocked = isPersonalEdition && isSchoolOnlyTermReportDataSource(source.id);
                        const rowDisabled = dataSourcesLocked || schoolOnlyLocked;
                        const showScopeOptions = Boolean(source.supportsScopeSelection && source.enabled && !schoolOnlyLocked);
                        return (
                          <div key={source.id} className="py-3">
                            <div className="flex items-center justify-between gap-3">
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <span className={`text-[14px] font-semibold leading-5 ${rowDisabled ? 'text-[var(--tm-text-secondary)]' : 'text-[var(--tm-text-primary)]'}`}>
                                    {source.name}
                                  </span>
                                  {schoolOnlyLocked && (
                                    <span className="tm-school-edition-badge">学校版</span>
                                  )}
                                </div>
                                <p className="mt-1 text-[12px] font-normal leading-[17px] text-[#8E98A4]">
                                  {source.description}
                                </p>
                              </div>
                              <MobileToggleSwitch
                                checked={source.enabled}
                                disabled={rowDisabled}
                                ariaLabel={`开关数据源 ${source.name}`}
                                onChange={() => handleToggleDataSource(source.id)}
                              />
                            </div>

                            {showScopeOptions && (
                              <div className="mt-2.5 flex items-center gap-2 rounded-[var(--tm-radius-control)] bg-[var(--tm-bg-surface-soft)] p-2">
                                <span className="shrink-0 text-[12px] font-medium text-[var(--tm-text-secondary)]">
                                  数据范围
                                </span>
                                <div className="flex flex-1 flex-wrap gap-1.5" role="radiogroup" aria-label={`${source.name}数据范围`}>
                                  {DATA_SOURCE_SCOPE_OPTIONS.map(option => {
                                    const active = (source.scope ?? 'current_term') === option.value;
                                    return (
                                      <button
                                        key={option.value}
                                        type="button"
                                        role="radio"
                                        aria-checked={active}
                                        disabled={dataSourcesLocked}
                                        onClick={() => handleDataSourceScopeChange(source.id, option.value)}
                                        className={`inline-flex items-center rounded-full px-2.5 py-1 text-[12px] font-semibold transition-colors ${
                                          dataSourcesLocked
                                            ? active
                                              ? 'cursor-not-allowed bg-[var(--tm-brand-primary)]/50 text-[var(--tm-brand-primary-foreground)]'
                                              : 'cursor-not-allowed bg-[var(--tm-bg-surface)] text-[var(--tm-text-disabled)]'
                                            : active
                                              ? 'bg-[var(--tm-brand-primary)] text-[var(--tm-brand-primary-foreground)]'
                                              : 'bg-[var(--tm-bg-surface)] text-[var(--tm-text-secondary)]'
                                        }`}
                                      >
                                        {option.label}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 重命名底部浮层 */}
      <MobileBottomSheet
        open={Boolean(renameTarget)}
        title={renameTarget?.kind === 'category' ? '修改板块名称' : '修改卡片名称'}
        size="content"
        showHandle={false}
        footerDivider={false}
        contentInset="none"
        sheetClassName="tm-gold-sheet"
        header={(
          <MobileSunlitSheetHeader
            title={renameTarget?.kind === 'category' ? '修改板块名称' : '修改卡片名称'}
            onClose={closeRenameSheet}
          />
        )}
        onClose={closeRenameSheet}
      >
        {renameTarget && (
          <div className="tm-gold-sheet-body pb-5">
            <div className="relative flex items-center">
              <input
                ref={renameInputRef}
                type="text"
                maxLength={20}
                value={renameDraft}
                onChange={event => setRenameDraft(event.target.value)}
                onKeyDown={event => {
                  if (event.key === 'Enter' && renameDraft.trim()) saveRenameSheet();
                }}
                placeholder="请输入名称"
                className="h-11 w-full rounded-[10px] border-0 bg-[var(--tm-bg-surface-soft)] pl-3.5 pr-9 text-[15px] font-medium text-[var(--tm-text-primary)] placeholder:text-[var(--tm-text-disabled)] outline-none ring-1 ring-inset ring-transparent transition-shadow focus:ring-2 focus:ring-[var(--tm-brand-primary)]/50"
              />
              {renameDraft.length > 0 && (
                <button
                  type="button"
                  aria-label="清空名称"
                  onClick={() => {
                    setRenameDraft('');
                    renameInputRef.current?.focus({ preventScroll: true });
                  }}
                  className="absolute right-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#C3CCD6] text-white active:opacity-80"
                >
                  <X size={12} strokeWidth={2.5} aria-hidden="true" />
                </button>
              )}
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 px-0.5 text-[12px] text-[#8E98A4]">
              <span className="truncate">默认名称：{renameTarget.defaultName}</span>
              <span className="shrink-0 tabular-nums">{renameDraft.length}/20</span>
            </div>
            <div className="mt-4 flex items-center gap-2.5">
              <button
                type="button"
                onClick={closeRenameSheet}
                className="inline-flex h-[var(--tm-sheet-action-height)] flex-1 items-center justify-center rounded-[var(--tm-radius-control)] bg-[var(--tm-gold-sheet-secondary-btn-bg,var(--tm-bg-surface-soft))] px-4 text-[length:var(--tm-sheet-action-font-size)] font-medium text-[var(--tm-text-primary)] transition-colors active:bg-[var(--tm-gold-sheet-secondary-btn-pressed-bg,var(--tm-bg-surface-muted))]"
              >
                取消
              </button>
              <button
                type="button"
                disabled={!renameDraft.trim()}
                onClick={saveRenameSheet}
                className="inline-flex h-[var(--tm-sheet-action-height)] flex-1 items-center justify-center rounded-[var(--tm-radius-control)] bg-[var(--tm-brand-primary)] px-4 text-[length:var(--tm-sheet-action-font-size)] font-semibold text-[var(--tm-brand-primary-foreground)] transition-colors active:bg-[var(--tm-brand-primary-pressed)] disabled:cursor-not-allowed disabled:opacity-45"
              >
                保存
              </button>
            </div>
          </div>
        )}
      </MobileBottomSheet>
    </>
  );
};

export default TermReportConfigEditor;
