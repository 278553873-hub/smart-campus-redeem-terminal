import React, { useMemo } from 'react';
import { Check, Minus } from 'lucide-react';
import { inferEducationStage } from '../../domain/classInfo';
import type { ClassInfo } from '../../types';

export interface MobileClassCascadeGroup {
  gradeLabel: string;
  displayLabel?: string;
  classes: ClassInfo[];
}

interface MobileClassCascadePickerBaseProps {
  groups: MobileClassCascadeGroup[];
  activeGrade: string;
  onActiveGradeChange: (grade: string) => void;
  getClassMeta?: (classInfo: ClassInfo) => React.ReactNode;
  getClassLabel?: (classInfo: ClassInfo) => string;
  showEducationStagePrefix?: boolean;
  ariaLabel?: string;
}

interface MobileClassCascadeMultipleProps extends MobileClassCascadePickerBaseProps {
  selectionMode?: 'multiple';
  selectedClassIds: ReadonlySet<string>;
  onToggleClass: (classId: string) => void;
  onToggleGrade?: (classIds: string[]) => void;
  showAllClassesOption?: boolean;
  allClassesGroupValue?: string;
  allClassesLabel?: string;
  allClassesSelected?: boolean;
  allClassesMixed?: boolean;
  onToggleAllClasses?: () => void;
}

interface MobileClassCascadeSingleProps extends MobileClassCascadePickerBaseProps {
  selectionMode: 'single';
  selectedClassId: string;
  onSelectClass: (classId: string) => void;
}

export type MobileClassCascadePickerProps = MobileClassCascadeMultipleProps | MobileClassCascadeSingleProps;

const optionFocusClass = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)]';
const educationStagePrefix: Record<ReturnType<typeof inferEducationStage>, string> = {
  kindergarten: '',
  primary: '小',
  middle: '初',
  high: '高',
};
const classSelectionOptionClass = (selected: boolean) => selected
  ? 'font-medium text-[var(--tm-text-primary)]'
  : 'font-medium text-[var(--tm-text-secondary)]';

const MobileClassCascadePicker: React.FC<MobileClassCascadePickerProps> = props => {
  const {
    groups,
    activeGrade,
    onActiveGradeChange,
    getClassMeta,
    getClassLabel = classInfo => classInfo.name,
    showEducationStagePrefix = false,
    ariaLabel = '班级级联选择',
  } = props;
  const singleSelection = props.selectionMode === 'single';
  const multipleProps = props.selectionMode === 'single' ? null : props;
  const selectedClassIds = singleSelection
    ? new Set([props.selectedClassId])
    : props.selectedClassIds;
  const activeGroup = useMemo(
    () => groups.find(group => group.gradeLabel === activeGrade) ?? groups[0],
    [activeGrade, groups],
  );
  const activeClasses = activeGroup?.classes ?? [];
  const isAllClassesGroup = multipleProps?.allClassesGroupValue !== undefined
    && activeGroup?.gradeLabel === multipleProps.allClassesGroupValue;
  const activeSelectedCount = activeClasses.filter(classInfo => selectedClassIds.has(classInfo.id)).length;
  const allActiveClassesSelected = activeClasses.length > 0 && activeSelectedCount === activeClasses.length;
  const hasActiveClassSelected = activeSelectedCount > 0;
  const getDisplayClassLabel = (classInfo: ClassInfo) => {
    const label = getClassLabel(classInfo);
    if (!showEducationStagePrefix) return label;
    const prefix = educationStagePrefix[inferEducationStage(classInfo)];
    return label.startsWith(prefix) ? label : `${prefix}${label}`;
  };

  const renderSelectionMark = (selected: boolean, mixed = false) => singleSelection ? (
    <span
      aria-hidden="true"
      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${selected
        ? 'border-[var(--tm-brand-primary)]'
        : 'border-[var(--tm-border-subtle)]'}`}
    >
      {selected && <span className="h-2.5 w-2.5 rounded-full bg-[var(--tm-brand-primary)]" />}
    </span>
  ) : (
    <span
      aria-hidden="true"
      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] border ${selected || mixed
        ? 'border-[var(--tm-brand-primary)] bg-[var(--tm-brand-primary)] text-[var(--tm-brand-primary-foreground)]'
        : 'border-[var(--tm-border-subtle)] bg-[var(--tm-bg-surface)]'}`}
    >
      {selected ? <Check className="h-3 w-3" strokeWidth={3} /> : mixed ? <Minus className="h-3 w-3" strokeWidth={3} /> : null}
    </span>
  );

  return (
    <div className="grid h-full min-h-0 grid-cols-[110px_1fr]" aria-label={ariaLabel}>
      <div className="min-h-0 overflow-y-auto overscroll-contain bg-[var(--tm-bg-surface-muted)] py-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="左侧先选年级">
        {groups.map(group => {
          const active = activeGroup?.gradeLabel === group.gradeLabel;
          return (
            <button
              key={group.gradeLabel}
              type="button"
              onClick={() => onActiveGradeChange(group.gradeLabel)}
              aria-pressed={active}
              className={`relative flex h-[var(--tm-choice-pill-touch-height)] w-full items-center justify-start px-3 text-left text-[length:var(--tm-font-size-body)] font-medium ${optionFocusClass} ${active
                ? 'bg-[var(--tm-bg-surface)] text-[var(--tm-brand-primary-strong)] before:absolute before:left-0 before:top-1/2 before:h-5 before:w-0.5 before:-translate-y-1/2 before:bg-[var(--tm-brand-primary)]'
                : 'text-[var(--tm-text-secondary)]'}`}
            >
              <span className="min-w-0 truncate">{group.displayLabel ?? group.gradeLabel}</span>
            </button>
          );
        })}
      </div>

      <div className="flex min-h-0 min-w-0 flex-col bg-[var(--tm-bg-surface)] px-4" aria-label="右侧再选该年级下的班级">
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div className="pb-1">
          {activeClasses.length === 0 && !isAllClassesGroup && (
            <div className="flex items-center justify-center py-16 text-center text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-tertiary)]">暂无可选班级</div>
          )}
          {!singleSelection && props.onToggleGrade && activeGroup && activeClasses.length > 0 && (
            <button
              type="button"
              role="checkbox"
              aria-checked={allActiveClassesSelected ? true : hasActiveClassSelected ? 'mixed' : false}
              onClick={() => props.onToggleGrade?.(activeClasses.map(classInfo => classInfo.id))}
              className={`flex min-h-[48px] w-full items-center gap-3 px-2 text-left text-[length:var(--tm-font-size-body)] ${optionFocusClass} ${classSelectionOptionClass(allActiveClassesSelected)}`}
            >
              <span className="min-w-0 flex-1 truncate">全选</span>
              {renderSelectionMark(allActiveClassesSelected, hasActiveClassSelected && !allActiveClassesSelected)}
            </button>
          )}
          {multipleProps?.showAllClassesOption && (isAllClassesGroup || (!props.onToggleGrade && activeClasses.length > 0)) && (
            <button
              type="button"
              role="checkbox"
              aria-checked={multipleProps.allClassesSelected ? true : multipleProps.allClassesMixed ? 'mixed' : false}
              onClick={multipleProps.onToggleAllClasses}
              className={`flex min-h-[48px] w-full items-center gap-3 px-2 text-left text-[length:var(--tm-font-size-body)] ${optionFocusClass} ${classSelectionOptionClass(Boolean(multipleProps.allClassesSelected))}`}
            >
              <span className="min-w-0 flex-1 truncate">{multipleProps.allClassesLabel ?? '全部班级'}</span>
              {renderSelectionMark(Boolean(multipleProps.allClassesSelected), Boolean(multipleProps.allClassesMixed))}
            </button>
          )}

          {activeClasses.map(classInfo => {
            const selected = selectedClassIds.has(classInfo.id);
            const meta = getClassMeta?.(classInfo);
            const classLabel = getDisplayClassLabel(classInfo);
            return (
              <button
                key={classInfo.id}
                type="button"
                onClick={() => singleSelection ? props.onSelectClass(classInfo.id) : props.onToggleClass(classInfo.id)}
                aria-pressed={selected}
                aria-label={`${selected && !singleSelection ? '取消选择' : '选择'}${classLabel}`}
              className={`flex min-h-[48px] w-full items-center gap-3 px-2 text-left text-[length:var(--tm-font-size-body)] ${optionFocusClass} ${classSelectionOptionClass(selected)}`}
              >
                <span className="min-w-0 flex-1 truncate">{classLabel}</span>
                {meta != null && <span className="shrink-0 text-[length:var(--tm-font-size-meta)] font-medium tabular-nums text-[var(--tm-text-tertiary)]">{meta}</span>}
                {renderSelectionMark(selected)}
              </button>
            );
          })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default MobileClassCascadePicker;
