import React from 'react';
import { X } from 'lucide-react';
import '../../styles/teacherMobileYellowSheet.css';

interface MobileSunlitSheetHeaderProps {
  title: string;
  subtitle?: string;
  titleContent?: React.ReactNode;
  titleExtra?: React.ReactNode;
  rightAction?: React.ReactNode;
  onClose: () => void;
  closeAriaLabel?: string;
}

/**
 * 亮黄新体系公共底部弹层标题栏：
 * 消费 --tm-gold-sheet-* 光学间距令牌，对齐 16px 内容纵轴，关闭钮采用 28px 轻灰圆底并保留 44px 无障碍触控热区。
 */
const MobileSunlitSheetHeader: React.FC<MobileSunlitSheetHeaderProps> = ({
  title,
  subtitle,
  titleContent,
  titleExtra,
  rightAction,
  onClose,
  closeAriaLabel,
}) => (
  <header className="tm-gold-sheet-header">
    <div className="min-w-0 flex-1 pr-2">
      {titleContent ?? (
        <div className="flex items-center gap-2">
          <h2 className="tm-gold-sheet-title truncate">{title}</h2>
          {titleExtra}
        </div>
      )}
      {subtitle && <p className="tm-gold-sheet-subtitle truncate">{subtitle}</p>}
    </div>
    <div className="flex shrink-0 items-center gap-0.5">
      {rightAction}
      <button
        type="button"
        onClick={onClose}
        className="tm-gold-sheet-close flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--tm-text-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
        aria-label={closeAriaLabel ?? `关闭${title}`}
      >
        <span className="tm-gold-sheet-close-badge" aria-hidden="true">
          <X className="h-4 w-4" strokeWidth={2.2} />
        </span>
      </button>
    </div>
  </header>
);

export default MobileSunlitSheetHeader;
