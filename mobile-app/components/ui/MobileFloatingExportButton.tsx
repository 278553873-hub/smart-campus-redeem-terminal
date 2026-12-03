import React from 'react';
import { Download, Loader2 } from 'lucide-react';
import './MobileFloatingExportButton.css';

export interface MobileFloatingExportButtonProps {
  onClick: () => void;
  ariaLabel: string;
  label?: string;
  busy?: boolean;
  busyLabel?: string;
  ariaHasPopup?: React.AriaAttributes['aria-haspopup'];
  className?: string;
}

/**
 * 全局教师手机端悬浮「导出」胶囊按钮：
 * 统一定位于页面右下角安全区（避开微信小程序右上角胶囊），消费晨光晴金 --tm-gold-fab-* 令牌，
 * 供班评报表、学生初成像、月报、期末报告等所有导出场景统一复用。
 */
const MobileFloatingExportButton: React.FC<MobileFloatingExportButtonProps> = ({
  onClick,
  ariaLabel,
  label = '导出',
  busy = false,
  busyLabel = '导出中',
  ariaHasPopup,
  className = '',
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={busy}
    aria-label={busy ? busyLabel : ariaLabel}
    aria-haspopup={ariaHasPopup}
    className={`tm-floating-export-btn ${className}`.trim()}
  >
    {busy ? (
      <Loader2 aria-hidden="true" className="h-4 w-4 shrink-0 animate-spin" strokeWidth={2.2} />
    ) : (
      <Download aria-hidden="true" className="h-4 w-4 shrink-0" strokeWidth={2.2} />
    )}
    <span>{busy ? busyLabel : label}</span>
  </button>
);

export default MobileFloatingExportButton;
