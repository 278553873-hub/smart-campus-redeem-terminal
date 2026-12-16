import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import './studentReport.css';

export interface ReportStudentSwitcherProps {
  studentName: string;
  currentIndex: number;
  totalCount: number;
  /** 自定义进度文案（如连续审阅待确认模式下的“待确认 1/5”）；不传时默认展示“currentIndex+1/totalCount” */
  progressLabel?: string;
  /** 即使队列仅剩 1 人时也保持展示（如待确认 1/1），避免最后一位时顶栏突然消失跳动 */
  alwaysShow?: boolean;
  onPrev?: () => void;
  onNext?: () => void;
}

/**
 * 通用报告顶部学生切换条（期末 / 月度 / 初成像 100% 通用）：
 * - 独立承载“切换同班上一位 / 下一位学生的同类报告”，不与推送动作强绑定
 * - 清晰展示当前学生姓名与浏览/审阅进度（如 1/32 或 待确认 1/5）
 */
export const ReportStudentSwitcherBar: React.FC<ReportStudentSwitcherProps> = ({
  studentName,
  currentIndex,
  totalCount,
  progressLabel,
  alwaysShow = false,
  onPrev,
  onNext,
}) => {
  if (totalCount <= 0 || (!alwaysShow && totalCount <= 1)) return null;

  const hasPrev = Boolean(onPrev) && currentIndex > 0;
  const hasNext = Boolean(onNext) && currentIndex < totalCount - 1;
  const displayProgress = progressLabel ?? `${currentIndex + 1}/${totalCount}`;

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
          {displayProgress}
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
