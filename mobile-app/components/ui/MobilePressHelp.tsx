import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CircleHelp } from 'lucide-react';
import './MobilePressHelp.css';

export interface MobilePressHelpProps {
    label: string;
    description: string;
    title?: string;
    variant?: 'labeled' | 'icon';
    size?: 'default' | 'compact';
    ariaLabel?: string;
    themeVariables?: React.CSSProperties;
}

/** 公共轻量口径说明浮层；消费 --tm-help-tooltip-* 设计令牌，挂载至手机壳公共浮层根，支持轻点展开/收起与键盘访问。 */
export default function MobilePressHelp({
    label,
    description,
    title,
    variant = 'labeled',
    size = 'default',
    ariaLabel,
    themeVariables,
}: MobilePressHelpProps) {
    const id = useId();
    const buttonRef = useRef<HTMLButtonElement>(null);
    const tooltipRef = useRef<HTMLDivElement>(null);
    const [open, setOpen] = useState(false);
    const [root, setRoot] = useState<HTMLElement | null>(null);
    const [layout, setLayout] = useState<{
        left: number;
        top: number;
        width: number;
        arrowLeft: number;
        placement: 'top' | 'bottom';
    }>({ left: 0, top: 0, width: 248, arrowLeft: 24, placement: 'bottom' });

    useLayoutEffect(() => {
        if (!open || !buttonRef.current) return;
        const overlay = document.getElementById('teacher-mobile-overlay-root');
        const target = overlay ?? document.body;
        const bounds = overlay?.getBoundingClientRect();
        // 手机壳预览可能缩放：将屏幕坐标换回浮层根节点的布局坐标。
        const scale = bounds && target.clientWidth ? bounds.width / target.clientWidth : 1;
        const containerWidth = overlay ? target.clientWidth : window.innerWidth;
        const width = Math.min(256, containerWidth - 32);
        const anchor = buttonRef.current.getBoundingClientRect();
        const center = (anchor.left + anchor.width / 2 - (bounds?.left ?? 0)) / scale;
        const top = (anchor.top - (bounds?.top ?? 0)) / scale;
        const left = Math.max(16, Math.min(center - width / 2, containerWidth - width - 16));
        const arrowLeft = Math.max(16, Math.min(center - left, width - 16));
        setRoot(target);
        setLayout(current => ({ ...current, left, top, width, arrowLeft }));
    }, [open]);

    useLayoutEffect(() => {
        if (!open || !root || !tooltipRef.current || !buttonRef.current) return;
        const height = tooltipRef.current.offsetHeight;
        const overlay = root === document.body ? null : root;
        const bounds = overlay?.getBoundingClientRect();
        const scale = bounds && root.clientWidth ? bounds.width / root.clientWidth : 1;
        const anchor = buttonRef.current.getBoundingClientRect();
        const top = (anchor.top - (bounds?.top ?? 0)) / scale;
        const bottom = (anchor.bottom - (bounds?.top ?? 0)) / scale;
        const availableHeight = overlay ? root.clientHeight : window.innerHeight;
        const preferTop = top >= height + 24 && (bottom + height + 16 > availableHeight || variant === 'labeled');
        const placement: 'top' | 'bottom' = preferTop ? 'top' : 'bottom';
        const resolvedTop = placement === 'top'
            ? Math.max(16, top - height - 10)
            : Math.min(bottom + 8, Math.max(16, availableHeight - height - 16));
        setLayout(current => ({ ...current, top: resolvedTop, placement }));
    }, [open, root, layout.width, variant]);

    useEffect(() => {
        if (!open) return;
        const close = () => setOpen(false);
        const onPointerDown = (event: PointerEvent) => {
            const target = event.target as Node | null;
            if (target && (buttonRef.current?.contains(target) || tooltipRef.current?.contains(target))) {
                return;
            }
            close();
        };
        const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') close(); };
        window.addEventListener('pointerdown', onPointerDown, true);
        window.addEventListener('scroll', close, true);
        window.addEventListener('resize', close);
        window.addEventListener('blur', close);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            window.removeEventListener('pointerdown', onPointerDown, true);
            window.removeEventListener('scroll', close, true);
            window.removeEventListener('resize', close);
            window.removeEventListener('blur', close);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [open]);

    return (
        <>
            <button
                ref={buttonRef}
                type="button"
                aria-label={ariaLabel ?? `查看${label}说明`}
                aria-expanded={open}
                aria-describedby={id}
                onClick={event => {
                    event.stopPropagation();
                    setOpen(current => !current);
                }}
                onContextMenu={event => event.preventDefault()}
                className={`tm-help-tooltip-trigger ${variant === 'icon' ? (size === 'compact' ? 'tm-help-tooltip-trigger--icon tm-help-tooltip-trigger--icon-compact' : 'tm-help-tooltip-trigger--icon') : 'tm-help-tooltip-trigger--labeled'} ${open ? 'is-open' : ''}`}
            >
                {variant === 'icon' ? (
                    <span>
                        <CircleHelp aria-hidden="true" className={size === 'compact' ? 'h-3 w-3 shrink-0' : 'h-[15px] w-[15px] shrink-0'} strokeWidth={2} />
                    </span>
                ) : (
                    <>
                        <span>{label}</span>
                        <CircleHelp aria-hidden="true" className="h-3 w-3 shrink-0" strokeWidth={2} />
                    </>
                )}
            </button>
            <span id={id} className="sr-only">{description}</span>
            {open && root && createPortal(
                <div
                    ref={tooltipRef}
                    role="tooltip"
                    data-placement={layout.placement}
                    className="tm-help-tooltip-popover"
                    style={{
                        ...themeVariables,
                        position: root === document.body ? 'fixed' : 'absolute',
                        left: layout.left,
                        top: layout.top,
                        width: layout.width,
                    }}
                >
                    <span
                        aria-hidden="true"
                        className="tm-help-tooltip-arrow"
                        style={{ left: layout.arrowLeft }}
                    />
                    {title && <p className="tm-help-tooltip-title">{title}</p>}
                    <p className="tm-help-tooltip-body">{description}</p>
                </div>,
                root,
            )}
        </>
    );
}
