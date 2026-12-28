import React, { useEffect, useState } from 'react';
import { Layers, Users } from 'lucide-react';
import {
  getTermReportVersionPreviewSnapshot,
  setTermReportVersionMode,
  setTermReportViewerRole,
  subscribeTermReportVersionPreview,
  type TermReportVersionMode,
  type TermReportViewerRole,
} from '../shared/termReportVersionPreviewStore';
import { resetTermReportNebulaOverride } from '../shared/termReportNebulaPreviewStore';

const VERSION_OPTIONS: ReadonlyArray<{
  value: TermReportVersionMode;
  label: string;
}> = [
  { value: 'standard', label: '普通版' },
  { value: 'chuanda', label: '川大附小定制版' },
  { value: 'caotang', label: '草堂小学定制版' },
];

const ROLE_OPTIONS: ReadonlyArray<{
  value: TermReportViewerRole;
  label: string;
}> = [
  { value: 'teacher', label: '教师端' },
  { value: 'parent', label: '家长端' },
];

/**
 * 学生学期报告右侧外置预览控制组（不影响手机端真实界面）：
 * 1. 上卡：报告版本切换（普通版 / 川大附小定制版 / 草堂小学定制版）
 * 2. 下卡：查看端切换（教师端 / 家长端）
 */
const TermReportVersionPreviewControls: React.FC = () => {
  const [snapshot, setSnapshot] = useState(getTermReportVersionPreviewSnapshot);

  useEffect(() => {
    return subscribeTermReportVersionPreview(() => {
      setSnapshot(getTermReportVersionPreviewSnapshot());
    });
  }, []);

  if (!snapshot.active) return null;

  return (
    <>
      <section
        className="w-full shrink-0 self-start rounded-2xl border border-slate-200/85 bg-white/95 p-2.5 shadow-[0_12px_40px_-18px_rgba(15,23,42,0.45)] backdrop-blur-xl max-[900px]:hidden"
        aria-label="学期报告版本切换预览"
      >
        <div className="flex items-center gap-1 pb-2">
          <Layers className="h-3.5 w-3.5 shrink-0 text-slate-600" aria-hidden="true" />
          <h2 className="m-0 truncate text-[12px] font-bold text-slate-800">报告版本切换</h2>
        </div>

        <div
          className="flex flex-col gap-1 rounded-lg bg-slate-100 p-1"
          role="tablist"
          aria-label="切换普通版、川大附小定制版或草堂小学定制版学期报告"
        >
          {VERSION_OPTIONS.map(option => {
            const isSelected = snapshot.version === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => {
                  if (snapshot.version !== option.value) {
                    resetTermReportNebulaOverride();
                  }
                  setTermReportVersionMode(option.value);
                }}
                className={`min-h-[30px] w-full rounded-md px-2.5 py-1 text-left text-[11px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-400 ${
                  isSelected
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </section>

      <section
        className="w-full shrink-0 self-start rounded-2xl border border-slate-200/85 bg-white/95 p-2.5 shadow-[0_12px_40px_-18px_rgba(15,23,42,0.45)] backdrop-blur-xl max-[900px]:hidden"
        aria-label="学期报告查看端切换预览"
      >
        <div className="flex items-center gap-1 pb-2">
          <Users className="h-3.5 w-3.5 shrink-0 text-slate-600" aria-hidden="true" />
          <h2 className="m-0 truncate text-[12px] font-bold text-slate-800">查看端切换</h2>
        </div>

        <div
          className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1"
          role="tablist"
          aria-label="切换教师端或家长端视角"
        >
          {ROLE_OPTIONS.map(option => {
            const isSelected = snapshot.role === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setTermReportViewerRole(option.value)}
                className={`min-h-[30px] rounded-md px-2 py-1 text-[11px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-400 ${
                  isSelected
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </section>
    </>
  );
};

export default TermReportVersionPreviewControls;
