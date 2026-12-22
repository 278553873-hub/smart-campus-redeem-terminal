import React, { useEffect, useState } from 'react';
import { AlertCircle, ArrowLeft, Check, Clock, Copy, Info, PenLine } from 'lucide-react';
import MobileBottomSheet from '../ui/MobileBottomSheet';
import MobileSunlitSheetHeader from '../ui/MobileSunlitSheetHeader';
import { TEACHER_PC_PORTAL_URL } from '../me/PcPortalSheet';
import TermReportStandardPreview from '../../../components/TermReportStandardPreview';
import TermReportConfigEditor from './TermReportConfigEditor';
import {
  isTermReportDataSourceEnabled,
  readTermReportConfig,
  saveTermReportConfig,
  SUBJECT_SCORES_DATA_SOURCE_ID,
  type TermReportConfigEdition,
  type TermReportConfigState,
} from '../../../shared/termReportConfig';

export interface PersonalClassRecordStat {
  classId: string;
  className: string;
  studentCount: number;
  recordCount: number;
  avgRecordsPerStudent: number;
  eligible: boolean;
}

export interface PersonalTermReportEligibility {
  minAvgExclusive: number;
  eligible: boolean;
  totalStudents: number;
  totalRecords: number;
  overallAvg: number;
  classStats: PersonalClassRecordStat[];
}

interface TermReportApplySheetProps {
  open: boolean;
  schoolId: string;
  schoolName: string;
  edition: TermReportConfigEdition;
  termName: string;
  scopeSummary: string;
  alreadyApplied?: boolean;
  personalEligibility?: PersonalTermReportEligibility;
  onGoRecord?: () => void;
  onSubmitApplication: () => void;
  onClose: () => void;
}

const TermReportApplySheet: React.FC<TermReportApplySheetProps> = ({
  open,
  schoolId,
  schoolName,
  edition,
  termName,
  scopeSummary,
  alreadyApplied = false,
  personalEligibility,
  onGoRecord,
  onSubmitApplication,
  onClose,
}) => {
  const [step, setStep] = useState<'preview' | 'config'>('preview');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [insufficientOpen, setInsufficientOpen] = useState(false);
  const [portalUrlCopied, setPortalUrlCopied] = useState(false);
  const [config, setConfig] = useState<TermReportConfigState>(() => readTermReportConfig(schoolId, edition));

  useEffect(() => {
    if (open) {
      setConfig(readTermReportConfig(schoolId, edition));
      setStep('preview');
      setConfirmOpen(false);
      setInsufficientOpen(false);
      setPortalUrlCopied(false);
    }
  }, [open, schoolId, edition]);

  const handleConfigChange = (next: TermReportConfigState) => {
    const saved = saveTermReportConfig(schoolId, next, edition);
    setConfig(saved);
  };

  const scoresEnabled = isTermReportDataSourceEnabled(config, SUBJECT_SCORES_DATA_SOURCE_ID);

  const handleClose = () => {
    setStep('preview');
    setConfirmOpen(false);
    setInsufficientOpen(false);
    onClose();
  };

  const handleOpenConfirm = () => {
    if (edition === 'personal' && personalEligibility && !personalEligibility.eligible) {
      setInsufficientOpen(true);
      return;
    }
    setConfirmOpen(true);
  };

  const handleConfirmSubmit = () => {
    setConfirmOpen(false);
    onSubmitApplication();
  };

  const closeConfirmSheet = () => {
    setConfirmOpen(false);
    setPortalUrlCopied(false);
  };

  const closeInsufficientSheet = () => {
    setInsufficientOpen(false);
  };

  const handleGoRecord = () => {
    setInsufficientOpen(false);
    onClose();
    onGoRecord?.();
  };

  const handleCopyPortalUrl = async () => {
    let copied = false;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(TEACHER_PC_PORTAL_URL);
        copied = true;
      } catch {
        // 浏览器剪贴板受限时使用下方降级方案
      }
    }
    if (!copied && typeof document !== 'undefined') {
      const textarea = document.createElement('textarea');
      textarea.value = TEACHER_PC_PORTAL_URL;
      textarea.setAttribute('readonly', 'true');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      textarea.style.pointerEvents = 'none';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        copied = document.execCommand('copy');
      } catch {
        copied = false;
      } finally {
        document.body.removeChild(textarea);
      }
    }
    setPortalUrlCopied(true);
  };

  const sheetTitle = step === 'config' ? '修改报告样式' : '申请生成期末报告';

  return (
    <>
      <MobileBottomSheet
        open={open}
        title={sheetTitle}
        size="tall"
        showHandle={false}
        footerDivider={false}
        contentInset="none"
        contentTone="plain"
        sheetClassName="tm-gold-sheet"
        header={<MobileSunlitSheetHeader title={sheetTitle} onClose={handleClose} />}
        onClose={handleClose}
        footer={step === 'config' ? (
          <button
            type="button"
            onClick={() => setStep('preview')}
            className="inline-flex h-[var(--tm-sheet-action-height)] w-full items-center justify-center gap-1.5 rounded-[var(--tm-radius-control)] bg-[var(--tm-brand-primary)] px-4 text-[length:var(--tm-sheet-action-font-size)] font-semibold text-[var(--tm-brand-primary-foreground)] transition-colors active:bg-[var(--tm-brand-primary-pressed)]"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            <span>完成并返回预览</span>
          </button>
        ) : alreadyApplied ? (
          <div className="space-y-2.5">
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-[var(--tm-radius-card)] bg-[var(--tm-status-positive-soft)] px-3.5 py-2.5 text-left"
            >
              <Clock
                size={15}
                className="mt-0.5 shrink-0 text-[var(--tm-status-positive-strong)]"
                aria-hidden="true"
              />
              <p className="m-0 text-[12px] font-medium leading-[18px] text-[var(--tm-status-positive-strong)]">
                申请已提交，处理当中，请稍候。会根据排队情况在 1–7 个工作日内完成数据生成。
              </p>
            </div>
            <button
              type="button"
              onClick={() => setStep('config')}
              className="inline-flex h-[var(--tm-sheet-action-height)] w-full items-center justify-center rounded-[var(--tm-radius-control)] bg-[var(--tm-gold-sheet-secondary-btn-bg,var(--tm-bg-surface-soft))] px-4 text-[length:var(--tm-sheet-action-font-size)] font-semibold text-[var(--tm-text-primary)] transition-colors active:bg-[var(--tm-gold-sheet-secondary-btn-pressed-bg,var(--tm-bg-surface-muted))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
            >
              修改样式
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setStep('config')}
              className="inline-flex h-[var(--tm-sheet-action-height)] shrink-0 items-center justify-center rounded-[var(--tm-radius-control)] bg-[var(--tm-gold-sheet-secondary-btn-bg,var(--tm-bg-surface-soft))] px-4 text-[length:var(--tm-sheet-action-font-size)] font-medium text-[var(--tm-text-primary)] transition-colors active:bg-[var(--tm-gold-sheet-secondary-btn-pressed-bg,var(--tm-bg-surface-muted))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
            >
              修改样式
            </button>
            <button
              type="button"
              onClick={handleOpenConfirm}
              className="inline-flex h-[var(--tm-sheet-action-height)] flex-1 items-center justify-center rounded-[var(--tm-radius-control)] bg-[var(--tm-brand-primary)] px-4 text-[length:var(--tm-sheet-action-font-size)] font-semibold text-[var(--tm-brand-primary-foreground)] transition-colors active:bg-[var(--tm-brand-primary-pressed)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
            >
              提交生成申请
            </button>
          </div>
        )}
      >
        <div className={step === 'config' ? 'tm-sunlit-card-tabs-wrap' : 'tm-gold-sheet-body pb-4'}>
          {step === 'preview' ? (
            <section>
              <div className="mb-2.5 flex items-center justify-between gap-2 px-0.5">
                <h4 className="text-[length:var(--tm-font-size-card-title)] font-semibold text-[var(--tm-text-primary)]">
                  确认报告样式
                </h4>
              </div>
              <TermReportStandardPreview
                config={config}
                schoolName={schoolName}
                edition={edition}
                embedded
              />
            </section>
          ) : (
            <TermReportConfigEditor
              config={config}
              edition={edition}
              dataSourcesLocked={alreadyApplied}
              onConfigChange={handleConfigChange}
            />
          )}
        </div>
      </MobileBottomSheet>

      {/* 提交前二次确认弹窗 */}
      <MobileBottomSheet
        open={confirmOpen}
        title="确认提交生成申请"
        size="content"
        showHandle={false}
        footerDivider={false}
        contentInset="none"
        sheetClassName="tm-gold-sheet"
        header={<MobileSunlitSheetHeader title="确认提交生成申请" onClose={closeConfirmSheet} />}
        onClose={closeConfirmSheet}
      >
        <div className="tm-gold-sheet-body pb-5">
          {/* 第一层（最核心）：不可逆规则置顶强提醒 */}
          <div className="flex items-start gap-2 rounded-[var(--tm-radius-card)] bg-[var(--tm-brand-primary-soft)] px-3.5 py-2.5">
            <Info
              size={15}
              className="mt-[2px] shrink-0 text-[var(--tm-brand-primary-strong)]"
              aria-hidden="true"
            />
            <p className="m-0 text-[13px] font-semibold leading-[19px] text-[var(--tm-brand-primary-strong)]">
              每学期仅支持生成一次期末报告，提交后数据输入源不可修改，板块显示与样式仍可随时调整。
            </p>
          </div>

          {/* 第二层：申请学期与覆盖范围 */}
          <dl className="mt-3 divide-y divide-[var(--tm-border-subtle)] rounded-[var(--tm-radius-card)] bg-[var(--tm-bg-surface-soft)] px-3.5 text-[13px]">
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="shrink-0 text-[var(--tm-text-secondary)]">所属学期</dt>
              <dd className="truncate text-[14px] font-semibold text-[var(--tm-text-primary)]">{termName}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="shrink-0 text-[var(--tm-text-secondary)]">覆盖范围</dt>
              <dd className="truncate text-[14px] font-semibold text-[var(--tm-text-primary)]">{scopeSummary}</dd>
            </div>
          </dl>

          {/* 第三层（开启成绩时）：支持后置补录成绩的轻量提醒 + 复制网址 */}
          {scoresEnabled && (
            <div className="mt-3 rounded-[var(--tm-radius-card)] border border-[var(--tm-border-subtle)] bg-[var(--tm-bg-surface)] px-3.5 py-2.5">
              <p className="m-0 text-[12px] font-medium leading-[18px] text-[var(--tm-text-secondary)]">
                已开启学科成绩，可先提交生成报告；成绩出分后在学校PC端「数据中心 → 成绩录入」补录即可自动同步。
              </p>
              <div className="mt-2 flex items-center justify-between gap-2 text-[12px]">
                <span className="min-w-0 truncate text-[var(--tm-text-tertiary)]">
                  {TEACHER_PC_PORTAL_URL}
                </span>
                <button
                  type="button"
                  onClick={handleCopyPortalUrl}
                  aria-label={`复制学校PC端网址 ${TEACHER_PC_PORTAL_URL}`}
                  className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[var(--tm-radius-pill)] px-2 py-0.5 text-[12px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${
                    portalUrlCopied
                      ? 'bg-[var(--tm-status-positive-soft)] text-[var(--tm-status-positive-strong)]'
                      : 'text-[var(--tm-brand-primary-strong)] active:bg-[var(--tm-brand-primary-soft)]'
                  }`}
                >
                  {portalUrlCopied ? (
                    <>
                      <Check size={12} strokeWidth={2.5} aria-hidden="true" />
                      已复制
                    </>
                  ) : (
                    <>
                      <Copy size={12} strokeWidth={2.2} aria-hidden="true" />
                      复制网址
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* 第四层：底部主次操作 */}
          <div className="mt-5 flex items-center gap-2.5">
            <button
              type="button"
              onClick={closeConfirmSheet}
              className="inline-flex h-[var(--tm-sheet-action-height)] flex-1 items-center justify-center rounded-[var(--tm-radius-control)] bg-[var(--tm-gold-sheet-secondary-btn-bg,var(--tm-bg-surface-soft))] px-4 text-[length:var(--tm-sheet-action-font-size)] font-medium text-[var(--tm-text-primary)] transition-colors active:bg-[var(--tm-gold-sheet-secondary-btn-pressed-bg,var(--tm-bg-surface-muted))]"
            >
              取消
            </button>
            <button
              type="button"
              onClick={handleConfirmSubmit}
              className="inline-flex h-[var(--tm-sheet-action-height)] flex-1 items-center justify-center rounded-[var(--tm-radius-control)] bg-[var(--tm-brand-primary)] px-4 text-[length:var(--tm-sheet-action-font-size)] font-semibold text-[var(--tm-brand-primary-foreground)] transition-colors active:bg-[var(--tm-brand-primary-pressed)]"
            >
              确认提交
            </button>
          </div>
        </div>
      </MobileBottomSheet>

      {/* 个人版人均成长记录不足拦截弹窗 */}
      <MobileBottomSheet
        open={insufficientOpen}
        title="暂未满足生成条件"
        size="content"
        showHandle={false}
        footerDivider={false}
        contentInset="none"
        sheetClassName="tm-gold-sheet"
        header={<MobileSunlitSheetHeader title="暂未满足生成条件" onClose={closeInsufficientSheet} />}
        onClose={closeInsufficientSheet}
      >
        <div className="tm-gold-sheet-body pb-5">
          <div className="rounded-[var(--tm-radius-card)] bg-[var(--tm-brand-primary-soft)] px-4 py-3.5">
            <div className="flex items-start gap-2">
              <AlertCircle
                size={16}
                className="mt-[3px] shrink-0 text-[var(--tm-brand-primary-strong)]"
                aria-hidden="true"
              />
              <div className="min-w-0 space-y-1">
                <p className="m-0 text-[14px] font-medium leading-[21px] text-[var(--tm-text-primary)]">
                  当前共有{' '}
                  <strong className="font-bold tabular-nums text-[var(--tm-brand-primary-strong)]">
                    {personalEligibility?.totalStudents ?? 0}
                  </strong>{' '}
                  名学生、{' '}
                  <strong className="font-bold tabular-nums text-[var(--tm-brand-primary-strong)]">
                    {personalEligibility?.totalRecords ?? 0}
                  </strong>{' '}
                  条成长记录
                </p>
                <p className="m-0 text-[13px] font-semibold leading-[19px] text-[var(--tm-brand-primary-strong)]">
                  暂未达到人均 {personalEligibility?.minAvgExclusive ?? 2} 条以上的生成要求
                </p>
              </div>
            </div>
          </div>

          <div className="mt-3 space-y-1 px-0.5 text-[13px] font-medium leading-[20px] text-[var(--tm-text-secondary)]">
            <p className="m-0">记录偏少时，报告难以看出孩子的个体差异。</p>
            <p className="m-0 text-[var(--tm-text-tertiary)]">请先补充日常成长记录，再提交申请。</p>
          </div>

          <div className="mt-5 flex items-center gap-2.5">
            <button
              type="button"
              onClick={closeInsufficientSheet}
              className="inline-flex h-[var(--tm-sheet-action-height)] shrink-0 items-center justify-center rounded-[var(--tm-radius-control)] bg-[var(--tm-gold-sheet-secondary-btn-bg,var(--tm-bg-surface-soft))] px-4 text-[length:var(--tm-sheet-action-font-size)] font-medium text-[var(--tm-text-primary)] transition-colors active:bg-[var(--tm-gold-sheet-secondary-btn-pressed-bg,var(--tm-bg-surface-muted))]"
            >
              我知道了
            </button>
            <button
              type="button"
              onClick={handleGoRecord}
              className="inline-flex h-[var(--tm-sheet-action-height)] flex-1 items-center justify-center gap-1.5 rounded-[var(--tm-radius-control)] bg-[var(--tm-brand-primary)] px-4 text-[length:var(--tm-sheet-action-font-size)] font-semibold text-[var(--tm-brand-primary-foreground)] transition-colors active:bg-[var(--tm-brand-primary-pressed)]"
            >
              <PenLine size={15} aria-hidden="true" />
              <span>去记录学生成长</span>
            </button>
          </div>
        </div>
      </MobileBottomSheet>
    </>
  );
};

export default TermReportApplySheet;
