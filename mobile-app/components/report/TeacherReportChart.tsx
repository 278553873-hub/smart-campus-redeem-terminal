import React, { useEffect, useRef, useState } from 'react';
import type { EChartsCoreOption, EChartsType } from 'echarts/core';
import { teacherTypographySemantic } from '../../styles/teacherMobileTokens';

type EChartsRuntime = typeof import('echarts/core');

let teacherReportChartRuntimePromise: Promise<EChartsRuntime> | null = null;

const loadTeacherReportChartRuntime = async () => {
    if (!teacherReportChartRuntimePromise) {
        teacherReportChartRuntimePromise = Promise.all([
            import('echarts/core'),
            import('echarts/charts'),
            import('echarts/components'),
            import('echarts/renderers'),
        ]).then(([echartsCore, charts, components, renderers]) => {
            echartsCore.use([
                charts.BarChart,
                charts.LineChart,
                charts.PieChart,
                components.GridComponent,
                components.LegendComponent,
                components.TooltipComponent,
                renderers.CanvasRenderer,
            ]);
            return echartsCore;
        });
    }

    return teacherReportChartRuntimePromise;
};

export type TeacherReportChartColor =
    | 'data'
    | 'brand'
    | 'secondary'
    | 'reward'
    | 'positive'
    | 'warning'
    | 'negative'
    | 'virtue'
    | 'wisdom'
    | 'fitness'
    | 'aesthetic'
    | 'labor'
    | 'indicator1'
    | 'indicator2'
    | 'indicator3'
    | 'indicator4'
    | 'indicator5'
    | 'indicator6'
    | 'indicator7'
    | 'indicator8'
    | 'indicator9'
    | 'indicator10'
    | 'peer'
    | 'total';

interface TeacherReportChartTheme {
    colors: Record<TeacherReportChartColor, string>;
    labelColors: Record<TeacherReportChartColor, string>;
    textPrimary: string;
    textSecondary: string;
    axisText: string;
    axisFontFamily: string;
    axisFontWeight?: number;
    valueFontFamily: string;
    valueFontSize?: number;
    axisPointerColor: string;
    gridLine: string;
    tooltip: string;
    surface: string;
    lineGradientTo: string;
    areaStart: string;
    areaEnd: string;
    highlightBg: string;
    highlightText: string;
    highlightHalo: string;
    highlightFontSize: number;
    highlightRadius: number;
    xAxisFontSize: number;
    yAxisFontSize: number;
    mutedOpacity: number;
    spacing: { xs: number; sm: number; md: number; lg: number };
}

const normalizeChartColor = (value: string): string => {
    const match = /^rgb\(\s*(\d+)\s+(\d+)\s+(\d+)\s*\/\s*([\d.]+)(%?)\s*\)$/i.exec(value);
    if (!match) return value;
    const [, r, g, b, alphaRaw, isPercent] = match;
    const alpha = isPercent ? Number(alphaRaw) / 100 : Number(alphaRaw);
    if (!Number.isFinite(alpha)) return value;
    return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
};

const readToken = (style: CSSStyleDeclaration, name: string) => normalizeChartColor(style.getPropertyValue(name).trim());

const readChartTheme = (element: HTMLElement): TeacherReportChartTheme => {
    const style = getComputedStyle(element);

    return {
        colors: {
            data: readToken(style, '--tm-chart-data-default'),
            brand: readToken(style, '--tm-brand-primary'),
            secondary: readToken(style, '--tm-brand-secondary'),
            reward: readToken(style, '--tm-brand-reward'),
            positive: readToken(style, '--tm-chart-positive'),
            warning: readToken(style, '--tm-chart-warning'),
            negative: readToken(style, '--tm-chart-negative'),
            virtue: readToken(style, '--tm-chart-edu-virtue'),
            wisdom: readToken(style, '--tm-chart-edu-wisdom'),
            fitness: readToken(style, '--tm-chart-edu-fitness'),
            aesthetic: readToken(style, '--tm-chart-edu-aesthetic'),
            labor: readToken(style, '--tm-chart-edu-labor'),
            indicator1: readToken(style, '--tm-chart-indicator-1'),
            indicator2: readToken(style, '--tm-chart-indicator-2'),
            indicator3: readToken(style, '--tm-chart-indicator-3'),
            indicator4: readToken(style, '--tm-chart-indicator-4'),
            indicator5: readToken(style, '--tm-chart-indicator-5'),
            indicator6: readToken(style, '--tm-chart-indicator-6'),
            indicator7: readToken(style, '--tm-chart-indicator-7'),
            indicator8: readToken(style, '--tm-chart-indicator-8'),
            indicator9: readToken(style, '--tm-chart-indicator-9'),
            indicator10: readToken(style, '--tm-chart-indicator-10'),
            peer: readToken(style, '--tm-chart-series-peer'),
            total: readToken(style, '--tm-chart-series-total'),
        },
        labelColors: {
            data: readToken(style, '--tm-chart-data-default-text'),
            brand: readToken(style, '--tm-brand-primary-strong'),
            secondary: readToken(style, '--tm-brand-secondary-strong'),
            reward: readToken(style, '--tm-brand-reward-strong'),
            positive: readToken(style, '--tm-chart-positive-text'),
            warning: readToken(style, '--tm-chart-warning-text'),
            negative: readToken(style, '--tm-chart-negative-text'),
            virtue: readToken(style, '--tm-text-primary'),
            wisdom: readToken(style, '--tm-text-primary'),
            fitness: readToken(style, '--tm-text-primary'),
            aesthetic: readToken(style, '--tm-text-primary'),
            labor: readToken(style, '--tm-text-primary'),
            indicator1: readToken(style, '--tm-text-primary'),
            indicator2: readToken(style, '--tm-text-primary'),
            indicator3: readToken(style, '--tm-text-primary'),
            indicator4: readToken(style, '--tm-text-primary'),
            indicator5: readToken(style, '--tm-text-primary'),
            indicator6: readToken(style, '--tm-text-primary'),
            indicator7: readToken(style, '--tm-text-primary'),
            indicator8: readToken(style, '--tm-text-primary'),
            indicator9: readToken(style, '--tm-text-primary'),
            indicator10: readToken(style, '--tm-text-primary'),
            peer: readToken(style, '--tm-text-secondary'),
            total: readToken(style, '--tm-chart-series-total'),
        },
        textPrimary: readToken(style, '--tm-text-primary'),
        textSecondary: readToken(style, '--tm-text-secondary'),
        axisText: readToken(style, '--tm-chart-axis-text') || readToken(style, '--tm-text-secondary'),
        axisFontFamily: readToken(style, '--tm-font-family-body'),
        axisFontWeight: Number.parseInt(readToken(style, '--tm-chart-axis-font-weight'), 10) || undefined,
        valueFontFamily: readToken(style, '--tm-chart-value-font-family'),
        valueFontSize: Number.parseInt(readToken(style, '--tm-chart-value-font-size'), 10) || undefined,
        axisPointerColor: readToken(style, '--tm-chart-pointer-line') || readToken(style, '--tm-chart-grid'),
        gridLine: readToken(style, '--tm-chart-grid'),
        tooltip: readToken(style, '--tm-chart-tooltip'),
        surface: readToken(style, '--tm-bg-surface'),
        lineGradientTo: readToken(style, '--tm-chart-line-gradient-to'),
        areaStart: readToken(style, '--tm-chart-area-start'),
        areaEnd: readToken(style, '--tm-chart-area-end'),
        highlightBg: readToken(style, '--tm-chart-highlight-bg'),
        highlightText: readToken(style, '--tm-chart-highlight-text'),
        highlightHalo: readToken(style, '--tm-chart-highlight-halo'),
        highlightFontSize: Number.parseInt(readToken(style, '--tm-chart-highlight-font-size'), 10) || 11,
        highlightRadius: Number.parseInt(readToken(style, '--tm-chart-highlight-radius'), 10) || 6,
        xAxisFontSize: Number.parseInt(readToken(style, '--tm-chart-xaxis-font-size'), 10) || 10,
        yAxisFontSize: Number.parseInt(readToken(style, '--tm-chart-yaxis-font-size'), 10) || 9,
        mutedOpacity: Number.parseFloat(readToken(style, '--tm-chart-series-muted-opacity')) || 0.4,
        spacing: {
            xs: Number.parseFloat(readToken(style, '--tm-space-1')),
            sm: Number.parseFloat(readToken(style, '--tm-space-2')),
            md: Number.parseFloat(readToken(style, '--tm-space-3')),
            lg: Number.parseFloat(readToken(style, '--tm-space-4')),
        },
    };
};

interface TeacherReportChartProps {
    ariaLabel: string;
    className: string;
    optionKey: string;
    createOption: (theme: TeacherReportChartTheme) => EChartsCoreOption;
    onItemSelect?: (name: string) => void;
}

const TeacherReportChart: React.FC<TeacherReportChartProps> = ({
    ariaLabel,
    className,
    optionKey,
    createOption,
    onItemSelect,
}) => {
    const chartRef = useRef<HTMLDivElement | null>(null);
    const chartInstanceRef = useRef<EChartsType | null>(null);
    const [chartReady, setChartReady] = useState(false);

    useEffect(() => {
        if (!chartRef.current) return;

        let disposed = false;
        let resizeObserver: ResizeObserver | null = null;

        const loadChart = async () => {
            const echartsCore = await loadTeacherReportChartRuntime();
            if (disposed || !chartRef.current) return;

            const chart = echartsCore.init(chartRef.current, undefined, { renderer: 'canvas' });
            chartInstanceRef.current = chart;
            let lastWidth = Math.round(chartRef.current.clientWidth);
            let lastHeight = Math.round(chartRef.current.clientHeight);
            resizeObserver = new ResizeObserver((entries) => {
                const entry = entries[entries.length - 1];
                const nextWidth = Math.round(entry?.contentRect.width ?? chartRef.current?.clientWidth ?? 0);
                const nextHeight = Math.round(entry?.contentRect.height ?? chartRef.current?.clientHeight ?? 0);
                if (nextWidth <= 0 || nextHeight <= 0) return;
                if (nextWidth === lastWidth && nextHeight === lastHeight) return;
                lastWidth = nextWidth;
                lastHeight = nextHeight;
                chart.resize();
            });
            resizeObserver.observe(chartRef.current);
            setChartReady(true);
        };

        loadChart();

        return () => {
            disposed = true;
            resizeObserver?.disconnect();
            chartInstanceRef.current?.dispose();
            chartInstanceRef.current = null;
        };
    }, []);

    useEffect(() => {
        const chart = chartInstanceRef.current;
        const element = chartRef.current;
        if (!chartReady || !chart || !element) return;

        chart.setOption(createOption(readChartTheme(element)), true);
    }, [chartReady, createOption, optionKey]);

    useEffect(() => {
        const chart = chartInstanceRef.current;
        if (!chartReady || !chart || !onItemSelect) return undefined;

        const handleItemSelect = (params: {
            componentType?: string;
            name?: string;
            value?: unknown;
        }) => {
            if (params.componentType === 'series' && params.name) {
                onItemSelect(params.name);
                return;
            }

            if (
                (params.componentType === 'xAxis' || params.componentType === 'yAxis')
                && typeof params.value === 'string'
            ) {
                onItemSelect(params.value);
            }
        };
        chart.on('click', handleItemSelect);
        return () => {
            if (!chart.isDisposed()) chart.off('click', handleItemSelect);
        };
    }, [chartReady, onItemSelect]);

    return (
        <div className={`relative ${className}`}>
            <div ref={chartRef} className="h-full w-full" role="img" aria-label={ariaLabel} />
            {!chartReady && (
                <div className="absolute inset-0 flex items-center justify-center text-[var(--tm-font-size-meta)] text-[var(--tm-text-secondary)]">
                    图表加载中...
                </div>
            )}
        </div>
    );
};

export interface TeacherReportBarSeries {
    name: string;
    values: number[];
    color: TeacherReportChartColor;
    // 弱化系列（如上周期）：同色系按 --tm-chart-series-muted-opacity 降低透明度。
    muted?: boolean;
}

export interface TeacherReportHorizontalBarDatum {
    name: string;
    value: number;
    valueLabel: string;
    color: TeacherReportChartColor;
}

interface TeacherReportHorizontalBarChartProps {
    ariaLabel: string;
    data: TeacherReportHorizontalBarDatum[];
    optionKey: string;
    maxValue: number;
    className?: string;
    onCategorySelect?: (name: string) => void;
}

export const TeacherReportHorizontalBarChart: React.FC<TeacherReportHorizontalBarChartProps> = ({
    ariaLabel,
    data,
    optionKey,
    maxValue,
    className = 'h-60',
    onCategorySelect,
}) => {
    const createOption = React.useCallback((theme: TeacherReportChartTheme): EChartsCoreOption => ({
        animationDuration: 500,
        animationDurationUpdate: 250,
        tooltip: {
            trigger: 'item',
            backgroundColor: theme.tooltip,
            borderWidth: 0,
            textStyle: { color: theme.surface, fontSize: 12 },
            formatter: ({ name, data: item }: { name?: string; data?: { valueLabel?: string } }) => (
                `${name ?? ''}<br/>${item?.valueLabel ?? ''}`
            ),
        },
        grid: { left: 76, right: 72, top: 8, bottom: 18 },
        xAxis: {
            type: 'value',
            min: 0,
            max: maxValue,
            splitNumber: 2,
            axisLabel: { color: theme.textSecondary, fontSize: 9 },
            axisLine: { show: false },
            axisTick: { show: false },
            splitLine: { lineStyle: { color: theme.gridLine, type: 'dashed' } },
        },
        yAxis: {
            type: 'category',
            inverse: true,
            data: data.map(item => item.name),
            axisTick: { show: false },
            axisLine: { show: false },
            axisLabel: {
                color: theme.textPrimary,
                fontSize: 11,
                fontWeight: 600,
                width: 68,
                overflow: 'truncate',
            },
        },
        series: [{
            name: '评比得分',
            type: 'bar',
            cursor: onCategorySelect ? 'pointer' : 'default',
            barWidth: 15,
            barMinHeight: 2,
            data: data.map(item => ({
                name: item.name,
                value: item.value,
                valueLabel: item.valueLabel,
                itemStyle: {
                    color: theme.colors[item.color],
                    borderRadius: [0, 5, 5, 0],
                },
                label: { color: theme.textPrimary },
            })),
            label: {
                show: true,
                position: 'right',
                distance: 7,
                formatter: ({ data: item }: { data?: { valueLabel?: string } }) => item?.valueLabel ?? '',
                color: theme.textPrimary,
                fontSize: 10,
                fontWeight: 600,
            },
            emphasis: onCategorySelect ? {
                itemStyle: { opacity: 0.72 },
            } : undefined,
        }],
    }), [data, maxValue, onCategorySelect]);

    return (
        <TeacherReportChart
            ariaLabel={ariaLabel}
            className={className}
            optionKey={optionKey}
            createOption={createOption}
            onItemSelect={onCategorySelect}
        />
    );
};

interface TeacherReportBarChartProps {
    ariaLabel: string;
    categories: string[];
    series: TeacherReportBarSeries[];
    optionKey: string;
    className?: string;
    // 分类维度着色（如五育）：每个类目使用固定分类色，系列维度改用明度层级表达。
    categoryColors?: TeacherReportChartColor[];
    // 柱顶已有精确值时，可关闭手机端冗余的纵轴标尺与网格。
    showValueAxis?: boolean;
    showLegend?: boolean;
    showHoverEffects?: boolean;
    valueLabelSuffix?: string;
    chartTop?: number;
    barMaxWidth?: number;
    barRadius?: number | [number, number, number, number];
    barGap?: string;
    barCategoryGap?: string;
    onCategorySelect?: (name: string) => void;
}

export const TeacherReportBarChart: React.FC<TeacherReportBarChartProps> = ({
    ariaLabel,
    categories,
    series,
    optionKey,
    className = 'h-56',
    categoryColors,
    showValueAxis = true,
    showLegend = true,
    showHoverEffects = true,
    valueLabelSuffix = '',
    chartTop,
    barMaxWidth,
    barRadius = [4, 4, 0, 0],
    barGap,
    barCategoryGap,
    onCategorySelect,
}) => {
    const useCategoryColors = Boolean(categoryColors && categoryColors.length > 0);
    const hasNegativeValue = series.some(item => item.values.some(value => value < 0));
    const createOption = React.useCallback((theme: TeacherReportChartTheme): EChartsCoreOption => ({
        animationDuration: 500,
        animationDurationUpdate: 250,
        color: series.map(item => theme.colors[item.color]),
        tooltip: {
            show: showHoverEffects,
            triggerOn: showHoverEffects ? 'mousemove|click' : 'none',
            trigger: 'axis',
            backgroundColor: theme.tooltip,
            borderWidth: 0,
            textStyle: { color: theme.surface, fontSize: 12 },
            axisPointer: { show: showHoverEffects, type: 'shadow' },
        },
        legend: {
            show: showLegend,
            top: 0,
            itemWidth: 12,
            itemHeight: 8,
            itemGap: 14,
            textStyle: { color: theme.textSecondary, fontSize: 11 },
            // 分类着色时，图例只表达系列维度：主角深色、弱化系列中灰、外部参照浅灰。
            ...(useCategoryColors ? {
                data: series.map(item => ({
                    name: item.name,
                    itemStyle: {
                        color: item.color === 'peer' ? theme.colors.peer : (item.muted ? theme.textSecondary : theme.textPrimary),
                    },
                })),
            } : {}),
        },
        grid: { left: showValueAxis ? 38 : 8, right: 8, top: chartTop ?? (showLegend ? 42 : 10), bottom: 30 },
        xAxis: {
            type: 'category',
            data: categories,
            triggerEvent: Boolean(onCategorySelect),
            axisTick: { show: false },
            axisLine: { lineStyle: { color: theme.gridLine } },
            axisLabel: {
                color: theme.textPrimary,
                fontSize: 11,
                fontWeight: onCategorySelect ? teacherTypographySemantic.semibold : teacherTypographySemantic.regular,
                interval: 0,
                formatter: onCategorySelect ? (value: string) => `{label|${value}} {arrow|›}` : undefined,
                rich: onCategorySelect ? {
                    label: { color: theme.textPrimary, fontSize: 11, fontWeight: teacherTypographySemantic.semibold },
                    arrow: { color: theme.textSecondary, fontSize: 11, fontWeight: teacherTypographySemantic.regular },
                } : undefined,
            },
        },
        yAxis: {
            type: 'value',
            min: hasNegativeValue ? undefined : 0,
            splitNumber: 4,
            axisLabel: { show: showValueAxis, color: theme.textSecondary, fontSize: 10 },
            axisLine: { show: false },
            axisTick: { show: false },
            splitLine: {
                show: showValueAxis,
                lineStyle: { color: theme.gridLine, type: 'dashed' },
            },
        },
        series: series.map(item => ({
            name: item.name,
            type: 'bar',
            legendHoverLink: showHoverEffects,
            cursor: onCategorySelect ? 'pointer' : 'default',
            data: item.values.map((value, index) => ({
                value,
                ...(useCategoryColors && item.color !== 'peer'
                    ? { itemStyle: { color: theme.colors[categoryColors![index]] } }
                    : {}),
                label: {
                    position: value < 0 ? 'bottom' : 'top',
                    ...(useCategoryColors && !item.muted && item.color !== 'peer'
                        ? { color: theme.labelColors[categoryColors![index]] }
                        : {}),
                },
            })),
            barMaxWidth: barMaxWidth ?? (showValueAxis ? 22 : 16),
            barGap: barGap ?? (showValueAxis ? '30%' : '100%'),
            ...(barCategoryGap ? { barCategoryGap } : {}),
            barMinHeight: 2,
            itemStyle: {
                borderRadius: barRadius,
                opacity: item.muted ? theme.mutedOpacity : 1,
            },
            emphasis: !showHoverEffects ? { disabled: true } : onCategorySelect ? {
                itemStyle: { opacity: 0.72 },
            } : undefined,
            label: {
                show: true,
                position: 'top',
                formatter: `{c}${valueLabelSuffix}`,
                color: item.muted || item.color === 'peer'
                    ? theme.textSecondary
                    : (useCategoryColors ? theme.textPrimary : theme.labelColors[item.color]),
                fontSize: showValueAxis ? 9 : 10,
                fontWeight: 600,
            },
        })),
    }), [categories, series, useCategoryColors, categoryColors, hasNegativeValue, showValueAxis, showLegend, showHoverEffects, valueLabelSuffix, chartTop, barMaxWidth, barRadius, barGap, barCategoryGap, onCategorySelect]);

    return (
        <TeacherReportChart
            ariaLabel={ariaLabel}
            className={className}
            optionKey={optionKey}
            createOption={createOption}
            onItemSelect={onCategorySelect}
        />
    );
};

export interface TeacherReportLineSeries {
    name: string;
    values: number[];
    color: TeacherReportChartColor;
}

interface TeacherReportLineChartProps {
    ariaLabel: string;
    categories: string[];
    series: TeacherReportLineSeries[];
    optionKey: string;
    valueLabelSuffix?: string;
    highlightLastValue?: boolean;
    showValueLabels?: boolean;
    smooth?: boolean | number;
    preventEdgeLabelClip?: boolean;
    minValue?: number;
    maxValue?: number;
    yAxisInterval?: number;
    className?: string;
}

export const TeacherReportLineChart: React.FC<TeacherReportLineChartProps> = ({
    ariaLabel,
    categories,
    series,
    optionKey,
    valueLabelSuffix = '',
    highlightLastValue = false,
    showValueLabels = false,
    smooth = 0.25,
    preventEdgeLabelClip = false,
    minValue,
    maxValue,
    yAxisInterval,
    className = 'h-52',
}) => {
    const createOption = React.useCallback((theme: TeacherReportChartTheme): EChartsCoreOption => {
        const axisLabels = [minValue, maxValue].filter((v): v is number => typeof v === 'number');
        const maxTickChars = axisLabels.length > 0
            ? Math.max(...axisLabels.map(v => v.toLocaleString('en-US').length))
            : 3;
        const gridLeft = maxTickChars <= 2 ? 28 : maxTickChars === 3 ? 34 : maxTickChars <= 5 ? 42 : 48;
        const axisFontFamily = theme.axisFontFamily || undefined;
        const valueFontFamily = theme.valueFontFamily || axisFontFamily;
        const { valueFontSize } = theme;
        const prefersReducedMotion = typeof window !== 'undefined'
            && typeof window.matchMedia === 'function'
            && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        return ({
        // 关闭折线入场的左到右 clipPath 拉幕动画，彻底避免切换指标/周期或交互打断时线条停在半截、尾点缺失；
        // 搭配稳定 series.id，切换数据时直接复用折线平滑过渡，所有节点全程完整可见。
        animationDuration: 0,
        animationDurationUpdate: prefersReducedMotion ? 0 : 220,
        color: series.map(item => theme.colors[item.color]),
        tooltip: {
            trigger: 'axis',
            backgroundColor: theme.tooltip,
            borderWidth: 0,
            textStyle: { color: theme.surface, fontSize: valueFontSize ?? 12, fontFamily: valueFontFamily },
            axisPointer: {
                type: 'line',
                lineStyle: { color: theme.axisPointerColor, width: 1, type: 'dashed' },
            },
            valueFormatter: (value: unknown) => `${value ?? ''}${valueLabelSuffix}`,
        },
        grid: {
            left: gridLeft,
            right: highlightLastValue ? 28 : (preventEdgeLabelClip ? 16 : 12),
            top: highlightLastValue ? 28 : (preventEdgeLabelClip ? 18 : 24),
            bottom: 26,
        },
        xAxis: {
            type: 'category',
            boundaryGap: false,
            data: categories,
            axisTick: { show: false },
            axisLine: { lineStyle: { color: theme.gridLine } },
            axisLabel: {
                color: theme.axisText,
                fontSize: theme.xAxisFontSize,
                fontWeight: theme.axisFontWeight,
                fontFamily: axisFontFamily,
                interval: 0,
                margin: 10,
                ...(preventEdgeLabelClip ? { alignMinLabel: 'left', alignMaxLabel: 'right' } : {}),
            },
        },
        yAxis: {
            type: 'value',
            min: minValue,
            max: maxValue,
            ...(yAxisInterval ? { interval: yAxisInterval } : { splitNumber: 3 }),
            axisLabel: {
                color: theme.axisText,
                fontSize: valueFontSize ?? theme.yAxisFontSize,
                fontWeight: theme.axisFontWeight,
                fontFamily: valueFontFamily,
                margin: 8,
            },
            axisLine: { show: false },
            axisTick: { show: false },
            splitLine: { lineStyle: { color: theme.gridLine, type: 'dashed' } },
        },
        series: series.map((item, seriesIndex) => {
            const color = theme.colors[item.color];
            const colorStops = theme.lineGradientTo
                ? [{ offset: 0, color }, { offset: 1, color: theme.lineGradientTo }]
                : undefined;
            const customArea = theme.areaStart
                ? {
                    opacity: 1,
                    color: {
                        type: 'linear',
                        x: 0,
                        y: 0,
                        x2: 0,
                        y2: 1,
                        colorStops: [
                            { offset: 0, color: theme.areaStart },
                            { offset: 1, color: theme.areaEnd || 'rgba(255, 255, 255, 0)' },
                        ],
                    },
                }
                : colorStops
                    ? { opacity: 0.18, color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops } }
                    : { opacity: 0.08 };
            return {
                id: `teacher-report-line-${seriesIndex}`,
                name: item.name,
                type: 'line',
                clip: false,
                smooth,
                symbol: 'circle',
                symbolSize: 7,
                showSymbol: true,
                lineStyle: {
                    width: 3,
                    color: colorStops && { type: 'linear', x: 0, y: 0, x2: 1, y2: 0, colorStops },
                },
                itemStyle: { borderWidth: 2, borderColor: theme.surface },
                areaStyle: customArea,
                label: showValueLabels ? {
                    show: true, position: 'top', formatter: `{c}${valueLabelSuffix}`,
                    color: theme.textPrimary, fontSize: valueFontSize ?? 10, fontFamily: valueFontFamily,
                } : undefined,
                data: highlightLastValue ? item.values.map((value, index) => index === item.values.length - 1 ? {
                    value,
                    symbolSize: 10,
                    ...(theme.highlightHalo ? {
                        itemStyle: {
                            borderWidth: 2,
                            borderColor: theme.surface,
                            shadowBlur: 10,
                            shadowColor: theme.highlightHalo,
                        },
                    } : {}),
                    label: {
                        show: true, position: 'top', offset: [-12, -2],
                        formatter: `${value}${valueLabelSuffix}`,
                        backgroundColor: theme.highlightBg || color,
                        color: theme.highlightText || theme.textPrimary,
                        padding: [3, 8],
                        borderRadius: theme.highlightRadius,
                        fontSize: valueFontSize ?? theme.highlightFontSize,
                        fontWeight: 600,
                        fontFamily: valueFontFamily,
                    },
                } : value) : item.values,
            };
        }),
        });
    }, [categories, highlightLastValue, maxValue, minValue, preventEdgeLabelClip, series, showValueLabels, smooth, valueLabelSuffix, yAxisInterval]);

    return (
        <TeacherReportChart
            ariaLabel={ariaLabel}
            className={className}
            optionKey={optionKey}
            createOption={createOption}
        />
    );
};

export interface TeacherReportDonutDatum {
    name: string;
    value: number;
    color: TeacherReportChartColor;
}

interface TeacherReportDonutChartProps {
    ariaLabel: string;
    data: TeacherReportDonutDatum[];
    optionKey: string;
    className?: string;
    seriesName?: string;
    valueSuffix?: string;
    showHoverEffects?: boolean;
    showValues?: boolean;
    selectedName?: string;
    onCategorySelect?: (name: string) => void;
}

export const TeacherReportDonutChart: React.FC<TeacherReportDonutChartProps> = ({
    ariaLabel,
    data,
    optionKey,
    className = 'h-64',
    seriesName = '五育事件',
    valueSuffix = '条',
    showHoverEffects = true,
    showValues = false,
    selectedName,
    onCategorySelect,
}) => {
    const createOption = React.useCallback((theme: TeacherReportChartTheme): EChartsCoreOption => ({
        animationDuration: 500,
        color: data.map(item => theme.colors[item.color]),
        tooltip: {
            show: showHoverEffects,
            triggerOn: showHoverEffects ? 'mousemove|click' : 'none',
            trigger: 'item',
            backgroundColor: theme.tooltip,
            borderWidth: 0,
            textStyle: { color: theme.surface, fontSize: 12 },
            formatter: `{b}<br/>{c}${valueSuffix} · {d}%`,
        },
        legend: {
            left: 'center',
            bottom: 0,
            width: '94%',
            itemWidth: 10,
            itemHeight: 8,
            itemGap: 10,
            textStyle: { color: theme.textSecondary, fontSize: 11 },
        },
        series: [{
            name: seriesName,
            type: 'pie',
            legendHoverLink: showHoverEffects,
            emphasis: { disabled: !showHoverEffects, scale: showHoverEffects },
            selectedMode: selectedName ? 'single' : false,
            selectedOffset: 4,
            cursor: onCategorySelect ? 'pointer' : 'default',
            // 数值标签单独预留图例区域，防重叠布局只在绘图区内排布标签。
            ...(showValues ? { top: theme.spacing.sm, bottom: theme.spacing.lg * 3 } : {}),
            center: showValues ? ['50%', '50%'] : ['50%', '43%'],
            radius: showValues ? ['48%', '76%'] : ['43%', '66%'],
            avoidLabelOverlap: true,
            itemStyle: { borderColor: theme.surface, borderWidth: 2, borderRadius: 3 },
            label: {
                color: theme.textSecondary,
                fontSize: 10,
                ...(showValues ? {
                    lineHeight: theme.spacing.lg,
                    alignTo: 'edge',
                    edgeDistance: theme.spacing.xs,
                    overflow: 'none',
                    distanceToLabelLine: theme.spacing.xs,
                } : {}),
                formatter: ({ value, percent }: { value?: number; percent?: number }) => (
                    showValues ? `${(percent ?? 0).toFixed(2)}%(${value ?? 0}${valueSuffix})` : `${percent ?? 0}%`
                ),
            },
            labelLine: showValues
                ? { length: theme.spacing.md, length2: theme.spacing.sm }
                : { length: 8, length2: 6 },
            data: data.map(item => ({
                name: item.name,
                value: item.value,
                selected: item.name === selectedName,
            })),
        }],
    }), [data, onCategorySelect, selectedName, seriesName, valueSuffix, showHoverEffects, showValues]);

    return (
        <TeacherReportChart
            ariaLabel={ariaLabel}
            className={className}
            optionKey={optionKey}
            createOption={createOption}
            onItemSelect={onCategorySelect}
        />
    );
};
