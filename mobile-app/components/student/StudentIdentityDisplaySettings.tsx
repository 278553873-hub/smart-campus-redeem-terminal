import React from 'react';
import type { StudentCardDisplaySettings } from '../../types';
import MobileSettingsSwitchRow from '../ui/MobileSettingsSwitchRow';

type StudentIdentitySettings = Pick<StudentCardDisplaySettings, 'showFullStudentNo' | 'showGender'>;

interface StudentIdentityDisplaySettingsProps {
  settings: StudentIdentitySettings;
  onChange: (settings: Partial<StudentIdentitySettings>) => void;
}

export default function StudentIdentityDisplaySettings({ settings, onChange }: StudentIdentityDisplaySettingsProps) {
  return (
    <>
      <MobileSettingsSwitchRow
        shape="subtle"
        surface="plain"
        label="显示完整学号"
        checked={settings.showFullStudentNo}
        onChange={showFullStudentNo => onChange({ showFullStudentNo })}
      />
      <MobileSettingsSwitchRow
        shape="subtle"
        surface="plain"
        label="显示性别"
        checked={settings.showGender}
        onChange={showGender => onChange({ showGender })}
      />
    </>
  );
}
