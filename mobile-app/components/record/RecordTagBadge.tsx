import React from 'react';
import { Tag } from 'lucide-react';
import { getRecordTagColorStyle, type SchoolRecordTag } from '../../../shared/recordTags';

interface RecordTagBadgeProps {
    tag: SchoolRecordTag;
    size?: 'xs' | 'sm';
    showIcon?: boolean;
    className?: string;
}

/**
 * 通用记录标签胶囊（999px 全圆角、双锚点高对比浅底色阶，停用历史标签以温和虚边标识）
 */
export const RecordTagBadge: React.FC<RecordTagBadgeProps> = ({
    tag,
    size = 'xs',
    showIcon = false,
    className = '',
}) => {
    const palette = getRecordTagColorStyle(tag.color);
    const isDisabled = tag.status === 'disabled';
    const sizeClass = size === 'sm'
        ? 'h-6 px-2.5 text-[12px] gap-1'
        : 'h-[22px] px-2 text-[11px] gap-1';

    return (
        <span
            data-record-tag-badge={tag.id}
            style={{
                backgroundColor: isDisabled ? 'var(--tm-bg-surface-soft, #F3F6FA)' : palette.softBg,
                color: isDisabled ? 'var(--tm-text-secondary, #646E7A)' : palette.text,
                borderColor: isDisabled ? 'var(--tm-border-subtle, #EAEFF5)' : palette.border,
            }}
            className={`inline-flex shrink-0 items-center rounded-full border font-semibold leading-none whitespace-nowrap ${sizeClass} ${className}`}
        >
            {showIcon && (
                <Tag className="h-2.5 w-2.5 shrink-0 opacity-80" aria-hidden="true" />
            )}
            <span>{tag.name}</span>
        </span>
    );
};

interface RecordTagBadgeListProps {
    tags: readonly SchoolRecordTag[];
    size?: 'xs' | 'sm';
    showIcon?: boolean;
    className?: string;
}

export const RecordTagBadgeList: React.FC<RecordTagBadgeListProps> = ({
    tags,
    size = 'xs',
    showIcon = false,
    className = '',
}) => {
    if (!tags.length) return null;
    return (
        <div className={`flex flex-wrap items-center gap-1.5 ${className}`}>
            {tags.map(tag => (
                <RecordTagBadge key={tag.id} tag={tag} size={size} showIcon={showIcon} />
            ))}
        </div>
    );
};

export default RecordTagBadge;
