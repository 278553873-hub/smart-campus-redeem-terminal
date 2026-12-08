import { questionnaireThemePalette } from '../../shared/questionnaireThemeTokens';
import { overlaySemantic } from '../../shared/overlayTokens';

/** 家长手机端独立色板与语义（与教师手机端晨光晴金体系解耦，保持家长端原有暖红橙视觉）。 */
export const parentMobilePalette = {
  red: {
    ...questionnaireThemePalette.red,
    300: '#F99A98',
    400: '#EE615F',
    800: '#92221F',
    900: '#731B1A',
  },
  orange: {
    50: '#FFF5EC',
    100: '#FFE8D4',
    200: '#FFD0A5',
    300: '#FFB56F',
    400: '#FF8B33',
    500: '#F75C03',
    600: '#D94E00',
    700: '#B83F00',
    800: '#913406',
    900: '#762D0B',
  },
  gold: {
    50: '#FFF8E5',
    100: '#FFEFC2',
    200: '#FFE294',
    300: '#FFD56A',
    400: '#FDB63A',
    500: '#FA9C00',
    600: '#C88100',
    700: '#9A5B00',
    800: '#7A4900',
    900: '#5C3800',
  },
  jade: {
    50: '#ECF8F6',
    100: '#D4EEE9',
    200: '#ADDCD4',
    300: '#79C3B7',
    400: '#2CCBA3',
    500: '#278779',
    600: '#1C7167',
    700: '#155B54',
    800: '#124943',
    900: '#103D38',
  },
  blue: {
    50: '#EEF5FA',
    100: '#DCEAF4',
    500: '#477EAE',
    700: '#315F88',
  },
  neutral: {
    ...questionnaireThemePalette.neutral,
    25: '#FFFCFA',
    300: '#D2CBC7',
    475: '#88817D',
    700: '#403C3A',
  },
  green: {
    ...questionnaireThemePalette.green,
    100: '#D4EAD5',
  },
} as const;

const palette = parentMobilePalette;
const teacher = {
  primary: palette.red[500],
  primaryStrong: palette.red[700],
  primaryHover: palette.red[600],
  primaryPressed: palette.red[700],
  primarySoft: palette.red[50],
  primarySoftStrong: palette.red[100],
  secondary: palette.orange[500],
  secondaryStrong: palette.orange[700],
  secondarySoft: palette.orange[50],
  reward: palette.gold[500],
  rewardStrong: palette.gold[700],
  rewardSoft: palette.gold[50],
  positive: palette.green[500],
  positiveStrong: palette.green[700],
  positiveSoft: palette.green[50],
  negative: palette.red[500],
  negativeStrong: palette.red[700],
  negativeSoft: palette.red[50],
  page: '#F6F8F9',
  pageMid: '#FBFAF9',
  pageLow: '#F6F4F3',
  surface: palette.neutral[0],
  surfaceSoft: palette.neutral[50],
  surfaceMuted: palette.neutral[100],
  pageGlass: 'rgba(255, 249, 246, 0.92)',
  surfaceGlass: 'rgba(255, 255, 255, 0.96)',
  textPrimary: palette.neutral[900],
  textSecondary: palette.neutral[500],
  textAction: palette.neutral[500],
  historyMeta: palette.neutral[475],
  textTertiary: palette.neutral[550],
  textDisabled: palette.neutral[400],
  border: palette.neutral[200],
  borderControl: palette.neutral[450],
  gridLine: palette.neutral[100],
  mask: overlaySemantic.mask,
  chartTooltip: 'rgba(23, 21, 19, 0.92)',
  chartHover: 'rgba(224, 39, 39, 0.06)',
} as const;

export const parentMobileColorSemantic = {
  ...teacher,
  // 通用页面底色沿用教师中性色；方案二的红橙底色仅由 parentGrowthColors 提供。
  // 普通表单和明细仍使用白色/浅暖灰分层；红橙浅底用于品牌强调区域。
  brandSurface: teacher.primarySoft,
  brandBorder: palette.red[200],
  alert: teacher.secondary,
  inverse: teacher.surface,
  cardGlass: `${teacher.surface}DF`,
  controlGlass: `${teacher.surface}91`,
} as const;

/** 成长记录的统计摘要专用浅色；待改进次数与明细扣分色分别表达。 */
export const parentRecordSummaryColors = {
  total: { surface: '#EDF5FD', text: '#326EA0' },
  praise: { surface: '#EAF8F2', text: '#18775D' },
  improve: { surface: '#FFF3E7', text: '#A45D2E' },
} as const;

/** 方案二的颜色与透明度。这里不允许出现宽高、字号、圆角、阴影偏移或插画设置。 */
export const parentGrowthColors = {
  ink: teacher.textPrimary,
  muted: teacher.textSecondary,
  brand: teacher.primaryStrong,
  medalLink: palette.red[800],
  positive: teacher.positive,
  actionStart: teacher.primary,
  actionEnd: teacher.primary,
  surface: teacher.primarySoft,
  border: palette.red[200],
  alert: teacher.secondary,
  inverse: teacher.surface,
  pageCoral: `${palette.red[300]}85`,
  pageCoralSoft: `${palette.red[200]}70`,
  pageApricot: palette.orange[200],
  pageApricotSoft: `${palette.orange[100]}90`,
  pageTop: palette.red[100],
  pageMiddle: teacher.primarySoft,
  pageBottom: teacher.surfaceSoft,
  evaluationStart: `${teacher.surface}ed`,
  evaluationEnd: `${teacher.primarySoft}e8`,
  evaluationBorderStart: palette.orange[200],
  evaluationBorderMiddle: palette.red[300],
  evaluationBorderEnd: palette.red[200],
  cardSurface: `${teacher.surface}DF`,
  balanceStart: teacher.primarySoft,
  balanceEnd: teacher.secondarySoft,
  messageSurface: `${teacher.surface}91`,
  shadowCard: `${teacher.primaryStrong}10`,
  shadowAction: `${teacher.primary}20`,
  shadowAvatar: `${teacher.primaryStrong}12`,
  shadowIllustration: `${teacher.primaryStrong}15`,
  orbit: `${teacher.surface}55`,
  orbitSoft: `${teacher.surface}15`,
  orbitFaint: `${teacher.surface}12`,
} as const;

const color = parentGrowthColors;
/** 配色配方仅定义画面填色，不设置控件结构、渐变区域大小或装饰形状。 */
export const parentGrowthPaint = {
  background: `radial-gradient(ellipse at 100% 16%,${color.pageCoral} 0,${color.pageCoralSoft} 24%,transparent 59%),radial-gradient(ellipse at 0 0,${color.pageApricot} 0,${color.pageApricotSoft} 28%,transparent 57%),linear-gradient(180deg,${color.pageTop},${color.pageMiddle} 48%,${color.pageBottom} 86%)`,
  evaluationBackground: `linear-gradient(115deg,${color.evaluationStart},${color.evaluationEnd}) padding-box,linear-gradient(125deg,${color.evaluationBorderStart},${color.evaluationBorderMiddle} 70%,${color.evaluationBorderEnd}) border-box`,
  balanceBackground: `linear-gradient(110deg,${color.balanceStart},${color.balanceEnd})`,
} as const;
