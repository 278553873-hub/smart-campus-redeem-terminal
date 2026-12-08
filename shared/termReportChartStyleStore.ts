export type TermReportPortraitChartStyle = 'radiance' | 'radar';

export const DEFAULT_TERM_REPORT_PORTRAIT_CHART_STYLE: TermReportPortraitChartStyle = 'radiance';

const STORAGE_KEY_PREFIX = 'term-report-portrait-chart-style:v1:';
const CHANGE_EVENT = 'term-report-portrait-chart-style-change';

const normalizeStyle = (value: unknown): TermReportPortraitChartStyle =>
  value === 'radar' ? 'radar' : 'radiance';

export const readTermReportPortraitChartStyle = (
  schoolId: string,
): TermReportPortraitChartStyle => {
  if (typeof window === 'undefined' || !schoolId) {
    return DEFAULT_TERM_REPORT_PORTRAIT_CHART_STYLE;
  }
  try {
    const raw = window.localStorage.getItem(`${STORAGE_KEY_PREFIX}${schoolId}`);
    if (!raw) return DEFAULT_TERM_REPORT_PORTRAIT_CHART_STYLE;
    return normalizeStyle(raw);
  } catch {
    return DEFAULT_TERM_REPORT_PORTRAIT_CHART_STYLE;
  }
};

export const saveTermReportPortraitChartStyle = (
  schoolId: string,
  style: TermReportPortraitChartStyle,
): TermReportPortraitChartStyle => {
  const normalized = normalizeStyle(style);
  if (typeof window !== 'undefined' && schoolId) {
    try {
      window.localStorage.setItem(`${STORAGE_KEY_PREFIX}${schoolId}`, normalized);
      window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: { schoolId, style: normalized } }));
    } catch {
      // 忽略隐私模式或存储受限错误
    }
  }
  return normalized;
};

export const subscribeTermReportPortraitChartStyle = (
  schoolId: string,
  listener: (style: TermReportPortraitChartStyle) => void,
): (() => void) => {
  if (typeof window === 'undefined') return () => {};
  const handleCustomEvent = (event: Event) => {
    const detail = (event as CustomEvent<{ schoolId?: string; style?: TermReportPortraitChartStyle }>).detail;
    if (!detail || detail.schoolId === schoolId) {
      listener(readTermReportPortraitChartStyle(schoolId));
    }
  };
  const handleStorage = (event: StorageEvent) => {
    if (event.key === `${STORAGE_KEY_PREFIX}${schoolId}`) {
      listener(readTermReportPortraitChartStyle(schoolId));
    }
  };
  window.addEventListener(CHANGE_EVENT, handleCustomEvent);
  window.addEventListener('storage', handleStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, handleCustomEvent);
    window.removeEventListener('storage', handleStorage);
  };
};
