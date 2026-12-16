import {
  teacherBrandPalette,
  teacherBrandSemantic,
  teacherMobileSunlitGoldPalette,
  teacherReportChartPalette,
} from './teacherMobileTokens';

const legacyPreviewCoral = teacherMobileSunlitGoldPalette.negative.fill;

// 小班化专属插画沿用的暖金晴空底层弥散色值（不作为独立下拉选项暴露）
const exclusiveUnderlayTone = {
  toneA: teacherReportChartPalette.sky.fill,
  toneB: teacherBrandPalette.gold[400],
  toneC: teacherBrandPalette.gold[300],
  baseTop: teacherBrandPalette.gold[50],
} as const;

const teacherGradientSchemes = [
  { id: 'scheme-1', label: '方案一 · 翡翠成长', toneA: teacherBrandPalette.jade[500], toneB: teacherBrandPalette.green[500], toneC: legacyPreviewCoral, baseTop: teacherBrandPalette.jade[50] },
  { id: 'scheme-2', label: '方案二 · 蓝绿清晨', toneA: teacherReportChartPalette.sky.fill, toneB: teacherBrandPalette.green[500], toneC: legacyPreviewCoral, baseTop: teacherBrandPalette.green[50] },
  { id: 'scheme-3', label: '方案三 · 朝气暖光', toneA: legacyPreviewCoral, toneB: teacherBrandPalette.green[500], toneC: teacherReportChartPalette.coral.fill, baseTop: teacherReportChartPalette.coral.soft },
  {
    id: 'scheme-4',
    label: '方案四 · 晴空冰川',
    toneA: '#82C6FF',
    toneB: '#FFE082',
    toneC: '#C8E4FF',
    baseTop: '#E8F3FF',
    glassBackdrop: {
      topColor: '#E8F3FF',
      midColor: '#F1F6FC',
      bottomColor: '#ECF2F8',
      warmGlow: 'rgba(255, 224, 130, 0.16)',
      coolGlow: 'rgba(130, 198, 255, 0.26)',
      accentGlow: 'rgba(200, 228, 255, 0.18)',
    },
  },
  { id: 'scheme-exclusive', label: '小班化专属', toneA: teacherBrandSemantic.surface, toneB: teacherBrandSemantic.surface, toneC: teacherBrandSemantic.surface, baseTop: teacherBrandSemantic.surface, imageUrl: '/assets/teacher-style-exclusive.png' },
] as const;

export type TeacherGradientSchemeId = typeof teacherGradientSchemes[number]['id'];

export const teacherGradientSchemeOptions: ReadonlyArray<{
  id: TeacherGradientSchemeId;
  label: string;
}> = teacherGradientSchemes.map(({ id, label }) => ({ id, label }));

export const teacherGradientStyleOptions = [
  { id: 'diffuse', label: '弥散' },
  { id: 'linear', label: '线性' },
  { id: 'aurora', label: '极光' },
  { id: 'conic', label: '柔旋' },
] as const;

export type TeacherGradientStyleId = typeof teacherGradientStyleOptions[number]['id'];

export interface TeacherGradientPreviewConfig {
  schemeId: TeacherGradientSchemeId;
  styleId: TeacherGradientStyleId;
}

export const defaultTeacherGradientPreview: TeacherGradientPreviewConfig = {
  schemeId: 'scheme-4',
  styleId: 'diffuse',
};

// 家长手机端沿用教师端同一套预览方案，默认与教师端主方案保持一致。
// 具体颜色与渐变算法仍只维护在本文件，避免家长端复制出第二套视觉数值。
export const defaultParentGradientPreview: TeacherGradientPreviewConfig = {
  schemeId: 'scheme-4',
  styleId: 'diffuse',
};

const withAlpha = (hex: string, opacity: number) => {
  const normalized = hex.replace('#', '');
  const value = Number.parseInt(normalized, 16);
  const red = (value >> 16) & 255;
  const green = (value >> 8) & 255;
  const blue = value & 255;
  return `rgba(${red}, ${green}, ${blue}, ${opacity})`;
};

export interface TeacherGradientPreviewVisual {
  backgroundColor: string;
  backgroundImage: string;
  overlayBackgroundImage?: string;
  backgroundSize?: string;
  backgroundPosition?: string;
  backgroundRepeat?: string;
}

export type TeacherGradientDirection = 'forward' | 'reverse';

export const getTeacherGradientPreviewVisual = ({
  schemeId,
  styleId,
}: TeacherGradientPreviewConfig, direction: TeacherGradientDirection = 'forward'): TeacherGradientPreviewVisual => {
  const scheme = teacherGradientSchemes.find(item => item.id === schemeId)
    ?? teacherGradientSchemes.find(item => item.id === defaultTeacherGradientPreview.schemeId)
    ?? teacherGradientSchemes[0];
  const { toneA, toneB, toneC, baseTop } = scheme;
  const leadingTone = direction === 'reverse' ? toneB : toneA;
  const trailingTone = direction === 'reverse' ? toneA : toneB;

  if ('imageUrl' in scheme && scheme.imageUrl) {
    const underlayScheme = exclusiveUnderlayTone;
    const underlayLeadingTone = direction === 'reverse' ? underlayScheme.toneB : underlayScheme.toneA;
    const underlayTrailingTone = direction === 'reverse' ? underlayScheme.toneA : underlayScheme.toneB;
    const underlayTailWash = `linear-gradient(180deg, transparent 52%, ${withAlpha(underlayTrailingTone, 0.05)} 100%)`;
    return {
      backgroundColor: underlayScheme.baseTop,
      backgroundImage: [
        `url(${scheme.imageUrl})`,
        underlayTailWash,
        `radial-gradient(ellipse 84% 50% at -8% 24%, ${withAlpha(underlayLeadingTone, 0.16)} 0%, transparent 72%)`,
        `radial-gradient(ellipse 82% 52% at 108% 34%, ${withAlpha(underlayTrailingTone, 0.14)} 0%, transparent 74%)`,
        `radial-gradient(ellipse 44% 24% at 20% -2%, ${withAlpha(underlayScheme.toneC, 0.04)} 0%, transparent 70%)`,
        `linear-gradient(180deg, ${underlayScheme.baseTop} 0%, ${teacherBrandSemantic.pageMid} 52%, ${teacherBrandSemantic.surface} 82%)`,
      ].join(', '),
      backgroundSize: 'contain, auto, auto, auto, auto, auto',
      backgroundPosition: 'center bottom, center, center, center, center, center',
      backgroundRepeat: 'no-repeat',
    };
  }

  if ('glassBackdrop' in scheme && scheme.glassBackdrop) {
    const { topColor, midColor, bottomColor, warmGlow, coolGlow, accentGlow } = scheme.glassBackdrop;
    const firstGlow = direction === 'reverse' ? coolGlow : warmGlow;
    const secondGlow = direction === 'reverse' ? warmGlow : coolGlow;
    const baseVertical = `linear-gradient(180deg, ${topColor} 0%, ${midColor} 42%, ${bottomColor} 100%)`;

    if (styleId === 'linear') {
      return {
        backgroundColor: bottomColor,
        backgroundImage: [
          `linear-gradient(148deg, ${firstGlow} 0%, ${accentGlow} 36%, ${secondGlow} 68%, transparent 100%)`,
          baseVertical,
        ].join(', '),
      };
    }

    if (styleId === 'aurora') {
      return {
        backgroundColor: bottomColor,
        backgroundImage: [
          `radial-gradient(ellipse 78% 36% at 14% -4%, ${firstGlow} 0%, transparent 74%)`,
          baseVertical,
        ].join(', '),
        overlayBackgroundImage: `linear-gradient(112deg, transparent 6%, ${firstGlow} 24%, ${accentGlow} 48%, ${secondGlow} 72%, transparent 94%)`,
      };
    }

    if (styleId === 'conic') {
      return {
        backgroundColor: bottomColor,
        backgroundImage: [
          `linear-gradient(180deg, transparent 0%, transparent 46%, ${bottomColor} 92%)`,
          `radial-gradient(circle at 50% 22%, rgba(255, 255, 255, 0.42) 0%, transparent 48%)`,
          `conic-gradient(from 212deg at 50% 20%, ${accentGlow}, ${firstGlow}, ${secondGlow}, ${accentGlow})`,
          baseVertical,
        ].join(', '),
      };
    }

    return {
      backgroundColor: bottomColor,
      backgroundImage: [
        `radial-gradient(ellipse 86% 44% at 12% -6%, ${firstGlow} 0%, ${accentGlow} 46%, transparent 76%)`,
        `radial-gradient(ellipse 80% 42% at 92% 4%, ${secondGlow} 0%, transparent 74%)`,
        baseVertical,
      ].join(', '),
    };
  }

  const tailWash = `linear-gradient(180deg, transparent 52%, ${withAlpha(trailingTone, 0.05)} 100%)`;

  if (styleId === 'linear') {
    return {
      backgroundColor: baseTop,
      backgroundImage: [
        tailWash,
        `linear-gradient(180deg, transparent 0%, transparent 38%, ${withAlpha(teacherBrandSemantic.surface, 0.52)} 64%, ${teacherBrandSemantic.surface} 86%)`,
        `linear-gradient(142deg, ${withAlpha(toneC, 0.05)} 0%, ${withAlpha(leadingTone, 0.15)} 42%, ${withAlpha(trailingTone, 0.14)} 72%, ${teacherBrandSemantic.surface} 100%)`,
      ].join(', '),
    };
  }

  if (styleId === 'aurora') {
    return {
      backgroundColor: baseTop,
      backgroundImage: [
        tailWash,
        `radial-gradient(ellipse 42% 22% at 8% 0%, ${withAlpha(toneC, 0.035)} 0%, transparent 72%)`,
        `linear-gradient(180deg, ${baseTop} 0%, ${teacherBrandSemantic.pageMid} 58%, ${teacherBrandSemantic.surface} 84%)`,
      ].join(', '),
      overlayBackgroundImage: `linear-gradient(108deg, transparent 4%, ${withAlpha(leadingTone, 0.2)} 20%, transparent 38%, ${withAlpha(trailingTone, 0.18)} 58%, transparent 76%, ${withAlpha(toneC, 0.1)} 90%, transparent 98%)`,
    };
  }

  if (styleId === 'conic') {
    return {
      backgroundColor: baseTop,
      backgroundImage: [
        tailWash,
        `linear-gradient(180deg, transparent 0%, ${withAlpha(teacherBrandSemantic.surface, 0.18)} 36%, ${teacherBrandSemantic.surface} 84%)`,
        `radial-gradient(circle at 50% 28%, ${withAlpha(teacherBrandSemantic.surface, 0.56)} 0%, transparent 42%)`,
        `conic-gradient(from 218deg at 50% 26%, ${withAlpha(toneC, 0.07)}, ${withAlpha(leadingTone, 0.14)}, ${withAlpha(trailingTone, 0.13)}, ${withAlpha(leadingTone, 0.1)}, ${withAlpha(toneC, 0.07)})`,
      ].join(', '),
    };
  }

  if ('cleanDiffuse' in scheme && scheme.cleanDiffuse) {
    return {
      backgroundColor: teacherBrandSemantic.surface,
      backgroundImage: [
        tailWash,
        `radial-gradient(ellipse 62% 42% at -12% 22%, ${withAlpha(leadingTone, 0.11)} 0%, transparent 70%)`,
        `radial-gradient(ellipse 60% 44% at 112% 30%, ${withAlpha(trailingTone, 0.1)} 0%, transparent 72%)`,
        `linear-gradient(180deg, ${teacherBrandSemantic.surface} 0%, ${teacherBrandSemantic.pageMid} 56%, ${teacherBrandSemantic.surface} 86%)`,
      ].join(', '),
    };
  }

  return {
    backgroundColor: baseTop,
    backgroundImage: [
      tailWash,
      `radial-gradient(ellipse 84% 50% at -8% 24%, ${withAlpha(leadingTone, 0.16)} 0%, transparent 72%)`,
      `radial-gradient(ellipse 82% 52% at 108% 34%, ${withAlpha(trailingTone, 0.14)} 0%, transparent 74%)`,
      `radial-gradient(ellipse 44% 24% at 20% -2%, ${withAlpha(toneC, 0.04)} 0%, transparent 70%)`,
      `linear-gradient(180deg, ${baseTop} 0%, ${teacherBrandSemantic.pageMid} 52%, ${teacherBrandSemantic.surface} 82%)`,
    ].join(', '),
  };
};
