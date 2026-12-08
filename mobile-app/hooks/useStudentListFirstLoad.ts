import { useEffect, useState } from 'react';
import {
  resolveStudentListLoadingState,
  studentListLoadingSession,
  type StudentListLoadingState,
} from '../../shared/studentListLoadingSession';

interface UseStudentListFirstLoadOptions {
  /** 正式后端请求状态。 */
  loading?: boolean;
  /** 正式后端已成功加载结果标记。 */
  hasLoaded?: boolean;
  /** 当前列表是否已有可用数据。 */
  hasItems: boolean;
  /** 演示环境首次加载等待时长（毫秒）；正式接入传 0。 */
  demoLoadDuration?: number;
  /** 演示环境手动重播序号。 */
  demoLoadKey?: number;
  /** 演示环境定格保持骨架状态。 */
  demoHoldLoading?: boolean;
  /** 按账号、空间和班级/社团隔离的唯一键。 */
  sessionKey: string;
}

/**
 * 统一管理学生列表首次进入骨架屏生命周期：
 * 首次进入展示骨架并在首载完成后记入当前会话，再次进入同列表直接展示内容不重播；
 * 演示外侧面板触发重播或保持骨架时同步响应。
 */
export const useStudentListFirstLoad = ({
  loading = false,
  hasLoaded,
  hasItems,
  demoLoadDuration = 0,
  demoLoadKey = 0,
  demoHoldLoading = false,
  sessionKey,
}: UseStudentListFirstLoadOptions): StudentListLoadingState => {
  const [completedLoadKey, setCompletedLoadKey] = useState<string | null>(null);

  const state = resolveStudentListLoadingState({
    loading,
    hasLoaded,
    hasItems,
    demoLoadDuration,
    demoLoadKey,
    demoHoldLoading,
    sessionKey,
    session: studentListLoadingSession,
    completedSessionKey: completedLoadKey,
  });

  useEffect(() => {
    if (demoLoadDuration <= 0 || demoHoldLoading || studentListLoadingSession.hasLoaded(state.loadKey)) return;
    const timer = window.setTimeout(() => {
      studentListLoadingSession.complete(state.loadKey);
      setCompletedLoadKey(state.loadKey);
    }, demoLoadDuration);
    return () => window.clearTimeout(timer);
  }, [demoHoldLoading, demoLoadDuration, state.loadKey]);

  return state;
};
