/**
 * 跨端育人一级指标统一色板（唯一底层单源）：
 * - 供学生评价报表（环形占比图、指标画布）、教师手机端 Token 与期末报告「成长星云」共同消费；
 * - 1~5 对应五育（德/智/体/美/劳）；
 * - 第 6 位固定启用「星云玫粉」，确保六育学校在环形图与成长星云闭环中与第 1 位「晴空蓝」绝不相邻撞色；
 * - 深空星云色盘前 8 色严格与评价报表同色相，并针对 #04050A 深空加色发光做了明度与纯度提亮，扩展至 12 育。
 */

export const EDUCATION_CATEGORY_CHART_SERIES = [
  '#3B9EF5', // 1 · 晴空蓝（五育第1：德）
  '#FFCE26', // 2 · 晨光金（五育第2：智）
  '#2EC2A4', // 3 · 玉翠青（五育第3：体）
  '#8B7CF6', // 4 · 星云紫（五育第4：美）
  '#FF9240', // 5 · 晨曦橘（五育第5：劳）
  '#E074C8', // 6 · 星云玫粉（六育第6，闭环防撞晴空蓝）
  '#0FAFD6', // 7 · 海风青
  '#5B7CFA', // 8 · 矢车菊蓝
] as const;

export interface EducationNebulaColorToken {
  readonly rgb: readonly [number, number, number];
  readonly tint: string;
  readonly name: string;
}

export const EDUCATION_NEBULA_PALETTE: readonly EducationNebulaColorToken[] = [
  { rgb: [79, 178, 255], tint: '#A8DAFF', name: '晴空星蓝' },   // 1 · 承接 #3B9EF5
  { rgb: [255, 210, 77], tint: '#FFE799', name: '晨光流金' },   // 2 · 承接 #FFCE26
  { rgb: [58, 217, 184], tint: '#9EF2DF', name: '玉翠星青' },   // 3 · 承接 #2EC2A4
  { rgb: [167, 139, 250], tint: '#D4C4FF', name: '星云紫罗兰' }, // 4 · 承接 #8B7CF6
  { rgb: [255, 152, 82], tint: '#FFC7A1', name: '晨曦珊瑚橘' }, // 5 · 承接 #FF9240
  { rgb: [242, 122, 214], tint: '#FBBCEB', name: '星云玫粉' },   // 6 · 承接 #E074C8
  { rgb: [41, 199, 232], tint: '#9EE8F8', name: '海风星青' },   // 7 · 承接 #0FAFD6
  { rgb: [117, 146, 255], tint: '#BCCBFF', name: '矢车菊靛蓝' }, // 8 · 承接 #5B7CFA
  { rgb: [245, 229, 120], tint: '#FFF2A8', name: '晨星柠檬' },   // 9 · 扩展
  { rgb: [143, 230, 126], tint: '#C2F3B8', name: '春芽嫩绿' },   // 10 · 扩展
  { rgb: [214, 139, 249], tint: '#EBC7FF', name: '丁香兰紫' },   // 11 · 扩展
  { rgb: [247, 168, 150], tint: '#FBD0C5', name: '暖桃流霞' },   // 12 · 扩展
] as const;
