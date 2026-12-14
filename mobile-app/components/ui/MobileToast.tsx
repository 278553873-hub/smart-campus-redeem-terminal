import React from 'react';

interface MobileToastProps {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

const MobileToast: React.FC<MobileToastProps> = ({ message, actionLabel, onAction }) => {
  if (!message) return null;

  const hasAction = Boolean(actionLabel && onAction);

  return (
    <div
      role="status"
      aria-live="polite"
      className={`tm-mobile-toast ${hasAction ? 'tm-mobile-toast--actionable' : ''}`}
    >
      <span>{message}</span>
      {hasAction && (
        <button
          type="button"
          onClick={onAction}
          className="tm-mobile-toast-action focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};

export default MobileToast;
