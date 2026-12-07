import React, { useEffect, useState } from 'react';
import SchoolPanorama from '../demo-data-screen/StudentEvaluationDataScreen';
import MoralPanorama from '../moral-education-screen/MoralEducationScreen';
import { PanoramaNavigationContext, type Panorama } from './ScreenPanoramaNavigation';
import type { ScreenBackgroundMode } from '../screen-effects/ScreenBackground';
import type { ScreenTheme } from './ScreenThemeToggle';
import './screenPanoramaHost.css';

const backgroundModeKey = 'school-panorama:background-mode';

/** 仅手动切换两张全景；画面常驻以保留各自的筛选与样式选择。 */
export default function ScreenPanoramaHost({ initial }: { initial: Panorama }) {
  const [current, setCurrent] = useState(initial);
  const [visible, setVisible] = useState(() => typeof document === 'undefined' || !document.hidden);
  const [focused, setFocused] = useState(false);
  const [theme, setTheme] = useState<ScreenTheme>('dark');
  const [backgroundMode, setBackgroundMode] = useState<ScreenBackgroundMode>(() => {
    try { return window.localStorage.getItem(backgroundModeKey) === 'subtle' ? 'subtle' : 'particles'; }
    catch { return 'particles'; }
  });
  const changeBackgroundMode = (mode: ScreenBackgroundMode) => {
    setBackgroundMode(mode);
    try { window.localStorage.setItem(backgroundModeKey, mode); }
    catch { /* 浏览器禁止本地存储时，当前会话仍可切换。 */ }
  };
  const display = { theme, onThemeChange: setTheme, backgroundMode, onBackgroundModeChange: changeBackgroundMode };
  const select = (next: Panorama) => {
    setFocused(false);
    setCurrent(next);
  };
  useEffect(() => { setCurrent(initial); setFocused(false); }, [initial]);
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set('app', current === 'school' ? 'data-screen' : 'moral-education-screen');
    window.history.replaceState(window.history.state, '', url);
  }, [current]);
  useEffect(() => {
    const sync = () => setVisible(!document.hidden);
    const onPop = () => {
      const app = new URLSearchParams(window.location.search).get('app');
      if (app === 'data-screen' || app === 'moral-education-screen' || app === 'student-growth-screen') {
        setFocused(false);
        setCurrent(app === 'data-screen' ? 'school' : 'moral');
      }
    };
    sync();
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('popstate', onPop);
    return () => { document.removeEventListener('visibilitychange', sync); window.removeEventListener('popstate', onPop); };
  }, []);
  return <PanoramaNavigationContext.Provider value={select}>
    <div className="screen-panorama-host" onFocusCapture={event => { if (event.target.matches(':focus-visible')) setFocused(true); }}
      onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
      <div className={`screen-panorama-layer ${current === 'school' ? 'is-current' : ''}`} aria-hidden={current !== 'school'} inert={current !== 'school'}>
        <SchoolPanorama {...display} active={visible && !focused && current === 'school'} backgroundActive={visible && current === 'school'} />
      </div>
      <div className={`screen-panorama-layer ${current === 'moral' ? 'is-current' : ''}`} aria-hidden={current !== 'moral'} inert={current !== 'moral'}>
        <MoralPanorama {...display} active={visible && current === 'moral'} backgroundActive={visible && current === 'moral'} />
      </div>
    </div>
  </PanoramaNavigationContext.Provider>;
}
