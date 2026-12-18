import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, Clock, Copy, Info } from 'lucide-react';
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

interface TermReportApplySheetProps {
  open: boolean;
  schoolId: string;
  schoolName: string;
  edition: TermReportConfigEdition;
  termName: string;
  scopeSummary: string;
  alreadyApplied?: boolean;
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
  onSubmitApplication,
  onClose,
}) => {
  const [step, setStep] = useState<'preview' | 'config'>('preview');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [scoresConfirmed, setScoresConfirmed] = useState(false);
  const [portalUrlCopied, setPortalUrlCopied] = useState(false);
  const [config, setConfig] = useState<TermReportConfigState>(() => readTermReportConfig(schoolId, edition));

  useEffect(() => {
    if (open) {
      setConfig(readTermReportConfig(schoolId, edition));
      setStep('preview');
      setConfirmOpen(false);
      setScoresConfirmed(false);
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
    setScoresConfirmed(false);
    onClose();
  };

  const handleOpenConfirm = () => {
    setScoresConfirmed(false);
    setConfirmOpen(true);
  };

  const handleConfirmSubmit = () => {
    if (scoresEnabled && !scoresConfirmed) return;
    setConfirmOpen(false);
    setScoresConfirmed(false);
    onSubmitApplication();
  };

  const closeConfirmSheet = () => {
    setConfirmOpen(false);
    setPortalUrlCopied(false);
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

          {/* 第三层（开启成绩时）：单行电脑录入指引 + 紧贴按钮上方的确认勾选 */}
          {scoresEnabled && (
            <div className="mt-3 space-y-3">
              <div className="flex items-center justify-between gap-2 px-0.5 text-[12px] leading-[18px]">
                <span className="min-w-0 truncate whitespace-nowrap text-[var(--tm-text-secondary)]">
                  未录成绩？电脑「数据中心→成绩录入」
                </span>
                <button
                  type="button"
                  onClick={handleCopyPortalUrl}
                  aria-label={`复制电脑端后台网址 ${TEACHER_PC_PORTAL_URL}`}
                  className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[var(--tm-radius-pill)] px-2 py-1 text-[12px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${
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

              <button
                type="button"
                role="checkbox"
                aria-checked={scoresConfirmed}
                onClick={() => setScoresConfirmed(prev => !prev)}
                className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-[var(--tm-radius-control)] border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${
                  scoresConfirmed
                    ? 'border-[var(--tm-brand-primary)] bg-[var(--tm-brand-primary-soft)]'
                    : 'border-[var(--tm-border-subtle)] bg-[var(--tm-bg-surface)] active:bg-[var(--tm-bg-surface-soft)]'
                }`}
              >
                <span
                  className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] border transition-colors ${
                    scoresConfirmed
                      ? 'border-[var(--tm-brand-primary)] bg-[var(--tm-brand-primary)] text-[var(--tm-brand-primary-foreground)]'
                      : 'border-[var(--tm-border-control)] bg-white text-transparent'
                  }`}
                  aria-hidden="true"
                >
                  <Check size={12} strokeWidth={3} />
                </span>
                <span className="text-[14px] font-semibold leading-5 text-[var(--tm-text-primary)]">
                  我已确认期末成绩已录入完毕
                </span>
              </button>
            </div>
          )}

          {/* 第四层：底部主次操作 */}
          <div className={`${scoresEnabled ? 'mt-3.5' : 'mt-5'} flex items-center gap-2.5`}>
            <button
              type="button"
              onClick={closeConfirmSheet}
              className="inline-flex h-[var(--tm-sheet-action-height)] flex-1 items-center justify-center rounded-[var(--tm-radius-control)] bg-[var(--tm-gold-sheet-secondary-btn-bg,var(--tm-bg-surface-soft))] px-4 text-[length:var(--tm-sheet-action-font-size)] font-medium text-[var(--tm-text-primary)] transition-colors active:bg-[var(--tm-gold-sheet-secondary-btn-pressed-bg,var(--tm-bg-surface-muted))]"
            >
              取消
            </button>
            <button
              type="button"
              disabled={scoresEnabled && !scoresConfirmed}
              onClick={handleConfirmSubmit}
              className="inline-flex h-[var(--tm-sheet-action-height)] flex-1 items-center justify-center rounded-[var(--tm-radius-control)] bg-[var(--tm-brand-primary)] px-4 text-[length:var(--tm-sheet-action-font-size)] font-semibold text-[var(--tm-brand-primary-foreground)] transition-colors active:bg-[var(--tm-brand-primary-pressed)] disabled:cursor-not-allowed disabled:opacity-45"
            >
              确认提交
            </button>
          </div>
        </div>
      </MobileBottomSheet>
    </>
  );
};

export default TermReportApplySheet;
