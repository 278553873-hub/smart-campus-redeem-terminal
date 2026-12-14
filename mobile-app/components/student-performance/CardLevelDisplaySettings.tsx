import React from 'react';
import {
  resolveStudentScoreLevelForm,
  STUDENT_PREVIEW_DISPLAY_OPTIONS,
  STUDENT_SCORE_DISPLAY_OPTIONS,
} from '../../domain/studentCardDisplay';
import type { StudentLevelForm } from '../../types';
import CompactSegmentedControl from '../ui/CompactSegmentedControl';
import MobileSettingsSwitchRow from '../ui/MobileSettingsSwitchRow';

const LEVEL_FORM_OPTIONS: Array<{ value: StudentLevelForm; label: string }> = [
  { value: 'icon', label: '图标' },
  { value: 'score', label: '分值' },
];

interface CardLevelDisplaySettingsProps {
  target?: 'student' | 'group';
  showLevel: boolean;
  levelForm: StudentLevelForm;
  allowLevelIcons?: boolean;
  onChange: (settings: { showLevel: boolean; levelForm: StudentLevelForm }) => void;
}

const CardLevelDisplaySettings: React.FC<CardLevelDisplaySettingsProps> = ({
  target = 'student',
  showLevel,
  levelForm,
  allowLevelIcons = false,
  onChange,
}) => {
  const isStudent = target === 'student';
  const studentOptions = allowLevelIcons ? STUDENT_PREVIEW_DISPLAY_OPTIONS : STUDENT_SCORE_DISPLAY_OPTIONS;
  const selectedLevelForm = isStudent && !allowLevelIcons ? resolveStudentScoreLevelForm(levelForm) : levelForm;

  return (
    <div role="group" aria-label={isStudent ? '总分展示设置' : '等级展示设置'} className="space-y-[var(--tm-layout-list-gap-compact)]">
      <MobileSettingsSwitchRow
        shape="subtle"
        label={isStudent ? '显示总分' : '显示等级'}
        checked={showLevel}
        onChange={nextShowLevel => onChange({ showLevel: nextShowLevel, levelForm: nextShowLevel ? selectedLevelForm : levelForm })}
        surface="plain"
      />
      {showLevel && (
        <div className="grid min-h-[var(--tm-size-touch)] grid-cols-[minmax(72px,1fr)_auto] items-center gap-[var(--tm-space-3)] px-[var(--tm-space-1)]">
          <span className="whitespace-nowrap text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-secondary)]">{isStudent ? '显示方式' : '等级形式'}</span>
          <CompactSegmentedControl
            shape={isStudent ? 'pill' : 'subtle'}
            density={isStudent ? 'small' : 'default'}
            motion="sliding"
            value={selectedLevelForm}
            items={isStudent ? studentOptions : LEVEL_FORM_OPTIONS}
            onChange={nextLevelForm => onChange({ showLevel, levelForm: nextLevelForm })}
            sizing={isStudent ? 'content' : 'equal'}
            ariaLabel={isStudent ? '显示方式' : '等级展示形式'}
            semantics="group"
            variant={isStudent ? 'default' : 'settings'}
          />
        </div>
      )}
    </div>
  );
};

export default CardLevelDisplaySettings;
