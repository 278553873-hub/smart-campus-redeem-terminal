import { useCallback, useEffect, useState } from 'react';
import {
  applyStudentReportVisibilityToggle,
  resolveReportVisibilityPresentation,
  type ReportVisibilityPresentation,
  type StudentReportParentVisibilityState,
  type StudentReportVisibilityTarget,
} from '../domain/studentReportVisibility';
import {
  loadStudentReportVisibility,
  saveStudentReportVisibility,
  subscribeStudentReportVisibility,
} from '../services/studentReportVisibilityStore';

export interface UseStudentReportVisibilityResult {
  state: StudentReportParentVisibilityState;
  presentation: ReportVisibilityPresentation;
  commitToggle: (nextChecked: boolean) => { nextState: StudentReportParentVisibilityState; toastMessage: string };
}

export function useStudentReportVisibility(
  target: StudentReportVisibilityTarget,
): UseStudentReportVisibilityResult {
  const { spaceId, studentId, reportId, kind, generatedAt, scheduledPushDate } = target;

  const [, setVersion] = useState(0);

  useEffect(() => subscribeStudentReportVisibility(() => {
    setVersion(current => current + 1);
  }), []);

  // 每次渲染直接同步读取当前目标状态，避免切换学生（如连续审阅自动切下一位）时
  // 在 useEffect 补刷前先渲染上一位学生的「已推送 · 撤回」状态造成一闪而过。
  const state = loadStudentReportVisibility({
    spaceId,
    studentId,
    reportId,
    kind,
    generatedAt,
    scheduledPushDate,
  });

  const commitToggle = useCallback((nextChecked: boolean) => {
    const current = loadStudentReportVisibility({
      spaceId,
      studentId,
      reportId,
      kind,
      generatedAt,
      scheduledPushDate,
    });
    const outcome = applyStudentReportVisibilityToggle(current, nextChecked);
    const saved = saveStudentReportVisibility(
      { spaceId, studentId, reportId, kind, generatedAt, scheduledPushDate },
      outcome.nextState,
    );
    return { nextState: saved, toastMessage: outcome.toastMessage };
  }, [spaceId, studentId, reportId, kind, generatedAt, scheduledPushDate]);

  return {
    state,
    presentation: resolveReportVisibilityPresentation(state, { kind }),
    commitToggle,
  };
}
