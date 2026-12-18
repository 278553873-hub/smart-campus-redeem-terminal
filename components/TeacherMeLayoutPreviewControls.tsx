import React from 'react';
import PreviewSegmentTrack from './PreviewSegmentTrack';
import type {
  TeacherMeCoreLayoutMode,
  TeacherMeRolePreviewMode,
} from '../mobile-app/components/me/TeacherMeTools';

export type { TeacherMeCoreLayoutMode, TeacherMeRolePreviewMode };

const LAYOUT_OPTIONS: ReadonlyArray<{ value: TeacherMeCoreLayoutMode; label: string }> = [
  { value: 'split', label: '独立助理' },
  { value: 'unified', label: '合并四列' },
  { value: 'adaptive', label: '自适应' },
];

const ROLE_OPTIONS: ReadonlyArray<{ value: TeacherMeRolePreviewMode; label: string }> = [
  { value: 'account', label: '跟随账号' },
  { value: 'leader-both', label: '领导·双评' },
  { value: 'leader-student', label: '领导·仅学评' },
  { value: 'leader-class', label: '领导·仅班评' },
  { value: 'headteacher', label: '班主任' },
  { value: 'subject-teacher', label: '任课老师' },
];

const LAYOUT_DESCRIPTIONS: Record<TeacherMeCoreLayoutMode, string> = {
  split: 'AI 助理独立半宽双卡，报表区固定四列左对齐。',
  unified: '助理与报表合并一行四列，期末报告固定第二行。',
  adaptive: '按实际数量自适应形态：单助理变专属横幅，报表按 1/2/3 项满排零空洞。',
};

interface TeacherMeLayoutPreviewControlsProps {
  layoutMode: TeacherMeCoreLayoutMode;
  onLayoutModeChange: (next: TeacherMeCoreLayoutMode) => void;
  rolePreviewMode: TeacherMeRolePreviewMode;
  onRolePreviewModeChange: (next: TeacherMeRolePreviewMode) => void;
}

/** 教师手机端「我的」页右侧预览控件：用于汇报对比 3 套核心入口方案及 3 类学校 × 3 类角色权限场景。 */
const TeacherMeLayoutPreviewControls: React.FC<TeacherMeLayoutPreviewControlsProps> = ({
  layoutMode,
  onLayoutModeChange,
  rolePreviewMode,
  onRolePreviewModeChange,
}) => (
  <section
    className="w-full space-y-2.5 rounded-2xl border border-slate-200/80 bg-white/90 p-2.5 shadow-[0_12px_40px_-18px_rgba(15,23,42,0.45)] backdrop-blur-xl"
    aria-label="我的页布局方案预览"
  >
    <div>
      <span className="mb-1.5 block pl-1 text-[11px] font-bold text-slate-500">核心入口方案</span>
      <PreviewSegmentTrack
        index={LAYOUT_OPTIONS.findIndex(option => option.value === layoutMode)}
        count={LAYOUT_OPTIONS.length}
        gap={0}
        className="grid grid-cols-3 rounded-lg bg-slate-100 p-1"
        role="radiogroup"
        aria-label="切换我的页核心入口布局方案"
      >
        {LAYOUT_OPTIONS.map(option => {
          const selected = option.value === layoutMode;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onLayoutModeChange(option.value)}
              className={`min-h-9 min-w-0 whitespace-nowrap rounded-md px-1 text-[11px] font-semibold leading-tight transition-[background-color,color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-1 ${
                selected ? 'text-rose-700' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </PreviewSegmentTrack>
    </div>

    <div>
      <span className="mb-1.5 block pl-1 text-[11px] font-bold text-slate-500">学校与角色场景</span>
      <div
        className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1"
        role="radiogroup"
        aria-label="切换我的页学校与角色权限场景"
      >
        {ROLE_OPTIONS.map(option => {
          const selected = option.value === rolePreviewMode;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onRolePreviewModeChange(option.value)}
              className={`min-h-8 min-w-0 whitespace-nowrap rounded-md px-1 text-[10.5px] font-semibold leading-tight transition-[background-color,color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-1 ${
                selected
                  ? 'bg-white text-rose-700 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>

    <p className="px-1 text-[10.5px] leading-relaxed text-slate-500">
      {LAYOUT_DESCRIPTIONS[layoutMode]}
    </p>
  </section>
);

export default TeacherMeLayoutPreviewControls;
