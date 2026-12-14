/**
 * 成长星云 · 原生 WebGL2（GLSL 300 es）3D 螺旋星系引擎 v2
 *
 * 核心升级：
 * 1. 四维得分立体拉开：长度（56%~104%）+ 粗细（0.56x~1.44x）+ 星雾浓淡 + 粒子密度与十字亮星，
 *    让高分优势星臂一眼可辨，同时保底完整优美不残缺；
 * 2. 丝滑单星臂聚焦运镜：选中某一级指标时，其他旋臂平滑退隐至 7% 幽微星盘背景，
 *    3D 相机沿最短弧线自动把所选星臂转至黄金正面视角并轻柔拉近 1.16x，取消时丝滑归位；
 * 3. 手机端零冲突复合手势：
 *    - 单指上下滑：原生流畅滚动报告页面，绝不卡页；
 *    - 单指左右横滑：360° 丝滑旋转星云（带柔和惯性）；
 *    - 按住 0.18s 后拖动：自由 3D 俯仰+旋转视角；
 *    - 双指捏合（及触控板捏合）：0.75x ~ 1.75x 平滑阻尼缩放；
 *    - 双击重置视角 / 单击退出单维度聚焦。
 */

import {
  GROWTH_NEBULA_RADIAL_REF_RADIUS,
  resolveGrowthSolarBeamSpec,
} from '../../domain/growthRadianceChart';

export const MAX_NEBULA_ARMS = 12;

export interface GrowthNebulaArmSpec {
  angle: number;
  /** 0..1 当前目标星臂丰盈度 */
  level: number;
  /** 期初星臂丰盈度（用于切换期初/期末时的丝滑演变） */
  startLevel: number;
  /** RGB 0..255 */
  colorRgb: readonly [number, number, number];
}

export type GrowthNebulaBackdrop = 'dark' | 'light';
export type GrowthNebulaArmShape = 'spiral' | 'radial';

export interface GrowthNebulaState {
  arms: readonly GrowthNebulaArmSpec[];
  activeIndex: number;
  backdrop?: GrowthNebulaBackdrop;
  armShape?: GrowthNebulaArmShape;
}

export interface GrowthNebulaProjectedTip {
  x: number;
  y: number;
  emphasis: number;
}

export interface GrowthNebulaWebGL2Callbacks {
  onViewDirtyChange?: (isDirty: boolean) => void;
  onFreeOrbitChange?: (isFreeOrbit: boolean) => void;
  onCanvasTap?: () => void;
  onProjectArmTips?: (tips: readonly GrowthNebulaProjectedTip[]) => void;
}

export interface GrowthNebulaWebGL2Controller {
  updateState: (next: GrowthNebulaState) => void;
  resetView: () => void;
  destroy: () => void;
}

const TAU = Math.PI * 2;
const INITIAL_TILT = 0.24;
const INITIAL_SPIN = -0.22;
const INITIAL_ZOOM = 1.0;
const FOCUS_TARGET_ZOOM = 1.34;
const FOCUS_PRESERVE_THRESHOLD = 1.28;
const ROLL = -0.06;
const ROLL_X = Math.cos(ROLL);
const ROLL_Y = Math.sin(ROLL);
const MIN_TILT = 0.08;
const MAX_TILT = 1.36;
const MIN_ZOOM = 0.75;
const MAX_ZOOM = 1.85;
const LONG_PRESS_MS = 180;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const normalizeAngleDiff = (target: number, current: number) => {
  let diff = (target - current) % TAU;
  if (diff > Math.PI) diff -= TAU;
  if (diff < -Math.PI) diff += TAU;
  return diff;
};

const createSeededRandom = (seed: number) => {
  let state = seed >>> 0 || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
};

// ============================================================================
// Pass 1：GPU 实例化 3D 星云气团 & 中央星核柔光（四维得分差异 + 丝滑单臂强调）
// ============================================================================
const HAZE_VERT_SRC = `#version 300 es
precision highp float;
precision highp int;

#define MAX_ARMS 12
#define PI 3.14159265359

layout(location = 0) in vec2 aQuad;
layout(location = 1) in vec4 aInstMeta;

uniform vec2 uResolution;
uniform float uCamRadius;
uniform vec2 uCamCenter;
uniform float uCamCos;
uniform float uCamSin;
uniform float uTiltCos;
uniform float uTiltSin;
uniform int uArmCount;
uniform float uArmAngles[MAX_ARMS];
uniform float uArmLevels[MAX_ARMS];
uniform float uArmSolarInnerW[MAX_ARMS];
uniform float uArmSolarOuterW[MAX_ARMS];
uniform float uArmSolarReach[MAX_ARMS];
uniform float uArmEmphasis[MAX_ARMS];
uniform vec3 uArmColors[MAX_ARMS];
uniform float uRadialFactor;
uniform float uLightBg;

out vec2 vLocal;
out float vBeamHalfW;
out vec3 vColor;
out float vAlpha;
out float vIsCore;
out float vCoreLayer;
out float vIsBeam;

vec3 projectPoint(vec3 pos) {
  float turnedX = pos.x * uCamCos - pos.y * uCamSin;
  float turnedY = pos.x * uCamSin + pos.y * uCamCos;
  float vertical = turnedY * uTiltCos - pos.z * uTiltSin;
  float depth = turnedY * uTiltSin + pos.z * uTiltCos;
  float zoom = 1.0 / (1.0 - depth * 0.28);
  float scale = uCamRadius * zoom;
  float sx = uCamCenter.x + (turnedX * ${ROLL_X.toFixed(6)} - vertical * ${ROLL_Y.toFixed(6)}) * scale;
  float sy = uCamCenter.y + (turnedX * ${ROLL_Y.toFixed(6)} + vertical * ${ROLL_X.toFixed(6)}) * scale;
  return vec3(sx, sy, zoom);
}

void main() {
  int armIdx = int(floor(aInstMeta.x + 0.5));
  float phase = aInstMeta.y;
  float baseScale = aInstMeta.z;
  float baseAlpha = aInstMeta.w;

  vec3 proj;
  vec2 screenPos;
  vec2 localCoord = aQuad;
  float beamHalfWOut = 1.0;
  float spriteSize = 0.0;
  vec3 color = mix(vec3(1.0, 0.875, 0.706), vec3(1.0, 0.82, 0.22), uRadialFactor);
  float alpha = 0.0;
  float isCore = 0.0;
  float coreLayer = 0.0;
  float isBeam = 0.0;

  if (armIdx < 0) {
    proj = projectPoint(vec3(0.0, 0.0, 0.0));
    spriteSize = uCamRadius * baseScale * mix(1.0, 1.08, uRadialFactor) * proj.z;
    screenPos = proj.xy + aQuad * (spriteSize * 0.5);
    alpha = baseAlpha;
    isCore = 1.0;
    coreLayer = armIdx == -2 ? 1.0 : 0.0;
  } else {
    float armAngle = 0.0;
    float level = 0.5;
    float solarInnerW = 0.05;
    float solarOuterW = 0.15;
    float solarReach = 0.76;
    float emphasis = 1.0;
    for (int i = 0; i < MAX_ARMS; i++) {
      if (i == armIdx) {
        armAngle = uArmAngles[i];
        level = uArmLevels[i];
        solarInnerW = uArmSolarInnerW[i];
        solarOuterW = uArmSolarOuterW[i];
        solarReach = uArmSolarReach[i];
        emphasis = uArmEmphasis[i];
        color = uArmColors[i];
      }
    }

    float w = clamp(level, 0.0, 1.0);
    if (phase < 0.0) {
      // 太阳光谱图：3D 宽幅梯形放射体积光束（直接从太阳核心自然生长并一路散射至画布边缘）
      float beamU = aQuad.x;
      float beamV = aQuad.y * 0.5 + 0.5;
      float rStart = 0.06;
      float rEnd = rStart + 1.04 * solarReach;
      float r = mix(rStart, rEnd, beamV);
      float halfW = mix(solarInnerW * 0.42, solarOuterW * 0.5, beamV) * 1.28;
      vec2 dir = vec2(cos(armAngle), sin(armAngle));
      vec2 ortho = vec2(-dir.y, dir.x);
      vec2 worldXY = dir * r + ortho * (beamU * halfW);
      proj = projectPoint(vec3(worldXY.x, worldXY.y, 0.0));
      screenPos = proj.xy;
      // 传出线性正交距离与当前半宽，片元内做比值还原 u，彻底消除梯形双三角形对角线折痕
      localCoord = vec2(beamU * halfW, beamV);
      beamHalfWOut = max(halfW, 0.0005);
      alpha = uRadialFactor * emphasis * mix(0.72, 1.32, pow(w, 0.80));
      isBeam = 1.0;
    } else {
      // 成长星云：彩色螺旋星雾气团（切至太阳光谱图时丝滑淡出）
      float widthCurve = pow(w, 1.15);
      float armReach = mix(0.60, 1.10, pow(w, 0.95));
      float armWidth = mix(0.28, 1.72, widthCurve);
      float armTwist = mix(2.45, 3.38, w) * (1.0 - uRadialFactor);

      float radius = 0.14 + (0.83 * armReach) * pow(phase, 0.84);
      float angle = armAngle - (1.0 - pow(phase, 0.72)) * armTwist;
      proj = projectPoint(vec3(cos(angle) * radius, sin(angle) * radius, 0.0));

      float spiralFade = sin(PI * phase);
      float densityBoost = mix(0.16, 1.24, pow(w, 1.28));
      spriteSize = uCamRadius * (0.095 + spiralFade * 0.185) * armWidth * proj.z;
      screenPos = proj.xy + aQuad * (spriteSize * 0.5);
      alpha = densityBoost * emphasis * spiralFade * (1.0 - uRadialFactor) * mix(0.86, 0.64, uLightBg);
      isCore = 0.0;
    }
  }

  vec2 ndc = vec2(
    (screenPos.x / uResolution.x) * 2.0 - 1.0,
    1.0 - (screenPos.y / uResolution.y) * 2.0
  );

  gl_Position = vec4(ndc, 0.0, 1.0);
  vLocal = localCoord;
  vBeamHalfW = beamHalfWOut;
  vColor = color;
  vAlpha = clamp(alpha, 0.0, 1.35);
  vIsCore = isCore;
  vCoreLayer = coreLayer;
  vIsBeam = isBeam;
}
`;

const HAZE_FRAG_SRC = `#version 300 es
precision highp float;

in vec2 vLocal;
in float vBeamHalfW;
in vec3 vColor;
in float vAlpha;
in float vIsCore;
in float vCoreLayer;
in float vIsBeam;

uniform float uLightBg;
uniform float uRadialFactor;

out vec4 fragColor;

void main() {
  if (vAlpha <= 0.002) discard;

  // 太阳光谱图：金黄色梯形放射体积光束（模拟丁达尔太阳光射线）
  if (vIsBeam > 0.5) {
    float u = vLocal.x / max(vBeamHalfW, 0.0005);
    float ax = abs(u);
    float v = clamp(vLocal.y, 0.0, 1.0);
    if (ax >= 1.0) discard;

    float trapEdge = smoothstep(1.0, 0.54, ax);
    float centerRidge = exp(-ax * ax * 2.2) * 0.52;
    float striations = 0.91 + 0.09 * sin(u * 18.0);
    // 起点在太阳日冕内顺滑渐显（消除断层平口），外端推远至 0.56 后才柔和散射衰减，直抵画布边缘
    float axialFade = smoothstep(0.0, 0.14, v) * pow(max(0.0, 1.0 - smoothstep(0.56, 1.0, v)), 0.96);
    float intensity = (trapEdge * 0.64 + centerRidge) * striations * axialFade;

    if (uLightBg > 0.5) {
      vec3 gNear = vec3(1.00, 0.80, 0.14);
      vec3 gMid  = vec3(0.97, 0.66, 0.04);
      vec3 gFar  = vec3(0.91, 0.49, 0.02);
      vec3 beamCol = v < 0.48
        ? mix(gNear, gMid, v / 0.48)
        : mix(gMid, gFar, (v - 0.48) / 0.52);
      float outA = clamp(intensity * vAlpha * 0.78, 0.0, 0.88);
      fragColor = vec4(beamCol, outA);
    } else {
      vec3 gNear = vec3(1.00, 0.97, 0.82);
      vec3 gMid  = vec3(1.00, 0.81, 0.20);
      vec3 gFar  = vec3(0.96, 0.56, 0.06);
      vec3 beamCol = v < 0.48
        ? mix(gNear, gMid, v / 0.48)
        : mix(gMid, gFar, (v - 0.48) / 0.52);
      beamCol = mix(beamCol, vec3(1.0, 0.98, 0.88), centerRidge * (1.0 - v * 0.52) * 0.42);
      float outA = clamp(intensity * vAlpha * 0.94, 0.0, 1.18);
      fragColor = vec4(beamCol * outA, outA);
    }
    return;
  }

  float d = length(vLocal);
  if (d >= 1.0) discard;

  vec3 outCol;
  float outA;
  if (uLightBg > 0.5) {
    // 白色背景专属光学渲染：高纯度清透水彩星雾 + 立体晨光晴金大太阳核心
    if (vIsCore > 0.5) {
      if (vCoreLayer > 0.5) {
        float disc = smoothstep(0.56, 0.44, d);
        float rimGlow = exp(-d * d * 4.5) * 0.55;
        vec3 sunEdge = vec3(0.95, 0.64, 0.04);
        vec3 sunMid  = vec3(1.00, 0.81, 0.15);
        vec3 sunHi   = vec3(1.00, 0.96, 0.78);
        vec3 sCol = mix(sunEdge, sunMid, smoothstep(0.52, 0.18, d));
        sCol = mix(sCol, sunHi, exp(-length(vLocal - vec2(-0.14, -0.14)) * 4.2) * 0.72);
        outCol = sCol;
        outA = clamp(disc * 0.98 + rimGlow * 0.42, 0.0, 1.0);
      } else {
        float halo = exp(-d * d * 4.2) * 0.42;
        outCol = vec3(1.00, 0.80, 0.16);
        outA = halo * vAlpha;
      }
    } else {
      float soft = exp(-d * d * 4.2) * 0.24 + pow(max(0.0, 1.0 - d), 2.6) * 0.07;
      outCol = pow(clamp(vColor, 0.0, 1.0), vec3(1.25)) * 0.94;
      outA = clamp(soft * vAlpha * 0.68, 0.0, 0.65);
    }
    fragColor = vec4(outCol, outA);
  } else {
    if (vIsCore > 0.5) {
      float coreWhite = exp(-d * d * 18.0);
      float midGlow   = exp(-d * d * 5.2) * mix(0.82, 0.94, uRadialFactor);
      float outerSoft = pow(max(0.0, 1.0 - d), 2.6) * mix(0.24, 0.34, uRadialFactor);
      outA = (coreWhite * 0.98 + midGlow * 0.68 + outerSoft) * vAlpha;
      vec3 coreTint = mix(vColor, vec3(1.0, 0.80, 0.20), uRadialFactor);
      outCol = mix(coreTint, vec3(1.0, 0.98, 0.92), clamp(coreWhite * 0.96 + midGlow * 0.26, 0.0, 1.0));
    } else {
      float soft = exp(-d * d * 4.5) * 0.28 + pow(max(0.0, 1.0 - d), 2.5) * 0.09;
      outA = soft * vAlpha;
      outCol = vColor;
    }
    fragColor = vec4(outCol * outA, outA);
  }
}
`;

// ============================================================================
// Pass 2：4000+ 颗三维流动星尘 & 十字闪烁亮星（四维得分差异 + 丝滑聚焦）
// ============================================================================
const DUST_VERT_SRC = `#version 300 es
precision highp float;
precision highp int;

#define MAX_ARMS 12
#define PI 3.14159265359
#define TAU 6.28318530718

layout(location = 0) in vec4 aDustA;
layout(location = 1) in vec4 aDustB;
layout(location = 2) in float aRank;

uniform vec2 uResolution;
uniform float uDpr;
uniform float uElapsed;
uniform float uCamRadius;
uniform vec2 uCamCenter;
uniform float uCamCos;
uniform float uCamSin;
uniform float uTiltCos;
uniform float uTiltSin;
uniform int uArmCount;
uniform float uArmAngles[MAX_ARMS];
uniform float uArmLevels[MAX_ARMS];
uniform float uArmSolarInnerW[MAX_ARMS];
uniform float uArmSolarOuterW[MAX_ARMS];
uniform float uArmSolarReach[MAX_ARMS];
uniform float uArmEmphasis[MAX_ARMS];
uniform vec3 uArmColors[MAX_ARMS];
uniform float uRadialFactor;
uniform float uLightBg;

out vec3 vColor;
out float vAlpha;
out float vIsStar;

vec3 projectPoint(vec3 pos) {
  float turnedX = pos.x * uCamCos - pos.y * uCamSin;
  float turnedY = pos.x * uCamSin + pos.y * uCamCos;
  float vertical = turnedY * uTiltCos - pos.z * uTiltSin;
  float depth = turnedY * uTiltSin + pos.z * uTiltCos;
  float zoom = 1.0 / (1.0 - depth * 0.28);
  float scale = uCamRadius * zoom;
  float sx = uCamCenter.x + (turnedX * ${ROLL_X.toFixed(6)} - vertical * ${ROLL_Y.toFixed(6)}) * scale;
  float sy = uCamCenter.y + (turnedX * ${ROLL_Y.toFixed(6)} + vertical * ${ROLL_X.toFixed(6)}) * scale;
  return vec3(sx, sy, zoom);
}

void main() {
  int armIdx = int(floor(aDustA.x + 0.5));
  float basePhase = aDustA.y;
  float spread = aDustA.z;
  float elevation = aDustA.w;

  float baseSize = aDustB.x;
  float sparkle = aDustB.y;
  float drift = aDustB.z;
  float dotStrength = aDustB.w;

  vec3 proj;
  vec3 color = vec3(1.0, 0.89, 0.74);
  float alpha = 0.0;
  float pointSize = 0.0;
  float isStar = 0.0;

  float pixelScale = clamp(uResolution.x / 420.0, 0.84, 1.28);

  if (armIdx < 0) {
    float angle = basePhase * TAU;
    float radius = 0.05 + pow(sparkle, 1.8) * 0.27;
    proj = projectPoint(vec3(cos(angle) * radius, sin(angle) * radius, elevation * 0.14));
    alpha = dotStrength * max(0.0, 1.0 - radius * 1.9) * mix(0.88, 0.65, uLightBg);
    pointSize = baseSize * 1.12 * pixelScale;
    color = mix(vec3(1.0, 0.89, 0.74), vec3(0.95, 0.62, 0.06), uLightBg);
    isStar = 0.0;
  } else {
    float armAngle = 0.0;
    float level = 0.5;
    float solarInnerW = 0.05;
    float solarOuterW = 0.15;
    float solarReach = 0.76;
    float emphasis = 1.0;
    for (int i = 0; i < MAX_ARMS; i++) {
      if (i == armIdx) {
        armAngle = uArmAngles[i];
        level = uArmLevels[i];
        solarInnerW = uArmSolarInnerW[i];
        solarOuterW = uArmSolarOuterW[i];
        solarReach = uArmSolarReach[i];
        emphasis = uArmEmphasis[i];
        color = uArmColors[i];
      }
    }

    float w = clamp(level, 0.0, 1.0);
    // 粒子数量大幅拉开：星云 10%→100%，太阳光谱 16%→92% 配合金色梯形体积光束
    float spiralThreshold = mix(0.10, 1.0, pow(w, 1.22));
    float solarThreshold = mix(0.16, 0.92, pow(w, 1.12));
    float threshold = mix(spiralThreshold, solarThreshold, uRadialFactor);
    float presence = smoothstep(threshold + 0.03, threshold - 0.03, aRank);

    if (presence > 0.004 && emphasis > 0.01) {
      float armReach = mix(0.60, 1.10, pow(w, 0.95));
      float armWidth = mix(0.28, 1.72, pow(w, 1.15));
      float armTwist = mix(2.45, 3.38, w) * (1.0 - uRadialFactor);

      float phase = fract(basePhase + drift * uElapsed);
      float spiralRadius = 0.14 + (0.83 * armReach) * pow(phase, 0.84);
      float spiralLane = pow(max(0.0, sin(PI * phase)), 0.52);
      float spiralAngle = armAngle - (1.0 - pow(phase, 0.72)) * armTwist;
      float spiralThickness = min(1.0, 7.6 / max(1.0, float(uArmCount))) * armWidth;
      float spiralDist = spiralRadius + 0.145 * spread * spiralLane * spiralThickness;
      float spiralRipple = spiralAngle + 0.25 * spread * spiralLane * spiralThickness;
      vec3 spiralPos = vec3(
        cos(spiralRipple) * spiralDist,
        sin(spiralRipple) * spiralDist,
        elevation * 0.095 * spiralLane * armWidth
      );

      // 太阳光谱图：金尘直接自太阳光冕流淌至画布边缘的宽幅梯形扇面
      float lineRadius = 0.10 + (1.02 * solarReach) * phase;
      vec2 lineDir = vec2(cos(armAngle), sin(armAngle));
      vec2 lineOrtho = vec2(-lineDir.y, lineDir.x);
      float trapWidth = mix(solarInnerW * 0.84, solarOuterW, phase);
      float lineHalfWidth = trapWidth * 0.54;
      vec2 lineXY = lineDir * lineRadius + lineOrtho * (spread * lineHalfWidth);
      vec3 solarPos = vec3(lineXY.x, lineXY.y, elevation * min(0.08, trapWidth * 0.20));

      vec3 finalPos = mix(spiralPos, solarPos, uRadialFactor);
      proj = projectPoint(finalPos);

      // 太阳光谱图所有微光粒子统一呈现由亮白金向太阳暖金过渡的光谱色
      vec3 solarDarkCol = mix(vec3(1.00, 0.95, 0.72), vec3(1.00, 0.76, 0.16), phase);
      vec3 solarLightCol = mix(vec3(0.98, 0.68, 0.04), vec3(0.88, 0.48, 0.02), phase);
      color = mix(color, mix(solarDarkCol, solarLightCol, uLightBg), uRadialFactor);

      float spiralFade = pow(max(0.0, sin(PI * phase)), 0.48);
      float solarFade = smoothstep(0.0, 0.10, phase) * pow(max(0.0, 1.0 - smoothstep(0.48, 1.0, phase)), 0.96);
      float fade = mix(spiralFade, solarFade, uRadialFactor);
      float twinkle = 0.85 + 0.15 * sin(uElapsed * (2.3 + drift * 60.0) + sparkle * TAU * 4.0);
      float brightness = mix(0.32, 1.18, pow(w, 1.12)) * emphasis;
      float glow = brightness * dotStrength * fade * (0.68 + 0.29 * proj.z) * presence * twinkle;

      float size = baseSize * mix(0.76, 1.24, w) * proj.z * pixelScale;
      float starCutoff = mix(0.992, 0.930, w) - max(0.0, emphasis - 1.0) * 0.04;
      if (sparkle > starCutoff) {
        isStar = 1.0;
        pointSize = size * mix(7.0, 5.4, uLightBg);
        alpha = min(1.35, glow * mix(1.18, 0.92, uLightBg));
      } else {
        isStar = 0.0;
        pointSize = size * mix(1.48, 1.65, uLightBg);
        alpha = min(1.08, glow * mix(1.08, 0.86, uLightBg));
      }
    } else {
      proj = vec3(-1000.0, -1000.0, 1.0);
    }
  }

  vec2 ndc = vec2(
    (proj.x / uResolution.x) * 2.0 - 1.0,
    1.0 - (proj.y / uResolution.y) * 2.0
  );

  gl_Position = vec4(ndc, 0.0, 1.0);
  gl_PointSize = clamp(pointSize * uDpr, 1.35, 38.0);
  vColor = color;
  vAlpha = alpha;
  vIsStar = isStar;
}
`;

const DUST_FRAG_SRC = `#version 300 es
precision highp float;

in vec3 vColor;
in float vAlpha;
in float vIsStar;

uniform float uLightBg;

out vec4 fragColor;

void main() {
  if (vAlpha <= 0.006) discard;

  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float d = length(c);
  if (d > 1.0) discard;

  if (uLightBg > 0.5) {
    // 白色背景上的清晰彩星粒子：加深色相避免发白发灰
    vec3 richCol = pow(clamp(vColor, 0.0, 1.0), vec3(1.32)) * 0.88;
    float alpha;
    if (vIsStar > 0.5) {
      float core = exp(-d * d * 18.0);
      float halo = exp(-d * d * 5.0) * 0.45;
      float crossX = exp(-abs(c.y) * 9.5) * exp(-abs(c.x) * 2.6) * 0.48;
      float crossY = exp(-abs(c.x) * 9.5) * exp(-abs(c.y) * 2.6) * 0.48;
      float shape = clamp(core + halo + crossX + crossY, 0.0, 1.0);
      alpha = clamp(shape * vAlpha * 0.92, 0.0, 0.96);
    } else {
      float shape = smoothstep(1.0, 0.22, d);
      alpha = clamp(shape * vAlpha * 0.88, 0.0, 0.94);
    }
    fragColor = vec4(richCol, alpha);
  } else {
    vec3 col = vColor;
    float alpha;
    if (vIsStar > 0.5) {
      float core = exp(-d * d * 24.0);
      float halo = exp(-d * d * 5.2) * 0.60;
      float crossX = exp(-abs(c.y) * 10.5) * exp(-abs(c.x) * 2.5) * 0.46;
      float crossY = exp(-abs(c.x) * 10.5) * exp(-abs(c.y) * 2.5) * 0.46;
      float shape = clamp(core + halo + crossX + crossY, 0.0, 1.0);
      col = mix(vColor, vec3(1.0, 0.98, 0.94), clamp(core * 0.95 + (crossX + crossY) * 0.55, 0.0, 1.0));
      alpha = shape * vAlpha;
    } else {
      float shape = smoothstep(1.0, 0.18, d);
      alpha = shape * vAlpha;
    }
    fragColor = vec4(col * alpha, alpha);
  }
}
`;

const compileShader = (
  gl: WebGL2RenderingContext,
  type: number,
  source: string,
): WebGLShader | null => {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.warn('[GrowthNebulaWebGL2] Shader compile failed:', gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
};

const createProgram = (
  gl: WebGL2RenderingContext,
  vertSrc: string,
  fragSrc: string,
): WebGLProgram | null => {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }
  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('[GrowthNebulaWebGL2] Program link failed:', gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }
  return program;
};

const buildHazeInstances = (armCount: number): { data: Float32Array; count: number } => {
  const floats: number[] = [];
  for (let armIdx = 0; armIdx < armCount; armIdx += 1) {
    // 1. 太阳光谱图梯形体积光束实例（phase = -1 标识）
    floats.push(armIdx, -1, 1.0, 1.0);
    // 2. 成长星云螺旋星雾气团实例
    for (let sample = 2; sample <= 25; sample += 1) {
      floats.push(armIdx, sample / 27, 1.0, 1.0);
    }
  }
  // 放大中心太阳/星核（外日冕光晕 0.72 + 实心亮核 0.34，大气稳居视觉中心）
  floats.push(-1, 0, 0.72, 0.96);
  floats.push(-2, 0, 0.34, 0.96);
  return {
    data: new Float32Array(floats),
    count: floats.length / 4,
  };
};

const buildDustVertices = (armCount: number): { data: Float32Array; count: number } => {
  const floats: number[] = [];
  // 每条旋臂上限提升至 ~1180 颗星尘（5 育近 6000 颗 GPU 粒子，高分浩瀚星潮与低分清透细流差距极强）
  const perArm = Math.round(1180 * Math.min(1, 6 / Math.max(1, armCount)));
  const makeBell = (rand: () => number) => (rand() + rand() + rand() - 1.5) / 1.5;

  for (let armIdx = 0; armIdx < armCount; armIdx += 1) {
    const rand = createSeededRandom(9301 + armIdx * 1177);
    for (let i = 0; i < perArm; i += 1) {
      const phase = rand();
      const spread = makeBell(rand);
      const elevation = makeBell(rand);
      const size = 0.42 + Math.pow(rand(), 2.3) * 1.14;
      const sparkle = rand();
      const drift = 0.013 + rand() * 0.015;
      const strength = 0.24 + rand() * 0.74;
      const rank = i / perArm;
      floats.push(armIdx, phase, spread, elevation, size, sparkle, drift, strength, rank);
    }
  }

  const coreRand = createSeededRandom(9301 + 91 * 1177);
  for (let i = 0; i < 210; i += 1) {
    const phase = coreRand();
    const spread = makeBell(coreRand);
    const elevation = makeBell(coreRand);
    const size = 0.4 + Math.pow(coreRand(), 2.2) * 0.92;
    const sparkle = coreRand();
    const drift = 0.012 + coreRand() * 0.012;
    const strength = 0.26 + coreRand() * 0.7;
    floats.push(-1, phase, spread, elevation, size, sparkle, drift, strength, 0);
  }

  return {
    data: new Float32Array(floats),
    count: floats.length / 9,
  };
};

export const createGrowthNebulaWebGL2Engine = (
  canvas: HTMLCanvasElement,
  initialState: GrowthNebulaState,
  callbacks?: GrowthNebulaWebGL2Callbacks,
): GrowthNebulaWebGL2Controller | null => {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: true,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  });

  if (!gl) return null;

  const hazeProgram = createProgram(gl, HAZE_VERT_SRC, HAZE_FRAG_SRC);
  const dustProgram = createProgram(gl, DUST_VERT_SRC, DUST_FRAG_SRC);
  if (!hazeProgram || !dustProgram) {
    if (hazeProgram) gl.deleteProgram(hazeProgram);
    if (dustProgram) gl.deleteProgram(dustProgram);
    return null;
  }

  const hazeVao = gl.createVertexArray();
  const quadVbo = gl.createBuffer();
  const hazeInstVbo = gl.createBuffer();
  const dustVao = gl.createVertexArray();
  const dustVbo = gl.createBuffer();

  if (!hazeVao || !quadVbo || !hazeInstVbo || !dustVao || !dustVbo) {
    if (hazeVao) gl.deleteVertexArray(hazeVao);
    if (quadVbo) gl.deleteBuffer(quadVbo);
    if (hazeInstVbo) gl.deleteBuffer(hazeInstVbo);
    if (dustVao) gl.deleteVertexArray(dustVao);
    if (dustVbo) gl.deleteBuffer(dustVbo);
    gl.deleteProgram(hazeProgram);
    gl.deleteProgram(dustProgram);
    return null;
  }

  const quadData = new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]);
  gl.bindVertexArray(hazeVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, quadVbo);
  gl.bufferData(gl.ARRAY_BUFFER, quadData, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.vertexAttribDivisor(0, 0);
  gl.bindVertexArray(null);

  const hazeUniforms = {
    uResolution: gl.getUniformLocation(hazeProgram, 'uResolution'),
    uCamRadius: gl.getUniformLocation(hazeProgram, 'uCamRadius'),
    uCamCenter: gl.getUniformLocation(hazeProgram, 'uCamCenter'),
    uCamCos: gl.getUniformLocation(hazeProgram, 'uCamCos'),
    uCamSin: gl.getUniformLocation(hazeProgram, 'uCamSin'),
    uTiltCos: gl.getUniformLocation(hazeProgram, 'uTiltCos'),
    uTiltSin: gl.getUniformLocation(hazeProgram, 'uTiltSin'),
    uArmCount: gl.getUniformLocation(hazeProgram, 'uArmCount'),
    uArmAngles: gl.getUniformLocation(hazeProgram, 'uArmAngles'),
    uArmLevels: gl.getUniformLocation(hazeProgram, 'uArmLevels'),
    uArmSolarInnerW: gl.getUniformLocation(hazeProgram, 'uArmSolarInnerW'),
    uArmSolarOuterW: gl.getUniformLocation(hazeProgram, 'uArmSolarOuterW'),
    uArmSolarReach: gl.getUniformLocation(hazeProgram, 'uArmSolarReach'),
    uArmEmphasis: gl.getUniformLocation(hazeProgram, 'uArmEmphasis'),
    uArmColors: gl.getUniformLocation(hazeProgram, 'uArmColors'),
    uRadialFactor: gl.getUniformLocation(hazeProgram, 'uRadialFactor'),
    uLightBg: gl.getUniformLocation(hazeProgram, 'uLightBg'),
  };

  const dustUniforms = {
    uResolution: gl.getUniformLocation(dustProgram, 'uResolution'),
    uDpr: gl.getUniformLocation(dustProgram, 'uDpr'),
    uElapsed: gl.getUniformLocation(dustProgram, 'uElapsed'),
    uCamRadius: gl.getUniformLocation(dustProgram, 'uCamRadius'),
    uCamCenter: gl.getUniformLocation(dustProgram, 'uCamCenter'),
    uCamCos: gl.getUniformLocation(dustProgram, 'uCamCos'),
    uCamSin: gl.getUniformLocation(dustProgram, 'uCamSin'),
    uTiltCos: gl.getUniformLocation(dustProgram, 'uTiltCos'),
    uTiltSin: gl.getUniformLocation(dustProgram, 'uTiltSin'),
    uArmCount: gl.getUniformLocation(dustProgram, 'uArmCount'),
    uArmAngles: gl.getUniformLocation(dustProgram, 'uArmAngles'),
    uArmLevels: gl.getUniformLocation(dustProgram, 'uArmLevels'),
    uArmSolarInnerW: gl.getUniformLocation(dustProgram, 'uArmSolarInnerW'),
    uArmSolarOuterW: gl.getUniformLocation(dustProgram, 'uArmSolarOuterW'),
    uArmSolarReach: gl.getUniformLocation(dustProgram, 'uArmSolarReach'),
    uArmEmphasis: gl.getUniformLocation(dustProgram, 'uArmEmphasis'),
    uArmColors: gl.getUniformLocation(dustProgram, 'uArmColors'),
    uRadialFactor: gl.getUniformLocation(dustProgram, 'uRadialFactor'),
    uLightBg: gl.getUniformLocation(dustProgram, 'uLightBg'),
  };

  const armAnglesArr = new Float32Array(MAX_NEBULA_ARMS);
  const targetLevelsArr = new Float32Array(MAX_NEBULA_ARMS);
  const currentLevelsArr = new Float32Array(MAX_NEBULA_ARMS);
  const targetSolarInnerWArr = new Float32Array(MAX_NEBULA_ARMS);
  const currentSolarInnerWArr = new Float32Array(MAX_NEBULA_ARMS);
  const targetSolarOuterWArr = new Float32Array(MAX_NEBULA_ARMS);
  const currentSolarOuterWArr = new Float32Array(MAX_NEBULA_ARMS);
  const targetSolarReachArr = new Float32Array(MAX_NEBULA_ARMS);
  const currentSolarReachArr = new Float32Array(MAX_NEBULA_ARMS);
  const targetEmphasisArr = new Float32Array(MAX_NEBULA_ARMS).fill(1);
  const currentEmphasisArr = new Float32Array(MAX_NEBULA_ARMS).fill(1);
  const armColorsArr = new Float32Array(MAX_NEBULA_ARMS * 3);

  let state: GrowthNebulaState = initialState;
  let lastArmCount = -1;
  let lastActiveIndex = initialState.activeIndex;
  let hazeInstanceCount = 0;
  let dustVertexCount = 0;
  let cssWidth = 350;
  let cssHeight = 290;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  // 相机丝滑动力学状态（支持自动运镜聚焦、惯性旋转、双指缩放与丝滑复原）
  let spin = INITIAL_SPIN;
  let targetSpin = INITIAL_SPIN;
  let spinVelocity = 0;
  let tilt = INITIAL_TILT;
  let targetTilt = INITIAL_TILT;
  let zoom = INITIAL_ZOOM;
  let targetZoom = INITIAL_ZOOM;
  let preFocusZoom = INITIAL_ZOOM;
  let preFocusTilt = INITIAL_TILT;
  let radialFactor = initialState.armShape === 'radial' ? 1 : 0;
  let elapsed = 0;
  let viewDirty = false;
  let cameraAutoTween = false;

  // 多点触控与手机零冲突手势状态
  const activePointers = new Map<number, { x: number; y: number }>();
  let gestureMode: 'idle' | 'pending' | 'horizontal-spin' | 'free-orbit' | 'pinch' | 'scroll-pass' = 'idle';
  let primaryPointerId: number | null = null;
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastY = 0;
  let movedDistance = 0;
  let pinchStartDist = 0;
  let pinchStartZoom = 1;
  let longPressTimer: number | null = null;
  let lastTapTime = 0;

  let destroyed = false;
  let contextLost = false;
  let rafId = 0;
  let lastFrameTs = performance.now();
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  const clearLongPressTimer = () => {
    if (longPressTimer !== null) {
      window.clearTimeout(longPressTimer);
      longPressTimer = null;
    }
  };

  const setViewDirty = (dirty: boolean) => {
    if (viewDirty !== dirty) {
      viewDirty = dirty;
      callbacks?.onViewDirtyChange?.(dirty);
    }
  };

  const syncCanvasSize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    cssWidth = Math.max(160, Math.round(rect.width || 350));
    cssHeight = Math.max(140, Math.round(rect.height || 290));
    const targetW = Math.round(cssWidth * dpr);
    const targetH = Math.round(cssHeight * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
  };

  const rebuildGeometryIfNeeded = (armCount: number) => {
    if (armCount === lastArmCount) return;
    lastArmCount = armCount;

    const haze = buildHazeInstances(armCount);
    hazeInstanceCount = haze.count;
    gl.bindVertexArray(hazeVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, hazeInstVbo);
    gl.bufferData(gl.ARRAY_BUFFER, haze.data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 4 * 4, 0);
    gl.vertexAttribDivisor(1, 1);

    const dust = buildDustVertices(armCount);
    dustVertexCount = dust.count;
    gl.bindVertexArray(dustVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, dustVbo);
    gl.bufferData(gl.ARRAY_BUFFER, dust.data, gl.STATIC_DRAW);
    const stride = 9 * 4;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, stride, 4 * 4);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, stride, 8 * 4);

    gl.bindVertexArray(null);
  };

  const syncArms = (next: GrowthNebulaState, snapAll: boolean) => {
    const count = Math.min(next.arms.length, MAX_NEBULA_ARMS);
    rebuildGeometryIfNeeded(count);

    for (let i = 0; i < count; i += 1) {
      const arm = next.arms[i];
      armAnglesArr[i] = arm.angle;
      targetLevelsArr[i] = arm.level;
      const solarSpec = resolveGrowthSolarBeamSpec(arm.level, count);
      const innerWorld = solarSpec.innerWidthPx / GROWTH_NEBULA_RADIAL_REF_RADIUS;
      const outerWorld = solarSpec.outerWidthPx / GROWTH_NEBULA_RADIAL_REF_RADIUS;
      targetSolarInnerWArr[i] = innerWorld;
      targetSolarOuterWArr[i] = outerWorld;
      targetSolarReachArr[i] = solarSpec.reachRatio;
      if (snapAll || reducedMotion) {
        currentLevelsArr[i] = arm.level;
        currentSolarInnerWArr[i] = innerWorld;
        currentSolarOuterWArr[i] = outerWorld;
        currentSolarReachArr[i] = solarSpec.reachRatio;
      }
      const nextEmp = next.activeIndex < 0 ? 1.0 : (next.activeIndex === i ? 1.26 : 0.065);
      targetEmphasisArr[i] = nextEmp;
      if (snapAll || reducedMotion) {
        currentEmphasisArr[i] = nextEmp;
      }
      armColorsArr[i * 3] = arm.colorRgb[0] / 255;
      armColorsArr[i * 3 + 1] = arm.colorRgb[1] / 255;
      armColorsArr[i * 3 + 2] = arm.colorRgb[2] / 255;
    }

    // 聚焦某一级指标时，3D 相机沿最短弧线自动转正所选旋臂并智能推近镜头：
    // - 未放大（zoom < 1.28）时丝滑推近至 1.34x，强聚焦观赏；
    // - 已放大（zoom >= 1.28）时尊重用户当前放大倍率不回退，也不硬拉导致旋臂出框。
    if (next.activeIndex !== lastActiveIndex) {
      const wasUnfocused = lastActiveIndex < 0;
      lastActiveIndex = next.activeIndex;
      spinVelocity = 0;
      if (next.activeIndex >= 0 && next.activeIndex < count) {
        if (wasUnfocused) {
          preFocusZoom = targetZoom;
          preFocusTilt = targetTilt;
        }
        const arm = next.arms[next.activeIndex];
        const w = clamp(arm.level, 0, 1);
        const targetRadial = next.armShape === 'radial' ? 1 : 0;
        const armTwist = (2.45 + (3.38 - 2.45) * w) * (1 - targetRadial);
        const midPhase = 0.56;
        const armMidAngle = arm.angle - (1 - Math.pow(midPhase, 0.72)) * armTwist;
        const desiredWorldAngle = Math.PI * 0.42;
        const currentTotalSpin = spin + elapsed * 0.026;
        const desiredSpin = desiredWorldAngle - armMidAngle;
        const shortestDiff = normalizeAngleDiff(desiredSpin, currentTotalSpin);
        targetSpin = spin + shortestDiff;
        targetTilt = 0.22;
        if (targetZoom < FOCUS_PRESERVE_THRESHOLD) {
          targetZoom = FOCUS_TARGET_ZOOM;
        }
        cameraAutoTween = true;
      } else {
        targetTilt = preFocusTilt;
        targetZoom = preFocusZoom;
        cameraAutoTween = true;
      }
    }
  };

  syncArms(initialState, true);
  syncCanvasSize();

  const renderFrame = (now: number) => {
    if (destroyed || contextLost) return;

    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTs) / 1000));
    lastFrameTs = now;

    const isUserInteracting = gestureMode === 'horizontal-spin' || gestureMode === 'free-orbit' || gestureMode === 'pinch';
    if (!reducedMotion && !isUserInteracting) {
      // 聚焦单臂时放慢星盘自转，让观察更从容沉浸
      elapsed += dt * (state.activeIndex >= 0 ? 0.35 : 1.0);
    }

    // 1. 丝滑惯性旋转（横滑松手后自然减速）
    let cameraMoving = false;
    if (!isUserInteracting && Math.abs(spinVelocity) > 0.0008) {
      spin += spinVelocity * dt;
      targetSpin = spin;
      spinVelocity *= Math.pow(0.04, dt);
      cameraMoving = true;
    } else if (!isUserInteracting) {
      spinVelocity = 0;
    }

    // 2. 相机目标值丝滑插值（聚焦运镜 / 重置视角 / 阻尼缩放）
    const camK = reducedMotion ? 1 : Math.min(1, dt * 6.8);
    if (cameraAutoTween && !isUserInteracting) {
      const ds = targetSpin - spin;
      if (Math.abs(ds) > 0.001) {
        spin += ds * camK;
        cameraMoving = true;
      } else {
        spin = targetSpin;
      }
    }
    const dtilt = targetTilt - tilt;
    if (Math.abs(dtilt) > 0.001) {
      tilt += dtilt * camK;
      cameraMoving = true;
    } else {
      tilt = targetTilt;
    }
    const dzoom = targetZoom - zoom;
    if (Math.abs(dzoom) > 0.001) {
      zoom += dzoom * Math.min(1, dt * 8.5);
      cameraMoving = true;
    } else {
      zoom = targetZoom;
    }
    if (cameraAutoTween && Math.abs(targetSpin - spin) <= 0.001 && Math.abs(dtilt) <= 0.001 && Math.abs(dzoom) <= 0.001) {
      cameraAutoTween = false;
    }

    // 3. 旋臂丰盈度（按住看期初↔松手绽放期末）与聚焦强调度丝滑插值
    const armCount = Math.min(state.arms.length, MAX_NEBULA_ARMS);
    let armAnimating = false;
    const levelK = reducedMotion ? 1 : Math.min(1, dt * 5.4);
    const empK = reducedMotion ? 1 : Math.min(1, dt * 7.2);
    for (let i = 0; i < armCount; i += 1) {
      const ld = targetLevelsArr[i] - currentLevelsArr[i];
      if (Math.abs(ld) > 0.0015) {
        currentLevelsArr[i] += ld * levelK;
        armAnimating = true;
      } else {
        currentLevelsArr[i] = targetLevelsArr[i];
      }

      const idw = targetSolarInnerWArr[i] - currentSolarInnerWArr[i];
      if (Math.abs(idw) > 0.0005) {
        currentSolarInnerWArr[i] += idw * levelK;
        armAnimating = true;
      } else {
        currentSolarInnerWArr[i] = targetSolarInnerWArr[i];
      }

      const odw = targetSolarOuterWArr[i] - currentSolarOuterWArr[i];
      if (Math.abs(odw) > 0.0008) {
        currentSolarOuterWArr[i] += odw * levelK;
        armAnimating = true;
      } else {
        currentSolarOuterWArr[i] = targetSolarOuterWArr[i];
      }

      const rdw = targetSolarReachArr[i] - currentSolarReachArr[i];
      if (Math.abs(rdw) > 0.0015) {
        currentSolarReachArr[i] += rdw * levelK;
        armAnimating = true;
      } else {
        currentSolarReachArr[i] = targetSolarReachArr[i];
      }

      const ed = targetEmphasisArr[i] - currentEmphasisArr[i];
      if (Math.abs(ed) > 0.002) {
        currentEmphasisArr[i] += ed * empK;
        armAnimating = true;
      } else {
        currentEmphasisArr[i] = targetEmphasisArr[i];
      }
    }

    const targetRadial = state.armShape === 'radial' ? 1 : 0;
    const isLightBg = state.backdrop === 'light';
    const lightBgFloat = isLightBg ? 1 : 0;
    const radialDiff = targetRadial - radialFactor;
    if (Math.abs(radialDiff) > 0.002) {
      radialFactor += radialDiff * (reducedMotion ? 1 : Math.min(1, dt * 6.5));
      armAnimating = true;
    } else {
      radialFactor = targetRadial;
    }

    syncCanvasSize();

    const angle = spin + elapsed * 0.026;
    const camCos = Math.cos(angle);
    const camSin = Math.sin(angle);
    const tiltCos = Math.cos(tilt);
    const tiltSin = Math.sin(tilt);
    // 大幅放大主体展示比例：星云舒展贴近画布边缘，太阳光谱射线一路散射直抵边框
    const baseRadius = Math.min(
      cssWidth * 0.60,
      (cssHeight * 0.54) / Math.max(0.54, tiltCos + tiltSin * 0.08),
    );
    const camRadius = baseRadius * zoom;
    const camCenterX = cssWidth * 0.5;
    const camCenterY = cssHeight * 0.53;

    if (isLightBg) {
      gl.clearColor(1, 1, 1, 1);
    } else {
      // 极净深空宇宙底 #04050A
      gl.clearColor(4 / 255, 5 / 255, 10 / 255, 1);
    }
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.enable(gl.BLEND);
    if (isLightBg) {
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    } else {
      gl.blendFunc(gl.ONE, gl.ONE);
    }

    if (hazeInstanceCount > 0) {
      gl.useProgram(hazeProgram);
      gl.bindVertexArray(hazeVao);
      gl.uniform2f(hazeUniforms.uResolution, cssWidth, cssHeight);
      gl.uniform1f(hazeUniforms.uCamRadius, camRadius);
      gl.uniform2f(hazeUniforms.uCamCenter, camCenterX, camCenterY);
      gl.uniform1f(hazeUniforms.uCamCos, camCos);
      gl.uniform1f(hazeUniforms.uCamSin, camSin);
      gl.uniform1f(hazeUniforms.uTiltCos, tiltCos);
      gl.uniform1f(hazeUniforms.uTiltSin, tiltSin);
      gl.uniform1i(hazeUniforms.uArmCount, armCount);
      gl.uniform1fv(hazeUniforms.uArmAngles, armAnglesArr);
      gl.uniform1fv(hazeUniforms.uArmLevels, currentLevelsArr);
      gl.uniform1fv(hazeUniforms.uArmSolarInnerW, currentSolarInnerWArr);
      gl.uniform1fv(hazeUniforms.uArmSolarOuterW, currentSolarOuterWArr);
      gl.uniform1fv(hazeUniforms.uArmSolarReach, currentSolarReachArr);
      gl.uniform1fv(hazeUniforms.uArmEmphasis, currentEmphasisArr);
      gl.uniform3fv(hazeUniforms.uArmColors, armColorsArr);
      gl.uniform1f(hazeUniforms.uRadialFactor, radialFactor);
      gl.uniform1f(hazeUniforms.uLightBg, lightBgFloat);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, hazeInstanceCount);
    }

    if (dustVertexCount > 0) {
      gl.useProgram(dustProgram);
      gl.bindVertexArray(dustVao);
      gl.uniform2f(dustUniforms.uResolution, cssWidth, cssHeight);
      gl.uniform1f(dustUniforms.uDpr, dpr);
      gl.uniform1f(dustUniforms.uElapsed, elapsed);
      gl.uniform1f(dustUniforms.uCamRadius, camRadius);
      gl.uniform2f(dustUniforms.uCamCenter, camCenterX, camCenterY);
      gl.uniform1f(dustUniforms.uCamCos, camCos);
      gl.uniform1f(dustUniforms.uCamSin, camSin);
      gl.uniform1f(dustUniforms.uTiltCos, tiltCos);
      gl.uniform1f(dustUniforms.uTiltSin, tiltSin);
      gl.uniform1i(dustUniforms.uArmCount, armCount);
      gl.uniform1fv(dustUniforms.uArmAngles, armAnglesArr);
      gl.uniform1fv(dustUniforms.uArmLevels, currentLevelsArr);
      gl.uniform1fv(dustUniforms.uArmSolarInnerW, currentSolarInnerWArr);
      gl.uniform1fv(dustUniforms.uArmSolarOuterW, currentSolarOuterWArr);
      gl.uniform1fv(dustUniforms.uArmSolarReach, currentSolarReachArr);
      gl.uniform1fv(dustUniforms.uArmEmphasis, currentEmphasisArr);
      gl.uniform3fv(dustUniforms.uArmColors, armColorsArr);
      gl.uniform1f(dustUniforms.uRadialFactor, radialFactor);
      gl.uniform1f(dustUniforms.uLightBg, lightBgFloat);
      gl.drawArrays(gl.POINTS, 0, dustVertexCount);
    }

    if (callbacks?.onProjectArmTips && (state.armShape === 'radial' || radialFactor > 0.02)) {
      const tips: GrowthNebulaProjectedTip[] = [];
      const visFactor = Math.max(radialFactor, state.armShape === 'radial' ? 0.12 : 0);
      for (let i = 0; i < armCount; i += 1) {
        const a = armAnglesArr[i];
        // 光束一路散射到边框，指标名称稳居各束金光最明亮饱满的中段（约 0.45~0.64 半径处）
        const labelR = 0.44 + 0.20 * clamp(currentLevelsArr[i], 0, 1);
        const wx = Math.cos(a) * labelR;
        const wy = Math.sin(a) * labelR;
        const turnedX = wx * camCos - wy * camSin;
        const turnedY = wx * camSin + wy * camCos;
        const vertical = turnedY * tiltCos;
        const depth = turnedY * tiltSin;
        const pZoom = 1 / (1 - depth * 0.28);
        const scale = camRadius * pZoom;
        const sx = clamp(camCenterX + (turnedX * ROLL_X - vertical * ROLL_Y) * scale, 24, cssWidth - 24);
        const sy = clamp(camCenterY + (turnedX * ROLL_Y + vertical * ROLL_X) * scale, 50, cssHeight - 16);
        tips.push({
          x: sx,
          y: sy,
          emphasis: currentEmphasisArr[i] * visFactor,
        });
      }
      callbacks.onProjectArmTips(tips);
    }

    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);

    if ((!reducedMotion || cameraMoving || armAnimating || isUserInteracting) && !document.hidden) {
      rafId = window.requestAnimationFrame(renderFrame);
    } else {
      rafId = 0;
    }
  };

  const ensureRunning = () => {
    if (destroyed || contextLost || document.hidden) return;
    if (!rafId) {
      lastFrameTs = performance.now();
      rafId = window.requestAnimationFrame(renderFrame);
    }
  };

  const smoothResetView = () => {
    spinVelocity = 0;
    preFocusZoom = INITIAL_ZOOM;
    preFocusTilt = INITIAL_TILT;
    targetSpin = INITIAL_SPIN - elapsed * 0.026;
    targetTilt = INITIAL_TILT;
    targetZoom = INITIAL_ZOOM;
    cameraAutoTween = true;
    setViewDirty(false);
    ensureRunning();
  };

  const getPinchDistance = () => {
    const pts = Array.from(activePointers.values());
    if (pts.length < 2) return 0;
    return Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
  };

  const handlePointerDown = (event: PointerEvent) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;

    activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    // 双指进入捏合缩放模式
    if (activePointers.size >= 2) {
      clearLongPressTimer();
      callbacks?.onFreeOrbitChange?.(false);
      gestureMode = 'pinch';
      pinchStartDist = Math.max(20, getPinchDistance());
      pinchStartZoom = targetZoom;
      cameraAutoTween = false;
      spinVelocity = 0;
      canvas.style.touchAction = 'none';
      return;
    }

    // 单指/鼠标起点
    primaryPointerId = event.pointerId;
    startX = event.clientX;
    startY = event.clientY;
    lastX = event.clientX;
    lastY = event.clientY;
    movedDistance = 0;
    spinVelocity = 0;
    cameraAutoTween = false;

    if (event.pointerType === 'mouse') {
      // 鼠标左键直接自由 3D 旋转
      gestureMode = 'free-orbit';
      canvas.setPointerCapture?.(event.pointerId);
      canvas.classList.add('is-dragging');
      return;
    }

    // 手机触摸：先进入待判定态（上下滑放行滚页，横滑转角度，按住 180ms 解锁全向 3D 自由视角）
    gestureMode = 'pending';
    clearLongPressTimer();
    longPressTimer = window.setTimeout(() => {
      if (gestureMode === 'pending' && primaryPointerId === event.pointerId && movedDistance < 10) {
        gestureMode = 'free-orbit';
        canvas.style.touchAction = 'none';
        canvas.setPointerCapture?.(event.pointerId);
        canvas.classList.add('is-dragging');
        callbacks?.onFreeOrbitChange?.(true);
        try {
          navigator.vibrate?.(10);
        } catch {
          // 忽略不支持震动的浏览器
        }
      }
    }, LONG_PRESS_MS);
  };

  const handlePointerMove = (event: PointerEvent) => {
    if (!activePointers.has(event.pointerId)) return;
    activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (gestureMode === 'pinch' && activePointers.size >= 2) {
      event.preventDefault();
      const dist = getPinchDistance();
      if (pinchStartDist > 0) {
        targetZoom = clamp(pinchStartZoom * (dist / pinchStartDist), MIN_ZOOM, MAX_ZOOM);
        setViewDirty(true);
        ensureRunning();
      }
      return;
    }

    if (event.pointerId !== primaryPointerId) return;

    const dx = event.clientX - lastX;
    const dy = event.clientY - lastY;
    const totalDx = event.clientX - startX;
    const totalDy = event.clientY - startY;
    movedDistance = Math.hypot(totalDx, totalDy);

    if (gestureMode === 'pending' && movedDistance > 7) {
      clearLongPressTimer();
      if (Math.abs(totalDx) > Math.abs(totalDy) * 1.15) {
        // 横向滑动优先：锁定水平旋转星云
        gestureMode = 'horizontal-spin';
        canvas.style.touchAction = 'none';
        canvas.setPointerCapture?.(event.pointerId);
        canvas.classList.add('is-dragging');
      } else {
        // 纵向滑动优先：完全放行页面滚动，绝不抢手势！
        gestureMode = 'scroll-pass';
        return;
      }
    }

    if (gestureMode === 'horizontal-spin') {
      event.preventDefault();
      const deltaSpin = dx * 0.0095;
      spin += deltaSpin;
      targetSpin = spin;
      spinVelocity = clamp(deltaSpin * 36, -6.5, 6.5);
      setViewDirty(true);
      ensureRunning();
    } else if (gestureMode === 'free-orbit') {
      event.preventDefault();
      const deltaSpin = dx * 0.009;
      spin += deltaSpin;
      targetSpin = spin;
      tilt = clamp(tilt + dy * 0.0065, MIN_TILT, MAX_TILT);
      targetTilt = tilt;
      spinVelocity = clamp(deltaSpin * 28, -5.5, 5.5);
      setViewDirty(true);
      ensureRunning();
    }

    lastX = event.clientX;
    lastY = event.clientY;
  };

  const finishPointer = (event: PointerEvent) => {
    const wasTap =
      event.pointerId === primaryPointerId
      && movedDistance < 8
      && (gestureMode === 'pending' || (event.pointerType === 'mouse' && gestureMode === 'free-orbit'));

    activePointers.delete(event.pointerId);

    if (event.pointerId === primaryPointerId) {
      clearLongPressTimer();
      primaryPointerId = null;
    }

    if (activePointers.size === 0) {
      gestureMode = 'idle';
      canvas.style.touchAction = 'pan-y';
      canvas.classList.remove('is-dragging');
      callbacks?.onFreeOrbitChange?.(false);

      if (wasTap) {
        const now = performance.now();
        if (now - lastTapTime < 280) {
          lastTapTime = 0;
          smoothResetView();
        } else {
          lastTapTime = now;
          callbacks?.onCanvasTap?.();
        }
      }
    } else if (activePointers.size === 1 && gestureMode === 'pinch') {
      // 双指抬起一根后平稳结束缩放，防止视角跳变
      gestureMode = 'scroll-pass';
      canvas.style.touchAction = 'pan-y';
    }
  };

  // 支持 Mac 触控板双指捏合（浏览器派发 ctrlKey=true 的 wheel 事件）而不劫持普通页面滚轮
  const handleWheel = (event: WheelEvent) => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    const factor = Math.exp(-event.deltaY * 0.005);
    targetZoom = clamp(targetZoom * factor, MIN_ZOOM, MAX_ZOOM);
    setViewDirty(true);
    ensureRunning();
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      targetSpin = spin - 0.18;
      cameraAutoTween = true;
      setViewDirty(true);
      ensureRunning();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      targetSpin = spin + 0.18;
      cameraAutoTween = true;
      setViewDirty(true);
      ensureRunning();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      targetTilt = clamp(targetTilt - 0.12, MIN_TILT, MAX_TILT);
      setViewDirty(true);
      ensureRunning();
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      targetTilt = clamp(targetTilt + 0.12, MIN_TILT, MAX_TILT);
      setViewDirty(true);
      ensureRunning();
    } else if (event.key === '+' || event.key === '=') {
      event.preventDefault();
      targetZoom = clamp(targetZoom + 0.15, MIN_ZOOM, MAX_ZOOM);
      setViewDirty(true);
      ensureRunning();
    } else if (event.key === '-') {
      event.preventDefault();
      targetZoom = clamp(targetZoom - 0.15, MIN_ZOOM, MAX_ZOOM);
      setViewDirty(true);
      ensureRunning();
    }
  };

  const handleVisibility = () => {
    if (document.hidden) {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    } else {
      ensureRunning();
    }
  };

  const handleContextLost = (event: Event) => {
    event.preventDefault();
    contextLost = true;
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const handleContextRestored = () => {
    contextLost = false;
    ensureRunning();
  };

  const resizeObserver = typeof ResizeObserver !== 'undefined'
    ? new ResizeObserver(() => {
        if (!destroyed && !contextLost) {
          renderFrame(performance.now());
        }
      })
    : null;
  resizeObserver?.observe(canvas);

  canvas.style.touchAction = 'pan-y';
  canvas.addEventListener('pointerdown', handlePointerDown);
  canvas.addEventListener('pointermove', handlePointerMove);
  canvas.addEventListener('pointerup', finishPointer);
  canvas.addEventListener('pointercancel', finishPointer);
  canvas.addEventListener('lostpointercapture', finishPointer);
  canvas.addEventListener('wheel', handleWheel, { passive: false });
  canvas.addEventListener('keydown', handleKeyDown);
  document.addEventListener('visibilitychange', handleVisibility);
  canvas.addEventListener('webglcontextlost', handleContextLost);
  canvas.addEventListener('webglcontextrestored', handleContextRestored);

  renderFrame(performance.now());

  return {
    updateState(next: GrowthNebulaState) {
      const armCountChanged = next.arms.length !== state.arms.length;
      state = next;
      syncArms(next, armCountChanged);
      if (!destroyed && !contextLost) {
        if (reducedMotion) {
          renderFrame(performance.now());
        } else {
          ensureRunning();
        }
      }
    },
    resetView() {
      smoothResetView();
    },
    destroy() {
      destroyed = true;
      clearLongPressTimer();
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      resizeObserver?.disconnect();
      canvas.removeEventListener('pointerdown', handlePointerDown);
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerup', finishPointer);
      canvas.removeEventListener('pointercancel', finishPointer);
      canvas.removeEventListener('lostpointercapture', finishPointer);
      canvas.removeEventListener('wheel', handleWheel);
      canvas.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('visibilitychange', handleVisibility);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);

      gl.deleteVertexArray(hazeVao);
      gl.deleteBuffer(quadVbo);
      gl.deleteBuffer(hazeInstVbo);
      gl.deleteVertexArray(dustVao);
      gl.deleteBuffer(dustVbo);
      gl.deleteProgram(hazeProgram);
      gl.deleteProgram(dustProgram);
    },
  };
};
