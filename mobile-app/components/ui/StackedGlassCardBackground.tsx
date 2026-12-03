import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import './StackedGlassCardBackground.css';

export const stackedGlassCardGeometry = { rearOffset: 8, notchDepth: 39, notchShift: 0.08 };
const { rearOffset, notchDepth } = stackedGlassCardGeometry;

interface StackedGlassCardBackgroundProps {
    className: string;
    notchShift?: number;
    frosted?: boolean;
}

export default function StackedGlassCardBackground({
    className,
    notchShift = stackedGlassCardGeometry.notchShift,
    frosted = false,
}: StackedGlassCardBackgroundProps) {
    const id = useId();
    const canvasRef = useRef<SVGSVGElement>(null);
    const [{ width, height }, setSize] = useState({ width: 365, height: 172 });

    useLayoutEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const updateSize = () => {
            const next = { width: canvas.clientWidth, height: canvas.clientHeight };
            if (next.width <= 0 || next.height <= 0) return;
            setSize(current => current.width === next.width && current.height === next.height ? current : next);
        };

        updateSize();
        if (typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(updateSize);
        observer.observe(canvas);
        return () => observer.disconnect();
    }, []);

    const right = width - 0.5;
    const bottom = height - 0.5;
    const front = [
        'M 0.5 18 C 0.5 7 7 0.5 18 0.5',
        `H ${width * (0.57 + notchShift)}`,
        `C ${width * (0.64 + notchShift)} 0.5 ${width * (0.62 + notchShift)} ${notchDepth} ${width * (0.68 + notchShift)} ${notchDepth}`,
        `H ${right - 16} C ${right - 7} ${notchDepth} ${right} ${notchDepth + 7} ${right} ${notchDepth + 18}`,
        `V ${bottom - 18} C ${right} ${bottom - 8} ${right - 8} ${bottom} ${right - 18} ${bottom}`,
        `H 18 C 8 ${bottom} 0.5 ${bottom - 8} 0.5 ${bottom - 18} Z`,
    ].join(' ');

    const svg = (
        <svg
            ref={canvasRef}
            className={className}
            data-frosted={frosted ? 'true' : undefined}
            viewBox={`0 0 ${width} ${height}`}
            preserveAspectRatio="none"
            aria-hidden="true"
            focusable="false"
        >
            <defs>
                <linearGradient id={`${id}-front`} x2="0" y2="1">
                    {frosted ? (
                        <>
                            <stop stopColor="#fff" stopOpacity="0.42" />
                            <stop offset="0.34" stopColor="var(--stacked-glass-front-tint, #fffdf1)" stopOpacity="0.72" />
                            <stop offset="0.64" stopColor="#fff" stopOpacity="0.95" />
                            <stop offset="1" stopColor="#fff" stopOpacity="0.99" />
                        </>
                    ) : (
                        <>
                            <stop stopColor="#fff" stopOpacity="0.6" />
                            <stop offset="0.43" stopColor="var(--stacked-glass-front-tint, #fffdf1)" stopOpacity="0.79" />
                            <stop offset="0.81" stopColor="#fff" stopOpacity="0.95" />
                        </>
                    )}
                </linearGradient>
                <linearGradient id={`${id}-rear`} x1="0.28" x2="0.72" y2="1">
                    {frosted ? (
                        <>
                            <stop stopColor="#FFF7D6" stopOpacity="0.54" />
                            <stop offset="0.35" stopColor="var(--stacked-glass-rear-start, #FFE885)" stopOpacity="0.34" />
                            <stop offset="0.65" stopColor="var(--stacked-glass-rear-end, #FFF5C8)" stopOpacity="0.16" />
                            <stop offset="1" stopColor="#fff" stopOpacity="0.12" />
                        </>
                    ) : (
                        <>
                            <stop stopColor="var(--stacked-glass-rear-start, #FFE885)" stopOpacity="0.62" />
                            <stop offset="0.3" stopColor="var(--stacked-glass-rear-mid, #F2B807)" stopOpacity="0.44" />
                            <stop offset="0.6" stopColor="var(--stacked-glass-rear-end, #FFF5C8)" stopOpacity="0.18" />
                            <stop offset="1" stopColor="#fff" stopOpacity="0.15" />
                        </>
                    )}
                </linearGradient>
                <mask id={`${id}-rear-opening`} maskUnits="userSpaceOnUse" x="0" y="0" width={width} height={height}>
                    <rect width={width} height={height} fill="white" />
                    <path d={front} fill="black" />
                </mask>
            </defs>
            <rect
                className="stacked-glass-card-rear"
                x="5"
                y={rearOffset}
                width={width - 6}
                height={height - rearOffset - 6}
                rx="18"
                fill={`url(#${id}-rear)`}
                stroke="white"
                strokeOpacity={frosted ? '0.92' : '0.9'}
                mask={`url(#${id}-rear-opening)`}
            />
            <path
                d={front}
                fill={`url(#${id}-front)`}
                stroke="white"
                strokeOpacity={frosted ? '0.96' : '0.9'}
                strokeWidth={frosted ? '1.15' : undefined}
            />
        </svg>
    );

    if (!frosted) {
        return svg;
    }

    const rearFrostStyle = {
        '--stacked-glass-rear-top': `${rearOffset}px`,
        '--stacked-glass-rear-left': `${(0.57 + notchShift) * 100}%`,
    } as React.CSSProperties;

    const frontFrostStyle = {
        '--stacked-glass-front-path': `path('${front}')`,
    } as React.CSSProperties;

    return (
        <>
            <div className="stacked-glass-card-rear-frost" style={rearFrostStyle} aria-hidden="true" />
            <div className="stacked-glass-card-frost" style={frontFrostStyle} aria-hidden="true" />
            {svg}
        </>
    );
}
