import React from 'react';
import './RecordCards.css';

export type RecordExceptionKind = 'incomplete' | 'network' | 'unmatched';

export interface RecordExceptionCardProps {
    title: string;
    description: string;
    onRetry: () => void;
    retryLabel?: string;
    retryAriaLabel?: string;
    exceptionKind?: RecordExceptionKind;
}

/**
 * 记录页统一内嵌异常/阻断轻卡片（除前端直接 Toast 拦截外全场景复用）：
 * - 底盘：与正向/负向/中性卡片同源的晨曦暖珀三段极光底 + 左上柔光雾 + 顶边 1px 镜面折光（无 S 曲线角标）；
 * - 布局：顶行首尾锁轴（左「16px 纯净线性琥珀环叹号 + 13px/600 极简标题」，右「24px 纯白无框微浮卡 + 暖珀字重试小胶囊」）；
 * - 正文：下方左缩进与标题首字严格垂直同轴，12px/500 一句话简短说明。
 */
const RecordExceptionCard: React.FC<RecordExceptionCardProps> = ({
    title,
    description,
    onRetry,
    retryLabel = '重试',
    retryAriaLabel,
    exceptionKind,
}) => (
    <article
        role="alert"
        data-record-exception-card
        data-record-exception-kind={exceptionKind}
        data-record-incomplete-block={exceptionKind === 'incomplete' ? '' : undefined}
        data-record-network-error={exceptionKind === 'network' ? '' : undefined}
        data-record-unmatched-block={exceptionKind === 'unmatched' ? '' : undefined}
        className="tm-rec-error-card"
    >
        <div className="tm-rec-error-body">
            <div className="tm-rec-error-head">
                <div className="tm-rec-error-title-group">
                    <span className="tm-rec-error-ring-icon" aria-hidden="true">
                        <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
                            <circle cx="10" cy="10" r="8.1" stroke="currentColor" strokeWidth="1.65" />
                            <path
                                d="M10 5.5C10.55 5.5 10.96 5.94 10.9 6.48L10.6 10.65C10.56 11.04 10.31 11.32 10 11.32C9.69 11.32 9.44 11.04 9.4 10.65L9.1 6.48C9.04 5.94 9.45 5.5 10 5.5Z"
                                fill="currentColor"
                            />
                            <circle cx="10" cy="13.75" r="1.05" fill="currentColor" />
                        </svg>
                    </span>
                    <p className="tm-rec-error-title">{title}</p>
                </div>

                <button
                    type="button"
                    onClick={onRetry}
                    aria-label={retryAriaLabel ?? `${retryLabel}：${title}`}
                    className="tm-rec-error-retry-pill focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] focus-visible:ring-offset-1"
                >
                    <svg className="tm-rec-error-retry-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                        <path
                            d="M13.2 8A5.2 5.2 0 1 1 11.55 4.18"
                            stroke="currentColor"
                            strokeWidth="1.75"
                            strokeLinecap="round"
                        />
                        <path
                            d="M11.8 1.95V4.55H9.2"
                            stroke="currentColor"
                            strokeWidth="1.75"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                    </svg>
                    <span>{retryLabel}</span>
                </button>
            </div>

            <p className="tm-rec-error-desc">{description}</p>
        </div>
    </article>
);

export default RecordExceptionCard;
