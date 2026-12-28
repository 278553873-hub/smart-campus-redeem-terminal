import React, { useEffect, useState } from 'react';
import PreviewSegmentTrack from './PreviewSegmentTrack';
import {
  SCHOOL_TERM_REPORT_STATS_PREVIEW_COMMAND_EVENT,
  SCHOOL_TERM_REPORT_STATS_PREVIEW_STATE_EVENT,
  type SchoolTermReportStatsPreviewMode,
} from '../shared/termReportApplicationStore';

const STATS_PREVIEW_OPTIONS: ReadonlyArray<{ value: SchoolTermReportStatsPreviewMode; label: string }> = [
  { value: 'has-data', label: '有数据' },
  { value: 'empty', label: '无数据' },
];

const VALID_MODES: ReadonlySet<SchoolTermReportStatsPreviewMode> = new Set(['has-data', 'empty']);

/** 教师手机端「期末报告 → 数据统计」右侧预览控件：一键预览有数据 / 无数据两种状态。 */
const TermReportStatsPreviewControls: React.FC = () => {
  const [mode, setMode] = useState<SchoolTermReportStatsPreviewMode>('has-data');

  useEffect(() => {
    const handleStateSync = (event: Event) => {
      const detail = (event as CustomEvent<{ mode?: SchoolTermReportStatsPreviewMode }>).detail;
      if (detail?.mode && VALID_MODES.has(detail.mode)) {
        setMode(detail.mode);
      }
    };
    window.addEventListener(SCHOOL_TERM_REPORT_STATS_PREVIEW_STATE_EVENT, handleStateSync);
    window.dispatchEvent(new CustomEvent(SCHOOL_TERM_REPORT_STATS_PREVIEW_COMMAND_EVENT, { detail: 'sync' }));
    return () => window.removeEventListener(SCHOOL_TERM_REPORT_STATS_PREVIEW_STATE_EVENT, handleStateSync);
  }, []);

  const handleSelect = (next: SchoolTermReportStatsPreviewMode) => {
    setMode(next);
    window.dispatchEvent(new CustomEvent(SCHOOL_TERM_REPORT_STATS_PREVIEW_COMMAND_EVENT, { detail: next }));
  };

  return (
    <section
      className="w-full rounded-2xl border border-slate-200/80 bg-white/90 p-2.5 shadow-[0_12px_40px_-18px_rgba(15,23,42,0.45)] backdrop-blur-xl"
      aria-label="数据统计状态预览"
    >
      <span className="mb-1.5 block pl-1 text-[11px] font-bold text-slate-500">数据统计预览</span>
      <PreviewSegmentTrack
        index={STATS_PREVIEW_OPTIONS.findIndex(option => option.value === mode)}
        count={STATS_PREVIEW_OPTIONS.length}
        gap={0}
        className="grid grid-cols-2 rounded-lg bg-slate-100 p-1"
        role="radiogroup"
        aria-label="切换期末报告数据统计有数据或无数据预览"
      >
        {STATS_PREVIEW_OPTIONS.map(option => {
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

export default TermReportStatsPreviewControls;
