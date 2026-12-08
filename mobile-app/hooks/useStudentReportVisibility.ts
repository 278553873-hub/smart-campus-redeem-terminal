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

  const [state, setState] = useState<StudentReportParentVisibilityState>(() => (
    loadStudentReportVisibility({
      spaceId,
      studentId,
      reportId,
      kind,
      generatedAt,
      scheduledPushDate,
    })
  ));

  useEffect(() => {
    const refresh = () => {
      setState(loadStudentReportVisibility({
        spaceId,
        studentId,
        reportId,
        kind,
        generatedAt,
        scheduledPushDate,
      }));
    };
    refresh();
    return subscribeStudentReportVisibility(refresh);
  }, [spaceId, studentId, reportId, kind, generatedAt, scheduledPushDate]);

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
    setState(saved);
    return { nextState: saved, toastMessage: outcome.toastMessage };
  }, [spaceId, studentId, reportId, kind, generatedAt, scheduledPushDate]);

  return {
    state,
    presentation: resolveReportVisibilityPresentation(state),
    commitToggle,
  };
}
