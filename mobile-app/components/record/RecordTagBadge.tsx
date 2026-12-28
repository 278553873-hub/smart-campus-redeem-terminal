import React from 'react';
import { Tag } from 'lucide-react';
import type { SchoolRecordTag } from '../../../shared/recordTags';

interface RecordTagBadgeProps {
    tag: SchoolRecordTag;
    size?: 'xs' | 'sm';
    showIcon?: boolean;
    className?: string;
}

/**
 * 通用记录标签轻签（无自定义颜色，统一采用 4px 微圆角 + 线性吊牌小图标 + 晴空冷灰中性轻底，停用历史标签以虚边标识）
 */
export const RecordTagBadge: React.FC<RecordTagBadgeProps> = ({
    tag,
    size = 'xs',
    showIcon = true,
    className = '',
}) => {
    const isDisabled = tag.status === 'disabled';
    const sizeClass = size === 'sm'
        ? 'h-[22px] px-2 text-[12px] gap-1'
        : 'h-5 px-1.5 text-[11px] gap-1';

    return (
        <span
            data-record-tag-badge={tag.id}
            className={`inline-flex shrink-0 items-center rounded-[4px] border border-[var(--tm-border-subtle,#EAEFF5)] bg-[var(--tm-bg-surface-soft,#F3F6FA)] font-medium leading-none whitespace-nowrap ${
                isDisabled
                    ? 'border-dashed text-[var(--tm-text-tertiary,#697380)] opacity-80'
                    : 'text-[var(--tm-text-secondary,#55606D)]'
            } ${sizeClass} ${className}`}
        >
            {showIcon && (
                <Tag
                    className="h-2.5 w-2.5 shrink-0 text-[var(--tm-text-tertiary,#697380)]"
                    aria-hidden="true"
                />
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
