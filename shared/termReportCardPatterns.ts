/**
 * 期末报告板块卡片底纹 / 背景样式基础定义（纯元数据，零 DOM / 图片依赖）：
 * - 手机端报告、运营后台配置、A4 预览与 A4 PDF 导出共用同一套标识与映射；
 * - 将草堂小学定制版的 7 款绘本角晕与手绘矢量底纹抽象为平台级可配置底纹，
 *   任意学校模版或自定义板块均可在运营后台按需选用。
 */
export type CaotangCardPatternVariant =
  | 'letter'
  | 'growth'
  | 'subjects'
  | 'moments'
  | 'overall'
  | 'advice'
  | 'family';

export type ReportCardWatermarkId =
  | 'none'
  | 'quote'
  | 'caotang_letter'
  | 'caotang_growth'
  | 'caotang_subjects'
  | 'caotang_moments'
  | 'caotang_overall'
  | 'caotang_advice'
  | 'caotang_family';

export interface ReportCardWatermarkMeta {
  value: ReportCardWatermarkId;
  label: string;
  /** 对应草堂绘本底纹变体（非绘本底纹时为 undefined） */
  patternVariant?: CaotangCardPatternVariant;
}

export const REPORT_CARD_WATERMARK_META_OPTIONS: readonly ReportCardWatermarkMeta[] = [
  { value: 'none', label: '无底纹' },
  { value: 'quote', label: '右下淡引号' },
  { value: 'caotang_letter', label: '绘本底纹：春绿信笺', patternVariant: 'letter' },
  { value: 'caotang_growth', label: '绘本底纹：星空嫩芽', patternVariant: 'growth' },
  { value: 'caotang_subjects', label: '绘本底纹：彩星波浪', patternVariant: 'subjects' },
  { value: 'caotang_moments', label: '绘本底纹：粉花流光', patternVariant: 'moments' },
  { value: 'caotang_overall', label: '绘本底纹：暖绿叶枝', patternVariant: 'overall' },
  { value: 'caotang_advice', label: '绘本底纹：晴空纸飞机', patternVariant: 'advice' },
  { value: 'caotang_family', label: '绘本底纹：暖心牵手', patternVariant: 'family' },
] as const;

const WATERMARK_META_MAP: Readonly<Record<string, ReportCardWatermarkMeta>> = Object.fromEntries(
  REPORT_CARD_WATERMARK_META_OPTIONS.map(item => [item.value, item]),
);

export const isValidReportCardWatermarkId = (value: unknown): value is ReportCardWatermarkId =>
  typeof value === 'string' && value in WATERMARK_META_MAP;

export const getReportCardWatermarkMeta = (
  watermark?: string | null,
): ReportCardWatermarkMeta =>
  (watermark && WATERMARK_META_MAP[watermark]) || REPORT_CARD_WATERMARK_META_OPTIONS[0];

export const resolveCaotangPatternFromWatermark = (
  watermark?: string | null,
): CaotangCardPatternVariant | null =>
  (watermark && WATERMARK_META_MAP[watermark]?.patternVariant) ?? null;

/** 草堂小学定制版各板块默认底纹映射（运营后台未覆写时兜底） */
export const DEFAULT_CAOTANG_SECTION_WATERMARKS: Readonly<Record<string, ReportCardWatermarkId>> = {
  openingPreface: 'caotang_letter',
  fiveEducationRadar: 'caotang_growth',
  subjectGradeDistribution: 'caotang_subjects',
  highlightMoments: 'caotang_moments',
  overallEvaluation: 'caotang_overall',
  growthSuggestions: 'caotang_advice',
  parentChildActivityGuide: 'caotang_family',
};

export const CAOTANG_SECTION_WATERMARKS_STORAGE_KEY = 'ops_term_report_caotang_watermarks_v1';

/** 读取运营后台同步的草堂模版各板块底纹（未配置项自动回退默认草堂底纹） */
export const readCaotangSectionWatermarks = (): Record<string, ReportCardWatermarkId> => {
  const base: Record<string, ReportCardWatermarkId> = { ...DEFAULT_CAOTANG_SECTION_WATERMARKS };
  if (typeof window === 'undefined') return base;
  try {
    const raw = window.localStorage.getItem(CAOTANG_SECTION_WATERMARKS_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return base;
    for (const [sectionId, value] of Object.entries(parsed)) {
      if (isValidReportCardWatermarkId(value)) {
        base[sectionId] = value;
      }
    }
    return base;
  } catch {
    return base;
  }
};

/** 写入运营后台配置的草堂模版各板块底纹，供手机端草堂视图与 A4 PDF 导出实时同步 */
export const writeCaotangSectionWatermarks = (
  watermarks: Record<string, ReportCardWatermarkId>,
): void => {
  if (typeof window === 'undefined') return;
  try {
    const cleaned: Record<string, ReportCardWatermarkId> = {};
    for (const [key, value] of Object.entries(watermarks)) {
      if (isValidReportCardWatermarkId(value)) {
        cleaned[key] = value;
      }
    }
    window.localStorage.setItem(CAOTANG_SECTION_WATERMARKS_STORAGE_KEY, JSON.stringify(cleaned));
  } catch {
    // 忽略浏览器存储异常
  }
};
