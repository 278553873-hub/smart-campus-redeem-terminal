/**
 * 期末报告内页背景风格预设（纯元数据定义，零静态图片依赖，手机端、A4 打印、运营后台及单测共用）：
 * - watercolor_mist：背景风格一：清雅水彩（全学段通用远山流云水彩底纸 + 清雅流云飞鸟尾花）
 * - plain：简约纯色（无背景图，纯白/冷灰极简基线）
 */
export type ReportBackgroundStyleId = 'watercolor_mist' | 'plain';

export const DEFAULT_REPORT_BACKGROUND_STYLE: ReportBackgroundStyleId = 'watercolor_mist';

export interface ReportBackgroundStyleMeta {
  value: ReportBackgroundStyleId;
  label: string;
  desc: string;
}

export const REPORT_BACKGROUND_STYLE_OPTIONS: readonly ReportBackgroundStyleMeta[] = [
  {
    value: 'watercolor_mist',
    label: '样式一：清雅水彩（默认）',
    desc: '全学段通用（幼儿园至高中）淡彩远山流云底纸与清雅留白点缀，手机端与 A4 打印同步生效',
  },
  {
    value: 'plain',
    label: '样式二：简约纯色',
    desc: '手机端晴空冷灰底、A4 端纯白纸面，极简纯净无背景图',
  },
] as const;

export const getReportBackgroundStyleMeta = (
  styleId?: ReportBackgroundStyleId | string | null,
): ReportBackgroundStyleMeta =>
  REPORT_BACKGROUND_STYLE_OPTIONS.find(item => item.value === styleId)
  ?? REPORT_BACKGROUND_STYLE_OPTIONS[0];

export const getReportBackgroundStyleLabel = (
  styleId?: ReportBackgroundStyleId | string | null,
): string => getReportBackgroundStyleMeta(styleId).label;

export const isValidReportBackgroundStyleId = (value: unknown): value is ReportBackgroundStyleId =>
  value === 'watercolor_mist' || value === 'plain';
