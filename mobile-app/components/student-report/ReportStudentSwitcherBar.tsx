import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import './studentReport.css';

export interface ReportStudentSwitcherProps {
  studentName: string;
  currentIndex: number;
  totalCount: number;
  onPrev?: () => void;
  onNext?: () => void;
}

/**
 * 通用报告顶部学生切换条（期末 / 月度 / 初成像 100% 通用）：
 * - 独立承载“切换同班上一位 / 下一位学生的同类报告”，不与推送动作强绑定
 * - 清晰展示当前学生姓名与班级浏览进度（如 1 / 32）
 */
export const ReportStudentSwitcherBar: React.FC<ReportStudentSwitcherProps> = ({
  studentName,
  currentIndex,
  totalCount,
  onPrev,
  onNext,
}) => {
  if (totalCount <= 1) return null;

  const hasPrev = Boolean(onPrev) && currentIndex > 0;
  const hasNext = Boolean(onNext) && currentIndex < totalCount - 1;

  return (
    <nav
      className="tm-sr-switcher-bar print:hidden"
      aria-label="切换班级学生报告"
    >
      <button
        type="button"
        onClick={onPrev}
        disabled={!hasPrev}
        className="tm-sr-switcher-bar__btn"
        aria-label="上一位学生"
      >
        <ChevronLeft size={16} strokeWidth={2.2} aria-hidden="true" />
        <span>上一位</span>
      </button>

      <div className="tm-sr-switcher-bar__center" aria-live="polite">
        <span className="tm-sr-switcher-bar__name">{studentName}</span>
        <span className="tm-sr-switcher-bar__count tm-numeral">
          {currentIndex + 1}/{totalCount}
        </span>
      </div>

      <button
        type="button"
        onClick={onNext}
        disabled={!hasNext}
        className="tm-sr-switcher-bar__btn tm-sr-switcher-bar__btn--next"
        aria-label="下一位学生"
      >
        <span>下一位</span>
        <ChevronRight size={16} strokeWidth={2.2} aria-hidden="true" />
      </button>
    </nav>
  );
};

export default ReportStudentSwitcherBar;
