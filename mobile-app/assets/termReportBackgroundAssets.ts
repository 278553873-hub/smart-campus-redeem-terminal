import type { ReportBackgroundStyleId } from '../../shared/termReportBackgroundStyles';
import a4InnerPageBg from './resources/term-report-covers/a4-inner-page-bg.jpg';
import a4EmptyOrnament from './resources/term-report-covers/a4-empty-ornament.png';

export interface ReportBackgroundStyleAssets {
  /** 内页全幅水彩背景图（无背景风格时为空） */
  pageBgSrc?: string;
  /** 留白/页尾点缀透明水彩插画（无背景风格时为空） */
  ornamentSrc?: string;
}

const BACKGROUND_STYLE_ASSET_MAP: Readonly<Record<ReportBackgroundStyleId, ReportBackgroundStyleAssets>> = {
  watercolor_mist: {
    pageBgSrc: a4InnerPageBg,
    ornamentSrc: a4EmptyOrnament,
  },
  plain: {},
};

export const getReportBackgroundStyleAssets = (
  styleId?: ReportBackgroundStyleId | string | null,
): ReportBackgroundStyleAssets => {
  if (styleId === 'plain') return BACKGROUND_STYLE_ASSET_MAP.plain;
  return BACKGROUND_STYLE_ASSET_MAP.watercolor_mist;
};
