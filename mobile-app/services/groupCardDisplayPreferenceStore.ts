import { getMobileGroupCardDisplayState, updateMobileGroupCardDisplaySettings } from '../domain/groupCardDisplay';
import type { GroupCardDisplaySettings } from '../types';

export function groupCardDisplayPreferenceKey(accountId: string, spaceId: string, classId: string) {
  return `teacher-group-card-display:v1:${JSON.stringify([accountId, spaceId, classId])}`;
}

export function readGroupCardDisplayPreference(key: string): GroupCardDisplaySettings | undefined {
  try {
    const value = JSON.parse(window.localStorage.getItem(key) ?? 'null');
    if (
      typeof value?.showNetScore === 'boolean'
      && typeof value.showPraise === 'boolean'
      && typeof value.showCriticism === 'boolean'
    ) {
      return updateMobileGroupCardDisplaySettings(undefined, value);
    }
  } catch {
    // Missing or damaged browser storage falls back to the provided class defaults.
  }
  return undefined;
}

export function saveGroupCardDisplayPreference(key: string, settings: GroupCardDisplaySettings) {
  try {
    window.localStorage.setItem(key, JSON.stringify(getMobileGroupCardDisplayState(settings)));
  } catch {
    // The app keeps the change for this session if the browser cannot cache it.
  }
}
