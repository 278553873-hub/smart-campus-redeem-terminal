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
  studentName: string;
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
 * 通用单份学生报告「底部悬浮双胶囊操作栏」（期末 / 月度 / 初成像 100% 统一）：
 * - 遵循不紧贴底部的悬浮留白规范，彻底去掉笨重通栏白底
 * - 左侧轻悬浮胶囊「导出」，右侧主悬浮胶囊一键切换推送状态（可随时反悔，无多余弹窗）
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
  const hideActionButton = kind === 'term' && presentation.switchChecked;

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
        <button
          type="button"
          onClick={handleDirectAction}
          className={`tm-sr-float-pill ${
            isPrimaryAction ? 'tm-sr-float-pill--primary' : 'tm-sr-float-pill--status'
          }`}
        >
          {!isPrimaryAction && (
            <span
              className="tm-sr-float-pill__dot"
              data-tone={presentation.badgeTone}
              aria-hidden="true"
            />
          )}
          <span>{presentation.actionLabel}</span>
        </button>
      )}
    </div>
  );
};

export default ReportParentVisibilityBar;
