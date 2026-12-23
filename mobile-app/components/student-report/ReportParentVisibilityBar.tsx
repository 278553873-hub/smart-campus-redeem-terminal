import React from 'react';
import { Download, Loader2 } from 'lucide-react';
import type {
  StudentReportKind,
  StudentReportParentVisibilityState,
} from '../../domain/studentReportVisibility';
import { useStudentReportVisibility } from '../../hooks/useStudentReportVisibility';
import './studentReport.css';

export interface ReportParentVisibilityBarProps {
  spaceId: string;
  studentId: string;
  reportId: string;
  reportTitle: string;
  kind: StudentReportKind;
  generatedAt?: string;
  scheduledPushDate?: string;
  /** 导出动作（存在时左侧渲染轻悬浮「导出」胶囊） */
  onExport?: () => void;
  exporting?: boolean;
  exportLabel?: string;
  onToast?: (message: string) => void;
  onStateChange?: (state: StudentReportParentVisibilityState) => string | void;
}

/**
 * 通用单份学生报告「底部悬浮操作栏」（期末 / 月度 / 初成像 100% 统一）：
 * - 遵循不紧贴底部的悬浮留白规范，彻底去掉笨重通栏白底
 * - 左侧轻悬浮胶囊「导出」；期末报告未推送时在右侧展示「确认并推送给家长」；
 * - 期末报告一旦确认推送，底栏隐藏状态提示仅保留导出操作，阅读统计统一从班级总入口查看。
 */
export const ReportParentVisibilityBar: React.FC<ReportParentVisibilityBarProps> = ({
  spaceId,
  studentId,
  reportId,
  reportTitle,
  kind,
  generatedAt,
  scheduledPushDate,
  onExport,
  exporting = false,
  exportLabel = '导出',
  onToast,
  onStateChange,
}) => {
  const { presentation, commitToggle } = useStudentReportVisibility({
    spaceId,
    studentId,
    reportId,
    kind,
    generatedAt,
    scheduledPushDate,
  });

  const handleDirectAction = () => {
    const { nextState, toastMessage } = commitToggle(presentation.nextCheckedOnAction);
    const customToast = onStateChange?.(nextState);
    onToast?.(typeof customToast === 'string' && customToast ? customToast : toastMessage);
  };

  const isPrimaryAction = presentation.actionEmphasis === 'primary';
  const hideActionButton = !presentation.supportsParentPushAction && (kind === 'imaging' || kind === 'term');

  if (!onExport && hideActionButton) {
    return null;
  }

  return (
    <div
      className="tm-sr-bottom-bar print:hidden"
      data-report-bottom-bar=""
      data-report-visibility-tone={presentation.badgeTone}
      role="region"
      aria-label="报告悬浮操作栏"
    >
      {onExport && (
        <button
          type="button"
          onClick={onExport}
          disabled={exporting}
          aria-busy={exporting || undefined}
          aria-label={`导出${reportTitle}`}
          className="tm-sr-float-pill tm-sr-float-pill--export"
        >
          {exporting ? (
            <Loader2 size={15} strokeWidth={2.2} className="tm-sr-bottom-bar__spin" aria-hidden="true" />
          ) : (
            <Download size={15} strokeWidth={2.2} aria-hidden="true" />
          )}
          <span>{exporting ? '导出中' : exportLabel}</span>
        </button>
      )}

      {!hideActionButton && (
        isPrimaryAction ? (
          <button
            type="button"
            onClick={handleDirectAction}
            className="tm-sr-float-pill tm-sr-float-pill--primary"
          >
            <span>{presentation.actionLabel}</span>
          </button>
        ) : (
          <span className="tm-sr-float-pill tm-sr-float-pill--status" aria-label={presentation.actionLabel}>
            <span
              className="tm-sr-float-pill__dot"
              data-tone={presentation.badgeTone}
              aria-hidden="true"
            />
            <span>{presentation.actionLabel}</span>
          </span>
        )
      )}
    </div>
  );
};

export default ReportParentVisibilityBar;
