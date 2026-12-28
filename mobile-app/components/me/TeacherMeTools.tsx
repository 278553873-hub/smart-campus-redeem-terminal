import React, { useId, useRef, useState } from 'react';
import { ChevronRight, type LucideIcon } from 'lucide-react';
import './TeacherMe.css';

const SHIMMER_BADGE_PATH =
    'M 8 0.5 H 42 A 7.5 7.5 0 0 1 42 15.5 H 29.2 C 27.5 15.5 26.4 17.6 25.5 18.2 C 25.2 18.4 24.8 18.4 24.5 18.2 C 23.6 17.6 22.5 15.5 20.8 15.5 H 8 A 7.5 7.5 0 0 1 8 0.5 Z';

export type ToolShimmerBadgeTone = 'brand' | 'neutral' | 'info' | 'success';

export const ToolShimmerBadge: React.FC<{ text: string; tone?: ToolShimmerBadgeTone }> = ({ text, tone = 'brand' }) => {
    const svgId = useId().replace(/:/g, '');
    const toneClass = tone === 'brand' ? '' : ` is-${tone}`;
    const showSheen = tone === 'brand' || tone === 'info' || tone === 'success';
    return (
        <span className={`tm-tool-shimmer-badge${toneClass}`} aria-hidden="true">
            <svg className="tm-tool-shimmer-badge-svg" viewBox="0 0 50 19" preserveAspectRatio="none">
                <defs>
                    <clipPath id={`${svgId}-clip`}>
                        <path d={SHIMMER_BADGE_PATH} />
                    </clipPath>
                    <linearGradient id={`${svgId}-bg`} x1="0" y1="0" x2="1" y2="1">
                        {tone === 'success' ? (
                            <>
                                <stop offset="0%" stopColor="#E6FCEF" />
                                <stop offset="55%" stopColor="#CEF5DD" />
                                <stop offset="100%" stopColor="#B8EECB" />
                            </>
                        ) : tone === 'info' ? (
                            <>
                                <stop offset="0%" stopColor="#EAF4FF" />
                                <stop offset="55%" stopColor="#D6E9FF" />
                                <stop offset="100%" stopColor="#C2DFFF" />
                            </>
                        ) : tone === 'neutral' ? (
                            <>
                                <stop offset="0%" stopColor="#F3F6FA" />
                                <stop offset="55%" stopColor="#EAEFF5" />
                                <stop offset="100%" stopColor="#E2E8F0" />
                            </>
                        ) : (
                            <>
                                <stop offset="0%" stopColor="#FFE169" />
                                <stop offset="55%" stopColor="#FFCE26" />
                                <stop offset="100%" stopColor="#F5B700" />
                            </>
                        )}
                    </linearGradient>
                    <linearGradient id={`${svgId}-sheen`} x1="0" y1="0" x2="1" y2="0.2">
                        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
                        <stop offset="40%" stopColor="#FFFFFF" stopOpacity={tone === 'brand' ? '0.48' : '0.55'} />
                        <stop offset="52%" stopColor="#FFFFFF" stopOpacity="0.95" />
                        <stop offset="68%" stopColor="#FFFFFF" stopOpacity={tone === 'brand' ? '0.38' : '0.42'} />
                        <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                    </linearGradient>
                </defs>
                <path d={SHIMMER_BADGE_PATH} fill={`url(#${svgId}-bg)`} />
                {showSheen && (
                    <g clipPath={`url(#${svgId}-clip)`}>
                        <rect
                            className="tm-tool-shimmer-badge-sheen"
                            x="-24"
                            y="-2"
                            width="22"
                            height="24"
                            fill={`url(#${svgId}-sheen)`}
                        />
                    </g>
                )}
            </svg>
            <span className="tm-tool-shimmer-badge-text">{text}</span>
        </span>
    );
};

export type TeacherMeCoreLayoutMode = 'split' | 'unified' | 'adaptive';
export type TeacherMeRolePreviewMode =
    | 'account'
    | 'leader-both'
    | 'leader-student'
    | 'leader-class'
    | 'headteacher'
    | 'subject-teacher';

export interface MenuEntry<TId extends string = string> {
    id: TId;
    title: string;
    subtitle?: string;
    shortLabel?: string;
    labelLines?: readonly string[];
    icon?: LucideIcon;
    imageSrc?: string;
    imageAlt?: string;
    imageClassName?: string;
    cornerBadgeText?: string;
    cornerBadgeTone?: ToolShimmerBadgeTone;
    tone?: 'sky' | 'gold' | 'apricot' | 'headteacher' | 'principal';
    onClick?: () => void;
    plainImage?: boolean;
}

/** AI 助理区：默认 2 列半宽规格（单助理不拉伸）；adaptive 模式下 1 项自动切为专属全宽横幅卡，2 项保持半宽双卡。 */
export const AssistantEntryRow: React.FC<{ items: readonly MenuEntry[]; adaptive?: boolean }> = ({
    items,
    adaptive = false,
}) => {
    if (items.length === 0) return null;

    if (adaptive && items.length === 1) {
        const item = items[0];
        const roleClass = item.tone === 'principal'
            ? 'tm-me-ai-card--principal'
            : 'tm-me-ai-card--headteacher';
        return (
            <div aria-label="AI 助理">
                <button
                    type="button"
                    aria-label={item.title}
                    onClick={item.onClick}
                    className={`tm-me-ai-banner ${roleClass} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)]`}
                >
                    {item.imageSrc && (
                        <span className="tm-me-ai-avatar tm-me-ai-avatar--lg">
                            <img src={item.imageSrc} alt={item.imageAlt ?? item.title} />
                        </span>
                    )}
                    <span className="flex min-w-0 flex-1 items-center gap-1.5">
                        <span className="truncate text-[14.5px] font-bold leading-tight text-[var(--tm-text-primary)]">
                            {item.title}
                        </span>
                        <span className="tm-me-ai-pill" aria-hidden="true">AI</span>
                    </span>
                    <span className="tm-me-ai-banner-action" aria-hidden="true">
                        <span>查看</span>
                        <ChevronRight className="h-3.5 w-3.5" strokeWidth={2.2} />
                    </span>
                </button>
            </div>
        );
    }

    return (
        <div className="tm-me-ai-grid" aria-label="AI 助理">
            {items.map(item => {
                const roleClass = item.tone === 'principal'
                    ? 'tm-me-ai-card--principal'
                    : 'tm-me-ai-card--headteacher';
                return (
                    <button
                        key={item.id}
                        type="button"
                        aria-label={item.title}
                        onClick={item.onClick}
                        className={`tm-me-ai-card ${roleClass} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)]`}
                    >
                        {item.imageSrc && (
                            <span className="tm-me-ai-avatar">
                                <img src={item.imageSrc} alt={item.imageAlt ?? item.title} />
                            </span>
                        )}
                        <span className="flex min-w-0 flex-1 items-center gap-1">
                            <span className="truncate text-[13.5px] font-bold leading-tight text-[var(--tm-text-primary)]">
                                {item.title}
                            </span>
                            <span className="tm-me-ai-pill" aria-hidden="true">AI</span>
                        </span>
                    </button>
                );
            })}
        </div>
    );
};

/** 报表与报告轻磨砂卡：默认固定 4 列与下方「更多工具」垂直对齐；adaptive 模式下按 1/2/3 项自适应形态，零空位。 */
export const ReportEntryCard: React.FC<{ items: readonly MenuEntry[]; adaptive?: boolean }> = ({
    items,
    adaptive = false,
}) => {
    if (items.length === 0) return null;

    const getToneClass = (tone: MenuEntry['tone']) => (
        tone === 'sky'
            ? 'tm-me-report-tile--sky'
            : tone === 'apricot'
                ? 'tm-me-report-tile--apricot'
                : 'tm-me-report-tile--gold'
    );

    if (adaptive && items.length === 1) {
        const item = items[0];
        return (
            <section aria-label="报表与报告">
                <button
                    type="button"
                    aria-label={item.cornerBadgeText ? `${item.title}，${item.cornerBadgeText}` : item.title}
                    onClick={item.onClick}
                    className={`tm-me-frosted-card tm-me-report-banner ${getToneClass(item.tone)} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)]`}
                >
                    {item.cornerBadgeText && (
                        <ToolShimmerBadge text={item.cornerBadgeText} tone={item.cornerBadgeTone} />
                    )}
                    {item.imageSrc && (
                        <img
                            src={item.imageSrc}
                            alt={item.imageAlt ?? item.title}
                            className="tm-me-report-art"
                        />
                    )}
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="truncate text-[14px] font-semibold leading-5 text-[var(--tm-text-primary)]">
                            {item.title}
                        </span>
                        {item.subtitle && (
                            <span className="truncate text-[11.5px] font-medium leading-4 text-[var(--tm-text-secondary)]">
                                {item.subtitle}
                            </span>
                        )}
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[var(--tm-text-disabled)]" aria-hidden="true" />
                </button>
            </section>
        );
    }

    if (adaptive && items.length === 2) {
        return (
            <section className="tm-me-report-pair-grid" aria-label="报表与报告">
                {items.map(item => {
                    const displayLabel = item.shortLabel ?? item.labelLines?.[0] ?? item.title;
                    return (
                        <button
                            key={item.id}
                            type="button"
                            aria-label={item.cornerBadgeText ? `${item.title}，${item.cornerBadgeText}` : item.title}
                            onClick={item.onClick}
                            className={`tm-me-frosted-card tm-me-report-pair-card ${getToneClass(item.tone)} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)]`}
                        >
                            {item.cornerBadgeText && (
                                <ToolShimmerBadge text={item.cornerBadgeText} tone={item.cornerBadgeTone} />
                            )}
                            {item.imageSrc && (
                                <img
                                    src={item.imageSrc}
                                    alt={item.imageAlt ?? item.title}
                                    className="tm-me-report-art"
                                />
                            )}
                            <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold leading-tight text-[var(--tm-text-primary)]">
                                {displayLabel}
                            </span>
                            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--tm-text-disabled)]" aria-hidden="true" />
                        </button>
                    );
                })}
            </section>
        );
    }

    return (
        <section className="tm-me-frosted-card" aria-label="报表与报告">
            <div className={`tm-me-report-grid${adaptive && items.length === 3 ? ' tm-me-report-grid--3col' : ''}`}>
                {items.map(item => {
                    const displayLabel = item.shortLabel ?? item.labelLines?.[0] ?? item.title;
                    return (
                        <button
                            key={item.id}
                            type="button"
                            aria-label={item.cornerBadgeText ? `${item.title}，${item.cornerBadgeText}` : item.title}
                            onClick={item.onClick}
                            className={`tm-me-report-tile ${getToneClass(item.tone)} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)]`}
                        >
                            {item.cornerBadgeText && (
                                <ToolShimmerBadge
                                    text={item.cornerBadgeText}
                                    tone={item.cornerBadgeTone}
                                />
                            )}
                            {item.imageSrc && (
                                <img
                                    src={item.imageSrc}
                                    alt={item.imageAlt ?? item.title}
                                    className="tm-me-report-art"
                                />
                            )}
                            <span className="truncate text-[12.5px] font-semibold leading-[16px] text-[var(--tm-text-primary)]">
                                {displayLabel}
                            </span>
                        </button>
                    );
                })}
            </div>
        </section>
    );
};

/** 合并四列核心入口卡：第一行（固定 4 列）放置 AI 助理与高频评价报表；第二行（固定 4 列）独立承接低频期末报告。 */
export const UnifiedCoreEntryCard: React.FC<{
    primaryItems: readonly MenuEntry[];
    secondaryItems: readonly MenuEntry[];
}> = ({ primaryItems, secondaryItems }) => {
    if (primaryItems.length === 0 && secondaryItems.length === 0) return null;

    const renderTile = (item: MenuEntry) => {
        const isAssistant = item.tone === 'headteacher' || item.tone === 'principal';
        const displayLabel = item.shortLabel ?? item.labelLines?.[0] ?? item.title;
        const toneClass = item.tone === 'sky'
            ? 'tm-me-report-tile--sky'
            : item.tone === 'apricot'
                ? 'tm-me-report-tile--apricot'
                : 'tm-me-report-tile--gold';

        return (
            <button
                key={item.id}
                type="button"
                aria-label={item.cornerBadgeText ? `${item.title}，${item.cornerBadgeText}` : item.title}
                onClick={item.onClick}
                className={`tm-me-unified-tile ${isAssistant ? '' : toneClass} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)]`}
            >
                {item.cornerBadgeText && (
                    <ToolShimmerBadge
                        text={item.cornerBadgeText}
                        tone={item.cornerBadgeTone}
                    />
                )}
                <span className="tm-me-unified-icon-wrap">
                    {isAssistant && item.imageSrc ? (
                        <>
                            <span
                                className={`tm-me-unified-ai-avatar ${
                                    item.tone === 'principal'
                                        ? 'tm-me-unified-ai-avatar--principal'
                                        : 'tm-me-unified-ai-avatar--headteacher'
                                }`}
                            >
                                <img src={item.imageSrc} alt={item.imageAlt ?? item.title} />
                            </span>
                            <span
                                className={`tm-me-unified-ai-tag ${
                                    item.tone === 'principal'
                                        ? 'tm-me-unified-ai-tag--principal'
                                        : 'tm-me-unified-ai-tag--headteacher'
                                }`}
                                aria-hidden="true"
                            >
                                AI
                            </span>
                        </>
                    ) : item.imageSrc ? (
                        <img
                            src={item.imageSrc}
                            alt={item.imageAlt ?? item.title}
                            className="tm-me-report-art"
                        />
                    ) : null}
                </span>
                <span className="max-w-full truncate text-[12px] font-semibold leading-[16px] text-[var(--tm-text-primary)]">
                    {displayLabel}
                </span>
            </button>
        );
    };

    return (
        <section className="tm-me-frosted-card tm-me-unified-card" aria-label="核心助理与报表">
            {primaryItems.length > 0 && (
                <div className="tm-me-unified-grid" aria-label="助理与评价报表">
                    {primaryItems.map(renderTile)}
                </div>
            )}
            {primaryItems.length > 0 && secondaryItems.length > 0 && (
                <div className="tm-me-unified-divider" aria-hidden="true" />
            )}
            {secondaryItems.length > 0 && (
                <div className="tm-me-unified-grid" aria-label="期末报告">
                    {secondaryItems.map(renderTile)}
                </div>
            )}
        </section>
    );
};

const MORE_TOOLS_PAGE_SIZE = 8;

/** 更多工具轻磨砂卡：所有版本统一 4 列浅灰托盘网格（不区分颜色）；超 8 项自动左右滑屏并显示底部圆点。 */
export const MoreToolsCard: React.FC<{ title?: string; items: readonly MenuEntry[] }> = ({
    title = '更多工具',
    items,
}) => {
    const carouselRef = useRef<HTMLDivElement>(null);
    const dragStateRef = useRef<{ active: boolean; startX: number; startScroll: number; dragged: boolean }>({
        active: false,
        startX: 0,
        startScroll: 0,
        dragged: false,
    });
    const suppressClickRef = useRef(false);
    const [activePage, setActivePage] = useState(0);

    if (items.length === 0) return null;

    const pages: MenuEntry[][] = [];
    for (let i = 0; i < items.length; i += MORE_TOOLS_PAGE_SIZE) {
        pages.push(items.slice(i, i + MORE_TOOLS_PAGE_SIZE));
    }

    const handleScroll = () => {
        const track = carouselRef.current;
        if (!track || track.clientWidth <= 0) return;
        const nextPage = Math.max(0, Math.min(pages.length - 1, Math.round(track.scrollLeft / track.clientWidth)));
        if (nextPage !== activePage) setActivePage(nextPage);
    };

    const goToPage = (pageIndex: number) => {
        const track = carouselRef.current;
        if (!track) return;
        setActivePage(pageIndex);
        track.scrollTo({ left: pageIndex * track.clientWidth, behavior: 'smooth' });
    };

    const finishPointerDrag = (event?: React.PointerEvent<HTMLDivElement>) => {
        const drag = dragStateRef.current;
        const track = carouselRef.current;
        if (!drag.active || !track) return;
        drag.active = false;
        if (!drag.dragged) return;
        if (event && track.hasPointerCapture(event.pointerId)) {
            track.releasePointerCapture(event.pointerId);
        }
        const width = track.clientWidth || 1;
        const targetPage = Math.max(0, Math.min(pages.length - 1, Math.round(track.scrollLeft / width)));
        track.style.scrollBehavior = 'smooth';
        track.style.scrollSnapType = 'x mandatory';
        track.scrollTo({ left: targetPage * width, behavior: 'smooth' });
        setActivePage(targetPage);
        suppressClickRef.current = true;
        window.setTimeout(() => { suppressClickRef.current = false; }, 80);
    };

    return (
        <section className="tm-me-frosted-card">
            <div className="px-[15px] pt-[13px]">
                <h3 className="text-[length:var(--tm-font-size-card-title)] font-semibold leading-snug text-[var(--tm-text-primary)]">
                    {title}
                </h3>
            </div>
            <div
                ref={carouselRef}
                className="tm-me-carousel"
                onScroll={handleScroll}
                onPointerDown={event => {
                    if (pages.length <= 1 || event.pointerType !== 'mouse' || event.button !== 0) return;
                    const track = carouselRef.current;
                    if (!track) return;
                    dragStateRef.current = {
                        active: true,
                        startX: event.clientX,
                        startScroll: track.scrollLeft,
                        dragged: false,
                    };
                }}
                onPointerMove={event => {
                    const drag = dragStateRef.current;
                    const track = carouselRef.current;
                    if (!drag.active || !track) return;
                    const dx = event.clientX - drag.startX;
                    if (!drag.dragged) {
                        if (Math.abs(dx) <= 6) return;
                        drag.dragged = true;
                        track.style.scrollSnapType = 'none';
                        track.style.scrollBehavior = 'auto';
                        track.setPointerCapture(event.pointerId);
                    }
                    track.scrollLeft = drag.startScroll - dx;
                }}
                onPointerUp={finishPointerDrag}
                onPointerCancel={finishPointerDrag}
            >
                {pages.map((pageItems, pageIndex) => (
                    <div key={pageIndex} className="tm-me-carousel-slide">
                        {pageItems.map(item => {
                            const Icon = item.icon;
                            const displayLabel = item.shortLabel ?? item.labelLines?.[0] ?? item.title;
                            return (
                                <button
                                    key={item.id}
                                    type="button"
                                    aria-label={item.title}
                                    onClick={event => {
                                        if (suppressClickRef.current) {
                                            event.preventDefault();
                                            return;
                                        }
                                        item.onClick?.();
                                    }}
                                    className="tm-me-more-btn focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)]"
                                >
                                    {Icon && (
                                        <span className="tm-me-tool-tray" aria-hidden="true">
                                            <Icon size={19} strokeWidth={1.85} absoluteStrokeWidth />
                                        </span>
                                    )}
                                    <span className="max-w-[72px] truncate text-[11.5px] font-medium leading-4 text-[var(--tm-text-primary)]">
                                        {displayLabel}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                ))}
            </div>
            {pages.length > 1 ? (
                <div className="tm-me-carousel-dots" role="tablist" aria-label="更多工具分页">
                    {pages.map((_, idx) => (
                        <button
                            key={idx}
                            type="button"
                            role="tab"
                            aria-selected={idx === activePage}
                            aria-label={`第 ${idx + 1} 页`}
                            onClick={() => goToPage(idx)}
                            className={`tm-me-carousel-dot${idx === activePage ? ' is-active' : ''}`}
                        />
                    ))}
                </div>
            ) : (
                <div className="h-2" aria-hidden="true" />
            )}
        </section>
    );
};

interface ToolSectionProps {
    title: string;
    children: React.ReactNode;
}

const secondaryIconClass = 'bg-[var(--tm-brand-primary-soft)] text-[var(--tm-brand-primary-strong)]';

export const ToolSection: React.FC<ToolSectionProps> = ({ title, children }) => (
    <section className="tm-me-frosted-card p-4">
        <h3 className="text-[length:var(--tm-font-size-card-title)] font-semibold leading-snug text-[var(--tm-text-primary)]">
            {title}
        </h3>
        {children}
    </section>
);

export const ToolGrid: React.FC<{ items: MenuEntry[]; columns?: 2 | 3 | 4; variant?: 'primary' | 'secondary' | 'outline' }> = ({ items, columns = 4, variant = 'primary' }) => (
    <div className={`teacher-me-tool-grid mt-3 grid ${columns === 4 ? 'grid-cols-4' : columns === 3 ? 'grid-cols-3' : 'grid-cols-2'} gap-x-2 ${variant === 'primary' ? 'gap-y-3' : 'gap-y-2.5'}`}>
        {items.map(item => {
            const Icon = item.icon;
            const isOutline = variant === 'outline';
            const displayLabel = item.shortLabel ?? item.labelLines?.[0] ?? item.title;
            return (
                <button
                    key={item.id}
                    type="button"
                    aria-label={item.title}
                    onClick={item.onClick}
                    className="tm-me-more-btn focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)]"
                >
                    {Icon && (
                        <span className={isOutline ? 'tm-me-tool-tray' : `flex h-11 w-11 items-center justify-center rounded-[var(--tm-radius-card)] ${secondaryIconClass}`} aria-hidden="true">
                            <Icon size={19} strokeWidth={1.85} absoluteStrokeWidth />
                        </span>
                    )}
                    <span className="max-w-[72px] truncate text-[11.5px] font-medium leading-4 text-[var(--tm-text-primary)]">
                        {displayLabel}
                    </span>
                </button>
            );
        })}
    </div>
);
