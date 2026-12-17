import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Clock, Copy, GripVertical, X } from 'lucide-react';
import MobileBottomSheet from '../ui/MobileBottomSheet';
import MobileSunlitSheetHeader from '../ui/MobileSunlitSheetHeader';
import { TEACHER_PC_PORTAL_URL } from '../me/PcPortalSheet';
import TermReportStandardPreview from '../../../components/TermReportStandardPreview';
import {
  groupTermReportModulesByCategory,
  type TermReportCategoryId,
} from '../../../shared/termReportStructure';
import {
  DEFAULT_TERM_REPORT_CATEGORY_TITLES,
  DEFAULT_TERM_REPORT_SECTIONS,
  FIVE_EDUCATION_SECTION_ID,
  isSchoolOnlyTermReportDataSource,
  isTermReportDataSourceEnabled,
  readTermReportConfig,
  reorderTermReportConfigCategories,
  reorderTermReportConfigSections,
  saveTermReportConfig,
  setTermReportFiveEducationChartStyle,
  setTermReportSubjectDisplayMode,
  SUBJECT_SCORES_DATA_SOURCE_ID,
  toggleTermReportDataSource,
  toggleTermReportSection,
  updateTermReportCategoryTitle,
  updateTermReportSectionName,
  type FiveEducationChartStyle,
  type SubjectGradeDisplayMode,
  type TermReportConfigEdition,
  type TermReportConfigState,
  type TermReportDataSourceId,
} from '../../../shared/termReportConfig';

interface TermReportApplySheetProps {
  open: boolean;
  schoolId: string;
  schoolName: string;
  edition: TermReportConfigEdition;
  termName: string;
  scopeSummary: string;
  alreadyApplied?: boolean;
  onSubmitApplication: () => void;
  onClose: () => void;
}

const SUBJECT_MODE_OPTIONS: ReadonlyArray<{ value: SubjectGradeDisplayMode; label: string }> = [
  { value: 'score_only', label: '仅展示分数' },
  { value: 'detailed_report', label: '含学科明细报告' },
];

const FIVE_EDUCATION_STYLE_OPTIONS: ReadonlyArray<{ value: FiveEducationChartStyle; label: string }> = [
  { value: 'radar', label: '雷达图' },
  { value: 'nebula', label: '星云图' },
  { value: 'rays', label: '光芒图' },
];

type ConfigTabId = 'sections' | 'sources';

const CONFIG_TAB_ITEMS: ReadonlyArray<{ value: ConfigTabId; label: string }> = [
  { value: 'sections', label: '板块与顺序' },
  { value: 'sources', label: '数据输入源' },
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

const TermReportApplySheet: React.FC<TermReportApplySheetProps> = ({
  open,
  schoolId,
  schoolName,
  edition,
  termName,
  scopeSummary,
  alreadyApplied = false,
  onSubmitApplication,
  onClose,
}) => {
  const isPersonalEdition = edition === 'personal';
  const [step, setStep] = useState<'preview' | 'config'>('preview');
  const [configTab, setConfigTab] = useState<ConfigTabId>('sections');
  const [renameMode, setRenameMode] = useState(false);
  const renameSnapshotRef = useRef<TermReportConfigState | null>(null);
  const [renameTarget, setRenameTarget] = useState<RenameTarget | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const renameInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [scoresConfirmed, setScoresConfirmed] = useState(false);
  const [portalUrlCopied, setPortalUrlCopied] = useState(false);
  const [config, setConfig] = useState<TermReportConfigState>(() => readTermReportConfig(schoolId, edition));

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

  useEffect(() => {
    if (open) {
      const latest = readTermReportConfig(schoolId, edition);
      setConfig(latest);
      configRef.current = latest;
      setStep('preview');
      setConfigTab('sections');
      setRenameMode(false);
      renameSnapshotRef.current = null;
      setRenameTarget(null);
      setRenameDraft('');
      setConfirmOpen(false);
      setScoresConfirmed(false);
      setPortalUrlCopied(false);
      setDragging(null);
      draggingRef.current = null;
      dragOffsetYRef.current = 0;
      setDragOffsetY(0);
    }
  }, [open, schoolId, edition]);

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

  // FLIP 动画：每次换位后，让被挤开的兄弟元素平滑滑动到新位置，同时同步校正被拖元素的锚点防瞬移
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
        // 换位后被拖元素在文档流中的基准位置改变了，立即补偿 anchorTop，保持它紧贴手指正下方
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
      // 强制浏览器提交起始帧，再过渡回 0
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

  const persistConfig = (next: TermReportConfigState) => {
    const saved = saveTermReportConfig(schoolId, next, edition);
    configRef.current = saved;
    setConfig(saved);
  };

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

      // 靠近可滚动容器边缘时温和自动滚动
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

        // 仅与相邻的前一项 / 后一项中点比较，彻底杜绝抖动
        if (currentIndex > 0) {
          const prevId = orderedIds[currentIndex - 1];
          const prevEl = itemElementsRef.current.get(`category:${prevId}`);
          if (prevEl) {
            const prevRect = prevEl.getBoundingClientRect();
            if (draggedMidY < prevRect.top + prevRect.height / 2) {
              captureSiblingTops(orderedIds.map(id => `category:${id}`));
              persistConfig(reorderTermReportConfigCategories(configRef.current, session.id, prevId));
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
              persistConfig(reorderTermReportConfigCategories(configRef.current, session.id, nextId));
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
              persistConfig(reorderTermReportConfigSections(configRef.current, session.id, prevId));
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
              persistConfig(reorderTermReportConfigSections(configRef.current, session.id, nextId));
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
  }, [dragging, schoolId, edition]);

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
    if (isPersonalEdition && isSchoolOnlyTermReportDataSource(sourceId)) return;
    const result = toggleTermReportDataSource(config, sourceId, edition);
    persistConfig(result.next);
  };

  const handleToggleSection = (sectionId: string) => {
    const result = toggleTermReportSection(config, sectionId);
    persistConfig(result.next);
  };

  const handleSubjectDisplayModeChange = (mode: SubjectGradeDisplayMode) => {
    if (isPersonalEdition && mode === 'detailed_report') return;
    if (config.subjectDisplayMode === mode) return;
    const result = setTermReportSubjectDisplayMode(config, mode, edition);
    persistConfig(result.next);
  };

  const handleFiveEducationStyleChange = (style: FiveEducationChartStyle) => {
    if (isPersonalEdition && style !== 'radar') return;
    if (config.fiveEducationChartStyle === style) return;
    persistConfig(setTermReportFiveEducationChartStyle(config, style, edition));
  };

  const scoresEnabled = isTermReportDataSourceEnabled(config, SUBJECT_SCORES_DATA_SOURCE_ID);
  const groupedSections = groupTermReportModulesByCategory(config.sections, config.categoryOrder);

  const handleClose = () => {
    setStep('preview');
    setConfigTab('sections');
    setRenameMode(false);
    renameSnapshotRef.current = null;
    setRenameTarget(null);
    setRenameDraft('');
    setConfirmOpen(false);
    setScoresConfirmed(false);
    draggingRef.current = null;
    setDragging(null);
    setDragOffsetY(0);
    onClose();
  };

  const handleOpenConfirm = () => {
    setScoresConfirmed(false);
    setConfirmOpen(true);
  };

  const handleConfirmSubmit = () => {
    if (scoresEnabled && !scoresConfirmed) return;
    setConfirmOpen(false);
    setScoresConfirmed(false);
    onSubmitApplication();
  };

  const handleOpenConfig = () => {
    setConfigTab('sections');
    setRenameMode(false);
    renameSnapshotRef.current = null;
    setRenameTarget(null);
    setStep('config');
  };

  const handleConfigTabChange = (nextTab: ConfigTabId) => {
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
      persistConfig(renameSnapshotRef.current);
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
      persistConfig(updateTermReportCategoryTitle(config, renameTarget.id, trimmed));
    } else {
      persistConfig(updateTermReportSectionName(config, renameTarget.id, trimmed));
    }
    closeRenameSheet();
  };

  const closeConfirmSheet = () => {
    setConfirmOpen(false);
    setPortalUrlCopied(false);
  };

  const handleCopyPortalUrl = async () => {
    let copied = false;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(TEACHER_PC_PORTAL_URL);
        copied = true;
      } catch {
        // 浏览器剪贴板受限时使用下方降级方案
      }
    }
    if (!copied && typeof document !== 'undefined') {
      const textarea = document.createElement('textarea');
      textarea.value = TEACHER_PC_PORTAL_URL;
      textarea.setAttribute('readonly', 'true');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      textarea.style.pointerEvents = 'none';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        copied = document.execCommand('copy');
      } catch {
        copied = false;
      } finally {
        document.body.removeChild(textarea);
      }
    }
    setPortalUrlCopied(true);
  };

  const sheetTitle = step === 'config' ? '修改报告配置' : '申请生成期末报告';

  return (
    <>
    <MobileBottomSheet
      open={open}
      title={sheetTitle}
      size="tall"
      showHandle={false}
      footerDivider={false}
      contentInset="none"
      contentTone="plain"
      sheetClassName="tm-gold-sheet"
      header={<MobileSunlitSheetHeader title={sheetTitle} onClose={handleClose} />}
      onClose={handleClose}
      footer={step === 'config' ? (
        <button
          type="button"
          onClick={() => {
            setRenameMode(false);
            setRenameTarget(null);
            setStep('preview');
          }}
          className="inline-flex h-[var(--tm-sheet-action-height)] w-full items-center justify-center gap-1.5 rounded-[var(--tm-radius-control)] bg-[var(--tm-brand-primary)] px-4 text-[length:var(--tm-sheet-action-font-size)] font-semibold text-[var(--tm-brand-primary-foreground)] transition-colors active:bg-[var(--tm-brand-primary-pressed)]"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          <span>完成并返回预览</span>
        </button>
      ) : alreadyApplied ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-[var(--tm-radius-card)] bg-[var(--tm-status-positive-soft)] px-3.5 py-3 text-left"
        >
          <Clock
            size={16}
            className="mt-0.5 shrink-0 text-[var(--tm-status-positive-strong)]"
            aria-hidden="true"
          />
          <p className="text-[13px] font-medium leading-[19px] text-[var(--tm-status-positive-strong)]">
            申请已提交，处理当中，请稍候。会根据排队情况在 1–7 个工作日内完成数据生成。
          </p>
        </div>
      ) : (
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleOpenConfig}
            className="inline-flex h-[var(--tm-sheet-action-height)] shrink-0 items-center justify-center rounded-[var(--tm-radius-control)] bg-[var(--tm-gold-sheet-secondary-btn-bg,var(--tm-bg-surface-soft))] px-4 text-[length:var(--tm-sheet-action-font-size)] font-medium text-[var(--tm-text-primary)] transition-colors active:bg-[var(--tm-gold-sheet-secondary-btn-pressed-bg,var(--tm-bg-surface-muted))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
          >
            修改配置
          </button>
          <button
            type="button"
            onClick={handleOpenConfirm}
            className="inline-flex h-[var(--tm-sheet-action-height)] flex-1 items-center justify-center rounded-[var(--tm-radius-control)] bg-[var(--tm-brand-primary)] px-4 text-[length:var(--tm-sheet-action-font-size)] font-semibold text-[var(--tm-brand-primary-foreground)] transition-colors active:bg-[var(--tm-brand-primary-pressed)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
          >
            提交生成申请
          </button>
        </div>
      )}
    >
      <div className={step === 'config' ? 'tm-sunlit-card-tabs-wrap' : 'tm-gold-sheet-body pb-4'}>
        {step === 'preview' ? (
          <div className="space-y-4">
            {/* 上方：只读生成范围 */}
            <section className="rounded-[var(--tm-radius-card)] bg-[var(--tm-bg-surface)] p-4">
              <h4 className="text-[length:var(--tm-font-size-card-title)] font-semibold text-[var(--tm-text-primary)]">
                生成范围
              </h4>
              <dl className="mt-3 space-y-2 text-[length:var(--tm-font-size-body)]">
                <div className="flex items-center justify-between gap-3">
                  <dt className="shrink-0 text-[var(--tm-text-secondary)]">所属学期</dt>
                  <dd className="truncate font-semibold text-[var(--tm-text-primary)]">{termName}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="shrink-0 text-[var(--tm-text-secondary)]">覆盖范围</dt>
                  <dd className="truncate font-semibold text-[var(--tm-text-primary)]">{scopeSummary}</dd>
                </div>
              </dl>
            </section>

            {/* 下方：直接展示当前配置的报告实时预览 */}
            <section>
              <div className="mb-2.5 flex items-center justify-between gap-2 px-0.5">
                <h4 className="text-[length:var(--tm-font-size-card-title)] font-semibold text-[var(--tm-text-primary)]">
                  报告预览
                </h4>
              </div>
              <TermReportStandardPreview
                config={config}
                schoolName={schoolName}
                edition={edition}
                embedded
              />
            </section>
          </div>
        ) : (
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
                        !isPersonalEdition
                        && section.id === FIVE_EDUCATION_SECTION_ID
                        && section.enabled;
                      const isSectionDragging = dragging?.kind === 'section' && dragging.id === section.id;
                      const defaultSectionName = DEFAULT_SECTION_NAME_MAP.get(section.id) ?? section.name;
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

                                {showFiveEducationStyles && (
                                  <div className="mt-2 ml-9 flex items-center gap-2 rounded-[var(--tm-radius-control)] bg-[var(--tm-bg-surface-soft)] p-2">
                                    <span className="shrink-0 text-[12px] font-medium text-[var(--tm-text-secondary)]">
                                      样式：
                                    </span>
                                    <div className="flex flex-1 flex-wrap gap-1.5" role="radiogroup" aria-label="五育展示样式">
                                      {FIVE_EDUCATION_STYLE_OPTIONS.map(option => {
                                        const active = config.fiveEducationChartStyle === option.value;
                                        return (
                                          <button
                                            key={option.value}
                                            type="button"
                                            role="radio"
                                            aria-checked={active}
                                            onClick={() => handleFiveEducationStyleChange(option.value)}
                                            className={`rounded-full px-2.5 py-1 text-[12px] font-semibold transition-colors ${
                                              active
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
                    );
                  })}
                </div>
              ) : (
                <div className="divide-y divide-[var(--tm-border-subtle)]">
                  {config.dataSources.map(source => {
                    const schoolOnlyLocked = isPersonalEdition && isSchoolOnlyTermReportDataSource(source.id);
                    const isScoresRow = source.id === SUBJECT_SCORES_DATA_SOURCE_ID;
                    return (
                      <div key={source.id} className="py-3 first:pt-0.5 last:pb-0.5">
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[14px] font-semibold leading-5 text-[var(--tm-text-primary)]">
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
                            disabled={schoolOnlyLocked}
                            ariaLabel={`开关数据源 ${source.name}`}
                            onChange={() => handleToggleDataSource(source.id)}
                          />
                        </div>

                        {isScoresRow && scoresEnabled && (
                          <div className="mt-2.5 flex items-center gap-2 rounded-[var(--tm-radius-control)] bg-[var(--tm-bg-surface-soft)] p-2">
                            <span className="shrink-0 text-[12px] font-medium text-[var(--tm-text-secondary)]">
                              展示方式
                            </span>
                            <div className="flex flex-1 flex-wrap gap-1.5">
                              {SUBJECT_MODE_OPTIONS.map(option => {
                                const locked = isPersonalEdition && option.value === 'detailed_report';
                                const active = config.subjectDisplayMode === option.value && !locked;
                                return (
                                  <button
                                    key={option.value}
                                    type="button"
                                    disabled={locked}
                                    onClick={() => handleSubjectDisplayModeChange(option.value)}
                                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold transition-colors ${
                                      locked
                                        ? 'cursor-not-allowed bg-[var(--tm-bg-surface)] text-[var(--tm-text-disabled)]'
                                        : active
                                          ? 'bg-[var(--tm-brand-primary)] text-[var(--tm-brand-primary-foreground)]'
                                          : 'bg-[var(--tm-bg-surface)] text-[var(--tm-text-secondary)]'
                                    }`}
                                  >
                                    <span>{option.label}</span>
                                    {locked && (
                                      <span className="tm-school-edition-badge">学校版</span>
                                    )}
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
              )}
            </div>
          </div>
        )}
      </div>
    </MobileBottomSheet>

    {/* 重命名底部浮层（苹果精炼输入框，去黑框、去恢复默认、空名称禁止保存） */}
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

    {/* 提交前二次确认弹窗 */}
    <MobileBottomSheet
      open={confirmOpen}
      title="确认提交生成申请"
      size="content"
      showHandle={false}
      footerDivider={false}
      contentInset="none"
      sheetClassName="tm-gold-sheet"
      header={<MobileSunlitSheetHeader title="确认提交生成申请" onClose={closeConfirmSheet} />}
      onClose={closeConfirmSheet}
    >
      <div className="tm-gold-sheet-body pb-5">
        <p className="text-pretty text-[14px] font-medium leading-6 text-[var(--tm-text-secondary)]">
          每个学期仅支持生成一次期末报告，提交后将无法修改配置或重复提交。
        </p>

        {scoresEnabled && (
          <div className="mt-4 overflow-hidden rounded-[var(--tm-radius-card)] bg-[var(--tm-bg-surface-soft)]">
            <button
              type="button"
              role="checkbox"
              aria-checked={scoresConfirmed}
              onClick={() => setScoresConfirmed(prev => !prev)}
              className="flex w-full items-start gap-2.5 px-3.5 py-3 text-left transition-colors active:bg-[var(--tm-bg-surface-muted)]"
            >
              <span
                className={`mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] border transition-colors ${
                  scoresConfirmed
                    ? 'border-[var(--tm-brand-primary)] bg-[var(--tm-brand-primary)] text-[var(--tm-brand-primary-foreground)]'
                    : 'border-[var(--tm-border-control)] bg-white text-transparent'
                }`}
                aria-hidden="true"
              >
                <Check size={12} strokeWidth={3} />
              </span>
              <span className="text-[13px] font-medium leading-5 text-[var(--tm-text-primary)]">
                我已确认成绩已录入完毕（已开启成绩展示）
              </span>
            </button>

            <div className="border-t border-[var(--tm-border-hairline)] px-3.5 py-2.5 text-[12px] leading-5 text-[var(--tm-text-secondary)]">
              <p className="m-0">
                如需录入成绩，请用电脑登录后台，进入「数据中心 → 成绩录入/查看」操作：
              </p>
              <div className="mt-1.5 flex items-center justify-between gap-2 rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-bg-surface)] px-2.5 py-1.5">
                <span className="min-w-0 select-all truncate font-medium text-[var(--tm-text-primary)]">
                  {TEACHER_PC_PORTAL_URL}
                </span>
                <button
                  type="button"
                  onClick={handleCopyPortalUrl}
                  className="inline-flex shrink-0 items-center gap-1 rounded-[var(--tm-radius-pill)] px-2 py-0.5 text-[12px] font-semibold text-[var(--tm-text-primary)] transition-colors active:bg-[var(--tm-bg-surface-muted)]"
                >
                  {portalUrlCopied ? (
                    <>
                      <Check size={12} strokeWidth={2.5} aria-hidden="true" />
                      已复制
                    </>
                  ) : (
                    <>
                      <Copy size={12} strokeWidth={2.2} aria-hidden="true" />
                      复制网址
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="mt-5 flex items-center gap-2.5">
          <button
            type="button"
            onClick={closeConfirmSheet}
            className="inline-flex h-[var(--tm-sheet-action-height)] flex-1 items-center justify-center rounded-[var(--tm-radius-control)] bg-[var(--tm-gold-sheet-secondary-btn-bg,var(--tm-bg-surface-soft))] px-4 text-[length:var(--tm-sheet-action-font-size)] font-medium text-[var(--tm-text-primary)] transition-colors active:bg-[var(--tm-gold-sheet-secondary-btn-pressed-bg,var(--tm-bg-surface-muted))]"
          >
            取消
          </button>
          <button
            type="button"
            disabled={scoresEnabled && !scoresConfirmed}
            onClick={handleConfirmSubmit}
            className="inline-flex h-[var(--tm-sheet-action-height)] flex-1 items-center justify-center rounded-[var(--tm-radius-control)] bg-[var(--tm-brand-primary)] px-4 text-[length:var(--tm-sheet-action-font-size)] font-semibold text-[var(--tm-brand-primary-foreground)] transition-colors active:bg-[var(--tm-brand-primary-pressed)] disabled:cursor-not-allowed disabled:opacity-45"
          >
            确认提交
          </button>
        </div>
      </div>
    </MobileBottomSheet>
    </>
  );
};

export default TermReportApplySheet;
