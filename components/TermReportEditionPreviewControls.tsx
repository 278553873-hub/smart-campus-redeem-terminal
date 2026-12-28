import React, { useEffect, useState } from 'react';
import PreviewSegmentTrack from './PreviewSegmentTrack';
import {
  TERM_REPORT_EDITION_PREVIEW_COMMAND_EVENT,
  TERM_REPORT_EDITION_PREVIEW_STATE_EVENT,
  TERM_REPORT_ME_PREVIEW_COMMAND_EVENT,
  type PersonalRecordThresholdMode,
  type TermReportEditionPreviewMode,
} from '../shared/termReportApplicationStore';

const EDITION_OPTIONS: ReadonlyArray<{ value: TermReportEditionPreviewMode; label: string }> = [
  { value: 'school', label: '学校版' },
  { value: 'personal', label: '个人版' },
];

const THRESHOLD_OPTIONS: ReadonlyArray<{ value: PersonalRecordThresholdMode; label: string }> = [
  { value: 'auto', label: '真实值' },
  { value: 'insufficient', label: '人均≤2' },
  { value: 'sufficient', label: '人均>2' },
];

const VALID_EDITIONS: ReadonlySet<TermReportEditionPreviewMode> = new Set(['school', 'personal']);

/** 教师手机端「期末报告」页右侧预览控件：一键切换 学校版 / 个人版，个人版下支持切换人均记录门槛态。 */
const TermReportEditionPreviewControls: React.FC = () => {
  const [edition, setEdition] = useState<TermReportEditionPreviewMode>('school');
  const [thresholdMode, setThresholdMode] = useState<PersonalRecordThresholdMode>('auto');

  useEffect(() => {
    const handleStateSync = (event: Event) => {
      const detail = (event as CustomEvent<{
        edition?: TermReportEditionPreviewMode;
        thresholdMode?: PersonalRecordThresholdMode;
      }>).detail;
      if (detail?.edition && VALID_EDITIONS.has(detail.edition)) {
        setEdition(detail.edition);
      }
      if (detail?.thresholdMode) {
        setThresholdMode(detail.thresholdMode);
      }
    };
    window.addEventListener(TERM_REPORT_EDITION_PREVIEW_STATE_EVENT, handleStateSync);
    window.dispatchEvent(new CustomEvent(TERM_REPORT_EDITION_PREVIEW_COMMAND_EVENT, { detail: 'sync' }));
    return () => window.removeEventListener(TERM_REPORT_EDITION_PREVIEW_STATE_EVENT, handleStateSync);
  }, []);

  const handleSelectEdition = (next: TermReportEditionPreviewMode) => {
    setEdition(next);
    window.dispatchEvent(new CustomEvent(TERM_REPORT_EDITION_PREVIEW_COMMAND_EVENT, { detail: next }));
  };

  const handleSelectThreshold = (mode: PersonalRecordThresholdMode) => {
    setThresholdMode(mode);
    window.dispatchEvent(new CustomEvent(TERM_REPORT_ME_PREVIEW_COMMAND_EVENT, {
      detail: { type: 'threshold', mode },
    }));
  };

  return (
    <section
      className="w-full rounded-2xl border border-slate-200/80 bg-white/90 p-2.5 shadow-[0_12px_40px_-18px_rgba(15,23,42,0.45)] backdrop-blur-xl"
      aria-label="期末报告版本预览"
    >
      <span className="mb-1.5 block pl-1 text-[11px] font-bold text-slate-500">期末报告版本</span>
      <PreviewSegmentTrack
        index={EDITION_OPTIONS.findIndex(option => option.value === edition)}
        count={EDITION_OPTIONS.length}
        gap={0}
        className="grid grid-cols-2 rounded-lg bg-slate-100 p-1"
        role="radiogroup"
        aria-label="切换期末报告个人版或学校版预览"
      >
        {EDITION_OPTIONS.map(option => {
          const selected = option.value === edition;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => handleSelectEdition(option.value)}
              className={`min-h-9 min-w-0 whitespace-nowrap rounded-md px-2 text-[11px] font-semibold leading-tight transition-[background-color,color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-1 ${
                selected ? 'text-rose-700' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </PreviewSegmentTrack>

      {edition === 'personal' && (
        <div className="mt-2.5 border-t border-slate-200/70 pt-2">
          <span className="mb-1.5 block pl-1 text-[11px] font-bold text-slate-500">个人版人均记录</span>
          <PreviewSegmentTrack
            index={THRESHOLD_OPTIONS.findIndex(option => option.value === thresholdMode)}
            count={THRESHOLD_OPTIONS.length}
            gap={0}
            className="grid grid-cols-3 rounded-lg bg-slate-100 p-1"
            role="radiogroup"
            aria-label="切换个人版班级人均成长记录预览态"
          >
            {THRESHOLD_OPTIONS.map(option => {
              const selected = option.value === thresholdMode;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => handleSelectThreshold(option.value)}
                  className={`min-h-8 min-w-0 whitespace-nowrap rounded-md px-1 text-[11px] font-semibold leading-tight transition-[background-color,color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-1 ${
                    selected ? 'text-rose-700' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </PreviewSegmentTrack>
        </div>
      )}
    </section>
  );
};

export default TermReportEditionPreviewControls;
