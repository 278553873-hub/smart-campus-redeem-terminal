import React from 'react';
import { Building2, ChevronDown, UserRound, UsersRound } from 'lucide-react';
import type { TeacherSpaceType } from '../domain/teacherSpaceAccess';

interface ClassSourceTriggerProps {
    name: string;
    type: TeacherSpaceType;
    onClick?: () => void;
    expanded?: boolean;
    className?: string;
    variant?: 'surface' | 'quiet' | 'inline';
    density?: 'default' | 'compact';
    canSwitch?: boolean;
}

const SOURCE_ICONS = {
    personal: UserRound,
    collaboration: UsersRound,
    school: Building2,
} satisfies Record<TeacherSpaceType, typeof UserRound>;

const SwitchCaretIcon: React.FC = () => (
    <svg
        width="9"
        height="9"
        viewBox="0 0 12 12"
        fill="currentColor"
        className="shrink-0 text-[var(--tm-text-secondary)] opacity-85"
        aria-hidden="true"
    >
        <path d="M2.2 3.6C1.6 3.6 1.25 4.3 1.65 4.8L5.35 9.2C5.68 9.6 6.32 9.6 6.65 9.2L10.35 4.8C10.75 4.3 10.4 3.6 9.8 3.6H2.2Z" />
    </svg>
);

export const ClassSourceIcon: React.FC<{
    type: TeacherSpaceType;
    className?: string;
    strokeWidth?: number;
}> = ({ type, className, strokeWidth = 2.2 }) => {
    const SourceIcon = SOURCE_ICONS[type];
    return <SourceIcon className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
};

const ClassSourceTrigger: React.FC<ClassSourceTriggerProps> = ({
    name,
    type,
    onClick,
    expanded,
    className = '',
    variant = 'surface',
    density = 'default',
    canSwitch = true,
}) => {
    if (variant === 'inline') {
        const inlineInner = (
            <span className="inline-flex max-w-full items-center gap-1.5 text-[13px] font-medium leading-[18px] text-[var(--tm-text-secondary)]">
                <ClassSourceIcon
                    type={type}
                    className="h-[13.5px] w-[13.5px] shrink-0 text-[var(--tm-text-tertiary)]"
                    strokeWidth={1.95}
                />
                <span className="min-w-0 truncate">{name}</span>
                {canSwitch && (
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center">
                        <SwitchCaretIcon />
                    </span>
                )}
            </span>
        );

        if (!canSwitch || !onClick) {
            return (
                <span className={`inline-flex min-h-6 max-w-full items-center text-left ${className}`}>
                    {inlineInner}
                </span>
            );
        }

        return (
            <button
                type="button"
                onClick={onClick}
                className={`-my-2 inline-flex min-h-11 max-w-full items-center text-left [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] rounded-[var(--tm-radius-control)] ${className}`}
                aria-label={`切换班级来源，当前${name}`}
                aria-expanded={expanded}
            >
                {inlineInner}
            </button>
        );
    }

    const isCompactSurface = variant === 'surface' && density === 'compact';
    const variantClass = variant === 'quiet'
        ? 'gap-1.5 rounded-[var(--tm-radius-control)] px-1 text-[13px] font-medium text-[var(--tm-text-secondary)] shadow-none'
        : isCompactSurface
            ? 'group text-[13px] font-semibold text-[var(--tm-text-primary)]'
            : 'gap-2 rounded-full bg-[var(--tm-bg-surface-glass)] px-3.5 text-[13px] font-semibold text-[var(--tm-text-primary)] [box-shadow:var(--tm-shadow-control)]';

    const content = (
        <>
            <ClassSourceIcon type={type} className={`h-4 w-4 shrink-0 ${variant === 'quiet' ? 'text-[var(--tm-text-tertiary)]' : 'text-[var(--tm-action-icon-neutral)]'}`} />
            <span className="min-w-0 truncate">{name}</span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--tm-text-disabled)]" strokeWidth={2.2} />
        </>
    );

    return (
        <button
            type="button"
            onClick={onClick}
            className={`inline-flex min-h-11 max-w-full items-center text-left ${variantClass} ${className}`}
            aria-label={`切换班级来源，当前${name}`}
            aria-expanded={expanded}
        >
            {isCompactSurface ? (
                <span className="inline-flex h-8 max-w-full items-center gap-2 rounded-full bg-[var(--tm-bg-surface-glass)] px-3 [box-shadow:var(--tm-shadow-control)]">
                    {content}
                </span>
            ) : content}
        </button>
    );
};

export default ClassSourceTrigger;
