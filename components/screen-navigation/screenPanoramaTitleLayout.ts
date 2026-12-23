export const DEFAULT_PANORAMA_HEADING = '学生成长全景驾驶舱';

export const PANORAMA_TITLE_DEFAULTS = {
  baseFontSize: 48,
  minFontSize: 20,
  baseLetterSpacing: 0.08,
  tightLetterSpacing: 0.02,
  safetyMargin: 4,
} as const;

export type PanoramaTitleLayout = {
  visibleHeading: string;
  fontSize: number;
  letterSpacing: number;
  isCondensed: boolean;
};

export type PanoramaTitleLayoutOptions = {
  baseFontSize?: number;
  minFontSize?: number;
  baseLetterSpacing?: number;
  tightLetterSpacing?: number;
  safetyMargin?: number;
};

export type PanoramaTextMeasurer = (text: string, fontSize: number, letterSpacingEm: number) => number;

/** 返回主标题后缀的渐进精简序列：默认依次去掉「学生」「成长」「全景」，保留「驾驶舱」。 */
export const getPanoramaHeadingCandidates = (heading: string): string[] =>
  heading === DEFAULT_PANORAMA_HEADING
    ? ['学生成长全景驾驶舱', '成长全景驾驶舱', '全景驾驶舱', '驾驶舱']
    : [heading];

/**
 * 在保证学校名称全量展示的前提下，按可用宽度依次精简主标题后缀；
 * 若保留最短后缀后仍超宽，则收紧字距并按需平滑缩小字号，避免校名截断省略。
 */
export const resolvePanoramaTitleLayout = (
  schoolName: string,
  heading: string,
  availableWidth: number,
  measureText: PanoramaTextMeasurer,
  options: PanoramaTitleLayoutOptions = {},
): PanoramaTitleLayout => {
  const baseFontSize = options.baseFontSize ?? PANORAMA_TITLE_DEFAULTS.baseFontSize;
  const minFontSize = Math.min(baseFontSize, options.minFontSize ?? PANORAMA_TITLE_DEFAULTS.minFontSize);
  const baseLetterSpacing = options.baseLetterSpacing ?? PANORAMA_TITLE_DEFAULTS.baseLetterSpacing;
  const tightLetterSpacing = options.tightLetterSpacing ?? PANORAMA_TITLE_DEFAULTS.tightLetterSpacing;
  const safetyMargin = options.safetyMargin ?? PANORAMA_TITLE_DEFAULTS.safetyMargin;

  if (!Number.isFinite(availableWidth) || availableWidth <= 0) {
    return { visibleHeading: heading, fontSize: baseFontSize, letterSpacing: baseLetterSpacing, isCondensed: false };
  }

  const usableWidth = Math.max(0, availableWidth - safetyMargin);
  const candidates = getPanoramaHeadingCandidates(heading);

  for (const candidate of candidates) {
    if (measureText(`${schoolName}${candidate}`, baseFontSize, baseLetterSpacing) <= usableWidth) {
      return {
        visibleHeading: candidate,
        fontSize: baseFontSize,
        letterSpacing: baseLetterSpacing,
        isCondensed: candidate !== heading,
      };
    }
  }

  const shortestHeading = candidates[candidates.length - 1] ?? heading;
  const shortestText = `${schoolName}${shortestHeading}`;
  const tightWidth = measureText(shortestText, baseFontSize, tightLetterSpacing);
  if (tightWidth <= usableWidth) {
    return { visibleHeading: shortestHeading, fontSize: baseFontSize, letterSpacing: tightLetterSpacing, isCondensed: true };
  }

  let fontSize = Math.max(minFontSize, Math.min(baseFontSize, Math.floor((baseFontSize * usableWidth) / Math.max(1, tightWidth))));
  while (fontSize > minFontSize && measureText(shortestText, fontSize, tightLetterSpacing) > usableWidth) {
    fontSize -= 1;
  }

  return { visibleHeading: shortestHeading, fontSize, letterSpacing: tightLetterSpacing, isCondensed: true };
};

let measureContext: CanvasRenderingContext2D | null | undefined;

const getMeasureContext = () => {
  if (measureContext !== undefined) return measureContext;
  if (typeof document === 'undefined') return (measureContext = null);
  measureContext = document.createElement('canvas').getContext('2d');
  return measureContext;
};

export const createPanoramaTitleMeasurer = (element: HTMLElement): PanoramaTextMeasurer => {
  const computed = window.getComputedStyle(element);
  const fontWeight = computed.fontWeight || '700';
  const fontFamily = computed.fontFamily || 'sans-serif';
  const context = getMeasureContext();

  return (text, fontSize, letterSpacingEm) => {
    const chars = Array.from(text);
    const tracking = chars.length * fontSize * letterSpacingEm;
    if (!context) return chars.length * fontSize + tracking;
    context.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
    return context.measureText(text).width + tracking;
  };
};
