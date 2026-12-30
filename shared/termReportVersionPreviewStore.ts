/**
 * 学生学期报告「普通版 / 川大附小定制版 / 草堂小学定制版」与「教师端 / 家长端」演示预览状态桥（纯内存事件同步，仅用于手机壳外侧预览控件）：
 * - TermReportView 在手机端挂载时注册宿主，卸载时自动隐藏右侧切换卡片；
 * - 独立于「成长星云」预览状态桥，确保切换到任意版本或家长端后，右侧版本/角色切换控件保持常驻。
 */

export type TermReportVersionMode = 'standard' | 'chuanda' | 'caotang';
export type TermReportViewerRole = 'teacher' | 'parent';
export type CaotangParentPhotoPreviewMode = 'uploaded' | 'empty';

export interface TermReportVersionPreviewSnapshot {
  /** 手机壳内是否正停留在学生学期报告页 */
  active: boolean;
  /** 当前预览的学期报告版本：普通版 / 川大附小定制版（成长星云+成长留言） / 草堂小学定制版（成长足迹） */
  version: TermReportVersionMode;
  /** 当前预览角色视角：教师端（可编辑内容） / 家长端（查看报告 + 替换封面） */
  role: TermReportViewerRole;
  /** 草堂定制版家长上传加星照片模拟状态：已上传 / 未上传 */
  caotangParentPhotoMode: CaotangParentPhotoPreviewMode;
}

const listeners = new Set<() => void>();

let snapshot: TermReportVersionPreviewSnapshot = {
  active: false,
  version: 'standard',
  role: 'teacher',
  caotangParentPhotoMode: 'uploaded',
};

let activeMountCount = 0;

const emit = () => {
  listeners.forEach(listener => listener());
};

export const getTermReportVersionPreviewSnapshot = (): TermReportVersionPreviewSnapshot => snapshot;

export const subscribeTermReportVersionPreview = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const registerTermReportVersionHost = (): (() => void) => {
  activeMountCount += 1;
  snapshot = {
    ...snapshot,
    active: true,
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

export const setTermReportVersionMode = (version: TermReportVersionMode): void => {
  if (snapshot.version === version) return;
  snapshot = {
    ...snapshot,
    version,
  };
  emit();
};

export const setTermReportViewerRole = (role: TermReportViewerRole): void => {
  if (snapshot.role === role) return;
  snapshot = {
    ...snapshot,
    role,
  };
  emit();
};

export const setCaotangParentPhotoPreviewMode = (mode: CaotangParentPhotoPreviewMode): void => {
  if (snapshot.caotangParentPhotoMode === mode) return;
  snapshot = {
    ...snapshot,
    caotangParentPhotoMode: mode,
  };
  emit();
};

export const resetTermReportVersionMode = (): void => {
  if (
    snapshot.version === 'standard'
    && snapshot.role === 'teacher'
    && snapshot.caotangParentPhotoMode === 'uploaded'
  ) {
    return;
  }
  snapshot = {
    ...snapshot,
    version: 'standard',
    role: 'teacher',
    caotangParentPhotoMode: 'uploaded',
  };
  emit();
};
