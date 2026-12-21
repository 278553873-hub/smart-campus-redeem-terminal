import React, { useEffect, useState } from 'react';
import { ChevronUp, Download, Eye, Loader2, Users } from 'lucide-react';
import type {
  StudentReportKind,
  StudentReportParentVisibilityState,
} from '../../domain/studentReportVisibility';
import {
  buildStudentTermReportReadSummary,
  formatTermReportReadTimeLabel,
} from '../../domain/termReportParentReads';
import { useStudentReportVisibility } from '../../hooks/useStudentReportVisibility';
import {
  loadStudentTermReportReadRecords,
  subscribeTermReportParentReads,
} from '../../services/termReportParentReadStore';
import type { GuardianContact, Student } from '../../types';
import MobileBottomSheet from '../ui/MobileBottomSheet';
import MobileSunlitSheetHeader from '../ui/MobileSunlitSheetHeader';
import './studentReport.css';

export interface ReportParentVisibilityBarProps {
  spaceId: string;
  studentId: string;
  studentName: string;
  guardianContacts?: readonly GuardianContact[];
  reservedPhones?: readonly string[];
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
 * - 期末报告已推送后，右侧展示「● 已看 X次 / 已推送 · 未看」，点击可查看各绑定家长详细阅读记录
 */
export const ReportParentVisibilityBar: React.FC<ReportParentVisibilityBarProps> = ({
  spaceId,
  studentId,
  studentName,
  guardianContacts,
  reservedPhones,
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

  const [readVersion, setReadVersion] = useState(0);
  const [readSheetOpen, setReadSheetOpen] = useState(false);

  useEffect(() => subscribeTermReportParentReads(() => {
    setReadVersion(current => current + 1);
  }), []);

  useEffect(() => {
    setReadSheetOpen(false);
  }, [studentId, reportId]);

  const handleDirectAction = () => {
    const { nextState, toastMessage } = commitToggle(presentation.nextCheckedOnAction);
    const customToast = onStateChange?.(nextState);
    onToast?.(typeof customToast === 'string' && customToast ? customToast : toastMessage);
  };

  const isPrimaryAction = presentation.actionEmphasis === 'primary';
  const hideActionButton = !presentation.supportsParentPushAction && kind === 'imaging';
  const showReadTracker = kind === 'term' && !presentation.supportsParentPushAction;

  const pseudoStudent: Student = {
    id: studentId,
    name: studentName,
    gender: 'male',
    grade: '',
    class: '',
    guardianContacts: guardianContacts ? [...guardianContacts] : undefined,
    reservedPhones: reservedPhones ? [...reservedPhones] : undefined,
  };
  const readSummary = showReadTracker
    ? buildStudentTermReportReadSummary({
      student: pseudoStudent,
      isPendingConfirmation: false,
      recordsByGuardianKey: (() => {
        void readVersion;
        return loadStudentTermReportReadRecords({ spaceId, studentId, reportId });
      })(),
    })
    : null;

  if (!onExport && hideActionButton) {
    return null;
  }

  const statusPillLabel = readSummary
    ? readSummary.status === 'pushed_unbound'
      ? '已推送 · 未绑家长'
      : readSummary.totalReadCount > 0
        ? `家长已看 ${readSummary.totalReadCount}次`
        : '已推送 · 家长未看'
    : presentation.actionLabel;

  const statusDotTone = readSummary
    ? readSummary.totalReadCount > 0
      ? 'positive'
      : 'neutral'
    : presentation.badgeTone;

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
              onClick={handleDirectAction}
              className="tm-sr-float-pill tm-sr-float-pill--primary"
            >
              <span>{presentation.actionLabel}</span>
            </button>
          ) : showReadTracker ? (
            <button
              type="button"
              onClick={() => setReadSheetOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={readSheetOpen}
              aria-label={`查看${studentName}的家长阅读情况，${statusPillLabel}`}
              className="tm-sr-float-pill tm-sr-float-pill--status"
            >
              <span
                className="tm-sr-float-pill__dot"
                data-tone={statusDotTone}
                aria-hidden="true"
              />
              <span>{statusPillLabel}</span>
              <ChevronUp size={14} strokeWidth={2.2} className="text-[var(--tm-text-tertiary)]" aria-hidden="true" />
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

      {showReadTracker && readSummary && (
        <MobileBottomSheet
          open={readSheetOpen}
          title="家长查看情况"
          contentInset="none"
          sheetClassName="tm-gold-sheet"
          showHandle={false}
          header={<MobileSunlitSheetHeader title="家长查看情况" onClose={() => setReadSheetOpen(false)} />}
          onClose={() => setReadSheetOpen(false)}
        >
          <div className="tm-gold-sheet-body pb-6">
            <div className="mb-3 flex items-center justify-between gap-2 rounded-[var(--tm-radius-card-compact,12px)] bg-[var(--tm-bg-surface-soft,#F3F6FA)] px-3.5 py-2.5">
              <div className="min-w-0">
                <div className="truncate text-[length:var(--tm-font-size-card-title,15px)] font-semibold text-[var(--tm-text-primary)]">
                  {studentName}
                </div>
                <div className="mt-0.5 text-[length:var(--tm-font-size-meta,12px)] font-medium text-[var(--tm-text-secondary)]">
                  {readSummary.isBound
                    ? `共绑定 ${readSummary.boundGuardianCount} 位家长 · 已查看 ${readSummary.readGuardianCount} 位`
                    : '暂未绑定家长账号'}
                </div>
              </div>
              {readSummary.totalReadCount > 0 && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--tm-status-positive-soft,#F3FFF6)] px-2.5 py-1 text-[length:var(--tm-font-size-meta,12px)] font-semibold text-[var(--tm-status-positive-strong,#16984A)]">
                  <Eye size={13} strokeWidth={2.2} aria-hidden="true" />
                  <span className="tm-numeral">共 {readSummary.totalReadCount} 次</span>
                </span>
              )}
            </div>

            {readSummary.guardians.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-[var(--tm-radius-card-compact,12px)] border border-dashed border-[var(--tm-border-subtle,#EAEFF5)] bg-[var(--tm-bg-surface,#FFFFFF)] px-4 py-6 text-center">
                <Users size={22} className="mb-2 text-[var(--tm-text-tertiary)]" aria-hidden="true" />
                <p className="text-[length:var(--tm-font-size-compact,13px)] font-medium text-[var(--tm-text-secondary)]">
                  该学生暂未绑定家长账号
                </p>
                <p className="mt-1 text-[length:var(--tm-font-size-meta,12px)] text-[var(--tm-text-tertiary)]">
                  请在「班级信息 → 家长绑定」邀请家长绑定后再提醒查看
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[var(--tm-border-subtle,#EAEFF5)] rounded-[var(--tm-radius-card-compact,12px)] border border-[var(--tm-border-subtle,#EAEFF5)] bg-[var(--tm-bg-surface,#FFFFFF)]">
                {readSummary.guardians.map(guardian => (
                  <li key={guardian.guardianKey} className="flex items-center justify-between gap-3 px-3.5 py-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-[length:var(--tm-font-size-body,14px)] font-semibold text-[var(--tm-text-primary)]">
                          {guardian.label}
                        </span>
                        {guardian.maskedPhone && guardian.relation !== '家长' && (
                          <span className="tm-numeral text-[length:var(--tm-font-size-meta,12px)] text-[var(--tm-text-tertiary)]">
                            {guardian.maskedPhone}
                          </span>
                        )}
                      </div>
                      {guardian.lastReadAt && (
                        <div className="tm-numeral mt-0.5 text-[length:var(--tm-font-size-meta,12px)] text-[var(--tm-text-tertiary)]">
                          最近查看：{formatTermReportReadTimeLabel(guardian.lastReadAt)}
                        </div>
                      )}
                    </div>
                    {guardian.readCount > 0 ? (
                      <span className="tm-numeral shrink-0 rounded-full bg-[var(--tm-status-positive-soft,#F3FFF6)] px-2.5 py-1 text-[length:var(--tm-font-size-meta,12px)] font-semibold text-[var(--tm-status-positive-strong,#16984A)]">
                        已看 {guardian.readCount} 次
                      </span>
                    ) : (
                      <span className="shrink-0 rounded-full bg-[var(--tm-bg-surface-soft,#F3F6FA)] px-2.5 py-1 text-[length:var(--tm-font-size-meta,12px)] font-medium text-[var(--tm-text-tertiary)]">
                        未查看
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </MobileBottomSheet>
      )}
    </>
  );
};

export default ReportParentVisibilityBar;
