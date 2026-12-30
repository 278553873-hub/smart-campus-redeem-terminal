import React from 'react';
import type { ClassReportCoverageTagPreviewMode } from '../shared/classReportOutline';

export default function ClassReportCoverageTagPreviewControls({
  value,
  onChange,
}: {
  value: ClassReportCoverageTagPreviewMode;
  onChange: (mode: ClassReportCoverageTagPreviewMode) => void;
}) {
  return (
    <section aria-label="学生覆盖标签预览">
      <h3 className="mb-1.5 pl-1 text-[11px] font-bold text-slate-500">学生覆盖标签</h3>
      <div role="tablist" aria-label="学生覆盖标签显示状态" className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
        {([
          ['with-tags', '有标签'],
          ['without-tags', '无标签'],
        ] as const).map(([mode, label]) => {
          const active = value === mode;
          return (
            <button
              key={mode}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(mode)}
              className={`min-h-8 rounded-md px-2 text-[12px] font-semibold transition-colors ${
                active
                  ? 'bg-white text-slate-800 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>
    </section>
  );
}
