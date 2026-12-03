export const teacherMobileYellowReferencePalette = {
    primary: '#FFD700',
    orange: '#FF8600',
    redOrange: '#FF4D07',
    neutral: {
        50: '#F8FAFB',
        100: '#ECEEF2',
        300: '#C4C7D1',
        400: '#AEB1B9',
        600: '#69717C',
        900: '#2B3136',
    },
} as const;

const reference = teacherMobileYellowReferencePalette;
const yellow = {
    50: '#FFFBE5',
    100: '#FFF6BF',
    200: '#FFF097',
    300: '#FFE24A',
    400: reference.primary,
    500: '#F2CB00',
    600: '#E6BC00',
    700: '#AA8B00',
    800: '#715B00',
    900: '#694019',
} as const;

export const teacherMobileYellowBrandVariables = {
    '--tm-brand-primary': yellow[400],
    '--tm-brand-primary-hover': yellow[400],
    '--tm-brand-primary-pressed': yellow[400],
    '--tm-brand-primary-soft': yellow[50],
    '--tm-brand-primary-soft-strong': yellow[100],
    '--tm-brand-primary-strong': yellow[800],
    '--tm-brand-primary-foreground': reference.neutral[900],
    '--tm-brand-secondary': reference.orange,
    '--tm-brand-tertiary': reference.redOrange,
    '--tm-bg-page': reference.neutral[50],
    '--tm-border-subtle': reference.neutral[100],
    '--tm-text-primary': reference.neutral[900],
    '--tm-text-secondary': reference.neutral[600],
    '--tm-font-family-body': '"PingFang SC", "HarmonyOS Sans SC", "MiSans", "OPPO Sans", "vivo Sans", "Noto Sans CJK SC", "Microsoft YaHei", system-ui, sans-serif',
    '--tm-focus-ring': yellow[800],
    '--tm-selection-segment-active-text': yellow[400],
    '--tm-selection-text-active': yellow[800],
} as const;

export const teacherMobileGoldHeaderVariables = {
    '--tm-gold-header-start': yellow[400],
    '--tm-gold-header-middle': yellow[300],
    '--tm-gold-header-end': yellow[200],
    '--tm-gold-header-fade': yellow[100],
    '--tm-gold-header-fade-light': yellow[50],
    '--tm-gold-header-background': reference.neutral[50],
    '--tm-gold-period-font': teacherMobileYellowBrandVariables['--tm-font-family-body'],
    '--tm-gold-period-track': '#F4F4F4',
    '--tm-gold-period-active-text': yellow[400],
    '--tm-gold-period-inactive-text': '#9B9B9B',
    '--tm-gold-period-contrast-text': yellow[800],
    '--tm-gold-period-focus-ring': yellow[800],
    '--tm-gold-pill-active-bg': yellow[400],
    '--tm-gold-pill-active-border': yellow[600],
    '--tm-gold-pill-active-text': yellow[900],
    '--tm-gold-pill-pressed-bg': yellow[500],
    '--tm-gold-tab-surface-start': '#FFF2BD',
    '--tm-gold-tab-surface-mid': '#FFF8DB',
    '--tm-gold-tab-surface-end': '#FFFDF5',
    '--tm-gold-tab-inactive-text': '#6B5B35',
    '--tm-gold-tab-seam-shadow': 'rgb(208 164 24 / 16%)',
    '--tm-gold-tab-glow': 'rgb(255 210 0 / 48%)',
    '--tm-gold-ribbon-start': '#FFB800',
    '--tm-gold-ribbon-mid': '#FFD21F',
    '--tm-gold-ribbon-end': '#FFE566',
    '--tm-gold-ribbon-fold': '#D69100',
    '--tm-gold-badge-start': '#FFE24A',
    '--tm-gold-badge-end': '#FFAE00',
    '--tm-gold-badge-tail': '#FFCA1A',
} as const;

/**
 * 方案一「晨光晴金（Sunlit Morning Gold）」原始色阶（教育类亮黄升级试点）：
 * - 浅亮层保持清晨阳光的清透感（96°→90°），去除了纯 #FFD700 的零蓝通道荧光感；
 * - 中深层顺滑暖移至蜂蜜琥珀与深焦糖（72°→63°），根治暗黄发绿发闷问题；
 * - 配套晴空冷灰中性体系（蓝天配晨光），保持高信息密度报表的清爽透气。
 */
export const teacherMobileSunlitGoldPalette = {
    gold: {
        50: '#FFFDF2',
        100: '#FFF5C8',
        200: '#FFE885',
        300: '#FFDB4D',
        400: '#FFCE26',
        500: '#F2B807',
        600: '#CC8500',
        700: '#9E5D00',
        800: '#784400',
        900: '#4A2B04',
    },
    neutral: {
        50: '#F7F9FB',
        75: '#F3F6FA',
        100: '#EAEFF5',
        300: '#C3CCD6',
        400: '#A6B0BC',
        500: '#8792A0',
        550: '#697380',
        600: '#646E7A',
        700: '#4D5661',
        800: '#3B4450',
        900: '#262D34',
    },
    /** 晨光晴金配套的正负反馈三层色阶（浅底 / 图形 / 鲜亮数字，并在高对比模式自动兜底加深）。 */
    positive: {
        soft: '#F3FFF6',
        fill: '#5BD65D',
        fillLight: '#88E58B',
        text: '#16984A',
        textContrast: '#138542',
    },
    negative: {
        soft: '#FFF4F2',
        fill: '#FF5C58',
        fillLight: '#FF8A80',
        text: '#EE4743',
        textContrast: '#D13232',
    },
} as const;

const sunlitGold = teacherMobileSunlitGoldPalette.gold;
const sunlitNeutral = teacherMobileSunlitGoldPalette.neutral;
const sunlitPositive = teacherMobileSunlitGoldPalette.positive;
const sunlitNegative = teacherMobileSunlitGoldPalette.negative;

/**
 * 晨光晴金体系配套业务辅色色板（同晴空冷灰底盘、按业务域区分视觉心智、与正负反馈零语义冲突）：
 * - sky（晴空澄蓝）：学评报表、全校统计与理性分析台（600 实底配白字 5.01:1，700 白底文字 6.73:1）；
 * - teal（青岚玉翠）：协同管理、AI 班主任助理、社团与团队（偏冷蓝青 170° 区隔表扬绿，600 配白字 4.85:1）；
 * - apricot（晨曦暖杏）：家校互动、家长反馈与温和提醒（暖杏调区隔待改进珊瑚红，600 配白字 4.71:1）。
 */
export const teacherMobileSunlitAccentPalettes = {
    sky: {
        50: '#F2F8FF',
        100: '#E1F0FF',
        200: '#C2E1FF',
        300: '#8DC8FF',
        400: '#43A8F5',
        500: '#2486E8',
        600: '#176ED1',
        700: '#145AB0',
        800: '#11468A',
        900: '#0D2F5E',
        mistStart: '#DCEEFF',
        mistMid: '#F1F8FF',
        mistGlow: 'rgb(36 134 232 / 14%)',
        indicatorGlow: '0 2px 8px rgb(23 110 209 / 34%)',
        hoverShadow: 'rgba(36, 134, 232, 0.10)',
        tooltipBorder: 'rgba(194, 225, 255, 0.22)',
    },
    teal: {
        50: '#EFFBF8',
        100: '#D7F4EC',
        200: '#AEE8DA',
        300: '#72D6C0',
        400: '#2EC2A4',
        500: '#189E85',
        600: '#12806C',
        700: '#0F6858',
        800: '#0D5246',
        900: '#0B3B33',
        mistStart: '#D9F4EC',
        mistMid: '#EFFBF8',
        mistGlow: 'rgb(24 158 133 / 14%)',
        indicatorGlow: '0 2px 8px rgb(18 128 108 / 32%)',
        hoverShadow: 'rgba(24, 158, 133, 0.10)',
        tooltipBorder: 'rgba(174, 232, 218, 0.22)',
    },
    apricot: {
        50: '#FFF7F0',
        100: '#FFEBD9',
        200: '#FFD5B0',
        300: '#FFB77A',
        400: '#FF9240',
        500: '#EB7216',
        600: '#BF5306',
        700: '#A64600',
        800: '#803600',
        900: '#542300',
        mistStart: '#FFE9D6',
        mistMid: '#FFF6EE',
        mistGlow: 'rgb(235 114 22 / 14%)',
        indicatorGlow: '0 2px 8px rgb(191 83 6 / 32%)',
        hoverShadow: 'rgba(235, 114, 22, 0.10)',
        tooltipBorder: 'rgba(255, 213, 176, 0.22)',
    },
} as const;

export type TeacherMobileSunlitAccentKey = keyof typeof teacherMobileSunlitAccentPalettes;

/**
 * 晨光晴金体系「8 色无红清透分类板 + 冷灰分段」（用于环形占比图等无正负语义的分类对比）：
 * - 严禁包含珊瑚红/表扬绿（杜绝与班评「待改进红 #FF5C58 / 表扬绿 #5BD65D」语义撞车）；
 * - 至少保障 8 育 / 8 个一级指标各自拥有高区分度独立清透色（CIELAB 感知色距全对 ≥ 30，与珊瑚红/表扬绿均 ≥ 60）；
 * - 当学校按学科配置 > 8 个（如 9～16 个学科）一级指标时，按次数取前 8 项分配 8 色，第 9 项起在环上保持独立冷灰分段（#C3CCD6），点击任意段或下方明细时对应灰段加深高亮（#6E8EAE）并展示该具体指标数据，绝不合并为「合计」。
 */
export const teacherMobileSunlitCategoryPalette = {
    series: [
        '#3B9EF5', // 1 晴空澄蓝
        '#FFCE26', // 2 晨光晴金（呼应品牌主色）
        '#2EC2A4', // 3 青岚玉翠
        '#8B7CF6', // 4 晴雾淡紫（低噪清透，无暗沉）
        '#FF9240', // 5 晨曦暖杏
        '#5B7CFA', // 6 天青石蓝
        '#0FAFD6', // 7 清泉湖青（感知色距 32+，距红 107 / 距绿 87）
        '#E074C8', // 8 丁香兰紫（感知色距 39+，距红 61 / 距绿 133）
    ],
    other: sunlitNeutral[300], // #C3CCD6 晴空冷灰（第 9 项起独立灰段与下方灰点）
    otherActive: '#6E8EAE', // 晴空石板蓝灰（点击选中某段冷灰指标时的环上联动高亮色）
} as const;

export const teacherMobileSunlitChartCategoryVariables = {
    '--tm-chart-category-1': teacherMobileSunlitCategoryPalette.series[0],
    '--tm-chart-category-2': teacherMobileSunlitCategoryPalette.series[1],
    '--tm-chart-category-3': teacherMobileSunlitCategoryPalette.series[2],
    '--tm-chart-category-4': teacherMobileSunlitCategoryPalette.series[3],
    '--tm-chart-category-5': teacherMobileSunlitCategoryPalette.series[4],
    '--tm-chart-category-6': teacherMobileSunlitCategoryPalette.series[5],
    '--tm-chart-category-7': teacherMobileSunlitCategoryPalette.series[6],
    '--tm-chart-category-8': teacherMobileSunlitCategoryPalette.series[7],
    '--tm-chart-category-other': teacherMobileSunlitCategoryPalette.other,
    '--tm-chart-category-other-active': teacherMobileSunlitCategoryPalette.otherActive,
} as const;

/**
 * 页面主行动按钮的色彩分工策略（对应三层用色规范）：
 * - 'accent'：纯查看/专题分析看板（如学评报表），封闭弹层内的确认主按钮跟随当前业务辅色，避免冷色日历下突兀跳出亮黄按钮；
 * - 'brand'：高频录入/表单管理型业务子页（如社团、家校配置），识别层与筛选层跟业务辅色，但提交/保存主按钮与勾选框坚守品牌晨光晴金（#FFCE26 配 #4A2B04）肌肉记忆。
 */
export type SunlitPrimaryActionTone = 'accent' | 'brand';

export interface SunlitDomainAccentOptions {
    primaryActionTone?: SunlitPrimaryActionTone;
}

const sunlitSky = teacherMobileSunlitAccentPalettes.sky;
const sunlitTeal = teacherMobileSunlitAccentPalettes.teal;
const sunlitApricot = teacherMobileSunlitAccentPalettes.apricot;

/**
 * 局部点缀辅色令牌（供 80% 品牌晨光金主色页内部做局部模块识别，如快捷入口、分组图标、轻徽标）：
 * 仅用于局部点缀，绝不改动所在页面的页签主色、竖标主色与底部主按钮色。
 */
export const teacherMobileSunlitAccentSpotVariables = {
    '--tm-accent-sky-soft': sunlitSky[50],
    '--tm-accent-sky-soft-strong': sunlitSky[100],
    '--tm-accent-sky': sunlitSky[600],
    '--tm-accent-sky-graphic': sunlitSky[500],
    '--tm-accent-sky-strong': sunlitSky[700],
    '--tm-accent-sky-foreground': '#FFFFFF',
    '--tm-accent-teal-soft': sunlitTeal[50],
    '--tm-accent-teal-soft-strong': sunlitTeal[100],
    '--tm-accent-teal': sunlitTeal[600],
    '--tm-accent-teal-graphic': sunlitTeal[500],
    '--tm-accent-teal-strong': sunlitTeal[700],
    '--tm-accent-teal-foreground': '#FFFFFF',
    '--tm-accent-apricot-soft': sunlitApricot[50],
    '--tm-accent-apricot-soft-strong': sunlitApricot[100],
    '--tm-accent-apricot': sunlitApricot[600],
    '--tm-accent-apricot-graphic': sunlitApricot[500],
    '--tm-accent-apricot-strong': sunlitApricot[700],
    '--tm-accent-apricot-foreground': '#FFFFFF',
} as const;

/** 晨光晴金主色页默认模块识别层与跨页荣誉层令牌（保障主色页与辅色页消费完全一致的 --tm-domain-* 契约）。 */
export const sunlitGoldDomainDefaults = {
    '--tm-domain-accent': sunlitGold[400],
    '--tm-domain-accent-hover': sunlitGold[400],
    '--tm-domain-accent-pressed': sunlitGold[500],
    '--tm-domain-accent-soft': sunlitGold[50],
    '--tm-domain-accent-soft-strong': sunlitGold[100],
    '--tm-domain-accent-strong': sunlitGold[700],
    '--tm-domain-accent-foreground': sunlitGold[900],
    '--tm-domain-accent-bar': 'linear-gradient(180deg, #FF9F0A 0%, #FFCE26 100%)',
    '--tm-domain-mist-start': '#FFF4C7',
    '--tm-domain-mist-mid': '#FFFAEA',
    '--tm-domain-mist-end': '#FFFFFF',
    '--tm-domain-mist-glow': 'rgb(255 206 38 / 24%)',
    '--tm-domain-mist-secondary-glow': 'rgb(67 176 246 / 7%)',
    '--tm-domain-indicator-glow': '0 2px 8px rgb(255 206 38 / 55%)',
    '--tm-domain-honor-start': '#FFF7D6',
    '--tm-domain-honor-end': '#FFFDF5',
    '--tm-domain-honor-text': sunlitGold[700],
    '--tm-domain-action-bg': sunlitGold[400],
    '--tm-domain-action-pressed-bg': sunlitGold[500],
    '--tm-domain-action-text': sunlitGold[900],
} as const;

/** 晨光晴金配套的正负语义三层令牌（浅底 / 图形 / 鲜亮数字 + 高对比兜底）。 */
export const teacherMobileSunlitFeedbackVariables = {
    '--tm-chart-positive-soft': sunlitPositive.soft,
    '--tm-chart-positive': sunlitPositive.fill,
    '--tm-chart-positive-light': sunlitPositive.fillLight,
    '--tm-chart-positive-text': sunlitPositive.text,
    '--tm-chart-positive-text-contrast': sunlitPositive.textContrast,
    '--tm-chart-negative-soft': sunlitNegative.soft,
    '--tm-chart-negative': sunlitNegative.fill,
    '--tm-chart-negative-light': sunlitNegative.fillLight,
    '--tm-chart-negative-text': sunlitNegative.text,
    '--tm-chart-negative-text-contrast': sunlitNegative.textContrast,
    '--tm-record-positive-text': sunlitPositive.text,
    '--tm-record-negative-text': sunlitNegative.text,
    '--tm-score-negative': sunlitNegative.text,
} as const;

/** 晨光晴金配套的晴空冷灰中性语义令牌（主页面与 Portal 弹窗共用）。 */
export const teacherMobileYellowNeutralVariables = {
    '--tm-bg-page': sunlitNeutral[50],
    '--tm-bg-surface-soft': sunlitNeutral[50],
    '--tm-bg-surface-muted': sunlitNeutral[100],
    '--tm-border-subtle': sunlitNeutral[100],
    '--tm-text-primary': sunlitNeutral[900],
    '--tm-text-secondary': sunlitNeutral[600],
    '--tm-text-tertiary': sunlitNeutral[550],
    '--tm-text-disabled': sunlitNeutral[400],
    '--tm-nav-item-default': sunlitNeutral[600],
    '--tm-action-icon-neutral': sunlitNeutral[600],
    '--tm-student-roster-number-bg': sunlitNeutral[100],
    '--tm-student-roster-number-text': sunlitNeutral[700],
} as const;

const classReportV2SunlitSurfaceVariables = {
    '--tm-gold-header-start': sunlitGold[400],
    '--tm-gold-header-middle': sunlitGold[300],
    '--tm-gold-header-end': sunlitGold[200],
    '--tm-gold-header-fade': sunlitGold[100],
    '--tm-gold-header-fade-light': sunlitGold[50],
    '--tm-gold-header-background': sunlitNeutral[50],
    '--tm-gold-period-font': teacherMobileYellowBrandVariables['--tm-font-family-body'],
    '--tm-gold-period-track': '#F3F6FA',
    '--tm-gold-period-active-text': sunlitGold[700],
    '--tm-gold-period-inactive-text': sunlitNeutral[600],
    '--tm-gold-period-contrast-text': sunlitGold[700],
    '--tm-gold-period-focus-ring': sunlitGold[800],
    '--tm-gold-pill-radius': '999px',
    '--tm-gold-pill-height': '28px',
    '--tm-gold-pill-inline-padding': '12px',
    '--tm-gold-pill-font-size': 'var(--tm-font-size-meta)',
    '--tm-gold-pill-active-bg': sunlitGold[400],
    '--tm-gold-pill-active-border': sunlitGold[500],
    '--tm-gold-pill-active-text': sunlitGold[900],
    '--tm-gold-pill-pressed-bg': sunlitGold[500],
    '--tm-gold-pill-card-inactive-bg': sunlitNeutral[75],
    '--tm-gold-pill-card-inactive-pressed-bg': sunlitNeutral[100],
    '--tm-gold-pill-card-inactive-text': sunlitNeutral[700],
    '--tm-gold-tab-surface-start': '#FFF3BF',
    '--tm-gold-tab-surface-mid': '#FFF8DA',
    '--tm-gold-tab-surface-end': '#FFFDF5',
    '--tm-gold-tab-inactive-text': '#6E511D',
    '--tm-gold-tab-seam-shadow': 'rgb(204 133 0 / 16%)',
    '--tm-gold-tab-glow': 'rgb(255 206 38 / 46%)',
    '--tm-gold-ribbon-start': '#FFCA1A',
    '--tm-gold-ribbon-mid': sunlitGold[300],
    '--tm-gold-ribbon-end': '#FFEC8F',
    '--tm-gold-ribbon-fold': '#D99B00',
    '--tm-gold-card-accent-bar': 'linear-gradient(180deg, #FF9F0A 0%, #FFCE26 100%)',
    '--tm-gold-card-border': 'rgb(255 255 255 / 96%)',
    '--tm-gold-card-surface': 'linear-gradient(180deg, rgb(255 253 247 / 90%) 0%, rgb(255 255 255 / 88%) 26%, rgb(255 255 255 / 95%) 100%)',
    '--tm-gold-card-shadow': '0 1px 3px rgb(64 60 58 / 4%), 0 10px 24px -14px rgb(64 60 58 / 10%), inset 0 1px 0 rgb(255 255 255 / 95%)',
    '--tm-gold-glass-muted-text': sunlitNeutral[700],
    '--tm-gold-sort-arrow-inactive': sunlitNeutral[500],
    '--tm-gold-rank-first-start': '#FFF7D6',
    '--tm-gold-rank-first-end': '#FFFDF5',
    '--tm-gold-rank-podium-start': sunlitNeutral[75],
    '--tm-gold-rank-podium-end': '#FAFCFE',
    '--tm-gold-sheet-header-start': '#FFFDF3',
    '--tm-gold-sheet-header-end': '#FFFFFF',
    '--tm-gold-sheet-meta-bg': sunlitNeutral[50],
    '--tm-gold-class-tag-bg': sunlitNeutral[75],
    '--tm-gold-class-tag-text': sunlitNeutral[800],
    '--tm-gold-detail-body-text': sunlitNeutral[800],
    '--tm-gold-detail-divider': 'rgb(38 45 52 / 7%)',
    '--tm-gold-fab-bg': 'rgb(255 255 255 / 92%)',
    '--tm-gold-fab-pressed-bg': sunlitGold[50],
    '--tm-gold-fab-border': 'rgb(204 133 0 / 26%)',
    '--tm-gold-fab-text': sunlitGold[900],
    '--tm-gold-fab-icon': sunlitGold[700],
    '--tm-gold-fab-shadow': '0 4px 14px rgb(74 43 4 / 10%), 0 1px 3px rgb(38 45 52 / 8%)',
    '--tm-gold-sheet-option-bg': sunlitNeutral[50],
    '--tm-gold-sheet-option-active-bg': sunlitGold[50],
    '--tm-gold-sheet-option-active-border': sunlitGold[500],
    '--tm-gold-sheet-checkbox-border': sunlitNeutral[300],
    '--tm-gold-sheet-checkbox-bg': sunlitGold[400],
    '--tm-gold-sheet-checkbox-check': sunlitGold[900],
    '--tm-gold-sheet-secondary-btn-bg': sunlitNeutral[75],
    '--tm-gold-sheet-secondary-btn-pressed-bg': sunlitNeutral[100],
    '--tm-gold-picker-nav-btn-bg': sunlitNeutral[75],
    '--tm-gold-picker-nav-btn-pressed-bg': sunlitNeutral[100],
    '--tm-gold-picker-cell-bg': sunlitNeutral[50],
    '--tm-gold-picker-cell-pressed-bg': sunlitNeutral[100],
    '--tm-gold-picker-today-text': sunlitGold[700],
    '--tm-gold-picker-shortcut-bg': sunlitGold[100],
    '--tm-gold-picker-shortcut-pressed-bg': sunlitGold[200],
    '--tm-gold-picker-shortcut-text': sunlitGold[700],
    '--tm-gold-picker-selected-bg': sunlitGold[400],
    '--tm-gold-picker-selected-pressed-bg': sunlitGold[500],
    '--tm-gold-picker-selected-text': sunlitGold[900],
    '--tm-gold-trend-score-line': '#F5A600',
    '--tm-gold-trend-score-line-end': '#FFCA28',
    '--tm-gold-trend-score-area-start': 'rgba(255, 206, 38, 0.24)',
    '--tm-gold-trend-score-area-end': 'rgba(255, 253, 242, 0)',
    '--tm-gold-trend-score-contrast': sunlitGold[800],
    '--tm-gold-trend-deduction-area-start': 'rgba(255, 92, 88, 0.18)',
    '--tm-gold-trend-deduction-area-end': 'rgba(255, 244, 242, 0)',
    '--tm-gold-trend-axis-text': sunlitNeutral[600],
    '--tm-gold-trend-grid': '#EEF2F6',
    '--tm-gold-trend-pointer': sunlitNeutral[300],
} as const;

/**
 * 亮黄新体系底部弹层（22px 苹果精炼顶圆角）布局、光学间距与 K12 克制圆角令牌：
 * - 统一 16px 视觉纵轴与全站页面对齐，标题采用 16px / 600 半粗（对应 Apple HIG Headline 工具层级）；
 * - 关闭按钮右侧留 8px（叠加 44px 热区内建 28px 轻灰圆的 8px 留白 = 16px 精确右纵轴），上提 -11px 与 22px 标题垂直居中；
 * - 弹窗内周期格子、日期行、勾选行与操作按钮采用“可见尺寸精炼 + 隐形热区 ≥ 44px”苹果原则，统一收敛消除虚胖。
 */
export const teacherMobileSunlitSheetLayoutVariables = {
    '--tm-gold-sheet-inline': '16px',
    '--tm-gold-sheet-header-top': '16px',
    '--tm-gold-sheet-header-bottom': '4px',
    '--tm-gold-sheet-header-close-end': '8px',
    '--tm-gold-sheet-close-optical-offset': '-11px',
    '--tm-gold-sheet-title-size': '16px',
    '--tm-gold-sheet-title-line-height': '22px',
    '--tm-gold-sheet-subtitle-gap': '2px',
    '--tm-gold-sheet-subtitle-size': '12px',
    '--tm-gold-sheet-subtitle-line-height': '16px',
    '--tm-gold-sheet-toolbar-block': '2px',
    '--tm-gold-sheet-body-top': '6px',
    '--tm-gold-sheet-item-radius': '10px',
    '--tm-gold-sheet-control-radius': 'var(--tm-radius-control-compact, 8px)',
    '--tm-gold-sheet-checkbox-radius': '4px',
    '--tm-gold-sheet-item-inline': '12px',
    '--tm-gold-sheet-item-height': '44px',
    '--tm-gold-rank-row-height': '42px',
    '--tm-gold-sheet-group-gap': '6px',
    '--tm-gold-sheet-section-gap': '4px',
    '--tm-sheet-header-scroll-shadow': '0 8px 20px -14px rgb(38 45 52 / 14%), inset 0 -1px 0 rgb(38 45 52 / 5%)',
    '--tm-sheet-footer-scroll-shadow': '0 -10px 24px -14px rgb(38 45 52 / 14%), inset 0 1px 0 rgb(38 45 52 / 5%)',
    '--tm-gold-sheet-press-scale': '0.96',
    '--tm-gold-picker-nav-height': '40px',
    '--tm-gold-picker-nav-btn-size': '32px',
    '--tm-gold-picker-weekday-size': '12px',
    '--tm-gold-picker-day-cell-height': '38px',
    '--tm-gold-picker-day-pill-size': '34px',
    '--tm-gold-picker-day-radius': '999px',
    '--tm-gold-picker-shortcut-radius': '999px',
    '--tm-gold-picker-week-cell-height': '42px',
    '--tm-gold-picker-month-cell-height': '40px',
    '--tm-gold-picker-term-cell-height': '42px',
    '--tm-gold-picker-grid-gap': '8px',
    '--tm-gold-picker-cell-radius': 'var(--tm-gold-sheet-control-radius)',
} as const;

/** 班评 2.0 页面根级「晨光晴金」主题与晴空冷灰令牌集合（双锚点分工：400 面色配 900 深字，700 琥珀承担白底文字）。 */
export const classReportV2YellowVariables = {
    ...teacherMobileYellowBrandVariables,
    ...teacherMobileSunlitAccentSpotVariables,
    ...sunlitGoldDomainDefaults,
    '--tm-brand-primary': sunlitGold[400],
    '--tm-brand-primary-hover': sunlitGold[400],
    '--tm-brand-primary-pressed': sunlitGold[500],
    '--tm-brand-primary-soft': sunlitGold[50],
    '--tm-brand-primary-soft-strong': sunlitGold[100],
    '--tm-brand-primary-strong': sunlitGold[700],
    '--tm-brand-primary-foreground': sunlitGold[900],
    '--tm-selection-segment-active-text': sunlitGold[700],
    '--tm-selection-text-active': sunlitGold[700],
    ...teacherMobileYellowNeutralVariables,
    ...teacherMobileSunlitFeedbackVariables,
    ...classReportV2SunlitSurfaceVariables,
    ...teacherMobileSunlitSheetLayoutVariables,
    '--tm-focus-ring': sunlitGold[800],
} as const;

/** 晨光晴金主题弹窗（通过 Portal 挂载）的品牌、晴空冷灰、光学间距与焦点语义变量，避免透出经典红或出现局部写死边距。 */
export const teacherMobileYellowSheetVariables = {
    ...sunlitGoldDomainDefaults,
    ...teacherMobileSunlitAccentSpotVariables,
    ...teacherMobileYellowNeutralVariables,
    ...teacherMobileSunlitFeedbackVariables,
    ...classReportV2SunlitSurfaceVariables,
    ...teacherMobileSunlitSheetLayoutVariables,
    '--tm-brand-primary': sunlitGold[400],
    '--tm-brand-primary-strong': sunlitGold[700],
    '--tm-brand-primary-hover': sunlitGold[400],
    '--tm-brand-primary-pressed': sunlitGold[500],
    '--tm-brand-primary-soft': sunlitGold[50],
    '--tm-brand-primary-soft-strong': sunlitGold[100],
    '--tm-brand-primary-foreground': sunlitGold[900],
    '--tm-input-bg': '#FFFFFF',
    '--tm-input-border': sunlitNeutral[100],
    '--tm-input-focus-border': sunlitGold[500],
    '--tm-input-focus-ring': 'rgb(255 206 38 / 28%)',
    '--tm-input-text': sunlitNeutral[900],
    '--tm-input-placeholder': sunlitNeutral[500],
    '--tm-record-positive-bg': sunlitPositive.soft,
    '--tm-record-positive-border': sunlitPositive.fill,
    '--tm-record-positive-text': sunlitPositive.textContrast,
    '--tm-record-negative-bg': sunlitNegative.soft,
    '--tm-record-negative-border': sunlitNegative.fill,
    '--tm-record-negative-text': sunlitNegative.textContrast,
    '--tm-record-raw-bg': sunlitNeutral[50],
    '--tm-record-audio-bg': sunlitNeutral[75],
    '--tm-record-audio-active-bg': sunlitGold[100],
    '--tm-record-audio-text': sunlitNeutral[700],
    '--tm-record-audio-active-text': sunlitGold[700],
    '--tm-record-tag-bg': sunlitGold[50],
    '--tm-record-tag-text': sunlitGold[700],
    '--tm-evaluation-indicator-editor-border': sunlitNeutral[100],
    '--tm-evaluation-indicator-editor-header-bg': sunlitNeutral[75],
    '--tm-evaluation-indicator-editor-selected-bg': sunlitGold[100],
    '--tm-evaluation-indicator-editor-selected-text': sunlitGold[700],
    '--tm-evaluation-indicator-editor-focus-ring': sunlitGold[800],
    '--tm-evaluation-indicator-editor-active-bg': sunlitGold[50],
    '--tm-selection-segment-track-bg': sunlitNeutral[75],
    '--tm-selection-segment-active-bg': '#FFFFFF',
    '--tm-selection-segment-active-text': sunlitGold[700],
    '--tm-selection-segment-inactive-text': sunlitNeutral[600],
    '--tm-selection-text-active': sunlitGold[700],
    '--tm-wheel-indicator-bg': sunlitNeutral[75],
    '--tm-focus-ring': sunlitGold[800],
} as const;

/**
 * 学生个人详情首页「晨光晴金（Sunlit Morning Gold）」令牌集合：
 * - 统一采用双锚点配色：面色 gold-400 (#FFCE26) 配深焦糖 gold-900 (#4A2B04)，白/浅底文字与数字用蜂蜜琥珀 gold-700 (#9E5D00)；
 * - 配套晴空冷灰中性体系与正负语义三层色阶，全项满足 WCAG AA 对比度（文字 ≥ 4.5:1，图形 ≥ 3:1），且保留原有系统状态色域。
 */
export const studentDetailYellowVariables = {
    ...teacherMobileYellowBrandVariables,
    ...teacherMobileSunlitAccentSpotVariables,
    ...sunlitGoldDomainDefaults,
    '--tm-brand-primary': sunlitGold[400],
    '--tm-brand-primary-hover': sunlitGold[400],
    '--tm-brand-primary-pressed': sunlitGold[500],
    '--tm-brand-primary-soft': sunlitGold[50],
    '--tm-brand-primary-soft-strong': sunlitGold[100],
    '--tm-brand-primary-strong': sunlitGold[700],
    '--tm-brand-primary-foreground': sunlitGold[900],
    '--tm-selection-segment-active-text': '#B86800',
    '--tm-selection-text-active': sunlitGold[700],
    '--tm-focus-ring': sunlitGold[800],
    ...teacherMobileYellowNeutralVariables,
    ...teacherMobileSunlitFeedbackVariables,
    ...classReportV2SunlitSurfaceVariables,
    '--tm-gold-period-active-text': '#B86800',
    '--tm-gold-period-inactive-text': '#7B8694',
    '--tm-student-detail-accent': '#D47A00',
    '--tm-student-detail-accent-bar': 'linear-gradient(180deg, #FF9F0A 0%, #FFCE26 100%)',
    '--tm-student-detail-card-border': 'rgb(255 255 255 / 96%)',
    '--tm-student-detail-growth-card-bg': 'linear-gradient(180deg, #FFFDF7 0%, #FFFFFF 22%, #FFFFFF 100%)',
    '--tm-student-detail-pill-active-bg': sunlitGold[400],
    '--tm-student-detail-pill-active-shadow': 'none',
    '--tm-student-detail-metric-font': 'var(--tm-font-family-numeral)',
    '--tm-student-detail-metric-size': '22px',
    '--tm-student-detail-metric-gradient-start': '#F29B00',
    '--tm-student-detail-metric-gradient-end': '#BF6700',
    '--tm-student-detail-metric-divider': 'rgb(38 45 52 / 8%)',
    '--tm-student-detail-display-weight': '700',
    '--tm-student-detail-status-active-bg': sunlitPositive.fill,
    '--tm-student-detail-status-active-border': 'transparent',
    '--tm-student-detail-status-active-text': '#FFFFFF',
    '--tm-student-detail-avatar-bg': sunlitGold[100],
    '--tm-student-detail-gender-male-bg': sunlitPositive.soft,
    '--tm-student-detail-gender-male-text': sunlitPositive.text,
    '--tm-student-detail-gender-female-bg': sunlitNegative.soft,
    '--tm-student-detail-gender-female-text': sunlitNegative.text,
    '--tm-student-detail-press-bg': sunlitGold[50],
    '--tm-student-detail-press-neutral-bg': sunlitNeutral[75],
    '--tm-student-detail-shortcut-height': '74px',
    '--tm-student-detail-shortcut-border': 'rgb(255 255 255 / 96%)',
    '--tm-student-detail-shortcut-medals-accent': sunlitGold[700],
    '--tm-student-detail-shortcut-medals-arrow': '#B8893A',
    '--tm-student-detail-shortcut-medals-value-start': '#F29B00',
    '--tm-student-detail-shortcut-medals-value-end': '#BF6700',
    '--tm-student-detail-shortcut-medals-glow': 'rgb(255 212 68 / 24%)',
    '--tm-student-detail-shortcut-medals-glow-soft': 'rgb(255 245 200 / 8%)',
    '--tm-student-detail-shortcut-medals-art-shadow': 'drop-shadow(0 3px 6px rgb(204 133 0 / 12%))',
    '--tm-student-detail-shortcut-medals-start': '#FFFFFF',
    '--tm-student-detail-shortcut-medals-end': '#FFFFFF',
    '--tm-student-detail-shortcut-reports-accent': '#195375',
    '--tm-student-detail-shortcut-reports-arrow': '#649AC8',
    '--tm-student-detail-shortcut-reports-value-start': '#2587E8',
    '--tm-student-detail-shortcut-reports-value-end': '#165DB3',
    '--tm-student-detail-shortcut-reports-glow': 'rgb(74 180 255 / 19%)',
    '--tm-student-detail-shortcut-reports-glow-soft': 'rgb(224 242 255 / 8%)',
    '--tm-student-detail-shortcut-reports-art-shadow': 'drop-shadow(0 3px 6px rgb(37 135 232 / 12%))',
    '--tm-student-detail-shortcut-reports-start': '#FFFFFF',
    '--tm-student-detail-shortcut-reports-end': '#FFFFFF',
    '--tm-student-detail-ribbon-text': '#FFFFFF',
    '--tm-student-detail-ribbon-shadow': '0 1px 2px rgb(180 96 0 / 28%)',
    '--tm-student-detail-ribbon-start': '#FF9F0A',
    '--tm-student-detail-ribbon-mid': '#FFB81C',
    '--tm-student-detail-ribbon-end': '#FFD043',
    '--tm-student-detail-ribbon-fold': '#DF8600',
    '--student-detail-growth-indicator-inactive-bg': sunlitNeutral[75],
    '--student-detail-growth-indicator-inactive-text': sunlitNeutral[700],
    '--student-detail-growth-indicator-active-bg': sunlitGold[400],
    '--student-detail-growth-indicator-active-text': sunlitGold[900],
    '--student-detail-growth-chart-line': '#F5A600',
    '--student-detail-growth-chart-line-end': '#FFCA28',
    '--student-detail-growth-chart-area-start': 'rgb(255 206 38 / 28%)',
    '--student-detail-growth-chart-area-end': 'rgb(255 253 242 / 0%)',
    '--student-detail-growth-chart-highlight-bg': sunlitGold[400],
    '--student-detail-growth-chart-highlight-text': sunlitGold[900],
    '--student-detail-growth-chart-highlight-halo': 'rgb(255 206 38 / 58%)',
    '--student-detail-growth-chart-axis-text': sunlitNeutral[600],
    '--student-detail-growth-chart-grid': '#EEF2F6',
    '--student-detail-growth-chart-pointer': sunlitNeutral[300],
    '--student-detail-growth-chart-contrast': sunlitGold[800],
    '--student-detail-growth-chart-label': sunlitGold[900],
    '--student-detail-action-text': sunlitGold[700],
    '--stacked-glass-front-tint': sunlitGold[50],
    '--stacked-glass-rear-start': sunlitGold[200],
    '--stacked-glass-rear-mid': sunlitGold[500],
    '--stacked-glass-rear-end': sunlitGold[100],
} as const;

/**
 * 班级详情（学生列表页 & 分组页）「晨光晴金（Sunlit Morning Gold）」令牌集合：
 * - 双锚点分工：实底按钮 / 选中勾选圆点 / 页签短线 / 开关开启态使用 gold-400 (#FFCE26) 配深焦糖 gold-900 (#4A2B04，对比度 8.61:1)；
 * - 白底 / 浅底上的文字、添加入口图标与分段选中文字使用蜂蜜琥珀 gold-700 (#9E5D00，对比度 5.22:1)；
 * - 配套晴空冷灰中性体系、清透冷灰阴影与正负语义三层色阶，彻底消除经典红与白底亮黄发虚问题。
 */
export const classDetailYellowVariables = {
    ...teacherMobileYellowBrandVariables,
    ...teacherMobileSunlitAccentSpotVariables,
    ...sunlitGoldDomainDefaults,
    ...teacherMobileYellowNeutralVariables,
    ...teacherMobileSunlitFeedbackVariables,
    ...classReportV2SunlitSurfaceVariables,
    ...teacherMobileSunlitSheetLayoutVariables,
    '--tm-brand-primary': sunlitGold[400],
    '--tm-brand-primary-hover': sunlitGold[400],
    '--tm-brand-primary-pressed': sunlitGold[500],
    '--tm-brand-primary-soft': sunlitGold[50],
    '--tm-brand-primary-soft-strong': sunlitGold[100],
    '--tm-brand-primary-strong': sunlitGold[700],
    '--tm-brand-primary-foreground': sunlitGold[900],
    '--tm-action-icon-brand': sunlitGold[700],
    '--tm-focus-ring': sunlitGold[800],
    '--tm-page-plain-header-bg': '#FFFFFF',
    '--tm-page-plain-content-bg': sunlitNeutral[50],
    '--tm-bg-surface-soft': sunlitNeutral[75],
    '--tm-bg-surface-muted': sunlitNeutral[100],
    '--tm-border-subtle': sunlitNeutral[100],
    '--tm-border-control': sunlitNeutral[300],
    '--tm-input-bg': '#FFFFFF',
    '--tm-input-border': sunlitNeutral[100],
    '--tm-input-focus-border': sunlitNeutral[300],
    '--tm-input-text': sunlitNeutral[900],
    '--tm-input-placeholder': sunlitNeutral[500],
    '--tm-selection-segment-track-bg': sunlitNeutral[75],
    '--tm-selection-segment-active-bg': '#FFFFFF',
    '--tm-selection-segment-active-text': sunlitGold[700],
    '--tm-selection-segment-inactive-text': sunlitNeutral[600],
    '--tm-selection-text-active': sunlitGold[700],
    '--tm-student-praise': sunlitPositive.text,
    '--tm-student-praise-soft': sunlitPositive.soft,
    '--tm-student-criticism': sunlitNegative.text,
    '--tm-student-criticism-soft': sunlitNegative.soft,
    '--tm-student-level-progress': sunlitGold[400],
    '--tm-student-level-track': sunlitNeutral[100],
    '--tm-student-level-score': '#195375',
    '--tm-student-level-score-soft': '#EDF6FE',
    '--tm-gender-male': sunlitPositive.text,
    '--tm-gender-male-soft': sunlitPositive.soft,
    '--tm-gender-male-strong': sunlitPositive.textContrast,
    '--tm-gender-male-selection-bg': sunlitPositive.fill,
    '--tm-gender-female': sunlitNegative.text,
    '--tm-gender-female-soft': sunlitNegative.soft,
    '--tm-gender-female-strong': sunlitNegative.textContrast,
    '--tm-gender-female-selection-bg': sunlitNegative.fill,
    '--tm-status-negative': sunlitNegative.text,
    '--tm-status-negative-strong': sunlitNegative.textContrast,
    '--tm-status-negative-soft': sunlitNegative.soft,
    '--tm-action-icon-danger': sunlitNegative.text,
    '--tm-shadow-card': '0 10px 24px -18px rgb(38 45 52 / 12%), 0 1px 2px rgb(38 45 52 / 4%)',
    '--tm-shadow-card-raised': '0 14px 30px -18px rgb(38 45 52 / 16%)',
    '--tm-shadow-control': '0 4px 12px -8px rgb(38 45 52 / 14%)',
    '--tm-shadow-floating': '0 -8px 20px -12px rgb(38 45 52 / 14%), 0 10px 26px -12px rgb(38 45 52 / 14%)',
    '--tm-shadow-sheet': '0 -18px 48px -32px rgb(38 45 52 / 18%)',
} as const;

/** 班级详情（学生列表页 & 分组页）唤起的所有 Portal 底部弹层专用令牌集合，保持与页面一致的双锚点与晴空冷灰体系。 */
export const classDetailYellowSheetVariables = classDetailYellowVariables;

/**
 * 学生个人详情子页面通用「晨光晴金（Sunlit Morning Gold）」令牌底座：
 * - 供成长报告、档案、问卷、奖章、成长币等子页面统一复用，纯白顶栏 + 晴空冷灰内容底 + 晨光晴金双锚点；
 * - 同步携带局部点缀色（--tm-accent-sky / teal / apricot-*）与学生详情卡片竖标/轻阴影变量，
 *   确保与上游学生详情首页及下游学生初成像页视觉同源、零经典红回退。
 */
export const studentDetailSubpageVariables = {
    ...classDetailYellowVariables,
    '--tm-brand-reward': sunlitGold[500],
    '--tm-brand-reward-strong': sunlitGold[700],
    '--tm-brand-reward-soft': sunlitGold[50],
    '--tm-brand-reward-soft-strong': sunlitGold[100],
    '--tm-shadow-card-ambient': '0 1px 3px rgb(38 45 52 / 4%), 0 8px 20px -14px rgb(38 45 52 / 9%)',
    '--tm-student-detail-accent-bar': 'linear-gradient(180deg, #FF9F0A 0%, #FFCE26 100%)',
    '--tm-student-detail-card-border': 'rgb(255 255 255 / 96%)',
    '--tm-student-detail-press-bg': sunlitGold[50],
    '--tm-student-detail-press-neutral-bg': sunlitNeutral[75],
    '--tm-student-detail-report-term-art-shadow': 'drop-shadow(0 3px 6px rgb(204 133 0 / 12%))',
    '--tm-student-detail-report-imaging-art-shadow': 'drop-shadow(0 3px 6px rgb(37 135 232 / 12%))',
    '--tm-student-detail-report-monthly-art-shadow': 'drop-shadow(0 3px 6px rgb(18 128 108 / 12%))',
} as const;

/** 学生个人详情子页面唤起的所有 Portal 底部弹层专用令牌集合，保持与主页面一致的晨光晴金与晴空冷灰体系。 */
export const studentDetailSubpageSheetVariables = teacherMobileYellowSheetVariables;

/**
 * 晨光晴金体系业务辅色令牌生成器（三层色彩分工的唯一可执行契约）：
 * - 第 1 层（模块识别层 --tm-domain-*）：顶部轻雾、一级页签底线、板块标题前 3.5px 渐变竖标一律跟随业务辅色；
 * - 第 2 层（阅读与筛选层）：时间微胶囊、细胶囊分段选中字、弹窗筛选胶囊、跳转链接、口径提示标题一律跟随业务辅色；
 * - 第 3 层（品牌荣誉与主行动层）：
 *   · 跨页荣誉（--tm-domain-honor-* / --tm-brand-reward* / 榜首领奖台）永远锁定晨光晴金，不随辅色漂移；
 *   · primaryActionTone = 'accent'（默认，用于纯查看/专题分析看板）：封闭弹层确认主按钮跟随辅色（如学评晴空蓝）；
 *   · primaryActionTone = 'brand'（用于高频录入/表单管理子页）：提交/保存主按钮与勾选框坚守品牌晨光晴金（#FFCE26 配 #4A2B04）。
 */
export const createSunlitDomainAccentVariables = (
    accentKey: TeacherMobileSunlitAccentKey,
    options: SunlitDomainAccentOptions = {},
) => {
    const accent = teacherMobileSunlitAccentPalettes[accentKey];
    const primaryActionTone = options.primaryActionTone ?? 'accent';
    const isBrandAction = primaryActionTone === 'brand';
    const primaryActionBg = isBrandAction ? sunlitGold[400] : accent[600];
    const primaryActionPressedBg = isBrandAction ? sunlitGold[500] : accent[700];
    const primaryActionForeground = isBrandAction ? sunlitGold[900] : '#FFFFFF';

    return {
        ...teacherMobileYellowBrandVariables,
        ...teacherMobileSunlitAccentSpotVariables,
        ...teacherMobileSunlitChartCategoryVariables,
        ...teacherMobileYellowNeutralVariables,
        ...teacherMobileSunlitFeedbackVariables,
        ...classReportV2SunlitSurfaceVariables,
        ...teacherMobileSunlitSheetLayoutVariables,
        '--tm-domain-accent': accent[600],
        '--tm-domain-accent-hover': accent[600],
        '--tm-domain-accent-pressed': accent[700],
        '--tm-domain-accent-soft': accent[50],
        '--tm-domain-accent-soft-strong': accent[100],
        '--tm-domain-accent-strong': accent[700],
        '--tm-domain-accent-foreground': '#FFFFFF',
        '--tm-domain-accent-bar': `linear-gradient(180deg, ${accent[400]} 0%, ${accent[600]} 100%)`,
        '--tm-domain-mist-start': accent.mistStart,
        '--tm-domain-mist-mid': accent.mistMid,
        '--tm-domain-mist-end': '#FFFFFF',
        '--tm-domain-mist-glow': accent.mistGlow,
        '--tm-domain-mist-secondary-glow': 'rgb(255 206 38 / 11%)',
        '--tm-domain-indicator-glow': accent.indicatorGlow,
        '--tm-domain-honor-start': '#FFF7D6',
        '--tm-domain-honor-end': '#FFFDF5',
        '--tm-domain-honor-text': sunlitGold[700],
        '--tm-domain-action-bg': primaryActionBg,
        '--tm-domain-action-pressed-bg': primaryActionPressedBg,
        '--tm-domain-action-text': primaryActionForeground,
        '--tm-brand-primary': primaryActionBg,
        '--tm-brand-primary-hover': primaryActionBg,
        '--tm-brand-primary-pressed': primaryActionPressedBg,
        '--tm-brand-primary-soft': accent[50],
        '--tm-brand-primary-soft-strong': accent[100],
        '--tm-brand-primary-strong': accent[700],
        '--tm-brand-primary-foreground': primaryActionForeground,
        '--tm-brand-secondary': '#FF9B3D',
        '--tm-brand-secondary-strong': '#9E5D00',
        '--tm-brand-secondary-soft': '#FFF8EB',
        '--tm-brand-reward': sunlitGold[500],
        '--tm-brand-reward-strong': sunlitGold[700],
        '--tm-brand-reward-soft': sunlitGold[100],
        '--tm-action-icon-brand': accent[700],
        '--tm-focus-ring': accent[800],
        '--tm-page-plain-header-bg': '#FFFFFF',
        '--tm-page-plain-content-bg': sunlitNeutral[50],
        '--tm-bg-surface': '#FFFFFF',
        '--tm-bg-surface-soft': sunlitNeutral[50],
        '--tm-bg-surface-muted': sunlitNeutral[75],
        '--tm-border-subtle': sunlitNeutral[100],
        '--tm-border-control': sunlitNeutral[300],
        '--tm-selection-segment-track-bg': sunlitNeutral[75],
        '--tm-selection-segment-active-bg': '#FFFFFF',
        '--tm-selection-segment-active-text': accent[700],
        '--tm-selection-segment-inactive-text': sunlitNeutral[600],
        '--tm-selection-text-active': accent[700],
        '--tm-gold-period-active-text': accent[700],
        '--tm-gold-period-contrast-text': accent[700],
        '--tm-gold-period-focus-ring': accent[800],
        '--tm-gold-card-accent-bar': `linear-gradient(180deg, ${accent[400]} 0%, ${accent[600]} 100%)`,
        '--tm-gold-pill-active-bg': accent[600],
        '--tm-gold-pill-active-border': accent[700],
        '--tm-gold-pill-active-text': '#FFFFFF',
        '--tm-gold-pill-pressed-bg': accent[700],
        '--tm-gold-sheet-header-start': accent[50],
        '--tm-gold-sheet-header-end': '#FFFFFF',
        '--tm-gold-sheet-option-active-bg': accent[50],
        '--tm-gold-sheet-option-active-border': accent[500],
        '--tm-gold-sheet-checkbox-bg': primaryActionBg,
        '--tm-gold-sheet-checkbox-check': primaryActionForeground,
        '--tm-gold-picker-today-text': accent[700],
        '--tm-gold-picker-shortcut-bg': accent[100],
        '--tm-gold-picker-shortcut-pressed-bg': accent[200],
        '--tm-gold-picker-shortcut-text': accent[700],
        '--tm-gold-picker-selected-bg': accent[600],
        '--tm-gold-picker-selected-pressed-bg': accent[700],
        '--tm-gold-picker-selected-text': '#FFFFFF',
        '--tm-wheel-indicator-bg': sunlitNeutral[75],
        '--tm-shadow-card': '0 1px 3px rgb(38 45 52 / 4%), 0 10px 24px -16px rgb(38 45 52 / 11%)',
        '--tm-shadow-card-raised': '0 14px 30px -18px rgb(38 45 52 / 15%)',
        '--tm-shadow-control': '0 2px 8px -4px rgb(38 45 52 / 14%), 0 1px 2px rgb(38 45 52 / 5%)',
        '--tm-shadow-sheet': '0 -18px 48px -32px rgb(38 45 52 / 18%)',
        '--tm-help-tooltip-bg': 'rgba(38, 45, 52, 0.94)',
        '--tm-help-tooltip-border': accent.tooltipBorder,
        '--tm-help-tooltip-title': accent[200],
        '--tm-help-tooltip-text': 'rgba(255, 255, 255, 0.94)',
        '--tm-help-tooltip-trigger-color': sunlitNeutral[550],
        '--tm-help-tooltip-trigger-active-color': accent[700],
        '--tm-help-tooltip-trigger-active-bg': sunlitNeutral[75],
    } as const;
};

/** 预置业务辅色域令牌集，便于后续新页面一行按场景选用。 */
export const sunlitSkyAnalyticsVariables = createSunlitDomainAccentVariables('sky', { primaryActionTone: 'accent' });
export const sunlitTealWorkspaceVariables = createSunlitDomainAccentVariables('teal', { primaryActionTone: 'brand' });
export const sunlitApricotHomeSchoolVariables = createSunlitDomainAccentVariables('apricot', { primaryActionTone: 'brand' });

/**
 * 学生评价报表（学评报表）「晴空澄蓝 · 轻奢分析台（Sky Mist Analytics）」令牌集合：
 * - 基于业务辅色一「晴空澄蓝（sky，primaryActionTone: 'accent'）」构建，与班级评价报表的浓郁晨光暖金形成「班评暖金 vs 学评晴空蓝」冷暖识别；
 * - 顶部采用极浅晴空蓝雾抬头（右上晴空微光 + 左上一缕晨光暖微光衔接品牌家族），排行榜第 1 名保留晨光金荣誉底色；
 * - 严格满足 WCAG AA 对比度：晴空实底 #176ED1 配纯白 #FFFFFF（5.01:1），白底文字/链接 #145AB0（6.73:1）。
 */
export const leaderReportSkyVariables = {
    ...sunlitSkyAnalyticsVariables,
    '--tm-chart-grid': '#EEF2F6',
    '--tm-chart-data-default': sunlitSky[400],
    '--tm-chart-data-default-text': sunlitSky[700],
    '--tm-chart-data-default-soft': sunlitSky[50],
    '--tm-chart-percentage-high': sunlitPositive.fill,
    '--tm-chart-percentage-high-text': sunlitPositive.text,
    '--tm-chart-percentage-high-soft': sunlitPositive.soft,
    '--tm-chart-percentage-medium': sunlitApricot[400],
    '--tm-chart-percentage-medium-text': '#B84F04',
    '--tm-chart-percentage-medium-soft': sunlitApricot[50],
    '--tm-chart-percentage-low': sunlitNegative.fill,
    '--tm-chart-percentage-low-text': sunlitNegative.text,
    '--tm-chart-percentage-low-soft': sunlitNegative.soft,
    '--tm-leader-mist-start': sunlitSky.mistStart,
    '--tm-leader-mist-mid': sunlitSky.mistMid,
    '--tm-leader-mist-end': '#FFFFFF',
    '--tm-leader-mist-glow': sunlitSky.mistGlow,
    '--tm-leader-mist-secondary-glow': 'rgb(255 206 38 / 11%)',
    '--tm-leader-tab-indicator-glow': sunlitSky.indicatorGlow,
    '--tm-leader-sticky-bg': '#FFFFFF',
    '--tm-leader-custom-bar-bg': sunlitNeutral[75],
    '--tm-leader-card-border': 'rgb(255 255 255 / 96%)',
    '--tm-leader-overview-gold-dot': sunlitGold[400],
    '--tm-leader-overview-gold-track': sunlitGold[100],
    '--tm-leader-overview-gold-tile-start': '#FFFDF2',
    '--tm-leader-overview-gold-tile-end': '#FFFAF0',
    '--tm-leader-overview-gold-bar-start': '#FFAE00',
    '--tm-leader-overview-gold-bar-end': sunlitGold[400],
    '--tm-leader-overview-sky-dot': sunlitSky[500],
    '--tm-leader-overview-sky-track': sunlitSky[100],
    '--tm-leader-overview-sky-tile-start': sunlitSky[50],
    '--tm-leader-overview-sky-tile-end': '#F9FCFF',
    '--tm-leader-overview-sky-bar-start': sunlitSky[600],
    '--tm-leader-overview-sky-bar-end': sunlitSky[400],
} as const;

/** 兼容既有导入名：学评报表已升级为晨光体系下的晴空澄蓝分析辅色主题。 */
export const leaderReportYellowVariables = leaderReportSkyVariables;

/** 学评报表唤起的所有 Portal 底部弹层专用令牌集合，确保弹窗与主页面保持一致的晴空澄蓝辅色与晴空冷灰体系。 */
export const leaderReportSkySheetVariables = leaderReportSkyVariables;
export const leaderReportYellowSheetVariables = leaderReportSkySheetVariables;

/** 学评报表 ECharts 图表配套晴空澄蓝分析色值源（集中维护，避免业务组件写死色值或残留经典红撞色）。 */
export const leaderReportSunlitChartPalette = {
    textPrimary: sunlitNeutral[900],
    axisText: sunlitNeutral[600],
    axisMutedText: sunlitNeutral[550],
    gridLine: '#EEF2F6',
    hoverShadow: sunlitSky.hoverShadow,
    tooltipBg: 'rgba(38, 45, 52, 0.94)',
    tooltipText: '#FFFFFF',
    donutBorder: '#FFFFFF',
    emptyDonut: sunlitNeutral[100],
    positive: {
        fill: sunlitPositive.fill,
        fillLight: sunlitPositive.fillLight,
        text: sunlitPositive.text,
    },
    negative: {
        fill: sunlitNegative.fill,
        fillLight: sunlitNegative.fillLight,
        text: sunlitNegative.text,
    },
    positiveText: sunlitPositive.text,
    negativeText: sunlitNegative.text,
    dataDefault: sunlitSky[400],
    dataDefaultStart: '#58B8FA',
    dataDefaultEnd: sunlitSky[500],
    dataDefaultText: sunlitSky[700],
    neutralBar: sunlitNeutral[300],
    categories: teacherMobileSunlitCategoryPalette.series,
    categoryOther: teacherMobileSunlitCategoryPalette.other,
    categoryOtherActive: teacherMobileSunlitCategoryPalette.otherActive,
    percentage: {
        low: { fill: sunlitNegative.fill, text: sunlitNegative.text },
        medium: { fill: sunlitApricot[400], text: '#B84F04' },
        high: { fill: sunlitPositive.fill, text: sunlitPositive.text },
    },
} as const;

/**
 * 记录首页（学生记录 / 德育管理）屏幕级氛围背景令牌：
 * - 延续晴空冷灰底盘（#F7F9FB → #F3F6FA）与顶部柔润晨光暖金微雾，避免旧版红橙暗雾污染白卡层级；
 * - 切页签时由公共 TeacherMobileScreenBackground 平滑交换左右微光位置。
 */
export const recordHomeScreenBackgroundVariables = {
    '--tm-bg-page': sunlitNeutral[50],
    '--tm-bg-page-mid': sunlitNeutral[50],
    '--tm-bg-page-low': sunlitNeutral[75],
    '--tm-glow-primary': 'rgba(255, 206, 38, 0.24)',
    '--tm-glow-secondary': 'rgba(255, 169, 64, 0.16)',
    '--tm-glow-primary-subtle': 'rgba(255, 206, 38, 0.09)',
    '--tm-glow-secondary-subtle': 'rgba(67, 168, 245, 0.06)',
} as const;

/**
 * 记录首页「晨光晴金（Sunlit Morning Gold）」完整令牌集合：
 * - 覆盖模式切换、识别卡片、原文底块、语音播放胶囊、换人微控件、正负/未匹配拆分事件卡及三级指标级联选择器；
 * - 所有前景文字与数字均满足 WCAG AA（≥ 4.5:1）可读性，正负数值采用高对比深色，竖条保留清亮图形色。
 */
export const recordHomeYellowVariables = {
    ...classDetailYellowVariables,
    ...recordHomeScreenBackgroundVariables,
    '--tm-text-primary': sunlitNeutral[900],
    '--tm-text-secondary': sunlitNeutral[600],
    '--tm-text-tertiary': sunlitNeutral[550],
    '--tm-text-disabled': sunlitNeutral[550],
    '--tm-record-student-primary': sunlitGold[400],
    '--tm-record-student-text': sunlitGold[700],
    '--tm-record-student-soft': sunlitGold[100],
    '--tm-record-student-soft-strong': sunlitGold[200],
    '--tm-record-student-selected-bg': sunlitGold[100],
    '--tm-record-class-primary': sunlitApricot[400],
    '--tm-record-class-text': sunlitApricot[700],
    '--tm-record-class-soft': sunlitGold[100],
    '--tm-record-class-selected-bg': sunlitGold[100],
    '--tm-record-positive-bg': sunlitPositive.soft,
    '--tm-record-positive-border': sunlitPositive.fill,
    '--tm-record-positive-text': sunlitPositive.textContrast,
    '--tm-record-positive-chip-bg': '#E3F7E8',
    '--tm-record-positive-chip-text': '#11753A',
    '--tm-record-negative-bg': sunlitNegative.soft,
    '--tm-record-negative-border': sunlitNegative.fill,
    '--tm-record-negative-text': sunlitNegative.textContrast,
    '--tm-record-negative-chip-bg': '#FFE6E3',
    '--tm-record-negative-chip-text': '#C42525',
    '--tm-score-negative': sunlitNegative.textContrast,
    '--tm-status-negative': sunlitNegative.textContrast,
    '--tm-status-negative-strong': sunlitNegative.textContrast,
    '--tm-status-negative-soft': sunlitNegative.soft,
    '--tm-action-icon-danger': sunlitNegative.textContrast,
    '--tm-record-unmatched-bg': sunlitApricot[50],
    '--tm-record-unmatched-border': sunlitApricot[400],
    '--tm-record-unmatched-text': sunlitApricot[700],
    '--tm-record-unmatched-chip-bg': sunlitApricot[100],
    '--tm-record-unmatched-chip-text': '#9A4000',
    '--tm-record-raw-bg': sunlitNeutral[50],
    '--tm-record-audio-bg': sunlitNeutral[75],
    '--tm-record-audio-active-bg': sunlitGold[100],
    '--tm-record-audio-text': sunlitNeutral[700],
    '--tm-record-audio-active-text': sunlitGold[700],
    '--tm-record-swap-bg': sunlitNeutral[100],
    '--tm-record-swap-text': sunlitNeutral[700],
    '--tm-record-tag-bg': sunlitGold[50],
    '--tm-record-tag-text': sunlitGold[700],
    '--tm-record-indicator-sep': sunlitNeutral[400],
    '--tm-evaluation-indicator-editor-border': sunlitNeutral[100],
    '--tm-evaluation-indicator-editor-header-bg': sunlitNeutral[75],
    '--tm-evaluation-indicator-editor-selected-bg': sunlitGold[100],
    '--tm-evaluation-indicator-editor-selected-text': sunlitGold[700],
    '--tm-evaluation-indicator-editor-focus-ring': sunlitGold[800],
    '--tm-evaluation-indicator-editor-active-bg': sunlitGold[50],
} as const;

/** 记录首页唤起的所有 Portal 底部弹层专用令牌集合，杜绝回退经典红。 */
export const recordHomeYellowSheetVariables = recordHomeYellowVariables;
