import React from 'react';

interface EvaluationIndicatorCascadePickerProps {
  value: readonly [string, string, string];
  options: readonly [readonly string[], readonly string[], readonly string[]];
  onChange: (depth: number, value: string) => void;
  layout?: 'equal' | 'proportional';
}

const columnLabels = ['一级', '二级', '三级'] as const;

const EvaluationIndicatorCascadePicker: React.FC<EvaluationIndicatorCascadePickerProps> = ({
  value,
  options,
  onChange,
  layout = 'equal',
}) => {
  const isProportional = layout === 'proportional';

  return (
    <div
      data-cascade-layout={layout}
      className={`grid min-h-0 overflow-hidden border border-[var(--tm-evaluation-indicator-editor-border)] bg-[var(--tm-bg-surface)] ${
        isProportional
          ? 'h-full min-h-[280px] grid-cols-[84px_112px_1fr] rounded-[var(--tm-radius-card-compact)]'
          : 'h-[264px] grid-cols-3 rounded-[var(--tm-radius-control-compact)]'
      }`}
      aria-label="三级指标横向级联选择"
    >
      {columnLabels.map((label, depth) => (
        <div
          key={label}
          className={`flex min-h-0 min-w-0 flex-col ${depth < columnLabels.length - 1 ? 'border-r border-[var(--tm-evaluation-indicator-editor-border)]' : ''}`}
        >
          <div
            className={`flex shrink-0 items-center bg-[var(--tm-evaluation-indicator-editor-header-bg)] text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-tertiary)] ${
              isProportional ? 'h-8 justify-start px-2.5' : 'h-9 justify-center'
            }`}
          >
            {label}
          </div>
          <div
            role="listbox"
            aria-label={`选择${label}指标`}
            className={`min-h-0 flex-1 overflow-y-auto overscroll-contain no-scrollbar ${
              isProportional ? 'py-1' : 'space-y-1 p-1.5'
            }`}
          >
            {options[depth].length > 0 ? options[depth].map(option => {
              const selected = value[depth] === option;
              return (
                <button
                  key={option}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => onChange(depth, option)}
                  className={
                    isProportional
                      ? `relative flex min-h-[38px] w-full items-center px-2.5 py-2 text-left text-[length:var(--tm-font-size-compact)] leading-[1.35] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-evaluation-indicator-editor-focus-ring)] ${
                        selected
                          ? 'bg-[var(--tm-evaluation-indicator-editor-selected-bg)] font-semibold text-[var(--tm-evaluation-indicator-editor-selected-text)] before:absolute before:left-0 before:top-1/2 before:h-4 before:w-[2.5px] before:-translate-y-1/2 before:rounded-r-full before:bg-[var(--tm-brand-primary)]'
                          : 'bg-transparent font-medium text-[var(--tm-text-secondary)]'
                      }`
                      : `flex min-h-11 w-full items-center justify-center rounded-[var(--tm-radius-control-compact)] px-1.5 py-1 text-center text-[length:var(--tm-font-size-compact)] font-medium leading-5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-evaluation-indicator-editor-focus-ring)] ${selected
                        ? 'bg-[var(--tm-evaluation-indicator-editor-selected-bg)] text-[var(--tm-evaluation-indicator-editor-selected-text)]'
                        : 'bg-[var(--tm-bg-surface)] text-[var(--tm-text-secondary)] active:bg-[var(--tm-evaluation-indicator-editor-active-bg)]'
                      }`
                  }
                >
                  <span className={isProportional ? 'min-w-0 break-words' : 'line-clamp-2 break-words'}>{option}</span>
                </button>
              );
            }) : (
              <div className="flex min-h-[38px] items-center justify-center text-[length:var(--tm-font-size-meta)] text-[var(--tm-text-disabled)]" aria-hidden="true">—</div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};

export default EvaluationIndicatorCascadePicker;
