/**
 * 教师手机端「学生个人详情页 · 学校指标预览」状态桥（纯内存事件同步，仅用于桌面手机壳外侧预览控件）：
 * - DashboardView 停留在学生个人详情概览页时自动激活，离开时自动隐藏右侧预览卡片；
 * - 右侧 StudentDetailIndicatorPreviewControls 可实时增减学校一级指标数量（1~10 项）、自定义每个指标名称与字数，
 *   并支持一键套用 2 字 / 4 字 / 六育 / 八项等典型学校场景。
 */

export interface StudentDetailIndicatorPreviewItem {
  id: string;
  name: string;
  /** 预览模式下的演示净得分（不含基础分），用于还原两位数/三位数分值场景 */
  demoNetScore?: number;
}

export interface StudentDetailIndicatorPreviewSnapshot {
  /** 手机壳内是否正停留在学生个人详情概览页 */
  active: boolean;
  /** 默认学校一级指标名称列表（用于初始化编辑列表） */
  defaultItems: StudentDetailIndicatorPreviewItem[];
  /** 用户自定义覆盖的指标列表；为 null 表示完全使用项目默认指标与真实分值 */
  overrideItems: StudentDetailIndicatorPreviewItem[] | null;
}

const listeners = new Set<() => void>();

let snapshot: StudentDetailIndicatorPreviewSnapshot = {
  active: false,
  defaultItems: [],
  overrideItems: null,
};

let activeMountCount = 0;

const emit = () => {
  listeners.forEach(listener => listener());
};

export const getStudentDetailIndicatorPreviewSnapshot = (): StudentDetailIndicatorPreviewSnapshot => snapshot;

export const subscribeStudentDetailIndicatorPreview = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const registerStudentDetailIndicatorPreviewHost = (
  defaultItems: StudentDetailIndicatorPreviewItem[],
): (() => void) => {
  activeMountCount += 1;
  snapshot = {
    ...snapshot,
    active: true,
    defaultItems,
  };
  emit();

  return () => {
    activeMountCount = Math.max(0, activeMountCount - 1);
    if (activeMountCount === 0) {
      snapshot = {
        ...snapshot,
        active: false,
      };
      emit();
    }
  };
};

export const setStudentDetailIndicatorPreviewItems = (
  items: StudentDetailIndicatorPreviewItem[] | null,
): void => {
  snapshot = {
    ...snapshot,
    overrideItems: items,
  };
  emit();
};

export const resetStudentDetailIndicatorPreview = (): void => {
  if (snapshot.overrideItems === null) return;
  snapshot = {
    ...snapshot,
    overrideItems: null,
  };
  emit();
};
