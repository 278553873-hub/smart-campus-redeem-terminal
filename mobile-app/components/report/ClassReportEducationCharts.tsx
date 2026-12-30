import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { EChartsCoreOption, EChartsType } from 'echarts/core';
import { ChevronRight } from 'lucide-react';
import CompactSegmentedControl from '../ui/CompactSegmentedControl';
import {
    buildEventDistributionDisplay,
    resolveScoreBarAxis,
    resolveScoreBarVisual,
    SCORE_BAR_VISIBLE_ITEM_COUNT,
} from '../../domain/leaderReportCharts';
import { leaderReportSunlitChartPalette } from '../../styles/teacherMobileTokens';

type EChartsRuntime = typeof import('echarts/core');

let sunlitChartRuntimePromise: Promise<EChartsRuntime> | null = null;

const loadSunlitChartRuntime = async () => {
    if (!sunlitChartRuntimePromise) {
        sunlitChartRuntimePromise = Promise.all([
            import('echarts/core'),
            import('echarts/charts'),
            import('echarts/components'),
            import('echarts/renderers'),
        ]).then(([echartsCore, charts, components, renderers]) => {
            echartsCore.use([
                charts.BarChart,
                charts.PieChart,
                components.GridComponent,
                components.TooltipComponent,
                renderers.CanvasRenderer,
            ]);
            return echartsCore;
        });
    }
    return sunlitChartRuntimePromise;
};

const REPORT_CHART_FONT_FAMILY =
    '"PingFang SC", "HarmonyOS Sans SC", "MiSans", "OPPO Sans", "vivo Sans", "Noto Sans CJK SC", "Microsoft YaHei", system-ui, sans-serif';

const SCORE_BAR_ITEM_WIDTH = 56;
const SCORE_BAR_AXIS_WIDTH = 42;
/** 环形图全量外圈直标上限（≤6 项如五育/六育全部直标且免底部图例；≥7 项仅直标占比前 5 项 + 下方超轻色点图例防拥挤） */
const MAX_FULL_DIRECT_DONUT_LABELS = 6;
const MAX_CROWDED_DIRECT_DONUT_LABELS = 5;

export type ClassReportScoreMetricKey = 'netScore' | 'plusScore' | 'minusScore';

export interface ClassReportEducationChartItem {
    id: string;
    label: string;
    eventCount: number;
    addScore: number;
    deductScore: number;
    netScore: number;
    hasChildren?: boolean;
}

export const CLASS_REPORT_SCORE_METRIC_TABS: readonly {
    key: ClassReportScoreMetricKey;
    label: string;
}[] = [
    { key: 'netScore', label: '总分' },
    { key: 'plusScore', label: '表扬' },
    { key: 'minusScore', label: '待改进' },
];

export const ClassReportScoreMetricChips: React.FC<{
    value: ClassReportScoreMetricKey;
    onChange: (next: ClassReportScoreMetricKey) => void;
    ariaLabel?: string;
}> = ({ value, onChange, ariaLabel = '得分对比口径' }) => (
    <div className="mb-1 flex items-center">
        <CompactSegmentedControl<ClassReportScoreMetricKey>
            shape="pill"
            density="small"
            sizing="content"
            motion="sliding"
            value={value}
            onChange={onChange}
            ariaLabel={ariaLabel}
            className="-my-1.5"
            items={CLASS_REPORT_SCORE_METRIC_TABS.map(tab => ({
                value: tab.key,
                label: tab.label,
            }))}
        />
    </div>
);

export const ClassReportGradientBarChart: React.FC<{
    items: readonly ClassReportEducationChartItem[];
    metric: ClassReportScoreMetricKey;
    onMetricChange?: (next: ClassReportScoreMetricKey) => void;
    showMetricControls?: boolean;
    optionKey: string;
    ariaLabel: string;
    metricAriaLabel?: string;
    onItemSelect?: (item: ClassReportEducationChartItem) => void;
}> = ({
    items,
    metric,
    onMetricChange,
    showMetricControls = true,
    optionKey,
    ariaLabel,
    metricAriaLabel,
    onItemSelect,
}) => {
    const chartRef = useRef<HTMLDivElement | null>(null);
    const chartInstanceRef = useRef<EChartsType | null>(null);
    const chartCoreRef = useRef<EChartsRuntime | null>(null);
    const [chartReady, setChartReady] = useState(false);

    useEffect(() => {
        if (!chartRef.current) return undefined;
        let disposed = false;
        let resizeFrame: number | null = null;
        let resizeObserver: ResizeObserver | null = null;

        const init = async () => {
            const echartsCore = await loadSunlitChartRuntime();
            if (disposed || !chartRef.current) return;
            const chart = echartsCore.init(chartRef.current, undefined, { renderer: 'canvas' });
            chartCoreRef.current = echartsCore;
            chartInstanceRef.current = chart;
            setChartReady(true);

            const requestResize = () => {
                if (resizeFrame !== null) cancelAnimationFrame(resizeFrame);
                resizeFrame = requestAnimationFrame(() => {
                    resizeFrame = null;
                    if (!chart.isDisposed()) chart.resize();
                });
            };
            resizeObserver = new ResizeObserver(requestResize);
            resizeObserver.observe(chartRef.current);
            requestResize();
        };

        init();

        return () => {
            disposed = true;
            resizeObserver?.disconnect();
            if (resizeFrame !== null) cancelAnimationFrame(resizeFrame);
            chartInstanceRef.current?.dispose();
            chartInstanceRef.current = null;
            chartCoreRef.current = null;
        };
    }, []);

    useEffect(() => {
        const chart = chartInstanceRef.current;
        const echartsCore = chartCoreRef.current;
        if (!chartReady || !chart || !echartsCore) return;

        const getValue = (item: ClassReportEducationChartItem) => {
            if (metric === 'plusScore') return item.addScore;
            if (metric === 'minusScore') return item.deductScore === 0 ? 0 : -Math.abs(item.deductScore);
            return item.netScore;
        };

        const values = items.map(getValue);
        const allowsNegative = metric === 'netScore' || metric === 'minusScore';
        const axis = resolveScoreBarAxis(values, allowsNegative);
        const clickable = Boolean(onItemSelect);
        const prefersReducedMotion = typeof window !== 'undefined'
            && typeof window.matchMedia === 'function'
            && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        const option: EChartsCoreOption = {
            backgroundColor: 'transparent',
            textStyle: { fontFamily: REPORT_CHART_FONT_FAMILY },
            animationDuration: prefersReducedMotion ? 0 : 520,
            animationEasing: 'cubicOut',
            animationDurationUpdate: prefersReducedMotion ? 0 : 360,
            animationEasingUpdate: 'cubicOut',
            grid: { left: 34, right: 8, top: 26, bottom: 30, containLabel: false },
            tooltip: { show: false },
            xAxis: {
                type: 'category',
                position: 'bottom',
                data: items.map(item => item.label),
                triggerEvent: clickable,
                axisLine: { show: false, onZero: false },
                axisTick: { show: false },
                axisLabel: {
                    color: clickable
                        ? leaderReportSunlitChartPalette.textPrimary
                        : leaderReportSunlitChartPalette.axisText,
                    fontSize: 11,
                    fontWeight: clickable ? 600 : 500,
                    interval: 0,
                    margin: 10,
                    hideOverlap: false,
                    formatter: (label: string) => {
                        const short = label.length > 4 ? `${label.slice(0, 4)}…` : label;
                        return clickable ? `{label|${short}}{arrow|›}` : short;
                    },
                    ...(clickable
                        ? {
                            rich: {
                                label: {
                                    color: leaderReportSunlitChartPalette.textPrimary,
                                    fontSize: 11,
                                    fontWeight: 600,
                                },
                                arrow: {
                                    color: leaderReportSunlitChartPalette.axisMutedText,
                                    fontSize: 11,
                                    fontWeight: 500,
                                    padding: [0, 0, 0, 1],
                                },
                            },
                        }
                        : {}),
                },
            },
            yAxis: {
                type: 'value',
                min: axis.min,
                max: axis.max,
                interval: axis.interval,
                axisLabel: {
                    color: leaderReportSunlitChartPalette.axisText,
                    fontSize: 10,
                    fontWeight: 500,
                    margin: 6,
                },
                axisLine: { show: false },
                axisTick: { show: false },
                splitLine: {
                    lineStyle: {
                        color: leaderReportSunlitChartPalette.gridLine,
                        type: 'dashed',
                    },
                },
            },
            series: [
                {
                    type: 'bar',
                    barWidth: 18,
                    cursor: clickable ? 'pointer' : 'default',
                    emphasis: { disabled: true },
                    data: items.map(item => {
                        const value = getValue(item);
                        const visual = resolveScoreBarVisual(metric, value);
                        return {
                            value,
                            label: {
                                show: true,
                                position: value < 0 ? 'bottom' : 'top',
                                formatter: (params: { value?: number }) => (
                                    typeof params.value === 'number' ? `${params.value}` : ''
                                ),
                                color: visual.labelColor,
                                fontSize: 11,
                                fontWeight: 700,
                                distance: 5,
                            },
                            itemStyle: {
                                color: new echartsCore.graphic.LinearGradient(0, 0, 0, 1, [
                                    { offset: 0, color: visual.startColor },
                                    { offset: 1, color: visual.endColor },
                                ]),
                                borderRadius: value >= 0 ? [9, 9, 3, 3] : [3, 3, 9, 9],
                            },
                        };
                    }),
                },
            ],
        };

        chart.setOption(option, true);
    }, [chartReady, items, metric, onItemSelect, optionKey]);

    useEffect(() => {
        const chart = chartInstanceRef.current;
        if (!chartReady || !chart || !onItemSelect) return undefined;

        const handleClick = (params: {
            componentType?: string;
            dataIndex?: number;
            name?: string;
            value?: unknown;
        }) => {
            if (params.componentType === 'series' && typeof params.dataIndex === 'number') {
                const target = items[params.dataIndex];
                if (target) onItemSelect(target);
                return;
            }
            if (params.componentType === 'xAxis') {
                if (typeof params.dataIndex === 'number' && items[params.dataIndex]) {
                    onItemSelect(items[params.dataIndex]);
                    return;
                }
                if (typeof params.value === 'string') {
                    const matched = items.find(item => item.label === params.value);
                    if (matched) onItemSelect(matched);
                }
            }
        };

        chart.on('click', handleClick);
        return () => {
            if (!chart.isDisposed()) chart.off('click', handleClick);
        };
    }, [chartReady, items, onItemSelect]);

    const scrollable = items.length > SCORE_BAR_VISIBLE_ITEM_COUNT;

    return (
        <div>
            {showMetricControls && onMetricChange && (
                <ClassReportScoreMetricChips
                    value={metric}
                    onChange={onMetricChange}
                    ariaLabel={metricAriaLabel}
                />
            )}
            <div className={showMetricControls && onMetricChange ? 'mt-1' : undefined}>
                <div
                    role={scrollable ? 'region' : undefined}
                    aria-label={scrollable ? '指标得分分布，可左右滑动查看全部指标' : undefined}
                    tabIndex={scrollable ? 0 : undefined}
                    className={scrollable ? 'overflow-x-auto overscroll-x-contain no-scrollbar focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]' : undefined}
                >
                    <div className="relative h-48 min-w-full" style={{ width: scrollable ? `${SCORE_BAR_AXIS_WIDTH + items.length * SCORE_BAR_ITEM_WIDTH}px` : '100%' }}>
                        <div ref={chartRef} className="h-full w-full" role="img" aria-label={ariaLabel} />
                        {!chartReady && (
                            <div className="absolute inset-0 flex items-center justify-center text-[length:var(--tm-font-size-meta)] text-[var(--tm-text-secondary)]">
                                图表加载中...
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export const ClassReportRoundedDonutChart: React.FC<{
    items: readonly ClassReportEducationChartItem[];
    optionKey: string;
    ariaLabel: string;
    centerTitle?: string;
    onItemSelect?: (item: ClassReportEducationChartItem) => void;
    itemActionLabel?: (item: ClassReportEducationChartItem) => string;
}> = ({
    items,
    optionKey,
    ariaLabel,
    centerTitle = '记录条数',
    onItemSelect,
    itemActionLabel,
}) => {
    const chartRef = useRef<HTMLDivElement | null>(null);
    const chartInstanceRef = useRef<EChartsType | null>(null);
    const [chartReady, setChartReady] = useState(false);
    const [selectedSliceKey, setSelectedSliceKey] = useState<string | null>(null);
    const selectedSliceKeyRef = useRef<string | null>(null);

    const distribution = useMemo(
        () => buildEventDistributionDisplay(
            items.map(item => ({ key: item.id, name: item.label, value: item.eventCount })),
        ),
        [items],
    );
    const chartItems = distribution.donutSlices;
    const legendItems = distribution.legendItems;
    const totalEvents = distribution.total;
    const hasGrayGroup = distribution.hasGrayGroup;
    const isCrowded = chartItems.length > MAX_FULL_DIRECT_DONUT_LABELS;
    const showBottomLegend = totalEvents > 0 && isCrowded;
    const sliceBorderWidth = hasGrayGroup ? 2 : 3;
    const sliceBorderRadius = hasGrayGroup ? 6 : 8;
    const sliceMinAngle = hasGrayGroup ? 6 : 8;
    const itemById = useMemo(() => new Map(items.map(item => [item.id, item])), [items]);
    const directLabelKeys = useMemo(() => {
        if (totalEvents <= 0) return new Set<string>();
        const nonZero = chartItems.filter(slice => slice.value > 0);
        if (!isCrowded) return new Set(nonZero.map(slice => slice.key));
        return new Set(
            [...nonZero]
                .sort((a, b) => b.value - a.value)
                .slice(0, MAX_CROWDED_DIRECT_DONUT_LABELS)
                .map(slice => slice.key),
        );
    }, [chartItems, isCrowded, totalEvents]);

    useEffect(() => {
        selectedSliceKeyRef.current = null;
        setSelectedSliceKey(null);
    }, [optionKey]);

    const buildDonutSeriesData = useCallback((activeKey: string | null) => {
        if (totalEvents <= 0) {
            return [{
                name: '暂无数据',
                value: 1,
                label: { show: false },
                labelLine: { show: false },
                itemStyle: {
                    color: leaderReportSunlitChartPalette.emptyDonut,
                    borderColor: leaderReportSunlitChartPalette.donutBorder,
                    borderWidth: sliceBorderWidth,
                },
            }];
        }
        return chartItems.map(slice => {
            const showSliceLabel = directLabelKeys.has(slice.key);
            return {
                name: slice.name,
                value: slice.value,
                label: { show: showSliceLabel },
                labelLine: { show: showSliceLabel },
                itemStyle: {
                    color: activeKey === slice.key ? slice.activeColor : slice.color,
                    borderColor: leaderReportSunlitChartPalette.donutBorder,
                    borderWidth: sliceBorderWidth,
                    borderRadius: sliceBorderRadius,
                },
            };
        });
    }, [chartItems, directLabelKeys, sliceBorderRadius, sliceBorderWidth, totalEvents]);

    useEffect(() => {
        if (!chartRef.current) return undefined;
        let disposed = false;
        let resizeFrame: number | null = null;
        let resizeObserver: ResizeObserver | null = null;

        const init = async () => {
            const echartsCore = await loadSunlitChartRuntime();
            if (disposed || !chartRef.current) return;
            const chart = echartsCore.init(chartRef.current, undefined, { renderer: 'canvas' });
            chartInstanceRef.current = chart;
            setChartReady(true);

            const requestResize = () => {
                if (resizeFrame !== null) cancelAnimationFrame(resizeFrame);
                resizeFrame = requestAnimationFrame(() => {
                    resizeFrame = null;
                    if (!chart.isDisposed()) chart.resize();
                });
            };
            resizeObserver = new ResizeObserver(requestResize);
            resizeObserver.observe(chartRef.current);
            requestResize();
        };

        init();

        return () => {
            disposed = true;
            resizeObserver?.disconnect();
            if (resizeFrame !== null) cancelAnimationFrame(resizeFrame);
            chartInstanceRef.current?.dispose();
            chartInstanceRef.current = null;
        };
    }, []);

    const hideSliceTip = useCallback(() => {
        selectedSliceKeyRef.current = null;
        setSelectedSliceKey(null);
        const chart = chartInstanceRef.current;
        if (!chart || chart.isDisposed()) return;
        if (hasGrayGroup) {
            chart.setOption({ animation: false, series: [{ data: buildDonutSeriesData(null) }] }, false);
        }
        chart.dispatchAction({ type: 'hideTip' });
    }, [buildDonutSeriesData, hasGrayGroup]);

    useEffect(() => {
        const chart = chartInstanceRef.current;
        if (!chartReady || !chart) return undefined;

        const hasData = totalEvents > 0;
        const prefersReducedMotion = typeof window !== 'undefined'
            && typeof window.matchMedia === 'function'
            && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        const option: EChartsCoreOption = {
            backgroundColor: 'transparent',
            textStyle: { fontFamily: REPORT_CHART_FONT_FAMILY },
            animation: !prefersReducedMotion,
            animationDuration: prefersReducedMotion ? 0 : 560,
            animationEasing: 'cubicOut',
            animationDurationUpdate: prefersReducedMotion ? 0 : 420,
            animationEasingUpdate: 'cubicOut',
            tooltip: onItemSelect
                ? { show: false }
                : {
                    show: true,
                    trigger: 'item',
                    triggerOn: 'click',
                    alwaysShowContent: false,
                    confine: true,
                    backgroundColor: leaderReportSunlitChartPalette.tooltipBg,
                    borderWidth: 0,
                    borderRadius: 12,
                    padding: [8, 10],
                    textStyle: { color: leaderReportSunlitChartPalette.tooltipText, fontSize: 12 },
                    formatter: (params: unknown) => {
                        const idx = (params as { dataIndex?: number })?.dataIndex;
                        if (typeof idx !== 'number' || !hasData) return '';
                        const slice = chartItems[idx];
                        if (!slice) return '';
                        const pct = totalEvents > 0 ? Math.round((slice.value / totalEvents) * 100) : 0;
                        return `${slice.name}<br/>占比：${pct}%（${slice.value}条）`;
                    },
                },
            series: [
                {
                    type: 'pie',
                    radius: ['42%', '60%'],
                    center: ['50%', '50%'],
                    avoidLabelOverlap: true,
                    minAngle: hasData ? sliceMinAngle : 360,
                    minShowLabelAngle: 0,
                    cursor: onItemSelect ? 'pointer' : 'default',
                    label: hasData
                        ? {
                            show: true,
                            position: 'outside',
                            distanceToLabelLine: 4,
                            formatter: (params: { dataIndex?: number }) => {
                                const idx = params.dataIndex ?? -1;
                                const slice = chartItems[idx];
                                if (!slice || !directLabelKeys.has(slice.key)) return '';
                                const shortName = slice.name.length > 4 ? `${slice.name.slice(0, 4)}…` : slice.name;
                                const pct = totalEvents > 0 ? Math.round((slice.value / totalEvents) * 100) : 0;
                                return `{name|${shortName}} {pct|${pct}%}`;
                            },
                            rich: {
                                name: {
                                    color: leaderReportSunlitChartPalette.textPrimary,
                                    fontSize: 11.5,
                                    fontWeight: 600,
                                    lineHeight: 15,
                                },
                                pct: {
                                    color: leaderReportSunlitChartPalette.axisText,
                                    fontSize: 11,
                                    fontWeight: 700,
                                    lineHeight: 15,
                                },
                            },
                        }
                        : { show: false },
                    labelLine: hasData
                        ? {
                            show: true,
                            length: 8,
                            length2: 6,
                            smooth: 0.15,
                            lineStyle: {
                                width: 1.2,
                                opacity: 0.72,
                            },
                        }
                        : { show: false },
                    data: buildDonutSeriesData(selectedSliceKeyRef.current),
                    emphasis: { disabled: true },
                },
            ],
        };

        chart.setOption(option, true);

        const handleSliceClick = (params: { dataIndex?: number; name?: string }) => {
            if (!hasData) return;
            const clickedIdx = typeof params.dataIndex === 'number'
                ? params.dataIndex
                : chartItems.findIndex(item => item.name === params.name);
            const clicked = clickedIdx >= 0 ? chartItems[clickedIdx] : undefined;
            if (!clicked) return;
            if (onItemSelect) {
                const rawItem = itemById.get(clicked.key);
                if (rawItem) {
                    onItemSelect(rawItem);
                    return;
                }
            }
            if (selectedSliceKeyRef.current === clicked.key) {
                hideSliceTip();
                return;
            }
            selectedSliceKeyRef.current = clicked.key;
            setSelectedSliceKey(clicked.key);
            if (hasGrayGroup) {
                chart.setOption({ animation: false, series: [{ data: buildDonutSeriesData(clicked.key) }] }, false);
            }
            chart.dispatchAction({ type: 'showTip', seriesIndex: 0, dataIndex: clickedIdx });
        };

        const zr = chart.getZr();
        const handleBlankClick = (event: { target?: unknown }) => {
            if (!event.target) hideSliceTip();
        };

        chart.off('click');
        chart.on('click', handleSliceClick);
        zr.off('click', handleBlankClick);
        zr.on('click', handleBlankClick);

        return () => {
            if (!chart.isDisposed()) {
                chart.off('click', handleSliceClick);
                zr.off('click', handleBlankClick);
            }
        };
    }, [buildDonutSeriesData, chartItems, chartReady, directLabelKeys, hasGrayGroup, hideSliceTip, itemById, onItemSelect, optionKey, sliceMinAngle, totalEvents]);

    const activeSlice = selectedSliceKey
        ? chartItems.find(slice => slice.key === selectedSliceKey) ?? null
        : null;
    const activePercent = activeSlice && totalEvents > 0
        ? Math.round((activeSlice.value / totalEvents) * 100)
        : 0;

    return (
        <div>
            <div className="relative h-52 w-full">
                <div ref={chartRef} className="h-52 w-full" role="img" aria-label={ariaLabel} />
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-10 text-center">
                    <div className="max-w-[84px] truncate text-[length:var(--tm-font-size-badge)] font-medium leading-tight text-[var(--tm-text-tertiary)]">
                        {activeSlice ? activeSlice.name : centerTitle}
                    </div>
                    <div className="tm-numeral mt-0.5 text-[22px] font-bold leading-none text-[var(--tm-text-primary)]">
                        {activeSlice ? activeSlice.value : totalEvents}
                    </div>
                    <div className="mt-0.5 text-[length:var(--tm-font-size-badge)] font-medium leading-tight text-[var(--tm-text-tertiary)]">
                        {activeSlice ? `占比 ${activePercent}%` : '条'}
                    </div>
                </div>
                {!chartReady && (
                    <div className="absolute inset-0 flex items-center justify-center text-[length:var(--tm-font-size-meta)] text-[var(--tm-text-secondary)]">
                        图表加载中...
                    </div>
                )}
            </div>

            {showBottomLegend && (
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[var(--tm-border-subtle)] pt-2.5">
                    {legendItems.map(legend => {
                        const rawItem = itemById.get(legend.key);
                        const pct = totalEvents > 0 ? Math.round((legend.value / totalEvents) * 100) : 0;
                        const isSelected = selectedSliceKey === legend.key;
                        return (
                            <button
                                key={legend.key}
                                type="button"
                                onClick={() => {
                                    if (onItemSelect && rawItem) {
                                        onItemSelect(rawItem);
                                        return;
                                    }
                                    if (isSelected) {
                                        hideSliceTip();
                                        return;
                                    }
                                    selectedSliceKeyRef.current = legend.key;
                                    setSelectedSliceKey(legend.key);
                                    chartInstanceRef.current?.dispatchAction({
                                        type: 'showTip',
                                        seriesIndex: 0,
                                        dataIndex: legend.sliceIndex,
                                    });
                                }}
                                aria-label={rawItem && itemActionLabel ? itemActionLabel(rawItem) : `查看${legend.name}明细`}
                                className="inline-flex min-h-[30px] max-w-full items-center gap-1.5 rounded-[var(--tm-radius-control-compact)] px-1 text-left transition-opacity active:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                            >
                                <span
                                    aria-hidden="true"
                                    className="h-2 w-2 shrink-0 rounded-full"
                                    style={{ backgroundColor: isSelected ? legend.activeColor : legend.color }}
                                />
                                <span className="truncate text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-primary)]">
                                    {legend.name}
                                </span>
                                <span className="tm-numeral shrink-0 text-[length:var(--tm-font-size-meta)] font-semibold tabular-nums text-[var(--tm-text-secondary)]">
                                    {pct}%
                                </span>
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
};
