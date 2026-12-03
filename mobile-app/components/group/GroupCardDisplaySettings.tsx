import React from 'react';
import type { MobileGroupCardDisplayState } from '../../domain/groupCardDisplay';
import MobileSettingsSwitchRow from '../ui/MobileSettingsSwitchRow';

interface GroupCardDisplaySettingsProps {
  value: MobileGroupCardDisplayState;
  onChange: (patch: Partial<MobileGroupCardDisplayState>) => void;
}

const GroupCardDisplaySettings: React.FC<GroupCardDisplaySettingsProps> = ({
  value,
  onChange,
}) => (
  <div role="group" aria-label="小组卡片展示设置" className="space-y-[var(--tm-layout-list-gap-compact)]">
    <MobileSettingsSwitchRow
      shape="subtle"
      surface="plain"
      label="显示总分"
      checked={value.showNetScore}
      onChange={showNetScore => onChange({ showNetScore })}
    />
    <MobileSettingsSwitchRow
      shape="subtle"
      surface="plain"
      label="显示表扬"
      checked={value.showPraise}
      onChange={showPraise => onChange({ showPraise })}
    />
    <MobileSettingsSwitchRow
      shape="subtle"
      surface="plain"
      label="显示待改进"
      checked={value.showCriticism}
      onChange={showCriticism => onChange({ showCriticism })}
    />
  </div>
);

export default GroupCardDisplaySettings;
