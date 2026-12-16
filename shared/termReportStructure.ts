export type TermReportCategoryId = 'overview' | 'imprints' | 'guidance' | 'messages';

export interface TermReportCategoryDefinition {
  id: TermReportCategoryId;
  orderLabel: string;
  title: string;
}

/**
 * 期末报告全端统一的 4 个标准分类（手机端展示、A4 固定页数打印、PC 后台分组排序共用同一份定义）：
 * - 01 成长概览：纯数据可视化（五育对比、学科学习，及后续体测/健康数据）
 * - 02 成长印记：闪光瞬间与成长足迹（高光时刻，及后续成长奖章、校本专题成果）
 * - 03 成长寄语：定性总结与下阶段行动闭环（老师眼中的你、成长建议、家校共育）
 * - 04 成长留言：报告生成后由家长与学生分别填写的互动反馈，留存成长回忆
 */
export const TERM_REPORT_CATEGORIES: readonly TermReportCategoryDefinition[] = [
  {
    id: 'overview',
    orderLabel: '01',
    title: '成长概览',
  },
  {
    id: 'imprints',
    orderLabel: '02',
    title: '成长印记',
  },
  {
    id: 'guidance',
    orderLabel: '03',
    title: '成长寄语',
  },
  {
    id: 'messages',
    orderLabel: '04',
    title: '成长留言',
  },
] as const;

export const TERM_REPORT_CATEGORY_MAP: Record<TermReportCategoryId, TermReportCategoryDefinition> = {
  overview: TERM_REPORT_CATEGORIES[0],
  imprints: TERM_REPORT_CATEGORIES[1],
  guidance: TERM_REPORT_CATEGORIES[2],
  messages: TERM_REPORT_CATEGORIES[3],
};

export interface CategorizedTermReportModule {
  id: string;
  name: string;
  category: TermReportCategoryId;
  enabled: boolean;
  description: string;
}

/** 按平台预置分类将板块分组，保留各分类内部既定顺序。 */
export const groupTermReportModulesByCategory = <T extends { category: TermReportCategoryId; enabled: boolean }>(
  modules: readonly T[],
): Array<{
  category: TermReportCategoryDefinition;
  modules: T[];
  enabledCount: number;
}> =>
  TERM_REPORT_CATEGORIES.map(category => {
    const items = modules.filter(module => module.category === category.id);
    return {
      category,
      modules: items,
      enabledCount: items.filter(module => module.enabled).length,
    };
  });

/**
 * 仅允许同一分类内拖拽调整板块顺序，防止跨类拖动破坏前台分类结构。
 * 若两个板块不属于同一分类，保持原数组不变。
 */
export const reorderTermReportModuleWithinCategory = <T extends { id: string; category: TermReportCategoryId }>(
  modules: readonly T[],
  draggedId: string,
  targetId: string,
): T[] => {
  if (!draggedId || draggedId === targetId) return [...modules];
  const fromIndex = modules.findIndex(module => module.id === draggedId);
  const toIndex = modules.findIndex(module => module.id === targetId);
  if (fromIndex < 0 || toIndex < 0) return [...modules];
  if (modules[fromIndex].category !== modules[toIndex].category) return [...modules];

  const next = [...modules];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
};
