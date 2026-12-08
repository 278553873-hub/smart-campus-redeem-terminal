import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Moon, Play, Sparkles, Sun } from 'lucide-react';
import {
  buildGrowthRadianceModel,
  type GrowthRadianceDimensionInput,
  type GrowthRadianceRay,
} from '../domain/growthRadianceChart';
import {
  createGrowthRadianceWebGL2Engine,
  type GrowthRadianceVisualTheme,
  type GrowthRadianceWebGL2Controller,
  type RadianceWebGL2RaySpec,
  type RadianceWebGL2State,
} from './growth-radiance/growthRadianceWebGL2';

export interface GrowthRadianceChartProps {
  dimensions: readonly GrowthRadianceDimensionInput[];
  startDimensions?: readonly GrowthRadianceDimensionInput[];
  studentName?: string;
  /** 手机端开启实时 WebGL2 光学光瀑与交互；A4 打印版保持高精度静态矢量呈现 */
  interactive?: boolean;
  /** 默认视觉方案：cosmic（方案A 深穹光瀑）或 morning（方案B 晨曦浅底） */
  defaultVisualTheme?: GrowthRadianceVisualTheme;
}

const STAGE_SIZE = 320;
const HALF_STAGE = STAGE_SIZE / 2;
const CX = HALF_STAGE;
const CY = HALF_STAGE;
const SUN_R = 22;
const CORONA_MIN_R = 66;
const CORONA_MAX_R = 114;
const LABEL_RADIUS_PCT = 43.2;

const mapRatioToRadius = (ratio: number) =>
  CORONA_MIN_R + ((ratio - 0.48) / (1 - 0.48)) * (CORONA_MAX_R - CORONA_MIN_R);

const mapStartRatioToRadius = (ray: GrowthRadianceRay) => {
  const endR = mapRatioToRadius(ray.endRatio);
  const startRatio = ray.startRatio ?? Math.max(0.32, ray.endRatio - 0.24);
  const growthGap = Math.max(0.12, ray.endRatio - startRatio);
  const visualDelta = Math.min(38, Math.max(18, growthGap * 110));
  return Math.max(SUN_R + 12, endR - visualDelta);
};

const sampleCoronaRadius = (
  theta: number,
  rays: readonly GrowthRadianceRay[],
  radiusGetter: (ray: GrowthRadianceRay) => number,
  valleyFloorFactor = 0.7,
): number => {
  if (rays.length === 0) return CORONA_MIN_R;
  const n = rays.length;
  const step = (Math.PI * 2) / n;
  let rel = (theta + Math.PI / 2) % (Math.PI * 2);
  if (rel < 0) rel += Math.PI * 2;

  const idx = Math.floor(rel / step) % n;
  const nextIdx = (idx + 1) % n;
  const t = (rel - idx * step) / step;

  const rA = radiusGetter(rays[idx]);
  const rB = radiusGetter(rays[nextIdx]);
  const interp = rA + (rB - rA) * (0.5 - 0.5 * Math.cos(t * Math.PI));
  const valleyDip = Math.sin(t * Math.PI);
  const harmonicScale = 1 - (1 - valleyFloorFactor) * Math.pow(valleyDip, 1.45);
  return interp * harmonicScale;
};

const buildSmoothCoronaPath = (
  rays: readonly GrowthRadianceRay[],
  radiusGetter: (ray: GrowthRadianceRay) => number,
  valleyFloorFactor: number,
  samples = 96,
): string => {
  if (rays.length === 0) return '';
  const parts: string[] = [];
  for (let i = 0; i < samples; i += 1) {
    const theta = (Math.PI * 2 * i) / samples - Math.PI / 2;
    const r = sampleCoronaRadius(theta, rays, radiusGetter, valleyFloorFactor);
    const x = CX + r * Math.cos(theta);
    const y = CY + r * Math.sin(theta);
    parts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`);
  }
  return `${parts.join(' ')} Z`;
};

const buildFourPointStar = (cx: number, cy: number, outerR: number, innerR: number): string => {
  const pts: string[] = [];
  for (let i = 0; i < 8; i += 1) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (Math.PI / 4) * i - Math.PI / 2;
    pts.push(`${i === 0 ? 'M' : 'L'} ${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`);
  }
  return `${pts.join(' ')} Z`;
};

const createSeededRandom = (seed: number) => {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
};

/**
 * 成长光芒图（Lightfall 灵感 · 原生 WebGL2 双主题光瀑版）：
 * - 支持「方案 A · 深穹光瀑」与「方案 B · 晨曦浅底」实时无损切换对比；
 * - 完整融入 Lightfall 的放射丝绸光瀑通道、入场高速减速、光学水晶透镜与长按光瀑跃迁交互；
 * - 期初轮廓内呈静谧晴空蓝微流，跨过期初环向外瞬间加速绽放为炽热晨光暖金光瀑。
 */
const GrowthRadianceChart: React.FC<GrowthRadianceChartProps> = ({
  dimensions,
  startDimensions,
  interactive = true,
  defaultVisualTheme = 'cosmic',
}) => {
  const uid = useId().replace(/:/g, '');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GrowthRadianceWebGL2Controller | null>(null);
  const [webglActive, setWebglActive] = useState(false);
  const [visualTheme, setVisualTheme] = useState<GrowthRadianceVisualTheme>(defaultVisualTheme);
  const [showStartAura, setShowStartAura] = useState(true);
  const [isReplaying, setIsReplaying] = useState(false);
  const [selectedLabel, setSelectedLabel] = useState<string | null>(null);

  const isMorning = visualTheme === 'morning';

  const model = useMemo(
    () => buildGrowthRadianceModel(dimensions, startDimensions),
    [dimensions, startDimensions],
  );

  const hasStartData = model.rays.some(ray => ray.startRatio !== null);
  const activeRay = selectedLabel
    ? model.rays.find(ray => ray.label === selectedLabel) ?? null
    : null;
  const selectedIndex = selectedLabel
    ? model.rays.findIndex(ray => ray.label === selectedLabel)
    : -1;

  const webglState = useMemo<RadianceWebGL2State>(() => {
    const rays: RadianceWebGL2RaySpec[] = model.rays.map(ray => ({
      angle: ray.angle,
      endRadiusNorm: mapRatioToRadius(ray.endRatio) / HALF_STAGE,
      startRadiusNorm: mapStartRatioToRadius(ray) / HALF_STAGE,
      isCore: ray.isCoreHighlight,
    }));
    return {
      rays,
      hasStartData,
      showStartAura,
      selectedIndex,
      theme: visualTheme,
    };
  }, [hasStartData, model.rays, selectedIndex, showStartAura, visualTheme]);

  const latestWebglStateRef = useRef(webglState);
  latestWebglStateRef.current = webglState;

  useEffect(() => {
    if (!interactive || typeof window === 'undefined') {
      setWebglActive(false);
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;

    const controller = createGrowthRadianceWebGL2Engine(canvas, latestWebglStateRef.current);
    engineRef.current = controller;
    setWebglActive(Boolean(controller));

    return () => {
      controller?.destroy();
      engineRef.current = null;
      setWebglActive(false);
    };
  }, [interactive]);

  useEffect(() => {
    engineRef.current?.updateState(webglState);
  }, [webglState]);

  const staticCoronaPaths = useMemo(() => {
    const outerGlow = buildSmoothCoronaPath(
      model.rays,
      ray => mapRatioToRadius(ray.endRatio) * 1.08,
      0.74,
    );
    const mainBody = buildSmoothCoronaPath(
      model.rays,
      ray => mapRatioToRadius(ray.endRatio),
      0.7,
    );
    const innerHot = buildSmoothCoronaPath(
      model.rays,
      ray => mapRatioToRadius(ray.endRatio) * 0.72,
      0.78,
    );
    const startRing = hasStartData
      ? buildSmoothCoronaPath(
          model.rays,
          ray => mapStartRatioToRadius(ray),
          0.85,
        )
      : '';
    return { outerGlow, mainBody, innerHot, startRing };
  }, [hasStartData, model.rays]);

  const staticStardust = useMemo(() => {
    const rand = createSeededRandom(20261208 + model.rays.length * 97);
    const dots: Array<{ x: number; y: number; r: number; opacity: number; star?: boolean }> = [];
    model.rays.forEach(ray => {
      const rEnd = mapRatioToRadius(ray.endRatio);
      const count = ray.isCoreHighlight ? 14 : 9;
      for (let i = 0; i < count; i += 1) {
        const dist = SUN_R + 10 + rand() * (rEnd - SUN_R + 4);
        const spread = (rand() - 0.5) * (ray.isCoreHighlight ? 0.52 : 0.4);
        const a = ray.angle + spread;
        dots.push({
          x: CX + dist * Math.cos(a),
          y: CY + dist * Math.sin(a),
          r: 0.9 + rand() * 1.6,
          opacity: 0.35 + rand() * 0.55,
          star: i === 0 && ray.isCoreHighlight,
        });
      }
    });
    for (let i = 0; i < 28; i += 1) {
      const a = rand() * Math.PI * 2;
      const dist = SUN_R + 16 + rand() * 94;
      dots.push({
        x: CX + dist * Math.cos(a),
        y: CY + dist * Math.sin(a),
        r: 0.7 + rand() * 1.2,
        opacity: 0.22 + rand() * 0.45,
      });
    }
    return dots;
  }, [model.rays]);

  const handleToggleRay = (label: string) => {
    if (!interactive) return;
    setSelectedLabel(prev => (prev === label ? null : label));
  };

  const handleReplayGrowth = () => {
    if (!interactive || !hasStartData) return;
    setShowStartAura(true);
    setSelectedLabel(null);
    if (!engineRef.current) return;
    setIsReplaying(true);
    engineRef.current.triggerReplay(() => {
      setIsReplaying(false);
    });
  };

  return (
    <div
      className="tm-sr-radiance"
      data-growth-radiance-chart=""
      data-renderer={webglActive ? 'webgl2' : 'svg'}
      data-visual-theme={visualTheme}
    >
      {/* 方案对比分段切换（仅交互演示态显示，打印自动隐藏） */}
      {interactive && (
        <div className="tm-sr-radiance__theme-bar" role="tablist" aria-label="光芒图视觉方案对比">
          <button
            type="button"
            role="tab"
            aria-selected={!isMorning}
            onClick={() => setVisualTheme('cosmic')}
            className={`tm-sr-radiance__theme-pill ${!isMorning ? 'tm-sr-radiance__theme-pill--active' : ''}`.trim()}
          >
            <Moon className="h-3 w-3" aria-hidden="true" />
            <span>方案A · 深穹光瀑</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isMorning}
            onClick={() => setVisualTheme('morning')}
            className={`tm-sr-radiance__theme-pill ${isMorning ? 'tm-sr-radiance__theme-pill--active' : ''}`.trim()}
          >
            <Sun className="h-3 w-3" aria-hidden="true" />
            <span>方案B · 晨曦浅底</span>
          </button>
        </div>
      )}

      {/* WebGL2 光芒舞台 */}
      <div
        className={`tm-sr-radiance__stage ${interactive ? 'tm-sr-radiance__stage--live' : 'tm-sr-radiance__stage--print'} ${isMorning ? 'tm-sr-radiance__stage--morning' : 'tm-sr-radiance__stage--cosmic'}`.trim()}
        role="img"
        aria-label={`成长光芒图：${model.summaryText}`}
      >
        {/* 高精静态矢量层：保障 A4 打印、服务端冒烟、首帧 0ms 呈现及非 WebGL2 兜底 */}
        <svg
          viewBox={`0 0 ${STAGE_SIZE} ${STAGE_SIZE}`}
          className="tm-sr-radiance__fallback-svg"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id={`${uid}-bg`} cx="50%" cy="50%" r="54%">
              {isMorning ? (
                <>
                  <stop offset="0%" stopColor="#FFFDF2" />
                  <stop offset="56%" stopColor="#FFFDF8" />
                  <stop offset="100%" stopColor="#FFFFFF" />
                </>
              ) : (
                <>
                  <stop offset="0%" stopColor="#4F3009" />
                  <stop offset="40%" stopColor="#331F09" />
                  <stop offset="76%" stopColor="#21160E" />
                  <stop offset="100%" stopColor="#18110C" />
                </>
              )}
            </radialGradient>
            <radialGradient id={`${uid}-corona-outer`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={isMorning ? '#FFD84D' : '#FFDE6A'} stopOpacity={isMorning ? '0.46' : '0.62'} />
              <stop offset="56%" stopColor={isMorning ? '#FFB319' : '#FFAE12'} stopOpacity={isMorning ? '0.24' : '0.28'} />
              <stop offset="100%" stopColor="#FF9500" stopOpacity="0.02" />
            </radialGradient>
            <radialGradient id={`${uid}-corona-main`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={isMorning ? '#FFE270' : '#FFF8D2'} stopOpacity={isMorning ? '0.78' : '0.88'} />
              <stop offset="52%" stopColor={isMorning ? '#FFA800' : '#FFCE26'} stopOpacity={isMorning ? '0.48' : '0.54'} />
              <stop offset="100%" stopColor={isMorning ? '#F58200' : '#F5A600'} stopOpacity="0.12" />
            </radialGradient>
            <radialGradient id={`${uid}-sun`} cx="38%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="40%" stopColor="#FFF9D6" />
              <stop offset="78%" stopColor="#FFD43B" />
              <stop offset="100%" stopColor="#F59E00" />
            </radialGradient>
          </defs>

          <rect x="0" y="0" width={STAGE_SIZE} height={STAGE_SIZE} fill={`url(#${uid}-bg)`} />
          <path d={staticCoronaPaths.outerGlow} fill={`url(#${uid}-corona-outer)`} />
          <path d={staticCoronaPaths.mainBody} fill={`url(#${uid}-corona-main)`} />
          <path d={staticCoronaPaths.innerHot} fill={isMorning ? '#FFE88A' : '#FFF7CC'} opacity="0.34" />

          {model.rays.map(ray => {
            const rEnd = mapRatioToRadius(ray.endRatio);
            const pEnd = { x: CX + rEnd * Math.cos(ray.angle), y: CY + rEnd * Math.sin(ray.angle) };
            return (
              <g key={`static-ray-${ray.label}`}>
                <line
                  x1={CX}
                  y1={CY}
                  x2={pEnd.x}
                  y2={pEnd.y}
                  stroke={isMorning
                    ? (ray.isCoreHighlight ? '#E67E00' : '#F5A600')
                    : (ray.isCoreHighlight ? '#FFF7CC' : '#FFE066')}
                  strokeWidth={ray.isCoreHighlight ? '3.4' : '2.1'}
                  strokeLinecap="round"
                  opacity={ray.isCoreHighlight ? '0.9' : '0.68'}
                />
                {ray.isCoreHighlight ? (
                  <path
                    d={buildFourPointStar(pEnd.x, pEnd.y, 6.4, 1.9)}
                    fill={isMorning ? '#EA7600' : '#FFFDF2'}
                  />
                ) : (
                  <circle cx={pEnd.x} cy={pEnd.y} r="2.6" fill={isMorning ? '#F59E00' : '#FFF7CC'} />
                )}
              </g>
            );
          })}

          {hasStartData && showStartAura && staticCoronaPaths.startRing && (
            <g>
              <path
                d={staticCoronaPaths.startRing}
                fill={isMorning ? 'rgba(14, 165, 233, 0.14)' : 'rgba(24, 62, 108, 0.28)'}
                stroke={isMorning ? 'rgba(14, 165, 233, 0.24)' : 'rgba(56, 189, 248, 0.36)'}
                strokeWidth="4.5"
              />
              <path
                d={staticCoronaPaths.startRing}
                fill="none"
                stroke={isMorning ? '#0EA5E9' : '#93E2FF'}
                strokeWidth="1.6"
                strokeDasharray="5 4"
              />
              {model.rays.map(ray => {
                const rStart = mapStartRatioToRadius(ray);
                const sx = CX + rStart * Math.cos(ray.angle);
                const sy = CY + rStart * Math.sin(ray.angle);
                return (
                  <circle
                    key={`static-start-${ray.label}`}
                    cx={sx}
                    cy={sy}
                    r="3.1"
                    fill="#F0FAFF"
                    stroke={isMorning ? '#0284C7' : '#38BDF8'}
                    strokeWidth="1.5"
                  />
                );
              })}
            </g>
          )}

          {staticStardust.map((dot, idx) =>
            dot.star ? (
              <path
                key={`sd-${idx}`}
                d={buildFourPointStar(dot.x, dot.y, dot.r * 2.2, dot.r * 0.7)}
                fill={isMorning ? '#EA7A00' : '#FFFBE6'}
                opacity={dot.opacity}
              />
            ) : (
              <circle
                key={`sd-${idx}`}
                cx={dot.x}
                cy={dot.y}
                r={dot.r}
                fill={isMorning ? '#F59E0B' : '#FFE89E'}
                opacity={dot.opacity * (isMorning ? 0.72 : 1)}
              />
            ),
          )}

          <circle cx={CX} cy={CY} r={SUN_R + 12} fill="#FFCE26" opacity="0.28" />
          <circle cx={CX} cy={CY} r={SUN_R} fill={`url(#${uid}-sun)`} />
        </svg>

        {/* 手机端原生 WebGL2 实时着色器与 GPU 粒子画布（支持滑动折射与长按光瀑跃迁） */}
        {interactive && (
          <canvas
            ref={canvasRef}
            className="tm-sr-radiance__live-canvas"
            style={webglActive ? undefined : { opacity: 0 }}
            aria-hidden="true"
          />
        )}

        {/* 外圈悬浮维度光标（高清排版，零裁切，轻点可聚焦该束光芒） */}
        <div className="tm-sr-radiance__labels">
          {model.rays.map(ray => {
            const leftPct = 50 + LABEL_RADIUS_PCT * Math.cos(ray.angle);
            const topPct = 50 + LABEL_RADIUS_PCT * Math.sin(ray.angle);
            const isSelected = selectedLabel === ray.label;
            const isDimmed = Boolean(selectedLabel && !isSelected);
            const Tag = interactive ? 'button' : 'span';

            return (
              <Tag
                key={ray.label}
                {...(interactive
                  ? {
                      type: 'button' as const,
                      onClick: () => handleToggleRay(ray.label),
                      'aria-pressed': isSelected,
                    }
                  : {})}
                className={`tm-sr-radiance__chip ${isMorning ? 'tm-sr-radiance__chip--morning' : ''} ${ray.isCoreHighlight ? 'tm-sr-radiance__chip--core' : ''} ${isSelected ? 'tm-sr-radiance__chip--selected' : ''} ${isDimmed ? 'tm-sr-radiance__chip--dimmed' : ''}`.trim()}
                style={{
                  left: `${leftPct.toFixed(2)}%`,
                  top: `${topPct.toFixed(2)}%`,
                }}
              >
                {ray.isCoreHighlight && (
                  <span className="tm-sr-radiance__chip-star" aria-hidden="true">✦</span>
                )}
                <span>{ray.label}</span>
              </Tag>
            );
          })}
        </div>
      </div>

      {/* 极简轻图例 + 一键成长过程回放 */}
      <div className="tm-sr-radiance__legend">
        <span className="tm-sr-radiance__legend-item">
          <span className="tm-sr-radiance__legend-swatch tm-sr-radiance__legend-swatch--end" aria-hidden="true" />
          <span>期末绽放</span>
        </span>
        {hasStartData && (
          interactive ? (
            <>
              <button
                type="button"
                onClick={() => setShowStartAura(prev => !prev)}
                aria-pressed={showStartAura}
                className={`tm-sr-radiance__legend-btn ${showStartAura ? '' : 'tm-sr-radiance__legend-btn--muted'}`.trim()}
              >
                <span className="tm-sr-radiance__legend-swatch tm-sr-radiance__legend-swatch--ring" aria-hidden="true" />
                <span>期初微光</span>
              </button>
              <button
                type="button"
                onClick={handleReplayGrowth}
                className={`tm-sr-radiance__replay-btn ${isReplaying ? 'tm-sr-radiance__replay-btn--active' : ''}`.trim()}
              >
                <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                <span>{isReplaying ? '绽放中' : '看成长'}</span>
              </button>
            </>
          ) : (
            <span className="tm-sr-radiance__legend-item">
              <span className="tm-sr-radiance__legend-swatch tm-sr-radiance__legend-swatch--ring" aria-hidden="true" />
              <span>期初微光</span>
            </span>
          )
        )}
      </div>

      {interactive && (
        <p className="tm-sr-radiance__gesture-hint">滑动可折射光丝 · 长按太阳可加速流光</p>
      )}

      {/* 正向光芒小结微语 */}
      <div className="tm-sr-radiance__summary" aria-live="polite">
        <Sparkles className="tm-sr-radiance__summary-icon" aria-hidden="true" />
        <p className="tm-sr-radiance__summary-text">
          {activeRay ? activeRay.note : model.summaryText}
        </p>
        {interactive && activeRay && (
          <button
            type="button"
            onClick={() => setSelectedLabel(null)}
            className="tm-sr-radiance__summary-reset"
          >
            全部
          </button>
        )}
      </div>
    </div>
  );
};

export default GrowthRadianceChart;
