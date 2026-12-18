/**
 * 一级指标通俗育人描述映射（对应后台一级指标「描述」字段的演示默认口径）：
 * 方便家长一眼看懂学校个性化一级指标对应的通俗育人维度（德育 / 智育 / 体育 / 美育 / 劳育等）。
 */
export const DEFAULT_PRIMARY_INDICATOR_DESCRIPTIONS: Readonly<Record<string, string>> = {
  // 草堂小学五维
  德行合一: '德育',
  勤学乐创: '智育',
  健体润心: '体育',
  诗情雅趣: '美育',
  博观笃行: '劳育',

  // 平台默认五维
  崇德: '德育',
  求知: '智育',
  向阳: '体育',
  尚美: '美育',
  躬行: '劳育',

  // 川大附小六维
  求真: '智育',
  乐健: '体育',
  悦群: '群育',
  从善: '德育',
  学活: '劳育',

  // 青禾实验小学四维
  健康向上: '体育',
  乐学善思: '智育',
  实践创新: '劳育',
  自主担当: '德育',

  // 通川二小五维
  成正: '德育',
  成智: '智育',
  成健: '体育',
  成雅: '美育',
  成技: '劳育',
};

/**
 * 解析一级指标在雷达图上展示的通俗描述：
 * 优先采用后台/数据源显式配置的 description；未配置时按平台指标字典自动补全；
 * 若指标名本身已与描述相同（如直接命名为“德育”），则不重复展示。
 */
export function resolvePrimaryIndicatorDescription(
  label: string,
  explicitDescription?: string,
): string | undefined {
  const cleanLabel = label.trim();
  const candidate = (explicitDescription?.trim() || DEFAULT_PRIMARY_INDICATOR_DESCRIPTIONS[cleanLabel] || '').trim();
  if (!candidate || candidate === cleanLabel) {
    return undefined;
  }
  return candidate;
}
