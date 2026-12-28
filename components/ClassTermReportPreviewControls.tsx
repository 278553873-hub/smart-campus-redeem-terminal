import React, { useEffect, useState } from 'react';
import PreviewSegmentTrack from './PreviewSegmentTrack';
import {
  CLASS_TERM_REPORT_PREVIEW_COMMAND_EVENT,
  CLASS_TERM_REPORT_PREVIEW_STATE_EVENT,
  type ClassTermReportPreviewMode,
} from '../shared/termReportApplicationStore';

const CLASS_PREVIEW_OPTIONS: ReadonlyArray<{ value: ClassTermReportPreviewMode; label: string }> = [
  { value: 'has_pending', label: '有需要确认的报告' },
  { value: 'no_pending', label: '无需要确认的报告' },
];

const VALID_MODES: ReadonlySet<ClassTermReportPreviewMode> = new Set([
  'has_pending',
  'no_pending',
]);

/** 教师手机端「班级学生列表页」右侧预览控件：一键切换 有需要确认的报告 / 无需要确认的报告 两种状态。 */
const ClassTermReportPreviewControls: React.FC = () => {
  const [mode, setMode] = useState<ClassTermReportPreviewMode>('has_pending');

  useEffect(() => {
    const handleStateSync = (event: Event) => {
      const detail = (event as CustomEvent<{ mode?: ClassTermReportPreviewMode }>).detail;
      if (detail?.mode && VALID_MODES.has(detail.mode)) {
        setMode(detail.mode);
      }
    };
    window.addEventListener(CLASS_TERM_REPORT_PREVIEW_STATE_EVENT, handleStateSync);
    window.dispatchEvent(new CustomEvent(CLASS_TERM_REPORT_PREVIEW_COMMAND_EVENT, { detail: 'sync' }));
    return () => window.removeEventListener(CLASS_TERM_REPORT_PREVIEW_STATE_EVENT, handleStateSync);
  }, []);

  const handleSelect = (next: ClassTermReportPreviewMode) => {
    setMode(next);
    window.dispatchEvent(new CustomEvent(CLASS_TERM_REPORT_PREVIEW_COMMAND_EVENT, { detail: next }));
  };

  return (
    <section
      className="w-full rounded-2xl border border-slate-200/80 bg-white/90 p-2.5 shadow-[0_12px_40px_-18px_rgba(15,23,42,0.45)] backdrop-blur-xl"
      aria-label="班级期末报告状态预览"
    >
      <span className="mb-1.5 block pl-1 text-[11px] font-bold text-slate-500">期末报告</span>
      <PreviewSegmentTrack
        index={CLASS_PREVIEW_OPTIONS.findIndex(option => option.value === mode)}
        count={CLASS_PREVIEW_OPTIONS.length}
        gap={0}
        className="grid grid-cols-2 rounded-lg bg-slate-100 p-1"
        role="radiogroup"
        aria-label="切换班级学生列表页期末报告待确认状态"
      >
        {CLASS_PREVIEW_OPTIONS.map(option => {
          const selected = option.value === mode;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => handleSelect(option.value)}
              className={`min-h-9 min-w-0 rounded-md px-1.5 py-1 text-[11px] font-semibold leading-snug transition-[background-color,color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-1 ${
                selected ? 'text-rose-700' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </PreviewSegmentTrack>
    </section>
  );
};

export default ClassTermReportPreviewControls;
