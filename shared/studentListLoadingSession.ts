import type { ClassListLoadingPreview } from './classListLoadingPreview';

/** 演示环境默认首载时长（毫秒），足以完整看清一轮 1.5 秒斜向扫光与淡入交接；不代表正式接口等待标准。 */
export const DEFAULT_STUDENT_LIST_DEMO_LOAD_MS = 1800;

export const defaultStudentListLoadingPreview: ClassListLoadingPreview = {
  durationMs: DEFAULT_STUDENT_LIST_DEMO_LOAD_MS,
  replayKey: 0,
  mode: 'timed',
};

export interface StudentListLoadingSession {
  hasLoaded: (key: string) => boolean;
  complete: (key: string) => void;
  reset: () => void;
}

/** 仅保存在当前页面内存，刷新或重新打开会清空；用于判断当前会话内是否首次进入该学生列表。 */
export const createStudentListLoadingSession = (): StudentListLoadingSession => {
  const completedKeys = new Set<string>();
  return {
    hasLoaded: (key: string) => completedKeys.has(key),
    complete: (key: string) => { completedKeys.add(key); },
    reset: () => { completedKeys.clear(); },
  };
};

export const studentListLoadingSession = createStudentListLoadingSession();

export interface ResolveStudentListLoadingOptions {
  /** 正式后端请求进行中标记。 */
  loading?: boolean;
  /** 正式后端已成功返回结果标记（空数组也是有效结果，不能与首次未加载混淆）。 */
  hasLoaded?: boolean;
  /** 当前列表是否已有可用数据。 */
  hasItems: boolean;
  /** 演示环境模拟首载时长（毫秒）；正式接入传 0。 */
  demoLoadDuration?: number;
  /** 演示环境手动重播序号；默认 0，递增后可绕过当前会话已加载记录重新播放。 */
  demoLoadKey?: number;
  /** 演示环境定格保持骨架态，方便开发逐像素查看骨架样式。 */
  demoHoldLoading?: boolean;
  /** 当前会话唯一键，按账号/空间/班级或社团隔离。 */
  sessionKey: string;
  /** 当前会话记录器。 */
  session?: Pick<StudentListLoadingSession, 'hasLoaded'>;
  /** 当前组件实例已完成模拟首载的键。 */
  completedSessionKey?: string | null;
}

export interface StudentListLoadingState {
  /** 包含重播序号的加载键，用于隔离重播与首载。 */
  loadKey: string;
  /** 是否处于演示首载等待期。 */
  demoInitialLoading: boolean;
  /** 列表是否处于首载骨架态。 */
  listLoading: boolean;
  /** 是否应渲染首屏骨架占位卡。 */
  showPlaceholderCards: boolean;
}

/**
 * 统一解析学生列表首次加载态：
 * - 正式请求仅在 loading 且尚无可用结果时展示骨架，缓存刷新不回退骨架；
 * - 已成功加载的空列表由 hasLoaded 区分，不误判为加载中；
 * - 演示环境默认仅在当前会话首次进入对应班级/社团时展示一次首载骨架，外侧演示面板可重播或定格保持骨架。
 */
export const resolveStudentListLoadingState = ({
  loading = false,
  hasLoaded,
  hasItems,
  demoLoadDuration = 0,
  demoLoadKey = 0,
  demoHoldLoading = false,
  sessionKey,
  session = studentListLoadingSession,
  completedSessionKey = null,
}: ResolveStudentListLoadingOptions): StudentListLoadingState => {
  const loadKey = `${sessionKey}:${demoLoadKey}`;
  const hasUsableData = hasLoaded ?? hasItems;
  const backendInitialLoading = loading && !hasUsableData;
  const demoInitialLoading = demoLoadDuration > 0
    && completedSessionKey !== loadKey
    && !session.hasLoaded(loadKey);
  const listLoading = backendInitialLoading || demoHoldLoading || demoInitialLoading;
  return {
    loadKey,
    demoInitialLoading,
    listLoading,
    showPlaceholderCards: listLoading && (!hasItems || demoInitialLoading || demoHoldLoading),
  };
};
