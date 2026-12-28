import React from 'react';

interface RecordVoiceWaveIconProps {
    size?: number;
    className?: string;
}

/**
 * 轻量纯三弧声波图标（1 圆点 + 2 同心圆弧）：
 * 配合 .tm-rec-voice-btn--playing 实现微信式声波依次点亮呼吸动效。
 */
export const RecordVoiceWaveIcon: React.FC<RecordVoiceWaveIconProps> = ({
    size = 11,
    className = '',
}) => (
    <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
        className={`tm-rec-voice-wave ${className}`.trim()}
    >
        <circle className="tm-rec-voice-arc-1" cx="3.6" cy="8" r="1.3" fill="currentColor" />
        <path
            className="tm-rec-voice-arc-2"
            d="M6.8 5.2a4 4 0 0 1 0 5.6"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
        />
        <path
            className="tm-rec-voice-arc-3"
            d="M9.8 3.05a7.05 7.05 0 0 1 0 9.9"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
        />
    </svg>
);

export default RecordVoiceWaveIcon;
