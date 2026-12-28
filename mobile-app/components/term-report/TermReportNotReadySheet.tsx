import React, { useEffect, useState } from 'react';
import { Eye } from 'lucide-react';
import MobileBottomSheet from '../ui/MobileBottomSheet';
import MobileSunlitSheetHeader from '../ui/MobileSunlitSheetHeader';

const TERM_REPORT_SAMPLE_IMAGE = '/assets/term-report-sample.jpg';

interface TermReportNotReadySheetProps {
  open: boolean;
  onViewHistoryData?: () => void;
  onClose: () => void;
}

const TermReportNotReadySheet: React.FC<TermReportNotReadySheetProps> = ({ open, onViewHistoryData, onClose }) => {
  const [showSamplePreview, setShowSamplePreview] = useState(false);

  useEffect(() => {
    if (!open) setShowSamplePreview(false);
  }, [open]);

  const handleClose = () => {
    setShowSamplePreview(false);
    onClose();
  };

  const handleViewHistoryData = () => {
    setShowSamplePreview(false);
    onClose();
    onViewHistoryData?.();
  };

  const title = showSamplePreview ? '期末报告样例' : '期末报告';

  return (
    <MobileBottomSheet
      open={open}
      title={title}
      size={showSamplePreview ? 'tall' : 'content'}
      showHandle={false}
      footerDivider={false}
      contentInset="none"
      sheetClassName="tm-gold-sheet"
      header={<MobileSunlitSheetHeader title={title} onClose={handleClose} />}
      onClose={handleClose}
    >
      <div className="tm-gold-sheet-body pb-5">
        {showSamplePreview ? (
          <div className="overflow-hidden rounded-[var(--tm-radius-card)] bg-[var(--tm-bg-surface-soft)]">
            <img
              src={TERM_REPORT_SAMPLE_IMAGE}
              alt="期末报告样例"
              className="block w-full"
              loading="lazy"
            />
          </div>
        ) : (
          <>
            <p className="text-pretty text-[length:var(--tm-font-size-body)] font-medium leading-6 text-[var(--tm-text-secondary)]">
              还未到学期末，暂时无法生成期末报告，仅可预览期末报告样例。
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => setShowSamplePreview(true)}
                className="inline-flex h-[var(--tm-sheet-action-height)] w-full items-center justify-center gap-2 rounded-[var(--tm-radius-control)] bg-[var(--tm-brand-primary)] px-4 text-[length:var(--tm-sheet-action-font-size)] font-semibold text-[var(--tm-brand-primary-foreground)] transition-colors active:bg-[var(--tm-brand-primary-pressed)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
              >
                <Eye size={16} aria-hidden="true" />
                <span>预览期末报告样例</span>
              </button>
              <button
                type="button"
                onClick={onViewHistoryData ? handleViewHistoryData : handleClose}
                className="inline-flex h-[var(--tm-sheet-action-height)] w-full items-center justify-center rounded-[var(--tm-radius-control)] bg-[var(--tm-gold-sheet-secondary-btn-bg,var(--tm-bg-surface-soft))] px-4 text-[length:var(--tm-sheet-action-font-size)] font-medium text-[var(--tm-text-primary)] transition-colors active:bg-[var(--tm-gold-sheet-secondary-btn-pressed-bg,var(--tm-bg-surface-muted))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
              >
                {onViewHistoryData ? '查看历史数据' : '知道了'}
              </button>
            </div>
          </>
        )}
      </div>
    </MobileBottomSheet>
  );
};

export default TermReportNotReadySheet;
