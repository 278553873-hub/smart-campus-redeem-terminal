import type { GroupCardDisplaySettings } from '../types';
import {
  DEFAULT_EVALUATION_CARD_DISPLAY_SETTINGS,
  getEvaluationCardDisplaySettings,
  type LegacyEvaluationCardDisplaySettings,
} from './evaluationCardDisplay';

export const DEFAULT_GROUP_CARD_DISPLAY_SETTINGS = {
  ...DEFAULT_EVALUATION_CARD_DISPLAY_SETTINGS,
  showLevel: true,
  levelForm: 'icon',
  showNetScore: true,
} satisfies GroupCardDisplaySettings;

export interface MobileGroupCardDisplayState {
  showNetScore: boolean;
  showPraise: boolean;
  showCriticism: boolean;
}

export const HIDDEN_GROUP_CARD_DISPLAY_STATE: MobileGroupCardDisplayState = {
  showNetScore: false,
  showPraise: false,
  showCriticism: false,
};

export const getGroupCardDisplaySettings = (
  settings?: Partial<GroupCardDisplaySettings> & LegacyEvaluationCardDisplaySettings,
): GroupCardDisplaySettings => {
  const evaluationSettings = getEvaluationCardDisplaySettings(settings);
  return {
    ...evaluationSettings,
    showLevel: settings?.showLevel ?? DEFAULT_GROUP_CARD_DISPLAY_SETTINGS.showLevel,
    levelForm: settings?.levelForm ?? DEFAULT_GROUP_CARD_DISPLAY_SETTINGS.levelForm,
    showNetScore: settings?.showNetScore ?? DEFAULT_GROUP_CARD_DISPLAY_SETTINGS.showNetScore,
  };
};

export const getMobileGroupCardDisplayState = (
  settings?: Partial<GroupCardDisplaySettings> & LegacyEvaluationCardDisplaySettings,
): MobileGroupCardDisplayState => {
  if (!settings) return {
    ...HIDDEN_GROUP_CARD_DISPLAY_STATE,
    showNetScore: DEFAULT_GROUP_CARD_DISPLAY_SETTINGS.showNetScore,
  };
  const resolved = getGroupCardDisplaySettings(settings);
  return {
    showNetScore: Boolean(resolved.showNetScore),
    showPraise: resolved.showEvaluation && resolved.showPraise,
    showCriticism: resolved.showEvaluation && resolved.showCriticism,
  };
};

export const updateMobileGroupCardDisplaySettings = (
  current: (Partial<GroupCardDisplaySettings> & LegacyEvaluationCardDisplaySettings) | undefined,
  patch: Partial<MobileGroupCardDisplayState>,
): GroupCardDisplaySettings => {
  const currentState = getMobileGroupCardDisplayState(current);
  const nextShowNetScore = patch.showNetScore ?? currentState.showNetScore;
  const nextShowPraise = patch.showPraise ?? currentState.showPraise;
  const nextShowCriticism = patch.showCriticism ?? currentState.showCriticism;

  return {
    showLevel: false,
    levelForm: current?.levelForm ?? DEFAULT_GROUP_CARD_DISPLAY_SETTINGS.levelForm,
    showNetScore: nextShowNetScore,
    showEvaluation: nextShowPraise || nextShowCriticism,
    showPraise: nextShowPraise,
    showCriticism: nextShowCriticism,
  };
};
