import React from 'react';
import { normalizeIndicatorParts } from '../../domain/teacherRecordLogModel';

interface RecordIndicatorPathProps {
    label: string;
    className?: string;
}

/**
 * 三级指标路径：遵循单行尾部保真原则，窄屏仅压缩一、二级文字，
 * 第三级核心行为指标永不截断，DOM 内保留完整文案供读屏与复制读取。
 */
const RecordIndicatorPath: React.FC<RecordIndicatorPathProps> = ({ label, className = '' }) => {
    const parts = normalizeIndicatorParts(label);
    if (parts.length === 0) return null;

    return (
        <span
            aria-label={`评价指标：${parts.join('，')}`}
            className={`flex min-w-0 items-center whitespace-nowrap text-[length:var(--tm-font-size-meta)] leading-5 ${className}`}
        >
            {parts.map((part, index) => {
                const isLeaf = index === parts.length - 1;
                return (
                    <React.Fragment key={`${part}-${index}`}>
                        {index > 0 && (
                            <span
                                aria-hidden="true"
                                className="shrink-0 px-1 text-[var(--tm-record-indicator-sep)]"
                            >
                                ›
                            </span>
                        )}
                        <span
                            className={
                                isLeaf
                                    ? 'shrink-0 font-semibold text-[var(--tm-text-primary)]'
                                    : 'min-w-0 truncate font-medium text-[var(--tm-text-secondary)]'
                            }
                        >
                            {part}
                        </span>
                    </React.Fragment>
                );
            })}
        </span>
    );
};

export default RecordIndicatorPath;
