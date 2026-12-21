import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  buildGrowthRadianceModel,
  classifyGrowthNebulaVisualTier,
  GROWTH_NEBULA_RADIAL_REF_RADIUS,
  GROWTH_NEBULA_TIER_LADDER,
  resolveGrowthSolarBeamSpec,
  type GrowthNebulaVisualTier,
  type GrowthRadianceDimensionInput,
  type GrowthRadianceRay,
} from '../domain/growthRadianceChart';
import {
  createGrowthNebulaWebGL2Engine,
  type GrowthNebulaArmShape,
  type GrowthNebulaArmSpec,
  type GrowthNebulaBackdrop,
  type GrowthNebulaProjectedTip,
  type GrowthNebulaState,
  type GrowthNebulaWebGL2Controller,
} from './growth-nebula/growthNebulaWebGL2';

export interface GrowthRadianceChartProps {
  dimensions: readonly GrowthRadianceDimensionInput[];
  startDimensions?: readonly GrowthRadianceDimensionInput[];
  studentName?: string;
  /** 卡片主标题（默认「成长星云」） */
  title?: string;
  /** 手机端开启实时 WebGL2 3D 星云与复合手势；A4 打印版保持高精度静态矢量呈现 */
  interactive?: boolean;
  /** 画布背景风格：黑色（默认）或白色 */
  backdrop?: GrowthNebulaBackdrop;
  /** 维度线条形态：弯曲螺旋（默认）或垂直放射 */
  armShape?: GrowthNebulaArmShape;
}

type NebulaPeriod = 'end' | 'start';

const SVG_W = 360;
const SVG_H = 368;
const INITIAL_TILT = 0.24;
const INITIAL_SPIN = -0.22;
const ROLL = -0.06;
const ROLL_X = Math.cos(ROLL);
const ROLL_Y = Math.sin(ROLL);

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const createSeededRandom = (seed: number) => {
  let state = seed >>> 0 || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
};

/** 静态 SVG 同源 3D 银河投影，与 WebGL2 着色器保持高占比与四维差异完全一致 */
const projectStaticPoint = (x: number, y: number, z: number) => {
  const camCos = Math.cos(INITIAL_SPIN);
  const camSin = Math.sin(INITIAL_SPIN);
  const tiltCos = Math.cos(INITIAL_TILT);
  const tiltSin = Math.sin(INITIAL_TILT);
  const radius = Math.min(SVG_W * 0.60, (SVG_H * 0.54) / Math.max(0.54, tiltCos + tiltSin * 0.08));
  const centerX = SVG_W * 0.5;
  const centerY = SVG_H * 0.53;

  const turnedX = x * camCos - y * camSin;
  const turnedY = x * camSin + y * camCos;
  const vertical = turnedY * tiltCos - z * tiltSin;
  const depth = turnedY * tiltSin + z * tiltCos;
  const zoom = 1 / (1 - depth * 0.28);
  const scale = radius * zoom;
  return {
    x: centerX + (turnedX * ROLL_X - vertical * ROLL_Y) * scale,
    y: centerY + (turnedX * ROLL_Y + vertical * ROLL_X) * scale,
    zoom,
    radius,
  };
};

const sampleStaticArmPoint = (
  armAngle: number,
  armCount: number,
  weight: number,
  phase: number,
  scatter: number,
  elevation: number,
  armShape: GrowthNebulaArmShape,
) => {
  const w = clamp(weight, 0, 1);
  const isRadial = armShape === 'radial';
  const armReach = 0.6 + (1.1 - 0.6) * Math.pow(w, 0.95);
  const armWidth = 0.28 + (1.72 - 0.28) * Math.pow(w, 1.15);

  if (isRadial) {
    const solarSpec = resolveGrowthSolarBeamSpec(w, armCount);
    const innerWorld = solarSpec.innerWidthPx / GROWTH_NEBULA_RADIAL_REF_RADIUS;
    const outerWorld = solarSpec.outerWidthPx / GROWTH_NEBULA_RADIAL_REF_RADIUS;
    const lineRadius = 0.10 + 1.02 * solarSpec.reachRatio * phase;
    const dirX = Math.cos(armAngle);
    const dirY = Math.sin(armAngle);
    const orthoX = -dirY;
    const orthoY = dirX;
    const trapWidth = innerWorld * 0.84 + (outerWorld - innerWorld * 0.84) * phase;
    const halfWidth = trapWidth * 0.54;
    return {
      ...projectStaticPoint(
        dirX * lineRadius + orthoX * scatter * halfWidth,
        dirY * lineRadius + orthoY * scatter * halfWidth,
        elevation * Math.min(0.08, trapWidth * 0.2),
      ),
      armWidth,
      weight: w,
    };
  }

  const armTwist = 2.45 + (3.38 - 2.45) * w;
  const radius = 0.14 + 0.83 * armReach * Math.pow(phase, 0.84);
  const lane = Math.pow(Math.max(0, Math.sin(Math.PI * phase)), 0.52);
  const angle = armAngle - (1 - Math.pow(phase, 0.72)) * armTwist;
  const thickness = Math.min(1, 7.6 / Math.max(1, armCount)) * armWidth;
  const distance = radius + 0.145 * scatter * lane * thickness;
  const ripple = angle + 0.25 * scatter * lane * thickness;
  return {
    ...projectStaticPoint(
      Math.cos(ripple) * distance,
      Math.sin(ripple) * distance,
      elevation * 0.095 * lane * armWidth,
    ),
    armWidth,
    weight: w,
  };
};

const renderTierGlyph = (tier: GrowthNebulaVisualTier) => {
  if (tier === 'gathering') {
    return (
      <svg viewBox="0 0 12 12" className="tm-sr-nebula__tier-glyph tm-sr-nebula__tier-glyph--gathering" aria-hidden="true">
        <circle cx="6" cy="6" r="2.2" fill="currentColor" />
      </svg>
    );
  }
  if (tier === 'steady') {
    return (
      <svg viewBox="0 0 12 12" className="tm-sr-nebula__tier-glyph tm-sr-nebula__tier-glyph--steady" aria-hidden="true">
        <circle cx="6" cy="6" r="4.2" fill="currentColor" fillOpacity="0.22" />
        <circle cx="6" cy="6" r="2.6" fill="currentColor" />
      </svg>
    );
  }
  if (tier === 'rich') {
    return (
      <svg viewBox="0 0 12 12" className="tm-sr-nebula__tier-glyph tm-sr-nebula__tier-glyph--rich" aria-hidden="true">
        <path
          d="M6 1.1L7.35 4.65L10.9 6L7.35 7.35L6 10.9L4.65 7.35L1.1 6L4.65 4.65Z"
          fill="currentColor"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 12 12" className="tm-sr-nebula__tier-glyph tm-sr-nebula__tier-glyph--core" aria-hidden="true">
      <circle cx="6" cy="6" r="5.1" fill="currentColor" fillOpacity="0.18" />
      <path
        d="M6 0.8L7.25 4.35L10.5 2.7L8.4 5.75L11.2 7.2L7.7 7.65L8.3 11L6 8.35L3.7 11L4.3 7.65L0.8 7.2L3.6 5.75L1.5 2.7L4.75 4.35Z"
        fill="currentColor"
      />
      <circle cx="6" cy="6" r="1.5" fill="#FFFDF2" />
    </svg>
  );
};

/**
 * 成长星云（整张深空沉浸卡片 · 原生 WebGL2 3D 螺旋星系版）：
 * - 直接作为独立深空艺术卡片融入报告流，最大化星云主体视觉占比；
 * - 操作指引收纳进标题旁极轻的「?」点击浮层，卡面零常驻说明噪音、零 AI 风格图标/emoji；
 * - 未放大时点击具体维度丝滑推近至 1.34× 聚焦，已放大时尊重当前倍率仅优雅转正。
 */
const GrowthRadianceChart: React.FC<GrowthRadianceChartProps> = ({
  dimensions,
  startDimensions,
  title,
  interactive = true,
  backdrop = 'dark',
  armShape = 'spiral',
}) => {
  const uid = useId().replace(/:/g, '');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GrowthNebulaWebGL2Controller | null>(null);
  const solarLabelRefs = useRef<Array<HTMLSpanElement | null>>([]);

  const [webglActive, setWebglActive] = useState(false);
  const [selectedLabel, setSelectedLabel] = useState<string | null>(null);
  const [period, setPeriod] = useState<NebulaPeriod>('end');
  const [viewDirty, setViewDirty] = useState(false);
  const [isFreeOrbit, setIsFreeOrbit] = useState(false);
  const [showTierGuide, setShowTierGuide] = useState(false);

  const isSolar = armShape === 'radial';
  const resolvedTitle = title ?? (isSolar ? '太阳光谱图' : '成长星云');

  const model = useMemo(
    () => buildGrowthRadianceModel(dimensions, startDimensions, { visualStyle: isSolar ? 'solar' : 'nebula' }),
    [dimensions, isSolar, startDimensions],
  );

  const hasStartData = model.rays.some(ray => ray.startRatio !== null);
  const activeIndex = selectedLabel
    ? model.rays.findIndex(ray => ray.label === selectedLabel)
    : -1;
  const activeRay: GrowthRadianceRay | null = activeIndex >= 0 ? model.rays[activeIndex] : null;
  const activeTier: GrowthNebulaVisualTier | null = activeRay
    ? (period === 'start' && hasStartData && activeRay.startWeight !== null
        ? classifyGrowthNebulaVisualTier(activeRay.startWeight)
        : activeRay.visualTier)
    : null;

  const isLightBg = backdrop === 'light';

  const nebulaState = useMemo<GrowthNebulaState>(() => {
    const arms: GrowthNebulaArmSpec[] = model.rays.map(ray => {
      const targetWeight = ray.displayWeight;
      const startW = ray.startDisplayWeight ?? Math.max(0.06, targetWeight - 0.32);
      return {
        angle: ray.angle,
        level: period === 'start' && hasStartData ? startW : targetWeight,
        startLevel: startW,
        colorRgb: ray.colorRgb,
      };
    });
    return {
      arms,
      activeIndex,
      backdrop,
      armShape,
    };
  }, [activeIndex, armShape, backdrop, hasStartData, model.rays, period]);

  const latestStateRef = useRef(nebulaState);
  latestStateRef.current = nebulaState;

  const handleCanvasTap = useCallback(() => {
    setSelectedLabel(prev => (prev ? null : prev));
  }, []);

  const handleProjectArmTips = useCallback((tips: readonly GrowthNebulaProjectedTip[]) => {
    for (let i = 0; i < tips.length; i += 1) {
      const node = solarLabelRefs.current[i];
      if (!node) continue;
      const tip = tips[i];
      node.style.transform = `translate3d(${tip.x.toFixed(1)}px, ${tip.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
      const clampedOpacity = clamp(tip.emphasis, 0.14, 1);
      node.style.opacity = clampedOpacity.toFixed(3);
    }
  }, []);

  useEffect(() => {
    if (!interactive || typeof window === 'undefined') {
      setWebglActive(false);
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;

    const controller = createGrowthNebulaWebGL2Engine(canvas, latestStateRef.current, {
      onViewDirtyChange: setViewDirty,
      onFreeOrbitChange: setIsFreeOrbit,
      onCanvasTap: handleCanvasTap,
      onProjectArmTips: handleProjectArmTips,
    });
    engineRef.current = controller;
    setWebglActive(Boolean(controller));

    return () => {
      controller?.destroy();
      engineRef.current = null;
      setWebglActive(false);
    };
  }, [handleCanvasTap, handleProjectArmTips, interactive]);

  useEffect(() => {
    engineRef.current?.updateState(nebulaState);
  }, [nebulaState]);

  const handleHoldStartDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    setPeriod('start');
  };

  const handleHoldStartRelease = () => {
    setPeriod('end');
  };

  const handleHoldKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    if (event.repeat) return;
    event.preventDefault();
    setPeriod('start');
  };

  const handleHoldKeyUp = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    setPeriod('end');
  };

  // 静态高精度 3D 星云矢量数据（供 A4 打印、SSR 冒烟与首帧 0ms 呈现）
  const staticNebula = useMemo(() => {
    const armCount = model.rays.length;
    const solarBeams: Array<{
      key: string;
      points: string;
      gradId: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      opacity: number;
      tipX: number;
      tipY: number;
      label: string;
      labelOpacity: number;
    }> = [];
    const hazeNodes: Array<{
      key: string;
      x: number;
      y: number;
      r: number;
      opacity: number;
      gradId: string;
    }> = [];
    const dustNodes: Array<{
      key: string;
      x: number;
      y: number;
      r: number;
      color: string;
      opacity: number;
    }> = [];

    model.rays.forEach((ray, armIdx) => {
      const w = period === 'start' && hasStartData
        ? (ray.startDisplayWeight ?? Math.max(0.06, ray.displayWeight - 0.32))
        : ray.displayWeight;
      const emphasis = activeIndex < 0 ? 1 : (activeIndex === armIdx ? 1.24 : 0.14);
      const rgbStr = isSolar
        ? (isLightBg ? '#E59000' : '#FFD449')
        : `rgb(${ray.colorRgb[0]}, ${ray.colorRgb[1]}, ${ray.colorRgb[2]})`;

      if (isSolar) {
        const solarSpec = resolveGrowthSolarBeamSpec(w, armCount);
        const innerHalf = (solarSpec.innerWidthPx / GROWTH_NEBULA_RADIAL_REF_RADIUS) * 0.42;
        const outerHalf = (solarSpec.outerWidthPx / GROWTH_NEBULA_RADIAL_REF_RADIUS) * 0.56;
        const rStart = 0.06;
        const rEnd = rStart + 1.04 * solarSpec.reachRatio;
        const labelR = 0.44 + 0.2 * w;
        const dirX = Math.cos(ray.angle);
        const dirY = Math.sin(ray.angle);
        const orthoX = -dirY;
        const orthoY = dirX;
        const p1 = projectStaticPoint(dirX * rStart - orthoX * innerHalf, dirY * rStart - orthoY * innerHalf, 0);
        const p2 = projectStaticPoint(dirX * rStart + orthoX * innerHalf, dirY * rStart + orthoY * innerHalf, 0);
        const p3 = projectStaticPoint(dirX * rEnd + orthoX * outerHalf, dirY * rEnd + orthoY * outerHalf, 0);
        const p4 = projectStaticPoint(dirX * rEnd - orthoX * outerHalf, dirY * rEnd - orthoY * outerHalf, 0);
        const pStart = projectStaticPoint(dirX * rStart, dirY * rStart, 0);
        const pEnd = projectStaticPoint(dirX * rEnd, dirY * rEnd, 0);
        const pLabel = projectStaticPoint(dirX * labelR, dirY * labelR, 0);
        solarBeams.push({
          key: `beam-${armIdx}`,
          points: `${p1.x.toFixed(1)},${p1.y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)} ${p3.x.toFixed(1)},${p3.y.toFixed(1)} ${p4.x.toFixed(1)},${p4.y.toFixed(1)}`,
          gradId: `${uid}-solar-beam-${armIdx}`,
          x1: pStart.x,
          y1: pStart.y,
          x2: pEnd.x,
          y2: pEnd.y,
          opacity: Math.min(0.96, (0.66 + 0.34 * w) * emphasis * (isLightBg ? 0.84 : 0.94)),
          tipX: clamp(pLabel.x, 24, SVG_W - 24),
          tipY: clamp(pLabel.y, 50, SVG_H - 16),
          label: ray.label,
          labelOpacity: clamp(emphasis, 0.22, 0.96),
        });
      } else {
        for (let sample = 3; sample <= 24; sample += 2) {
          const phase = sample / 27;
          const pt = sampleStaticArmPoint(ray.angle, armCount, w, phase, 0, 0, armShape);
          const fade = Math.sin(Math.PI * phase);
          const densityBoost = 0.16 + (1.24 - 0.16) * Math.pow(pt.weight, 1.28);
          const radius = pt.radius * (0.075 + fade * 0.135) * pt.armWidth * pt.zoom;
          const opacity = Math.min(0.68, densityBoost * emphasis * fade * (isLightBg ? 0.48 : 0.62));
          hazeNodes.push({
            key: `h-${armIdx}-${sample}`,
            x: pt.x,
            y: pt.y,
            r: radius,
            opacity,
            gradId: `${uid}-arm-${armIdx}`,
          });
        }
      }

      const rand = createSeededRandom(9301 + armIdx * 1177);
      const bell = () => (rand() + rand() + rand() - 1.5) / 1.5;
      const total = Math.round(108 * Math.min(1, 6 / Math.max(1, armCount)));
      const visibleCount = Math.max(10, Math.round(total * (0.12 + 0.88 * Math.pow(w, 1.18))));

      for (let i = 0; i < visibleCount; i += 1) {
        const phase = rand();
        const spread = bell();
        const elevation = bell();
        const size = 0.56 + Math.pow(rand(), 2.2) * 1.44;
        const sparkle = rand();
        const dotStrength = 0.26 + rand() * 0.72;
        const pt = sampleStaticArmPoint(ray.angle, armCount, w, phase, spread, elevation, armShape);
        const fade = isSolar
          ? Math.min(1, phase / 0.08) * Math.pow(Math.max(0, 1 - Math.max(0, (phase - 0.3) / 0.7)), 1.15)
          : Math.pow(Math.max(0, Math.sin(Math.PI * phase)), 0.48);
        const brightness = (0.32 + (1.18 - 0.32) * Math.pow(w, 1.12)) * emphasis;
        const alpha = Math.min(1, brightness * dotStrength * fade * (0.68 + 0.29 * pt.zoom));
        const starCutoff = 0.992 - (0.992 - 0.93) * w;
        dustNodes.push({
          key: `d-${armIdx}-${i}`,
          x: pt.x,
          y: pt.y,
          r: sparkle > starCutoff ? size * 1.48 : size * 0.76 * pt.zoom,
          color: sparkle > starCutoff && !isLightBg ? '#FFF9EF' : rgbStr,
          opacity: alpha,
        });
      }
    });

    const coreCenter = projectStaticPoint(0, 0, 0);
    return { solarBeams, hazeNodes, dustNodes, coreCenter };
  }, [activeIndex, armShape, hasStartData, isLightBg, isSolar, model.rays, period, uid]);

  const handleToggleDimension = (label: string) => {
    if (!interactive) return;
    setSelectedLabel(prev => (prev === label ? null : label));
  };

  const handleResetView = () => {
    if (!interactive) return;
    setSelectedLabel(null);
    engineRef.current?.resetView();
    setViewDirty(false);
  };

  const showResetAction = interactive && (viewDirty || Boolean(selectedLabel));

  return (
    <section
      className={`tm-sr-nebula-card ${interactive ? 'tm-sr-nebula-card--live' : 'tm-sr-nebula-card--print'} ${isLightBg ? 'tm-sr-nebula-card--light' : ''} ${isSolar ? 'tm-sr-nebula-card--solar' : ''}`.trim()}
      data-growth-radiance-chart=""
      data-growth-nebula=""
      data-nebula-backdrop={backdrop}
      data-nebula-shape={armShape}
      data-renderer={webglActive ? 'webgl2' : 'svg'}
      aria-label={resolvedTitle}
    >
      {/* 1. 上半区完整深空/亮白画报视窗：铺满卡片顶部承接极简标题与对比钮，画布饱满大气 */}
      <div
        className={`tm-sr-nebula__stage ${interactive ? 'tm-sr-nebula__stage--live' : 'tm-sr-nebula__stage--print'}`.trim()}
        role="img"
        aria-label={
          isSolar
            ? `太阳光谱图。中央太阳代表学生，金色梯形光芒对应各育人维度。${model.summaryText}`
            : `成长星云。中央星核代表学生，彩色星臂对应各育人维度。${model.summaryText}`
        }
      >
        <svg
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          className="tm-sr-nebula__fallback-svg"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id={`${uid}-core-outer`} cx="50%" cy="50%" r="50%">
              {isLightBg ? (
                <>
                  <stop offset="0%" stopColor="#FFF7D6" stopOpacity="1" />
                  <stop offset="38%" stopColor="#FFCE26" stopOpacity="0.96" />
                  <stop offset="56%" stopColor="#F5A600" stopOpacity="0.48" />
                  <stop offset="100%" stopColor="#FFCE26" stopOpacity="0" />
                </>
              ) : isSolar ? (
                <>
                  <stop offset="0%" stopColor="#FFFDF2" stopOpacity="1" />
                  <stop offset="30%" stopColor="#FFD84D" stopOpacity="0.92" />
                  <stop offset="62%" stopColor="#F59E0B" stopOpacity="0.34" />
                  <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
                </>
              ) : (
                <>
                  <stop offset="0%" stopColor="#FFF9EF" stopOpacity="0.98" />
                  <stop offset="28%" stopColor="#FFDFB4" stopOpacity="0.78" />
                  <stop offset="60%" stopColor="#FFDFB4" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#FFDFB4" stopOpacity="0" />
                </>
              )}
            </radialGradient>
            {staticNebula.solarBeams.map(beam => (
              <linearGradient
                key={beam.gradId}
                id={beam.gradId}
                gradientUnits="userSpaceOnUse"
                x1={beam.x1}
                y1={beam.y1}
                x2={beam.x2}
                y2={beam.y2}
              >
                {isLightBg ? (
                  <>
                    <stop offset="0%" stopColor="#FFCE26" stopOpacity="0.88" />
                    <stop offset="52%" stopColor="#F5A600" stopOpacity="0.54" />
                    <stop offset="100%" stopColor="#E67E00" stopOpacity="0" />
                  </>
                ) : (
                  <>
                    <stop offset="0%" stopColor="#FFF6CC" stopOpacity="0.95" />
                    <stop offset="46%" stopColor="#FFCE26" stopOpacity="0.62" />
                    <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
                  </>
                )}
              </linearGradient>
            ))}
            {model.rays.map((ray, idx) => (
              <radialGradient key={`grad-${ray.label}`} id={`${uid}-arm-${idx}`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor={`rgb(${ray.colorRgb[0]},${ray.colorRgb[1]},${ray.colorRgb[2]})`} stopOpacity="0.46" />
                <stop offset="45%" stopColor={`rgb(${ray.colorRgb[0]},${ray.colorRgb[1]},${ray.colorRgb[2]})`} stopOpacity="0.16" />
                <stop offset="100%" stopColor={`rgb(${ray.colorRgb[0]},${ray.colorRgb[1]},${ray.colorRgb[2]})`} stopOpacity="0" />
              </radialGradient>
            ))}
          </defs>

          <rect x="0" y="0" width={SVG_W} height={SVG_H} fill={isLightBg ? '#FFFFFF' : '#04050A'} />

          {staticNebula.solarBeams.map(beam => (
            <polygon
              key={beam.key}
              points={beam.points}
              fill={`url(#${beam.gradId})`}
              opacity={beam.opacity.toFixed(3)}
            />
          ))}

          {staticNebula.hazeNodes.map(node => (
            <circle
              key={node.key}
              cx={node.x.toFixed(1)}
              cy={node.y.toFixed(1)}
              r={node.r.toFixed(1)}
              fill={`url(#${node.gradId})`}
              opacity={node.opacity.toFixed(3)}
            />
          ))}

          {staticNebula.dustNodes.map(dot => (
            <circle
              key={dot.key}
              cx={dot.x.toFixed(1)}
              cy={dot.y.toFixed(1)}
              r={dot.r.toFixed(2)}
              fill={dot.color}
              opacity={dot.opacity.toFixed(3)}
            />
          ))}

          <circle
            cx={staticNebula.coreCenter.x.toFixed(1)}
            cy={staticNebula.coreCenter.y.toFixed(1)}
            r={(staticNebula.coreCenter.radius * (isSolar ? 0.38 : 0.34)).toFixed(1)}
            fill={`url(#${uid}-core-outer)`}
          />

          {isSolar && (!interactive || !webglActive) && staticNebula.solarBeams.map(beam => (
            <text
              key={`lbl-${beam.key}`}
              x={beam.tipX.toFixed(1)}
              y={beam.tipY.toFixed(1)}
              textAnchor="middle"
              dominantBaseline="central"
              fill="#4A2B04"
              stroke={isLightBg ? 'rgba(255,250,230,0.92)' : 'rgba(255,222,102,0.88)'}
              strokeWidth="2.6"
              paintOrder="stroke"
              opacity={beam.labelOpacity.toFixed(2)}
              fontSize="11"
              fontWeight="700"
            >
              {beam.label}
            </text>
          ))}
        </svg>

        {interactive && (
          <canvas
            ref={canvasRef}
            tabIndex={0}
            className="tm-sr-nebula__live-canvas"
            style={webglActive ? undefined : { opacity: 0 }}
            aria-label={`${resolvedTitle}画布，可横滑旋转、按住调整角度或双指缩放`}
          />
        )}

        {/* 太阳光谱图模式下，各金黄梯形光芒外端的实时跟随维度标注（纯零重渲染直驱 DOM） */}
        {isSolar && interactive && webglActive && (
          <div className="tm-sr-nebula__solar-labels" aria-hidden="true">
            {model.rays.map((ray, idx) => (
              <span
                key={`solar-tip-${ray.label}`}
                ref={el => {
                  solarLabelRefs.current[idx] = el;
                }}
                className={`tm-sr-nebula__solar-label ${selectedLabel === ray.label ? 'tm-sr-nebula__solar-label--active' : ''}`.trim()}
              >
                {ray.label}
              </span>
            ))}
          </div>
        )}

        {/* 极简透明顶栏：直接落在深空/白底画报顶部，无割裂横条 */}
        <header className="tm-sr-nebula-card__header">
          <div className="tm-sr-nebula-card__title-group">
            <h3 className="tm-sr-nebula-card__title">{resolvedTitle}</h3>
          </div>
          {hasStartData && interactive && (
            <button
              type="button"
              onPointerDown={handleHoldStartDown}
              onPointerUp={handleHoldStartRelease}
              onPointerCancel={handleHoldStartRelease}
              onLostPointerCapture={handleHoldStartRelease}
              onKeyDown={handleHoldKeyDown}
              onKeyUp={handleHoldKeyUp}
              onContextMenu={event => event.preventDefault()}
              aria-pressed={period === 'start'}
              className={`tm-sr-nebula__hold-btn ${period === 'start' ? 'tm-sr-nebula__hold-btn--active' : ''}`.trim()}
            >
              对比学期开始
            </button>
          )}
        </header>

        {interactive && isFreeOrbit && (
          <span className="tm-sr-nebula__badge" aria-live="polite">
            自由视角
          </span>
        )}

        {/* 统一重置按钮：单维度聚焦或拖动/缩放视角后即浮现，一键恢复全量维度与默认视角 */}
        {showResetAction && (
          <button
            type="button"
            onClick={handleResetView}
            className="tm-sr-nebula__reset-view"
            aria-label="重置为全部维度与默认视角"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>重置</span>
          </button>
        )}
      </div>

      {/* 2. 下半区纯白托盘：四阶光芒标尺 + 维度图例 + 轻量成长解读（彻底请出黑区，聚焦画布主角） */}
      <div className="tm-sr-nebula-card__footer">
        <div
          className={`tm-sr-nebula__tier-bar ${activeTier ? 'tm-sr-nebula__tier-bar--focused' : ''}`.trim()}
          data-nebula-tier-ladder=""
        >
          <div
            className="tm-sr-nebula__tier-row"
            role="list"
            aria-label="光芒等级由低到高依次为：星芒、光芒、锋芒、华芒"
          >
            <span className="tm-sr-nebula__tier-caption">光芒进阶</span>
            <div className="tm-sr-nebula__tier-track">
              {GROWTH_NEBULA_TIER_LADDER.map((tierItem, idx) => {
                const isActiveTier = activeTier === tierItem.tier;
                const isMutedTier = Boolean(activeTier && !isActiveTier);
                const StepTag = interactive ? 'button' : 'span';
                return (
                  <React.Fragment key={tierItem.tier}>
                    {idx > 0 && (
                      <span className="tm-sr-nebula__tier-sep" aria-hidden="true">›</span>
                    )}
                    <StepTag
                      {...(interactive
                        ? {
                            type: 'button' as const,
                            onClick: () => setShowTierGuide(prev => !prev),
                            'aria-expanded': showTierGuide,
                            title: `${tierItem.label}：${tierItem.stageTag}`,
                          }
                        : {})}
                      role="listitem"
                      data-tier-step={tierItem.tier}
                      data-tier-active={isActiveTier ? 'true' : undefined}
                      className={`tm-sr-nebula__tier-step tm-sr-nebula__tier-step--${tierItem.tier} ${isActiveTier ? 'tm-sr-nebula__tier-step--active' : ''} ${isMutedTier ? 'tm-sr-nebula__tier-step--muted' : ''}`.trim()}
                    >
                      {renderTierGlyph(tierItem.tier)}
                      <span className="tm-sr-nebula__tier-label">{tierItem.label}</span>
                    </StepTag>
                  </React.Fragment>
                );
              })}
            </div>
          </div>
          {interactive && showTierGuide && (
            <div className="tm-sr-nebula__tier-guide" role="note">
              {GROWTH_NEBULA_TIER_LADDER.map(tierItem => (
                <span
                  key={`guide-${tierItem.tier}`}
                  className={`tm-sr-nebula__tier-guide-item ${activeTier === tierItem.tier ? 'tm-sr-nebula__tier-guide-item--active' : ''}`.trim()}
                >
                  <strong>{tierItem.label}</strong>
                  <span>{tierItem.stageTag}</span>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="tm-sr-nebula__legend" aria-label="育人维度">
          {model.rays.map(ray => {
            const isSelected = selectedLabel === ray.label;
            const isDimmed = Boolean(selectedLabel && !isSelected);
            const Tag = interactive ? 'button' : 'span';
            return (
              <Tag
                key={ray.label}
                {...(interactive
                  ? {
                      type: 'button' as const,
                      onClick: () => handleToggleDimension(ray.label),
                      'aria-pressed': isSelected,
                    }
                  : {})}
                className={`tm-sr-nebula__dim ${isSelected ? 'tm-sr-nebula__dim--active' : ''} ${isDimmed ? 'tm-sr-nebula__dim--dimmed' : ''}`.trim()}
                style={{
                  '--nebula-tint': isSolar ? '#FFD84D' : ray.tint,
                  '--nebula-dot-light': isSolar
                    ? '#F2B807'
                    : `rgb(${ray.colorRgb[0]}, ${ray.colorRgb[1]}, ${ray.colorRgb[2]})`,
                } as React.CSSProperties}
              >
                <span className="tm-sr-nebula__dim-pill">
                  <span className="tm-sr-nebula__swatch" aria-hidden="true" />
                  <span className="tm-sr-nebula__dim-name">{ray.label}</span>
                </span>
              </Tag>
            );
          })}
        </div>

        <div
          className={`tm-sr-nebula-card__summary ${activeRay ? 'tm-sr-nebula-card__summary--focused' : ''}`.trim()}
          style={activeRay ? ({
            '--nebula-tint': isSolar ? '#FFD84D' : activeRay.tint,
            '--nebula-dot-light': isSolar
              ? '#F2B807'
              : `rgb(${activeRay.colorRgb[0]}, ${activeRay.colorRgb[1]}, ${activeRay.colorRgb[2]})`,
          } as React.CSSProperties) : undefined}
          aria-live="polite"
        >
          {activeRay && (
            <span className="tm-sr-nebula-card__accent-bar" aria-hidden="true" />
          )}
          <p className="tm-sr-nebula-card__summary-text">
            {activeRay
              ? (period === 'start' && hasStartData ? activeRay.startNote : activeRay.note)
              : (period === 'start' && hasStartData ? model.startSummaryText : model.summaryText)}
          </p>
        </div>
      </div>
    </section>
  );
};

export default GrowthRadianceChart;
