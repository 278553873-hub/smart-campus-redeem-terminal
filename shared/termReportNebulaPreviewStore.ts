/**
 * 学期报告「成长星云」演示预览状态桥（纯内存事件同步，仅用于桌面手机壳外侧预览控件）：
 * - TermReportView 在手机预览态挂载时广播当前默认维度，卸载时自动隐藏右侧预览卡；
 * - 右侧 TermReportNebulaPreviewControls 可实时修改每一育的基础分、当前分、
 *   背景风格（黑色/白色）以及星臂形态（弯曲螺旋/笔直放射），左侧星云即时响应。
 */

export type NebulaBackdropMode = 'dark' | 'light';
export type NebulaArmShapeMode = 'spiral' | 'radial' | 'radar';

export interface NebulaPreviewDimensionRow {
  label: string;
  baseScore: number;
  score: number;
  referenceMedian?: number;
  referenceMax?: number;
}

export interface TermReportNebulaPreviewSnapshot {
  /** 手机壳内是否正停留在学期报告页 */
  active: boolean;
  /** 当前报告本身的默认维度（用于初始化表单与一键恢复） */
  defaultRows: NebulaPreviewDimensionRow[];
  /** 用户在预览控件中覆盖的维度；为 null 表示使用报告原始数据 */
  overrideRows: NebulaPreviewDimensionRow[] | null;
  /** 星云画布背景色模式：深空黑 / 纯净白 */
  backdrop: NebulaBackdropMode;
  /** 图表样式：成长星云（spiral） / 太阳光谱（radial） / 雷达图（radar） */
  armShape: NebulaArmShapeMode;
  /** 用户是否在预览卡片中手动切换过图表样式 */
  armShapeOverridden: boolean;
}

const listeners = new Set<() => void>();

let snapshot: TermReportNebulaPreviewSnapshot = {
  active: false,
  defaultRows: [],
  overrideRows: null,
  backdrop: 'dark',
  armShape: 'spiral',
  armShapeOverridden: false,
};

let activeMountCount = 0;

const emit = () => {
  listeners.forEach(listener => listener());
};

export const getTermReportNebulaPreviewSnapshot = (): TermReportNebulaPreviewSnapshot => snapshot;

export const subscribeTermReportNebulaPreview = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const registerTermReportNebulaHost = (defaultRows: NebulaPreviewDimensionRow[]): (() => void) => {
  activeMountCount += 1;
  snapshot = {
    ...snapshot,
    active: true,
    defaultRows,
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

export const updateTermReportNebulaDefaultRows = (defaultRows: NebulaPreviewDimensionRow[]): void => {
  snapshot = {
    ...snapshot,
    defaultRows,
  };
  emit();
};

export const setTermReportNebulaOverrideRows = (rows: NebulaPreviewDimensionRow[] | null): void => {
  snapshot = {
    ...snapshot,
    overrideRows: rows,
  };
  emit();
};

export const setTermReportNebulaBackdrop = (backdrop: NebulaBackdropMode): void => {
  if (snapshot.backdrop === backdrop) return;
  snapshot = {
    ...snapshot,
    backdrop,
  };
  emit();
};

export const setTermReportNebulaArmShape = (armShape: NebulaArmShapeMode): void => {
  if (snapshot.armShape === armShape && snapshot.armShapeOverridden) return;
  snapshot = {
    ...snapshot,
    armShape,
    armShapeOverridden: true,
  };
  emit();
};

export const resetTermReportNebulaOverride = (): void => {
  if (
    snapshot.overrideRows === null
    && snapshot.backdrop === 'dark'
    && snapshot.armShape === 'spiral'
    && !snapshot.armShapeOverridden
  ) return;
  snapshot = {
    ...snapshot,
    overrideRows: null,
    backdrop: 'dark',
    armShape: 'spiral',
    armShapeOverridden: false,
  };
  emit();
};
