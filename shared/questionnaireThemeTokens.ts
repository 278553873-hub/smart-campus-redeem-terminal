import learningHeader from '../mobile-app/assets/resources/highlight-defaults/daily-classroom-thinking.png';
import growthHeader from '../mobile-app/assets/resources/highlight-defaults/daily-default-growth.png';
import sportsHeader from '../mobile-app/assets/resources/highlight-defaults/daily-sports-vitality.png';
import creativityHeader from '../mobile-app/assets/resources/highlight-defaults/daily-art-creativity.png';
import ambientFlowHeader from '../mobile-app/assets/resources/header-defaults/ambient-flow.png';
import ambientTechHeader from '../mobile-app/assets/resources/header-defaults/ambient-tech.png';
import { overlaySemantic } from './overlayTokens';

export const questionnaireThemePalette = {
  red: {
    50: '#FFF1F1',
    100: '#FFE2E2',
    200: '#FFC7C7',
    500: '#E02727',
    600: '#CC2020',
    700: '#BA352E',
  },
  neutral: {
    0: '#FFFFFF',
    50: '#F8F6F5',
    100: '#F1EEEC',
    200: '#E7E2DF',
    400: '#A49C97',
    450: '#918985',
    500: '#6D6764',
    550: '#7B7572',
    900: '#171513',
  },
  green: {
    50: '#F4FBF4',
    500: '#48A04D',
    700: '#2E7D32',
  },
} as const;

export type QuestionnaireThemeId = 'classic-red' | 'growth-green' | 'learning-blue';
export type QuestionnaireHeaderImageId = 'none' | 'ambient-flow' | 'ambient-tech' | 'learning' | 'growth' | 'sports' | 'creativity';

export const questionnaireHeaderImageOptions: Array<{
  id: QuestionnaireHeaderImageId;
  label: string;
  image?: string;
}> = [
  { id: 'none', label: '无头图' },
  { id: 'ambient-flow', label: '通用头图一', image: ambientFlowHeader },
  { id: 'ambient-tech', label: '通用头图二', image: ambientTechHeader },
  { id: 'learning', label: '学习探索', image: learningHeader },
  { id: 'growth', label: '成长记录', image: growthHeader },
  { id: 'sports', label: '活力运动', image: sportsHeader },
  { id: 'creativity', label: '兴趣创造', image: creativityHeader },
];

export const getQuestionnaireHeaderImage = (headerImageId: QuestionnaireHeaderImageId = 'none') => (
  questionnaireHeaderImageOptions.find(option => option.id === headerImageId)?.image
);

export const getQuestionnaireThemeIdForArchiveTheme = (themeId?: string): QuestionnaireThemeId => ({
  sky: 'learning-blue',
  leaf: 'growth-green',
}[themeId ?? ''] as QuestionnaireThemeId | undefined) ?? 'classic-red';

export const questionnaireThemeOptions: Array<{
  id: QuestionnaireThemeId;
  label: string;
  swatch: string;
}> = [
  { id: 'classic-red', label: '晨光金', swatch: '#FFCE26' },
  { id: 'learning-blue', label: '晴空蓝', swatch: '#176ED1' },
  { id: 'growth-green', label: '青岚绿', swatch: '#12806C' },
];

const questionnaireThemeAccent: Record<QuestionnaireThemeId, {
  primary: string;
  foreground: string;
  strong: string;
  pressed: string;
  soft: string;
  softStrong: string;
  page: string;
  focusRing: string;
}> = {
  'classic-red': {
    primary: '#FFCE26',
    foreground: '#4A2B04',
    strong: '#9E5D00',
    pressed: '#F2B807',
    soft: '#FFFDF2',
    softStrong: '#FFF5C8',
    page: '#F7F9FB',
    focusRing: 'rgba(120, 68, 0, 0.16)',
  },
  'growth-green': {
    primary: '#12806C',
    foreground: '#FFFFFF',
    strong: '#0F6858',
    pressed: '#0F6858',
    soft: '#EFFBF8',
    softStrong: '#D7F4EC',
    page: '#F4FAF8',
    focusRing: 'rgba(18, 128, 108, 0.16)',
  },
  'learning-blue': {
    primary: '#176ED1',
    foreground: '#FFFFFF',
    strong: '#145AB0',
    pressed: '#145AB0',
    soft: '#F2F8FF',
    softStrong: '#E1F0FF',
    page: '#F4F8FC',
    focusRing: 'rgba(23, 110, 209, 0.16)',
  },
};

export const getQuestionnaireThemeCssVariables = (
  themeId: QuestionnaireThemeId = 'classic-red',
  options?: { inputAppearance?: 'theme' | 'teacher-mobile' },
) => {
  const accent = questionnaireThemeAccent[themeId] ?? questionnaireThemeAccent['classic-red'];
  const useTeacherMobileInput = options?.inputAppearance === 'teacher-mobile';
  return {
    '--tm-brand-primary': accent.primary,
    '--tm-brand-primary-foreground': accent.foreground,
    '--tm-brand-primary-strong': accent.strong,
    '--tm-brand-primary-pressed': accent.pressed,
    '--tm-brand-primary-soft': accent.soft,
    '--tm-brand-primary-soft-strong': accent.softStrong,
    '--tm-text-link': '#2486E8',
    '--tm-status-positive': '#5BD65D',
    '--tm-status-positive-strong': '#16984A',
    '--tm-status-positive-soft': '#F3FFF6',
    '--tm-status-negative': '#E03A3A',
    '--tm-status-negative-strong': '#D13232',
    '--tm-status-negative-soft': '#FFF4F2',
    '--tm-bg-page': accent.page,
    '--tm-page-plain-header-bg': '#FFFFFF',
    '--tm-bg-surface': '#FFFFFF',
    '--tm-bg-surface-soft': '#F3F6FA',
    '--tm-bg-surface-muted': '#EAEFF5',
    '--tm-bg-page-glass': 'rgba(247, 249, 251, 0.92)',
    '--tm-bg-surface-glass': 'rgba(255, 255, 255, 0.94)',
    '--tm-text-primary': '#262D34',
    '--tm-text-secondary': '#646E7A',
    '--tm-text-tertiary': '#697380',
    '--tm-text-disabled': '#A6B0BC',
    '--tm-text-inverse': '#FFFFFF',
    '--tm-border-subtle': '#EAEFF5',
    '--tm-border-control': '#C3CCD6',
    '--tm-input-bg': '#FFFFFF',
    '--tm-input-border': useTeacherMobileInput ? '#DDE4ED' : '#C3CCD6',
    '--tm-input-text': '#262D34',
    '--tm-input-placeholder': '#8792A0',
    '--tm-input-readonly-bg': '#F3F6FA',
    '--tm-input-readonly-border': '#EAEFF5',
    '--tm-input-readonly-text': '#646E7A',
    '--tm-input-disabled-bg': '#EAEFF5',
    '--tm-input-disabled-border': '#DDE4ED',
    '--tm-input-disabled-text': '#A6B0BC',
    '--tm-questionnaire-progress': '#262D34',
    '--tm-focus-ring': '#784400',
    '--tm-input-focus-border': useTeacherMobileInput ? '#C3CCD6' : accent.primary,
    '--tm-input-focus-ring': useTeacherMobileInput ? 'transparent' : accent.focusRing,
    '--tm-mask': overlaySemantic.mask,
    '--tm-chart-tooltip': 'rgba(38, 45, 52, 0.88)',
    '--tm-shadow-card': '0 1px 2px rgba(38, 45, 52, 0.04), 0 6px 18px -12px rgba(38, 45, 52, 0.12)',
    '--tm-shadow-control': '0 1px 2px rgba(38, 45, 52, 0.05)',
    '--tm-shadow-sheet': '0 -12px 36px -16px rgba(38, 45, 52, 0.16)',
    '--tm-radius-control': '8px',
    '--tm-radius-control-compact': '8px',
    '--tm-radius-inner': '10px',
    '--tm-radius-card': '12px',
    '--tm-radius-card-compact': '12px',
    '--tm-radius-sheet': '22px',
    '--tm-size-touch': '44px',
    '--tm-font-size-page-title': '22px',
    '--tm-font-size-document-title': '22px',
    '--tm-font-size-group-title': '18px',
    '--tm-font-size-form-group-label': '14px',
    '--tm-font-size-question-title': '16px',
    '--tm-font-size-control': '14px',
    '--tm-font-size-section-title': '17px',
    '--tm-font-size-card-title': '15px',
    '--tm-font-size-body': '14px',
    '--tm-font-size-compact': '13px',
    '--tm-font-size-meta': '12px',
    '--tm-font-size-badge': '11px',
    '--tm-duration-fast': '150ms',
    '--tm-duration-panel': '300ms',
  } satisfies Record<`--${string}`, string>;
};

export const questionnaireThemeCssVariables = getQuestionnaireThemeCssVariables();
