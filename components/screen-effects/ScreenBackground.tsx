import React, { useEffect, useState } from 'react';
import GhostFibers from './ghost-fibers/GhostFibers';
import './screenBackground.css';

export type ScreenBackgroundMode = 'subtle' | 'particles';

const reducedMotionQuery = '(prefers-reduced-motion: reduce)';

export function ScreenBackground({ mode, active }: { mode: ScreenBackgroundMode; active: boolean }) {
  const [reducedMotion, setReducedMotion] = useState(() => typeof window !== 'undefined' && Boolean(window.matchMedia?.(reducedMotionQuery).matches));
  useEffect(() => {
    const media = window.matchMedia?.(reducedMotionQuery);
    if (!media) return;
    const syncMotion = () => setReducedMotion(media.matches);
    syncMotion();
    media.addEventListener('change', syncMotion);
    return () => media.removeEventListener('change', syncMotion);
  }, []);

  const showParticles = mode === 'particles' && active && !reducedMotion;
  return <div className="screen-background" aria-hidden="true">
    {showParticles ? <GhostFibers glowColor="#ff791a" lineColor="#ffd08a" secondaryColor="#c04b35" gradient="along" fiberStyle="dots"
      speed={.18} flow={.12} scale={1.15} rotation={-16} rollSpeed={.08} layers={3} threads={84} density={.85}
      thickness={1.15} spread={1.4} volume={.9} waves={1.1} twist={1.2} depthOfField={.85} brightness={2.2} glow={2}
      particles={1.8} sparkle={.7} grain={.015} vignette={.3} mouseInteraction={false} hoverEffect="none" pulseOnClick={false}
      intro={false} dpr={.75} /> : <span className="screen-background-still" />}
  </div>;
}
