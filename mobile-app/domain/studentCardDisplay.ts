import type { StudentCardDisplaySettings } from '../types';
import {
  DEFAULT_EVALUATION_CARD_DISPLAY_SETTINGS,
  getEvaluationCardDisplaySettings,
  type LegacyEvaluationCardDisplaySettings,
} from './evaluationCardDisplay';

export const DEFAULT_STUDENT_CARD_DISPLAY_SETTINGS: StudentCardDisplaySettings = {
  showLevel: true,
  levelForm: 'icon',
  showFullStudentNo: false,
  showGender: true,
  ...DEFAULT_EVALUATION_CARD_DISPLAY_SETTINGS,
};

export const getStudentCardDisplaySettings = (
  settings?: Partial<StudentCardDisplaySettings> & LegacyEvaluationCardDisplaySettings,
): StudentCardDisplaySettings => ({
  showLevel: settings?.showLevel ?? DEFAULT_STUDENT_CARD_DISPLAY_SETTINGS.showLevel,
  levelForm: settings?.levelForm ?? DEFAULT_STUDENT_CARD_DISPLAY_SETTINGS.levelForm,
  showFullStudentNo: settings?.showFullStudentNo ?? DEFAULT_STUDENT_CARD_DISPLAY_SETTINGS.showFullStudentNo,
  showGender: settings?.showGender ?? DEFAULT_STUDENT_CARD_DISPLAY_SETTINGS.showGender,
  ...getEvaluationCardDisplaySettings(settings),
});

export const getVisibleStudentCardDisplaySettings = (
  settings: StudentCardDisplaySettings,
  showUnreleased: boolean,
): StudentCardDisplaySettings => showUnreleased ? settings : {
  ...settings,
  showLevel: settings.showLevel && settings.levelForm !== 'icon',
  showEvaluation: false,
};

// 演示学校基础分；接入学校计分配置时由数据层提供实际值。
export const DEMO_STUDENT_BASE_SCORE = 100;

export const STUDENT_SCORE_DISPLAY_OPTIONS = [
  { value: 'score', label: '净得分' },
  { value: 'scoreWithBase', label: '净得分 + 基础分' },
] as const;

export type StudentScoreLevelForm = (typeof STUDENT_SCORE_DISPLAY_OPTIONS)[number]['value'];

export const DEFAULT_STUDENT_SCORE_LEVEL_FORM: StudentScoreLevelForm = 'scoreWithBase';

export const resolveStudentScoreLevelForm = (
  levelForm?: StudentCardDisplaySettings['levelForm'],
): StudentScoreLevelForm => (
  levelForm === 'score' ? 'score' : DEFAULT_STUDENT_SCORE_LEVEL_FORM
);

export const shouldIncludeStudentBaseScore = (
  settings?: Partial<Pick<StudentCardDisplaySettings, 'levelForm'>>,
): boolean => resolveStudentScoreLevelForm(settings?.levelForm) === 'scoreWithBase';

/** 仅同步计分口径（含基础分 / 仅净得分），保留班级原本的卡片展示总开关与其他身份项配置。 */
export const withStudentScoreBasePreference = (
  settings: Partial<StudentCardDisplaySettings> | undefined,
  includeBaseScore: boolean,
): StudentCardDisplaySettings => getStudentCardDisplaySettings({
  ...(settings ?? { showEvaluation: false }),
  showLevel: settings?.showLevel ?? false,
  levelForm: includeBaseScore ? 'scoreWithBase' : 'score',
});

export const STUDENT_PREVIEW_DISPLAY_OPTIONS = [
  { value: 'icon', label: '图标' },
  ...STUDENT_SCORE_DISPLAY_OPTIONS,
] as const;

export const getStudentCardTotalScore = (
  netScore: number,
  levelForm: StudentCardDisplaySettings['levelForm'],
  baseScore: number,
): number => netScore + (levelForm === 'scoreWithBase' ? baseScore : 0);
