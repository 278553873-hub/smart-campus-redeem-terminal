import { useCallback, useMemo, useSyncExternalStore } from 'react';
import type { GroupPerformanceSummary } from '../mobile-app/domain/groupPerformance';

interface GroupingPlan {
  id: string;
  groups: { id: string; name: string; memberIds: string[] }[];
}

interface ClassGrouping<Plan extends GroupingPlan> {
  plans: Plan[];
  activePlanId: string | null;
  performanceByGroupId: Record<string, GroupPerformanceSummary>;
  performanceTerm?: string;
  scoreResetAtByGroupId?: Record<string, string>;
}

const GROUPING_CHANGED_EVENT = 'class-grouping-updated';
const unsavedSnapshots = new Map<string, string>();
const emptyPlans: never[] = [];

export const getClassGroupingStorageKey = (
  surface: 'teacher-mobile' | 'classroom',
  schoolId: string | undefined,
  classId: string,
) => `campus-class-grouping:v1:${surface}:${encodeURIComponent(schoolId ?? '')}:${encodeURIComponent(classId)}`;

const readSnapshot = (key: string) => {
  if (typeof window === 'undefined') return null;
  const unsaved = unsavedSnapshots.get(key);
  if (unsaved !== undefined) return unsaved;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

function decodeGrouping<Plan extends GroupingPlan>(snapshot: string | null, initialPlans: Plan[]): ClassGrouping<Plan> {
  try {
    const grouping = JSON.parse(snapshot ?? 'null');
    if (Array.isArray(grouping?.plans) && grouping.plans.every((plan: GroupingPlan) => (
      typeof plan?.id === 'string' && Array.isArray(plan.groups) && plan.groups.every(group => (
        typeof group?.id === 'string' && typeof group.name === 'string' && Array.isArray(group.memberIds)
      ))
    ))) {
      return {
        plans: grouping.plans,
        performanceTerm: typeof grouping.performanceTerm === 'string' ? grouping.performanceTerm : undefined,
        scoreResetAtByGroupId: grouping.scoreResetAtByGroupId && typeof grouping.scoreResetAtByGroupId === 'object'
          ? grouping.scoreResetAtByGroupId : undefined,
        activePlanId: typeof grouping.activePlanId === 'string' ? grouping.activePlanId : null,
        performanceByGroupId: grouping.performanceByGroupId && typeof grouping.performanceByGroupId === 'object'
          ? grouping.performanceByGroupId : {},
      };
    }
  } catch {
    // A damaged snapshot should leave the class usable.
  }
  return { plans: initialPlans, activePlanId: null, performanceByGroupId: {} };
}

export function readClassGrouping<Plan extends GroupingPlan>(key: string, initialPlans: Plan[] = emptyPlans) {
  return decodeGrouping(readSnapshot(key), initialPlans);
}

export function updateClassGrouping<Plan extends GroupingPlan>(
  key: string,
  initialPlans: Plan[],
  update: (current: ClassGrouping<Plan>) => ClassGrouping<Plan>,
) {
  const current = readClassGrouping(key, initialPlans);
  const next = update(current);
  if (next === current) return;

  const snapshot = JSON.stringify(next);
  try {
    window.localStorage.setItem(key, snapshot);
    unsavedSnapshots.delete(key);
  } catch {
    unsavedSnapshots.set(key, snapshot);
  }
  window.dispatchEvent(new Event(GROUPING_CHANGED_EVENT));
}

export function useClassGrouping<Plan extends GroupingPlan>(key: string, initialPlans: Plan[] = emptyPlans) {
  const subscribe = useCallback((listener: () => void) => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === key || event.key === null) listener();
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener(GROUPING_CHANGED_EVENT, listener);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(GROUPING_CHANGED_EVENT, listener);
    };
  }, [key]);
  const snapshot = useSyncExternalStore(subscribe, () => readSnapshot(key), () => null);
  const grouping = useMemo(() => decodeGrouping(snapshot, initialPlans), [snapshot, initialPlans]);
  const updateGrouping = (update: (current: ClassGrouping<Plan>) => ClassGrouping<Plan>) => (
    updateClassGrouping(key, initialPlans, update)
  );

  return {
    ...grouping,
    updateGrouping,
    setGroupPlans: (update: (plans: Plan[]) => Plan[]) => updateGrouping(current => ({
      ...current,
      plans: update(current.plans),
    })),
    setActivePlanId: (activePlanId: string | null) => updateGrouping(current => (
      current.activePlanId === activePlanId ? current : { ...current, activePlanId }
    )),
    setPerformanceByGroupId: (update: (summaries: ClassGrouping<Plan>['performanceByGroupId']) => ClassGrouping<Plan>['performanceByGroupId']) => updateGrouping(current => ({
      ...current,
      performanceByGroupId: update(current.performanceByGroupId),
    })),
  };
}

export function clearClassGroupScores<Plan extends GroupingPlan>(current: ClassGrouping<Plan>, groupIds: readonly string[], now = new Date()): ClassGrouping<Plan> {
  const resetAt = now.toISOString();
  const knownIds = new Set(current.plans.flatMap(plan => plan.groups.map(group => group.id)));
  const scores = { ...current.performanceByGroupId };
  const resets = { ...current.scoreResetAtByGroupId };
  for (const groupId of groupIds) {
    if (!knownIds.has(groupId)) continue;
    delete scores[groupId];
    resets[groupId] = resetAt;
  }
  return { ...current, performanceByGroupId: scores, scoreResetAtByGroupId: resets };
}
