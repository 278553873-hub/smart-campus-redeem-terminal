import React, { useEffect, useState } from 'react';
import PreviewSegmentTrack from './PreviewSegmentTrack';
import {
  TERM_REPORT_TRACKING_PREVIEW_COMMAND_EVENT,
  TERM_REPORT_TRACKING_PREVIEW_STATE_EVENT,
  type TermReportTrackingPreviewMode,
} from '../shared/termReportApplicationStore';

const TRACKING_PREVIEW_OPTIONS: ReadonlyArray<{ value: TermReportTrackingPreviewMode; label: string }> = [
  { value: 'not_generated', label: '未生成' },
  { value: 'generated', label: '已生成' },
];

const VALID_MODES: ReadonlySet<TermReportTrackingPreviewMode> = new Set([
  'not_generated',
  'generated',
]);

/** 教师手机端「期末报告管理」右侧预览控件：一键切换 未生成 / 已生成 两种状态。 */
const TermReportTrackingPreviewControls: React.FC = () => {
  const [mode, setMode] = useState<TermReportTrackingPreviewMode>('generated');

  useEffect(() => {
    const handleStateSync = (event: Event) => {
      const detail = (event as CustomEvent<{ mode?: TermReportTrackingPreviewMode }>).detail;
      if (detail?.mode && VALID_MODES.has(detail.mode)) {
        setMode(detail.mode);
      }
    };
    window.addEventListener(TERM_REPORT_TRACKING_PREVIEW_STATE_EVENT, handleStateSync);
    window.dispatchEvent(new CustomEvent(TERM_REPORT_TRACKING_PREVIEW_COMMAND_EVENT, { detail: 'sync' }));
    return () => window.removeEventListener(TERM_REPORT_TRACKING_PREVIEW_STATE_EVENT, handleStateSync);
  }, []);

  const handleSelect = (next: TermReportTrackingPreviewMode) => {
    setMode(next);
    window.dispatchEvent(new CustomEvent(TERM_REPORT_TRACKING_PREVIEW_COMMAND_EVENT, { detail: next }));
  };

  return (
    <section
      className="w-full rounded-2xl border border-slate-200/80 bg-white/90 p-2.5 shadow-[0_12px_40px_-18px_rgba(15,23,42,0.45)] backdrop-blur-xl"
      aria-label="期末报告管理状态预览"
    >
      <span className="mb-1.5 block pl-1 text-[11px] font-bold text-slate-500">期末报告</span>
      <PreviewSegmentTrack
        index={TRACKING_PREVIEW_OPTIONS.findIndex(option => option.value === mode)}
        count={TRACKING_PREVIEW_OPTIONS.length}
        gap={0}
        className="grid grid-cols-2 rounded-lg bg-slate-100 p-1"
        role="radiogroup"
        aria-label="切换期末报告管理未生成或已生成状态"
      >
        {TRACKING_PREVIEW_OPTIONS.map(option => {
          const selected = option.value === mode;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => handleSelect(option.value)}
              className={`min-h-9 min-w-0 whitespace-nowrap rounded-md px-2 text-[11px] font-semibold leading-tight transition-[background-color,color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-1 ${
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

export default TermReportTrackingPreviewControls;
