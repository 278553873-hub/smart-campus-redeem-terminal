import React, { useEffect, useState } from 'react';
import PreviewSegmentTrack from './PreviewSegmentTrack';
import {
  readTermReportApplyEnabled,
  TERM_REPORT_ME_PREVIEW_COMMAND_EVENT,
  TERM_REPORT_ME_PREVIEW_STATE_EVENT,
  type PersonalRecordThresholdMode,
  type TermReportMePreviewStatus,
} from '../shared/termReportApplicationStore';

const PREVIEW_OPTIONS: ReadonlyArray<{ value: TermReportMePreviewStatus; label: string }> = [
  { value: 'closed', label: '未开放' },
  { value: 'open', label: '可申请' },
  { value: 'applied', label: '已申请' },
];

const VALID_PREVIEW_STATUSES: ReadonlySet<TermReportMePreviewStatus> = new Set([
  'closed',
  'open',
  'applied',
]);

const THRESHOLD_OPTIONS: ReadonlyArray<{ value: PersonalRecordThresholdMode; label: string }> = [
  { value: 'auto', label: '真实值' },
  { value: 'insufficient', label: '人均≤2' },
  { value: 'sufficient', label: '人均>2' },
];

/** 教师手机端「我的」页右侧预览控件：一键在未开放 / 可申请 / 已申请三态间切换，个人版下支持切换人均记录门槛态。 */
const TermReportMePreviewControls: React.FC = () => {
  const [status, setStatus] = useState<TermReportMePreviewStatus>(() => (
    readTermReportApplyEnabled() ? 'open' : 'closed'
  ));
  const [isPersonal, setIsPersonal] = useState(false);
  const [thresholdMode, setThresholdMode] = useState<PersonalRecordThresholdMode>('auto');

  useEffect(() => {
    const handleStateSync = (event: Event) => {
      const detail = (event as CustomEvent<
        TermReportMePreviewStatus | {
          status?: TermReportMePreviewStatus;
          isPersonal?: boolean;
          thresholdMode?: PersonalRecordThresholdMode;
        }
      >).detail;
      if (typeof detail === 'string' && VALID_PREVIEW_STATUSES.has(detail)) {
        setStatus(detail);
        return;
      }
      if (detail && typeof detail === 'object') {
        if (detail.status && VALID_PREVIEW_STATUSES.has(detail.status)) {
          setStatus(detail.status);
        }
        if (typeof detail.isPersonal === 'boolean') {
          setIsPersonal(detail.isPersonal);
        }
        if (detail.thresholdMode) {
          setThresholdMode(detail.thresholdMode);
        }
      }
    };
    window.addEventListener(TERM_REPORT_ME_PREVIEW_STATE_EVENT, handleStateSync);
    // 挂载后向教师端请求同步当前真实状态
    window.dispatchEvent(new CustomEvent(TERM_REPORT_ME_PREVIEW_COMMAND_EVENT, { detail: 'sync' }));
    return () => window.removeEventListener(TERM_REPORT_ME_PREVIEW_STATE_EVENT, handleStateSync);
  }, []);

  const handleSelect = (next: TermReportMePreviewStatus) => {
    setStatus(next);
    window.dispatchEvent(new CustomEvent(TERM_REPORT_ME_PREVIEW_COMMAND_EVENT, { detail: next }));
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
      aria-label="期末报告状态预览"
    >
      <span className="mb-1.5 block pl-1 text-[11px] font-bold text-slate-500">期末报告状态</span>
      <PreviewSegmentTrack
        index={PREVIEW_OPTIONS.findIndex(option => option.value === status)}
        count={PREVIEW_OPTIONS.length}
        gap={0}
        className="grid grid-cols-3 rounded-lg bg-slate-100 p-1"
        role="radiogroup"
        aria-label="切换期末报告预览状态"
      >
        {PREVIEW_OPTIONS.map(option => {
          const selected = option.value === status;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => handleSelect(option.value)}
              className={`min-h-9 min-w-0 whitespace-nowrap rounded-md px-1 text-[11px] font-semibold leading-tight transition-[background-color,color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-1 ${
                selected ? 'text-rose-700' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </PreviewSegmentTrack>

      {isPersonal && (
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

export default TermReportMePreviewControls;
