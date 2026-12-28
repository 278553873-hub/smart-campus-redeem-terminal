import React, { useEffect, useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import type {
  StudentReportKind,
  StudentReportParentVisibilityState,
} from '../../domain/studentReportVisibility';
import { useStudentReportVisibility } from '../../hooks/useStudentReportVisibility';
import MobileConfirmSheet, { type MobileConfirmSheetNotice } from '../ui/MobileConfirmSheet';
import MobileSunlitSheetHeader from '../ui/MobileSunlitSheetHeader';
import './studentReport.css';

export const buildTermReportPushChecklist = (hasSubjectSection = false): readonly string[] => (
  hasSubjectSection
    ? [
        '学生姓名、学号等基本信息准确',
        '学科成绩评价无误',
        '评价内容完整得体，无错别字或不当表述',
      ]
    : [
        '学生姓名、学号等基本信息准确',
        '评价内容完整得体，无错别字或不当表述',
      ]
);

export const TERM_REPORT_PUSH_NOTICE: MobileConfirmSheetNotice = {
  message: '确认后不可撤回，已绑定家长可立即查看全部内容',
  tone: 'negative',
};

export interface ReportParentVisibilityBarProps {
  spaceId: string;
  studentId: string;
  studentName?: string;
  hasSubjectSection?: boolean;
  reportId: string;
  reportTitle: string;
  kind: StudentReportKind;
  generatedAt?: string;
  scheduledPushDate?: string;
  /** 导出动作（存在时左侧渲染轻悬浮「导出」胶囊） */
  onExport?: () => void;
  exporting?: boolean;
  exportLabel?: string;
  /** 是否允许当前账号执行「确认并推送给家长」（校领导只读查看时为 false） */
  canConfirmPush?: boolean;
  onToast?: (message: string) => void;
  onStateChange?: (state: StudentReportParentVisibilityState) => string | void;
}

/**
 * 通用单份学生报告「底部悬浮操作栏」（期末 / 月度 / 初成像 100% 统一）：
 * - 遵循不紧贴底部的悬浮留白规范，彻底去掉笨重通栏白底
 * - 左侧轻悬浮胶囊「导出」；期末报告未推送时在右侧展示「确认并推送给家长」，点击弹出二次核对抽屉；
 * - 期末报告一旦确认推送，底栏隐藏状态提示仅保留导出操作，阅读统计统一从班级总入口查看。
 */
export const ReportParentVisibilityBar: React.FC<ReportParentVisibilityBarProps> = ({
  spaceId,
  studentId,
  studentName,
  hasSubjectSection = false,
  reportId,
  reportTitle,
  kind,
  generatedAt,
  scheduledPushDate,
  onExport,
  exporting = false,
  exportLabel = '导出',
  canConfirmPush = true,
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

  const [confirmSheetOpen, setConfirmSheetOpen] = useState(false);

  // 切换学生或报告后关闭未提交的二次确认抽屉，防止误推到下一位学生
  useEffect(() => {
    setConfirmSheetOpen(false);
  }, [studentId, reportId]);

  const handleConfirmPush = () => {
    setConfirmSheetOpen(false);
    const { nextState, toastMessage } = commitToggle(presentation.nextCheckedOnAction);
    const customToast = onStateChange?.(nextState);
    onToast?.(typeof customToast === 'string' && customToast ? customToast : toastMessage);
  };

  const isPrimaryAction = presentation.actionEmphasis === 'primary' && (kind !== 'term' || canConfirmPush);
  const hideActionButton = (kind === 'term' && !canConfirmPush)
    || (!presentation.supportsParentPushAction && (kind === 'imaging' || kind === 'term'));

  if (!onExport && hideActionButton) {
    return null;
  }

  const confirmSheetTitle = studentName
    ? `确认推送「${studentName}」的期末报告`
    : '确认推送该学生的期末报告';
  const pushChecklist = buildTermReportPushChecklist(hasSubjectSection);

  return (
    <>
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
              onClick={() => setConfirmSheetOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={confirmSheetOpen}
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

      {isPrimaryAction && (
        <MobileConfirmSheet
          open={confirmSheetOpen}
          shape="subtle"
          sheetClassName="tm-gold-sheet"
          showHandle={false}
          title={confirmSheetTitle}
          header={(
            <MobileSunlitSheetHeader
              title={confirmSheetTitle}
              onClose={() => setConfirmSheetOpen(false)}
            />
          )}
          checklist={pushChecklist}
          notice={TERM_REPORT_PUSH_NOTICE}
          cancelLabel="再检查一下"
          confirmLabel="确认推送"
          tone="primary"
          onConfirm={handleConfirmPush}
          onClose={() => setConfirmSheetOpen(false)}
        />
      )}
    </>
  );
};

export default ReportParentVisibilityBar;
