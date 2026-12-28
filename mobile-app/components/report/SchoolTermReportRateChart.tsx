import React, { useEffect, useRef, useState } from 'react';
import type { EChartsCoreOption, EChartsType } from 'echarts/core';
import { leaderReportSunlitChartPalette } from '../../styles/teacherMobileTokens';

const REPORT_CHART_FONT_FAMILY = '"PingFang SC", "HarmonyOS Sans SC", "MiSans", "OPPO Sans", "vivo Sans", "Noto Sans CJK SC", "Microsoft YaHei", system-ui, sans-serif';

type EChartsRuntime = typeof import('echarts/core');

let chartRuntimePromise: Promise<EChartsRuntime> | null = null;

const loadTermReportChartRuntime = async () => {
  if (!chartRuntimePromise) {
    chartRuntimePromise = Promise.all([
      import('echarts/core'),
      import('echarts/charts'),
      import('echarts/components'),
      import('echarts/renderers'),
    ]).then(([echartsCore, charts, components, renderers]) => {
      echartsCore.use([
        charts.BarChart,
        components.GridComponent,
        components.TooltipComponent,
        renderers.CanvasRenderer,
      ]);
      return echartsCore;
    });
  }
  return chartRuntimePromise;
};

export type PercentageLevel = 'low' | 'medium' | 'high';

export const getTermReportRateLevel = (percent: number): PercentageLevel => (
  percent >= 80 ? 'high' : percent >= 60 ? 'medium' : 'low'
);

export const getTermReportRateTextClass = (percent: number): string => {
  const level = getTermReportRateLevel(percent);
  if (level === 'high') return 'text-[var(--tm-chart-percentage-high-text)]';
  if (level === 'medium') return 'text-[var(--tm-chart-percentage-medium-text)]';
  return 'text-[var(--tm-chart-percentage-low-text)]';
};

export interface TermReportRateBarDatum {
  id: string;
  axisLabel: string;
  tooltipTitle: string;
  tooltipSubtitle?: string;
  percent: number;
  numerator: number;
  denominator: number;
  /** 该年级/班级本学期尚未生成任何报告（审核率/查看率图中保留柱位，不画柱体，标注「未生成」） */
  notGenerated?: boolean;
}

interface SchoolTermReportRateChartProps {
  items: readonly TermReportRateBarDatum[];
  rateLabel: string;
  countLabel: string;
  countUnit?: string;
  ariaLabel: string;
  tooltipEnabled?: boolean;
  compact?: boolean;
  onSelectItem?: (id: string) => void;
}

const SchoolTermReportRateChart: React.FC<SchoolTermReportRateChartProps> = ({
  items,
  rateLabel,
  countLabel,
  countUnit = '份',
  ariaLabel,
  tooltipEnabled = true,
  compact = false,
  onSelectItem,
}) => {
  const chartRef = useRef<HTMLDivElement | null>(null);
  const chartInstanceRef = useRef<EChartsType | null>(null);
  const chartCoreRef = useRef<EChartsRuntime | null>(null);
  const [chartReady, setChartReady] = useState(false);

  const visibleCount = 6;
  const scrollable = items.length > visibleCount;
  const minWidthPx = compact
    ? Math.max(320, items.length * 42)
    : 34 + items.length * 46;

  useEffect(() => {
    if (!chartRef.current) return;

    let disposed = false;
    let resizeObserver: ResizeObserver | null = null;

    const initChart = async () => {
      const echartsCore = await loadTermReportChartRuntime();
      if (disposed || !chartRef.current) return;

      const chart = echartsCore.init(chartRef.current, undefined, { renderer: 'canvas' });
      chartCoreRef.current = echartsCore;
      chartInstanceRef.current = chart;
      setChartReady(true);

      const handleResize = () => {
        if (!disposed) chart.resize();
      };
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(handleResize);
        resizeObserver.observe(chartRef.current);
      }
      requestAnimationFrame(handleResize);
    };

    initChart();

    return () => {
      disposed = true;
      resizeObserver?.disconnect();
      chartInstanceRef.current?.dispose();
      chartInstanceRef.current = null;
      chartCoreRef.current = null;
    };
  }, []);

  useEffect(() => {
    const chart = chartInstanceRef.current;
    const echartsCore = chartCoreRef.current;
    if (!chart || !echartsCore) return;

    const prefersReducedMotion = typeof window !== 'undefined'
      && typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const option: EChartsCoreOption = {
      backgroundColor: 'transparent',
      textStyle: { fontFamily: REPORT_CHART_FONT_FAMILY },
      animationDuration: prefersReducedMotion ? 0 : 600,
      animationEasing: 'cubicOut',
      animationDurationUpdate: prefersReducedMotion ? 0 : 480,
      animationEasingUpdate: 'cubicOut',
      grid: {
        left: compact ? 34 : 30,
        right: compact ? 10 : 4,
        top: 28,
        bottom: 28,
        containLabel: false,
      },
      tooltip: {
        show: tooltipEnabled,
        trigger: 'axis',
        triggerOn: 'click',
        alwaysShowContent: false,
        axisPointer: { type: 'shadow', shadowStyle: { color: leaderReportSunlitChartPalette.hoverShadow } },
        confine: true,
        backgroundColor: leaderReportSunlitChartPalette.tooltipBg,
        borderWidth: 0,
        borderRadius: 12,
        padding: [8, 10],
        textStyle: { color: leaderReportSunlitChartPalette.tooltipText, fontSize: 12 },
        formatter: (params: unknown) => {
          const first = Array.isArray(params)
            ? params[0] as { dataIndex?: number; value?: number }
            : params as { dataIndex?: number; value?: number };
          if (typeof first?.dataIndex !== 'number') return '';
          const item = items[first.dataIndex];
          if (!item) return '';
          const subtitleLine = item.tooltipSubtitle ? `<br/>${item.tooltipSubtitle}` : '';
          if (item.notGenerated) {
            return `${item.tooltipTitle}${subtitleLine}<br/>未生成期末报告`;
          }
          return `${item.tooltipTitle}${subtitleLine}<br/>${rateLabel}：${item.percent}%<br/>${countLabel}：${item.numerator}/${item.denominator} ${countUnit}`;
        },
      },
      xAxis: {
        type: 'category',
        data: items.map(item => item.axisLabel),
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: {
          color: leaderReportSunlitChartPalette.axisText,
          fontSize: 11,
          fontWeight: 500,
          interval: 0,
          margin: 10,
        },
      },
      yAxis: {
        type: 'value',
        min: 0,
        max: 100,
        interval: 25,
        axisLabel: {
          color: leaderReportSunlitChartPalette.axisText,
          fontSize: 10,
          fontWeight: 500,
          formatter: '{value}%',
        },
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { lineStyle: { color: leaderReportSunlitChartPalette.gridLine, type: 'dashed' } },
      },
      series: [
        {
          type: 'bar',
          data: items.map(item => {
            if (item.notGenerated) {
              return {
                value: 0,
                itemStyle: {
                  color: 'transparent',
                },
                label: {
                  show: true,
                  position: 'top',
                  formatter: '未生成',
                  color: '#8C96A4',
                  fontSize: 10,
                  fontWeight: 500,
                  distance: 6,
                },
              };
            }
            const level = getTermReportRateLevel(item.percent);
            const baseColor = leaderReportSunlitChartPalette.percentage[level].fill;
            const textColor = leaderReportSunlitChartPalette.percentage[level].text;
            return {
              value: item.percent,
              itemStyle: {
                color: new echartsCore.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: baseColor },
                  { offset: 1, color: `${baseColor}cc` },
                ]),
                borderRadius: compact ? [9, 9, 3, 3] : [8, 8, 3, 3],
                opacity: 0.96,
              },
              label: {
                show: true,
                position: 'top',
                formatter: '{c}%',
                color: textColor,
                fontSize: 11,
                fontWeight: 700,
                distance: 5,
              },
            };
          }),
          barWidth: compact ? 18 : 16,
          barGap: '32%',
          emphasis: { disabled: true },
        },
      ],
    };

    chart.setOption(option, { notMerge: true });
    if (!tooltipEnabled) {
      chart.dispatchAction({ type: 'hideTip' });
    }

    const handleClick = (params: { dataIndex?: number }) => {
      if (typeof params.dataIndex !== 'number') return;
      const item = items[params.dataIndex];
      if (!item) return;
      onSelectItem?.(item.id);
      if (tooltipEnabled) {
        chart.dispatchAction({ type: 'showTip', seriesIndex: 0, dataIndex: params.dataIndex });
      }
    };

    chart.off('click');
    chart.on('click', handleClick);

    return () => {
      chart.off('click', handleClick);
    };
  }, [chartReady, compact, countLabel, countUnit, items, onSelectItem, rateLabel, tooltipEnabled]);

  const heightClass = compact ? 'h-56' : 'h-52';

  return (
    <div className="rounded-[var(--tm-radius-card-compact)] pb-1 pt-1">
      <div
        role="region"
        aria-label={scrollable ? `${ariaLabel}，可左右滑动查看全部` : ariaLabel}
        tabIndex={scrollable ? 0 : undefined}
        className="overflow-x-auto overscroll-x-contain no-scrollbar"
      >
        <div
          ref={chartRef}
          className={`${heightClass} min-w-full`}
          style={{ width: scrollable ? `${minWidthPx}px` : '100%' }}
        />
      </div>
      {!chartReady && (
        <div className={`pointer-events-none ${compact ? '-mt-56 h-56' : '-mt-52 h-52'} flex items-center justify-center text-[length:var(--tm-font-size-meta)] text-[var(--tm-text-secondary)]`}>
          图表加载中...
        </div>
      )}
    </div>
  );
};

export default SchoolTermReportRateChart;
