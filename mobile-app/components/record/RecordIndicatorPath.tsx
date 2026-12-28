import React from 'react';
import { normalizeIndicatorParts } from '../../domain/teacherRecordLogModel';

interface RecordIndicatorPathProps {
    label: string;
    className?: string;
}

/**
 * 三级指标路径：1/2/3 级保持统一字号（12px）、字重（500）与主文字色，
 * 用 `-` 清晰拼接，保证扫视清爽且自然换行不丢关键行为词。
 */
const RecordIndicatorPath: React.FC<RecordIndicatorPathProps> = ({ label, className = '' }) => {
    const parts = normalizeIndicatorParts(label);
    if (parts.length === 0) return null;

    const fullPath = parts.join('-');

    return (
        <span
            aria-label={`评价指标：${parts.join('，')}`}
            className={`min-w-0 flex-1 break-words text-[12px] font-medium leading-[18px] text-[var(--tm-record-body-text,var(--tm-text-primary))] ${className}`}
        >
            {fullPath}
        </span>
    );
};

export default RecordIndicatorPath;
