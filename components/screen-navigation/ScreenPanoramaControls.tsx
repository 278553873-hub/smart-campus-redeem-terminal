import React from 'react';
import type { ScreenBackgroundMode } from '../screen-effects/ScreenBackground';
import { ScreenThemeToggle, type ScreenTheme } from './ScreenThemeToggle';

export type ScreenPanoramaDisplayProps = {
  theme: ScreenTheme;
  onThemeChange: (theme: ScreenTheme) => void;
  backgroundMode: ScreenBackgroundMode;
  onBackgroundModeChange: (mode: ScreenBackgroundMode) => void;
  backgroundActive: boolean;
};

export function ScreenPanoramaControls({ theme, onThemeChange, backgroundMode, onBackgroundModeChange }: Omit<ScreenPanoramaDisplayProps, 'backgroundActive'>) {
  const particles = backgroundMode === 'particles';

  return <>
    {theme === 'dark' && <button
      type="button"
      className="screen-panorama-background-toggle"
      role="switch"
      aria-checked={particles}
      title={particles ? '关闭光效' : '开启光效'}
      onClick={() => onBackgroundModeChange(particles ? 'subtle' : 'particles')}
    >
      光效<span className="screen-panorama-background-toggle-track" aria-hidden="true" />
    </button>}
    <ScreenThemeToggle theme={theme} onChange={onThemeChange} />
  </>;
}
