import React from 'react';
import { ChevronRight, type LucideIcon } from 'lucide-react';
import type { TeacherServiceToolId } from '../../domain/teacherSpaceAccess';
import './TeacherMe.css';

export interface TeacherMeServiceItem {
    id: TeacherServiceToolId | 'settings';
    title: string;
    description?: string;
    ariaLabel?: string;
    tone?: 'brand' | 'neutral';
    icon: LucideIcon;
    onClick?: () => void;
}

interface TeacherMeServiceCardProps {
    items: readonly TeacherMeServiceItem[];
}

const TeacherMeServiceCard: React.FC<TeacherMeServiceCardProps> = ({ items }) => {
    if (items.length === 0) return null;

    return (
        <section
            aria-label="快捷服务入口"
            className="tm-me-frosted-card"
        >
            <div className="tm-me-list-wrap">
                {items.map((item, idx) => {
                    const Icon = item.icon;
                    const iconClass = item.tone === 'brand'
                        ? 'tm-me-list-icon tm-me-list-icon--brand'
                        : 'tm-me-list-icon';

                    return (
                        <React.Fragment key={item.id}>
                            {idx > 0 && <div className="tm-me-list-divider" aria-hidden="true" />}
                            <button
                                type="button"
                                aria-label={item.ariaLabel ?? item.title}
                                onClick={item.onClick}
                                className="tm-me-list-row focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)]"
                            >
                                <span className={iconClass} aria-hidden="true">
                                    <Icon size={17} strokeWidth={1.85} absoluteStrokeWidth />
                                </span>
                                <span className="min-w-0 flex-1 truncate text-[length:var(--tm-font-size-body)] font-medium text-[var(--tm-text-primary)]">
                                    {item.title}
                                </span>
                                <ChevronRight className="h-4 w-4 shrink-0 text-[var(--tm-text-disabled)]" aria-hidden="true" />
                            </button>
                        </React.Fragment>
                    );
                })}
            </div>
        </section>
    );
};

export default TeacherMeServiceCard;
